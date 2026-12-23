/* Enrolling again for the next year, against pretend answers (data/pretend-reenrol.js): nothing is made before you begin, and nothing is handed in unless you ask */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { odata, reset } from '../src/data/pretend-loket.js';
import { now as kept } from '../src/data/pretend-reenrol.js';

globalThis.__READONLY__ = false;
let asked = [];
globalThis.location = { origin: 'https://toledo.kuleuven.be', href: 'https://toledo.kuleuven.be/portal/' };
globalThis.fetch = async (url, { method, headers = {}, body }) => {
  const u = new URL(url), json = (b, status = 200, h = {}) => new Response(status === 204 ? null : JSON.stringify(b), { status, headers: { 'content-type': 'application/json', ...h } }); if (!u.pathname.includes('/odata/')) return json({});
  const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1] + u.search), f = body && JSON.parse(body); asked.push([headers['X-HTTP-Method'] || method, p.split(/[?&]sap-client/)[0], f]); const r = odata(method, p, headers, f); return r ? json(r.body, r.status, r.token ? { 'x-csrf-token': r.token } : {}) : json({}, 404);
};
const N = await import('../src/net.js'), R = await import('../src/data/reenrol.js'), M = await import('../src/data/mine.js');
globalThis.chrome = { runtime: { sendMessage: ({ op, ...q }) => N.direct(q) } };
beforeEach(() => { reset(); asked = []; });
const sent = () => asked.filter(([how]) => !['GET', 'HEAD'].includes(how)), S = { id: '50000050', y: '2027' };
const begun = async () => { await R.begin(S); return (await R.home())[0]; };

