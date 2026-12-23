/* Alma, the student restaurants (www.alma.be). A page per restaurant and day, the same for everyone. */
import { ALMA, ask, pool } from '../net.js';
import { fromYmd, now, pad, ymd } from '../ui/util.js';

export const ALMAS = [['alma-1', 'Alma 1', 'Centrum Leuven'], ['alma-2', 'Alma 2', 'Centrum Leuven'], ['groep-t', 'Groep T', 'Centrum Leuven'], ['t-academisch-kwartier', "'t Academisch Kwartier", 'Centrum Leuven'], ['alma-3', 'Alma 3', 'Campus Arenberg'], ['de-moete', 'De Moete', 'Campus Arenberg'], ['esat2', 'ESAT2', 'Campus Arenberg'], ['alma-quadrivium', 'Alma Quadrivium', 'Campus Arenberg'], ['alma-gasthuisberg', 'Alma Gasthuisberg', 'Campus Gasthuisberg'], ['kulak-restaurant', 'Kulak Restaurant', 'Campus Kortrijk'], ['kulak-campus-hal-a-broodje-app', 'Kulak Broodjesbar Hal A', 'Campus Kortrijk']].map(([s, n, c]) => ({ s, n, c }));
/** Alma leaves out dishes itself (?allergie[]=id); nuts are eight kinds at once */
export const ALLERGENS = [['gluten', 'Gluten', [206360]], ['melk', 'Melk', [1136]], ['eieren', 'Eieren', [1131]], ['noten', 'Noten', [1137, 1138, 1139, 1140, 1141, 1142, 1143, 1144]], ['aardnoten', 'Aardnoten', [1130]], ['soja', 'Soja', [1145]], ['sesam', 'Sesam', [767]], ['selderij', 'Selderij', [766]], ['mosterd', 'Mosterd', [765]], ['vis', 'Vis', [3431]], ['schaaldieren', 'Schaaldieren', [764]], ['weekdieren', 'Weekdieren', [1148]], ['lupine', 'Lupine', [1135]], ['sulfiet', 'Sulfiet', [1146]]].map(([k, n, ids]) => ({ k, n, ids }));
export const GROUPS = [['kul', 'Student of personeel van KU Leuven'], ['notKul', 'Andere student'], ['other', 'Iedereen anders']];
export const pageOf = (slug, day) => `${ALMA}/nl/restaurants${slug ? '/' + slug : ''}${day ? '?date=' + day : ''}`;

