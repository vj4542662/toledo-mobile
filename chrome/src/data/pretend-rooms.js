/* Invented rooms, for the demo, the tests and the pretend Toledo: enough to look for one and to see when it is free. */
const many = (results) => ({ status: 200, body: { d: { results } } });
const B = [['109-01', 'Maria-Theresiacollege', 'Leuven', 'Sint-Michielsstraat'], ['115-20', 'Agora', 'Leuven', 'Edward Van Evenstraat'], ['401-01', 'Hermes', 'Brussel', 'Stormstraat']];
const KIT = [['43300001', 'Vaste beamer', 'Audiovisueel', true], ['43300044', 'Krijtbord', 'Audiovisueel', true], ['43300045', 'Stiftbord', 'Audiovisueel', true], ['51895504', 'Lesopname-infrastructuur', 'Audiovisueel', false], ['50430752', 'Studenten pc´s', 'Audiovisueel', true], ['43300060', 'Stopcontacten', 'Faciliteiten', true], ['43300070', 'Rolstoeltoegankelijk', 'Faciliteiten toegankelijkheid', false]];
const TYPE = { L: ['43300000', 'Leslokaal'], V: ['43300006', 'Vergaderlokaal'], C: ['43300003', 'Computerruimte'], S: ['43300009', 'Collaboratieve ruimte'] };
const R = [['50074887', 'MTC1 00.03 leslokaal', 0, 56, 'L', '1 Vaste beamer|2 Krijtbord|6 Stopcontacten|Rolstoeltoegankelijk'], ['50074888', 'MTC1 00.07 leslokaal', 0, 24, 'L', '1 Krijtbord'], ['50074889', 'MTC1 00.14 aula', 0, 240, 'L', '2 Vaste beamer|2 Krijtbord|Lesopname-infrastructuur|Rolstoeltoegankelijk'], ['50074890', 'MTC1 01.20 vergaderlokaal', 0, 12, 'V', '1 Stiftbord'],
  ['50080001', 'AGOR 00.E20 Aula Emma Vorlat', 1, 120, 'L', '1 Vaste beamer|1 Stiftbord|Lesopname-infrastructuur|60 Stopcontacten|Rolstoeltoegankelijk'], ['50080002', 'AGOR 01.12 groepsruimte', 1, 8, 'S', '1 Stiftbord|8 Stopcontacten'], ['50090001', 'HBS 02.21 leslokaal', 2, 48, 'L', '1 Vaste beamer|1 Stiftbord|Rolstoeltoegankelijk'], ['50090002', 'HBS 03.05 pc-klas', 2, 30, 'C', '30 Studenten pc´s|1 Vaste beamer']];
