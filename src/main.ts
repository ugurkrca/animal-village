// Squares-and-text prototype: tap an animal, then a field. Tap cleared land to build, overgrown land to clear it.
import { ARRIVAL_LINE, LINES } from './lines';
import { duckMusic, musicOff, muted, play, playInOrder, setMusicOff, setMuted, stopScene, unlock, type Sound } from './sfx';
import {
  cropsOf, cardOffer, takeCard, CARD_SPECIES, type Card, FOX, MAX_FARMERS, SEASON_DAYS, awayBonus, foxPaid, nextSeason, nextFoxPrice, rescueValue, cravings, worth, buyGadget, sellGadget, gadgetRefund, moveGadget, beside, gadgetOn, owned, shedStock, GADGETS, GADGET_ORDER, GADGET_SLOTS, type Gadget, build, canPlace, hire, hireCost, clearLand, dailySeed, dayTotal, endDay, fieldCost, landCost,
  makeVillage, rng, seasonOver, sellField, sellValue, type DayEvent,
  type Animal, type Assignment, type Crop, type FieldResult, type Taste, type Village,
} from './sim';

const CROP_NAME: Record<Crop, string> = { corn: 'corn', carrot: 'carrots', apple: 'apples', bean: 'green beans', pumpkin: 'pumpkins', strawberry: 'strawberries', wheat: 'wheat' };
const FIELD_NAME: Record<Crop, string> = { corn: 'Corn field', carrot: 'Carrot patch', apple: 'Apple orchard', bean: 'Bean rows', pumpkin: 'Pumpkin patch', strawberry: 'Strawberry bed', wheat: 'Wheat field' };
const TASTE_NOTE: Record<Taste, string> = { likes: 'eats it', dislikes: 'tramples', wontEat: 'safe' };
const SAVE_KEY = 'animal-village-save';

const DAILY_KEY = 'animal-village-daily'; // best days per daily date

interface Save { v: Village; assign: Assignment; known: string[]; daily?: string; lastVisit?: string; lastChance?: boolean }

let v: Village, assign: Assignment, known: Set<string>, daily: string | undefined;
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

// The day plays out in phases before the report: sprouts, work, snacks and stomps, harvest. Tap to skip.
const PHASE_MS = [700, 900, 1800, 0, 1600]; // sunrise, work, snacks, (harvest waits on the basket), night // ~8.5 s: end-of-turn shows feel good short
const SKY = ['dawn', 'day', 'day', 'dusk', 'night']; // the sky over each phase (see #sky in index.html)
let show: { phase: number; before: number; timers: number[]; fields: FieldResult[]; left: Set<number>; gained: number } | null = null;
let selected: number | null = null, menu: number | null = null, bubble = '', report: FieldResult[] | null = null;
let morning = false; // the animals talk about yesterday until you start the new day

// sprite sheet rows (see scripts/clean_sprites.py)
const ROW = { idle: 0, walk: 1, work: 2, eat: 3, grumpy: 4, happy: 5 } as const;
const sprite = (a: Animal, row: number) =>
  `<span class="sprite" data-row="${row}" style="background-image:url(sprites/${a.species}.png);--row:${row}"></span>`;

/** What an animal on a field looks like: after a day it shows how that day went there. */
function fieldRow(a: Animal, plot: number) {
  if (show && show.phase < 2) return ROW.work;
  const worked = report?.find((f) => f.plot === plot)?.workers.some((w) => w.id === a.id);
  const crop = cropAt(plot);
  if (!worked || !crop) return ROW.work;
  return a.tastes[crop] === 'likes' ? ROW.eat : a.tastes[crop] === 'dislikes' ? ROW.grumpy : ROW.work;
}

const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ v, assign, known: [...known], daily, lastVisit: today(), lastChance } satisfies Save));
/** Day 15 is over and the truck has gone (not while you're still selling fields to make up the difference). */
const over = () => seasonOver(v) && !lastChance;
// the last chance: short after the final harvest, but selling fields could still pay the fox; the truck waits until you send it
let lastChance = false;
const lastChanceText = () => `<b>The fox wants ${v.foxPrice - worth(v)} more crops!</b> Tap fields to sell them, then send the truck.`;

function start(seed: number, dailyDate?: string) {
  v = makeVillage(seed);
  daily = dailyDate;
  assign = {}; known = new Set(); selected = menu = null; report = null;
  const goal = `The fox wants <b>${v.foxPrice}</b> crops by day ${SEASON_DAYS}, when the truck takes the basket to town, or he takes the farm. Crops also pay for farmers and fields, so save enough!`;
  bubble = daily ? `<b>Today's village.</b> Everyone gets these same animals today. ${goal}` : goal;
  history.replaceState(null, '', `?seed=${seed}`);
  save();
  render();
}

function load() {
  const urlSeed = Number(new URLSearchParams(location.search).get('seed'));
  try {
    const s: Save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (s && (!urlSeed || s.v.seed === urlSeed)) {
      ({ v, assign, daily } = s);
      lastChance = !!s.lastChance;
      if (seasonOver(v) && !lastChance) endAt = -Infinity; // reopened after the fox came: straight to the paper
      const old = v as unknown as { harvest?: number; basket?: Record<Crop, number> };
      if (v.coins == null) Object.assign(v, { coins: old.harvest ?? 0, season: 1, foxPrice: FOX.base }); // from before the fox
      if (old.basket) { v.coins += Object.values(old.basket).reduce((a, b) => a + b, 0); delete old.basket; } // from the daily-truck days: crops are the money now
      if ((v.event?.kind as string) === 'grumpy') v.event = null; // that event was cut
      const ups = (v as unknown as { upgrades?: Record<string, number> }).upgrades; // upgrades became gadgets: give back what they cost
      if (ups) { for (const [u, n] of Object.entries(ups)) for (let i = 0; i < n; i++) v.coins += (u === 'fence' ? 30 : 40) * 2 ** i; delete (v as { upgrades?: unknown }).upgrades; }
      known = new Set(s.known);
      bubble = `Welcome back. Day ${v.day}.`;
      // once per calendar day, steady workers bring in a day's harvest; never in a daily village (fair scores)
      const away = new URLSearchParams(location.search).has('away'); // ?away tries it without waiting a day
      if ((away || (s.lastVisit && s.lastVisit < today())) && !daily && !seasonOver(v)) {
        const gift = awayBonus(v, assign);
        if (gift > 0) {
          v.coins += gift;
          bubble = `<b>While you were away</b>, your steady workers brought in <b>+${gift}</b> crops.`;
        }
      }
      save();
      history.replaceState(null, '', `?seed=${v.seed}`);
      return render();
    }
  } catch { /* a broken save starts a new village */ }
  start(urlSeed || Math.floor(Math.random() * 1e6));
}

const fill = (line: string, vars: Record<string, string>) => line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? k);
const line = (a: Animal, crop: Crop, n: number) => {
  const pool = LINES[a.species][a.tastes[crop]];
  return fill(pool[n % pool.length], { crop: CROP_NAME[crop] });
};
const say = (a: Animal, crop: Crop, n: number) => `${a.name}: "${line(a, crop, n)}"`;

const EVENT_ICON: Record<DayEvent['kind'], number> = { rain: 0, heat: 1, market: 2, festival: 3, snow: 4 }; // column in sprites/events.png
/** Today's event as a sky icon with a short tag. */
function eventTag(e: DayEvent) {
  switch (e.kind) {
    case 'rain': return `${CROP_NAME[e.crop][0].toUpperCase()}${CROP_NAME[e.crop].slice(1)} ×2`;
    case 'heat': return 'Snackers ×2';
    case 'market': return 'Fields sell high';
    case 'festival': return 'Friends ×2';
    case 'snow': return 'No snacking';
  }
}

