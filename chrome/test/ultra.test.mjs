import test from 'node:test';
import assert from 'node:assert/strict';
import { tree, userOf } from '../src/data/ultra.js';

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
