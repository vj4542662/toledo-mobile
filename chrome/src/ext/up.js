/* Keeps the extension up to date. New screens come from GitHub by themselves (screens.js). Only when they need a newer core, or
   when the student did not switch that on, the files have to be put in the folder of the extension: Chrome refuses program files
   that an extension writes. Then this notices that they are complete, and starts them.
   Every version sits in a folder of its own and manifest.json says which one runs.
   The version in the Chrome Web Store (__STORE__) is put in place by Chrome; there we only choose a good moment to start it.
   This script stands apart from the rest of the service worker: it has to work even when something else doesn't. */
import { able, bad, hear, screens, serve, take, version } from './screens.js';
import { newer, read } from './version.js';

const ME = chrome.runtime.getManifest(), DIR = new URL('.', location.href).pathname.slice(1);
const FROM = `https://raw.githubusercontent.com/vj4542662/toledo-mobile/chrome-${__CHANNEL__}/`;
// the same file, but never minutes behind. GitHub answers only 60 of these an hour for everyone on one network, so only when you ask yourself.
const FRESH = `https://api.github.com/repos/vj4542662/toledo-mobile/contents/update.json?ref=chrome-${__CHANNEL__}`;
const TOLEDO = ['https://toledo.kuleuven.be/*', 'https://ultra.edu.kuleuven.cloud/*'], HOUR = 36e5;
const store = chrome.storage.local, wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* p:up is what the screens show: {ts: when GitHub last answered, err: 'net' when it did not, auto: new screens come by themselves,
   v: a newer version that needs the student, news, core: it needs a newer core} */
const state = async () => (await store.get('p:up'))['p:up'] || {};
const put = async (x) => { const s = { ...(await state()), ...x }; await store.set({ 'p:up': s }); return s; };

