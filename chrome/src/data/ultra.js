/* Blackboard Ultra: the course screens. Reads Blackboard's own JSON and turns it into what our screens show. */
import { ask, NetError, pool, ULTRA } from '../net.js';

const V1 = '/learn/api/v1/', P1 = '/learn/api/public/v1/', P2 = '/learn/api/public/v2/';
const line = pool(6);
export const get = (p) => line(() => ask(p.startsWith('http') ? p : ULTRA + p));
export const soft = (p, d = null) => p.catch((e) => { if (e.auth) throw e; return d; });
/** every page of a list */
async function all(p, max = 12) {
  const out = []; let next = p;
  for (let i = 0; next && i < max; i++) { const j = await get(next); out.push(...((j && j.results) || [])); const n = j && j.paging && j.paging.nextPage; next = n && n !== next ? n : ''; }
  return out;
}
const ms = (v) => (typeof v === 'number' ? v : Date.parse(v || '') || Number(v) || 0);
const text = (b) => (b && typeof b === 'object' ? b.displayText || b.rawText || '' : b || '');
/** a person's name. preferredDisplayName only says WHICH first name someone likes to be called by: GIVEN_NAME or OTHER_NAME */
const full = (u) => (u ? [/^OTHER/i.test(u.preferredDisplayName || '') && u.otherName ? u.otherName : u.givenName, u.familyName].filter(Boolean).join(' ') || u.userName || '' : '');
const abs = (u) => { if (!u) return ''; try { const x = new URL(String(u || '').replace(/^@X@[^@]*@X@/i, '/'), ULTRA + '/'); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const OFFICE = 'application/vnd.openxmlformats-officedocument.', MIME = { 'application/pdf': 'pdf', [OFFICE + 'wordprocessingml.document']: 'docx', [OFFICE + 'spreadsheetml.sheet']: 'xlsx', [OFFICE + 'presentationml.presentation']: 'pptx', [OFFICE + 'presentationml.slideshow']: 'ppsx', 'application/msword': 'doc', 'application/vnd.ms-excel': 'xls', 'application/vnd.ms-powerpoint': 'ppt', 'application/rtf': 'rtf', 'application/zip': 'zip', 'application/x-zip-compressed': 'zip', 'text/plain': 'txt', 'text/csv': 'csv', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a' };
const REAL = new Set([...Object.values(MIME), ...'docm xlsm xlsb pptm odt ods odp jpeg bmp tif tiff heic m4v webm avi mkv wav ogg aac md tex bib json xml html htm py ipynb r rmd rdata rds do dta sav spv sas m mat sql java js c cpp cs dat epub 7z rar gz mpp vsdx drawio key pages numbers pbix ggb'.split(' ')]);
/** a title often has a dot in it ("Chapter 2.3", "Porter et al. (1996)"), so only a real ending counts, and otherwise what Blackboard says it is */
const extOf = (n, mime) => { const e = ((/\.([a-z0-9]{1,7})$/i.exec(String(n || '').trim()) || [])[1] || '').toLowerCase(); return REAL.has(e) ? e : MIME[String(mime || '').split(';')[0].trim().toLowerCase()] || (/^[a-z][a-z0-9]{1,3}$/.test(e) && !mime ? e : ''); };
/** a file name as a title: without its ending, and with its words apart instead of tied together by _ */
export const titled = (n, ext) => { const s = String(n || '').trim(), t = ext && s.toLowerCase().endsWith('.' + ext) ? s.slice(0, -ext.length - 1) : s; return t.replace(/_+/g, ' ').replace(/\s{2,}/g, ' ').trim() || s; };
export const walk = (l, f, up = []) => { for (const x of l || []) { f(x, up); if (x.kids) walk(x.kids, f, [...up, x]); } };

/* ---- writing: Blackboard wants a token that is in the HTML of its own pages */
let token = null;
export async function xsrf(again) {
  if (!token || again) token = ask(ULTRA + '/ultra/course', { as: 'html' }).then((h) => { const m = /["']?xsrf["']?\s*:\s*["']([^"']+)["']/i.exec(h || ''); if (!m) throw new NetError('geen sleutel'); return m[1]; });
  return token.catch((e) => { token = null; throw e; });
}
export async function write(method, p, json) {
  const go = async (again) => ask(ULTRA + p, { method, json, headers: { 'X-Blackboard-XSRF': await xsrf(again) } });
  try { return await go(); } catch (e) { if (e.status === 401 || e.status === 403) return go(true); throw e; }
}

/* ---- who */
export const me = async () => { const u = await get(V1 + 'users/me'); return { id: u.id, given: u.givenName || '', family: u.familyName || '', name: full(u), nr: /^\d{7,8}$/.test(u.studentId || '') ? 'r' + String(u.studentId).slice(-7) : '', email: u.emailAddress || '', img: (u.avatar && abs(u.avatar.permanentUrl)) || '' }; };
export const memberships = async () => (await all(V1 + 'users/me/memberships?limit=200&expand=course')).filter((m) => m.course).map((m) => ({ pk: m.course.id, lu: m.course.courseId || '', title: m.course.displayName || m.course.name || '', open: m.course.isAvailable !== false && m.isAvailable !== false, org: !!m.course.isOrganization, closed: !!m.course.isClosed, role: m.role || '', url: m.course.externalAccessUrl || '' }));
export const course = async (pk) => { const c = await get(`${V1}courses/${pk}`); return { lu: c.courseId || '', title: c.displayName || c.name || '' }; };
const ROLE = { P: 'Lesgever', INSTRUCTOR: 'Lesgever', T: 'Assistent', TEACHINGASSISTANT: 'Assistent', G: 'Beoordelaar', GRADER: 'Beoordelaar', B: 'Cursusbeheerder', COURSEBUILDER: 'Cursusbeheerder', U: 'Gast', GUEST: 'Gast', S: 'Student', STUDENT: 'Student' };
const roleOf = (m) => { const r = m.courseRole || {}; return ROLE[String(m.role || r.identifier || '').toUpperCase().replace(/[\s_]/g, '')] || (r.roleBucket === 'TEACHING' ? 'Lesgever' : 'Student'); };
const person = (m) => { const role = roleOf(m); return { id: m.userId, name: full(m.user), email: (m.user && m.user.emailAddress) || '', role, staff: !/Student|Gast/.test(role) && !(m.courseRole && m.courseRole.roleBucket && m.courseRole.roleBucket !== 'TEACHING'), family: (m.user && m.user.familyName) || '' }; };
export const people = async (pk) => (await all(`${V1}courses/${pk}/memberships?limit=500&expand=user,courseRole&membershipAvailable=true`)).filter((m) => m.user).map(person).sort((a, b) => (b.staff ? 1 : 0) - (a.staff ? 1 : 0) || a.family.localeCompare(b.family, 'nl'));
export const staff = async (pk) => (await get(`${V1}courses/${pk}/memberships?limit=20&expand=user,courseRole&membershipAvailable=true&roleBucket=TEACHING`)).results.filter((m) => m.user).map(person);
const known = new Map();
/** a name by its id; one that Blackboard doesn't give stays empty */
export async function userOf(id) { if (!id) return { id, name: '' }; if (!known.has(id)) { const p = soft(get(V1 + 'users/' + id), {}).then((u) => ({ id, name: full(u), email: (u && u.emailAddress) || '' })); known.set(id, p); p.catch(() => known.delete(id)); } return known.get(id); }
export const learn = (l) => { for (const p of l || []) if (p.id && p.name) known.set(p.id, Promise.resolve(p)); };

/* ---- what sits inside a text: files, weblectures, tools */
const youtube = (u) => (/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(u || '') || [])[1] || '';
const entryOf = (u) => (/entry_?id\/([0-9]_[a-z0-9]{6,12})/i.exec(decodeURIComponent(u || '')) || [])[1] || '';
export const launchLink = (pk, id) => `${ULTRA}/webapps/blackboard/execute/blti/launchLink?course_id=${pk}&content_id=${id}&from_ultra=true`;
/** what a link in a Blackboard text really is: {file}, {video}, {tool}, {line}, {html}, {raw}, or null for an ordinary link */
export function embedOf(a, at) {
  const t = a.getAttribute('data-bbtype') || '';
  let i = {}; try { i = JSON.parse(a.getAttribute('data-bbfile') || '{}') || {}; } catch { /* not ours to read */ }
  if (t === 'divider') return { line: true };
  // a piece of web page the teacher made: Blackboard keeps it as an .html file
  if (/^embedded-(unsafe-)?html$/.test(t)) { const u = abs(a.getAttribute('href') || i.resourceUrl || i.url); return u ? { html: u } : { raw: true }; }
  if (t === 'embedded-app') {
    if (!i.url) return null;
    const q = new URLSearchParams({ cim_placement_id: i.linkRefId || '', course_id: at.pk, url: i.url });
    if (i.deploymentId) q.set('deploymentId', i.deploymentId);
    if (at.parent || at.id) q.set('parent_id', at.parent || at.id);
    if (i.linkRefUuid) q.set('blti_placement_uuid', i.linkRefUuid);
    q.set('from_ultra', 'true');
    const src = `${ULTRA}/webapps/blackboard/execute/blti/launchLink?${q}`, title = String(i.title || i.alternativeText || '').trim();
    return /kaltura/i.test(i.url) ? { video: { id: entryOf(i.url) || 'l' + (i.linkRefId || src.length), title, src } } : { tool: { title: title || 'Openen', url: src } };
  }
  const href = abs(a.getAttribute('href') || i.resourceUrl || i.url || i.src), yt = youtube(href || i.url || '');
  if (t === 'video' || (t && yt)) return yt ? { video: { id: 'yt' + yt, yt, title: String(i.title || i.alternativeText || a.textContent || '').trim(), src: `https://www.youtube-nocookie.com/embed/${yt}` } } : href ? { tool: { title: String(i.title || a.textContent || '').trim() || 'Video openen', url: href } } : null;
  if (t === 'attachment' || /\/bbcswebdav\//.test(href) || i.fileName) {
    if (!href) return null;
    const name = String(i.displayName || i.fileName || i.linkName || a.textContent || 'Bestand').trim();
    return { file: { name, ext: extOf(i.fileName || name, i.mimeType), size: Number(i.fileSize) || 0, url: href, view: abs(i.viewerUrl), mime: i.mimeType || '', inline: /inline/i.test(i.render || '') } };
  }
  return null;
}
/** the files and weblectures in a piece of HTML, and how much other text there is */
export function read(html, at) {
  const files = [], videos = [], d = new DOMParser().parseFromString(String(html || ''), 'text/html'); let made = false;
  d.querySelectorAll('a').forEach((a) => {
    const e = embedOf(a, at); if (!e) return;
    if (e.file && !files.some((f) => f.file.url === e.file.url)) files.push({ id: `${at.id}~f${files.length}`, kind: 'file', title: titled(e.file.name, e.file.ext), file: e.file });
    if (e.video) videos.push(e.video);
    if (e.html || e.raw || e.tool) made = true;
    if (e.file || e.video || e.html) a.remove();
  });
  const txt = d.body.textContent.replace(/[\s\u200b\u00a0]+/g, ' ').trim();
  return { files, videos, txt, rich: made || !!d.body.querySelector('img,table,iframe,a[href]') };
}

/* ---- the content of a course */
const handler = (x) => (typeof x.contentHandler === 'string' ? x.contentHandler : (x.contentHandler && x.contentHandler.id) || '');
export function norm(x, pk) {
  const h = handler(x), cd = (x.contentDetail && x.contentDetail[h]) || {}, g = x.genericReadOnlyData || {};
  const it = { id: x.id, up: x.parentId || '', title: String(x.title || '').trim() || 'Zonder titel', date: ms(x.modifiedDate || x.modified || x.created), state: x.state === 'Completed' ? 'done' : x.state === 'Started' ? 'started' : undefined, mark: !!(x.isReviewable && (!x.permissions || x.permissions.canUpdateReviewState !== false)) };
  const d = text(x.description).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); if (d) it.sub = d.slice(0, 400);
  if (/x-bb-lesson/.test(h)) it.kind = 'module';
  else if (/x-bb-folder/.test(h)) { it.kind = cd.isBbPage ? 'doc' : 'folder'; if (cd.isBbPage) it.lazy = 1; }
  else if (/x-bb-document/.test(h)) { it.kind = 'doc'; const b = text(x.body); if (b) settle(it, [{ html: b }], pk); else it.lazy = 1; }
  else if (/x-bb-file/.test(h)) { const f = cd.file || cd; it.kind = 'file'; const name = f.fileName || it.title; it.file = { name, ext: extOf(name, f.mimeType), size: Number(f.fileSize) || 0, url: abs(f.permanentUrl), view: abs(f.viewerUrl), mime: f.mimeType || '' }; it.title = titled(it.title, it.file.ext); }
  else if (/externallink/.test(h)) { it.kind = 'link'; it.url = abs(cd.url || (x.contentHandler && x.contentHandler.url)); const yt = youtube(it.url); if (yt) { it.kind = 'video'; it.video = { id: 'yt' + yt, yt, title: it.title, src: `https://www.youtube-nocookie.com/embed/${yt}` }; } }
  else if (/blti|lti/.test(h)) { const u = String(cd.url || cd.launchUrl || cd.launchLink || ''); it.url = launchLink(pk, x.id); it.kind = 'lti'; if (/kaltura/i.test(u)) { it.kind = 'video'; it.video = { id: entryOf(u) || 'c' + x.id, title: it.title, src: it.url }; } }
  else if (/forum|discussion|conversation/.test(h)) { it.kind = 'forum'; it.fid = cd.id || ''; }
  else if (/asmt|assignment|assessment|test|survey|turnitin/.test(h)) {
    const gc = cd.gradingColumn || {}, as = cd.assessment || {}, dep = (cd.test && cd.test.deploymentSettings) || {}, sub = gc.assessmentSubtype || as.subtype || '';
    it.kind = sub ? (/assignment/i.test(sub) ? 'task' : 'quiz') : /\b(quiz|test|toets|zelftest|check)\b/i.test(it.title) ? 'quiz' : 'task';
    it.due = ms(gc.dueDate || g.dueDate); it.task = { col: gc.id || as.gradableItemId || '', points: Number(gc.possible || as.totalPoints) || 0, tries: dep.attemptCount > 0 ? String(dep.attemptCount) : '', time: Number(dep.timeLimit) || 0, group: !!x.isGroupContent };
  } else { it.kind = 'other'; }
  if (!it.due && g.dueDate) it.due = ms(g.dueDate);
  return it;
}
/** gives a page its parts, and turns it into a file or a weblecture when that is all there is on it */
function settle(it, parts, pk) {
  const files = [], videos = []; let words = '', rich = false;
  for (const p of parts) {
    if (p.html) { const r = read(p.html, { pk, id: it.id, parent: it.id }); r.files.forEach((f) => files.push({ ...f, id: `${it.id}~f${files.length}`, date: it.date })); videos.push(...r.videos); words += ' ' + r.txt; rich = rich || r.rich; } else if (p.item) { if (p.item.file) files.push({ ...p.item, id: `${it.id}~f${files.length}` }); if (p.item.video) videos.push(p.item.video); rich = true; }
  }
  words = words.trim(); delete it.lazy;
  Object.assign(it, { parts, files, videos });
  const small = words.length < 160 && !rich;
  if (small && videos.length === 1 && !files.length) { it.kind = 'video'; it.video = { ...videos[0], title: videos[0].title || it.title }; it.note = words; } else if (small && files.length === 1 && !videos.length && !files[0].file.inline) { it.kind = 'file'; it.file = files[0].file; it.note = words; }
  return it;
}
const kidsOf = (pk, id) => all(`${V1}courses/${pk}/contents/${id}/children?limit=200`).catch((e) => { if (e.auth) throw e; return id === 'ROOT' ? all(`${P1}courses/${pk}/contents?limit=200`) : all(`${P1}courses/${pk}/contents/${id}/children?limit=200`); });
/** a page of its own: Ultra keeps the text in children called "ultraDocumentBody", next to questions and files */
export async function page(pk, it) {
  const l = await kidsOf(pk, it.id), parts = [];
  for (const x of l) { const b = text(x.body); if (/x-bb-document/.test(handler(x)) && b) parts.push({ html: b }); else if (!/x-bb-document/.test(handler(x))) parts.push({ item: norm(x, pk) }); }
  if (!parts.length) { const x = await soft(get(`${V1}courses/${pk}/contents/${it.id}`), {}); const b = text(x.body); if (b) parts.push({ html: b }); }
  return settle({ ...it }, parts, pk);
}
/** the whole course as a tree; pages that did not change keep what was read before */
export async function tree(pk, old) {
  const was = new Map(); walk(old, (x) => was.set(x.id, x));
  const [root, ind] = await Promise.all([kidsOf(pk, 'ROOT'), soft(get(`${V1}courses/${pk}/contents/indicators`), {})]);
  const fresh = new Set(((ind && ind.results) || []).filter((x) => x.newData).map((x) => x.contentId));
  const grow = (l) => Promise.all(l.filter((x) => x.visibility !== 'HIDDEN').map(async (x) => {
    let it = norm(x, pk); const o = was.get(it.id);
    if (fresh.has(it.id)) it.isNew = true;
    if (it.kind === 'folder' || it.kind === 'module') { const l = await soft(kidsOf(pk, it.id)); it.kids = l ? await grow(l) : (o && o.kids) || []; } // a folder that does not answer keeps what it had
    else if (it.lazy && o && o.parts && o.date === it.date) it = settle(it, o.parts, pk);
    return it;
  }));
  return grow(root);
}
/** reads the pages that are still empty, a few at a time; done() after each one */
export const fill = (pk, list, put) => { const todo = []; walk(list, (x) => { if (x.lazy) todo.push(x); }); return Promise.all(todo.map((x) => page(pk, x).then((v) => put(v), () => {}))); };

/** a test or an assignment: instructions, points, deadline, attempts and where you stand */
export async function task(pk, id, meId) {
  const p = (await soft(get(`${P1}courses/${pk}/contents/${id}`), {})) || {}, ch = p.contentHandler || {}, out = { group: !!p.hasAssociatedGroups };
  const r = ch.instructions ? read(ch.instructions, { pk, id }) : null;
  if (ch.instructions) { out.text = ch.instructions; out.files = r.files; }
  if (ch.gradeColumnId) {
    const [c, a] = await Promise.all([soft(get(`${P2}courses/${pk}/gradebook/columns/${ch.gradeColumnId}`)), soft(get(`${P2}courses/${pk}/gradebook/columns/${ch.gradeColumnId}/attempts?userId=${meId}`), {})]);
    out.col = ch.gradeColumnId;
    if (c) { out.points = (c.score && Number(c.score.possible)) || 0; out.due = ms(c.grading && c.grading.due); const n = c.grading && c.grading.attemptsAllowed; out.tries = n > 0 ? String(n) : 'Onbeperkt'; }
    const l = (a && a.results) || []; out.used = l.length; out.sent = l.some((x) => SENT.test(x.status || '')); out.on = Math.max(0, ...l.filter((x) => SENT.test(x.status || '')).map((x) => ms(x.attemptDate || x.modified || x.created)));
  }
  return out;
}
const SENT = /^(NeedsGrading|Completed|InProgressNeedsGrading)$/;
/** ticks a page off, then reads it back to be sure */
export async function complete(pk, id, meId, on) {
  await write('PATCH', `${P1}courses/${pk}/contents/${id}/users/${meId}/reviewStatus`, { reviewed: !!on });
  const s = await soft(get(`${P1}courses/${pk}/contents/${id}/users/${meId}/reviewStatus`), null);
  if (s && !!s.reviewed !== !!on) throw new NetError('niet bewaard', { nl: 'Toledo bewaarde dit niet.' });
}

/* ---- what is new, in numbers for the tabs */
/** how many unread messages a course has */
export const unread = async (pk) => Number(((await get(`${V1}courses/${pk}/conversations/counts`)) || {}).unreadCount) || 0;
export async function counts(pk) {
  const b = `${V1}courses/${pk}/`, [a, d, c] = await Promise.all(['announcements/counts', 'discussionboards/count', 'conversations/counts'].map((p) => soft(get(b + p), {}))), n = (x) => Number(x && x.unreadCount) || 0;
  return { ann: n(a), disc: n(d), conv: n(c) };
}

/* ---- announcements */
export async function announcements(pk) {
  const t = Date.now(), l = (await all(`${V1}courses/${pk}/announcements?limit=100`)).filter((a) => !a.isDraft && (!a.startDateRestriction || ms(a.startDateRestriction) <= t) && (!a.endDateRestriction || ms(a.endDateRestriction) >= t));
  return Promise.all(l.map(async (a) => ({ id: a.id, title: String(a.title || 'Aankondiging').trim(), author: (await userOf(a.creatorUserId)).name, date: ms(a.startDateRestriction || a.createdDate), read: !a.readStatus || a.readStatus.isRead !== false, body: text(a.body), pinned: !!(a.isPinned || a.pinned) })));
}
export const readAnnouncement = (pk, id) => write('PUT', `${V1}courses/${pk}/announcements/${id}/status`, { isRead: true });

/* ---- discussions. A discussion is a forum with one message in it: the question itself. What people write are replies to that message. */
const msg = (m, meId, st) => ({ id: m.id, up: m.parentId || '', name: m.postAsAnonymous ? 'Anoniem' : full(m) || m.postedName || 'Onbekend', me: m.userId === meId, staff: !m.postAsAnonymous && st.has(m.userId), date: ms(m.postDate), html: m.lifecycle === 'DELETED' ? '<p><em>Dit bericht is verwijderd.</em></p>' : text(m.body), read: !m.messageStatus || m.messageStatus.isRead !== false, kidsN: (m.messageStatus && m.messageStatus.numberOfChildren) || 0, replies: [] });
const forum = (pk, fid) => `${V1}courses/${pk}/discussionboards/default/forums/${fid}`;
async function thread(pk, fid, meId, st) {
  const seen = new Map(), top = []; let first = false;
  const add = (l) => l.filter((m) => m.lifecycle !== 'DRAFT').map((m) => { const x = msg(m, meId, st); if (m.postFirst) first = true; if (!seen.has(x.id)) seen.set(x.id, x); return seen.get(x.id); });
  add(await all(`${forum(pk, fid)}/messages?limit=100`, 5));
  // answers don't come along with a message, they are asked per message
  const deeper = async (x) => { const have = [...seen.values()].filter((y) => y.up === x.id).length; if (x.kidsN > have) { const l = add(await soft(all(`${forum(pk, fid)}/messages/${x.id}/replies?limit=100`, 3), [])); l.forEach((y) => { if (!y.up || y.up === y.id) y.up = x.id; }); await Promise.all(l.map(deeper)); } };
  await Promise.all([...seen.values()].map(deeper));
  for (const x of seen.values()) { const p = x.up && x.up !== x.id ? seen.get(x.up) : null; if (p) p.replies.push(x); else top.push(x); }
  const by = (a, b) => a.date - b.date; seen.forEach((x) => x.replies.sort(by)); top.sort(by);
  return { top, first, all: [...seen.values()] };
}
/** the topics of a course; a teacher can put them in folders */
const topics = async (pk, id = 'INTERACTIVE', up = '') => (await Promise.all((await all(`${V1}courses/${pk}/contents/${id}/children?limit=100`)).filter((x) => x.visibility !== 'HIDDEN').map((x) => (/folder/.test(handler(x)) ? soft(topics(pk, x.id, String(x.title || '').trim()), []) : [{ x, up }])))).flat();
export async function discussions(pk, meId, lead) {
  const st = new Set((lead || []).map((s) => s.id));
  const out = await Promise.all((await topics(pk)).map(async ({ x, up }) => {
    const d = (x.contentDetail && (x.contentDetail['resource/x-bb-forumlink'] || x.contentDetail[handler(x)])) || {}, fid = d.id; if (!fid) return null;
    const [f, t] = await Promise.all([soft(get(forum(pk, fid)), {}), soft(thread(pk, fid, meId, st), { top: [], all: [] })]);
    const q = t.top.length === 1 ? t.top[0] : null, msgs = (q ? q.replies : t.top).slice().sort((a, b) => b.date - a.date), rest = t.all.filter((m) => m !== q), end = ms(f && f.endDate), g = x.genericReadOnlyData || {};
    return { id: x.id, fid, root: q ? q.id : '', title: String(x.title || (f && f.title) || 'Discussie').trim(), set: up, by: q ? q.name : '', staff: !!(q && q.staff), mine: !!(q && q.me), date: q ? q.date : ms(f && f.createdDate) || ms(x.modifiedDate), last: Math.max(0, ...rest.map((m) => m.date)), unread: t.all.filter((m) => !m.read && !m.me).length, n: rest.length, html: (q && q.html) || text(f && f.description), first: !!t.first && !rest.some((m) => m.me), canPost: !(f && f.isAvailable === false) && !(end && end < Date.now()), until: end, graded: !!g.hasGradeColumn, due: ms(g.dueDate), msgs };
  }));
  return out.filter(Boolean).sort((a, b) => (b.last || b.date) - (a.last || a.date));
}
const said = (me, html, x) => ({ body: { rawText: html, displayText: html }, subject: null, lifecycle: 'PUBLISHED', postAsAnonymous: false, userId: me.id, postedName: me.name, postDate: new Date().toISOString(), editDate: new Date().toISOString(), ...x });
export const reply = (pk, fid, mid, me, html) => write('POST', `${forum(pk, fid)}/messages/${mid}/replies`, said(me, html, { forumId: fid, parentId: mid }));
/** marks what you just read, message by message, the way Toledo itself does */
export const readTopic = (pk, d) => { const todo = []; const w = (l) => l.forEach((m) => { if (!m.read && !m.me) todo.push(m.id); w(m.replies); }); w(d.msgs); if (d.root && d.unread > todo.length) todo.push(d.root); return Promise.all(todo.map((id) => line(() => write('PATCH', `${forum(pk, d.fid)}/messages/${id}/states`, { readStateInd: true })))); };
/** some courses let students start a topic themselves */
export const canStart = async (pk) => { const x = await soft(get(`${V1}courses/${pk}/contents/INTERACTIVE`), {}), m = x && x.permissions && x.permissions.contentHandlerPermissionMap; return !!(m && m.createDiscussion); };
export const post = (pk, d, me, html) => (d.root ? reply(pk, d.fid, d.root, me, html) : write('POST', `${forum(pk, d.fid)}/messages`, said(me, html, { forumId: d.fid, parentId: NONE })));
/** starts a topic in the two steps of Toledo's own page: the discussion with its title, and then your question as its first message.
    When only the first step got there, a next try goes on with that one, so there are never two */
const FORUM = 'resource/x-bb-forumlink', NONE = '{unset id}', begun = new Map();
export async function startTopic(pk, title, me, html) {
  const key = `${pk} ${title}`; let d = begun.get(key);
  if (!d) {
    const up = await get(`${V1}courses/${pk}/contents/INTERACTIVE`), x = await write('POST', `${V1}courses/${pk}/contents`, { courseId: pk, parentId: up.id, contentHandler: FORUM, title, visibility: 'VISIBLE', isAvailable: true, launchInNewWindow: true, contentDetail: { [FORUM]: { title } } });
    const fid = (y) => ((y && y.contentDetail && y.contentDetail[FORUM]) || {}).id || String((y && y.contentDetailUrl) || '').split('/').pop();
    d = { id: x.id, fid: fid(x) || fid(await get(`${V1}courses/${pk}/contents/${x.id}`)) }; if (!d.fid) throw new NetError('geen forum'); begun.set(key, d);
  }
  const at = new Date().toISOString(), m = await write('POST', `${forum(pk, d.fid)}/messages`, { id: null, forumId: d.fid, parentId: NONE, subject: title, userId: me.id, postedName: me.name, body: { rawText: html, displayText: html }, postDate: at, editDate: at }).catch((e) => { e.half = true; e.nl = 'Je titel staat er al, je tekst nog niet. Klik nog eens op Plaatsen, dan komt hij erbij.'; throw e; });
  begun.delete(key); return { id: d.id, fid: d.fid, root: (m && m.id) || '' };
}

/* ---- grades of tests and assignments */
const WORD = { complete: 'Voltooid', completed: 'Voltooid', incomplete: 'Onvolledig', pass: 'Geslaagd', passed: 'Geslaagd', fail: 'Niet geslaagd', failed: 'Niet geslaagd' };
export async function grades(pk, meId) {
  const [cols, mine, cats] = await Promise.all([all(`${P2}courses/${pk}/gradebook/columns?limit=200`), soft(all(`${P2}courses/${pk}/gradebook/users/${meId}?limit=200`), []), soft(all(`${P1}courses/${pk}/gradebook/categories?limit=100`), [])]);
  const g = new Map(mine.map((x) => [x.columnId, x])), cat = new Map(cats.map((c) => [c.id, c.title || c.displayName || '']));
  const out = cols.filter((c) => !(c.availability && c.availability.available === 'No')).map((c) => {
    const x = g.get(c.id) || {}, d = x.displayGrade || {}, score = d.score != null ? Number(d.score) : x.score != null ? Number(x.score) : null, k = cat.get(c.gradebookCategoryId) || '';
    const word = x.exempt ? 'Vrijgesteld' : d.text && score == null ? WORD[String(d.text).toLowerCase()] || d.text : '';
    return { id: c.id, cid: c.contentId || '', title: String(c.displayName || c.name || 'Onderdeel').trim(), due: ms(c.grading && c.grading.due), status: score != null || word ? 'graded' : x.status === 'NeedsGrading' ? 'sent' : 'open', busy: x.status === 'InProgress', score, max: Number(d.possible || (c.score && c.score.possible)) || 0, text: word || (d.scaleType === 'Percent' && score != null ? Math.round(score) + '%' : ''), cat: /assign/i.test(k) ? 'Opdracht' : /test|quiz/i.test(k) ? 'Test' : /discuss/i.test(k) ? 'Discussie' : k, on: ms(x.lastRelevantDate || x.firstRelevantDate) };
  });
  // the gradebook already says "to be graded" when there is only a draft: the attempt itself tells whether it was handed in
  await Promise.all(out.filter((x) => x.status === 'sent' && (!x.due || x.due > Date.now() - 30 * 864e5)).slice(0, 12).map(async (x) => { const l = ((await soft(get(`${P2}courses/${pk}/gradebook/columns/${x.id}/attempts?userId=${meId}&fields=id,status`), {})) || {}).results || []; if (l.length && !l.some((a) => SENT.test(a.status || ''))) { x.status = 'open'; x.busy = true; } }));
  return out;
}
/** what the teacher wrote with a grade */
export async function feedback(pk, col, meId) { const l = ((await get(`${P2}courses/${pk}/gradebook/columns/${col}/attempts?userId=${meId}`)) || {}).results || []; return l.map((a) => ({ html: text(a.feedback), on: ms(a.modified || a.created) })).filter((a) => a.html).sort((a, b) => b.on - a.on).map((a) => a.html)[0] || ''; }

/* ---- messages */
const chat = (m, meId) => ({ id: m.id, name: full(m.sender), me: (m.senderId || (m.sender && m.sender.id)) === meId, date: ms(m.postDate), html: text(m.body), read: m.isRead !== false, replies: [] });
export async function conversations(pk, meId) {
  const l = await all(`${V1}courses/${pk}/conversations?limit=50&offset=0`, 4);
  return (await Promise.all(l.map(async (v) => {
    const m = v.messages && v.messages[0], ids = (v.participantIds || []).filter((i) => i !== meId), who = v.includesAllMembers ? ['Iedereen in dit vak'] : (await Promise.all(ids.slice(0, 12).map(userOf))).map((u) => u.name).filter(Boolean);
    return { id: v.id, who: who.length ? who : [m && !chat(m, meId).me ? chat(m, meId).name : 'Gesprek'], more: Math.max(0, ids.length - 12), unread: Number(v.unreadCount) || 0, n: v.totalCount || 0, date: ms((m && m.postDate) || v.updatedDate || v.createdDate), last: m ? chat(m, meId) : null, closed: v.canBeRepliedTo === false };
  }))).sort((a, b) => b.date - a.date);
}
export const conversation = async (pk, id, meId) => (await all(`${V1}courses/${pk}/conversations/${id}/messages?limit=100`, 5)).map((m) => chat(m, meId)).sort((a, b) => a.date - b.date);
/** some courses only allow answering, or no messages at all */
export async function mailRules(pk) { const [o, l] = await Promise.all([soft(get(`${V1}courses/${pk}/conversations/options`), {}), soft(get(`${V1}courses/${pk}/conversations?limit=1&offset=0`), {})]); return { create: !(l && l.permissions && l.permissions.create === false), reply: !(o && o.isMessagesReadOnly), staffOnly: /instructor|staff/i.test((o && o.messageOption) || '') }; }
export const newConversation = (pk, ids, html, mail = true) => write('POST', `${V1}courses/${pk}/conversations?sendEmailToParticipants=${!!mail}`, { participantIds: ids, messages: [{ body: { rawText: html, displayText: '' } }], canBeRepliedTo: true });
export const say = (pk, id, html) => write('POST', `${V1}courses/${pk}/conversations/${id}/messages`, { body: { rawText: html, displayText: '' } });

/* ---- groups */
/** why Toledo doesn't let you in, by the name it gives it */
const NO = { maximumEnrollmentsExceeded: 'Deze groep is net volzet. Kies een andere.', enrollmentEndDateViolation: 'De tijd om zelf een groep te kiezen is voorbij.', selfEnrollmentNotAllowed: 'Zelf een groep kiezen kan hier niet meer.', sourceGroupContainsAttempt: 'Je huidige groep diende al iets in. Daarom kan je niet meer wisselen.', targetGroupContainsAttempt: 'Deze groep diende al iets in. Daarom kan er niemand meer bij.', sourceGroupContainsGrade: 'Je huidige groep heeft al een cijfer. Daarom kan je niet meer wisselen.', targetGroupContainsGrade: 'Deze groep heeft al een cijfer. Daarom kan er niemand meer bij.' };
/** puts you in a group. Were you in another one of the same set, then Toledo takes you out of that one itself */
export const joinGroup = (pk, g, meId) => write('PUT', `${P2}courses/${pk}/groups/${g.id}/users/${meId}`, {}).catch((e) => { if (NO[e.code]) e.nl = NO[e.code]; throw e; });
export async function groups(pk, meId) {
  const [l, sets] = await Promise.all([all(`${V1}courses/${pk}/groups?limit=1000&expand=memberships,signUpSheet&membershipAvailable=true`), soft(all(`${V1}courses/${pk}/groupsets?limit=1000&expand=signUpSheet`), [])]);
  const T = new Map(sets.map((s) => [s.id, s])), t = Date.now(), ok = l.filter((g) => g.isAvailable !== false), inSet = new Set(ok.filter((g) => (g.memberships || []).some((m) => m.userId === meId)).map((g) => g.groupSetId).filter(Boolean));
  const out = await Promise.all(ok.map(async (g) => {
    const s = g.signUpSheet || (T.get(g.groupSetId) || {}).signUpSheet, ids = (g.memberships || []).map((m) => m.userId), mine = ids.includes(meId), a = s ? ms(s.enrollmentStartDate) : 0, b = s ? ms(s.enrollmentEndDate) : 0, openNow = !!s && t >= a && (!b || t <= b) && g.isShowSignUp !== false;
    const show = mine || (s && s.isShowGroupMembers), members = show ? await Promise.all(ids.slice(0, 40).map(async (i) => ({ ...(await userOf(i)), me: i === meId }))) : [];
    return { id: g.id, title: String(g.title || 'Groep').trim(), set: (T.get(g.groupSetId) || {}).title || (s && s.name) || '', text: text(g.description), mine, canJoin: !mine && openNow && !inSet.has(g.groupSetId), swap: !!s && !!s.allowMembersToChangeGroups, canSwap: !mine && openNow && inSet.has(g.groupSetId) && !!s.allowMembersToChangeGroups, until: b, max: Number(g.maximumEnrollment) || 0,
      // null: the members are kept hidden. Toledo then gives an empty list, or one with only you in it
      n: s && !s.isShowGroupMembers && ids.length === (mine ? 1 : 0) ? null : ids.length, members: members.filter((m) => m.name || m.me) };
  }));
  return out.filter((g) => g.mine || g.canJoin || (g.set && ok.some((x) => x.id === g.id && x.isShowSignUp)));
}

/* ---- calendar: deadlines, events of a course and your own items */
export async function calendar(from, to) {
  const l = await all(`${V1}calendars/calendarItems?since=${new Date(from).toISOString()}&until=${new Date(to).toISOString()}`);
  return l.map((x) => {
    const d = x.dynamicCalendarItemProps || {}, course = /^_\d+_\d+$/.test(x.calendarId || ''), base = { id: x.itemSourceId, title: String(x.title || '').trim() || 'Zonder titel', start: ms(x.startDate), end: ms(x.endDate) || ms(x.startDate), pk: course ? x.calendarId : '', note: text(x.description).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
    if (/GradableItem/.test(x.itemSourceType)) return { ...base, kind: 'deadline', what: /test|quiz|survey/i.test(d.eventType || '') ? 'quiz' : 'task', start: base.end, col: x.itemSourceId, form: 'Deadline' };
    if (course) {
      // something a teacher put in the calendar: a meeting with hours, a whole day, or one moment by which something is due
      const min = Math.round((base.end - base.start) / 6e4), a = new Date(base.start), b = new Date(base.end), whole = a.getHours() + a.getMinutes() === 0 && (min % 1440 === 0 || (b.getHours() === 23 && b.getMinutes() === 59)) && min > 0;
      return min < 1 ? { ...base, kind: 'deadline', what: 'event', form: 'Activiteit' } : { ...base, kind: 'les', form: 'Activiteit', extra: true, place: x.location || '', ...(whole ? { allDay: true, full: true } : {}) };
    }
    return /personal/i.test(x.calendarId || '') ? { ...base, kind: 'eigen', form: 'Eigen item', place: x.location || '' } : { ...base, kind: 'eigen', form: 'Toledo', fixed: true, place: x.location || '' };
  }).filter((x) => x.start);
}
const cal = (x) => ({ type: 'Personal', calendarId: 'PERSONAL', title: x.title, description: x.note || '', location: '', start: new Date(x.start).toISOString(), end: new Date(x.end).toISOString() });
export const addItem = async (x) => { const r = await write('POST', P1 + 'calendars/items', cal(x)); return { id: (r && r.id) || '' }; };
export const editItem = async (id, x) => { const { type, calendarId, ...v } = cal(x); await write('PATCH', `${P1}calendars/items/Personal/${id}`, v); return { id }; };
export const delItem = (id) => write('DELETE', `${P1}calendars/items/Personal/${id}`);

/* ---- the small things on the side of a course */
export async function sessions(pk) {
  const l = await soft(all(`${V1}courses/${pk}/collabultra/sessions?limit=50`), []);
  return l.map((s) => ({ id: s.id, name: s.name || 'Online les', start: ms(s.startTime), end: s.noEndDate ? 0 : ms(s.endTime), room: !!s.courseRoomEnabled || s.sessionCategory === 'course', active: s.active !== false }));
}
export async function attendance(pk, meId) {
  const [m, r] = await Promise.all([soft(all(`${V1}courses/${pk}/meetings?limit=1000&expand=summary`), []), soft(all(`${V1}courses/${pk}/attendanceRecords?userIds=${meId}&limit=1000`), [])]);
  const by = new Map(r.map((x) => [x.meetingId, x.status || '']));
  return m.map((x) => ({ id: x.id, title: x.title || 'Les', date: ms(x.start || x.startDate), status: { Present: 'Aanwezig', Late: 'Te laat', Absent: 'Afwezig', Excused: 'Gewettigd afwezig' }[by.get(x.id)] || '' })).sort((a, b) => b.date - a.date);
}
export async function tools(pk) {
  const l = await soft(all(`${P1}lti/placements?courseId=${pk}&type=Application`), []);
  return l.filter((x) => x.allowStudents && x.availability && x.availability.available === 'Yes' && x.launchLink).map((x) => ({ id: x.id, name: x.name, text: x.description || '', url: abs(x.launchLink) }));
}
