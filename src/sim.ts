// Pure rules: no DOM. A village is fully determined by its seed.

export const CROPS = ['corn', 'carrot', 'apple', 'bean'] as const;
export type Crop = (typeof CROPS)[number];
export const SPECIES = ['pig', 'sheep', 'horse', 'cow'] as const;
export type Species = (typeof SPECIES)[number];
export type Taste = 'likes' | 'dislikes' | 'wontEat';

/** A species' usual favourite: a hint, not a rule (see makeVillage). */
export const FAVORITE: Record<Species, Crop> = { pig: 'corn', sheep: 'bean', horse: 'apple', cow: 'carrot' };

export const DAYS = 7;
export const FIELD_CAP = 2;
export const VILLAGE_SIZE = 6;
const BASE = 10;
const OUTPUT: Record<Taste, number> = { likes: 1.8, wontEat: 1, dislikes: 0.5 };
const EATS = 6; // what a worker who likes the crop eats; doubled when a friend on the field likes it too
const FRIEND_BONUS = 1.2;
const RIVAL_PENALTY = 0.7;
const HINT_CHANCE = 0.5;

export interface Animal {
  id: number; // also its index in the village
  name: string;
  species: Species;
  tastes: Record<Crop, Taste>;
  /** Whether it drops a clue when you place it on that crop (fixed, so re-placing can't re-roll). */
  hints: Record<Crop, boolean>;
  friend: number;
  rival: number;
}

export type Assignment = Record<number, Crop | null>;

export interface WorkerResult { id: number; out: number; ate: number; withFriend: boolean; withRival: boolean }
export interface FieldResult { crop: Crop; produced: number; eaten: number; net: number; workers: WorkerResult[] }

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

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function rollTaste(r: () => number, favorite: boolean): Taste {
  const x = r();
  if (favorite) return x < 0.6 ? 'likes' : x < 0.85 ? 'wontEat' : 'dislikes';
  return x < 0.2 ? 'likes' : x < 0.7 ? 'wontEat' : 'dislikes';
}

export function makeVillage(seed: number): Animal[] {
  const r = rng(seed);
  const names = shuffle(NAMES, r);
  const animals: Animal[] = [];
  for (let id = 0; id < VILLAGE_SIZE; id++) {
    const species = SPECIES[Math.floor(r() * SPECIES.length)];
    const tastes = {} as Record<Crop, Taste>;
    const hints = {} as Record<Crop, boolean>;
    for (const c of CROPS) {
      tastes[c] = rollTaste(r, FAVORITE[species] === c);
      hints[c] = r() < HINT_CHANCE;
    }
    animals.push({ id, name: names[id], species, tastes, hints, friend: -1, rival: -1 });
  }
  // a ring of pairs: each animal has one friend and one rival
  const order = shuffle(animals.map((a) => a.id), r);
  for (let i = 0; i < order.length; i += 2) {
    animals[order[i]].friend = order[i + 1];
    animals[order[i + 1]].friend = order[i];
  }
  for (let i = 1; i < order.length; i += 2) {
    const a = order[i], b = order[(i + 1) % order.length];
    animals[a].rival = b;
    animals[b].rival = a;
  }
  return animals;
}

export function runDay(animals: Animal[], assign: Assignment): FieldResult[] {
  return CROPS.map((crop) => {
    const here = new Set(animals.filter((a) => assign[a.id] === crop).map((a) => a.id));
    let produced = 0, eaten = 0;
    const workers: WorkerResult[] = [];
    for (const id of here) {
      const a = animals[id];
      const withFriend = here.has(a.friend), withRival = here.has(a.rival);
      let out = BASE * OUTPUT[a.tastes[crop]];
      if (withFriend) out *= FRIEND_BONUS;
      if (withRival) out *= RIVAL_PENALTY;
      const ate = a.tastes[crop] !== 'likes' ? 0 : withFriend && animals[a.friend].tastes[crop] === 'likes' ? EATS * 2 : EATS;
      produced += out;
      eaten += ate;
      workers.push({ id, out: Math.round(out), ate, withFriend, withRival });
    }
    produced = Math.round(produced);
    eaten = Math.min(eaten, produced);
    return { crop, produced, eaten, net: produced - eaten, workers };
  });
}

export const dayTotal = (fields: FieldResult[]) => fields.reduce((s, f) => s + f.net, 0);

/** The best single day this village allows (brute force: 5^6 assignments). */
export function bestDay(animals: Animal[]): number {
  const slots: (Crop | null)[] = [...CROPS, null];
  let best = 0;
  const assign: Assignment = {};
  const go = (i: number) => {
    if (i === animals.length) {
      best = Math.max(best, dayTotal(runDay(animals, assign)));
      return;
    }
    for (const s of slots) {
      if (s && animals.filter((a) => a.id < i && assign[a.id] === s).length >= FIELD_CAP) continue;
      assign[i] = s;
      go(i + 1);
    }
  };
  go(0);
  return best;
}

/** Harvest goal for the week: someone who learns the village by mid-week makes it. */
export const weekTarget = (animals: Animal[]) => Math.round(bestDay(animals) * DAYS * 0.75);
