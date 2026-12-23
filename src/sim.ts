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
const FIELD_BASE = 30, FIELD_GROWTH = 1.3;
const LAND_BASE = 25, LAND_GROWTH = 1.3;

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
}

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
  arrive(v, 'corn');
  arrive(v, pick(CROPS, rng(seed)));
  return v;
}

export const fieldCost = (v: Village) => Math.round(FIELD_BASE * FIELD_GROWTH ** v.built);
export const landCost = (v: Village) => Math.round(LAND_BASE * LAND_GROWTH ** v.cleared);
export const isComplete = (v: Village) => v.plots.every((p) => p.kind === 'field');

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
    for (const id of here) {
      const a = v.animals[id];
      const withFriend = here.has(a.friend), withRival = here.has(a.rival);
      let made = BASE * OUTPUT[a.tastes[crop]];
      if (withFriend) made *= FRIEND_BONUS;
      if (withRival) made *= RIVAL_PENALTY;
      const taste = a.tastes[crop];
      const ate = taste === 'dislikes' ? TRAMPLES : taste !== 'likes' ? 0 : withFriend && v.animals[a.friend].tastes[crop] === 'likes' ? EATS * 2 : EATS;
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
  return fields;
}
