/* Invented answers of KU Loket for the screens about yourself and about applying for something, in the shapes the real ones have. The demo, the
   tests and the pretend Toledo all use this one. It keeps what you change until the page is gone, and wants the same key as the real one. */
import { fromYmd } from '../ui/util.js';
import * as apply from './pretend-apply.js';
import * as stuvo from './pretend-stuvo.js';
import * as again from './pretend-reenrol.js';
import * as rest from './pretend-rest.js';
import * as rooms from './pretend-rooms.js';
import * as small from './pretend-small.js';

const KEY = 'pretend', ok = (d, status = 200) => ({ status, body: { d } }), many = (results) => ok({ results }), none = { status: 204, html: '' };
const bad = (status, value) => ({ status, body: { error: { code: 'ZC/001', message: { lang: 'nl', value } } } });
/** asked while you enrol again */
const HIN = (p) => /'HIN'/.test(p);
const KOTS = ({ opKotJa, opKotNee, opKotJaMaar, opKotMisschien }) => ({ opKotJa, opKotNee, opKotJaMaar, opKotMisschien });
const sapDay = (s) => { const d = new Date(fromYmd(s)); return `/Date(${Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())})/`; };
const meta = (x) => ({ __metadata: { uri: 'https://x/', type: 'X' }, ...x }), later = { __deferred: { uri: 'https://x/' } };
const adr = (o = {}) => meta({ street1: '', street2: '', street3: '', houseNumber: '', box: '', postalCode: '', city: '', country: '', country_txt: '', isCorrespondence: false, state: '', telephone: '', ...o });
const AT = '50000050', YR = '2026';

const fresh = () => ({
  person: meta({ permanentAddress: adr({ street1: 'Voorbeeldstraat', houseNumber: '12', postalCode: '9000', city: 'Gent', country: 'BE', country_txt: 'België', state: '08' }), currentAddress: adr({ street1: 'Naamsestraat', houseNumber: '48', box: '0201', postalCode: '3000', city: 'Leuven', country: 'BE', country_txt: 'België', state: '02' }), foreignAddress: adr(), workAddress: adr(),
    toepassing: '', instelling: '', confirmed: false, name: 'Vermeulen', firstName: 'Lotte', callName: 'Lotte', nationality: 'Belgische', sex: 'Vrouw', ssn: '00000000000', birthDate: sapDay('2006-03-14'), birthPlace: 'Gent', birthCountry: 'België', corrAddress: 'A002', icePersFrstName: 'An', icePersLastName: 'Peeters', icePersEmail: 'an.peeters@voorbeeld.be', icePersTelephone: '0470 00 00 01', icePersRelation: 'Mama',
    primEmail: '', privateEmail: 'lotte@voorbeeld.be', commEmail: 'lotte.vermeulen@student.kuleuven.be', gsm: '0470 00 00 02', opKotJa: true, opKotNee: false, opKotJaMaar: false, opKotMisschien: false, communicationLanguage: 'N' }),
  priv: meta({ username: '0', institution: AT, academicYear: YR, toepassing: 'STU', stud_restaurant: 'X', alumni: '', second_educ: '-', stud_assoc: '', stud_assoc_welc: 'X', stud_assoc_photo: '', employment: '', vacancy: '', search_engine: '' }),
  feed: meta({ Studentid: '00000001', Scheduleid: 'A1', Schedulelink: 'https://webwsp.aps.kuleuven.be/voorbeeld/uurrooster-a1.ics' }),
  fin: { EmailadresRekopvolger: 'an.peeters@voorbeeld.be', Wanbetalerstatus: '0', HoofdingOverzicht: '', ReknrIns: 'BE68539007547034', ToonReknrOnk: true, Id: '00000001', ReknrOnk: '', RelatieRekopvolger: 'Mama', Bijdragecategorie: '' },
});
let D = fresh();
export const reset = () => { D = fresh(); small.reset(); apply.reset(); stuvo.reset(); rest.reset(); again.reset(); };
export const now = () => D;

