/* KU Loket: what may be asked there, and choosing series and exam moments against a pretend KU Loket (test/mock/loket.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loket, parts } from './mock/loket.mjs';

globalThis.__READONLY__ = false;
const p2 = (n) => String(n).padStart(2, '0'), day = (t) => { const d = new Date(t); return `/Date(${Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())})/`; };
const sap = { od: (l) => ({ d: { results: l } }), move: (t) => t, sapDay: day, sapTime: (t) => { const d = new Date(t); return `PT${p2(d.getHours())}H${p2(d.getMinutes())}M00S`; }, loc: (r) => ({ results: r ? [{ mnemonic: r.code.split(' ')[0], roomNumber: r.code.split(' ')[1], roomName: r.name, locationId: r.id }] : [] }) };
const state = {}, sent = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])); sent.push({ method, path: decodeURIComponent(u.pathname.replace('/sap/opu/odata/sap/', '')), h, body });
  if (!u.pathname.includes('/odata/')) return new Response('{}', { headers: { 'content-type': 'application/json' } });
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search); let r = await loket({ m: method, p, headers: h, raw: body, state, sap });
  if (!r && /EvaluationSet/.test(p)) { const { mock } = await import('../src/data/mock.js'); r = { status: 200, body: sap.od((await mock.exams()).map((x) => ({ evaluationId: x.id, academicYear: '2026', periodId: x.key.p, offerNo: x.key.o, moduleCode: x.code, moduleTitle: x.title, evaluationStatus: x.gone ? '06' : x.start ? '04' : '01', deregistered: !!x.gone, examDate: x.start ? day(x.start) : null, examBegtime: x.start ? sap.sapTime(x.start) : 'PT00H00M00S', examEndtime: x.start ? sap.sapTime(x.end) : 'PT00H00M00S', hasAlternatives: !!(x.choose || x.swap), updateFrom: day(T - 864e5), updateUntil: day(T + 864e5) }))) }; }
  return new Response(r.status === 204 ? null : typeof r.body === 'string' ? r.body : JSON.stringify(r.body), { status: r.status, headers: { 'content-type': r.type || 'application/json', ...r.headers } });
};
const T = new Date(2026, 8, 29, 12).getTime(); (await import('../src/ui/util.js')).setClock(() => T);
const N = await import('../src/net.js'), K = await import('../src/data/loket.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };

/** the part of Statistiek II that still has to be chosen in the demo */
const open1 = (s) => s.courses.find((x) => x.code === 'HAW23C').parts.flatMap((x) => x.sets).find((x) => x.opts.length > 1);
const L = 'https://webwsp.aps.kuleuven.be/sap/opu/odata/sap/', ok = (m, p) => N.allowed(m, L + p);
test('KU Loket: reading is open, a function that changes something is not reading', () => {
  for (const p of ['ZC_ISP_ST_OPO_SRV/RegistrationSet?$filter=x', "ZC_ISP_ST_OPO_SRV/rkMomentSet?$filter=x", 'ZC_IER_SRV/ExamSet', 'ZC_MI_LOOPBAAN_SRV/TekstSet', 'ZA_ADDRESS_SRV/validateCity', "ZC_EP_SCHEDULE_SRV/Pdf('1')/$value", "ZC_MI_ADRES_SRV/StudentFotoSet('0')/$value"]) { assert.equal(ok('GET', p), true, p); assert.ok(!N.changes('GET', L + p), p); }
  for (const p of ['ZC_ISP_ST_OPO_SRV/SubmitISP?x=1', 'ZF_STUDIEFINANCIERING_SRV/verwijderAanvraag', 'ZF_STUDIEFINANCIERING_SRV/versturenMail', 'ZC_FAC_INZ_SRV/AnnuleerFaciliteitInzetAanvraag', 'ZC_MOBIB_SRV/RegistreerMobibnummer', 'ZC_CI_UPLOAD_SRV/CreateZip']) assert.ok(N.changes('GET', L + p), p);
  for (const p of ['ZC_CI_UPLOAD_SRV/importInfoFromFTP', 'ZC_ANDERS_SRV/IetsSet', 'ZC_ISP_ST_OPO_SRV/Iets', 'ZC_ISP_ST_OPO_SRV/$batch']) assert.equal(ok('GET', p), false, p);
});
test('KU Loket: a change only goes where it belongs', () => {
  for (const p of ["ZC_IER_SRV/EvaluationSet(evaluationId='1',offerNo='2')", 'ZC_ISP_ST_OPO_SRV/$batch', 'ZC_ST_ATTESTEN_SRV/AttestationRequestSet(1)', "ZC_INSCH_STUDENT_SRV/PrivacySet('x')", 'ZC_ISP_ST_OPO_SRV/ComRemarkSet', 'ZL_RE_LOK_BEZ_SRV/RequestSet', 'ZC_MY_FIN_SRV/RegistreerDerdeBetaler']) { assert.equal(ok('POST', p), true, p); assert.ok(N.changes('POST', L + p), p); }
  for (const p of ['ZC_IER_SRV/ExamSet(1)', "ZC_ISP_ST_OPO_SRV/rkEventSet(eventId='1',moduleId='2')", 'ZC_ES_SVD_HOME_SRV/StudySet', 'ZC_IER_SRV/$batch', 'ZC_ISP_ST_OPO_SRV/SubmitISP', 'ZC_ISP_ST_OPO_SRV/IndividualStudyProgrammeSet', 'ZC_INSCH_STUDENT_SRV/LongTextSet', "ZC_IER_SRV/EvaluationSet('1')/x/y"]) assert.equal(ok('POST', p), false, p);
  for (const m of ['PUT', 'DELETE', 'MERGE', 'PATCH']) assert.equal(ok(m, 'ZC_IER_SRV/EvaluationSet(1)'), false);
});
test('several changes at once: nothing slips in between', async () => {
  const send = (l, raw) => N.direct({ url: L + 'ZC_ISP_ST_OPO_SRV/$batch', method: 'POST', body: raw || K.batchBody(l) }), good = ['PUT', "rkEventSet(eventId='1',moduleId='2')", {}];
  for (const bad of [['GET', 'SubmitISP', {}], ['DELETE', "rkEventSet(eventId='1',moduleId='2')", {}], ['PUT', "RegistrationSet('1')", {}], ['POST', "rkEventSet(eventId='1',moduleId='2')", {}], ['PUT', "rkEventSet(eventId='1',moduleId='2')/../SubmitISP", {}]]) { assert.equal((await send([good, bad])).err, 'niet op de lijst', bad.join(' ')); }
  assert.equal((await send([], 'leeg')).err, 'niet op de lijst');
  assert.equal((await send([], K.batchBody([good]).replace('\r\n\r\n{', '\r\n\r\nGET SubmitISP HTTP/1.1\r\n{'))).err, 'niet op de lijst');
});