/** taken hours, the same for every day but shifted a little: [from, to] in minutes */
const busy = (id, d) => { const n = (+id + +d) % 5; return [...(+id % 3 ? [[540 + n * 30, 660 + n * 30]] : []), [840 - n * 30, 960]]; };
const vals = (p, k) => [...p.matchAll(new RegExp(`${k} eq '([^']*)'`, 'g'))].map((m) => m[1]), min = (t) => +t.slice(0, 2) * 60 + +t.slice(2, 4);
function found(p) {
  const one = (k) => vals(p, k)[0], text = (one('generalSearch') || '').toLowerCase(), days = vals(p, 'available'), from = one('from'), to = one('to'), kit = vals(p, 'equipment').map((k) => /^(.*?)(?:\((\d+)\))?$/.exec(k)), some = /switch eq true/.test(p), has = (k, v) => !vals(p, k).length || vals(p, k).includes(v);
  if (days.length && (!from || !to)) return null;
  return R.filter(([id, name, b, seats, t, k]) => {
    const l = k.split('|').map((x) => /^(?:(\d+) )?(.*)$/.exec(x)), got = kit.map(([, n, c]) => l.some((x) => x[2] === n && (+x[1] || 1) >= (+c || 1)));
    return (!text || (!/\s/.test(text) && `${name} ${B[b][1]}`.toLowerCase().includes(text))) && has('buildingId', B[b][0]) && has('city', B[b][2]) && has('street', B[b][3]) && has('campusId', b === 2 ? '51921229' : '50074651') && has('roomType', TYPE[t][0]) && seats >= +(one('minCapacity') || 0) && seats <= +(one('maxCapacity') || 1e4)
      && (!got.length || (some ? got.some(Boolean) : got.every(Boolean))) && days.every((d) => busy(id, d.slice(0, 2)).every(([a, z]) => min(to) <= a || min(from) >= z));
  });
}
const later = { __deferred: { uri: 'https://x/' } };
const show = ([roomId, room, b, seats, t, k]) => ({ __metadata: { uri: 'https://x/' }, roomId, room, url: 'https://kuleuven.be/kuloket/zr_1011-display&/room/' + roomId, buildingId: B[b][0], building: B[b][1], city: B[b][2], capacity: '   ' + seats, roomTypeId: TYPE[t][0], roomType: TYPE[t][1], EquipmentRoomSet: { results: k.split('|').map((description, i) => ({ id: `${i}-${roomId}`, roomId, description, quantity: '' })) } });
export const GET = {
  CampusSet: () => many([{ campusId: '50074651', campus: 'KU Leuven Campus Leuven Binnenstad' }, { campusId: '50074789', campus: 'KU Leuven Campus Arenberg (Heverlee)' }, { campusId: '51921229', campus: 'Odisee/KU Leuven Campus Brussel' }]),
  BuildingSet: () => many(B.map(([buildingId, building]) => ({ buildingId, building }))), CitySet: () => many([{ cityId: 'Brussel', city: 'Brussel' }, { cityId: 'Leuven', city: 'Leuven' }]), StreetSet: () => many(B.map((b) => ({ streetId: b[3], street: b[3] }))),
  SubCampusSet: () => many([{ subCampusId: '50074673', subCampus: 'Naamsestraat' }]), ProvinceSet: () => many([{ provinceId: '51267884', province: 'Vlaams-Brabant' }]), RoomTypeSet: () => many(Object.values(TYPE).map(([id, value]) => ({ id, value }))),
  EquipmGroupSet: () => many([...new Set(KIT.map((k) => k[2]))].map((group) => ({ group, EquipmentRoomSet: { results: KIT.filter((k) => k[2] === group).map(([id, description, groupId, showQuantity]) => ({ id, description, groupId, showQuantity, quantity: '' })) } }))),
  RoomSelectionSet: (p) => { const l = found(p); return l ? many(l.map((r) => (/select=roomId/.test(p) ? { roomId: r[0] } : /expand=/.test(p) ? show(r) : { ...show(r), EquipmentRoomSet: later }))) : { status: 400, body: { error: { code: 'ZL/004', message: { lang: 'nl', value: 'De gevraagde selectie kan niet weergegeven worden.' } } } }; },
};
export const POST = { ReservationSet: (p, f) => ({ status: 201, body: { d: { ...f, url: 'https://webwsp.aps.kuleuven.be/voorbeeld/bezetting?lokalen=' + f.RoomSet.map((r) => r.roomId).join(',') } } }) };
/** the page of one of these rooms, for the demo */
export function card(id) {
  const r = R.find((x) => x[0] === id); if (!r) return null; const [, room, b, seats, t, k] = r, code = room.split(' ').slice(0, 2).join(' '), [g, n] = code.split(' '), [f, l] = n.split('.');
  return { id, code, b: B[b][0], name: '', building: B[b][1], type: TYPE[t][1], aula: /aula/i.test(room), floor: +f ? `Verdieping ${+f}` : 'Gelijkvloers', sign: { b: g, f, r: l }, address: `${B[b][3]} 1, ${b === 2 ? '1000 Brussel' : '3000 Leuven'}`, seats, examSeats: 0, access: /rolstoel/i.test(k) ? 'Rolstoeltoegankelijk' : '', kit: [{ t: 'Uitrusting', l: k.split('|') }], photos: [], plans: [], map: '', people: [], owner: '', route: '' };
}
