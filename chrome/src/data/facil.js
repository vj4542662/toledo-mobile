/* Exam facilities at KU Loket: asking for extra time and the like, for each exam you want it for. */
import { get, put, rows, str, yes } from './loket.js';

const S = 'ZC_FAC_INZ_SRV', args = (o) => Object.entries(o).map(([k, v]) => `${k}='${encodeURIComponent(v)}'`);
const ask = async (name, o) => rows(await get(S, `${name}?${args(o).join('&')}`)), who = (s) => ({ stobjid: s.st, scobjid: s.sc, acjaar: s.y });
/** KU Leuven has three exam periods; a few studies only have a first and a second chance */
const periods = (reg) => (reg ? [['005', 'Januari'], ['006', 'Juni'], ['007', 'September']] : [['006', 'Eerste examenkans'], ['007', 'Tweede examenkans']]);

export async function studies() {
  return rows(await get(S, 'RegistratieSet')).map((x) => ({
    id: `${str(x.Stobjid)}-${str(x.Scobjid)}`, st: str(x.Stobjid), sc: str(x.Scobjid), y: str(x.Acjaar), org: str(x.Oobjid), t: str(x.Scomschrijving), at: str(x.Oomschrijving),
    has: yes(x.Heeftgeattfaciliteiten), extra: yes(x.Bs9998), periods: periods(str(x.Examenverwerkingstype) === 'R'), none: str(x.Infotext), first: str(x.ExtraTekst), other: str(x.AndereTekst), tests: str(x.TussentijdsEvalMomentInfo),
  }));
}
/** 9998 = a test or paper you added yourself, 9999 = KU Loket's "Andere"; both have no moment in your exam schedule */
const own = (x) => /^999[89]$/.test(str(x.Bsoort));
const moment = (x) => ({ t: str(x.Smomschrijving) || 'Geen specifiek vak', kind: str(x.Bsoortoms), when: str(x.Bsoort) === '9999' ? '' : str(x.Examenmomentoms), none: !own(x) && !str(x.Examenmomentoms), room: str(x.Lokaalnaam), url: /^https?:/.test(str(x.Locatieurl)) ? str(x.Locatieurl) : '', say: str(x.Opmerking) });
/** what you asked for already, in every period */
export async function asked(s) {
  return rows(await get(S, `RegistratieSet(${args({ Stobjid: s.st, Acjaar: s.y, Scobjid: s.sc })})/toFaciliteitInzetAanvraag`)).map((x) => ({ id: str(x.Id), per: str(x.Perid), code: str(x.Smcode), fac: str(x.Faciliteitoms) || 'Faciliteit', st: str(x.Statusoms), open: str(x.Status) === 'ID', ...moment(x) }));
}
/** the facilities you have a certificate for */
export const facilities = async (s, per) => (await ask('GeattesteerdeFaciliteiten', { ...who(s), perid: per })).map((x) => ({ id: str(x.Id), t: str(x.Omschrijving), say: str(x.Opmerking), limit: str(x.FacultInperking) }));
/** the exams you can still ask this facility for, and those for which your faculty cannot arrange it */
export async function moments(s, per, fac) {
  const q = { ...who(s), perid: per, faciliteit: fac }, [a, b] = await Promise.all([ask('InzetbareMomenten', q), ask('NietInzetbareMomenten', q).catch(() => [])]);
  const row = (x) => ({ key: [x.Bsoort, x.Smobjid, x.Oobjid].map(str).join('-'), sm: str(x.Smobjid), org: str(x.Oobjid), sort: str(x.Bsoort), must: own(x), ok: str(x.FacultInzetbaar) === 'X', fac: str(x.FacultTekst), ...moment(x) });
  return { yes: a.map(row).sort((p, q1) => p.t.localeCompare(q1.t, 'nl')), no: b.map(row) };
}
/** the courses for which you can add a test, a paper or something else that is not in your exam schedule */
export const courses = async (s, per, fac) => (await ask('InzetbareBoekingen', { ...who(s), perid: per, faciliteit: fac })).map((x) => ({ sm: str(x.SmObjid), t: str(x.SmOmschrijving), code: str(x.SmCode), fac: str(x.FaculteitOms) }));
/** asks for a facility for one or more exams, one by one: { n: how many went well, err: why it stopped } */
export async function apply(s, per, fac, list) {
  let n = 0;
  for (const x of list) {
    try {
      await put(S, 'POST', 'FaciliteitInzetAanvraagSet', { Oobjid: x.org || s.org, Stobjid: s.st, Scobjid: s.sc, Acjaar: s.y, Perid: per, Faciliteit: fac, Smobjid: x.sm, Bsoort: x.sort, Opmerking: x.say || '', ...(x.day ? { Evaluatiemoment: x.day + 'T00:00:00' } : {}) }); n++;
    } catch (err) { return { n, err }; }
  }
  return { n };
}
export const cancel = (id) => ask('AnnuleerFaciliteitInzetAanvraag', { id });
