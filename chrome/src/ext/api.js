/* What the screens can ask for: the data, plus everything only an extension can do. */
import * as live from '../data/live.js';
import * as P from '../data/portal.js';
import * as U from '../data/ultra.js';
import * as X from '../data/services.js';
import * as KU from '../data/kurt.js';
import * as PR from '../data/print.js';
import { ask, DOOR, KALTURA, LOKET, NetError, PORTAL, ULTRA, VALVAS } from '../net.js';
import { toHtml } from '../ui/clean.js';
import { go, S, toast } from '../ui/store.js';
import { data, flushDisk, forget, pref } from './disk.js';
import { original, toPath, toUrl } from './routes.js';
import { bytes, needs } from '../transcribe/files.js';
import { fresh, HERE, signIn, within } from './session.js';

const say = async (m) => { let r; try { r = await chrome.runtime.sendMessage(m); } catch (e) { throw new NetError('extensie', { nl: 'De extensie is net bijgewerkt. Herlaad deze pagina.' }); } if (r && r.err) throw new NetError(r.err, { nl: r.nl }); return r; };
export const url = (p) => toUrl(p, { lu: live.luOf, any: live.anyLu, fresh: () => HERE === 'ultra' || fresh() });

/* ---- files */
const named = (f) => (f.ext && !new RegExp(`\\.${f.ext}$`, 'i').test(f.name || '') ? `${f.name || 'bestand'}.${f.ext}` : f.name);
const download = (f, dir) => say({ op: 'save', url: f.url, name: named(f), dir });

/* ---- weblectures: the player is Kaltura's own, in a frame. Our script in that frame tells how far it is and which files there are. */
const films = new Map(), asked = new Map(); // video -> [{h, url, size}], video -> who is waiting for it
const inside = (w, frame) => { for (let i = 0; w && i < 6; i++) { if (w === frame.contentWindow) return true; if (w === w.parent) return false; w = w.parent; } return false; };
const heard = new Set();
let hears = false; // from the first player on: a page that was just taken over has no listeners yet
const hear = () => { if (!hears) { hears = true; addEventListener('message', (e) => { if (e.origin === KALTURA && e.data && e.data.tmx === 'video') heard.forEach((f) => f(e)); }); } };
const player = {
  /** f({time, playing, sec}) for the player in this frame, until the returned function is called */
  listen(frame, f, id) {
    const on = (e) => {
      if (!frame || !inside(e.source, frame)) return;
      frame.__tmx = e.source; const d = e.data;
      if (d.files && d.files.length) { films.set(id, d.files); (asked.get(id) || []).forEach((ok) => ok(d.files)); asked.delete(id); }
      f({ time: d.time, playing: d.playing, sec: d.sec });
    };
    hear(); heard.add(on); return () => heard.delete(on);
  },
  seek(frame, t) { if (frame && frame.__tmx) frame.__tmx.postMessage({ tmx: 'seek', t }, KALTURA); },
};
const LABEL = { 1080: 'Beste kwaliteit', 720: 'Hoge kwaliteit', 540: 'Gewone kwaliteit', 480: 'Lagere kwaliteit', 360: 'Klein bestand' };
const label = (h) => (h ? `${LABEL[[1080, 720, 540, 480, 360].find((x) => h >= x - 20) || 360]} (${h}p)` : 'Video');
const list = (v) => (films.has(v.id) ? Promise.resolve(films.get(v.id)) : new Promise((ok, no) => { asked.set(v.id, [...(asked.get(v.id) || []), ok]); setTimeout(() => no(new NetError('geen antwoord', { nl: 'De videospeler antwoordt niet. Herlaad de pagina en wacht tot de video er staat.' })), 4e4); }));
async function videoFiles(v) {
  if (v.yt) return [];
  if (v.file) return [{ h: 0, url: v.file.url, label: 'Video', size: v.file.size || 0 }];
  const l = await list(v), seen = new Set(), out = l.filter((f) => f.url && !seen.has(f.h) && seen.add(f.h)).sort((a, b) => b.h - a.h);
  return Promise.all(out.map(async (f, i) => ({ h: f.h, url: f.url, label: label(f.h), size: (await say({ op: 'size', url: f.url }).catch(() => ({}))).size || Math.round((f.rate || 0) / 8 * (v.sec || 0)), note: i === 0 ? 'scherpste beeld' : i === out.length - 1 && out.length > 1 ? 'snelst binnen' : '' })));
}

