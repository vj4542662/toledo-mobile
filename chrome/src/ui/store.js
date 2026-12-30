/* App state, data with a cache ("show what we have, then refresh"), and navigation. */
import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';

/* ---- the data source: the real one in the extension, an invented one in the demo */
export let api = null;
export const setApi = (a) => { api = a; };

/* ---- small shared state */
const subs = new Set();
export const S = { path: '/', toast: null, theme: 'auto', mini: false, favs: null, pal: false };
export function set(patch) { Object.assign(S, patch); subs.forEach((f) => f()); }
export function useS() {
  const [, tick] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => { subs.add(tick); return () => subs.delete(tick); }, []); // before any other effect: one of those may already go to another page
  return S;
}
let toastT = 0;
export function toast(text, action) { clearTimeout(toastT); set({ toast: { text, action } }); toastT = setTimeout(() => set({ toast: null }), action ? 6500 : 3200); }

/* ---- settings that stay */
export let prefs = { get: () => undefined, set: () => {} };
export const setPrefs = (p) => { prefs = p; };
export function savePref(k, v) { prefs.set(k, v); set({ [k]: v }); }

/* ---- data */
const mem = new Map(); // key -> { v, ts, err, busy, subs, fn, ttl }
const slot = (k) => { let s = mem.get(k); if (!s) { s = { v: undefined, ts: 0, err: null, busy: null, n: 0, subs: new Set(), fn: null, ttl: 0 }; mem.set(k, s); } return s; };
let disk = null; // { get(key) -> {v, ts} | undefined, set(key, {v, ts}) }
export const setDisk = (d) => { disk = d; };
const kept = (k, s) => { if (s.v === undefined && !s.ts && disk) { const d = disk.get(k); if (d) { s.v = d.v; s.ts = d.ts; } } return s; };
const tell = (s) => s.subs.forEach((f) => f());
function load(k, fn) {
  const s = slot(k);
  if (s.busy) return s.busy;
  // changed by you while the answer was on its way: that answer is from before, so ask again
  const n = s.n, get = async () => { const v = await fn(); return s.n === n ? v : fn(); };
  s.busy = get().then((v) => { s.v = v; s.ts = Date.now(); s.err = null; if (disk && k[0] !== '~') disk.set(k, { v, ts: s.ts }); }, (e) => { s.err = e || new Error('?'); s.no = Date.now(); })
    .finally(() => { s.busy = null; tell(s); });
  tell(s);
  return s.busy;
}
/** data by key: what was kept comes back at once, and is refreshed when it is older than ttl (ms). A key with ~ in front is only kept while the page is open. */
export function useData(k, fn, ttl = 6e4) {
  const [, tick] = useReducer((n) => n + 1, 0);
  const f = useRef(fn); f.current = fn;
  const s = k ? kept(k, slot(k)) : null;
  useEffect(() => {
    if (!s) return undefined;
    s.subs.add(tick); s.fn = () => f.current(); s.ttl = ttl;
    if (!s.busy && (s.v === undefined || Date.now() - s.ts > ttl)) load(k, s.fn);
    return () => { s.subs.delete(tick); };
  }, [k]);
  if (!s) return { data: undefined, loading: false, err: null, reload: () => {} };
  return { data: s.v, loading: s.v === undefined && (!!s.busy || !s.err), busy: !!s.busy, err: s.v === undefined && !s.busy ? s.err : null, stale: s.err, ts: s.ts, reload: () => load(k, () => f.current()) };
}
/** the same data when it is already here, without asking for it */
export function useKept(k) {
  const [, tick] = useReducer((n) => n + 1, 0), s = kept(k, slot(k));
  useEffect(() => { s.subs.add(tick); return () => s.subs.delete(tick); }, [k]);
  return s.v;
}
export const peek = (k) => { const s = mem.get(k); return s ? s.v : undefined; };
/** change kept data at once (after an action), and let every screen that shows it follow */
export function mutate(k, fn) { const s = kept(k, slot(k)); s.n++; s.v = typeof fn === 'function' ? fn(s.v) : fn; if (disk && k[0] !== '~' && s.v !== undefined) disk.set(k, { v: s.v, ts: s.ts || Date.now() }); tell(s); }
/** asks again after something was saved: an answer that was already on its way may still be the old one */
export const refresh = (k, fn) => { const s = mem.get(k); if (s && s.busy) s.n++; return load(k, fn); };
/** newer data that another tab already fetched */
export function take(k, d) { const s = mem.get(k); if (s && !s.busy && d && d.ts >= s.ts) { s.v = d.v; s.ts = d.ts; s.err = null; tell(s); } }
/** what is on the screen stays up to date while you look at it, and right away when you come back to the tab */
export function keepFresh() {
  const look = () => { if (document.visibilityState === 'visible') mem.forEach((s, k) => { if (s.subs.size && s.fn && !s.busy && Date.now() - Math.max(s.ts, s.no || 0) > Math.max(s.ttl, 12e4)) load(k, s.fn); }); };
  document.addEventListener('visibilitychange', look); setInterval(look, 6e4);
}

/* ---- navigation: inside the app a page is a short path such as /vak/_1_1/inhoud. "nav" turns it into a real address. */
let nav = { url: (p) => '#' + p, path: () => '/', push: () => {} };
export function setNav(n) { nav = n; set({ path: n.path(location.href) }); window.addEventListener('popstate', () => set({ path: nav.path(location.href) })); }
export const H = (p) => nav.url(p);
export function go(p, replace) {
  const url = nav.url(p);
  if (nav.push(url, replace)) set({ path: nav.path(location.href), pal: false }); else location.assign(url);
}
/** links to pages of the app open without loading a new page, as long as they are on this site */
export function onLink(e) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.composedPath().find((n) => n.tagName === 'A' && n.href);
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
  const p = nav.path(a.href);
  if (p == null) { if (nav.out) nav.out(a.href); return; }
  if (nav.push(a.href)) { e.preventDefault(); set({ path: p, pal: false }); }
}