/** new screens, checked, for every page that opens from now on */
async function fetchScreens(n) {
  const path = n.version + '/boot.js', f = n.files.find((x) => x[0] === path), r = await fetch(FROM + path, { cache: 'no-cache' }); if (!f || !r.ok) throw new Error(path);
  const b = await r.arrayBuffer(); if (b.byteLength !== f[1] || (await sha(b)) !== f[2]) throw new Error('anders dan verwacht: ' + path);
  await take(n.version, new TextDecoder().decode(b)); await self.tm.settle();
}
async function latest(ask) {
  const r = ask && (await fetch(FRESH, { cache: 'no-store', headers: { accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(8000) }).catch(() => null)); if (r && r.ok) return r.json();
  const q = await fetch(FROM + 'update.json', { cache: 'no-cache' }); if (!q.ok) throw new Error(String(q.status)); return q.json();
}
/** is there a newer version? Asked at most once an hour, unless now is true, or 'ask' when you ask yourself */
const look = __STORE__ ? state : async (now) => {
  const s = await state(); if (!now && Date.now() - (s.ts || 0) < 0.9 * HOUR) return s;
  try {
    const n = read(await latest(now === 'ask'), ME.key), cur = await version(), auto = await able(), core = (n.core || 1) > __CORE__;
    let is = newer(n.version, cur) && n.version !== (await bad());
    if (is && auto && !core) { await fetchScreens(n); is = false; }
    return await put({ ts: Date.now(), auto, core: is && core, v: is ? n.version : '', news: is ? n.news.filter((x) => newer(x[0], cur)) : [], err: '' });
  } catch (e) { return put({ err: 'net' }); }
};

/** The pages of ours that can be loaded again without anyone noticing, or null when it is not a good moment.
    When you ask yourself (mine = the page you did that on), other pages in use are simply left alone. */
async function quiet(mine) {
  if (await chrome.offscreen.hasDocument()) return null; // a weblecture is being written out
  const out = [];
  for (const t of await chrome.tabs.query({ url: TOLEDO })) {
    const a = t.id === mine ? { mode: 'app', calm: true } : await Promise.race([chrome.tabs.sendMessage(t.id, { op: 'where' }).catch(() => null), wait(1500).then(() => ({ mode: 'app' }))]);
    if (!a || a.mode !== 'app') continue; // Toledo's own pages go on without us
    if (a.calm) out.push(t.id); else if (mine === undefined) return null;
  }
  return out;
}

/** a file of the extension as Chrome reads it from the disk at this moment */
const live = (path) => fetch(chrome.runtime.getURL(path), { cache: 'no-store' });
const onDisk = async (path) => (await live(path)).json();
const sha = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
/** the version whose files are all in the folder, complete and unchanged, when it is another one than ours */
async function waiting() {
  if (__STORE__) { const v = (await store.get('up:ready'))['up:ready']; return newer(v, ME.version) ? v : ''; }
  try {
    const { version } = await onDisk('manifest.json'); if (version === ME.version) return '';
    const n = read(await onDisk('update.json'), ME.key); if (n.version !== version) return '';
    for (const [path, size, sum] of n.files) { const b = await (await live(path)).arrayBuffer(); if (b.byteLength !== size || (await sha(b)) !== sum) return ''; }
    return version;
  } catch { return ''; } // still being copied
}
/** starts the version that was put in the folder, or says that it waits for a better moment. mine = the page you asked it on */
async function restart(mine) {
  if (!(await waiting())) return '';
  const tabs = await quiet(mine);
  if (!tabs) return 'later';
  await store.set({ 'up:next': { tabs, ts: Date.now() } }); setTimeout(() => chrome.runtime.reload(), 250); // the answer goes out first
  return 'now';
}
/** the first thing a new version does: load the open pages again */
async function after() {
  const n = (await store.get('up:next'))['up:next'] || {};
  await store.remove(['up:next', 'up:ready', 'p:upAuto']); await store.set({ 'p:up': { auto: await able() } });
  if (Date.now() - (n.ts || 0) > 12e4 || !(n.tabs || []).length) return;
  for (let i = 0; i < 80 && !(await chrome.scripting.getRegisteredContentScripts()).some((s) => s.js[0] === DIR + 'boot.js'); i++) await wait(100);
  for (const id of n.tabs) await chrome.tabs.reload(id).catch(() => {});
}

/** pages that still show older screens, and that nobody is using */
async function renew() {
  const v = await version();
  for (const t of await chrome.tabs.query({ url: TOLEDO })) { const a = await chrome.tabs.sendMessage(t.id, { op: 'where' }).catch(() => null); if (a && a.mode === 'app' && a.calm && a.v && newer(v, a.v)) await chrome.tabs.reload(t.id).catch(() => {}); }
}
const tick = async (now) => { if (await restart()) return; await switched(); await look(now); await renew(); };
/** the student switched it on or off: Chrome does not tell, so we look */
async function switched() {
  const auto = await able(); if (auto === !!(await state()).auto) return;
  await put({ auto }); await self.tm.settle(); await look('ask');
  if (!auto) return;
  const w = (await store.get('up:wait'))['up:wait']; await store.remove('up:wait');
  if (w && Date.now() - w.ts < 9e5) await chrome.tabs.reload(w.tab).catch(() => {});
}
// main.js has its own part of these
self.tm = { hear, screens, version, settle: async () => {} };
if (!__STORE__) { serve(() => self.tm.settle()); setTimeout(() => switched().catch((e) => console.warn('schermen', e)), 0); }
const plan = () => { chrome.alarms.create('up', { delayInMinutes: 1, periodInMinutes: 5 }); };
chrome.runtime.onInstalled.addListener(({ reason }) => { plan(); if (reason === 'update') after().catch((e) => console.warn('na bijwerken', e)); });
chrome.runtime.onStartup.addListener(() => { plan(); tick(true); });
if (__STORE__) chrome.runtime.onUpdateAvailable.addListener(async ({ version }) => { await store.set({ 'up:ready': version }); tick(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'up') tick(); });
chrome.alarms.get('up').then((a) => (a && a.periodInMinutes === 5) || plan());

/** while Chrome's page with the switch is open. Every question to Chrome keeps us awake. */
let watching = 0;
function watch() {
  clearInterval(watching); const end = Date.now() + 3e5;
  watching = setInterval(async () => { if (Date.now() > end || (await able())) { clearInterval(watching); switched().catch((e) => console.warn('schermen', e)); } }, 1000);
}
const OPS = {
  /** now: the version of the screens a page gets when it is loaded again */
  async upLook(tab) { const go = await restart(tab); if (go) return { go }; const { err, ...s } = await look('ask'); return { ...s, net: !!err, now: await version() }; },
  /** Chrome's page with the switch for screens from GitHub. When it is on, the page that asked is loaded again. */
  async upOpen(tab) { await store.set({ 'up:wait': { tab, ts: Date.now() } }); await chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id }); watch(); return {}; },
};
hear((m, sender, answer) => {
  if (sender.id !== chrome.runtime.id || !m || !Object.hasOwn(OPS, m.op)) return undefined;
  OPS[m.op](sender.tab ? sender.tab.id : 0).then(answer, () => answer({ net: true }));
  return true;
});
