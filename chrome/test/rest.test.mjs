/* The screens of KU Loket that are used now and then, against pretend answers (data/pretend-rest.js) */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { odata, reset } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
let asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), f = body && JSON.parse(body); asked.push([(headers['X-HTTP-Method'] || method), p.split(/[?&]sap-client/)[0], f]); const r = odata(method, p, headers, f); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const N = await import('../src/net.js'), D = await import('../src/data/defect.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); asked = []; });

test('a defect: find the building and the room, send it, and what goes with a photo', async () => {
  const s = await D.start(); assert.deepEqual([s.name, s.types.includes('jpg'), s.raw.attachments], ['Lotte Vermeulen', true, undefined]);
  asked = []; assert.deepEqual((await D.places('leuven maria')).map((x) => x.id), ['109-01']); assert.ok(asked.at(-1)[1].includes("substringof('leuven',searchString)")); assert.deepEqual(await D.places(' '), []);
  await assert.rejects(D.building('401-01'), (e) => e.nl === 'Voor gebouw 401-01 kan er geen melding aangemaakt worden.');
  const at = await D.building('109-01'), l = await D.rooms(at.id), room = D.roomOf(l, { b: 'MTC1', f: '00', r: '14' }); assert.equal(room.t, '00.14 aula'); assert.equal(D.roomOf(l, { b: 'MTC1', f: '05', r: '01' }), null); assert.equal(D.roomOf(l, null), null);
  const no = await D.send(s, { at, room, what: 'Beamer stuk', more: '', files: 1 }); assert.equal(no, '004100201');
  const f = asked.at(-1)[2]; assert.deepEqual([f.userId, f.locationId, f.location, f.spaceId, f.xao, f.shortText, f.totalNumAttach, f.type], ['R0000001', '109-01', 'Maria-Theresiacollege, Sint-Michielsstraat 6, 3000 Leuven', '00.14', '00.0014', 'Beamer stuk', '1', 'Z2']);
  assert.deepEqual(D.label(no, 0, 'foto.jpg'), { filename: 'foto.jpg', overwrite: 'X', meldingsnr: no, 'serial-number': '1', type: 'Z2' });
});

const U = await import('../src/data/substance.js');
test('a substance: finding it by any name or number, its dangers, its chapters and a label', async () => {
  assert.deepEqual((await U.find('aceton')).l.map((x) => [x.t, x.o]), [['aceton', 0], ['aceton-D6', 1], ['piperonylmethylketon', 3]]); assert.ok(asked.at(-1)[1].includes("searchString eq '*aceton*'"));
  assert.deepEqual((await U.find(' natrium  chloride ')).l.map((x) => x.id), ['KUL_00000310']); assert.deepEqual((await U.find('67-64-1')).l.map((x) => x.t), ['aceton']); assert.ok(asked.at(-1)[1].includes("eq '67-64-1'"));
  const turned = await U.find('chloride natrium'); assert.deepEqual([turned.loose, turned.l.length], [false, 1]); assert.equal((await U.find('aceton zuur')).loose, true); assert.deepEqual(await U.find('qqq'), { l: [], loose: false });
  const x = await U.open('KUL_00001492'), r = await U.risks(x.id); assert.deepEqual([x.name, x.word, x.names, x.facts[0], x.parts.length], ['aceton', 'Gevaar', ['propanon'], ['CAS-nummer', '67-64-1'], 5]); assert.ok(!x.facts.some(([t]) => t === 'Naam op het etiket'));
  assert.deepEqual([r.ghs, r.h.length, r.p[0].c, r.p.at(-1).c], [['02', '07'], 4, 'P101', 'P304 + P340']);
  const [a, b] = await U.chapter(x.parts[0].id); assert.deepEqual(a.groups[0][0], { k: 'Symbolen', v: [], ghs: ['02', '07'] }); assert.deepEqual(b.groups.map((g) => g.map((y) => y.k)), [['Gevarenklasse', 'Gevarencategorie'], ['Gevarenklasse', 'Gevaaraanduidingen'], ['Gevarenklasse']]); assert.deepEqual(await U.chapter(x.parts[4].id), []);
  const l = U.label('1', x, r); assert.deepEqual([l.name, l.cas, l.word, l.ghs, l.h.length, l.p.map((y) => y.c)], ['aceton', '67-64-1', 'Gevaar', ['02', '07'], 4, ['P101', 'P102', 'P210', 'P243', 'P264', 'P280']]);
  assert.deepEqual(U.pages([{ ...l, n: 17 }], U.SIZES[0]).map((y) => y.length), [15, 2]); assert.equal((await U.sentences('h')).at(-1).c, 'H350'); assert.deepEqual(await U.kept(), { id: 'L1', n: 1 });
  assert.ok(asked.every(([how]) => how === 'GET'));
});

const E = await import('../src/data/survey.js');
test('the survey: what waits, the questions, what is sent, and "not for me"', async () => {
  const l = await E.all(); assert.deepEqual(l.map((x) => [x.id, x.who, x.done]), [['A1', '', false], ['A2', 'Jan Peeters', false], ['A3', 'Sofie Claes', false], ['A4', '', true], ['A5', 'Tom Wouters', false]]);
  assert.deepEqual([l[0].t, l[0].sp, l[0].kind, l[0].about.length, l[1].about.length], ['Micro-economie', 6, 'Hoorcollege', 2, 1]);
  const { l: q } = await E.questions('A2'); assert.deepEqual(q.map((x) => x.kind), ['scale', 'scale', 'mine', 'scale', 'text', 'text']); assert.equal(q[0].opts[4].t, 'helemaal akkoord');
  await E.send('A2', q, { [q[0].id]: 5, [q[4].id]: ' Goed ' }); const [how, path, f] = asked.at(-1); assert.deepEqual([how, path, f.appraisalid], ['POST', 'ZC_EO_STUDEVAL_SRV/Answers', 'A2']);
  assert.deepEqual(f.AnswerContentSet.map((x) => [x.objid_9v, x.answer]), [['90000001', '5'], ['90000001', '0'], ['00000000', '1'], ['00000000', '0'], ['00000000', 'Goed'], ['00000000', '']]);
  await E.skip('A3', (await E.questions('A3')).l); assert.deepEqual(asked.at(-1)[2], { appraisalid: 'A3', AnswerContentSet: [{ element_id: '20000001', objid_9v: '90000009', answer: '0' }] });
  assert.deepEqual((await E.all()).filter((x) => x.done).map((x) => x.id), ['A2', 'A3', 'A4']); await assert.rejects(E.send('A2', q, {})); assert.equal(await E.help('50000001'), 'onderwijsbevraging@example.org');
});

const B = await import('../src/data/thesis.js');
test('a thesis: what is in it, saving, people, files and when it is complete', async () => {
  const [a, b] = await B.all(); assert.deepEqual([a.id, a.course, b.t], ['00012345', 'Masterproef', '']);
  let x = await B.one(a.id); const left = () => B.checks(x).filter((y) => !y[2]).map((y) => y[1]);
  assert.deepEqual([x.may, x.upload, x.v.nrOfPages, x.raw.attachments, x.who.map((w) => [w.k, w.view, w.l.length])], [true, true, '', undefined, [['promotor', 'U', 1], ['copromotor', 'U', 0], ['begeleider', 'U', 0], ['evaluator', 'D', 0]]]); assert.deepEqual(left(), ['Samenvatting en taal', 'Aantal pagina’s', 'Hoofdtekst, kleiner dan 40 MB']);
  assert.match(B.refused(x, 'a.pdf', 9, B.MAIN), /samenvatting/); assert.match(B.refused(x, 'a.docx', 9, B.MAIN), /pdf/); assert.match(B.refused(x, 'Voortgang_november.pdf', 9, B.OTHER), /al een bestand/); assert.equal(B.refused(x, 'a.zip', 9, B.OTHER), '');
  assert.deepEqual(['Mijn proef (définitief).pdf', '  à b – c.PDF', 'ok_1-2.pdf'].map(B.clean), ['Mijn_proef_definitief.pdf', 'a_b_c.PDF', 'ok_1-2.pdf']);
  assert.deepEqual(B.wrong({ ...x.v, title2Text: 'Pricing' }), { title2Lang: 'Kies de taal.' }); assert.deepEqual(Object.keys(B.wrong({ ...x.v, title2Lang: 'EN' })), ['title2Text']);
  await B.save(x, { ...x.v, abstract1Text: ' Kort ', abstract1Lang: 'NL', nrOfPages: '85' }); const [how, path, f] = asked.at(-1); assert.deepEqual([how, path, f.abstract1Text, f.nrOfPages, f.title1Text, f.attachments, f.__metadata], ['MERGE', "ZC_CI_UPLOAD_SRV/thesises('00012345')", 'Kort', '0085', 'Prijszetting bij onlinewinkels', undefined, undefined]);
  assert.deepEqual((await B.people('jan peeters')).map((p) => p.id), ['P2']); assert.deepEqual((await B.people('Peeters Jan')).map((p) => p.id), ['P2']); assert.deepEqual((await B.people('peet')).map((p) => p.name), ['Jan Peeters', 'Sofie Peeters']); assert.deepEqual((await B.people('Tom De Smet')).map((p) => p.id), ['P4']);
  await B.add(x.id, 'begeleider', 'P2'); assert.deepEqual(asked.at(-1).slice(1), ['ZC_CI_UPLOAD_SRV/begeleiderSet', { thesisid: '00012345', id: 'P2' }]); x = await B.one(a.id); assert.equal(x.who[2].l[0].name, 'Jan Peeters'); await B.remove(x.id, 'begeleider', 'P2'); assert.equal(asked.at(-1)[1], "ZC_CI_UPLOAD_SRV/begeleiderSet(id='P2',thesisid='00012345')");
  assert.deepEqual(B.slot(x.id), ['ZC_CI_UPLOAD_SRV', "thesises('00012345')/files"]); odata('POST', B.slot(x.id).join('/'), { 'x-csrf-token': (await (await import('../src/data/loket.js')).key('ZC_CI_UPLOAD_SRV'))['X-CSRF-Token'], slug: B.label('proef.pdf', 'application/pdf', B.MAIN) }); x = await B.one(a.id); assert.deepEqual(left(), []); assert.match(B.refused(x, 'b.pdf', 9, B.MAIN), /al een hoofdtekst/);
  await B.dropFile(x.id, x.files.find((y) => y.kind === B.MAIN)); x = await B.one(a.id); assert.equal(left().length, 1); assert.ok((await B.zip(x.id)).endsWith("/zipSet('Z1')/$value")); assert.ok(B.fileUrl(x.id, x.files[0]).endsWith("files(id='F1',thesisId='00012345')/$value"));
  await assert.rejects(B.save(x, { ...x.v, title1Text: 'fout' }), (e) => /mag niet/.test(e.nl));
});
