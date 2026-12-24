/* KU Leuven Sport (usc.kuleuven.cloud). Its schedule and the free hours of the fields are public. Your own sessions and your sportkaart need a
   sign-in there (sw.js). Whatever costs money happens on the site itself. */
import { ask, NetError, SPORT, sportMe, USC } from '../net.js';
import { addDays, fromYmd, hm, now, sod, ymd } from '../ui/util.js';

const get = (p) => ask(SPORT + p), list = (j) => (j && j.data) || (Array.isArray(j) ? j : []), S = (o) => encodeURIComponent(JSON.stringify(o));
export const SITE = USC, FIELDS = [/^padel$/i, /^tennis/i, /^tafeltennis/i, /^beachvolley.*indoor/i, /^beachvolley.*outdoor/i, /^basketbal/i];
const nl = (p) => { const t = ((p && p.translations) || []).find((x) => x.language === 'nl'); return (t && t.description) || (p && p.description) || ''; };
/** "Badminton voor personeel (alle niveaus)" -> Badminton, alle niveaus, staff only */
export function nameOf(full) {
  let s = String(full || '').trim(), level = ''; const m = /\s*\(([^()]*)\)\s*$/.exec(s); if (m) { level = m[1].trim(); s = s.slice(0, m.index).trim(); }
  const staff = /\bvoor personeel\b|\bfor staff\b/i.test(s); return { name: s.replace(/\s*\b(voor personeel|for staff)\b\s*/i, ' ').replace(/\s{2,}/g, ' ').trim(), level: /^alle niveaus$/i.test(level) ? '' : level, staff };
}
/** from and to are the times the way Sport writes them, as they have to go back when you sign up */
const one = (b) => {
  const l = b.linkedProduct || {}, p = b.product || {};
  return { id: b.id, start: Date.parse(b.startDate), end: Date.parse(b.endDate), from: b.startDate, to: b.endDate, pid: b.productId || p.id || 0, lid: b.linkedProductId || l.id || 0, ...nameOf(nl(l)), room: p.description || '', free: b.availableParticipantCount, max: b.maxParticipants, walk: !!(l.noReservationAllowed || p.noReservationAllowed), course: !!(b.courseId || b.course || l.isCourse) };
};
/** every session of the coming two weeks */
export async function sessions() {
  const t = now(), a = t - 2 * 36e5;
  return list(await get(`/bookings/schedule-bookings?startDateMin=${encodeURIComponent(`${ymd(a)}T${hm(a)}`)}&startDateMax=${ymd(addDays(sod(t), 14))}&showCourses=true&showBookingsFull=true`)).map(one).filter((x) => x.start && x.name).sort((x, y) => x.start - y.start || x.name.localeCompare(y.name, 'nl'));
}
/** the fields you can rent: [{tag, name}] */
export const fields = async () => { const l = list(await get('/public/tags?filter=activeState%7C%7C$eq%7C%7C1')); return FIELDS.map((re) => l.find((x) => re.test(String(x.description_nl || x.description_en || '').trim()))).filter(Boolean).map((t) => ({ tag: t.id, name: t.description_nl || t.description_en })); };
/** the hours of one kind of field on a day, with the number of fields that are still free: a slot always says it is available, so bookings on the same field decide */
export async function hoursOf(tag, day) {
  const ids = (((await get('/tags/query/availableActivityTagsAndProductIds?tagIds=' + tag)) || {}).productIdsByTagId || {})[tag] || []; if (!ids.length) return [];
  const slots = list(await get('/products/bookable-slots?s=' + S({ activityProductIds: { $in: ids.map(Number) }, startDate: { $gte: day + 'T00:00:00' }, endDate: { $lte: day + 'T23:59:59' } }))).filter((x) => x.startDate); if (!slots.length) return [];
  const uniq = (k) => [...new Set(slots.map((x) => x[k]))], a = fromYmd(day), price = {};
  const [books] = await Promise.all([get('/bookings?s=' + S({ productId: { $in: uniq('bookableProductId') }, startDate: { $gte: new Date(a).toISOString() }, endDate: { $lte: new Date(addDays(a, 1) - 1).toISOString() } })).then(list), get('/products?s=' + S({ id: { $in: uniq('linkedProductId') } })).then((p) => list(p).forEach((x) => { price[x.id] = x.category1Price ?? x.price; }), () => {})]);
  const busy = (x) => books.some((b) => b.productId === x.bookableProductId && b.status !== 2 && Date.parse(b.startDate) < Date.parse(x.endDate) && Date.parse(b.endDate) > Date.parse(x.startDate)), by = {};
  slots.forEach((x) => { const s = Date.parse(x.startDate), o = (by[s] = by[s] || { start: s, end: Date.parse(x.endDate) + 6e4, n: 0, price: price[x.linkedProductId] }); if (x.isAvailable !== false && !busy(x)) o.n++; });
  return Object.values(by).sort((x, y) => x.start - y.start);
}

