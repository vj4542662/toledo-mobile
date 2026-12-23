/* Handing in a bachelor's or master's thesis (KU Loket 0292): title, summary, who guides you, and the files. */
import { NetError } from '../net.js';
import { get, list, put, rows, str, yes } from './loket.js';

const S = 'ZC_CI_UPLOAD_SRV', FIND = 'ZA_ALG_PERS_SRCH_SRV', q = (t) => `'${encodeURIComponent(String(t).replace(/'/g, "''"))}'`, KUL = '50000050', MB = 1048576;
export const LANGS = [['NL', 'Nederlands'], ['EN', 'Engels'], ['FR', 'Frans'], ['ES', 'Spaans'], ['AF', 'Afrikaans'], ['AR', 'Arabisch'], ['BG', 'Bulgaars'], ['CA', 'Catalaans'], ['ZH', 'Chinees'], ['ZF', 'Chinees (traditioneel)'], ['DA', 'Deens'], ['DE', 'Duits'], ['ET', 'Ests'], ['FI', 'Fins'], ['EL', 'Grieks'], ['HE', 'Hebreeuws'], ['HU', 'Hongaars'], ['IS', 'IJslands'], ['ID', 'Indonesisch'], ['IT', 'Italiaans'], ['JA', 'Japans'], ['KO', 'Koreaans'], ['HR', 'Kroatisch'], ['LV', 'Lets'], ['LT', 'Litouws'], ['MS', 'Maleis'], ['NO', 'Noors'], ['UK', 'Oekraïens'], ['PL', 'Pools'], ['PT', 'Portugees'], ['RO', 'Roemeens'], ['RU', 'Russisch'], ['SR', 'Servisch'], ['SH', 'Servisch (Latijn)'], ['SL', 'Sloveens'], ['SK', 'Slowaaks'], ['TH', 'Thai'], ['CS', 'Tsjechisch'], ['TR', 'Turks'], ['SV', 'Zweeds']];
/** who may stand with a thesis: [our name, the list you read, the set you add to, the field that says whether you see (D) or change (U) it, title] */
const WHO = [['promotor', 'supervisors', 'supervisors', 'promotorView', 'Promotor'], ['copromotor', 'coSupervisors', 'coSupervisors', 'copromotorView', 'Copromotor'], ['begeleider', 'begeleiders', 'begeleiderSet', 'begeleiderView', 'Begeleider'], ['voorzitter', 'voorzitters', 'voorzitterSet', 'voorzitterView', 'Voorzitter'], ['verslaggever', 'verslaggevers', 'verslaggeverSet', 'verslaggeverView', 'Verslaggever'], ['evaluator', 'evaluators', 'evaluators', 'evaluatorView', 'Evaluator of assessor']];
const UC = { promotor: 'Interne begeleider', copromotor: 'Externe begeleider' };
export const FIELDS = ['title1Text', 'title1Lang', 'title2Text', 'title2Lang', 'stageplaats', 'nrOfPages', 'abstract1Text', 'abstract1Lang', 'abstract2Text', 'abstract2Lang'];
/** bijlage and hoofdtekst go to the library, "varia" only to your programme */
export const KINDS = [['hoofdtekstS', 'Hoofdtekst'], ['bijlageS', 'Bijlage'], ['variaS', 'Ander bestand']];
export const MAIN = 'hoofdtekstS', OTHER = 'variaS', MOST = { main: 40 * MB, file: 300 * MB, name: 50, text: 3500 };

