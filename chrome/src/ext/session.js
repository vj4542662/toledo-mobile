/* Signing in again without being asked, as long as you are still signed in at KU Leuven itself.
   Every site keeps its own session: the portal, Blackboard and KU Loket. */
import { ask, BIZZ, DOOR, ENTER, LOKET_IN, KURT, onNet, PORTAL, SEARCH, ULTRA, VALVAS } from '../net.js';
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
  print: balance,
};
const inside = async (at) => { try { await TRY[at](); return true; } catch (e) { return !e.auth && e.status > 0; } };
async function frame(at) {
  const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.style.display = 'none'; f.src = DOOR[at]; document.body.appendChild(f);
  try { for (const ms of [1200, 1500, 2500, 3500]) { await wait(ms); if (await inside(at)) return true; } return false; } finally { f.remove(); }
}
const tab = (at) => chrome.runtime.sendMessage({ op: 'visit', at }).then((r) => !!(r && r.ok) && inside(at), () => false);
/** are you still signed in on the site you are looking at? */
const here = () => ask(HERE === 'portal' ? PORTAL + '/portal/api/user' : ULTRA + '/learn/api/v1/users/me').then(() => true, (e) => !e.auth);
const waking = {}, slept = {}, seen = {};
function wake(at, asked) {
  if (waking[at]) return waking[at];
  if (Date.now() - (slept[at] || 0) < (asked ? 8e3 : 6e4)) return Promise.resolve(false);
  waking[at] = (async () => {
    if (!(await here())) { slept[at] = Date.now(); return false; } // then the others won't let you in either: first this one, see watch()
    if (at === 'loket') await chrome.runtime.sendMessage({ op: 'tidy' }).catch(() => {}); // signing in there leaves cookies behind, too many and it refuses everything
    if (HERE === 'portal' && await frame(at)) return true;
    // a tab, even for a moment, only when you are waiting for the answer
    if (asked && Date.now() - (seen[at] || 0) > 5 * 6e4) { seen[at] = Date.now(); if (await tab(at)) return true; }
    slept[at] = Date.now(); return false;
  })().finally(() => { delete waking[at]; });
  return waking[at];
}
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
