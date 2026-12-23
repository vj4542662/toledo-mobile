/* Enrolling again for the next academic year (KU Loket 1009): where you stand, the parts to go through, which studies you take, and handing it in.
   Nothing is made at KU Loket before you begin: its own screen starts an application as soon as you open it, ours asks first. */
import { NetError } from '../net.js';
import { day, get, list, put, rows, str, yes } from './loket.js';
import { bare, soft, where } from './mine.js';

const S = 'ZC_HERINSCHRIJVING_SRV', q = (v) => `'${encodeURIComponent(str(v).replace(/'/g, "''"))}'`, one = (v) => (v && v.d) || {};
const app = (s) => `ApplicationSet(institution=${q(s.id)},academicYear=${q(s.y)})`, at = (s) => ({ institution: s.id, academicYear: s.y });
const said = (l) => Object.fromEntries(l.map((t) => [str(t.longTextId), str(t.longText).replace(/^(\s*<br\s*\/?>)+/i, '')]).filter(([k, t]) => k && t.replace(/<[^>]+>|&nbsp;/g, '').trim()));
export const span = (y) => (/^\d{4}$/.test(y) ? `${y}-${+y + 1}` : y);
/** while an application stands on one of these you may change it; the second is what it becomes when you hand it in */
const NEXT = { '005': '010', '030': '035' };
/** the parts we have a screen of our own for, by the word KU Loket uses for them */
export const OWN = { persInf: 'gegevens', stud: 'studie', priv: 'privacy' };
/** a part with this number does not have to be done before you hand in */
const FREE = '007';

/** state: closed (not now), new (you did not begin), busy (yours to fill in), sent (handed in) */
async function stand(s) {
  let state = '', a = null, no = '';
  try { a = one(await get(S, app(s))); state = NEXT[str(a.status)] || !str(a.status) ? 'busy' : 'sent'; } catch (e) { if (e.status === 404) state = 'new'; else if (e.status === 400 && /\S \S/.test(e.why || '')) { state = 'closed'; no = e.why; } else throw e; }
  const [flow, parts, texts, mail, before] = await Promise.all([soft(get(S, 'ApplicationStatusSet?' + where(at(s)) + '&$expand=toProgressState')), a ? soft(get(S, 'RubriekSet?' + where(at(s)))) : [], soft(get(S, 'LongTextSet?' + where({ ...at(s), rubriek: 'OVERZICHT' }))), a ? get(S, `CommunicationSet(institution=${q(s.id)},academicYear=${q(s.y)},action='HIN_START')`).then(one, () => ({})) : {}, state === 'new' ? soft(get(S, 'PreviousRegistrationSet?' + where(at(s)))) : []]), t = said(texts);
  const steps = flow.map((x) => ({ id: str(x.applicationStatusId), t: str(x.labelText), n: +x.position || 0, st: str(x.status) })).filter((x) => x.t).sort((x, y) => x.n - y.n);
  return { ...s, state, no, st: a ? str(a.status) : '', back: !!a && str(a.status) === '030', steps, done: !!steps.length && steps.every((x) => x.st === 'Success'), text: t.statusText || '', sign: t.statusTextOverzicht || '', mail: +mail.nrUnreadMessages || 0, before: before.map((x) => str(x.programmeDescrpition)).filter(Boolean),
    parts: parts.map((x) => ({ id: str(x.rubriekId), n: +x.sequenceNumber || 0, t: str(x.description), s: str(x.text), link: str(x.rubrieklink), own: OWN[str(x.rubrieklink)] || '', ok: str(x.status) === '3', begun: str(x.status) === '2', free: str(x.rubriekId) === FREE })).filter((x) => x.t).sort((x, y) => x.n - y.n) };
}
export async function home() {
  const l = rows(await get(S, 'InstitutionSet')).map((r) => ({ id: str(r.institution), y: str(r.academicYear), t: str(r.institutionDescription).replace(/ - Universiteit$/, '') || 'KU Leuven' })).filter((x) => x.id).slice(0, 5);
  return Promise.all(l.map(stand));
}
/** everything done? then you may look it over and hand it in */
export const ready = (x) => x.state === 'busy' && !!x.parts.length && x.parts.every((p) => p.ok || p.free);
export const begin = (s) => put(S, 'POST', 'ApplicationSet', at(s));

