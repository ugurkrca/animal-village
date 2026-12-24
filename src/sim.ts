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
export const ECONOMY = { fieldBase: 10, fieldGrowth: 1.3, landBase: 12, landGrowth: 1.3, hireBase: 10, hireGrowth: 1.3, startFarmers: 1 };
export const MAX_FARMERS = 12;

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
  coins: number; // crops in the basket: they are the money (fields, farmers, land and upgrades cost crops); the truck takes them to the fox on the last day
  season: number; // 1, 2, ... each won season the fox comes back for more
  foxPrice: number; // what the fox wants on the last day of this season
  upgrades?: Partial<Record<Upgrade, number>>; // grandpa's shed: levels bought (missing = 0)
  /** This season, for the newspaper: crops each farmer grew (by animal id). */
  made?: number[];
  plots: Plot[];
  animals: Animal[];
  built: number; // fields built so far (prices rise with it)
  cleared: number; // plots of land cleared so far
  hired?: number; // farmers hired so far (prices rise with it; missing in old saves = 0)
  /** Today's event, announced in the morning so you can plan around it (missing: a normal day). */
  event?: DayEvent | null;
}

/** A morning surprise. Each one changes where you want your farmers today. */
export type DayEvent =
  | { kind: 'rain'; crop: Crop } // that crop grows double
  | { kind: 'heat' } // snackers eat twice as much
  | { kind: 'market' } // fields sell back for more
  | { kind: 'festival' } // friends working together get a bigger bonus
  | { kind: 'snow' }; // everything grows less, but it's too cold to snack
const SNOW_GROWTH = 0.7;
const EVENT_CHANCE = 1 / 3;
const SELL_RATE = 0.5, MARKET_SELL_RATE = 0.8;
/** The fox's price: FOX_BASE in season 1; each later season it grows, and more so the bigger the farm. Exported for balance scripts. */
export const FOX = { base: 460, perSeason: 2, perSize: 0.1 }; // bots (following cravings): careful wins seasons 1-3 ~80/68/51%, careless ~26%, spending everything ~29%
const FESTIVAL_FRIEND_BONUS = 1.6;

/** Grandpa's shed: each upgrade has 3 levels, each level twice the price of the last. Exported for balance scripts. */
export const UPGRADES = {
  tools: { base: 40, per: 0.12 }, // fields grow 12% more per level
  crates: { base: 40, per: 0.2 }, // farmers on a crop they love grow 20% more per level
  fence: { base: 30, per: 0.25 }, // animals eat and trample 25% less per level
};
export type Upgrade = keyof typeof UPGRADES;
export const UPGRADE_MAX = 3;
export const level = (v: Village, u: Upgrade) => v.upgrades?.[u] ?? 0;
export const upgradeCost = (v: Village, u: Upgrade) => UPGRADES[u].base * 2 ** level(v, u);
export function buyUpgrade(v: Village, u: Upgrade): boolean {
  const cost = upgradeCost(v, u);
  if (level(v, u) >= UPGRADE_MAX || v.coins < cost) return false;
  v.coins -= cost;
  v.upgrades = { ...v.upgrades, [u]: level(v, u) + 1 };
  return true;
}

/** Which plot each animal works today; missing or null = stays in the barn. */
export type Assignment = Record<number, number | null>;

export interface WorkerResult { id: number; out: number; /** eaten if it likes the crop, trampled if it hates the job */ ate: number; withFriend: boolean; withRival: boolean; craved: boolean }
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
  const v: Village = { seed, day: 1, coins: 0, season: 1, foxPrice: FOX.base, plots, animals: [], built: 0, cleared: 0 };
  for (let i = 0; i < ECONOMY.startFarmers; i++) arrive(v, i === 0 ? 'corn' : pick(CROPS, rng(seed + i)));
  // no dead starts: the first farmer can always work the corn field they start on
  if (v.animals[0].tastes.corn === 'dislikes') v.animals[0].tastes.corn = 'wontEat';
  return v;
}


