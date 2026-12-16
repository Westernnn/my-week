// The app once a schedule is loaded: switches between the Now and Week screens and keeps them on the current time.
import { $ } from './util';
import { showNow, rebuildNow } from './now';
import { showWeek, rebuildWeek, onOpenNow } from './week';
import { onScheduleChange } from './manage';
import './views.css'; // last, so it can restyle Leaflet's own CSS (imported in now.ts)

document.body.classList.add('ready');

// Switching tabs always lands on the current time, unless a moment was chosen on the Week screen
function setTab(name: 'now' | 'week', at?: number) {
  document.querySelectorAll<HTMLElement>('.tab').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === name);
    b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false');
  });
  $('view-now').hidden = name !== 'now';
  $('view-week').hidden = name !== 'week';
  window.scrollTo(0, 0);
  if (name === 'now') showNow(at); else showWeek();
}
document.querySelectorAll<HTMLElement>('.tab').forEach(b => { b.onclick = () => setTab(b.dataset.tab as 'now' | 'week'); });
onOpenNow(t => setTab('now', t));
onScheduleChange(() => { rebuildNow(); rebuildWeek(); });

rebuildNow();
rebuildWeek();
setTab('now');

// Every time the app is opened again (from the home screen or another app), jump to the current time
function onReturn() {
  if (!$('view-now').hidden) showNow(); else showWeek();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') onReturn(); });
window.addEventListener('pageshow', e => { if (e.persisted) onReturn(); });
