import { describe, expect, it } from 'vitest';
import { CROPS, FIELD_CAP, bestDay, dayTotal, makeVillage, rng, runDay, type Assignment } from './sim';

describe('village', () => {
  it('is the same village for the same seed', () => {
    expect(makeVillage(42)).toEqual(makeVillage(42));
    expect(makeVillage(42)).not.toEqual(makeVillage(43));
  });

  it('gives everyone a friend and a rival who are someone else', () => {
    for (let seed = 1; seed < 50; seed++) {
      const v = makeVillage(seed);
      for (const a of v) {
        expect(v[a.friend].friend).toBe(a.id);
        expect(v[a.rival].rival).toBe(a.id);
        expect(a.friend).not.toBe(a.id);
        expect(a.rival).not.toBe(a.friend);
      }
    }
  });

  it('a pig on corn it likes eats some, with a liking friend eats double', () => {
    const v = makeVillage(1);
    v[0].tastes.corn = 'likes';
    v[1].tastes.corn = 'likes';
    v[0].friend = 1; v[1].friend = 0; v[0].rival = 2; v[1].rival = 3;
    const alone = runDay(v, { 0: 'corn' })[0];
    expect(alone).toMatchObject({ produced: 18, eaten: 6, net: 12 });
    const pair = runDay(v, { 0: 'corn', 1: 'corn' })[0];
    expect(pair.eaten).toBe(24);
  });

  // The whole game rests on this: careful choices must beat careless ones by a lot.
  it('knowing the animals beats random assignment by at least 40%', () => {
    let best = 0, random = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const v = makeVillage(seed);
      best += bestDay(v);
      const r = rng(seed * 7);
      for (let t = 0; t < 20; t++) {
        const assign: Assignment = {};
        for (const a of v) {
          const crop = CROPS[Math.floor(r() * CROPS.length)];
          assign[a.id] = v.filter((b) => assign[b.id] === crop).length < FIELD_CAP ? crop : null;
        }
        random += dayTotal(runDay(v, assign)) / 20;
      }
    }
    expect(best / random).toBeGreaterThan(1.4);
  });
});
