import { describe, expect, it } from 'vitest';
import { survivalRate } from './bots';
import { awayBonus, build, clearLand, hire, hireCost, MAX_FARMERS, dailySeed, endDay, fieldCost, landCost, makeVillage, runDay, seasonOver, sellField, sellValue, rescueValue, cravings, CRAVE_BONUS, worth, foxPaid, nextSeason, FOX, shedStock, buyGadget, moveGadget, sellGadget, GADGETS, CROPS, CARDS, cardOffer, takeCard, cropsOf, canPlace, type Gadget, type Crop, type Assignment } from './sim';

/** A village with two farmers (corn and apple fields, a second farmer hired), store emptied again. */
function twoFarmers(seed: number) {
  const v = makeVillage(seed);
  v.coins = 1000;
  build(v, 1, 'apple');
  hire(v);
  v.coins = 0;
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

  it('a field costs coins and raises the next price; hiring brings a newcomer and costs more each time', () => {
    const v = makeVillage(1);
    v.coins = 100;
    const price = fieldCost(v);
    expect(build(v, 3, 'apple')).toBe(false); // locked land
    expect(build(v, 1, 'apple')).toBe(true);
    expect(v.animals).toHaveLength(1); // a field alone brings nobody
    expect(v.coins).toBe(100 - price);
    expect(fieldCost(v)).toBeGreaterThan(price);
    const wage = hireCost(v);
    expect(hire(v)?.id).toBe(1);
    expect(hireCost(v)).toBeGreaterThan(wage);
    v.coins = 0;
    expect(build(v, 2, 'bean')).toBe(false); // can't afford
    expect(hire(v)).toBeNull();
    v.coins = 1e6;
    while (hire(v));
    expect(v.animals).toHaveLength(MAX_FARMERS);
    v.coins = landCost(v);
    expect(clearLand(v, 3)).toBe(true);
    expect(v.coins).toBe(0);
  });

  it('friends and rivals stay paired both ways as animals arrive', () => {
    for (let seed = 1; seed < 40; seed++) {
      const v = makeVillage(seed);
      v.coins = 1e6;
      for (let p = 1; p < 9; p++) {
        clearLand(v, p);
        build(v, p, 'corn');
        hire(v);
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
  it('a careful village pays the fox most of the time; careless, greedy and spamming ones mostly do not', () => {
    const run = (p: Parameters<typeof survivalRate>[0]) => survivalRate(p, 150, 15, FOX.base);
    const careful = run('careful'), careless = run('careless'), greedy = run('greedy'), spammer = run('spammer');
    expect(careful).toBeGreaterThan(0.75);
    expect(careless).toBeLessThan(careful / 2); // listening matters
    expect(greedy).toBeLessThan(careful - 0.15); // saving matters (gadgets capped at 2 make blind spending less wasteful than old upgrades)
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
    expect(v.coins).toBe(0);
  });

  it('the harvest goes straight into the basket, which is the money the fox wants', () => {
    const v = makeVillage(3);
    endDay(v, { 0: 0 });
    expect(v.coins).toBeGreaterThan(0);
    expect(worth(v)).toBe(v.coins);
  });

  it("grandpa's gadgets: stock rotates, 2 slots, one per field, and each has its upside and its catch", () => {
    const v = makeVillage(3);
    v.coins = 1000; v.event = null;
    build(v, 1, 'apple'); build(v, 2, 'carrot');
    const stocks = [1, 6, 11].map((day) => { v.day = day; return shedStock(v).join(); });
    expect(new Set(stocks).size).toBeGreaterThan(1); // new stock every 5 days
    v.day = 1;
    expect(shedStock(v)).toHaveLength(3);
    const [a, b, c] = shedStock(v);
    expect(buyGadget(v, a)).toBe(true);
    expect(buyGadget(v, a)).toBe(false); // own it already
    expect(buyGadget(v, b)).toBe(true);
    expect(buyGadget(v, c)).toBe(false); // both slots full
    expect([v.gadgets![a], v.gadgets![b]]).toEqual([null, null]); // they wait on grandpa's shelf
    moveGadget(v, a, 1); moveGadget(v, b, 0);
    expect(moveGadget(v, a, 5)).toBe(false); // only on a field
    moveGadget(v, b, 1);
    expect([v.gadgets![a], v.gadgets![b]]).toEqual([0, 1]); // one per field: b moved onto a's field, a took b's
    sellField(v, 1);
    expect(v.gadgets![b]).toBe(null); // its field was sold: back to the shed
    const coins = v.coins;
    expect(sellGadget(v, b)).toBe(Math.floor(GADGETS[b].cost / 2)); // sold back for half
    expect([v.coins - coins, b in v.gadgets!, buyGadget(v, c)]).toEqual([GADGETS[b].cost / 2 | 0, false, true]); // room again

    // each gadget's effect on one animal alone on field 0, compared with no gadget
    const w = makeVillage(5);
    w.event = null; w.day = 1; // day 1: no cravings
    const pig = w.animals[0];
    const crop = (t: string) => CROPS.find((c) => pig.tastes[c] === t)!;
    const day = (g: Gadget | null, c: Crop, at = 0) => {
      w.plots[0] = { kind: 'field', crop: c }; w.plots[1] = { kind: 'field', crop: c };
      w.gadgets = g ? { [g]: at } : {};
      return runDay(w, { [pig.id]: 0 })[0];
    };
    const steady = day(null, crop('wontEat')), snacked = day(null, crop('likes'));
    expect(snacked.eaten).toBeGreaterThan(0);
    expect(day('scarecrow', crop('likes')).eaten).toBe(0);
    expect(day('scarecrow', crop('wontEat')).produced).toBeLessThan(steady.produced);
    expect(day('sprinkler', crop('wontEat')).produced).toBe(steady.produced * 2);
    w.event = { kind: 'snow' }; expect(day('sprinkler', crop('wontEat')).produced).toBe(0); w.event = null;
    expect(day('radio', crop('wontEat')).produced).toBeGreaterThan(steady.produced);
    expect(day('trough', crop('likes')).eaten).toBe(3); // eats from the trough: a flat 3
    expect(day('beehive', crop('wontEat')).produced).toBeLessThan(steady.produced); // its own field works half
    expect(day('beehive', crop('wontEat'), 1).produced).toBeGreaterThan(steady.produced); // the field beside it: +25%
  });

  it('cards after a won season: 3 offered, a new animal or crop, each with its twist', () => {
    const v = makeVillage(6);
    expect(cardOffer(v)).toEqual([]); // not before the fox is paid
    v.day = 16; v.coins = v.foxPrice;
    const offer = cardOffer(v);
    expect(offer).toHaveLength(3);
    expect(cardOffer(v)).toEqual(offer); // same village, same season: same offer
    const packed = structuredClone(v);
    while (packed.animals.length < MAX_FARMERS) { packed.coins += 1000; hire(packed); }
    packed.coins = packed.foxPrice;
    expect(cardOffer(packed).every((c) => ['pumpkin', 'strawberry', 'wheat'].includes(c))).toBe(true); // a full barn: crop cards only
    expect(takeCard(v, CARDS.find((c) => !offer.includes(c))!)).toBe(false); // only what's offered

    // every card, taken one by one (each season offers 3 of what's left)
    const w = makeVillage(6);
    for (let s = 0; cardOffer(Object.assign(w, { day: 16, coins: w.foxPrice })).length; s++) {
      expect(takeCard(w, cardOffer(w)[0])).toBe(true);
      expect(nextSeason(w)).toBe(true);
    }
    expect([...w.cards!].sort()).toEqual([...CARDS].sort());
    expect(cropsOf(w)).toHaveLength(7);
    const of = (sp: string) => w.animals.find((a) => a.species === sp)!;
    const goat = of('goat');
    expect(goat.rival).toBe(-1); // a goat has no rival...
    expect(w.animals.some((a) => a.rival === goat.id)).toBe(false);
    const stranger = w.animals.find((a) => a.id !== goat.friend && a !== goat && a.species !== 'rabbit')!;
    w.event = null; w.day = 1;
    const shared = runDay(w, { [goat.id]: 0, [stranger.id]: 0 })[0].workers;
    expect(shared.every((x) => x.withFriend)).toBe(true); // ...and everyone's friend: both get the friend bonus
    expect(of('rabbit').tastes.carrot).toBe('likes'); // a rabbit always snacks on carrots
    for (const a of w.animals) expect([a.tastes.strawberry, a.tastes.wheat]).toEqual(['likes', 'wontEat']);

    // the rabbit fits on a full field as an extra, one per field
    const pair = w.animals.filter((a) => a.species !== 'rabbit').slice(0, 2), rabbit = of('rabbit');
    const full: Assignment = { [pair[0].id]: 0, [pair[1].id]: 0 };
    expect(canPlace(w, full, rabbit.id, 0)).toBe(true);
    expect(canPlace(w, { ...full, [rabbit.id]: 0 }, w.animals.find((a) => !pair.includes(a) && a !== rabbit)!.id, 0)).toBe(false);

    // the donkey: x2 on yesterday's field, x0.5 moved to another
    w.event = null; w.day = 1; w.gadgets = {};
    w.plots[0] = { kind: 'field', crop: 'wheat' }; w.plots[1] = { kind: 'field', crop: 'wheat' };
    const donkey = of('donkey'), out = (last: number | null) => { donkey.last = last; return runDay(w, { [donkey.id]: 0 })[0].workers[0].out; };
    expect(out(0)).toBe(out(null) * 2);
    expect(out(1)).toBe(Math.round(out(null) / 2));

    // pumpkins: nothing for 2 days of work, then x4 (a third more than 3 normal days)
    w.plots[0] = { kind: 'field', crop: 'pumpkin' }; w.plots[1] = { kind: 'field', crop: 'corn' };
    donkey.tastes.corn = donkey.tastes.pumpkin; donkey.last = null;
    const normal = runDay(w, { [donkey.id]: 1 }).find((f) => f.plot === 1)!.net; // a normal day's work, same taste
    const days = [0, 1, 2].map(() => { const r = endDay(w, { [donkey.id]: 0 }).find((f) => f.plot === 0)!; donkey.last = null; return r.net; });
    expect(days.slice(0, 2)).toEqual([0, 0]);
    expect(days[2]).toBe(normal * 4); // eaten x4 too: a flat third more than 3 normal days
  });

  it('the fox collects at the end of a season and comes back next season for more', () => {
    const v = makeVillage(3);
    v.day = 16;
    v.coins = FOX.base - 1;
    expect(foxPaid(v)).toBe(false);
    expect(nextSeason(v)).toBe(false);
    v.coins += 5;
    expect(foxPaid(v)).toBe(true);
    expect(nextSeason(v)).toBe(true);
    expect([v.season, v.day, v.coins]).toEqual([2, 1, 4]);
    expect(v.foxPrice).toBeGreaterThan(FOX.base);
  });

  it('selling a field gives back half the last price (more on market day), and the last field cannot be sold', () => {
    const v = twoFarmers(1); // corn + apple, built = 1
    v.event = null;
    expect(sellField(v, 0)).toBe(Math.round(fieldCost({ ...v, built: 0 }) * 0.5));
    expect(v.plots[0].kind).toBe('empty');
    expect(v.built).toBe(0);
    expect(sellField(v, 1)).toBe(0); // only one field left
    v.coins = 1000; build(v, 0, 'corn');
    v.event = { kind: 'market' };
    expect(sellField(v, 0)).toBe(Math.round(fieldCost({ ...v, built: 0 }) * 0.8));
  });

  it('last chance: selling every field but one adds up the falling sell prices, and changes nothing', () => {
    const v = makeVillage(3);
    v.coins = 1000; build(v, 1, 'apple'); build(v, 2, 'carrot'); // 3 fields
    const before = JSON.stringify(v), first = sellValue(v);
    const rescue = rescueValue(v);
    expect(JSON.stringify(v)).toBe(before); // only a what-if
    expect(sellField(v, 1) + sellField(v, 2)).toBe(rescue);
    expect(rescue).toBeGreaterThan(first);
    expect(rescueValue(v)).toBe(0); // one field left: nothing to sell
  });

  it('cravings: never for a hated crop, none with one crop, double output when followed', () => {
    const v = makeVillage(4);
    v.day = 5;
    expect(cravings(v)).toEqual({}); // one crop: no choice to make
    v.coins = 1000; build(v, 1, 'apple'); build(v, 2, 'carrot'); hire(v); hire(v); hire(v); v.event = null;
    let seen = 0;
    for (let day = 2; day <= 15; day++) {
      v.day = day;
      const c = cravings(v);
      expect(Object.keys(c).length).toBeLessThanOrEqual(2);
      for (const [id, crop] of Object.entries(c)) {
        seen++;
        expect(v.animals[Number(id)].tastes[crop!]).not.toBe('dislikes');
        const plot = v.plots.findIndex((p) => p.kind === 'field' && p.crop === crop);
        const on = (r: ReturnType<typeof runDay>) => r.find((f) => f.plot === plot)!.workers[0];
        const w = on(runDay(v, { [id]: plot }));
        expect(w.craved).toBe(true);
        v.day = 1; // no cravings on day 1: the same placement without the bonus
        expect(on(runDay(v, { [id]: plot })).out * CRAVE_BONUS).toBeCloseTo(w.out, -1);
        v.day = day;
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('morning events: rain doubles a crop; same village, same events', () => {
    const v = twoFarmers(3), [a] = v.animals;
    const assign = { [a.id]: 0 };
    v.event = null;
    const normal = runDay(v, assign)[0].produced;
    v.event = { kind: 'rain', crop: 'corn' };
    expect(runDay(v, assign)[0].produced).toBe(normal * 2);
    const events = (seed: number) => { const w = makeVillage(seed); const out = []; while (!seasonOver(w)) { endDay(w, {}); out.push(w.event?.kind ?? '-'); } return out.join(','); };
    expect(events(5)).toBe(events(5));
    expect(events(5).split(',').filter((k) => k !== '-').length).toBeGreaterThan(1);
  });
});
