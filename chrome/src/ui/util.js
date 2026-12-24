/* Small helpers shared by every screen: dates in Dutch, text, sizes, colours. */
export const DAY = 864e5;
// the clock everything uses; the demo sets it to one fixed day
let clock = Date.now;
export const now = () => clock();
export const setClock = (f) => { clock = f; };
const D = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const M = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const MS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
export const pad = (n) => String(n).padStart(2, '0');
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
/** the same, for a title in the middle of a sentence: "Dien je ISP in" keeps its capitals */
export const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
/** every course in a tree of groups */
export const flat = (gs) => gs.flatMap((g) => [...g.items, ...flat(g.kids)]);
export const sod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const addMonths = (t, n) => { const d = new Date(t); d.setDate(1); d.setMonth(d.getMonth() + n); return d.getTime(); };
export const monday = (t) => addDays(sod(t), -((new Date(t).getDay() + 6) % 7));
// whole days between two moments, by calendar day (a change to summer time never shifts the count)
export const dayDiff = (a, b) => Math.round((sod(a) - sod(b)) / DAY);
export const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const fromYmd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
export const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const dow = (t) => D[new Date(t).getDay()];
export const dowS = (t) => D[new Date(t).getDay()].slice(0, 2);
export const dayNum = (t) => new Date(t).getDate();
export const monthS = (t) => MS[new Date(t).getMonth()];
export const month = (t) => M[new Date(t).getMonth()];
/** "dinsdag 14 september", with the year when it is so far away that you would think of the wrong one */
export const dLong = (t) => { const y = new Date(t).getFullYear(), far = y !== new Date(now()).getFullYear() && Math.abs(dayDiff(t, now())) > 180; return `${dow(t)} ${dayNum(t)} ${month(t)}${far ? ' ' + y : ''}`; };
export const dMid = (t) => `${dowS(t)} ${dayNum(t)} ${monthS(t)}`;
export const dDate = (t) => { const d = new Date(t); return `${d.getDate()} ${month(t)}${d.getFullYear() !== new Date(now()).getFullYear() ? ' ' + d.getFullYear() : ''}`; };
export const weekNo = (t) => { const d = new Date(sod(t)); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / DAY - 3 + ((w1.getDay() + 6) % 7)) / 7); };

