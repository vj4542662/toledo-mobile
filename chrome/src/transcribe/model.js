/* The speech model on this computer: fetched once, checked, kept in the browser's own storage for this extension. */
import { bytes, MODEL } from './files.js';

export const fail = (nl, e) => Object.assign(new Error(nl), { nl, cause: e });
const FOLDER = 'spraakherkenning';
const shelf = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(FOLDER, { create: true });
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
const label = (f) => `${f.replace(/\W+/g, '_')}-${MODEL.files[f][1].slice(0, 16)}`;

/** a file that is here and was checked when it came in, or null */
async function kept(dir, f) {
  try {
    await dir.getFileHandle(label(f) + '.ok');
    const file = await (await dir.getFileHandle(label(f))).getFile();
    return file.size === MODEL.files[f][0] ? file : null;
  } catch { return null; }
}
const read = async (file) => new Uint8Array(await file.arrayBuffer());
/** what still has to come in, in bytes */
export async function missing(names) {
  const dir = await shelf(), out = [];
  for (const f of names) if (!(await kept(dir, f))) out.push(f);
  return bytes(out);
}
/** fetches a file to the shelf. A line that drops costs nothing: what is in stays, and the rest follows. */
async function bring(dir, f, tell, stop) {
  const [size, sha] = MODEL.files[f], h = await dir.getFileHandle(label(f), { create: true });
  let to; try { to = await h.createSyncAccessHandle(); } catch (e) { throw fail('De spraakherkenning is al ergens anders open. Sluit Chrome even en probeer het opnieuw.', e); }
  try {
    let at = to.getSize(), bad = 0; if (at > size) { to.truncate(0); at = 0; }
    tell(at);
    while (at < size) {
      if (stop()) return null;
      const from = at;
      try {
        const r = await fetch(MODEL.base + f, { headers: at ? { Range: `bytes=${at}-` } : {}, credentials: 'omit' });
        if (!r.ok) throw Object.assign(new Error('status ' + r.status), { status: r.status });
        if (at && r.status !== 206) { to.truncate(0); at = 0; }
        for (const rd = r.body.getReader(); ;) {
          const { done, value } = await rd.read(); if (done) break;
          if (stop()) { rd.cancel().catch(() => {}); return null; }
          at += to.write(value, { at }); tell(at);
        }
      } catch (e) {
        if (e.name === 'QuotaExceededError') throw fail('Er is te weinig plaats op je schijf voor de spraakherkenning.', e);
        if (e.status === 404 || e.status === 401 || e.status === 403) throw fail('De spraakherkenning staat niet meer op haar vaste plek op het internet. Er is een nieuwe versie van de extensie nodig.', e);
        bad = at > from ? 0 : bad + 1; if (bad > 5) throw fail('De spraakherkenning kon niet opgehaald worden. Controleer je internetverbinding en probeer het opnieuw. Wat al binnen is, blijft bewaard.', e);
        await nap(1000 * 2 ** bad);
      }
    }
    to.flush();
  } finally { to.close(); }
  const buf = await read(await h.getFile());
  if (hex(await crypto.subtle.digest('SHA-256', buf)) !== sha) { await dir.removeEntry(label(f)); throw fail('De spraakherkenning kwam beschadigd aan. Probeer het opnieuw.'); }
  await dir.getFileHandle(label(f) + '.ok', { create: true });
  return true;
}
/** makes sure every file is here and returns the way to read one. tell(done, all) counts only what comes in. */
export async function open(names, tell, stop) {
  const dir = await shelf(), all = await missing(names);
  if (all) await navigator.storage.persist?.().catch(() => false);
  let before = 0;
  for (const f of names) {
    if (await kept(dir, f)) continue;
    if (!(await bring(dir, f, (n) => tell(before + n, all), stop))) return null;
    before += MODEL.files[f][0];
  }
  // files of an older version make room
  const mine = new Set(Object.keys(MODEL.files).flatMap((f) => [label(f), label(f) + '.ok']));
  for await (const n of dir.keys()) if (!mine.has(n)) await dir.removeEntry(n).catch(() => {});
  return async (f) => { const file = await kept(dir, f); if (!file) throw fail('De spraakherkenning is niet volledig. Verwijder ze bij Instellingen en probeer het opnieuw.'); return read(file); };
}
export const drop = async () => (await navigator.storage.getDirectory()).removeEntry(FOLDER, { recursive: true }).catch(() => {});