/* ---- what is yours */
const soft = (p, d) => p.catch((e) => { if (e.auth) throw e; return d; }), IN = 1; // 1: you are in, any other number: asked, refused or cancelled
const parts = async (me, more) => list(await get(`/participations?s=${S({ $or: [{ memberId: me }, { invitedMemberId: me }], ...more })}&sort=id,DESC&limit=100`)).filter((x) => x.status === undefined || Number(x.status) === IN);
/** your sportkaart and what comes with it: [{name, until}] */
const cards = async (me) => list(await get(`/subscribers?s=${S({ memberId: me })}&join=subscription&join=subscription.translations`)).map((x) => {
  const s = x.subscription || {}; return { name: nl(s) || 'Abonnement', until: Date.parse(x.endDate || x.dateEnd || x.validUntil || x.expirationDate || s.endDate || '') || 0, off: !!(x.isCancelled || x.cancelled || x.cancelledAt) };
}).filter((x) => !x.off && (!x.until || x.until > now())).map(({ name, until }) => ({ name, until }));
/** {l: the sessions you are in that are not over yet, with p to get out again; cards: null when Sport didn't say} */
export async function mine() {
  const me = await sportMe(), [ps, c, all] = await Promise.all([parts(me), soft(cards(me), null), sessions()]), by = new Map(all.map((x) => [x.id, x]));
  // a field you rented, or a session further away than the schedule goes, is asked by its number
  const far = [...new Set(ps.map((p) => p.bookingId).filter((i) => i && !by.has(i)))].slice(0, 40);
  if (far.length) (await soft(get(`/bookings?s=${S({ id: { $in: far } })}&join=product&join=linkedProduct&join=linkedProduct.translations`).then(list), [])).map(one).forEach((x) => { if (x.start) by.set(x.id, { ...x, name: x.name || 'Reservatie' }); });
  const seen = new Set();
  return { cards: c, l: ps.flatMap((p) => { const x = by.get(p.bookingId); if (!x || x.end <= now() || seen.has(x.id)) return []; seen.add(x.id); return [{ id: x.id, p: p.id, start: x.start, end: x.end, name: x.name, level: x.level, room: x.room }]; }).sort((a, b) => a.start - b.start) };
}
/** signs you up, and only says so when Sport has you on its list */
export async function enrol(x) {
  const me = await sportMe(), at = { startDate: x.from, endDate: x.to, bookableProductId: x.pid, bookableLinkedProductId: x.lid, bookingId: x.id };
  if (!(await parts(me, { bookingId: { $in: [x.id] } })).length) await ask(SPORT + '/participations', { method: 'POST', json: { memberId: me, bookingId: x.id, primaryPurchaseMessage: null, secondaryPurchaseMessage: null, params: { ...at, invitedMemberEmails: [], invitedGuests: [], invitedOthers: [], familyMembersInvited: [], bookerAssisting: true, primaryPurchaseMessage: null, secondaryPurchaseMessage: null, clickedOnBook: true }, dateOfRegistration: null } }).catch(told);
  if (!(await parts(me, { bookingId: { $in: [x.id] } })).length) throw new NetError('niet bevestigd', { at: 'sport', nl: 'KU Leuven Sport bevestigt je inschrijving niet. Kijk op de site zelf of je erbij staat.' });
}
export const quit = async (x) => { await ask(`${SPORT}/participations/${x.p}`, { method: 'DELETE', json: { sendCancelationEmail: true } }).catch(told); };
/** when Sport refuses, it says why */
const told = (e) => { if (e.why && !e.auth) e.nl = `KU Leuven Sport zegt: ${e.why}`; throw e; };

export const activityUrl = (t) => `${SITE}/bookings/activities?selectedDate=${ymd(t)}`, rentUrl = (tag) => `${SITE}/bookings/rent?tags=${tag}`;