test('where you stand: not begun and closed, and looking makes nothing', async () => {
  const [a, b] = await R.home(); assert.deepEqual([a.state, a.parts, a.before, a.done], ['new', [], ['Bachelor in de handelswetenschappen (Brussel)'], false]);
  assert.deepEqual([b.state, b.no, b.done, b.steps.length], ['closed', 'Op dit moment van het jaar kan je je niet herinschrijven.', true, 5]); assert.deepEqual(sent(), []);
  const x = await begun(); assert.deepEqual([x.state, x.mail, x.back, R.ready(x)], ['busy', 1, false, false]); assert.deepEqual(x.parts.map((p) => [p.own, p.ok, p.free]), [['gegevens', false, false], ['studie', false, false], ['privacy', false, false], ['', false, true]]);
});
test('a study with a phase and options: only what goes together can be chosen', async () => {
  await begun(); const d = await R.study(S); assert.deepEqual([d.list, d.offer.length, d.offer[0].raw.moduleGroupingId], [[], 4, '']);
  const c = await R.offer(S, d.offer[0].id); assert.deepEqual(await R.phases(S, c), { list: ['02', '03'], phase: '', teach: false, show: true });
  const own = await R.options(S, c, '02', false); assert.deepEqual(R.follow(own), ['60000001']); assert.deepEqual(R.further(own, ['60000001']).map((o) => o.id), ['60000004', '60000005']);
  const all = await R.options(S, c, '02', true); assert.ok(asked.at(-1)[1].includes('moduleGroupingId eq null')); assert.deepEqual(R.further(all, ['60000002']).map((o) => o.t), ['Tweede taal: Frans']); assert.deepEqual(R.follow(all, ['60000002']), ['60000002', '60000004']); assert.equal(R.combined(all, ['60000002']), null);
  const on = ['60000003', '60000005'], set = R.combined(all, on); assert.equal(set.id, '55000005');
  await R.keep(S, c, { phase: '03', show: true, picks: on.map((i) => all.find((o) => o.id === i)), set }); const [how, path, f] = sent().at(-1);
  assert.deepEqual([how, path, f.programmeId, f.phase, f.phaseVisible, f.moduleGroupingId, f.option1, f.option2, f.option3, f.academicYear], ['POST', 'ZC_HERINSCHRIJVING_SRV/ChoiceOfStudySet', '51016899', '03', true, '55000005', 'Internationaal zakenwezen', 'Tweede taal: Spaans', '', '2027']);
  const [m] = (await R.study(S)).list; assert.deepEqual([m.ok, m.opts, m.phase, m.seen], [true, ['Internationaal zakenwezen', 'Tweede taal: Spaans'], '03', true]); await R.drop(S, m); assert.deepEqual([sent().at(-1)[0], (await R.study(S)).list.length], ['DELETE', 0]);
});
test('a study with school subjects, and one that needs nothing more', async () => {
  await begun(); const c = await R.offer(S, '51016920'), p = await R.phases(S, c); assert.deepEqual([p.list, p.phase, p.teach], [[], '01', true]);
  const l = await R.subjects(); await R.keep(S, c, { phase: '01', teach: [l[0], l[2]] }); assert.deepEqual((await R.study(S)).list[0].teach, ['Economie', 'Wiskunde']);
  const e = await R.offer(S, '51016930'); assert.equal(e.ok, true); await R.keep(S, e); assert.equal((await R.study(S)).list.length, 2); assert.equal(R.further([], []).length, 0);
});
test('your data and the privacy questions of the new year, apart from those of now', async () => {
  await begun(); const at = { ...S, t: 'KU Leuven' }, [d] = await M.details(at, 'HIN'); assert.deepEqual([d.kot, d.show.kot, !!d.text.kot], ['', true, true]); assert.ok(asked.some(([, p]) => p.includes("PersonalInfoSet(toepassing='HIN'")));
  await M.saveDetails(at, { gsm: '0470 00 00 09' }, 'HIN'); assert.deepEqual([sent().at(-1)[2].toepassing, sent().at(-1)[2].confirmed, kept().seen], ['HIN', false, false]);
  await M.saveDetails(at, { kot: 'weet', seen: true }, 'HIN'); const f = sent().at(-1)[2]; assert.deepEqual([f.opKotMisschien, f.opKotJa, f.confirmed, f.gsm], [true, false, true, '0470 00 00 09']); assert.equal((await M.details(at, 'HIN'))[0].kot, 'weet'); assert.equal((await M.details())[0].kot, 'ja');
  const v = await M.privacyOf(at, 'HIN'); assert.deepEqual(v.list.map((q) => q.v), ['', '-', '', '']); await M.savePrivacy(at, Object.fromEntries(v.list.map((q) => [q.k, 'X'])), 'HIN');
  assert.match(sent().at(-1)[1], /PrivacySet\(username='1',institution='50000050',toepassing='HIN'\)/); assert.equal(sent().at(-1)[2].academicYear, '2027'); assert.deepEqual((await M.privacy())[0].list.map((q) => q.v), ['X', '-', 'X', '']); assert.deepEqual((await R.home())[0].parts.map((p) => p.ok), [true, false, true, false]);
});
test('handing in: only when it is complete, and only once', async () => {
  await begun(); await assert.rejects(R.handIn(S), (e) => /nog niet volledig/.test(e.nl)); assert.equal(kept().status, '005');
  Object.assign(kept(), { seen: true }); ['stud_restaurant', 'second_educ', 'stud_assoc_welc', 'stud_assoc_photo'].forEach((k) => { kept().priv[k] = '-'; }); await R.keep(S, await R.offer(S, '51016930')); const x = (await R.home())[0]; assert.equal(R.ready(x), true);
  const o = await R.overview(S); assert.deepEqual([o.name, o.nr, o.list.map((y) => y.t), o.extras], ['Lotte Vermeulen', 'r0000001', ['Schakelprogramma handelsingenieur'], []]);
  asked = []; await R.handIn(S); assert.deepEqual(sent(), [['MERGE', "ZC_HERINSCHRIJVING_SRV/ApplicationSet(institution='50000050',academicYear='2027')", { institution: '50000050', academicYear: '2027', status: '010', statusName: '' }]]); assert.equal((await R.home())[0].state, 'sent');
  asked = []; await assert.rejects(R.handIn(S), (e) => /al ingediend/.test(e.nl)); assert.deepEqual(sent(), []);
});
test('sent back for a change: it may be handed in again', async () => {
  await begun(); Object.assign(kept(), { status: '030', seen: true }); const [x] = await R.home(); assert.deepEqual([x.state, x.back], ['busy', true]);
  assert.match(R.page(S, 'chat'), /zc_oi_appl_chat\/index\.html\?.*institution=50000050&academicyear=2027&toepassing=hin$/); assert.match(R.page(S, 'stud'), /zc_hi_stud\//);
});
