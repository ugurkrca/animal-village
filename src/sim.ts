// Pure rules: no DOM. A village is plain JSON and fully determined by its seed and your choices.

export const CROPS = ['corn', 'carrot', 'apple', 'bean'] as const; // every farm grows these
export const CARD_CROPS = ['pumpkin', 'strawberry', 'wheat'] as const; // unlocked by a card after a won season
export type Crop = (typeof CROPS)[number] | (typeof CARD_CROPS)[number];
export const SPECIES = ['pig', 'sheep', 'horse', 'cow'] as const;
export const CARD_SPECIES = ['goat', 'donkey', 'rabbit'] as const;
export type Species = (typeof SPECIES)[number] | (typeof CARD_SPECIES)[number];
/** A card offered after a won season: a new animal joins the barn, or a new crop can be built. */
export type Card = (typeof CARD_SPECIES)[number] | (typeof CARD_CROPS)[number];
export const CARDS: readonly Card[] = [...CARD_SPECIES, ...CARD_CROPS];
export type Taste = 'likes' | 'dislikes' | 'wontEat';

/** A species' usual favourite: a hint, not a rule. */
export const FAVORITE: Record<Species, Crop> = { pig: 'corn', sheep: 'bean', horse: 'apple', cow: 'carrot', goat: 'apple', donkey: 'carrot', rabbit: 'carrot' };
const LOVER: Record<Crop, Species> = { corn: 'pig', bean: 'sheep', apple: 'horse', carrot: 'cow', pumpkin: 'pig', strawberry: 'sheep', wheat: 'horse' };
const PUMPKIN_EVERY = 3, PUMPKIN_PAY = 4; // a pumpkin field pays x4 on every 3rd day it's worked, nothing before: a third more than 3 normal days, for the wait
const STRAWBERRY_GROWTH = 1.2, WHEAT_GROWTH = 0.8; // x1.5 made strawberries an auto-pick (a lover nets 21 vs 10-12)
const DONKEY_SAME = 2, DONKEY_MOVED = 0.5; // a donkey on yesterday's field works double; moved to another, half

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
  /** The field it worked yesterday (the donkey cares). */
  last?: number | null;
}

export type Plot = { kind: 'locked' } | { kind: 'empty' } | { kind: 'field'; crop: Crop; /** pumpkins: days worked so far */ grown?: number };

