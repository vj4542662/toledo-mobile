/* The real data. It brings the portal, Blackboard and KU Loket together in the shapes the screens use, keeps the last
   good copy of every part, and one service that is down never takes the others along. */
import * as P from './portal.js';
import * as U from './ultra.js';
import * as K from './loket.js';
import * as HI from './submit.js';
import { bookings } from './kurt.js';
import { mine as sportMine } from './sport.js';
import * as Y from './isp.js';
import * as X from './services.js';
import { sheet } from './guide.js';
import { JOURNEY, NetError, PORTAL, ULTRA, pool, VALVAS } from '../net.js';
import { toHtml } from '../ui/clean.js';
import { mutate, peek, refresh } from '../ui/store.js';
import { addDays, monday } from '../ui/util.js';
import { data as disk, pref } from '../ext/disk.js';
import { toPath } from '../ext/routes.js';
import { within } from '../ext/session.js';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const going = new Map();
const bad = new Map(); // parts that didn't answer the last time: {err, ts} with the time of the copy we still show, 0 when there is none
/** a part: kept while it is fresh, asked again when it is older, and the last good copy when asking fails */
function part(k, ttl, fn) {
  const d = disk.get(k); if (d && Date.now() - d.ts < ttl) return Promise.resolve(d.v);
  if (!going.has(k)) going.set(k, Promise.resolve().then(() => fn(d && d.v)).then((v) => { bad.delete(k); disk.set(k, { v, ts: Date.now() }); return v; }, (e) => { bad.set(k, { err: e, ts: d ? d.ts : 0 }); if (d) return d.v; throw e; }).finally(() => going.delete(k)));
  return going.get(k);
}
const kept = (k) => { const d = disk.get(k); return d && d.v; };
/** the last time this was asked nobody answered, so what you see is from before */
export const old = (k) => bad.has(k);
/** asks KU Loket for what is kept under k. When that is more than an hour old, signing in there may take a little more (see within) */
const loket = (k) => { const d = disk.get(k); return within('loket', !d || Date.now() - d.ts > HOUR ? 'old' : ''); };
const ok = (p) => p.then((v) => v, () => undefined);
/** the answers that came; when nothing came at all, the reason */
async function some(...l) { const r = await Promise.allSettled(l); if (r.every((x) => x.status === 'rejected')) throw (r.find((x) => x.reason && x.reason.auth) || r[0]).reason; return r.map((x) => (x.status === 'fulfilled' ? x.value : undefined)); }

/* ---- you and your courses */
const bbMe = () => part('bb-me', 12 * HOUR, U.me);
const meId = async () => (await bbMe()).id;
/** the photo of your student card, looked up now and then without anything waiting for it */
let faced = false;
function face() { if (faced) return; faced = true; const was = kept('photo'); part('photo', 30 * DAY, () => within('loket')(K.photo)).then((img) => { if (img && img !== was) mutate('me', (m) => (m ? { ...m, img } : m)); }, () => { faced = false; }); }
/** right after you put another one there */
export async function newFace() { const img = await within('loket', true)(K.photo); disk.set('photo', { v: img, ts: Date.now() }); mutate('me', (m) => (m ? { ...m, img } : m)); }
export async function me() {
  const [p, u] = await some(part('pt-me', 10 * MIN, P.user), bbMe()), a = u || {}, b = p || {};
  face();
  return { id: a.id || '', uid: b.id || '', given: b.given || a.given || '', family: b.family || a.family || '', name: b.name || a.name || '', nr: a.nr || (/^[rq]\d{7}$/.test(b.id) ? b.id : ''), email: a.email || '', img: kept('photo') || '' };
}
/** learning unit -> number on Blackboard; both ends learn it from whatever passes by */
const nums = () => kept('nums') || {};
function learnPk(pairs) { const m = nums(), n = {}; let d = 0; for (const [lu, pk] of pairs) if (lu && /^_\d+_\d+$/.test(pk) && m[lu] !== pk) { n[lu] = pk; d++; } if (d) disk.set('nums', { v: { ...m, ...n }, ts: Date.now() }); }
export const luOf = (pk) => { const m = nums(); for (const lu in m) if (m[lu] === pk) return /^ULTRA-/.test(lu) ? lu : ''; return ''; };
export const anyLu = () => { const c = (kept('courses') || []).find((x) => x.open && /^ULTRA-/.test(x.lu)); return c ? c.lu : ''; };

