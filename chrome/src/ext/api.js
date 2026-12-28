/* What the screens can ask for: the data, plus everything only an extension can do. */
import * as live from '../data/live.js';
import * as P from '../data/portal.js';
import * as U from '../data/ultra.js';
import * as X from '../data/services.js';
import * as F from '../data/films.js';
import * as AL from '../data/alma.js';
import * as AT from '../data/attest.js';
import { key } from '../data/loket.js';
import * as MI from '../data/mine.js';
import * as RM from '../data/rooms.js';
import * as SM from '../data/small.js';
import * as TK from '../data/tracker.js';
import * as FA from '../data/facil.js';
import * as EX from '../data/exempt.js';
import * as ST from '../data/statute.js';
import * as SV from '../data/stuvo.js';
import * as DE from '../data/defect.js';
import * as SU from '../data/substance.js';
import * as EO from '../data/survey.js';
import * as BP from '../data/thesis.js';
import * as RE from '../data/reenrol.js';
import * as SP from '../data/sport.js';
import * as KU from '../data/kurt.js';
import * as PR from '../data/print.js';
import { ask, DOOR, KALTURA, LOKET, LOKET_IN, NetError, pool, PORTAL, ULTRA, VALVAS } from '../net.js';
import { go, S, toast } from '../ui/store.js';
import { data, flushDisk, forget, pref } from './disk.js';
import { original, toPath, toUrl } from './routes.js';
import { bytes, needs } from '../transcribe/files.js';
import { fresh, HERE, oneIn, signIn, signInAll, within } from './session.js';

const say = async (m) => { let r; try { r = await chrome.runtime.sendMessage(m); } catch (e) { throw new NetError('extensie', { nl: 'De extensie is net bijgewerkt. Herlaad deze pagina.' }); } if (r && r.err) throw new NetError(r.err, { nl: r.nl }); return r; };
export const url = (p) => toUrl(p, { lu: live.luOf, any: live.anyLu, fresh: () => HERE === 'ultra' || fresh() });

/* ---- files */
const named = (f) => (f.ext && !new RegExp(`\\.${f.ext}$`, 'i').test(f.name || '') ? `${f.name || 'bestand'}.${f.ext}` : f.name);
const download = (f, dir) => say({ op: 'save', url: f.url, name: named(f), dir });

/* ---- weblectures: our own player plays the files. Kaltura's player in a frame is there for when that does not work, and to get
   the key the first time (data/films.js). Our script in such a frame tells what it knows. */
