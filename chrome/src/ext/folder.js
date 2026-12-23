/* The folder on this computer that Chrome loads the extension from. A student points it out once, on the page up.html:
   only a page may ask for it. What Chrome gave is kept here, so the service worker can use it later without a page. */
const db = (mode, f) => new Promise((ok, no) => {
  const q = indexedDB.open('folder', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('x'); q.onerror = () => no(q.error);
  q.onsuccess = () => { const d = q.result, t = d.transaction('x', mode), r = f(t.objectStore('x')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
});
export const RW = { mode: 'readwrite' };
export const keep = (dir) => db('readwrite', (s) => s.put(dir, 'dir'));
export const folder = () => db('readonly', (s) => s.get('dir')).catch(() => undefined);
/** true when files may be written there right now, without Chrome having to ask */
export const may = async (dir) => !!dir && (await dir.queryPermission(RW)) === 'granted';

/** a file of the extension as Chrome reads it from the disk at this moment */
const live = (path) => fetch(chrome.runtime.getURL(path), { cache: 'no-store' });
export const sha = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
/** is this file there already, complete and unchanged? */
export async function has([path, size, sum]) { try { const b = await (await live(path)).arrayBuffer(); return b.byteLength === size && (await sha(b)) === sum; } catch { return false; } }
export const onDisk = async () => (await live('manifest.json')).json();

export async function write(dir, path, data) {
  const parts = path.split('/'), name = parts.pop();
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  try { await w.write(data); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; }
}
/** is our manifest in there? Not when the folder was moved or thrown away */
const seen = async (dir) => { try { return JSON.parse(await (await (await dir.getFileHandle('manifest.json')).getFile()).text()).key === chrome.runtime.getManifest().key; } catch { return false; } };
/** can this folder be written, and is it still where it was? */
export const able = async (dir) => (await may(dir)) && seen(dir);
/** Is this the folder Chrome runs us from, and not a copy of it? A file that is put there has to be visible to us right away. */
export async function isOurs(dir) {
  if (!(await seen(dir))) return false;
  const name = `even-kijken-${crypto.randomUUID()}.txt`;
  await write(dir, name, 'ok');
  try { return (await (await live(name)).text()) === 'ok'; } catch { return false; } finally { await dir.removeEntry(name).catch(() => {}); }
}
