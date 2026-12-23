/* Small screens of KU Loket: your bus pass on a MOBIB card, and what the medical examination of students gave. */
import { LOKET } from '../net.js';
import { get, list, rows, str } from './loket.js';

const M = 'ZC_MOBIB_SRV', PATH = { '05': 'Diepenbeek - Hasselt', '06': 'Diepenbeek - Genk', 13: 'Leuven', 14: 'Kortrijk' };
/** state: 0 nothing asked for, 1 handed on to De Lijn, 2 your number is still missing, 3 your school has no bus pass */
export async function mobib() {
  const s = ((await get(M, "StudentSet('0')")) || {}).d || {}, state = str(s.Status), l = state === '2' ? rows(await get(M, 'DossierSet')).filter((x) => str(x.TrajectId)) : [];
  return { state, list: l.map((x) => ({ t: PATH[str(x.TrajectId)] || '', y: +x.Academiejaar || 0, at: str(x.InstellingNaam), no: str(x.Mobibnummer) })) };
}
/** a card of De Lijn starts with these digits; another one has to be registered in a shop of De Lijn first */
export const ofDeLijn = (no) => no.startsWith('629852');
export async function setMobib(no) { await get(M, `RegistreerMobibnummer?Mobibnummer='${no.replace(/\D/g, '')}'`); return mobib(); }

/** the documents of the occupational health service, by kind. KU Loket also writes "there is none" as a document without an address */
export async function medical() {
  return rows(await get('ZL_VGM_STUDENT_SRV', 'types?$expand=documents')).filter((x) => str(x.id)).map((x) => ({ id: str(x.id), t: str(x.description), list: list(x.documents).filter((d) => /^(https:|\/)/.test(str(d.url))).map((d) => ({ t: str(d.text), url: new URL(str(d.url), LOKET).href })) }));
}
