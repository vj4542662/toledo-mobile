/* The form of Stuvo (KU Leuven's student services) for money, a loan or a laptop: its steps, its questions, and what still has to be filled in.
   The rules are KU Loket's own; which parts it wants to see for what you ask stands in its "matrix". No requests here: those are in stuvo.js. */
import { now } from '../ui/util.js';

const YN = [['1', 'Ja'], ['2', 'Nee']], YNU = [...YN, ['3', 'Weet ik niet']], W = 'https://www.kuleuven.be/stuvo/studiekosten/';
/** what you can ask: [field, name, in short, more] */
export const KINDS = [
  ['toelage', 'Toelage', 'Geld voor je studiekosten, volgens je gezin en jullie inkomen. Minstens € 100, meer dan € 1.000 is uitzonderlijk.', 'Heb je al een masterdiploma? Dan kan dit alleen nog voor een educatieve master of een eerste manama. Een renteloze lening kan wel altijd.'],
  ['voorschot', 'Voorschot op je studietoelage', 'Stuvo betaalt alvast een deel van de studietoelage die je bij de Vlaamse overheid aanvroeg.', 'Vraag eerst je studietoelage aan op <a href="https://www.studietoelagen.be">studietoelagen.be</a>. Dat kan tot 1 juni. De Vlaamse overheid betaalt het voorschot rechtstreeks terug aan Stuvo.'],
  ['ktlening', 'Renteloze lening op korte termijn', 'Tot € 1.500 per academiejaar, die je binnen 12 maanden terugbetaalt.', `Wil je alleen je studiegeld later of in stukken betalen, tot 1 december? Dan heb je geen lening nodig: vraag <a href="${W}steun/uitstelbetaling">uitstel van betaling</a>. Meer dan € 1.500 kan uitzonderlijk, als je uitlegt waarom.`],
  ['ltlening', 'Renteloze lening op lange termijn', 'Tot € 1.500 per academiejaar, die je terugbetaalt vanaf het tweede jaar na je studie.', 'Je betaalt dan minstens € 500 per jaar terug. In je hele studie kan je hoogstens € 5.000 lenen. Meer dan € 1.500 per jaar kan uitzonderlijk, als je uitlegt waarom.'],
  ['jobprio', 'Voorrang bij een studentenjob', 'Voor wie zelf zocht en moeilijk een studentenjob vindt.', 'Het begint met een gesprek met een adviseur Studentenjobs, die je helpt met zoeken, solliciteren en je cv. Daarna krijg je bij sommige vacatures voorrang.'],
  ['laptop', 'Laptop in bruikleen', 'Gratis voor een academiejaar, met een waarborg van € 125.', 'Voor wie moeilijk een laptop kan kopen of huren. Je haalt hem af bij ICTS. Op het einde van het jaar kan je vragen om hem langer te houden.'],
  ['diagnoz', 'Diagnostisch onderzoek', 'Een tussenkomst voor onderzoek om erkend te worden als student met een functiebeperking.', 'Voor studenten van KU Leuven en LUCA. Studeer je aan UCLL, dan vraag je dit via de <a href="https://intranet.ucll.be/nl/node/40267">website van UCLL</a>.'],
];
export const TITLE = { aanvraag: 'Wat vraag je aan?', gegevens: 'Je gegevens', details: 'Details van je aanvraag', studies: 'Je studies', situatie: 'Je financiële situatie', partner: 'Je partner en kinderen', zelf: 'Je betaalt zelf', kosten: 'Je kosten en inkomsten', ouders: 'Bij wie je ten laste bent', gezin: 'Je gezin', inkomen: 'Inkomen en uitgaven', vragen: 'Vragen en zorgen', documenten: 'Documenten', verklaring: 'Nakijken en doorsturen' };
/** what the questions need to know about a form: what you ask, which parts KU Loket wants to see for that, and the answers that decide which steps follow */
export const ctx = (o) => ({ aan: o.aan, ready: o.ready, fin: o.fin, zelf: o.zelf, dom: o.dom, y: Number(o.y), has: (id) => o.parts.includes(id), route: (id) => o.parts.includes('r:' + id) });
/** the parts of the form for what you ask */
export function steps(c) {
  const l = ['aanvraag']; if (!c.ready) return l; l.push('gegevens'); if (c.route('aanvraagDetail')) l.push('details'); l.push('studies');
  if (c.route('nieuweFinSituatie') && (c.aan.inkomensgegevens !== '2' || ['idHBoxHandtekening', 'idVBoxVoorschotDyn', 'idHBoxLaptop'].some(c.has))) {
    l.push('situatie'); const home = ['ouders', 'gezin', 'inkomen'];
    if (c.fin === '2') l.push('partner'); else if (c.fin === '1') l.push(...home); else if (c.fin === '3') { l.push('zelf'); if (c.zelf === '2' && c.dom === '1') l.push(...home); else if (c.zelf) l.push('kosten'); }
  }
  return [...l, 'vragen', 'documenten', 'verklaring'];
}

