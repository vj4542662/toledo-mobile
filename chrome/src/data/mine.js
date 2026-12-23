/* What KU Loket keeps about you: enrolments, contact details, privacy, money and the link of your timetable.
   A change reads the newest version first, changes only what you changed, and looks afterwards whether it is really there. */
import { NetError } from '../net.js';
import { day, get, list, nice, put, rows, str, yes } from './loket.js';

export const soft = (p) => p.then(rows, (e) => { if (e.auth) throw e; return []; });
const quote = (v) => str(v).replace(/'/g, "''"), q = (v) => `'${encodeURIComponent(quote(v))}'`;
/** the question part of an address: everything in it has to fit */
export const where = (o) => '$filter=' + encodeURIComponent(Object.entries(o).map(([k, v]) => `${k} eq '${quote(v)}'`).join(' and '));
const one = (v) => (v && v.d) || {}, amount = (v) => Number(str(v).replace(',', '.')) || 0;
/** a thing of KU Loket as it wants it back: without the addresses of what hangs under it */
export const bare = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k !== '__metadata' && !(v && typeof v === 'object' && (v.__deferred || Array.isArray(v.results)))).map(([k, v]) => [k, v && typeof v === 'object' ? bare(v) : v]));
/** a text that is empty once the tags are gone counts as no text */
const html = (v) => (str(v).replace(/<[^>]+>|&nbsp;/g, '').trim() ? str(v).replace(/^(\s*<br\s*\/?>)+/i, '') : '');
const lost = (what) => new NetError('niet overgenomen', { at: 'loket', nl: `KU Loket heeft ${what} niet overgenomen. Kijk na wat er nu staat en probeer opnieuw.` });
const inst = (r) => ({ id: str(r.institution), y: str(r.academicYear), t: str(r.institutionDescription || r.instellingOms) || 'KU Leuven' });
/** KU Leuven, and another school of the association when you are enrolled there too */
async function schools(svc) { const seen = new Set(), l = rows(await get(svc, 'InstitutionSet')).map(inst).filter((x) => x.id && !seen.has(x.id) && seen.add(x.id)); return l.slice(0, 4); }

/* ---- enrolments */
export async function enrolments() {
  const S = 'ZC_MI_LOOPBAAN_SRV', [years, text] = await Promise.all([get(S, 'AcademicYearSet?$expand=toProgramSet/toOptionSet').then(rows), soft(get(S, 'TekstSet'))]);
  return { intro: html((text.find((t) => /INTRO/i.test(str(t.textId))) || {}).text || (text.find((t) => /INTRO/i.test(str(t.textId))) || {}).longText), years: years.map((y) => ({ y: str(y.academicYear), t: str(y.description) || str(y.academicYear), list: list(y.toProgramSet).map((p) => ({ id: str(p.programId), t: str(p.programDescription), at: str(p.institutionDescription), with: str(p.combinationDescription), from: day(p.dateFrom), to: day(p.dateTo), opts: list(p.toOptionSet).map((o) => str(o.optionText)).filter(Boolean) })) })).filter((y) => y.list.length).sort((a, b) => b.y.localeCompare(a.y)) };
}

