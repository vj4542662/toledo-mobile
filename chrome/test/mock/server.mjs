/* A pretend Toledo for testing: the portal, Blackboard, KU Loket and Kaltura on one local server, answering in the shapes the
   real ones use, about the invented student of the demo. Nothing here talks to the real sites.
   node test/mock/server.mjs [port]; GET /__log gives every write, POST /__set {"out":["ultra"]} signs a site out. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, ME } from '../../src/data/mock.js';
import { alma, attest, kurt, print, sport } from '../../src/data/pretend.js';
import { odata } from '../../src/data/pretend-loket.js';
import { setClock } from '../../src/ui/util.js';
import { loket } from './loket.mjs';

const WEEK = 7 * 864e5, T0 = new Date(2026, 8, 29, 12, 24).getTime(), SHIFT = Math.round((Date.now() - T0) / WEEK) * WEEK;
const move = (t) => (t ? shiftDay(t) : 0);
function shiftDay(t) { const d = new Date(t); d.setDate(d.getDate() + SHIFT / 864e5); return d.getTime(); } // by calendar day, so 08:30 stays 08:30
const iso = (t) => new Date(move(t)).toISOString(), p2 = (n) => String(n).padStart(2, '0');
/** a course description in the shape KU Leuven's site has */
const pane = (n, t, h) => [`<li class="nav-item"><a class="nav-link" href="#" data-bs-target="#${n}">${t} </a></li>`, `<div class="tab-pane fade in" id="${n}">${h}</div>`];
const card = (id, t, meta, tabs) => { const p = tabs.map(([a, h], i) => pane(`${id}-${i}`, a, h)); return `<div class="card"><div class="collapse-button text-bg-primary" id="heading${id}"><button class="btn btn-block"> ${meta ? '6 ECTS ' : ''}${t} <span>(B-KUL-${id})</span></button></div><div id="collapseOa${id}" class="collapse"><div class="card-body custom-card-body">${meta}<div><ul class="nav nav-tabs only-web">${p.map((x) => x[0]).join('')}</ul><div class="tab-content">${p.map((x) => x[1]).join('')}</div></div></div></div></div>`; };
const icon = (n, t) => `<p class="flex-display"><img src="https://onderwijsaanbod.kuleuven.be/images/icons/${n}.png" class="custom-icons"> ${t}</p>`;
const sheet = (c) => `<!DOCTYPE html><title>${c.title} | KU Leuven</title><main><div class="kuleuven-banner"><h2 class="mb-0">${c.title} (B-KUL-${c.code})</h2><div class="card-body-right">${icon('storage', c.sp + ' studiepunten')}${icon('circle-half', 'Eerste semester')}${icon('schedule', '39 uren')}${icon('transcribe', 'Nederlands')}</div></div><div class="container"><div class="only-web"><h3>Doelstellingen</h3></div><div class="only-print"><h3 id="doelstelling">Doelstellingen</h3><p>Na dit vak kan je:</p><ul><li>de basis van ${c.title} uitleggen</li><li>ze toepassen op een actueel voorbeeld</li></ul><h3 id="begintermen">Begintermen</h3><p>Vlot werken met functies en grafieken.</p><h3 id="plaats_in_het_onderwijsaanbod">Dit opleidingsonderdeel is opgenomen in</h3><ul><li><a href="#">Bachelor</a></li></ul></div><div class="activities-section"><h3 id="onderwijsleeractiviteiten">Onderwijsleeractiviteiten</h3><div id="accordiononderwijsleeractiviteiten">${card(c.code.toLowerCase(), c.title + ': hoorcollege', icon('storage', '6 studiepunten') + icon('transcribe', 'Nederlands'), [['Inhoud', '<p>Zes hoofdstukken, telkens met voorbeelden.</p>'], ['Studiemateriaal', '<p>Handboek en slides op Toledo.</p>'], ['Leeg', ' ']])}</div><h3 id="evaluatieactiviteiten">Evaluatieactiviteiten</h3><div id="accordionevaluatieactiviteiten">${card('E' + c.code.toLowerCase(), 'Evaluatie: ' + c.title, '', [['Toelichting', '<p>Schriftelijk examen met gesloten boek.</p>'], ['Herexamen', '<p>Zelfde vorm.</p>']])}</div></div></div></main>`;
const FACE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==', 'base64');
const sapDay = (t) => { const d = new Date(move(t)); return `/Date(${Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())})/`; }, sapTime = (t) => { const d = new Date(t); return `PT${p2(d.getHours())}H${p2(d.getMinutes())}M00S`; }, dmy = (t) => { const d = new Date(move(t)); return `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()}`; };
const C = await mock.courses(), byPk = new Map(C.map((c) => [c.pk, c]));
C.forEach((c) => { c.lu = c.kind === 'vak' ? `ULTRA-B-KUL-${c.code}-2627` : `ULTRA-C-KUL-${c.pk.replace(/\D/g, '')}`; });
const people = new Map([[ME.id, { id: '_1_1', name: ME.name, email: ME.email }]]); let pid = 100;
const who = (n) => { for (const p of people.values()) if (p.name === n) return p; const p = { id: `_${++pid}_1`, name: n, email: n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/ +/g, '.') + '@kuleuven.be' }; people.set(p.id, p); return p; };
const user = (n) => { const p = typeof n === 'string' ? who(n) : n, [g, ...f] = p.name.split(' '); return { id: p.id, givenName: g, familyName: f.join(' '), preferredDisplayName: 'GIVEN_NAME', emailAddress: p.email }; }; // it says which first name to use, not the name
const MEID = '_1_1', gid = (g) => `_90${g.id.slice(1)}_1`;

/* ---- Blackboard: contents as a flat list with parents */
const items = new Map(); let n = 5000;
const fileJson = (f) => ({ fileName: f.name, mimeType: { pdf: 'application/pdf', mp4: 'video/mp4' }[f.ext] || 'application/octet-stream', fileSize: f.size, permanentUrl: `/bbcswebdav/pid-1/${encodeURIComponent(f.name)}`, viewerUrl: '', resourceUrl: `/bbcswebdav/pid-1/${encodeURIComponent(f.name)}` });
const anchor = (f) => `<a href="${fileJson(f).permanentUrl}" data-bbtype="attachment" data-bbfile='${JSON.stringify({ ...fileJson(f), displayName: f.name, linkName: f.name, render: 'attachment' }).replace(/'/g, '&#39;')}'>${f.name}</a>`;
const kaltura = (v, t) => `<a href="#" data-bbtype="embedded-app" data-bbfile='${JSON.stringify({ url: `https://kaltura-kaf.edu.kuleuven.cloud/browseandembed/index/media/entryid/0_${v.replace(/[^a-z0-9]/g, '').padEnd(8, 'x').slice(0, 8)}/showDescription/false`, title: t, linkRefId: '_77_1', deploymentId: '1' })}'></a>`;
function add(pk, up, x) {
  const id = /^_\d+_1$/.test(x.id) ? x.id : `_${++n}_1`, base = { id, parentId: up, title: x.title, modifiedDate: iso(x.date || T0 - 6 * 864e5), state: { done: 'Completed', started: 'Started' }[x.state] || 'None', visibility: 'VISIBLE', isReviewable: true, permissions: { canUpdateReviewState: true }, contentDetail: {}, __pk: pk, __new: !!x.isNew, __old: x.id };
  const put = (h, d) => { base.contentHandler = h; base.contentDetail = { [h]: d }; items.set(id, base); return id; };
  if (x.kind === 'folder') { put('resource/x-bb-folder', {}); x.kids.forEach((k) => add(pk, id, k)); } else if (x.kind === 'doc') { put('resource/x-bb-folder', { isBbPage: true }); items.set(`_${++n}_1`, { id: `_${n}_1`, parentId: id, title: 'ultraDocumentBody', contentHandler: 'resource/x-bb-document', contentDetail: {}, body: { rawText: x.body + (x.files || []).map((f) => anchor(f.file)).join(''), displayText: x.body + (x.files || []).map((f) => anchor(f.file)).join('') }, __pk: pk }); } else if (x.kind === 'file') put('resource/x-bb-file', { file: fileJson(x.file) });
  else if (x.kind === 'video') { put('resource/x-bb-folder', { isBbPage: true }); items.set(`_${++n}_1`, { id: `_${n}_1`, parentId: id, title: 'ultraDocumentBody', contentHandler: 'resource/x-bb-document', contentDetail: {}, body: { rawText: kaltura(x.id, x.title) }, __pk: pk }); } else if (x.kind === 'link') put('resource/x-bb-externallink', { url: x.url });
  else put('resource/x-bb-asmt-test-link', { assessment: { id: 'a1' }, test: { assessment: { subtype: x.kind === 'task' ? 'Assignment' : 'Test', hasAnswerableQuestions: x.kind !== 'task', questionCount: x.kind === 'task' ? 1 : 10 }, deploymentSettings: { attemptCount: x.task.tries > 0 ? Number(x.task.tries) : 0, allowFileSubmission: true, allowTextSubmission: true, isLateAttemptCreationDisallowed: false } }, gradingColumn: { id: col(pk, id), dueDate: x.due ? iso(x.due) : null, possible: x.task.points, assessmentSubtype: x.kind === 'task' ? 'Assignment' : 'Test' } }), (base.__task = x.task);
  return id;
}
const cols = new Map(), col = (pk, id) => { const k = `_${900000 + Number(id.split('_')[1])}_1`; cols.set(k, { pk, cid: id }); return k; };
const kidsOf = (pk, up) => [...items.values()].filter((x) => x.__pk === pk && x.parentId === up).map(({ __pk, __new, __old, __task, ...x }) => x);
for (const c of C) for (const x of await mock.contents(c.pk)) add(c.pk, 'ROOT', x);
// a page with everything on it: text, a file in between, two weblectures and a film from YouTube
add('_90103_1', 'ROOT', { id: 'mix', kind: 'doc', title: 'Week 2: regressie in het kort', body: `<h2>Voor de les</h2><p>Lees <strong>hoofdstuk 3</strong> en bekijk dit bestand:</p>${anchor({ name: 'Voorbereiding week 2.pdf', ext: 'pdf', size: 310000 })}<p>Daarna de eerste opname.</p>${kaltura('mixeen', 'Regressie, deel 1')}<p>En de tweede:</p>${kaltura('mixtwee', 'Regressie, deel 2')}<p>Nog een filmpje:</p><a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ" data-bbtype="video" data-bbfile='{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","title":"Uitleg op YouTube"}'>Uitleg</a><p>Vragen? Zie de <a href="https://ultra.edu.kuleuven.cloud/ultra/courses/_90103_1/announcements">aankondigingen</a>.</p>` });
// recordings the way they are named by the system of a lecture room, a recording that is an ordinary file, a file with _ in its name, and a piece of web page
add('_90103_1', 'ROOT', { id: 'rec', kind: 'folder', title: 'Weblectures', kids: [{ id: 'rec1', kind: 'video', title: 'HOGC 02.28 2026-09-21 14:09' }, { id: 'rec2', kind: 'video', title: 'HOGC 02.28 2026-09-28 14:07' }, { id: 'rec3', kind: 'file', title: 'Session 3 - Recording', file: { name: 'Session 3 - Recording.mp4', ext: 'mp4', size: 812e6 } }, { id: 'rec4', kind: 'file', title: 'Statistiek_II_formules_en_tabellen.pdf', file: { name: 'Statistiek_II_formules_en_tabellen.pdf', ext: 'pdf', size: 212e3 } }] });
add('_90103_1', 'ROOT', { id: 'blok', kind: 'doc', title: 'KLIK HIER OM TE STARTEN', body: `<p>Laatst bijgewerkt: 3 september</p><a href="/bbcswebdav/pid-1/UNSAFE_HTML_1.html" data-bbtype="embedded-unsafe-html" data-bbfile='{"linkName":"UNSAFE_HTML_1.html"}'>UNSAFE_HTML_1.html</a>` });
const msgUser = (m) => (m.me ? { id: MEID, name: ME.name } : who(m.name));