/* ---- which studies */
const CHOICE = 'institution academicYear programmeId programmeType beginDate endDate phase phaseVisible moduleGroupingId programmeDescription option1 option1Description option2 option2Description option3 option3Description specialisationDescription stiel1 stiel1Description stiel2 stiel2Description derdeBetaler followProposal complete additionalAdmission'.split(' ');
const pick = (x) => Object.fromEntries(CHOICE.filter((k) => x[k] !== undefined).map((k) => [k, x[k]]));
const choice = (x) => ({ id: str(x.programmeId), t: str(x.programmeDescription), phase: str(x.phase), opts: [1, 2, 3].map((n) => str(x[`option${n}Description`]) || str(x['option' + n])).filter(Boolean), teach: [str(x.stiel1Description), str(x.stiel2Description)].filter(Boolean), seen: yes(x.phaseVisible), ok: yes(x.complete), extra: yes(x.additionalAdmission), from: day(x.beginDate), to: day(x.endDate), raw: pick(x) });
/** what KU Loket proposes, in the shape of a choice */
const proposed = (s, x) => choice({ ...at(s), additionalAdmission: false, beginDate: null, endDate: null, derdeBetaler: '', followProposal: true, moduleGroupingId: str(x.moduleGroupingId), option1: '', option2: '', option3: '', phase: str(x.phase), phaseVisible: false, programmeDescription: str(x.programmeDescrpition), programmeId: str(x.programmeId), programmeType: str(x.sc_type), specialisationDescription: '', stiel1: str(x.stiel1), stiel1Description: str(x.stiel1Description), stiel2: str(x.stiel2), stiel2Description: str(x.stiel2Description), complete: yes(x.complete) });
export async function study(s) {
  const [mine, course, prop, before, texts] = await Promise.all([get(S, app(s) + '/toChoiceOfStudySet').then(rows), soft(get(S, 'CourseSet?' + where(at(s)))), soft(get(S, 'ProposalSet?' + where(at(s)))), soft(get(S, 'PreviousRegistrationSet?' + where(at(s)))), soft(get(S, 'LongTextSet?' + where({ ...at(s), rubriek: 'STUDIEKEUZE' })))]), l = mine.filter((x) => str(x.programmeId)).map(choice);
  return { list: l, courses: course.filter((x) => str(x.courseId)).map((x) => ({ id: str(x.courseId), prog: str(x.programme), t: str(x.courseDescription), at: str(x.programmeDescription) })), offer: prop.filter((x) => str(x.programmeId) && !l.some((y) => y.id === str(x.programmeId))).map((x) => proposed(s, x)), before: before.map((x) => str(x.programmeDescrpition)).filter(Boolean), text: said(texts) };
}
/** the whole proposal of one study: the list leaves things out */
export const offer = async (s, id) => proposed(s, one(await get(S, `ProposalSet(institution=${q(s.id)},academicYear=${q(s.y)},programmeId=${q(id)})`)));
/** which phases you may choose from ([] = nothing to ask, then `phase` holds), and whether you choose school subjects instead of options */
export async function phases(s, c) {
  const r = one(await get(S, `getPhaseAmount?programmeId=${q(c.id)}&institution=${q(s.id)}&academicYear=${q(s.y)}`)), f = r.getPhaseAmount || r, n = str(f.amount), most = parseInt(n, 10) || 0, from = parseInt(c.phase, 10) || 1;
  const ask = yes(f.overruleAllowed) && most > 1 && n !== c.phase, l = ask ? Array.from({ length: Math.max(0, most - from + 1) }, (_, i) => String(from + i).padStart(2, '0')) : [];
  return { list: l, phase: ask ? '' : c.phase || (n === '00' ? '00' : '01'), teach: yes(f.isEducatiefGraduaat), show: yes(f.overruleAllowed) };
}
export const subjects = async () => rows(await get(S, 'OnderwijsvakSet')).map((x) => ({ id: str(x.code), t: str(x.description) })).filter((x) => x.id && x.t);
const real = (v) => (/^0*$/.test(str(v)) ? '' : str(v));
/** the options of a study in a phase; all = also those that do not follow from what you take now */
export async function options(s, c, phase, all) {
  const f = [`programmeId eq '${c.id}'`, `stage eq '${phase}'`, all ? 'moduleGroupingId eq null' : `moduleGroupingId eq '${str(c.raw.moduleGroupingId)}'`, `academicYear eq '${s.y}'`].join(' and ');
  return rows(await get(S, `OptionSet?$filter=${encodeURIComponent(f)}&$expand=toOptionCombinationSet`)).filter((x) => real(x.optionId)).map((x) => ({ id: str(x.optionId), t: str(x.optionName), keep: str(x.verleng), sets: list(x.toOptionCombinationSet).map((k) => ({ id: str(k.combinationId), name: str(k.specializationName), of: [k.firstChoice, k.secondChoice, k.thirdChoice].map(real).filter(Boolean) })) }));
}
/** what can still be chosen next to what you chose. Options only go together in the combinations KU Loket gives */
export function further(l, on) {
  if (!on.length) return l; const x = l.find((o) => o.id === on[0]); if (!x) return [];
  const ids = new Set(x.sets.filter((k) => on.every((i) => k.of.includes(i))).flatMap((k) => k.of).filter((i) => !on.includes(i)));
  return on.length > 2 ? [] : l.filter((o) => ids.has(o.id)).sort((a, b) => a.t.localeCompare(b.t, 'nl'));
}
/** the combination that is exactly what you chose */
export const combined = (l, on) => { const x = l.find((o) => o.id === on[0]); return (x && x.sets.find((k) => k.of.length === on.length && on.every((i) => k.of.includes(i)))) || null; };
/** what goes without asking: the only possibility, or the option you follow already */
export function follow(l, on = []) {
  const n = further(l, on), x = n.length === 1 ? n[0] : on.length < 2 ? n.find((o) => o.keep === String(on.length + 1)) : null;
  return x ? follow(l, [...on, x.id]) : on;
}
/** v = { phase, show, picks: options in the order you chose them, set: the combination, teach: school subjects } */
export async function keep(s, c, v = {}) {
  const o = v.picks || [], t = v.teach || [], raw = { ...c.raw, ...(v.phase ? { phase: v.phase, phaseVisible: !!v.show } : {}), ...(v.set ? { moduleGroupingId: v.set.id } : {}), ...Object.fromEntries(v.picks ? [0, 1, 2].flatMap((i) => [[`option${i + 1}`, o[i] ? o[i].t : ''], [`option${i + 1}Description`, o[i] ? o[i].t : '']]) : []), ...(t[0] ? { stiel1: t[0].id, stiel1Description: t[0].t, stiel2: t[1] ? t[1].id : '', stiel2Description: t[1] ? t[1].t : '' } : {}) };
  await put(S, 'POST', 'ChoiceOfStudySet', { ...raw, ...at(s) });
  const l = rows(await get(S, app(s) + '/toChoiceOfStudySet')); if (!l.some((x) => str(x.programmeId) === c.id)) throw new NetError('niet overgenomen', { at: 'loket', nl: 'KU Loket heeft je keuze niet overgenomen. Kijk na wat er nu staat en probeer opnieuw.' });
}
export const drop = (s, c) => put(S, 'DELETE', `ChoiceOfStudySet(institution=${q(s.id)},academicYear=${q(s.y)},programmeId=${q(c.id)})`);
export const dropCourse = (s, c) => put(S, 'DELETE', `CourseSet(institution=${q(s.id)},academicYear=${q(s.y)},courseId=${q(c.id)},programme=${q(c.prog)})`);