/* ---- the questions. type: pick (one of), ticks (any of), yes (a box to tick), text, area, tel, year, money, kids, schools, html */
const COST = { type: 'ticks', k: 'kost', opts: [['kostStudStudiegeldX', 'Studiegeld'], ['kostStudCursusX', 'Boeken en cursussen'], ['kostStudKotX', 'Huisvesting'], ['kostStudVoedingX', 'Voeding'], ['kostStudLaptopX', 'Laptop'], ['kostStudSTherapieX', 'Therapie of diagnostisch onderzoek'], ['kostStudAndereX', 'Andere']], other: ['kostStudAndereX', 'kostStudAndereOmschr', 150], need: 'Duid minstens één kost aan.' };
const INCOME = { type: 'ticks', k: 'ink', opts: [['jobsX', 'Jobs en studentenjobs'], ['leefloonOcmwX', 'Leefloon'], ['invaliditeitsuitkeringX', 'Ziekte- of invaliditeitsuitkering'], ['werkloosheidsuitkeringX', 'Werkloosheidsuitkering'], ['groeipakketX', 'Groeipakket voor mezelf'], ['groeipakketKinderenX', 'Groeipakket voor mijn kinderen'], ['alimentatieInkomenX', 'Alimentatie'], ['studietoelageVGX', 'Studietoelage van de Vlaamse overheid'], ['spaargeldX', 'Spaargeld'], ['anderOnderhoudX', 'Andere']], other: ['anderOnderhoudX', 'anderOnderhoudDetail', 50], need: 'Duid minstens één inkomst aan.' };
const ILL = { k: 'famInvaliditeit66X', type: 'pick', t: 'Heb jij of heeft iemand van je gezin een invaliditeit van meer dan 66%?', opts: YNU }, LEND = [['studiegeld', 'Studiegeld'], ['cursus', 'Boeken en cursussen'], ['kot', 'Huisvesting'], ['laptop', 'Laptop'], ['buitenlandervaring', 'Studie-uitstap, stage of uitwisseling'], ['andere', 'Andere studiekosten']];
const KIDS = `Een kind is ten laste van de ouder bij wie het zijn domicilie heeft, zolang het zelf niet genoeg inkomsten heeft (<a href="https://www.kuleuven.be/stuvo/werkervaring/regelgeving/belastingen-kind-ten-laste">kind ten laste</a>). Studenten met het statuut van zelfstandig student zijn niet meer ten laste van een ouder, ook niet als ze op hetzelfde adres wonen.`;
const deal = (t) => (v) => [{ k: 'verblijfFinAfsprakenX', type: 'pick', t, opts: YNU }, v.verblijfFinAfsprakenX === '1' && { k: 'verblijfFinAfspraken', type: 'text', t: 'Welke afspraken zijn er?', max: 150 }];
const alim = (t = 'Krijgen jij of je ouder alimentatie?') => ({ k: 'alimentatieX', type: 'pick', t, opts: YNU }), other = deal('Zijn er afspraken met je andere ouder over waar je verblijft of over geld?');
const euro = (l) => l.map((n) => [n + '.00', '€ ' + n.replace(/(\d)(\d{3})$/, '$1.$2')]);

