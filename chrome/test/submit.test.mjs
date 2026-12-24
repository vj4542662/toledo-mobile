import test from 'node:test';
import assert from 'node:assert/strict';

const U = 'https://ultra.edu.kuleuven.cloud'; let log = [], srv;
globalThis.__READONLY__ = false;
globalThis.location = { origin: U, href: U + '/ultra/courses/_1_1/outline' };
const answer = (v, status = 200) => new Response(typeof v === 'string' ? v : JSON.stringify(v), { status, headers: { 'content-type': typeof v === 'string' ? 'text/html' : 'application/json' } });
globalThis.fetch = async (url, { method = 'GET', body } = {}) => { const p = url.replace(U, ''); if (p === '/ultra/course') return answer('<script>x={"xsrf":"tok"}</script>'); const j = body && JSON.parse(body); if (method !== 'GET') log.push([method, p, j]); const r = srv(method, p, j); return r instanceof Response ? r : answer(r); };
let upload = () => [201, { fileLocation: 'BB1', fileName: 'x' }];
globalThis.XMLHttpRequest = class { upload = {}; open(m, u) { this.u = u; } setRequestHeader(k, v) { (this.h = this.h || {})[k] = v; } send(form) { const f = form.get('file'); log.push(['FILE', this.u.replace(U, ''), decodeURIComponent(f.name), this.h['X-Blackboard-XSRF']]); this.upload.onprogress({ lengthComputable: true, loaded: 1, total: 2 }); const [s, j] = upload(f); this.status = s; this.responseText = JSON.stringify(j); this.onload(); } };
const { assignment, handIn } = await import('../src/data/submit.js');

const LINK = 'resource/x-bb-asmt-test-link', content = (x = {}, a = { hasAnswerableQuestions: false }, d = { attemptCount: 2 }) => ({ id: '_5_1', contentDetail: { [LINK]: { gradingColumn: { assessmentSubtype: 'Assignment' }, test: { assessment: a, deploymentSettings: d } } }, ...x });
/** a pretend Blackboard with one assignment. stuck: it never takes the last step */
function box({ c = content(), at = [], stuck, lose } = {}) {
  const all = at; let n = 10;
  srv = (m, p, j) => {
    if (p.includes('/contents/')) return c; if (p.includes('uploads/settings')) return { maxUploadSizeInBytes: 1000 };
    if (/columns\/_9_1\/attempts$/.test(p)) { if (m === 'GET') return { lookup: { _2_1: all } }; const x = { id: `_${++n}_1`, status: 'IN_PROGRESS' }; all.push(x); return x; }
    const x = all.find((y) => p.includes(`/attempts/${y.id}`)); if (!x) return answer({}, 404); if (m === 'GET') return x;
    if (j.studentSubmissionFiles) x.studentSubmissionFiles = j.studentSubmissionFiles.map((f, i) => (f.id ? f : { id: 'f' + i, fileName: 'bestand ' + i, file: f.file })).slice(lose ? 1 : 0);
    x.studentSubmission = j.studentSubmission; if (j.status && !stuck) Object.assign(x, { status: j.status, attemptDate: '2026-12-24T10:00:00Z', attemptReceipt: { receiptId: 'R1', submissionTotalSize: 5 } }); return x;
  };
  log = []; return all;
}
const file = (name, size = 5) => new File([new Uint8Array(size)], name);

