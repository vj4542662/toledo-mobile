/* What was read is kept in the browser: a page shows at once and is refreshed after. Settings live here too.
   Keys: c:<name> data {v, ts}, p:<name> a setting, t:<video> a transcript (only read when its lecture is open), x:<name> screens from GitHub (never read here). */
const area = chrome.storage.local;
const me = Math.random().toString(36).slice(2, 8);
const mem = new Map();
let todo = {}, timer = 0;
const flush = () => { clearTimeout(timer); timer = 0; const w = todo; todo = {}; if (Object.keys(w).length) area.set(w).catch(() => {}); };
const put = (k, v) => { mem.set(k, v); todo[k] = v; if (!timer) timer = setTimeout(flush, 400); };

export async function openDisk() {
  addEventListener('pagehide', flush);
  const all = area.getKeys ? await area.get((await area.getKeys()).filter((k) => !/^[tx]:/.test(k))) : await area.get(null);
  for (const k in all) if (!/^[tx]:/.test(k)) mem.set(k, all[k]);
}
export const data = { get: (k) => mem.get('c:' + k), set: (k, x) => put('c:' + k, { v: x.v, ts: x.ts, by: me }) };
export const pref = { get: (k) => mem.get('p:' + k), set: (k, v) => put('p:' + k, v) };
/** every setting at once, for the start of a page */
export const prefs = () => { const o = {}; mem.forEach((v, k) => { if (k.startsWith('p:')) o[k.slice(2)] = v; }); return o; };
/** other tabs: what they read or changed is shown here as well */
export function onOthers(f) {
  chrome.storage.onChanged.addListener((ch, a) => {
    if (a !== 'local') return;
    for (const k in ch) {
      const v = ch[k].newValue;
      if (k.startsWith('c:') && v && v.by !== me) { mem.set(k, v); f('data', k.slice(2), v); } else if (k.startsWith('p:') && JSON.stringify(v) !== JSON.stringify(mem.get(k))) { mem.set(k, v); f('pref', k.slice(2), v); }
    }
  });
}
/** forgets everything that belongs to the student who was signed in; settings of the look stay, transcripts too */
export async function forget() {
  const keys = [...mem.keys()].filter((k) => k.startsWith('c:') || /^p:(open:|last:|at:|pos$|gone|who|want|col:|kseats$|agHide$)/.test(k));
  keys.forEach((k) => mem.delete(k)); todo = {}; clearTimeout(timer); timer = 0;
  try { sessionStorage.removeItem('tmx-who'); } catch { /* private mode */ }
  await area.remove(keys);
}
export const flushDisk = flush;
