/* KURT, the booking of study places and group rooms (kurt3.ghum.kuleuven.be). Reading, and the same requests KURT's own
   pages send to book, change, cancel, check in and check out. Hours are minutes since midnight here; 1440 is midnight. */
import { ask, KURT, NetError, pool } from '../net.js';
import { addDays, cap, dMid, dayDiff, fold, fromYmd, now, pad, ymd } from '../ui/util.js';

const API = KURT + '/api', get = (p) => ask(API + p), str = (v) => String(v == null ? '' : v).trim(), list = (v) => (Array.isArray(v) ? v : []);
const send = (method, p, json) => ask(API + p, { method, json });
export const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(str(t)); return m ? +m[1] * 60 + +m[2] : 0; };
export const clock = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
/** a moment as KURT writes it: midnight belongs to the next day */
export const stamp = (day, m) => (m >= 1440 ? { d: ymd(addDays(fromYmd(day), 1)), t: clock(m - 1440) } : { d: day, t: clock(m) });
export const dayWord = (d) => { const t = fromYmd(d), n = dayDiff(t, now()); return n === 0 ? 'Vandaag' : n === 1 ? 'Morgen' : cap(dMid(t)); };

/* ---- KURT's English names in plain Dutch */
export const SEAT = [302, 303], ROOM = 1;
export const TYPES = { 302: 'Studieplek', 303: 'Collectieplek', 1: 'Groepsruimte', 307: 'Videocallplek', 55: 'Mediaruimte', 12: 'Laptop', 11: 'Audiokit', 22: 'Pentablet', 48: 'Podcastset', 13: 'Projectorkit', 14: 'Videokit', 15: 'Webconferentiekit', 101: 'Databank-pc', 52: 'Bibliotheekspel', 56: 'Studio', 21: 'Camerakit' };
const TAGS = { 'power socket nearby': 'Stopcontact', silence: 'Stilte', 'adjustable desk': 'Verstelbaar bureau', 'desk lamp': 'Bureaulamp', window: 'Aan het raam', screen: 'Scherm', projection: 'Projector' };
const CITY = { Antwerp: 'Antwerpen', Bruges: 'Brugge', Brussels: 'Brussel' };
const tags = (l) => list(l).map((g) => TAGS[str(g.id).toLowerCase()] || TAGS[str(g.name).toLowerCase()] || str(g.name)).filter(Boolean);
/** "Agora - Silent Study Seat 111" -> "Plaats 111", "Erasmushuis Groepswerklokaal 3" -> "Groepslokaal 3" */
export const nameOf = (s) => str(s).replace(/^.*? - /, '').replace(/^(\S+ )?groepswerklokaal\b/i, 'Groepslokaal').replace(/\b(Silent )?(Study )?Seat\b/i, 'Plaats').trim() || str(s);
export const isRoom = (s) => !/\bseat\b/i.test(str(s)) && (/lokaal|\bbibsem/i.test(str(s)) || !/\d\s*$/.test(str(s)));
export const seatNo = (s) => (/(\d+[A-Za-z]?)\s*$/.exec(str(s)) || [])[1] || '';
/** the code of a room: "Agora 02.14 - Tulp" -> "02.14" */
export const roomCode = (s) => (/ - /.test(str(s)) ? str(s).split(' - ')[0].replace(/^\S+\s*/, '').replace(/^groepswerklokaal\s+/i, '') : '');

/** how the opening hours of today stand at this moment */
export function openAt(l, t = now()) {
  const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(str(l.hours));
  if (l.shut || /closed/i.test(str(l.hours))) return { open: false, t: 'Vandaag gesloten' };
  if (!m) return { open: true, t: '' };
  const a = +m[1] * 60 + +m[2], e = +m[3] * 60 + +m[4], b = e <= a ? e + 1440 : e, d = new Date(t), n = d.getHours() * 60 + d.getMinutes(), end = b === 1440 ? '24:00' : clock(e);
  if (n < a) return { open: false, soon: true, t: `Opent om ${clock(a)}` };
  if (n >= b) return { open: false, t: 'Nu gesloten' };
  return { open: true, t: b - n <= 60 ? `Sluit om ${end}` : `Open tot ${end}` };
}

