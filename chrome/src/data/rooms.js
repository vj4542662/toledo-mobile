/* Rooms of KU Leuven: look for one, and see when it is free. KU Loket knows no list of taken hours, only "which rooms are free from .. to ..",
   so the day of a building is asked per half hour, and only the numbers of the rooms come back. */
import { fold, pad, words } from '../ui/util.js';
import { get, list, put, rows, str } from './loket.js';

const S = 'ZL_RE_LOK_BEZ_SRV', DMY = (d) => d.split('-').reverse().join('/'), HMS = (m) => `${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
export const FROM = 480, TO = 1320, STEP = 30;
/** the lists KU Loket has to choose from. A place is one of six kinds; the kind is also the name of its filter */
const PLACES = [['campusId', 'CampusSet', 'campus', 'Campus'], ['buildingId', 'BuildingSet', 'building', 'Gebouw'], ['city', 'CitySet', 'city', 'Stad'], ['subCampusId', 'SubCampusSet', 'subCampus', 'Deel van een campus'], ['street', 'StreetSet', 'street', 'Straat'], ['provinceId', 'ProvinceSet', 'province', 'Provincie']];
export async function options() {
  const [places, types, kit] = await Promise.all([Promise.all(PLACES.map(([k, set, name, kind]) => get(S, set).then((v) => rows(v).map((x) => ({ k, id: str(x[k]), t: str(x[name]), kind }))))), get(S, 'RoomTypeSet').then(rows), get(S, 'EquipmGroupSet?$expand=EquipmentRoomSet').then(rows)]);
  return { places: places.flat().filter((x) => x.id && x.t), types: types.map((x) => ({ id: str(x.id), t: str(x.value) })), kit: kit.flatMap((g) => list(g.EquipmentRoomSet).map((x) => ({ t: str(x.description), g: str(g.group), n: x.showQuantity === true }))) };
}
const any = (l) => (l.length > 1 ? `(${l.join(' or ')})` : l[0]), eq = (k, v) => `${k} eq '${str(v).replace(/'/g, "''")}'`;
/** the word that KU Loket can look for: it knows names and the letters of a building, but no number of a room and not two words at once */
export const asks = (text) => { const w = String(text || '').trim().split(/\s+/).filter(Boolean); return w.length < 2 ? w[0] || '' : w.filter((x) => /[a-z]{2}/i.test(x)).sort((a, b) => b.length - a.length)[0] || w[0]; };
/** what is still missing before KU Loket wants to look. q: { text, places: [{k, id}], types: [], kit: [{t, n}], some, min, max, days: [[a, b]], from, to, weeks } */
export function lacks(q) {
  const where = !!(q.text.trim() || q.places.length), more = !!(q.types.length || q.kit.length || q.min || q.max);
  if (q.min && q.max && +q.min > +q.max) return 'Het hoogste aantal plaatsen is kleiner dan het laagste.';
  if (q.days.length && q.to <= q.from) return 'Het einduur moet na het beginuur komen.';
  if (q.days.length) return where || more ? '' : 'Kies nog een plaats, een soort ruimte of een aantal mensen.';
  return where ? '' : more ? 'Kies ook een plaats of een moment.' : 'none';
}
export function filterOf(q) {
  const by = {}; q.places.forEach((p) => { (by[p.k] = by[p.k] || []).push(eq(p.k, p.id)); });
  const f = [q.text.trim() ? eq('generalSearch', asks(q.text)) : '', ...Object.values(by).map(any), q.types.length ? any(q.types.map((t) => eq('roomType', t))) : '', q.min ? eq('minCapacity', +q.min) : '', q.max ? eq('maxCapacity', +q.max) : ''];
  if (q.kit.length) f.push(any(q.kit.map((x) => eq('equipment', x.t + (x.n > 1 ? `(${x.n})` : '')))), `switch eq ${!!q.some}`); // true: one of them is enough
  if (q.days.length) f.push(any(q.days.map(([a, b]) => eq('available', DMY(a) + (b && b !== a ? ' - ' + DMY(b) : '')))), eq('from', HMS(q.from)), eq('to', HMS(q.to)), q.weeks > 1 ? eq('noWeeks', q.weeks) : '');
  return f.filter(Boolean).join(' and ');
}
/** "MTC1 00.03 leslokaal" is a number and a name; a name that only repeats the kind says nothing */
export function split(name, type) {
  const m = /^(\S+\s+\S*\d\S*)\s*(.*)$/.exec(str(name)), n = m ? m[2].replace(/^[-–\s]+/, '') : '';
  return m ? { code: m[1], name: fold(n) === fold(type) || /^leslokaal$/i.test(n) ? '' : n.replace(/^[a-z]/, (c) => c.toUpperCase()) } : { code: str(name), name: '' };
}
export async function find(q) {
  const l = rows(await get(S, `RoomSelectionSet?$filter=${encodeURIComponent(filterOf(q))}&$expand=EquipmentRoomSet`)).filter((x) => str(x.roomId)), w = words(q.text);
  return l.map((x) => ({ id: str(x.roomId), ...split(x.room, x.roomType), b: str(x.buildingId), building: str(x.building), city: str(x.city), seats: parseInt(str(x.capacity), 10) || 0, type: str(x.roomType), kit: list(x.EquipmentRoomSet).map((e) => str(e.description)).filter(Boolean) }))
    .filter((x) => w.length < 2 || w.every((k) => fold(`${x.code} ${x.name} ${x.building} ${x.city}`).includes(k)));
}
/** which rooms of a building are free, per half hour: [[minute, [room, room]]] */
export async function dayOf(building, day) {
  const at = Array.from({ length: (TO - FROM) / STEP }, (_, i) => FROM + i * STEP), out = [];
  const next = async () => { while (at.length) { const m = at.shift(), f = [eq('buildingId', building), eq('available', DMY(day)), eq('from', HMS(m)), eq('to', HMS(m + STEP))].join(' and '); out.push([m, rows(await get(S, `RoomSelectionSet?$filter=${encodeURIComponent(f)}&$select=roomId`)).map((x) => str(x.roomId))]); } };
  await Promise.all(Array.from({ length: 6 }, next));
  return out.sort((a, b) => a[0] - b[0]);
}
/** the hours of one room out of that day, in the shape of the hour bar */
export const hoursOf = (d, id) => ({ step: STEP, l: d.map(([m, ids]) => ({ m, free: ids.includes(id) })) });
/** the free stretches: [[from, to]] in minutes */
export const gaps = (s) => s.l.filter((x) => x.free).reduce((o, x) => { const p = o[o.length - 1]; if (p && p[1] === x.m) p[1] = x.m + s.step; else o.push([x.m, x.m + s.step]); return o; }, []);
/** the page of KU Loket that says what is planned in these rooms. It only makes an address, nothing is booked */
export async function planned(ids, a, b) {
  const r = await put(S, 'POST', 'ReservationSet', { availableStart: DMY(a), availableEnd: DMY(b || a), url: '', RoomSet: ids.map((roomId) => ({ roomId })) }), u = str(r && r.url);
  if (!/^https:\/\/([\w-]+\.)*kuleuven\.be[/:]/i.test(u)) throw new Error('KU Loket gaf geen overzicht terug.'); return u;
}