const credits = () => { const o = {}; ((kept('study') || [])).forEach((s) => s.years.forEach((y) => y.c.forEach((c) => { o[c.code] = c.sp; }))); const i = kept('isp'); if (i) i.groups.forEach((g) => g.c.forEach((c) => { o[c.code] = c.sp; })); return o; };
/** the academic year we are in: from the middle of September on it is the new one */
export const acYear = (t = Date.now()) => { const d = new Date(t); return d.getMonth() > 8 || (d.getMonth() === 8 && d.getDate() >= 14) ? d.getFullYear() : d.getFullYear() - 1; };
function dress(l) {
  const sp = credits();
  return l.map((c) => { const x = kept('cx:' + c.lu) || {}, col = pref.get('col:' + c.lu); return { ...c, color: col || c.color, sp: sp[c.code] || c.sp || 0, staff: x.staff || c.staff || [], ects: x.ects || (c.code && /^ULTRA-/.test(c.lu) ? `${JOURNEY}/ects?batchUid=${encodeURIComponent(c.lu)}` : '') }; });
}
export async function courses() {
  const [p, m] = await some(part('enr', MIN, P.courses), part('mem', 10 * MIN, U.memberships)), by = new Map((m || []).map((x) => [x.lu, x])), y = String(acYear());
  learnPk((m || []).map((x) => [x.lu, x.pk])); const N = nums();
  let l = (p || []).map((c) => { const b = by.get(c.lu); return { ...c, pk: (b && b.pk) || N[c.lu] || c.lu, open: c.open && !(b && !b.open) }; });
  // courses that only Blackboard knows: rare, but nothing may be missing
  const have = new Set(l.map((c) => c.lu));
  (m || []).filter((x) => !have.has(x.lu) && x.role !== 'BB_FACILITATOR').forEach((x) => l.push({ eid: '', lu: x.lu, pk: x.pk, title: P.cleanTitle(x.title), code: P.codeOf(x.title, x.lu), color: 0, fav: false, sem: 0, year: '', kind: x.org || !P.codeOf(x.title, x.lu) ? 'community' : 'vak', open: x.open, official: false, role: 'Student', link: '' }));
  const now = new Date().getMonth(), half = now >= 1 && now < 8 ? 2 : 1, w = (c) => (c.kind === 'vak' ? 0 : 8) + (c.year === y ? 0 : 4) + (c.sem === half ? 0 : c.sem === 0 ? 1 : 2);
  l = l.sort((a, b) => w(a) - w(b) || a.title.localeCompare(b.title, 'nl'));
  setTimeout(() => more(l), 50);
  return dress(l);
}
/** a course that isn't in your list (yet): what Blackboard itself says about it */
export async function course(pk) {
  const x = await U.course(pk), lu = x.lu; learnPk([[lu, pk]]);
  setTimeout(() => { ['mem', 'enr'].forEach((k) => { const d = disk.get(k); if (d) disk.set(k, { v: d.v, ts: 0 }); }); refresh('courses', courses); }, 0);
  return { eid: '', lu, pk, title: P.cleanTitle(x.title), code: P.codeOf(x.title, lu), color: 0, fav: false, sem: 0, year: '', kind: P.codeOf(x.title, lu) ? 'vak' : 'community', open: true, role: 'Student', staff: [], ects: P.codeOf(x.title, lu) ? `${JOURNEY}/ects?batchUid=${encodeURIComponent(lu)}` : '', sp: 0, link: '' };
}
/** teachers and course page: they hardly ever change, so they are looked up once a week, after the list is there */
const slow = pool(3), few = pool(4);
let mored = false;
async function more(l) {
  if (mored) return; mored = true;
  const y = String(acYear()), todo = l.filter((c) => c.open && (!c.year || c.year === y || c.fav) && !(disk.get('cx:' + c.lu) && Date.now() - disk.get('cx:' + c.lu).ts < 7 * DAY)).slice(0, 24);
  await Promise.all(todo.map((c) => slow(async () => {
    const num = /^_/.test(c.pk), [a, s] = await Promise.all([c.eid ? ok(P.about(c.lu)) : null, num ? ok(staffOf(c.pk)) : null]);
    if (!a && !s) return;
    const names = (s || []).map((x) => x.name), staff = [...(s || []), ...((a && a.staff) || []).filter((x) => !names.includes(x.name))];
    disk.set('cx:' + c.lu, { v: { staff, ects: (a && a.ects) || '' }, ts: num && s ? Date.now() : Date.now() - 6.9 * DAY });
  })));
  if (todo.length) mutate('courses', (v) => (v ? dress(v) : v));
}
/** the teaching team, with an address where Blackboard gives one */
const staffOf = (pk) => part('staff:' + pk, 3 * DAY, async () => { const l = (await U.staff(pk)).slice(0, 12); U.learn(l); return Promise.all(l.map(async (p) => ({ id: p.id, name: p.name, role: p.role, email: p.email || ((await ok(U.userOf(p.id))) || {}).email || '' }))); });
const inCourses = () => { const o = { pk: {}, code: {}, lu: {} }; (peek('courses') || kept('courses') || []).forEach((c) => { o.pk[c.pk] = c; o.lu[c.lu] = c; if (c.code && !o.code[c.code.toLowerCase()]) o.code[c.code.toLowerCase()] = c; }); return o; };