/** the questions you see at a step, given your answers so far */
export const ASK = {
  gegevens: (v, c) => [{ k: 'telefoonNr', type: 'tel', t: 'Gsm of telefoon', opt: true, max: 30 }, c.has('idBankrekening') && { k: 'bankrekening', type: 'text', t: 'Rekeningnummer', ph: 'BE00 0000 0000 0000', max: 34 }, c.has('idPriveEmail') && { k: 'emailPrive', type: 'email', t: 'E-mailadres buiten KU Leuven', hint: 'Zo kan Stuvo je nog bereiken na je studie.', max: 100, bad: (x) => (/^[^\s@;,]+@[^\s@;,]+\.[A-Za-z]{2,}$/.test(x) ? '' : 'Dit is geen geldig e-mailadres.') }, c.has('idVBoxOpKot') && { k: 'opKotX', type: 'yes', t: 'Ik heb een kot of ben van plan om op kot te gaan' }],
  details: (v, c) => [
    c.has('idVBoxVoorschotDyn') && { head: 'Voorschot', k: 'vs.voorschotBedrag', type: 'pick', t: 'Hoeveel voorschot wil je op je studietoelage?', opts: euro(['250', '500', '750', '1000', '1500']) },
    c.has('idLeningAndere') && { head: 'Lening', k: 'l', type: 'ticks', t: 'Waarvoor leen je?', opts: LEND.map(([k, t]) => ['l.' + k, t]), other: ['l.andere', 'l.andereOmschrijving', 150], need: 'Duid aan waarvoor je leent.' },
    c.has('idLeningAndere') && v['l.laptop'] && { type: 'html', html: 'Je weet dat je bij Stuvo ook gratis een laptop kan lenen of er een kan huren, maar koopt er liever zelf een met deze lening.' },
    c.has('idLeningBedragKT') && { k: 'kt.bedragKt', type: 'money', t: 'Bedrag op korte termijn', hint: 'Hoogstens € 1.500 per academiejaar. Meer kan uitzonderlijk, als je bij “Vragen en zorgen” uitlegt waarom.', max: 4 },
    c.has('idLeningaflossing') && { k: 'kt.maandAfl', type: 'select', t: 'In hoeveel maanden betaal je dat terug?', opts: Array.from({ length: 12 }, (_, i) => [String(i + 1), i ? `${i + 1} maanden` : '1 maand']) },
    c.has('idLeningBedragLT') && { k: 'lt.bedragLt', type: 'money', t: 'Bedrag op lange termijn', hint: 'Hoogstens € 1.500 per academiejaar. Meer kan uitzonderlijk, als je bij “Vragen en zorgen” uitlegt waarom.', max: 4 },
    c.has('idLeningTotaalbedrag') && c.aan.toelage && (c.aan.ktlening || c.aan.ltlening) && { k: 'l.bedragTotaal', type: 'pick', t: 'Krijg je ook een toelage van Stuvo? Mag die dan van je lening af?', opts: YN },
    ...(c.has('idVBoxJobPrio') ? [{ head: 'Studentenjob', k: 'jp.stappenStudJob', type: 'area', t: 'Wat deed je al om een studentenjob te vinden?', max: 1000 }, { k: 'jp.hinderStudJob', type: 'area', t: 'Wat maakt het zoeken moeilijk?', max: 1000 }, { k: 'jp', type: 'ticks', t: 'Welke kosten moet je met een studentenjob betalen?', opts: [['jp.studiegeld', 'Studiegeld'], ['jp.cursus', 'Boeken en cursussen'], ['jp.kot', 'Huisvesting'], ['jp.voeding', 'Voeding'], ['jp.laptop', 'Laptop'], ['jp.therapie', 'Therapie of diagnostisch onderzoek'], ['jp.andere', 'Andere']], other: ['jp.andere', 'jp.andereOmschrijving', 150], need: 'Duid minstens één kost aan.' }] : []),
    ...(c.has('idVBoxDiagnoz') ? [{ head: 'Diagnostisch onderzoek', k: 'dz.contactCoor', type: 'pick', t: 'Had je al contact met een zorgcoördinator van Stuvo of een zorgcoach van LUCA?', opts: YN }, v['dz.contactCoor'] === '1' && { k: 'dz.naamCoor', type: 'text', t: 'Naam van de zorgcoördinator of zorgcoach', max: 150 }, v['dz.contactCoor'] === '2' && { type: 'html', html: 'Neem zo snel mogelijk contact op met een zorgcoördinator of zorgcoach: bij KU Leuven via <a href="https://www.kuleuven.be/stuvo/functiebeperking">Studeren met een functiebeperking</a>, bij LUCA via <a href="https://www.luca-arts.be/nl/aanvraag-speciaal-statuut">Speciaal statuut</a>.' }, { k: 'dz.statusDiagnOnderz', type: 'pick', t: 'Hoever sta je?', opts: [['1', 'Ik meldde me nog niet aan, maar wil weten welke steun er is'], ['2', 'Ik sta op een wachtlijst en bezorg de facturen na het onderzoek'], ['3', 'Mijn onderzoek is begonnen en ik voeg de facturen toe']] }] : []),
  ],
  studies: (v, c) => [
    { type: 'studies' }, { k: 'aanvullendStudies', type: 'area', rows: 2, t: 'Ontbreekt er een studierichting?', hint: 'Schrijf hier de onderwijsinstelling en de studierichting.', opt: true, max: 150 },
    c.has('idVBoxStudOnderbroken') && { k: 'onderbrokenStudiesX', type: 'yes', t: 'Ik heb mijn studies tijdelijk onderbroken' }, c.has('idVBoxStudOnderbroken') && v.onderbrokenStudiesX && { k: 'onderbrokenStudiesMotiv', type: 'area', rows: 2, t: 'Om welke reden?', opt: true, max: 250 },
    { k: 'studiesNVX', type: 'yes', t: 'Ik ben dit academiejaar ook ingeschreven aan een school buiten Vlaanderen' }, v.studiesNVX && { type: 'schools', k: 'schools' },
    ...(c.has('idVBoxStudkosten') ? [{ head: 'Extra studiekosten dit jaar', type: 'html', html: 'Duid aan wat je hebt. Boeken en ander studiemateriaal hoef je niet te vermelden: daarvoor rekent Stuvo een vast bedrag.' }, { k: 'studKostMaProefX', type: 'yes', t: 'Bachelor- of masterproef' }, { k: 'studKostStageX', type: 'yes', t: 'Stage' }, v.studKostStageX && { k: 'studKostStageVervoer', type: 'area', rows: 2, t: 'Vervoer naar je stage', hint: 'Wanneer, hoeveel dagen per week, waar en hoe je gaat.', max: 150 }, v.studKostStageX && { k: 'studKostStageAndere', type: 'area', rows: 2, t: 'Andere kosten van je stage', opt: true, max: 150 }, { k: 'studKostUitstapX', type: 'yes', t: 'Studie-uitstap of excursie' }, v.studKostUitstapX && { k: 'studKostUitstapBedrag', type: 'money', t: 'Hoeveel kost die ongeveer?', max: 9 }, { k: 'studKostErasmusX', type: 'yes', t: 'Erasmus of een ander verblijf in het buitenland' }, { k: 'studKostAndereX', type: 'yes', t: 'Andere' }, v.studKostAndereX && { k: 'studKostAndereOmschr', type: 'area', rows: 2, t: 'Welke kosten?', max: 150 }, v.studKostAndereX && { k: 'studKostAndereBedrag', type: 'money', t: 'Hoeveel is dat ongeveer?', max: 9 }] : []),
  ],
  situatie: () => [{ k: 'financieelStatuut', type: 'pick', t: 'Wat past het best bij jou?', opts: [['1', 'Ik ben ten laste van mijn ouders of iemand anders'], ['3', 'Ik betaal mijn leven en studie grotendeels zelf'], ['2', 'Ik ben gehuwd, woon wettelijk samen of heb kinderen met mijn partner']], info: 'Stuvo kijkt naar je echte situatie. Ben je officieel ten laste, maar betaal je je studie grotendeels zelf, dan telt je eigen inkomen en budget. Twijfel je? Kijk op <a href="https://www.centenvoorstudenten.be">centenvoorstudenten.be</a>.' }],
  partner: () => [{ k: 'studentGehuwdSinds', type: 'year', t: 'Sinds welk jaar zijn jullie gehuwd, wonen jullie samen of hebben jullie kinderen?' }, { k: 'studEigenInkomenX', type: 'pick', t: 'Heb je zelf een inkomen?', opts: YN }, { k: 'StudentPartnerEigenInk', type: 'pick', t: 'Heeft je partner een inkomen?', opts: YN }, { k: 'kindTenLasteX', type: 'kids', t: 'Hebben jij of je partner kinderen ten laste?', info: KIDS }, ILL],
  zelf: (v) => [{ k: 'zelfstStudHist', type: 'pick', t: 'Welke situatie is de jouwe?', opts: [['1', 'Ik was vorig academiejaar ook al zelfstandig of alleenstaand student'], ['3', 'Ik wil laten berekenen of ik dit jaar zelfstandig of alleenstaand student ben'], ['2', 'Ik ben geen zelfstandig of alleenstaand student voor de Vlaamse studietoelage, maar betaal mijn studie grotendeels zelf']], info: 'Je bent <b>zelfstandig student</b> als je niet gehuwd bent, maar zelf genoeg inkomen hebt uit werk of een uitkering. Een eigen adres is niet nodig en volstaat ook niet (<a href="https://centenvoorstudenten.be/info/studietoelagen/financiele-voorwaarden/leefeenheid/zelfstandig-student/">meer uitleg</a>). Wanneer je <b>alleenstaand student</b> bent, lees je <a href="https://centenvoorstudenten.be/info/studietoelagen/financiele-voorwaarden/leefeenheid/alleenstaand-student/">op Centen voor studenten</a>.' }, v.zelfstStudHist === '2' && { k: 'domicilEldersX', type: 'pick', t: 'Is je domicilie bij een ouder of iemand anders?', opts: YN }],
  kosten: () => [{ ...COST, t: 'Welke studie- en leefkosten betaal je zelf?' }, { ...INCOME, t: 'Waarmee betaal je die?' }, { k: 'kindTenLasteX', type: 'kids', t: 'Heb je kinderen ten laste?', info: KIDS }, ILL],
  ouders: (v, c) => [
    { k: 'studTenLasteBij', type: 'pick', t: c.fin === '3' ? 'Bij wie is je domicilie?' : 'Bij wie ben je ten laste en is je domicilie?', opts: [['2', 'Bij mijn beide ouders'], ['1', 'Bij een alleenstaande ouder'], ['3', 'Bij een ouder in een nieuw samengesteld gezin'], ['4', 'Bij iemand anders']] },
    ...(v.studTenLasteBij === '1' ? [{ k: 'burgstPersOnderhoud', type: 'pick', t: 'Je ouder is', opts: [['3', 'Feitelijk of wettelijk gescheiden'], ['4', 'Weduwe of weduwnaar'], ['5', 'Geen van beide']], info: '<b>Feitelijk gescheiden</b>: je ouders hebben na een huwelijk of wettelijke samenwoning een ander domicilie. <b>Wettelijk gescheiden</b>: ze beëindigden ook hun contract.' },
      ...(v.burgstPersOnderhoud === '3' ? [{ k: 'wettScheidAfgerondX', type: 'pick', t: 'Is de wettelijke scheiding afgerond?', opts: YNU }, v.wettScheidAfgerondX === '1' && { k: 'gescheidenWettSinds', type: 'year', t: 'Sinds welk jaar zijn je ouders wettelijk gescheiden?' }, v.wettScheidAfgerondX === '2' && { k: 'gescheidenFeitSinds', type: 'year', t: 'Sinds welk jaar hebben je ouders een ander domicilie?' }] : []), v.burgstPersOnderhoud === '4' && { k: 'weduweSinds', type: 'year', t: 'Sinds welk jaar is je ouder weduwe of weduwnaar?' }, ...(v.burgstPersOnderhoud === '3' || v.burgstPersOnderhoud === '5' ? [alim(), ...other(v)] : [])] : []),
    ...(v.studTenLasteBij === '3' ? [{ k: 'burgstPersOnderhoud', type: 'pick', t: 'Je ouder en diens partner zijn', opts: [['1', 'Gehuwd of wettelijk samenwonend'], ['2', 'Feitelijk samenwonend']], info: '<b>Gehuwd</b> of <b>wettelijk samenwonend</b>: dat is geregeld bij de burgerlijke stand. Is dat niet zo, maar hebben ze samen kinderen? Kies dan ook dit. Hebben ze alleen hetzelfde domicilie, dan zijn ze <b>feitelijk samenwonend</b>.' }, alim(), ...other(v)] : []),
    ...(v.studTenLasteBij === '4' ? [{ k: 'tenLasteBijAndere', type: 'text', t: 'Bij wie woon je?', ph: 'Naam en wat die persoon van je is', max: 150 }, { k: 'tenLasteBijAndereJaar', type: 'year', t: 'Sinds welk jaar woon je daar?' }, alim('Krijg jij alimentatie?'), ...deal('Zijn er afspraken met een ouder over waar je verblijft of over geld?')(v)] : []),
  ],
  gezin: () => [{ k: 'kindTenLasteX', type: 'kids', full: true, t: 'Zijn er in je gezin nog andere kinderen ten laste?', info: KIDS }, ILL],
  inkomen: (v, c) => [
    { k: 'gezinsinkomenGedaaldX', type: 'pick', t: `Is het gezinsinkomen van ${c.y} lager dan dat van ${c.y - 2}?`, opts: YNU }, v.gezinsinkomenGedaaldX === '1' && { k: 'gezinsinkDalingSinds', type: 'year', t: 'Vanaf welk jaar is het gedaald?', from: c.y - 2 }, v.gezinsinkomenGedaaldX === '1' && { k: 'gezinsinkomenGedaaldOpmerk', type: 'text', t: 'Waarom is het gedaald?', max: 250 },
    ...(c.has('idVBoxZelfKost') && !(c.aan.voorschot && !c.aan.toelage && c.fin === '1') ? [{ k: 'zelfKostenDragenX', type: 'pick', t: 'Betaal je een deel van je studie- en leefkosten zelf?', opts: YN }, ...(v.zelfKostenDragenX === '1' ? [{ ...COST, t: 'Welke kosten betaal je zelf?' }, { ...INCOME, t: 'Welke inkomsten heb je?' }] : [])] : []),
  ],
  vragen: (v, c) => [
    (c.has('idTextVragenEnZorgenA') || c.aan.inkomensgegevens === '1') && { type: 'html', html: 'Zijn er kosten of omstandigheden waardoor jullie minder overhouden? Denk aan privétherapie, schuldhulp of medische kosten voor jou of iemand van je gezin. Schrijf dan hoeveel dat ongeveer per maand is, na aftrek van wat je terugkrijgt, en voeg bij de documenten bewijzen van de voorbije maanden toe.' },
    c.has('idTextVragenEnZorgenB') && { type: 'html', html: `<b>Vergeet de verplichte verklaring niet.</b> Vul de <a href="${W}steun/studietoelage-van-de-vlaamse-gemeenschap/verklaring-op-eer-bij-je-aanvraag-voor-studiefinanciering-van-stuvo">verklaring op eer over je studiepunten</a> in en voeg ze bij de volgende stap toe, bij “Andere”.` },
    { k: 'motivatie', type: 'area', rows: 9, t: 'Je vragen of uitleg', opt: true, max: 1000, hint: 'Praat je er liever over? Schrijf dan dat je een telefoontje of een afspraak wil.' },
  ],
  verklaring: (v, c) => [
    { k: 'algemeneVerklaringX', type: 'yes', need: true, t: `Ik, ${v.naam || 'de student'}, bevestig dat deze inlichtingen echt en volledig zijn.` },
    c.has('idHBoxHandtekening') && { k: 'digitaleHandtekening', type: 'yes', need: true, t: 'Krijg ik een toelage, dan laat ik Stuvo weten wanneer ik dit academiejaar andere steun krijg, wil stoppen met mijn studie of niet meedoe aan de examens.', s: 'Stuvo vraagt de toelage terug als je verklaring niet klopt of niet volledig is, of als je dit niet meldt.' },
    c.has('idHBoxLaptop') && { k: 'verklLaptop', type: 'yes', need: true, t: 'Ik weet dat ik € 125 waarborg betaal als ik de laptop afhaal, en dat Stuvo mijn goedkeuring en rekeningnummer aan ICTS doorgeeft.', html: `Lees ook de <a href="${W}steun/bruikleenvoorwaarden-laptop-in-bruikleen">voorwaarden voor de bruikleen</a>: door dit aan te vinken ga je ermee akkoord.` },
    c.has('idHBoxJobPrio') && { k: 'verklJobPrio', type: 'yes', need: true, t: 'Ik weet dat de informatie over mijn zoektocht naar een studentenjob gedeeld wordt met de adviseurs Studentenjobs van Stuvo.' },
    c.has('idHBoxDiagnoz') && { k: 'verklDiagnoz', type: 'yes', need: true, t: 'Ik weet dat Stuvo de zorgcoördinator of zorgcoach kan vragen of ik een aanvraag deed als student met een functiebeperking.' },
    c.has('idHBoxKorting') && v.visibleKorting && { k: 'verklKorting', type: 'yes', t: 'Mijn cursusdienst of kring geeft korting aan wie een toelage van Stuvo krijgt. Laat me weten of ik daar recht op heb.', s: 'Hoeft niet. Kijk op de website van je kring of dit bij jou bestaat.' },
  ],
};
export const ask = (id, v, c) => (ASK[id] ? ASK[id](v, c).filter(Boolean) : []);