const inside = (w, frame) => { for (let i = 0; w && i < 6; i++) { if (w === frame.contentWindow) return true; if (w === w.parent) return false; w = w.parent; } return false; };
const heard = new Set();
let hears = false; // from the first player on: a page that was just taken over has no listeners yet
const hear = () => { if (!hears) { hears = true; addEventListener('message', (e) => { if (e.origin === KALTURA && e.data && e.data.tmx === 'video') heard.forEach((f) => f(e)); }); } };
const names = new Map(); // a recording whose link does not say its number: what Kaltura's page called it
const known = (v) => (names.has(v.id) ? { ...v, entry: names.get(v.id) } : v);
const player = {
  /** f({time, playing, sec}) for the player in this frame, until the returned function is called */
  listen(frame, f, id) {
    const on = (e) => {
      if (!frame || !inside(e.source, frame)) return;
      frame.__tmx = e.source; const d = e.data;
      if (d.ks) F.learnKey(d.ks); if (d.entry && id) names.set(id, d.entry);
      f({ time: d.time, playing: d.playing, sec: d.sec });
    };
    hear(); heard.add(on); return () => heard.delete(on);
  },
  seek(frame, t) { if (frame && frame.__tmx) frame.__tmx.postMessage({ tmx: 'seek', t }, KALTURA); },
};
/** opens a recording the way Toledo does, in a frame nobody sees, until Kaltura's page has told its key */
const one = pool(1);
const launch = (v) => one(() => new Promise((ok, no) => {
  const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;height:360px;visibility:hidden'; let t = 0;
  const on = (e) => { const d = e.data; if (!d.ks || !inside(e.source, f)) return; if (d.entry) names.set(v.id, d.entry); end(); ok(d.ks); };
  const end = () => { clearTimeout(t); heard.delete(on); f.remove(); };
  hear(); heard.add(on); t = setTimeout(() => { end(); no(new NetError('geen antwoord')); }, 2e4);
  f.src = v.src; document.body.append(f);
}));
const films = new Map(); // video -> its files. The addresses stay good: Kaltura signs them anew every time they are asked
/** what our player can play, best first */
async function videoSources(v, again) {
  if (v.file) return [{ h: 0, url: v.file.url, size: v.file.size || 0 }];
  if (again) films.delete(v.id);
  if (!films.has(v.id)) {
    const p = (async () => { if (!F.entryOf(known(v))) F.learnKey(await launch(v).catch(() => '')); return F.files(known(v), launch); })();
    films.set(v.id, p); p.catch(() => films.delete(v.id));
  }
  return films.get(v.id);
}
const LABEL = { 1080: 'Beste kwaliteit', 720: 'Hoge kwaliteit', 540: 'Gewone kwaliteit', 480: 'Lagere kwaliteit', 360: 'Klein bestand' };
const label = (h) => (h ? `${LABEL[[1080, 720, 540, 480, 360].find((x) => h >= x - 20) || 360]} (${h}p)` : 'Video');
const videoFiles = async (v) => (v.yt ? [] : (await videoSources(v)).map((f, i, l) => ({ ...f, label: label(f.h), note: l.length < 2 ? '' : i === 0 ? 'scherpste beeld' : i === l.length - 1 ? 'snelst binnen' : '' })));
/** Kaltura's address leads to a signed one that is good for a day. Saving and writing out want that one. */
async function signed(url) {
  if (new URL(url).hostname !== 'cdnapisec.kaltura.com') return url;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 2e4);
  try { const r = await fetch(url, { headers: { Range: 'bytes=0-0' }, credentials: 'omit', signal: stop.signal }); if (!r.ok) throw new NetError('HTTP ' + r.status); return r.url; } finally { clearTimeout(t); stop.abort(); }
}
/** A recording that is a file on Blackboard is kept on another server. That one refuses questions that carry a sign-in, so we ask here where it is. */
async function stored(url) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 2e4);
  try { const r = await fetch(url, { headers: { Range: 'bytes=0-0' }, credentials: 'same-origin', signal: stop.signal }); if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) throw new NetError('HTTP ' + r.status, { nl: 'Toledo geeft deze opname nu niet. Herlaad de pagina en probeer het opnieuw.' }); return r.url; } finally { clearTimeout(t); stop.abort(); }
}
const video = { sources: videoSources, shot: (v, w, sec) => F.shot(known(v), w, sec), strip: (v) => F.strip(known(v)), lengths: (l) => F.lengths(l.map(known), launch) };