/* ---- handing in */
export async function overview(s) {
  const r = one(await get(S, `OverviewSet(institution=${q(s.id)},academicYear=${q(s.y)})?$expand=toOverviewChoices/toCourseChoice,toOverviewChoices/toOptionChoice,toOverviewCosts,toOverviewDocs`));
  return { nr: str(r.rNummer), name: [str(r.firstName), str(r.name)].filter(Boolean).join(' '), list: list(r.toOverviewChoices).map((x) => ({ t: str(x.programmeDescription), spec: str(x.specilisationDescription), from: day(x.beginDate), to: day(x.endDate), opts: list(x.toOptionChoice).map((o) => str(o.optionText)).filter(Boolean), courses: list(x.toCourseChoice).map((o) => str(o.courseDescription)).filter(Boolean) })), extras: yes(r.costsVisible) ? list(r.toOverviewCosts).map((x) => str(x.typeOfCost)).filter(Boolean) : [], docs: yes(r.docsVisible) ? list(r.toOverviewDocs).map((x) => ({ t: str(x.documentTypeDescription), st: str(x.documentTypeStatus) })).filter((x) => x.t) : [] };
}
/** this makes your enrolment final: it reads where you stand first, and only goes on when it is still yours to hand in */
export async function handIn(s) {
  const now = bare(one(await get(S, app(s)))), to = NEXT[str(now.status)]; if (!to) throw new NetError('al ingediend', { at: 'loket', nl: 'KU Loket zegt dat je herinschrijving al ingediend is, of nog niet klaar is.' });
  await put(S, 'MERGE', app(s), { ...now, status: to });
  const then = str(one(await get(S, app(s))).status); if (NEXT[then]) throw new NetError('niet overgenomen', { at: 'loket', nl: 'KU Loket heeft je herinschrijving niet aangenomen. Kijk na wat er nog ontbreekt en probeer opnieuw.' });
}
/** the page of KU Loket itself, for what has no screen here. what: stud, chat, or another part */
export const page = (s, what) => `https://webwsp.aps.kuleuven.be/sap/bc/ui5_ui5/sap/${what === 'stud' ? 'zc_hi_stud' : 'zc_oi_appl_' + what.replace(/\W/g, '')}/index.html?sap-client=200&sap-language=NL&institution=${s.id}&academicyear=${s.y}&${what === 'chat' ? 'toepassing' : 'toepid'}=hin`;