/** the hours of a lesson or an exam, as far as KU Loket knows them */
export const hours = (x, sep = ' – ') => (x.allDay ? (x.full ? 'Hele dag' : 'Uur volgt') : x.noEnd || x.end <= x.start ? hm(x.start) : hm(x.start) + sep + hm(x.end));
/** "vandaag", "morgen", "gisteren" or the date */
export function relDay(t, at = now()) {
  const n = dayDiff(t, at);
  if (n === 0) return 'vandaag';
  if (n === 1) return 'morgen';
  if (n === -1) return 'gisteren';
  if (n > 1 && n < 7) return dow(t);
  return dDate(t);
}
/** when something happened, short: "12 min", "3 u", "gisteren", "4 dec" */
export function ago(t, at = now()) {
  const s = Math.max(0, at - t);
  if (s < 6e4) return 'net';
  if (s < 36e5) return `${Math.floor(s / 6e4)} min`;
  const n = dayDiff(at, t);
  if (n === 0) return `${Math.floor(s / 36e5)} u`;
  if (n === 1) return 'gisteren';
  if (n < 7) return dow(t);
  return `${dayNum(t)} ${monthS(t)}`;
}
/** the same in a sentence: "42 min geleden", "gisteren", "op 4 december" */
export const agoIn = (t, at = now()) => { const s = ago(t, at); return s === 'net' ? 'net geplaatst' : /^\d+ (min|u)$/.test(s) ? s + ' geleden' : /^\d/.test(s) ? 'op ' + dDate(t) : s; };
/** time left until a deadline: "nog 3 dagen", "morgen 23:59", "over 2 u" */
export function left(t, at = now()) {
  const ms = t - at;
  if (ms < 0) return 'voorbij';
  if (ms < 36e5) return `over ${Math.max(1, Math.round(ms / 6e4))} min`;
  const n = dayDiff(t, at);
  if (n === 0) return `over ${Math.round(ms / 36e5)} u`;
  if (n === 1) return 'morgen';
  return `nog ${n} dagen`;
}
/** a recording made by the system of a lecture room is called "HOGC 02.28 2026-12-02 18:09": the room, and when it started */
export function recorded(t) { const m = /^([A-Z][A-Z0-9]{1,5} \d{1,2}\.\w{1,5})\s+(\d{4})-(\d{2})-(\d{2})[ T]+(\d{2})[:.](\d{2})/.exec(String(t || '').trim()); return m ? { room: m[1], at: new Date(+m[2], +m[3] - 1, +m[4], +m[5], +m[6]).getTime() } : null; }
/** the name to show for a video; short for a narrow list */
export const filmName = (t, short) => { const r = recorded(t); return !r ? t : short ? `Opname ${dMid(r.at)}, ${hm(r.at)}` : `Opname van ${dLong(r.at)}, ${hm(r.at)}`; };
export const dur = (sec) => { const s = Math.max(0, Math.round(sec || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`; };
export const durWords = (sec) => { const m = Math.round((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} u ${pad(m % 60)}` : `${m} min`; };
export const fsize = (b) => (!b ? '' : b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} kB` : b < 1e9 ? `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', ',')} MB` : `${(b / 1e9).toFixed(1).replace('.', ',')} GB`);
export const nf = (n, d = 1) => (n == null || !Number.isFinite(n) ? '' : n.toFixed(d).replace('.', ',').replace(/,0+$/, ''));
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const words = (s) => fold(s).split(/\s+/).filter(Boolean);
export const matches = (hay, q) => { const h = fold(hay); return words(q).every((w) => h.includes(w)); };
export const initials = (n) => { const p = String(n || '').replace(/^(prof\.|dr\.|em\.|ir\.|\s)+/i, '').trim().split(/\s+/); return ((p[0] || '')[0] || '') + (p.length > 1 ? (p[p.length - 1] || '')[0] || '' : ''); };
export const cx = (...a) => a.filter(Boolean).join(' ');
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const isMac = /Mac|iPhone|iPad/.test(typeof navigator === 'undefined' ? '' : navigator.platform || navigator.userAgent);
export const modKey = isMac ? '⌘' : 'Ctrl';

// Toledo's own sixteen course colours, by their number
const PAL = [null, [144, 81, 78], [198, 111, 72], [217, 45, 45], [242, 109, 80], [211, 148, 37], [255, 187, 108], [222, 197, 134], [242, 207, 59],
  [90, 155, 79], [122, 191, 30], [30, 112, 105], [50, 195, 181], [74, 109, 136], [87, 160, 209], [145, 94, 208], [210, 100, 157]];
export const COLORS = PAL.map((_, i) => i).slice(1);
/** the CSS variables for a course colour: --c the colour, --ci readable as text on a light tint, --cd the same on dark */
export function cvars(i) {
  const c = PAL[Number(i)] || [31, 111, 139];
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const ink = c.map((v) => Math.round(v * (lum > 165 ? 0.42 : lum > 120 ? 0.56 : 0.7)));
  const light = c.map((v) => Math.round(v + (255 - v) * 0.48));
  return { '--c': `rgb(${c})`, '--ci': `rgb(${ink})`, '--cd': `rgb(${light})` };
}
/** the same sentence about a community: that has "beheerders" and is not a "vak" */
export const say = (c, t) => (!c || c.kind !== 'community' ? t : t.replace(/\b([Ll])esgever/g, (_, l) => (l === 'L' ? 'Beheerder' : 'beheerder')).replace(/\bdocent\b/g, 'beheerder').replace(/\b([Dd])it vak\b/g, (_, d) => (d === 'D' ? 'Deze community' : 'deze community')).replace(/\bhet vak\b/g, 'de community').replace(/\bje vak\b/g, 'je community'));
/** the part of a long text around what you search for */
export function around(text, q, n = 190) {
  const i = fold(text).indexOf(fold(q)); if (i < 0 || text.length <= n) return text;
  const a = i < n / 2 ? 0 : text.lastIndexOf(' ', i - n / 3) + 1, b = text.indexOf(' ', a + n);
  return (a ? '… ' : '') + (b < 0 ? text.slice(a) : text.slice(a, b) + ' …');
}
/** decodes a part of an address; text that was not encoded comes back as it is */
export const safe = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
