/* The service worker. It asks other sites on behalf of our pages, switches the extension on and off, saves files,
   and passes work to the page that writes out weblectures. It never starts anything on its own. */
import { allowed, BIZZ, direct, KALTURA, LOKET, MEDIA, PORTAL, SEARCH, ULTRA } from '../net.js';
import { transcribe } from '../transcribe/desk.js';

const HOSTS = [PORTAL, ULTRA];
const SCRIPTS = [
  { id: 'tmx-app', matches: [PORTAL + '/portal*', ULTRA + '/ultra*'], js: ['boot.js'], runAt: 'document_start' },
  { id: 'tmx-loket', matches: [LOKET + '/sap/bc/ui2/*'], js: ['loket.js'], runAt: 'document_start', allFrames: true },
  { id: 'tmx-video', matches: [KALTURA + '/*'], js: ['video.js'], runAt: 'document_start', allFrames: true, world: 'MAIN' },
];

/* ---- on and off. Off means off: no script of ours runs on Toledo any more. */
const isOn = async () => (await chrome.storage.local.get('on')).on !== false;
let turn = Promise.resolve();
const settle = () => (turn = turn.then(async () => {
  const on = await isOn(), have = await chrome.scripting.getRegisteredContentScripts();
  if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have.map((s) => s.id) });
  if (on) await chrome.scripting.registerContentScripts(SCRIPTS);
  const f = (n) => `icons/${on ? 'on' : 'off'}-${n}.png`;
  await chrome.action.setIcon({ path: { 16: f(16), 32: f(32), 48: f(48) } });
  await chrome.action.setTitle({ title: on ? 'Toledo Desktop staat aan' : 'Toledo Desktop staat uit' });
  return on;
}).catch((e) => { console.warn('aan/uit', e); }));
chrome.runtime.onInstalled.addListener(settle);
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
const headers = [PORTAL, ULTRA, BIZZ, SEARCH].map((o, i) => own(o, i + 1));
const ready = chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: headers.map((r) => r.id), addRules: headers }).catch((e) => console.warn('origin', e));

/* ---- files */
const SAFE = new Set([ULTRA, MEDIA, KALTURA]);
const word = (s, n) => String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f\\/:*?"<>|~]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, n);
async function save({ url, name, dir }) {
  if (!SAFE.has(new URL(url).origin)) throw new Error('onbekende plek');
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

const OPS = {
  net: async ({ url, method, headers: h, body }, s) => { if (!s.tab || !ours(s.url) || !allowed(method || 'GET', url)) return { status: 0, err: 'niet op de lijst' }; await ready; return direct({ url, method, headers: h, body }); },
  power, save, size, state: async () => ({ on: await isOn(), version: chrome.runtime.getManifest().version }), ...transcribe,
};
chrome.runtime.onMessage.addListener((m, sender, answer) => {
  const f = sender.id === chrome.runtime.id && m && !m.to && OPS[m.op]; if (!f) return undefined;
  Promise.resolve().then(() => f(m, sender)).then((r) => answer(r || {}), (e) => answer({ err: String((e && e.message) || e), nl: e && e.nl }));
  return true;
});