/** every field a step can have and what it is when it is empty; a question that went away is emptied when you save */
const bools = (l) => Object.fromEntries(l.map((k) => [k, false])), COSTS = { ...bools(COST.opts.map((x) => x[0])), kostStudAndereOmschr: '' }, INCOMES = { ...bools(INCOME.opts.map((x) => x[0])), anderOnderhoudDetail: '' };
export const EMPTY = {
  gegevens: { telefoonNr: '', bankrekening: '', emailPrive: '', opKotX: false },
  details: { 'vs.voorschotBedrag': '0.00', ...bools(LEND.map((x) => 'l.' + x[0])), 'l.andereOmschrijving': '', 'l.bedragTotaal': '', 'kt.bedragKt': '0.00', 'kt.maandAfl': '', 'lt.bedragLt': '0.00', 'jp.stappenStudJob': '', 'jp.hinderStudJob': '', ...bools(['studiegeld', 'cursus', 'kot', 'voeding', 'laptop', 'therapie', 'andere'].map((k) => 'jp.' + k)), 'jp.andereOmschrijving': '', 'dz.contactCoor': '', 'dz.naamCoor': '', 'dz.statusDiagnOnderz': '' },
  studies: { aanvullendStudies: '', onderbrokenStudiesX: false, onderbrokenStudiesMotiv: '', studiesNVX: false, studKostMaProefX: false, studKostStageX: false, studKostStageVervoer: '', studKostStageAndere: '', studKostUitstapX: false, studKostUitstapBedrag: null, studKostErasmusX: false, studKostAndereX: false, studKostAndereOmschr: '', studKostAndereBedrag: null },
  situatie: { financieelStatuut: '' }, partner: { studentGehuwdSinds: '0000', studEigenInkomenX: '', StudentPartnerEigenInk: '', kindTenLasteX: '', famInvaliditeit66X: '' }, zelf: { zelfstStudHist: '', domicilEldersX: '' }, kosten: { ...COSTS, ...INCOMES, kindTenLasteX: '', famInvaliditeit66X: '' },
  ouders: { studTenLasteBij: '0', burgstPersOnderhoud: '0', wettScheidAfgerondX: '', gescheidenWettSinds: '0000', gescheidenFeitSinds: '0000', weduweSinds: '0000', alimentatieX: '0', verblijfFinAfsprakenX: '', verblijfFinAfspraken: '', tenLasteBijAndere: '', tenLasteBijAndereJaar: '0000' },
  gezin: { kindTenLasteX: '', famInvaliditeit66X: '' }, inkomen: { gezinsinkomenGedaaldX: '', gezinsinkDalingSinds: '', gezinsinkomenGedaaldOpmerk: '', zelfKostenDragenX: '', ...COSTS, ...INCOMES }, vragen: { motivatie: '' }, verklaring: bools(['algemeneVerklaringX', 'digitaleHandtekening', 'verklLaptop', 'verklJobPrio', 'verklDiagnoz', 'verklKorting']),
};
export const blank = (x) => x === undefined || x === null || x === false || /^(0*|0+\.0+)$/.test(String(x).trim());
/** the fields a question writes */
export const keysOf = (q) => (q.type === 'ticks' ? [...q.opts.map((x) => x[0]), q.other[1]] : q.k ? [q.k] : []);
/** what KU Loket has to hear: what you changed, and empty for what is not asked any more */
export function changes(id, base, v, c) {
  const seen = new Set(ask(id, v, c).flatMap(keysOf)), o = {};
  Object.entries(EMPTY[id] || {}).forEach(([k, none]) => { const x = seen.has(k) && !blank(v[k]) ? v[k] : none; if (!(blank(x) && blank(base[k])) && x !== base[k]) o[k] = x; });
  return o;
}
const born = (d) => { const t = /^(\d{4})(\d\d)(\d\d)$/.exec(d || ''), x = t && new Date(+t[1], t[2] - 1, +t[3]); return !!x && +t[1] > 1900 && x.getMonth() === t[2] - 1 && x.getTime() <= now(); };
/** what is wrong with a child: '' or what is missing */
export const badKid = (x, full) => (!born(x.born) ? 'Vul een geboortedatum in.' : !full ? '' : !x.alim || !x.study || (x.study === '1' && (!x.kot || !x.help)) ? 'Beantwoord elke vraag.' : x.study === '1' && x.help === '1' && !x.name.trim() ? 'Vul de naam in.' : '');
/** what is missing at a question, or '' */
export function wrong(q, v) {
  const x = v[q.k], year = new Date(now()).getFullYear();
  switch (q.type) {
    case 'pick': case 'select': return q.opts.some((o) => o[0] === x) ? '' : 'Kies een antwoord.';
    case 'ticks': return !q.opts.some((o) => v[o[0]]) ? q.need : v[q.other[0]] && !String(v[q.other[1]] || '').trim() ? 'Schrijf erbij wat je met “Andere” bedoelt.' : '';
    case 'yes': return q.need && !x ? 'Vink dit aan om door te gaan.' : '';
    case 'year': return /^\d{4}$/.test(x || '') && +x >= (q.from || 1900) && +x <= year ? '' : `Vul een jaar in${q.from ? ` vanaf ${q.from}` : ''}, bijvoorbeeld ${year - 1}.`;
    case 'money': return blank(x) || !/^\d+([.,]\d{1,2})?$/.test(String(x)) ? 'Vul een bedrag in.' : '';
    case 'kids': return x !== '1' && x !== '2' ? 'Kies een antwoord.' : x === '1' ? (!(v.kids || []).length ? 'Voeg een kind toe.' : v.kids.map((k) => badKid(k, q.full)).find(Boolean) || '') : '';
    case 'schools': return !(v.schools || []).length ? 'Voeg een school toe.' : v.schools.some((s) => !s.name.trim() || !/^\d{1,3}$/.test(s.sp)) ? 'Vul bij elke school de naam en het aantal studiepunten in.' : '';
    case 'text': case 'area': case 'tel': case 'email': return !String(x || '').trim() ? (q.opt ? '' : 'Vul dit in.') : q.bad ? q.bad(x) : '';
    default: return '';
  }
}
export const missing = (id, v, c) => ask(id, v, c).map((q) => [q, wrong(q, v)]).filter((x) => x[1]);
/** the name of a question in a list */
export const nameOf = (q) => (q.t || (q.type === 'schools' ? 'Scholen buiten Vlaanderen' : 'Een vraag')).replace(/\?$/, '');
/** something half filled in, that cannot be kept for later either */
export const halfway = (id, v, c) => ask(id, v, c).filter((q) => (q.type === 'kids' ? v[q.k] === '1' && (v.kids || []).some((x) => badKid(x, q.full)) : q.type === 'schools' ? (v.schools || []).length && wrong(q, v) : ['money', 'year', 'email'].includes(q.type) && !blank(v[q.k]) && wrong(q, v)));

