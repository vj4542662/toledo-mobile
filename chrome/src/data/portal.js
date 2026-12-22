/* Toledo's own portal: who you are, your courses, updates and the links of the menu. */
import { ask, NetError, PORTAL } from '../net.js';

const API = PORTAL + '/portal/api/', H = { 'Toledo-Language': 'nl' };
const get = (p) => ask(API + p, { headers: H });
const send = (p, json) => ask(API + p, { method: 'PATCH', json, headers: H });
const str = (v) => String(v == null ? '' : v).trim();
export const cleanTitle = (t) => str(t).replace(/\s*\[[A-Za-z0-9]{4,9}\]/g, '').replace(/\s{2,}/g, ' ').trim();
export const codeOf = (t, lu) => (/\[([A-Za-z0-9]{4,9})\]/.exec(str(t)) || /^ULTRA-[A-Z]-KUL-([A-Za-z0-9]+)-\d{4}$/.exec(str(lu)) || [])[1] || '';
export const pkIn = (u) => (/courses\/(_\d+_\d+)/.exec(u || '') || /course_?id=(_\d+_\d+)/i.exec(u || '') || [])[1] || '';

export const user = async () => { const u = await get('user'); return { id: str(u.userId), given: str(u.givenName), family: str(u.familyName), name: [u.givenName, u.familyName].filter(Boolean).join(' '), lang: str(u.language) }; };
const SEM = { SEMESTER1: 1, SEMESTER2: 2 };
/** 2627 is the year 2026-2027 */
const year = (v) => { const s = str(v); return /^\d{4}$/.test(s) && s !== '0' ? (Number(s.slice(2)) === (Number(s.slice(0, 2)) + 1) % 100 ? '20' + s.slice(0, 2) : s) : ''; };
export async function courses() {
  const l = await get('enrollments');
  return (Array.isArray(l) ? l : []).map((e) => ({ eid: str(e.id), lu: str(e.learningUnitId), title: cleanTitle(e.title) || 'Zonder naam', code: codeOf(e.title, e.learningUnitId), color: Number(e.color) || 0, fav: !!e.favorite, sem: SEM[e.semester] || 0, year: year(e.academicYear), kind: e.type === 'course' || e.type === 'bcourse' ? 'vak' : 'community', open: e.available !== false, official: !!e.official, role: str(e.role) === 'Learner' ? 'Student' : str(e.role), link: str(e.link) }));
}
export async function about(lu) {
  const d = await get(`enrollments/${encodeURIComponent(lu)}/nl`);
  return { ects: /^https?:/.test(str(d && d.ectsLink)) ? d.ectsLink : '', text: str(d && d.description), staff: ((d && d.instructors) || []).map((i) => ({ name: [i.firstName, i.lastName].filter(Boolean).join(' '), role: 'Lesgever', email: '' })).filter((s) => s.name) };
}
const KIND = { announcement: 'announcement', content: 'content', gradebook: 'gradebook', due: 'due', course: 'course' };
export async function events() {
  const l = await get('events');
  return (Array.isArray(l) ? l : []).filter((e) => !e.dismissed).map((e) => {
    const url = str(e.url), vs = e.type === 'advalvas';
    return { id: str(e.id), type: str(e.type), sub: str(e.subType), kind: vs ? 'advalvas' : KIND[e.subType] || 'other', title: str(e.title), date: Number(e.date) || Date.parse(e.date) || 0, read: !!(e.read || e.seen), lu: str(e.sourceId), pk: pkIn(url), source: vs ? 'Ad Valvas' : cleanTitle(e.source), color: Number(e.color) || 0, cid: (/contentId=(_\d+_\d+)/i.exec(url) || [])[1] || '', aid: (/announcementId=(_\d+_\d+)/i.exec(url) || [])[1] || '', vid: vs ? (/messages\/(\d+)/.exec(url) || [])[1] || '' : '', url };
  }).sort((a, b) => b.date - a.date);
}
export async function markRead(list) { for (let i = 0; i < list.length; i += 150) await send('batch/events', list.slice(i, i + 150).map((e) => ({ id: e.id, type: e.type, subType: e.sub, read: true }))); }
export const unreadMail = async () => { const j = await get('emails/unread'); return Number(j && j.value) || 0; };
/** the menu links Toledo gives this student: { label: url } */
export async function links() { const o = {}; ((await get('links')) || []).forEach((g) => (g.links || []).forEach((x) => { if (/^https?:/.test(str(x.url))) o[str(x.label)] = x.url; })); return o; }
/** short notices of Toledo itself, such as planned maintenance */
export async function info() { const l = await get('info?language=nl'); return (Array.isArray(l) ? l : []).map((x) => ({ id: str(x.id || x.title), title: str(x.title || x.subject), text: str(x.text || x.message || x.description || x.body), url: /^https?:/.test(str(x.url)) ? x.url : '' })).filter((x) => x.title || x.text); }
export const favourite = (eid, on) => send('enrollments/' + encodeURIComponent(eid), { favorite: !!on });
/** a colour is only kept when Toledo gives it back; otherwise it stays on this computer */
export async function colour(eid, i) { await send('enrollments/' + encodeURIComponent(eid), { color: i }); const c = (await courses()).find((x) => x.eid === eid); if (!c || c.color !== i) throw new NetError('niet bewaard'); }
