/* An invented student (Lotte), for the demo and the tests. Nothing here is real and nothing leaves the page. */
import { addDays, DAY, fromYmd, monday, setClock, sod, ymd, flat as every } from '../ui/util.js';
import { remark } from './ispwords.js';

const T0 = fromYmd('2026-09-29') + (12 * 60 + 24) * 6e4; // a Tuesday in the second week, eight days before the ISP deadline
const born = Date.now();
setClock(() => T0 + (Date.now() - born));
const H = 36e5;
const at = (day, hm) => { const [h, m] = hm.split(':').map(Number); const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); };
const wait = (v, ms = 90) => new Promise((r) => setTimeout(() => r(v), ms));

export const ME = { id: '_me_1', given: 'Lotte', family: 'Vermeulen', name: 'Lotte Vermeulen', nr: 'r0789012', email: 'lotte.vermeulen@student.kuleuven.be', lang: 'nl' };

const P = (n, role = 'Lesgever') => ({ name: n, role, email: n.replace(/^(prof\.|dr\.)\s*/, '').toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/ +/g, '.') + '@kuleuven.be' });
const C = [
  { code: 'HAW21A', title: 'Micro-economie', color: 14, fav: true, pk: '_90101_1', sem: 1, sp: 8, staff: [P('prof. Els Claes', 'Titularis'), P('Bart Lenaerts', 'Assistent')] },
  { code: 'HAW22B', title: 'Financiële rapportering', color: 11, fav: true, pk: '_90102_1', sem: 1, sp: 8, staff: [P('prof. Tom Wouters', 'Titularis')] },
  { code: 'HAW23C', title: 'Statistiek II', color: 15, fav: true, pk: '_90103_1', sem: 1, sp: 8, staff: [P('prof. Sarah Maes', 'Titularis'), P('Nora Dhont', 'Assistent')] },
  { code: 'HAW24D', title: 'Marketingmanagement', color: 16, fav: true, pk: '_90104_1', sem: 1, sp: 8, staff: [P('prof. Pieter Jacobs', 'Titularis')] },
  { code: 'HAW28H', title: 'Kostprijsberekening', color: 4, fav: true, pk: '_90108_1', sem: 1, sp: 6, staff: [P('prof. Jan Hermans', 'Titularis')] },
  { code: 'HAW25E', title: 'Ondernemingsrecht', color: 5, fav: false, pk: '_90105_1', sem: 1, sp: 6, staff: [P('prof. An De Smet', 'Titularis')] },
  { code: 'HAW26F', title: 'Bedrijfsinformatica', color: 9, fav: false, pk: '_90106_1', sem: 1, sp: 6, staff: [P('dr. Bram Peeters', 'Titularis')] },
  { code: 'HAW27G', title: 'Business English', color: 13, fav: false, pk: '_90107_1', sem: 0, sp: 4, staff: [P('Karen Willems', 'Lesgever')] },
  { code: 'HAW31A', title: 'Internationale economie', color: 7, fav: false, pk: '_90109_1', sem: 2, sp: 6, open: false, staff: [P('prof. Els Claes', 'Titularis')] },
  { code: '', title: 'Infopunt Handelswetenschappen', color: 13, fav: false, pk: '_90201_1', sem: 0, kind: 'community', staff: [P('Onderwijsdienst FEB', 'Beheerder')] },
  { code: '', title: 'Studiebegeleiding FEB', color: 12, fav: false, pk: '_90202_1', sem: 0, kind: 'community', staff: [P('Monitoraat FEB', 'Beheerder')] },
].map((c) => ({ kind: 'vak', open: true, role: 'Student', official: !!c.code, year: '2026', lu: 'ULTRA-B-KUL-' + (c.code || c.pk), ects: c.code ? 'https://onderwijsaanbod.kuleuven.be/' : '', ...c }));
const by = (code) => C.find((c) => c.code === code);

/* ---- timetable: the same week every week, exams in January */
const R = { agora: ['AGO 00.12', 'Aula Agora', '40000012'], noord: ['HBS 00.10', 'Aula Noord', '40000010'], zuid: ['HBS 01.05', 'Aula Zuid', '40000015'], lng: ['LNG 02.14', '', '40000214'], pc: ['PCL 01.03', 'pc-lokaal', '40000103'], oef: ['HBS 02.21', '', '40000221'], oost: ['JUR 00.04', 'Aula Oost', '40000004'] };
const room = (k) => ({ code: R[k][0], name: R[k][1], id: R[k][2] });
const WEEK = {
  1: [['08:30', '10:30', 'HAW21A', 'Hoorcollege', 'agora'], ['13:30', '15:30', 'HAW28H', 'Hoorcollege', 'zuid']],
  2: [['08:30', '10:30', 'HAW22B', 'Hoorcollege', 'noord'], ['10:45', '12:15', 'HAW27G', 'Werkcollege', 'lng'], ['14:00', '16:00', 'HAW23C', 'Oefenzitting', 'pc']],
  3: [['08:30', '10:30', 'HAW24D', 'Hoorcollege', 'agora'], ['11:00', '12:30', 'HAW21A', 'Oefenzitting', 'oef']],
  4: [['10:30', '12:30', 'HAW25E', 'Hoorcollege', 'oost'], ['13:30', '15:30', 'HAW26F', 'Practicum', 'pc']],
  5: [['09:00', '11:00', 'HAW23C', 'Hoorcollege', 'noord'], ['11:15', '12:45', 'HAW22B', 'Oefenzitting', 'oef']],
};
const agenda = [];
for (let d = fromYmd('2026-09-21'); d < fromYmd('2026-12-19'); d = addDays(d, 1)) {
  (WEEK[new Date(d).getDay()] || []).forEach(([s, e, code, form, r], n) => {
    const c = by(code);
    agenda.push({ id: `les-${ymd(d)}-${n}`, kind: 'les', start: at(d, s), end: at(d, e), title: c.title, code, pk: c.pk, color: c.color, form, room: room(r), people: c.staff[0].name });
  });
}
const EX = [['HAW21A', '2027-01-12', '09:00', '12:00', 'Schriftelijk, gesloten boek', 'agora'], ['HAW22B', '2027-01-15', '14:00', '17:00', 'Schriftelijk, met rekenmachine', 'noord'], ['HAW23C', '2027-01-20', '09:00', '12:00', 'Op computer', 'pc'], ['HAW24D', '2027-01-22', '', '', '', ''], ['HAW25E', '2027-01-26', '14:00', '16:00', 'Schriftelijk', 'oost'], ['HAW28H', '2027-01-29', '09:00', '12:00', 'Schriftelijk', 'noord']];
const exams = EX.map(([code, d, s, e, note, r]) => {
  const c = by(code), day = fromYmd(d);
  return s ? { key: { e: code, y: '2026', p: '005', o: '001' }, id: 'ex-' + code, kind: 'examen', start: at(day, s), end: at(day, e), title: c.title, code, pk: c.pk, color: c.color, form: 'Examen', note, room: room(r), out: { from: addDays(day, code === 'HAW28H' ? -130 : -28), until: addDays(day, -10), ok: true }, choose: null }
    : { key: { e: code, y: '2026', p: '005', o: '' }, id: 'ex-' + code, kind: 'examen', start: 0, title: c.title, code, pk: c.pk, color: c.color, form: 'Examen', note: 'Mondeling', room: null, choose: { until: fromYmd('2026-10-07'), n: 3 } };
});
agenda.push(...exams.filter((x) => x.start));
/** the moments of the oral exam, and what choosing one or signing out does */
const DAYS = [['2027-01-15', '15:00', '15:30', 'oost'], ['2027-01-20', '14:00', '14:30', 'oost'], ['2027-01-22', '10:00', '10:30', 'oost'], ['2027-01-23', '09:30', '10:00', 'noord']];
const examDays = (k) => DAYS.map(([d, a, b, r], i) => ({ id: '005-00' + (i + 1), key: { ...k, p: '005', o: '00' + (i + 1) }, start: at(fromYmd(d), a), end: at(fromYmd(d), b), room: room(r), more: [], people: 'An Peeters', group: '', second: false, on: k.o === '00' + (i + 1) }));
const chooseExam = (k) => { const x = exams.find((y) => y.key.e === k.e), m = examDays(k).find((y) => y.key.o === k.o); if (!x || !m) return; Object.assign(x, { start: m.start, end: m.end, room: m.room, key: k, swap: { until: fromYmd('2026-10-07') }, choose: null }); if (!agenda.includes(x)) agenda.push(x); };
const leaveExam = (k) => { const x = exams.find((y) => y.key.e === k.e); if (x) { x.gone = true; const i = agenda.indexOf(x); if (i >= 0) agenda.splice(i, 1); } };