/* ---- updates */
export async function updates() {
  const l = await part('ev', 0, P.events), C = inCourses();
  learnPk(l.map((e) => [e.lu, e.pk])); const N = nums();
  return l.filter((e) => e.kind !== 'due' && e.date <= Date.now() + HOUR).map((e) => { const c = C.lu[e.lu] || C.pk[e.pk]; return { id: e.id, kind: e.kind, title: e.title, date: e.date, read: e.read, pk: e.pk || N[e.lu] || (c && c.pk) || '', color: (c && c.color) || e.color, source: (c && c.title) || e.source, aid: e.aid, cid: e.cid, vid: e.vid, link: e.kind === 'advalvas' ? `${VALVAS}/student/messages/${e.vid}/external` : e.kind === 'other' || e.kind === 'course' ? e.url : '', type: e.type, sub: e.sub }; });
}
export async function markRead(ids) { const s = new Set(ids), l = ((kept('ev')) || []).filter((e) => s.has(e.id)); if (l.length) { await P.markRead(l); disk.set('ev', { v: kept('ev').map((e) => (s.has(e.id) ? { ...e, read: true } : e)), ts: disk.get('ev').ts }); } }
export const mail = async () => ({ unread: await part('ml', 2 * MIN, P.unreadMail) });
export const info = () => part('info', 30 * MIN, P.info);
export const valvas = (id) => part('av:' + id, 30 * DAY, () => within('valvas', true)(() => X.valvas(id)));

