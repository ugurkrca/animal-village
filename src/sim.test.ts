import { describe, expect, it } from 'vitest';
import { survivalRate } from './bots';
import { awayBonus, build, clearLand, dailySeed, endDay, fieldCost, landCost, makeVillage, runDay, seasonOver, sellField } from './sim';

/** A village with two farmers (the second drawn in by a new field), store emptied again. */
function twoFarmers(seed: number) {
  const v = makeVillage(seed);
  v.harvest = 1000;
  build(v, 1, 'apple');
  v.harvest = 0;
  return v;
}

describe('village', () => {
  it('is the same village for the same seed', () => {
    expect(makeVillage(42)).toEqual(makeVillage(42));
    expect(makeVillage(42)).not.toEqual(makeVillage(43));
  });

  it('starts with a corn field, two cleared plots and one farmer who can work the corn', () => {
    for (let seed = 1; seed < 200; seed++) {
      const v = makeVillage(seed);
      expect(v.plots.map((p) => p.kind)).toEqual(['field', 'empty', 'empty', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked']);
      expect(v.animals).toHaveLength(1);
      expect(v.animals[0].tastes.corn).not.toBe('dislikes'); // no dead starts
    }
  });

  it('a field costs harvest, brings a newcomer and raises the next price', () => {
    const v = makeVillage(1);
    v.harvest = 100;
    const price = fieldCost(v);
    expect(build(v, 3, 'apple')).toBeNull(); // locked land
    const newcomer = build(v, 1, 'apple');
    expect(newcomer?.id).toBe(1);
    expect(v.harvest).toBe(100 - price);
    expect(fieldCost(v)).toBeGreaterThan(price);
    v.harvest = 0;
    expect(build(v, 2, 'bean')).toBeNull(); // can't afford
    v.harvest = landCost(v);
    expect(clearLand(v, 3)).toBe(true);
    expect(v.harvest).toBe(0);
  });

  it('friends and rivals stay paired both ways as animals arrive', () => {
    for (let seed = 1; seed < 40; seed++) {
      const v = makeVillage(seed);
      v.harvest = 1e6;
      for (let p = 1; p < 9; p++) {
        clearLand(v, p);
        build(v, p, 'corn');
      }
      expect(v.animals).toHaveLength(9);
      for (const a of v.animals) {
        if (a.friend >= 0) expect(v.animals[a.friend].friend).toBe(a.id);
        if (a.rival >= 0) expect(v.animals[a.rival].rival).toBe(a.id);
        expect(a.friend === a.rival && a.friend >= 0).toBe(false);
      }
    }
  });

  it('a pig that likes corn eats some, with a liking friend eats double; a hater tramples', () => {
    const v = twoFarmers(1);
    const [a, b] = v.animals;
    a.tastes.corn = b.tastes.corn = 'likes';
    a.friend = 1; b.friend = 0; a.rival = b.rival = -1;
    expect(runDay(v, { 0: 0 })[0]).toMatchObject({ produced: 18, eaten: 6, net: 12 });
    expect(runDay(v, { 0: 0, 1: 0 })[0].eaten).toBe(24);
    a.tastes.corn = 'dislikes';
    expect(runDay(v, { 0: 0 })[0]).toMatchObject({ produced: 3, net: 0 });
    expect(endDay(v, { 0: 0 })[0].net).toBe(0);
    expect(v.day).toBe(2);
  });

  // The whole game rests on this: listening and saving must pay, and spamming "End day" must not.
  it('a careful village survives winter most of the time; careless, greedy and spamming ones mostly do not', () => {
    const careful = survivalRate('careful', 150), careless = survivalRate('careless', 150);
    const greedy = survivalRate('greedy', 150), spammer = survivalRate('spammer', 150);
    expect(careful).toBeGreaterThan(0.75);
    expect(careless).toBeLessThan(careful / 2); // listening matters
    expect(greedy).toBeLessThan(careful - 0.25); // saving matters
    expect(spammer).toBe(0); // just pressing End day never works
  });

  it("today's village is the same all day and different tomorrow", () => {
    expect(dailySeed('2026-12-23')).toBe(dailySeed('2026-12-23'));
    expect(dailySeed('2026-12-23')).not.toBe(dailySeed('2026-12-24'));
    expect(dailySeed('2026-12-23')).toBeLessThan(1_000_000);
  });

  it('the away gift counts only steady workers and never advances the day', () => {
    const v = twoFarmers(1);
    const [a, b] = v.animals;
    a.tastes.corn = 'wontEat';
    b.tastes.corn = 'likes';
    a.friend = b.friend = a.rival = b.rival = -1;
    expect(awayBonus(v, { 0: 0, 1: 0 })).toBe(10); // only a's steady 10, not b's 18 minus snacks
    expect(awayBonus(v, { 1: 0 })).toBe(0);
    expect(v.day).toBe(1);
    expect(v.harvest).toBe(0);
  });

  it('selling a field gives back half the last price (more on market day), and the last field cannot be sold', () => {
    const v = twoFarmers(1); // corn + apple, built = 1
    v.event = null;
    expect(sellField(v, 0)).toBe(Math.round(fieldCost({ ...v, built: 0 }) * 0.5));
    expect(v.plots[0].kind).toBe('empty');
    expect(v.built).toBe(0);
    expect(sellField(v, 1)).toBe(0); // only one field left
    v.harvest = 1000; build(v, 0, 'corn');
    v.event = { kind: 'market' };
    expect(sellField(v, 0)).toBe(Math.round(fieldCost({ ...v, built: 0 }) * 0.8));
  });

  it('morning events: rain doubles a crop, a grumpy farmer stays home; same village, same events', () => {
    const v = twoFarmers(3), [a] = v.animals;
    const assign = { [a.id]: 0 };
    v.event = null;
    const normal = runDay(v, assign)[0].produced;
    v.event = { kind: 'rain', crop: 'corn' };
    expect(runDay(v, assign)[0].produced).toBe(normal * 2);
    v.event = { kind: 'grumpy', animal: a.id };
    expect(runDay(v, assign)[0].workers).toHaveLength(0);
    const events = (seed: number) => { const w = makeVillage(seed); const out = []; while (!seasonOver(w)) { endDay(w, {}); out.push(w.event?.kind ?? '-'); } return out.join(','); };
    expect(events(5)).toBe(events(5));
    expect(events(5).split(',').filter((k) => k !== '-').length).toBeGreaterThan(1);
  });
});
