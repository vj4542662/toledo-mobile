import test from 'node:test';
import assert from 'node:assert/strict';
import { homeOf, original, toPath, toUrl } from '../src/ext/routes.js';
import { safe } from '../src/ui/util.js';

const U = 'https://ultra.edu.kuleuven.cloud', P = 'https://toledo.kuleuven.be';
test('every path of ours comes back from its address', () => {
  for (const p of ['/', '/agenda', '/agenda/week/2026-12-22', '/updates/abc', '/vakken', '/inschrijven', '/isp', '/isp/vakken', '/examens', '/studie', '/loket', '/loket/zr_1015', '/lokaal/40000012', '/zoek/micro%20eco', '/instellingen', '/meldingen', '/profiel', '/studieplek', '/studieplek/groep/3', '/printen', '/alma/alma-2', '/sport/velden', '/attesten', '/vragen', '/vragen/isp/later',
    '/vak/_1_1/inhoud', '/vak/_1_1/inhoud/_22_1', '/vak/_1_1/inhoud/bestanden', '/vak/_1_1/kalender', '/vak/_1_1/aankondigingen/_5_1', '/vak/_1_1/discussies/_6_1', '/vak/_1_1/cijfers', '/vak/_1_1/berichten/_7_1', '/vak/_1_1/groepen', '/berichten', '/berichten/_7_1', '/cijfers', '/groepen']) {
    const u = toUrl(p, { fresh: () => true });
    assert.equal(new URL(u).origin, homeOf(p), p);
    assert.equal(decodeURIComponent(toPath(u)), decodeURIComponent(p), u);
  }
});
test('addresses of the original', () => {
  const T = [
    [P + '/portal/', '/'], [P + '/portal', '/'], [P + '/portal/#/home', '/'], [P + '/portal/#/iets', '/'], [P + '/studentenhandleiding-toledo', null],
    [U + '/ultra/stream', '/'], [U + '/ultra/course', '/vakken'], [U + '/ultra/calendar', '/agenda'], [U + '/ultra/profile', null], [U + '/ultra/stream/notification/settings', null], [U + '/webapps/x', null],
    [U + '/ultra/courses/_1_1/outline', '/vak/_1_1/inhoud'], [U + '/ultra/courses/_1_1/outline/', '/vak/_1_1/inhoud'], [U + '/ultra/courses/_1_1/engagement', '/vak/_1_1/discussies'],
    [U + '/ultra/courses/_1_1/outline/edit/document/_2_1?courseId=_1_1', '/vak/_1_1/inhoud/_2_1'], [U + '/ultra/courses/_1_1/document/_2_1', '/vak/_1_1/inhoud/_2_1'], [U + '/ultra/courses/_1_1/outline/file/_2_1', '/vak/_1_1/inhoud/_2_1'],
    [U + '/ultra/courses/_1_1/discussion/_2_1?view=discussions', '/vak/_1_1/discussies/_2_1'], [U + '/ultra/courses/_1_1/announcements/announcement-detail?courseId=_1_1&announcementId=_9_1', '/vak/_1_1/aankondigingen/_9_1'],
    [U + '/ultra/redirect?redirectType=nautilus&courseId=_1_1&contentId=_3_1&parentId=_2_1', '/vak/_1_1/inhoud/_3_1'], [U + '/ultra/courses/_1_1/messages/edit/_7_1?courseId=_1_1', '/vak/_1_1/berichten/_7_1'],
    [U + '/ultra/organizations/_1_1/outline/file/_2_1', '/vak/_1_1/inhoud/_2_1'], [U + '/ultra/organizations/_1_1/outline', '/vak/_1_1/inhoud'], [U + '/ultra/organizations/_1_1', '/vak/_1_1/inhoud'],
    [U + '/ultra/courses/_1_1/assessment/_4_1/overview?courseId=_1_1', null], [U + '/ultra/courses/_1_1/outline/assessment/_4_1/overview', null], [U + '/ultra/courses/_1_1/groups/enrollments', null], [U + '/ultra/courses/_1_1/outline/attendanceGrade?courseId=_1_1', null], [U + '/ultra/courses/_1_1/outline/booksAndTools', null],
    ['https://elders.be/ultra/course', null], ['geen adres', null],
  ];
  for (const [u, p] of T) assert.equal(toPath(u), p, u);
});
test('a course opens through the sign-in link when the session is old or its number is unknown', () => {
  const x = { lu: () => 'ULTRA-B-KUL-D0X00A-2627', fresh: () => false, any: () => 'ULTRA-B-KUL-D0X00A-2627' };
  const u = toUrl('/vak/_1_1/cijfers', x);
  assert.match(u, /ultraLink\?batchUid=ULTRA-B-KUL-D0X00A-2627#tmx=/);
  assert.equal(toPath(U + '/ultra/courses/_1_1/outline' + new URL(u).hash), '/vak/_1_1/cijfers');
  const v = toUrl('/vak/ULTRA-B-KUL-D0X00A-2627/inhoud/_2_1', {});
  assert.equal(toPath(U + '/ultra/courses/_8_1/outline' + new URL(v).hash), '/vak/_8_1/inhoud/_2_1');
  assert.equal(toPath(U + '/ultra/courses/_1_1/outline' + new URL(toUrl('/berichten', x)).hash), '/berichten');
});
test('off keeps you on the same page', () => {
  assert.equal(original('/vak/_1_1/cijfers'), U + '/ultra/courses/_1_1/grades');
  assert.equal(original('/isp'), P + '/portal/#/home');
  for (const p of ['/vak/_1_1/discussies/_2_1', '/vak/_1_1/aankondigingen/_9_1', '/vak/_1_1/berichten/_7_1', '/vak/_1_1/kalender']) assert.equal(toPath(original(p)), p);
});
test('what you look for may hold any sign', () => {
  for (const q of ['50%', 'a/b', 'wat?', 'c#', '100% zeker / of niet?']) {
    const p = '/zoek/' + encodeURIComponent(q), back = toPath(toUrl(p));
    assert.equal(back, p); assert.equal(safe(back.split('?')[0].split('/')[2]), q);
    assert.equal(toPath(toUrl(back)), p); // and once more after a reload
  }
  assert.equal(safe('50%'), '50%');
});
