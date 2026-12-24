import test from 'node:test';
import assert from 'node:assert/strict';
import { groups, tree, userOf } from '../src/data/ultra.js';

globalThis.__READONLY__ = false;
globalThis.location = new URL('https://ultra.edu.kuleuven.cloud/ultra/course');
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const folder = { id: '_2_1', title: 'Hoorcolleges', contentHandler: 'resource/x-bb-folder', visibility: 'VISIBLE' };
test('a folder that does not answer keeps what it had', async () => {
  globalThis.fetch = async (u) => (/ROOT\/children/.test(u) ? answer(200, { results: [folder] }) : /_2_1\/children/.test(u) ? answer(500, {}) : answer(200, {}));
  const was = [{ id: '_2_1', kind: 'folder', kids: [{ id: '_3_1', kind: 'page', title: 'Les 1' }] }];
  assert.deepEqual((await tree('_1_1', was))[0].kids.map((x) => x.title), ['Les 1']);
  assert.deepEqual((await tree('_1_1', []))[0].kids, []);
});
test('a name that was asked for while signed out is asked for again', async () => {
  globalThis.fetch = async () => answer(401, {});
  await assert.rejects(userOf('_9_1'), (e) => e.auth);
  globalThis.fetch = async () => answer(200, { id: '_9_1', givenName: 'Noor', familyName: 'Peeters' });
  assert.match((await userOf('_9_1')).name, /Noor/);
});
test('which groups you may choose, change to and leave', async () => {
  const sheet = { enrollmentStartDate: '2020-01-01T00:00:00Z', enrollmentEndDate: '2999-01-01T00:00:00Z', allowMembersToChangeGroups: true }, g = (id, set, who, x) => ({ id, title: id, groupSetId: set, isShowSignUp: true, memberships: who.map((userId) => ({ userId })), ...x });
  globalThis.fetch = async (u) => (/groupsets/.test(u) ? answer(200, { results: [{ id: 's1', title: 'Een', signUpSheet: sheet }, { id: 's2', title: 'Twee', signUpSheet: { ...sheet, allowMembersToChangeGroups: false } }, { id: 's3', title: 'Drie', signUpSheet: sheet }] }) : /\/groups\?/.test(u) ? answer(200, { results: [g('a', 's1', ['_9_1']), g('b', 's1', []), g('c', 's2', ['_9_1']), g('d', 's2', []), g('e', 's3', []), g('f', 's3', [], { isShowSignUp: false })] }) : answer(200, { id: '_9_1', givenName: 'Noor', familyName: 'Peeters' }));
  const by = Object.fromEntries((await groups('_1_1', '_9_1')).map((x) => [x.id, [x.mine, x.canJoin, x.canSwap, x.canLeave]]));
  assert.deepEqual(by.a, [true, false, false, true]); assert.deepEqual(by.b, [false, false, true, false]); assert.deepEqual(by.c, [true, false, false, false]); assert.deepEqual(by.d, [false, false, false, false]); assert.deepEqual(by.e, [false, true, false, false]); assert.equal(by.f, undefined);
});
