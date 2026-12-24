import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__READONLY__ = false; globalThis.location = { origin: 'https://toledo.kuleuven.be' };
const { pretend } = await import('../src/data/pretend.js'), { setClock } = await import('../src/ui/util.js'), N = await import('../src/net.js'), S = await import('../src/data/sport.js');
setClock(() => new Date(2026, 8, 29, 9, 0).getTime());
const NONE = {}; let log = [], change = () => NONE; // what Sport answers instead, or NONE
globalThis.chrome = { runtime: { sendMessage: async (m) => { log.push([m.method || m.op, decodeURIComponent(String(m.url || '').replace(N.SPORT, ''))]); const r = change(m); return r === NONE ? pretend(m) : r; } } };
const free = async () => { const m = await S.mine(); return (await S.sessions()).find((x) => !x.walk && x.free > 0 && !m.l.some((y) => y.id === x.id)); };

test('what may be asked at Sport, and what gets your key', () => {
  assert.equal(N.allowed('POST', N.SPORT + '/participations'), true); assert.equal(N.changes('POST', N.SPORT + '/participations') !== '', true); assert.equal(N.changes('DELETE', N.SPORT + '/participations/12') !== '', true);
  for (const [m, p] of [['DELETE', '/participations'], ['DELETE', '/participations/1/x'], ['PUT', '/participations/1'], ['POST', '/sales'], ['POST', '/cart-items'], ['GET', '/sales']]) assert.equal(N.allowed(m, N.SPORT + p), false, m + p);
  assert.equal(N.keyed(N.SPORT + '/subscribers?s=1'), true); assert.equal(N.keyed(N.SPORT + '/bookings/schedule-bookings'), false); assert.equal(N.keyed('https://toledo.kuleuven.be/participations'), false);
});
test('your sessions: only those you are in, also a field that is not in the schedule', async () => {
  const m = await S.mine(); assert.deepEqual(m.l.map((x) => x.p), [401, 402]); assert.equal(m.l[1].name, 'Padel'); assert.equal(m.cards[0].name, 'Sportkaart student');
});
test('signing up says so only when Sport has you on its list, and never twice', async () => {
  const x = await free(); await S.enrol(x); assert.ok((await S.mine()).l.some((y) => y.id === x.id));
  log = []; await S.enrol(x); assert.equal(log.filter(([m]) => m === 'POST').length, 0);
  const mine = (await S.mine()).l.find((y) => y.id === x.id); await S.quit(mine); assert.ok(!(await S.mine()).l.some((y) => y.id === x.id));
  change = (m) => (m.method === 'POST' ? { status: 201, text: '{}', type: 'application/json' } : NONE); await assert.rejects(S.enrol(x), /niet bevestigd/); change = () => NONE;
});
test('why Sport refuses, a session that ended, and a core that does not know the question', async () => {
  const x = await free(); change = (m) => (m.method === 'POST' ? { status: 409, text: '{"message":"Te vroeg."}', type: 'application/json' } : NONE); await assert.rejects(S.enrol(x), (e) => e.nl === 'KU Leuven Sport zegt: Te vroeg.');
  change = (m) => (m.op === 'sportme' ? { id: 0 } : NONE); await assert.rejects(S.mine(), (e) => e.auth && e.at === 'sport');
  change = (m) => (m.op === 'sportme' ? undefined : NONE); await assert.rejects(S.mine(), (e) => e.old && !e.auth); change = () => NONE;
  change = (m) => (/subscribers/.test(m.url) ? { status: 500, text: '', type: '' } : NONE); assert.equal((await S.mine()).cards, null); change = () => NONE;
});
