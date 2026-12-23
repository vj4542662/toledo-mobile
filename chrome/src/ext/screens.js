/* The screens (boot.js, nearly the whole extension) can come from GitHub, so a new version arrives by itself on every computer.
   Chrome has an official way to run code that is not in the folder of an extension: chrome.userScripts. The student switches it
   on once, at "Allow User Scripts". Without that, the screens from the folder are shown. The rest, the core, stays in the folder:
   the service worker, the permissions and the speech recogniser. Screens say which core they need.
     x:app  { v, code }  the screens from GitHub        x:old  the ones before, to fall back on
     x:ok   the version that has started well once      x:bad  the version that did not */
import { newer } from './version.js';

const ME = chrome.runtime.getManifest(), DIR = new URL('.', location.href).pathname.slice(1), store = chrome.storage.local;
const PAGES = ['https://toledo.kuleuven.be/portal*', 'https://ultra.edu.kuleuven.cloud/ultra*'];
const one = async (k) => (await store.get(k))[k];

/** did the student switch it on? Chrome only shows the api when that is so */
export const able = async () => { if (__STORE__) return false; try { await chrome.userScripts.getScripts(); return true; } catch { return false; } };
/** the screens from GitHub, when they are newer than those in the folder */
const kept = async () => { const a = await one('x:app'); return a && a.code && newer(a.v, ME.version) ? a : null; };
export const version = async () => { const a = (await able()) && (await kept()); return a ? a.v : ME.version; };

/** shows the screens from GitHub, or takes them away. false: the ones from the folder have to do it */
export async function screens(on) {
  if (!(await able())) return false;
  await chrome.userScripts.unregister();
  const a = on ? await kept() : null; if (!a) return false;
  await chrome.userScripts.configureWorld({ messaging: true });
  await chrome.userScripts.register([{ id: 'tmx-app', matches: PAGES, runAt: 'document_start', js: [{ code: `globalThis.tmVersion=${JSON.stringify(a.v)}` }, { file: DIR + 'shim.js' }, { code: a.code }] }]);
  return true;
}
/** new screens: from the next page on */
export async function take(v, code) {
  const was = await one('x:app'), ok = await one('x:ok');
  if (was && was.v === ok) await store.set({ 'x:old': was });
  await store.set({ 'x:app': { v, code } });
}
export const bad = () => one('x:bad');
/** screens that did not start are never shown again; the ones before come back */
async function drop(v) {
  const a = await one('x:app'); if (!a || a.v !== v || (await one('x:ok')) === v) return false;
  const old = await one('x:old'); await store.set({ 'x:bad': v });
  if (old && old.v !== v) await store.set({ 'x:app': old }); else await store.remove('x:app');
  return true;
}

/** what the screens ask through shim.js. settle() registers the scripts again. */
export function serve(settle) {
  chrome.storage.onChanged.addListener(async (c, area) => {
    if (area !== 'local' || !(await kept()) || !(await able())) return;
    const ch = Object.fromEntries(Object.entries(c).filter(([k]) => !k.startsWith('x:'))); if (!Object.keys(ch).length) return;
    for (const t of await chrome.tabs.query({ url: PAGES })) chrome.tabs.sendMessage(t.id, { tm: 'changed', ch, area }).catch(() => {});
  });
  hear((m, s, answer) => {
    if (!m || !m.tm) return undefined;
    const done = (p) => { p.then((r) => answer(r === undefined ? null : r), () => answer(null)); return true; };
    if (['get', 'set', 'remove', 'getKeys'].includes(m.tm)) return done(store[m.tm](...m.a));
    if (m.tm === 'alive') return done(store.set({ 'x:ok': m.v }));
    if (m.tm === 'dead') return done(drop(m.v).then(async (y) => { if (y) { await settle(); await chrome.tabs.reload(s.tab.id); } }));
    return undefined;
  });
}
/** listens to our pages, whether their screens come from the folder or from GitHub */
export function hear(f) {
  chrome.runtime.onMessage.addListener(f);
  try { if (chrome.runtime.onUserScriptMessage) chrome.runtime.onUserScriptMessage.addListener((m, s, answer) => f(m, { ...s, id: chrome.runtime.id }, answer)); } catch { /* not switched on */ }
}
