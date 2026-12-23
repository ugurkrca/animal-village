// Squares-and-text prototype: tap an animal, then a field. Tap cleared land to build, overgrown land to clear it.
import { ARRIVAL_LINE, FRIEND_LINE, LINES, RIVAL_LINE } from './lines';
import {
  CROPS, build, canPlace, clearLand, dayTotal, endDay, fieldCost, isComplete, landCost, makeVillage,
  type Animal, type Assignment, type Crop, type FieldResult, type Taste, type Village,
} from './sim';

const CROP_NAME: Record<Crop, string> = { corn: 'corn', carrot: 'carrots', apple: 'apples', bean: 'green beans' };
const FIELD_NAME: Record<Crop, string> = { corn: 'Corn field', carrot: 'Carrot patch', apple: 'Apple orchard', bean: 'Bean rows' };
const TASTE_NOTE: Record<Taste, string> = { likes: 'eats it', dislikes: 'tramples', wontEat: 'safe' };
const SAVE_KEY = 'animal-village-save';

interface Save { v: Village; assign: Assignment; known: string[] }

let v: Village, assign: Assignment, known: Set<string>;
let selected: number | null = null, menu: number | null = null, bubble = '', report: FieldResult[] | null = null;

// sprite sheet rows (see scripts/clean_sprites.py)
const ROW = { idle: 0, walk: 1, work: 2, eat: 3, grumpy: 4, happy: 5 } as const;
const sprite = (a: Animal, row: number) =>
  `<span class="sprite" style="background-image:url(sprites/${a.species}.png);--row:${row}"></span>`;

/** What an animal on a field looks like: after a day it shows how that day went there. */
function fieldRow(a: Animal, plot: number) {
  const worked = report?.find((f) => f.plot === plot)?.workers.some((w) => w.id === a.id);
  const crop = cropAt(plot);
  if (!worked || !crop) return ROW.work;
  return a.tastes[crop] === 'likes' ? ROW.eat : a.tastes[crop] === 'dislikes' ? ROW.grumpy : ROW.work;
}

const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ v, assign, known: [...known] } satisfies Save));

function start(seed: number) {
  v = makeVillage(seed);
  assign = {}; known = new Set(); selected = menu = null; report = null;
  bubble = 'Tap an animal, then a field. Listen to what they say.';
  history.replaceState(null, '', `?seed=${seed}`);
  save();
  render();
}

function load() {
  const urlSeed = Number(new URLSearchParams(location.search).get('seed'));
  try {
    const s: Save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (s && (!urlSeed || s.v.seed === urlSeed)) {
      ({ v, assign } = s);
      known = new Set(s.known);
      bubble = `Welcome back. Day ${v.day}.`;
      history.replaceState(null, '', `?seed=${v.seed}`);
      return render();
    }
  } catch { /* a broken save starts a new village */ }
  start(urlSeed || Math.floor(Math.random() * 1e6));
}

const fill = (line: string, vars: Record<string, string>) => line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? k);
const say = (a: Animal, crop: Crop, n: number) => {
  const pool = LINES[a.species][a.tastes[crop]];
  return `${a.name}: "${fill(pool[n % pool.length], { crop: CROP_NAME[crop] })}"`;
};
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
  else if (p.kind === 'locked') {
    const cost = landCost(v);
    bubble = clearLand(v, plot) ? 'Land cleared. Tap it to build a field.' : `Clearing this land costs ${cost} harvest.`;
  }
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
  const row = selected === a.id ? ROW.happy : plot == null ? ROW.idle : fieldRow(a, plot);
  return `<button class="chip ${selected === a.id ? 'sel' : ''}" data-animal="${a.id}" aria-label="${a.name} the ${a.species}">
    ${sprite(a, row)}<span class="name">${a.name}</span></button>`;
}