/** The whole story of today's event (tap the sky icon). */
function eventText(e: DayEvent) {
  switch (e.kind) {
    case 'rain': return `<b>Rain today!</b> The ${FIELD_NAME[e.crop]} grows double.`;
    case 'heat': return '<b>Hot day!</b> Snackers eat twice as much today.';
    case 'market': return `<b>Market day!</b> A field sold back today fetches more.`;
    case 'festival': return '<b>Harvest festival!</b> Friends working side by side do even better today.';
    case 'snow': return '<b>Snow day!</b> Everything grows less, but it is too cold to snack: nobody eats today.';
  }
}
const cropAt = (plot: number) => { const p = v.plots[plot]; return p.kind === 'field' ? p.crop : null; };

function place(id: number, plot: number | null) {
  selected = null;
  const a = v.animals[id];
  if (plot === null) {
    assign[id] = null;
    play('drop');
    bubble = '';
    return;
  }
  const crop = cropAt(plot);
  if (!crop) { bubble = 'Build a field there first.'; return; }
  if (!canPlace(v, assign, id, plot)) { bubble = 'Only two animals fit on a field.'; return; }
  assign[id] = plot;
  play('drop');
  learned('drag');
  placed = { id, at: performance.now() }; // the clue (an emote) comes before the mistake: its taste if known or hinted, else "?"
  if (cravings(v)[id] === crop) play('collect'); // a craving met: a happy chime with the gold glow
  bubble = '';
}

function tapPlot(plot: number) {
  const p = v.plots[plot];
  if (selected !== null) return place(selected, plot);
  menu = null;
  if (p.kind === 'empty') { menu = plot; bubble = `Build here for ${fieldCost(v)} crops. More crops, more chances to give each farmer one they like.`; }
  else if (p.kind === 'field') { menu = plot; bubble = `Sell the ${FIELD_NAME[p.crop]}? You get back <b>${sellValue(v)}</b>, less than it cost. Its farmers stay in the village.`; }
  else if (p.kind === 'locked') {
    const cost = landCost(v);
    const ok = clearLand(v, plot);
    if (ok) play('clear');
    bubble = ok ? 'Land cleared. Tap it to build a field.' : `Clearing this land costs ${cost} crops.`;
  }
}

function sellHere() {
  if (menu === null) return;
  const p = v.plots[menu], plot = menu;
  const gain = sellField(v, plot);
  menu = null;
  if (!gain || p.kind !== 'field') { bubble = 'You need to keep at least one field.'; return; }
  play('coins');
  for (const a of v.animals) if (assign[a.id] === plot) assign[a.id] = null;
  bubble = `Sold the ${FIELD_NAME[p.crop]} for <b>${gain}</b>. Its farmers head back to the barn.`;
  if (lastChance) bubble = foxPaid(v) ? `<b>That's enough!</b> Send the truck.` : lastChanceText();
}

function buildHere(crop: Crop) {
  if (menu === null) return;
  const ok = build(v, menu, crop);
  if (ok) play('build');
  bubble = ok ? `The ${FIELD_NAME[crop]} is ready. Hire farmers at the barn.` : `Not enough crops (${fieldCost(v)} needed).`;
  menu = null;
}

let menuGadget: Gadget | null = null; // the gadget the GADGET_MENU is about
const HIRE_MENU = -1, SHED_MENU = -3, GADGET_MENU = -4; // `menu` holds a plot index, or one of these
/** Each gadget: its name, then its upside and its catch as short tags (no sentences to read). */
const GADGET_TAG: Record<Gadget, [string, string, string]> = {
  scarecrow: ['Scarecrow', 'No snacking', 'Grows ×0.8'],
  sprinkler: ['Sprinkler', 'Grows ×2', 'Snow: ×0'],
  radio: ['Radio', 'Work ×1.3', 'Rivals fight ×2'],
  trough: ['Trough', 'Snackers eat hay', 'Costs 3/day'],
  horseshoe: ['Horseshoe', 'Craving here ×3', 'Elsewhere ×1'],
  beehive: ['Beehive', 'Fields around ×1.25', 'Its field ×0.5'], // around = left, right, above, below: tapping it lights them up
};
const gadgetIcon = (g: Gadget) => `<i class="gadget-icon" style="background-position:${GADGET_ORDER.indexOf(g) * 100 / (GADGET_ORDER.length - 1)}% 0"></i>`;
const gadgetText = (g: Gadget) => `${gadgetIcon(g)} <b>${GADGET_TAG[g][0]}</b> <span class="up">${GADGET_TAG[g][1]}</span> <span class="down">${GADGET_TAG[g][2]}</span>`;
/** A gadget standing on the map: drag it to another field, or onto grandpa's shelf. */
const gadgetChip = (g: Gadget) => `<button class="gadget" data-gadget="${g}" aria-label="${GADGET_TAG[g][0]}: ${GADGET_TAG[g][1]}, ${GADGET_TAG[g][2]}">${gadgetIcon(g)}</button>`;

/** The barn is where farmers are hired: an unknown animal each time. */
function hireHere() {
  if (v.animals.length >= MAX_FARMERS) { bubble = `The barn is full: ${MAX_FARMERS} farmers. No room for more, not even from a card.`; return; }
  const cost = hireCost(v), a = hire(v);
  if (!a) { bubble = `Hiring a farmer costs ${cost} crops.`; return; }
  play('coins');
  bubble = fill(ARRIVAL_LINE, { name: a.name, species: a.species });
}

// Emotes: little bubbles over an animal's head say what text used to (taste, friend, rival) at a glance.
// Values: [column, row] in sprites/emotes.png
const EMOTE = { love: [0, 0], ok: [1, 0], hate: [2, 0], unknown: [0, 1], friend: [1, 1], rival: [2, 1] } as const;
type Emote = keyof typeof EMOTE;
const TASTE_EMOTE: Record<Taste, Emote> = { likes: 'love', wontEat: 'ok', dislikes: 'hate' };
/** Its taste for a crop once tried (or hinted), else a question mark. */
const tasteEmote = (a: Animal, crop: Crop): Emote => known.has(`${a.id}:${crop}`) || a.hints[crop] ? TASTE_EMOTE[a.tastes[crop]] : 'unknown';
const emotes = (kinds: Emote[], delay: number, cls = '') =>
  `<span class="emotes ${cls}" style="animation-delay:${delay.toFixed(2)}s">${kinds.map((k) => `<i class="emote" style="background-position:-${EMOTE[k][0] * 32}px -${EMOTE[k][1] * 32}px"></i>`).join('')}</span>`;
let placed: { id: number; at: number } | null = null; // the animal just put on a field shows its emote for a moment
const PLACED_EMOTE = 2.5;

const notes = (a: Animal) =>
  cropsOf(v).filter((c) => known.has(`${a.id}:${c}`)).map((c) => `${c} ${TASTE_NOTE[a.tastes[c]]}`).join(' · ') || 'nothing known yet';

function chip(a: Animal) {
  const plot = assign[a.id];
  const row = selected === a.id ? ROW.happy : plot == null ? ROW.idle : fieldRow(a, plot);
  // during the show the reaction appears over the animal, field by field
  let say = show?.phase === 2 && plot != null && (row === ROW.eat || row === ROW.grumpy)
    ? emotes([row === ROW.eat ? 'love' : 'hate'], fieldOrder(plot) * 0.3) : '';
  // the next morning, each farmer who worked shows how it went: its taste, and a friend or rival beside it
  const worked = morning && !show ? report?.find((f) => f.workers.some((w) => w.id === a.id)) : undefined;
  const w = worked?.workers.find((x) => x.id === a.id);
  if (worked && w) say = emotes([TASTE_EMOTE[a.tastes[worked.crop]], ...(w.withFriend ? ['friend' as const] : []), ...(w.withRival ? ['rival' as const] : [])], 0.2 + a.id * 0.3);
  const crop = plot != null ? cropAt(plot) : null;
  if (!show && placed?.id === a.id && crop && since(placed.at) < PLACED_EMOTE) say = emotes([tasteEmote(a, crop)], -since(placed.at), 'fade');
  // today's craving: a thought bubble with the crop; it glows gold once the animal is on that crop (x2 today)
  const want = !show && !over() && !lastChance ? cravings(v)[a.id] : undefined;
  const met = want != null && crop === want && (v.gadgets?.horseshoe == null || gadgetOn(v, assign[a.id]!) === 'horseshoe'); // a horseshoe elsewhere: no bonus
  const crave = want ? `<span class="crave ${met ? 'met' : ''}"><i style="background-image:url(sprites/crops/${want}-mature.png)"></i></span>` : '';
  return `<button class="chip ${selected === a.id ? 'sel' : ''}" data-animal="${a.id}" aria-label="${a.name} the ${a.species}${want ? `, craving ${CROP_NAME[want]}` : ''}">
    ${say}${crave}${sprite(a, row)}<span class="name">${a.name}</span></button>`;
}

