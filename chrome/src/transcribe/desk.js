/* The service worker's side of writing out a weblecture. The work itself happens in a hidden page of the extension
   (desk.html), because a service worker may stop at any moment. What is written goes to storage: t:<video>. */
import { KALTURA, MEDIA, ULTRA } from '../net.js';

const store = chrome.storage.local, key = (id) => 't:' + id, FROM = [ULTRA, MEDIA, KALTURA]; // the only places a recording is fetched from, next to Blackboard's store of files
const from = (u) => { const { origin, protocol, hostname } = new URL(u); return FROM.includes(origin) || (protocol === 'https:' && hostname.endsWith('.files.blackboard.com')); };
let making = null;
async function desk() {
  if (await chrome.offscreen.hasDocument()) return;
  making = making || chrome.offscreen.createDocument({ url: new URL('desk.html', location.href).pathname.slice(1), reasons: ['WORKERS'], justification: 'Schrijft een weblecture uit op je eigen computer.' }).finally(() => { making = null; });
  await making;
}
const tell = (m) => chrome.runtime.sendMessage({ to: 'desk', ...m });
const isDesk = (s) => !s.tab && /\/desk\.html$/.test(s.url || '');
const queue = new Map(); // one write at a time per lecture, so an older one never lands last
function put(id, patch) {
  const f = async () => { const k = key(id), was = (await store.get(k))[k] || {}; await store.set({ [k]: { ...was, ...patch, ts: Date.now() } }); };
  const p = (queue.get(id) || Promise.resolve()).then(f, f); queue.set(id, p); return p;
}
/** how far it is, on the icon of the extension and in the window under it */
async function show(id, p) {
  const was = (await chrome.storage.session.get('writes')).writes, now = !p || p.state ? null : { ...(was && was.id === id ? was : {}), id, ...p, lines: undefined, ts: Date.now() };
  if (!now && was && was.id !== id) return;
  await chrome.storage.session.set({ writes: now });
  await chrome.action.setBadgeBackgroundColor({ color: '#1f6f8b' });
  await chrome.action.setBadgeText({ text: now ? Math.floor((now.p || 0) * 100) + '%' : '' });
}
chrome.offscreen.hasDocument().then((y) => { if (!y) show(); }); // after a crash or an update nothing is running any more

export const transcribe = {
  async trStart({ v, name, path }) {
    if (!from(v.url)) throw new Error('onbekende plek');
    const was = (await store.get(key(v.id)))[key(v.id)] || {}, on = was.state === 'done' || !was.lines ? null : was;
    await put(v.id, { state: 'busy', phase: 'Voorbereiden', p: on ? on.p || 0 : 0, left: 0, lines: on ? on.lines : [], at: on ? on.at || 0 : 0, name, path, sec: v.sec || 0, err: '' });
    await desk();
    return tell({ op: 'start', v, name, at: on ? on.at || 0 : 0, lines: on ? on.lines : [] });
  },
  async trStop({ id }) {
    if (await chrome.offscreen.hasDocument()) await tell({ op: 'stop', id }).catch(() => {});
    const k = key(id), was = (await store.get(k))[k]; if (was) await put(id, { state: (was.lines || []).length ? 'part' : 'none' }); await show(id);
  },
  async trPut({ id, patch }, s) { if (!isDesk(s)) return; await put(id, patch); if (patch.p !== undefined || patch.state) await show(id, { name: ((await store.get(key(id)))[key(id)] || {}).name, ...patch }); },
  async trModel({ model, speed }, s) { if (isDesk(s)) await store.set({ ...(model !== undefined ? { 'p:model': model } : {}), ...(speed ? { 'p:speed': speed } : {}) }); },
  async trDrop() {
    await desk(); await tell({ op: 'drop' }); await store.set({ 'p:model': null }); await show();
    for (const [k, t] of Object.entries(await store.get(null))) if (k.startsWith('t:') && t && t.state === 'busy') await put(k.slice(2), { state: (t.lines || []).length ? 'part' : 'none' });
  },
  /** the hidden page is closed when it has nothing left to do, so the memory of the speech model comes free */
  async trIdle(_, s) { if (isDesk(s) && (await chrome.offscreen.hasDocument())) setTimeout(() => chrome.offscreen.closeDocument().catch(() => {}), 50); },
};
