/* Handing in an assignment, with the same requests Toledo's own page sends: every file goes up first, then an attempt is opened (or the one
   you had already started is used), the files are put in it, and only the very last request hands it in. */
import { allowed, ask, NetError, sendFile, ULTRA } from '../net.js';
import { toHtml } from '../ui/clean.js';
import { get, soft, write, xsrf } from './ultra.js';

const V1 = '/learn/api/v1/', LINK = 'resource/x-bb-asmt-test-link', BOX = 'resource/x-bb-assessment', str = (v) => String(v == null ? '' : v).trim(), ms = (v) => (typeof v === 'number' ? v : Date.parse(v || '') || 0);
const state = (a) => str(a && a.status).replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase(), isDraft = (a) => /^(IN_PROGRESS|NOT_STARTED|SUSPENDED|NOT_ATTEMPTED)?$/.test(state(a));
const attempts = async (pk, col) => { const l = await get(`${V1}courses/${pk}/gradebook/columns/${col}/attempts`); return (l && (l.results || (l.lookup && Object.values(l.lookup).flat()))) || []; };
const at = (pk, id) => `${V1}courses/${pk}/gradebook/attempts/${id}`;
const plain = (h) => str(h).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
/** only paragraphs and line breaks: then it can be changed in our box without losing anything */
const simple = (h) => !/<(?!\/?(p|br|div|span|a)\b)/i.test(str(h)) && !/data-bbfile/i.test(str(h));

function shape(a) {
  const r = a.attemptReceipt || {}, s = a.studentSubmission || {}, html = str(s.rawText || s.displayText), g = a.displayGrade || {}, files = Array.isArray(a.studentSubmissionFiles) ? a.studentSubmissionFiles : [];
  return { id: a.id, sent: !isDraft(a), on: isDraft(a) ? 0 : ms(r.submissionDate || a.attemptDate || a.modifiedDate || a.modified), receipt: str(r.receiptId), size: Number(r.submissionTotalSize) || 0, late: !!a.isLate || !!a.late, html, text: plain(html), simple: simple(html), score: state(a) === 'COMPLETED' ? str(g.text || g.score) : '', raw: files,
    files: files.map((f) => { const x = f.file || f, u = str(f.viewUrl || x.viewUrl || x.permanentUrl || x.webLocation); return { name: str(f.fileName || f.name || x.fileName), size: Number(x.fileSize || f.fileSize) || 0, url: /^(https?:|\/)/.test(u) ? new URL(u, ULTRA + '/').href : '' }; }).filter((f) => f.name) };
}
/** what an assignment takes, and every attempt of yours, the newest first. why: the reason it can only be handed in on Toledo's own page */
export async function assignment(pk, id, col) {
  const [c, rows, m] = await Promise.all([get(`${V1}courses/${pk}/contents/${id}`), attempts(pk, col), soft(get('/learn/api/public/v1/uploads/settings'))]);
  const o = (c && c.contentDetail && c.contentDetail[LINK]) || {}, t = o.test, d = (t && t.deploymentSettings) || {}, a = { ...o.assessment, ...(t && t.assessment) }, kind = str((o.gradingColumn || {}).assessmentSubtype || a.subtype);
  const mine = await Promise.all(rows.map(async (x) => shape({ ...x, ...((await soft(get(at(pk, x.id) + '?expand=viewUrl'))) || {}) }))), tries = Number(d.attemptCount) || 0;
  const timed = Object.entries(d).some(([k, v]) => /time.?limit/i.test(k) && Number(v) > 0), sent = mine.filter((x) => x.sent).sort((x, y) => y.on - x.on), draft = mine.find((x) => !x.sent) || null;
  // text between the questions counts as a question too, hasAnswerableQuestions tells them apart. Without either we can't tell, so then we don't
  const asks = a.hasAnswerableQuestions != null ? !!a.hasAnswerableQuestions : a.questionCount != null ? a.questionCount > 0 : null;
  const why = !t || asks === null ? 'onbekend' : kind && !/assignment/i.test(kind) ? 'test' : asks ? 'vragen' : c.isGroupContent ? 'groep' : d.isPasswordRequired || d.isSecureBrowserRequiredToTake || d.isWebcamRequired ? 'beveiligd' : timed ? 'tijd' : draft && !draft.simple ? 'opmaak' : '';
  return { col, why, sent, draft, tries, left: tries > 0 ? Math.max(0, tries - sent.length) : Infinity, files: d.allowFileSubmission !== false, text: d.allowTextSubmission !== false, noLate: !!d.isLateAttemptCreationDisallowed, safe: !!(o.safeAssignOptions && o.safeAssignOptions.checkAttempts), max: Number(m && m.maxUploadSizeInBytes) || 0 };
}

