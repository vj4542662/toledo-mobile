import test from 'node:test';
import assert from 'node:assert/strict';
import { groups, joinGroup, startTopic, tree, userOf } from '../src/data/ultra.js';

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
test('which groups you may choose and change to', async () => {
  const sheet = { enrollmentStartDate: '2020-01-01T00:00:00Z', enrollmentEndDate: '2999-01-01T00:00:00Z', allowMembersToChangeGroups: true }, g = (id, set, who, x) => ({ id, title: id, groupSetId: set, isShowSignUp: true, memberships: who.map((userId) => ({ userId })), ...x });
  globalThis.fetch = async (u) => (/groupsets/.test(u) ? answer(200, { results: [{ id: 's1', title: 'Een', signUpSheet: sheet }, { id: 's2', title: 'Twee', signUpSheet: { ...sheet, allowMembersToChangeGroups: false } }, { id: 's3', title: 'Drie', signUpSheet: sheet }] }) : /\/groups\?/.test(u) ? answer(200, { results: [g('a', 's1', ['_9_1']), g('b', 's1', []), g('c', 's2', ['_9_1']), g('d', 's2', []), g('e', 's3', []), g('f', 's3', [], { isShowSignUp: false })] }) : answer(200, { id: '_9_1', givenName: 'Noor', familyName: 'Peeters' }));
  const by = Object.fromEntries((await groups('_1_1', '_9_1')).map((x) => [x.id, [x.mine, x.canJoin, x.canSwap]]));
  assert.deepEqual(by.a, [true, false, false]); assert.deepEqual(by.b, [false, false, true]); assert.deepEqual(by.c, [true, false, false]); assert.deepEqual(by.d, [false, false, false]); assert.deepEqual(by.e, [false, true, false]); assert.equal(by.f, undefined);
});
test('a group that hides its members never says that it is empty', async () => {
  const sheet = (isShowGroupMembers) => ({ enrollmentStartDate: '2020-01-01T00:00:00Z', enrollmentEndDate: '2999-01-01T00:00:00Z', isShowGroupMembers }), g = (id, set, show, who = []) => ({ id, title: id, groupSetId: set, isShowSignUp: true, maximumEnrollment: 9, memberships: who.map((userId) => ({ userId })), signUpSheet: sheet(show) });
  globalThis.fetch = async (u) => (/\/groups\?/.test(u) ? answer(200, { results: [g('a', 's1', false), g('b', 's2', true), g('c', 's3', false, ['_9_1']), g('d', 's4', true, ['_9_1'])] }) : answer(200, { results: [] }));
  assert.deepEqual((await groups('_1_1', '_9_1')).map((x) => x.n), [null, 0, null, 1]);
});
/** answers like Blackboard and keeps what was changed: [method, path, body] */
function box(f) { const log = []; globalThis.fetch = async (u, { method = 'GET', body } = {}) => { const p = u.replace('https://ultra.edu.kuleuven.cloud', ''), j = body && JSON.parse(body); if (p === '/ultra/course') return new Response('x={"xsrf":"tok"}', { headers: { 'content-type': 'text/html' } }); if (method !== 'GET') log.push([method, p.replace('/learn/api/', ''), j]); return f(method, p, j); }; return log; }
test('choosing a group is one request, and Toledo says in words why it refuses', async () => {
  const log = box(() => answer(200, {})); await joinGroup('_1_1', { id: '_5_1' }, '_9_1'); assert.deepEqual(log, [['PUT', 'public/v2/courses/_1_1/groups/_5_1/users/_9_1', {}]]);
  box(() => answer(409, { status: 409, code: 'maximumEnrollmentsExceeded', message: 'x' })); await assert.rejects(joinGroup('_1_1', { id: '_5_1' }, '_9_1'), (e) => /net volzet/.test(e.nl));
});
test('a topic is a discussion with a title and then your question; a second try never makes a second discussion', async () => {
  const me = { id: '_9_1', name: 'Noor' }, F = 'resource/x-bb-forumlink'; let bad = true;
  const log = box((m, p) => (p.endsWith('/contents/INTERACTIVE') ? answer(200, { id: '_3_1' }) : p.endsWith('/contents') ? answer(201, { id: '_4_1', contentDetailUrl: '/learn/api/v1/courses/_1_1/discussionboards/default/forums/_6_1' }) : bad ? answer(500, {}) : answer(201, { id: '_7_1' })));
  await assert.rejects(startTopic('_1_1', 'Vraag', me, '<p>Hoe?</p>'), (e) => e.half && /titel staat er al/.test(e.nl)); bad = false;
  assert.deepEqual(await startTopic('_1_1', 'Vraag', me, '<p>Hoe?</p>'), { id: '_4_1', fid: '_6_1', root: '_7_1' });
  assert.deepEqual(log.map((x) => x[0] + ' ' + x[1]), ['POST v1/courses/_1_1/contents', 'POST v1/courses/_1_1/discussionboards/default/forums/_6_1/messages', 'POST v1/courses/_1_1/discussionboards/default/forums/_6_1/messages']);
  assert.deepEqual([log[0][2].parentId, log[0][2].contentHandler, log[0][2].contentDetail[F].title, log[2][2].subject, log[2][2].body.rawText, log[2][2].parentId], ['_3_1', F, 'Vraag', 'Vraag', '<p>Hoe?</p>', '{unset id}']);
  await startTopic('_1_1', 'Vraag', me, '<p>Nog eens</p>'); assert.equal(log.filter((x) => x[1].endsWith('/contents')).length, 2);
});
test('only a discussion may be made in a course, nothing else', async () => {
  const { direct } = await import('../src/net.js'); box(() => answer(200, {}));
  assert.equal((await direct({ url: 'https://ultra.edu.kuleuven.cloud/learn/api/v1/courses/_1_1/contents', method: 'POST', body: '{"contentHandler":"resource/x-bb-folder"}' })).err, 'niet op de lijst');
});
