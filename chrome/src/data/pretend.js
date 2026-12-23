/* Invented answers of KURT and KU Leuven Print, in the shapes the real ones use: for the demo and for the pretend Toledo of the tests. */
import { KURT, PRINT } from '../net.js';
import { addDays, fromYmd, now, pad, ymd } from '../ui/util.js';

const rnd = (s) => { const x = Math.sin(s * 9301 + 49297) * 233280; return x - Math.floor(x); };
const pic = (c, d) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="${c}"/><rect x="18" y="26" width="84" height="64" fill="${d}"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${25 + (i % 6) * 12.5}" y="${34 + Math.floor(i / 6) * 20}" width="8" height="12" fill="#fff" opacity=".75"/>`).join('')}</svg>`);
const LIBS = [
  { id: 1, unit: 'Agora Learning Centre', p: 'Agora', at: 'Voorbeeldstraat 1, 3000 Leuven', h: '08:00 - 00:00', cap: 920, occ: 0.71, img: pic('#cfe6ef', '#4c8ba3'), z: [[11, 'Gelijkvloers, stille zone'], [12, 'Eerste verdieping'], [13, 'Tweede verdieping']], g: 7 },
  { id: 2, unit: '2Bergen Campusbibliotheek Arenberg', p: 'CBA', at: 'Voorbeeldlaan 6, 3001 Heverlee', h: '08:30 - 22:00', cap: 560, occ: 0.42, img: pic('#d8ecdf', '#5a9a78'), z: [[21, 'Boekenzaal'], [22, 'De kelder']], g: 4 },
  { id: 3, unit: 'Centrale Bibliotheek', p: 'Centrale Bibliotheek', at: 'Voorbeeldplein 21, 3000 Leuven', h: '09:00 - 22:00', cap: 400, occ: 0.84, img: pic('#f2e4d3', '#a77b4d'), z: [[31, 'Leeszaal']], g: 0 },
  { id: 4, unit: 'Bibliotheek Letteren', p: 'Letteren', at: 'Voorbeeldstraat 21, 3000 Leuven', h: '09:00 - 19:00', cap: 180, occ: 0.93, img: pic('#e6dff1', '#8169a8'), z: [[41, 'Leeszaal']], g: 0 },
  { id: 5, unit: 'Bibliotheek Kortrijk', p: 'Kortrijk', at: 'Voorbeeldlaan 53, 8500 Kortrijk', h: '08:30 - 21:00', cap: 210, occ: 0.38, img: pic('#dbe6f5', '#5677a6'), z: [[51, 'Leeszaal']], g: 3, city: 'Kortrijk' },
];
const hour = (s) => Number(String(s || '0').slice(0, 2)), opens = (l) => hour(l.h), closes = (l) => hour(l.h.slice(8)) || 24;
const lib = (id) => LIBS.find((l) => l.id === Number(id)), ofZone = (z) => LIBS.find((l) => l.z.some((x) => x[0] === Number(z)));
const SEATS = []; for (let c = 0; c < 6; c++) for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) SEATS.push([95 + c * 170 + (k % 3) * 44, 120 + r * 190 + (k < 3 ? -30 : 30)]);
for (let k = 0; k < 16; k++) SEATS.push([80 + k * 65, 655]);
const FLOOR = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1150" height="730"><rect width="1150" height="730" fill="#f7f6f2"/><rect x="20" y="20" width="1110" height="690" fill="#fcfbf8" stroke="#5f6b78" stroke-width="9"/><g fill="#d9c9ab"><rect x="60" y="676" width="1020" height="18" rx="6"/>${Array.from({ length: 18 }, (_, i) => `<rect x="${80 + (i % 6) * 170}" y="${110 + Math.floor(i / 6) * 190}" width="118" height="20" rx="6"/>`).join('')}</g></svg>`);
const NAMES = ['Tulp', 'Roos', 'Lelie', 'Iris', 'Klaproos', 'Zonnebloem', 'Linde'], SIZE = [[4, 8], [3, 6], [3, 6], [4, 10], [2, 4], [2, 4], [6, 12]];
const roomsOf = (l) => Array.from({ length: l.g }, (_, i) => ({ id: l.id * 100 + i, name: `${l.p} 02.${14 + i} - ${NAMES[i]}`, unit: l.unit, minParticipants: SIZE[i][0], maxParticipants: SIZE[i][1], maxDurationMinutes: 240 }));
let made = null; let nr = 900;
const mine = () => (made = made || [
  { id: 'b1', resourceId: 11027, resourceName: 'Agora - Silent Study Seat 27', d: 0, a: Math.min(20, new Date(now()).getHours()), n: 4 }, { id: 'b2', resourceId: 100, resourceName: 'Agora 02.14 - Tulp', d: 1, a: 14, n: 2, subject: 'Groepswerk marketing' },
].map(({ d, a, n, ...x }) => ({ subject: x.resourceName, purpose: '', participants: [ME], isEditable: true, status: 'Booked', ...x, startDate: ymd(addDays(now(), d)), endDate: ymd(addDays(now(), a + n >= 24 ? d + 1 : d)), startTime: pad(a) + ':00', endTime: pad((a + n) % 24) + ':00' })));
const ME = { uid: 'R0789012', email: 'lotte.vermeulen@student.kuleuven.be' };
function alloc(rid, day) {
  const l = rid < 1000 ? lib(Math.floor(rid / 100)) : ofZone(Math.floor(rid / 1000)), seed = Number(day.replace(/-/g, '')) % 89, full = rid < 1000 ? 0.42 : l.occ * 0.45, o = [];
  for (let h = 0; h < 24; h++) o.push(h < opens(l) || h >= closes(l) ? 'C' : rnd(rid * 31 + Math.floor(h / 2) * 5 + seed) < full ? 'B' : 'A');
  mine().filter((b) => b.resourceId === rid && b.startDate === day).forEach((b) => { for (let h = hour(b.startTime); h < (hour(b.endTime) || 24); h++) o[h] = 'B'; });
  return o.join('');
}
const run = (s, h) => { let n = 0; while (s[h + n] === 'A') n++; return n; };
const err = (status, message) => ({ status, body: { message } });
/** answers {status, body} */
export function kurt(method, url, sent) {
  const u = new URL(url), p = u.pathname.replace(/^\/api/, '').replace(/\/$/, ''), q = (k) => u.searchParams.get(k) || '', ok = (body) => ({ status: 200, body }); let m;
  if (p === '/information') return ok({ ...ME, firstName: 'Lotte' });
  if (p === '/tiles') return ok([['Leuven', 1, (l) => !l.city], ['Kortrijk', 1, (l) => l.city]].map(([name, tileGroup, f]) => ({ name, tileGroup, locations: LIBS.filter(f).map((l) => ({ id: l.id, unit: l.unit, thumbnailUrl: l.img })) })));
  if ((m = /^\/locations\/(\d+)$/.exec(p))) { const l = lib(m[1]); return ok({ id: l.id, unit: l.unit, address: l.at, openingHoursToday: l.h, closedToday: false, fullImageUrl: l.img, navigationUrl: 'https://www.google.com/maps/search/?api=1&query=50.8786%2C4.7004', zones: l.z.map(([id, name]) => ({ id, name, resourceTypeIds: [302] })) }); }
  if ((m = /^\/occupancies\/(\d+)$/.exec(p))) { const l = lib(m[1]); return ok({ capacity: l.cap, occupancy: Math.round(l.cap * l.occ), closed: false }); }
  if (p === '/resourcetypes') return ok([{ id: 302, name: 'Study seat' }, ...(lib(q('locationId')).g ? [{ id: 1, name: 'Group work room' }] : [])]);
  if (p === '/parameters') { const l = lib(q('locationId')), h = new Date(now()).getHours(); return ok({ startDates: [0, 1, 2].map((i) => ({ value: ymd(addDays(now(), i)), startTimes: Array.from({ length: closes(l) - opens(l) }, (_, k) => opens(l) + k).filter((x) => i || x >= h).map((x) => ({ value: pad(x) + ':00' })) })) }); }
  if (p === '/zoneavailabilities') { const z = Number(q('zoneId')), l = ofZone(z), d = q('startDate'), h = hour(q('startTime')); return ok({ location: { unit: l.unit }, zone: { name: l.z.find((x) => x[0] === z)[1] }, floorPlan: { floorPlanUrl: FLOOR, floorPlanWidth: 1150, floorPlanHeight: 730 }, availabilities: SEATS.map(([positionX, positionY], i) => ({ resourceId: z * 1000 + i + 1, resourceName: `${l.p} - Silent Study Seat ${i + 1}`, positionX, positionY, availableHours: run(alloc(z * 1000 + i + 1, d), h) })) }); }
  if (p === '/resourceavailabilities') { const id = Number(q('resourceId')), l = id < 1000 ? lib(Math.floor(id / 100)) : ofZone(Math.floor(id / 1000)); return ok({ availabilities: [{ id, name: id < 1000 ? roomsOf(l)[id % 100].name : `${l.p} - Silent Study Seat ${id % 1000}`, unit: l.unit, slotAllocation: alloc(id, q('startDate')), maxDurationMinutes: id < 1000 ? 240 : 960, tags: id % 3 ? [{ id: 'power socket nearby' }, { id: 'silence' }] : [{ id: 'window' }] }] }); }
  if (p === '/resourcetypeavailabilities') return ok({ availabilities: Number(q('pageNumber')) ? [] : roomsOf(lib(q('locationId'))).map((r) => ({ ...r, slotAllocation: alloc(r.id, q('startDate')) })) });
  if ((m = /^\/resources\/(\d+)$/.exec(p))) { const id = Number(m[1]), l = id < 1000 ? lib(Math.floor(id / 100)) : ofZone(Math.floor(id / 1000)); return ok({ id, name: id < 1000 ? roomsOf(l)[id % 100].name : `${l.p} - Silent Study Seat ${id % 1000}`, locationId: l.id, subjectIsRequired: id < 1000, conditionsOfUseNlUrl: 'https://bib.kuleuven.be/' }); }
  if ((m = /^\/participants\/(.+)$/.exec(p))) { const s = decodeURIComponent(m[1]).toLowerCase(); return /^[rq]\d{7}$/.test(s) ? ok({ uid: s.toUpperCase(), email: ({ r0812345: 'jonas.maes', r0823456: 'emma.declercq' }[s] || 'student.' + s.slice(-4)) + '@student.kuleuven.be' }) : /@/.test(s) ? ok({ uid: 'R08' + pad(s.length) + '111', email: s }) : err(404, 'Not found'); }
  if (p === '/reservations' && method === 'GET') return ok(mine());
  if (p === '/reservations') {
    if (method === 'PUT') { const i = mine().findIndex((b) => b.id === sent.id); if (i < 0) return err(404, 'Not found'); if (sent.startTime !== made[i].startTime && fromYmd(made[i].startDate) + hour(made[i].startTime) * 36e5 <= now()) return err(400, 'Cannot change start when reservation has started'); made[i] = { ...made[i], ...sent }; return ok(made[i]); }
    const al = alloc(sent.resourceId, sent.startDate); for (let h = hour(sent.startTime); h < (hour(sent.endTime) || 24); h++) if (al[h] !== 'A') return err(400, 'Resource is not available');
    const b = { ...sent, id: 'b' + ++nr, status: 'Booked', isEditable: true }; mine().push(b); return ok(b);
  }
  if ((m = /^\/reservations\/([^/]+)$/.exec(p))) { const b = mine().find((x) => x.id === m[1]); if (!b) return err(404, 'Not found'); if (method === 'DELETE') { made = made.filter((x) => x !== b); return ok(null); } const h = new Date(now()).getHours(); return ok({ ...b, maxDurationMinutes: 960, minDurationMinutes: 60, possibleStartDates: [{ value: b.startDate, startTimes: Array.from({ length: 24 }, (_, x) => x).filter((x) => b.startDate !== ymd(now()) || x > h).map((x) => ({ value: pad(x) + ':00' })) }] }); }
  if (p === '/validations') { const b = mine().find((x) => x.resourceId === sent.resourceId); if (!b) return ok({ status: 11, messages: ['You have **no** reservation here.'] }); b.status = sent.action === 10 ? 'Checked in' : 'Checked out'; return ok({ status: sent.action === 10 ? 10 : 14, messages: [] }); }
  return err(404, 'Not found');
}

