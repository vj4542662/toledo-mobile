/* Choosing courses, handing in and asking about it, against a pretend KU Loket (test/mock/loket.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loket } from './mock/loket.mjs';

globalThis.__READONLY__ = false;
const state = {}, sent = [], sap = { od: (l) => ({ d: { results: l } }), move: (t) => t };
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])); if (!u.pathname.includes('/odata/')) return new Response('{}', { headers: { 'content-type': 'application/json' } });
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), r = await loket({ m: method, p, headers: h, raw: body, state, sap }); sent.push({ method, p, body });
  return new Response(r.status === 204 ? null : typeof r.body === 'string' ? r.body : JSON.stringify(r.body), { status: r.status, headers: { 'content-type': r.type || 'application/json', ...r.headers } });
};
const T = new Date(2026, 8, 29, 12).getTime(), { flat, setClock } = await import('../src/ui/util.js'); setClock(() => T);
const N = await import('../src/net.js'), Y = await import('../src/data/isp.js'), W = await import('../src/data/ispwords.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
const first = async () => (await Y.courses())[0], at = (x, code) => flat(x.groups).find((c) => c.code === code);

test('the list of courses: groups in groups, rules, and what you may still change', async () => {
  const x = await first(); assert.equal(x.can, true); assert.equal(x.spec, 'Afstudeerrichting marketing'); assert.equal(x.reg.until, new Date(2026, 9, 7).getTime());
  assert.deepEqual(x.groups.map((g) => g.kids.length), [0, 0, 0, 2]); assert.match(x.groups[3].note, /^Kies in totaal .*\nEen keuzevak/);
  const a = at(x, 'HAW21A'); assert.deepEqual([a.sp, a.sem, a.from, a.must, a.on, a.can], [8, 1, 2, true, true, true]); assert.equal(at(x, 'HAW27G').sem, 0); assert.equal(at(x, 'HAW31A').sem, 2); assert.equal(at(x, 'HAW28H').again, true);
  assert.deepEqual([at(x, 'HAW11A').tag, at(x, 'HAW14D').tag, at(x, 'HAW57G').tag].map((t, i) => [t, at(x, ['HAW11A', 'HAW14D', 'HAW57G'][i]).can]), [['Behaald', false], ['Vrijgesteld', false], ['Dit jaar niet aangeboden', false]]);
});
test('a tree with loose ends keeps every course', () => {
  const { groups } = Y.treeOf([{ otype: 'CG', nodeId: '2', parentNodeId: '9', title: 'A &amp; B', description: 'Een<BR>Twee' }, { otype: 'CG', nodeId: '3', parentNodeId: '2', title: 'leeg' }, { otype: 'SM', nodeId: '4', parentNodeId: '77', title: 'Los', bookingStatus: 'booked_disabled_7u', offerPeriod: '000' }, { otype: 'SM', nodeId: '5', parentNodeId: '2', title: 'X', bookingStatus: 'iets_nieuws' }, { otype: 'SH', nodeId: '6', parentNodeId: '2', title: 'Deel', bookingStatus: 'bookable' }]);
  assert.deepEqual(groups.map((g) => [g.t, g.items.length, g.kids.length]), [['A & B', 2, 0], ['Andere vakken', 1, 0]]); assert.equal(groups[0].note, 'Een\nTwee');
  assert.deepEqual([groups[1].items[0].on, groups[1].items[0].can, groups[1].items[0].tag], [true, false, 'Aan een andere instelling']); assert.equal(groups[0].items[0].can, false); assert.equal(groups[0].items[1].part, true);
});
test('you may change only while KU Loket says so', () => {
  const r = { status: 'NI', open: true, off: false }; assert.equal(Y.mayChange(r), true); assert.equal(Y.mayChange({ ...r, open: false }), false); assert.equal(Y.mayChange({ ...r, off: true }), false);
  assert.equal(Y.mayChange({ ...r, status: 'IG' }), false); assert.equal(Y.mayChange({ ...r, status: 'GG' }), false); assert.equal(Y.mayChange({ ...r, status: 'GG', again: true }), true);
});
test('a course from outside: found, not found, too long', async () => {
  const { reg } = await first(), c = await Y.findCourse(reg, ' d0r04a '); assert.deepEqual([c.code, c.sp, c.sem], ['D0R04A', 6, 1]); assert.equal('toY' in c.raw, false);
  await assert.rejects(Y.findCourse(reg, 'ZZZ'), (e) => /geen vak met deze code/.test(e.nl)); const n = sent.length; await assert.rejects(Y.findCourse(reg, 'D0R04A12X'), (e) => /8 tekens/.test(e.nl)); assert.equal(sent.length, n);
});
test('keeping courses: together, only what changed, and looked at afterwards', async () => {
  const x = await first(), add = [await Y.findCourse(x.reg, 'D0R04A')], c = at(x, 'HAW54D'), d = at(x, 'HAW28H');
  const r = await Y.saveCourses(x.reg, { set: [{ id: c.id, code: c.code, on: true }, { id: d.id, code: d.code, on: false }], add }), [a, b, e] = state.batch; assert.equal(state.batch.length, 3);
  assert.deepEqual([a[0], a[1], a[2].bookingStatus, a[2].ectsCode, 'toX' in a[2]], ['PUT', `IndividualStudyProgrammeSet('${c.id}')`, 'booked', 'HAW54D', false]); assert.equal(b[2].bookingStatus, 'bookable'); assert.deepEqual(Object.keys(a[2].__metadata), ['uri', 'type']);
  assert.deepEqual([e[0], e[1], e[2].bookreason, e[2].credits, e[2].offerPeriod, e[2].parentObjectId, e[2].studentId], ['POST', 'IndividualStudyProgrammeSet', 'TOEV', '6', '002', '99999999', '00000001']);
  assert.match(r.remarks[0].text, /^Je mag HAW54D Internationale marketing nog niet opnemen/); assert.equal(r.remarks[0].sev, 'W');
  const y = await first(), own = y.groups.find((g) => g.own); assert.equal(own.t, 'Vakken die je zelf toevoegde'); assert.equal(own.items[0].on, true); assert.equal(at(y, 'HAW28H').on, false); assert.equal(y.remarks.length, 1);
});
test('KU Loket refuses, or quietly leaves something out: you hear it', async () => {
  const x = await first(), c = at(x, 'HAW51A'), set = [{ id: c.id, code: c.code, on: true }]; state.locked = true; await assert.rejects(Y.saveCourses(x.reg, { set, add: [] }), (e) => /nu met deze reeksen bezig|bezig/.test(e.nl) && e.remarks.length > 0); state.locked = false;
  state.stuck = 'HAW51A'; await assert.rejects(Y.saveCourses(x.reg, { set, add: [] }), (e) => /niet bewaard/.test(e.nl)); await assert.rejects(Y.saveCourses(x.reg, { set: [...set, { id: at(x, 'HAW52B').id, code: 'HAW52B', on: true }], add: [] }), (e) => /niet alles bewaard/.test(e.nl)); state.stuck = '';
  assert.equal(at(await first(), 'HAW51A').on, false); assert.equal(at(await first(), 'HAW52B').on, true);
  const n = sent.length; await assert.rejects(Y.saveCourses(x.reg, { set: [{ id: at(x, 'HAW11A').id, code: 'HAW11A', on: true }], add: [] }), (e) => /niet meer wijzigen/.test(e.nl)); assert.equal(sent.slice(n).some((s) => s.method === 'POST'), false);
});
test('KU Loket\'s remarks in plain words', () => {
  const l = W.remarks(encodeURIComponent('53419709 SAVE_Sequentiality ECTS: D0R04A Strategic Management W)|53419709 OPEN_NoClassGroup E)|53419709 SAVE_Iets I)')); assert.deepEqual(l.map((m) => [m.code, m.sev]), [['OPEN_NoClassGroup', 'E'], ['SAVE_Sequentiality', 'W'], ['SAVE_Iets', 'I']]);
  assert.match(l[1].text, /Je mag D0R04A Strategic Management nog niet/); assert.match(l[2].text, /SAVE_Iets/); assert.deepEqual(W.remarks('53419709'), []); assert.deepEqual(W.remarks(undefined), []); assert.deepEqual(W.remarks('%E0%A4%A'), []);
  assert.equal(W.remark('SAVE_Sequentiality').text.includes('{0}'), false); assert.deepEqual(W.refused(null), []);
});
test('handing in: what stands in the way, what you confirm, and one time only', async () => {
  state.missing = true; let [x] = await Y.handIn(); assert.equal(x.can, false); assert.match(x.remarks[0].text, /verplichte lesreeks/); await assert.rejects(Y.submitIsp(x.reg, x.ask), (e) => /iets veranderd/.test(e.nl)); assert.equal(state.submit, undefined); state.missing = false;
  state.first = true; [x] = await Y.handIn(); assert.equal(x.can, true); assert.deepEqual(x.ask, { first: true, seq: true, req: false }); assert.equal(x.list.find((c) => c.code === 'HAW54D').t, 'Internationale marketing'); assert.equal(x.list.find((c) => c.code === 'HAW27G').sem, 0);
  await assert.rejects(Y.submitIsp(x.reg, { ...x.ask, seq: false }), (e) => /iets veranderd/.test(e.nl)); assert.equal(state.submit, undefined);
  state.locked = true; await assert.rejects(Y.submitIsp(x.reg, x.ask), (e) => /nog niet ingediend/.test(e.nl) && /bezig/.test(e.nl)); state.locked = false;
  const n = sent.length; assert.equal(await Y.submitIsp(x.reg, x.ask), 'IG'); assert.equal(sent.slice(n).filter((s) => /SubmitISP/.test(s.p)).length, 1); assert.deepEqual(state.submit, { academicYear: '2026', programmeId: '51016899', studentId: '00000001', sequentiality: 'X', progressReq: '' });
  assert.equal((await first()).can, false); assert.equal((await Y.handIn())[0].can, false);
});
test('asking about your ISP', async () => {
  const [x] = await Y.ispTalk(); assert.equal(x.open, true); assert.equal(x.list.length, 2); assert.equal(new Date(x.list[0].at).getHours(), 20); assert.match(x.url, /^https:/);
  await Y.ispSay(x.reg, 'Mag dit?\nDank u'); assert.deepEqual([state.said.text, state.said.programmeId, state.said.academicYear, state.said.author], ['Mag dit?\nDank u', '51016899', '2026', '']); assert.match(state.said.timestamp, /^\/Date\(\d+\)\/$/); assert.equal((await Y.ispTalk())[0].list.length, 3);
});
