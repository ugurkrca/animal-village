// Simple players to measure the economy.
//   careful:  knows every animal's taste; grows early, saves for the fox late
//   careless: places at random, same grow-then-save plan (does listening matter?)
//   greedy:   knows every taste but keeps spending until the fox comes (does saving matter?)
//   spammer:  places at random, never builds, just ends days
import {
  CRAVE_BONUS, CROPS, FIELD_CAP, cravings, MAX_FARMERS, SEASON_DAYS, build, canPlace, clearLand, endDay, fieldCost, hire, hireCost, landCost,
  makeVillage, rng, sellField, worth, level, upgradeCost, buyUpgrade, UPGRADE_MAX,
  type Assignment, type Crop, type Taste, type Village,
} from './sim';

export type Policy = 'careful' | 'greedy' | 'careless' | 'spammer';
const SAVE_DAYS = 5; // the last days of a season go to the fox's price
const VALUE: Record<Taste, number> = { likes: 12, wontEat: 10, dislikes: -6 }; // a lone worker's net

function knowing(v: Village): Assignment {
  const assign: Assignment = {}, crave = cravings(v); // knowing players follow today's cravings too
  // fill the best spots first: every (animal, field) pair by value, highest first
  const pairs = v.animals.flatMap((a) =>
    v.plots.flatMap((p, plot) => (p.kind === 'field' ? [{ id: a.id, plot, val: VALUE[a.tastes[p.crop]] * (crave[a.id] === p.crop ? CRAVE_BONUS : 1) }] : [])),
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

/** Spends while `ok()` allows: careful-style hires when everyone has a good spot and there's room, builds when someone is idle. */
function shop(v: Village, chooseCrop: () => Crop, ok: () => boolean, r: () => number, randomly: boolean) {
  for (let guard = 0; guard < 20 && ok(); guard++) {
    const empty = v.plots.findIndex((p) => p.kind === 'empty');
    const locked = v.plots.findIndex((p) => p.kind === 'locked');
    const options = [
      v.coins >= hireCost(v) && v.animals.length < MAX_FARMERS && 'hire',
      empty >= 0 && v.coins >= fieldCost(v) && 'build',
      empty < 0 && locked >= 0 && v.coins >= landCost(v) && 'clear',
      ...(['tools', 'crates', 'fence'] as const).filter((u) => level(v, u) < UPGRADE_MAX && v.coins >= upgradeCost(v, u)).map((u) => `up:${u}`),
    ].filter(Boolean) as string[];
    if (!options.length) return;
    let act: string;
    if (randomly) act = options[Math.floor(r() * options.length)];
    else {
      const placed = Object.values(knowing(v)).filter((p) => p != null).length;
      const idle = v.animals.length - placed;
      const room = v.plots.filter((p) => p.kind === 'field').length * FIELD_CAP - placed;
      act = idle === 0 && room > 0 && options.includes('hire') ? 'hire'
        : options.includes('build') ? 'build' : options.includes('clear') ? 'clear'
        : options.find((o) => o.startsWith('up:')) ?? ''; // spare coins go to grandpa's shed
      if (!act) return;
    }
    if (act.startsWith('up:')) buyUpgrade(v, act.slice(3) as 'tools');
    else if (act === 'hire') hire(v);
    else if (act === 'build') build(v, empty, chooseCrop());
    else clearLand(v, locked);
  }
}

const score = (v: Village, c: Crop) => v.animals.reduce((s, a) => s + VALUE[a.tastes[c]], 0);

/** Plays one season; returns what the village has for the fox at the end (crops in the basket). */
export function playSeason(seed: number, policy: Policy, days = SEASON_DAYS, v: Village = makeVillage(seed)): number {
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
    shop(v, policy === 'careless' ? randomCrop : bestCrop, () => growing, r, policy === 'careless');
  }
  return worth(v);
}

/** Share of villages (seeds 1..n) where a policy can pay the fox `store` coins. */
export function survivalRate(policy: Policy, n = 200, days = SEASON_DAYS, store = 320): number {
  let ok = 0;
  for (let seed = 1; seed <= n; seed++) if (playSeason(seed, policy, days) >= store) ok++;
  return ok / n;
}
