/* The whole app: frame and routes. */
import { createElement, render } from 'preact';
import { useEffect, useErrorBoundary, useState } from 'preact/hooks';
import { Btn, Empty, I } from './kit.jsx';
import { Palette, Side, Toast, Top } from './shell.jsx';
import { api, H, onLink, S, set, useS } from './store.js';
import { cx } from './util.js';
import { Agenda } from './views/agenda.jsx';
import { Alma } from './views/alma.jsx';
import { Attesten } from './views/attesten.jsx';
import { Course } from './views/course.jsx';
import { Courses, Enroll } from './views/courses.jsx';
import { Details } from './views/details.jsx';
import { Exams } from './views/exams.jsx';
import { Moments } from './views/moments.jsx';
import { AllGrades } from './views/grades.jsx';
import { AllGroups } from './views/groups.jsx';
import { Faq } from './views/faq.jsx';
import { Home } from './views/home.jsx';
import { Isp } from './views/isp.jsx';
import { Exempt } from './views/exempt.jsx';
import { Facil } from './views/facil.jsx';
import { Loket, LoketElsewhere } from './views/loket.jsx';
import { Statute } from './views/statute.jsx';
import { Stuvo } from './views/stuvo.jsx';
import { Defect } from './views/defect.jsx';
import { Reenrol } from './views/reenrol.jsx';
import { ThesisPage } from './views/thesis.jsx';
import { Survey } from './views/survey.jsx';
import { Substances } from './views/substances.jsx';
import { AllMessages } from './views/messages.jsx';
import { CalLink, Enrolments, Privacy } from './views/mine.jsx';
import { Money } from './views/money.jsx';
import { Notif, Profile, Results, Settings } from './views/more.jsx';
import { Printen } from './views/printen.jsx';
import { Room } from './views/room.jsx';
import { Rooms } from './views/rooms.jsx';
import { Medical, Mobib } from './views/small.jsx';
import { Sport } from './views/sport.jsx';
import { Studieplek } from './views/studieplek.jsx';
import { Study } from './views/study.jsx';
import { Tracker } from './views/tracker.jsx';
import { Updates } from './views/updates.jsx';

const Miss = () => <Empty icon={I.HelpCircle} title="Deze pagina bestaat niet" action={<Btn href={H('/')}>Naar vandaag</Btn>} />;
/** screens of KU Loket that we have ourselves; the others still open in a frame */
const OWN = { zr_1001: Stuvo, zr_1005: Defect, zr_0097: Substances, zr_0171: Survey, zr_0292: ThesisPage, zr_0184: Tracker, zr_0187: Statute, zr_0332: Exempt, zr_0358: Facil, zr_0275: Medical, zr_1010: Mobib, zr_0216: () => <Agenda view="lijst" />, zr_1006: Money, zr_1009: Reenrol, zr_1012: Privacy, zr_1013: Details, zr_1014: CalLink, zr_1015: Rooms, zr_1027: Enrolments };
const ROUTES = {
  '': () => <Home />, agenda: ([v, d]) => <Agenda view={v} day={d} />, updates: ([id]) => <Updates id={id} />, berichten: ([id]) => <AllMessages id={id} />, cijfers: () => <AllGrades />, vakken: () => <Courses />, inschrijven: () => <Enroll />,
  vak: ([pk, tab, id]) => <Course pk={pk} tab={tab || 'inhoud'} id={id} key={pk} />, isp: ([s]) => <Isp step={s} />, examens: ([a, i]) => (a === 'kiezen' ? <Moments id={i} key={i} /> : <Exams />), studie: () => <Study />, groepen: () => <AllGroups />, loket: ([a, t]) => (a === 'zr_0442' ? <Isp step={t === 'communicatie' ? 'contact' : ''} /> : OWN[a] ? createElement(OWN[a], { tab: t, key: a }) : a ? <LoketElsewhere app={a} tab={t} /> : <Loket />), alma: ([s]) => <Alma slug={s} />, sport: ([t]) => <Sport tab={t} />, attesten: () => <Attesten />, printen: () => <Printen />, studieplek: (p) => <Studieplek parts={p} />, lokaal: ([id]) => <Room id={id} key={id} />,
  zoek: ([q]) => <Results q={q} key={q} />, instellingen: ([x]) => <Settings part={x} />, meldingen: () => <Notif />, vragen: ([p, i]) => <Faq part={p} id={i} />, profiel: () => <Profile />,
};
export const TITLES = { '': 'Vandaag', agenda: 'Agenda', updates: 'Updates', berichten: 'Berichten', cijfers: 'Cijfers', vakken: 'Alle vakken', inschrijven: 'Inschrijven', isp: 'Mijn ISP', examens: 'Examens', studie: 'Studievoortgang', groepen: 'Groepswerken', studieplek: 'Studieplek', printen: 'Printen', alma: 'Alma', sport: 'Sport', attesten: 'Attesten', loket: 'KU Loket', zoek: 'Zoeken', instellingen: 'Instellingen', meldingen: 'Meldingen', profiel: 'Mijn profiel', lokaal: 'Lokaal', vragen: 'Veelgestelde vragen' };

function Route() {
  const { path } = useS();
  const [err, reset] = useErrorBoundary();
  const [a, ...rest] = path.split('?')[0].split('/').filter(Boolean).map((x) => x);
  useEffect(() => { if (err) reset(); if (TITLES[a || '']) document.title = TITLES[a || ''] + ' - Toledo'; }, [path]);
  if (err) return <Empty icon={I.Bug} title="Dit scherm liep vast" action={<Btn icon={I.RefreshCw} onClick={reset}>Opnieuw proberen</Btn>}>Je kan de rest gewoon blijven gebruiken. {String((err && err.message) || err).slice(0, 140)}</Empty>;
  return (ROUTES[a || ''] || Miss)(rest);
}
const useMedia = (q) => { const [m, s] = useState(() => matchMedia(q).matches); useEffect(() => { const l = matchMedia(q), f = () => s(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f); }, [q]); return m; };

export function App() {
  const { theme, mini, pal, path, out } = useS();
  const dark = useMedia('(prefers-color-scheme:dark)'), narrow = useMedia('(max-width:1120px)');
  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); set({ pal: !S.pal }); }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.composedPath()[0] || {}).tagName || '') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); set({ pal: true }); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div class={cx('tmx', (theme === 'dark' || ((!theme || theme === 'auto') && dark)) && 'dark', (mini || narrow) && 'mini')} onClick={onLink}>
      <Side /><Top />
      <main class="sheet" key={path.split('/')[1] || 'home'}><Route /></main>
      {pal ? <Palette /> : null}<Toast />
      {out ? <div class="modal-bg"><div class="modal" style={{ width: 420 }} role="alertdialog" aria-modal="true" aria-label="Je bent afgemeld"><Empty icon={I.Lock} title="Je bent afgemeld" action={<div class="oops"><Btn kind="pri" onClick={() => api.signIn && api.signIn()}>Opnieuw aanmelden</Btn><Btn kind="ghost" onClick={() => set({ out: false })}>Later</Btn></div>}>KU Leuven meldt je na een tijd vanzelf af. Je komt daarna terug op deze pagina.</Empty></div></div> : null}
    </div>
  );
}
export const mount = (el) => render(<App />, el);
