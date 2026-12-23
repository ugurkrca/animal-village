// Squares-and-text prototype: tap an animal, then a field. Tap cleared land to build, overgrown land to clear it.
import { ARRIVAL_LINE, FRIEND_LINE, LINES, RIVAL_LINE } from './lines';
import {
  CROPS, SEASON_DAYS, WINTER_STORE, awayBonus, build, canPlace, clearLand, dailySeed, dayTotal, endDay, fieldCost, landCost,
  makeVillage, rng, seasonOver, sellField, sellValue, survivesWinter, type DayEvent,
  type Animal, type Assignment, type Crop, type FieldResult, type Taste, type Village,
} from './sim';

const CROP_NAME: Record<Crop, string> = { corn: 'corn', carrot: 'carrots', apple: 'apples', bean: 'green beans' };
const FIELD_NAME: Record<Crop, string> = { corn: 'Corn field', carrot: 'Carrot patch', apple: 'Apple orchard', bean: 'Bean rows' };
const TASTE_NOTE: Record<Taste, string> = { likes: 'eats it', dislikes: 'tramples', wontEat: 'safe' };
const SAVE_KEY = 'animal-village-save';

const DAILY_KEY = 'animal-village-daily'; // best days per daily date

interface Save { v: Village; assign: Assignment; known: string[]; daily?: string; lastVisit?: string }

let v: Village, assign: Assignment, known: Set<string>, daily: string | undefined;
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

// The day plays out in phases before the report: sprouts, work, snacks and stomps, harvest. Tap to skip.
const PHASE_MS = [1200, 1600, 2400, 2000, 2200]; // ~8.5 s: end-of-turn shows feel good short
const SKY = ['dawn', 'day', 'day', 'dusk', 'night']; // the sky over each phase (see #sky in index.html)
let show: { phase: number; before: number; timers: number[] } | null = null;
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

const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ v, assign, known: [...known], daily, lastVisit: today() } satisfies Save));

