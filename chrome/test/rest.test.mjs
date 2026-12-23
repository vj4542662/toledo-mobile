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
