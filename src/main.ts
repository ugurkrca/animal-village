// Squares-and-text prototype: tap an animal, then tap a field. No art on purpose.
import { FRIEND_LINE, LINES, RIVAL_LINE } from './lines';
import { CROPS, DAYS, FIELD_CAP, dayTotal, makeVillage, runDay, weekTarget, type Animal, type Assignment, type Crop, type FieldResult, type Taste } from './sim';

const CROP_NAME: Record<Crop, string> = { corn: 'corn', carrot: 'carrots', apple: 'apples', bean: 'green beans' };
const TASTE_NOTE: Record<Taste, string> = { likes: 'eats it', dislikes: 'hates it', wontEat: 'safe' };

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e6);
let animals: Animal[], target: number, day: number, harvest: number, assign: Assignment;
let known: Set<string>, selected: number | null, bubble: string, report: FieldResult[] | null;

function newVillage(s: number) {
  seed = s;
  history.replaceState(null, '', `?seed=${seed}`);
  animals = makeVillage(seed);
  target = weekTarget(animals);
  day = 1; harvest = 0; assign = {}; known = new Set(); selected = null; report = null;
  bubble = 'Tap an animal, then a field. Listen to what they say.';
  render();
}

const fill = (line: string, vars: Record<string, string>) => line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? k);
const say = (a: Animal, crop: Crop, n: number) => {
  const pool = LINES[a.species][a.tastes[crop]];
  return `${a.name}: "${fill(pool[n % pool.length], { crop: CROP_NAME[crop] })}"`;
};

function place(id: number, crop: Crop | null) {
  if (crop && animals.filter((a) => assign[a.id] === crop).length >= FIELD_CAP) {
    bubble = `Only ${FIELD_CAP} animals fit on a field.`;
    return;
  }
  assign[id] = crop;
  selected = null;
  const a = animals[id];
  // the clue comes before the mistake, but only from some animals on some crops
  bubble = !crop ? `${a.name} goes back to the barn.` : a.hints[crop] ? say(a, crop, day) : `${a.name} heads to the ${CROP_NAME[crop]} without a word.`;
}

function endDay() {
  report = runDay(animals, assign);
  harvest += dayTotal(report);
  for (const f of report) for (const w of f.workers) known.add(`${w.id}:${f.crop}`);
  day++;
}

function animalChip(a: Animal) {
  const notes = CROPS.filter((c) => known.has(`${a.id}:${c}`)).map((c) => `${c} ${TASTE_NOTE[a.tastes[c]]}`);
  return `<button class="chip ${selected === a.id ? 'sel' : ''}" data-animal="${a.id}">${a.name} the ${a.species}
    <small>${notes.join(' · ') || 'unknown'}</small></button>`;
}

function reportHtml(fields: FieldResult[]) {
  const lines = fields.filter((f) => f.workers.length).map((f) => {
    const who = f.workers.map((w) => {
      const a = animals[w.id];
      const extra = [w.withFriend && fill(FRIEND_LINE, { a: a.name, b: animals[a.friend].name }), w.withRival && fill(RIVAL_LINE, { a: a.name, b: animals[a.rival].name })].filter(Boolean).join(' ');
      return `<p>${say(a, f.crop, day + w.id)} ${extra}</p>`;
    }).join('');
    const eaten = f.eaten ? ` <span class="bad">(${f.eaten} eaten)</span>` : '';
    return `<p><b>${CROP_NAME[f.crop]}</b>: ${f.produced} picked${eaten} → <span class="good">${f.net}</span></p>${who}`;
  });
  return `<div class="report"><b>Day ${day - 1} report: +${dayTotal(fields)}</b>${lines.join('') || '<p>Nobody worked today.</p>'}</div>`;
}

function render() {
  const app = document.getElementById('app')!;
  const over = day > DAYS;
  const fields = CROPS.map((c) => `<div class="field ${selected !== null ? 'target' : ''}" data-field="${c}"><b>${CROP_NAME[c]}</b>
    ${animals.filter((a) => assign[a.id] === c).map(animalChip).join('')}</div>`).join('');
  const barn = animals.filter((a) => !assign[a.id]).map(animalChip).join('') || '<small>empty</small>';
  const end = over
    ? `<div class="report"><b>${harvest >= target ? 'The village thrives!' : 'A lean winter ahead...'}</b> ${harvest} / ${target}</div>
       <button class="big" data-act="same">Same village again</button><button class="big" data-act="new">New village</button>`
    : `<button class="big" data-act="end">End day ${day}</button>`;
  app.innerHTML = `<h1>Animal Village</h1>
    <div class="bar"><span>Day ${Math.min(day, DAYS)}/${DAYS}</span><span>Harvest ${harvest} / ${target}</span><span>#${seed}</span></div>
    <div class="fields">${fields}</div>
    <div class="barn" data-field=""><b>Barn</b> ${barn}</div>
    <div class="bubble">${bubble}</div>${end}${report ? reportHtml(report) : ''}`;
}

document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const chip = el.closest<HTMLElement>('[data-animal]');
  const field = el.closest<HTMLElement>('[data-field]');
  const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act === 'end') endDay();
  else if (act === 'same') return newVillage(seed);
  else if (act === 'new') return newVillage(Math.floor(Math.random() * 1e6));
  else if (day > DAYS) return;
  else if (chip && Number(chip.dataset.animal) !== selected) {
    const id = Number(chip.dataset.animal);
    // tapping an animal while another is held drops the held one onto that animal's field
    if (selected !== null && field) place(selected, (field.dataset.field as Crop) || null);
    else selected = id;
  } else if (selected !== null && field) place(selected, (field.dataset.field as Crop) || null);
  else if (chip) selected = null;
  render();
});

newVillage(seed);
