#!/usr/bin/env node
// Generates sound effects from audio/sfx.json with the ElevenLabs API.
// Files go to public/audio/sfx/<id>.mp3 (extra takes: <id>__t2.mp3, ...).
// Unchanged effects are skipped, so it is safe to re-run.
//
// Usage: node scripts/generate-sfx.mjs [--force] [--only id1,id2]

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'public/audio/sfx');
const MANIFEST = join(OUT_DIR, 'manifest.json');
const CONCURRENCY = 3;

try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  // Fall back to the real environment.
}
const API_KEY = process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error('ELEVENLABS_API_KEY is missing (put it in .env).');
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyArg = args[args.indexOf('--only') + 1];
const only = args.includes('--only') && onlyArg ? new Set(onlyArg.split(',')) : null;

const { style, effects } = JSON.parse(readFileSync(join(ROOT, 'audio/sfx.json'), 'utf8'));
mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

const jobs = [];
for (const fx of effects) {
  if (only && !only.has(fx.id)) continue;
  const text = fx.plain ? fx.prompt : `${fx.prompt}. ${style}`; // plain: no shared style text (it made animals sound like toys)
  const body = {
    text,
    duration_seconds: fx.duration,
    prompt_influence: fx.promptInfluence ?? 0.5,
    model_id: 'eleven_text_to_sound_v2',
    ...(fx.loop ? { loop: true } : {}),
  };
  const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
  for (let take = 1; take <= (fx.takes ?? 1); take++) {
    const file = take === 1 ? `${fx.id}.mp3` : `${fx.id}__t${take}.mp3`;
    const fresh = existsSync(join(OUT_DIR, file)) && manifest[file]?.hash === hash;
    if (fresh && !force) continue;
    jobs.push({ fx, file, body, hash });
  }
}

async function generate({ fx, file, body, hash }) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
      method: 'POST',
      headers: { 'xi-api-key': API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      writeFileSync(join(OUT_DIR, file), Buffer.from(await res.arrayBuffer()));
      const cost = Number(res.headers.get('character-cost') ?? 0);
      manifest[file] = {
        id: fx.id,
        group: fx.group,
        hash,
        prompt: fx.prompt,
        duration: fx.duration,
        loop: Boolean(fx.loop),
        cost,
        generatedAt: new Date().toISOString(),
      };
      console.log(`ok   ${file} (${cost} credits)`);
      return cost;
    }
    const detail = await res.text();
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(`${file}: HTTP ${res.status} ${detail.slice(0, 300)}`);
  }
  throw new Error(`${file}: gave up after retries`);
}

let total = 0;
const failures = [];
const queue = [...jobs];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const job = queue.shift();
      try {
        total += await generate(job);
      } catch (err) {
        failures.push(err.message);
        console.error(`FAIL ${err.message}`);
      }
      writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
    }
  }),
);

console.log(`\n${jobs.length - failures.length}/${jobs.length} generated, ${total} credits used.`);
if (failures.length) process.exit(1);
