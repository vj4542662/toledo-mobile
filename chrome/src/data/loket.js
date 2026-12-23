/* KU Loket: timetable, exams, ISP, results and rooms. Everything here only reads: a change is made in KU Loket's own screen. */
import { ask, LOKET, LOKET_IN } from '../net.js';
import { addDays, fromYmd, now, pad, ymd } from '../ui/util.js';

let inAt = 0, asking = null;
/** one question for everything that is asked at the same moment, and only when we have not heard from KU Loket for a while */
export const signedIn = () => (Date.now() - inAt < 4 * 6e4 ? Promise.resolve() : (asking = asking || ask(LOKET_IN).then(() => { inAt = Date.now(); }).finally(() => { asking = null; })));
async function get(svc, path) {
  await signedIn();
  try { const r = await ask(`${LOKET}/sap/opu/odata/sap/${svc}/${path}${path.includes('?') ? '&' : '?'}$format=json&sap-client=200`); inAt = Date.now(); return r; } catch (e) { if (e.auth) inAt = 0; throw e; }
}
const list = (v) => (Array.isArray(v) ? v : v && Array.isArray(v.results) ? v.results : []);
const rows = (v) => { const d = v && v.d; return Array.isArray(d) ? d : d && Array.isArray(d.results) ? d.results : d ? [d] : []; };
const str = (v) => String(v == null ? '' : v).trim();
const num = (v) => { const n = parseFloat(str(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
/** SAP writes a day as /Date(ms)/ in UTC, as dd-mm-yyyy or as yyyymmdd; all three become the start of that day here */
export const day = (v) => {
  let m = /\/Date\((-?\d+)/.exec(str(v));
  if (m) { const u = new Date(Number(m[1])); return u.getUTCFullYear() < 2000 || u.getUTCFullYear() > 2200 ? 0 : fromYmd(`${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`); }
  m = /^(\d{2})[.\-/](\d{2})[.\-/](\d{4})/.exec(str(v)); if (m) return +m[3] ? fromYmd(`${m[3]}-${m[2]}-${m[1]}`) : 0;
  m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(str(v)); return m && +m[1] ? fromYmd(`${m[1]}-${m[2]}-${m[3]}`) : 0;
};
const time = (v) => { const m = /PT(\d+)H(\d+)M/.exec(str(v)); return m ? +m[1] * 60 + +m[2] : -1; };
const at = (d, min) => { const x = new Date(d); x.setHours(0, Math.max(0, min), 0, 0); return x.getTime(); };
// KU Loket writes "? ?" while a lesson has no room yet
const real = (s) => (/[a-z0-9]/i.test(s || '') ? str(s) : '');
/** the first room, and the others when a lesson or exam is spread over several */
function rooms(v) {
  const l = list(v).map((r) => { const code = real([str(r.mnemonic), str(r.roomNumber)].filter(Boolean).join(' ')), id = str(r.locationId || r.location_id) || (/lokalen\/(\d{6,10})/.exec(str(r.url_location || r.urlLocation)) || [])[1] || ''; return { code, name: nice(real(r.roomName)), id: /^\d{6,10}$/.test(id) ? id : '' }; }).filter((r) => r.code || r.name);
  return [l[0] || null, l.slice(1)];
}
const SMALL = /^(ICTS|PC|PCS|KU|AV|II|III|IV|VIP|LAB)$/;
/** AULA DE VALK -> Aula De Valk; text that is not all capitals stays as it is */
export const nice = (t) => { const v = str(t); return !v || v !== v.toUpperCase() ? v : v.toLowerCase().replace(/(^|[\s(\-/.])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase()).split(' ').map((w) => (/\d/.test(w) || SMALL.test(w.toUpperCase()) ? w.toUpperCase() : w)).join(' '); };
const EXAM = /^(evaluation|evaluatie|examen|exam)\b\s*:?\s*/i;

export async function lessons(from, to) {
  const f = `(date ge datetime'${ymd(from)}T00:00:00' and date le datetime'${ymd(to)}T00:00:00')`;
  const j = await get('ZC_EP_SCHEDULE_SRV', `Events?$skip=0&$top=3000&$filter=${encodeURIComponent(f)}&$expand=EventTeacherSet,EventLocationSet`), seen = new Set();
  return rows(j).map((e) => {
    const d = day(e.date), s = time(e.start_time), t = time(e.end_time), raw = str(e.ola_description || e.workFormDesc), [room, more] = rooms(e.EventLocationSet), code = str(e.ects_code);
    if (!d || s < 0) return null;
    const start = at(d, s), known = t > s, end = known ? at(d, t) : start + 2 * 36e5, id = `les-${start}-${code || raw}-${room ? room.code : ''}`;
    if (seen.has(id)) return null; seen.add(id);
    return { id, kind: EXAM.test(raw) ? 'examen' : 'les', start, end, ...(known ? {} : { noEnd: true }), title: raw.replace(EXAM, '') || 'Les', code, form: EXAM.test(raw) ? 'Examen' : str(e.workFormDesc), group: str(e.groupinfo_general), room, more, people: list(e.EventTeacherSet).map((x) => str(x.name || x.fullName)).filter(Boolean).join(', ') };
  }).filter(Boolean);
}

const yes = (v) => v === true || v === 'X' || v === 'true';
export async function exams() {
  const t = now(), end = (d) => (d ? addDays(d, 1) - 1 : 0);
  return rows(await get('ZC_IER_SRV', 'EvaluationSet?$expand=toLocation,toStaff,toExam')).map((x) => {
    const d = day(x.examDate), s = time(x.examBegtime), e = time(x.examEndtime), [room, more] = rooms(x.toLocation), code = str(x.moduleCode), alt = list(x.toExam);
    const cf = day(x.updateFrom), cu = end(day(x.updateUntil)), of = day(x.deregisterFrom), ou = end(day(x.deregisterUntil)), can = (yes(x.hasAlternatives) || alt.length > 1) && (!cf || cf <= t) && !!cu && cu >= t;
    return { id: `ex-${code}-${str(x.evaluationId || x.examId || x.objectId) || d}`, kind: 'examen', start: d ? at(d, Math.max(0, s)) : 0, end: d ? (e > s ? at(d, e) : at(d, Math.max(0, s)) + 2 * 36e5) : 0, allDay: !!d && s <= 0, ...(d && e <= s ? { noEnd: true } : {}), title: str(x.moduleTitle).replace(EXAM, '') || 'Examen', code, form: 'Examen', note: str(x.evaluationText), room, more, people: list(x.toStaff).map((p) => str(p.name || p.fullName)).filter(Boolean).join(', '),
      choose: !d && can ? { until: cu, n: alt.length } : null, swap: d && can ? { until: cu } : null, out: of || ou ? { from: of, until: ou, ok: yes(x.deregisterAllowed) } : null };
  }).filter((x) => x.code || x.start).sort((a, b) => (a.start || Infinity) - (b.start || Infinity));
}

/* ---- ISP. KU Loket gives the date that counts now; the other dates of the year are KU Leuven's own calendar. */
const YEAR = { 2026: { opens1: '2026-09-09', closes1: '2026-10-07', approve1: '2026-11-30', opens2: '2027-02-05', closes2: '2027-02-24', approve2: '2027-03-15' } };
const PER = (v) => { const s = str(v); return /^(1|s1|001|semester\s*1|eerste)/i.test(s) ? 1 : /^(2|s2|002|semester\s*2|tweede)/i.test(s) ? 2 : 0; };
const web = (u) => (str(u) ? 'https://' + str(u).replace(/^https?:\/\//i, '') : '');
async function oneIsp(reg) {
  const pid = str(reg.programmeId), yr = str(reg.academicYear), S = 'ZC_ISP_ST_OPO_SRV';
  const [tree, sum] = await Promise.allSettled([get(S, `IndividualStudyProgrammeSet?$filter=${encodeURIComponent(`programmeId eq '${pid}' and academicYear eq '${yr}'`)}`), get(S, `RegistrationSet(page='boekOpo',programmeId='${pid}',academicYear='${yr}')/toStudyPointTotal`)]);
  const N = tree.status === 'fulfilled' ? rows(tree.value) : [], box = new Map(), out = [], tot = (sum.status === 'fulfilled' && rows(sum.value)[0]) || {}, dup = new Set();
  N.filter((n) => n.otype === 'CG').forEach((n) => box.set(str(n.nodeId), { t: str(n.title), up: str(n.parentNodeId), c: [] }));
  N.filter((n) => n.otype === 'SM').forEach((n) => {
    const b = str(n.bookingStatus), st = b === 'credit' ? 'ok' : /^booked/.test(b) ? 'now' : '', code = str(n.ectsCode); if (!st || dup.has(code + st)) return; dup.add(code + st);
    const g = box.get(str(n.parentNodeId)) || box.get('') || (box.set('', { t: 'Andere vakken', c: [] }), box.get(''));
    g.c.push({ code, t: str(n.title), sp: num(n.credits) || 0, sem: PER(n.offerPeriod), st, url: web(n.ectsURL), must: n.opoObligated === 'X' });
  });
  box.forEach((g) => { if (g.c.length) out.push({ t: g.t, c: g.c }); });
  const spec = N.find((n) => n.otype === 'SP'), text = str(reg.deadlineText), at = day(reg.deadlineDate), D = {};
  Object.entries(YEAR[yr] || {}).forEach(([k, v]) => { D[k] = fromYmd(v); });
  if (at && !Object.values(D).includes(at)) Object.keys(D).forEach((k) => { delete D[k]; }); // another school of the association, with its own calendar
  const sp = { s1: num(tot.firstPeriod), s2: num(tot.secondPeriod), y: num(tot.wholeYear) };
  if (sp.s1 == null) { const mine = out.flatMap((g) => g.c).filter((c) => c.st === 'now'), add = (k) => mine.filter((c) => c.sem === k).reduce((a, c) => a + c.sp, 0); Object.assign(sp, { s1: add(1), s2: add(2), y: add(0) }); }
  return { id: pid, prog: str(reg.programmeDescription), spec: spec ? str(spec.description || spec.title) : '', year: yr, status: str(reg.status) || 'GI', state: text === 'open' ? 'open' : text === 'volgendeOpen' ? 'next' : 'closed', date: at, sp: { s1: sp.s1 || 0, s2: sp.s2 || 0, y: sp.y || 0 }, ...D, groups: out };
}
export async function isp() {
  const S = 'ZC_ISP_ST_OPO_SRV', q = (p) => `RegistrationSet?$filter=${encodeURIComponent(`page eq '${p}'`)}`, soft = (p) => p.catch((e) => { if (e.auth) throw e; return null; });
  // KU Loket only lists the courses with a choice of lesson series when everything under them is asked along
  const [a, b] = await Promise.all([get(S, q('boekOpo')), soft(get(S, q('reekskeuze') + '&$expand=toRkModules/toRkModuleComponents/toRkEventCollections/toRkEvents')).then((r) => r || soft(get(S, q('reekskeuze'))))]);
  const regs = rows(a).filter((r) => str(r.programmeId)).sort((x, y) => (Number(x.ispPrio) || 9) - (Number(y.ispPrio) || 9)); if (!regs.length) return null;
  const all = await Promise.all(regs.slice(0, 3).map(oneIsp)), ser = rows(b);
  all.forEach((x) => { const r = ser.find((y) => str(y.programmeId) === x.id) || ser[0]; x.series = r ? { left: r.toRkModules && r.toRkModules.results ? list(r.toRkModules).filter((m) => !yes(m.selectionCompleted)).length : null, state: str(r.reekskeuzeText) === 'open' ? 'open' : 'closed', date: day(r.reekskeuzeDate) } : null; });
  return { ...all[0], also: all.slice(1).map((x) => ({ id: x.id, prog: x.prog, status: x.status, state: x.state, date: x.date })) };
}

/* ---- results and progress, per study */
export async function study() {
  const H = 'ZC_ES_SVD_HOME_SRV', A = 'ZC_ES_SVD_AW_SRV', soft = (p) => p.then(rows, (e) => { if (e.auth) throw e; return []; });
  const L = rows(await get(H, 'StudySet?$top=50')).filter((s) => s.studyId).sort((a, b) => (yes(b.isActive) ? 1 : 0) - (yes(a.isActive) ? 1 : 0) || str(b.acjaarLaatsteInschrijving).localeCompare(str(a.acjaarLaatsteInschrijving)));
  return Promise.all(L.slice(0, 5).map(async (s) => {
    const id = str(s.studyId), acj = str(s.acjaarDiplomaObtained) || '0000', hk = `StudySet(studyId='${id}',acjaarDiplomaObtained='${acj}')`, ak = `StudySet(studyId='${id}',acYearZittijd='9999',peridZittijd='999',studyIdZittijd='${id}',acjaarDiplomaObtained='${acj}',multipleStudyRecords=false)`;
    const [kn, prog, akn, now1, years] = await Promise.all([soft(get(H, hk + '/toKeyNumbers')), soft(get(H, hk + '/toStudyProgress')), soft(get(A, ak + '/toKeyNumber')), soft(get(A, ak + '/toStudyProgress')), soft(get(A, ak + '/toAcyearTotal?$expand=toResultTotal/toRanking'))]);
    const pct = kn.find((k) => /diploma/i.test(k.keyName || '')), total = num(str((akn[0] || {}).posStudyPoints).replace(/[^\d.,]/g, '')) || 0, sum = (l, re) => l.filter((p) => re.test(str(p.status))).reduce((a, p) => a + (num(p.credits) || 0), 0), P = now1.length ? now1 : prog;
    return { id, name: str(s.oplName), active: yes(s.isActive), done: s.diplomaObtained === 'DiplomaBehaald', doneYear: acj !== '0000' ? acj : '', pct: pct ? num(pct.keyValue) : null, total, got: sum(P, /^(behaald|verworven|getolereerd)/i), now: sum(P, /^opgenomen/i), updated: day(s.datumLaatsteVrijgave),
      years: years.map((y) => ({ y: str(y.academicYear), c: list(y.toResultTotal).map((r) => { const n = num(r.resultTotal), st = str(r.awStatus), rk = list(r.toRanking).map((k) => ({ g: str(k.code), lo: num(k.lowGrade), hi: num(k.highGrade), n: num(k.numberOfStudents) || 0, pct: num(k.percentage) || 0, me: k.myRanking === 'X' })); return { code: str(r.moduleCode), t: str(r.moduleDescription), sp: num(r.studyPoints) || 0, n, r: n == null ? str(r.resultTotal) : '', st, ok: /^(behaald|verworven|geslaagd|getolereerd|vrijgesteld|vrijstelling)/i.test(st) || (n != null && n >= 10), tol: !!r.tolerance, tries: Number(r.numberOfBookings) || 1, on: day(r.releaseDate), rk, span: Number(r.sitAantalJaar) || 0 }; }) })).filter((y) => y.c.length).sort((a, b) => b.y.localeCompare(a.y)) };
  }));
}

/* ---- a room */
export async function room(id) {
  if (!/^\d{6,10}$/.test(id)) throw new Error('geen lokaal');
  const j = await get('ZL_RE_LOK_FICHE_SRV', `roomSet('${id}')?$expand=mediaSet,resourceSet,responsibleSet,infoLinkSet`), d = (j && j.d) || {}, code = str(d.number), m = /^(\S+)\s+(-?\d{1,2})\.(\w+)$/.exec(code), fl = m ? parseInt(m[2], 10) : NaN;
  const street = str(d.buildingStreetHouseNr).replace(/\s{2,}/g, ' '), city = [str(d.buildingPostalCode), str(d.buildingCity)].filter(Boolean).join(' '), media = list(d.mediaSet).filter((x) => /^https:/.test(str(x.url))), kit = list(d.resourceSet), n = (v) => Number(str(v).replace(/^0+(?=\d)/, '')) || 0, exam = kit.find((r) => /examencapaciteit/i.test(r.description || ''));
  const by = {}; kit.filter((r) => str(r.description) && !/examencapaciteit|code (geel|oranje)/i.test(r.description)).forEach((r) => { (by[str(r.group) || 'Andere'] = by[str(r.group) || 'Andere'] || []).push(str(r.description) + (n(r.quantity) > 1 ? ` (${n(r.quantity)})` : '')); });
  return { id, code, name: nice(d.name), building: str(d.buildingName).replace(/^\S*\d\S*\s+(?=\S)/, '') || str(d.buildingName), type: str(d.type), aula: /aula|auditor/i.test(`${str(d.type)} ${str(d.name)}`), floor: Number.isNaN(fl) ? '' : fl === 0 ? 'Gelijkvloers' : fl < 0 ? `Kelder ${fl}` : `Verdieping ${fl}`, sign: m ? { b: m[1], f: m[2], r: m[3] } : null, address: [street, city].filter(Boolean).join(', '), seats: n(d.capacity), examSeats: exam ? n(exam.quantity) : 0, surface: str(d.surface), access: str(d.access), kit: Object.entries(by).map(([t, l]) => ({ t, l })),
    photos: media.filter((x) => /^(jpe?g|png)$/i.test(str(x.type))).map((x) => str(x.url)), plans: media.filter((x) => /^pdf$/i.test(str(x.type))).map((x) => str(x.url)), map: /^https:/.test(str(d.locationUrl)) ? str(d.locationUrl) : '', people: list(d.responsibleSet).map((r) => str(r.name)).filter(Boolean), owner: str(d.assignedTo1),
    route: m && fl >= 0 && /^\d{1,4}$/.test(m[3]) && /^\d+-\d+$/.test(str(d.buildingNr)) ? `https://www.kuleuven.be/kulag/nl/lokaal/${str(d.buildingNr)}-${pad(fl)}${m[3].padStart(4, '0')}/onderwijs` : '' };
}
export const app = (id, q) => `${LOKET}/sap/bc/ui2/flp?sap-language=NL#${id}-display${q || ''}`;
export const roomPage = (id) => app('zr_1011', '&/room/' + id);
/** the photo of your student card, or '' */
export const photo = async () => { await signedIn(); const r = await chrome.runtime.sendMessage({ op: 'photo' }); return (r && r.img) || ''; };
