/* Choosing your courses, handing in your ISP and asking about it. What KU Loket wants for each: KU-LOKET.md. */
import { NetError } from '../net.js';
import { flat } from '../ui/util.js';
import { remarks, refused } from './ispwords.js';
import { batchAsk, day, get, list, PER, put, rows, str, web, yes } from './loket.js';

const S = 'ZC_ISP_ST_OPO_SRV', q = encodeURIComponent, num = (v) => parseFloat(str(v).replace(',', '.')) || 0;
const key = (page, r) => `RegistrationSet(page='${page}',programmeId='${r.pid}',academicYear='${r.yr}')`;
const HEADS = { TOEV: 'Vakken die je zelf toevoegde', UITW: 'Vakken aan een andere instelling', VPK: 'Vrijstellingspakket op basis van je diploma', CREDITS: 'Vakken die niet meer in je opleiding zitten' };
/** what a booking means: [on, may you change it, what we call it] */
const ST = {
  booked: [1, 1], bookable: [0, 1], booked_disabled: [1, 0], bookable_disabled: [0, 0], booked_disabled_7u: [1, 0, 'Aan een andere instelling'], booked_for_you: [1, 0, 'Voor jou toegevoegd'],
  credit: [0, 0, 'Behaald'], tolerance: [0, 0, 'Getolereerd'], exemption: [0, 0, 'Vrijgesteld'], part_exemption: [0, 0, 'Deels vrijgesteld'], part_exemption_past: [0, 0, 'Deels vrijgesteld'], exchanged: [0, 0, 'Uitgewisseld'], exchanged_past: [0, 0, 'Uitgewisseld'],
  part_exchanged: [0, 0, 'Deels uitgewisseld'], part_exchanged_past: [0, 0, 'Deels uitgewisseld'], exchanged_pending: [0, 0, 'Uitwisseling aangevraagd'], identical: [0, 0, 'Gelijk vak al gekozen'], identical_past: [0, 0, 'Gelijk vak al behaald'],
  not_offered: [0, 0, 'Dit jaar niet aangeboden'], exceptionally_not_offered: [0, 0, 'Dit jaar niet aangeboden'], unbookable: [0, 0, 'Kan je niet zelf kiezen'],
};
const plain = (h) => str(h).replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;|&#160;/g, ' ').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

/** the list of nodes as a tree. A group: { id, t, note, items, kids }; a course: { id, code, t, sp, sem, from, to, must, on, can, tag, url } */
export function treeOf(nodes) {
  const by = new Map(), order = (a, b) => num(a.nodeId) - num(b.nodeId), N = nodes.slice().sort(order), top = [];
  N.filter((n) => n.otype === 'CG').forEach((n) => { const t = plain(n.title); by.set(str(n.nodeId), { id: str(n.nodeId), up: str(n.parentNodeId), t: HEADS[t] || t, own: t === 'TOEV', note: plain(n.description), items: [], kids: [] }); });
  by.forEach((g) => { const up = by.get(g.up); (up && up !== g ? up.kids : top).push(g); });
  N.filter((n) => /^S[MH]$/.test(n.otype)).forEach((n) => {
    const [on, can, tag] = ST[str(n.bookingStatus)] || [/^booked/.test(str(n.bookingStatus)) ? 1 : 0, 0, ''], g = by.get(str(n.parentNodeId)) || by.get('') || (by.set('', { id: '', t: 'Andere vakken', note: '', items: [], kids: [] }), top.push(by.get('')), by.get(''));
    g.items.push({ id: str(n.nodeId), code: str(n.ectsCode), t: plain(n.title), sp: num(n.credits), sem: PER(n.offerPeriod), from: Number(n.startPhase) || 0, to: Number(n.endPhase) || 0, must: n.opoObligated === 'X', on: !!on, can: !!can, tag: tag || '', url: web(n.ectsURL), part: n.otype === 'SH', again: num(n.timesBooked) > 0 });
  });
  const full = (g) => { g.kids = g.kids.filter(full); return g.items.length || g.kids.length; }, sp = N.find((n) => n.otype === 'SP');
  return { groups: top.filter(full), spec: sp ? plain(sp.description) : '' };
}
/** the reason KU Loket gave for refusing something, when it gave one */
const reason = (e) => { try { return refused(JSON.parse(e.text).error)[0]; } catch { return null; } };
/** you may change your courses, by KU Loket's own rule */
export const mayChange = (r) => r.open && !r.off && (r.status === 'NI' || (r.status === 'GG' && !!r.again));
export const regOf = (r) => ({ pid: str(r.programmeId), yr: str(r.academicYear), sid: str(r.studentId), org: str(r.organisationId), name: str(r.programmeDescription), status: str(r.status) || 'GI', open: str(r.deadlineText) === 'open', until: day(r.deadlineDate), again: yes(r.IsSubmitable), prio: Number(r.ispPrio) || 0, phases: Number(r.phases) || 1, off: yes(r.ispNotAvailable), first: yes(r.isDecreet), free: plain(r.ltxtFreeCourse) });
const regs = async (page) => rows(await get(S, `RegistrationSet?$filter=${q(`page eq '${page}'`)}`)).filter((r) => str(r.programmeId)).map(regOf).sort((a, b) => (a.prio || 9) - (b.prio || 9));