const made = new Set(); // the attempts we opened ourselves
const not = (nl, e) => new NetError(str(e && e.message) || nl, { nl: `${nl} Er is niets ingediend.`, status: e && e.status, auth: e && e.auth });
/** hands in. s: what assignment() gave, files: File[], keep: files that were already in your attempt, text: what you typed. step(text, part) tells how far it is.
    Gives the attempt with its receipt. Until the last request nothing has been handed in, and every error before it says so */
export async function handIn(pk, s, { files = [], keep = [], text = '' }, step = () => {}) {
  if (!allowed('POST', `${ULTRA}${V1}files`)) throw new NetError('niet op de lijst');
  const up = [], total = files.reduce((n, f) => n + f.size, 0) || 1; let done = 0, id = s.draft && s.draft.id;
  for (const f of files) {
    const name = f.name.normalize('NFC'), form = new FormData(); form.append('file', f, encodeURIComponent(name)); form.append('webLocation', ''); form.append('fileLocation', '');
    const send = async (again) => sendFile(`${ULTRA}${V1}files?expand=mimeType,isMedia`, form, { 'X-Blackboard-XSRF': await xsrf(again) }, (n) => step(`${name} opladen`, (done + n * f.size) / total));
    let r; try { r = await send().catch((e) => { if (e.status === 401 || e.status === 403) return send(true); throw e; }); } catch (e) { throw not(`${name} opladen lukte niet.`, e); }
    if (!r || !r.fileLocation) throw not(`Toledo nam ${name} niet aan.`);
    up.push(r); done += f.size;
  }
  step('Je inzending klaarzetten', 1);
  const html = text.trim() ? toHtml(text) : ''; let d;
  try {
    if (!id) {
      // an attempt is open already: ours, from a time it went wrong, or one you started on Toledo's own page in the meantime
      const x = (await attempts(pk, s.col)).find(isDraft); if (x && !made.has(x.id)) throw new NetError('bezet', { nl: 'Je bent intussen ook op Toledo zelf aan deze opdracht begonnen. Herlaad deze pagina, dan staat dat hier klaar.' });
      if (x) id = x.id;
    }
    if (!id) id = ((await write('POST', `${V1}courses/${pk}/gradebook/columns/${s.col}/attempts`, { scoreProviderHandle: BOX, status: 'IN_PROGRESS', toolAttemptDetail: { [BOX]: { type: 'Test' } } })) || {}).id;
    if (!id) throw new NetError('geen poging');
    made.add(id);
    d = await write('PATCH', at(pk, id) + '?expand=viewUrl', { studentSubmission: { rawText: html }, studentSubmissionFiles: [...keep, ...up.map((file) => ({ file }))] });
  } catch (e) { throw not(e.message === 'bezet' ? e.nl : 'Je inzending klaarzetten lukte niet.', e); }
  const saved = (d && d.studentSubmissionFiles) || [];
  if (saved.length !== keep.length + up.length || d.submissionHasFilePartsWithErrors) throw not(`Toledo bewaarde ${saved.length} van je ${keep.length + up.length} bestanden.`);
  step('Indienen', 1); let bad = null;
  try { await write('PATCH', at(pk, id) + '?autoSubmitted=false&saveBeforeSubmitAndPost=true', { status: 'NEEDS_GRADING', toolAttemptDetail: { [BOX]: { type: 'Test', scoreProviderHandle: BOX } }, studentSubmission: { rawText: html }, studentSubmissionFiles: saved, ...(s.safe ? { submissionParams: { 'mdb-sa': { globalReferenceDatabase: false } } } : {}) }); } catch (e) { bad = e; }
  // Toledo has the last word on whether it is in, also when its answer got lost on the way
  const after = await ask(`${ULTRA}${at(pk, id)}?expand=viewUrl`).catch(() => null);
  if (!after) throw new NetError('onzeker', { nl: 'We weten niet zeker of je inzending is aangekomen. Herlaad deze pagina en kijk of je ontvangstbewijs er staat.', unsure: true });
  if (isDraft(after)) throw not('Toledo diende je inzending niet in.', bad);
  const r = shape(after); return { ...r, on: r.on || Date.now() };
}