/* ---- discussions, announcements, messages, groups, gradebook */
const boards = {}; let f0 = 300, mid = 7000;
for (const c of C) {
  boards[c.pk] = (await mock.discussions(c.pk)).map((d) => {
    const fid = `_${++f0}_1`, root = `_${++mid}_1`, all = [], mk = (m, up) => { const u = msgUser(m), id = `_${++mid}_1`; all.push({ id, parentId: up, userId: u.id, ...user(u), id2: 0, body: { rawText: m.html }, postDate: iso(m.date), lifecycle: 'PUBLISHED', messageStatus: { isRead: m.read !== false, numberOfChildren: m.replies.length } }); all[all.length - 1].id = id; m.replies.forEach((r) => mk(r, id)); };
    const a = who(d.by); all.push({ ...user(a), id: root, parentId: null, userId: a.id, subject: d.title, body: { rawText: d.html }, postDate: iso(d.date), lifecycle: 'PUBLISHED', messageStatus: { isRead: true, numberOfChildren: d.msgs.length } }); d.msgs.forEach((m) => mk(m, root));
    return { fid, cid: `_${++n}_1`, title: d.title, all, date: iso(d.date) };
  });
}
const anns = {}, convs = {}; let a0 = 200, c0 = 400;
for (const c of C) {
  anns[c.pk] = (await mock.announcements(c.pk)).map((a) => ({ id: `_${++a0}_1`, title: a.title, body: { rawText: a.body, displayText: a.body }, createdDate: iso(a.date), creatorUserId: who(a.author).id, isDraft: false, readStatus: { isRead: a.read }, __old: a.id }));
  convs[c.pk] = (await mock.conversations(c.pk)).map((v) => ({ id: `_${++c0}_1`, participantIds: [MEID, ...v.who.map((x) => who(x).id)], includesAllMembers: false, unreadCount: v.unread, totalCount: v.msgs.length, updatedDate: iso(v.date), canBeRepliedTo: true, all: v.msgs.map((m, i) => ({ id: `_${c0}${i}_1`, sender: user(msgUser(m)), senderId: msgUser(m).id, body: { rawText: m.html }, postDate: iso(m.date), isRead: m.read })) }));
}
let exams = await mock.exams(), isp = await mock.isp(); const agenda = await mock.agenda(), updates = await mock.updates(), study = await mock.study();

