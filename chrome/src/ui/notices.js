/* What a student must not miss: ISP periods, timetable choices, exam moments. Pure, so it can be tested.
   Rules and wording follow KU Leuven's own pages (see SOURCES); dates come from KU Loket. */
import * as I from './icons.js';
import { dayDiff, dDate, dLong, hm, now, plural } from './util.js';

export const SOURCES = {
  isp: 'https://www.kuleuven.be/onderwijs/student/traject/isp',
  ier: 'https://www.kuleuven.be/onderwijs/student/examens/ier/ier',
  start: 'https://www.kuleuven.be/onderwijs/student/pasingeschreven/isp-ier-hoe-zit-dat',
  enroll: 'https://toledo.kuleuven.be/studentenhandleiding-toledo/in-en-uitschrijven',
  dates: 'https://icts.kuleuven.be/docs/at/cm/isp/s/17_isp_overzicht_deadlines',
  plan: 'https://www.kuleuven.be/onderwijs/student/examens/ier/ierschema', // when you may submit, and that a submitted ISP is final
  faq: 'https://www.kuleuven.be/onderwijs/student/traject/hoe-vul-ik-mijn-isp-in',
  closed: 'https://toledo.kuleuven.be/studentenhandleiding-toledo/veelgestelde-vragen',
};
export const ISP_STATUS = {
  NI: { t: 'Nog in te dienen', tone: 'orange' }, IG: { t: 'Ingediend', tone: 'blue' }, IB: { t: 'In behandeling', tone: 'blue' }, GG: { t: 'Goedgekeurd', tone: 'green' }, GI: { t: 'Nog niet beschikbaar', tone: '' },
};
const NAME = { NI: 'Je ISP is niet ingediend', IG: 'Je ISP is ingediend', IB: 'Je ISP is in behandeling', GG: 'Je ISP is goedgekeurd', GI: 'Je ISP is nog niet beschikbaar' };
const days = (n) => (n <= 0 ? 'vandaag nog' : n === 1 ? 'nog tot morgen' : `nog ${n} dagen`);

/** the state of the ISP in one sentence and one next step */
export function ispState(isp, at = now()) {
  if (!isp) return null;
  const n = isp.date ? dayDiff(isp.date, at) : null;
  const second = isp.state === 'open' && isp.opens2 && dayDiff(isp.date, isp.opens2) >= 0; // the period in February
  if (isp.state === 'open' && isp.status === 'NI') return { tone: n <= 7 ? 'bad' : 'warn', open: true, second, n, title: `Je hebt ${days(n)} om je ISP in te dienen`, text: `De deadline is ${dLong(isp.date)}. Daarna sluit het ISP en kan je zelf niets meer wijzigen.`, act: 'Verder met mijn ISP' };
  // KU Leuven: "zodra het ISP is doorgestuurd, is het definitief en kan je zelf geen aanpassingen meer doen"
  if (isp.state === 'open' && isp.status === 'GI') return { tone: 'calm', open: false, n, title: NAME.GI, text: 'Sommige opleidingen openen het later. Je faculteit laat je weten wanneer je kan beginnen.', act: 'ISP bekijken' };
  if (isp.state === 'open' && (isp.status !== 'GG' || !second)) return { tone: 'calm', open: false, sent: true, n, title: NAME[isp.status] || NAME.IG, text: `Dat is definitief: je kan er zelf niets meer aan wijzigen. Klopt er iets niet, contacteer dan je ISP-verantwoordelijke.${!second && isp.opens2 ? ` Vakken van het tweede semester kan je nog wijzigen vanaf ${dDate(isp.opens2)}.` : ''}`, act: 'ISP bekijken' };
  if (isp.state === 'open') return { tone: 'calm', open: true, second, n, title: `Je kan je ISP aanpassen tot en met ${dDate(isp.date)}`, text: 'Alleen vakken van het tweede semester. Vakken van het eerste semester en jaarvakken liggen vast. Wijzig je iets, dien je ISP dan opnieuw in.', act: 'ISP aanpassen' };
  // missed: only the ISP-verantwoordelijke can still help
  if (isp.status === 'NI' && !(isp.state === 'next' && isp.opens1 && isp.date === isp.opens1)) return { tone: 'bad', open: false, n, title: NAME.NI, text: 'De deadline is voorbij en je kan zelf niets meer wijzigen. Contacteer zo snel mogelijk je ISP-verantwoordelijke.', act: 'ISP bekijken' };
  return { tone: 'calm', open: false, n, title: NAME[isp.status] || 'Je ISP', text: isp.state === 'next' ? `Je kan je ISP opnieuw aanpassen vanaf ${dDate(isp.date)}.` : 'Je kan je ISP nu niet zelf aanpassen. Een wijziging vraag je aan je ISP-verantwoordelijke.', act: 'ISP bekijken' };
}