/* ---- Print: the pages of PaperCut, as far as they are read */
const EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], stampOf = (t) => { const d = new Date(t), h = d.getHours(); return `${EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} ${h % 12 || 12}:${pad(d.getMinutes())}:00 ${h < 12 ? 'AM' : 'PM'}`; };
const back = (n, h) => addDays(new Date(now()).setHours(h, 12, 0, 0), -n), Q = (c, s) => `icts-s-prt6\\KULeuven${c}_A4_${s}-Sided`, c2 = (v) => (v < 0 ? '-' : '') + '€' + Math.abs(v).toFixed(2).replace('.', ',');
let P = null; const paper = () => (P = P || { bal: 7.4, opt: {}, files: [], done: [], held: [{ id: 11, t: back(0, 9), doc: 'Werkcollege 2.pdf', p: Q('Black', 'Double'), n: 6, c: 0.3 }, { id: 12, t: back(1, 16), doc: 'Paper marketing.docx', p: Q('Color', 'Double'), n: 14, c: 2.1 }],
  log: [[1, 14, 'Slides week 1.pdf', 12, 0, 0.6], [5, 10, 'Inschrijving.pdf', 1, 0, 0.05], [7, 16, 'Statistiek formules.pdf', 8, 2, 0.6]], pay: [[1, 14, -0.6, 7.4, 'Print job', ''], [5, 10, -0.05, 8, 'Print job', ''], [6, 11, 5, 8.05, 'Web payment', 'Bancontact']] });