/* ---- agenda: lessons and exams from KU Loket, deadlines and own items from Blackboard */
const give = (l) => { const C = inCourses(); return (l || []).map((x) => { const c = (x.pk && C.pk[x.pk]) || (x.code && C.code[x.code.toLowerCase()]); return c ? { ...x, pk: c.pk, color: c.color, code: x.code || c.code, title: !x.title || (x.title.length >= 25 && c.title.startsWith(x.title)) ? c.title : x.title } : { pk: '', color: 0, code: '', ...x }; }); };
/** KU Loket's list of exams doesn't say when an exam ends, its timetable does */
async function ends(l) {
  const t = (l || []).filter((x) => x.noEnd && x.start).map((x) => x.start); if (!t.length) return;
  await ok(part('ex-end', 6 * HOUR, async () => (await loket('ex-end')(() => K.lessons(Math.min(...t), Math.max(...t)))).filter((x) => x.kind === 'examen' && !x.noEnd).map(({ start, end, code, title }) => ({ start, end, code, title }))));
}
const whole = (l) => { const e = kept('ex-end') || []; return (l || []).map((x) => { const m = x.noEnd && e.find((y) => y.start === x.start && (y.code === x.code || y.title === x.title)); if (!m) return x; const { noEnd, ...r } = x; return { ...r, end: m.end }; }); };
const myExams = async () => { const l = await part('ex', 10 * MIN, () => loket('ex')(K.exams)); await ends(l); return whole(l); };
export const exams = async () => give(await myExams());
const span = () => { const y = acYear(); return [new Date(y, 8, 14).getTime(), new Date(y + 1, 8, 20).getTime()]; };
/** your study places and group rooms, as KURT gave them the last time */
const seats = () => (kept('kurt:mine') || []).map((b) => ({ id: 'plek-' + b.id, bk: b.id, kind: 'plek', start: b.start, end: b.end, title: `${b.room ? 'Groepsruimte' : 'Studieplek'} in ${b.unit || 'de bibliotheek'}`, form: b.name, place: '', pk: '', code: '', color: 0 }));
/** the sessions of Sport you are in, as it gave them the last time. Only once you looked at them yourself on the page Sport */
const sports = () => ((kept('sport:mijn') || {}).l || []).map((x) => ({ id: 'sport-' + x.id, kind: 'sport', start: x.start, end: x.end, title: x.name, form: x.level ? `Sport, ${x.level}` : 'Sport', place: x.room, pk: '', code: '', color: 0 }));
function compose() {
  const near = kept('ag-near'), all = kept('ag-all'), ex = whole(kept('ex')).filter((x) => !x.gone), cal = kept('ag-bb') || [], ev = kept('ev') || [], N = nums();
  const les = [...((near && near.l) || []), ...((all || []).filter((x) => !near || x.start < near.a || x.start >= near.b))], days = new Set(ex.filter((x) => x.start).map((x) => x.code + new Date(x.start).toDateString()));
  const out = [...give(les.filter((x) => x.kind !== 'examen' || !days.has(x.code + new Date(x.start).toDateString()))), ...give(ex.filter((x) => x.start))];
  const dl = new Map(), key = (pk, t) => pk + Math.round(t / 6e4);
  cal.forEach((x) => { if (x.kind !== 'deadline') { out.push(x.pk ? { ...give([x])[0], form: x.form } : { color: 0, code: '', ...x }); return; } const g = (kept('gr:' + x.pk) || []).find((y) => y.id === x.col); dl.set(key(x.pk, x.start) + x.title, { ...give([x])[0], title: x.title, cid: (g && g.cid) || '', done: !!g && (g.status !== 'open'), what: g && g.cat === 'Test' ? 'quiz' : x.what }); });
  // the portal names the same deadlines; it also knows them while Blackboard is signed out
  ev.filter((e) => e.kind === 'due').forEach((e) => { const pk = e.pk || N[e.lu] || '', same = [...dl.values()].find((d) => d.pk === pk && Math.abs(d.start - e.date) < 6e4 && (d.title === e.title || e.title.includes(d.title) || d.title.includes(e.title))); if (same) { if (!same.cid) same.cid = e.cid; } else if (pk || e.lu) dl.set(e.id, { ...give([{ id: 'due-' + e.id, kind: 'deadline', what: 'task', start: e.date, end: e.date, title: e.title, form: 'Deadline', pk: pk || e.lu, cid: e.cid }])[0], title: e.title }); });
  return [...out, ...dl.values(), ...seats(), ...sports()].sort((a, b) => a.start - b.start || a.end - b.end);
}
/** what is missing from the agenda, or older than it looks. An empty day must never mean that a service didn't answer.
    Kept next to the agenda itself: a page that opens with the agenda of a moment ago has to say it too. */