/* ---- libraries. Names and hours change once a day, how full they are every time. */
const slow = pool(6), soft = (p) => p.catch((e) => { if (e.auth) throw e; return null; });
const place = (u) => { const m = /query=(-?[\d.]+)(?:%2C|,)(-?[\d.]+)/i.exec(str(u)); return m ? `${m[1]},${m[2]}` : ''; };
const abs = (u) => { try { return u ? new URL(u, KURT + '/').href : ''; } catch { return ''; } };
/** the first time, first: the ones you go to, and more(all) once the others are there too; until then todo tells that some are missing */
export async function libs(old, first = [], more) {
  const day = ymd(now()), keep = new Map(((old && old.day === day && old.l) || []).filter((l) => l.known).map((l) => [l.id, l]));
  const tiles = list(await get('/tiles')), l = tiles.flatMap((t) => list(t.locations).map((x) => ({ id: x.id, name: str(x.unit), city: CITY[t.name] || str(t.name), other: t.tileGroup !== 1, img: abs(x.thumbnailUrl) })));
  const look = (part) => Promise.all(part.map((x) => slow(async () => {
    const k = keep.get(x.id), [d, ty, o] = await Promise.all([k ? null : soft(get('/locations/' + x.id)), k ? null : soft(get('/resourcetypes?locationId=' + x.id)), soft(get('/occupancies/' + x.id))]);
    const more = k ? { known: true, address: k.address, hours: k.hours, shut: k.shut, pin: k.pin, zones: k.zones, types: k.types, big: k.big } : { known: !!d && !!ty, address: str(d && d.address), hours: str(d && d.openingHoursToday), shut: !!(d && d.closedToday), pin: place(d && d.navigationUrl), big: abs(d && d.fullImageUrl), zones: list(d && d.zones).map((z) => ({ id: z.id, name: str(z.name), types: list(z.resourceTypeIds) })), types: list(ty).map((t) => ({ id: t.id, name: TYPES[t.id] || str(t.name) })) };
    return { ...x, ...more, occ: o && o.capacity ? { cap: o.capacity, used: o.occupancy, free: Math.max(0, o.capacity - o.occupancy), pct: Math.min(100, Math.round((o.occupancy / o.capacity) * 100)), shut: !!o.closed } : null };
  })));
  const mine = l.filter((x) => first.some((id) => String(id) === String(x.id))), top = [...mine, ...l.filter((x) => !x.other && !mine.includes(x)).slice(0, Math.max(0, 5 - mine.length))];
  if (old || !more || top.length >= l.length) return { day, l: await look(l) };
  const a = await look(top), put = (b) => { const m = new Map([...a, ...b].map((x) => [x.id, x])); return l.map((x) => m.get(x.id)).filter(Boolean); };
  look(l.filter((x) => !top.includes(x))).then((b) => more({ day, l: put(b) }), () => more({ day, l: put([]) }));
  return { day, l: put([]), todo: true };
}
const main = (types) => [302, 303, 1, 5, 6, 55, 131].find((t) => list(types).includes(t)) || list(types)[0] || 302;
/** the days and hours you can start: [{d, t: [minutes]}] */
export const days = async (lib, types) => list((await get(`/parameters?locationId=${lib}&resourceTypeId=${main(types)}`) || {}).startDates).map((x) => ({ d: x.value, t: list(x.startTimes).map((y) => toMin(y.value)) })).filter((x) => x.t.length);

/** a room at one moment: its floor plan and every seat with the number of hours it stays free */
export async function plan(lib, zone, day, at) {
  const a = (await get(`/zoneavailabilities?locationId=${lib}&zoneId=${zone}&startDate=${day}&startTime=${clock(at)}`)) || {}, f = a.floorPlan;
  return { name: str(a.zone && a.zone.name), plan: f && f.floorPlanUrl ? { url: f.floorPlanUrl, w: f.floorPlanWidth || f.width || 0, h: f.floorPlanHeight || f.height || 0 } : null,
    seats: list(a.availabilities).map((s) => ({ id: s.resourceId, raw: str(s.resourceName), name: nameOf(s.resourceName), no: seatNo(s.resourceName), x: s.positionX, y: s.positionY, free: Number(s.availableHours) || 0 })) };
}

/* ---- the hours of one day. A letter per slot: A free, B taken, C closed, U not available. "own" is your booking, which is free for you. */
export function slots(alloc, day, own) {
  const n = (alloc || '').length || 24, step = Math.round(1440 / n) || 60, t = now(), at = day === ymd(t) ? (t - fromYmd(day)) / 6e4 : day < ymd(t) ? 1440 : -1;
  return { step, l: Array.from({ length: n }, (_, i) => { const m = i * step, mine = !!own && m >= own[0] && m < own[1], c = (alloc || '')[i] || 'C'; return { m, free: (mine || c === 'A') && m + step > at, shut: c === 'C' && !mine, mine }; }) };
}
/** until when you can stay from a start: every possible end */
export function ends(s, from, max = 960, min = 0) { const o = []; let i = s.l.findIndex((x) => x.m === from); for (; i >= 0 && i < s.l.length && s.l[i].free && s.l[i].m + s.step - from <= max; i++) if (s.l[i].m + s.step - from >= min) o.push(s.l[i].m + s.step); return o; }
export const starts = (s) => s.l.filter((x) => x.free).map((x) => x.m);
/** the choice that comes closest to what was asked: the same start when it is free, else the first after it */
export function fit(s, from, to, max) {
  const l = starts(s); if (!l.length) return null;
  const a = l.includes(from) ? from : l.find((m) => m > from) ?? l[l.length - 1], e = ends(s, a, max), want = a === from ? to : a + (to - from);
  return { from: a, to: e.filter((m) => m <= want).pop() || e[0] };
}

