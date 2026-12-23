/* Knows when there is a newer version, and starts it once its files are in the folder of the extension. Chrome only updates
   extensions from its own store by itself, and it refuses program files that an extension writes (Google's check on new files,
   seen on 23/12/2026). So something outside Chrome puts the files there: a small helper on the computer, or the student.
   Every version sits in a folder of its own and manifest.json says which one runs.
   The version in the Chrome Web Store (__STORE__) is put in place by Chrome; there we only choose a good moment to start it.
   This script stands apart from the rest of the service worker: it has to work even when something else doesn't. */
import { newer, read } from './version.js';

const ME = chrome.runtime.getManifest(), DIR = new URL('.', location.href).pathname.slice(1);
const FROM = `https://raw.githubusercontent.com/vj4542662/toledo-mobile/chrome-${__CHANNEL__}/`;
const TOLEDO = ['https://toledo.kuleuven.be/*', 'https://ultra.edu.kuleuven.cloud/*'], HOUR = 36e5;
const store = chrome.storage.local, wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* p:up is what the screens show: {ts: when GitHub last answered, v: the newer version, news, err: 'net' when it did not} */
const state = async () => (await store.get('p:up'))['p:up'] || {};
const put = async (x) => { const s = { ...(await state()), ...x }; await store.set({ 'p:up': s }); return s; };

/** is there a newer version? Asked at most once an hour, unless you ask yourself */
const look = __STORE__ ? state : async (now) => {
  const s = await state(); if (!now && Date.now() - (s.ts || 0) < 0.9 * HOUR) return s;
  try {
    const r = await fetch(FROM + 'update.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status));
    const n = read(await r.json(), ME.key), is = newer(n.version, ME.version);
    return await put({ ts: Date.now(), v: is ? n.version : '', news: is ? n.news.filter((x) => newer(x[0], ME.version)) : [], err: '' });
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
  await store.remove(['up:next', 'up:ready', 'p:upAuto']); await store.set({ 'p:up': {} });
  if (Date.now() - (n.ts || 0) > 12e4 || !(n.tabs || []).length) return;
  for (let i = 0; i < 80 && !(await chrome.scripting.getRegisteredContentScripts()).some((s) => s.js[0] === DIR + 'boot.js'); i++) await wait(100);
  for (const id of n.tabs) await chrome.tabs.reload(id).catch(() => {});
}

const tick = async (now) => { if (!(await restart())) await look(now); };
const plan = () => { chrome.alarms.create('up', { delayInMinutes: 1, periodInMinutes: 5 }); };
chrome.runtime.onInstalled.addListener(({ reason }) => { plan(); if (reason === 'update') after().catch((e) => console.warn('na bijwerken', e)); });
chrome.runtime.onStartup.addListener(() => { plan(); tick(true); });
if (__STORE__) chrome.runtime.onUpdateAvailable.addListener(async ({ version }) => { await store.set({ 'up:ready': version }); tick(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'up') tick(); });
chrome.alarms.get('up').then((a) => (a && a.periodInMinutes === 5) || plan());

chrome.runtime.onMessage.addListener((m, sender, answer) => {
  if (sender.id !== chrome.runtime.id || !m || m.op !== 'upLook') return undefined;
  (async () => { const go = await restart(sender.tab ? sender.tab.id : 0); return go ? { go } : look(true); })().then(answer, () => answer({ err: 'net' }));
  return true;
});