/** How the old couple feel: cheering if the farm is saved, worried if you're behind the fox's pace, else rocking calmly. */
function elderMood(): 'calm' | 'worried' | 'cheer' {
  if (seasonOver(v)) return foxPaid(v) ? 'cheer' : 'worried';
  const pace = v.foxPrice * (v.day - 1) / SEASON_DAYS * 0.85; // a little slack: the first days are slow
  return v.day > 3 && worth(v) < pace ? 'worried' : 'calm';
}
const ELDER_LINES: Record<'grandma' | 'grandpa', Record<'calm' | 'worried' | 'cheer', string[]>> = {
  grandma: {
    calm: ['Oh, look at them go. Aren\'t they darlings?', 'I\'ll bake something for the hard workers tonight.', 'Wear a hat out there, dear, the sun is strong.'],
    worried: ['Oh dear... will it be enough for that fox?', 'I can\'t bear to think of leaving this place.', 'Maybe we shouldn\'t spend so much, dear.'],
    cheer: ['We get to stay! Oh, you wonderful animals!', 'Pie for everyone! Pie!'],
  },
  grandpa: {
    calm: ['Back in my day, we grew corn as tall as the barn.', 'Hmph. Not bad. Not bad at all.', 'That pig works harder than I ever did.'],
    worried: ['That fox... I should have read the small print.', 'Hmm. We need more in the basket, and fast.', 'Fifty years on this farm. Fifty years.'],
    cheer: ['Ha! Go on, run back to the city, you fox!', 'Best farmhands in the whole valley!'],
  },
};
let talking: 'grandma' | 'grandpa' | null = null, talkTimer = 0;

// Moments that play out over a few seconds survive re-renders by starting their CSS animation "already elapsed"
let foxAt = 0, endAt = 0;
const since = (t: number) => (performance.now() - t) / 1000;
const TRUCK_DRIVE = 2.6, FOX_VISIT = 8, FOX_TANTRUM = 5;
/** Some mornings the fox strolls in to gloat over "his" farm, then leaves. */
const foxVisits = () => !daily && v.day >= 4 && v.day <= SEASON_DAYS - 2 && rng(v.seed * 17 + v.season * 101 + v.day * 31)() < 0.2;
const FOX_LINES = ['Nice little farm. Shame if it were... mine.', 'Tick tock, old-timers. Tick tock.', "I'll take the orchard. And the barn. And the pond.", 'Counting the days. Are you counting crops?'];

/** The truck waits all season and drives the whole basket to town on the last day, before the fox counts. */
function truck() {
  const done = over() && !show;
  if (done && since(endAt) >= TRUCK_DRIVE) return '';
  return `<button class="truck ${done ? 'leaving' : ''}" data-act="truck" aria-label="The market truck" ${done ? `style="animation-delay:-${since(endAt).toFixed(2)}s"` : ''}>
    ${done ? '' : `<span class="sign">Day ${SEASON_DAYS}</span>`}<span class="body ${done ? 'loaded' : ''}"></span></button>`;
}

function fox() {
  const anim = (kind: string, t: number) => `<div class="fox ${kind}" style="animation-delay:0s,-${since(t).toFixed(2)}s,-${since(t).toFixed(2)}s"></div>`;
  const foxIn = endAt + TRUCK_DRIVE * 1000; // he steps in once the truck has gone
  if (over() && !show) return since(foxIn) < 0 ? '' : foxPaid(v) ? (since(foxIn) < FOX_TANTRUM ? anim('mad', foxIn) : '') : '<div class="fox gloat"></div>';
  return foxAt && since(foxAt) < FOX_VISIT && !show ? anim('visit', foxAt) : '';
}
/** A koi circles the pond. Re-renders resume its swim where it was (from the clock), so it never jumps. */
const KOI_LAP = 16;
const koi = () => `<div class="pond"><button class="koi" data-act="koi" aria-label="A koi fish" style="animation-delay:-${(performance.now() / 1000 % KOI_LAP).toFixed(2)}s,0s"></button></div>`;

/** Grandpa's shed tray in the bottom panel: one box per slot, holding gadgets not on a field. Drag up onto a field, or back down to take one off. */
function tray() {
  if (!owned(v).length || show || over() || lastChance) return '';
  const waiting = owned(v).filter((g) => v.gadgets![g] == null);
  return `<div class="shelf" data-shelf aria-label="Grandpa's shed">${Array.from({ length: GADGET_SLOTS }, (_, i) =>
    `<span class="slot">${waiting[i] ? gadgetChip(waiting[i]) : ''}</span>`).join('')}</div>`;
}

/** A card's upside and catch, as short tags. */
const CARD_TAG: Record<Card, [string, string, string]> = {
  goat: ['Goat', 'Everyone\'s friend', 'No rivals either'],
  donkey: ['Donkey', 'Same field ×2', 'Moved ×0.5'],
  rabbit: ['Rabbit', 'Fits as a 3rd', 'Loves carrots'],
  pumpkin: ['Pumpkin', '×4 every 3rd day', 'Nothing between'],
  strawberry: ['Strawberry', 'Grows ×1.2', 'Everyone snacks'],
  wheat: ['Wheat', 'Nobody snacks or stomps', 'Grows ×0.8'],
};
/** After a won season: pick 1 of 3 cards for the next one (taking it starts the season). */
function cards() {
  const foxNow = nextFoxPrice(v);
  return `<div class="cards"><b>Pick one for next season</b><div class="card-row">${cardOffer(v).map((c) => {
    const w = structuredClone(v);
    takeCard(w, c);
    const more = nextFoxPrice(w) - foxNow, animal = (CARD_SPECIES as readonly string[]).includes(c);
    const pic = animal ? `<span class="card-pic" style="background-image:url(sprites/${c}.png)"></span>` : `<span class="card-pic crop" style="background-image:url(sprites/crops/${c}-mature.png)"></span>`;
    return `<button class="card" data-card="${c}">${pic}<b>${CARD_TAG[c][0]}</b><span class="up">${CARD_TAG[c][1]}</span>${CARD_TAG[c][2] ? `<span class="down">${CARD_TAG[c][2]}</span>` : ''}${more > 0 ? `<span class="down">Fox +${more}</span>` : ''}</button>`;
  }).join('')}</div></div>`;
}

function elders() {
  const mood = elderMood();
  const row = (who: 'grandma' | 'grandpa') => talking === who ? 1 : mood === 'cheer' ? 4 : mood === 'worried' ? 3 : 2;
  return `<div class="elders">${(['grandma', 'grandpa'] as const).map((who) =>
    `<button class="elder" data-elder="${who}" aria-label="${who}"><span data-row="${row(who)}" style="background-image:url(sprites/${who}.png);--row:${row(who)};animation-delay:-${who === 'grandpa' ? 0.7 : 0}s"></span></button>`).join('')}</div>`;
}