const due = (id, code, title, day, hm, done, kind = 'task') => ({ id, kind: 'deadline', what: kind, start: at(fromYmd(day), hm), end: at(fromYmd(day), hm), title, code, pk: by(code).pk, color: by(code).color, cid: id, done });
const deadlines = [
  due('_701_1', 'HAW24D', 'Merkanalyse: kies je bedrijf', '2026-10-01', '23:59', false),
  due('_702_1', 'HAW26F', 'Oefening 1: draaitabellen', '2026-10-02', '18:00', true),
  due('_703_1', 'HAW23C', 'Huistaak 1: enkelvoudige regressie', '2026-10-09', '23:59', false),
  due('_704_1', 'HAW27G', 'Writing assignment', '2026-10-14', '23:59', false),
  due('_705_1', 'HAW21A', 'Zelftest hoofdstuk 1 en 2', '2026-10-05', '23:59', false, 'quiz'),
];
agenda.push(...deadlines);
const own = [{ id: 'own-1', kind: 'eigen', start: at(fromYmd('2026-09-30'), '16:00'), end: at(fromYmd('2026-09-30'), '17:30'), title: 'Groepswerk marketing', code: '', pk: '', color: 0, form: 'Eigen item' }, { id: 'own-2', kind: 'plek', start: at(fromYmd('2026-10-01'), '09:00'), end: at(fromYmd('2026-10-01'), '10:15'), title: 'Agora, plaats 117', code: '', pk: '', color: 0, form: 'Studieplek' }];
agenda.push(...own);

/** handing in: one assignment you may try twice, one that is already in */
const SUBS = {}, sub = (id) => { const d = deadlines.find((x) => x.cid === id) || {}, sent = d.done ? [{ id: 'at1', sent: true, on: T0 - 28 * H, receipt: '4c1f0a7be2d94433', files: [{ name: 'Draaitabellen_Lotte.xlsx', size: 48e3, url: '#' }], text: '', html: '', score: '', raw: [] }] : [], tries = id === '_703_1' ? 2 : 1; return { col: 'k' + id, why: '', sent, draft: null, tries, left: tries - sent.length, files: true, text: true, noLate: false, max: 250e6 }; };

/* ---- updates */
const up = (kind, code, title, hrs, read, extra) => { const c = code ? by(code) : null; return { id: 'u' + Math.round(hrs * 10) + (code || 'av'), kind, title, date: T0 - hrs * H, read: !!read, pk: c ? c.pk : '', color: c ? c.color : 0, source: c ? c.title : 'Ad Valvas', ...extra }; };
const updates = [
  up('announcement', 'HAW21A', 'Oefenzitting van woensdag in een ander lokaal', 0.7, false, { aid: 'a1' }),
  up('content', 'HAW22B', 'Slides hoofdstuk 2: de balans', 2.4, false),
  up('announcement', 'HAW24D', 'Groepen voor de merkanalyse: schrijf je in', 5, false, { aid: 'a1' }),
  up('gradebook', 'HAW23C', 'Resultaat: instaptoets statistiek', 20, false),
  up('advalvas', '', 'Jobbeurs FEB op 14 oktober: schrijf je in', 26, false, { text: '<p>Op woensdag 14 oktober kan je in de Agora kennismaken met meer dan veertig bedrijven. Inschrijven is gratis en kan tot en met 9 oktober.</p>' }),
  up('content', 'HAW21A', 'Weblecture 28 september: vraag en aanbod', 23, true, { cid: 'm-les2' }),
  up('announcement', 'HAW27G', 'Welcome to Business English', 98, true),
  up('content', 'HAW26F', 'Oefening 1: draaitabellen', 120, true),
  up('advalvas', '', 'Nieuwe openingsuren van de campusbibliotheek', 127, true, { text: '<p>De campusbibliotheek is vanaf 28 september elke weekdag open van 8.30 tot 22 uur.</p>' }),
  up('announcement', 'HAW23C', 'Software voor de oefenzittingen', 146, true),
  up('content', 'HAW28H', 'Cursustekst deel 1', 170, true),
  up('announcement', 'HAW22B', 'Praktische afspraken', 190, true),
];

