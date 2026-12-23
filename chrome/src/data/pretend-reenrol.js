/* Invented answers of KU Loket for enrolling again: at the first school you can go through all of it, at the second you are enrolled already and it is closed. */
const ok = (d, status = 200) => ({ status, body: { d } }), many = (results) => ok({ results }), none = { status: 204, html: '' }, bad = (value, status = 400) => ({ status, body: { error: { code: 'ZC/001', message: { lang: 'nl', value } } } });
const of = (p, k) => (new RegExp(`${k}(?:=| eq )'([^']*)'`).exec(p) || [])[1] || '', A = '50000050', B = '50000070', Y = { [A]: '2027', [B]: '2026' };
const ASK = ['stud_restaurant', 'second_educ', 'stud_assoc_welc', 'stud_assoc_photo'];
const fresh = () => ({ status: '', seen: false, kot: { opKotJa: false, opKotNee: false, opKotJaMaar: false, opKotMisschien: false }, picks: [], courses: [], mail: 1, priv: { username: '1', institution: A, academicYear: '2027', toepassing: 'HIN', stud_restaurant: '', alumni: '', second_educ: '-', stud_assoc: '', stud_assoc_welc: '', stud_assoc_photo: '', employment: '', vacancy: '', search_engine: '' } });
let D = fresh();
export const reset = () => { D = fresh(); };
export const now = () => D;
/** your answers with your personal data: whether you live in a student room, and that all of it is right */
export const room = (f) => { D.seen = !!f.confirmed; Object.keys(D.kot).forEach((k) => { D.kot[k] = !!f[k]; }); };
/* [id, name, phase, combination, how many phases, school subjects?, needs nothing more] */
const STUDY = [['51016899', 'Bachelor in de handelswetenschappen (Brussel)', '02', '55000001', '03', false], ['51016910', 'Master in de handelswetenschappen (Brussel)', '01', '00000000', '01', false], ['51016920', 'Educatieve master in de economie', '01', '00000000', '01', true], ['51016930', 'Schakelprogramma handelsingenieur', '01', '00000000', '01', false, true]];
const proposal = ([programmeId, programmeDescrpition, phase, moduleGroupingId, , , complete]) => ({ institution: A, academicYear: '2027', programmeId, programmeDescrpition, phase, moduleGroupingId, sc_type: 'BA', stiel1: '', stiel1Description: '', stiel2: '', stiel2Description: '', complete: !!complete });
const set = (combinationId, specializationName, firstChoice, secondChoice = '00000000') => ({ combinationId, specializationName, firstChoice, secondChoice, thirdChoice: '00000000' });
const option = (optionId, optionName, verleng, ...sets) => ({ optionId, optionName, verleng, toOptionCombinationSet: { results: sets } });
const BA = [option('60000001', 'Marketing', '1', set('55000001', 'Marketing', '60000001', '60000004'), set('55000002', 'Marketing', '60000001', '60000005')), option('60000002', 'Accountancy en fiscaliteit', '', set('55000003', 'Accountancy en fiscaliteit', '60000002', '60000004')), option('60000003', 'Internationaal zakenwezen', '', set('55000004', 'Internationaal zakenwezen', '60000003', '60000004'), set('55000005', 'Internationaal zakenwezen', '60000003', '60000005')),
  option('60000004', 'Tweede taal: Frans', '', set('55000001', '', '60000001', '60000004'), set('55000003', '', '60000002', '60000004'), set('55000004', '', '60000003', '60000004')), option('60000005', 'Tweede taal: Spaans', '', set('55000002', '', '60000001', '60000005'), set('55000005', '', '60000003', '60000005'))];