const lacks = () => mutate('lacks', [['les', 'ag-near'], ['examen', 'ex'], ['deadline', 'ag-bb']].filter(([, k]) => bad.has(k)).map(([what, k]) => { const { err: { auth, status, at, nl }, ts } = bad.get(k); return { what, ts, err: { auth, status, at, nl } }; }));
let told = false;
export async function agenda() {
  // what an earlier page said about an old copy waits until we know how it is now
  if (!told) { told = true; mutate('lacks', (l) => (l || []).filter((x) => !x.ts)); }
  const t = Date.now(), a = addDays(monday(t), -7), b = addDays(a, 63), [y0, y1] = span();
  await some(part('ag-near', 5 * MIN, async () => ({ a, b, l: await loket('ag-near')(() => K.lessons(a, addDays(b, -1))) })), ok(myExams()), part('ag-bb', 3 * MIN, () => U.calendar(Math.min(y0, a), y1)), part('ev', 5 * MIN, P.events));
  lacks();
  ok(part('kurt:mine', 10 * MIN, () => within('kurt')(bookings))).then(redo); // KURT is slower to let you in, so nothing waits for it
  if (kept('sport:mijn')) ok(part('sport:mijn', 6 * HOUR, () => within('sport')(sportMine))).then(redo);
  setTimeout(async () => {
    const cal = kept('ag-bb') || [], pks = [...new Set(cal.filter((x) => x.kind === 'deadline' && x.start > t - 7 * DAY).map((x) => x.pk))].slice(0, 12);
    await Promise.all([ok(part('ag-all', 6 * HOUR, () => loket('ag-all')(() => K.lessons(y0, y1)))), ...pks.map((pk) => ok(grades(pk, 10 * MIN)))]);
    mutate('agenda', compose);
  }, 0);
  return compose();
}
/** puts the agenda together again from what is here */
export const redo = () => { if (peek('agenda') || kept('agenda')) mutate('agenda', compose); };
export async function addItem(x) {
  const r = x.id ? await U.editItem(x.id, x) : await U.addItem(x), l = (kept('ag-bb') || []).filter((y) => y.id !== x.id), id = (r && r.id) || x.id;
  disk.set('ag-bb', { v: [...l, { id, kind: 'eigen', form: 'Eigen item', title: x.title, note: x.note, start: x.start, end: x.end, pk: '', place: '' }], ts: Date.now() }); return { id };
}
export async function delItem(id) { await U.delItem(id); disk.set('ag-bb', { v: (kept('ag-bb') || []).filter((x) => x.id !== id), ts: Date.now() }); redo(); }

/* ---- KU Loket */
/** after a visit to a screen of KU Loket itself: what was kept may be out of date */
export const renewLoket = () => ['ex', 'ex-end', 'ag-near', 'ag-all'].forEach((k) => { const d = disk.get(k); if (d) disk.set(k, { v: d.v, ts: 0 }); });
export const isp = async () => { const v = await loket('isp')(K.isp); setTimeout(() => mutate('courses', (l) => (l ? dress(l) : l)), 100); return v; };
export const series = () => within('loket', true)(K.series);
export const seriesTimes = (ids) => within('loket', true)(() => K.seriesTimes(ids));
export const saveSeries = (l) => within('loket', true)(() => K.saveSeries(l));
export const ispCourses = () => within('loket', true)(Y.courses);
export const findCourse = (r, code) => within('loket', true)(() => Y.findCourse(r, code));
export const saveCourses = (r, x) => within('loket', true)(() => Y.saveCourses(r, x));
export const handIn = () => within('loket', true)(Y.handIn);
export const submitIsp = (r, ask) => within('loket', true)(() => Y.submitIsp(r, ask));
export const ispTalk = () => within('loket', true)(Y.ispTalk);
export const ispSay = (r, text) => within('loket', true)(() => Y.ispSay(r, text));
export const examDays = (k) => within('loket', true)(() => K.examDays(k));
export const chooseExam = (k) => within('loket', true)(() => K.chooseExam(k));
export const leaveExam = (k) => within('loket', true)(() => K.leaveExam(k));
export const study = () => within('loket', true)(K.study);
export const room = (id) => part('rm2:' + id, 7 * DAY, () => within('loket', true)(() => K.room(id)));

