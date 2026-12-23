/* The service worker, apart from the updates (up.js). It asks other sites on behalf of our pages, switches the extension
   on and off, saves files, and passes work to the page that writes out weblectures. Apart from opening Toledo right after it
   is installed, it never starts anything on its own. */
import { allowed, BIZZ, changes, direct, DOOR, KALTURA, KURT, LOKET, MEDIA, PORTAL, PRINT, SEARCH, ULTRA } from '../net.js';
import { transcribe } from '../transcribe/desk.js';

const HOSTS = [PORTAL, ULTRA];
const DIR = new URL('.', location.href).pathname.slice(1); // the folder of this version, such as 0.3.0/
const SCRIPTS = [
  { id: 'tmx-app', matches: [PORTAL + '/portal*', ULTRA + '/ultra*'], js: [DIR + 'boot.js'], runAt: 'document_start' },
  { id: 'tmx-loket', matches: [LOKET + '/sap/bc/ui2/*'], js: [DIR + 'loket.js'], runAt: 'document_start', allFrames: true },
  { id: 'tmx-video', matches: [KALTURA + '/*'], js: [DIR + 'video.js'], runAt: 'document_start', allFrames: true, world: 'MAIN' },
];

/* ---- on and off. Off means off: no script of ours runs on Toledo any more. */
const isOn = async () => (await chrome.storage.local.get('on')).on !== false;
let turn = Promise.resolve();
const settle = () => (turn = turn.then(async () => {
  const on = await isOn(), have = await chrome.scripting.getRegisteredContentScripts();
  if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have.map((s) => s.id) });
  const far = await self.tm.screens(on); // the screens from GitHub, when they are newer
  if (on) await chrome.scripting.registerContentScripts(far ? SCRIPTS.filter((s) => s.id !== 'tmx-app') : SCRIPTS);
  const f = (n) => `/${DIR}icons/${on ? 'on' : 'off'}-${n}.png`;
  await chrome.action.setIcon({ path: { 16: f(16), 32: f(32), 48: f(48) } });
  await chrome.action.setTitle({ title: on ? 'Toledo Desktop staat aan' : 'Toledo Desktop staat uit' });
  return on;
}).catch((e) => { console.warn('aan/uit', e); }));
self.tm.settle = settle;
chrome.runtime.onInstalled.addListener(async ({ reason }) => { await settle(); if (reason === 'install') chrome.tabs.create({ url: PORTAL + '/portal/' }); });
chrome.runtime.onStartup.addListener(settle);

async function power({ on }, sender) {
  await chrome.storage.local.set({ on: !!on });
  await settle();
  const tab = sender.tab || (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (!tab || !ours(tab.url)) return { on: !!on };
  // our page knows which original page shows the same; the original page is simply loaded again
  const told = on ? null : await chrome.tabs.sendMessage(tab.id, { op: 'leave' }).catch(() => null);
  if (!told) await chrome.tabs.reload(tab.id);
  return { on: !!on };
}
const ours = (u) => { try { return HOSTS.includes(new URL(u).origin); } catch { return false; } };

/* ---- a request that starts here carries the address of the extension as its origin, and a site may refuse its own form for that */
const own = (o, id) => ({ id, action: { type: 'modifyHeaders', requestHeaders: [{ header: 'origin', operation: 'set', value: o }] }, condition: { initiatorDomains: [chrome.runtime.id], requestDomains: [new URL(o).hostname], requestMethods: ['post', 'put', 'patch', 'delete'], resourceTypes: ['xmlhttprequest', 'other'] } });
const headers = [PORTAL, ULTRA, BIZZ, SEARCH, KURT, PRINT, LOKET].map((o, i) => own(o, i + 1));
const ready = chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: headers.map((r) => r.id), addRules: headers }).catch((e) => console.warn('origin', e));

/* ---- files */
const SAFE = new Set([ULTRA, MEDIA, KALTURA]);
const word = (s, n) => String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f\\/:*?"<>|~]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, n);
async function save({ url, name, dir }) {
  if (!SAFE.has(new URL(url).origin) && !(url.startsWith(LOKET + '/') && allowed('GET', url) && !changes('GET', url))) throw new Error('onbekende plek');
  const ext = (/\.[a-z0-9]{1,5}$/i.exec(name || '') || [''])[0], base = word(ext ? name.slice(0, -ext.length) : name, 140) || 'bestand';
  const id = await chrome.downloads.download({ url, filename: (dir ? word(dir, 80) + '/' : '') + base + ext.toLowerCase(), conflictAction: 'uniquify' });
  return { id };
}
/** how big a video is, without fetching it */
async function size({ url }) {
  if (!SAFE.has(new URL(url).origin)) return { size: 0 };
  const stop = new AbortController(), r = await fetch(url, { headers: { Range: 'bytes=0-0' }, signal: stop.signal });
  const n = Number((/\/(\d+)$/.exec(r.headers.get('content-range') || '') || [])[1]) || (r.status === 200 ? Number(r.headers.get('content-length')) || 0 : 0);
  stop.abort(); return { size: n };
}

