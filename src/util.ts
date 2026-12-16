// Small helpers shared by the Now and Week screens.
import { categories, days, places, settings, type CatKey, type DayKey, type PlaceKey } from './schedule';

export type Kind = CatKey | 'z'; // z = sleep: the time between two days' blocks
export const DK = Object.keys(days) as DayKey[];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY = 1440;
export const WEEK = 7 * DAY;

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
export function make(tag: string, cls: string, parent: Element): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}

/** "09:30" -> minutes since midnight */
export const mins = (t: string) => { const [a, b] = t.split(':'); return +a * 60 + +b; };
const p2 = (n: number) => String(n).padStart(2, '0');
/** Minutes (from any midnight, also negative) -> "09:30" */
export const hm = (n: number) => { const x = ((Math.floor(n) % DAY) + DAY) % DAY; return p2(Math.floor(x / 60)) + ':' + p2(x % 60); };
export const dur = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`);

export const kindName = (k: Kind) => (k === 'z' ? 'Sleep' : categories[k].name);
/** Give an element the colours of an activity type (--k text/strong, --kb background). */
export function tint<T extends HTMLElement>(el: T, k: Kind): T {
  el.style.setProperty('--k', `var(--cat-${k})`);
  el.style.setProperty('--kb', `var(--cat-${k}-bg)`);
  return el;
}

export const tripEnds = (loc: string) => loc.split('-') as [PlaceKey, PlaceKey];
export const placeName = (k: string) => places[k as PlaceKey].name;

/** The time now in the schedule's time zone: day 0 = Monday, and minutes since midnight (with seconds as a fraction). */
export function clock(): { day: number; min: number } {
  const n = new Date(new Date().toLocaleString('en-US', { timeZone: settings.timezone }));
  return { day: (n.getDay() + 6) % 7, min: n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60 };
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