/** The end of the season as the front page of the local paper (after the fox has had his moment). */
function newspaper(actions: string) {
  const won = foxPaid(v), made = v.made ?? [];
  const best = made.reduce((b, n, id) => ((n ?? 0) > (made[b] ?? 0) ? id : b), 0), star = v.animals[best];
  return `<div class="paper-wrap"><article class="paper">
    <header><small>Season ${v.season} · Day ${SEASON_DAYS} · Price: 1 coin</small><h1>The Valley Gazette</h1></header>
    <h2>${won ? 'LOCAL FARM SAVED!' : 'FOX BUYS OLD FARM'}</h2>
    <p class="deck">${won ? 'Fox storms off in a huff: "I\'ll get you next season!"' : 'Grandma and Grandpa leave the valley, and their animals go with them.'}</p>
    <img src="story/${won ? 'win' : 'lose'}.jpg" alt="${won ? 'The fox stomps off while the couple and the animals celebrate' : 'The couple walk away down the path, followed by their animals, while the fox holds the keys'}">
    <div class="cols">
      <p><b>Farmhand of the season:</b> ${made[best] ? `${star.name} the ${star.species}, with ${made[best]} crops grown.` : 'nobody lifted a hoof.'}</p>
      <p><b>Market report:</b> the old truck carried ${worth(v)} crops to town.</p>
      <p>${won ? `<b>The fox's next demand:</b> ${nextFoxPrice(v)} crops. "And not a single bean less!"` : `<b>The tally:</b> ${worth(v)} of the ${v.foxPrice} crops needed.`}</p>
    </div>
    ${actions}
  </article></div>`;
}

/** The last-day group photo by the barn: happy hops if the fox was paid, standing sadly if not. */
function endChip(a: Animal) {
  const row = foxPaid(v) ? ROW.happy : ROW.idle, delay = `animation-delay:-${(a.id * 0.13).toFixed(2)}s`;
  return `<span class="chip"><span class="sprite" data-row="${row}" style="background-image:url(sprites/${a.species}.png);--row:${row};${delay}"></span><span class="name">${a.name}</span></span>`;
}

/** The order a field reveals in during the show (built fields left to right, top to bottom). */
const fieldOrder = (plot: number) => v.plots.slice(0, plot).filter((p) => p.kind === 'field').length;

function plotHtml(plot: number) {
  const p = v.plots[plot];
  if (p.kind === 'locked') return `<div class="field locked" data-plot="${plot}"><span class="lock"></span><span class="tag">clear ${landCost(v)}</span></div>`;
  if (p.kind === 'empty') return `<div class="field empty" data-plot="${plot}"><span class="tag">+ build ${fieldCost(v)}</span></div>`;
  const here = over() && !show ? [] : v.animals.filter((a) => assign[a.id] === plot); // in winter they're all at the barn
  // three rows of crops; after a day, a row shows the damage: chewed if someone ate, flattened if someone stomped
  const day = report?.find((f) => f.plot === plot);
  const tastes = day?.workers.map((w) => v.animals[w.id].tastes[p.crop]) ?? [];
  const row = (stage: string) => `url(sprites/crops/${p.crop}-${stage}.png)`;
  const phase = show?.phase ?? 9;
  const rows = phase === 0 ? Array(4).fill(row('sprout'))
    : phase === 1 ? [row('growing'), row('growing'), row('growing'), row('sprout')]
    : [row('mature'), tastes.includes('likes') ? row('eaten') : row('mature'), row('mature'), tastes.includes('dislikes') ? row('trampled') : row('growing')];
  const ripe = show?.phase === 3 && show.left.has(plot) ? 'ripe' : '';
  const rain = !show && v.event?.kind === 'rain' && v.event.crop === p.crop ? 'rain' : '';
  const hive = menu === GADGET_MENU && menuGadget === 'beehive' ? v.gadgets?.beehive : null; // tapped: light up the fields it helps
  const buzz = hive != null && beside(hive, plot) ? 'buzz' : '';
  return `<div class="field ${selected !== null ? 'target' : ''} ${rain} ${ripe} ${buzz}" data-plot="${plot}" style="--r1:${rows[0]};--r2:${rows[1]};--r3:${rows[2]};--r4:${rows[3]}">
    <span class="tag">${FIELD_NAME[p.crop]}${p.crop === 'pumpkin' ? ` ${'●'.repeat((p.grown ?? 0) % 3)}${'○'.repeat(3 - (p.grown ?? 0) % 3)}` : ''}</span>${gadgetOn(v, plot) ? gadgetChip(gadgetOn(v, plot)!) : ''}<div class="crew">${here.map(chip).join('')}</div></div>`;
}

/** What the barn says when everyone is out working: a different line each day. */
const EMPTY_BARN = [
  'Everyone is out in the fields!', 'Just hay and a mouse in here.', 'All hooves on deck!',
  'The barn cat has the place to itself.', 'Quiet... too quiet.', 'Not a single snout in sight.',
  'Somebody left the hay all messy.', 'The barn is taking a nap.',
];

/** The sun and moon breathe on their own (CSS); every few seconds the visible one does its trick (row 2 of its sheet). */
window.setInterval(() => {
  const face = document.getElementById(document.body.dataset.sky === 'night' || document.body.hasAttribute('data-winter') ? 'moon' : 'sun');
  if (!face || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  face.style.setProperty('--r', '1');
  window.setTimeout(() => face.style.removeProperty('--r'), 1600);
}, 7000);

/** Snowflakes for the end of the season, made once; CSS only shows them in winter. */
const snow = document.getElementById('snow');
if (snow && !snow.childElementCount) snow.innerHTML = Array.from({ length: 70 }, (_, i) => {
  const r = rng(i + 1);
  return `<i style="left:${(r() * 100).toFixed(1)}%;--s:${3 + Math.floor(r() * 3)}px;animation-duration:${(5 + r() * 6).toFixed(1)}s,${(2 + r() * 2).toFixed(1)}s;animation-delay:-${(r() * 10).toFixed(1)}s,-${(r() * 3).toFixed(1)}s"></i>`;
}).join('');

function render() {
  const done = over();
  document.body.toggleAttribute('data-snowday', !show && !done && v.event?.kind === 'snow');
  const photo = done && !show; // the fox has come: everyone gathers by the barn
  const barn = photo ? v.animals.map(endChip).join('') : v.animals.filter((a) => assign[a.id] == null).map(chip).join('')
    || `<small class="empty-barn">${EMPTY_BARN[v.day % EMPTY_BARN.length]}</small>`;
  const cost = fieldCost(v);
  const buildMenu = menu === null ? ''
    : menu === HIRE_MENU
    ? `<div class="menu"><button data-act="hire-yes" ${v.coins < hireCost(v) ? 'disabled' : ''}>Hire for ${hireCost(v)}</button><button data-act="cancel">Not now</button></div>`
    : menu === SHED_MENU
    ? `<div class="menu shed">${shedStock(v).map((g) => owned(v).includes(g)
      ? `<button disabled>${gadgetText(g)}<span class="cost">✓</span></button>`
      : `<button data-buy="${g}" ${v.coins < GADGETS[g].cost || owned(v).length >= GADGET_SLOTS ? 'disabled' : ''}>${gadgetText(g)}<span class="cost">${GADGETS[g].cost}</span></button>`).join('')}
      <button data-act="cancel">Not now</button></div>`
    : menu === GADGET_MENU && menuGadget
    ? `<div class="menu"><button data-give="${menuGadget}">Sell back for ${gadgetRefund(menuGadget)}</button><button data-act="cancel">Keep it</button></div>`
    : v.plots[menu].kind === 'field'
    ? `<div class="menu"><button data-act="sell">Sell for ${sellValue(v)}</button><button data-act="cancel">Keep it</button></div>`
    : `<div class="menu">${cropsOf(v).map((c) =>
    `<button data-build="${c}" ${v.coins < cost ? 'disabled' : ''}>${FIELD_NAME[c]} (${cost})</button>`).join('')}
    <button data-act="cancel">Cancel</button></div>`;
  const event = v.event && !done && !show
    ? `<button class="sky-event" data-act="event" aria-label="${eventText(v.event).replace(/<[^>]+>/g, '')}"><span class="ev-icon" style="background-position:-${EVENT_ICON[v.event.kind] * 48}px 0"></span><span class="ev-tag">${eventTag(v.event)}</span></button>` : '';
  const best = daily ? bestDaily()[daily] : undefined;
  const paper = done && !show && since(endAt) > TRUCK_DRIVE + (foxPaid(v) ? FOX_TANTRUM : 3); // the fox has his moment, then the paper comes out
  const end = show
    ? (show.phase === 3 && show.left.size ? '' : `<button class="big skip" data-act="skip">Tap to skip</button>`)
    : done
    ? paper ? '' : since(endAt) < TRUCK_DRIVE ? `<div class="report"><b>Day ${SEASON_DAYS}!</b> The truck takes all ${worth(v)} crops to town. Beep beep!</div>` : `<div class="report">${foxPaid(v)
        ? `<b>The truck brings back ${worth(v)} crops' worth. The fox counts ${v.foxPrice} and stamps his foot.</b> "I'll get you next season!" The farm is saved, with ${worth(v) - v.foxPrice} to spare!`
        : `<b>The fox rubs his hands and takes the keys.</b> The truck brought back ${worth(v)} of the ${v.foxPrice} crops he wanted.`}${best != null ? ` Your best today: ${best >= 0 ? `${best} to spare` : 'not saved yet'}.` : ''}</div>`
    : lastChance ? `<button class="big" data-act="send">Send the truck: ${worth(v)}/${v.foxPrice}</button>`
    : `<button class="big" data-act="end">End day ${v.day}</button>`;
  const actions = `${foxPaid(v) && !daily && cardOffer(v).length ? cards() : ''}<div class="end-actions">${daily ? '<button class="big" data-act="share">Share</button>' : ''}
       ${foxPaid(v) && !daily && !cardOffer(v).length ? '<button class="big" data-act="next">Next season</button>' : ''}
       <button class="big" data-act="same">Same village</button><button class="big" data-act="new">New village</button></div>`;
  const shownDay = Math.min(show || done ? v.day - 1 : v.day, SEASON_DAYS);
  const crops = show && show.phase < 4 ? `<span class="count">${show.before}</span>` : `${v.coins}`; // counts up at harvest, stays up at night
  // the numbers live in the sky strip, around the sun
  document.getElementById('hud')!.innerHTML = `<span class="pill">Day ${shownDay}/${SEASON_DAYS}</span>
    <span class="pill right"><span class="basket"></span>${crops}<small>/${v.foxPrice}</small>${daily ? '<small> ★</small>' : ''}<br><small>for the fox</small></span>${event}`;
  document.getElementById('app')!.innerHTML = `
    <div class="farm"><div class="fence"></div>
      <div class="fields">${v.plots.map((_, i) => plotHtml(i)).join('')}</div>
      <div class="barn" data-barn><button class="barn-art" data-act="hire" aria-label="Hire a farmer for ${hireCost(v)} crops">${done ? '' : `<span class="sign">${v.animals.length >= MAX_FARMERS ? `Full ${v.animals.length}/${MAX_FARMERS}` : `+ Hire ${hireCost(v)}`}</span>`}</button><div class="crew">${barn}</div></div>
      ${elders()}${truck()}${fox()}${koi()}</div>
    ${paper ? newspaper(actions) : `<div class="dock">${tray()}${buildMenu}${(done && !show) || !bubble ? '' : `<div class="bubble">${bubble}</div>`}${end}</div>`}
    ${done || show ? '' : `<div class="links">${daily === today() ? '' : '<button class="link" data-act="daily">Play today\'s village</button>'}
      <button class="link" data-act="new">Start a new village</button>
      <button class="link" data-act="story">Story</button>
      <button class="link" data-act="sound" aria-pressed="${!muted}">Sound: ${muted ? 'off' : 'on'}</button>
      <button class="link" data-act="music" aria-pressed="${!musicOff}">Music: ${musicOff ? 'off' : 'on'}</button>
      <button class="link" data-act="auto" aria-pressed="${autoHarvest}">Auto-harvest: ${autoHarvest ? 'on' : 'off'}</button></div>`}`;
  demo();
}

// A wordless tutorial: a see-through animal glides from the barn to a field until you put one there yourself,
// and at harvest a see-through basket sweeps over the ripe fields until you swipe yourself. Each is shown until learned, once ever.
const TAUGHT_KEY = 'animal-village-taught';
const taught = (what: string) => (localStorage.getItem(TAUGHT_KEY) ?? '').split(',').includes(what);
function learned(what: string) {
  if (!taught(what)) localStorage.setItem(TAUGHT_KEY, [localStorage.getItem(TAUGHT_KEY), what].filter(Boolean).join(','));
  document.querySelector('.demo')?.remove();
}
function demo() {
  document.querySelector('.demo')?.remove();
  if (introPage >= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const centre = (el: Element | null) => { const r = el!.getBoundingClientRect(); return [r.x + r.width / 2 + scrollX, r.y + r.height / 2 + scrollY]; };
  let html = '', points: number[][] = [];
  const idle = document.querySelector<HTMLElement>('.barn [data-animal]'), field = document.querySelector('.field');
  if (!show && !over() && !taught('drag') && selected === null && idle && field && !Object.values(assign).some((p) => p != null)) {
    html = sprite(v.animals[Number(idle.dataset.animal)], ROW.walk);
    points = [centre(idle), centre(field)];
  } else if (show?.phase === 3 && show.left.size && !autoHarvest && !taught('swipe')) {
    html = '<div class="basket-ghost"></div>';
    points = [...show.left].sort((a, b) => a - b).map((p) => centre(document.querySelector(`[data-plot="${p}"]`)));
    if (points.length === 1) points.push([points[0][0] + 40, points[0][1]]); // one field: a short swipe across it
  }
  if (!html) return;
  const el = document.createElement('div');
  el.className = 'demo';
  el.innerHTML = html;
  document.body.append(el);
  const at = ([x, y]: number[], opacity: number, offset: number) => ({ transform: `translate(${x - el.offsetWidth / 2}px, ${y - el.offsetHeight / 2}px)`, opacity, offset });
  el.animate([at(points[0], 0, 0), at(points[0], 0.7, 0.12),
    ...points.slice(1).map((p, i) => at(p, 0.7, 0.12 + 0.63 * (i + 1) / (points.length - 1))), at(points[points.length - 1], 0, 1)],
  { duration: 1200 + 700 * points.length, delay: 700, iterations: Infinity, easing: 'ease-in-out' });
}


/** What the day's show says once the work starts: the funniest thing that happened. */
function eventLine(fields: FieldResult[]) {
  const events: string[] = [];
  for (const f of fields) for (const w of f.workers) {
    const a = v.animals[w.id], t = a.tastes[f.crop];
    if (t === 'likes') events.push(`<b>${a.name}</b> sits down and starts munching the ${CROP_NAME[f.crop]}!`);
    if (t === 'dislikes') events.push(`<b>${a.name}</b> is stomping all over the ${CROP_NAME[f.crop]}!`);
  }
  return events.slice(0, 2).join(' ') || 'Everyone works hard. Not a single snack.';
}

function playDay(before: number, fields: FieldResult[]) {
  const lines = ['The sun comes up. The crops wake...', 'Everyone gets to work.', eventLine(fields)];
  show = { phase: 0, before, timers: [], fields, gained: 0,
    left: new Set(fields.filter((f) => f.workers.length).map((f) => f.plot)) };
  let at = 0;
  lines.forEach((line, phase) => {
    show!.timers.push(window.setTimeout(() => {
      if (!show) return;
      show.phase = phase;
      document.body.dataset.sky = SKY[phase];
      bubble = line;
      render();
      if (phase === 0) play('rooster', { volume: 0.6 });
      if (phase === 2) for (const f of fields) for (const w of f.workers) { // munch and stomp in time with the bubbles
        const t = v.animals[w.id].tastes[f.crop];
        if (t === 'wontEat') continue;
        const at = fieldOrder(f.plot) * 0.3 + 0.1;
        play(t === 'likes' ? 'munch' : 'stomp', { delay: at, volume: 0.6 }); // animals only speak when you touch them
      }
    }, at));
    at += PHASE_MS[phase];
  });
  show.timers.push(window.setTimeout(startHarvest, at));
}

/** Harvest: the fields pop one after another on their own; swiping the basket just grabs them sooner (never waits for you). */
// Ripe fields wait for the basket; picking them automatically is an option (off by default)
const AUTO_KEY = 'animal-village-auto-harvest';
let autoHarvest = localStorage.getItem(AUTO_KEY) === '1';

function startHarvest() {
  if (!show) return;
  show.phase = 3;
  document.body.dataset.sky = SKY[3];
  bubble = !show.left.size ? 'Nothing to pick today.'
    : autoHarvest ? '<b>Harvest time!</b>'
    : `<b>Harvest time!</b> ${v.day <= 3 ? 'Swipe the basket across the ripe fields (or tap them).' : 'Grab the basket!'}`;
  render();
  if (!show.left.size) { show.timers.push(window.setTimeout(startNight, 1200)); return; }
  if (!autoHarvest) return; // they stay ripe until you pick them
  // each tick picks the next field still left (left to right, top to bottom), so swiping only ever speeds it up
  const next = () => { if (show?.left.size) collect(Math.min(...show.left)); };
  for (let i = 0; i < show.left.size; i++) show.timers.push(window.setTimeout(next, 900 + i * 450));
}

function collect(plot: number) {
  if (!show || show.phase !== 3 || !show.left.delete(plot)) return;
  if (!autoHarvest) learned('swipe'); // any pick by hand, tap or swipe
  const f = show.fields.find((x) => x.plot === plot)!;
  const el = document.querySelector(`[data-plot="${plot}"]`);
  el?.classList.remove('ripe');
  el?.insertAdjacentHTML('beforeend', `<span class="pop">+${f.produced}${f.eaten ? ` <i>-${f.eaten}</i>` : ''}</span>`);
  play('collect');
  show.gained += f.net;
  const count = document.querySelector('.count');
  if (count) count.textContent = String(show.before + show.gained);
  if (!show.left.size) {
    bubble = `<b>Harvest time!</b> <b>+${dayTotal(show.fields)}</b> into the basket.`;
    const b = document.querySelector('.bubble');
    if (b) b.innerHTML = bubble;
    show.timers.push(window.setTimeout(startNight, 800));
  }
}

function startNight() {
  if (!show) return;
  show.phase = 4;
  document.body.dataset.sky = SKY[4];
  bubble = seasonOver(v) ? 'Headlights on the path... the fox is coming.' : 'Night falls. The village sleeps...';
  render();
  play('night');
  duckMusic(true);
  show.timers.push(window.setTimeout(finishDay, PHASE_MS[4]));
}

/** Day 15's ending: the truck takes the basket to town, the fox counts, then the newspaper. */
function sendTruck() {
  lastChance = false;
  if (daily) recordDaily();
  bubble = 'The fox steps out of his car, briefcase in hand...';
  endAt = performance.now(); // before drawing: the truck, then the fox, play from this moment
  save(); render();
  const fox: [Sound, number?][] = foxPaid(v) ? [['win', 0.2], ['stomp', 0.1], ['stomp', 0.2], ['fox']] : [['lose', 0.2], ['fox_laugh']];
  playInOrder([['horn', 0.1], ['truck_go', 0.2], ['coins', 0.3], ...fox]);
  window.setTimeout(render, TRUCK_DRIVE * 1000 + 50); // the truck has gone: in comes the fox
  window.setTimeout(() => { render(); play('newspaper'); }, (TRUCK_DRIVE + (foxPaid(v) ? FOX_TANTRUM : 3)) * 1000 + 50); // truck, fox, then the newspaper
}

function finishDay() {
  if (!show) return;
  show.timers.forEach(clearTimeout);
  show = null;
  delete document.body.dataset.sky; // morning fades back in
  duckMusic(false);
  const left = SEASON_DAYS - v.day + 1, need = v.foxPrice - worth(v);
  morning = true;
  // the morning says it with pictures: emotes over the workers, the day's gain floating up at the basket; words only for the fox
  bubble = left <= 4 ? `<b>${left} day${left === 1 ? '' : 's'} until the fox comes</b>${need > 0 ? `, ${need} crops short.` : '. You have enough!'}` : '';
  if (seasonOver(v)) {
    lastChance = !foxPaid(v) && worth(v) + rescueValue(v) >= v.foxPrice;
    if (!lastChance) return sendTruck();
    bubble = lastChanceText();
    save(); render(); play('event');
    return;
  }
  render();
  const gain = dayTotal(report ?? []);
  if (gain) document.querySelector('#hud .pill.right')?.insertAdjacentHTML('beforeend', `<span class="gain">+${gain}</span>`);
  {
    if (v.event) play('event', { delay: 0.3 });
    if (foxVisits()) {
      foxAt = performance.now();
      bubble += ` <b>The fox:</b> "${FOX_LINES[v.day % FOX_LINES.length]}"`;
      playInOrder([['fox', 0.3], ['fox_laugh', 0, 0.8]], FOX_VISIT * 0.2); // mutters, then laughs while he rubs his hands
      window.setTimeout(render, FOX_VISIT * 1000);
    }
  }
}

const bestDaily = (): Record<string, number> => JSON.parse(localStorage.getItem(DAILY_KEY) ?? '{}');
function recordDaily() {
  const all = bestDaily(), spare = worth(v) - v.foxPrice;
  all[daily!] = Math.max(all[daily!] ?? -Infinity, spare);
  localStorage.setItem(DAILY_KEY, JSON.stringify(all));
}

async function share() {
  const result = foxPaid(v) ? `saved the farm from the fox with ${worth(v) - v.foxPrice} crops to spare` : `had ${worth(v)} of the fox's ${v.foxPrice} crops`;
  const text = `Animal Village ${daily}: my village ${result}. 🐷🐮🐴🐑\n${location.origin}${location.pathname}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); bubble = 'Copied! Paste it to your friends.'; render(); }
  } catch { bubble = text; render(); } // share sheet closed or clipboard blocked: show the text to copy by hand
}

// Drag and drop: hold an animal and drag it to a field or the barn. A short tap still selects.
let drag: { id: number; gadget?: Gadget; x: number; y: number; ghost: HTMLElement | null; over: HTMLElement | null } | null = null;
let dragEndedAt = 0;

/** The clue comes while you hover, before you let go: an emote over the dragged animal. */
function hoverHint(id: number, el: HTMLElement | null) {
  const crop = el?.dataset.plot != null ? cropAt(Number(el.dataset.plot)) : null;
  drag?.ghost?.querySelector('.emotes')?.remove();
  if (crop) drag?.ghost?.insertAdjacentHTML('afterbegin', emotes([tasteEmote(v.animals[id], crop)], 0));
}

let basket: HTMLElement | null = null;
function swipe(e: PointerEvent) {
  if (!basket) return;
  basket.style.transform = `translate(${e.clientX - 28}px, ${e.clientY - 40}px)`;
  const plot = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-plot]')?.dataset.plot;
  if (plot != null) collect(Number(plot));
}

document.addEventListener('pointerdown', (e) => {
  unlock(); // phones allow sound only after a touch
  if (!e.isPrimary) return; // a second finger never starts a drag
  if (drag || basket) endDrag(false); // the last drag never got its "finger up" (slid off the page, app switched): drop it
  document.querySelectorAll('.ghost').forEach((g) => g.remove());
  if (show?.phase === 3 && show.left.size && !(e.target as HTMLElement).closest('[data-act]')) {
    basket = document.createElement('div');
    basket.className = 'ghost basket-ghost';
    document.body.append(basket);
    play('swoosh');
    swipe(e);
    return;
  }
  const chipEl = (e.target as HTMLElement).closest<HTMLElement>('[data-animal]');
  if (chipEl && !seasonOver(v) && !show) drag = { id: Number(chipEl.dataset.animal), x: e.clientX, y: e.clientY, ghost: null, over: null };
  const gadEl = (e.target as HTMLElement).closest<HTMLElement>('[data-gadget]');
  if (gadEl && !over() && !show && !lastChance) drag = { id: -1, gadget: gadEl.dataset.gadget as Gadget, x: e.clientX, y: e.clientY, ghost: null, over: null };
});

document.addEventListener('pointermove', (e) => {
  if (basket) return swipe(e);
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; // still a tap
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'ghost';
    drag.ghost.innerHTML = drag.gadget ? gadgetIcon(drag.gadget) : sprite(v.animals[drag.id], ROW.walk);
    document.body.append(drag.ghost);
    document.querySelector(drag.gadget ? `[data-gadget="${drag.gadget}"]` : `[data-animal="${drag.id}"]`)?.classList.add('lifted');
    play(drag.gadget ? 'tap' : v.animals[drag.id].species, { volume: 0.7 });
  }
  drag.ghost.style.transform = `translate(${e.clientX - 24}px, ${e.clientY - 44}px)`;
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(drag.gadget ? '[data-plot], [data-shelf]' : '[data-plot], [data-barn]') ?? null;
  if (under !== drag.over) {
    drag.over?.classList.remove('hover');
    under?.classList.add('hover');
    drag.over = under;
    if (!drag.gadget) hoverHint(drag.id, under);
    if (drag.gadget === 'beehive') { // the fields it would help from here
      const at = under?.dataset.plot != null ? Number(under.dataset.plot) : -9;
      document.querySelectorAll<HTMLElement>('.field.field').forEach((f) => f.classList.toggle('buzz', !f.matches('.locked, .empty') && beside(at, Number(f.dataset.plot))));
    }
  }
});

function endDrag(drop: boolean) {
  if (basket) { basket.remove(); basket = null; dragEndedAt = performance.now(); return; }
  const d = drag;
  drag = null;
  document.querySelector('.lifted')?.classList.remove('lifted');
  document.querySelectorAll('.buzz').forEach((f) => f.classList.remove('buzz'));
  if (!d?.ghost) return; // it was a tap: the click handler takes it
  d.ghost.remove();
  dragEndedAt = performance.now();
  if (drop && d.over) {
    const plot = d.over.dataset.plot;
    if (d.gadget) { if (moveGadget(v, d.gadget, plot != null ? Number(plot) : null)) { play('drop'); bubble = ''; } }
    else place(d.id, plot != null ? Number(plot) : null);
    save();
  }
  render();
}
document.addEventListener('pointerup', () => endDrag(true));
document.addEventListener('pointercancel', () => endDrag(false));
window.addEventListener('blur', () => endDrag(false)); // switched apps or tabs mid-drag

document.addEventListener('click', (e) => {
  if (performance.now() - dragEndedAt < 300) return; // the click a drag leaves behind
  const el = e.target as HTMLElement;
  const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
  const crop = el.closest<HTMLElement>('[data-build]')?.dataset.build as Crop | undefined;
  const elder = el.closest<HTMLElement>('[data-elder]')?.dataset.elder as 'grandma' | 'grandpa' | undefined;
  const buy = el.closest<HTMLElement>('[data-buy]')?.dataset.buy as Gadget | undefined;
  const give = el.closest<HTMLElement>('[data-give]')?.dataset.give as Gadget | undefined;
  const gadget = el.closest<HTMLElement>('[data-gadget]')?.dataset.gadget as Gadget | undefined;
  const chipEl = el.closest<HTMLElement>('[data-animal]');
  const plotEl = el.closest<HTMLElement>('[data-plot]');
  const inBarn = !!el.closest('[data-barn]');
  const target = plotEl ? Number(plotEl.dataset.plot) : null;

  if (show) { // a tap skips ahead, but never past the harvest: that's the basket's job
    if (show.phase === 3 && show.left.size) return;
    if (show.phase < 3 && !autoHarvest) { show.timers.forEach(clearTimeout); show.timers = []; return startHarvest(); }
    return finishDay();
  }
  if (act === 'auto') { autoHarvest = !autoHarvest; localStorage.setItem(AUTO_KEY, autoHarvest ? '1' : ''); play('tap'); render(); return; }
  if (act === 'sound') { setMuted(!muted); if (!muted) play('tap'); render(); return; }
  if (act === 'music') { setMusicOff(!musicOff); render(); return; }
  if (act === 'story') { introPage = 0; turnPage(); return; }
  if (act === 'event' && v.event) { play('tap'); bubble = eventText(v.event); return render(); }
  // tap twice to leave mid-season (pop-up confirms are blocked in some hosts, and clumsy on phones)
  const leave = () => {
    if (seasonOver(v) || el.closest('[data-armed]')) return true;
    const btn = el.closest<HTMLElement>('[data-act]')!;
    btn.dataset.armed = '';
    btn.textContent = 'Tap again: this village will be lost';
    return false;
  };
  if (act === 'new') { if (leave()) start(Math.floor(Math.random() * 1e6)); return; }
  if (act === 'daily') { if (leave()) start(dailySeed(today()), today()); return; }
  if (act === 'same') return start(v.seed, daily);
  if (act === 'share') return void share();
  if (elder && !show) { // tap the old couple: they mumble something that fits how things are going
    const pool = ELDER_LINES[elder][elderMood()];
    bubble = `<b>${elder === 'grandma' ? 'Grandma' : 'Grandpa'}:</b> "${pool[Math.floor(Math.random() * pool.length)]}"`;
    if (elder === 'grandpa' && !seasonOver(v)) { // grandpa's shed: 3 gadgets, new stock on days 1, 6 and 11
      menu = SHED_MENU;
      const restock = Math.ceil(v.day / 5) * 5 + 1;
      bubble += owned(v).length >= GADGET_SLOTS ? ' <small>Both slots full: tap a gadget to sell it back.</small>'
        : restock <= SEASON_DAYS ? ` <small>New stock on day ${restock}.</small>` : '';
    }
    play(elder);
    talking = elder; clearTimeout(talkTimer);
    talkTimer = window.setTimeout(() => { talking = null; render(); }, 1800);
    return render();
  }
  const card = el.closest<HTMLElement>('[data-card]')?.dataset.card as Card | undefined;
  if (card && takeCard(v, card) && nextSeason(v)) {
    play('build');
    bubble = `<b>Season ${v.season}.</b> The fox will be back on day ${SEASON_DAYS}, and this time he wants <b>${v.foxPrice}</b>.`;
    save(); return render();
  }
  if (act === 'next' && nextSeason(v)) {
    play('build');
    bubble = `<b>Season ${v.season}.</b> The fox will be back on day ${SEASON_DAYS}, and this time he wants <b>${v.foxPrice}</b>.`;
    save(); return render();
  }
  if (over()) return;
  if (lastChance) { // only selling fields, or sending the truck
    if (act === 'send') return sendTruck();
    if (!(act === 'sell' || act === 'cancel' || (target != null && v.plots[target].kind === 'field'))) return;
  }
  morning = false;
  if (act === 'end') {
    play('tap');
    const before = v.coins;
    report = endDay(v, assign);
    for (const f of report) for (const w of f.workers) known.add(`${w.id}:${f.crop}`);
    selected = menu = null;
    save();
    return playDay(before, report);
  }
  else if (act === 'cancel') { menu = null; play('tap'); }
  else if (act === 'sell') sellHere();
  else if (act === 'hire') { // holding an animal: tapping the barn sends it home; otherwise offer to hire
    if (selected !== null) place(selected, null);
    else { menu = HIRE_MENU; play('tap'); bubble = v.animals.length >= MAX_FARMERS ? `The barn is full: ${MAX_FARMERS} farmers. No room for more, not even from a card.` : `Hire a new farmer for <b>${hireCost(v)}</b>? You won't know what they like until you try.`; }
  }
  else if (act === 'hire-yes') { menu = null; hireHere(); }
  else if (buy) {
    if (buyGadget(v, buy)) { play('build'); bubble = gadgetText(buy); } // it waits on grandpa's shelf: drag it to a field
    menu = null;
  }
  else if (give) { const got = sellGadget(v, give); play('coins'); bubble = `+${got}`; menu = null; menuGadget = null; }
  else if (gadget) { play('tap'); bubble = gadgetText(gadget); menu = GADGET_MENU; menuGadget = gadget; } // tap a gadget: what it does, and sell it back
  else if (act === 'koi') { // a little plop and a ring on the water where it was tapped
    play('drop', { volume: 0.6 });
    const pond = document.querySelector('.pond')!, r = pond.getBoundingClientRect(), k = el.closest('.koi')!.getBoundingClientRect();
    const x = k.x + k.width / 2 - r.x, y = k.y + k.height / 2 - r.y, fish = el.closest('.koi')!;
    // the swim keeps going (same animation name); only the tail switches to the flick row
    fish.className = 'koi flick';
    pond.insertAdjacentHTML('beforeend', `<span class="ripple" style="left:${x}px;top:${y}px"></span>`
      + [0, 1, 2].map((i) => `<span class="bubble-up" style="left:${x - 6 + i * 5}px;top:${y - 4 - i * 3}px;animation-delay:${i * 0.15}s"></span>`).join(''));
    window.setTimeout(() => { document.querySelectorAll('.ripple, .bubble-up').forEach((n) => n.remove()); fish.className = 'koi'; }, 1400);
    return;
  }
  else if (act === 'truck') { play('horn', { volume: 0.6 }); bubble = `The old truck waits for day ${SEASON_DAYS}, then takes the whole basket to town to pay the fox. Every crop you keep counts!`; }
  else if (crop) buildHere(crop);
  else if (chipEl) {
    const id = Number(chipEl.dataset.animal);
    // tapping an animal while holding another drops the held one where that animal is
    if (selected !== null && selected !== id) place(selected, target);
    else {
      selected = selected === id ? null : id;
      const a = v.animals[id];
      if (selected !== null) play(a.species, { volume: 0.7 });
      if (selected !== null) bubble = `<b>${a.name} the ${a.species}</b>: ${notes(a)}. Tap a field.`;
    }
  } else if (target !== null) tapPlot(target);
  else if (inBarn && selected !== null) place(selected, null);
  save();
  render();
});