/* ---- one course */
const late = new Map(); // pages of a course that arrived, put in the tree together
function place(pk, v) {
  const m = late.get(pk) || new Map(); m.set(v.id, v); if (late.has(pk)) return; late.set(pk, m);
  setTimeout(() => { late.delete(pk); const f = (x) => (m.has(x.id) ? { ...x, lazy: undefined, ...m.get(x.id) } : x.kids ? { ...x, kids: x.kids.map(f) } : x); mutate('cont:' + pk, (l) => (l || []).map(f)); }, 350);
}
export async function contents(pk) { const l = await U.tree(pk, peek('cont:' + pk) || kept('cont:' + pk)); setTimeout(() => U.fill(pk, l, (v) => place(pk, v)), 30); return l; }
/** reads one page at once, when someone opens it before its turn */
export const page = async (pk, x) => { const v = await U.page(pk, x); place(pk, v); return v; };
export const task = async (pk, id) => U.task(pk, id, await meId());
export const assignment = (pk, id, col) => HI.assignment(pk, id, col);
/** hands in; your list of deadlines and grades follows by itself */
export async function submitTask(pk, s, x, step) { const r = await HI.handIn(pk, s, x, step); grades(pk).then((l) => { mutate('gr:' + pk, l); redo(); }, () => {}); return r; }
export async function complete(pk, id, on) { await U.complete(pk, id, await meId(), on); }
export const counts = (pk) => U.counts(pk);
export const announcements = async (pk) => { ok(staffOf(pk)); return U.announcements(pk); };
export async function readAnnouncement(pk, id) { const e = (kept('ev') || []).find((x) => x.aid === id && !x.read); await Promise.all([U.readAnnouncement(pk, id), e ? ok(markRead([e.id])) : null]); }
export const discussions = async (pk) => U.discussions(pk, await meId(), await ok(staffOf(pk)));
const topic = (pk, id) => (peek('disc:' + pk) || kept('disc:' + pk) || []).find((d) => d.id === id);
export const readDiscussion = async (pk, id, was) => { const d = was || topic(pk, id); if (d) await U.readTopic(pk, d); };
const self = async () => { const u = await bbMe(); return { id: u.id, name: u.name }; };
export const post = async (pk, id, t) => U.post(pk, topic(pk, id), await self(), toHtml(t));
export const reply = async (pk, id, m, t) => U.reply(pk, topic(pk, id).fid, m.id, await self(), toHtml(t));
export const startTopic = async (pk, title, t) => U.startTopic(pk, title, await self(), toHtml(t));
export const canStart = (pk) => part('can:' + pk, DAY, () => U.canStart(pk));
export const grades = async (pk, ttl = 0) => part('gr:' + pk, ttl, async () => U.grades(pk, await meId()));
export const feedback = async (pk, col) => U.feedback(pk, col, await meId());
/** unread messages in all your open courses and communities together; a course that doesn't answer counts for nothing */
export async function unread() {
  const l = (await courses()).filter((c) => c.open), n = await Promise.all(l.map((c) => few(() => U.unread(c.pk)).catch((e) => { if (e.auth) throw e; return null; })));
  if (l.length && n.every((x) => x === null)) throw new NetError('geen antwoord');
  return n.reduce((s, x) => s + (x || 0), 0);
}
export const conversations = async (pk) => U.conversations(pk, await meId());
export const conversation = async (pk, id) => U.conversation(pk, id, await meId());
export const mailRules = (pk) => part('cr:' + pk, DAY, () => U.mailRules(pk));
/** a message counts as sent when Blackboard shows it back */
export async function send(pk, to, t, id) {
  const html = toHtml(t);
  if (!id) return U.newConversation(pk, to.map((p) => p.id), html);
  const n = (await conversation(pk, id)).length; const r = await U.say(pk, id, html), l = await ok(conversation(pk, id));
  if (l && l.length <= n) throw new NetError('niet bevestigd', { nl: 'Toledo bevestigde je antwoord niet. Kijk het na in de originele Toledo voor je het opnieuw stuurt.' });
  return r;
}
export const groups = async (pk) => U.groups(pk, await meId()), joinGroup = async (pk, g) => U.joinGroup(pk, g, await meId());
export const people = async (pk) => { const [l, s] = await Promise.all([U.people(pk), ok(staffOf(pk))]), m = new Map((s || []).map((x) => [x.id, x])); U.learn(l); const id = await meId(); return l.map((p) => ({ ...p, email: p.email || (m.get(p.id) || {}).email || '', me: p.id === id })); };
export const sessions = (pk) => U.sessions(pk);
export const attendance = async (pk) => U.attendance(pk, await meId());
export const tools = (pk) => U.tools(pk);