/** everything about one seat or room on a day */
export async function seat(id, day) {
  const [a, r] = await Promise.all([get(`/resourceavailabilities?resourceId=${id}&startDate=${day}&startTime=&endDate=${day}&endTime=&participantCount=1&exactMatch=false`), get(`/resources/${id}?withDetails=true`)]), l = list(a && a.availabilities), v = l.find((x) => x.id === id) || l[0] || {}, x = r || {};
  return { id, day, raw: str(x.name || v.name), unit: str(v.unit), lib: x.locationId || 0, alloc: str(v.slotAllocation), max: v.maxDurationMinutes || 960, tags: tags(v.tags), rules: str(x.conditionsOfUseNlUrl || x.conditionsOfUseEnUrl), subject: !!x.subjectIsRequired, extra: x.additionalFields };
}
/** every group room of a library on a day, with its hours */
export async function rooms(lib, day) {
  const all = [];
  for (let p = 0; p < 6; p++) {
    const v = list(((await get(`/resourcetypeavailabilities?locationId=${lib}&zoneId=-1&resourceTypeId=1&pageNumber=${p}&startDate=${day}&startTime=&endDate=${day}&endTime=&participantCount=-1&tagIds=&exactMatch=false&onlyFavorites=false&resourceNameInfix=&version=2.0`)) || {}).availabilities);
    all.push(...v); if (v.length < 25) break;
  }
  const seen = {}; all.forEach((r) => { const n = nameOf(r.name); seen[n] = (seen[n] || 0) + 1; });
  // rooms of one floor can all carry the same name; then the code is what tells them apart
  return all.map((r) => { const n = nameOf(r.name), c = roomCode(r.name), same = seen[n] > 1 && c; return { id: r.id, raw: str(r.name), unit: str(r.unit), name: same ? c : n, code: same ? n : c, min: r.minParticipants || 1, max: r.maxParticipants || 0, long: r.maxDurationMinutes || 240, alloc: str(r.slotAllocation), tags: tags(r.tags) }; });
}

/* ---- your bookings */
const IN = /checked[ -]?in|ingecheckt/i, OUT = /checked[ -]?out|uitgecheckt/i;
export function booking(r) {
  const raw = str(r.resourceName), from = toMin(r.startTime), to = str(r.endTime).startsWith('00:00') && r.endDate !== r.startDate ? 1440 : toMin(r.endTime);
  return { id: str(r.id), rid: r.resourceId, raw, name: nameOf(raw), no: seatNo(raw), room: isRoom(raw), unit: raw.split(' - ')[0], lib: r.locationId || 0, day: r.startDate, from, to, start: wall(r.startDate, from), end: wall(r.endDate, toMin(r.endTime)), edit: r.isEditable !== false, state: OUT.test(str(r.status)) ? 'out' : IN.test(str(r.status)) ? 'in' : '', subject: str(r.subject) };
}
/** by the clock on the wall, so a night with summer time stays right */
const wall = (d, m) => { const x = new Date(fromYmd(d)); x.setHours(0, m, 0, 0); return x.getTime(); };
export const bookings = async () => list(await get('/reservations')).filter((r) => r && r.id != null && r.startDate && r.endDate).map(booking).filter((b) => b.end > now()).sort((a, b) => a.start - b.start);
/** checking in is possible from a quarter before the start until half an hour after it */
export const live = (b, t = now()) => t >= b.start - 15 * 6e4 && t < b.end;
/** a booking doesn't say in which library it is: its name starts with it, except for some */
export function libOf(b, l) {
  if (b.lib) return l.find((x) => x.id === b.lib) || null;
  const p = fold(b.unit), w = p.split(' ')[0]; if (!p) return null;
  return l.find((x) => fold(x.name).startsWith(p)) || l.find((x) => fold(x.name).includes(p)) || (w.length > 3 && l.find((x) => fold(x.name).startsWith(w))) || null;
}
export const libOfSeat = async (rid) => ((await get(`/resources/${rid}?withDetails=true`)) || {}).locationId || 0;
/** where a booked seat is: the room of the library that has it, with its floor plan */
export async function find(b, lib) {
  const l = await Promise.all(lib.zones.map((z) => soft(plan(lib.id, z.id, b.day, b.from)).then((p) => p && { ...p, zone: z.id, name: z.name || p.name })));
  return l.find((p) => p && p.seats.some((s) => s.id === b.rid)) || null;
}