function start(seed: number, dailyDate?: string) {
  v = makeVillage(seed);
  daily = dailyDate;
  assign = {}; known = new Set(); selected = menu = null; report = null;
  const goal = `Store <b>${WINTER_STORE}</b> harvest in ${SEASON_DAYS} days, or the village has a hard winter. Build fields to bring in more farmers, but save enough!`;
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
      known = new Set(s.known);
      bubble = `Welcome back. Day ${v.day}.`;
      // once per calendar day, steady workers bring in a day's harvest; never in a daily village (fair scores)
      const away = new URLSearchParams(location.search).has('away'); // ?away tries it without waiting a day
      if ((away || (s.lastVisit && s.lastVisit < today())) && !daily && !seasonOver(v)) {
        const gift = awayBonus(v, assign);
        if (gift > 0) {
          v.harvest += gift;
          bubble = `<b>While you were away</b>, your steady workers brought in <b>+${gift}</b>.`;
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

/** The morning announcement for today's event. */
function eventText(e: DayEvent) {
  switch (e.kind) {
    case 'rain': return `<b>Rain today!</b> The ${FIELD_NAME[e.crop]} grows double.`;
    case 'heat': return '<b>Hot day!</b> Snackers eat twice as much today.';
    case 'market': return `<b>Market day!</b> Fields sell for ${sellValue(v)} today instead of the usual less.`;
    case 'festival': return '<b>Harvest festival!</b> Friends working side by side do even better today.';
    case 'grumpy': return `<b>${v.animals[e.animal].name} woke up grumpy</b> and won't work today.`;
    case 'snow': return '<b>Snow day!</b> Everything grows less, but it is too cold to snack: nobody eats today.';
  }
}
const cropAt = (plot: number) => { const p = v.plots[plot]; return p.kind === 'field' ? p.crop : null; };

function place(id: number, plot: number | null) {
  selected = null;
  const a = v.animals[id];
  if (plot === null) {
    assign[id] = null;
    bubble = `${a.name} goes back to the barn.`;
    return;
  }
  const crop = cropAt(plot);
  if (!crop) { bubble = 'Build a field there first.'; return; }
  if (v.event?.kind === 'grumpy' && v.event.animal === id) { bubble = `${a.name}: "Not today. Leave me alone."`; return; }
  if (!canPlace(v, assign, id, plot)) { bubble = 'Only two animals fit on a field.'; return; }
  assign[id] = plot;
  // the clue comes before the mistake, but only from some animals on some crops
  bubble = a.hints[crop] ? say(a, crop, v.day) : `${a.name} heads to the ${CROP_NAME[crop]} without a word.`;
}

function tapPlot(plot: number) {
  const p = v.plots[plot];
  if (selected !== null) return place(selected, plot);
  menu = null;
  if (p.kind === 'empty') { menu = plot; bubble = `Build here for ${fieldCost(v)} harvest. Each new field draws in a new animal.`; }
  else if (p.kind === 'field') { menu = plot; bubble = `Sell the ${FIELD_NAME[p.crop]}? You get back <b>${sellValue(v)}</b>, less than it cost. Its farmers stay in the village.`; }
  else if (p.kind === 'locked') {
    const cost = landCost(v);
    bubble = clearLand(v, plot) ? 'Land cleared. Tap it to build a field.' : `Clearing this land costs ${cost} harvest.`;
  }
}

function sellHere() {
  if (menu === null) return;
  const p = v.plots[menu], plot = menu;
  const gain = sellField(v, plot);
  menu = null;
  if (!gain || p.kind !== 'field') { bubble = 'You need to keep at least one field.'; return; }
  for (const a of v.animals) if (assign[a.id] === plot) assign[a.id] = null;
  bubble = `Sold the ${FIELD_NAME[p.crop]} for <b>${gain}</b>. Its farmers head back to the barn.`;
}

function buildHere(crop: Crop) {
  if (menu === null) return;
  const a = build(v, menu, crop);
  bubble = a ? fill(ARRIVAL_LINE, { name: a.name, species: a.species, crop: CROP_NAME[crop] }) : `Not enough harvest (${fieldCost(v)} needed).`;
  menu = null;
}

const notes = (a: Animal) =>
  CROPS.filter((c) => known.has(`${a.id}:${c}`)).map((c) => `${c} ${TASTE_NOTE[a.tastes[c]]}`).join(' · ') || 'nothing known yet';

function chip(a: Animal) {
  const plot = assign[a.id];
  const sulking = !show && v.event?.kind === 'grumpy' && v.event.animal === a.id;
  const row = selected === a.id ? ROW.happy : sulking ? ROW.grumpy : plot == null ? ROW.idle : fieldRow(a, plot);
  // during the show the reaction appears over the animal, field by field
  let say = show?.phase === 2 && plot != null && (row === ROW.eat || row === ROW.grumpy)
    ? `<span class="say" style="animation-delay:${fieldOrder(plot) * 0.3}s">${row === ROW.eat ? 'nom nom!' : 'hmph!'}</span>` : '';
  // the next morning, each farmer who worked says how it went, right above its head
  const worked = morning && !show ? report?.find((f) => f.workers.some((w) => w.id === a.id)) : undefined;
  if (worked) say = `<span class="say line" style="animation-delay:${0.2 + a.id * 0.35}s">${line(a, worked.crop, v.day + a.id)}</span>`;
  if (sulking) say = '<span class="say">zzz... no.</span>';
  return `<button class="chip ${selected === a.id ? 'sel' : ''}" data-animal="${a.id}" aria-label="${a.name} the ${a.species}">
    ${say}${sprite(a, row)}<span class="name">${a.name}</span></button>`;
}

/** The winter group photo: hats, scarves and happy hops if the village made it; shivering under snow if not. */
function winterChip(a: Animal) {
  const ready = survivesWinter(v), delay = `animation-delay:-${(a.id * 0.13).toFixed(2)}s`;
  const look = ready
    ? `<span class="sprite winter" data-row="5" style="background-image:url(sprites/${a.species}-winter.png);--row:1;${delay}"></span>`
    : `<span class="sprite" data-row="0" style="background-image:url(sprites/${a.species}.png);--row:0"></span>`;
  return `<span class="chip ${ready ? '' : 'cold'}">${look}<span class="name">${a.name}</span></span>`;
}

/** The order a field reveals in during the show (built fields left to right, top to bottom). */
const fieldOrder = (plot: number) => v.plots.slice(0, plot).filter((p) => p.kind === 'field').length;

function plotHtml(plot: number) {
  const p = v.plots[plot];
  if (p.kind === 'locked') return `<div class="field locked" data-plot="${plot}"><span class="lock"></span><span class="tag">clear ${landCost(v)}</span></div>`;
  if (p.kind === 'empty') return `<div class="field empty" data-plot="${plot}"><span class="tag">+ build ${fieldCost(v)}</span></div>`;
  const here = seasonOver(v) && !show ? [] : v.animals.filter((a) => assign[a.id] === plot); // in winter they're all at the barn
  // three rows of crops; after a day, a row shows the damage: chewed if someone ate, flattened if someone stomped
  const day = report?.find((f) => f.plot === plot);
  const tastes = day?.workers.map((w) => v.animals[w.id].tastes[p.crop]) ?? [];
  const row = (stage: string) => `url(sprites/crops/${p.crop}-${stage}.png)`;
  const phase = show?.phase ?? 9;
  const rows = phase === 0 ? Array(4).fill(row('sprout'))
    : phase === 1 ? [row('growing'), row('growing'), row('growing'), row('sprout')]
    : [row('mature'), tastes.includes('likes') ? row('eaten') : row('mature'), row('mature'), tastes.includes('dislikes') ? row('trampled') : row('growing')];
  const pop = show?.phase === 3 && day?.workers.length
    ? `<span class="pop" style="animation-delay:${fieldOrder(plot) * 0.25}s">+${day.produced}${day.eaten ? ` <i>-${day.eaten}</i>` : ''}</span>` : '';
  const rain = !show && v.event?.kind === 'rain' && v.event.crop === p.crop ? 'rain' : '';
  return `<div class="field ${selected !== null ? 'target' : ''} ${rain}" data-plot="${plot}" style="--r1:${rows[0]};--r2:${rows[1]};--r3:${rows[2]};--r4:${rows[3]}">
    <span class="tag">${FIELD_NAME[p.crop]}</span>${pop}<div class="crew">${here.map(chip).join('')}</div></div>`;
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
  const done = seasonOver(v);
  // snow starts falling on the last night and stays for the winter screen
  document.body.toggleAttribute('data-winter', done && (!show || show.phase >= 4));
  document.body.toggleAttribute('data-snowday', !show && !done && v.event?.kind === 'snow');
  const photo = done && !show; // winter: everyone gathers by the barn
  const barn = photo ? v.animals.map(winterChip).join('') : v.animals.filter((a) => assign[a.id] == null).map(chip).join('')
    || `<small class="empty-barn">${EMPTY_BARN[v.day % EMPTY_BARN.length]}</small>`;
  const cost = fieldCost(v);
  const buildMenu = menu === null ? ''
    : v.plots[menu].kind === 'field'
    ? `<div class="menu"><button data-act="sell">Sell for ${sellValue(v)}</button><button data-act="cancel">Keep it</button></div>`
    : `<div class="menu">${CROPS.map((c) =>
    `<button data-build="${c}" ${v.harvest < cost ? 'disabled' : ''}>${FIELD_NAME[c]} (${cost})</button>`).join('')}
    <button data-act="cancel">Cancel</button></div>`;
  const event = v.event && !done && !show ? `<div class="event ev-${v.event.kind}">${eventText(v.event)}</div>` : '';
  const best = daily ? bestDaily()[daily] : undefined;
  const spare = v.harvest - WINTER_STORE;
  const end = show
    ? `<button class="big skip" data-act="skip">Tap to skip</button>`
    : done
    ? `<div class="report">${survivesWinter(v)
        ? `<b>Winter is here, and your village is ready!</b> ${v.harvest} stored, ${spare} to spare.`
        : `<b>A hard winter.</b> You stored ${v.harvest} of the ${WINTER_STORE} needed.`}${best != null ? ` Your best today: ${best >= 0 ? `${best} to spare` : 'not yet survived'}.` : ''}</div>
       ${daily ? '<button class="big" data-act="share">Share your result</button>' : ''}
       <button class="big" data-act="same">Same village again</button><button class="big" data-act="new">New village</button>`
    : `<button class="big" data-act="end">End day ${v.day}</button>`;
  const shownDay = Math.min(show || done ? v.day - 1 : v.day, SEASON_DAYS);
  const harvest = show && show.phase < 4 ? `<span class="count">${show.before}</span>` : `${v.harvest}`; // counts up at harvest, stays up at night
  document.getElementById('app')!.innerHTML = `
    <div class="bar"><span>Day ${shownDay}/${SEASON_DAYS}</span><span><span class="basket"></span>${harvest}<small> / ${WINTER_STORE}</small></span><span>${daily ? '★ Daily' : `${v.animals.length} ${v.animals.length === 1 ? 'farmer' : 'farmers'}`}</span></div>${event}
    <div class="farm"><div class="fence"></div>
      <div class="fields">${v.plots.map((_, i) => plotHtml(i)).join('')}</div>
      <div class="barn" data-barn><span class="barn-art"></span><div class="crew">${barn}</div></div></div>${buildMenu}
    <div class="bubble">${bubble}</div>${end}
    ${done || show ? '' : `<div class="links">${daily === today() ? '' : '<button class="link" data-act="daily">Play today\'s village</button>'}
      <button class="link" data-act="new">Start a new village</button></div>`}`;
  if (show?.phase === 3) countUp();
}

function countUp() {
  const el = document.querySelector('.count');
  if (!el || !show) return;
  const from = show.before, to = v.harvest, t0 = performance.now();
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / 1200);
    el.textContent = String(Math.round(from + (to - from) * k));
    if (k < 1 && show) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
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
  const lines = ['The sun comes up. The crops wake...', 'Everyone gets to work.', eventLine(fields), `Harvest time! <b>+${dayTotal(fields)}</b>`,
    seasonOver(v) ? 'The first snow falls...' : 'Night falls. The village sleeps...'];
  show = { phase: 0, before, timers: [] };
  let at = 0;
  lines.forEach((line, phase) => {
    show!.timers.push(window.setTimeout(() => {
      if (!show) return;
      show.phase = phase;
      document.body.dataset.sky = SKY[phase];
      bubble = line;
      render();
    }, at));
    at += PHASE_MS[phase];
  });
  show.timers.push(window.setTimeout(finishDay, at));
}

function finishDay() {
  if (!show) return;
  show.timers.forEach(clearTimeout);
  show = null;
  delete document.body.dataset.sky; // morning fades back in
  const left = SEASON_DAYS - v.day + 1, need = WINTER_STORE - v.harvest;
  morning = true;
  const pairs = (report ?? []).flatMap((f) => f.workers.flatMap((w) => {
    const a = v.animals[w.id];
    return [w.withFriend && a.id < a.friend && fill(FRIEND_LINE, { a: a.name, b: v.animals[a.friend].name }),
      w.withRival && a.id < a.rival && fill(RIVAL_LINE, { a: a.name, b: v.animals[a.rival].name })].filter(Boolean);
  })).join(' ');
  if (v.event?.kind === 'grumpy') assign[v.event.animal] = null;
  bubble = seasonOver(v) ? 'Snow falls on the village...'
    : `A new morning. Yesterday brought in <b>+${dayTotal(report ?? [])}</b>. ${pairs}`
      + (left <= 4 ? ` <b>${left} day${left === 1 ? '' : 's'} until winter</b>${need > 0 ? `, ${need} more to store.` : '. The store is full enough.'}` : '');
  if (seasonOver(v) && daily) recordDaily();
  render();
}

const bestDaily = (): Record<string, number> => JSON.parse(localStorage.getItem(DAILY_KEY) ?? '{}');
function recordDaily() {
  const all = bestDaily(), spare = v.harvest - WINTER_STORE;
  all[daily!] = Math.max(all[daily!] ?? -Infinity, spare);
  localStorage.setItem(DAILY_KEY, JSON.stringify(all));
}

async function share() {
  const result = survivesWinter(v) ? `made it through winter with ${v.harvest - WINTER_STORE} to spare` : `stored ${v.harvest} of ${WINTER_STORE} before winter`;
  const text = `Animal Village ${daily}: my village ${result}. 🐷🐮🐴🐑\n${location.origin}${location.pathname}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); bubble = 'Copied! Paste it to your friends.'; render(); }
  } catch { bubble = text; render(); } // share sheet closed or clipboard blocked: show the text to copy by hand
}

// Drag and drop: hold an animal and drag it to a field or the barn. A short tap still selects.
let drag: { id: number; x: number; y: number; ghost: HTMLElement | null; over: HTMLElement | null } | null = null;
let dragEndedAt = 0;

/** The clue comes while you hover, before you let go. */
function hoverHint(id: number, el: HTMLElement | null) {
  const b = document.querySelector('.bubble');
  if (!b) return;
  const a = v.animals[id];
  const plot = el?.dataset.plot != null ? Number(el.dataset.plot) : null;
  const crop = plot != null ? cropAt(plot) : null;
  b.innerHTML = !el ? `${a.name} looks around.`
    : el.dataset.barn != null ? `${a.name} would go back to the barn.`
    : !crop ? 'Build a field there first.'
    : a.hints[crop] ? say(a, crop, v.day) : `${a.name} sniffs the ${CROP_NAME[crop]}... and says nothing.`;
}

document.addEventListener('pointerdown', (e) => {
  const chipEl = (e.target as HTMLElement).closest<HTMLElement>('[data-animal]');
  if (chipEl && !seasonOver(v) && !show) drag = { id: Number(chipEl.dataset.animal), x: e.clientX, y: e.clientY, ghost: null, over: null };
});

document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; // still a tap
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'ghost';
    drag.ghost.innerHTML = sprite(v.animals[drag.id], ROW.walk);
    document.body.append(drag.ghost);
    document.querySelector(`[data-animal="${drag.id}"]`)?.classList.add('lifted');
  }
  drag.ghost.style.transform = `translate(${e.clientX - 24}px, ${e.clientY - 44}px)`;
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-plot], [data-barn]') ?? null;
  if (under !== drag.over) {
    drag.over?.classList.remove('hover');
    under?.classList.add('hover');
    drag.over = under;
    hoverHint(drag.id, under);
  }
});

function endDrag(drop: boolean) {
  const d = drag;
  drag = null;
  if (!d?.ghost) return; // it was a tap: the click handler takes it
  d.ghost.remove();
  dragEndedAt = performance.now();
  if (drop && d.over) {
    const plot = d.over.dataset.plot;
    place(d.id, plot != null ? Number(plot) : null);
    save();
  }
  render();
}
document.addEventListener('pointerup', () => endDrag(true));
document.addEventListener('pointercancel', () => endDrag(false));

document.addEventListener('click', (e) => {
  if (performance.now() - dragEndedAt < 300) return; // the click a drag leaves behind
  const el = e.target as HTMLElement;
  const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
  const crop = el.closest<HTMLElement>('[data-build]')?.dataset.build as Crop | undefined;
  const chipEl = el.closest<HTMLElement>('[data-animal]');
  const plotEl = el.closest<HTMLElement>('[data-plot]');
  const inBarn = !!el.closest('[data-barn]');
  const target = plotEl ? Number(plotEl.dataset.plot) : null;

  if (show) return finishDay(); // any tap skips the show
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
  if (seasonOver(v)) return;
  morning = false;
  if (act === 'end') {
    const before = v.harvest;
    report = endDay(v, assign);
    for (const f of report) for (const w of f.workers) known.add(`${w.id}:${f.crop}`);
    selected = menu = null;
    save();
    return playDay(before, report);
  }
  else if (act === 'cancel') menu = null;
  else if (act === 'sell') sellHere();
  else if (crop) buildHere(crop);
  else if (chipEl) {
    const id = Number(chipEl.dataset.animal);
    // tapping an animal while holding another drops the held one where that animal is
    if (selected !== null && selected !== id) place(selected, target);
    else {
      selected = selected === id ? null : id;
      const a = v.animals[id];
      if (selected !== null) bubble = `<b>${a.name} the ${a.species}</b>: ${notes(a)}. Tap a field.`;
    }
  } else if (target !== null) tapPlot(target);
  else if (inBarn && selected !== null) place(selected, null);
  save();
  render();
});

load();