/* ---- search, enrolling, your choices */
/** a hit opens on the page of the course where it sits; only what has no such page opens as Toledo gives it */
export async function search(q, o) { const C = inCourses(); return (await within('zoeken', true)(() => X.search(q, o))).map(({ at, file, ...h }) => { const c = C.pk[h.pk], p = at ? toPath(at) : null; return { ...h, course: (c && c.title) || P.cleanTitle(h.course), color: c ? c.color : 0, p: p && p !== '/' ? p : '', url: p && p !== '/' ? '' : at || file }; }); }
const enrolling = within('inschrijven', true);
export const enrollable = (q, o) => enrolling(() => X.enrollable(q, { year: String(acYear()), ...o }));
export const enrolled = () => enrolling(X.enrolled);
export async function enroll(x) { await enrolling(() => X.enroll(x)); disk.set('enr', { v: kept('enr'), ts: 0 }); mored = false; }
export async function unenroll(x) { await enrolling(() => X.unenroll(x)); disk.set('enr', { v: (kept('enr') || []).filter((c) => c.lu !== x.lu), ts: 0 }); }
const again = (c, k, v) => { const d = disk.get('enr'); if (d) disk.set('enr', { v: d.v.map((x) => (x.eid === c.eid ? { ...x, [k]: v } : x)), ts: d.ts }); };
export async function fav(c, on) { if (!c.eid) throw new NetError('onbekend'); await P.favourite(c.eid, on); again(c, 'fav', on); }
/** Toledo keeps the colour when it can; otherwise this computer does */
export async function color(c, i) { try { if (!c.eid) throw 0; await P.colour(c.eid, i); pref.set('col:' + c.lu, 0); again(c, 'color', i); } catch { pref.set('col:' + c.lu, i); } redo(); }

/** the ECTS sheet of a course: the year of the course itself, or this year */
export const guide = (c) => part(`ects:${c.code}:${c.year || acYear()}`, 14 * DAY, () => sheet(c.code, c.year || acYear()));
export const links = () => part('links', DAY, P.links);
const linkOf = (n) => (kept('links') || {})[n] || '';
/* ---- addresses of the original, for what only the original can do */
const o = (p) => ULTRA + '/ultra/' + p;
export const taskUrl = (pk, x) => o(`courses/${pk}/assessment/${x.id}/overview?courseId=${pk}`);
export const fileUrl = (pk, x) => o(`courses/${pk}/outline/file/${x.id}?tmx=0`);
export const toolUrl = (pk, k) => ({ aanwezigheid: o(`courses/${pk}/outline/attendanceGrade?courseId=${pk}`), tools: o(`courses/${pk}/outline/booksAndTools?courseId=${pk}`) })[k] || o(`courses/${pk}/outline?tmx=0`);
export const originalOf = (pk) => o(`courses/${pk}/outline?tmx=0`);
export const notifUrl = o('stream/notification/settings'), profileUrl = o('profile');
export const logoutUrl = () => linkOf('LOGOUT') || PORTAL + '/portal/Shibboleth.sso/Logout';