const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : ''), all = (d, s) => [...d.querySelectorAll(s)];
const abs = (u) => { try { const x = new URL(u, ALMA + '/'); return /^(https?:|data:)$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const price = (e) => { const m = /(\d+)\s*[.,]\s*(\d{2})/.exec(txt(e).replace('€', '')); return m ? Number(m[1]) + Number(m[2]) / 100 : null; };
function dish(e, sub) {
  const p = {}, img = e.querySelector('picture img[srcset]'), set = img ? img.getAttribute('srcset').split(/,\s+|,(?=https?:|\/)/).map((x) => x.trim().split(/\s+/)).filter((x) => x[0]) : [], small = set.find((x) => x[1] === '375w') || set[set.length - 1];
  all(e, '.js-price[data-type]').forEach((x) => { p[x.dataset.type] = price(x); });
  return { n: txt(e.querySelector('h4')), sub, p, img: small ? abs(small[0]) : '', big: set[0] ? abs(set[0][0]) : '', labels: all(e, '.absolute img[alt]').map((i) => i.getAttribute('alt').trim()).filter(Boolean) };
}
/** the table with the coming days: {day: {warm: [[from, to]], snack: [...]}}, in minutes */
function openings(d) {
  const o = {}, h = all(d, 'h4').find((x) => /Openingsdagen/i.test(x.textContent)), box = h && h.nextElementSibling, t = new Date(now());
  if (box) all(box, '.grow').forEach((g) => {
    const kind = /warm/i.test(txt(g.querySelector('strong'))) ? 'warm' : 'snack';
    all(g, 'dl > div').forEach((r) => {
      const m = /(\d{1,2})\/(\d{1,2})/.exec(txt(r.querySelector('dt'))); if (!m) return;
      const day = `${t.getFullYear() + (Number(m[2]) < t.getMonth() - 5 ? 1 : 0)}-${pad(m[2])}-${pad(m[1])}`;
      (o[day] = o[day] || {})[kind] = [...txt(r.querySelector('dd')).matchAll(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g)].map((x) => [+x[1] * 60 + +x[2], +x[3] * 60 + +x[4]]);
    });
  });
  return o;
}
export function parse(html) {
  const d = new DOMParser().parseFromString(html || '', 'text/html'), cats = []; let cat = null, sub = '';
  d.querySelectorAll('script,style,svg').forEach((n) => n.remove());
  d.querySelectorAll('div[id][class~="text-custom-title"], .py-4 > .text-lg, .js-menu').forEach((e) => {
    if (e.matches('.js-menu')) { if (cat) cat.l.push(dish(e, sub)); } else if (e.matches('.text-lg')) sub = txt(e); else { cat = { n: txt(e).replace(/\s*\(\d+\)\s*$/, ''), l: [] }; cats.push(cat); sub = ''; }
  });
  const a = (d.querySelector('div.relative > .not-italic') || {}).parentNode;
  return { cats: cats.filter((c) => c.l.length), hours: openings(d), addr: a ? all(a, '.not-italic > div').map(txt).filter(Boolean).join(', ') : '' };
}
export async function menu(slug, day, without = []) {
  const q = new URLSearchParams({ date: day }); ALLERGENS.filter((a) => without.includes(a.k)).forEach((a) => a.ids.forEach((i) => q.append('allergie[]', String(i))));
  return parse(await ask(`${pageOf(slug)}?${q}`, { as: 'html' }));
}
/** when every Alma is open the coming days, and where it is */
export async function places() {
  const slow = pool(3), o = {}, t = ymd(now()); let bad;
  await Promise.all(ALMAS.map((a) => slow(() => menu(a.s, t)).then(({ hours, addr }) => { o[a.s] = { hours, addr }; }, (e) => { bad = e; })));
  if (bad && !Object.keys(o).length) throw bad; return o;
}

/* ---- reading the labels */
export const vegan = (x) => x.labels.some((l) => /^vegan/i.test(l));
export const veggie = (x) => vegan(x) || x.labels.some((l) => /^vegetarisch/i.test(l));
const MEAT = /^(varken|rund|gevogelte|vis|mix vlees|vlees|niet-vegetarisch|lam|kip)/i;
export const meat = (x) => x.labels.filter((l) => MEAT.test(l));
/** drinks and pastries carry no label: nothing to filter on, so they stay */
export const told = (x) => veggie(x) || meat(x).length > 0;
const ECO = { 'heel laag': 'A', laag: 'B', gemiddeld: 'C', hoog: 'D', 'heel hoog': 'E' };
export const eco = (x) => ECO[(x.labels.find((l) => ECO[l.toLowerCase()]) || '').toLowerCase()] || '';
export const ECOWORD = Object.fromEntries(Object.entries(ECO).map(([a, b]) => [b, a]));

const t2 = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, spans = (l) => l.map(([a, b]) => `${t2(a)} tot ${t2(b)}`).join(' en ');
/** how the restaurant stands on a day: {s: 'open' | 'soon' | 'shut', t, all} */
export function status(h, day, at = now()) {
  if (!h) return null;
  const warm = h.warm || [], snack = h.snack || []; if (!warm.length && !snack.length) return { s: 'shut', t: 'Gesloten' };
  const every = [warm.length ? `Warm eten ${spans(warm)}` : '', snack.length ? `${warm.length ? 'b' : 'B'}roodjes en snacks ${spans(snack)}` : ''].filter(Boolean).join(', ');
  if (day !== ymd(at)) return { s: '', t: every, all: every };
  const n = Math.floor((at - fromYmd(day)) / 6e4), inn = (l) => l.find(([a, b]) => n >= a && n < b), next = (l) => l.filter(([a]) => a > n).sort((a, b) => a[0] - b[0])[0], w = inn(warm), s = inn(snack), nw = next(warm), nx = next([...warm, ...snack]);
  if (w) return { s: 'open', t: `Warm eten tot ${t2(w[1])}`, all: every };
  if (s) return { s: 'open', t: `Broodjes en snacks tot ${t2(s[1])}${nw ? `, warm vanaf ${t2(nw[0])}` : ''}`, all: every };
  return nx ? { s: 'soon', t: `Opent om ${t2(nx[0])}`, all: every } : { s: 'shut', t: 'Nu gesloten', all: every };
}