/* ---- course content */
const F = (id, name, size, x) => { const ext = name.split('.').pop(); return { id, kind: 'file', title: name.replace(/\.[^.]+$/, ''), file: { name, ext, size, url: '#' }, date: T0 - 6 * DAY, ...x }; };
const V = (id, title, sec, day, x) => ({ id, kind: 'video', title, video: { id: 'k' + id, sec }, date: fromYmd(day), ...x });
/** a page has its text and files in parts, and Toledo lets you tick off everything but folders and tests */
const prep = (l) => l.map((x) => { const y = { mark: !/quiz|task|folder|link/.test(x.kind), date: T0 - 9 * DAY, ...x }; if (x.kids) y.kids = prep(x.kids); if (x.kind === 'doc') y.parts = [{ html: x.body }, ...(x.files || []).map((item) => ({ item }))]; return y; });
const MICRO = [
  { id: 'm-start', kind: 'doc', title: 'Start hier', state: 'done', body: '<p>Welkom bij Micro-economie. In dit vak leer je hoe consumenten en bedrijven keuzes maken en hoe markten die keuzes op elkaar afstemmen.</p><h3>Zo werkt het vak</h3><ul><li>Elke maandag een hoorcollege in Aula Agora. De opname staat dezelfde avond online.</li><li>Elke woensdag een oefenzitting in kleinere groepen.</li><li>Na elk hoofdstuk een korte zelftest. Die telt niet mee voor je punten.</li></ul><h3>Studiemateriaal</h3><p>Het handboek <em>Micro-economie</em> (vijfde druk) koop je bij de cursusdienst. De slides vind je per hoofdstuk hieronder.</p>', files: [F('m-start-f', 'Studiewijzer micro-economie.pdf', 412e3)] },
  { id: 'm-h1', kind: 'folder', title: 'Hoofdstuk 1: denken als een econoom', state: 'done', kids: [
    F('m-h1-s', 'Slides hoofdstuk 1.pdf', 2.4e6, { state: 'done' }),
    V('m-les1', 'Weblecture 21 september: inleiding', 6420, '2026-09-21', { state: 'done' }),
    F('m-h1-o', 'Oefeningen hoofdstuk 1.docx', 88e3, { state: 'started' }),
  ] },
  { id: 'm-h2', kind: 'folder', title: 'Hoofdstuk 2: vraag en aanbod', state: 'started', kids: [
    F('m-h2-s', 'Slides hoofdstuk 2.pdf', 3.1e6, { isNew: true }),
    V('m-les2', 'Weblecture 28 september: vraag en aanbod', 6741, '2026-09-28', { isNew: true, state: 'started' }),
    F('m-h2-o', 'Oefeningen hoofdstuk 2.docx', 94e3),
    { id: 'm-h2-k', kind: 'doc', title: 'Kort samengevat: verschuiving of beweging?', body: '<p>Een <strong>beweging langs</strong> de vraagcurve komt door een verandering van de prijs zelf. Al de rest verschuift de hele curve.</p><ul><li>Inkomen stijgt: de vraag naar een normaal goed verschuift naar rechts.</li><li>Prijs van een substituut stijgt: de vraag verschuift naar rechts.</li><li>Prijs van het goed zelf stijgt: je beweegt naar links langs de curve.</li></ul>' },
    { id: '_705_1', kind: 'quiz', title: 'Zelftest hoofdstuk 1 en 2', due: at(fromYmd('2026-10-05'), '23:59'), task: { points: 10, tries: 'Onbeperkt', used: 0, text: '<p>Tien meerkeuzevragen. Je ziet na elke poging meteen de uitleg. Telt niet mee voor je punten.</p>' } },
  ] },
  { id: 'm-h3', kind: 'folder', title: 'Hoofdstuk 3: elasticiteit', kids: [F('m-h3-s', 'Slides hoofdstuk 3.pdf', 2.8e6)] },
  { id: 'm-ex', kind: 'folder', title: 'Examenvragen van vorige jaren', kids: [F('m-ex-1', 'Examen januari 2025.pdf', 640e3), F('m-ex-2', 'Examen januari 2026.pdf', 702e3)] },
  { id: 'm-link', kind: 'link', title: 'Statbel: prijzen en consumptie', url: 'https://statbel.fgov.be/nl' },
];
const generic = (c) => [
  { id: 'g-start', kind: 'doc', title: 'Welkom bij ' + c.title, state: 'done', body: `<p>Hier vind je alles voor ${c.title}: slides, opnames, oefeningen en opdrachten.</p>` },
  { id: 'g-1', kind: 'folder', title: 'Deel 1', state: 'started', kids: [F('g-1-s', 'Slides deel 1.pdf', 1.9e6, { state: 'done' }), V('g-les1', 'Weblecture week 1', 5880, '2026-09-22'), F('g-1-o', 'Oefeningen deel 1.xlsx', 120e3)] },
  ...deadlines.filter((d) => d.pk === c.pk).map((d) => ({ id: d.cid, kind: d.what, title: d.title, due: d.start, state: d.done ? 'done' : undefined, task: { col: 'k' + d.cid, points: 20, tries: d.cid === '_703_1' ? '2' : '1', used: d.done ? 1 : 0, sent: d.done, on: d.done ? T0 - 28 * H : 0, text: '<p>Lees eerst de opgave in de bijlage. Je dient één bestand in als pdf.</p>', files: [F('t-' + d.cid, 'Opgave.pdf', 210e3)] } })),
];
const contents = (pk) => prep(pk === '_90101_1' ? MICRO : generic(C.find((c) => c.pk === pk) || C[0]));

