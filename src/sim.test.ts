import { describe, expect, it } from 'vitest';
import { daysToComplete } from './bots';
import { build, clearLand, endDay, fieldCost, landCost, makeVillage, runDay } from './sim';

describe('village', () => {
  it('is the same village for the same seed', () => {
    expect(makeVillage(42)).toEqual(makeVillage(42));
    expect(makeVillage(42)).not.toEqual(makeVillage(43));
  });

  it('starts with a corn field, two cleared plots and two animals', () => {
    const v = makeVillage(1);
    expect(v.plots.map((p) => p.kind)).toEqual(['field', 'empty', 'empty', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked']);
    expect(v.animals).toHaveLength(2);
  });

  it('a field costs harvest, brings a newcomer and raises the next price', () => {
    const v = makeVillage(1);
    v.harvest = 100;
    const price = fieldCost(v);
    expect(build(v, 3, 'apple')).toBeNull(); // locked land
    const newcomer = build(v, 1, 'apple');
    expect(newcomer?.id).toBe(2);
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
      expect(v.animals).toHaveLength(10);
      for (const a of v.animals) {
        if (a.friend >= 0) expect(v.animals[a.friend].friend).toBe(a.id);
        if (a.rival >= 0) expect(v.animals[a.rival].rival).toBe(a.id);
        expect(a.friend === a.rival && a.friend >= 0).toBe(false);
      }
    }
  });

  it('a pig that likes corn eats some, with a liking friend eats double; a hater tramples', () => {
    const v = makeVillage(1);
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

  // The whole game rests on this: listening to the animals must pay.
  it('a careful village fills in about 15-25 days, a careless one takes 30% longer', () => {
    const median = (p: 'careful' | 'careless') => {
      const d = Array.from({ length: 100 }, (_, i) => daysToComplete(i + 1, p)).sort((x, y) => x - y);
      return d[50];
    };
    const careful = median('careful'), careless = median('careless');
    expect(careful).toBeGreaterThanOrEqual(15);
    expect(careful).toBeLessThanOrEqual(25);
    expect(careless / careful).toBeGreaterThan(1.3);
  });
});
