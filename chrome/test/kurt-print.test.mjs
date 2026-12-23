import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__READONLY__ = false;
const K = await import('../src/data/kurt.js'), R = await import('../src/data/print.js'), N = await import('../src/net.js'), { setClock } = await import('../src/ui/util.js');

test('KURT names in Dutch', () => {
  assert.equal(K.nameOf('Agora - Silent Study Seat 111'), 'Plaats 111'); assert.equal(K.seatNo('CBA - Boekenzaal Seat 109'), '109');
  assert.equal(K.isRoom('Agora 02.14 - Tulp'), true); assert.equal(K.roomCode('Agora 02.14 - Tulp'), '02.14'); assert.equal(K.isRoom('Agora - Study Seat 4'), false);
  for (const [raw, name] of [['Erasmushuis Groepswerklokaal 3', 'Groepslokaal 3'], ['FBIB Groepswerklokaal 1', 'Groepslokaal 1'], ['EBIB BIBSEM7', 'EBIB BIBSEM7']]) { assert.equal(K.nameOf(raw), name); assert.equal(K.isRoom(raw), true); }
  assert.equal(K.roomCode('2Bergen groepswerklokaal 04.C1 - Pons'), '04.C1');
});
test('a booking until midnight ends on the next day', () => {
  setClock(() => new Date(2026, 11, 23, 14, 0).getTime());
  const b = K.booking({ id: 1, resourceId: 9, resourceName: 'Agora - Study Seat 4', startDate: '2026-12-23', startTime: '20:00:00', endDate: '2026-12-24', endTime: '00:00:00', status: 'Booked' });
  assert.equal(b.to, 1440); assert.equal(b.end, new Date(2026, 11, 24).getTime()); assert.equal(b.state, '');
  const x = K.body({ id: 9, raw: 'Agora - Study Seat 4', unit: 'Agora' }, '2026-12-23', 1200, 1440, [{ uid: 'R1', email: 'a@b.be' }]);
  assert.deepEqual([x.startTime, x.endDate, x.endTime, x.subject], ['20:00', '2026-12-24', '00:00', 'Agora - Study Seat 4']);
});
test('free hours, ends and the closest choice', () => {
  setClock(() => new Date(2026, 11, 23, 11, 20).getTime());
  const s = K.slots('CCCCCCCCAAAAABAAAABCCCCC', '2026-12-23');
  assert.deepEqual(K.starts(s), [660, 720, 840, 900, 960, 1020]); // 8 to 10 is over, the hour that is going on still counts
  assert.deepEqual(K.ends(s, 840, 120), [900, 960]);
  assert.deepEqual(K.fit(s, 780, 900), { from: 840, to: 960 }); assert.deepEqual(K.fit(s, 660, 840), { from: 660, to: 780 });
  assert.equal(K.slots('BBBB', '2026-12-24', [0, 360]).l[0].free, true);
});
test('opening hours', () => {
  const at = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
  assert.equal(K.openAt({ hours: '08:00 - 00:00' }, at(23, 30)).t, 'Sluit om 24:00'); assert.equal(K.openAt({ hours: '08:00 - 22:00' }, at(7)).t, 'Opent om 08:00'); assert.equal(K.openAt({ hours: 'Closed' }, at(9)).open, false);
});
test('Print: numbers and days', () => {
  assert.equal(R.num('€1,087'), 1087); assert.equal(R.num('€ 0,05'), 0.05); assert.equal(R.num(''), null);
  assert.equal(R.when('Nov 25, 2026 12:05:09 AM'), new Date(2026, 10, 25, 0, 5, 9).getTime()); assert.equal(R.queueName('icts-s-prt6\\KULeuvenBlack_A4_Double-Sided'), 'A4, zwart-wit, dubbelzijdig');
  assert.equal(R.countPages(new TextEncoder().encode('<</Type/Pages/Count 24>> /Count 3')), 24);
});
test('only what is on the list, and it is known what changes something', () => {
  const A = N.PRINT + '/app?service=', c = A + 'direct/1/UserReleaseJobs/$ReleaseStationJobs.cancel&sp=S12';
  assert.ok(N.allowed('GET', A + 'page/UserSummary')); assert.equal(N.changes('GET', A + 'page/UserSummary'), ''); assert.ok(N.changes('GET', c)); assert.ok(N.changes('GET', c.replace(/\$/g, '%24')));
  for (const u of [A + 'direct/1/Home/$Header.logoutLink', A + 'page/UserSummary&x=ReleaseStationJobs.cancel', N.PRINT + '/app', N.PRINT + '/Shibboleth.sso/Logout', N.KURT + '/api/reservations/1/x', N.KURT + '/login']) assert.ok(!N.allowed('GET', u), u);
  assert.ok(N.changes('POST', N.KURT + '/api/reservations/')); assert.ok(N.allowed('GET', N.KURT + '/api/participants/a%40b.be')); assert.equal(N.changes('GET', N.KURT + '/api/reservations'), '');
});
