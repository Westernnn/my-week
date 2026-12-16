// "Schedule and account" at the bottom of the Week screen: edit as text, add a block, backup, reset, account and sync.
import { places, categories, type Block, type CatKey, type DayKey, type PlaceKey } from './schedule';
import { paint, reset, exportJson, importJson } from './store';
import { account, syncState, signOut, flushNow, changePassword, type SyncState } from './cloud';
import { $, esc, clock, DK, DAY_NAMES } from './util';

let rebuild: () => void = () => {};
/** What to redraw when the schedule changes. */
export function onScheduleChange(fn: () => void) { rebuild = fn; }

// ---------- Add block ----------
const dlg = $<HTMLDialogElement>('editor');
const sel = (id: string) => $<HTMLSelectElement>(id);
const inp = (id: string) => $<HTMLInputElement>(id);

function fillSelects() {
  const opts = (items: [string, string][]) => items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
  const placeOpts = opts((Object.keys(places) as PlaceKey[]).map(k => [k, places[k].name]));
  sel('edDay').innerHTML = opts(DK.map((d, i) => [d, DAY_NAMES[i]]));
  sel('edCat').innerHTML = opts((Object.keys(categories) as CatKey[]).map(k => [k, categories[k].name]));
  sel('edPlace').innerHTML = placeOpts;
  sel('edFrom').innerHTML = placeOpts;
  sel('edTo').innerHTML = placeOpts;
}
fillSelects();

function syncType() {
  const trip = sel('edCat').value === 't';
  $('edPlaceWrap').hidden = trip;
  $('edTripWrap').hidden = !trip;
}
sel('edCat').onchange = syncType;

function openEditor() {
  sel('edDay').value = DK[clock().day];
  inp('edStart').value = '12:00';
  inp('edEnd').value = '13:00';
  sel('edCat').value = 's';
  inp('edLabel').value = '';
  sel('edPlace').value = 'H';
  sel('edFrom').value = 'H';
  sel('edTo').value = 'W';
  $('edErr').textContent = '';
  syncType();
  dlg.showModal();
}

/** After a change here: new place names in the form, and redraw both screens. */
function changed() {
  fillSelects();
  rebuild();
  $('storeNote').textContent = 'Saved.';
}

$('edForm').onsubmit = ev => {
  ev.preventDefault();
  const c = sel('edCat').value as CatKey;
  const loc = c === 't' ? `${sel('edFrom').value}-${sel('edTo').value}` : sel('edPlace').value;
  const nb: Block = [inp('edStart').value, inp('edEnd').value, c, inp('edLabel').value.trim(), loc];
  const err = paint(sel('edDay').value as DayKey, null, nb);
  if (err) { $('edErr').textContent = err; return; }
  dlg.close();
  changed();
};
$('edCancel').onclick = () => dlg.close();
$('addBlock').onclick = openEditor;
$('exportBtn').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
  a.download = 'my-schedule.json';
  a.click();
  URL.revokeObjectURL(a.href);
};
$('importBtn').onclick = () => $('importFile').click();

// Edit as text: the whole schedule as JSON. Change it here, or replace it all by pasting new text.
const pasteDlg = $<HTMLDialogElement>('pasteDlg');
$('pasteBtn').onclick = () => { $<HTMLTextAreaElement>('pasteText').value = exportJson(); $('pasteErr').textContent = ''; pasteDlg.showModal(); };
$('pasteCancel').onclick = () => pasteDlg.close();
$('pasteForm').onsubmit = ev => {
  ev.preventDefault();
  const err = importJson($<HTMLTextAreaElement>('pasteText').value);
  if (err) { $('pasteErr').textContent = err; return; }
  $<HTMLTextAreaElement>('pasteText').value = '';
  pasteDlg.close();
  changed();
};
$<HTMLInputElement>('importFile').onchange = async e => {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  const err = importJson(await f.text());
  if (err) { $('storeNote').textContent = 'Import failed: ' + err; return; }
  changed();
};
$('resetBtn').onclick = () => {
  const where = account().mode === 'cloud' ? 'from your account (on all your devices)' : 'from this device';
  if (!confirm(`Remove your schedule and places ${where}? Export first if you want a copy.`)) return;
  void reset().then(() => location.reload()); // back to the empty start screen
};
$('storeNote').textContent = 'Export makes a backup file of your schedule.';

// ---------- Account and sync ----------
function updateAccount() {
  const a = account();
  const btn = $('acctBtn');
  if (a.mode === 'cloud') {
    $('acctText').textContent = `Signed in as ${a.email}`;
    btn.textContent = 'Sign out';
    btn.onclick = async () => {
      if (!confirm('Sign out? Your schedule stays in your account, and this device forgets it until you sign in again.')) return;
      await signOut();
      location.reload();
    };
    $('pwBtn').hidden = false;
  } else {
    $('pwBtn').hidden = true;
    $('acctText').textContent = 'Not signed in';
    btn.textContent = 'Sign in to sync';
    btn.onclick = async () => {
      await signOut(); // leaves "without an account" mode; the schedule on this device moves into the account on sign-in
      location.reload();
    };
  }
  updateSync(syncState());
}
function updateSync(s: SyncState) {
  const text: Record<SyncState, string> = {
    synced: '✓ Synced with your account',
    saving: 'Saving to your account…',
    offline: 'Offline: changes are saved on this device and will sync when you are back online',
    error: 'Could not reach your account; will try again',
    local: 'Saved on this device only. Sign in to use it on your other devices too.',
  };
  $('syncText').textContent = text[s];
}
// Change password (only when signed in). A forgotten password is reset by the app owner instead.
const pwDlg = $<HTMLDialogElement>('pwDlg');
const pwNew = $<HTMLInputElement>('pwNew'), pwAgain = $<HTMLInputElement>('pwAgain'), pwErr = $('pwErr');
const pwSay = (text: string, ok = false) => { pwErr.textContent = text; pwErr.classList.toggle('ok', ok); };
$('pwBtn').onclick = () => {
  pwNew.value = pwAgain.value = '';
  $<HTMLInputElement>('pwUser').value = account().email; // lets the iPhone's password manager update the saved password
  pwSay('');
  pwDlg.showModal();
  pwNew.focus();
};
$('pwCancel').onclick = () => pwDlg.close();
$('pwForm').onsubmit = async ev => {
  ev.preventDefault();
  if (pwNew.value.length < 6) return pwSay('The password must be at least 6 characters.');
  if (pwNew.value !== pwAgain.value) return pwSay('The two passwords are different. Type them again.');
  const save = $<HTMLButtonElement>('pwSave');
  save.disabled = true;
  pwSay('One moment…', true);
  const err = await changePassword(pwNew.value);
  save.disabled = false;
  if (err) return pwSay(err);
  pwSay('');
  pwDlg.close();
  $('syncText').textContent = 'Password changed. Use the new one next time you sign in.';
};
window.addEventListener('sync-status', e => updateSync((e as CustomEvent<SyncState>).detail));
// A newer version arrived from another device
window.addEventListener('schedule-changed', () => { fillSelects(); rebuild(); });
// Don't lose a change made right before the app is closed
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushNow(); });
updateAccount();