export interface Village {
  seed: number;
  day: number;
  coins: number; // crops in the basket: they are the money (fields, farmers, land and upgrades cost crops); the truck takes them to the fox on the last day
  season: number; // 1, 2, ... each won season the fox comes back for more
  foxPrice: number; // what the fox wants on the last day of this season
  /** Grandpa's gadgets you own, each on a field (plot index) or waiting in the shed (null). At most GADGET_SLOTS. */
  gadgets?: Partial<Record<Gadget, number | null>>;
  /** This season, for the newspaper: crops each farmer grew (by animal id). */
  made?: number[];
  plots: Plot[];
  animals: Animal[];
  built: number; // fields built so far (prices rise with it)
  cleared: number; // plots of land cleared so far
  hired?: number; // farmers hired so far (prices rise with it; missing in old saves = 0)
  /** Cards taken after won seasons: new animals that may arrive, new crops that can be built. */
  cards?: Card[];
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
export const FOX = { base: 460, perSeason: 1.4, perSize: 0.1 }; // bots (cravings, gadgets): careful wins seasons 1-3 ~81/71/59%, spending everything ~61%, random ~6%
const FESTIVAL_FRIEND_BONUS = 1.6;

/** Grandpa's gadgets: each sits on one field and changes only that field, and each has a catch. Exported for balance scripts. */
export const GADGETS = {
  scarecrow: { cost: 40 }, // nobody snacks on its field, but the field grows 20% less
  sprinkler: { cost: 60 }, // its field grows double every day, but nothing at all on snow days
  radio: { cost: 50 }, // everyone on its field works +30%, but rivals there fight twice as hard
  trough: { cost: 30 }, // snackers on its field eat from the trough instead: 3 crops a day when anyone does
  horseshoe: { cost: 40 }, // a craving met on its field pays x3, but cravings met anywhere else pay nothing extra
  beehive: { cost: 50 }, // the fields beside it grow +25%, but animals on its own field work half
};
export type Gadget = keyof typeof GADGETS;
export const GADGET_ORDER = Object.keys(GADGETS) as Gadget[]; // = the columns of sprites/gadgets.png
export const GADGET_SLOTS = 2;
const SCARECROW_GROWTH = 0.8, RADIO_BONUS = 1.3, TROUGH_FEED = 3, HORSESHOE_CRAVE = 3, BEE_BONUS = 1.25, BEE_OWN = 0.5;
const STOCK = 3, RESTOCK_DAYS = 5;
const PLOT_COLS = 3; // the farm's plots are a 3-wide grid
export const owned = (v: Village) => GADGET_ORDER.filter((g) => g in (v.gadgets ?? {}));
/** The gadget standing on a plot, if any. */
export const gadgetOn = (v: Village, plot: number) => owned(v).find((g) => v.gadgets![g] === plot);
/** Plots touching side by side: left, right, above or below (not corners). */
export const beside = (a: number, b: number) => (Math.abs(a - b) === 1 && Math.floor(a / PLOT_COLS) === Math.floor(b / PLOT_COLS)) || Math.abs(a - b) === PLOT_COLS;
/** What grandpa has in his shed to sell: 3 of the gadgets, new stock every 5 days (days 1, 6, 11). Same village and day: same stock. */
export function shedStock(v: Village): Gadget[] {
  const r = rng(v.seed * 733 + v.season * 9001 + Math.floor((v.day - 1) / RESTOCK_DAYS) * 37), pool = [...GADGET_ORDER], out: Gadget[] = [];
  while (out.length < STOCK) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
/** Buys a gadget in stock: it waits on grandpa's shelf until you put it on a field. */
export function buyGadget(v: Village, g: Gadget): boolean {
  if (g in (v.gadgets ?? {}) || owned(v).length >= GADGET_SLOTS || !shedStock(v).includes(g) || v.coins < GADGETS[g].cost) return false;
  v.coins -= GADGETS[g].cost;
  v.gadgets = { ...v.gadgets, [g]: null };
  return true;
}
/** What grandpa pays to take a gadget back: half its price, like selling a field. */
export const gadgetRefund = (g: Gadget) => Math.floor(GADGETS[g].cost / 2);
/** Sells a gadget back to grandpa for half its price; returns the crops you got. */
export function sellGadget(v: Village, g: Gadget): number {
  if (!(g in (v.gadgets ?? {}))) return 0;
  delete v.gadgets![g];
  v.coins += gadgetRefund(g);
  return gadgetRefund(g);
}
/** Moves a gadget onto a field (one per field: a gadget already there swaps places) or into the shed (null). */
export function moveGadget(v: Village, g: Gadget, plot: number | null): boolean {
  if (!(g in (v.gadgets ?? {})) || (plot !== null && v.plots[plot]?.kind !== 'field')) return false;
  const other = plot === null ? undefined : gadgetOn(v, plot);
  if (other && other !== g) v.gadgets![other] = v.gadgets![g]!;
  v.gadgets![g] = plot;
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
function arrive(v: Village, crop: Crop, only?: Species): Animal {
  const id = v.animals.length;
  const r = rng(v.seed * 7919 + id);
  const pool = [...SPECIES, ...CARD_SPECIES.filter((s) => v.cards?.includes(s))];
  const roll = r() < ARRIVAL_LOVES_CROP ? LOVER[crop] : pick(pool, r); // drawn either way, so old villages stay the same
  const species = only ?? roll;
  const tastes = {} as Record<Crop, Taste>;
  const hints = {} as Record<Crop, boolean>;
  for (const c of CROPS) {
    tastes[c] = rollTaste(r, FAVORITE[species] === c);
    hints[c] = r() < HINT_CHANCE;
  }
  const used = new Set(v.animals.map((a) => a.name));
  const free = NAMES.filter((n) => !used.has(n));
  const a: Animal = { id, name: free.length ? pick(free, r) : `Critter ${id}`, species, tastes, hints, friend: -1, rival: -1 };
  for (const c of CARD_CROPS) if (v.cards?.includes(c)) learnCrop(v, a, c);
  fixTastes(a);
  // pair with someone still waiting for a friend / a rival (never the same one)
  const lonely = v.animals.filter((b) => b.friend === -1);
  if (lonely.length) {
    const b = pick(lonely, r);
    a.friend = b.id; b.friend = id;
  }
  const calm = v.animals.filter((b) => b.rival === -1 && b.id !== a.friend && b.species !== 'goat');
  if (calm.length && species !== 'goat') { // a goat has no rival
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
    + owned(v).length; // gadgets make the farm worth more to him too
  return Math.round(FOX.base * FOX.perSeason ** v.season * (1 + FOX.perSize * Math.max(0, size - 2)));
}

/** After a paid season: the fox takes his coins and comes back next season for more, more still if the farm grew. */
/** Its taste for a card crop: strawberries everyone loves, wheat nobody minds, pumpkins it's down to the animal. */
function learnCrop(v: Village, a: Animal, c: Crop) {
  const r = rng(v.seed * 4241 + a.id * 31 + CARD_CROPS.indexOf(c as never));
  a.tastes[c] = c === 'strawberry' ? 'likes' : c === 'wheat' ? 'wontEat' : rollTaste(r, false);
  a.hints[c] = r() < HINT_CHANCE;
  fixTastes(a);
}
/** The rabbit's trait shows in its tastes: it always snacks on carrots. */
function fixTastes(a: Animal) {
  if (a.species === 'rabbit') a.tastes.carrot = 'likes';
}
/** The crops this farm can build. */
export const cropsOf = (v: Village): Crop[] => [...CROPS, ...CARD_CROPS.filter((c) => v.cards?.includes(c))];
/** After a won season: up to 3 cards not taken yet (same village and season: same offer). */
export function cardOffer(v: Village): Card[] {
  if (!seasonOver(v) || !foxPaid(v)) return [];
  const full = v.animals.length >= MAX_FARMERS; // a full barn: only crop cards
  const r = rng(v.seed * 2953 + v.season * 811), pool = CARDS.filter((c) => !v.cards?.includes(c) && !(full && (CARD_SPECIES as readonly string[]).includes(c))), out: Card[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
/** Takes an offered card: a new animal joins the barn now (and may arrive again when hiring), or a new crop can be built. */
export function takeCard(v: Village, card: Card): boolean {
  if (!cardOffer(v).includes(card)) return false;
  v.cards = [...(v.cards ?? []), card];
  if ((CARD_SPECIES as readonly string[]).includes(card)) arrive(v, 'corn', card as Species);
  else for (const a of v.animals) learnCrop(v, a, card as Crop);
  return true;
}

export function nextSeason(v: Village): boolean {
  if (!seasonOver(v) || !foxPaid(v)) return false;
  v.coins -= v.foxPrice;
  v.foxPrice = nextFoxPrice(v);
  v.season++;
  v.made = [];
  for (const a of v.animals) a.last = null; // a new season: the donkey starts fresh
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
  const g = gadgetOn(v, plot);
  if (g) v.gadgets![g] = null; // its gadget goes back to the shed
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
  const others = v.animals.filter((a) => a.id !== id && assign[a.id] === plot);
  if (v.animals[id]?.species === 'rabbit') return !others.some((a) => a.species === 'rabbit'); // tiny: fits as an extra, one per field
  return others.filter((a) => a.species !== 'rabbit').length < FIELD_CAP;
}

export function runDay(v: Village, assign: Assignment): FieldResult[] {
  const out: FieldResult[] = [];
  v.plots.forEach((p, plot) => {
    if (p.kind !== 'field') return;
    const crop = p.crop;
    const here = new Set(v.animals.filter((a) => assign[a.id] === plot).map((a) => a.id));
    let produced = 0, eaten = 0;
    const workers: WorkerResult[] = [];
    const ev = v.event, crave = cravings(v), g = gadgetOn(v, plot), shoe = v.gadgets?.horseshoe;
    const bees = v.gadgets?.beehive != null && beside(v.gadgets.beehive, plot);
    let fed = false; // the trough fed someone today
    for (const id of here) {
      const a = v.animals[id];
      const goat = [...here].some((id2) => id2 !== id && v.animals[id2].species === 'goat'); // the goat is everyone's friend
      const withFriend = here.has(a.friend) || goat || (a.species === 'goat' && here.size > 1), withRival = here.has(a.rival);
      let made = BASE * OUTPUT[a.tastes[crop]];
      if (withFriend) made *= ev?.kind === 'festival' ? FESTIVAL_FRIEND_BONUS : FRIEND_BONUS;
      if (withRival) made *= RIVAL_PENALTY;
      if (crop === 'strawberry') made *= STRAWBERRY_GROWTH;
      if (crop === 'wheat') made *= WHEAT_GROWTH;
      if (a.species === 'donkey' && a.last != null) made *= a.last === plot ? DONKEY_SAME : DONKEY_MOVED;
      const rain = ev?.kind === 'rain' && ev.crop === crop;
      if (rain || g === 'sprinkler') made *= 2; // a sprinkler on a rainy field: still just double
      const craved = crave[id] === crop;
      if (craved) made *= shoe == null ? CRAVE_BONUS : g === 'horseshoe' ? HORSESHOE_CRAVE : 1;
      if (g === 'scarecrow') made *= SCARECROW_GROWTH;
      if (g === 'radio') made *= withRival ? RADIO_BONUS * RIVAL_PENALTY : RADIO_BONUS;
      if (g === 'beehive') made *= BEE_OWN;
      if (bees) made *= BEE_BONUS;
      const taste = a.tastes[crop];
      let ate = taste === 'dislikes' ? TRAMPLES : taste !== 'likes' ? 0 : withFriend && v.animals[a.friend].tastes[crop] === 'likes' ? EATS * 2 : EATS;
      if (ev?.kind === 'heat' && taste === 'likes') ate *= 2;
      if (ev?.kind === 'snow') { made *= SNOW_GROWTH; if (taste === 'likes') ate = 0; }
      if (ev?.kind === 'snow' && g === 'sprinkler') made = 0; // frozen
      if (taste === 'likes' && ate > 0 && (g === 'scarecrow' || g === 'trough')) { fed ||= g === 'trough'; ate = 0; }
      produced += made;
      eaten += ate;
      workers.push({ id, out: Math.round(made), ate, withFriend, withRival, craved });
    }
    if (fed) eaten += TROUGH_FEED;
    if (crop === 'pumpkin' && here.size) { // nothing until every 3rd day of work, then everything x4: a flat third more for the wait
      const pay = ((p.grown ?? 0) + 1) % PUMPKIN_EVERY === 0, k = pay ? PUMPKIN_PAY : 0;
      for (const w of workers) { w.out *= k; w.ate *= k; }
      produced *= k;
      eaten *= k;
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
    const p = v.plots[f.plot];
    if (p.kind === 'field' && p.crop === 'pumpkin' && f.workers.length) p.grown = (p.grown ?? 0) + 1;
  }
  for (const a of v.animals) a.last = assign[a.id] ?? null;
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
