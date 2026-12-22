/* App state, data with a cache ("show what we have, then refresh"), and navigation. */
import { useEffect, useReducer, useRef } from 'preact/hooks';

/* ---- the data source: the real one in the extension, an invented one in the demo */
export let api = null;
export const setApi = (a) => { api = a; };

/* ---- small shared state */
const subs = new Set();
export const S = { path: '/', toast: null, theme: 'auto', mini: false, favs: null, pal: false };
export function set(patch) { Object.assign(S, patch); subs.forEach((f) => f()); }
export function useS() {
  const [, tick] = useReducer((n) => n + 1, 0);
  useEffect(() => { subs.add(tick); return () => subs.delete(tick); }, []);
  return S;
}
let toastT = 0;
export function toast(text, action) { clearTimeout(toastT); set({ toast: { text, action } }); toastT = setTimeout(() => set({ toast: null }), action ? 6500 : 3200); }

/* ---- settings that stay */
export let prefs = { get: () => undefined, set: () => {} };
export const setPrefs = (p) => { prefs = p; };
export function savePref(k, v) { prefs.set(k, v); set({ [k]: v }); }

/* ---- data */
const mem = new Map(); // key -> { v, ts, err, busy, subs }
const slot = (k) => { let s = mem.get(k); if (!s) { s = { v: undefined, ts: 0, err: null, busy: null, subs: new Set() }; mem.set(k, s); } return s; };
let disk = null; // { get(key) -> {v, ts} | undefined, set(key, {v, ts}) }
export const setDisk = (d) => { disk = d; };
function load(k, fn) {
  const s = slot(k);
  if (s.busy) return s.busy;
  s.busy = Promise.resolve().then(fn).then((v) => { s.v = v; s.ts = Date.now(); s.err = null; if (disk) disk.set(k, { v, ts: s.ts }); }, (e) => { s.err = e || new Error('?'); })
    .finally(() => { s.busy = null; s.subs.forEach((f) => f()); });
  s.subs.forEach((f) => f());
  return s.busy;
}
/** data by key: what was kept comes back at once, and is refreshed when it is older than ttl (ms) */
export function useData(k, fn, ttl = 6e4) {
  const [, tick] = useReducer((n) => n + 1, 0);
  const f = useRef(fn); f.current = fn;
  const s = k ? slot(k) : null;
  if (s && s.v === undefined && !s.ts && disk) { const d = disk.get(k); if (d) { s.v = d.v; s.ts = d.ts; } }
  useEffect(() => {
    if (!s) return undefined;
    s.subs.add(tick);
    if (!s.busy && (s.v === undefined || Date.now() - s.ts > ttl)) load(k, () => f.current());
    return () => { s.subs.delete(tick); };
  }, [k]);
  if (!s) return { data: undefined, loading: false, err: null, reload: () => {} };
  return { data: s.v, loading: !!s.busy && s.v === undefined, busy: !!s.busy, err: s.v === undefined ? s.err : null, stale: s.err, ts: s.ts, reload: () => load(k, () => f.current()) };
}
export const peek = (k) => { const s = mem.get(k); return s ? s.v : undefined; };
/** change kept data at once (after an action), and let every screen that shows it follow */
export function mutate(k, fn) { const s = slot(k); s.v = typeof fn === 'function' ? fn(s.v) : fn; if (disk) disk.set(k, { v: s.v, ts: s.ts || Date.now() }); s.subs.forEach((f) => f()); }
export const refresh = (k, fn) => load(k, fn);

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
  if (p == null) return;
  if (nav.push(a.href)) { e.preventDefault(); set({ path: p, pal: false }); }
}
