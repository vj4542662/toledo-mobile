/* Your own data at KU Loket against pretend answers (data/pretend-loket.js): what is shown, and that a change sends back what you did not touch */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { now as kept, odata, reset } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
let sent = []; const deaf = new Set(); // deaf: services that say "fine" and do nothing
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), f = body && JSON.parse(body), svc = p.split('/')[0]; if (method === 'POST') sent.push([headers['X-HTTP-Method'] || 'POST', p.split('?')[0], f]);
  if (method === 'POST' && deaf.has(svc)) return json(null, 204);
  const r = odata(method, p, headers, f); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const { setClock } = await import('../src/ui/util.js'); setClock(() => new Date(2026, 8, 29, 12).getTime());
const N = await import('../src/net.js'), M = await import('../src/data/mine.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); sent = []; deaf.clear(); });

test('enrolments: per year, with the choices and the dates', async () => {
  const { years, intro } = await M.enrolments(), p = years[0].list[0];
  assert.deepEqual([years.length, years[0].t, p.t, p.opts], [1, 'Academiejaar 2026 - 2027', 'Bachelor in de handelswetenschappen (Brussel)', ['Afstudeerrichting: Marketing']]);
  assert.equal(p.from, new Date(2026, 8, 21).getTime()); assert.match(intro, /^<strong>/);
});
test('privacy: only the questions KU Loket asks, and saving keeps the other answers', async () => {
  const [x] = await M.privacy(); assert.deepEqual(x.list.map((q) => [q.k, q.v]), [['stud_restaurant', 'X'], ['second_educ', '-'], ['stud_assoc_welc', 'X'], ['stud_assoc_photo', '']]); assert.match(x.intro, /studentenbestand/);
  await M.savePrivacy(x.at, { stud_assoc_photo: '-' }); const [how, p, f] = sent[0];
  assert.deepEqual([how, p], ['MERGE', "ZC_INSCH_STUDENT_SRV/PrivacySet(username='0',institution='50000050',toepassing='STU')"]); assert.deepEqual([f.stud_restaurant, f.second_educ, f.stud_assoc_photo, f.institution, f.__metadata], ['X', '-', '-', '50000050', undefined]);
  deaf.add('ZC_INSCH_STUDENT_SRV'); await assert.rejects(M.savePrivacy(x.at, { stud_restaurant: '-' }), (e) => /niet overgenomen/.test(e.nl));
});
test('the calendar link, and a new one', async () => { const a = await M.feed(); assert.match(a.url, /^https:.*a1\.ics$/); const b = await M.newFeed(a.id); assert.match(b.url, /a2\.ics$/); assert.deepEqual(sent[0], ['MERGE', "ZC_EP_ICAL_SRV/StudentSet('00000001')", { Studentid: '00000001' }]); });
test('money: what is still to pay, per year, and what a year is made of', async () => {
  const m = await M.money(), [s] = m.at; assert.deepEqual([s.left, s.to, s.years.map((y) => [y.y, y.sum, y.left]), s.moves.map((v) => v.sum)], [412.3, 'BE68 5390 0754 7034', [['2026', 1181.4, 412.3], ['2025', 288.7, 0]], [769.1, 288.7]]); assert.equal(m.bad, null);
  const y = await M.moneyYear(s.years[0]); assert.deepEqual([y.costs.map((c) => [c.t, c.sum, c.left]), y.progs.length, y.list[0].sp], [[['Studiegelden', 1141.4, 412.3], ['Sportkaart', 40, 0]], 1, 8]);
});
test('a reminder or a blocked account is said in words', async () => { kept().fin.Wanbetalerstatus = '3'; assert.match((await M.money()).bad.t, /geblokkeerd/); kept().fin.Wanbetalerstatus = '0'; assert.equal((await M.money()).bad, null); });
test('an account number: right or wrong, and saved without spaces', async () => {
  for (const [v, ok] of [['BE68 5390 0754 7034', true], ['be68539007547034', true], ['BE68 5390 0754 7035', false], ['BE68 5390 0754 703', false], ['NL91 ABNA 0417 1643 00', true], ['12345', false], ['', false]]) assert.equal(M.iban(v), ok, v);
  assert.equal(M.groups('BE68539007547034'), 'BE68 5390 0754 7034'); const m = await M.saveMoney('00000001', { acc: 'be71 0961 2345 6769' }); assert.equal(m.acc, 'BE71096123456769'); assert.deepEqual(sent[0][2], { ReknrIns: 'BE71096123456769' });
});
test('contact details: what is there, and which parts KU Loket shows', async () => {
  const [x] = await M.details(); assert.deepEqual([x.form.gsm, x.form.now.street, x.form.now.box, x.home.city, x.form.abroad.land, x.me.name], ['0470 00 00 02', 'Naamsestraat', '0201', 'Gent', '', 'Lotte Vermeulen']); assert.equal(x.me.born, new Date(2006, 2, 14).getTime()); assert.equal(x.show.face, true); assert.deepEqual(x.mails, ['lotte.vermeulen@student.kuleuven.be', 'lotte@voorbeeld.be']);
});
test('a change of an address sends everything back, with only that address different', async () => {
  const [x] = await M.details(), was = structuredClone(kept().person); await M.saveDetails(x.at, { gsm: '0470 11 11 11', now: { land: 'BE', landName: 'België', zip: '3001', city: 'Heverlee', state: '02', street: 'Naamsevest', nr: '5', box: '', tel: '' } });
  const [, p, f] = sent[0]; assert.equal(p, "ZC_MI_ADRES_SRV/PersonalInfoSet(toepassing='STU',instelling='50000050')"); assert.deepEqual([f.toepassing, f.instelling, f.gsm, f.callName, f.icePersRelation], ['STU', '50000050', '0470 11 11 11', 'Lotte', 'Mama']);
  assert.deepEqual([f.currentAddress.street1, f.currentAddress.postalCode, f.currentAddress.box, f.permanentAddress.street1, f.permanentAddress.__metadata, f.birthDate], ['Naamsevest', '3001', '', 'Voorbeeldstraat', undefined, was.birthDate]);
});
test('a refusal says why, and an old street of two lines is kept', async () => {
  const [x] = await M.details(); await assert.rejects(M.saveDetails(x.at, { gsm: '000' }), (e) => /Het gsm-nummer is niet geldig/.test(e.nl)); Object.assign(kept().person.currentAddress, { street1: 'Blok A', street2: 'Naamsestraat' });
  const [y] = await M.details(); assert.equal(y.form.now.street, 'Blok A, Naamsestraat'); await M.saveDetails(y.at, { now: { ...y.form.now, nr: '50' } }); const f = sent.at(-1)[2].currentAddress; assert.deepEqual([f.street1, f.street2, f.houseNumber], ['Blok A', 'Naamsestraat', '50']);
});
test('towns, streets and states to choose from', async () => {
  assert.deepEqual((await M.towns('hev')).map((t) => [t.zip, t.city, t.of, t.state]), [['3001', 'Heverlee', 'Leuven', '02']]); assert.deepEqual(await M.streets('3000', 'naam'), ['Naamsestraat', 'Naamsevest']); assert.equal((await M.states('US')).length, 2); assert.equal((await M.countries())[0].id, 'BE');
});
