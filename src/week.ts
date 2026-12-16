// Week screen: hours per activity type, a miniature week, and the days themselves
// (one at a time on a phone, swipe sideways; all seven side by side on a computer).
import { categories, days, type CatKey } from './schedule';
import { getRoute } from './route';
import { $, esc, make, mins, hm, dur, kindName, tint, tripEnds, placeName, clock, calm, DK, DAY, DAY_NAMES } from './util';

interface Item { day: number; a: number; e: number; k: CatKey; label: string; loc: string; els: HTMLElement[] }

const view = $('view-week'), pager = $('pager'), hours = $('hours');
const wide = matchMedia('(min-width: 900px)');

let items: Item[] = [];
let h0 = 7, h1 = 24;                 // first and last hour shown
let sel = clock().day;               // the day on screen (phone)
let picked: CatKey | null = null;    // the highlighted activity type
let target: number | null = null;    // the day we are scrolling to ourselves

const total = (k: CatKey, d?: number) => items.reduce((n, b) => n + (b.k === k && (d === undefined || b.day === d) ? b.e - b.a : 0), 0);
const short = (n: number) => `${Math.round(n / 6) / 10} h`;
const px = () => (wide.matches ? 46 : 54); // pixels per hour
const y = (t: number) => ((t - h0 * 60) / 60) * px();

function build() {
  items = DK.flatMap((d, day) => days[d].map(([s, t, k, label, loc]) => ({ day, a: mins(s), e: mins(t), k, label, loc, els: [] })));
  // Start at the earliest block of the week, so early mornings always fit
  h0 = Math.floor(Math.min(...items.map(b => b.a)) / 60);
  h1 = Math.ceil(Math.max(...items.map(b => b.e)) / 60);
  const span = (h1 - h0) * 60;
  if (picked && !total(picked)) picked = null;

  const chips = $('chips');
  chips.innerHTML = '';
  (Object.keys(categories) as CatKey[]).filter(k => total(k)).sort((a, b) => total(b) - total(a)).forEach(k => {
    const b = tint(make('button', '', chips), k);
    b.dataset.k = k;
    b.innerHTML = `${kindName(k)}<b>${short(total(k))}</b>`;
    b.onclick = () => { picked = picked === k ? null : k; paint(); };
  });

  const mini = $('mini'), heads = $('heads');
  mini.innerHTML = heads.innerHTML = pager.innerHTML = hours.innerHTML = '';
  view.style.setProperty('--px', px() + 'px');
  hours.style.height = y(h1 * 60) + 'px';
  for (let h = h0; h < h1; h++) {
    const s = make('span', '', hours);
    s.textContent = hm(h * 60);
    s.style.top = y(h * 60) + 'px';
  }
  make('span', 'at', hours);

  DAY_NAMES.forEach((name, d) => {
    const today = items.filter(b => b.day === d);
    // Miniature day
    const b = make('button', '', mini);
    b.innerHTML = `<span>${DK[d]}</span><span class="bars"></span><small></small>`;
    b.onclick = () => { sel = target = d; paint(); scrollToDay(true); };
    const bars = b.querySelector('.bars')!;
    for (const x of today) {
      const i = tint(make('i', '', bars), x.k);
      i.style.top = ((x.a - h0 * 60) / span) * 100 + '%';
      i.style.height = `calc(${((x.e - x.a) / span) * 100}% - 1px)`;
      x.els.push(i);
    }
    make('div', '', heads).innerHTML = `${DK[d]}<small></small>`;
    // Full day
    const col = make('div', 'day', pager);
    col.style.height = y(h1 * 60) + 'px';
    col.setAttribute('role', 'group');
    col.setAttribute('aria-label', name);
    for (const x of today) {
      const h = y(x.e) - y(x.a) - 2, small = h < 42;
      const el = tint(make('button', 'blk' + (small ? ' s' : ''), col), x.k);
      el.style.top = y(x.a) + 1 + 'px';
      el.style.height = Math.max(h, 2) + 'px';
      if (h >= 12) el.innerHTML = `<b>${esc(x.label)}</b><span>${small ? hm(x.a) : `${hm(x.a)} to ${hm(x.e)}`}</span>`;
      el.setAttribute('aria-label', `${x.label}, ${name} ${hm(x.a)} to ${hm(x.e)}`);
      el.onclick = () => openSheet(x);
      x.els.push(el);
    }
  });
  paint();
  scrollToDay(false);
}

function paint() {
  $('chips').classList.toggle('has', !!picked);
  for (const c of $('chips').children as HTMLCollectionOf<HTMLElement>) c.setAttribute('aria-pressed', String(c.dataset.k === picked));
  for (const b of items) for (const el of b.els) el.classList.toggle('dim', !!picked && b.k !== picked);
  const perDay = DK.map((_, d) => (picked ? total(picked, d) : 0));
  DK.forEach((_, d) => {
    const text = picked ? short(perDay[d]) : '';
    $('mini').children[d].querySelector('small')!.textContent = text;
    $('heads').children[d].querySelector('small')!.textContent = text;
    $('mini').children[d].setAttribute('aria-pressed', String(d === sel));
  });
  if (picked) {
    const top = Math.max(...perDay), on = DK.filter((_, d) => perDay[d] === top);
    $('sum').textContent = `${dur(total(picked))} this week, up to ${dur(top)} on ${on.length > 2 ? on.length + ' days' : on.join(' and ')}`;
  } else $('sum').textContent = 'Tap a type to highlight it across the week.';
  $('dayInfo').textContent = total('f', sel) ? dur(total('f', sel)) + ' free' : '';
  placeNow();
}

