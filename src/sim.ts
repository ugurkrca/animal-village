// Pure rules: no DOM. A village is plain JSON and fully determined by its seed and your choices.

export const CROPS = ['corn', 'carrot', 'apple', 'bean'] as const;
export type Crop = (typeof CROPS)[number];
export const SPECIES = ['pig', 'sheep', 'horse', 'cow'] as const;
export type Species = (typeof SPECIES)[number];
export type Taste = 'likes' | 'dislikes' | 'wontEat';

/** A species' usual favourite: a hint, not a rule. */
export const FAVORITE: Record<Species, Crop> = { pig: 'corn', sheep: 'bean', horse: 'apple', cow: 'carrot' };
const LOVER: Record<Crop, Species> = { corn: 'pig', bean: 'sheep', apple: 'horse', carrot: 'cow' };

export const PLOTS = 9;
export const START_OPEN = 3; // plot 0 starts as a corn field, the next two are cleared land
export const FIELD_CAP = 2;
const BASE = 10;
const OUTPUT: Record<Taste, number> = { likes: 1.8, wontEat: 1, dislikes: 0.3 };
const EATS = 6; // what a worker who likes the crop eats; doubled when a friend on the field likes it too
const TRAMPLES = 9; // what a worker who hates the job ruins
const FRIEND_BONUS = 1.2;
const RIVAL_PENALTY = 0.7;
const HINT_CHANCE = 0.5;
const ARRIVAL_LOVES_CROP = 0.6; // a new orchard usually brings a horse
/** Prices: each field or plot of land costs `growth` times the last. Exported so balance scripts can try other values. */
export const ECONOMY = { fieldBase: 15, fieldGrowth: 1.3, landBase: 12, landGrowth: 1.3, startFarmers: 1 };

export interface Animal {
  id: number; // also its index in the village
  name: string;
  species: Species;
  tastes: Record<Crop, Taste>;
  /** Whether it drops a clue when you place it on that crop (fixed, so re-placing can't re-roll). */
  hints: Record<Crop, boolean>;
  friend: number; // -1: none yet
  rival: number;
}

export type Plot = { kind: 'locked' } | { kind: 'empty' } | { kind: 'field'; crop: Crop };

export interface Village {
  seed: number;
  day: number;
  harvest: number; // also the money you build with
  plots: Plot[];
  animals: Animal[];
  built: number; // fields built so far (prices rise with it)
  cleared: number; // plots of land cleared so far
  /** Today's event, announced in the morning so you can plan around it (missing: a normal day). */
  event?: DayEvent | null;
}

/** A morning surprise. Each one changes where you want your farmers today. */
export type DayEvent =
  | { kind: 'rain'; crop: Crop } // that crop grows double
  | { kind: 'heat' } // snackers eat twice as much
  | { kind: 'market' } // fields sell for more
  | { kind: 'festival' } // friends working together get a bigger bonus
  | { kind: 'grumpy'; animal: number } // one farmer refuses to work
  | { kind: 'snow' }; // everything grows less, but it's too cold to snack
const SNOW_GROWTH = 0.7;
const EVENT_CHANCE = 1 / 3;
const SELL_RATE = 0.5, MARKET_SELL_RATE = 0.8;
const FESTIVAL_FRIEND_BONUS = 1.6;

/** Which plot each animal works today; missing or null = stays in the barn. */
export type Assignment = Record<number, number | null>;

export interface WorkerResult { id: number; out: number; /** eaten if it likes the crop, trampled if it hates the job */ ate: number; withFriend: boolean; withRival: boolean }
export interface FieldResult { plot: number; crop: Crop; produced: number; eaten: number; net: number; workers: WorkerResult[] }

const NAMES = ['Doris', 'Bram', 'Moss', 'Pip', 'Hattie', 'Otto', 'Clover', 'Gus', 'Wren', 'Tilly', 'Barley', 'Nell', 'Fern', 'Rufus'];

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(xs: readonly T[], r: () => number) => xs[Math.floor(r() * xs.length)];

function rollTaste(r: () => number, favorite: boolean): Taste {
  const x = r();
  if (favorite) return x < 0.6 ? 'likes' : x < 0.85 ? 'wontEat' : 'dislikes';
  return x < 0.2 ? 'likes' : x < 0.7 ? 'wontEat' : 'dislikes';
}