/* ---- privacy: what KU Leuven may pass on. X is yes, - is no, empty is not answered yet */
const PRIV = 'ZC_INSCH_STUDENT_SRV';
/** [its block at KU Loket, the field, its text, a short name] */
const ASK = [['621', 'stud_restaurant', 'ALMA', 'Aankopen in de Alma'], ['622', 'alumni', 'ALUMNI', 'Alumniwerking'], ['623', 'second_educ', 'SECUNDAIR', 'Je middelbare school'], ['624', 'stud_assoc', 'STUDENTENKRING', 'Je studentenkring'], ['625', 'stud_assoc_welc', 'STUDENTENKRING ONTHAAL', 'Onthaal door je studentenkring'], ['626', 'stud_assoc_photo', 'STUDENTENKRING FOTOBOEK', 'Fotoboek van je studentenkring'], ['627', 'employment', 'TEWERKSTEL', 'Tewerkstelling'], ['628', 'vacancy', 'VACATURE', 'Vacatures'], ['629', 'search_engine', 'ZOEKROBOT', 'Zoekmachines']];
/** KU Loket asks the same twice: any day of the year (STU) and again when you enrol for the next year (HIN) */
const privKey = (id, how) => `PrivacySet(username='${how === 'HIN' ? 1 : 0}',institution=${q(id)},toepassing='${how}')`;
export async function privacyOf(s, how = 'STU') {
  const [texts, blocks, now] = await Promise.all([soft(get(PRIV, 'LongTextSet?' + where({ academicYear: s.y, institution: s.id, rubriek: 'PRIVACY', toepassing: how }))), get(PRIV, 'BlockSet?' + where({ acjaar: s.y, instelling: s.id, applicationCode: how === 'HIN' ? '1' : '0', toepassing: how, ...(how === 'HIN' ? { sectie: '006' } : {}) })).then(rows), get(PRIV, privKey(s.id, how)).then(one)]);
  const text = (k) => { const v = html((texts.find((t) => str(t.type) === k) || {}).longText); return /^\W*privacy vraag/i.test(v.replace(/<[^>]+>/g, '').trim()) ? '' : v; };
  return { at: s, intro: text('PRIVACYTEKST'), list: ASK.filter(([b]) => blocks.some((x) => str(x.blok) === '062' && str(x.subblok) === b)).map(([, k, t, name]) => ({ k, t: name, text: text(t), v: /^[X-]$/.test(str(now[k])) ? str(now[k]) : '' })) };
}
export const privacy = async () => Promise.all((await schools(PRIV)).map((s) => privacyOf(s)));
/** v = { field: 'X' or '-' } */
export async function savePrivacy(at, v, how = 'STU') {
  const k = privKey(at.id, how), now = bare(one(await get(PRIV, k)));
  await put(PRIV, 'MERGE', k, { ...now, ...v, institution: at.id, academicYear: how === 'HIN' ? at.y : str(now.academicYear) || at.y, username: str(now.username) || '0' });
  const then = one(await get(PRIV, k)); if (Object.entries(v).some(([k, x]) => str(then[k]) !== x)) throw lost('je keuze');
}

