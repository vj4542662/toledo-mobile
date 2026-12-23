/* The ECTS sheet of a course, inside the course: what you learn, the lessons and the exam. The words are KU Leuven's own. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Seg, Skel } from '../kit.jsx';
import { Html, Oops } from '../parts.jsx';
import { api, useData } from '../store.js';
import { cx, say } from '../util.js';

const NL = { 'First semester': 'Eerste semester', 'Second semester': 'Tweede semester', 'Both semesters': 'Beide semesters', English: 'Engels', Dutch: 'Nederlands', French: 'Frans', German: 'Duits', Spanish: 'Spaans' }, nl = (t) => NL[t] || t;
const Facts = ({ s }) => { const l = [['Studiepunten', s.sp], ['Semester', nl(s.sem)], ['Contacturen', s.hours], ['Taal', nl(s.lang)]].filter((x) => x[1]); return l.length ? <div class="facts">{l.map(([t, v]) => <span key={t}><small>{t}</small><b>{t === 'Studiepunten' || t === 'Contacturen' ? (/^\d+([.,]\d+)?/.exec(v) || [v])[0] : v}</b></span>)}</div> : null; };
const Card = ({ x, only }) => (
  <section class="ect"><h3>{x.t}{x.code ? <small>{x.code}</small> : null}</h3>
    {[x.sp, x.sem, x.hours, x.lang].some(Boolean) ? <p class="sub">{[x.sp, nl(x.sem), x.hours, nl(x.lang)].filter(Boolean).join(' · ')}</p> : null}
    {x.parts.map((p, i) => <div key={i}>{p.t && !(only && x.parts.length === 1) ? <h4>{p.t}</h4> : null}<Html html={p.html} /></div>)}
    {x.parts.length ? null : <p class="sub">Hier staat verder niets bij.</p>}
  </section>
);
export function Ects({ c }) {
  const { data: s, loading, err, reload } = useData(c.code ? 'ects:' + c.pk : null, () => api.guide(c), 36e5);
  const [k, setK] = useState('vak');
  const own = c.ects ? <Btn icon={I.ExternalLink} href={(s && s.url) || c.ects} newTab>Openen op de website van KU Leuven</Btn> : null;
  if (!c.code) return <Empty icon={I.ScrollText} title="Een community heeft geen ECTS-fiche" />;
  if (loading) return <Skel n={6} h={44} />;
  if (err) return <Oops title="De ECTS-fiche laadt niet" err={err} reload={reload} />;
  if (!s) return <Empty icon={I.ScrollText} title={say(c, 'De fiche van dit vak staat onder een andere code')} action={own}>Op de website van KU Leuven vind je ze wel.</Empty>;
  const T = [['vak', 'Wat je leert', s.sections.length], ['lessen', 'Lessen', s.lessons.length], ['examen', 'Examen', s.exam.length]].filter((x) => x[2]), at = T.some((x) => x[0] === k) ? k : (T[0] || [])[0];
  return (
    <>
      <Facts s={s} />
      <div class="ect-b">{T.length > 1 ? <Seg label="Onderdeel van de fiche" value={at} onChange={setK} items={T.map(([id, label]) => ({ id, label }))} /> : null}<span class="sp" />{own}</div>
      {at === 'vak' ? s.sections.map((x) => <section class="ect" key={x.id}><h3>{x.t}</h3><Html html={x.html} /></section>) : at ? s[at === 'lessen' ? 'lessons' : 'exam'].map((x) => <Card x={x} only={s[at === 'lessen' ? 'lessons' : 'exam'].length === 1} key={x.t + x.code} />) : null}
      <p class={cx('src')}>Dit is de tekst van KU Leuven zelf, in de taal waarin de fiche geschreven is.</p>
    </>
  );
}