const PRIVACY = { PRIVACYTEKST: 'Je gegevens, foto en studieresultaten komen in het studentenbestand van de universiteit. Je kan ze inkijken en laten verbeteren. Hieronder kies je wat KU Leuven nog meer mag doen.', ALMA: 'Ben je akkoord dat KU Leuven jouw aankoopgegevens in het studentenrestaurant koppelt aan jouw studentengegevens voor het maken van anonieme beleidsrapporten?', SECUNDAIR: 'Ben je akkoord dat KU Leuven jouw studieresultaten doorgeeft aan jouw school secundair onderwijs?', 'STUDENTENKRING ONTHAAL': 'Ben je akkoord dat KU Leuven jouw contactgegevens doorgeeft aan de studentenkring van jouw opleiding met het oog op de organisatie van onthaalactiviteiten?', 'STUDENTENKRING FOTOBOEK': 'Ben je akkoord dat KU Leuven jouw foto samen met je contactgegevens doorgeeft aan de studentenkring van jouw opleiding met het oog op de aanmaak van een fotoboek?', ALUMNI: 'Privacy vraag - alumni' };
const TOWNS = [['3000', 'Leuven', 'Leuven', '02'], ['3001', 'Heverlee', 'Leuven', '02'], ['3010', 'Kessel-Lo', 'Leuven', '02'], ['3012', 'Wilsele', 'Leuven', '02'], ['9000', 'Gent', 'Gent', '08'], ['1000', 'Brussel', 'Brussel', '11'], ['2000', 'Antwerpen', 'Antwerpen', '01'], ['8500', 'Kortrijk', 'Kortrijk', '07']], STREETS = ['Naamsestraat', 'Naamsevest', 'Bondgenotenlaan', 'Tiensestraat', 'Diestsestraat', 'Vaartstraat', 'Brusselsestraat'];
const year = (y, sum, left, cat) => ({ DerdeBetalerTypes: y === '2026', AcademiejaarOms: `${y}-${+y + 1}`, Academiejaar: y, InstellingId: AT, StudentId: '00000001', InstellingOms: 'KU Leuven', BedragAangerekend: sum, Saldo: left, GestructureerdeMededeling: '+++000/0000/00097+++', ReknrBegunstigde: 'BE68 5390 0754 7034', BijdragecategorieOms: cat, BijdragecategorieStatusOms: cat ? 'Toegekend' : '', DerdeBetaler: false, Wanbetalerstatus: '', Accountgeblokkeerdvanaf: null, Wanbetalervanaf: null, toModules: later, toDerdeBetalerRegs: later, toProgrammas: later, toKostengroepen: later });
const prog = (programId, programDescription, from, to, opts) => ({ programId, programDescription, institutionDescription: 'KU Leuven', combinationDescription: 'TC101 BA HW', dateFrom: sapDay(from), dateTo: sapDay(to), toOptionSet: { results: opts.map((optionText) => ({ optionCategory: 'M', optionText })) } });

