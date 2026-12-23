// Simple players to measure the economy.
//   careful:  knows every animal's taste; grows early in the season, saves for winter late
//   careless: places at random, same grow-then-save plan (does listening matter?)
//   greedy:   knows every taste but keeps spending until winter (does saving matter?)
//   spammer:  places at random, never builds, just ends days
import {
  CROPS, SEASON_DAYS, WINTER_STORE, build, canPlace, clearLand, endDay, fieldCost, landCost, makeVillage, rng, sellField,
  type Assignment, type Crop, type Taste, type Village,
} from './sim';

export type Policy = 'careful' | 'greedy' | 'careless' | 'spammer';
const SAVE_DAYS = 5; // the last days of a season go to the winter store
const VALUE: Record<Taste, number> = { likes: 12, wontEat: 10, dislikes: -6 }; // a lone worker's net

function knowing(v: Village): Assignment {
  const assign: Assignment = {};
  // fill the best spots first: every (animal, field) pair by value, highest first
  const pairs = v.animals.flatMap((a) =>
    v.plots.flatMap((p, plot) => (p.kind === 'field' ? [{ id: a.id, plot, val: VALUE[a.tastes[p.crop]] }] : [])),
  );
  pairs.sort((x, y) => y.val - x.val);
  for (const { id, plot, val } of pairs) if (val > 0 && assign[id] == null && canPlace(v, assign, id, plot)) assign[id] = plot;
  return assign;
}

function random(v: Village, r: () => number): Assignment {
  const assign: Assignment = {};
  const fields = v.plots.flatMap((p, i) => (p.kind === 'field' ? [i] : []));
  for (const a of v.animals) {
    const plot = fields[Math.floor(r() * fields.length)];
    if (canPlace(v, assign, a.id, plot)) assign[a.id] = plot;
  }
  return assign;
}

/** Buys land and fields while `ok(cost)` allows it. */
function shop(v: Village, chooseCrop: () => Crop, ok: (cost: number) => boolean) {
  for (;;) {
    const empty = v.plots.findIndex((p) => p.kind === 'empty');
    const locked = v.plots.findIndex((p) => p.kind === 'locked');
    if (empty >= 0 && v.harvest >= fieldCost(v) && ok(fieldCost(v))) build(v, empty, chooseCrop());
    else if (empty < 0 && locked >= 0 && v.harvest >= landCost(v) && ok(landCost(v))) clearLand(v, locked);
    else return;
  }
}

const score = (v: Village, c: Crop) => v.animals.reduce((s, a) => s + VALUE[a.tastes[c]], 0);

/** Plays one season; returns the winter store at the end. */
export function playSeason(seed: number, policy: Policy, days = SEASON_DAYS, store = WINTER_STORE): number {
  const v = makeVillage(seed);
  const r = rng(seed * 31 + 7);
  while (v.day <= days) {
    const assign = policy === 'careful' || policy === 'greedy' ? knowing(v) : random(v, r);
    // on the last day, careful cashes in fields nobody is working
    if (policy === 'careful' && v.day === days) v.plots.forEach((p, plot) => {
      if (p.kind === 'field' && !Object.values(assign).includes(plot)) sellField(v, plot);
    });
    endDay(v, assign);
    if (policy === 'spammer') continue;
    const bestCrop = () => CROPS.reduce((b, c) => (score(v, c) > score(v, b) ? c : b));
    const randomCrop = () => CROPS[Math.floor(r() * CROPS.length)];
    // grow while a new field still has time to pay for itself, then save for winter
    const growing = policy === 'greedy' || days - v.day + 1 > SAVE_DAYS;
    shop(v, policy === 'careless' ? randomCrop : bestCrop, () => growing);
  }
  return v.harvest;
}

/** Share of villages (seeds 1..n) where a policy survives winter. */
export function survivalRate(policy: Policy, n = 200, days = SEASON_DAYS, store = WINTER_STORE): number {
  let ok = 0;
  for (let seed = 1; seed <= n; seed++) if (playSeason(seed, policy, days, store) >= store) ok++;
  return ok / n;
}