const MA = ['Accountancy en fiscaliteit', 'Finance en risk management', 'Marketing', 'Strategisch management'].map((t, i) => option(`6100000${i}`, t, '', set(`5600000${i}`, t, `6100000${i}`)));
const SCHOOL = [['EC', 'Economie'], ['NL', 'Nederlands'], ['WI', 'Wiskunde'], ['BW', 'Bedrijfswetenschappen']];
const full = () => D.picks.length > 0 && D.picks.every((x) => x.complete), asked = () => ASK.every((k) => D.priv[k]);
const parts = () => [['001', 'Persoonlijke gegevens', 'persInf', D.seen ? '3' : '1'], ['002', 'Studiekeuze', 'stud', full() ? '3' : D.picks.length ? '2' : '1'], ['006', 'Privacy', 'priv', asked() ? '3' : '1'], ['007', 'Extra’s en voordelen', 'cost', '1']];
const steps = (n) => [['0_ni', 'Nieuwe aanvraag'], ['1_vo', 'Aanvraag volledig'], ['2_on', 'Online inschrijving'], ['3_ve', 'In verwerking'], ['4_af', 'Ingeschreven']].map(([applicationStatusId, labelText], i) => ({ applicationStatusId, labelText, position: i, status: i < n ? 'Success' : i === n ? 'Warning' : 'None' }));
const SHUT = 'Op dit moment van het jaar kan je je niet herinschrijven.', TEXT = { ALGEMEEN: '<p>Kies hier wat je volgend academiejaar wil volgen.</p>', ONDERWIJSVAK: '<p>Kies de vakken waarin je les wil geven.</p>' };
const gone = () => bad('Er is geen aanvraag.', 404), when = (p) => (of(p, 'institution') === B ? bad(SHUT) : null);
export const GET = { ZC_HERINSCHRIJVING_SRV: {
  InstitutionSet: () => many([[A, 'KU Leuven'], [B, 'LUCA School of Arts']].map(([institution, institutionDescription]) => ({ institution, institutionDescription, academicYear: Y[institution] }))),
  ApplicationSet: (p) => when(p) || (!D.status ? gone() : /toChoiceOfStudySet/.test(p) ? many(D.picks) : ok({ institution: A, academicYear: '2027', status: D.status, statusName: '' })),
  ApplicationStatusSet: (p) => many(steps(of(p, 'institution') === B ? 5 : { '005': 0, '010': 3, '030': 0, '035': 3 }[D.status] || 0)), RubriekSet: () => many(parts().map(([rubriekId, description, rubrieklink, status], i) => ({ rubriekId, description, rubrieklink, status, text: '', sequenceNumber: String(i + 1) }))),
  LongTextSet: (p) => many(Object.entries(of(p, 'rubriek') === 'STUDIEKEUZE' ? TEXT : { statusText: of(p, 'institution') === B ? '<p>Hoera, je bent ingeschreven! Je studentenkaart en attesten vind je in KU Loket.</p>' : D.status === '010' ? '<p>We hebben je herinschrijving goed ontvangen. Je krijgt een mail zodra ze verwerkt is.</p>' : '<p>Vul alle onderdelen in en dien daarna je herinschrijving in.</p>', statusTextOverzicht: '<p>Door in te dienen ga je akkoord met het onderwijs- en examenreglement. Je inschrijving wordt definitief en je betaalt studiegeld.</p>' }).map(([longTextId, longText]) => ({ longTextId, longText }))),
  CommunicationSet: () => ok({ nrUnreadMessages: String(D.mail) }), PreviousRegistrationSet: () => many([{ programmeId: '51016899', programmeDescrpition: STUDY[0][1] }]), CourseSet: () => many(D.courses),
  ProposalSet: (p) => { const id = of(p, 'programmeId'); if (!id) return many(STUDY.map((x) => ({ ...proposal(x), phase: '', moduleGroupingId: '' }))); const x = STUDY.find((y) => y[0] === id); return x ? ok(proposal(x)) : bad('Dit voorstel bestaat niet.'); },
  getPhaseAmount: (p) => { const x = STUDY.find((y) => y[0] === of(p, 'programmeId')); return ok({ getPhaseAmount: { amount: x[4], overruleAllowed: x[4] !== '01', isEducatiefGraduaat: x[5] } }); },
  OnderwijsvakSet: () => many(SCHOOL.map(([code, description]) => ({ code, description }))),
  OptionSet: (p) => { const id = of(p, 'programmeId'), g = of(p, 'moduleGroupingId'); return many(id === '51016910' ? MA : id !== '51016899' ? [] : g === '55000001' ? BA.filter((o) => ['60000001', '60000004', '60000005'].includes(o.optionId)) : BA); },
  OverviewSet: () => ok({ rNummer: 'r0000001', firstName: 'Lotte', name: 'Vermeulen', costsVisible: false, docsVisible: false, toOverviewChoices: { results: D.picks.map((x) => ({ programmeDescription: x.programmeDescription, specilisationDescription: x.specialisationDescription, beginDate: `/Date(${Date.UTC(2027, 8, 20)})/`, endDate: `/Date(${Date.UTC(2028, 8, 17)})/`, toOptionChoice: { results: [x.option1Description, x.option2Description, x.stiel1Description, x.stiel2Description].filter(Boolean).map((optionText) => ({ optionText })) }, toCourseChoice: { results: [] } })) }, toOverviewCosts: { results: [] }, toOverviewDocs: { results: [] } }),
} };
export const POST = { ZC_HERINSCHRIJVING_SRV: {
  ApplicationSet: (p, f) => { if (f.institution !== A) return bad(SHUT); D.status = '005'; return ok({ ...f, status: '005' }, 201); },
  ChoiceOfStudySet: (p, f) => {
    const x = STUDY.find((y) => y[0] === f.programmeId); if (!x) return bad('Deze opleiding bestaat niet.'); if (f.option1 === 'fout') return bad('Deze combinatie mag niet.');
    const done = !!(x[6] || (x[5] ? f.stiel1 : f.option1)); D.picks = [...D.picks.filter((y) => y.programmeId !== f.programmeId), { ...f, complete: done }]; return ok(f, 201);
  },
} };
export const MERGE = { ZC_HERINSCHRIJVING_SRV: { ApplicationSet: (p, f) => { if (parts().some((x) => x[0] !== '007' && x[3] !== '3')) return bad('Je aanvraag is nog niet volledig.'); D.status = f.status; return none; } } };
export const DELETE = { ZC_HERINSCHRIJVING_SRV: { ChoiceOfStudySet: (p) => { D.picks = D.picks.filter((x) => x.programmeId !== of(p, 'programmeId')); return none; }, CourseSet: (p) => { D.courses = D.courses.filter((x) => x.courseId !== of(p, 'courseId')); return none; } } };