const GET = {
  ZL_RE_LOK_BEZ_SRV: rooms.GET, ...small.GET, ...apply.GET, ...stuvo.GET, ...rest.GET, ...again.GET,
  ZC_MI_LOOPBAAN_SRV: {
    TekstSet: () => many([{ textId: 'INTRO', text: '<br><strong>Hier zie je een overzicht van je huidige en eventuele toekomstige inschrijving(en) aan de Associatie KU Leuven.</strong>' }]),
    AcademicYearSet: () => many([{ academicYear: '2026', description: 'Academiejaar 2026 - 2027', toProgramSet: { results: [prog('51016899', 'Bachelor in de handelswetenschappen (Brussel)', '2026-09-21', '2027-09-19', ['Afstudeerrichting: Marketing'])] } }]),
  },
  ZC_INSCH_STUDENT_SRV: {
    InstitutionSet: () => many([{ institution: AT, academicYear: YR, institutionDescription: 'KU Leuven' }]),
    LongTextSet: () => many(Object.entries(PRIVACY).map(([type, t]) => ({ rubriek: 'PRIVACY', type, longText: '<br>' + t }))),
    BlockSet: () => many([['061', '000'], ['062', '621'], ['062', '623'], ['062', '625'], ['062', '626']].map(([blok, subblok]) => ({ sectie: '006', blok, subblok }))),
    PrivacySet: (p) => ok(HIN(p) ? again.now().priv : D.priv),
  },
  ZC_EP_ICAL_SRV: { StudentSet: () => many([D.feed]) },
  ZC_MY_FIN_SRV: {
    StudentSet: () => ok(meta({ ...D.fin, toSaldo: { results: [{ InstellingId: AT, StudentId: '00000001', InstellingOms: 'KU Leuven', SaldoBedrag: '412.30', ReknrBegunstigde: 'BE68 5390 0754 7034', GestructureerdeMededeling: '+++000/0000/00097+++', BedragOpenstaandDb: '412.30', toJaarSaldo: { results: [year('2026', '1181.4000', '412.3000', ''), year('2025', '288.7000', '0.0000', 'Bijna-beurstarief')] },
      toVerrichtingen: { results: [{ SoortOms: 'Betaling', OntvangenOp: sapDay('2026-09-24'), OvergeschrevenOp: null, Bedrag: '769.10' }, { SoortOms: 'Betaling', OntvangenOp: sapDay('2025-10-02'), OvergeschrevenOp: null, Bedrag: '288.70' }] } }] } })),
    JaarSaldoSet: (p) => ok(meta({ toKostengroepen: { results: [{ Omschrijving: 'Studiegelden', Kost: /'2025'/.test(p) ? '288.70' : '1141.40', KostValuta: 'EUR', toKosten: { results: [{ Status: /'2025'/.test(p) ? 'Betaald' : 'Openstaand', BedragOpenstaand: /'2025'/.test(p) ? '0' : '412.30', UitstelTot: null }] } }, ...(/'2025'/.test(p) ? [] : [{ Omschrijving: 'Sportkaart', Kost: '40.00', KostValuta: 'EUR', toKosten: { results: [{ Status: 'Betaald', BedragOpenstaand: '0', UitstelTot: null }] } }])] },
      toModules: { results: [['HAW21A', 'Marketing', '8'], ['HAW27G', 'Statistiek voor bedrijfskundigen', '6']].map(([Code, Naam, n]) => ({ Code, Naam, Cmcrhrs: n, Cmsmcptemp: n, Aanrekeningspercentage: '100' })) }, toProgrammas: { results: [{ Omschrijving: 'Bachelor in de handelswetenschappen (Brussel)' }] }, toDerdeBetalerRegs: { results: [] } })),
  },
  ZC_MI_ADRES_SRV: {
    InstitutionSet: () => many([{ institution: AT, academicYear: YR }]),
    PersonalInfoSet: (p) => ok(HIN(p) ? { ...D.person, ...again.now().kot, confirmed: again.now().seen } : D.person), CorrEmailAddressSet: () => many([{ seqnr: '1', email: 'lotte.vermeulen@student.kuleuven.be' }, { seqnr: '2', email: 'lotte@voorbeeld.be' }]),
    BlockSet: () => many([['004', '001'], ['004', '002'], ...['005', '006', '007', '009', '010', '011', '014'].map((b) => [b, '000'])].map(([blok, subblok]) => ({ sectie: '002', blok, subblok }))),
    LongTextSet: () => many([['INTRO', 'Kijk je gegevens grondig na en pas aan waar nodig. Is je Belgisch domicilieadres niet meer correct, stuur dan een uitprint van je ID-kaartgegevens naar de dienst Inschrijvingen.'], ['NIET OP KOT', 'Verblijf je op een andere plaats dan op je domicilieadres, vul dan hier je verblijfsadres in.'], ['BUITENLANDS ADRES', 'Verblijf je in het buitenland? Vul dan hier je verblijfsadres in.'], ['CORRESPONDENTIEADRES', 'Hier kan je aanduiden op welk adres je jouw correspondentie wil ontvangen.'], ['VRAAG KOT', 'KU Leuven geeft dit door aan de stad, zodat die weet hoeveel studenten er op kot zitten.'], ['DIENSTADRES', 'Geef hier je dienstadres in.']].map(([longTextId, t]) => ({ longTextId, longText: '<br>' + t }))),
  },
  ZA_ADDRESS_SRV: {
    CountrySet: () => many([['AF', 'Afghanistan'], ['BE', 'België'], ['DE', 'Duitsland'], ['FR', 'Frankrijk'], ['NL', 'Nederland'], ['ES', 'Spanje'], ['US', 'Verenigde Staten']].map(([countryCode, countryName]) => ({ countryCode, countryName }))),
    CitySet: (p) => { const s = (/search eq '([^']*)'/.exec(p) || [])[1].toLowerCase(); return many(TOWNS.filter((t) => t[0].startsWith(s) || t[1].toLowerCase().startsWith(s)).map(([postalCode, submunicipality, municipality, region]) => ({ postalCode, submunicipality, municipality, region, country: 'BE', toStreets: later }))); },
    StreetSet: (p) => { const s = (/name eq '([^']*)'/.exec(p) || [])[1].toLowerCase(); return many(STREETS.filter((t) => t.toLowerCase().startsWith(s)).map((name) => ({ name }))); },
    StateSet: (p) => many(/'US'/.test(p) ? [{ region: 'CA', regionName: 'California' }, { region: 'NY', regionName: 'New York' }] : []),
  },
};
const own = (now0, f) => { Object.entries(f).forEach(([k, v]) => { now0[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...now0[k], ...v } : v; }); return none; };
const MERGE = {
  ...apply.MERGE, ...stuvo.MERGE, ...rest.MERGE, ...again.MERGE,
  ZC_INSCH_STUDENT_SRV: { PrivacySet: (p, f) => own(HIN(p) ? again.now().priv : D.priv, f) },
  ZC_EP_ICAL_SRV: { StudentSet: () => { const n = +D.feed.Scheduleid.slice(1) + 1; return own(D.feed, { Scheduleid: 'A' + n, Schedulelink: `https://webwsp.aps.kuleuven.be/voorbeeld/uurrooster-a${n}.ics` }); } },
  ZC_MY_FIN_SRV: { StudentSet: (p, f) => own(D.fin, f) },
  ZC_MI_ADRES_SRV: { PersonalInfoSet: (p, f) => (!f.toepassing || !f.instelling || !f.permanentAddress ? bad(400, 'Onvolledige gegevens') : f.gsm === '000' ? bad(400, 'Het gsm-nummer is niet geldig') : (HIN(p) && again.room(f), own(D.person, { ...f, confirmed: false, ...(HIN(p) ? KOTS(D.person) : {}) }))) },
};
const POST = { ZL_RE_LOK_BEZ_SRV: rooms.POST, ...small.POST, ...apply.POST, ...stuvo.POST, ...rest.POST, ...again.POST };
export const SERVICES = new Set(Object.keys(GET));
/** path = what comes after /sap/opu/odata/sap/, decoded. Answers { status, body or html, token } or null when it does not know the question */
export function odata(method, path, headers = {}, json = null) {
  const h = Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])), [, svc, set] = /^(\w+)\/(\$?\w*)/.exec(path) || []; if (!GET[svc]) return null;
  if (method === 'HEAD') return { status: 200, token: KEY, html: '' };
  if (method === 'GET') return GET[svc][set] ? GET[svc][set](path, h) : null;
  if (h['x-csrf-token'] !== KEY) return { status: 403, html: 'CSRF token validation failed' };
  const how = h['x-http-method'] || method, f = ({ MERGE, POST, DELETE: { ...apply.DELETE, ...stuvo.DELETE, ...rest.DELETE, ...again.DELETE } }[how] || {})[svc]; return f && f[set] ? f[set](path, json, h) : null;
}
