/* KU Loket's answers for the ISP (courses, series, handing in, remarks) and the exam moments, and what it does with a change. It is as strict as the real one:
   a change needs the key, a batch says "202" even when it is refused, and the hours of a series need your series in a header. */
import { mock } from '../../src/data/mock.js';

const KEY = 'sleutel-kuloket', no = new Map(), back = new Map();
/** the real one has numbers where the demo has names */
const num = (id) => { if (!no.has(id)) { const n = String(58990000 + no.size); no.set(id, n); back.set(n, id); } return no.get(id); };
const err = (code, text) => ({ error: { code: '/IWBEP/CX_MGW_BUSI_EXCEPTION', message: { lang: 'nl', value: code }, innererror: { errordetails: [{ code, message: text, severity: 'error', target: '' }] } } });

/** the parts of a batch: [[how, path, fields]] */
export function parts(raw) {
  return raw.split(/^--changeset\w*(?:--)?\r?$/m).slice(1, -1).map((p) => { const [, how, path] = /^(\w+) (\S+) HTTP\/1\.1\r?$/m.exec(p), body = p.slice(p.indexOf('\r\n\r\n', p.indexOf('HTTP/1.1')) + 4).trim(); return [how, decodeURIComponent(path.split('?')[0]), JSON.parse(body)]; });
}

/** the courses of the demo as KU Loket's own list of nodes */
const PERIOD = ['001', '002', '003'];
const STAT = { Behaald: 'credit', Vrijgesteld: 'exemption', 'Dit jaar niet aangeboden': 'not_offered' };
function nodes(x) {
  const out = [{ otype: 'SP', nodeId: '1', parentNodeId: '', hierarchyLevel: 0, description: x.spec, title: '' }], F = { programmeId: '51016899', academicYear: '2026', studentId: '00000001' };
  const go = (g, up, h) => { out.push({ ...F, otype: 'CG', nodeId: g.id, parentNodeId: up, hierarchyLevel: h, title: g.own ? 'TOEV' : g.t, description: g.note.replace(/\n/g, '<BR>'), credits: '0.00000' }); g.items.forEach((c) => out.push({ ...F, otype: 'SM', nodeId: c.id, parentNodeId: g.id, hierarchyLevel: h + 1, title: c.t, ectsCode: c.code, credits: c.sp + '.00000', offerPeriod: PERIOD[c.sem], startPhase: '0' + (c.from || 1), endPhase: '0' + (c.to || 1), opoObligated: c.must ? 'X' : '', timesBooked: c.again ? '1' : '0', bookingStatus: c.on ? 'booked' : STAT[c.tag] || 'bookable', ectsURL: 'onderwijsaanbod.kuleuven.be/syllabi/n/' + c.code + 'N.htm', bookreason: '' })); g.kids.forEach((k) => go(k, g.id, h + 1)); };
  x.groups.forEach((g) => go(g, '', 1)); return out.map((n) => ({ __metadata: { uri: `https://x/IndividualStudyProgrammeSet('${n.nodeId}')`, type: 'ZC_ISP_ST_OPO_SRV.IndividualStudyProgramme' }, ...n, toX: { __deferred: { uri: 'x' } } }));
}
const heads = (l) => encodeURIComponent(l.map((m) => `51016899 ${m.code} ECTS: ${m.what || ''} ${m.sev})`).join('|'));

