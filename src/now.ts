// Now screen: the current block with a countdown ring, a timeline you drag through the week, a map, and what's next.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { days, places, type PlaceKey } from './schedule';
import { getRoute, clearRoutes, pointAt, type Route } from './route';
import { $, esc, make, mins, hm, dur, kindName, tint, tripEnds, placeName, clock, calm, DK, DAY, DAY_NAMES, WEEK, type Kind } from './util';

/** A block on the whole-week line, in minutes from Monday 00:00. Sleep can run past either end of the week. */
interface Item { a: number; e: number; k: Kind; label: string; loc: string }

const PX = 2;          // timeline pixels per minute
const MAX = WEEK - 1;
const view = $('view-now'), scroller = $('scroll'), track = $('track');

// ---------- State ----------
let items: Item[] = [];
let els: HTMLElement[] = [];
let T = 0;                        // minute of the week on screen
let live = true;                  // true = following the real clock
let cur = -1;                     // index of the block at T
let preview: Item | null = null;  // the opened "Coming up" card, shown on the map
let glide = 0;                    // animation frame of a running jump
let whole = false;                // map shows all of the day's trips

const nowT = () => { const c = clock(); return c.day * DAY + c.min; };
const clamp = (t: number) => Math.max(0, Math.min(MAX, t));
const dayOf = (b: Item) => Math.floor(b.a / DAY);

/** One continuous week; the time between two days' blocks is sleep. */
function buildItems(): Item[] {
  const out: Item[] = [];
  const first = mins(days.Mon[0][0]);
  const lastDay = days.Sun;
  const last = 6 * DAY + mins(lastDay[lastDay.length - 1][1]);
  const sleep = (a: number, e: number) => { if (e > a && e > 0 && a < WEEK) out.push({ a, e, k: 'z', label: 'Sleep', loc: 'H' }); };
  let end = last - WEEK;
  DK.forEach((d, i) => {
    for (const [s, t, k, label, loc] of days[d]) {
      const a = i * DAY + mins(s), e = i * DAY + mins(t);
      sleep(end, a);
      out.push({ a, e, k, label, loc });
      end = e;
    }
  });
  sleep(last, WEEK + first);
  return out;
}

const where = (b: Item) => {
  if (b.k === 't') return tripEnds(b.loc).map(placeName).join(' → ');
  if (b.k === 'f' && b.loc === 'H') return 'Home, or anywhere you like';
  const p = places[b.loc as PlaceKey];
  return p.address ? `${p.name}, ${p.address}` : p.name;
};

// ---------- Day buttons and timeline ----------
DK.forEach((d, i) => {
  const b = make('button', '', $('days'));
  b.textContent = d;
  b.onclick = () => go(i * DAY + (T % DAY));
});
for (let h = 0; h < 168; h++) {
  const e = make('div', 'hr', track);
  e.style.left = h * 60 * PX + 'px';
  e.textContent = hm(h * 60);
}
track.style.width = WEEK * PX + 'px';

function buildTrack() {
  els.forEach(e => e.remove());
  els = items.map((b, i) => {
    const a = Math.max(0, b.a), w = (Math.min(WEEK, b.e) - a) * PX;
    const el = tint(make('div', 'tblk', track), b.k);
    el.dataset.i = String(i);
    el.style.left = a * PX + 1 + 'px';
    el.style.width = w - 2 + 'px';
    if (w >= 80) make('span', '', el).textContent = b.label;
    return el;
  });
}

// ---------- Render ----------
function render() {
  if (view.hidden) return;
  const at = cur >= 0 && T >= items[cur].a && T < items[cur].e ? cur : items.findIndex(b => T >= b.a && T < b.e);
  const b = items[at], d = Math.floor(T / DAY);
  if (at !== cur) {
    els[cur]?.classList.remove('on');
    els[at].classList.add('on');
    cur = at;
    preview = null;
    tint(view, b.k);
    $('kind').textContent = kindName(b.k);
    $('act').textContent = b.label;
    $('where').textContent = where(b);
    $('range').textContent = `${hm(b.a)} to ${hm(b.e)}`;
    buildUps();
  }
  const left = Math.ceil(b.e - T), f = (T - b.a) / (b.e - b.a);
  $('left').textContent = left >= 60 ? `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}` : `${left} min`;
  $('ring').style.strokeDasharray = `${(1 - f) * 100} 200`;
  $('clock').textContent = `${DK[d]} ${hm(T)}`;
  const today = clock().day;
  [...$('days').children].forEach((x, i) => { x.setAttribute('aria-pressed', String(i === d)); x.classList.toggle('today', i === today); });
  const liveBtn = $<HTMLButtonElement>('live');
  liveBtn.disabled = live;
  liveBtn.textContent = live ? 'Live' : 'Back to now';
  scroller.setAttribute('aria-valuenow', String(Math.floor(T)));
  scroller.setAttribute('aria-valuetext', `${DAY_NAMES[d]} ${hm(T)}, ${b.label}`);
  $('ups').querySelectorAll<HTMLElement>('[data-at]').forEach(x => { x.textContent = 'in ' + dur(Math.ceil(+x.dataset.at! - T)); });
  drawMap(b, f);
}

