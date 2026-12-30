/* Signing in again without being asked, as long as you are still signed in at KU Leuven itself.
   Every site keeps its own session: the portal, Blackboard and KU Loket. */
import { ask, BIZZ, ENTER, LOKET_IN, KURT, onNet, PORTAL, SEARCH, sportMe, ULTRA, VALVAS } from '../net.js';
import { anyLu, luOf } from '../data/live.js';
import { balance } from '../data/print.js';
import { data, flushDisk, pref } from './disk.js';
import { ultraLink, WANT } from './routes.js';

export const HERE = location.origin === PORTAL ? 'portal' : 'ultra';
const once = (k, ms) => { try { const t = Number(sessionStorage.getItem(k)) || 0; if (Date.now() - t < ms) return false; sessionStorage.setItem(k, String(Date.now())); return true; } catch { return false; } };
let last = Number(localStorage.getItem('tmx-ok')) || 0;
/** Blackboard answered not long ago, so a course can open straight away */
export const fresh = () => Date.now() - last < 45 * 6e4;

/* KU Loket, the search, Ad Valvas, enrolling, KURT, Print and Sport each sign you in through their own start page. That takes a tab that is open
   for a moment. A hidden frame can't do it: KU Leuven's sign-in starts with a page of its own ("Loading Session Information"), and that page
   refuses to stand in a frame, also when you are signed in there (seen on 30/12/2026). */
const TRY = {
  loket: () => ask(LOKET_IN),
  zoeken: () => ask(SEARCH + '/index/_search?size=0&from=0', { method: 'POST', json: { query: { match_all: {} } } }),
  valvas: () => ask(VALVAS + '/student/messages', { as: 'html' }),
  inschrijven: () => ask(BIZZ + '/learningUnits/unenroll', { as: 'html' }),
  kurt: () => ask(KURT + '/api/information'),
  print: balance, sport: sportMe,
};
const inside = async (at) => { try { await TRY[at](); return true; } catch (e) { return !e.auth && e.status > 0; } };
const visit = (at) => chrome.runtime.sendMessage(at === 'sport' ? { op: 'sportin', tab: true } : { op: 'visit', at }).then((r) => !!(r && r.ok) && inside(at), () => false);
/** are you still signed in on the site you are looking at? */
const here = () => ask(HERE === 'portal' ? PORTAL + '/portal/api/user' : ULTRA + '/learn/api/v1/users/me').then(() => true, (e) => !e.auth);
const busy = {}, seen = {}, now = {}, CAME = 'cameIn', TRIED = 'triedIn:', since = (t) => Date.now() - (Number(t) || 0);
/** you just came from KU Leuven's sign-in page, so the services will let you in as well */
export const cameIn = () => pref.set(CAME, Date.now());
/** You can see that tab, so: when you are waiting for the answer, but not again and again. In the background (how: 'old', what we have is not from
    now) only once after you signed in: otherwise that page would ask your phone for an approval that you know nothing about */
const may = (at, how) => (how === true || since(now[at]) < 3e4 ? since(seen[at]) > 5 * 6e4 : how === 'old' && !document.hidden && since(pref.get(CAME)) < 36e5 && (pref.get(TRIED + at) || 0) < pref.get(CAME));
/** gets you in at a service, as long as you are signed in at KU Leuven itself. Everybody who asks at the same time waits for the one answer */
function wake(at, how) {
  if (busy[at]) return busy[at];
  if (!may(at, how)) return seen[at] ? inside(at) : Promise.resolve(false);
  return (busy[at] = (async () => {
    if (!(await here())) return false; // signed out here too, then the others won't let you in either: first this one, see watch()
    seen[at] = Date.now(); pref.set(TRIED + at, seen[at]);
    if (at === 'loket') await chrome.runtime.sendMessage({ op: 'tidy' }).catch(() => {}); // signing in there leaves cookies behind, too many and it refuses everything
    return visit(at);
  })().finally(() => { delete busy[at]; }));
}
/** how: true when you are waiting for this, 'old' when it is a refresh in the background of something that is not from now, else nothing */
export const within = (at, how) => async (fn) => { try { return await fn(); } catch (e) { if (!e.auth || e.at !== at || !(await wake(at, how))) throw e; return fn(); } };

/** on the way to the sign-in page: nothing has to be shown here any more */
export let leaving = false;
const PRESSED = 'tmx-ask:';
/** goes to KU Leuven's sign-in page, or straight through it when you are still signed in there; you come back where you were (see back() in routes.js).
    at: the site that asked for it. Blackboard has a session of its own, and only Toledo's link to a course opens it */
export function signIn(path, at = HERE) {
  leaving = true;
  try { sessionStorage.setItem(PRESSED + at, String(Date.now())); } catch { /* then the button stays the same */ }
  // these were put together with the old copy of what a site didn't give, so they are asked again as soon as you are back
  ['agenda', 'exams'].forEach((k) => { const d = data.get(k); if (d) data.set(k, { v: d.v, ts: 0 }); });
  pref.set('want', { p: path, ts: Date.now(), trip: true }); flushDisk();
  const pk = (/^\/vak\/(_\d+_\d+)/.exec(path) || [])[1], lu = (pk && luOf(pk)) || anyLu();
  if (at !== 'ultra' && (at === 'portal' || state.portal === 'auth' || state.ultra !== 'auth')) location.replace(ENTER);
  else location.replace(lu ? ultraLink(lu) + WANT + encodeURIComponent(path) : HERE === 'portal' ? ENTER : ULTRA + '/ultra/course?tmx=0');
}
/** Signing in at KU Leuven opens the other services too. Not when you just did that and this one still asks: then it wants its own page (Sport may ask a question first) */
export const oneIn = (at) => { try { return since(sessionStorage.getItem(PRESSED + at)) > 10 * 6e4; } catch { return false; } };
/** you want to try it again now */
export const retry = (at) => { delete seen[at]; now[at] = Date.now(); };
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