let RAW = new Map();
async function read(r) {
  const a = await get(S, `IndividualStudyProgrammeSet?$filter=${q(`programmeId eq '${r.pid}' and academicYear eq '${r.yr}'`)}`, undefined, 'all'), N = rows(JSON.parse(a.text || '{}'));
  N.forEach((n) => RAW.set(r.pid + '/' + str(n.nodeId), n)); return { ...treeOf(N), remarks: remarks((a.said || {}).validation_messages) };
}
/** everything on the page where you choose: [{ reg, groups, spec, remarks, can }], one per ISP */
export async function courses() { RAW = new Map(); return Promise.all((await regs('boekOpo')).map(async (r) => ({ reg: r, can: mayChange(r), ...(r.off ? { groups: [], spec: '', remarks: [] } : await read(r)) }))); }
/** a course from outside your programme, by its code */
export async function findCourse(r, code) {
  const c = str(code).toUpperCase(); if (c.length > 8) throw new NetError('te lang', { nl: 'Een ECTS-code heeft hoogstens 8 tekens, zoals D0R04A.' });
  try { const d = ((await get(S, `ModuleSet(ects='${q(c)}',organisationId='${r.org}',academicYear='${r.yr}',programmeId='${r.pid}')`)) || {}).d || {}; return { code: str(d.ects), t: plain(d.description), sp: num(d.stp), sem: PER(d.offerPeriod), org: plain(d.organisation), url: web(d.link), raw: Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v !== 'object')) }; } catch (e) {
    if (e.auth || !e.text) throw e; const m = reason(e); throw new NetError('niet toe te voegen', { nl: m ? `${m.t}. ${m.text}` : e.status === 404 ? 'Er is geen vak met deze code. Kijk ze nog eens na.' : undefined });
  }
}
const bare = (n) => ({ ...Object.fromEntries(Object.entries(n).filter(([, v]) => v === null || typeof v !== 'object')), __metadata: { uri: str((n.__metadata || {}).uri), type: str((n.__metadata || {}).type) } });
/** set: [{ id, code, on }], add: what findCourse gave. KU Loket may keep it and still have remarks, so what counts is what stands there afterwards */
export async function saveCourses(r, { set, add }) {
  const have = await read(r), all = flat(have.groups), own = have.groups.flatMap((g) => [g, ...g.kids]).find((g) => g.own), n = RAW.size + 1;
  const jobs = [...set.map((x) => { const y = all.find((k) => k.id === x.id && k.code === x.code); if (!y || !y.can) throw new NetError('vak weg', { nl: `Je kan ${y ? y.t : x.code} niet meer wijzigen. Herlaad de pagina en kijk wat er nu staat.` }); return ['PUT', `IndividualStudyProgrammeSet('${q(x.id)}')`, { ...bare(RAW.get(r.pid + '/' + x.id)), bookingStatus: x.on ? 'booked' : 'bookable' }]; }),
    ...add.map(({ raw: m }, i) => ['POST', 'IndividualStudyProgrammeSet', { __metadata: { type: S + '.IndividualStudyProgramme' }, academicYear: r.yr, bookingStatus: 'booked', bookreason: 'TOEV', credits: String(num(m.stp)), description: '', drillState: 'leaf', ectsCode: str(m.ects), ectsURL: str(m.link), endPhase: 4, hierarchyLevel: 2, objectId: str(m.objid), offerPeriod: str(m.offerPeriod), order: '', otype: 'SM', parentObjectId: '99999999', programmeId: r.pid, startPhase: 1, studentId: r.sid, timesBooked: '', title: str(m.description), nodeId: String(n + 1 + i), opoFrequencyIcon: str(m.opoFrequencyIcon), opoLocationIcon: str(m.opoLocationIcon), opoSequentialityIcon: str(m.opoSequentialityIcon), parentNodeId: own ? own.id : String(n) }])];
  if (!jobs.length) return { remarks: have.remarks };
  const a = await batchAsk(S, jobs), no = a.ok ? [] : refused(a.error), then = await read(r), on = new Set(flat(then.groups).filter((x) => x.on).map((x) => x.code));
  const lost = [...set.filter((x) => on.has(x.code) !== x.on), ...add.filter((x) => !on.has(x.code))], said = [...no, ...then.remarks.filter((x) => !no.some((y) => y.code === x.code && y.text === x.text))];
  if (lost.length) throw new NetError('niet bewaard', { at: 'loket', status: a.status, remarks: said, nl: no[0] ? `${no[0].t}. ${no[0].text}` : lost.length < jobs.length ? 'KU Loket heeft niet alles bewaard. Kijk na wat er nu staat.' : 'KU Loket heeft je keuze niet bewaard. Probeer het later opnieuw.' });
  return { remarks: said };
}

