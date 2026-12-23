/* StudyTracker, MOBIB and the medical examination, against pretend answers (data/pretend-small.js) */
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
const N = await import('../src/net.js'), T = await import('../src/data/tracker.js'), S = await import('../src/data/small.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); asked = []; });

test('StudyTracker: the week goes along in headers, and only courses you follow come back', async () => {
  const { step, list } = await T.courses(); assert.deepEqual([step, list.length, list.filter((c) => c.on).length, list[0].t], [30, 5, 3, 'Financiële rapportering']);
  const w = await T.week('2026-09-21'), h = asked.at(-1)[3]; assert.deepEqual([h.begda, h.endda], ['20260921', '20260927']);
  assert.deepEqual(w.map((c) => [c.code, c.done, c.kinds.map((k) => k.min)]), [['HAW21A', true, [240, 90, 0, 0]], ['HAW27G', true, [180, 0, 120, 0]], ['HAW24D', true, [120, 0, 0, 0]]]);
});
test('StudyTracker: more, less, complete, and which courses', async () => {
  const at = '2026-09-28', c = (await T.week(at))[0]; await T.add(c, c.kinds[1], 90); await T.add(c, c.kinds[0], -15);
  assert.deepEqual(asked.filter((x) => x[0] === 'POST').map((x) => x[2]), [{ OpoObjid: '50010001', Begda: '20260928', Endda: '20261004', CategorieID: '02', Tijd: '01:30' }, { OpoObjid: '50010001', Begda: '20260928', Endda: '20261004', CategorieID: '01', Tijd: '-00:15' }]);
  assert.deepEqual((await T.week(at))[0].kinds.map((k) => k.min), [105, 90, 0, 0]); await T.weekDone(at, true); assert.equal(asked.at(-1)[3].week, 'X'); assert.ok((await T.week(at)).every((x) => x.done)); await T.done(c, false); assert.deepEqual((await T.week(at)).map((x) => x.done), [false, true, true]);
  await T.follow('50010004', true); assert.equal((await T.week(at)).length, 4); await T.setStep(45); assert.equal((await T.courses()).step, 45); assert.deepEqual(['1:30', '-00:15', '0 ', ''].map(T.mins), [90, -15, 0, 0]);
});
test('MOBIB: a number is still missing, and is handed on', async () => {
  const m = await S.mobib(); assert.deepEqual([m.state, m.list], ['2', [{ t: 'Leuven', y: 2026, at: 'KU Leuven', no: '' }]]); assert.deepEqual(['6298520012345678901', '1234567890123456789'].map(S.ofDeLijn), [true, false]);
  assert.equal((await S.setMobib('6298 5200123456 7890 1')).state, '1'); assert.ok(asked.some((x) => /RegistreerMobibnummer\?Mobibnummer='6298520012345678901'/.test(x[1])));
});
test('medical examination: "there is none" is not a document', async () => { assert.deepEqual((await S.medical()).map((x) => x.list.map((d) => d.t)), [['FGB van 12 oktober 2025'], []]); });