/* ---- actions */
export const me = async () => { const m = (await get('/information')) || {}; return { uid: str(m.uid), email: str(m.email), given: str(m.firstName) }; };
/** someone for a group room, by student number or e-mail address */
export async function person(q) {
  const none = () => new NetError('onbekend', { nl: `KURT vindt niemand met "${str(q)}". Probeer het r-nummer.` }); let p;
  try { p = await get('/participants/' + encodeURIComponent(str(q))); } catch (e) { if (e.status === 404 || e.status === 400) throw none(); throw e; }
  if (!p || !p.uid) throw none(); return { uid: str(p.uid), email: str(p.email) };
}
const en = (d) => new Date(fromYmd(d)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
/** the body KURT's own page sends. r: {id, raw, unit, extra} */
export function body(r, day, from, to, who, subject, purpose = '') {
  const a = stamp(day, from), b = stamp(day, to), parts = who.map(({ uid, email }) => ({ uid, email }));
  return { id: r.id, resourceName: r.raw, subject: subject || r.raw, purpose, resourceId: r.id, startDate: a.d, startTime: a.t, endDate: b.d, endTime: b.t, participants: parts,
    summary: [`Resource **${r.raw}**`, `at **${r.unit}**`, `for **${parts.map((x) => str(x.email).replace('@', '&commat;')).join(', ')}**`, `from **${en(a.d)} ${a.t}** until **${en(b.d)} ${b.t}**`], withCheckIn: false, ...(r.extra ? { additionalFields: r.extra } : {}) };
}
/** KURT says in English why something can't be done; that is better than nothing */
const told = async (p, t) => { try { return await p; } catch (e) { if (!e.auth && !e.nl) e.nl = e.status >= 400 && e.message && !/^HTTP/.test(e.message) ? `${t} KURT zegt: ${e.message}` : t; throw e; } };
export const book = (r, day, from, to, who, subject) => told(send('POST', '/reservations/', body(r, day, from, to, who, subject)), 'Reserveren lukte niet.');
export const cancel = (id) => told(send('DELETE', `/reservations/${encodeURIComponent(id)}/`), 'Verwijderen lukte niet.');
/** what a booking can become: its day with your own hours free, and whether KURT takes another start */
export async function editable(id) {
  const r = (await get('/reservations/' + encodeURIComponent(id))) || {}, b = booking(r); if (!r.resourceId) throw new NetError('leeg', { nl: 'Deze reservatie staat er niet meer.' });
  const s = await soft(seat(b.rid, b.day)), pd = list(r.possibleStartDates).find((x) => x.value === b.day);
  return { b, r, seat: s, hours: slots(s && s.alloc, b.day, [b.from, b.to]), max: r.maxDurationMinutes || (s && s.max) || 960, min: r.minDurationMinutes || 0, ok: pd && pd.startTimes ? pd.startTimes.map((x) => toMin(x.value)) : null };
}
/** KURT changes the start only while it is still to come. Otherwise the booking has to be made again. */
export const mustMove = (e, from, t = now()) => from !== e.b.from && (t >= e.b.start || !!(e.ok && !e.ok.includes(from)));
export async function change(e, from, to) {
  const { b, r } = e, x = stamp(b.day, from), y = stamp(b.day, to);
  if (!mustMove(e, from)) return told(send('PUT', '/reservations/', { ...r, startDate: x.d, startTime: x.t, endDate: y.d, endTime: y.t }), 'Aanpassen lukte niet.');
  const who = list(r.participants).length ? r.participants : [await me()], res = { id: b.rid, raw: b.raw, unit: (e.seat && e.seat.unit) || b.unit, extra: e.seat && e.seat.extra }, make = (p, q) => send('POST', '/reservations/', body(res, b.day, p, q, who, r.subject, r.purpose || ''));
  await cancel(b.id);
  try { return await make(from, to); } catch (err) {
    const back = await make(b.from, b.to).then(() => true, () => false);
    throw new NetError(err.message, { status: err.status, at: 'kurt', nl: back ? 'Verplaatsen lukte niet. Je oude reservatie staat er weer.' : 'Verplaatsen lukte niet, en je oude reservatie kon niet teruggezet worden. Reserveer de plaats opnieuw.' });
  }
}
const SAID = { 10: 'in', 13: 'in', 14: 'out', 11: 'none', 12: 'no' };
/** checking in or out: {state: in | out | none (no booking there) | no, text} */
export async function check(rid, inn) {
  const r = (await told(send('POST', '/validations/', { resourceId: Number(rid), action: inn ? 10 : 20 }), inn ? 'Inchecken lukte niet.' : 'Uitchecken lukte niet.')) || {};
  return { state: SAID[r.status] || 'no', text: list(r.messages).map((m) => str(m).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '')).join('\n') };
}