test('files go up first, then the draft, and only the last request hands in', async () => {
  box(); const s = await assignment('_1_1', '_5_1', '_9_1'); assert.deepEqual([s.why, s.left, s.max, s.sent.length], ['', 2, 1000, 0]);
  const steps = [], r = await handIn('_1_1', s, { files: [file('Één.pdf'), file('b.docx')], text: 'Dag\n\n<b>tot' }, (t, p) => steps.push([t, Math.round(p * 100)]));
  assert.deepEqual(log.map((x) => x[0] + ' ' + x[1].replace('/learn/api/v1/', '')), ['FILE files?expand=mimeType,isMedia', 'FILE files?expand=mimeType,isMedia', 'POST courses/_1_1/gradebook/columns/_9_1/attempts', 'PATCH courses/_1_1/gradebook/attempts/_11_1?expand=viewUrl', 'PATCH courses/_1_1/gradebook/attempts/_11_1?autoSubmitted=false&saveBeforeSubmitAndPost=true']);
  assert.deepEqual([log[0][2], log[0][3]], ['Één.pdf', 'tok']); assert.equal(log[3][2].status, undefined); assert.equal(log[3][2].studentSubmission.rawText, '<p>Dag</p><p>&lt;b&gt;tot</p>'); assert.equal(log[4][2].status, 'NEEDS_GRADING'); assert.equal(log[4][2].studentSubmissionFiles[0].id, 'f0');
  assert.deepEqual([r.sent, r.receipt, r.files.length], [true, 'R1', 2]); assert.deepEqual(steps[0], ['Één.pdf opladen', 25]); assert.equal(steps.at(-1)[0], 'Indienen');
});
test('with SafeAssign on, your work is checked but not given to its worldwide collection', async () => {
  const c = content(); c.contentDetail[LINK].safeAssignOptions = { checkAttempts: true }; box({ c }); const s = await assignment('_1_1', '_5_1', '_9_1'); assert.equal(s.safe, true);
  await handIn('_1_1', s, { files: [file('a.pdf')] }); assert.deepEqual(log.at(-1)[2].submissionParams, { 'mdb-sa': { globalReferenceDatabase: false } }); assert.equal(log.at(-2)[2].submissionParams, undefined);
});
test('what you had already started on Toledo is used, with its files', async () => {
  box({ at: [{ id: '_7_1', status: 'InProgress', studentSubmission: { rawText: '<p>Eerste<br>lijn</p>' }, studentSubmissionFiles: [{ id: 'oud', fileName: 'oud.pdf' }] }] });
  const s = await assignment('_1_1', '_5_1', '_9_1'); assert.equal(s.draft.text, 'Eerste\nlijn'); assert.deepEqual([s.left, s.why], [2, '']);
  await handIn('_1_1', s, { files: [file('n.pdf')], keep: s.draft.raw, text: s.draft.text }); assert.ok(!log.some((x) => x[0] === 'POST')); assert.deepEqual(log[1][2].studentSubmissionFiles.map((f) => f.id || 'nieuw'), ['oud', 'nieuw']);
});
test('every mistake before the last step says that nothing was handed in, and stops there', async () => {
  const says = (re) => (e) => re.test(e.nl) && /Er is niets ingediend/.test(e.nl);
  box(); let s = await assignment('_1_1', '_5_1', '_9_1'); upload = () => [413, { message: 'te groot' }]; await assert.rejects(handIn('_1_1', s, { files: [file('a.pdf')] }), says(/a\.pdf opladen lukte niet/)); assert.deepEqual(log.map((x) => x[0]), ['FILE']);
  upload = () => [201, { fileLocation: 'BB1' }]; box({ lose: true }); await assert.rejects(handIn('_1_1', s, { files: [file('a.pdf'), file('b.pdf')] }), says(/bewaarde 1 van je 2/)); assert.ok(!log.some((x) => x[2] && x[2].status === 'NEEDS_GRADING'));
  box({ stuck: true }); await assert.rejects(handIn('_1_1', s, { files: [file('a.pdf')] }), says(/diende je inzending niet in/));
  const all = box(), old = srv; srv = (m, p, j) => { const r = old(m, p, j); if (m === 'PATCH' && j.status) return answer({}, 500); return r; }; // it did arrive, only the answer got lost
  s = await assignment('_1_1', '_5_1', '_9_1'); assert.equal((await handIn('_1_1', s, { files: [file('a.pdf')] })).sent, true); assert.equal(all.length, 1);
});
test('a second try goes on with the attempt that was opened the first time, but never over one you started somewhere else', async () => {
  const all = box({ stuck: true }), s = await assignment('_1_1', '_5_1', '_9_1'); await assert.rejects(handIn('_1_1', s, { files: [file('a.pdf')] })); await assert.rejects(handIn('_1_1', s, { files: [file('a.pdf')] })); assert.equal(all.length, 1);
  box({ at: [{ id: '_99_1', status: 'IN_PROGRESS' }] }); await assert.rejects(handIn('_1_1', { ...s, draft: null }, { files: [file('a.pdf')] }), (e) => /intussen ook op Toledo zelf/.test(e.nl)); assert.ok(!log.some((x) => x[0] === 'PATCH'));
});
test('what only works on the page of Toledo itself is sent there', async () => {
  const why = async (...a) => { box({ c: content(...a) }); return (await assignment('_1_1', '_5_1', '_9_1')).why; };
  assert.equal(await why({}, { hasAnswerableQuestions: true }), 'vragen'); assert.equal(await why({}, { questionCount: 3 }), 'vragen'); assert.equal(await why({}, { hasAnswerableQuestions: false, questionCount: 1 }), ''); assert.equal(await why({}, {}), 'onbekend');
  assert.equal(await why({ isGroupContent: true }), 'groep'); assert.equal(await why({}, undefined, { isPasswordRequired: true }), 'beveiligd'); assert.equal(await why({}, undefined, { timeLimit: 60 }), 'tijd'); assert.equal(await why({ contentDetail: {} }), 'onbekend');
  box({ at: [{ id: '_7_1', status: 'IN_PROGRESS', studentSubmission: { rawText: '<p><strong>vet</strong></p>' } }] }); assert.equal((await assignment('_1_1', '_5_1', '_9_1')).why, 'opmaak');
});
