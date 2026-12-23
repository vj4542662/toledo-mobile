/* The survey about your courses (KU Loket 0171): which questionnaires wait for you, their questions, and sending your answers. */
import { get, list, put, rows, str, yes } from './loket.js';

const S = 'ZC_EO_STUDEVAL_SRV', NONE = '00000000', uniq = (l) => [...new Set(l.filter(Boolean))];
export async function all() {
  return rows(await get(S, 'QuestionnaireMasters?$expand=CourseSet,ActivitySet,TeacherSet,FormatSet')).map((x) => {
    const c = list(x.CourseSet)[0] || {}, t = list(x.TeacherSet)[0] || {}, all = yes(x.anonymous), cp = str(x.objid_cp);
    return { id: str(x.appraisalid), sm: str(x.objid_sm), code: str(c.ects_sm), t: str(c.description_sm), sp: parseInt(c.stp_sm, 10) || 0, who: all ? '' : [str(t.firstname_cp), str(t.lastname_cp)].filter(Boolean).join(' '), kind: uniq(list(x.FormatSet).map((f) => str(f.description_cat))).join(', '), about: uniq(list(x.ActivitySet).filter((a) => all || cp === NONE || str(a.objid_cp) === cp).map((a) => str(a.description_d))), done: str(x.status_document) !== '4' };
  }).filter((x) => x.id).sort((a, b) => a.t.localeCompare(b.t, 'nl') || !!a.who - !!b.who || a.who.localeCompare(b.who, 'nl'));
}
const opts = (x) => list(x.AnswerOptionSet).map((o) => ({ v: Number(o.value_eid), t: str(o.value_text), o: str(o.objid_9v) })).sort((a, b) => a.v - b.v);
/** the questions in KU Loket's order: about each part or teacher first, then the general ones, then what you write yourself.
    A question with one answer is not shown: KU Loket ticks it to know that the questionnaire was for you */
export async function questions(id) {
  const d = ((await get(S, `QuestionnaireDetails('${encodeURIComponent(id)}')?$expand=QuestionFixedSet/AnswerOptionSet,QuestionVariableSet/AnswerOptionSet`)) || {}).d || {}, l = [];
  list(d.QuestionVariableSet).forEach((x) => l.push({ e: str(x.element_id), o: str(x.objid_9v), t: str(x.question_text), kind: 'scale', opts: opts(x) }));
  list(d.QuestionFixedSet).forEach((x) => { const o = opts(x), q = { e: str(x.element_id), o: NONE, t: str(x.question_text) }; if (yes(x.layout_text)) l.push({ ...q, kind: 'text', opts: [] }); else if (o.length === 1) l.push({ ...q, kind: 'mine', opts: o }); else if (o.length) l.push({ ...q, kind: 'scale', opts: o }); });
  return { done: str(d.status_document) === '5', l: l.map((q) => ({ ...q, id: `${q.e}-${q.o}` })) };
}
/** what goes out: 0 = no opinion */
export const answers = (l, v) => l.map((q) => ({ element_id: q.e, objid_9v: q.o, answer: q.kind === 'mine' ? '1' : q.kind === 'text' ? String(v[q.id] || '').trim().slice(0, 1000) : String(v[q.id] || 0) }));
export const send = (id, l, v) => put(S, 'POST', 'Answers', { appraisalid: id, AnswerContentSet: answers(l, v) });
/** this one is not for you: you never had this teacher */
export const skip = (id, l) => put(S, 'POST', 'Answers', { appraisalid: id, AnswerContentSet: l.filter((q) => q.kind === 'mine').map((q) => ({ element_id: q.e, objid_9v: q.opts[0].o, answer: '0' })) });
/** who to mail with a question about it */
export async function help(sm) { return str((((await get(S, `VariableTexts(acad_year='9999',ID='${encodeURIComponent(sm)}',subproces='eva_opo_info_email',type='typ',subtype='subtype')`)) || {}).d || {}).text); }