/** Mark the current time: a red label beside the hours and a dot on today's column. */
function placeNow() {
  const { day, min } = clock(), shown = min >= h0 * 60 && min < h1 * 60;
  $('dayName').textContent = DAY_NAMES[sel] + (sel === day ? ', today' : '');
  view.querySelectorAll('.nowmark').forEach(n => n.remove());
  if (shown) {
    make('span', 'nowmark', $('mini').children[day].querySelector('.bars')!).style.top = ((min - h0 * 60) / ((h1 - h0) * 60)) * 100 + '%';
    make('div', 'nowmark', pager.children[day]).style.top = y(min) + 'px';
  }
  for (const b of items) b.els[1].classList.toggle('cur', shown && b.day === day && min >= b.a && min < b.e);
  DK.forEach((_, d) => $('heads').children[d].classList.toggle('today', d === day));
  const at = hours.querySelector<HTMLElement>('.at')!;
  at.hidden = !shown || (!wide.matches && sel !== day);
  at.textContent = hm(min);
  at.style.top = y(min) + 'px';
  for (const s of hours.querySelectorAll<HTMLElement>('span:not(.at)')) {
    s.style.visibility = !at.hidden && Math.abs(parseFloat(s.style.top) - y(min)) < 18 ? 'hidden' : ''; // would sit under the label
  }
}

// ---------- Moving between days (phone) ----------
const leftOf = (d: number) => (pager.children[d] as HTMLElement).offsetLeft - (pager.children[0] as HTMLElement).offsetLeft;
function scrollToDay(smooth: boolean) {
  if (wide.matches || view.hidden) return;
  pager.scrollTo({ left: leftOf(sel), behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
}
pager.addEventListener('scroll', () => {
  if (wide.matches || view.hidden) return;
  if (target !== null) { if (Math.abs(pager.scrollLeft - leftOf(target)) < 3) target = null; return; }
  const d = Math.max(0, Math.min(6, Math.round(pager.scrollLeft / leftOf(1))));
  if (d !== sel) { sel = d; paint(); }
}, { passive: true });
for (const ev of ['pointerdown', 'wheel']) pager.addEventListener(ev, () => { target = null; }, { passive: true });

wide.addEventListener('change', build);
window.addEventListener('resize', () => { target = null; scrollToDay(false); });
setInterval(() => { if (!view.hidden) placeNow(); }, 30_000);

// ---------- Details panel ----------
const sheet = $<HTMLDialogElement>('sheet');
let openNow: (t: number) => void = () => {};

function openSheet(b: Item) {
  tint(sheet, b.k);
  $('sKind').textContent = kindName(b.k);
  $('sName').textContent = b.label;
  $('sWhen').textContent = `${DAY_NAMES[b.day]}, ${hm(b.a)} to ${hm(b.e)}`;
  const info = $('sInfo');
  info.innerHTML = '';
  const row = (name: string, value: string) => {
    const r = make('div', '', info);
    make('span', '', r).textContent = name;
    const v = make('span', '', r);
    v.textContent = value;
    return v;
  };
  const plan = b.e - b.a;
  row('Length', dur(plan));
  if (b.k === 't') {
    const ends = tripEnds(b.loc);
    row('Route', ends.map(placeName).join(' → '));
    const dist = row('Distance', '…'), drive = row('Usual drive', '…');
    void getRoute(...ends).then(r => {
      const min = Math.round(r.seconds / 60);
      dist.textContent = (r.meters / 1000).toFixed(1) + ' km' + (r.real ? '' : ' in a straight line');
      drive.textContent = !r.real ? 'Not available right now' : min <= plan ? `${min} min, so ${plan - min} min to spare` : `${min} min, longer than planned`;
    });
  } else row('Place', placeName(b.loc));
  const also = DK.filter((_, d) => d !== b.day && items.some(x => x.day === d && x.label === b.label));
  if (also.length) row('Also on', also.join(', '));
  row('This week', `${dur(total(b.k))} of ${kindName(b.k).toLowerCase()}`);
  $('sGo').onclick = () => { sheet.close(); openNow(b.day * DAY + b.a); };
  sheet.showModal();
}
$('sClose').onclick = () => sheet.close();
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); }); // tap outside

// ---------- Used by app.ts ----------
/** What "See on Now screen" does. */
export function onOpenNow(fn: (t: number) => void) { openNow = fn; }

/** Go to today, with the current time in view. */
export function showWeek() {
  sel = clock().day;
  target = null;
  paint();
  scrollToDay(false);
  const at = hours.querySelector<HTMLElement>('.at')!;
  if (!at.hidden && at.getBoundingClientRect().bottom > innerHeight - 120) at.scrollIntoView({ block: 'center' });
}

/** The schedule or places changed. */
export function rebuildWeek() {
  if (sheet.open) sheet.close();
  build();
}
