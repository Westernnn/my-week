// Sign-in screen: sign in, create an account, or use the app without an account.
// There is no "forgot password" email: the app owner resets passwords in Supabase (see CLAUDE.md).
import { signIn, signUp, signupsClosed, useWithoutAccount } from './cloud';
import { $ } from './util';

type View = 'signin' | 'signup';

export function showAuth(start: View = 'signin') {
  const email = $<HTMLInputElement>('aEmail'), pass = $<HTMLInputElement>('aPass');
  const msg = $('aMsg'), submit = $<HTMLButtonElement>('aSubmit');
  let view: View = start;
  let closed = false; // new sign-ups switched off in Supabase

  const say = (text: string, ok = false) => { msg.textContent = text; msg.classList.toggle('ok', ok); };

  function show(v: View) {
    view = v;
    say('');
    $('aIntro').textContent = v === 'signin'
      ? 'Your schedule stays in sync on all your devices.'
      : "Use at least 6 characters for the password. You'll be signed in right away. Check your email for typos: you'll need it on your other devices.";
    submit.textContent = v === 'signin' ? 'Sign in' : 'Create account';
    $('aTabIn').setAttribute('aria-pressed', String(v === 'signin'));
    $('aTabUp').setAttribute('aria-pressed', String(v === 'signup'));
    $('aForgot').hidden = v !== 'signin';
    pass.autocomplete = v === 'signin' ? 'current-password' : 'new-password';
    // Sign-ups closed: replace the form with a big notice
    const shut = v === 'signup' && closed;
    $('aClosed').hidden = !shut;
    $('aIntro').hidden = $('aEmailRow').hidden = $('aPassRow').hidden = submit.hidden = shut;
    if (!shut) email.focus();
  }

  void signupsClosed().then(c => {
    closed = c;
    if (view === 'signup') show('signup');
  });

  $('aTabIn').onclick = () => show('signin');
  $('aTabUp').onclick = () => show('signup');
  const reveal = (on: boolean) => {
    pass.type = on ? 'text' : 'password';
    $('aShow').textContent = on ? 'Hide' : 'Show';
    $('aShow').setAttribute('aria-pressed', String(on));
  };
  $('aShow').onclick = () => { reveal(pass.type === 'password'); pass.focus(); };
  $('aLocal').onclick = () => {
    if (!confirm('Use the app without an account? Your schedule will only be saved on this device. You can sign in later from the Week tab.')) return;
    useWithoutAccount();
    location.reload();
  };

  $('aForm').onsubmit = async ev => {
    ev.preventDefault();
    if (view === 'signup' && closed) return;
    const e = email.value.trim(), p = pass.value;
    if (!/^\S+@\S+\.\S+$/.test(e)) return say('Enter a valid email address.');
    if (p.length < 6) return say('The password must be at least 6 characters.');

    reveal(false); // so password managers recognise the field
    submit.disabled = true;
    say('One moment…', true);
    try {
      if (view === 'signin') {
        const err = await signIn(e, p);
        if (err) return say(err);
        location.reload();
      } else {
        const err = await signUp(e, p);
        if (err) return say(err);
        location.reload(); // signed in straight away
      }
    } finally {
      submit.disabled = false;
    }
  };

  show(start);
}
