// Sound effects (made with ElevenLabs: see audio/sfx.json and scripts/generate-sfx.mjs).
// Phones only allow sound after a tap, so nothing loads until the first touch.

const ANIMALS = ['pig', 'cow', 'horse', 'sheep', 'goat', 'donkey', 'rabbit'] as const;
const NOISES = ANIMALS.flatMap((a) => [a, `${a}_yum`, `${a}_grumpy`] as const);
const TAKES: Record<string, number> = { ...Object.fromEntries(NOISES.map((n) => [n, 2])), horn: 2, page: 2, fox_laugh: 2, grandma: 3, grandpa: 3 }; // two takes of every animal noise, for variety
const IDS = [...NOISES, 'munch', 'stomp', 'rooster', 'night', 'swoosh', 'collect',
  'pickup', 'drop', 'tap', 'build', 'clear', 'coins', 'event', 'win', 'lose', 'grandma', 'grandpa', 'fox', 'horn', 'truck_go', 'page', 'fox_laugh', 'sob', 'rocking', 'sting', 'newspaper'] as const;
export type Sound = (typeof IDS)[number] | `${(typeof ANIMALS)[number]}${'' | '_yum' | '_grumpy'}`;
/** Per-sound volume: tweak here if one is too loud or too quiet. */
const GAIN: Partial<Record<Sound, number>> = { horn: 0.35, truck_go: 0.3, tap: 0.5, pickup: 0.6, drop: 0.6, night: 0.5, swoosh: 0.6, munch: 0.8, stomp: 0.8 };
const MUTE_KEY = 'animal-village-muted', MUSIC_KEY = 'animal-village-music-off';
const MUSIC_VOLUME = 0.22, FADE = 4; // seconds of crossfade at the loop point, so the seam can't be heard

let ctx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();
const stored = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
export let muted = stored(MUTE_KEY);
export let musicOff = stored(MUSIC_KEY);
let music: { buf: AudioBuffer; gain: GainNode; timer: number } | null = null;

export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* private mode: just this visit */ }
}

export function setMusicOff(off: boolean) {
  musicOff = off;
  try { localStorage.setItem(MUSIC_KEY, off ? '1' : '0'); } catch { /* just this visit */ }
  if (music) music.gain.gain.setTargetAtTime(off ? 0 : MUSIC_VOLUME, ctx!.currentTime, 0.4);
}

/** Night is quieter. */
export function duckMusic(quiet: boolean) {
  if (music && !musicOff) music.gain.gain.setTargetAtTime(quiet ? MUSIC_VOLUME * 0.45 : MUSIC_VOLUME, ctx!.currentTime, 0.8);
}

/** Starts the track and keeps it going: each copy starts FADE seconds before the last one ends, fading across. */
function startMusic(buf: AudioBuffer) {
  const gain = ctx!.createGain();
  gain.gain.value = musicOff ? 0 : MUSIC_VOLUME;
  gain.connect(ctx!.destination);
  music = { buf, gain, timer: 0 };
  const loop = (at: number) => {
    const src = ctx!.createBufferSource(), fade = ctx!.createGain();
    src.buffer = buf;
    src.connect(fade).connect(gain);
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + FADE);
    fade.gain.setValueAtTime(1, at + buf.duration - FADE);
    fade.gain.linearRampToValueAtTime(0, at + buf.duration);
    src.start(at);
    const next = at + buf.duration - FADE;
    music!.timer = window.setTimeout(() => loop(next), (next - ctx!.currentTime - 1) * 1000);
  };
  loop(ctx!.currentTime + 0.1);
}

/** Call on the first tap: creates the audio context and loads every sound. */
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  ctx = new AudioContext();
  fetch('audio/music/farm.mp3').then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then(startMusic).catch(() => { /* no music then */ });
  for (const id of IDS) for (let t = 1; t <= (TAKES[id] ?? 1); t++) {
    const file = t === 1 ? id : `${id}__t${t}`;
    fetch(`audio/sfx/${file}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b))
      .then((buf) => buffers.set(file, buf)).catch(() => { /* a missing sound just stays silent */ });
  }
}

// The fox mutters from one long clip of chuckles: each play is a random slice of it, faded in and out
const SLICE: Partial<Record<Sound, number>> = { fox: 1.8 };

/** Plays a sound (a random take, slightly varied pitch so repeats don't sound robotic). Returns when it ends (s from now). */
export function play(id: Sound, opts: { volume?: number; delay?: number; vary?: boolean } = {}): number {
  const delay = opts.delay ?? 0;
  if (muted || !ctx) return delay;
  const takes = TAKES[id] ?? 1;
  const t = 1 + Math.floor(Math.random() * takes);
  const buf = buffers.get(t > 1 ? `${id}__t${t}` : id);
  if (!buf) return delay;
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = buf;
  if (opts.vary !== false) src.playbackRate.value = 0.94 + Math.random() * 0.12;
  const vol = (opts.volume ?? 1) * (GAIN[id] ?? 1), at = ctx.currentTime + (opts.delay ?? 0), len = SLICE[id];
  src.connect(gain).connect(ctx.destination);
  playing.push(src);
  src.onended = () => playing.splice(playing.indexOf(src), 1);
  const rate = src.playbackRate.value;
  if (!len || buf.duration <= len) { gain.gain.value = vol; src.start(at); return delay + buf.duration / rate; }
  const from = Math.random() * (buf.duration - len);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.08);
  gain.gain.setValueAtTime(vol, at + len - 0.25);
  gain.gain.linearRampToValueAtTime(0, at + len);
  src.start(at, from, len);
  return delay + len / rate;
}

const playing: AudioBufferSourceNode[] = [];
let sceneSources: AudioBufferSourceNode[] = [];

/** Plays sounds one after another, each starting `gap` seconds after the last one ends, so nothing talks over anything.
 *  Returns when each one starts (s from now), so pictures can match the sound.
 *  A new scene (or stopScene) silences the old one: turning a comic page cuts the last page's sounds. */
export function playInOrder(list: [Sound, number?, number?][], start = 0): number[] {
  stopScene();
  const from = playing.length, starts: number[] = [];
  let at = start;
  for (const [id, gap = 0.15, volume] of list) { starts.push(at); at = play(id, { delay: at, volume }) + gap; }
  sceneSources = playing.slice(from);
  return starts;
}
export function stopScene() {
  for (const s of sceneSources) try { s.stop(); } catch { /* already done */ }
  sceneSources = [];
}