/** what stands in the way of handing in, and what you have to confirm, one per ISP. ask: seq and req have to go along when you hand in */
export async function handIn() {
  const l = await regs('indienen');
  return Promise.all(l.map(async (r, i) => {
    if (r.off) return { reg: r, can: false, list: [], remarks: [], ask: {} };
    const a = await get(S, key('indienen', r) + '/toOposBooked', undefined, 'all'), h = a.said || {}; let s = String(h.sequentiality_header || ''); try { s = decodeURIComponent(s); } catch { /* not encoded */ } const [seq = '', req = ''] = s.split('|');
    const first = l.slice(0, i).some((x) => x.status === 'NI' && x.open && !x.off), said = [...remarks(h.validation_messages_submit), ...(first && r.prio > 1 ? remarks('1 SUBMIT_NotSubmitAble E') : [])];
    return { reg: r, can: mayChange(r) && !said.some((x) => x.sev === 'E'), list: rows(JSON.parse(a.text || '{}')).map((x) => ({ code: str(x.ectsCode), t: plain(x.description), sp: num(x.credits), sem: PER(x.offerPeriod), note: plain(x.extraInfo).replace(/^\d+$/, '') })), remarks: said, ask: { first: r.first, seq: /X/.test(seq), req: /X/.test(req) } };
  }));
}
/** hands your ISP in, for good. Asked once and never again by itself; afterwards KU Loket has to say that it is in */
export async function submitIsp(r, ask) {
  const now = (await handIn()).find((x) => x.reg.pid === r.pid && x.reg.yr === r.yr); if (!now || !now.can || now.ask.seq !== ask.seq || now.ask.req !== ask.req) throw new NetError('niet klaar', { nl: 'Er is intussen iets veranderd in je ISP. Herlaad de pagina en kijk het nog eens na.' });
  const p = { academicYear: r.yr, programmeId: r.pid, studentId: now.reg.sid, sequentiality: ask.seq ? 'X' : '', progressReq: ask.req ? 'X' : '' };
  let bad = null; try { await get(S, 'SubmitISP?' + Object.entries(p).map(([k, v]) => `${k}='${q(v)}'`).join('&')); } catch (e) { bad = e; }
  const after = (await regs('indienen')).find((x) => x.pid === r.pid && x.yr === r.yr);
  if (!after || after.status === 'NI' || (now.reg.status === 'GG' && after.status === 'GG' && after.again)) throw new NetError('niet ingediend', { at: 'loket', nl: `Je ISP is nog niet ingediend. ${(reason(bad) || {}).text || 'KU Loket gaf geen reden. Probeer het later opnieuw.'}` });
  return after.status;
}

/** who to ask about your ISP, and what was already asked and answered */
export async function ispTalk() {
  return Promise.all((await regs('boekOpo')).map(async (r) => {
    const c = ((await get(S, key('comm', r) + '/toCommunication')) || {}).d || {}, open = yes(c.showRemarks), l = open ? rows(await get(S, `ComRemarkSet?$filter=${q(`programmeId eq '${r.pid}'`)}`)) : [];
    return { reg: r, url: /^https?:\/\//.test(str(c.url)) ? str(c.url) : '', mail: str(c.emails), open, list: l.filter((x) => str(x.text)).map((x, i) => ({ id: String(i), who: str(x.author), at: clock(x.timestamp), text: str(x.text) })).sort((a, b) => a.at - b.at) };
  }));
}
const clock = (v) => { const m = /\/Date\((-?\d+)/.exec(str(v)); if (!m) return 0; const u = new Date(Number(m[1])); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes()).getTime(); };
export async function ispSay(r, text) { const t = new Date(); await put(S, 'POST', 'ComRemarkSet', { author: '', timestamp: `/Date(${Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes(), t.getSeconds())})/`, text, programmeId: r.pid, academicYear: r.yr }); }