/* ---- a document for the printer. A message can't hold a big file, so it comes in pieces. */
const parcels = new Map();
async function piece({ id, n, data }, s) { if (!s.tab || !ours(s.url)) return {}; if (!n) { parcels.clear(); parcels.set(id, []); } const p = parcels.get(id); if (!p || p.length !== n) throw new Error('stuk kwijt'); p.push(Uint8Array.from(atob(data), (c) => c.charCodeAt(0))); return { n }; }
/** KU Leuven Print takes a form with the file in it, KU Loket the file itself with its name in a header */
async function upload({ id, url, name, type, headers: h }, s) {
  const p = parcels.get(id), to = new URL(url).origin; parcels.delete(id); if (!p || !s.tab || !ours(s.url) || ![PRINT, LOKET].includes(to)) throw new Error('stuk kwijt');
  await ready; const f = new FormData(), file = new File(p, name, { type: type || 'application/octet-stream' }); f.append('file', file, name);
  const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 2e4); // Chrome stops us after half a minute without a call
  try { return await direct({ url, method: 'POST', ...(to === LOKET ? { headers: h, body: file } : { body: f }), limit: 5 * 6e4 }); } finally { clearInterval(awake); }
}

/* ---- KU Loket leaves a cookie behind every time you come in without being signed in. Too many of them and it refuses everything with
   "400 Bad Request", until Chrome is closed. So they are cleared when there are more than a few, or when it already went wrong. */
async function tidy(all) {
  const l = (await chrome.cookies.getAll({ url: LOKET + '/' })).filter((c) => /^ouc[a-z]{20,}(_anchor)?$/.test(c.name));
  if (!l.length || (!all && l.length < 7)) return { n: 0 };
  await Promise.all(l.map((c) => chrome.cookies.remove({ url: LOKET + c.path, name: c.name, storeId: c.storeId }).catch(() => {})));
  return { n: l.length };
}
/** the photo of your student card, as KU Loket shows it at your personal details; it stays on this computer */
async function photo() {
  const r = await fetch(`${LOKET}/sap/opu/odata/sap/ZC_MI_ADRES_SRV/StudentFotoSet('0')/$value`, { credentials: 'include', cache: 'no-store' });
  if (!r.ok || !/^image\/(jpeg|png)/.test(r.headers.get('content-type') || '')) return {};
  const b = new Uint8Array(await r.arrayBuffer()); if (b.length > 4e5) return {};
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return { img: `data:${r.headers.get('content-type').split(';')[0]};base64,${btoa(s)}` };
}

/* ---- signing in at a service: its start page in a tab you don't have to look at, closed again as soon as it has arrived */
async function visit({ at }, s) {
  const url = DOOR[at]; if (!url || !s.tab || !ours(s.url)) return {};
  const t = await chrome.tabs.create({ url, active: false, index: s.tab.index + 1, windowId: s.tab.windowId }), home = new URL(url).origin;
  const ok = await new Promise((done) => {
    let still = 0;
    const end = (v) => { chrome.tabs.onUpdated.removeListener(on); clearTimeout(last); clearTimeout(still); done(v); };
    // we can only read the address of the service itself: a page that is finished without one is the sign-in page, waiting for you
    const on = (id, c, now) => { if (id !== t.id) return; clearTimeout(still); if (now.status !== 'complete') return; if (now.url && new URL(now.url).origin === home) still = setTimeout(() => end(true), 1500); else still = setTimeout(() => end(false), 2500); };
    const last = setTimeout(() => end(false), 15e3);
    chrome.tabs.onUpdated.addListener(on);
  });
  await chrome.tabs.remove(t.id).catch(() => {});
  return { ok };
}

const OPS = {
  net: async ({ url, method, headers: h, body }, s) => { if (!s.tab || !ours(s.url) || !allowed(method || 'GET', url)) return { status: 0, err: 'niet op de lijst' }; await ready; const q = { url, method, headers: h, body }, r = await direct(q); return r.status === 400 && url.startsWith(LOKET) && (await tidy(true)).n ? direct(q) : r; },
  tidy: ({ all }) => tidy(!!all), photo: async (m, s) => (ours(s.url) ? photo() : {}),
  power, save, size, piece, upload, visit, state: async () => ({ on: await isOn(), version: await self.tm.version() }), ...transcribe,
};
self.tm.hear((m, sender, answer) => {
  const f = sender.id === chrome.runtime.id && m && !m.to && OPS[m.op]; if (!f) return undefined;
  Promise.resolve().then(() => f(m, sender)).then((r) => answer(r || {}), (e) => answer({ err: String((e && e.message) || e), nl: e && e.nl }));
  return true;
});
