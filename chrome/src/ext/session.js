/* Signing in again without being asked, as long as you are still signed in at KU Leuven itself.
   Every site keeps its own session: the portal, Blackboard and KU Loket. */
import { ask, LOKET, onNet, PORTAL, ULTRA } from '../net.js';
import { anyLu, luOf } from '../data/live.js';
import { ultraLink, WANT } from './routes.js';

export const HERE = location.origin === PORTAL ? 'portal' : 'ultra';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const once = (k, ms) => { try { const t = Number(sessionStorage.getItem(k)) || 0; if (Date.now() - t < ms) return false; sessionStorage.setItem(k, String(Date.now())); return true; } catch { return false; } };
let last = Number(localStorage.getItem('tmx-ok')) || 0;
/** Blackboard answered not long ago, so a course can open straight away */
export const fresh = () => Date.now() - last < 45 * 6e4;

/* KU Loket signs in through its own start page; a hidden frame does the same without leaving this page */
let waking = null, slept = 0;
function wake() {
  if (waking) return waking;
  if (HERE !== 'portal' || Date.now() - slept < 6e4) return Promise.resolve(false);
  const f = document.createElement('iframe'); f.src = LOKET + '/sap/bc/ui2/start_up?so=%2A&action=%2A&sap-language=NL'; f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.style.display = 'none'; document.body.appendChild(f);
  waking = (async () => { for (const ms of [1500, 1500, 3000, 4000]) { await wait(ms); try { await ask(`${LOKET}/sap/opu/odata/sap/ZC_ISP_ST_OPO_SRV/RegistrationSet?$format=json&sap-client=200&$top=1&$filter=page%20eq%20'boekOpo'`); return true; } catch (e) { if (!e.auth) return e.status > 0; } } slept = Date.now(); return false; })().finally(() => { f.remove(); waking = null; });
  return waking;
}
export async function withLoket(fn) { try { return await fn(); } catch (e) { if (!e.auth || !(await wake())) throw e; return fn(); } }

/** loads this page again in a way that signs you in; you come back where you were */
export function signIn(path) {
  if (HERE === 'portal') { location.reload(); return; }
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
    // the portal signs in by loading it again; Blackboard through the link Toledo itself uses for a course
    signIn(path());
  });
  // a small request now and then keeps the session alive while you are reading
  const ping = () => { if (document.visibilityState === 'visible') ask(HERE === 'portal' ? PORTAL + '/portal/api/user' : ULTRA + '/learn/api/v1/users/me').catch(() => {}); };
  setInterval(ping, 4 * 6e4);
}