export const fieldCost = (v: Village) => Math.round(ECONOMY.fieldBase * ECONOMY.fieldGrowth ** v.built);
export const landCost = (v: Village) => Math.round(ECONOMY.landBase * ECONOMY.landGrowth ** v.cleared);

/** A season: a fixed number of days, then the fox comes to collect. */
export const SEASON_DAYS = 15;
export const seasonOver = (v: Village, days = SEASON_DAYS) => v.day > days;

/** What you have for the fox: every crop in the basket fetches 1 coin when the truck takes them to town. */
export const worth = (v: Village) => v.coins;
export const foxPaid = (v: Village) => worth(v) >= v.foxPrice;

/** The fox's price for next season: it grows each season, and more so the bigger the farm. */
export function nextFoxPrice(v: Village): number {
  const size = v.plots.filter((p) => p.kind === 'field').length + v.animals.length
    + Object.values(v.upgrades ?? {}).reduce((s, n) => s + (n ?? 0), 0); // upgrades make the farm worth more to him too
  return Math.round(FOX.base * FOX.perSeason ** v.season * (1 + FOX.perSize * Math.max(0, size - 2)));
}

/** After a paid season: the fox takes his coins and comes back next season for more, more still if the farm grew. */
export function nextSeason(v: Village): boolean {
  if (!seasonOver(v) || !foxPaid(v)) return false;
  v.coins -= v.foxPrice;
  v.foxPrice = nextFoxPrice(v);
  v.season++;
  v.made = [];
  v.day = 1;
  v.event = null;
  return true;
}

/** A craving: on its craved crop an animal grows this much more today. */
export const CRAVE_BONUS = 2; // x1.5 was tested too: barely felt
/** This morning's cravings (animal id -> crop): 1 animal, 2 once there are 4 or more, each wanting a crop the farm grows
 *  that it doesn't hate (so a craving is a clue too). None on day 1, or while the farm grows only one crop. Same village, season and day: same cravings. */
export function cravings(v: Village): Partial<Record<number, Crop>> {
  const out: Partial<Record<number, Crop>> = {};
  const grown = [...new Set(v.plots.flatMap((p) => (p.kind === 'field' ? [p.crop] : [])))];
  if (v.day < 2 || seasonOver(v) || grown.length < 2) return out; // with one crop a craving would be a free bonus, not a choice
  const r = rng(v.seed * 389 + v.season * 7001 + v.day * 613), pool = [...v.animals];
  for (let n = v.animals.length >= 4 ? 2 : 1; n > 0 && pool.length; n--) {
    const a = pool.splice(Math.floor(r() * pool.length), 1)[0], ok = grown.filter((c) => a.tastes[c] !== 'dislikes');
    if (ok.length) out[a.id] = ok[Math.floor(r() * ok.length)];
  }
  return out;
}

/** Rolls the morning's event (never on day 1, so the first day is calm). Deterministic per village and day. */
function rollEvent(v: Village): DayEvent | null {
  const r = rng(v.seed * 7919 + v.day * 104729);
  if (v.day < 2 || r() >= EVENT_CHANCE) return null;
  const crops = [...new Set(v.plots.flatMap((p) => (p.kind === 'field' ? [p.crop] : [])))];
  const options: DayEvent[] = [
    { kind: 'rain', crop: crops[Math.floor(r() * crops.length)] ?? 'corn' },
    { kind: 'heat' }, { kind: 'market' }, { kind: 'festival' }, { kind: 'snow' },
  ];
  return options[Math.floor(r() * options.length)];
}

/** What selling a field gives back: part of what the last field cost (more on market day). */
export const sellValue = (v: Village) =>
  Math.round(ECONOMY.fieldBase * ECONOMY.fieldGrowth ** Math.max(0, v.built - 1) * (v.event?.kind === 'market' ? MARKET_SELL_RATE : SELL_RATE));

/** What selling every field but one would bring in right now: the last-chance rescue when the fox is about to come up short. */
export function rescueValue(v: Village): number {
  const w = structuredClone(v);
  let total = 0;
  for (let i = 0; i < w.plots.length; i++) total += sellField(w, i); // stops by itself at the last field
  return total;
}

