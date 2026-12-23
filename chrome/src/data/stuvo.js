/* Asking Stuvo for money, a loan or a laptop, at KU Loket. The questions are in stuvoform.js; here is how they are read and saved. */
import { NetError } from '../net.js';
import { get, list, put, rows, str, yes } from './loket.js';
import { blank, changes, ctx, EMPTY, missing, nameOf, steps } from './stuvoform.js';

export const S = 'ZF_STUDIEFINANCIERING_SRV';
const q = (s) => `'${encodeURIComponent(s)}'`, one = async (p) => ((await get(S, p)) || {}).d || {}, formKey = (key) => `mijnFormulierenSet(formKey=${q(key)},aanvSoort='000')`;
const DAY = (s) => { const m = /^(\d{4})(\d\d)(\d\d)$/.exec(str(s)); return m ? `${m[3]}-${m[2]}-${m[1]}` : str(s).replace(/[./]/g, '-'); };
const form = (open) => (x) => ({ key: str(x.formKey), no: str(x.formNr), y: str(x.acJaar).replace(/^0+$/, ''), t: str(x.aanvSoortTekst), kind: str(x.aanvSoort), made: DAY(x.createdOn), sent: DAY(x.datumDoorgestuurd), say: str(x.status), open });
/** what you are still filling in, and what you sent */
export async function home() { const [a, b] = await Promise.all([get(S, "mijnFormulierenSet?$filter=status eq '00'"), get(S, "mijnFormulierenSet?$filter=status ge '10'")]); return { open: rows(a).map(form(true)), sent: rows(b).map(form(false)) }; }
const fn = async (name, args) => { const d = (await get(S, `${name}?${args}`) || {}).d || {}; return d[name] || d; };
/** this form is only for some schools; ok = yours seems to be one of them */
export const allowed = async (y = '0000') => ({ ok: !yes((await fn('controleCampus', `acJaar='${y}'`)).showPopup) });
/** makes an empty application at KU Loket */
export async function begin() { const r = await put(S, 'POST', 'mijnFormulierenSet', {}), key = str(r && r.formKey); if (!key) throw new NetError('geen formulier', { at: 'loket', nl: 'KU Loket maakte geen formulier. Probeer het straks opnieuw.' }); return key; }
export const drop = (key) => put(S, 'DELETE', formKey(key));

const ASKED = ['toelage', 'voorschot', 'ktlening', 'ltlening', 'jobprio', 'laptop', 'diagnoz'];
/** a form: what you ask, for which year, and which parts KU Loket wants to see for that */
export async function open(key) {
  const f = await one(formKey(key) + '?$expand=toAanvraag'), a = f.toAanvraag || {}, no = str(f.formNr), y = str(f.acJaar).replace(/^0+$/, ''), aan = { ...Object.fromEntries(ASKED.map((k) => [k, yes(a[k])])), inkomensgegevens: str(a.inkomensgegevens).replace('0', '') }, ready = !!y && ASKED.some((k) => aan[k]);
  const [years, m] = await Promise.all([get(S, `academiejaarSet?$filter=formNr eq ${q(no)}`).then(rows), ready ? get(S, `matrixSet?$filter=formKey eq ${q(key)}`).then(rows) : []]);
  const o = { key, no, made: DAY(f.createdOn), y, aan, ready, years: years.map((x) => ({ id: str(x.acJaar), t: str(x.acJaarLabel) || str(x.acJaar) })), parts: [...new Set(m.flatMap((x) => [str(x.elemId), 'r:' + str(x.routeId)]))], fin: '', zelf: '', dom: '' };
  if (steps(ctx(o)).includes('situatie')) { o.fin = str((await one(`finSituatieSet(${q(key)})`)).financieelStatuut).replace('0', ''); if (o.fin === '3') { const z = await one(`ZelfstStudSet(${q(key)})`); o.zelf = str(z.zelfstStudHist).replace('0', ''); o.dom = str(z.domicilEldersX).replace('0', ''); } }
  return o;
}
/** which of the kinds you can still ask for a year */
export async function offered(y) { const r = await fn('checkTussenkomsten', `acJaar='${y}'`); return Object.fromEntries(ASKED.map((k) => [k, r[k] !== false])); }
/** would other choices make KU Loket throw away what you filled in? */
export async function wipes(key, a) { const b = (k) => `${k}=${!!a[k]}`, r = await get(S, `verwijderAanvraag?formKey=${q(key)}&${ASKED.map(b).join('&')}&inkGegevens='${a.diagnoz && a.inkomensgegevens ? a.inkomensgegevens - 1 : -1}'`), d = (r && r.d) || {}; return yes(d.verwijder) || yes((d.verwijderAanvraag || {}).verwijder); }
/** did you already ask for a grant this year? */
export const hasGrant = async (y) => yes((await fn('checkToelageStudent', `acJaar='${y}'`)).toelageGevonden);
export async function choose(o, y, a) {
  const d = Object.fromEntries(Object.entries({ ...a, inkomensgegevens: a.diagnoz ? a.inkomensgegevens : '' }).filter(([k, x]) => x !== o.aan[k]));
  if (y !== o.y) await put(S, 'MERGE', formKey(o.key), { acJaar: y }); if (Object.keys(d).length) await put(S, 'MERGE', `aanvraagSet(${q(o.key)})`, d);
}

