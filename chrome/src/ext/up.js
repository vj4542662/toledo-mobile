/* Keeps the extension up to date, because Chrome only does that for extensions from its own store. When Chrome starts, and
   every hour after that, it looks on GitHub. A newer version is written into the folder of the extension (folder.js) as
   soon as nobody is busy in Toledo. Every version sits in a folder of its own and manifest.json says which one runs. That
   file is written last, so a version that is only there in part never runs.
   This script stands apart from the rest of the service worker: it has to work even when something else doesn't. */
import { able, folder, has, isOurs, may, onDisk, sha, write } from './folder.js';
import { chromeOf, newer, old, read } from './version.js';

const ME = chrome.runtime.getManifest(), DIR = new URL('.', location.href).pathname.slice(1), PAGE = chrome.runtime.getURL(DIR + 'up.html');
const FROM = `https://raw.githubusercontent.com/vj4542662/toledo-mobile/chrome-${__CHANNEL__}/`;
const TOLEDO = ['https://toledo.kuleuven.be/*', 'https://ultra.edu.kuleuven.cloud/*'], HOUR = 36e5;
const store = chrome.storage.local, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (k) => (await store.get(k))[k];
/* p:up is what the screens show: {ts: when GitHub last answered, v: the newer version, news, can: the folder may be written, busy, err: net|write|chrome, at: when that was} */
const state = async () => (await get('p:up')) || {};
const put = async (x) => { const s = { ...(await state()), ...x }; await store.set({ 'p:up': s }); return s; };
const fail = (why, cause, at) => Object.assign(new Error(why, { cause }), { why, at });

async function latest() {
  try { const r = await fetch(FROM + 'update.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); return read(await r.json(), ME.key); } catch (e) { throw fail('net', e); }
}
/** is there a newer version? Asked at most once an hour, unless you ask yourself */
async function look(now) {
  const s = await state(), can = await able(await folder());
  if (!now && Date.now() - (s.ts || 0) < 0.9 * HOUR) return s.can === can ? s : put({ can });
  try {
    const n = await latest(), is = newer(n.version, ME.version);
    return await put({ can, ts: Date.now(), v: is ? n.version : '', news: is ? n.news.filter((x) => newer(x[0], ME.version)) : [], err: is && s.v === n.version && s.err !== 'net' ? s.err : '' });
  } catch (e) { return put({ can, err: 'net', at: Date.now() }); }
}

/** The pages of ours that can be loaded again without anyone noticing, or null when it is not a good moment.
    When you ask for the update yourself (mine = the page you did that on), other pages in use are simply left alone. */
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

let job = null;
function install(next) {
  if (job) return job;
  const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 2e4); // Chrome stops a service worker that asks nothing for 30 seconds, also in the middle of a big file
  job = run(next).catch(async (e) => { console.warn('bijwerken', e.why, e.cause || e); await put({ busy: 0, err: e.why || 'write', at: Date.now(), for: next.v, cause: [e.at, e.cause && e.cause.name, e.cause && e.cause.message].filter(Boolean).join(': ').slice(0, 200) }); return { why: e.why || 'write' }; }).finally(() => { clearInterval(awake); job = null; });
  return job;
}
async function run(next) {
  const dir = await folder();
  if (!(await may(dir)) || !(await isOurs(dir))) { await put({ can: false }); return { why: 'folder' }; }
  await put({ busy: Date.now(), err: '' });
  const n = await latest();
  if (!newer(n.version, ME.version)) { await put({ v: '', busy: 0 }); return {}; }
  next.v = n.version; await put({ v: n.version, news: n.news.filter((x) => newer(x[0], ME.version)) });
  if (chromeOf(navigator.userAgent) < Number(n.manifest.minimum_chrome_version)) throw fail('chrome');
  for (const f of n.files) {
    if (await has(f)) continue; // big parts that did not change are already there
    let b = null; try { const r = await fetch(FROM + f[0], { cache: 'no-store' }); if (r.ok) b = await r.arrayBuffer(); } catch (e) { throw fail('net', e); }
    if (!b || b.byteLength !== f[1] || (await sha(b)) !== f[2]) throw fail('net', new Error('anders dan verwacht: ' + f[0]));
    try { await write(dir, f[0], b); } catch (e) { throw fail('write', e, f[0]); }
    if (!(await has(f))) throw fail('write', new Error('niet teruggevonden'), f[0]);
  }
  await store.set({ 'up:next': { ...next, was: ME.version, libs: __LIBS__, ts: Date.now() } });
  try { await write(dir, 'manifest.json', JSON.stringify(n.manifest, null, 2)); if ((await onDisk()).version !== n.version) throw new Error('manifest'); } catch (e) { await store.remove('up:next'); throw fail('write', e, 'manifest.json'); }
  setTimeout(() => chrome.runtime.reload(), 250); // the answer goes out first
  return { ok: true };
}

/** looks, and installs what is new when it is a good moment */
async function tick(now) {
  if (await replaced()) return;
  const s = await look(now);
  if (!s.v || !s.can || !(await get('p:upAuto')) || (/write|chrome/.test(s.err) && s.for === s.v && Date.now() - s.at < 6 * HOUR)) return;
  const tabs = await quiet(); if (tabs) await install({ tabs }); else chrome.alarms.create('again', { delayInMinutes: 5 }); // you are busy: ask again soon
}

/** the first thing a new version does: load the open pages again, and throw away what the version before the last one left */
async function after() {
  const n = (await get('up:next')) || {}, just = Date.now() - (n.ts || 0) < 12e4;
  await store.remove('up:next'); await put({ ts: 0, v: '', news: [], busy: 0, err: '' });
  if (just && (n.tabs || []).length) {
    for (let i = 0; i < 80 && !(await chrome.scripting.getRegisteredContentScripts()).some((s) => s.js[0] === DIR + 'boot.js'); i++) await wait(100);
    for (const id of n.tabs) await chrome.tabs.reload(id).catch(() => {});
  }
  if (just && n.page) await chrome.tabs.create({ url: PAGE + '#klaar' });
  const dir = await folder(); if (!n.was || !(await may(dir)) || !(await isOurs(dir))) return;
  const names = [], lib = await dir.getDirectoryHandle('lib').catch(() => null);
  for await (const [k, h] of dir.entries()) if (h.kind === 'directory') names.push(k); else if (/^even-kijken-|\.crswap$/.test(k)) await dir.removeEntry(k).catch(() => {}); // left when the computer went off halfway
  if (lib) for await (const [k, h] of lib.entries()) if (h.kind === 'directory') names.push('lib/' + k);
  for (const x of old(names, [ME.version, n.was, ...__LIBS__, ...(n.libs || [])])) await (x.startsWith('lib/') ? lib : dir).removeEntry(x.replace('lib/', ''), { recursive: true }).catch(() => {});
}

/** true when the files were already replaced, by hand or by another browser that uses the same folder: then we only have to start again */
async function replaced(mine) {
  if ((await onDisk().catch(() => ME)).version === ME.version) return false;
  const tabs = await quiet(mine); if (tabs) { await store.set({ 'up:next': { tabs, ts: Date.now() } }); setTimeout(() => chrome.runtime.reload(), 250); }
  return true;
}
const plan = () => chrome.alarms.create('up', { delayInMinutes: 1, periodInMinutes: 60 });
chrome.runtime.onInstalled.addListener(({ reason }) => { plan(); if (reason === 'update') after().catch((e) => console.warn('na bijwerken', e)); });
chrome.runtime.onStartup.addListener(() => { plan(); tick(true); });
chrome.alarms.onAlarm.addListener(() => tick());
chrome.alarms.get('up').then((a) => a || plan());
chrome.tabs.onRemoved.addListener(async () => { if ((await state()).v) { await wait(1500); tick(); } }); // perhaps that was the last page of Toledo

/** the page where you point out the folder, once: a second one next to it would keep a permission alive that does not last */
async function show() {
  const [t] = await chrome.runtime.getContexts({ contextTypes: ['TAB'] }).then((l) => l.filter((x) => (x.documentUrl || '').startsWith(PAGE)));
  if (!t) return chrome.tabs.create({ url: PAGE });
  await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); return chrome.tabs.update(t.tabId, { active: true });
}

