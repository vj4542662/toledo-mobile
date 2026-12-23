/* KU Loket's answers for the lesson series and the exam moments, and what it does with a change. It is as strict as the real one:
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

export async function loket({ m, p, headers: h, raw, state, sap }) {
  const { od, sapDay, sapTime, move, loc } = sap, how = h['x-http-method'] || m, ok = (body, status = 200) => ({ status, body }), wall = (t) => { const d = new Date(move(t)); return `/Date(${Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes())})/`; };
  if (m === 'HEAD') return { status: 200, body: '', headers: h['x-csrf-token'] === 'Fetch' ? { 'x-csrf-token': KEY } : {} };
  if (m === 'POST' && h['x-csrf-token'] !== KEY) return { status: 403, body: 'CSRF token validation failed', headers: { 'x-csrf-token': 'Required' } };
  if (/^ZC_ISP_ST_OPO_SRV\/RegistrationSet\?.*reekskeuze/.test(p)) {
    const s = await mock.series(), up = (c) => c.parts.every((x) => x.sets.every((y) => y.opts.some((o) => o.on)));
    return ok(od([{ programmeId: '51016899', academicYear: '2026', reekskeuzeText: 'open', reekskeuzeDate: '30-06-2027', ...(/toRkEvents/.test(p) ? { toRkModules: { results: s.courses.map((c) => ({ moduleId: num(c.id), moduleDescription: `${c.code} - ${c.t}`.slice(0, 40), selectionCompleted: up(c) ? 'X' : '', toRkModuleComponents: { results: c.parts.map((x) => ({ moduleComponentId: num(x.id), moduleComponentDescription: `${c.code.toLowerCase()} - ${x.t}`, toRkEventCollections: { results: x.sets.map((y) => ({ eventCollectionId: num(x.id) + 'A', isEditable: y.edit ? 'X' : '', isFull: '', isObligated: y.must ? 'X' : '', isExempt: '',
      toRkEvents: { results: y.opts.map((o) => ({ __metadata: { uri: `https://x/rkEventSet(eventId='${num(o.id)}',moduleId='${num(c.id)}')`, type: 'ZC_ISP_ST_OPO_SRV.rkEvent' }, eventId: num(o.id), moduleId: num(c.id), eventDescription: o.t, isFull: o.full ? 'X' : '', isSelected: o.on ? 'X' : '', academicYear: '2026', programmeId: '51016899', eventCollectionId: num(x.id) + 'A' })) } })) } })) } })) } } : {}) }]));
  }
  if (/^ZC_ISP_ST_OPO_SRV\/rkMomentSet/.test(p)) {
    const ask = h.rkevents && JSON.parse(h.rkevents), d = /referenceDate eq '(\d{4})(\d\d)01' and academicYear eq '\d{4}'/.exec(p); if (!ask || !ask[0].programmeId || !d) return ok(err('SY/530', 'RFC Error: This line is not contained in the table'), 400);
    const a = Date.UTC(+d[1], +d[2] - 1, -6), b = Date.UTC(+d[1], +d[2], 7), l = await mock.seriesTimes(ask[0].events.map((e) => back.get(e))); // a month and about a week on both sides
    return ok(od(l.filter((x) => move(x.start) >= a && move(x.start) < b).map((x, i) => ({ momentId: String(i), eventId: num(x.opt), startDate: wall(x.start), endDate: wall(x.end), resourceDescription: x.room, lecturers: '' }))));
  }
  if (/^ZC_ISP_ST_OPO_SRV\/\$batch/.test(p) && m === 'POST') {
    const l = parts(raw); state.batch = l;
    if (state.locked) return { status: 202, type: 'multipart/mixed; boundary=X', body: `--X\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(err('SAVE_ISP_EVENT_LOCK', ''))}\r\n--X--` };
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
