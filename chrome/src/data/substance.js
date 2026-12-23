/* Dangerous substances: what KU Leuven knows about a product (KU Loket 0097), and what goes on a label for it.
   KU Loket keeps the labels itself and makes a pdf of them. Ours stay on this computer and are printed from here, so nothing has to be saved there. */
import { LOKET } from '../net.js';
import { matches, words } from '../ui/util.js';
import { get, list, rows, str } from './loket.js';

const S = 'ZL_BIG_ETIKET_SI_SRV', q = (t) => encodeURIComponent(String(t).replace(/'/g, "''"));
const ask = async (how, t) => rows(await get(S, `products?$filter=searchString ${how} '${q(t)}'&$select=id,nam_prod`)).map((x) => ({ id: str(x.id), t: str(x.nam_prod) })).filter((x) => x.id);
/** the picture KU Loket names (etikghs02.jpg), as the number of the symbol */
const symbol = (t) => (/ghs(0[1-9])/i.exec(str(t)) || [])[1] || '';

/** products by name, part of a name, other name, CAS or KU Leuven number. loose = none has all of it, these have a part */
export async function find(text) {
  const t = text.trim().replace(/\s+/g, ' '), number = /^[\d-]+$|^KUL_/i.test(t); if (!t) return { l: [], loose: false };
  let l = await ask('eq', number ? t : `*${t.replace(/[\s*]+/g, '*')}*`), loose = false;
  if (!l.length && !number && words(t).length > 1) { l = await ask('ne', t); const all = l.filter((x) => matches(x.t, t)); if (all.length) l = all; else loose = !!l.length; }
  const low = t.toLowerCase(), at = (x) => { const n = x.t.toLowerCase(); return n === low ? 0 : n.startsWith(low) ? 1 : matches(n, t) ? 2 : 3; };
  return { l: l.map((x) => ({ ...x, o: at(x) })).sort((a, b) => a.o - b.o || a.t.localeCompare(b.t, 'nl')), loose };
}
const FACTS = [['num_cas', 'CAS-nummer'], ['frm_struct', 'Brutoformule'], ['frm_molec', 'Molecuulmassa'], ['num_un', 'VN-nummer'], ['num_ec', 'EC-nummer'], ['num_einecs', 'EINECS-nummer'], ['num_index', 'Indexnummer (EEG 67/548)'], ['num_reach_reg', 'REACH-nummer'], ['num_rtecs', 'RTECS-nummer'], ['num_nlp', 'NLP-nummer'], ['num_id', 'ID-nummer'], ['num_znfpa', 'Gevarendiamant'], ['nam_cas', 'CAS-naam'], ['nam_et', 'Naam op het etiket'], ['nam_einecs_grp', 'Stofgroep'], ['nam_ih', 'Arbeidsbescherming'], ['frm_smiles', 'SMILES'], ['frm_inchi', 'InChI'], ['num_big', 'BIG-nummer'], ['kulNumber', 'KU Leuven-nummer']];
export async function open(id) {
  const x = ((await get(S, `products('${q(id)}')?$expand=nodes,synonyms`)) || {}).d || {}, name = str(x.nam_prod), same = (k, v) => /^nam_(et|einecs_grp|cas)$/.test(k) && v.toLowerCase() === name.toLowerCase();
  return { id: str(x.id) || id, name, word: str(x.signalWord), cas: str(x.num_cas), formula: str(x.frm_struct), label: str(x.nam_et), facts: FACTS.map(([k, t]) => [t, str(x[k]), k]).filter(([, v, k]) => v && !same(k, v)).map(([t, v]) => [t, v]), names: [...new Set(list(x.synonyms).map((y) => str(y.description || y.synonym || y.name)).filter(Boolean))], parts: list(x.nodes).map((n) => ({ id: str(n.id), t: str(n.description) })) };
}
const say = (l) => rows(l).map((x) => ({ c: str(x.code), t: str(x.description), first: str(x.voorkeur) === '1' })).filter((x) => x.c || x.t);
/** the symbols and the sentences that belong to a product */
export async function risks(id) {
  const f = (n) => get(S, `${n}?productId='${q(id)}'`), [h, p, s] = await Promise.all([f('product_Hphrases'), f('product_Pphrases'), f('product_DangerSymbols')]);
  return { h: say(h), p: say(p).sort((a, b) => b.first - a.first), ghs: [...new Set(rows(s).map((x) => symbol(x.image) || symbol(x.code)).filter(Boolean))].sort() };
}
/** a chapter: its parts, each with groups of [what, values]. KU Loket colours every other group grey: that is how you see what belongs together */
export async function chapter(id) {
  return rows(await get(S, `nodes('${q(id)}')/subNodes?$expand=productDatas`)).map((n) => {
    const groups = []; let shade = null;
    list(n.productDatas).forEach((x) => {
      const raw = str(x.subNodeGroup), unit = str(x.unit), k = raw.replace(/^\|/, ''), g = symbol(x.value), v = g || /^\S+\.(jpe?g|gif|png)$/i.test(str(x.value)) ? '' : [str(x.value), unit === 'X' ? '' : unit].filter(Boolean).join(' '), dark = unit === 'X' || raw[0] === '|'; if (!v && !g) return;
      if (dark !== shade) { groups.push([]); shade = dark; } const at = groups.at(-1); let row = at.at(-1); if (!row || row.k !== k) at.push(row = { k, v: [], ghs: [] });
      if (g) row.ghs.push(g); else if (!row.v.includes(v)) row.v.push(v);
    });
    return { id: str(n.id), t: str(n.description), groups };
  }).filter((x) => x.groups.length);
}
/** every sentence there is, to choose from. KU Loket only looks in the sentence and stops at some 600, so two letters together give them all */
export async function sentences(kind) {
  const l = (await Promise.all(['e', 'n'].map((c) => get(S, `${kind === 'h' ? 'hPhrases' : 'pPhrases'}?$filter=substringof('${c}',searchString)`)))).flatMap(say), seen = new Map(l.map((x) => [x.c + x.t, { c: x.c, t: x.t }])), gap = (x) => /[<>]|\.\.\./.test(x.t);
  return [...seen.values()].sort((a, b) => gap(a) - gap(b) || a.c.localeCompare(b.c, 'nl', { numeric: true }) || a.t.length - b.t.length);
}
/** the labels you made at KU Loket itself */
export async function kept() { const x = rows(await get(S, 'labels'))[0], id = str(x && x.id); if (!id) return { n: 0 }; return { id, n: list((((await get(S, `labels('${q(id)}')?$expand=labelUnits`)) || {}).d || {}).labelUnits).length }; }
/** a pdf that KU Loket makes: of a product, or of your labels there */
export const fileUrl = (what, id) => `${LOKET}/sap/opu/odata/sap/${S}/${what === 'labels' ? `labels('${q(id)}')/labelPdfs` : `products('${q(id)}')/productPdfs`}/$value`;

/* ---- a label */
export const MOST = { h: 12, p: 6, ghs: 5 };
export const SIZES = [{ id: 'klein', t: 'Klein, 70 × 50 mm', w: 70, h: 50.8, cols: 3, rows: 5 }, { id: 'groot', t: 'Groot, 105 × 74 mm', w: 105, h: 74.25, cols: 2, rows: 4 }];
const bare = (l) => l.map(({ c, t }) => ({ c, t }));
export const label = (id, x, r) => ({ id, name: x ? x.label || x.name : '', cas: x ? x.cas : '', formula: x ? x.formula : '', word: x && /gevaar/i.test(x.word) ? 'Gevaar' : x && x.word ? 'Waarschuwing' : '', ghs: r ? r.ghs.slice(0, MOST.ghs) : [], h: r ? bare(r.h).slice(0, MOST.h) : [], p: r ? bare(r.p).slice(0, MOST.p) : [], free: '', n: 1 });
/** the labels one after the other, cut in pages */
export const pages = (l, size) => { const per = size.cols * size.rows, all = l.flatMap((x) => Array.from({ length: x.n }, () => x)), out = []; for (let i = 0; i < all.length; i += per) out.push(all.slice(i, i + per)); return out; };