/* ---- answers */
const state = { out: [], log: [], hits: {} };
const page = (rows) => ({ results: rows, paging: { nextPage: '' } }), od = (rows) => ({ d: { results: rows } });
const loc = (r) => ({ results: r ? [{ mnemonic: r.code.split(' ')[0], roomNumber: r.code.split(' ')[1], roomName: r.name.toUpperCase(), locationId: r.id }] : [] });
const newItem = (u) => { const c = C.find((x) => x.title === u.source); const x = c && [...items.values()].find((y) => y.__pk === c.pk && (y.__old === u.cid || y.title === u.title)); return x ? x.id : ''; };
function portal(m, p, q, body) {
  if (m === 'PATCH' && p === 'batch/events') { body.forEach((e) => { const u = updates[Number(String(e.id).slice(2))]; if (u) u.read = !!e.read; }); return {}; }
  if (m === 'PATCH' && /^enrollments\/e\d+$/.test(p)) { const c = C[Number(p.split('/e')[1])]; if ('favorite' in body) c.fav = body.favorite; if ('color' in body && !state.noColor) c.color = body.color; return {}; }
  if (m !== 'GET') return null;
  if (p === 'user') return { userId: ME.nr, givenName: ME.given, familyName: ME.family, language: 'nl' };
  if (p === 'enrollments') return C.map((c, i) => ({ id: `e${i}`, learningUnitId: c.lu, title: c.code ? `${c.title} [${c.code}]` : c.title, color: c.color, favorite: c.fav, semester: { 1: 'SEMESTER1', 2: 'SEMESTER2' }[c.sem] || 'YEAR', academicYear: c.code ? '2627' : '0', type: c.kind === 'vak' ? 'course' : 'community', available: c.open, official: c.official, role: 'Learner', link: `https://icts-p-toledo-journey.cloud.icts.kuleuven.be/learningUnits/ultraLink?batchUid=${c.lu}` }));
  if (/^enrollments\/.+\/nl$/.test(p)) { const c = C.find((x) => p.includes(x.lu)); return { ectsLink: c.ects || null, description: '', instructors: c.staff.map((s) => { const [g, ...f] = s.name.split(' '); return { firstName: g, lastName: f.join(' ') }; }) }; }
  if (p === 'events') return updates.map((u, i) => { const c = C.find((x) => x.title === u.source), k = u.kind === 'announcement' ? `?announcementId=${(anns[c.pk].find((a) => a.title === u.title) || {}).id || ''}` : u.kind === 'content' ? `?contentId=${newItem(u)}` : ''; return { id: `ev${i}`, type: u.kind === 'advalvas' ? 'advalvas' : 'notifications', subType: u.kind, title: u.title, date: move(u.date), read: u.read, sourceId: c ? c.lu : '', source: c ? c.title : 'Ad Valvas', color: u.color, url: u.kind === 'advalvas' ? `https://icts-p-toledo-valvas.cloud.icts.kuleuven.be/student/messages/${800 + i}/external` : `https://ultra.edu.kuleuven.cloud/ultra/courses/${c.pk}/outline${k}` }; });
  if (p === 'emails/unread') return { value: 4 };
  if (p === 'links') return [{ links: [{ label: 'KURT', url: 'https://kurt3.ghum.kuleuven.be/' }, { label: 'LIMO', url: 'https://limo.libis.be/index.html' }, { label: 'KALTURA-MYMEDIA', url: 'https://ultra.edu.kuleuven.cloud/webapps/mymedia' }, { label: 'LOGOUT', url: 'https://toledo.kuleuven.be/portal/Shibboleth.sso/Logout' }] }];
  if (p === 'info') return [];
  return null;
}
const colJson = (k, g) => ({ id: k, name: g.title, displayName: g.title, contentId: g.cid, score: { possible: g.max }, grading: { due: g.due ? iso(g.due) : null, attemptsAllowed: Number(g.tries) || 0 }, gradebookCategoryId: g.cat === 'Test' ? '_1_1' : '_2_1', availability: { available: 'Yes' } });
const book = {}; for (const c of C) { const own = [...cols].filter(([, v]) => v.pk === c.pk), g = await mock.grades(c.pk); book[c.pk] = own.map(([k, v]) => { const x = items.get(v.cid), y = g.find((z) => z.title === x.title) || {}; return { ...y, k, cid: v.cid, title: x.title, max: x.__task.points, tries: x.__task.tries, due: y.due || 0, text: x.__task.text + (x.__task.files || []).map((f) => anchor(f.file)).join('') }; }).concat(g.filter((y) => !own.some(([, v]) => items.get(v.cid).title === y.title)).map((y, i) => ({ ...y, k: `_${880000 + i + Number(c.pk.split('_')[1])}_1`, cid: '' }))); }
function learn(m, p, q, body) {
  let r;
  if (p === 'v1/users/me') return { id: MEID, givenName: ME.given, familyName: ME.family, studentId: '0789012', emailAddress: ME.email, avatar: null };
  if (p === 'v1/users/me/memberships') return page(C.filter((c) => c.open).map((c) => ({ id: 'm' + c.pk, role: 'S', isAvailable: true, course: { id: c.pk, courseId: c.lu, displayName: c.code ? `${c.title} [${c.code}]` : c.title, isAvailable: true, isOrganization: c.kind === 'community' } })));
  if ((r = /^v1\/users\/(_\d+_1)$/.exec(p))) { const u = people.get(r[1]) || (r[1] === MEID ? { id: MEID, name: ME.name, email: ME.email } : null); return u ? user(u) : null; }
  if (p === 'public/v1/uploads/settings') return { maxUploadSizeInBytes: 262144000 };
  if (p === 'v1/files' && m === 'POST') { const n = decodeURIComponent((/filename="([^"]+)"/.exec(body.raw || '') || [])[1] || 'bestand'); return { fileLocation: 'BB%3F' + ++mid, fileName: n, fileSize: (body.raw || '').length, mimeType: 'application/pdf' }; }
  if (p === 'v1/calendars/calendarItems') return page([{ itemSourceId: '_41_1', itemSourceType: 'blackboard.data.calendar.CalendarEntry', calendarId: '_90103_1', title: 'Einde van de inschrijvingen voor het vragenuur', startDate: iso(new Date(2026, 9, 3, 23, 59).getTime()), endDate: iso(new Date(2026, 9, 3, 23, 59).getTime()) }, { itemSourceId: '_42_1', itemSourceType: 'blackboard.data.calendar.CalendarEntry', calendarId: '_90104_1', title: 'Bedrijfsbezoek', startDate: iso(new Date(2026, 9, 6, 0, 0).getTime()), endDate: iso(new Date(2026, 9, 6, 23, 59).getTime()) }, { itemSourceId: '_43_1', itemSourceType: 'blackboard.data.calendar.CalendarEntry', calendarId: '_90103_1', title: 'Gastcollege: statistiek in de krant', startDate: iso(new Date(2026, 9, 7, 16, 0).getTime()), endDate: iso(new Date(2026, 9, 7, 17, 30).getTime()) }].concat(agenda.filter((x) => x.kind === 'deadline' || (x.kind === 'eigen' && x.id.startsWith('own'))).map((x) => { const k = x.kind === 'deadline' ? [...cols].find(([, v]) => v.cid === x.cid) : null; return x.kind === 'eigen' ? { itemSourceId: '_31_1', itemSourceType: 'blackboard.data.calendar.CalendarEntry', calendarId: 'PERSONAL', title: x.title, startDate: iso(x.start), endDate: iso(x.end) } : { itemSourceId: k ? k[0] : x.id, itemSourceType: 'blackboard.platform.gradebook2.GradableItem', calendarId: x.pk, title: x.title, startDate: iso(x.start), endDate: iso(x.end), dynamicCalendarItemProps: { eventType: x.what === 'quiz' ? 'Test' : 'Assignment' } }; })));
  if (/^public\/v1\/calendars\/items/.test(p)) return m === 'POST' ? { id: '_32_1', ...body } : {};
  if ((r = /^(v1|public\/v[12])\/courses\/(_\d+_1)\/?(.*)$/.exec(p))) return course(m, r[1], r[2], r[3], q, body);
  if (p === 'public/v1/lti/placements') return page([{ id: '_9_1', name: 'Wiskundebibliotheek', description: 'Oefenen met formules', allowStudents: true, availability: { available: 'Yes' }, launchLink: '/webapps/blackboard/execute/blti/launchPlacement?x=1' }]);
  return null;
}
/** what you handed in, per column; the ones the demo already sent have one attempt */
const tries = new Map(), tried = (pk, k) => { if (!tries.has(k)) { const g = book[pk].find((x) => x.k === k); tries.set(k, !g || g.status === 'open' ? [] : [{ id: `_${++mid}_1`, status: g.status === 'graded' ? 'COMPLETED' : 'NEEDS_GRADING', attemptDate: iso(g.on), studentSubmissionFiles: [{ id: '_1_1', fileName: 'Draaitabellen.xlsx', fileSize: 48000, viewUrl: '/bbcswebdav/x/Draaitabellen.xlsx' }], attemptReceipt: { receiptId: '4c1f0a7b', submissionDate: iso(g.on), submissionTotalSize: 48000 } }]); } return tries.get(k); };
function course(m, v, pk, p, q, body) {
  let r; const c = byPk.get(pk); if (!c) return null;
  if (v === 'v1') {
    if (p === '') return { id: pk, isBannerVisible: true, bannerImageThumbnail: null };
    if (p === 'memberships') { const st = c.staff.map((s) => ({ userId: who(s.name).id, role: s.role === 'Assistent' ? 'T' : 'P', courseRole: { roleBucket: 'TEACHING' }, user: user(s.name) })); return page(q.get('roleBucket') ? st : [...st, ...['Emma Declercq', 'Jonas Maes', 'Sofie Aerts', 'Tuur Mertens', 'Youssef El Amrani'].map((x) => ({ userId: who(x).id, role: 'S', courseRole: { roleBucket: 'LEARNING' }, user: user(x) })), { userId: MEID, role: 'S', courseRole: { roleBucket: 'LEARNING' }, user: user({ id: MEID, name: ME.name, email: ME.email }) }]); }
    if (p === 'announcements/counts') return { unreadCount: anns[pk].filter((a) => !a.readStatus.isRead).length, postedCount: anns[pk].length };
    if (p === 'discussionboards/count') return { unreadCount: boards[pk].reduce((s, d) => s + d.all.filter((x) => !x.messageStatus.isRead).length, 0) };
    if (p === 'conversations/counts') return { totalCount: convs[pk].length, unreadCount: convs[pk].reduce((s, v) => s + v.unreadCount, 0) };
    if (p === 'contents/indicators') return page([...items.values()].filter((x) => x.__pk === pk && x.__new).map((x) => ({ contentId: x.id, newData: true })));
    if (p === 'contents/INTERACTIVE') return { id: 'INTERACTIVE', permissions: { contentHandlerPermissionMap: { createDiscussion: pk === '_90103_1' } } };
    if (p === 'contents/INTERACTIVE/children') return page(boards[pk].map((d) => ({ id: d.cid, title: d.title, contentHandler: 'resource/x-bb-forumlink', contentDetail: { 'resource/x-bb-forumlink': { id: d.fid } }, modifiedDate: d.date, visibility: 'VISIBLE', genericReadOnlyData: {} })));
    if (p === 'contents' && m === 'POST' && body.parentId === 'INTERACTIVE') { const d = { cid: `_${++mid}_1`, fid: `_${++mid}_1`, title: body.title, date: new Date().toISOString(), all: [] }; boards[pk].unshift(d); return { id: d.cid, title: d.title, contentDetailUrl: `/learn/api/v1/courses/${pk}/discussionboards/default/forums/${d.fid}` }; }
    if ((r = /^contents\/(ROOT|_\d+_1)\/children$/.exec(p))) return page(kidsOf(pk, r[1]));
    if ((r = /^contents\/(_\d+_1)$/.exec(p))) return items.get(r[1]) || null;
    if ((r = /^gradebook\/columns\/(_\d+_1)\/attempts$/.exec(p))) { const l = tried(pk, r[1]); if (m !== 'POST') return { lookup: { [MEID]: l.map(({ studentSubmissionFiles, ...x }) => x) } }; const x = { id: `_${++mid}_1`, status: 'IN_PROGRESS', creationDate: new Date().toISOString(), studentSubmissionFiles: [] }; l.push(x); return x; }
    if ((r = /^gradebook\/attempts\/(_\d+_1)$/.exec(p))) {
      const x = [...tries.values()].flat().find((y) => y.id === r[1]); if (!x) return null; if (m !== 'PATCH') return x;
      if (body.studentSubmissionFiles) x.studentSubmissionFiles = body.studentSubmissionFiles.map((f) => (f.id ? f : { id: `_${++mid}_1`, fileName: f.file.fileName, fileSize: f.file.fileSize, viewUrl: '/bbcswebdav/x/' + f.file.fileName, file: f.file }));
      if (body.studentSubmission) x.studentSubmission = body.studentSubmission;
      if (body.status === 'NEEDS_GRADING' && !state.noSubmit) Object.assign(x, { status: 'NEEDS_GRADING', attemptDate: new Date().toISOString(), attemptReceipt: { receiptId: 'a3f1' + x.id.replace(/\D/g, '') + '77', submissionDate: new Date().toISOString(), submissionTotalSize: 1 } });
      return x;
    }
    if (p === 'announcements') return page(anns[pk]);
    if ((r = /^announcements\/(_\d+_1)\/status$/.exec(p))) { const a = anns[pk].find((x) => x.id === r[1]); if (a) a.readStatus.isRead = true; return {}; }
    if ((r = /^discussionboards\/default\/forums\/(_\d+_1)(?:\/(.*))?$/.exec(p))) {
      const d = boards[pk].find((x) => x.fid === r[1]); if (!d) return null; let k; const t = r[2] || '';
      if (!t) return { id: d.fid, title: d.title, isAvailable: true, createdDate: d.date };
      if (t === 'messages' && m === 'GET') return page(d.all.slice(0, 1)); // the list only gives the question itself, like the real one
      if ((k = /^messages\/(_\d+_1)\/states$/.exec(t))) { const x = d.all.find((y) => y.id === k[1]); if (x && body && body.readStateInd) x.messageStatus.isRead = true; return {}; }
      if ((k = /^messages(?:\/(_\d+_1)\/replies)?$/.exec(t))) { if (m === 'GET') return page(d.all.filter((x) => x.parentId === k[1])); const x = { ...user({ id: MEID, name: ME.name, email: '' }), id: `_${++mid}_1`, parentId: k[1] || null, userId: MEID, body: body.body, postDate: new Date().toISOString(), lifecycle: 'PUBLISHED', messageStatus: { isRead: true, numberOfChildren: 0 } }; d.all.push(x); const up = d.all.find((y) => y.id === k[1]); if (up) up.messageStatus.numberOfChildren++; return x; }
    }
    if (p === 'conversations') { if (m === 'POST') { const x = { id: `_${++c0}_1`, participantIds: [MEID, ...body.participantIds], unreadCount: 0, totalCount: 1, updatedDate: new Date().toISOString(), canBeRepliedTo: true, all: body.messages.map((y) => ({ id: `_${c0}9_1`, sender: user({ id: MEID, name: ME.name, email: '' }), senderId: MEID, body: y.body, postDate: new Date().toISOString(), isRead: true })) }; convs[pk].unshift(x); return x; } return { ...page(convs[pk].map(({ all, ...x }) => ({ ...x, messages: all.slice(-1) }))), permissions: { create: pk !== '_90107_1' } }; }
    if (p === 'conversations/options') return { messageOption: 'msg_to_anyone', isMessagesReadOnly: false };
    if ((r = /^conversations\/(_\d+_1)\/messages$/.exec(p))) { const x = convs[pk].find((y) => y.id === r[1]); if (m === 'POST') { const y = { id: `_${++mid}_1`, sender: user({ id: MEID, name: ME.name, email: '' }), senderId: MEID, body: body.body, postDate: new Date().toISOString(), isRead: true }; x.all.push(y); return y; } x.unreadCount = 0; return page(x.all); }
    if (p === 'groups') return page((GR[pk] || []).map((g) => ({ id: gid(g), title: g.title, groupSetId: g.set ? 's' + g.set : null, isAvailable: true, isShowSignUp: !g.mine, maximumEnrollment: g.max, memberships: (g.members.length ? g.members : Array.from({ length: g.n }, (_, i) => ({ name: 'Student ' + i }))).map((x) => ({ userId: x.me ? MEID : who(x.name).id })), signUpSheet: g.canJoin || !g.mine ? { name: g.set, enrollmentStartDate: iso(T0 - 9 * 864e5), enrollmentEndDate: iso(g.until), isShowGroupMembers: g.n != null, allowMembersToChangeGroups: true } : null })));
    if (p === 'groupsets') return page([...new Set((GR[pk] || []).map((g) => g.set))].map((s) => ({ id: 's' + s, title: s })));
    if (p === 'collabultra/sessions') return page([{ id: 's1', name: 'Vragenuur met de assistent', startTime: iso(T0 + 2 * 864e5), endTime: iso(T0 + 2 * 864e5 + 36e5), active: true }, { id: 's2', name: c.title + ' (vaste ruimte)', startTime: iso(T0 - 30 * 864e5), noEndDate: true, courseRoomEnabled: true, active: true }]);
    if (p === 'meetings') return page([0, 1, 2].map((i) => ({ id: 'mt' + i, title: `Les ${i + 1}`, start: iso(T0 - (i + 1) * WEEK) })));
    if (p === 'attendanceRecords') return page([{ meetingId: 'mt0', status: 'Present' }, { meetingId: 'mt1', status: 'Late' }]);
  }
  if ((r = /^contents\/(_\d+_1)\/users\/_1_1\/reviewStatus$/.exec(p))) { const x = items.get(r[1]); if (m === 'PATCH') x.state = body.reviewed ? 'Completed' : 'None'; return { reviewed: x.state === 'Completed' }; }
  if (v === 'public/v1' && (r = /^contents\/(_\d+_1)$/.exec(p))) { const k = [...cols].find(([, x]) => x.cid === r[1]), g = k && book[pk].find((x) => x.k === k[0]); return { id: r[1], contentHandler: { id: 'resource/x-bb-asmt-test-link', gradeColumnId: k && k[0], instructions: g && g.text } }; }
  if (v === 'public/v2' && m === 'PUT' && (r = /^groups\/(_\d+_1)\/users\/_1_1$/.exec(p))) {
    if (state.groupFull) return { __status: 409, code: 'maximumEnrollmentsExceeded', message: 'full' };
    const g = GR[pk].find((x) => gid(x) === r[1]); GR[pk].filter((x) => x.set === g.set).forEach((x) => { const was = x.mine; x.mine = x === g; x.members = x.members.filter((y) => !y.me).concat(x.mine ? [{ name: ME.name, me: true }] : []); if (x.n != null) x.n += (x.mine ? 1 : 0) - (was ? 1 : 0); }); return { userId: MEID, groupId: r[1] };
  }
  if (p === 'gradebook/categories') return page([{ id: '_1_1', title: 'Test' }, { id: '_2_1', title: 'Assignment' }]);
  if (p === 'gradebook/columns') return page(book[pk].map((g) => colJson(g.k, g)));
  if ((r = /^gradebook\/columns\/(_\d+_1)$/.exec(p))) { const g = book[pk].find((x) => x.k === r[1]); return g ? colJson(g.k, g) : null; }
  if ((r = /^gradebook\/columns\/(_\d+_1)\/attempts$/.exec(p))) { const g = book[pk].find((x) => x.k === r[1]); if (tries.has(r[1])) return page(tries.get(r[1]).map((x) => ({ id: x.id, status: { NEEDS_GRADING: 'NeedsGrading', COMPLETED: 'Completed', IN_PROGRESS: 'InProgress' }[x.status], attemptDate: x.attemptDate }))); return page(!g || g.status === 'open' ? [] : [{ id: 'at1', status: g.status === 'graded' ? 'Completed' : 'NeedsGrading', attemptDate: iso(g.on), modified: iso(g.on), feedback: g.feedback || '' }]); }
  if (/^gradebook\/users\//.test(p)) return page(book[pk].filter((g) => g.status !== 'open').map((g) => ({ columnId: g.k, status: g.status === 'graded' ? 'Graded' : 'NeedsGrading', displayGrade: g.score != null ? { score: g.score, possible: g.max, scaleType: 'Score' } : undefined, lastRelevantDate: iso(g.on) })));
  return null;
}
const GR = {}; for (const c of C) GR[c.pk] = await mock.groups(c.pk);
function sap(p) {
  if (/ZC_EP_SCHEDULE_SRV\/Events/.test(p)) { const w = [...p.matchAll(/datetime'(\d{4})-(\d\d)-(\d\d)T/g)].map((y) => Date.UTC(+y[1], +y[2] - 1, +y[3])), day = (t) => { const d = new Date(move(t)); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }, ex = exams.filter((x) => x.start).map((x) => ({ ...x, title: 'Evaluation: ' + x.title, form: '', room: null, people: '' }));
    return od([...agenda.filter((x) => x.kind === 'les'), ...ex].filter((x) => day(x.start) >= w[0] && day(x.start) <= w[1]).map((x) => ({ date: sapDay(x.start), start_time: sapTime(x.start), end_time: sapTime(x.end), ola_description: x.title, workFormDesc: x.form, ects_code: x.code, EventLocationSet: loc(x.room), EventTeacherSet: { results: x.people ? [{ name: x.people }] : [] } }))); }
  if (/EvaluationSet/.test(p)) return od(exams.map((x) => ({ academicYear: '2026', periodId: x.key.p, offerNo: x.key.o, evaluationStatus: x.gone ? '06' : x.start ? '04' : '01', deregistered: !!x.gone, moduleCode: x.code, moduleTitle: x.title, evaluationId: x.id, evaluationText: x.note, examDate: x.start ? sapDay(x.start) : null, examBegtime: x.start ? sapTime(x.start) : 'PT00H00M00S', examEndtime: 'PT00H00M00S', toLocation: loc(x.room), toStaff: { results: [] }, hasAlternatives: !!(x.choose || x.swap), toExam: { results: x.choose ? [1, 2, 3].map((i) => ({ examId: i })) : [] }, updateFrom: x.choose || x.swap ? sapDay(T0 - 9 * 864e5) : null, updateUntil: x.choose || x.swap ? sapDay((x.choose || x.swap).until) : null, deregisterFrom: x.out ? sapDay(x.out.from) : null, deregisterUntil: x.out ? sapDay(x.out.until) : null, deregisterAllowed: !!x.out })));
  if (/RegistrationSet\(.*toStudyPointTotal/.test(p)) return { d: { firstPeriod: String(isp.sp.s1), secondPeriod: String(isp.sp.s2), wholeYear: String(isp.sp.y) } };
  const s = study[0];
  if (/toKeyNumbers/.test(p)) return od([{ keyName: 'diplomaPercentage', keyValue: String(s.pct) }]);
  if (/toKeyNumber/.test(p)) return od([{ posStudyPoints: String(s.total) }]);
  if (/toStudyProgress/.test(p)) return od([{ status: 'Behaald', credits: String(s.got) }, { status: 'Opgenomen', credits: String(s.now) }]);
  if (/toAcyearTotal/.test(p)) return od(s.years.map((y) => ({ academicYear: y.y, toResultTotal: { results: y.c.map((c) => ({ moduleCode: c.code, moduleDescription: c.t, studyPoints: String(c.sp), resultTotal: c.n == null ? 'Vrijgesteld' : String(c.n), awStatus: c.n == null ? 'Vrijgesteld' : 'Behaald', numberOfBookings: '1', toRanking: { results: c.rk.map((k) => ({ code: k.g, lowGrade: String(k.lo), highGrade: String(k.hi), numberOfStudents: String(k.n), percentage: String(k.pct), myRanking: k.me ? 'X' : '' })) } })) } })));
  if (/StudySet/.test(p)) return od([{ studyId: '1', oplName: s.name, isActive: true, acjaarDiplomaObtained: '0000', acjaarLaatsteInschrijving: '2026' }]);
  if (/roomSet/.test(p)) { const id = (/'(\d+)'/.exec(p) || [])[1], x = agenda.find((y) => y.room && y.room.id === id); return { d: { number: x ? x.room.code : 'AGO 00.12', name: x ? x.room.name.toUpperCase() : 'AULA AGORA', buildingName: 'Gebouw B Handelswetenschappen', buildingNr: '415-02', buildingStreetHouseNr: 'Voorbeeldstraat 12', buildingPostalCode: '3000', buildingCity: 'Leuven', capacity: '320', type: 'Auditorium', mediaSet: { results: [] }, resourceSet: { results: [{ group: 'Audiovisueel', description: 'Beamer', quantity: '2' }, { group: 'Audiovisueel', description: 'Microfoon', quantity: '1' }, { group: 'Toegankelijkheid', description: 'Rolstoelplaats', quantity: '2' }, { group: 'x', description: 'Examencapaciteit', quantity: '160' }] }, responsibleSet: { results: [] } } }; }
  return null;
}
// Toledo's list for enrolling: every row has its own form, and what you are already in has a form to leave
const rowsHtml = (l, act) => `<html><body><nav>Toledo beheer</nav><form method="get" action="/learningUnits/${act}"><input type="text" name="query"></form>${act === 'unenroll' ? '<table><tr><th>Toledo ID</th><th>Andere IDs</th><th>Voornaam</th><th>Achternaam</th><th>Email</th></tr><tr><td>q1</td><td>r0789012</td><td>Lotte</td><td>Vermeulen</td><td>l@v</td></tr></table>' : `<span class="badge">${l.length}</span>`}${l.length ? `<table><thead><tr><th><a>Type</a></th><th><a>ID</a></th><th><a>Periode</a></th><th><a>Titel</a></th>${act === 'unenroll' ? '<th>Rol</th>' : ''}<th></th></tr></thead>${l.map((x) => {
  const in_ = act === 'enroll' && mineLu.some((y) => y.lu === x.lu), a = act === 'unenroll' || in_ ? 'unenroll' : 'enroll', on = in_ ? false : x.open, type = x.kind === 'community' ? 'Community' : act === 'enroll' ? 'Cursus' : 'Course', y = (/-(\d{4})$/.exec(x.lu) || [])[1] || '';
  return `<tr><td${act === 'unenroll' ? ` title="${type} - ${on ? 'Manuele' : 'Automatische'} inschrijving - Beschikbaar"` : ''}><span title="${type}"><i class="fa-solid"></i></span></td><td>${x.lu}</td><td>${y}</td><td><span>${x.title}${x.code ? ` [${x.code}]` : ''}</span>${x.shut ? '<i class="fa-solid fa-lock"></i>' : ''}</td>${act === 'unenroll' ? '<td>Student</td>' : ''}<td><form method="post" action="/learningUnits/${a}"><input type="hidden" name="_csrf" value="tok"><input type="hidden" name="${a === 'enroll' ? 'lu_id' : 'learningUnitId'}" value="${x.lu}">${a === 'enroll' ? '<input type="hidden" name="enrollmentId" value="">' : ''}<button type="submit"${on ? '' : ' disabled'}>${a === 'unenroll' ? 'Uitschrijven' : on ? 'Inschrijven' : 'Gesloten'}</button></form></td></tr>`;
}).join('')}</table>` : '<p>Er konden geen resultaten gevonden worden. Probeer een andere zoekopdracht.</p>'}</body></html>`;
const CAT = [{ lu: 'ULTRA-B-KUL-HAW40A-2627', kind: 'vak', title: 'Duurzaam ondernemen', code: 'HAW40A', open: true }, { lu: 'ULTRA-B-KUL-HAW40A-2526', kind: 'vak', title: 'Duurzaam ondernemen', code: 'HAW40A', open: true }, { lu: 'ULTRA-C-990011-K', kind: 'community', title: 'Studentenkoor Leuven', open: true }, { lu: 'ULTRA-C-990012-K', kind: 'community', title: 'Duurzaam Leuven', open: true }, { lu: 'ULTRA-B-KUL-JUR12B-2627', kind: 'vak', title: 'Duurzaamheid en recht', code: 'JUR12B', open: false }, { lu: 'ULTRA-B-ODISEE-OBF30B-2627', kind: 'vak', title: 'Duurzame logistiek', code: 'OBF30B', open: true, shut: true }, ...Array.from({ length: 26 }, (_, i) => ({ lu: `ULTRA-B-KUL-DUU${String(i).padStart(2, '0')}A-2627`, kind: 'vak', title: 'Duurzaam seminarie ' + (i + 1), code: `DUU${String(i).padStart(2, '0')}A`, open: i % 3 > 0 }))];
const mineLu = C.map((c) => ({ lu: c.lu, kind: c.kind, title: c.title, code: c.code, period: '2026-2027', open: c.kind === 'community' }));
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 64>>stream\nBT /F1 28 Tf 72 740 Td (Slides hoofdstuk 2: vraag en aanbod) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>');
const FILM = process.env.MOCK_FILM && existsSync(process.env.MOCK_FILM) ? readFileSync(process.env.MOCK_FILM) : Buffer.alloc(300000, 1);
const old = (t) => `<!DOCTYPE html><html class="orig" style="background:red"><head><title>${t} ORIGINEEL</title><script>window.__orig=1;document.documentElement.setAttribute('data-ran','1')</script></head><body><h1>Originele ${t}</h1><script>window.__later=1;window.app={"xsrf":"tok-123"}</script></body></html>`;
const KEY = 'sleutel-van-kaltura-voor-de-test', pic = (w, h, t) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#2596ab"/><text x="20" y="60%" font-size="${h / 6}" fill="#fff">${t}</text></svg>`;
const film = (e) => `<!DOCTYPE html><html><body style="margin:0;background:#111"><video id="v" src="https://cfvod.kaltura.com/film/${e}/360.mp4" style="width:100%;height:100vh" controls muted></video><script>
const v=document.getElementById('v'),S={duration:6741,progressive:[[360,'360'],[540,'540'],[720,'720']].map(([h,q])=>({id:q,url:'https://cfvod.kaltura.com/film/${e}/'+q+'.mp4',height:h,width:h*16/9,bandwidth:h*1000,mimetype:'video/mp4'}))};
class P{constructor(c){this.c=c}async getMediaConfig(m){if(!m.entryId)throw 1;return{sources:S}}}
const L={},pl={config:{provider:{partnerId:1}},sources:{},Event:{Core:{PLAY:'play',PLAYING:'playing',PAUSE:'pause',TIME_UPDATE:'timeupdate',SEEKED:'seeked',ENDED:'ended'}},addEventListener:(n,f)=>v.addEventListener(n,f),get currentTime(){return v.currentTime},set currentTime(t){v.currentTime=t;window.__seek=t},get duration(){return 6741},play:()=>v.play().catch(()=>{}),getMediaInfo:()=>({entryId:'${e}'})};
window.KalturaPlayer={getPlayers:()=>({a:pl}),providers:{Provider:P}};
</script><script>window.__thumbnailEmbed=()=>{};const config={"provider":{"partnerId":2375821,"ks":"${KEY}"}};__thumbnailEmbed({config, mediaInfo: {entryId:"${e}"}});</script></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'mock-')); execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', dir + '/k.pem', '-out', dir + '/c.pem', '-days', '2', '-subj', '/CN=mock'], { stdio: 'ignore' });
const server = createServer({ key: readFileSync(dir + '/k.pem'), cert: readFileSync(dir + '/c.pem') }, async (req, res) => {
  const host = req.headers.host.split(':')[0], u = new URL(req.url, 'https://' + host), m = req.method; let raw = ''; for await (const x of req) raw += x;
  let body = null; try { body = raw ? JSON.parse(raw) : null; } catch { body = /^multipart/.test(req.headers['content-type'] || '') ? { raw } : Object.fromEntries(new URLSearchParams(raw)); }
  const key = m + ' ' + host + u.pathname; state.hits[key] = (state.hits[key] || 0) + 1;
  if (m !== 'GET' && m !== 'OPTIONS' && !u.pathname.startsWith('/__')) state.log.push({ m, host, path: u.pathname + u.search, body, origin: req.headers.origin || '', xsrf: req.headers['x-blackboard-xsrf'] || '' });
  const send = (code, type, b, h = {}) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', ...h }); res.end(b); }, json = (o, c = 200) => send(c, 'application/json;charset=utf-8', JSON.stringify(o)), html = (h) => send(200, 'text/html;charset=utf-8', h), go = (to) => send(302, 'text/plain', '', { location: to });
  const part = (b, type) => { const r = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''), a = r ? +r[1] : 0, z = r && r[2] ? Math.min(+r[2], b.length - 1) : b.length - 1; return [r ? 206 : 200, type, b.subarray(a, z + 1), { 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'content-length': z - a + 1, ...(r ? { 'content-range': `bytes ${a}-${z}/${b.length}` } : {}) }]; };
  const movie = () => send(...part(FILM, 'video/mp4'));
  if (u.pathname === '/__log') return json({ log: state.log, hits: state.hits }); if (u.pathname === '/__set') { Object.assign(state, body); return json(state.out); }
  const out = (s) => state.out.includes(s), wait = state.slow ? new Promise((r) => setTimeout(r, state.slow)) : null; if (wait) await wait;
  if ((state.fail || []).some((x) => (host + u.pathname).includes(x))) return send(500, 'text/plain', 'stuk'); // fail: pieces of addresses that do not answer
  // signing in: without a session a site sends you to KU Leuven's own page, which sends you straight back as long as you are signed in there
  const at = { 'toledo.kuleuven.be': 'portal', 'webwsp.aps.kuleuven.be': 'loket', 'kurt3.ghum.kuleuven.be': 'kurt', 'print.kuleuven.be': 'print', 'usc.kuleuven.cloud': 'usc' }[host] || (/^icts-p-toledo-(bbsearch|valvas|bizz-ui)/.exec(host) || [])[1], me = `https://${host}${u.pathname}${u.search}`, login = (to) => go('https://idp.kuleuven.be/login?to=' + encodeURIComponent(to));
  if (host === 'idp.kuleuven.be') {
    const to = u.searchParams.get('to') || 'https://toledo.kuleuven.be/portal/', next = '/login?s=1&to=' + encodeURIComponent(to), press = m === 'POST' && !(body && body.SAMLRequest); // press: a button on its own page
    // no page of it may stand in a frame, signed in or not. The first one always comes: it looks at what the browser kept and goes on by itself, and what stood after # is lost there (seen 30/12/2026)
    if (req.headers['sec-fetch-dest'] === 'iframe') return send(200, 'text/html', 'niet in een kader', { 'x-frame-options': 'DENY' });
    if (!u.searchParams.has('s')) return html(`<title>Central Login - Loading Session Information</title><body onload="document.forms[0].submit()"><form method="post" action="${next}"><input type="hidden" name="SAMLRequest" value="x"></form></body>`);
    if (state.idp === false && !press) { state.asked = (state.asked || 0) + 1; return html(`<title>Aanmelden</title><body style="font-family:Arial;padding:60px"><h1>KU Leuven aanmelden</h1><form method="post" action="${next}"><button>Aanmelden</button></form></body>`); }
    const was = state.idp; if (press) state.idp = true;
    if (state.consent && to.includes(state.consent)) { if (!press || was === false) return html(`<title>Toestemming</title><h1>Mag deze dienst je naam kennen?</h1><form method="post" action="${next}"><button>Aanvaarden</button></form>`); state.consent = ''; }
    return go(new URL(to).origin + '/__in?to=' + encodeURIComponent(to));
  }
  // the portal doesn't send you on by itself: it answers with a page that is a form for KU Leuven, on the very address where our screens start (seen 24/12/2026)
  const ask = (to) => html(`<!DOCTYPE html><html><head><title>Shibboleth Authentication Request</title></head><body onload="document.forms[0].submit()"><script>/* You are automatically being redirected */</script><form method="post" action="https://idp.kuleuven.be/login?to=${encodeURIComponent(to)}"><input type="hidden" name="RelayState" value="x"><input type="hidden" name="SAMLRequest" value="x"></form></body></html>`);
  if (at === 'portal' && u.pathname === '/portal/Shibboleth.sso/Login') return ask(u.searchParams.get('target') || 'https://toledo.kuleuven.be/portal/');
  if (at === 'portal' && u.pathname === '/portal/Shibboleth.sso/Logout') { state.out = ['portal', 'ultra', 'loket']; state.idp = false; return go('https://toledo.kuleuven.be/portal/'); }
  if (at === 'portal' && out('portal') && u.pathname !== '/__in') return u.pathname.startsWith('/portal/api/') ? json({ message: 'Unauthorized' }, 401) : ask(me);
  if (u.pathname === '/__in') { state.out = state.out.filter((x) => x !== (at || 'ultra')); return go(u.searchParams.get('to')); }
  if ((state.fail || []).includes(at || 'ultra') && !/^\/(ultra|portal)(\/?$|\/(?!api))/.test(u.pathname)) return json({ message: 'even stuk' }, 503);
  if (at === 'loket') {
    const left = (req.headers.cookie || '').split('; ').filter((c) => c.startsWith('ouc')).length;
    if (left > 19) { state.full = (state.full || 0) + 1; return send(400, 'text/html', '<title>400 Bad Request</title><h1>Bad Request</h1><p>Your browser sent a request that this server could not understand.<br>Size of a request header field exceeds server limit.</p>'); }
    if (out('loket') && u.pathname.endsWith('start_up')) return send(401, 'text/html', 'Unauthorized', { 'www-authenticate': 'Negotiate' });
    // when signing in there goes wrong, its data services ask for a password in a window of Chrome itself; its start page never does (state.basic)
    if (out('loket') && state.basic && u.pathname.includes('/odata/')) return send(401, 'text/html', 'Unauthorized', { 'www-authenticate': 'Basic realm="SAP NetWeaver"' });
    if (out('loket')) { const id = 'ouc' + Array.from({ length: 36 }, () => 'cdefgopqrs'[Math.floor(Math.random() * 10)]).join(''); return send(200, 'text/html;charset=utf-8', `<body onload="document.forms[0].submit()"><form method="post" action="https://idp.kuleuven.be/login?to=${encodeURIComponent(me)}"><input type="hidden" name="SAMLRequest" value="x"></form></body>`, { 'set-cookie': [`${id}=${'x'.repeat(300)}; Path=/; Secure`, `${id}_anchor=abc; Path=/; Secure`] }); }
    if (u.pathname.includes('StudentFotoSet')) return state.nophoto ? send(404, 'text/plain', '') : send(200, 'image/png', FACE);
    if (u.pathname.endsWith('$metadata')) return send(200, 'application/xml', '<x/>');
  }
  if (at === 'valvas' && out(at) && req.headers['sec-fetch-dest'] !== 'document') return req.socket.destroy(); // a script only hears that it failed (seen 30/12/2026)
  if (at && out(at) && m !== 'OPTIONS') return login(at === 'bbsearch' ? 'https://' + host + '/' : me);
  // KU Leuven Sport: its own page keeps the key, and signs in with a button that goes to KU Leuven
  if (host === 'usc.kuleuven.cloud') {
    if (u.pathname.startsWith('/oidc')) { state.sport = (state.sport || 0) + 1; return html(`<p>Even wachten</p><script>setTimeout(() => { localStorage.setItem('delcom_auth', JSON.stringify({ isLoggedIn: true, member: { id: 4711, firstName: 'Lotte' }, tokenResponse: { accessToken: 'key-${state.sport}', issuedAt: Math.floor(Date.now() / 1000), expiresIn: ${state.life || 600} } })); location.replace('/'); }, 300);</script>`); }
    if (u.pathname.startsWith('/pages/login')) return html(`<h1>Sport</h1><script>setTimeout(() => { const b = document.createElement('button'); b.dataset.testId = 'oidc-login-button'; b.textContent = 'KU Leuven Authenticator'; b.onclick = () => { location.href = 'https://idp.kuleuven.be/login?to=' + encodeURIComponent('https://usc.kuleuven.cloud/oidc/callback'); }; document.body.append(b); }, 400);</script>`);
    return html(`<h1>KU Leuven Sport</h1><script>const a = JSON.parse(localStorage.getItem('delcom_auth') || 'null'); if (!a) location.replace('/pages/login'); else if ((a.tokenResponse.issuedAt + a.tokenResponse.expiresIn) * 1000 < Date.now()) location.replace('https://idp.kuleuven.be/login?to=' + encodeURIComponent('https://usc.kuleuven.cloud/oidc/callback'));</script>`);
  }
  // the services around Toledo. A form that comes from an extension is refused, like the real sites may do
  const SERVE = { 'kurt3.ghum.kuleuven.be': () => kurt(m, me, body), 'print.kuleuven.be': () => print(m, me, m === 'POST' && u.pathname.startsWith('/upload/') ? new Map([['file', { name: (/filename="([^"]+)"/.exec(raw) || [])[1] }]]) : raw), 'www.alma.be': () => alma(me), 'backbone-web-api.production.leuven.delcom.nl': () => { if (!/^\/(participations|subscribers)/.test(u.pathname)) return sport(me); if (req.headers.authorization !== 'Bearer key-' + state.sport) return { status: 401, body: { message: 'Unauthorized' } }; if (state.noCard && u.pathname === '/subscribers') return { status: 200, body: { data: [] } }; if (state.refuse && m === 'POST') return { status: 409, body: { message: 'Je kan je pas 7 dagen vooraf inschrijven.' } }; if (m !== 'GET') state.log.push({ m, p: me, body }); return sport(me, m, body); } }[host] || (u.pathname.includes('ZC_ST_ATTESTEN_SRV') ? () => attest(m) : null);
  if (SERVE && !(host.startsWith('kurt3') && !u.pathname.startsWith('/api/'))) {
    setClock(() => Date.now()); if (m !== 'GET' && m !== 'HEAD' && /^chrome-extension:/.test(req.headers.origin || '')) return send(403, 'text/plain', 'origin');
    if (host === 'print.kuleuven.be' && u.pathname === '/') return html('<h1>Print</h1>');
    if (m === 'POST' && u.pathname.includes('ATTESTEN') && req.headers['x-csrf-token'] !== 'pretend') return send(403, 'text/plain', 'csrf');
    const r = SERVE(); return r.html === undefined ? json(r.body, r.status) : send(r.status, 'text/html;charset=utf-8', r.html, r.token ? { 'x-csrf-token': r.token } : {});
  }
  if (host === 'toledo.kuleuven.be') { if (u.pathname.startsWith('/portal/api/')) { const r = portal(m, u.pathname.slice(12), u.searchParams, body); return r ? json(r) : json({}, 404); } return u.pathname.startsWith('/portal') ? html(old('portaal')) : html('<h1>Toledo</h1>'); }
  if (host === 'ultra.edu.kuleuven.cloud') {
    if (u.pathname.startsWith('/learn/api/')) { if (out('ultra')) return json({ message: 'API request is not authenticated.' }, 401); if (m !== 'GET' && req.headers['x-blackboard-xsrf'] !== 'tok-123') return json({ message: 'xsrf' }, 403); const r = learn(m, u.pathname.slice(11), u.searchParams, body); return r ? json(r, r.__status || 200) : json({ status: 404, message: 'niet gevonden: ' + u.pathname }, 404); }
    if (/^\/bbcswebdav\/.+\.html$/.test(u.pathname)) return go('https://eu-files.content.blackboard.com' + u.pathname); // a page of a teacher is kept on another site
    if (/^\/bbcswebdav\/.+\.mp4$/.test(u.pathname)) return go('https://prod01-euc1-prod01-xythos.prod.files.blackboard.com/5f7c/film.mp4?X-Blackboard-Signature=x'); // files are kept somewhere else
    if (u.pathname.startsWith('/bbcswebdav/')) return go('https://prod01-euc1-prod01-xythos.prod.files.blackboard.com/61d4/1?name=' + encodeURIComponent(u.pathname.split('/').pop())); // and are only given to a page that brings no cookies
    if (u.pathname.includes('launchLink')) return go('https://kaltura-kaf.edu.kuleuven.cloud/embed/' + ((/entryid\/([0-9]_\w+)/.exec(decodeURIComponent(u.search)) || [])[1] || '0_onbekend'));
    if (u.pathname.startsWith('/ultra')) return out('ultra') ? login('https://ultra.edu.kuleuven.cloud/ultra/stream') : html(old('Blackboard'));
  }
  if (host === 'webwsp.aps.kuleuven.be') { if (u.pathname.includes('/odata/')) { exams = await mock.exams(); isp = await mock.isp(); const p = decodeURIComponent(u.pathname.split('/sap/opu/odata/sap/')[1]) + decodeURIComponent(u.search), o = odata(m, p, req.headers, body); if (o) return o.html === undefined ? json(o.body, o.status) : send(o.status, 'text/plain', o.html, o.token ? { 'x-csrf-token': o.token } : {}); const q = await loket({ m, p, headers: req.headers, raw, state, sap: { od, sapDay, sapTime, move, loc } }); if (q) return send(q.status, q.type || (typeof q.body === 'string' ? 'text/plain' : 'application/json;charset=utf-8'), typeof q.body === 'string' ? q.body : JSON.stringify(q.body), q.headers); const r = sap(p); return r ? json(r) : json({}, 404); } if (u.pathname.endsWith('start_up')) return json({}); return html('<body style="margin:0;font-family:Arial"><div id="shell-header" style="height:48px;background:#1d8db0;color:#fff">KU Loket balk</div><div style="padding:24px"><h2>KU Loket: <span id="h"></span></h2></div><script>h.textContent=location.hash</script></body>'); }
  if (host.startsWith('icts-p-toledo-valvas')) { const i = Number((/messages\/(\d+)/.exec(u.pathname) || [])[1]) - 800; return html(`<div><input id="from" value="Communicatie FEB"><input id="recipients" value="Studenten FEB"><input id="startDate" value="20/12/2026"><textarea id="message">${((updates[i] || {}).text || '<p>Tekst</p>').replace(/</g, '&lt;')}</textarea></div>`); }
  if (host.startsWith('icts-p-toledo-journey')) { if (u.pathname.endsWith('ultraLink')) { const c = C.find((x) => x.lu === u.searchParams.get('batchUid')), there = `https://ultra.edu.kuleuven.cloud/ultra/courses/${c ? c.pk : ''}/outline`; return out('ultra') ? login(there) : go(there); } return go('https://icts-p-toledo-bizz-ui.cloud.icts.kuleuven.be' + u.pathname + u.search); }
  if (host.startsWith('icts-p-toledo-bizz-ui')) { const act = u.pathname.split('/').pop(), q = (u.searchParams.get('query') || '').toLowerCase(); if (m === 'POST') { if (/^chrome-extension:/.test(req.headers.origin || '')) return send(403, 'text/html', 'Invalid CORS request'); if (act === 'enroll') { const x = CAT.find((y) => y.lu === body.lu_id); if (x) mineLu.push({ ...x, open: true }); } else { const i = mineLu.findIndex((y) => y.lu === body.learningUnitId); if (i >= 0) mineLu.splice(i, 1); } return html(rowsHtml(act === 'enroll' ? CAT : mineLu, act)); } const pg = Number(u.searchParams.get('page')) || 0, ty = u.searchParams.get('lu_type') || '', words = q.split(/\s+/).filter(Boolean), by = (x) => `${x.lu} ${x.title} ${x.code || ''}`.toLowerCase(); return html(rowsHtml(act === 'enroll' ? [...CAT, ...C.map((c) => ({ ...c, open: true }))].filter((x) => words.every((k) => by(x).includes(k)) && (!ty || (ty === 'Community') === (x.kind === 'community'))).sort((x, y) => (x.lu < y.lu ? -1 : 1)).slice(pg * 20, pg * 20 + 20) : mineLu, act)); }
  if (host.startsWith('icts-p-toledo-bbsearch')) {
    if (m !== 'POST') return html('<h1>Zoeken in Toledo</h1>');
    const asked = JSON.stringify(body), w = [...asked.matchAll(/"all_relevant":\{"query":"([^"]+)","boost"/g)].map((x) => x[1].toLowerCase());
    if (!w.length || /"_all"|xyf_blobs/.test(asked)) return json({ error: { type: 'search_phase_execution_exception' }, status: 500 }, 500); // what Toledo's server does with a question it doesn't know
    const found = [...items.values()].filter((x) => x.title !== 'ultraDocumentBody' && !/folder/.test(x.contentHandler) && w.every((k) => (x.title + byPk.get(x.__pk).title).toLowerCase().includes(k)));
    return json({ hits: { hits: found.map((x, i) => {
      const f = ((x.contentDetail || {})['resource/x-bb-file'] || {}).file, up = items.get(x.parentId), own = `/ultra/courses/${x.__pk}/outline/${f ? 'file' : 'edit/document'}/${x.id}`, bare = i % 3 === 1; // about a third has no breadcrumb_url: then url is the page itself
      return { _id: x.id, _score: 1, _source: { title: f ? f.fileName : x.title, extension: f ? f.fileName.split('.').pop() : i % 4 ? undefined : ' (2013)', url: bare ? own : f ? f.permanentUrl : '', date_modified: x.modifiedDate, breadcrumb: [byPk.get(x.__pk).title, up && up.title].filter(Boolean).join(' > '), ...(bare ? {} : { breadcrumb_url: own + `?courseId=${x.__pk}&view=content` }) } };
    }) } });
  }
  if (host === 'onderwijsaanbod.kuleuven.be') { const [, y, l, code] = /^\/(\d{4})\/syllabi\/([ne])\/(\w+)[NE]\.htm$/.exec(u.pathname) || [], c = C.find((x) => x.code && x.code === code); return c && l === 'n' ? html(sheet(c)) : send(500, 'text/html', '<h1>500</h1>'); }
  // Kaltura: its page (straight from the service worker only once you are in: state.kaf), its questions and answers, its pictures and its files
  if (host === 'kaltura-kaf.edu.kuleuven.cloud') { const e = (/entryid\/(\w+)/.exec(u.pathname) || [])[1]; if (state.nokey) return html('<h1>Even stuk</h1>'); if (e) return state.kaf ? html(film(e)) : html('<h1>Toegang geweigerd</h1>'); state.kaf = true; return html(film(u.pathname.split('/').pop())); }
  if (host === 'www.kaltura.com') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }; if (m === 'OPTIONS') return send(200, 'text/plain', '', cors);
    const say = (o) => send(200, 'application/json', JSON.stringify(o), cors); if (!body || body.ks !== KEY) return say({ objectType: 'KalturaAPIException', code: 'INVALID_KS' });
    if (u.pathname.endsWith('getPlaybackContext')) return say({ flavorAssets: [360, 480, 720].map((h) => ({ id: `1_fl${h}xxxx`, height: h, fileExt: 'mp4', size: h * 400, bitrate: h, tags: 'web,mbr' })) });
    if (u.pathname.endsWith('list')) return say({ objects: body.filter.idIn.split(',').map((id, i) => ({ id, duration: 3000 + i * 660 })) });
  }
  if (host === 'cdnapisec.kaltura.com') { const s = /vid_slices/.test(u.pathname), at = (/vid_sec\/(\d+)/.exec(u.pathname) || [])[1]; return u.pathname.includes('playManifest') ? send(302, 'text/plain', '', { location: 'https://cfvod.kaltura.com/film/' + (/flavorId\/(\w+)/.exec(u.pathname) || [])[1] + '.mp4?Policy=x', 'access-control-allow-origin': '*' }) : send(200, 'image/svg+xml', s ? pic(16000, 90, 'strook') : pic(480, 270, at ? at + ' s' : (/entry_id\/(\w+)/.exec(u.pathname) || [])[1])); }
  if (host === 'cfvod.kaltura.com') return state.nofilm ? send(403, 'text/plain', 'expired', { 'access-control-allow-origin': '*' }) : movie();
  // GitHub with a newer version of the extension: state.site is the folder of a build, upMiss, upBad and upCut name a file that is missing, damaged or cut off halfway,
  // drip is how many bytes a second a big file comes in
  // its other address is always up to date: state.lag is the older build that the first address still gives, state.busy lets the other one refuse
  if (host === 'api.github.com') { const f = join(state.site || '/nergens', 'update.json'), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; return state.busy || !existsSync(f) ? send(state.busy ? 403 : 404, 'application/json', '{}', h) : send(200, 'application/json', readFileSync(f), h); }
  if (host === 'raw.githubusercontent.com') {
    const p = u.pathname.replace(/^\/vj4542662\/toledo-mobile\/chrome-beta\//, ''), f = join((p === 'update.json' && state.lag) || state.site || '/nergens', p), h = { 'access-control-allow-origin': '*' }, is = (k) => state[k] && p.endsWith(state[k]);
    if (!existsSync(f) || is('upMiss')) return send(404, 'text/plain', '404: Not Found', h);
    const b = is('upBad') ? Buffer.concat([readFileSync(f), Buffer.from(' ')]) : readFileSync(f);
    if (state.drip && b.length > 1e6) { res.writeHead(200, { ...h, 'content-type': 'text/plain', 'content-length': b.length }); let i = 0; const t = setInterval(() => { if (res.destroyed || i >= b.length) { clearInterval(t); res.end(); } else res.write(b.subarray(i, i += Math.round(state.drip / 4))); }, 250); return undefined; }
    if (is('upCut')) { res.writeHead(200, { ...h, 'content-type': 'text/plain', 'content-length': b.length }); return res.write(b.subarray(0, b.length / 2), () => setTimeout(() => res.destroy(), 100)); }
    return send(200, 'text/plain; charset=utf-8', b, h);
  }
  // what Chrome asks about a script that was saved: state.verdict 1 = dangerous, 2 = not often seen
  if (host === 'sb-ssl.google.com') return send(200, 'application/octet-stream', Buffer.from([8, state.verdict || 0]));
  // the speech model: huggingface.co sends you on to where the files are; state.cut drops the line after that many bytes
  if (host === 'huggingface.co' && state.nomodel) return send(404, 'text/plain', '', { 'access-control-allow-origin': '*' });
  if (host === 'huggingface.co') return send(302, 'text/plain', '', { location: 'https://cas-bridge.xethub.hf.co/' + u.pathname.split('/').pop(), 'access-control-allow-origin': '*' });
  if (host === 'cas-bridge.xethub.hf.co') { const f = join(process.env.MOCK_MODEL || '/nergens', u.pathname.slice(1)); if (!existsSync(f)) return send(404, 'text/plain', '', { 'access-control-allow-origin': '*' }); const [code, type, b, h] = part(readFileSync(f), 'application/octet-stream'); if (state.cut && b.length > state.cut) { res.writeHead(code, { 'content-type': type, ...h }); return res.write(b.subarray(0, state.cut), () => setTimeout(() => res.destroy(), 100)); } return send(code, type, b, h); }
  if (host.endsWith('.prod.files.blackboard.com') && u.pathname.endsWith('.mp4')) return movie();
  if (host.endsWith('.prod.files.blackboard.com')) return send(200, 'application/pdf', PDF, { 'access-control-allow-origin': '*' });
  if (host.endsWith('.content.blackboard.com')) return send(200, 'text/html;charset=utf-8', `<!DOCTYPE html><html><body style="margin:0;font-family:Arial;background:#f4f7fc"><div style="padding:26px"><h2 style="color:#2256a5">Module 1: van vraag naar zoekopdracht</h2>${Array.from({ length: 6 }, (_, i) => `<p>Onderdeel ${i + 1}: een stuk tekst dat de docent zelf als webpagina maakte.</p>`).join('')}<p><a href="https://bib.kuleuven.be/" target="_blank">Naar de bibliotheek</a></p></div><script>try{window.__top=parent.document.title}catch(e){window.__top=''}const tell=()=>parent.postMessage({type:'bb-auto-resize',height:document.documentElement.scrollHeight,peek:window.__top},'*');new ResizeObserver(tell).observe(document.body);tell()</script></body></html>`, { 'access-control-allow-origin': req.headers.origin || '*', 'access-control-allow-credentials': 'true' });
  return html(`<h1>${host}</h1>`);
});
server.listen(Number(process.argv[2]) || 8443, '127.0.0.1', () => console.log('mock', server.address().port));
