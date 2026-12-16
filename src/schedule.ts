// The app starts EMPTY. A schedule is added by the user (Welcome screen -> paste or import) and saved on their device.
// See format.ts for the exact format.
//
// Block: [start "HH:MM", end "HH:MM", category, label, location]
// Categories: c class/work, s study/tasks, g gym/sport, fa family, f free, r meals/routine, t travel
// Locations: H home, W work/school, B regular place (gym...), F family/other; travel = "FROM-TO"

export type CatKey = 'c' | 's' | 'g' | 'fa' | 'f' | 'r' | 't';
export type PlaceKey = 'H' | 'W' | 'B' | 'F';
export type DayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type Block = [start: string, end: string, cat: CatKey, label: string, loc: string];
export interface Place { name: string; address: string; lat: number; lng: number }
export interface Category { name: string }

/** Time zone used for "now". Defaults to the device's; a schedule file can set its own ("timezone": "Asia/Tashkent"). */
export const settings = { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' };

// Placeholders, replaced when a schedule is added.
export const places: Record<PlaceKey, Place> = {
  H: { name: 'Home', address: '', lat: 41.3111, lng: 69.2797 },
  W: { name: 'Work / school', address: '', lat: 41.3111, lng: 69.2797 },
  B: { name: 'Regular place', address: '', lat: 41.3111, lng: 69.2797 },
  F: { name: 'Family / other', address: '', lat: 41.3111, lng: 69.2797 },
};

// The colours are in views.css (--cat-c, --cat-c-bg, ...).
export const categories: Record<CatKey, Category> = {
  c: { name: 'Class / work' },
  s: { name: 'Study / tasks' },
  g: { name: 'Gym / sport' },
  fa: { name: 'Family' },
  f: { name: 'Free' },
  r: { name: 'Meals / routine' },
  t: { name: 'Travel' },
};

export const days: Record<DayKey, Block[]> = {
  Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [],
};