const ann = (id, title, author, hrs, read, body, x) => ({ id, title, author, date: T0 - hrs * H, read, body, ...x });
const ANN = {
  _90101_1: [
    ann('a1', 'Oefenzitting van woensdag in een ander lokaal', 'Bart Lenaerts', 0.7, false, '<p>Dag allemaal</p><p>De oefenzitting van woensdag 30 september gaat door in <strong>HBS 02.21</strong> in plaats van het gewone lokaal. Het uur blijft hetzelfde: van 11.00 tot 12.30 uur.</p><p>Maak vooraf oefening 1 tot en met 4 van hoofdstuk 2. We bespreken ze samen aan het bord.</p><p>Tot dan<br>Bart</p>'),
    ann('a2', 'Opname van het eerste hoorcollege staat online', 'prof. Els Claes', 180, true, '<p>De opname van maandag vind je bij Hoofdstuk 1. Door een technisch probleem ontbreekt het geluid tijdens de eerste twee minuten.</p>'),
    ann('a3', 'Welkom bij Micro-economie', 'prof. Els Claes', 240, true, '<p>Welkom! Lees voor het eerste college het document <em>Start hier</em> bij Inhoud. Daar staat hoe het vak werkt en welk boek je nodig hebt.</p>', { pinned: true }),
  ],
  _90104_1: [ann('a1', 'Groepen voor de merkanalyse: schrijf je in', 'prof. Pieter Jacobs', 5, false, '<p>Jullie kunnen nu zelf een groep van vijf kiezen bij Groepen. Dat kan tot en met vrijdag 2 oktober. Wie dan nog geen groep heeft, delen wij in.</p>')],
};
const msg = (id, who, hrs, text, x = {}) => ({ id, name: who, me: who === ME.name, date: T0 - hrs * H, html: `<p>${text}</p>`, read: true, replies: [], ...x });
const DISC = {
  _90101_1: [
    { id: 'd1', title: 'Vragen over hoofdstuk 2', by: 'prof. Els Claes', staff: true, date: T0 - 22 * H, unread: 1, n: 4, html: '<p>Stel hier al je vragen over vraag en aanbod. Bart en ik kijken elke dag.</p>', canPost: true, msgs: [
      msg('p1', 'Jonas Maes', 20, 'Bij oefening 3 staat dat de prijs van koffie daalt. Verschuift de vraag naar thee dan naar links, of beweeg je langs de curve?', { replies: [msg('p1a', 'Bart Lenaerts', 18, 'De vraag naar thee verschuift naar links: koffie is een substituut en wordt goedkoper. Langs de curve bewegen doe je alleen als de prijs van thee zelf verandert.', { staff: true }), msg('p1b', ME.name, 17, 'Dank je, met dat onderscheid klopt oefening 4 ook meteen.')] }),
      msg('p2', 'Emma Declercq', 3, 'Moeten we de wiskundige afleiding van het evenwicht kunnen, of volstaat de grafiek?', { read: false }),
    ] },
    { id: 'd2', title: 'Wie zoekt nog een studiegroep?', by: 'Youssef El Amrani', date: T0 - 75 * H, unread: 0, n: 2, html: '<p>We zijn met drie en zoeken nog één of twee mensen om elke donderdag oefeningen te maken in de Agora.</p>', canPost: true, msgs: [msg('p3', 'Sofie Aerts', 70, 'Ik doe graag mee! Vanaf hoe laat?', { replies: [msg('p3a', 'Youssef El Amrani', 69, 'Vanaf 16 uur, na het practicum.')] })] },
  ],
};
const GR = {
  _90101_1: [{ id: '_705_1', title: 'Zelftest hoofdstuk 1 en 2', due: at(fromYmd('2026-10-05'), '23:59'), status: 'open', max: 10, cat: 'Test' }, { id: 'gr2', title: 'Tussentijdse toets', due: at(fromYmd('2026-11-10'), '10:00'), status: 'open', max: 20, cat: 'Test' }],
  _90103_1: [{ id: 'gr3', title: 'Instaptoets statistiek', due: at(fromYmd('2026-09-25'), '23:59'), status: 'graded', score: 16, max: 20, cat: 'Test', on: T0 - 20 * H, feedback: '<p>Sterk gewerkt. Herbekijk nog even het verschil tussen steekproef en populatie (vraag 7 en 9).</p>' }, { id: '_703_1', title: 'Huistaak 1: enkelvoudige regressie', due: at(fromYmd('2026-10-09'), '23:59'), status: 'open', max: 20, cat: 'Opdracht' }],
  _90106_1: [{ id: '_702_1', title: 'Oefening 1: draaitabellen', due: at(fromYmd('2026-10-02'), '18:00'), status: 'sent', max: 10, cat: 'Opdracht', on: T0 - 28 * H }],
  _90104_1: [{ id: '_701_1', title: 'Merkanalyse: kies je bedrijf', due: at(fromYmd('2026-10-01'), '23:59'), status: 'open', max: 0, cat: 'Opdracht' }],
  _90107_1: [{ id: '_704_1', title: 'Writing assignment', due: at(fromYmd('2026-10-14'), '23:59'), status: 'open', max: 20, cat: 'Assignment' }],
};
const CONV = {
  _90101_1: [{ id: 'c1', who: ['Bart Lenaerts'], unread: 1, date: T0 - 1.6 * H, msgs: [msg('x1', ME.name, 26, 'Dag Bart, ik kan woensdag door een doktersafspraak pas om 11.30 uur in de oefenzitting zijn. Mag ik dan nog binnenkomen?'), msg('x2', 'Bart Lenaerts', 1.6, 'Dag Lotte, geen probleem. Kom gerust stil binnen. We beginnen met oefening 1 en 2, die kan je thuis nalezen.')] }],
  _90104_1: [{ id: 'c2', who: ['Jonas Maes', 'Emma Declercq', 'Sofie Aerts'], unread: 0, date: T0 - 50 * H, msgs: [msg('x3', 'Jonas Maes', 52, 'Zullen we voor de merkanalyse samen een groep maken?'), msg('x4', ME.name, 50, 'Ja, graag! Ik stel een Leuvens bedrijf voor.')] }],
};
const mate = (n) => ({ name: n, email: n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ +/g, '.') + '@student.kuleuven.be' });
const GROUPS = {
  _90101_1: [{ id: 'g1', title: 'Oefengroep C', set: 'Oefenzittingen', mine: true, members: [mate('Emma Declercq'), mate('Jonas Maes'), { ...ME, me: true }, mate('Sofie Aerts'), mate('Youssef El Amrani')], max: 24, n: 22 }],
  _90104_1: [
    { id: 'g2', title: 'Groep 4', set: 'Merkanalyse', mine: false, canJoin: true, swap: true, until: fromYmd('2026-10-02'), max: 5, n: 3, members: [mate('Jonas Maes'), mate('Emma Declercq'), mate('Sofie Aerts')] },
    { id: 'g3', title: 'Groep 5', set: 'Merkanalyse', mine: false, canJoin: true, swap: true, until: fromYmd('2026-10-02'), max: 5, n: 1, members: [mate('Tuur Mertens')] },
    { id: 'g4', title: 'Groep 6', set: 'Merkanalyse', mine: false, canJoin: false, until: fromYmd('2026-10-02'), max: 5, n: 5, members: [] },
  ],
  // n is null: a group that keeps its members hidden
  _90202_1: ['Economie', 'Handelswetenschappen'].map((title, i) => ({ id: 'g' + (5 + i), title, set: 'Kies je opleiding', mine: false, canJoin: true, swap: true, until: fromYmd('2027-09-14'), max: 2999, n: null, members: [] })),
};

