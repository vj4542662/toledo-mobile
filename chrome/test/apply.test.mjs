/* Exam facilities, exemptions and special statutes, against pretend answers (data/pretend-apply.js) */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { odata, reset } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
let asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), f = body && JSON.parse(body); asked.push([method, p.split(/[?&]sap-client/)[0], f, headers]); const r = odata(method, p, headers, f); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const N = await import('../src/net.js'), F = await import('../src/data/facil.js'), E = await import('../src/data/exempt.js'), Z = await import('../src/data/statute.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); asked = []; });

const posts = () => asked.filter((x) => x[0] !== 'GET' && x[0] !== 'HEAD');
/** what the service worker does with a document */
const upload = (at, slug) => odata('POST', at.join('/'), { 'X-CSRF-Token': 'pretend', slug }, null);

test('facilities: what you may choose, one request per exam, and it stops at the first refusal', async () => {
  const [s] = await F.studies(); assert.deepEqual([s.has, s.extra, s.periods.map((p) => p[0])], [true, true, ['005', '006', '007']]);
  const f = await F.facilities(s, '005'), m = await F.moments(s, '005', 'F1'); assert.deepEqual([f.length, m.yes.map((x) => [x.t, x.ok])], [3, [['Marketingmanagement', false], ['Micro-economie', true], ['Statistiek II', true]]]);
  const ex = m.yes.filter((x) => x.ok), r = await F.apply(s, '005', 'F1', [ex[0], { sm: '50010002', sort: '9998', day: '2026-11-12', say: 'Toets 1' }, { ...ex[1], say: 'weiger' }, ex[0]]);
  assert.equal(r.n, 2); assert.equal(r.err.nl, 'KU Loket aanvaardt dit niet: Deze faciliteit kan niet ingezet worden voor dit examen.'); assert.equal(posts().length, 3);
  assert.deepEqual(posts()[1][2], { Oobjid: '50000050', Stobjid: '00000001', Scobjid: '51016899', Acjaar: '2026', Perid: '005', Faciliteit: 'F1', Smobjid: '50010002', Bsoort: '9998', Opmerking: 'Toets 1', Evaluatiemoment: '2026-11-12T00:00:00' });
  const l = await F.asked(s); assert.equal(l.length, 3); await F.cancel(l[0].id); assert.equal((await F.asked(s)).length, 2);
});
test('exemptions: save one, add a document, hand in the file', async () => {
  const [s0] = await E.studies(), d = await E.dossier(s0); assert.deepEqual([d.s.may, d.add, d.list.map((r) => r.st)], [true, true, ['VG', 'NI']]);
  assert.equal((await E.byCode(d.s, 'hbc99x')).code, 'HBC99X'); await assert.rejects(E.byCode(d.s, 'xx'), (e) => !!e.nl);
  const p = await E.parts(d.s, 'HAW27G', true); assert.equal(p.length ?? p.list.length, 2);
  const one = await E.one(d.s, d.list[0]); assert.ok(JSON.stringify(one).includes('Recht voor bedrijven')); assert.equal(E.fileUrl(d.s, one, { id: 'D1' }).endsWith("/ToAttachment(id='D1')/$value"), true);
  assert.equal(upload(E.slot(d.s, d.list[1]), 'fiche.pdf|ECT').status, 201); assert.ok(JSON.stringify(await E.one(d.s, d.list[1])).includes('fiche.pdf'));
  await E.handIn(d.s); assert.deepEqual(posts().at(-1)[2], { fileStatus: 'IG' }); const n = await E.dossier(s0); assert.deepEqual([n.add, n.list.map((r) => r.st)], [false, ['VG', 'IG']]);
});
test('exemptions: one that was not handed in can go away', async () => { const [s] = await E.studies(), d = await E.dossier(s); await E.remove(d.s, d.list.find((r) => r.st === 'NI')); assert.equal(posts().at(-1)[3]['X-HTTP-Method'], 'DELETE'); assert.equal((await E.dossier(s)).list.length, 1); });
test('statutes: keep for later, add a document, hand in, talk', async () => {
  const h = await Z.home(); assert.deepEqual([h.kinds.length, h.list.length], [7, 1]); assert.deepEqual([await Z.running('WS', '50000050', '2026'), await Z.running('WS', '50000050', '2025')], [false, true]);
  const a = await Z.form({ kind: 'FB', org: '50000050', y: '2026' }); assert.deepEqual([a.edit, a.studies.length, a.pick.fb.length > 3], [true, 1, true]);
  const id = await Z.save(a, { Fbtype: 'DL', Programme: '51016899' }, [], 'VO'); assert.ok(id); assert.equal(upload(Z.slot(id), 'attest.pdf|ANDERE').status, 201); let b = await Z.form({ id }); assert.deepEqual([b.edit, b.raw.Fbtype, b.files.length], [true, 'DL', 1]);
  await Z.dropFile(id, b.files[0].id); assert.equal((await Z.form({ id })).files.length, 0); await Z.save(b, {}, [], 'ID'); b = await Z.form({ id }); assert.deepEqual([b.edit, b.say], [false, 'Ingediend']); await Z.say(id, 'Hallo'); assert.equal((await Z.form({ id })).talk.list[0].text, 'Hallo');
});
test('statutes: the facilities you ticked go along', async () => {
  const a = await Z.form({ kind: 'WS', org: '50000050', y: '2026' }); assert.deepEqual(a.facilities.map((x) => x.may), [true, false, true]); const id = await Z.save(a, { Programme: '51016899', LaborerPeriodModality: 'acjaar' }, ['K3'], 'VO');
  assert.deepEqual((await Z.form({ id })).facilities.filter((x) => x.on).map((x) => x.id), ['K3']); assert.equal((await Z.home()).list.length, 2);
});
