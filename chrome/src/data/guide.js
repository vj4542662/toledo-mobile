/* The ECTS sheet of a course: KU Leuven's public course description, read into plain parts. */
import { ask, GUIDE } from '../net.js';

const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
/** the address of the sheet; the letter at the end is the language, Dutch when there is a choice */
export const guideUrl = (code, year, lang = 'n') => `${GUIDE}/${year}/syllabi/${lang}/${String(code).toUpperCase()}${lang.toUpperCase()}.htm`;
/** the html of the parts between one heading and the next */
const until = (h) => { const d = document.createElement('div'); for (let n = h.nextElementSibling; n && !/^H[23]$/.test(n.tagName); n = n.nextElementSibling) d.append(n.cloneNode(true)); return tidy(d); };
const tidy = (d) => { d.querySelectorAll('script,style,svg,img,button,.only-web .nav,.material-symbols-outlined,.material-symbols-filled').forEach((e) => e.remove()); return d.innerHTML.trim(); };
const says = (html) => html.replace(/<[^>]+>|&nbsp;|\s/g, '').length > 0;
/** icon of a fact -> what it is; the words next to it are in the language of the sheet */
const FACT = { storage: 'sp', 'circle-half': 'sem', schedule: 'hours', transcribe: 'lang' };
const facts = (el) => { const o = {}; el.querySelectorAll('img').forEach((i) => { const k = FACT[(/([\w-]+)\.png/.exec(i.getAttribute('src') || '') || [])[1]], t = text(i.closest('p,.activity-legend,.opo-legend')); if (k && t && !o[k]) o[k] = t; }); return o; };
function block(card) {
  const b = card.querySelector('.collapse-button'), body = card.querySelector('.card-body'); if (!b || !body) return null;
  const parts = [...body.querySelectorAll('.tab-pane')].map((p) => { const l = body.querySelector(`[data-bs-target="#${p.id}"]`), html = tidy(p.cloneNode(true)); return { t: text(l), html }; }).filter((p) => says(p.html));
  const [, t = text(b), code = ''] = /^(.*?)\s*\(B-KUL-(\w+)\)/.exec(text(b)) || [];
  return { t: t.replace(/^\d+([.,]\d+)?\s*(ects|sp\.?|studiepunten)?\s*/i, '').trim() || t, code, ...facts(body), parts };
}
export function parse(html, url) {
  const d = new DOMParser().parseFromString(html, 'text/html'), main = d.querySelector('main') || d.body, h2 = main.querySelector('.kuleuven-banner h2, h2'), pr = main.querySelector('.only-print');
  const code = (/\(B-KUL-(\w+)\)/.exec(text(h2)) || [])[1]; if (!code || !pr) return null;
  const head = main.querySelector('.kuleuven-banner') || main;
  const sections = [...pr.querySelectorAll('h3')].map((h) => ({ id: h.id, t: text(h), html: until(h) })).filter((s) => says(s.html) && !/plaats_in|identieke/.test(s.id));
  const cards = (id) => [...main.querySelectorAll(`#accordion${id} > .card`)].map(block).filter(Boolean);
  const exam = cards('evaluatieactiviteiten');
  // an exam that is taken together with another one says so in a line without a card
  return { url, code, title: text(h2).replace(/\s*\(B-KUL.*$/, ''), ...facts(head), sections, lessons: cards('onderwijsleeractiviteiten'), exam };
}
export async function sheet(code, year) {
  let last;
  for (const lang of ['n', 'e']) {
    const url = guideUrl(code, year, lang);
    try { const s = parse(await ask(url, { as: 'html' }), url); if (s) return s; } catch (e) { last = e; if (e.auth || !e.status) throw e; }
  }
  if (last && last.status < 500 && last.status !== 404) throw last;
  return null; // no sheet under this code (their site answers 500 to a code it does not know)
}