/* ---- what was written out, kept in the browser */
const T = chrome.storage.local, tk = (v) => 't:' + v.id, stale = (t) => (t && t.state === 'busy' && Date.now() - (t.ts || 0) > 9e4 ? { ...t, state: 'part' } : t);
let chip = { gpu: true, f16: true }, looked = null; // what the graphics chip of this computer can do: it decides which files are needed and how fast it goes
const look = () => (looked = looked || (navigator.gpu ? navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null) : Promise.resolve(null)).then((a) => { chip = { gpu: !!a, f16: !!a && a.features.has('shader-f16') }; }));
const transcript = {
  modelSize: () => bytes(needs(chip.gpu, chip.f16)),
  ready: () => !!pref.get('model'),
  watch(v, f) {
    let on = true, last; const k = tk(v), put = (t) => { last = t; if (on) f(stale(t) || { state: 'none' }); };
    look().then(() => T.get(k)).then((o) => put((o || {})[k]));
    const ch = (c, a) => { if (a === 'local' && c[k]) put(c[k].newValue); }; chrome.storage.onChanged.addListener(ch);
    const i = setInterval(() => { if (last && last.state === 'busy') put(last); }, 3e4); // says so when the work stopped without a word
    return () => { on = false; clearInterval(i); chrome.storage.onChanged.removeListener(ch); };
  },
  async start(v, name) { const l = await videoFiles(v), s = l[l.length - 1]; if (!s) throw new NetError('geen bestand', { nl: 'Van deze video krijgt de extensie geen geluid.' }); 
    const go = (u) => say({ op: 'trStart', v: { id: v.id, url: u, sec: v.sec || 0 }, name, path: S.path });
    if (!v.file) return go(await signed(s.url));
    // a folder from before 0.22.2 may not read the place where Blackboard keeps its files
    return go(await stored(s.url)).catch((e) => { if (e.message === 'onbekende plek') e.nl = 'Deze opname uitschrijven kan pas met de nieuwste map van de extensie.'; throw e; });
  },
  stop: (v) => say({ op: 'trStop', id: v.id }),
  clear: (v) => T.remove(tk(v)),
  drop: () => say({ op: 'trDrop' }).then(() => pref.set('model', null)),
};
const transcripts = async () => { const keys = T.getKeys ? (await T.getKeys()).filter((k) => k.startsWith('t:')) : Object.keys(await T.get(null)).filter((k) => k.startsWith('t:')), o = await T.get(keys); return keys.filter((k) => o && o[k] && o[k].state === 'done').map((k) => k.slice(2)); };
const said = async (ids) => { const o = await T.get(ids.map((i) => 't:' + i)); return Object.fromEntries(ids.map((i) => [i, ((o || {})['t:' + i] || {}).lines || []])); };
// says so when a lecture is ready while you are doing something else
chrome.storage.onChanged.addListener((c, a) => { if (a !== 'local' || document.hidden) return; for (const k in c) { const was = c[k].oldValue, t = c[k].newValue; if (k.startsWith('t:') && was && t && was.state === 'busy' && t.state === 'done') { if (t.path === S.path) toast('De les is uitgeschreven'); else toast(`Uitgeschreven: ${t.name}`, { t: 'Openen', run: () => go(t.path) }); } } });

/* ---- KURT and KU Leuven Print: each signs you in through its own start page when that is needed */
const through = (at, m) => Object.fromEntries(Object.entries(m).map(([k, f]) => [k, (...a) => within(at, true)(() => f(...a))]));
const { libs, days, plan, seat, rooms, bookings, libOfSeat, find, me: kme, person, book, cancel, editable, change, check: kcheck } = KU;
const kurt = through('kurt', { libs: (first, more) => libs((data.get('kurt:libs') || {}).v, first, more), days, plan, seat, rooms, bookings, libOfSeat, find, me: kme, person, book, cancel, editable, change, check: kcheck });
const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const PIECE = 3 * 1024 * 1024, turn = pool(1); // the service worker holds one file at a time
/** hands a file to the service worker, which sends it on; the answer is the name it has there */
async function parcel(file, f = () => {}) {
  const id = Math.random().toString(36).slice(2), n = Math.max(1, Math.ceil(file.size / PIECE));
  for (let i = 0; i < n; i++) { await say({ op: 'piece', id, n: i, data: await b64(file.slice(i * PIECE, (i + 1) * PIECE)) }); f((i + 1) / (n + 1)); }
  return id;
}
const toPrinter = (to, file, f) => turn(async () => {
  const id = await parcel(file, f);
  const r = await say({ op: 'upload', id, url: to, name: file.name, type: file.type }); if (!(r.status >= 200 && r.status < 300)) throw new NetError('opladen', { at: 'print', auth: r.status === 401, status: r.status, nl: r.status === 401 ? undefined : `${file.name} kon niet opgeladen worden.` }); f(1);
});
const printer = { ...through('print', { balance: PR.balance, held: PR.held, history: PR.history, payments: PR.payments, drop: PR.drop, give: PR.give, redeem: PR.redeem }), print: async (files, o, step) => { await within('print', true)(PR.balance); return PR.print(files, o, toPrinter, step); } };
const sport = { ...SP, ...through('sport', { mine: SP.mine, enrol: SP.enrol, quit: SP.quit }) };
const attest = through('loket', { list: AT.list, send: AT.send });
/** a file for KU Loket: the file itself, with its name in a header the way that service wants it (slug: that header, or headers of its own) */
const toLoket = (svc, set, file, slug) => turn(async () => {
  const h = await within('loket', true)(() => key(svc)), id = await parcel(file), r = await say({ op: 'upload', id, url: `${LOKET}/sap/opu/odata/sap/${svc}/${set}?sap-client=200`, name: file.name || 'bestand', type: file.type, headers: { ...h, ...(typeof slug === 'string' ? { slug } : slug), Accept: 'application/json', 'Content-Type': file.type || 'application/octet-stream' } });
  if (!(r.status >= 200 && r.status < 300)) throw new NetError('opladen', { at: 'loket', auth: r.status === 401, status: r.status, nl: r.status === 401 ? undefined : r.err === 'alleen lezen' ? 'In deze testversie wordt niets bewaard of verstuurd.' : 'KU Loket heeft je bestand niet aanvaard.' });
  return r;
});
const mine = { ...through('loket', MI), saveFace: async (at, photo) => { await toLoket('ZC_MI_ADRES_SRV', 'StudentFotoSet', photo, `${at.id}|STU`); await live.newFace().catch(() => {}); } };