function plotHtml(plot: number) {
  const p = v.plots[plot];
  if (p.kind === 'locked') return `<div class="field locked" data-plot="${plot}"><span class="lock"></span><span class="tag">clear ${landCost(v)}</span></div>`;
  if (p.kind === 'empty') return `<div class="field empty" data-plot="${plot}"><span class="tag">+ build ${fieldCost(v)}</span></div>`;
  const here = v.animals.filter((a) => assign[a.id] === plot);
  // three rows of crops; after a day, a row shows the damage: chewed if someone ate, flattened if someone stomped
  const day = report?.find((f) => f.plot === plot);
  const tastes = day?.workers.map((w) => v.animals[w.id].tastes[p.crop]) ?? [];
  const row = (stage: string) => `url(sprites/crops/${p.crop}-${stage}.png)`;
  const rows = [row('mature'), tastes.includes('likes') ? row('eaten') : row('mature'), row('mature'), tastes.includes('dislikes') ? row('trampled') : row('growing')];
  return `<div class="field ${selected !== null ? 'target' : ''}" data-plot="${plot}" style="--r1:${rows[0]};--r2:${rows[1]};--r3:${rows[2]};--r4:${rows[3]}">
    <span class="tag">${FIELD_NAME[p.crop]}</span><div class="crew">${here.map(chip).join('')}</div></div>`;
}

function reportHtml(fields: FieldResult[]) {
  const lines = fields.filter((f) => f.workers.length).map((f) => {
    const who = f.workers.map((w) => {
      const a = v.animals[w.id];
      const extra = [
        w.withFriend && fill(FRIEND_LINE, { a: a.name, b: v.animals[a.friend].name }),
        w.withRival && fill(RIVAL_LINE, { a: a.name, b: v.animals[a.rival].name }),
      ].filter(Boolean).join(' ');
      return `<p>${say(a, f.crop, v.day + w.id)} ${extra}</p>`;
    }).join('');
    const lost = f.eaten ? ` <span class="bad">(${f.eaten} lost)</span>` : '';
    return `<p><b>${FIELD_NAME[f.crop]}</b>: ${f.produced} picked${lost} → <span class="good">${f.net}</span></p>${who}`;
  });
  return `<div class="report"><b>Day ${v.day - 1} report: +${dayTotal(fields)}</b>${lines.join('') || '<p>Nobody worked today.</p>'}</div>`;
}

function render() {
  const done = isComplete(v);
  const barn = v.animals.filter((a) => assign[a.id] == null).map(chip).join('') || '<small>Barn is empty</small>';
  const cost = fieldCost(v);
  const buildMenu = menu === null ? '' : `<div class="menu">${CROPS.map((c) =>
    `<button data-build="${c}" ${v.harvest < cost ? 'disabled' : ''}>${FIELD_NAME[c]} (${cost})</button>`).join('')}
    <button data-act="cancel">Cancel</button></div>`;
  const end = done
    ? `<div class="report"><b>Your village is complete!</b> It took ${v.day - 1} days.</div>
       <button class="big" data-act="same">Same village again</button><button class="big" data-act="new">New village</button>`
    : `<button class="big" data-act="end">End day ${v.day}</button>`;
  document.getElementById('app')!.innerHTML = `
    <div class="bar"><span>Day ${v.day}</span><span><span class="basket"></span>${v.harvest}</span><span>${v.animals.length} animals</span></div>
    <div class="farm"><div class="fence"></div>
      <div class="fields">${v.plots.map((_, i) => plotHtml(i)).join('')}</div>
      <div class="barn" data-barn><span class="barn-art"></span><div class="crew">${barn}</div></div></div>${buildMenu}
    <div class="bubble">${bubble}</div>${end}${report ? reportHtml(report) : ''}
    ${done ? '' : '<button class="link" data-act="new">Start a new village</button>'}`;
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
  if (chipEl && !isComplete(v)) drag = { id: Number(chipEl.dataset.animal), x: e.clientX, y: e.clientY, ghost: null, over: null };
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

  if (act === 'new') { if (isComplete(v) || confirm('Start a new village? This one will be lost.')) start(Math.floor(Math.random() * 1e6)); return; }
  if (act === 'same') return start(v.seed);
  if (isComplete(v)) return;
  if (act === 'end') { report = endDay(v, assign); for (const f of report) for (const w of f.workers) known.add(`${w.id}:${f.crop}`); selected = menu = null; bubble = 'A new morning.'; }
  else if (act === 'cancel') menu = null;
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