/** The next five blocks; after Sunday night it carries on with Monday. */
function buildUps() {
  const box = $('ups');
  box.innerHTML = '';
  for (let i = cur + 1, n = 0; n < 5 && i < cur + items.length; i++) {
    const b = items[i % items.length], at = b.a + (i >= items.length ? WEEK : 0);
    if (i >= items.length && b.a < 0) continue; // the same night as the week's last sleep
    const id = 'up' + n++;
    const el = tint(make('div', 'up', box), b.k);
    const other = Math.floor(at / DAY) !== Math.floor(T / DAY) ? DK[Math.floor(at / DAY) % 7] + ' ' : '';
    el.innerHTML = `<button aria-expanded="false" aria-controls="${id}"><span class="dot"></span><span><b>${esc(b.label)}</b><small>${other}${hm(b.a)} to ${hm(b.e)}</small></span><small data-at="${at}"></small><span class="chev"></span></button>
      <div class="more" id="${id}"><div><p>${esc(where(b))}</p><p>${kindName(b.k)}, ${dur(b.e - b.a)}</p><button class="go">Go to this moment</button></div></div>`;
    const head = el.firstElementChild as HTMLButtonElement;
    head.onclick = () => {
      const open = !el.classList.contains('open');
      box.querySelectorAll('.up').forEach(u => { u.classList.remove('open'); u.firstElementChild!.setAttribute('aria-expanded', 'false'); });
      el.classList.toggle('open', open);
      head.setAttribute('aria-expanded', String(open));
      preview = open ? b : null;
      render();
    };
    el.querySelector<HTMLButtonElement>('.go')!.onclick = () => {
      go(b.a);
      scroller.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
    };
  }
}

// ---------- Map ----------
const map = L.map('map', { zoomSnap: 0.25 }).setView([places.H.lat, places.H.lng], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);
const layer = L.layerGroup().addTo(map);
const me = L.marker([places.H.lat, places.H.lng], {
  icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), zIndexOffset: 1000, interactive: false,
}).addTo(map);

let mapKey = '';                       // what the map was drawn for; '' = draw again
let done: L.Polyline | null = null;    // the part of the trip already driven
let fitted = false, fitTimer = 0;
let routes = new Map<string, Route>(); // routes that have arrived
const asked = new Set<string>();

const ll = (k: string): L.LatLngTuple => [places[k as PlaceKey].lat, places[k as PlaceKey].lng];

/** The route if it is here; otherwise fetch it and redraw when it arrives. */
function route(loc: string): Route | undefined {
  if (!asked.has(loc)) {
    asked.add(loc);
    const into = routes; // the places may change while it loads
    void getRoute(...tripEnds(loc)).then(r => { into.set(loc, r); if (into === routes) { mapKey = ''; render(); } });
  }
  return routes.get(loc);
}

/** When you are at a place on day d: the stay that is on now, else the next one, else the last one. */
function stay(k: string, d: number): string {
  const stays: { a: number; e: number }[] = [];
  for (const b of items) {
    if (b.k === 't' || b.loc !== k || b.e <= d * DAY || b.a >= (d + 1) * DAY) continue;
    const l = stays[stays.length - 1];
    if (l && l.e === b.a) l.e = b.e; else stays.push({ a: b.a, e: b.e });
  }
  const x = stays.find(s => s.e > T) ?? stays[stays.length - 1];
  if (!x) return '';
  if (x.a <= d * DAY && x.e >= (d + 1) * DAY) return 'all day';
  if (x.a <= d * DAY) return 'until ' + hm(x.e);
  return x.e >= (d + 1) * DAY ? 'from ' + hm(x.a) : `${hm(x.a)} to ${hm(x.e)}`;
}