/** A newcomer drawn in by a field of `crop`. Each arrival has its own random stream, so the order of builds shapes who comes. */
function arrive(v: Village, crop: Crop): Animal {
  const id = v.animals.length;
  const r = rng(v.seed * 7919 + id);
  const species = r() < ARRIVAL_LOVES_CROP ? LOVER[crop] : pick(SPECIES, r);
  const tastes = {} as Record<Crop, Taste>;
  const hints = {} as Record<Crop, boolean>;
  for (const c of CROPS) {
    tastes[c] = rollTaste(r, FAVORITE[species] === c);
    hints[c] = r() < HINT_CHANCE;
  }
  const used = new Set(v.animals.map((a) => a.name));
  const free = NAMES.filter((n) => !used.has(n));
  const a: Animal = { id, name: free.length ? pick(free, r) : `Critter ${id}`, species, tastes, hints, friend: -1, rival: -1 };
  // pair with someone still waiting for a friend / a rival (never the same one)
  const lonely = v.animals.filter((b) => b.friend === -1);
  if (lonely.length) {
    const b = pick(lonely, r);
    a.friend = b.id; b.friend = id;
  }
  const calm = v.animals.filter((b) => b.rival === -1 && b.id !== a.friend);
  if (calm.length) {
    const b = pick(calm, r);
    a.rival = b.id; b.rival = id;
  }
  v.animals.push(a);
  return a;
}

export function makeVillage(seed: number): Village {
  const plots: Plot[] = Array.from({ length: PLOTS }, (_, i) => (i < START_OPEN ? { kind: 'empty' } : { kind: 'locked' }));
  plots[0] = { kind: 'field', crop: 'corn' };
  const v: Village = { seed, day: 1, harvest: 0, plots, animals: [], built: 0, cleared: 0 };
  for (let i = 0; i < ECONOMY.startFarmers; i++) arrive(v, i === 0 ? 'corn' : pick(CROPS, rng(seed + i)));
  // no dead starts: the first farmer can always work the corn field they start on
  if (v.animals[0].tastes.corn === 'dislikes') v.animals[0].tastes.corn = 'wontEat';
  return v;
}

export const fieldCost = (v: Village) => Math.round(ECONOMY.fieldBase * ECONOMY.fieldGrowth ** v.built);
export const landCost = (v: Village) => Math.round(ECONOMY.landBase * ECONOMY.landGrowth ** v.cleared);

/** A season: a fixed number of days, then winter. The store must hold WINTER_STORE harvest by then. */
export const SEASON_DAYS = 15;
export const WINTER_STORE = 350;
export const seasonOver = (v: Village, days = SEASON_DAYS) => v.day > days;
export const survivesWinter = (v: Village, store = WINTER_STORE) => v.harvest >= store;

/** Rolls the morning's event (never on day 1, so the first day is calm). Deterministic per village and day. */
function rollEvent(v: Village): DayEvent | null {
  const r = rng(v.seed * 7919 + v.day * 104729);
  if (v.day < 2 || r() >= EVENT_CHANCE) return null;
  const crops = [...new Set(v.plots.flatMap((p) => (p.kind === 'field' ? [p.crop] : [])))];
  const options: DayEvent[] = [
    { kind: 'rain', crop: crops[Math.floor(r() * crops.length)] ?? 'corn' },
    { kind: 'heat' }, { kind: 'market' }, { kind: 'festival' }, { kind: 'snow' },
    ...(v.animals.length > 1 ? [{ kind: 'grumpy', animal: Math.floor(r() * v.animals.length) } as DayEvent] : []),
  ];
  return options[Math.floor(r() * options.length)];
}

/** What selling a field gives back: part of what the last field cost (more on market day). */
export const sellValue = (v: Village) =>
  Math.round(ECONOMY.fieldBase * ECONOMY.fieldGrowth ** Math.max(0, v.built - 1) * (v.event?.kind === 'market' ? MARKET_SELL_RATE : SELL_RATE));