/** where a file goes and what its address is are known at once; the rest asks KU Loket and signs in first */
const own = Object.fromEntries(Object.entries({ rooms: RM, small: SM, tracker: TK, facil: FA, exempt: EX, statute: ST, stuvo: SV, defect: DE, stof: SU, survey: EO, thesis: BP, again: RE }).map(([k, m]) => [k, { ...through('loket', m), slot: m.slot, fileUrl: m.fileUrl }]));

/* ---- back to the original */
export function leave(p = S.path) {
  const to = original(p); flushDisk();
  if (to.split('#')[0] === location.href.split('#')[0]) { history.replaceState(null, '', to); location.reload(); } else location.assign(to);
}
/** asks every service one small question that changes nothing; says which ones answer, never what they answered */
const TRY = [
  ['Toledo, startpagina', () => P.user()], ['Toledo, vakken', () => U.me()], ['Updates', () => P.events()],
  ['KU Loket', () => within('loket', true)(() => ask(LOKET_IN))],
  ['Zoeken in je vakken', () => within('zoeken', true)(() => X.search('les', { size: 1 }))], ['Ad Valvas', () => within('valvas', true)(() => ask(VALVAS + '/student/messages', { as: 'html' }))], ['Inschrijven', () => live.enrolled()],
];
const check = () => Promise.all(TRY.map(async ([n, f]) => { const t = Date.now(); try { await f(); return { n, ok: true, ms: Date.now() - t }; } catch (e) { return { n, ok: false, ms: Date.now() - t, s: e.auth ? 'niet aangemeld' : e.status ? 'fout ' + e.status : String(e.message || e).slice(0, 60) }; } }));

/** these were put together with the old copy of what KU Loket didn't give, so after signing in they have to be asked again at once */
const outdated = () => ['agenda', 'exams'].forEach((k) => { const d = data.get(k); if (d) data.set(k, { v: d.v, ts: 0 }); });

/* ---- new versions; what is known about them is in the setting "up", kept by up.js */
const up = { look: () => say({ op: 'upLook' }), open: () => say({ op: 'upOpen' }) };

export const api = {
  ...live, kurt, printer, alma: AL, sport, attest, mine, ...own, loketFile: toLoket, download, player, video, videoFiles, check, embed: U.embedOf, signIn: () => { flushDisk(); signIn(S.path); }, oneIn, signInAll: () => { outdated(); flushDisk(); signInAll(S.path); }, door: (at) => DOOR[at] || '', transcript, transcripts, said, up,
  base: ULTRA + '/', toOwn: (u) => { const p = toPath(u); return p === null || (p === '/' && !u.startsWith(PORTAL)) ? u : url(p); }, isOwn: (u) => toPath(u) !== null && new URL(u).origin === location.origin,
  downloadVideo: async (v, q, name) => say({ op: 'save', url: await signed(q.url), name: name + '.mp4' }),
  speed: () => pref.get('speed') || (chip.gpu ? 30 : 5),
  original: (pk) => live.originalOf(pk),
  off: () => say({ op: 'power', on: false }),
  async logout() { const to = live.logoutUrl(); await forget(); try { sessionStorage.removeItem('tmx-in'); } catch { /* private mode */ } location.assign(to); }, // and from there on to the sign-in page
  version: chrome.runtime.getManifest().version,
  by: 'Gemaakt met behulp van AI door Jeremy Verschueren. Toledo Desktop is een onafhankelijk project en is niet verbonden aan, goedgekeurd door of geassocieerd met KU Leuven. Je studiegegevens blijven op je eigen computer en gaan nooit naar de maker. Gebruik op eigen risico.',
};
