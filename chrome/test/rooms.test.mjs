/* Looking for a room, against pretend answers (data/pretend-rooms.js): what is asked, and what is made of the answer */
import test from 'node:test';
import assert from 'node:assert/strict';
import { odata } from '../src/data/pretend-loket.js';

globalThis.__READONLY__ = false;
const asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search); asked.push([method, p]); const r = odata(method, p, headers, body && JSON.parse(body)); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const N = await import('../src/net.js'), R = await import('../src/data/rooms.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
const q = (o) => ({ text: '', places: [], types: [], kit: [], some: false, min: '', max: '', days: [], from: 600, to: 720, weeks: 1, ...o });

test('says what is still missing before KU Loket wants to look', () => {
  assert.equal(R.lacks(q()), 'none'); assert.equal(R.lacks(q({ text: 'agora' })), ''); assert.match(R.lacks(q({ min: '20' })), /plaats of een moment/); assert.match(R.lacks(q({ days: [['2027-01-12', '2027-01-12']] })), /plaats, een soort/);
  assert.equal(R.lacks(q({ days: [['2027-01-12', '2027-01-12']], types: ['1'] })), ''); assert.match(R.lacks(q({ text: 'x', days: [['2027-01-12', '2027-01-12']], from: 720 })), /einduur/); assert.match(R.lacks(q({ text: 'x', min: '50', max: '20' })), /kleiner/);
});
test('the question in the words of KU Loket', () => {
  assert.equal(R.filterOf(q({ text: ' MTC1 00.03 ', places: [{ k: 'campusId', id: '1' }, { k: 'city', id: "'t Zand" }, { k: 'campusId', id: '2' }], types: ['9'], min: '20', kit: [{ t: 'Krijtbord', n: 2 }, { t: 'Smartboard', n: 0 }], days: [['2027-01-12', '2027-01-12'], ['2027-01-13', '2027-01-15']], from: 570, weeks: 3 })),
    "generalSearch eq 'MTC1' and (campusId eq '1' or campusId eq '2') and city eq '''t Zand' and roomType eq '9' and minCapacity eq '20' and (equipment eq 'Krijtbord(2)' or equipment eq 'Smartboard') and switch eq false and (available eq '12/01/2027' or available eq '13/01/2027 - 15/01/2027') and from eq '093000' and to eq '120000' and noWeeks eq '3'");
  assert.deepEqual(['aula Max Weber', '91.12', 'AV 91.12'].map(R.asks), ['Weber', '91.12', 'AV']);
});
test('number and name of a room', () => {
  assert.deepEqual([['MTC1 00.03 leslokaal', 'Leslokaal'], ['AGOR 00.E20 Aula Emma Vorlat', 'Leslokaal'], ['GLA 00.A100B G A100B - Agora', 'Zit- en Kantoorruimte'], ['Tuin', 'x']].map((x) => R.split(...x)), [{ code: 'MTC1 00.03', name: '' }, { code: 'AGOR 00.E20', name: 'Aula Emma Vorlat' }, { code: 'GLA 00.A100B', name: 'G A100B - Agora' }, { code: 'Tuin', name: '' }]);
});
test('two words: asked with one of them, the other is looked for in the answer', async () => {
  const l = await R.find(q({ text: 'mtc1 00.03' })); assert.deepEqual(l.map((r) => [r.id, r.code, r.seats, r.b]), [['50074887', 'MTC1 00.03', 56, '109-01']]); assert.match(asked.at(-1)[1], /generalSearch eq 'mtc1'&/);
});
test('the day of a building: free hours of one room, asked per half hour and with numbers only', async () => {
  asked.length = 0; const d = await R.dayOf('109-01', '2026-09-30'), s = R.hoursOf(d, '50074889'); assert.equal(asked.length, 28); assert.ok(asked.every(([m, p]) => m === 'GET' && /select=roomId/.test(p)));
  assert.equal(s.l.length, 28); assert.deepEqual(R.gaps(s), [[480, 660], [960, 1320]]); assert.deepEqual(R.gaps(R.hoursOf(d, 'x')), []);
});
test('what is planned: only an address of KU Leuven is opened', async () => {
  asked.length = 0; const u = await R.planned(['50074887', '50074888'], '2026-09-30'); assert.match(u, /^https:\/\/webwsp\.aps\.kuleuven\.be\/.*50074887,50074888$/); assert.deepEqual(asked.map((x) => x[0]), ['HEAD', 'POST']);
});
