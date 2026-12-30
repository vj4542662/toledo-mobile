/* The smaller Toledo services: search in every course, Ad Valvas, and enrolling. */
import { ask, BIZZ, NetError, SEARCH, ULTRA, VALVAS } from '../net.js';
import { fromYmd } from '../ui/util.js';
import { titled } from './ultra.js';

const str = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const doc = (h) => new DOMParser().parseFromString(h || '', 'text/html');
/** 21/12/2026 09:30, 21-12-2026 or 2026-12-21 */
const when = (s) => { const t = str(s), m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:\D+(\d{1,2}):(\d{2}))?/.exec(t), i = /(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(t); const d = i ? fromYmd(i[1]) : m ? fromYmd(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : 0, h = i ? [i[2], i[3]] : m ? [m[4], m[5]] : []; return d ? d + (Number(h[0] || 0) * 60 + Number(h[1] || 0)) * 6e4 : 0; };

/* ---- search: titles and file names, and the text inside slides and pdfs. The same question Toledo's own search page asks. */
const one = (w) => ({ bool: { should: [{ match: { all_relevant: { query: w, boost: 3 } } }, { match: { ngrams: { query: w, boost: 0.01 } } }, { has_parent: { query: { match: { all_relevant: { query: w } } }, parent_type: 'details' } }, { has_parent: { query: { match: { content: { query: w, boost: 0.01 } } }, parent_type: 'details' } }] } });
const FIELDS = ['title', 'url', 'extension', 'date_modified', 'breadcrumb', 'breadcrumb_url'];
const whole = (u) => { try { return u ? new URL(u, ULTRA + '/').href : ''; } catch { return ''; } };
export async function search(q, { size = 20 } = {}) {
  const w = str(q).split(' ').filter(Boolean).slice(0, 8); if (!w.length) return [];
  const j = await ask(`${SEARCH}/index/_search?size=${size}&from=0`, { method: 'POST', json: { _source: { includes: FIELDS }, query: { bool: { should: [{ bool: { must: w.map(one), boost: 2 } }] } } } }), seen = new Set();
  return ((j && j.hits && j.hits.hits) || []).map((h) => {
    const s = h._source || {}, name = str(s.title), crumb = str(s.breadcrumb).split(/\s+>\s+/).filter(Boolean), own = /^\/ultra\//.test(s.url || ''), at = whole(s.breadcrumb_url || (own ? s.url : '')), file = own ? '' : whole(s.url);
    // Toledo takes whatever stands after the last dot of a title for the kind of file, also " (2013), chapter 2"
    const ext = ((/^[a-z0-9]{2,5}$/i.exec(str(s.extension)) || /\.([a-z][a-z0-9]{1,4})$/i.exec(name) || []).pop() || '').toLowerCase();
    return { id: str(h._id) || file, title: (ext ? titled(name, ext) : name) || 'Zonder titel', at, file, pk: (/\/(?:courses|organizations)\/(_\d+_\d+)/.exec(at) || [])[1] || '', course: crumb[0] || '', kind: ext ? 'file' : 'doc', ext, path: crumb.slice(1).join(' / '), date: Date.parse(s.date_modified || '') || 0 };
  }).filter((x) => { const k = x.at + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---- Ad Valvas: the text of one message */
/** one of its pages, the list without an id. When you are signed out there the question just fails, without an answer that says why (seen on 24/12 and 30/12/2026) */
export const adPage = (id) => ask(`${VALVAS}/student/messages${id ? '/' + id : ''}`, { as: 'html' }).catch((e) => { if (!e.status && !e.nl && navigator.onLine !== false) e.auth = true; throw e; });
export async function valvas(id) {
  const d = doc(await adPage(id)), t = (s) => { const n = d.querySelector(s); return n ? str(n.value || n.getAttribute('value') || n.textContent) : ''; }, m = d.querySelector('#message');
  return { from: t('#from'), to: t('#recipients'), date: when(t('#startDate')), text: m ? (m.tagName === 'TEXTAREA' ? m.textContent : m.innerHTML) : '' };
}

/* ---- enrolling yourself, on Toledo's own list. The page is read, its own form is posted, and the result is read back. */
const LIST = BIZZ + '/learningUnits/';
const fields = (f) => { const o = {}; f.querySelectorAll('input[name],button[name]').forEach((i) => { o[i.name] = i.value; }); return o; };
const formOf = (x, act) => [...x.querySelectorAll('form')].find((f) => new RegExp(`(^|/)${act}$`).test((f.getAttribute('action') || '').split('?')[0]));
/** the list holds every school of the association; only the others are named */
const SCHOOL = [['KUL', ''], ['ODISEE', 'Odisee'], ['LUCA', 'LUCA'], ['VIV', 'VIVES'], ['UC', 'UCLL']];
const school = (id) => { const k = (/^ULTRA-B-([A-Z]+)-/.exec(id) || [])[1] || 'KUL', s = SCHOOL.find((x) => k.startsWith(x[0])); return s ? s[1] : k; };
/** every row of the list on one of its two pages. "open": the button of that page works for you */
function table(html, act) {
  const d = doc(html), text = (n) => str(n && n.textContent), at = (r, ...n) => [...r.children].findIndex((c) => n.includes(text(c).toLowerCase()));
  const head = [...d.querySelectorAll('tr')].find((r) => r.querySelector('th') && at(r, 'titel', 'title') >= 0);
  if (!head) { if (d.querySelector('form[action*="nroll"],input[name="query"]')) return []; throw new NetError('onverwachte pagina', { at: 'inschrijven' }); }
  const T = at(head, 'titel', 'title'), P = at(head, 'periode', 'period'), I = at(head, 'id');
  return [...head.closest('table').querySelectorAll('tr')].filter((r) => r !== head && r.querySelectorAll('td').length > T).map((r) => {
    const td = r.children, f = formOf(r, act), b = (f || r).querySelector('button,input[type="submit"]'), x = f ? fields(f) : {}, id = text(td[I]), type = ((td[0].querySelector('[title]') || td[0]).getAttribute('title') || ''), y = (/^(\d\d)\d\d$/.exec(text(td[P])) || [])[1];
    return { id, lu: str(x.lu_id || x.learningUnitId) || id, title: text(td[T]).replace(/\s*\[[A-Za-z0-9]{4,9}\]/g, '').trim(), code: (/^ULTRA-B-[A-Z]+-([A-Za-z0-9]+)-\d{4}$/.exec(id) || [])[1] || '', kind: /community/i.test(type) || /^ULTRA-C-/.test(id) ? 'community' : /^b-/i.test(type) || /-B-\d{4}$/.test(id) ? 'bvak' : 'vak', school: school(id), year: y ? '20' + y : '', shut: !!td[T].querySelector('.fa-lock'), mine: act === 'enroll' && !!formOf(r, 'unenroll'), open: !!b && !!f && !b.hasAttribute('disabled') };
  });
}
/** Toledo's list has everything of every year and every school, by title. Asked by number it starts with KU Leuven, and the year is part of the number. */
export async function enrollable(q, { kind = '', pages = 1, year = '' } = {}) {
  const w = str(q), yy = year ? ' ' + year.slice(2) + String(Number(year) + 1).slice(2) : '', one = (words, more, p) => `${LIST}enroll?query=${encodeURIComponent(words)}${more}&sort=id,asc&page=${p}`, l = [];
  for (let p = 0; p < pages; p++) { if (kind !== 'community') l.push(one(w + yy, '', p)); if (kind !== 'vak') l.push(one(w, '&lu_type=Community', p)); } // a community often has no year at all
  const got = await Promise.all(l.map(async (u) => table(await ask(u, { as: 'html' }), 'enroll'))), seen = new Set();
  const list = got.flat().filter((x) => { if (seen.has(x.id) || (year && x.year && x.year !== year) || (kind && (kind === 'community') !== (x.kind === 'community'))) return false; seen.add(x.id); return true; });
  const rank = (x) => (x.code && x.code.toLowerCase() === w.toLowerCase() ? 0 : 1) + (x.school ? 2 : 0);
  return { list: list.sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'nl', { numeric: true }) || b.year.localeCompare(a.year)), more: got.slice(-(kind ? 1 : 2)).some((x) => x.length >= 20) };
}
export const enrolled = async () => table(await ask(LIST + 'unenroll', { as: 'html' }), 'unenroll');
const gone = () => new NetError('niet gevonden', { nl: 'Dit vak staat niet meer op de lijst van Toledo. Zoek het opnieuw.' });
const unsure = (a) => new NetError('niet bevestigd', { nl: `Toledo bevestigde het ${a} niet. Kijk het na op de originele pagina.` });
async function form(url, act, lu) {
  const d = doc(await ask(url, { as: 'html' })), f = [...d.querySelectorAll('tr')].map((r) => formOf(r, act)).find((x) => x && Object.values(fields(x)).includes(lu)), b = f && f.querySelector('button,input[type="submit"]');
  if (!f || (b && b.hasAttribute('disabled'))) throw gone();
  await ask(LIST + act, { method: 'POST', form: fields(f), as: 'html' });
}
export async function enroll(x) { await form(`${LIST}enroll?query=${encodeURIComponent(x.id)}&page=0`, 'enroll', x.lu); if (!(await enrolled()).some((y) => y.lu === x.lu)) throw unsure('inschrijven'); }
export async function unenroll(x) { await form(LIST + 'unenroll', 'unenroll', x.lu); if ((await enrolled()).some((y) => y.lu === x.lu)) throw unsure('uitschrijven'); }
export const ENROLL_PAGE = LIST + 'enroll', LEAVE_PAGE = LIST + 'unenroll';