// The intro comic: four panels, one per screen, turned like pages. Shown once on first launch; "Story" replays it.
const INTRO_KEY = 'animal-village-intro-seen';
type Bubble = { text: string; x: number; y: number; w: number; tail: number; on: number }; // % of the panel; tail: % across the bubble's bottom; on: pops up with that sfx
type Sfx = [Sound, number?, number?]; // sound, pause after it (s), volume: played in order, never over each other
const INTRO: { caption: string; bubbles: Bubble[]; sfx: Sfx[] }[] = [
  { caption: 'For fifty years, Grandma and Grandpa farmed this little valley.',
    bubbles: [{ text: 'What a lovely evening, dear.', x: 4, y: 33, w: 44, tail: 35, on: 1 }, { text: 'Mm-hmm.', x: 58, y: 40, w: 26, tail: 30, on: 2 }],
    sfx: [['rocking', 0.3, 0.7], ['grandma', 0.4], ['grandpa']] },
  { caption: 'One evening, a visitor came up the path.',
    bubbles: [{ text: 'This farm owes money. Pay me by day 15... or it\'s MINE!', x: 42, y: 15, w: 54, tail: 72, on: 0 }],
    sfx: [['fox', 0.4], ['fox_laugh']] },
  { caption: 'With no other way out, Grandpa signed.',
    bubbles: [{ text: 'Oh, dear...', x: 52, y: 13, w: 34, tail: 30, on: 0 }],
    sfx: [['sob', 0, 0.8]] },
  { caption: 'That night, behind the barn, the animals made a promise.',
    bubbles: [{ text: 'We\'ll save the farm!', x: 3, y: 40, w: 46, tail: 40, on: 0 }],
    sfx: [['pig', 0.25], ['cow', 0.25], ['horse', 0.25], ['sheep', 0.5], ['stomp', 0.4], ['sting', 0, 0.8]] },
];
let introPage = localStorage.getItem(INTRO_KEY) ? -1 : 0;
const storyEl = document.createElement('div');
storyEl.id = 'story';
document.body.append(storyEl);
/** Shows the current page. starts: when each of its sounds begins; a bubble pops up with its speaker's sound
 *  (never sooner than a beat after the page turns, so it still reads well with the sound off or still loading). */
