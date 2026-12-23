/* Invented answers of KU Loket for the screens that are used now and then: reporting a defect. */
const ok = (d, status = 200) => ({ status, body: { d } }), many = (results) => ok({ results }), bad = (value) => ({ status: 400, body: { error: { code: 'ZL/001', message: { lang: 'nl', value } } } });
const first = (p) => (/\('([^']*)'/.exec(p) || [])[1] || '';
const B = [['109-01', 'Maria-Theresiacollege', 'Sint-Michielsstraat 6', '3000', 'Leuven', 'X'], ['115-20', 'Agora', 'Edward Van Evenstraat 4', '3000', 'Leuven', 'X'], ['401-01', 'Hermes', 'Stormstraat 2', '1000', 'Brussel', 'X'], ['481-90', 'Parking Celestijnenlaan', 'Celestijnenlaan', '3001', 'Heverlee', '']];
const ROOMS = { '109-01': [['00.03', '00.03 leslokaal', 'Leslokaal', '00.0003'], ['00.14', '00.14 aula', 'Leslokaal', '00.0014'], ['01.SAN1', 'Sanitaire ruimte dames', 'Sanitaire ruimte', '01.SAN1']], '115-20': [['00.E20', '00.E20 Aula Emma Vorlat', 'Leslokaal', '00.0E20'], ['01.GANG', 'Circulatieruimte', 'Circulatieruimte', '01.GANG']] };
const fresh = () => ({ n: 0, told: [], files: [] });
let D = fresh();
export const reset = () => { D = fresh(); };
export const now = () => D;
const shape = ([id, description, street, postalCode, city, hasSpaces]) => ({ id, description, street, houseNr: '', postalCode, city, hasSpaces, searchString: '' });
export const GET = { ZL_PM_MELDING_SRV: {
  notifs: () => ok({ __metadata: { uri: 'https://x/' }, notifNo: '', userId: 'R0000001', userName: 'Lotte Vermeulen', locationId: '', location: '', spaceId: '', space: '', xao: '', shortText: '', longText: '', notifDate: '', totalNumAttach: '', currentState: '', type: '', anonyMous: '', longTextH: '', attachments: { __deferred: { uri: 'https://x/' } } }),
  configs: () => ok({ id: '0', isStudent: 'X', attachType: 'DOCX,XLSX,JPG,PDF,MSG,JPEG' }),
  funcLocations: (p) => { const t = (/substringof\('((?:[^']|'')*)'/.exec(p) || [])[1]; if (t !== undefined) return many(B.filter((b) => b.join(' ').toLowerCase().includes(t.toLowerCase())).map(shape)); const id = first(p), b = B.find((x) => x[0] === id); if (/\/spaces/.test(p)) return many((ROOMS[id] || []).map(([i, description, category, xao]) => ({ id: i, funcLocId: id, description, category, xao }))); return !b ? bad(`Gebouw ${id} bestaat niet.`) : b[4] === 'Brussel' ? bad(`Voor gebouw ${id} kan er geen melding aangemaakt worden.`) : ok(shape(b)); },
} };
export const POST = { ZL_PM_MELDING_SRV: { notifs: (p, f) => { const r = { ...f, notifNo: '00' + (4100200 + ++D.n) }; D.told.push(r); return ok(r, 201); }, attachments: (p, f, h) => { D.files.push(h); return ok({}, 201); } } };