const D8 = (s) => (/^\d{8}$/.test(s) ? `${s.slice(6)}-${s.slice(4, 6)}-${s.slice(0, 4)}` : s), of = (l, x) => (l.find((o) => o[0] === x) || [])[1] || '';
/** your answer to a question in words */
export function said(q, v) {
  const x = v[q.k];
  switch (q.type) {
    case 'pick': case 'select': return of(q.opts, x);
    case 'ticks': return q.opts.filter((o) => v[o[0]]).map((o) => (o[0] === q.other[0] && v[q.other[1]] ? `${o[1]} (${v[q.other[1]]})` : o[1])).join(', ');
    case 'yes': return x ? 'Ja' : '';
    case 'money': return blank(x) ? '' : `€ ${String(x).replace('.', ',')}`;
    case 'kids': return x === '1' ? `Ja: ${(v.kids || []).map((k) => [k.name, 'geboren op ' + D8(k.born), k.study === '1' && 'studeert', k.alim === '1' && 'krijgt alimentatie'].filter(Boolean).join(', ')).join(' · ')}` : of(YN, x);
    case 'schools': return (v.schools || []).map((s) => `${s.name} (${s.sp} studiepunten)`).join(' · ');
    case 'year': return blank(x) ? '' : x;
    default: return String(x || '');
  }
}
