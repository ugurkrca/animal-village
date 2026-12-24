#!/usr/bin/env node
// Generates music from audio/music.json with Eleven Music. Output: public/audio/music/<id>.mp3.
// Unchanged tracks are skipped. Usage: node scripts/generate-music.mjs [--force] [--only town,well]

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'public/audio/music');
const MANIFEST = join(OUT_DIR, 'manifest.json');

try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  // Fall back to the real environment.
}
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) {
  console.error('ELEVENLABS_API_KEY is missing (put it in .env).');
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null;

const { tracks } = JSON.parse(readFileSync(join(ROOT, 'audio/music.json'), 'utf8'));
mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

const failures = [];
const queue = tracks.filter((t) => !only || only.has(t.id));

async function generate(t) {
  const body = { prompt: t.prompt, music_length_ms: t.lengthMs };
  const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
  const file = `${t.id}.mp3`;
  if (!force && existsSync(join(OUT_DIR, file)) && manifest[file]?.hash === hash) return;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_96', {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      writeFileSync(join(OUT_DIR, file), Buffer.from(await res.arrayBuffer()));
      manifest[file] = { id: t.id, hash, prompt: t.prompt, lengthMs: t.lengthMs, generatedAt: new Date().toISOString() };
      writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
      console.log(`ok   ${file}`);
      return;
    }
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 5000 * attempt));
      continue;
    }
    throw new Error(`${file}: HTTP ${res.status} ${detail}`);
  }
  throw new Error(`${file}: gave up after retries`);
}

// The Pro plan allows 2 concurrent requests.
await Promise.all(
  Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const t = queue.shift();
      try {
        await generate(t);
      } catch (err) {
        failures.push(err.message);
      }
    }
  }),
);
for (const f of failures) console.error(`FAIL ${f}`);
if (failures.length) process.exit(1);