test('the series: what KU Loket gives, in our words', async () => {
  const s = await K.series(); assert.equal(s.open, true); assert.ok(s.date);
  const c = s.courses.find((x) => x.code === 'HAW23C'), set = open1(s); assert.equal(c.t, 'Statistiek II'); assert.equal(set.must, true); assert.ok(set.opts.every((o) => /^\d+\.\d+$/.test(o.id))); assert.ok(set.opts.some((o) => o.full)); assert.equal(set.opts.some((o) => o.on), false);
  const free = K.seriesOf([{ programmeId: '1', toRkModules: { results: [{ moduleId: '7', moduleDescription: 'D0S92A - Operations Strategy in Manufact', toRkModuleComponents: { results: [
    { moduleComponentId: '8', moduleComponentDescription: 'D0S92a - Operations Strategy in Manufact', toRkEventCollections: { results: [{ eventCollectionId: '8A', isEditable: 'X', isObligated: '', isExempt: '', toRkEvents: { results: [{ eventId: '5', moduleId: '7', eventDescription: 'D0S92a', isSelected: 'X' }] } }] } },
    { moduleComponentId: '9', moduleComponentDescription: 'D0T93a - Oefenzitting', toRkEventCollections: { results: [{ eventCollectionId: '9A', isEditable: '', isObligated: 'X', isExempt: 'DVR', toRkEvents: { results: [{ eventId: '6', moduleId: '7' }] } }] } }] } }] } }]).data;
  assert.equal(free.courses[0].code, 'D0S92A'); assert.equal(free.courses[0].t, 'Operations Strategy in Manufact'); assert.deepEqual(free.courses[0].parts.map((x) => x.t), ['D0S92a']); assert.equal(free.courses[0].parts[0].sets[0].must, false);
});
test('the hours of a series: every lesson once, at the hour on the clock', async () => {
  const { mock } = await import('../src/data/mock.js'), s = await K.series(), o = open1(s).opts[0], l = await K.seriesTimes([o.id]), real = await mock.seriesTimes([open1(await mock.series()).opts[0].id]);
  assert.deepEqual(l.map((x) => [x.start, x.end]), real.map((x) => [x.start, x.end])); assert.ok(l.every((x) => x.opt === o.id && x.room));
});
test('keeping a series: whole, together, and looked at afterwards', async () => {
  const at = async () => open1(await K.series()), a = await at();
  await K.saveSeries([{ set: a.id, add: [a.opts[0].id], drop: [] }]); assert.deepEqual((await at()).opts.map((o) => o.on), [true, false, false]);
  const [how, path, f] = state.batch[0]; assert.equal(how, 'PUT'); assert.match(path, /^rkEventSet\(eventId='\d+',moduleId='\d+'\)$/); assert.equal(f.isSelected, 'X'); assert.equal(f.eventDescription, a.opts[0].t); assert.deepEqual(Object.keys(f.__metadata), ['uri', 'type']);
  const b = await at(); await K.saveSeries([{ set: b.id, add: [b.opts[1].id], drop: [b.opts[0].id] }]); assert.deepEqual(state.batch.map(([, , x]) => x.isSelected), ['', 'X']); assert.deepEqual((await at()).opts.map((o) => o.on), [false, true, false]);
  const head = sent.filter((x) => /batch/.test(x.path)).pop(); assert.match(head.h['content-type'], /^multipart\/mixed/); assert.ok(JSON.parse(head.h.rkevents)[0].events.length);
  state.locked = true; const c = await at(); await assert.rejects(K.saveSeries([{ set: c.id, add: [c.opts[0].id], drop: [c.opts[1].id] }]), (e) => /medewerker/.test(e.nl)); state.locked = false; assert.deepEqual((await at()).opts.map((o) => o.on), [false, true, false]);
  await assert.rejects(K.saveSeries([{ set: 'x', add: ['1.2'], drop: [] }]), (e) => /niet meer/.test(e.nl));
});
test('the answer to several changes at once', () => {
  assert.equal(K.batchAnswer('').ok, false); assert.equal(K.batchAnswer('HTTP/1.1 204 No Content\r\n').ok, true);
  const r = K.batchAnswer('--X\r\nHTTP/1.1 400 Bad Request\r\n\r\n{"error":{"code":"x","message":{"value":"SAVE_TECHERROR"}}}\r\n--X--'); assert.equal(r.ok, false); assert.equal(r.status, 400); assert.equal(r.error.message.value, 'SAVE_TECHERROR');
  assert.equal(parts(K.batchBody([['PUT', 'a(1)', { t: 'é' }], ['POST', 'b', {}]])).length, 2);
});