/** the demo: you in this group, and out of the others of the same kind */
const sit = (pk, to) => { const set = GROUPS[pk].filter((g) => g.set === to.set); GROUPS[pk] = GROUPS[pk].map((g) => { if (!set.includes(g)) return g; const was = g.mine, now = g.id === to.id, members = g.members.filter((m) => !m.me); return { ...g, mine: now, canJoin: false, canSwap: !now, n: g.n == null ? null : g.n - (was ? 1 : 0) + (now ? 1 : 0), members: now ? [...members, { ...ME, me: true }] : members }; }); };

/* ---- ISP, study progress */
const isp = {
  prog: 'Bachelor in de handelswetenschappen', campus: 'Leuven', spec: 'Afstudeerrichting marketing', year: '2026', status: 'NI', state: 'open', date: fromYmd('2026-10-07'), sp: { s1: 30, s2: 24, y: 6 }, goal: 60, opens2: fromYmd('2027-02-05'), closes2: fromYmd('2027-02-24'), opens1: fromYmd('2026-09-09'), closes1: fromYmd('2026-10-07'), approve1: fromYmd('2026-11-30'),
  series: { left: 1, state: 'open', date: fromYmd('2027-06-30') },
  contact: [],
  groups: [],
};
/* what you may choose from: [group, rule, courses, groups under it], a course is [code, title, study points, half year, first phase, what it is] */
let nid = 0;
const ITEM = ([code, t, sp, sem, from, st = '']) => ({ id: String(100 + nid++), code, t, sp, sem, from, to: from, must: /m/.test(st), on: /x/.test(st), can: !/[bnv]/.test(st), tag: /b/.test(st) ? 'Behaald' : /n/.test(st) ? 'Dit jaar niet aangeboden' : /v/.test(st) ? 'Vrijgesteld' : '', url: 'https://onderwijsaanbod.kuleuven.be/', part: false, again: /r/.test(st) });
const GROUP = ([t, note, items, kids = []]) => ({ id: String(10 + nid++), t, note, items: items.map(ITEM), kids: kids.map(GROUP), own: false });
const TREE = [
  ['Economie en bedrijfseconomie', 'Je neemt alle vakken van deze groep op, verspreid over de drie fasen.', [['HAW11A', 'Inleiding tot de economie', 8, 1, 1, 'mb'], ['HAW12B', 'Boekhouden', 8, 0, 1, 'mb'], ['HAW21A', 'Micro-economie', 8, 1, 2, 'mx'], ['HAW22B', 'Financiële rapportering', 8, 1, 2, 'mx'], ['HAW24D', 'Marketingmanagement', 8, 1, 2, 'mx'], ['HAW28H', 'Kostprijsberekening', 6, 1, 2, 'mxr'], ['HAW31A', 'Internationale economie', 6, 2, 2, 'mx'], ['HAW32B', 'Openbare financiën', 6, 2, 3, 'm']]],
  ['Kwantitatieve methoden', '', [['HAW13C', 'Statistiek I', 6, 2, 1, 'mb'], ['HAW14D', 'Wiskunde voor bedrijfskunde', 8, 1, 1, 'mv'], ['HAW23C', 'Statistiek II', 8, 1, 2, 'mx'], ['HAW26F', 'Bedrijfsinformatica', 6, 2, 2, 'mx'], ['HAW33C', 'Operationeel onderzoek', 6, 1, 3, 'm']]],
  ['Recht, taal en maatschappij', '', [['HAW25E', 'Ondernemingsrecht', 6, 2, 2, 'mx'], ['HAW27G', 'Business English', 4, 0, 2, 'mx']]],
  ['Afstudeerrichting marketing', 'Kies in totaal 24 tot 30 studiepunten uit deze groep. Neem alle plichtvakken op en vul aan met keuzevakken.\nEen keuzevak uit een andere afstudeerrichting kan alleen als je ISP-verantwoordelijke daarmee akkoord gaat, en telt dan mee voor hoogstens 6 studiepunten.', [], [
    ['Plichtvakken', '', [['HAW41A', 'Consumentengedrag', 6, 1, 3, 'm'], ['HAW42B', 'Marktonderzoek', 6, 2, 3, 'm']]],
    ['Keuzevakken', 'Kies 12 tot 18 studiepunten.', [['HAW51A', 'Digitale marketing', 6, 2, 3], ['HAW52B', 'Merkbeleid', 6, 1, 3], ['HAW53C', 'Verkoop en onderhandelen', 6, 2, 3], ['HAW54D', 'Internationale marketing', 6, 2, 3], ['HAW55E', 'Retailmanagement', 6, 1, 3], ['HAW56F', 'Prijsbeleid', 3, 2, 3], ['HAW57G', 'Reclame en media', 3, 2, 3, 'n'], ['HAW58H', 'Dienstenmarketing', 3, 1, 3], ['HAW59I', 'Data-analyse voor marketeers', 6, 1, 3], ['HAW60J', 'Duurzaam ondernemen', 3, 2, 3], ['HAW61K', 'Customer relationship management', 6, 2, 3], ['HAW62L', 'Evenementen organiseren', 3, 2, 3], ['HAW63M', 'E-commerce', 6, 1, 3], ['HAW64N', 'Neuromarketing', 3, 1, 3]]],
  ]],
].map(GROUP);
const syncIsp = () => {
  isp.groups = TREE.map((g) => ({ t: g.t, c: every([g]).filter((c) => c.on || c.tag === 'Behaald').map((c) => ({ code: c.code, t: c.t, sp: c.sp, sem: c.sem, st: c.on ? 'now' : 'ok', must: c.must })) })).filter((g) => g.c.length);
  const now1 = every(TREE).filter((c) => c.on), sum = (s) => now1.filter((c) => c.sem === s).reduce((a, c) => a + c.sp, 0); isp.sp = { s1: sum(1), s2: sum(2), y: sum(0) };
};
syncIsp();
const reg = () => ({ pid: '51016899', yr: isp.year, sid: ME.nr, org: '50000630', name: isp.prog, status: isp.status, open: isp.state === 'open', until: isp.date, again: false, prio: 1, phases: 3, off: false, first: false, free: '' });
const hard = () => (every(TREE).some((c) => c.on && c.code === 'HAW54D') ? [remark('SAVE_Sequentiality', 'HAW54D Internationale marketing', 'W')] : []);
const ispCourses = () => [{ reg: reg(), can: isp.status === 'NI', groups: structuredClone(TREE), spec: isp.spec, remarks: hard() }];
const FREE = { D0R04A: ['Inleiding tot de psychologie', 6, 1, 'Faculteit Psychologie'], G0Q55A: ['Wetenschap en duurzaamheid', 4, 2, 'Faculteit Wetenschappen'] };
const findCourse = (code) => { const f = FREE[code]; if (!f) throw Object.assign(new Error('weg'), { nl: 'Er is geen vak met deze code. Kijk ze nog eens na.' }); return { code, t: f[0], sp: f[1], sem: f[2], org: f[3], url: 'https://onderwijsaanbod.kuleuven.be/', raw: { ects: code } }; };
const saveCourses = ({ set, add }) => {
  const l = every(TREE); set.forEach((x) => { l.filter((c) => c.code === x.code).forEach((c) => { c.on = x.on; }); });
  if (add.length) { let g = TREE.find((x) => x.own); if (!g) TREE.push(g = { ...GROUP(['Vakken die je zelf toevoegde', '', []]), own: true }); add.forEach((c) => g.items.push(ITEM([c.code, c.t, c.sp, c.sem, 1, 'x']))); }
  TREE.forEach((g) => { if (g.own) g.items = g.items.filter((c) => c.on); }); syncIsp(); return { remarks: hard() };
};
const handIn = () => [{ reg: reg(), can: isp.status === 'NI', list: every(TREE).filter((c) => c.on).map((c) => ({ code: c.code, t: c.t, sp: c.sp, sem: c.sem, note: '' })), remarks: hard(), ask: { first: false, seq: !!hard().length, req: false } }];
const TALK = [{ id: '0', who: ME.name, at: at(fromYmd('2026-09-21'), '20:14'), text: 'Dag, mag ik Kostprijsberekening hernemen samen met de vakken van de tweede fase?' }, { id: '1', who: 'Monitoraat FEB', at: at(fromYmd('2026-09-22'), '09:40'), text: 'Dag Lotte, dat kan. Let er wel op dat je niet boven 66 studiepunten uitkomt.' }];
/* ---- lesson series: [course, part, chosen, [name, day of the week, from, to, room, full]] */
const SER = [
  ['HAW21A', 'Hoorcollege', 0, [['Reeks 1', 1, '08:30', '10:30', 'agora']]], ['HAW21A', 'Oefenzitting', 1, [['Reeks 1', 1, '11:00', '12:30', 'oef'], ['Reeks 2', 3, '11:00', '12:30', 'oef']]],
  ['HAW22B', 'Hoorcollege', 0, [['Reeks 1', 2, '08:30', '10:30', 'noord']]], ['HAW22B', 'Oefenzitting', 0, [['Reeks 1', 5, '11:15', '12:45', 'oef'], ['Reeks 2', 4, '08:30', '10:00', 'oef', true]]],
  ['HAW23C', 'Hoorcollege', 0, [['Reeks 1', 5, '09:00', '11:00', 'noord']]], ['HAW23C', 'Oefenzitting', -1, [['Reeks 1', 2, '14:00', '16:00', 'pc'], ['Reeks 2', 3, '11:30', '13:30', 'pc'], ['Reeks 3', 5, '14:00', '16:00', 'pc', true]]],
  ['HAW24D', 'Hoorcollege', 0, [['Reeks 1', 3, '08:30', '10:30', 'agora']]], ['HAW28H', 'Hoorcollege', 0, [['Reeks 1', 1, '13:30', '15:30', 'zuid']]], ['HAW25E', 'Hoorcollege', 0, [['Reeks 1', 4, '10:30', '12:30', 'oost']]],
  ['HAW26F', 'Practicum', 0, [['Reeks 1', 4, '13:30', '15:30', 'pc'], ['Reeks 2', 2, '16:15', '18:15', 'pc']]], ['HAW27G', 'Werkcollege', 0, [['Reeks 1', 2, '10:45', '12:15', 'lng']]],
].map(([code, part, on, opts], i) => ({ code, part, id: 'set' + i, on, opts }));
const series = () => ({ open: true, date: isp.series.date, courses: [...new Set(SER.map((s) => s.code))].map((code) => ({ id: code, code, t: by(code).title, parts: SER.filter((s) => s.code === code).map((s) => ({ id: s.id, t: s.part, sets: [{ id: s.id, must: true, edit: true, opts: s.opts.map(([t, , , , , full], n) => ({ id: `${s.id}-${n}`, t, full: !!full, on: n === s.on })) }] })) })) });
const seriesTimes = (ids) => SER.flatMap((s) => s.opts.flatMap(([, d, a, b, r], n) => (ids.includes(`${s.id}-${n}`) ? Array.from({ length: 13 }, (_, w) => addDays(fromYmd('2026-09-20'), w * 7 + d)).map((x) => ({ id: ymd(x), opt: `${s.id}-${n}`, start: at(x, a), end: at(x, b), room: R[r][0] })) : [])));
const saveSeries = (l) => { l.forEach((x) => { const s = SER.find((y) => y.id === x.set); if (s && x.add[0]) s.on = Number(x.add[0].split('-')[1]); }); isp.series = { ...isp.series, left: SER.filter((s) => s.on < 0).length }; };
const RK = [['A', 16, 20, 31, 11], ['B', 14, 15.9, 72, 26], ['C', 12, 13.9, 88, 32], ['D', 11, 11.9, 52, 19], ['E', 10, 10.9, 33, 12]];
const res = (code, t, sp, r, rank) => ({ code, t, sp, n: r, r: r === null ? 'Vrijgesteld' : '', st: r === null ? 'Vrijgesteld' : 'Geslaagd', ok: r === null || r >= 10, tries: 1, rk: rank ? RK.map(([g, lo, hi, n, pct]) => ({ g, lo, hi, n: n + ((code.charCodeAt(4) * 7 + n) % 19), pct, me: g === rank })) : [] });
const study = [{ id: 's1', name: 'Bachelor in de handelswetenschappen', active: true, pct: 71.36, total: 180, got: 120, now: 60, years: [
  { y: '2025', c: [res('HAW11A', 'Algemene economie', 6, 15, 'B'), res('HAW12B', 'Wiskunde voor bedrijfseconomen', 7, 13, 'C'), res('HAW13C', 'Inleiding tot de bedrijfskunde', 5, 17, 'A'), res('HAW14D', 'Boekhouden', 7, 14, 'B'), res('HAW15E', 'Statistiek I', 6, 12, 'C'), res('HAW16F', 'Recht van de onderneming', 5, 12, 'C'), res('HAW17G', 'Economische geschiedenis', 4, 16, 'A'), res('HAW18H', 'Psychologie', 4, 14, 'B'), res('HAW19J', 'Informatica voor economen', 5, 18, 'A'), res('HAW10K', 'Frans: zakelijke communicatie', 4, 12, 'D'), res('HAW10L', 'Filosofie', 4, 11, 'D'), res('HAW10M', 'Maatschappelijke vraagstukken', 3, null, '')] },
  { y: '2024', c: [res('HAW01A', 'Economie: inleiding', 6, 13, 'C'), res('HAW02B', 'Wiskunde I', 6, 11, 'D'), res('HAW03C', 'Algemene bedrijfskunde', 6, 15, 'B'), res('HAW04D', 'Financiële boekhouding', 6, 12, 'C'), res('HAW05E', 'Inleiding tot het recht', 5, 14, 'B'), res('HAW06F', 'Wiskunde II', 6, 10, 'E'), res('HAW07G', 'Sociologie', 4, 15, 'B'), res('HAW08H', 'Engels voor economen', 4, 16, 'A'), res('HAW09J', 'Informatica: basis', 5, 13, 'C'), res('HAW09K', 'Geschiedenis van de economie', 6, 14, 'B'), res('HAW09L', 'Bedrijfsethiek', 6, 12, 'C')] },
] }];

