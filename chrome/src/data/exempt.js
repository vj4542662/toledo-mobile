/* Exemptions at KU Loket: the courses you do not have to take because you did something like it before. One file per study, with your requests in it. */
import { NetError } from '../net.js';
import { get, list, put, rows, str, yes } from './loket.js';

export const S = 'ZC_ST_VRIJ_AANVRAAG_SRV';
const num = (v) => parseFloat(str(v)) || 0, eq = (o) => encodeURIComponent(Object.entries(o).map(([k, v]) => `${k} eq ${typeof v === 'boolean' ? v : `'${v}'`}`).join(' and ')), keyOf = (s, r) => `ModuleRequestSet(courseOfStudy='${s.id}',module='${r.id}',fromAcademicYear='${r.y}')`;
const study = (x) => ({ id: str(x.courseOfStudy), t: str(x.courseDescription), at: str(x.institution), org: str(x.institutionID), y: str(x.academicYear), on: str(x.statusOfStudy) === 'registered', state: str(x.fileStatus), may: yes(x.editable), credit: str(x.contractType) === 'CREDIT' });
export const studies = async () => rows(await get(S, 'RegistrationSet')).map(study).sort((a, b) => b.on - a.on);

const file = (x) => ({ id: str(x.id), name: str(x.fileName), kind: str(x.description), type: str(x.type) });
/** NI not handed in, EX more information asked, IG handed in, IB being looked at, VG approved, NV refused */
const request = (x) => ({ id: str(x.module), y: str(x.fromAcademicYear), code: str(x.ects), t: str(x.description), sp: num(x.studyPointsOfModule), free: num(x.studyPointsOfExemption), part: num(x.studyPointsPartial), st: str(x.statusCode), say: str(x.status), reason: str(x.refusalReason), words: str(x.refusalText) });
const RULE = { institution: 'at', courseofstudy: 'study', academicyear: 'y', ects: 'code', moduledescription: 't', studypoints: 'sp' };
/** everything about one study: where the file stands, your requests, what has to be filled in, KU Leuven's own explanation, and the files you gave before */
export async function dossier(s0) {
  const [one, req, rule, text, files] = await Promise.all([get(S, `RegistrationSet('${s0.id}')`), get(S, `RegistrationSet('${s0.id}')/ModuleRequest?$filter=${eq({ courseOfStudy: s0.id })}`), get(S, `NameValueSet?$filter=${eq({ academicYear: s0.y, institution: s0.org })}`), get(S, `LongTextSet(academicYear='${s0.y}',courseOfStudy='${s0.id}',institution='${s0.org}')`).catch(() => null), get(S, `RegistrationSet('${s0.id}')/ToAttachment`).catch(() => null)]);
  const s = { ...s0, ...study({ ...((one || {}).d || {}), statusOfStudy: s0.on ? 'registered' : '' }), t: s0.t }, l = rows(req).filter((x) => str(x.module)).map(request), t = (text || {}).d || {}, must = {}, docs = {}, kinds = [], why = {};
  rows(rule).forEach((x) => {
    const n = str(x.name), v = str(x.value), c = str(x.category), m = /^acquiredcredits_(\w+)_obligatory$/.exec(n), a = /^attachments_([\w-]+)_obligatory$/.exec(n);
    if (c === 'VORIGEOPLEIDING' && m && RULE[m[1]]) must[RULE[m[1]]] = v; // V has to be filled in, O may be, empty is not asked
    if (c === 'VORIGEOPLEIDING' && a) docs[{ 'results-transcript': 'EXA', 'ectsfile-modulecontent': 'ECT', others: 'AND' }[a[1]]] = v === 'V';
    if (c === 'TYPEBIJLAGE') kinds.push([n, v.charAt(0).toUpperCase() + v.slice(1)]); if (c === 'AFKEURREDEN' && n !== 'ANDE') why[n] = v;
  });
  return { s, list: l.map((x) => ({ ...x, reason: why[x.reason] || '' })), add: s.may && !l.some((x) => /^(IB|IG|EX)$/.test(x.st)), must, docs, kinds, text: { course: str(t.textOla), before: str(t.textPreviousOpo), files: str(t.textAttachment), yes: str(t.textApproval) }, files: rows(files).filter((x) => str(x.id)).map(file) };
}
const course = (x) => ({ code: str(x.ects), t: str(x.description), sp: num(x.studyPoints) });
export const courses = async (s) => rows(await get(S, `ModuleSet?$filter=${eq({ courseOfStudy: s.id })}`)).map(course).filter((x) => x.code);
/** a course that is not in your programme, by its ECTS code */
export async function byCode(s, code) { try { return course((await get(S, `ModuleSet(ects='${encodeURIComponent(code.toUpperCase())}',courseOfStudy='${s.id}')`)).d); } catch (e) { if (e.auth) throw e; throw new NetError('ects', { at: 'loket', status: e.status, nl: `KU Loket vindt geen vak met de code ${code.toUpperCase()}.` }); } }
/** the parts of a course; says no when you have this course or an exemption for it already */
export async function parts(s, code, fresh) {
  const l = rows(await get(S, `ModuleComponentSet?$filter=${eq({ ects: code, courseOfStudy: s.id, validations: !!fresh })}`)), has = (c) => l.some((x) => str(x.exclusionCode) === c), no = (nl) => { throw new NetError('vrijstelling', { at: 'loket', nl }); };
  if (has('VRIJSTELLINGOUD')) no('Je hebt al een vrijstelling voor dit vak, of je vroeg ze al aan.'); if (has('VOLLEDIGINAW')) no('Je bent al geslaagd voor dit vak of voor een vak dat hetzelfde is.'); if (!l.length) no('KU Loket geeft geen gegevens over dit vak.');
  if (l.length < 2 && s.credit) no('Met een creditcontract kan je alleen een vrijstelling vragen voor een deel van een vak. Dit vak heeft maar één deel.');
  return { id: str(l[0].module), code: str(l[0].ects) || code, list: l.map((x) => ({ id: str(x.teachingActivity), t: str(x.description), sp: str(x.stp), off: str(x.exclusionCode) === 'DEELOVERDRACHT' })) };
}
/** what you studied before, as far as KU Leuven knows */
export const before = async (s) => rows(await get(S, `PriorCourseOfStudySet?$filter=${eq({ courseOfStudy: s.id })}`)).map((x) => ({ src: str(x.source), at: str(x.institution), study: str(x.courseOfStudy), y: str(x.academicYear).slice(0, 4) }));
export async function one(s, r) {
  const d = (await get(S, keyOf(s, r) + '?$expand=ToAcquiredCredit,ToAttachment,ToTeachingActivityRequest')).d || {};
  return { ...r, parts: list(d.ToTeachingActivityRequest).map((x) => str(x.teachingActivity)).filter(Boolean), credits: list(d.ToAcquiredCredit).map((x) => ({ src: str(x.source), at: str(x.institution), study: str(x.courseOfStudy), y: str(x.academicYear).slice(0, 4), code: str(x.ects), t: str(x.moduleDescription), sp: num(x.studyPoints) ? String(num(x.studyPoints)) : '' })), files: list(d.ToAttachment).filter((x) => str(x.id)).map(file) };
}
/** keeps a request in your file; it is only handed in with the whole file. Gives the request back, so that new files can be added to it */
export async function save(s, r) {
  const d = await put(S, 'POST', 'ModuleRequestSet', {
    courseOfStudy: s.id, module: r.id, ects: r.code, statusCode: r.st || 'NI', ...(r.y ? { fromAcademicYear: r.y } : {}),
    ToTeachingActivityRequest: r.all.map((p) => ({ teachingActivity: p.id, description: p.t, enabled: !p.off, requested: r.parts.includes(p.id), studyPoints: p.sp })),
    ToAcquiredCredit: r.credits.map((c) => ({ source: c.src, institution: c.at, courseOfStudy: c.study, academicYear: c.y, ects: c.code, moduleDescription: c.t, studyPoints: String(c.sp).replace(',', '.') })),
    ToAttachment: r.files.map((f) => ({ id: f.id, fileName: f.name, type: f.type, url: '', description: f.kind })),
  });
  return { id: str(d && d.module) || r.id, y: str(d && d.fromAcademicYear) || r.y || s.y };
}
/** where a new file goes: [service, set] and the name that KU Loket wants with it */
export const slot = (s, r) => [S, keyOf(s, r) + '/ToAttachment'];
export const fileUrl = (s, r, f) => `https://webwsp.aps.kuleuven.be/sap/opu/odata/sap/${S}/${keyOf(s, r)}/ToAttachment(id='${f.id}')/$value`;
export const remove = (s, r) => put(S, 'DELETE', keyOf(s, r));
export const handIn = (s) => put(S, 'MERGE', `RegistrationSet('${s.id}')`, { fileStatus: 'IG' });
