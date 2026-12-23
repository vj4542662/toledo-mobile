/* The form of Stuvo, against pretend answers (data/pretend-stuvo.js) */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { odata, reset } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
let asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), f = body && JSON.parse(body); asked.push([(headers['X-HTTP-Method'] || method), p.split(/[?&]sap-client/)[0].replace('ZF_STUDIEFINANCIERING_SRV/', ''), f]); const r = odata(method, p, headers, f); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const N = await import('../src/net.js'), V = await import('../src/data/stuvo.js'), F = await import('../src/data/stuvoform.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); asked = []; });

const sent = () => asked.filter((x) => x[0] !== 'GET' && x[0] !== 'HEAD'), NONE = { toelage: false, voorschot: false, ktlening: false, ltlening: false, jobprio: false, laptop: false, diagnoz: false, inkomensgegevens: '' };
/** fills in one step and saves it, as the screen does */
const fill = async (id, o, x) => { const was = await V.load(id, o), v = { ...was, ...x }; assert.deepEqual(F.missing(id, v, F.ctx(o)).map(([q]) => q.k), [], id); await V.save(id, o, was, v); };

test('a new application: from the first choice to sending it', async () => {
  const key = await V.begin(); let o = await V.open(key); assert.deepEqual([o.ready, o.y, F.steps(F.ctx(o))], [false, '', ['aanvraag']]);
  assert.equal((await V.offered('2026')).voorschot, false); await V.choose(o, '2026', { ...NONE, toelage: true, ltlening: true });
  assert.deepEqual(sent().slice(1).map((x) => x[2]), [{ acJaar: '2026' }, { toelage: true, ltlening: true }]);
  o = await V.open(key); assert.deepEqual(F.steps(F.ctx(o)), ['aanvraag', 'gegevens', 'details', 'studies', 'situatie', 'vragen', 'documenten', 'verklaring']);
  await fill('gegevens', o, { bankrekening: 'be00 0000 0000 0000', emailPrive: 'lotte@voorbeeld.be' }); assert.deepEqual(sent().at(-1)[2], { bankrekening: 'BE00 0000 0000 0000', emailPrive: 'lotte@voorbeeld.be' });
  asked = []; await fill('details', o, { 'l.kot': true, 'l.andere': true, 'l.andereOmschrijving': 'Fiets', 'l.bedragTotaal': '2', 'lt.bedragLt': '1500' });
  assert.deepEqual(sent(), [['MERGE', `ltLeningSet('${key}')`, { kot: true, andere: true, andereOmschrijving: 'Fiets', bedragTotaal: '2', bedragLt: '1500.00' }]]);
  assert.equal((await V.load('details', o))['lt.bedragLt'], '1500'); await fill('situatie', o, { financieelStatuut: '1' });
  o = await V.open(key); assert.deepEqual(F.steps(F.ctx(o)).slice(4, 8), ['situatie', 'ouders', 'gezin', 'inkomen']);
  assert.deepEqual(Object.keys(await V.review(o)), ['ouders', 'gezin', 'inkomen', 'documenten']);
  await fill('ouders', o, { studTenLasteBij: '2' }); await fill('gezin', o, { kindTenLasteX: '1', famInvaliditeit66X: '2', kids: [{ id: 'nieuw1', born: '20080302', alim: '2', study: '1', kot: '2', help: '1', name: 'Bas' }] });
  assert.deepEqual(sent().slice(-3).map((x) => [x[0], x[1].split('(')[0]]), [['MERGE', 'formGezinSet'], ['POST', 'gezinSet'], ['MERGE', 'gezinSet']]);
  assert.deepEqual(sent().at(-1)[2], { gebdatKindTenLaste: '20080302', alimentatie: '2', kindStHogerOnderwijs: '1', kindStOpKot: '2', kindTsskomstSD: '1', naamKind: 'Bas' });
  await fill('inkomen', o, { gezinsinkomenGedaaldX: '2', zelfKostenDragenX: '2' }); assert.deepEqual(Object.keys(await V.review(o)), ['documenten']);
  await assert.rejects(V.send(o, { algemeneVerklaringX: true }), (e) => /verplicht document|bijlagen/.test(e.nl)); assert.equal(sent().some((x) => /verklaringSet/.test(x[1])), false);
  for (const t of ['GEZ', 'INK']) odata('POST', V.slot().join('/'), { 'X-CSRF-Token': 'pretend', slug: `${key}|${t}|b.pdf` }, null);
  assert.deepEqual(await V.review(o), {}); await V.send(o, { algemeneVerklaringX: true, digitaleHandtekening: true, verklKorting: false });
  assert.deepEqual(sent().at(-1)[2], { algemeneVerklaringX: true, digitaleHandtekening: true, status: '10' }); assert.equal(asked.at(-1)[1].startsWith('versturenMail?formKey='), true);
  const h = await V.home(); assert.deepEqual([h.open.map((x) => x.key), h.sent.map((x) => x.key)], [['SF2'], ['SF1', key]]);
});
test('an answer that is not asked any more is emptied', async () => {
  const [o] = [await V.open('SF1')], c = F.ctx(o), was = await V.load('ouders', o);
  assert.deepEqual(F.changes('ouders', was, was, c), {}); assert.deepEqual(F.changes('ouders', was, { ...was, studTenLasteBij: '2' }, c), { studTenLasteBij: '2', burgstPersOnderhoud: '0', wettScheidAfgerondX: '', gescheidenWettSinds: '0000', alimentatieX: '0', verblijfFinAfsprakenX: '' });
  // "gescheiden" is no answer for a parent in a new family
  assert.deepEqual(F.missing('ouders', { ...was, studTenLasteBij: '3' }, c).map(([q]) => q.k), ['burgstPersOnderhoud']);
});
test('which steps follow from your situation', () => {
  const o = { aan: { ...NONE, toelage: true }, ready: true, y: '2026', parts: ['r:nieuweFinSituatie'], fin: '', zelf: '', dom: '' }, at = (x) => F.steps(F.ctx({ ...o, ...x })).slice(3, -3);
  assert.deepEqual(at({ fin: '2' }), ['situatie', 'partner']); assert.deepEqual(at({ fin: '3' }), ['situatie', 'zelf']); assert.deepEqual(at({ fin: '3', zelf: '1' }), ['situatie', 'zelf', 'kosten']); assert.deepEqual(at({ fin: '3', zelf: '2', dom: '2' }), ['situatie', 'zelf', 'kosten']); assert.deepEqual(at({ fin: '3', zelf: '2', dom: '1' }), ['situatie', 'zelf', 'ouders', 'gezin', 'inkomen']);
  assert.deepEqual(at({ aan: { ...NONE, diagnoz: true, inkomensgegevens: '2' } }), []); assert.deepEqual(at({ aan: { ...NONE, diagnoz: true, inkomensgegevens: '2' }, parts: ['r:nieuweFinSituatie', 'idHBoxLaptop'] }), ['situatie']);
});
test('schools and children: add, change, take away', async () => {
  const o = await V.open('SF1'), k = await V.load('gezin', o); assert.deepEqual([k.kids.length, k.kids[0].born, k.kids[0].study], [1, '20100512', '2']);
  const d = await V.open('SF2'), s = await V.load('studies', d); assert.equal(s.studies.length, 1);
  await V.save('studies', d, s, { ...s, studiesNVX: true, schools: [{ id: 'nieuw1', name: 'EPHEC', sp: '12' }] }); const t = await V.load('studies', d); assert.deepEqual(t.schools.map((x) => [x.name, x.sp]), [['EPHEC', '12']]);
  asked = []; await V.save('studies', d, t, { ...t, schools: [{ ...t.schools[0], sp: '15' }] }); assert.deepEqual(sent().map((x) => [x[0], x[2]]), [['MERGE', { studiepunten: '15' }]]);
  const u = await V.load('studies', d); await V.save('studies', d, u, { ...u, schools: [] }); assert.equal((await V.load('studies', d)).schools.length, 0);
  assert.deepEqual(F.missing('studies', { ...u, schools: [] }, F.ctx(d)).map(([q]) => q.type), ['schools']);
});
test('KU Loket would throw things away, checks your account number, and a form can go away', async () => {
  const o = await V.open('SF2'); assert.deepEqual([await V.wipes('SF2', { ...o.aan, toelage: true }), await V.wipes('SF2', { ...o.aan, laptop: false })], [false, true]);
  assert.deepEqual(Object.keys(await V.checkOwn({ bankrekening: 'NL1', telefoonNr: '0470 00 00 00' })), ['bankrekening']); assert.deepEqual(await V.checkOwn({ bankrekening: 'BE00 0000 0000 0000' }), {});
  assert.equal(await V.hasGrant('2026'), false); assert.equal(V.fileUrl(o, { id: 'B1', type: 'GEZ' }).includes("DocumentSet(documentId='0000010188%7CGEZ%7CB1',documentType='GEZ')/$value"), true);
  await V.drop('SF2'); assert.deepEqual(sent().at(-1).slice(0, 2), ['DELETE', "mijnFormulierenSet(formKey='SF2',aanvSoort='000')"]); assert.equal((await V.home()).open.length, 0);
});