const flat = (list, path = []) => list.flatMap((x) => [{ ...x, path }, ...(x.kids ? flat(x.kids, [...path, x.title]) : [])]);
const HITS = () => C.filter((c) => c.open && c.kind === 'vak').flatMap((c) => flat(contents(c.pk)).filter((x) => x.kind !== 'folder').map((x) => ({ id: c.pk + x.id, title: x.title, pk: c.pk, cid: x.id, course: c.title, color: c.color, kind: x.kind, ext: x.file && x.file.ext, path: x.path.join(' / '), date: x.date || T0 - 5 * DAY })));

const guide = { url: 'https://onderwijsaanbod.kuleuven.be/', sp: '8 studiepunten', sem: 'Eerste semester', hours: '52 uren', lang: 'Nederlands', sections: [
  { id: 'doelstelling', t: 'Doelstellingen', html: '<ul><li>Je legt uit hoe consumenten en bedrijven kiezen.</li><li>Je berekent een evenwicht en voorspelt wat er gebeurt als de vraag of het aanbod verandert.</li><li>Je past elasticiteiten toe op een actueel voorbeeld.</li></ul>' },
  { id: 'begintermen', t: 'Begintermen', html: '<p>Je kan vlot werken met functies, grafieken en afgeleiden.</p>' },
], lessons: [{ t: 'Hoorcollege', code: '', sp: '6 studiepunten', hours: '39 uren', parts: [{ t: 'Inhoud', html: '<p>Vraag en aanbod, elasticiteit, consumenten, producenten, marktvormen.</p>' }, { t: 'Studiemateriaal', html: '<p>Handboek en slides op Toledo.</p>' }] }, { t: 'Oefenzitting', code: '', sp: '2 studiepunten', hours: '13 uren', parts: [{ t: 'Inhoud', html: '<p>Oefeningen in kleine groepen.</p>' }] }],
exam: [{ t: 'Examen', code: '', parts: [{ t: 'Toelichting', html: '<p>Schriftelijk examen met gesloten boek: open vragen en oefeningen.</p>' }, { t: 'Herexamen', html: '<p>Zelfde vorm als het eerste examen.</p>' }] }] };
export const mock = {
  guide: (c) => wait({ ...guide, code: c.code, title: c.title }),
  demo: true,
  me: () => wait(ME, 20),
  courses: () => wait(C, 30),
  agenda: () => wait(agenda.slice().sort((a, b) => a.start - b.start), 60),
  exams: () => wait(exams.map((x) => ({ ...x })), 60), examDays: (k) => wait(examDays(k), 200), chooseExam: (k) => { chooseExam(k); return wait(1, 350); }, leaveExam: (k) => { leaveExam(k); return wait(1, 350); },
  updates: () => wait(updates, 60),
  assignment: (pk, id) => wait(SUBS[id] || (SUBS[id] = sub(id)), 160),
  submitTask: async (pk, s, x, step) => {
    for (const f of x.files) for (let i = 1; i < 9; i++) { step(`${f.name} opladen`, i / 8); await wait(0, 110); }
    step('Indienen', 1); await wait(0, 500);
    return { id: 'at' + Date.now(), sent: true, on: T0, receipt: 'b7d4e19c2f604a8e', files: x.files.map((f) => ({ name: f.name, size: f.size, url: '' })), text: x.text, html: x.text ? `<p>${x.text.replace(/</g, '&lt;')}</p>` : '', score: '', raw: [] };
  },
  mail: () => wait({ unread: 4 }, 20), unread: () => wait(Object.values(CONV).flat().reduce((s, v) => s + v.unread, 0), 60),
  links: () => wait({ 'KALTURA-MYMEDIA': '#', 'MY-CONTENT-ULTRA': '#' }, 20),
  isp: () => wait({ ...isp }, 60), series: () => wait(series(), 90), seriesTimes: (ids) => wait(seriesTimes(ids), 160), saveSeries: (l) => { saveSeries(l); return wait(1, 350); },
  ispCourses: () => wait(ispCourses(), 90), findCourse: (r, code) => wait(null, 250).then(() => findCourse(code)), saveCourses: (r, x) => { const v = saveCourses(x); return wait(v, 350); }, handIn: () => wait(handIn(), 90), submitIsp: () => { isp.status = 'IG'; return wait('IG', 500); },
  ispTalk: () => wait([{ reg: reg(), url: 'https://feb.kuleuven.be/', mail: '', open: true, list: TALK.slice() }], 90), ispSay: (r, text) => { TALK.push({ id: String(TALK.length), who: ME.name, at: T0, text }); return wait(1, 300); },
  study: () => wait(study, 60),
  course: (pk) => wait(C.find((c) => c.pk === pk), 20),
  contents: (pk) => wait(contents(pk), 90),
  announcements: (pk) => wait(ANN[pk] || [ann('a0', 'Welkom', (C.find((c) => c.pk === pk) || C[0]).staff[0].name, 200, true, '<p>Welkom bij dit vak. Alle praktische info vind je bij Inhoud.</p>')], 90),
  discussions: (pk) => wait(DISC[pk] || [], 90),
  grades: (pk) => wait((GR[pk] || []).map((g) => ({ cid: /^_/.test(g.id) ? g.id : '', ...g })), 90),
  counts: (pk) => wait({ ann: (ANN[pk] || []).filter((a) => !a.read).length, disc: (DISC[pk] || []).reduce((s, d) => s + d.unread, 0), conv: (CONV[pk] || []).reduce((s, v) => s + v.unread, 0) }, 40),
  mailRules: () => wait({ create: true, reply: true }, 20),
  sessions: (pk) => wait(pk === '_90103_1' ? [{ id: 'z1', name: 'Vragenuur voor de huistaak', start: at(fromYmd('2026-10-06'), '19:00'), end: at(fromYmd('2026-10-06'), '20:00'), active: true }, { id: 'z2', name: 'Vaste ruimte van Statistiek II', start: at(fromYmd('2026-09-14'), '08:00'), end: 0, room: true, active: true }] : [], 90),
  attendance: (pk) => wait(pk === '_90107_1' ? [{ id: 'w1', title: 'Class 1', date: at(fromYmd('2026-09-22'), '10:45'), status: 'Aanwezig' }, { id: 'w2', title: 'Class 2', date: at(fromYmd('2026-09-29'), '10:45'), status: '' }] : [], 90),
  tools: (pk) => wait(pk === '_90103_1' ? [{ id: 't1', name: 'Oefenplatform statistiek', text: 'Oefeningen met meteen de oplossing', url: '#' }] : [], 90),
  conversations: (pk) => wait(CONV[pk] || [], 90),
  groups: (pk) => wait(GROUPS[pk] || [], 90),
  joinGroup: (pk, g) => { sit(pk, g); return wait(1, 400); },
  canStart: (pk) => wait(pk === '_90101_1' || pk === '_90104_1', 60),
  startTopic: () => wait({ id: 'n' + Date.now() }, 400),
  people: (pk) => wait([{ ...ME, me: true, role: 'Student' }, ...(C.find((c) => c.pk === pk) || C[0]).staff.map((s) => ({ ...s, staff: true })), ...['Emma Declercq', 'Jonas Maes', 'Sofie Aerts', 'Tuur Mertens', 'Youssef El Amrani'].map(mate)], 60),
  search: (q) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return wait(HITS().filter((h) => w.every((x) => (h.title + ' ' + h.course + ' ' + h.path).toLowerCase().includes(x))), 160); },
  room: (id) => { const r = Object.values(R).find((x) => x[2] === id) || R.agora; return wait({ id, code: r[0], name: r[1], building: 'Handelswetenschappen, gebouw B', floor: Number(r[0].split(' ')[1].split('.')[0]) ? `Verdieping ${Number(r[0].split(' ')[1].split('.')[0])}` : 'Gelijkvloers', address: 'Voorbeeldstraat 12, 3000 Leuven', seats: r[1].startsWith('Aula') ? 320 : 42, aula: r[1].startsWith('Aula'), examSeats: r[1].startsWith('Aula') ? 160 : 0, kit: r[1].startsWith('Aula') ? [{ t: 'Beeld en geluid', l: ['Beamer (2)', 'Microfoon', 'Opname van lessen'] }, { t: 'Toegankelijkheid', l: ['Rolstoelplaats (2)'] }] : [{ t: 'Beeld en geluid', l: ['Beamer'] }, { t: 'Meubilair', l: ['Whiteboard'] }], sign: { b: r[0].split(' ')[0], f: r[0].split(' ')[1].split('.')[0], r: r[0].split('.')[1] }, access: 'Toegankelijk voor rolstoelen', photos: [], plans: [], map: '', route: '' }, 80); },
  enrollable: (q, o = {}) => wait({ more: false, list: [{ id: 'e1', kind: 'vak', title: 'Duurzaam ondernemen', code: 'HAW40A', period: '2026-2027', open: true }, { id: 'e2', kind: 'community', title: 'Studentenkoor Leuven', code: '', period: '', open: true }, { id: 'e3', kind: 'vak', title: 'Duurzaamheid en recht', code: 'JUR12B', period: '2026-2027', open: false }].filter((x) => x.title.toLowerCase().includes(q.toLowerCase()) && (!o.kind || o.kind === x.kind)) }, 160),
  enrolled: () => wait(C.map((c) => ({ id: c.lu, lu: c.lu, kind: c.kind, title: c.title, code: c.code, period: '2026-2027', open: c.kind === 'community' })), 120), info: () => wait([], 20), original: () => '#',
  videoFiles: (v) => wait([['720', 'Hoge kwaliteit (720p)', 48, 'scherpst'], ['540', 'Gewoon (540p)', 28.5, ''], ['480', 'Lager (480p)', 26.6, ''], ['360', 'Klein bestand (360p)', 20.7, 'snel binnen']].map(([h, label, k, note]) => ({ h, label, note, size: Math.round(k * 1000 * v.sec) })), 120), downloadVideo: () => {},
  // actions: the demo only changes what is on the screen
  reply: () => wait({ id: 'n' + Date.now() }, 350), post: () => wait({ id: 'n' + Date.now() }, 350), send: () => wait({ id: 'n' + Date.now() }, 350), markRead: () => wait(1), complete: () => wait(1), fav: () => wait(1), color: () => wait(1), addItem: (x) => wait({ id: x.id || 'own' + Date.now() }, 200), delItem: () => wait(1, 200), enroll: () => wait(1, 600), unenroll: () => wait(1, 600),
};
export { sod, monday };