const SET = { gegevens: 'persoonlijkeGegevensSet', studies: 'formStudiesSet', situatie: 'finSituatieSet', partner: 'StudGehuwdSet', zelf: 'ZelfstStudSet', kosten: 'ZelfstStudSet', ouders: 'studTenLasteSet', gezin: 'formGezinSet', inkomen: 'studTenLasteSet', vragen: 'vragenEnZorgenSet', verklaring: 'verklaringSet' }, KIDS = { partner: 'studToGezin', kosten: 'studToGezin', gezin: 'toGezin' };
const PART = { vs: 'voorschotSet', kt: 'ktLeningSet', lt: 'ltLeningSet', jp: 'jobPrioSet', dz: 'diagnozSet' };
const clean = (none, x) => (none === false ? yes(x) : none === null ? (blank(x) ? '' : String(Number(x))) : /^0\.00$/.test(none) ? (blank(x) ? '' : str(x)) : str(x).replace(/^0+$/, ''));
const kid = (x) => ({ id: str(x.gezinKey), born: str(x.gebdatKindTenLaste).replace(/^0+$/, ''), alim: str(x.alimentatie), study: str(x.kindStHogerOnderwijs), kot: str(x.kindStOpKot), help: str(x.kindTsskomstSD), name: str(x.naamKind) });
/** your answers at one step */
export async function load(id, o) {
  const e = EMPTY[id] || {}, k = q(o.key);
  if (id === 'documenten') return { docs: await docs(o) };
  if (id === 'details') {
    const c = ctx(o), a = await one(`aanvraagSet(${k})?$expand=toKtLeningSet,toLtLeningSet`), more = async (on, p) => (on ? one(`aanvraagSet(${k})/${p}`) : {}), [vs, jp, dz] = await Promise.all([more(c.has('idVBoxVoorschotDyn'), 'toVoorschotSet'), more(c.has('idVBoxJobPrio'), 'toJobPrioSet'), more(c.has('idVBoxDiagnoz'), 'toDiagnozSet')]);
    const kt = a.toKtLeningSet || {}, lt = a.toLtLeningSet || {}, from = { vs, kt, lt, jp, dz, l: Object.fromEntries(Object.keys(e).filter((x) => x.startsWith('l.')).map((x) => x.slice(2)).map((x) => [x, (o.aan.ktlening && kt[x]) || (o.aan.ltlening && lt[x]) || ''])) };
    return Object.fromEntries(Object.entries(e).map(([x, none]) => { const [p, f] = x.split('.'), v = clean(none, (from[p] || {})[f]); return [x, /^(kt|lt)\.bedrag/.test(x) && v ? String(Math.round(Number(v))) : v]; }));
  }
  const at = `${SET[id]}(${k})`, [x, kids, schools, studies] = await Promise.all([one(at), KIDS[id] ? get(S, `${at}/${KIDS[id]}`).then(rows) : null, id === 'studies' ? get(S, at + '/toStudies').then(rows) : null, id === 'studies' ? get(S, at + '/toHuidigeStudies').then(rows) : null]);
  return { ...Object.fromEntries(Object.entries(e).map(([f, none]) => [f, clean(none, x[f])])), ...(kids ? { kids: kids.map(kid) } : {}), ...(schools ? { schools: schools.map((s) => ({ id: str(s.studKey), name: str(s.instelling), sp: str(s.studiepunten).replace(/^0+(?=\d)/, '') })), main: str(x.huidigeStudies), studies: studies.map((s) => ({ at: str(s.instelling), t: str(s.studierichting) })) } : {}), ...(id === 'verklaring' ? { naam: str(x.naam), visibleKorting: yes(x.visibleKorting), email: str(x.email) } : {}) };
}
/** KU Loket's own check of your account number and phone number */
export async function checkOwn(v) {
  const ok = async (p) => { try { await get(S, p); return ''; } catch (e) { if (e.auth || e.status !== 400) throw e; return true; } };
  const [a, b] = await Promise.all([v.bankrekening ? ok(`controleRekening?rekeningNummer=${q(v.bankrekening.toUpperCase())}`) : '', v.telefoonNr ? ok(`controleTelnr?telefoonNummer=${q(v.telefoonNr)}`) : '']);
  return { ...(a ? { bankrekening: 'KU Loket kent dit rekeningnummer niet. Kijk het na.' } : {}), ...(b ? { telefoonNr: 'KU Loket aanvaardt dit nummer niet. Kijk het na.' } : {}) };
}
/** rows under the form: new ones are made empty first and then filled in, as KU Loket's own screen does */
async function rowsTo(set, id, key, was, now, fields) {
  for (const x of was.filter((y) => !now.some((z) => z.id === y.id))) await put(S, 'DELETE', `${set}(${q(x.id)})`);
  for (const x of now) {
    const old = was.find((y) => y.id === x.id); let at = x.id; if (!old) { const r = await put(S, 'POST', set, { parentKey: key }); at = str(r && r[id]); if (!at) throw new NetError('geen rij', { at: 'loket' }); }
    const f = fields(x), g = old ? fields(old) : {}, d = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (g[k] || ''))); if (Object.keys(d).length) await put(S, 'MERGE', `${set}(${q(at)})`, d);
  }
}
/** saves what you changed at a step */
export async function save(id, o, base, v) {
  const c = ctx(o), d = changes(id, base, v, c), key = o.key; if (d.bankrekening) d.bankrekening = d.bankrekening.toUpperCase();
  Object.keys(d).forEach((k) => { if (/bedrag/i.test(k) && k !== 'l.bedragTotaal' && !blank(d[k])) d[k] = Number(String(d[k]).replace(',', '.')).toFixed(2); });
  if (id === 'details') { const by = {}; Object.entries(d).forEach(([k, x]) => { const [p, f] = k.split('.'); (p === 'l' ? ['kt', 'lt'].filter((t) => o.aan[t + 'lening']) : [p]).forEach((t) => { (by[t] = by[t] || {})[f] = x; }); }); for (const [p, f] of Object.entries(by)) await put(S, 'MERGE', `${PART[p]}(${q(key)})`, f); return; }
  if (Object.keys(d).length) await put(S, 'MERGE', `${SET[id]}(${q(key)})`, d);
  if (v.kids && v.kindTenLasteX === '1') await rowsTo('gezinSet', 'gezinKey', key, base.kids, v.kids, (x) => ({ gebdatKindTenLaste: x.born, ...(id === 'gezin' ? { alimentatie: x.alim, kindStHogerOnderwijs: x.study, kindStOpKot: x.study === '1' ? x.kot : '', kindTsskomstSD: x.study === '1' ? x.help : '', naamKind: x.study === '1' && x.help === '1' ? x.name.trim() : '' } : {}) }));
  if (v.schools && v.studiesNVX) await rowsTo('studiesSet', 'studKey', key, base.schools, v.schools, (x) => ({ instelling: x.name.trim(), studiepunten: x.sp }));
}