function story(starts: number[] = []) {
  storyEl.hidden = introPage < 0;
  storyEl.innerHTML = introPage < 0 ? '' : `<div class="comic" role="dialog" aria-label="Story, page ${introPage + 1} of ${INTRO.length}">
    <div class="page" data-story="next"><div class="panel"><img src="story/intro-${introPage + 1}.jpg" alt="">
      <p class="caption">${INTRO[introPage].caption}</p>
      ${INTRO[introPage].bubbles.map((b, i) => `<p class="speech" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;--tail:${b.tail}%;animation-delay:${Math.max(starts[b.on] ?? 0, 0.6 + i * 0.7).toFixed(2)}s">${b.text}</p>`).join('')}
    </div></div>
    <div class="comic-bar"><button data-story="skip">Skip</button><span>${introPage + 1} / ${INTRO.length}</span>
      <button data-story="next">${introPage === INTRO.length - 1 ? 'Save the farm!' : 'Next ›'}</button></div></div>`;
}
storyEl.addEventListener('click', (e) => {
  e.stopPropagation(); // the game underneath never sees story taps
  unlock();
  const act = (e.target as HTMLElement).closest<HTMLElement>('[data-story]')?.dataset.story;
  if (!act) return;
  introPage = act === 'skip' || introPage === INTRO.length - 1 ? -1 : introPage + 1;
  if (introPage < 0) { localStorage.setItem(INTRO_KEY, '1'); stopScene(); render(); } // render: the tutorial starts once the story closes
  turnPage();
});
/** Turns to the current page: the page sound, then that page's sounds, with each bubble on its sound. */
function turnPage() {
  if (introPage < 0) return story();
  story(playInOrder([['page', 0.3], ...INTRO[introPage].sfx]).slice(1));
}
story();

// Installed on a phone, the app can keep running an old version for a long time: whenever it opens or comes back
// to the screen, check the site for a newer build and reload into it (the farm is saved, so nothing is lost).
const mine = document.querySelector<HTMLScriptElement>('script[src*="assets/index-"]')?.src.match(/index-[\w-]+\.js/)?.[0];
async function checkUpdate() {
  if (!mine || document.hidden || show) return; // not mid-show: never yank the screen during a day
  try {
    const live = (await (await fetch(`./?check=${Date.now()}`, { cache: 'no-store' })).text()).match(/index-[\w-]+\.js/)?.[0];
    if (live && live !== mine) location.replace(`./?seed=${v.seed}&v=${live}`); // a new address, so no cached copy
  } catch { /* offline: keep playing this version */ }
}
document.addEventListener('visibilitychange', checkUpdate);
window.setTimeout(checkUpdate, 3000);

load();