/* ---- your timetable in another calendar */
const FEED = 'ZC_EP_ICAL_SRV';
export async function feed() { const r = rows(await get(FEED, 'StudentSet'))[0] || {}, u = str(r.Schedulelink); return { id: str(r.Studentid), url: /^(https|webcal):\/\//i.test(u) ? u.replace(/^webcal:/i, 'https:') : '' }; }
/** makes the link, or a new one; the old one stops working */
export async function newFeed(id) { await put(FEED, 'MERGE', `StudentSet(${q(id)})`, { Studentid: id }); return feed(); }

/* ---- money */
const FIN = 'ZC_MY_FIN_SRV', BAD = { '01': 'Je kreeg een herinnering.', '02': 'Je kreeg een laatste herinnering.', '03': 'Je account is geblokkeerd voor de faciliteiten van KU Leuven, omdat er nog iets te betalen is.', '04': 'Je account wordt geblokkeerd voor de faciliteiten van KU Leuven als je niet betaalt.' };
const owed = (code, from) => { const c = str(code).padStart(2, '0'); return BAD[c] ? { code: c, t: BAD[c], from: day(from) } : null; };
/** what a saldo says: more than nothing is still to pay, less is what you get back. UitstelTot is the day a cost has to be paid by */
export async function money() {
  const s = one(await get(FIN, "StudentSet('0')?$expand=toSaldo/toJaarSaldo,toSaldo/toVerrichtingen")), sal = list(s.toSaldo);
  return { id: str(s.Id), acc: str(s.ReknrIns), acc2: yes(s.ToonReknrOnk) ? str(s.ReknrOnk) : null, mail: str(s.EmailadresRekopvolger), who: str(s.RelatieRekopvolger), bad: owed(s.Wanbetalerstatus),
    at: sal.map((x) => ({ id: str(x.InstellingId), t: str(x.InstellingOms), left: amount(x.SaldoBedrag), to: str(x.ReknrBegunstigde), ref: str(x.GestructureerdeMededeling),
      years: list(x.toJaarSaldo).map((y) => ({ y: str(y.Academiejaar), t: str(y.AcademiejaarOms) || str(y.Academiejaar), at: str(y.InstellingId), sid: str(y.StudentId), sum: amount(y.BedragAangerekend), left: amount(y.Saldo), ref: str(y.GestructureerdeMededeling), to: str(y.ReknrBegunstigde), cat: str(y.BijdragecategorieOms), catState: str(y.BijdragecategorieStatusOms), bad: owed(y.Wanbetalerstatus, y.Accountgeblokkeerdvanaf || y.Wanbetalervanaf), third: yes(y.DerdeBetaler), canThird: yes(y.DerdeBetalerTypes) })).sort((a, b) => b.y.localeCompare(a.y)),
      moves: list(x.toVerrichtingen).map((v) => ({ t: str(v.SoortOms), on: day(v.OntvangenOp) || day(v.OvergeschrevenOp), sum: amount(v.Bedrag) })).sort((a, b) => b.on - a.on) })) };
}
/** what a year is made of */
export async function moneyYear(y) {
  const r = one(await get(FIN, `JaarSaldoSet(InstellingId=${q(y.at)},StudentId=${q(y.sid)},Academiejaar=${q(y.y)})?$expand=toKostengroepen/toKosten,toModules,toProgrammas,toDerdeBetalerRegs`));
  return { costs: list(r.toKostengroepen).map((g) => { const k = list(g.toKosten); return { t: str(g.Omschrijving), sum: amount(g.Kost), left: k.reduce((a, x) => a + amount(x.BedragOpenstaand), 0), state: [...new Set(k.map((x) => str(x.Status)).filter(Boolean))].join(', '), until: Math.max(0, ...k.map((x) => day(x.UitstelTot))) }; }),
    progs: list(r.toProgrammas).map((p) => str(p.Omschrijving)).filter(Boolean), list: list(r.toModules).map((m) => ({ code: str(m.Code), t: str(m.Naam), sp: amount(m.Cmsmcptemp), paid: amount(m.Cmcrhrs), pct: str(m.Aanrekeningspercentage) })), third: list(r.toDerdeBetalerRegs).length };
}
/** v = { acc, acc2, mail, who }, only what changed */
export async function saveMoney(id, v) {
  const F = { acc: 'ReknrIns', acc2: 'ReknrOnk', mail: 'EmailadresRekopvolger', who: 'RelatieRekopvolger' }, tidy = (k, x) => (/^acc/.test(k) ? str(x).replace(/\s/g, '').toUpperCase() : str(x));
  await put(FIN, 'MERGE', `StudentSet(${q(id)})`, Object.fromEntries(Object.entries(v).map(([k, x]) => [F[k], tidy(k, x)])));
  const now = await money(); if (Object.entries(v).some(([k, x]) => tidy(k, now[k]) !== tidy(k, x))) throw lost('je gegevens'); return now;
}
/** an account number is right when the whole of it, turned into digits, leaves 1 after dividing by 97 */
export function iban(v) {
  const s = str(v).replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(s) || (s.startsWith('BE') && s.length !== 16) || (s.startsWith('NL') && s.length !== 18)) return false;
  let r = 0; for (const c of s.slice(4) + s.slice(0, 4)) { const n = parseInt(c, 36); r = (r * (n > 9 ? 100 : 10) + n) % 97; } return r === 1;
}
export const groups = (v) => str(v).replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');

/* ---- contact details */
const ADR = 'ZC_MI_ADRES_SRV', FIND = 'ZA_ADDRESS_SRV', meKey = (id, how) => `PersonalInfoSet(toepassing='${how}',instelling=${q(id)})`;
const place = (a) => ({ land: str((a || {}).country), landName: str((a || {}).country_txt), zip: str((a || {}).postalCode), city: str((a || {}).city), state: str((a || {}).state), street: [str((a || {}).street1), str((a || {}).street2), str((a || {}).street3)].filter(Boolean).join(', '), nr: str((a || {}).houseNumber), box: str((a || {}).box), tel: str((a || {}).telephone) });
/** our names for the fields, and theirs */
const FIELDS = { call: 'callName', own: 'privateEmail', gsm: 'gsm', mail: 'commEmail', lang: 'communicationLanguage', corr: 'corrAddress', iceFirst: 'icePersFrstName', iceLast: 'icePersLastName', iceTel: 'icePersTelephone', iceMail: 'icePersEmail', iceWho: 'icePersRelation' };
const PLACES = { now: 'currentAddress', work: 'workAddress', abroad: 'foreignAddress' };
const form = (r) => ({ ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, str(r[f])])), ...Object.fromEntries(Object.entries(PLACES).map(([k, f]) => [k, place(r[f])])) });
/** when you enrol again KU Loket also asks whether you live in a student room: [our word, its field, the answer] */
export const KOT = [['nee', 'opKotNee', 'Nee'], ['ja', 'opKotJa', 'Ja, en ik heb al een adres'], ['zoek', 'opKotJaMaar', 'Ja, maar ik heb nog geen adres'], ['weet', 'opKotMisschien', 'Ik weet het nog niet']];
export async function details(at, how = 'STU') {
  const [all, mails] = await Promise.all([at ? [at] : schools(ADR), soft(get(ADR, 'CorrEmailAddressSet'))]);
  return Promise.all(all.map(async (s) => {
    const [r, blocks, texts] = await Promise.all([get(ADR, meKey(s.id, how)).then(one), soft(get(ADR, 'BlockSet?' + where(how === 'HIN' ? { instelling: s.id, sectie: '002', toepassing: how } : { acjaar: s.y, instelling: s.id, toepassing: how }))), soft(get(ADR, 'LongTextSet?' + where({ academicYear: s.y, institution: s.id, toepassing: how })))]);
    const has = (b, k) => blocks.some((x) => str(x.blok) === b && (!k || str(x.subblok) === k)), text = (k) => html((texts.find((t) => str(t.longTextId) === k) || {}).longText);
    return { at: s, form: form(r), home: place(r.permanentAddress), mails: [...new Set([...mails.map((m) => str(m.email)), str(r.commEmail)])].filter(Boolean),
      me: { name: [str(r.firstName), str(r.name)].filter(Boolean).join(' '), born: day(r.birthDate) || oldDay(r.birthDate), place: [str(r.birthPlace), str(r.birthCountry)].filter(Boolean).join(', '), nation: str(r.nationality), nr: str(r.ssn), school: str(r.primEmail) },
      show: { call: has('004', '001'), own: has('004', '002'), home: has('005'), now: has('006'), ice: has('007'), work: has('009'), abroad: has('010'), kot: has('011'), face: has('014') }, kot: (KOT.find(([, f]) => yes(r[f])) || [''])[0],
      text: { intro: text('INTRO'), now: text('NIET OP KOT'), abroad: text('BUITENLANDS ADRES'), work: text('DIENSTADRES'), corr: text('CORRESPONDENTIEADRES'), home: text('DOMICILIEADRES'), kot: text('VRAAG KOT'), room: text('WEL OP KOT') } };
  }));
}
/** a birthday is before 2000 for some of us */
const oldDay = (v) => { const m = /\/Date\((-?\d+)/.exec(str(v)); if (!m) return 0; const u = new Date(Number(m[1])); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime(); };
/** v = what changed, with our names; an address goes whole. KU Loket wants everything back, so what you did not touch is what it has now */
export async function saveDetails(at, v, how = 'STU') {
  const now = bare(one(await get(ADR, meKey(at.id, how)))), o = { ...now, toepassing: how, instelling: at.id };
  Object.entries(v).forEach(([k, x]) => {
    if (FIELDS[k]) { o[FIELDS[k]] = str(x); return; }
    if (k === 'kot') { KOT.forEach(([w, f]) => { o[f] = w === x; }); return; } if (k === 'seen') { o.confirmed = true; return; }
    const was = now[PLACES[k]] || {}, same = place(was).street === x.street;
    o[PLACES[k]] = { ...was, country: x.land, country_txt: x.landName, postalCode: x.zip, city: x.city, state: x.state, ...(same ? {} : { street1: x.street, street2: '', street3: '' }), houseNumber: x.nr, box: x.box, telephone: x.tel };
  });
  await put(ADR, 'MERGE', meKey(at.id, how), o);
  const then = form(one(await get(ADR, meKey(at.id, how)))), eq = (a, b) => str(a).toLowerCase() === str(b).toLowerCase();
  if (Object.entries(v).some(([k, x]) => (FIELDS[k] ? !eq(then[k], x) : !PLACES[k] ? false : !eq(then[k].zip, x.zip) || !eq(then[k].street, x.street) || !eq(then[k].nr, x.nr)))) throw lost('je gegevens');
}
/* ---- addresses to choose from: a Belgian address comes from KU Loket's own list of towns and streets */
export async function countries() { const l = rows(await get(FIND, 'CountrySet')).map((c) => ({ id: str(c.countryCode), t: str(c.countryName) })).filter((c) => c.id && c.t), top = ['BE', 'NL', 'FR', 'DE', 'LU']; return l.sort((a, b) => (top.indexOf(a.id) + 1 || 9) - (top.indexOf(b.id) + 1 || 9) || a.t.localeCompare(b.t, 'nl')); }
export const towns = async (text) => { const seen = new Set(); return rows(await get(FIND, `CitySet?$top=12&${where({ country: 'BE', search: text })}`)).map((c) => ({ zip: str(c.postalCode), city: nice(str(c.submunicipality) || str(c.municipality)), of: nice(c.municipality), state: str(c.region) })).filter((c) => c.zip && !seen.has(c.zip + c.city) && seen.add(c.zip + c.city)); };
export const streets = async (zip, text) => [...new Set(rows(await get(FIND, `StreetSet?$top=12&${where({ countryCode: 'BE', postalCode: zip, name: text })}`)).map((s) => str(s.name)).filter(Boolean))];
export const states = async (land) => rows(await get(FIND, `StateSet?${where({ countryCode: land })}`)).map((s) => ({ id: str(s.region), t: str(s.regionName) })).filter((s) => s.id);