const html = (b) => ({ status: 200, html: `<html><body><a href="/app?service=direct/1/UserSummary/$Header.logoutLink">Log out</a><div id="main">${b}</div></body></html>` });
const td = (c, v) => `<td class="${c}ColumnValue">${v}</td>`;
export function print(method, url, sent) {
  const u = new URL(url), S = paper(), s = decodeURIComponent((method === 'POST' ? new URLSearchParams(typeof sent === 'string' ? sent : '').get('service') : u.searchParams.get('service')) || ''), f = new URLSearchParams(typeof sent === 'string' ? sent : ''); let m;
  if (/^\/upload\//.test(u.pathname)) { S.files.push((sent && sent.get && sent.get('file') && sent.get('file').name) || S.next || 'document.pdf'); return { status: 200, html: '' }; }
  if ((m = /job-status\/(\w+)\.json/.exec(u.pathname))) { const j = S.done.find((x) => x.uid === m[1]); return { status: 200, body: { status: { code: 'hold-release', complete: false, formatted: 'Wacht aan de printer' }, documentName: j.doc, pages: j.n, cost: j.c.toFixed(2).replace('.', ',') } }; }
  if (s === 'page/UserSummary') return html(`<div class="stat-bal"><span class="val">${c2(S.bal)}</span></div><div class="stat-jobs"><span class="val">41</span></div><div class="stat-pages"><span class="val">312</span></div>`);
  if (s === 'page/UserReleaseJobs') return html(`<table id="jobs-table"><tr><th>x</th></tr>${S.held.map((j) => `<tr>${td('date', stampOf(j.t))}${td('printer', j.p)}${td('document', j.doc)}${td('pages', j.n)}${td('cost', c2(j.c))}${td('action', `<a href="/app?service=direct/1/UserReleaseJobs/$ReleaseStationJobs.cancel&amp;sp=S${j.id}">cancel</a>`)}</tr>`).join('')}</table>`);
  if ((m = /cancel$/.test(s) && /sp=S(\d+)/.exec(u.search))) { S.held = S.held.filter((j) => j.id !== +m[1]); return html(''); }
  if (s === 'page/UserPrintLogs') return html(`<table class="results">${S.log.map(([d, h, doc, n, col, c]) => `<tr>${td('usageDate', stampOf(back(d, h)))}${td('totalPages', `${n} (Color: ${col})`)}${td('usageCost', c2(c))}${td('documentName', doc)}${td('attributes', 'A4 Duplex: Yes')}${td('status', 'Printed')}</tr>`).join('')}</table>`);
  if (s === 'page/UserTransactions') return html(`<table class="results">${S.pay.map(([d, h, a, b, t, n]) => `<tr>${td('transactionDate', stampOf(back(d, h)))}${td('amount', c2(a))}${td('balance', c2(b))}${td('transType', t)}${td('comment', n)}</tr>`).join('')}</table>`);
  if (s === 'page/UserTransfer' || s === 'page/UserTopUpCards') return html(`<form><input type="hidden" name="service" value="direct/1/${s.slice(5)}/$Form"><input type="hidden" name="token" value="t"></form>`);
  if (/UserTransfer/.test(s)) { const a = Number(f.get('inputAmount')); if (a > S.bal) return html('<div class="errorMessage">Onvoldoende saldo.</div>'); S.bal -= a; return html('<div class="infoMessage">Transfer successful</div>'); }
  if (/UserTopUpCards/.test(s)) return html('<div class="errorMessage">Deze code bestaat niet.</div>');
  if (/^action\/1\/UserWebPrint/.test(s)) { S.files = []; return html(''); }
  if (/SelectPrinter/.test(s)) { S.opt = { p: f.get('$Hidden$0') }; return html('<input id="copies-input">'); }
  if (/OptionsAndAccount/.test(s)) { S.opt.n = Number(f.get('copies')); return { status: 200, html: html('').html.replace('</body>', "<script>var uploadFormSubmitURL = '/upload/77';</script></body>") }; }
  if (/UserWebPrintUpload/.test(s)) { const col = /Color/.test(S.opt.p); const l = S.files.map((doc, i) => ({ uid: 'u' + ++nr, id: nr, t: now(), doc, p: 'icts-s-prt6\\' + S.opt.p, n: 24 * S.opt.n, c: 24 * S.opt.n * (col ? 0.15 : 0.05), i })); S.done.push(...l); S.held.unshift(...l); return html(`<table>${l.map((j) => `<tr><td><img id="spinner-${j.uid}"></td><td><span id="document-name">${j.doc}</span></td></tr>`).join('')}</table>`); }
  return { status: 404, html: '' };
}
/** for the demo: what the service worker would answer */
export function pretend({ op, url, method = 'GET', body, name }) {
  if (op === 'piece') return {}; if (op === 'upload') { paper().next = name; print('POST', url); return { status: 200 }; }
  const at = url && new URL(url).origin, r = at === KURT ? kurt(method, url, body && JSON.parse(body)) : at === PRINT ? print(method, url, body) : null;
  return r ? { status: r.status, url, type: r.html === undefined ? 'application/json' : 'text/html', text: r.html === undefined ? JSON.stringify(r.body) : r.html } : { status: 0, err: 'demo' };
}