/** Sells a field back to cleared land; returns the harvest gained, 0 if not possible. The last field can't be sold. */
export function sellField(v: Village, plot: number): number {
  if (v.plots[plot]?.kind !== 'field' || v.plots.filter((p) => p.kind === 'field').length < 2) return 0;
  const gain = sellValue(v);
  v.harvest += gain;
  v.plots[plot] = { kind: 'empty' };
  v.built = Math.max(0, v.built - 1); // the next field costs what this one did
  return gain;
}

/** Builds a field on cleared land; returns the animal it draws in, or null if not possible. */
export function build(v: Village, plot: number, crop: Crop): Animal | null {
  const cost = fieldCost(v);
  if (v.plots[plot]?.kind !== 'empty' || v.harvest < cost) return null;
  v.harvest -= cost;
  v.plots[plot] = { kind: 'field', crop };
  v.built++;
  return arrive(v, crop);
}

export function clearLand(v: Village, plot: number): boolean {
  const cost = landCost(v);
  if (v.plots[plot]?.kind !== 'locked' || v.harvest < cost) return false;
  v.harvest -= cost;
  v.plots[plot] = { kind: 'empty' };
  v.cleared++;
  return true;
}

export function canPlace(v: Village, assign: Assignment, id: number, plot: number): boolean {
  if (v.plots[plot]?.kind !== 'field') return false;
  return v.animals.filter((a) => a.id !== id && assign[a.id] === plot).length < FIELD_CAP;
}

export function runDay(v: Village, assign: Assignment): FieldResult[] {
  const out: FieldResult[] = [];
  v.plots.forEach((p, plot) => {
    if (p.kind !== 'field') return;
    const crop = p.crop;
    const here = new Set(v.animals.filter((a) => assign[a.id] === plot).map((a) => a.id));
    let produced = 0, eaten = 0;
    const workers: WorkerResult[] = [];
    const ev = v.event;
    if (ev?.kind === 'grumpy') here.delete(ev.animal); // stays in bed
    for (const id of here) {
      const a = v.animals[id];
      const withFriend = here.has(a.friend), withRival = here.has(a.rival);
      let made = BASE * OUTPUT[a.tastes[crop]];
      if (withFriend) made *= ev?.kind === 'festival' ? FESTIVAL_FRIEND_BONUS : FRIEND_BONUS;
      if (withRival) made *= RIVAL_PENALTY;
      if (ev?.kind === 'rain' && ev.crop === crop) made *= 2;
      const taste = a.tastes[crop];
      let ate = taste === 'dislikes' ? TRAMPLES : taste !== 'likes' ? 0 : withFriend && v.animals[a.friend].tastes[crop] === 'likes' ? EATS * 2 : EATS;
      if (ev?.kind === 'heat' && taste === 'likes') ate *= 2;
      if (ev?.kind === 'snow') { made *= SNOW_GROWTH; if (taste === 'likes') ate = 0; }
      produced += made;
      eaten += ate;
      workers.push({ id, out: Math.round(made), ate, withFriend, withRival });
    }
    produced = Math.round(produced);
    eaten = Math.min(eaten, produced);
    out.push({ plot, crop, produced, eaten, net: produced - eaten, workers });
  });
  return out;
}

export const dayTotal = (fields: FieldResult[]) => fields.reduce((s, f) => s + f.net, 0);

/** Plays the day: adds the harvest and moves to the next morning. */
export function endDay(v: Village, assign: Assignment): FieldResult[] {
  const fields = runDay(v, assign);
  v.harvest += dayTotal(fields);
  v.day++;
  v.event = v.day <= SEASON_DAYS ? rollEvent(v) : null;
  return fields;
}

/** Today's village: the same seed for everyone on the same date (YYYY-MM-DD). */
export function dailySeed(date: string): number {
  let h = 0x811c9dc5; // FNV-1a
  for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h % 1_000_000;
}

/** "While you were away": one day's harvest from the steady workers only (those who won't eat their crop). */
export function awayBonus(v: Village, assign: Assignment): number {
  const steady: Assignment = {};
  for (const a of v.animals) {
    const plot = assign[a.id];
    const p = plot == null ? null : v.plots[plot];
    if (p?.kind === 'field' && a.tastes[p.crop] === 'wontEat') steady[a.id] = plot!;
  }
  return dayTotal(runDay(v, steady));
}
