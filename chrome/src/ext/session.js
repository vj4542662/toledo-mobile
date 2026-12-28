/* Signing in again without being asked, as long as you are still signed in at KU Leuven itself.
   Every site keeps its own session: the portal, Blackboard and KU Loket. */
import { ask, BIZZ, DOOR, ENTER, LOKET_IN, KURT, onNet, PORTAL, SEARCH, sportMe, ULTRA, USC, VALVAS } from '../net.js';
import { anyLu, luOf } from '../data/live.js';
import { balance } from '../data/print.js';
import { flushDisk, pref } from './disk.js';
import { ultraLink, WANT } from './routes.js';

export const HERE = location.origin === PORTAL ? 'portal' : 'ultra';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const once = (k, ms) => { try { const t = Number(sessionStorage.getItem(k)) || 0; if (Date.now() - t < ms) return false; sessionStorage.setItem(k, String(Date.now())); return true; } catch { return false; } };
let last = Number(localStorage.getItem('tmx-ok')) || 0;
/** Blackboard answered not long ago, so a course can open straight away */
export const fresh = () => Date.now() - last < 45 * 6e4;

/* KU Loket, the search, Ad Valvas and enrolling each sign you in through their own start page. On the portal a hidden frame does
   that without leaving the page (it is the same site); from Blackboard it takes a tab that is open for a moment. */
const TRY = {
  loket: () => ask(LOKET_IN),
  zoeken: () => ask(SEARCH + '/index/_search?size=0&from=0', { method: 'POST', json: { query: { match_all: {} } } }),
  valvas: () => ask(VALVAS + '/student/messages', { as: 'html' }),
  inschrijven: () => ask(BIZZ + '/learningUnits/unenroll', { as: 'html' }),
  kurt: () => ask(KURT + '/api/information'),
  print: balance, sport: sportMe,
};
const inside = async (at) => { try { await TRY[at](); return true; } catch (e) { return !e.auth && e.status > 0; } };
/** signing in goes over several pages, each sending you on to the next. As soon as one stays, we look whether you are in; no new page for 3 s: it won't work */
async function frame(at) {
  const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.style.display = 'none';
  // Sport keeps its key in the page itself, so the service worker looks into the frame
  if (at === 'sport') { f.src = USC + '/'; document.body.appendChild(f); try { return !!(await chrome.runtime.sendMessage({ op: 'sportin' }).catch(() => null) || {}).ok; } finally { f.remove(); } }
  let n = 0, seen = 0, t = Date.now(); const end = t + 12e3;
  f.addEventListener('load', () => { n++; t = Date.now(); }); f.src = DOOR[at]; document.body.appendChild(f);
  try {
    while (Date.now() < end) {
      await wait(100); const still = Date.now() - t;
      if (n > seen && still > 300) { seen = n; if (await inside(at)) return true; } else if (n === seen && still > (n ? 3e3 : 6e3)) break;
    }
    return await inside(at);
  } finally { f.remove(); }
}
const tab = (at) => chrome.runtime.sendMessage(at === 'sport' ? { op: 'sportin', tab: true } : { op: 'visit', at }).then((r) => !!(r && r.ok) && inside(at), () => false);
/** are you still signed in on the site you are looking at? */
const here = () => ask(HERE === 'portal' ? PORTAL + '/portal/api/user' : ULTRA + '/learn/api/v1/users/me').then(() => true, (e) => !e.auth);
const busy = {}, shut = {}, seen = {}, NO_FRAME = 'tmx-tab:';
/** everybody who asks for the same thing at the same time waits for the one answer */
const share = (k, f) => busy[k] || (busy[k] = f().finally(() => { delete busy[k]; }));
/** without you noticing: 'in', 'out' when you are signed out here too, or 'shut' */
function quiet(at, asked) {
  const s = shut[at]; if (s && Date.now() - s.t < (asked ? 8e3 : 6e4)) return Promise.resolve(s.r);
  return share(at, async () => {
    let r = 'shut';
    if (!(await here())) r = 'out'; // then the others won't let you in either: first this one, see watch()
    else {
      if (at === 'loket') await chrome.runtime.sendMessage({ op: 'tidy' }).catch(() => {}); // signing in there leaves cookies behind, too many and it refuses everything
      if (HERE === 'portal' && Date.now() - (Number(localStorage.getItem(NO_FRAME + at)) || 0) > 3 * 864e5 && await frame(at)) r = 'in';
    }
    if (r === 'in') delete shut[at]; else shut[at] = { r, t: Date.now() };
    return r;
  });
}
/** with a tab that is open for a moment: only when you are waiting for the answer, and not again and again */
const loud = (at) => share('tab ' + at, async () => {
  if (Date.now() - (seen[at] || 0) < 5 * 6e4) return inside(at);
  seen[at] = Date.now(); const ok = await tab(at);
  if (ok && HERE === 'portal') localStorage.setItem(NO_FRAME + at, String(Date.now())); // the hidden frame is no use for this one: straight to the tab the next days
  return ok;
});
const wake = async (at, asked) => { const r = await quiet(at, asked); return r === 'in' || (r === 'shut' && !!asked && loud(at)); };
/** asked: you are waiting for this, it is not a refresh in the background */
export const within = (at, asked) => async (fn) => { try { return await fn(); } catch (e) { if (!e.auth || e.at !== at || !(await wake(at, asked))) throw e; return fn(); } };
export const withLoket = within('loket');

/** on the way to the sign-in page: nothing has to be shown here any more */
export let leaving = false;
/** goes to KU Leuven's sign-in page, or straight through it when you are still signed in there; you come back where you were */
export function signIn(path) {
  leaving = true;
  if (HERE === 'portal') { pref.set('want', { p: path, ts: Date.now() }); flushDisk(); location.replace(ENTER); return; } // the sign-in page forgets what stands after #
  const pk = (/^\/vak\/(_\d+_\d+)/.exec(path) || [])[1], lu = (pk && luOf(pk)) || anyLu();
  location.replace(lu ? ultraLink(lu) + WANT + encodeURIComponent(path) : ULTRA + '/ultra/course?tmx=0');
}
const ALL = 'tmx-all';
/** the other services let you in by themselves once you are signed in at KU Leuven itself, so on the portal one sign-in on this page is enough for
    all of them. Not when that was just done and a service still asks: that one wants its own page (Sport may ask a question first) */
export const oneIn = () => { try { return HERE === 'portal' && Date.now() - (Number(sessionStorage.getItem(ALL)) || 0) > 10 * 6e4; } catch { return false; } };
export function signInAll(path) { try { sessionStorage.setItem(ALL, String(Date.now())); } catch { /* then the button stays the same */ } signIn(path); }
/** state: { portal|ultra|loket: 'ok'|'auth'|'fail' }, for the check in Instellingen and the note on top of a page */
export const state = {};
export function watch(path, lost) {
  onNet((site, s) => {
    state[site] = s;
    if (site === 'ultra' && s === 'ok') { last = Date.now(); if (last - (Number(localStorage.getItem('tmx-ok')) || 0) > 6e4) localStorage.setItem('tmx-ok', String(last)); }
    if (s !== 'auth') return;
    if (site === 'ultra') last = 0;
    if (site !== HERE) return;
    if (!once('tmx-in', 9e4)) { lost(); return; }
    // the portal has an address for it; Blackboard goes through the link Toledo itself uses for a course
    signIn(path());
  });
  // a small request now and then keeps the session alive while you are reading
  const ping = () => { if (document.visibilityState === 'visible') here(); };
  setInterval(ping, 4 * 6e4);
}