/* ---- what was written out, kept in the browser */
const T = chrome.storage.local, tk = (v) => 't:' + v.id, stale = (t) => (t && t.state === 'busy' && Date.now() - (t.ts || 0) > 9e4 ? { ...t, state: 'part' } : t);
let chip = { gpu: true, f16: true }, looked = null; // what the graphics chip of this computer can do: it decides which files are needed and how fast it goes
const look = () => (looked = looked || (navigator.gpu ? navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null) : Promise.resolve(null)).then((a) => { chip = { gpu: !!a, f16: !!a && a.features.has('shader-f16') }; }));
const transcript = {
  modelSize: () => bytes(needs(chip.gpu, chip.f16)),
  ready: () => !!pref.get('model'),
  watch(v, f) {
    let on = true, last; const k = tk(v), put = (t) => { last = t; if (on) f(stale(t) || { state: 'none' }); };
    look().then(() => T.get(k)).then((o) => put(o[k]));
    const ch = (c, a) => { if (a === 'local' && c[k]) put(c[k].newValue); }; chrome.storage.onChanged.addListener(ch);
    const i = setInterval(() => { if (last && last.state === 'busy') put(last); }, 3e4); // says so when the work stopped without a word
    return () => { on = false; clearInterval(i); chrome.storage.onChanged.removeListener(ch); };
  },
  async start(v, name) { const l = await videoFiles(v), s = l[l.length - 1]; if (!s) throw new NetError('geen bestand', { nl: 'Van deze video krijgt de extensie geen geluid.' }); return say({ op: 'trStart', v: { id: v.id, url: s.url, sec: v.sec || 0 }, name, path: S.path }); },
  stop: (v) => say({ op: 'trStop', id: v.id }),
  clear: (v) => T.remove(tk(v)),
  drop: () => say({ op: 'trDrop' }).then(() => pref.set('model', null)),
};
const transcripts = async () => { const keys = T.getKeys ? (await T.getKeys()).filter((k) => k.startsWith('t:')) : Object.keys(await T.get(null)).filter((k) => k.startsWith('t:')), o = await T.get(keys); return keys.filter((k) => o[k] && o[k].state === 'done').map((k) => k.slice(2)); };
const said = async (ids) => { const o = await T.get(ids.map((i) => 't:' + i)); return Object.fromEntries(ids.map((i) => [i, (o['t:' + i] || {}).lines || []])); };
// says so when a lecture is ready while you are doing something else
chrome.storage.onChanged.addListener((c, a) => { if (a !== 'local' || document.hidden) return; for (const k in c) { const was = c[k].oldValue, t = c[k].newValue; if (k.startsWith('t:') && was && t && was.state === 'busy' && t.state === 'done') { if (t.path === S.path) toast('De les is uitgeschreven'); else toast(`Uitgeschreven: ${t.name}`, { t: 'Openen', run: () => go(t.path) }); } } });