const OPS = {
  upLook: async (_, s) => ((await replaced(s.tab ? s.tab.id : 0)) ? state() : look(true)),
  async upNow({ tab }, s) {
    const mine = s.tab ? s.tab.id : tab || 0, own = (s.url || '').startsWith(PAGE);
    if (!(await able(await folder()))) { if (!own) await show(); return { why: 'folder' }; }
    const tabs = await quiet(mine); if (!tabs) return { why: 'busy' };
    const r = await install({ tabs, page: own }); if (r.why === 'folder' && !own) await show(); return r;
  },
  upPage: async () => { await show(); return {}; },
  /** Chrome only offers "every visit" when a page comes back to a folder it had before. So the page leaves for a moment (about:blank would still count as ours).
      While it is away, only a permission that lasts is still there, unless another page of ours is open: then it proves nothing, and Chrome has to ask again. */
  async upHop({ next }, s) {
    if (!s.tab || !(s.url || '').startsWith(PAGE)) return {};
    const id = s.tab.id, gone = new Promise((r) => { const f = (t, c) => { if (t === id && c.status === 'complete') { chrome.tabs.onUpdated.removeListener(f); r(); } }; chrome.tabs.onUpdated.addListener(f); });
    const rest = async () => (await chrome.runtime.getContexts({ contextTypes: ['TAB', 'POPUP', 'OFFSCREEN_DOCUMENT'] })).filter((x) => x.tabId !== id);
    await chrome.tabs.remove((await rest()).filter((x) => x.contextType === 'TAB').map((x) => x.tabId)).catch(() => {});
    await chrome.tabs.update(id, { url: 'chrome://newtab/' }); await Promise.race([gone, wait(3000)]);
    let lasts = next === 'nog' || !(await rest()).length; for (let i = 0; lasts && i < 14; i++) { await wait(500); lasts = await may(await folder()); }
    await put({ can: lasts }); if (lasts) await store.set({ 'p:upAuto': true });
    await chrome.tabs.update(id, { url: `${PAGE}#${lasts ? 'klaar' : next}` });
    return {};
  },
};
chrome.runtime.onMessage.addListener((m, sender, answer) => {
  const f = sender.id === chrome.runtime.id && m && !m.to && Object.hasOwn(OPS, m.op) && OPS[m.op]; if (!f) return undefined;
  Promise.resolve().then(() => f(m, sender)).then((r) => answer(r || {}), (e) => answer({ why: e.why || 'write' }));
  return true;
});
