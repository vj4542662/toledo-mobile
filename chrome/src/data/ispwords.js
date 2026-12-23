/* What KU Loket says about your courses and series. It sends a code; the sentence stands in its own screen. Here in plain words: [title, text].
   {0} becomes the course it is about. */
const TECH = ['Technisch probleem', 'KU Loket heeft een technische fout. Probeer het later opnieuw.'], NOT = ['Dit vak wordt niet gegeven', 'Dit jaar wordt {0} niet aangeboden. Je kan het niet toevoegen.'];
const WORDS = {
  SAVE_DuplicateOposAttempted: ['Twee keer hetzelfde vak', 'Je koos twee vakken die gelijk zijn ({0}). Kies er één van.'],
  SAVE_IllegalAction: ['Dit mag niet', 'KU Loket laat deze wijziging niet toe.'],
  SAVE_Sequentiality: ['Je moet eerst een ander vak halen', 'Je mag {0} nog niet opnemen, want je voldoet niet aan de volgtijdelijkheid. In de ECTS-fiche staat wat je eerst nodig hebt. Je ISP-verantwoordelijke laat dit alleen toe met een goede reden.'],
  SAVE_ProgressRequirements: ['Je hebt nog niet genoeg studiepunten', 'Je mag {0} nog niet opnemen, want je voldoet niet aan de voortgangsvereisten. In de ECTS-fiche staat wat er nodig is. Je ISP-verantwoordelijke laat dit alleen toe met een goede reden.'],
  SAVE_CreditDifferentProgramme: ['Je hebt dit vak al gehaald', 'In een andere opleiding haalde je al een credit voor {0} of een gelijk vak. Kies een ander keuzevak of vraag een vrijstelling aan.'],
  SAVE_BookingDifferentProgramme: ['Dit vak staat ook in je andere ISP', 'Je nam {0} ook op in een andere opleiding. Is dat niet de bedoeling, vink het hier dan uit.'],
  SAVE_IBookingDifferentProgramme: ['Een gelijk vak staat in je andere ISP', 'In een andere opleiding volg je al een vak dat gelijk is aan {0}. Voeg het ook hier toe.'],
  SAVE_Fase1Failed: ['Alleen vakken van fase 1', 'Je mag nu alleen vakken van fase 1 opnemen.'],
  SAVE_HasPartialResult: ['Je hebt al een deelresultaat', 'Voor {0} is al een (deel)resultaat ingegeven. Je kan het niet meer weghalen.'],
  SAVE_ISP_STUDENT_LOCK: ['Even geduld', 'Je ISP-verantwoordelijke is nu in je ISP bezig. Probeer het later opnieuw.'],
  SAVE_ISP_EVENT_LOCK: ['Even geduld', 'Een medewerker is nu met deze reeksen bezig. Probeer het later opnieuw.'],
  SAVE_TECHERROR: TECH, ECTS_ErrorInData: TECH,
  OPEN_BookedInDifferentProgramme: ['Dit vak staat ook in je andere ISP', 'Je nam {0} al op in een andere opleiding.'],
  OPEN_MoreCreditsInAw: ['Er klopt iets niet met een vak', 'Neem contact op met je ISP-verantwoordelijke over {0}.'],
  OPEN_LessCreditsInAw: ['Er klopt iets niet met een vak', 'Neem contact op met je ISP-verantwoordelijke over {0}.'],
  OPEN_TolleranceAndBooking: ['Je gebruikte al een tolerantie', 'Voor {0} zette je een tolerantie in. Haal het vak weg uit je ISP.'],
  OPEN_BookingPreviouseYear: ['Vorig jaar is nog niet afgesloten', 'Je vakken van vorig academiejaar zijn nog niet definitief afgesloten. Neem contact op met je ISP-verantwoordelijke.'],
  OPEN_NoClassGroup: ['Je hebt nog geen klasgroep', 'Zodra je in een klasgroep zit, kan je je ISP samenstellen.'],
  OPEN_InvalidSpecialisation: ['Je specialisaties gaan niet samen', 'Deze combinatie van specialisaties mag niet in je opleiding.'],
  OPEN_CreditAndBooking: ['Je hebt dit vak al gehaald', 'Voor {0} heb je al een credit. Haal het weg uit je ISP.'],
  OPEN_CC_Status: ['Je aanvraag is nog in behandeling', 'Je krijgt een mail als je vakken zijn goedgekeurd. Pas dan kan je je ISP aanpassen.'],
  OPEN_CC_More_Opos: ['Je hebt meer vakken dan je aanvroeg', 'Deze vakken stonden niet in de goedgekeurde aanvraag van je creditcontract: {0}.'],
  OPEN_CC_Less_Opos: ['Je hebt minder vakken dan je aanvroeg', 'Deze vakken stonden wel in de goedgekeurde aanvraag van je creditcontract: {0}.'],
  AUTO_ObligatedOpoNotBooked: ['Een verplicht vak ontbreekt', 'Vorig jaar slaagde je niet voor {0}. Bespreek met je ISP-verantwoordelijke welk vak je in de plaats neemt.'],
  AUTO_FreelyAddedFailedOpoNotBooked: ['Dit vak moet je opnieuw opnemen', 'Je slaagde niet voor {0}. Neem het opnieuw op, of vervang het door een ander keuzevak als het een keuzevak is.'],
  EVENTSELECTION_EventDeadlinePassed: ['De periode is voorbij', 'De periode om je reeksen te kiezen is voorbij.'],
  SUBMIT_NotSubmitAble: ['Eerst je andere ISP', 'Je moet eerst je andere ISP indienen. Daarna kan dit.'],
  SUBMIT_MissingOlaFreeBooking: ['Er ontbreekt een lesreeks', 'Voor een vak moet je nog een verplichte lesreeks kiezen. Vrije reeksen mogen ook later.'],
  ECTS_TooLong: ['Deze code is te lang', 'Een ECTS-code heeft hoogstens 8 tekens, zoals D0R04A.'],
  ECTS_NotFound: ['Vak niet gevonden', 'Er is geen vak met deze code. Kijk ze nog eens na.'],
  ECTS_DyingOut: NOT, ECTS_NotOffered: NOT, ECTS_ExceptionallyNotOffered: NOT,
  ECTS_Blocked: ['Je mag dit vak niet opnemen', 'Dat komt door een maatregel van studievoortgang.'],
  ECTS_OtherInstitution: ['Een vak van een andere instelling', 'Je kan het niet zelf toevoegen aan je ISP.'],
  ECTS_IdenticalSameProgramme: ['Je hebt dit vak al', 'Je hebt al een credit, vrijstelling of boeking voor dit vak of een gelijk vak.'],
  ECTS_IdenticalDifferentProgramme: ['Je hebt dit vak al', 'In een andere opleiding heb je dit vak of een gelijk vak al. Misschien kan je er een vrijstelling voor vragen, met behoud van je resultaat.'],
  ECTS_IdenticalBDifferentProgramme: ['Je hebt dit vak al', 'In een andere opleiding nam je dit vak of een gelijk vak al op.'],
  ECTS_NotBookableCredit: ['Dit kan niet met een creditcontract', 'Dit vak is niet toegelaten met jouw soort contract.'],
  ECTS_NotBookableExam: ['Dit kan niet met een examencontract', 'Dit vak is niet toegelaten met jouw soort contract.'],
  ECTS_BookedForYou: ['Dit vak kan je niet zelf toevoegen', 'Neem contact op met je ISP-verantwoordelijke.'],
  ECTS_AlreadyInOA: ['Dit vak zit al in je opleiding', 'Vink het aan in de lijst van je vakken.'],
  ECTS_AlreadyAdded: ['Dit vak staat er al bij', 'Vergeet niet te bewaren.'],
  ECTS_PastSemester: ['Dit semester is voorbij', 'Je kan dit vak nu niet meer toevoegen.'],
  ECTS_DuplicateOposAttempted: ['Twee keer hetzelfde vak', 'Je koos twee vakken die gelijk zijn. Kies er één van.'],
  ECTS_NotFlex: ['Dit vak past niet bij je opleiding', 'Het wordt op een andere manier beoordeeld dan de vakken van je opleiding.'],
};
const CODE = /\b(?:SAVE|OPEN|AUTO|ECTS|SUBMIT|EVENTSELECTION)_\w+/;
/** one remark: { code, sev: E stops you, W warns, I tells, t, text } */
export function remark(code, what = '', sev = 'E') {
  const w = WORDS[code] || ['Opmerking van KU Loket', `KU Loket geeft de code "${code}". Vraag je ISP-verantwoordelijke wat er aan de hand is.`], on = what.trim();
  return { code, sev, t: w[0], text: w[1].replace(/ \(\{0\}\)/, on ? ` (${on})` : '').replace('{0}', on || 'dit vak') };
}
/** the header after reading: url-encoded, parts split by "|", each "<number> <code> ... ECTS:<course> <W, I or E>" */
export function remarks(header) {
  let s = String(header || ''); try { s = decodeURIComponent(s); } catch { /* it was not encoded */ }
  const seen = new Set();
  return s.split('|').map((p) => { const c = CODE.exec(p); if (!c || seen.has(p.trim())) return null; seen.add(p.trim()); const x = p.trim(), sev = (/([WIE])\W?$/.exec(x) || [])[1] || 'W', i = x.indexOf('ECTS:'); return remark(c[0], i < 0 ? '' : x.slice(i + 5).replace(/\s*\(?[WIE]\W?$/, ''), sev); }).filter(Boolean).sort((a, b) => 'EWI'.indexOf(a.sev) - 'EWI'.indexOf(b.sev));
}
/** the same, from an answer that refused something */
export function refused(e) {
  const d = ((e || {}).innererror || {}).errordetails, l = Array.isArray(d) ? d : (d && d.results) || [], one = CODE.exec(((e || {}).message || {}).value || '');
  const out = l.map((x) => { const c = CODE.exec(`${x.message || ''} ${x.code || ''}`), t = String(x.target || ''), i = t.indexOf('ECTS:'); return c ? remark(c[0], i < 0 ? '' : t.slice(i + 5), /warn/i.test(x.severity || '') ? 'W' : /info/i.test(x.severity || '') ? 'I' : 'E') : null; }).filter(Boolean);
  return out.length ? out : one ? [remark(one[0])] : [];
}
