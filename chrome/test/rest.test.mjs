/* The screens of KU Loket that are used now and then, against pretend answers (data/pretend-rest.js) */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { odata, reset } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
let asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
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
