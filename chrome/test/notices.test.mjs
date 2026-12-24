import test from 'node:test';
import assert from 'node:assert/strict';
import { ispState, ispTodo, notices } from '../src/ui/notices.js';

const D = (s) => new Date(s + 'T00:00').getTime(), H = 36e5;
const isp = (x) => ({ year: '2026', status: 'NI', state: 'open', date: D('2026-10-07'), sp: { s1: 30, s2: 24, y: 6 }, opens1: D('2026-09-09'), closes1: D('2026-10-07'), opens2: D('2027-02-05'), closes2: D('2027-02-24'), series: { left: 0, state: 'open' }, ...x });
const at = (s) => D(s) + 10 * H;

test('an ISP that still has to go in counts down, and gets louder in the last week', () => {
  const a = ispState(isp(), at('2026-09-20')), b = ispState(isp(), at('2026-10-05')), c = ispState(isp(), at('2026-10-07'));
  assert.equal(a.open, true); assert.equal(a.n, 17); assert.equal(a.tone, 'warn'); assert.match(a.title, /nog 17 dagen/);
  assert.equal(b.tone, 'bad'); assert.match(c.title, /vandaag nog/);
});
test('a submitted ISP is final: nothing invites you to change it', () => {
  for (const status of ['IG', 'IB', 'GG']) {
    const s = ispState(isp({ status }), at('2026-09-30'));
    assert.equal(s.open, false, status); assert.match(s.text, /definitief/); assert.match(s.text, /5 februari/); assert.equal(s.act, 'ISP bekijken');
    assert.equal(notices({ isp: isp({ status }) }, at('2026-10-01')).filter((x) => /^isp/.test(x.id)).length, 0, status);
  }
});
test('in February an approved ISP can change, and only the second semester', () => {
  const feb = { status: 'GG', date: D('2027-02-24') }, s = ispState(isp(feb), at('2027-02-10'));
  assert.equal(s.open, true); assert.equal(s.second, true); assert.match(s.title, /24 februari/); assert.match(s.text, /tweede semester/);
  assert.equal(ispState(isp({ ...feb, status: 'IG' }), at('2027-02-12')).open, false);
});
test('between the periods it says when it opens again; a missed deadline is said out loud', () => {
  const next = { state: 'next', date: D('2027-02-05') };
  assert.match(ispState(isp({ ...next, status: 'GG' }), at('2026-12-22')).text, /vanaf .*5 februari/);
  const miss = ispState(isp(next), at('2026-10-20')); assert.equal(miss.tone, 'bad'); assert.match(miss.text, /ISP-verantwoordelijke/);
  assert.match(ispState(isp({ state: 'closed', status: 'GG', date: 0 }), at('2027-03-20')).text, /ISP-verantwoordelijke/);
});
test('what is left to do is named, and exam moments get their own notice once the ISP is in', () => {
  const ex = [{ id: 'e', title: 'Statistiek II', start: 0, choose: { until: D('2026-10-07'), n: 2 } }];
  assert.deepEqual(ispTodo(isp({ series: { left: 1, state: 'open' } }), ex, at('2026-09-22')), ['1 lesreeks kiezen', '1 examenmoment kiezen']);
  assert.match(notices({ isp: isp(), exams: ex }, at('2026-09-22'))[0].text, /examenmoment/);
  const l = notices({ isp: isp({ status: 'IG' }), exams: ex }, at('2026-09-22')); assert.equal(l.length, 1); assert.match(l[0].title, /Statistiek II/);
});
test('a date far away says its year, an exam next month does not', async () => {
  const { dLong, now, setClock } = await import('../src/ui/util.js'), was = now(); setClock(() => new Date(2026, 11, 24, 12).getTime());
  assert.deepEqual([new Date(2027, 0, 12), new Date(2027, 8, 14), new Date(2025, 2, 3), new Date(2026, 1, 3)].map((d) => dLong(d.getTime())), ['dinsdag 12 januari', 'dinsdag 14 september 2027', 'maandag 3 maart 2025', 'dinsdag 3 februari']); setClock(() => was);
});
