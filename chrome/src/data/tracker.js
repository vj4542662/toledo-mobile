/* StudyTracker: how long you worked on a course, per week and per kind of work. A course that you switched off is "Uitstappen". */
import { addDays, fromYmd, ymd } from '../ui/util.js';
import { get, list, put, rows, str } from './loket.js';

const S = 'ZC_TIJDSCHRIJVEN_SRV', bare = (d) => d.replace(/-/g, ''), last = (mon) => ymd(addDays(fromYmd(mon), 6));
/** "1:30", "-00:15" or minutes, as minutes */
export const mins = (v) => { const m = /^(-?)(\d+):(\d+)/.exec(str(v)); return m ? (m[1] ? -1 : 1) * (+m[2] * 60 + +m[3]) : parseInt(str(v), 10) || 0; };
const hhmm = (n) => `${n < 0 ? '-' : ''}${String(Math.floor(Math.abs(n) / 60)).padStart(2, '0')}:${String(Math.abs(n) % 60).padStart(2, '0')}`;
const course = (x) => ({ id: str(x.OpoObjid), t: str(x.OpoTekst), code: str(x.OpoShort), on: !str(x.Uitstappen) && !str(x.Dereg), gone: !!str(x.Dereg) });
/** your courses, and the length of one step that you chose */
export async function courses() {
  const [l, me] = await Promise.all([get(S, 'BoekingSet').then(rows), get(S, 'StudentSet').then(rows)]);
  return { step: mins((me[0] || {}).interval) || 30, list: l.map(course).filter((x) => x.id && !x.gone).sort((a, b) => a.t.localeCompare(b.t)) };
}
/** one week, mon = the monday as yyyy-mm-dd */
export async function week(mon) {
  const l = rows(await get(S, 'BoekingSet?$expand=NPBoeking2Categorie', { begda: bare(mon), endda: bare(last(mon)) }));
  return l.map((x) => { const k = list(x.NPBoeking2Categorie); return { ...course(x), done: k.some((c) => str(c.Compleet) === 'X'), a: str((k[0] || {}).Begda), b: str((k[0] || {}).Endda), kinds: k.map((c) => ({ id: str(c.CategorieID), t: str(c.CategorieTekst), min: mins(c.Tijd), a: str(c.Begda), b: str(c.Endda) })) }; }).filter((x) => x.id && x.on && x.kinds.length);
}
/** n minutes more, or less when n is below zero */
export const add = (c, k, n) => put(S, 'POST', 'CategorieSet', { OpoObjid: c.id, Begda: k.a, Endda: k.b, CategorieID: k.id, Tijd: hhmm(n) });
export const done = (c, on) => put(S, 'POST', 'CategorieSet', { OpoObjid: c.id, Begda: c.a, Endda: c.b, Compleet: on ? 'X' : '' });
export const weekDone = (mon, on) => put(S, 'POST', 'CategorieSet', { OpoObjid: '', Begda: bare(mon), Endda: bare(last(mon)), CategorieID: '', Tijd: '', Compleet: on ? 'X' : '' }, { week: 'X' });
export const follow = (id, on) => put(S, 'POST', 'BoekingSet', { OpoObjid: id, Uitstappen: on ? '' : 'X' });
export const setStep = (n) => put(S, 'POST', 'StudentSet', { st_aanlognr: '', interval: hhmm(n) });