export async function loket({ m, p, headers: h, raw, state, sap }) {
  const { od, sapDay, sapTime, move, loc } = sap, how = h['x-http-method'] || m, ok = (body, status = 200) => ({ status, body }), wall = (t) => { const d = new Date(move(t)); return `/Date(${Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes())})/`; };
  if (m === 'HEAD') return { status: 200, body: '', headers: h['x-csrf-token'] === 'Fetch' ? { 'x-csrf-token': KEY } : {} };
  if (m === 'POST' && h['x-csrf-token'] !== KEY) return { status: 403, body: 'CSRF token validation failed', headers: { 'x-csrf-token': 'Required' } };
  if (/^ZC_ISP_ST_OPO_SRV\/RegistrationSet\?.*reekskeuze/.test(p)) {
    const s = await mock.series(), up = (c) => c.parts.every((x) => x.sets.every((y) => y.opts.some((o) => o.on)));
    return ok(od([{ programmeId: '51016899', academicYear: '2026', reekskeuzeText: 'open', reekskeuzeDate: '30-06-2027', ...(/toRkEvents/.test(p) ? { toRkModules: { results: s.courses.map((c) => ({ moduleId: num(c.id), moduleDescription: `${c.code} - ${c.t}`.slice(0, 40), selectionCompleted: up(c) ? 'X' : '', toRkModuleComponents: { results: c.parts.map((x) => ({ moduleComponentId: num(x.id), moduleComponentDescription: `${c.code.toLowerCase()} - ${x.t}`, toRkEventCollections: { results: x.sets.map((y) => ({ eventCollectionId: num(x.id) + 'A', isEditable: y.edit ? 'X' : '', isFull: '', isObligated: y.must ? 'X' : '', isExempt: '',
      toRkEvents: { results: y.opts.map((o) => ({ __metadata: { uri: `https://x/rkEventSet(eventId='${num(o.id)}',moduleId='${num(c.id)}')`, type: 'ZC_ISP_ST_OPO_SRV.rkEvent' }, eventId: num(o.id), moduleId: num(c.id), eventDescription: o.t, isFull: o.full ? 'X' : '', isSelected: o.on ? 'X' : '', academicYear: '2026', programmeId: '51016899', eventCollectionId: num(x.id) + 'A' })) } })) } })) } })) } } : {}) }]));
  }
  const I = 'ZC_ISP_ST_OPO_SRV/', isp = async () => (await mock.ispCourses())[0], hard = (x) => x.remarks.map((m) => ({ ...m, what: 'HAW54D Internationale marketing' })), day2 = (t) => { const d = new Date(move(t)); return [d.getDate(), d.getMonth() + 1, d.getFullYear()].map((n) => String(n).padStart(2, '0')).join('-'); };
  if (p.startsWith(I + 'RegistrationSet?') && /page eq '(boekOpo|indienen)'/.test(p)) { const { reg: r } = await isp(); return ok(od([{ programmeId: r.pid, academicYear: r.yr, studentId: '00000001', organisationId: r.org, programmeDescription: r.name, status: r.status, deadlineText: r.open ? 'open' : 'gesloten', deadlineDate: day2(r.until), IsSubmitable: '', ispPrio: '1', phases: '03', ispNotAvailable: '', isDecreet: state.first ? 'X' : '' }])); }
  if (p.startsWith(I + 'IndividualStudyProgrammeSet?')) { const x = await isp(); return { status: 200, body: od(nodes(x)), headers: { validation_messages: heads(hard(x)) } }; }
  if (/\/toOposBooked/.test(p)) { const [x] = await mock.handIn(); return { status: 200, body: od(x.list.map((c) => ({ ectsCode: c.code, description: ' ' + c.t, credits: ` ${c.sp}.00000`, offerPeriod: PERIOD[c.sem], extraInfo: '' }))), headers: { validation_messages_submit: state.missing ? heads([{ code: 'SUBMIT_MissingOlaFreeBooking', sev: 'E' }]) : '51016899', sequentiality_header: encodeURIComponent(`Has sequentiality: ${x.ask.seq ? 'X' : ''} | Has progress requirement: `) } }; }
  if (p.startsWith(I + 'ModuleSet(')) { const code = (/ects='([^']*)'/.exec(p) || [])[1]; try { const c = await mock.findCourse(null, code); return ok({ d: { ects: c.code, description: c.t, stp: c.sp + '.00000', offerPeriod: PERIOD[c.sem], organisation: c.org, objid: '50012345', link: 'onderwijsaanbod.kuleuven.be/x', toY: { __deferred: {} } } }); } catch { return ok(err('ECTS_NotFound', 'ECTS_NotFound'), 400); } }
  if (p.startsWith(I + 'SubmitISP?')) { state.submit = Object.fromEntries([...p.matchAll(/(\w+)='([^']*)'/g)].map((m) => [m[1], m[2]])); if (state.locked) return ok(err('SAVE_ISP_STUDENT_LOCK', 'SAVE_ISP_STUDENT_LOCK'), 400); await mock.submitIsp(); return { status: 204, body: '' }; }
  if (/\/toCommunication/.test(p)) { const [x] = await mock.ispTalk(); return ok({ d: { programmeId: x.reg.pid, emails: '', url: x.url, showRemarks: 'X' } }); }
  if (p.startsWith(I + 'ComRemarkSet') && m === 'GET') { const [x] = await mock.ispTalk(); return ok(od(x.list.map((y) => ({ author: y.who, text: y.text, timestamp: wall(y.at) })))); }
  if (p.startsWith(I + 'ComRemarkSet') && m === 'POST') { state.said = JSON.parse(raw); await mock.ispSay(null, state.said.text); return ok({ d: state.said }, 201); }
  if (/^ZC_ISP_ST_OPO_SRV\/rkMomentSet/.test(p)) {
    const ask = h.rkevents && JSON.parse(h.rkevents), d = /referenceDate eq '(\d{4})(\d\d)01' and academicYear eq '\d{4}'/.exec(p); if (!ask || !ask[0].programmeId || !d) return ok(err('SY/530', 'RFC Error: This line is not contained in the table'), 400);
    const a = Date.UTC(+d[1], +d[2] - 1, -6), b = Date.UTC(+d[1], +d[2], 7), l = await mock.seriesTimes(ask[0].events.map((e) => back.get(e))); // a month and about a week on both sides
    return ok(od(l.filter((x) => move(x.start) >= a && move(x.start) < b).map((x, i) => ({ momentId: String(i), eventId: num(x.opt), startDate: wall(x.start), endDate: wall(x.end), resourceDescription: x.room, lecturers: '' }))));
  }
  if (/^ZC_ISP_ST_OPO_SRV\/\$batch/.test(p) && m === 'POST') {
    const l = parts(raw); state.batch = l;
    if (state.locked) return { status: 202, type: 'multipart/mixed; boundary=X', body: `--X\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(err('SAVE_ISP_EVENT_LOCK', ''))}\r\n--X--` };
    if (l.some(([, x]) => x.startsWith('IndividualStudyProgrammeSet'))) {
      const code = l.map(([how2, x, f]) => ({ how2, id: (/\('(\w+)'\)/.exec(x) || [])[1], f })), have = nodes(await isp());
      if (code.some((c) => c.how2 === 'PUT' && have.find((n) => n.nodeId === c.id).ectsCode !== c.f.ectsCode)) return { status: 202, type: 'multipart/mixed; boundary=X', body: `HTTP/1.1 400 Bad Request\r\n\r\n${JSON.stringify(err('SAVE_IllegalAction', 'SAVE_IllegalAction'))}` };
      await mock.saveCourses(null, { set: code.filter((c) => c.how2 === 'PUT' && c.f.ectsCode !== state.stuck).map((c) => ({ code: c.f.ectsCode, on: c.f.bookingStatus === 'booked' })), add: code.filter((c) => c.how2 === 'POST').map((c) => ({ code: c.f.ectsCode, t: c.f.title, sp: Number(c.f.credits), sem: PERIOD.indexOf(c.f.offerPeriod) })) });
      return { status: 202, type: 'multipart/mixed; boundary=X', body: '--X\r\nContent-Type: multipart/mixed; boundary=Y\r\n\r\n' + l.map(() => '--Y\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 204 No Content\r\n\r\n').join('\r\n') + '\r\n--Y--\r\n--X--' };
    }
    const s = await mock.series(), id = (x) => back.get((/eventId='(\d+)'/.exec(x) || [])[1]), add = l.filter(([, , f]) => f.isSelected === 'X').map(([, x]) => id(x)), sets = s.courses.flatMap((c) => c.parts.flatMap((x) => x.sets));
    await mock.saveSeries(add.map((o) => ({ set: sets.find((y) => y.opts.some((z) => z.id === o)).id, add: [o], drop: [] })));
    return { status: 202, type: 'multipart/mixed; boundary=X', body: '--X\r\nContent-Type: multipart/mixed; boundary=Y\r\n\r\n' + l.map(() => '--Y\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 204 No Content\r\n\r\n').join('\r\n') + '\r\n--Y--\r\n--X--' };
  }
  const k = (n) => (new RegExp(`${n}='([^']*)'`).exec(p) || new RegExp(`${n} eq '([^']*)'`).exec(p) || [])[1], exam = async () => (await mock.exams()).find((x) => x.id === k('evaluationId'));
  if (/^ZC_IER_SRV\/ExamSet/.test(p)) { const x = await exam(); return ok(od(!x || !(x.choose || x.swap) ? [] : (await mock.examDays(x.key)).map((y) => ({ evaluationId: x.id, academicYear: '2026', periodId: y.key.p, offerNo: y.key.o, examDate: sapDay(y.start), examBegtime: sapTime(y.start), examEndtime: sapTime(y.end), chosen: y.on, moduleTitle: x.title, moduleCode: x.code, toLocation: loc(y.room), toStaff: { results: [{ staffName: y.people }] } })))); }
  if (/^ZC_IER_SRV\/EvaluationSet\(/.test(p) && how === 'MERGE') {
    const x = await exam(), f = JSON.parse(raw || '{}'); if (!x) return ok(err('404', ''), 404);
    if (f.deregistered) await mock.leaveExam(x.key); else if (f.offerNo === k('offerNo') && !state.full) await mock.chooseExam({ ...x.key, p: k('periodId'), o: f.offerNo });
    return { status: 204, body: '' };
  }
  return null;
}
