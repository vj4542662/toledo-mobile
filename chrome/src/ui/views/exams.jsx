/* Examens: every exam with the days you have to study, where it is, and what you can still choose or change. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Skel } from '../kit.jsx';
import { DateBlock, Oops, Page, Room, roomText } from '../parts.jsx';
import { useExams } from '../shell.jsx';
import { H } from '../store.js';
import { addDays, cap, cvars, cx, dDate, dLong, dayDiff, dayNum, dow, dowS, hm, hours, month, monthS, now, plural, sod } from '../util.js';
import { ics, saveText } from './agenda.jsx';
import { Ask } from './faq.jsx';
import { loketUrl } from './loket.jsx';
import { SignOut } from './moments.jsx';

/** exams that are months apart belong to different periods */
const periods = (l) => l.reduce((out, x) => { const g = out[out.length - 1]; if (g && dayDiff(x.start, g[g.length - 1].start) < 35) g.push(x); else out.push([x]); return out; }, []);
const inMonths = (g) => [...new Set(g.map((x) => month(x.start)))].join(' en ');

export function Exams() {
  const { data, loading, err, reload } = useExams(), [off, setOff] = useState(null);
  const t = now(), all = (data || []).filter((x) => !x.gone), gone = (data || []).filter((x) => x.gone), ex = all.filter((x) => x.start).sort((a, b) => a.start - b.start), open = all.filter((x) => x.choose);
  const up = ex.filter((x) => x.end > t), past = ex.filter((x) => x.end <= t), first = up[0], groups = periods(up);
  const ap = <><Btn icon={I.CreditCard} href={loketUrl('zr_0363')} newTab title="Je examenkaart maak je in KU Loket zelf, in een nieuw tabblad">Examenkaart</Btn>{up.length ? <Btn icon={I.CalendarPlus} onClick={() => saveText('Examens.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toledo voor Chrome//NL', ...up.map((x) => ics({ ...x, title: 'Examen ' + x.title }).split('\r\n').slice(3, -1).join('\r\n')), 'END:VCALENDAR'].join('\r\n'), 'text/calendar')}>In mijn agenda</Btn> : null}</>;
  if (loading) return <Page title="Examens"><Skel n={5} h={80} /></Page>;
  if (err) return <Oops title="Je examens laden niet" err={err} reload={reload} />;
  // the strip: every day from a little before the first exam to the last one of that period
  const strip = []; if (up.length) { const p = groups[0], a = addDays(sod(first.start), -3), b = addDays(sod(p[p.length - 1].start), 1); if (dayDiff(b, a) < 46) for (let d = a; d <= b; d = addDays(d, 1)) strip.push(d); }
  return (
    <Page title="Examens" acts={ap} sub={first ? `Nog ${plural(up.length, 'examen', 'examens')}. Het eerste is ${dayDiff(first.start, t) === 0 ? 'vandaag' : dayDiff(first.start, t) === 1 ? 'morgen' : `op ${dLong(first.start)}, over ${dayDiff(first.start, t)} dagen`}.` : 'Je examenrooster komt hier zodra het bekend is.'}>
      {open.map((x) => <div class="nt" key={x.id} style={{ marginBottom: 14 }}><span class="nt-i"><I.GraduationCap size={22} /></span><div class="m"><b>Kies een examenmoment voor {x.title}</b><p>{x.choose.n ? `${plural(x.choose.n, 'moment is', 'momenten zijn')} mogelijk. ` : ''}Dat kan tot en met {dLong(x.choose.until)}. Een moment kan intussen vol geraken.</p></div><Btn kind="pri" href={H('/examens/kiezen/' + x.id)}>Moment kiezen</Btn></div>)}
      {strip.length ? <div class="xs" aria-hidden="true">{strip.map((d) => { const e = up.filter((x) => dayDiff(x.start, d) === 0)[0]; return <span key={d} class={cx(e && 'e', [0, 6].includes(new Date(d).getDay()) && 'w', dayDiff(d, t) === 0 && 'now')} style={e ? cvars(e.color) : null} title={e ? `${e.title}, ${hours(e)}` : dLong(d)}><small>{dowS(d)[0]}</small><b>{dayNum(d)}</b>{dayNum(d) === 1 || d === strip[0] ? <em>{monthS(d)}</em> : null}</span>; })}</div> : null}
      <div>
          {up.length ? groups.map((g) => <section key={g[0].id}>{groups.length > 1 ? <div class="sec"><h2>{cap(inMonths(g))}</h2><span class="sub small">{plural(g.length, 'examen', 'examens')}</span></div> : null}<div class="xl">{g.map((x, i) => {
            const from = i ? sod(g[i - 1].start) : sod(t), gap = dayDiff(x.start, from) - (i ? 1 : 0), o = x.out && x.out.ok && t >= x.out.from && t <= x.out.until;
            return (
              <div key={x.id} style={cvars(x.color)}>
                {i ? <div class={cx('xg', gap < 2 && 'few')}><span>{gap <= 0 ? 'Geen dag ertussen' : `${plural(gap, 'dag', 'dagen')} om te studeren`}</span></div> : null}
                <div class="xc"><DateBlock t={x.start} /><div class="m"><b>{x.title}</b><small>{cap(dow(x.start))} {x.allDay ? '· uur volgt' : hours(x)}{x.note ? ' · ' + x.note : ''}</small></div><div class="xc-r">{x.room ? [x.room, ...(x.more || [])].map((r) => <Room r={r} key={r.code} />) : <span class="sub">Lokaal volgt</span>}{x.swap ? <a class="lk small" href={H('/examens/kiezen/' + x.id)}>Moment wijzigen kan tot {dDate(x.swap.until)}</a> : null}{o ? <button type="button" class="lk small" onClick={() => setOff(x)}>Uitschrijven kan tot {dDate(x.out.until)}</button> : null}</div>{x.pk ? <a class="ib" href={H('/vak/' + x.pk)} title="Naar het vak" aria-label="Naar het vak"><I.ArrowRight size={19} /></a> : null}</div>
              </div>
            );
          })}</div></section>) : <Empty icon={I.GraduationCap} title="Nog geen examens bekend">Je rooster komt er na de goedkeuring van je ISP, ten laatste vijf weken voor de eerste examenperiode. Bij sommige opleidingen leg je je momenten al vast voor je je ISP indient.</Empty>}
          {past.length ? <section><div class="sec"><h2>Voorbij</h2></div><div class="rows">{past.reverse().map((x) => <div class="rw dim" key={x.id}><DateBlock t={x.start} /><span class="m"><b>{x.title}</b><small>{[hm(x.start), roomText(x.room)].filter(Boolean).join(' · ')}</small></span></div>)}</div></section> : null}
        {gone.length ? <section><div class="sec"><h2>Uitgeschreven</h2></div><div class="rows">{gone.map((x) => <div class="rw dim" key={x.id}><span class="ki" style={{ '--k': 'var(--sub)', width: 44, height: 44 }}><I.X size={20} /></span><span class="m"><b>{x.title}</b><small>Je bent uitgeschreven voor dit examen</small></span></div>)}</div></section> : null}
        {off ? <SignOut x={off} onClose={() => setOff(null)} /> : null}
        <Ask to="examens">Vragen over je examens, zoals verplaatsen of uitschrijven</Ask>
      </div>
    </Page>
  );
}
