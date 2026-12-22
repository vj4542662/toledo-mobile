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
};
export const ISP_STATUS = {
  NI: { t: 'Nog in te dienen', tone: 'orange' }, IG: { t: 'Ingediend', tone: 'blue' }, IB: { t: 'In behandeling', tone: 'blue' }, GG: { t: 'Goedgekeurd', tone: 'green' }, GI: { t: 'Nog niet beschikbaar', tone: '' },
};
const days = (n) => (n <= 0 ? 'vandaag nog' : n === 1 ? 'nog tot morgen' : `nog ${n} dagen`);

/** the state of the ISP in one sentence and one next step */
export function ispState(isp, at = now()) {
  if (!isp) return null;
  const n = isp.date ? dayDiff(isp.date, at) : null;
  const second = isp.state === 'open' && isp.opens2 && dayDiff(isp.date, isp.opens2) >= 0; // the period in February
  if (isp.state === 'open' && isp.status === 'NI') return { tone: n <= 7 ? 'bad' : 'warn', open: true, second, n, title: `Je hebt ${days(n)} om je ISP in te dienen`, text: `De deadline is ${dLong(isp.date)}. Daarna sluit het ISP en kan je zelf niets meer wijzigen.`, act: 'Verder met mijn ISP' };
  if (isp.state === 'open') return { tone: 'calm', open: true, second, n, title: second ? `Je kan je ISP aanpassen tot en met ${dDate(isp.date)}` : `Je ISP staat open tot en met ${dDate(isp.date)}`, text: second ? 'Alleen vakken van het tweede semester. Vakken van het eerste semester en jaarvakken liggen vast.' : (ISP_STATUS[isp.status] || {}).t || '', act: 'ISP aanpassen' };
  if (isp.state === 'next') return { tone: 'calm', open: false, n, title: isp.status === 'GG' ? 'Je ISP is goedgekeurd' : (ISP_STATUS[isp.status] || { t: 'Je ISP' }).t, text: `Je kan je ISP opnieuw aanpassen vanaf ${dDate(isp.date)}.`, act: 'ISP bekijken' };
  return { tone: 'calm', open: false, n, title: isp.status === 'GG' ? 'Je ISP is goedgekeurd' : (ISP_STATUS[isp.status] || { t: 'Je ISP' }).t, text: 'Je kan je ISP nu niet zelf aanpassen. Een wijziging vraag je aan je ISP-verantwoordelijke.', act: 'ISP bekijken' };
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
  const next = exams.filter((x) => x.start && x.start > at).sort((a, b) => a.start - b.start)[0];
  if (next && dayDiff(next.start, at) <= 1) out.push({ id: 'ex-' + next.id, tone: 'warn', icon: I.GraduationCap, title: `${dayDiff(next.start, at) === 0 ? 'Vandaag' : 'Morgen'} examen: ${next.title}${next.allDay ? '' : ', ' + hm(next.start)}`, text: `${next.room ? [next.room.code, next.room.name].filter(Boolean).join(', ') + '. ' : ''}Uur en lokaal kunnen nog wijzigen: kijk de avond ervoor en 's ochtends nog eens na.`, act: { t: 'Bekijk', p: '/examens' }, rank: -1 });
  return out.sort((a, b) => a.rank - b.rank);
}