/* ---- KURT and KU Leuven Print: each signs you in through its own start page when that is needed */
const through = (at, m) => Object.fromEntries(Object.entries(m).map(([k, f]) => [k, (...a) => within(at, true)(() => f(...a))]));
const { libs, days, plan, seat, rooms, bookings, libOfSeat, find, me: kme, person, book, cancel, editable, change, check: kcheck } = KU;
const kurt = through('kurt', { libs: () => libs((data.get('kurt:libs') || {}).v), days, plan, seat, rooms, bookings, libOfSeat, find, me: kme, person, book, cancel, editable, change, check: kcheck });
const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const PIECE = 3 * 1024 * 1024;
async function toPrinter(to, file, f) {
  const id = Math.random().toString(36).slice(2), n = Math.max(1, Math.ceil(file.size / PIECE));
  for (let i = 0; i < n; i++) { await say({ op: 'piece', id, n: i, data: await b64(file.slice(i * PIECE, (i + 1) * PIECE)) }); f((i + 1) / (n + 1)); }
  const r = await say({ op: 'upload', id, url: to, name: file.name, type: file.type }); if (!(r.status >= 200 && r.status < 300)) throw new NetError('opladen', { at: 'print', auth: r.status === 401, status: r.status, nl: r.status === 401 ? undefined : `${file.name} kon niet opgeladen worden.` }); f(1);
}
const printer = { ...through('print', { balance: PR.balance, held: PR.held, history: PR.history, payments: PR.payments, drop: PR.drop, give: PR.give, redeem: PR.redeem }), print: async (files, o, step) => { await within('print', true)(PR.balance); return PR.print(files, o, toPrinter, step); } };

/* ---- back to the original */
export function leave(p = S.path) {
  const to = original(p); flushDisk();
  if (to.split('#')[0] === location.href.split('#')[0]) { history.replaceState(null, '', to); location.reload(); } else location.assign(to);
}
/** asks every service one small question that changes nothing; says which ones answer, never what they answered */
const TRY = [
  ['Toledo, startpagina', () => P.user()], ['Toledo, vakken', () => U.me()], ['Updates', () => P.events()],
  ['KU Loket', () => within('loket', true)(() => ask(`${LOKET}/sap/opu/odata/sap/ZC_ISP_ST_OPO_SRV/RegistrationSet?$format=json&sap-client=200&$top=1&$filter=page%20eq%20'boekOpo'`))],
  ['Zoeken in je vakken', () => within('zoeken', true)(() => X.search('les', { size: 1 }))], ['Ad Valvas', () => within('valvas', true)(() => ask(VALVAS + '/student/messages', { as: 'html' }))], ['Inschrijven', () => live.enrolled()],
];
const check = () => Promise.all(TRY.map(async ([n, f]) => { const t = Date.now(); try { await f(); return { n, ok: true, ms: Date.now() - t }; } catch (e) { return { n, ok: false, ms: Date.now() - t, s: e.auth ? 'niet aangemeld' : e.status ? 'fout ' + e.status : String(e.message || e).slice(0, 60) }; } }));

/* ---- new versions; what is known about them is in the settings "up" and "upAuto" (up.js keeps the first one) */
const up = { look: () => say({ op: 'upLook' }), now: () => say({ op: 'upNow' }), page: () => say({ op: 'upPage' }) };

export const api = {
  ...live, kurt, printer, toHtml, download, player, videoFiles, check, embed: U.embedOf, signIn: () => { flushDisk(); signIn(S.path); }, door: (at) => DOOR[at] || '', transcript, transcripts, said, up,
  base: ULTRA + '/', toOwn: (u) => { const p = toPath(u); return p === null || (p === '/' && !u.startsWith(PORTAL)) ? u : url(p); }, isOwn: (u) => toPath(u) !== null && new URL(u).origin === location.origin,
  downloadVideo: (v, q, name) => say({ op: 'save', url: q.url, name: name + '.mp4' }),
  speed: () => pref.get('speed') || (chip.gpu ? 30 : 5),
  original: (pk) => live.originalOf(pk),
  off: () => say({ op: 'power', on: false }),
  async logout() { const to = live.logoutUrl(); await forget(); location.assign(to); },
  version: chrome.runtime.getManifest().version,
  by: 'Gemaakt met behulp van AI door Jeremy Verschueren. Toledo Desktop is een onafhankelijk project en is niet verbonden aan, goedgekeurd door of geassocieerd met KU Leuven. Je studiegegevens blijven op je eigen computer en gaan nooit naar de maker. Gebruik op eigen risico.',
};