const pages = (v) => String(parseInt(v, 10) || '');
const brief = (x) => ({ id: str(x.id), t: str(x.title1Text), course: str(x.courseDescription), prog: str(x.courseOfStudyDescription), unit: str(x.organizationalUnitDescription), y: str(x.academicYear), kul: str(x.instelling) === KUL });
export const all = async () => rows(await get(S, 'thesises')).map(brief);
export async function one(id) {
  const x = ((await get(S, `thesises(${q(id)})?$expand=attachments,${WHO.map((w) => w[1]).join()}`)) || {}).d || {}, b = brief(x), left = parseInt(x.embargo, 10) || 0;
  return {
    ...b, may: yes(x.updateAllowed), upload: yes(x.uploadAllowed), late: yes(x.showinfo), zip: yes(x.zip), stage: str(x.stageplaatsView), embargo: /^(VE|IN)$/.test(str(x.beschikbaarheid)) ? left : 0,
    v: Object.fromEntries(FIELDS.map((k) => [k, k === 'nrOfPages' ? pages(x[k]) : str(x[k])])), raw: Object.fromEntries(Object.entries(x).filter(([k, v]) => k !== '__metadata' && (v === null || typeof v !== 'object'))),
    who: WHO.map(([k, l, , view, t]) => ({ k, t: (!b.kul && UC[k]) || t, view: str(x[view]), l: list(x[l]).map((p) => ({ id: str(p.id), name: [str(p.firstname), str(p.lastname)].filter(Boolean).join(' ') })) })).filter((w) => w.view === 'U' || w.view === 'D' || w.l.length),
    files: list(x.attachments).map((f) => ({ id: str(f.id), name: str(f.fileName), size: Number(f.fileSize) || 0, kind: str(f.attachmentType), date: str(f.date) })),
  };
}
/** what still has to be in it before KU Leuven sees it as handed in: the same five things KU Loket checks */
export function checks(x, v = x.v) {
  const main = x.files.find((f) => f.kind === MAIN), p = x.who.find((w) => w.k === 'promotor');
  return [['titel', 'Titel en taal', !!(v.title1Text.trim() && v.title1Lang)], ['samenvatting', 'Samenvatting en taal', !!(v.abstract1Text.trim() && v.abstract1Lang)], ['samenvatting', 'Aantal pagina’s', Number(v.nrOfPages) > 0], ['begeleiding', p ? p.t : 'Promotor', !!(p && p.l.length)], ['bestanden', 'Hoofdtekst, kleiner dan 40 MB', !!main && main.size < MOST.main]];
}
/** a title needs its language and the other way round */
export const wrong = (v) => Object.fromEntries([['title1', 'titel'], ['title2', 'vertaalde titel'], ['abstract1', 'samenvatting'], ['abstract2', 'vertaalde samenvatting']].flatMap(([k, t]) => { const a = v[k + 'Text'].trim(), b = v[k + 'Lang']; return a && !b ? [[k + 'Lang', 'Kies de taal.']] : b && !a && k.startsWith('title') ? [[k + 'Text', `Vul de ${t} in, of haal de taal weg.`]] : []; }));
export const save = (x, v) => put(S, 'MERGE', `thesises(${q(x.id)})`, { ...x.raw, ...Object.fromEntries(FIELDS.filter((k) => v[k] !== x.v[k]).map((k) => [k, k === 'nrOfPages' ? v[k].padStart(4, '0') : v[k].trim()])) });

/** staff by name. KU Loket looks at the start of the last name and the first name, so a full name is tried both ways round */
export async function people(text) {
  const w = text.trim().split(/\s+/).filter(Boolean); if (!w.length) return [];
  const ask = async (last, first) => rows(await get(FIND, `PersoonSet?$filter=isEmployed eq true and isExternal eq true and lastname eq ${q(last)}${first ? ` and firstname eq ${q(first)}` : ''}`)), l = w.length === 1 ? await ask(w[0]) : (await Promise.all([ask(w.slice(1).join(' '), w[0]), ask(w.slice(0, -1).join(' '), w.at(-1))])).flat();
  return [...new Map(l.map((x) => [str(x.pernr), { id: str(x.pernr), name: [str(x.firstname), str(x.lastname)].filter(Boolean).join(' '), no: str(x.unummer), unit: str(x.org_unit_text) }])).values()].filter((x) => x.id);
}
const setOf = (k) => WHO.find((w) => w[0] === k)[2];
export const add = (id, k, person) => put(S, 'POST', setOf(k), { thesisid: id, id: person });
export const remove = (id, k, person) => put(S, 'DELETE', `${setOf(k)}(id=${q(person)},thesisid=${q(id)})`);

const fileKey = (id, f) => `(id=${q(f.id)},thesisId=${q(id)})`, SITE = `https://webwsp.aps.kuleuven.be/sap/opu/odata/sap/${S}/`;
export const slot = (id) => [S, `thesises(${q(id)})/files`];
export const dropFile = (id, f) => put(S, 'DELETE', 'attachments' + fileKey(id, f));
/** KU Loket only takes letters, digits, - _ and . in the name of a file */
export const clean = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_*([.-])_*/g, '$1').replace(/^_+/, '');
/** why this file may not go up, or '' */
export function refused(x, name, size, kind) {
  if (name.length > MOST.name) return `De naam ${name} is te lang. KU Loket neemt hoogstens ${MOST.name} tekens.`;
  if (x.files.some((f) => f.name.toLowerCase() === name.toLowerCase())) return `Er staat al een bestand met de naam ${name}. Geef het een andere naam.`;
  if (size > MOST.file) return `${name} is groter dan 300 MB.`;
  if (kind !== MAIN) return '';
  if (x.files.some((f) => f.kind === MAIN)) return 'Er staat al een hoofdtekst. Haal die eerst weg.';
  if (!/\.pdf$/i.test(name)) return 'De hoofdtekst moet een pdf zijn.';
  return x.v.abstract1Text.length > 1 ? '' : 'Vul eerst je samenvatting in en bewaar ze.';
}
export const label = (name, type, kind) => `${name}|${type || 'application/octet-stream'}|${kind}`;
export const fileUrl = (id, f) => SITE + 'files' + fileKey(id, f) + '/$value';
/** has KU Loket pack all files together; the answer is the address of the zip */
export async function zip(id) { const r = await put(S, 'POST', 'zipSet', null, { Slug: id }), no = str(r && r.Id); if (!no) throw new NetError('geen zip', { at: 'loket', nl: 'KU Loket maakte geen zip. Probeer het later nog eens.' }); return `${SITE}zipSet(${q(no)})/$value`; }