/** what is still open for the ISP, in words: ["1 lesreeks kiezen", "1 examenmoment kiezen"] */
export function ispTodo(isp, exams = [], at = now()) {
  const out = [], total = isp.sp.s1 + isp.sp.s2 + isp.sp.y, ex = exams.filter((x) => x.choose && (!x.choose.until || dayDiff(x.choose.until, at) >= 0)).length;
  if (!total) out.push('je vakken kiezen');
  if (isp.series && isp.series.left > 0 && isp.series.state === 'open') out.push(`${plural(isp.series.left, 'lesreeks', 'lesreeksen')} kiezen`);
  if (ex) out.push(`${plural(ex, 'examenmoment', 'examenmomenten')} kiezen`);
  return out;
}
const join = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1]);

/** notices for the start page, most urgent first */
export function notices({ isp, exams = [] }, at = now()) {
  const out = [], s = ispState(isp, at), todo = isp ? ispTodo(isp, exams, at) : [];
  const busy = s && s.open && isp.status === 'NI';
  if (busy) out.push({ id: `isp-${isp.year}-NI-${isp.date}`, tone: s.tone, icon: I.IdCard, title: s.title, text: `Deadline: ${dLong(isp.date)}. Nog te doen: ${join([...todo, 'indienen'])}.`, act: { t: s.act, p: '/isp' }, rank: 0 });
  else if (s && s.open && s.n <= 14) out.push({ id: `isp-${isp.year}-${isp.status}-${isp.date}`, tone: 'calm', icon: I.IdCard, title: s.title, text: s.text, act: { t: s.act, p: '/isp' }, rank: 3 });
  if (s && !s.open && isp.state === 'next' && s.n >= 0 && s.n <= 14) out.push({ id: `isp-soon-${isp.date}`, tone: 'calm', icon: I.IdCard, title: `Vanaf ${dDate(isp.date)} kan je je ISP aanpassen`, text: 'Dan opent het ISP opnieuw voor vakken van het tweede semester.', act: { t: 'Meer uitleg', p: '/isp' }, rank: 4 });
  // once the ISP is in, open choices still deserve their own notice
  const pick = exams.filter((x) => x.choose && x.choose.until && dayDiff(x.choose.until, at) >= 0);
  if (!busy && pick.length) { const u = Math.min(...pick.map((x) => x.choose.until)); out.push({ id: `ier-${u}-${pick.length}`, tone: 'warn', icon: I.GraduationCap, title: pick.length === 1 ? `Kies nog een examenmoment voor ${pick[0].title}` : `Kies nog ${pick.length} examenmomenten`, text: `Dat kan tot en met ${dDate(u)}. Momenten kunnen vol geraken.`, act: { t: 'Kies een moment', p: '/examens' }, rank: 1 }); }
  if (!busy && isp && isp.series && isp.series.left > 0 && isp.series.state === 'open') out.push({ id: `reeks-${isp.series.left}`, tone: 'calm', icon: I.CalendarDays, title: `Kies nog ${plural(isp.series.left, 'lesreeks', 'lesreeksen')} voor je uurrooster`, text: 'Voor sommige vakken kies je zelf in welke reeks je les volgt.', act: { t: 'Reeks kiezen', p: '/isp/uurrooster' }, rank: 2 });
  const next = exams.filter((x) => x.start && !x.gone && x.start > at).sort((a, b) => a.start - b.start)[0];
  if (next && dayDiff(next.start, at) <= 1) out.push({ id: 'ex-' + next.id, tone: 'warn', icon: I.GraduationCap, title: `${dayDiff(next.start, at) === 0 ? 'Vandaag' : 'Morgen'} examen: ${next.title}${next.allDay ? '' : ', ' + hm(next.start)}`, text: `${next.room ? [next.room.code, next.room.name].filter(Boolean).join(', ') + '. ' : ''}Uur en lokaal kunnen nog wijzigen: kijk de avond ervoor en 's ochtends nog eens na.`, act: { t: 'Bekijk', p: '/examens' }, rank: -1 });
  return out.sort((a, b) => a.rank - b.rank);
}
