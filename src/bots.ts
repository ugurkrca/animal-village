// Two simple players to measure the economy: careful knows every animal's taste, careless places at random.
import { CROPS, build, canPlace, clearLand, endDay, fieldCost, isComplete, landCost, makeVillage, rng, type Assignment, type Crop, type Taste, type Village } from './sim';

const VALUE: Record<Taste, number> = { likes: 12, wontEat: 10, dislikes: -6 }; // a lone worker's net

function careful(v: Village): Assignment {
  const assign: Assignment = {};
  // fill the best spots first: every (animal, field) pair by value, highest first
  const pairs = v.animals.flatMap((a) =>
    v.plots.flatMap((p, plot) => (p.kind === 'field' ? [{ id: a.id, plot, val: VALUE[a.tastes[p.crop]] }] : [])),
  );
  pairs.sort((x, y) => y.val - x.val);
  for (const { id, plot, val } of pairs) if (val > 0 && assign[id] == null && canPlace(v, assign, id, plot)) assign[id] = plot;
  return assign;
}

function careless(v: Village, r: () => number): Assignment {
  const assign: Assignment = {};
  const fields = v.plots.flatMap((p, i) => (p.kind === 'field' ? [i] : []));
  for (const a of v.animals) {
    const plot = fields[Math.floor(r() * fields.length)];
    if (canPlace(v, assign, a.id, plot)) assign[a.id] = plot;
  }
  return assign;
}

/** Spend as soon as possible: build on cleared land, else clear more. */
function shop(v: Village, chooseCrop: () => Crop) {
  for (;;) {
    const empty = v.plots.findIndex((p) => p.kind === 'empty');
    const locked = v.plots.findIndex((p) => p.kind === 'locked');
    if (empty >= 0 && v.harvest >= fieldCost(v)) build(v, empty, chooseCrop());
    else if (empty < 0 && locked >= 0 && v.harvest >= landCost(v)) clearLand(v, locked);
    else return;
  }
}

const score = (v: Village, c: Crop) => v.animals.reduce((s, a) => s + VALUE[a.tastes[c]], 0);

/** Days a policy takes to fill every plot (capped at 200). */
export function daysToComplete(seed: number, policy: 'careful' | 'careless'): number {
  const v = makeVillage(seed);
  const r = rng(seed * 31 + 7);
  while (!isComplete(v) && v.day < 200) {
    const assign = policy === 'careful' ? careful(v) : careless(v, r);
    endDay(v, assign);
    const randomCrop = () => CROPS[Math.floor(r() * CROPS.length)];
    // careful builds the crop its animals would work best
    const bestCrop = () => CROPS.reduce((b, c) => (score(v, c) > score(v, b) ? c : b));
    shop(v, policy === 'careful' ? bestCrop : randomCrop);
  }
  return v.day - 1;
}