/* ---- the documents */
export async function docs(o) { return rows(await get(S, `DocumentTypeSet?$filter=formNr ge ${q(o.no)}&$expand=toDocumentSet`)).filter((x) => !str(x.formNr) || str(x.formNr) === o.no).map((x) => ({ id: str(x.documentType), t: str(x.documentTypeDescription), say: str(x.documentTypeExplanation), must: yes(x.obligated), many: yes(x.multiple), files: list(x.toDocumentSet).map((f) => ({ id: str(f.documentId), name: str(f.documentFileName) || 'Document', type: str(f.documentType) || str(x.documentType) })) })); }
export const slot = () => [S, 'DocumentSet'];
export const fileUrl = (o, f) => `https://webwsp.aps.kuleuven.be/sap/opu/odata/sap/${S}/DocumentSet(documentId=${q(`${o.no}|${f.type}|${f.id}`)},documentType=${q(f.type)})/$value`;
export const dropFile = (o, f) => put(S, 'DELETE', `DocumentSet(documentId=${q(`${f.type}|${f.id}|${o.no}`)},documentType=${q(f.type)})`);

/** every step with your answers, to read again or to check */
export async function all(o) { const l = steps(ctx(o)).filter((x) => x !== 'aanvraag'), v = await Promise.all(l.map((x) => load(x, o))); return l.map((x, i) => [x, v[i]]); }
/** what is still missing in the whole form: { step: [questions] } */
export async function review(o) {
  const c = ctx(o), l = (await all(o)).filter(([x]) => x !== 'verklaring').map(([x, v]) => [x, x === 'documenten' ? v.docs.filter((t) => t.must && !t.files.length).map((t) => t.t) : missing(x, v, c).map(([k]) => nameOf(k))]);
  return Object.fromEntries(l.filter((x) => x[1].length));
}
/** sends the form to Stuvo; after this it can no longer be changed */
export async function send(o, v) {
  try { await get(S, `controleBijlagen?formNr=${q(o.no)}`); } catch (e) { if (e.status === 400 && !e.nl) e.nl = 'KU Loket mist nog een verplicht document. Kijk de stap Documenten na.'; throw e; }
  const d = Object.fromEntries(Object.keys(EMPTY.verklaring).filter((k) => v[k]).map((k) => [k, true])); await put(S, 'MERGE', `verklaringSet(${q(o.key)})`, { ...d, status: '10' });
  await get(S, `versturenMail?formKey=${q(o.key)}`).catch(() => {}); // the copy in your mailbox; the form itself has been sent by now
}