test('an exam moment: choosing, a full one, and signing out', async () => {
  const x = (await K.exams()).find((y) => y.choose), l = await K.examDays(x.key); assert.equal(l.length, 4); assert.equal(l.some((m) => m.on), false); assert.equal(l[0].people, 'An Peeters');
  state.full = true; await assert.rejects(K.chooseExam(l[2].key), (e) => /niet overgenomen/.test(e.nl)); state.full = false;
  await K.chooseExam(l[2].key); const y = (await K.exams()).find((z) => z.key.e === x.key.e); assert.equal(y.start, l[2].start); assert.equal(y.choose, null); assert.ok(y.swap); assert.equal((await K.examDays(y.key))[2].on, true);
  const w = sent.filter((z) => z.method === 'POST').pop(); assert.equal(w.h['x-http-method'], 'MERGE'); assert.deepEqual(JSON.parse(w.body), { offerNo: '003' }); assert.match(w.path, /offerNo='003'\)$/);
  await K.leaveExam(y.key); const z = (await K.exams()).find((q) => q.key.e === x.key.e); assert.equal(z.gone, true); assert.equal(z.choose, null); assert.equal(z.swap, null); assert.deepEqual(JSON.parse(sent.filter((q) => q.method === 'POST').pop().body), { deregistered: true });
});