const fact = (value: string, label: string) => `<div><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
const km = (meters: number) => (meters / 1000).toFixed(1) + ' km';
/** The usual drive next to the planned time; without the routing server there is only a straight line. */
const driveFact = (r: Route | undefined, plan: number) =>
  !r ? fact('…', 'usual drive') : r.real ? fact(`${Math.round(r.seconds / 60)} min`, `usual drive, ${plan} planned`) : fact(`${plan} min`, 'planned');

function drawMap(b: Item, f: number) {
  const d = Math.floor(T / DAY);
  const trips = items.filter(x => x.k === 't' && dayOf(x) === d);
  const driving = b.k === 't' && !preview;
  const focus = preview ?? b;
  const trip = focus.k === 't' ? focus : preview ? undefined : trips.find(x => x.a >= T);
  $('mTrip').setAttribute('aria-pressed', String(!whole));
  $('mDay').setAttribute('aria-pressed', String(whole));

  const key = [whole, d, cur, preview?.a].join();
  if (key !== mapKey) {
    mapKey = key;
    layer.clearLayers();
    done = null;
    const show = whole ? trips : trip ? [trip] : [];
    const pts: L.LatLngExpression[] = [];
    const stops = new Set<string>();
    const lines: Route[] = [];
    for (const t of show) {
      tripEnds(t.loc).forEach(k => { stops.add(k); pts.push(ll(k)); });
      const r = route(t.loc);
      if (r) { lines.push(r); pts.push(...r.pts); }
    }
    if (!show.length) { const k = focus.k === 't' ? tripEnds(focus.loc)[0] : focus.loc; stops.add(k); pts.push(ll(k)); }
    for (const r of lines) L.polyline(r.pts, { className: 'casing', interactive: false }).addTo(layer);
    for (const r of lines) L.polyline(r.pts, { className: whole ? 'dayline' : 'route', interactive: false }).addTo(layer);
    if (driving && !whole) done = L.polyline([], { className: 'done', interactive: false }).addTo(layer);
    const north = Math.max(...[...stops].map(k => ll(k)[0]));
    for (const k of stops) {
      const top = ll(k)[0] === north;
      const text = whole || !trip ? stay(k, d) : tripEnds(trip.loc)[0] === k ? 'leave ' + hm(trip.a) : 'arrive ' + hm(trip.e);
      L.marker(ll(k), { icon: L.divIcon({ className: '', html: '<div class="stop"></div>', iconSize: [14, 14] }), interactive: false })
        .bindTooltip(`<b>${esc(placeName(k))}</b>${text}`, { permanent: true, direction: top ? 'top' : 'bottom', offset: [0, top ? -10 : 10], className: 'lab' })
        .addTo(layer);
    }
    const fit = () => map.fitBounds(L.latLngBounds(pts), { padding: [58, 58], maxZoom: 15, animate: fitted && !calm.matches });
    clearTimeout(fitTimer);
    if (fitted) fitTimer = window.setTimeout(fit, 140); // wait until a fast drag settles
    else { fit(); fitted = true; }
  }

  // You
  if (b.k === 't') {
    const r = route(b.loc);
    const [from, to] = tripEnds(b.loc).map(ll);
    const pos = r ? pointAt(r, f) : ([from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f] as L.LatLngTuple);
    me.setLatLng(pos);
    if (r && done) done.setLatLngs([...r.pts.filter((_, i) => r.cum[i] <= f * r.meters), pos]);
  } else me.setLatLng(ll(b.loc));

  // Words and numbers
  let title: string, facts: string;
  if (whole) {
    const rs = trips.map(t => route(t.loc));
    const all = rs.every(r => r), real = rs.every(r => r?.real);
    title = `${DK[d]}: ${trips.length === 1 ? '1 trip' : `${trips.length} trips`}`;
    facts = fact(all ? km(rs.reduce((n, r) => n + r!.meters, 0)) : '…', real || !all ? 'in total' : 'in a straight line')
      + (real ? fact(dur(Math.round(rs.reduce((n, r) => n + r!.seconds, 0) / 60)), 'driving') : fact(dur(trips.reduce((n, t) => n + t.e - t.a, 0)), 'planned travel'))
      + fact(trips.length ? hm(trips[trips.length - 1].e) : 'None', 'last arrival');
  } else if (trip) {
    const r = route(trip.loc), to = placeName(tripEnds(trip.loc)[1]), plan = trip.e - trip.a;
    const line = r && !r.real ? ', straight line' : '';
    if (driving) {
      title = 'On the way to ' + to;
      facts = fact(r ? km(r.meters * (1 - f)) : '…', 'to go' + line) + fact(hm(trip.e), 'planned arrival') + driveFact(r, plan);
    } else {
      title = (preview ? 'Trip to ' : 'Next trip: ') + to;
      facts = fact(hm(trip.a), 'leave') + fact(r ? km(r.meters) : '…', 'distance' + line) + driveFact(r, plan);
    }
  } else {
    title = preview ? placeName(focus.loc) : 'No more trips today';
    facts = fact(placeName(focus.loc), preview ? 'place' : 'you are here') + fact(hm(focus.a), 'from') + fact(hm(focus.e), 'until');
  }
  $('trip').textContent = title;
  if ($('facts').dataset.html !== facts) { $('facts').dataset.html = facts; $('facts').innerHTML = facts; }
}
$('mTrip').onclick = () => { whole = false; render(); };
$('mDay').onclick = () => { whole = true; render(); };

// ---------- Moving through time ----------
const sync = () => { scroller.scrollLeft = T * PX; };
function stop() { cancelAnimationFrame(glide); glide = 0; }

/** Glide to a moment. */
function go(to: number, thenLive = false) {
  stop();
  live = false;
  to = clamp(to);
  const from = T, start = performance.now(), ms = calm.matches ? 0 : Math.min(900, 350 + Math.abs(to - from) / 6);
  const step = (n: number) => {
    const x = ms ? Math.max(0, Math.min(1, (n - start) / ms)) : 1;
    T = from + (to - from) * (1 - (1 - x) ** 3);
    if (x < 1) glide = requestAnimationFrame(step);
    else { glide = 0; T = to; if (thenLive) { live = true; T = nowT(); } }
    sync();
    render();
  };
  glide = requestAnimationFrame(step);
}

// The browser's own scrolling gives momentum on a phone. Our own moves land within a pixel and are ignored.
scroller.addEventListener('scroll', () => {
  if (glide || view.hidden || Math.abs(scroller.scrollLeft - T * PX) <= 1.5) return;
  live = false;
  T = clamp(scroller.scrollLeft / PX);
  render();
}, { passive: true });
scroller.addEventListener('wheel', stop, { passive: true });

// Dragging with a mouse
let drag: { x: number; left: number } | null = null;
let moved = false;
scroller.addEventListener('pointerdown', e => {
  stop();
  moved = false;
  if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: scroller.scrollLeft };
});
window.addEventListener('pointermove', e => {
  if (!drag) return;
  if (Math.abs(e.clientX - drag.x) > 4) { moved = true; scroller.classList.add('drag'); }
  if (moved) scroller.scrollLeft = drag.left - (e.clientX - drag.x);
});
for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => { drag = null; scroller.classList.remove('drag'); });
track.addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('.tblk');
  if (el && !moved) go(items[+el.dataset.i!].a);
});
scroller.addEventListener('keydown', e => {
  const d = ({ ArrowLeft: -5, ArrowRight: 5, PageUp: -60, PageDown: 60 } as Record<string, number>)[e.key];
  if (!d) return;
  e.preventDefault();
  stop();
  live = false;
  T = clamp(T + d);
  sync();
  render();
});
$('live').onclick = () => go(nowT(), true);

setInterval(() => { if (live && !drag && !view.hidden) { T = nowT(); sync(); render(); } }, 1000);

let width = innerWidth; // a phone also fires "resize" when its address bar hides; only a new width matters
window.addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; redraw(); } });

/** Draw everything again, e.g. after the screen was hidden. */
function redraw() {
  if (view.hidden) return;
  map.invalidateSize();
  mapKey = '';
  fitted = false;
  sync();
  render();
}

// ---------- Used by app.ts ----------
/** Show the real time, or a given minute of the week. */
export function showNow(at?: number) {
  stop();
  live = at === undefined;
  T = at === undefined ? nowT() : clamp(at);
  redraw();
}

/** The schedule or places changed. */
export function rebuildNow() {
  clearRoutes();
  routes = new Map();
  asked.clear();
  items = buildItems();
  buildTrack();
  cur = -1;
  redraw();
}
