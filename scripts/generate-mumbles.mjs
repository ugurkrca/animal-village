// Grandma and grandpa make wordless, human sounds (hums, "mm-hmm", soft chuckles, sighs), never words,
// using ElevenLabs v3, which acts out the [bracketed] cues. Library voices are used directly (no voice slot).
// Grandma: "Nana Margaret - Little Old Lady" (measured ~200 Hz, clearly a woman: check with scripts/pitch.py). Grandpa: "Bill".
import { readFileSync, writeFileSync } from 'node:fs';
const key = readFileSync('.env', 'utf8').match(/ELEVENLABS_API_KEY=(.*)/)[1].trim();
const VOICES = { grandma: 'xIzR6egd3S3LJZbVW0c1', grandpa: 'pqHfZKP75CvOlQylNhV4' };
const LINES = {
  grandma: ['[hums softly] Mmm-hmm... [warm chuckle] hm-hm-hm.', '[delighted gasp] Ohhh! [giggles softly] Mm-hm!', '[sighs contentedly] Mmmm... [hums a little tune] hm-hm-hmm.'],
  grandpa: ['[grunts thoughtfully] Hrrm... mm-hm.', '[low chuckle] Heh... [contented sigh] Mmm.', '[clears throat] Ahem. [hums gruffly] Hmm-mm.'],
};
for (const [who, lines] of Object.entries(LINES)) for (const [i, text] of lines.entries()) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[who]}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: 'eleven_v3' }),
  });
  if (!r.ok) throw new Error(`${who} ${i}: ${r.status} ${await r.text()}`);
  writeFileSync(`public/audio/sfx/${who}${i ? `__t${i + 1}` : ''}.mp3`, Buffer.from(await r.arrayBuffer()));
  console.log('ok', who, i + 1);
}
