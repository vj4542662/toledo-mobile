/* KU Leuven Sport (usc.kuleuven.cloud). Its schedule and the free hours of the fields are public. Booking and paying happen on the site itself. */
import { ask, SPORT } from '../net.js';
import { addDays, fromYmd, hm, now, sod, ymd } from '../ui/util.js';

const get = (p) => ask(SPORT + p), list = (j) => (j && j.data) || (Array.isArray(j) ? j : []), S = (o) => encodeURIComponent(JSON.stringify(o));
export const SITE = 'https://usc.kuleuven.cloud', FIELDS = [/^padel$/i, /^tennis/i, /^tafeltennis/i, /^beachvolley.*indoor/i, /^beachvolley.*outdoor/i, /^basketbal/i];
const nl = (p) => { const t = ((p && p.translations) || []).find((x) => x.language === 'nl'); return (t && t.description) || (p && p.description) || ''; };
/** "Badminton voor personeel (alle niveaus)" -> Badminton, alle niveaus, staff only */
export function nameOf(full) {
  let s = String(full || '').trim(), level = ''; const m = /\s*\(([^()]*)\)\s*$/.exec(s); if (m) { level = m[1].trim(); s = s.slice(0, m.index).trim(); }
  const staff = /\bvoor personeel\b|\bfor staff\b/i.test(s); return { name: s.replace(/\s*\b(voor personeel|for staff)\b\s*/i, ' ').replace(/\s{2,}/g, ' ').trim(), level: /^alle niveaus$/i.test(level) ? '' : level, staff };
}
/** every session of the coming two weeks */
export async function sessions() {
  const t = now(), a = t - 2 * 36e5;
  return list(await get(`/bookings/schedule-bookings?startDateMin=${encodeURIComponent(`${ymd(a)}T${hm(a)}`)}&startDateMax=${ymd(addDays(sod(t), 14))}&showCourses=true&showBookingsFull=true`)).map((b) => {
    const l = b.linkedProduct || {}, p = b.product || {};
    return { id: b.id, start: Date.parse(b.startDate), end: Date.parse(b.endDate), ...nameOf(nl(l)), room: p.description || '', free: b.availableParticipantCount, max: b.maxParticipants, walk: !!(l.noReservationAllowed || p.noReservationAllowed), course: !!(b.courseId || b.course || l.isCourse) };
  }).filter((x) => x.start && x.name).sort((x, y) => x.start - y.start || x.name.localeCompare(y.name, 'nl'));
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
export const activityUrl = (t) => `${SITE}/bookings/activities?selectedDate=${ymd(t)}`, rentUrl = (tag) => `${SITE}/bookings/rent?tags=${tag}`;
