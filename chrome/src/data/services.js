/* The smaller Toledo services: search in every course, Ad Valvas, and enrolling. */
import { ask, BIZZ, NetError, SEARCH, ULTRA, VALVAS } from '../net.js';
import { fromYmd } from '../ui/util.js';

const str = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const doc = (h) => new DOMParser().parseFromString(h || '', 'text/html');
/** 21/12/2026 09:30, 21-12-2026 or 2026-12-21 */
const when = (s) => { const t = str(s), m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:\D+(\d{1,2}):(\d{2}))?/.exec(t), i = /(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(t); const d = i ? fromYmd(i[1]) : m ? fromYmd(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : 0, h = i ? [i[2], i[3]] : m ? [m[4], m[5]] : []; return d ? d + (Number(h[0] || 0) * 60 + Number(h[1] || 0)) * 6e4 : 0; };

/* ---- search: titles and file names, and the text inside slides and pdfs. The same question Toledo's own search page asks. */
const one = (w) => ({ bool: { should: [{ match: { _all: { query: w, boost: 3 } } }, { match: { ngrams: { query: w, boost: 0.01 } } }, { has_parent: { query: { match: { _all: { query: w } } }, parent_type: 'xyf_blobs' } }, { has_parent: { query: { match: { content: { query: w, boost: 0.01 } } }, parent_type: 'xyf_blobs' } }] } });
const FIELDS = ['title', 'url', 'extension', 'date_modified', 'breadcrumb', 'breadcrumb_url'];
const whole = (u) => { try { return u ? new URL(u, ULTRA + '/').href : ''; } catch { return ''; } };
export async function search(q, { size = 20 } = {}) {
  const w = str(q).split(' ').filter(Boolean).slice(0, 8); if (!w.length) return [];
  const j = await ask(`${SEARCH}/index/_search?size=${size}&from=0`, { method: 'POST', json: { _source: { includes: FIELDS }, query: { bool: { should: [{ bool: { must: w.map(one), boost: 2 } }] } } } }), seen = new Set();
  return ((j && j.hits && j.hits.hits) || []).map((h) => {
    const s = h._source || {}, name = str(s.title), ext = (str(s.extension) || (/\.([a-z0-9]{2,5})$/i.exec(name) || [])[1] || '').toLowerCase().replace(/^\./, ''), crumb = str(s.breadcrumb).split(/\s+>\s+/).filter(Boolean), at = whole(s.breadcrumb_url), file = whole(s.url);
    return { id: str(h._id) || file, title: name.replace(/\.[a-z0-9]{2,5}$/i, '') || 'Zonder titel', at, file, pk: (/\/courses\/(_\d+_\d+)/.exec(at) || [])[1] || '', course: crumb[0] || '', kind: ext ? 'file' : 'doc', ext, path: crumb.slice(1).join(' / '), date: Date.parse(s.date_modified || '') || 0 };
  }).filter((x) => { const k = x.at + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---- Ad Valvas: the text of one message */
export async function valvas(id) {
  const d = doc(await ask(`${VALVAS}/student/messages/${id}`, { as: 'html' })), t = (s) => { const n = d.querySelector(s); return n ? str(n.value || n.getAttribute('value') || n.textContent) : ''; }, m = d.querySelector('#message');
  return { from: t('#from'), to: t('#recipients'), date: when(t('#startDate')), text: m ? (m.tagName === 'TEXTAREA' ? m.textContent : m.innerHTML) : '' };
}

/* ---- enrolling yourself, on Toledo's own list. The page is read, its own form is posted, and the result is read back. */
const LIST = BIZZ + '/learningUnits/';
const fields = (f) => { const o = {}; f.querySelectorAll('input[name],button[name]').forEach((i) => { o[i.name] = i.value; }); return o; };
function table(html, act) {
  const d = doc(html), out = [];
  if (!d.querySelector('table,form')) throw new NetError('onverwachte pagina', { at: 'inschrijven' });
  d.querySelectorAll('tr').forEach((tr) => {
    const td = [...tr.querySelectorAll('td')]; if (td.length < 3) return;
    const f = tr.querySelector(`form[action*="${act}"]`), b = tr.querySelector('button,input[type="submit"]'), x = f ? fields(f) : {}, cell = td.map((c) => str(c.textContent)), id = str(x.lu_id || x.learningUnitId) || cell.find((c) => /^[A-Z]+-[A-Z]-[\w-]+$/.test(c)) || '';
    const off = !b || b.disabled || b.hasAttribute('disabled') || /gesloten/i.test(b.textContent || b.value || ''), period = cell.find((c) => /^\d{4}\s*-\s*\d{2,4}$|semester|jaar/i.test(c)) || '', title = cell.filter((c) => c && c !== id && c !== period && !/^(inschrijven|uitschrijven|gesloten|cursus|course|vak|community)$/i.test(c)).sort((a, z) => z.length - a.length)[0] || '';
    if (!id && !title) return;
    out.push({ id: id || title, lu: id, kind: /community/i.test(cell[0]) || /community/i.test(id) ? 'community' : 'vak', title: title.replace(/\s*\[[A-Za-z0-9]{4,9}\]/g, '').trim(), code: (/^ULTRA-[A-Z]-KUL-([A-Za-z0-9]+)-\d{4}$/.exec(id) || /\[([A-Za-z0-9]{4,9})\]/.exec(title) || [])[1] || '', period, open: !!f && !off });
  });
  return { d, out };
}
export const enrollable = async (q) => table(await ask(`${LIST}enroll?query=${encodeURIComponent(q)}&page=0`, { as: 'html' }), 'enroll').out;
export const enrolled = async () => table(await ask(LIST + 'unenroll', { as: 'html' }), 'unenroll').out;
const gone = () => new NetError('niet gevonden', { nl: 'Dit vak staat niet meer op de lijst van Toledo. Zoek het opnieuw.' });
const unsure = (a) => new NetError('niet bevestigd', { nl: `Toledo bevestigde het ${a} niet. Kijk het na op de originele pagina.` });
async function form(url, act, lu) {
  const { d } = table(await ask(url, { as: 'html' }), act), f = [...d.querySelectorAll(`form[action*="${act}"]`)].find((x) => Object.values(fields(x)).includes(lu)), b = f && f.querySelector('button,input[type="submit"]');
  if (!f || (b && b.hasAttribute('disabled'))) throw gone();
  await ask(LIST + act, { method: 'POST', form: fields(f), as: 'html' });
}
export async function enroll(x) { await form(`${LIST}enroll?query=${encodeURIComponent(x.code || x.title)}&page=0`, 'enroll', x.lu); if (!(await enrolled()).some((y) => y.lu === x.lu)) throw unsure('inschrijven'); }
export async function unenroll(x) { await form(LIST + 'unenroll', 'unenroll', x.lu); if ((await enrolled()).some((y) => y.lu === x.lu)) throw unsure('uitschrijven'); }
export const ENROLL_PAGE = LIST + 'enroll', LEAVE_PAGE = LIST + 'unenroll';