/** Sells a field back to cleared land; returns the coins gained, 0 if not possible. The last field can't be sold. */
export function sellField(v: Village, plot: number): number {
  if (v.plots[plot]?.kind !== 'field' || v.plots.filter((p) => p.kind === 'field').length < 2) return 0;
  const gain = sellValue(v);
  v.coins += gain;
  v.plots[plot] = { kind: 'empty' };
  v.built = Math.max(0, v.built - 1); // the next field costs what this one did
  return gain;
}

/** Builds a field on cleared land. Fields are options: more crops, more chances to give each farmer one they like. */
export function build(v: Village, plot: number, crop: Crop): boolean {
  const cost = fieldCost(v);
  if (v.plots[plot]?.kind !== 'empty' || v.coins < cost) return false;
  v.coins -= cost;
  v.plots[plot] = { kind: 'field', crop };
  v.built++;
  return true;
}

export const hireCost = (v: Village) => Math.round(ECONOMY.hireBase * ECONOMY.hireGrowth ** (v.hired ?? 0));

/** Hires a farmer: an unknown animal, often one that likes a crop you already grow. Null if not possible. */
export function hire(v: Village): Animal | null {
  const cost = hireCost(v);
  if (v.coins < cost || v.animals.length >= MAX_FARMERS) return null;
  v.coins -= cost;
  v.hired = (v.hired ?? 0) + 1;
  const crops = v.plots.flatMap((p) => (p.kind === 'field' ? [p.crop] : []));
  return arrive(v, pick(crops.length ? crops : [...CROPS], rng(v.seed * 31 + v.animals.length)));
}

export function clearLand(v: Village, plot: number): boolean {
  const cost = landCost(v);
  if (v.plots[plot]?.kind !== 'locked' || v.coins < cost) return false;
  v.coins -= cost;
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
    const ev = v.event, crave = cravings(v);
    for (const id of here) {
      const a = v.animals[id];
      const withFriend = here.has(a.friend), withRival = here.has(a.rival);
      let made = BASE * OUTPUT[a.tastes[crop]];
      if (withFriend) made *= ev?.kind === 'festival' ? FESTIVAL_FRIEND_BONUS : FRIEND_BONUS;
      if (withRival) made *= RIVAL_PENALTY;
      if (ev?.kind === 'rain' && ev.crop === crop) made *= 2;
      const craved = crave[id] === crop;
      if (craved) made *= CRAVE_BONUS;
      made *= 1 + UPGRADES.tools.per * level(v, 'tools');
      const taste = a.tastes[crop];
      if (taste === 'likes') made *= 1 + UPGRADES.crates.per * level(v, 'crates');
      let ate = taste === 'dislikes' ? TRAMPLES : taste !== 'likes' ? 0 : withFriend && v.animals[a.friend].tastes[crop] === 'likes' ? EATS * 2 : EATS;
      if (ev?.kind === 'heat' && taste === 'likes') ate *= 2;
      if (ev?.kind === 'snow') { made *= SNOW_GROWTH; if (taste === 'likes') ate = 0; }
      ate = Math.round(ate * (1 - UPGRADES.fence.per * level(v, 'fence')));
      produced += made;
      eaten += ate;
      workers.push({ id, out: Math.round(made), ate, withFriend, withRival, craved });
    }
    produced = Math.round(produced);
    eaten = Math.min(eaten, produced);
    out.push({ plot, crop, produced, eaten, net: produced - eaten, workers });
  });
  return out;
}

export const dayTotal = (fields: FieldResult[]) => fields.reduce((s, f) => s + f.net, 0);

/** Plays the day: the harvest goes into the basket (the money), then it's the next morning. */
export function endDay(v: Village, assign: Assignment): FieldResult[] {
  const fields = runDay(v, assign);
  for (const f of fields) {
    v.coins += f.net;
    for (const w of f.workers) (v.made ??= [])[w.id] = (v.made[w.id] ?? 0) + w.out;
  }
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
