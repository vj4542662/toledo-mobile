/* The service worker's side of writing out a weblecture. The work itself happens in a hidden page of the extension
   (desk.html), because a service worker may stop at any moment. What is written goes to storage: t:<video>. */
const store = chrome.storage.local, key = (id) => 't:' + id;
let making = null;
async function desk() {
  if (await chrome.offscreen.hasDocument()) return;
  making = making || chrome.offscreen.createDocument({ url: 'desk.html', reasons: ['WORKERS'], justification: 'Schrijft een weblecture uit op je eigen computer.' }).finally(() => { making = null; });
  await making;
}
const tell = (m) => chrome.runtime.sendMessage({ to: 'desk', ...m });
const isDesk = (s) => !s.tab && /\/desk\.html$/.test(s.url || '');
const queue = new Map(); // one write at a time per lecture, so an older one never lands last
function put(id, patch) {
  const f = async () => { const k = key(id), was = (await store.get(k))[k] || {}; await store.set({ [k]: { ...was, ...patch, ts: Date.now() } }); };
  const p = (queue.get(id) || Promise.resolve()).then(f, f); queue.set(id, p); return p;
}
export const transcribe = {
  async trStart({ v, name }) {
    const was = (await store.get(key(v.id)))[key(v.id)] || {}, on = was.state === 'done' || !was.lines ? null : was;
    await put(v.id, { state: 'busy', phase: 'Voorbereiden', p: on ? on.p || 0 : 0, left: 0, lines: on ? on.lines : [], at: on ? on.at || 0 : 0, name, sec: v.sec || 0, err: '' });
    await desk();
    return tell({ op: 'start', v, name, at: on ? on.at || 0 : 0, lines: on ? on.lines : [] });
  },
  async trStop({ id }) {
    if (await chrome.offscreen.hasDocument()) await tell({ op: 'stop', id }).catch(() => {});
    const k = key(id), was = (await store.get(k))[k]; if (was) await put(id, { state: (was.lines || []).length ? 'part' : 'none' });
  },
  async trPut({ id, patch }, s) { if (isDesk(s)) await put(id, patch); },
  async trModel({ model, speed }, s) { if (isDesk(s)) await store.set({ ...(model !== undefined ? { 'p:model': model } : {}), ...(speed ? { 'p:speed': speed } : {}) }); },
  async trDrop() { await desk(); await tell({ op: 'drop' }); await store.set({ 'p:model': null }); },
  /** the hidden page is closed when it has nothing left to do, so the memory of the speech model comes free */
  async trIdle(_, s) { if (isDesk(s) && (await chrome.offscreen.hasDocument())) setTimeout(() => chrome.offscreen.closeDocument().catch(() => {}), 50); },
};
