/* Kies je lesreeksen: the choices on the left, your week on the right. The week follows what you choose, before anything is kept. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Btn, Empty, I, IconBtn, Note, Skel } from '../kit.jsx';
import { failed, Oops } from '../parts.jsx';
import { useCourses } from '../shell.jsx';
import { api, H, refresh, toast, useData } from '../store.js';
import { addDays, cap, cvars, cx, dDate, dMid, dow, hm, hours, low, monday, now, plural, weekNo } from '../util.js';
import { Grid } from './agenda.jsx';
import { StepBar } from './loket.jsx';

/** what you chose and did not save yet stays while Toledo is open, also when you look at another page in between */
let draft = {};
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const meet = (a, b) => a.start < b.end && b.start < a.end;
const most = (l) => { const n = {}; l.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return Object.entries(n).sort((a, b) => b[1] - a[1]); };
const listed = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);

/** "dinsdag 14:00 – 16:00", or when the first one is if the hours differ from week to week */
export function whenOf(l) {
  if (!l.length) return 'Lesuren nog niet bekend';
  const k = most(l.map((m) => `${dow(m.start)} ${hours(m)}`)), usual = k.filter(([, n]) => n > 1 || l.length === k.length);
  return usual.length && usual.length < 3 ? listed(usual.map(([t]) => t)) : `Wisselende uren, eerste les ${dMid(l[0].start)} om ${hm(l[0].start)}`;
}
/** the courses that are taught at the same moment as these lessons: [course, how often] */
export const clashes = (l, others) => most(l.flatMap((m) => [...new Set(others.filter((o) => meet(m, o)).map((o) => o.title))]));
const clashText = (l, c) => (c.length === 1 && c[0][1] < l.length ? `Valt ${c[0][1]} keer samen met ${c[0][0]}` : `Valt samen met ${listed(c.map(([t]) => t))}`);

export function Series({ steps, cur: step }) {
  const { data, loading, err, reload } = useData('reeksen', () => api.series(), 5 * 6e4), { data: courses } = useCourses();
  const mineOf = (c) => (courses || []).find((x) => x.code && x.code.toUpperCase() === c.code) || {}, color = (c) => mineOf(c).color || 0;
  const sets = useMemo(() => (data ? data.courses.map((c) => ({ ...c, t: mineOf(c).title || c.t })).flatMap((c) => c.parts.flatMap((p) => p.sets.map((s) => ({ ...s, c, p })))) : []), [data, courses]); // KU Loket cuts a long name off
  const ids = sets.flatMap((s) => s.opts.map((o) => o.id)), hrs = useData(ids.length ? 'reeksuren' : null, () => api.seriesTimes(ids), 5 * 6e4);
  const [, redraw] = useState(0), [cur, setCur] = useState(''), [at, setAt] = useState(0), [busy, setBusy] = useState(false);
  const by = useMemo(() => { const m = {}; (hrs.data || []).forEach((x) => { (m[x.opt] = m[x.opt] || []).push(x); }); Object.values(m).forEach((l) => l.sort((a, b) => a.start - b.start)); return m; }, [hrs.data]);
  const was = (s) => s.opts.filter((o) => o.on).map((o) => o.id), val = (s) => { const d = draft[s.id]; return d && d.every((k) => s.opts.some((o) => o.id === k)) ? d : was(s); }; // a series you chose may be gone since
  const picks = sets.filter((s) => s.edit && (s.opts.length > 1 || !was(s).length)), left = picks.filter((s) => !val(s).length), changed = picks.filter((s) => !same(val(s), was(s)));
  const now1 = picks.find((s) => s.id === cur) || left[0], fixed = data ? data.courses.filter((c) => !picks.some((s) => s.c.id === c.id)).length : 0;
  const lesson = (s, o, cls) => (by[o.id] || []).map((m) => ({ ...m, id: `${o.id}-${m.id}`, kind: 'les', title: s.c.t, place: s === now1 ? o.t : `${s.p.t}${s.opts.length > 1 ? ', ' + o.t.toLowerCase() : ''}`, room: null, color: color(s.c), set: s, o, cls }));
  const chosen = sets.flatMap((s) => s.opts.filter((o) => val(s).includes(o.id)).flatMap((o) => lesson(s, o, s === now1 && 'sel')));
  const maybe = now1 ? now1.opts.filter((o) => !val(now1).includes(o.id)).flatMap((o) => lesson(now1, o, cx('ghost', o.full && 'vol'))) : [];
  // the week that opens is the first one with a lesson of the course you are choosing for
  const mine = now1 ? now1.opts.flatMap((o) => by[o.id] || []) : Object.values(by).flat(), first = (l) => { const s = l.map((m) => m.start).sort((a, b) => a - b); return s.find((t) => t >= now()) || s[0] || now(); };
  useEffect(() => { if (hrs.data && !(at && mine.some((m) => m.start >= at && m.start < addDays(at, 7)))) setAt(monday(first(mine))); }, [now1 && now1.id, hrs.data]);
  const mon = at || monday(now()), all = [...chosen, ...maybe], days = Array.from({ length: all.some((x) => x.start >= addDays(mon, 5) && x.start < addDays(mon, 7)) ? 7 : 5 }, (_, i) => addDays(mon, i));

  const choose = (s, o) => {
    if (!data.open || (o.full && !was(s).includes(o.id))) return;
    // a series that is free to choose may also be none, or more than one
    const v = val(s), on = v.includes(o.id); draft = { ...draft, [s.id]: s.must ? [o.id] : on ? v.filter((k) => k !== o.id) : [...v, o.id] }; setCur(s.id); redraw((n) => n + 1);
  };
  const undo = () => { draft = {}; setCur(''); redraw((n) => n + 1); };
  const save = async () => {
    setBusy(true);
    try {
      await api.saveSeries(changed.map((s) => ({ set: s.id, add: val(s).filter((x) => !was(s).includes(x)), drop: was(s).filter((x) => !val(s).includes(x)) })));
      await refresh('reeksen', () => api.series()); draft = {}; setCur(''); toast('Je lesreeksen zijn bewaard');
      if (api.renewLoket) api.renewLoket(); refresh('isp', () => api.isp()); refresh('agenda', () => api.agenda());
    } catch (e) { failed(e, 'Bewaren is niet gelukt. Er is niets gewijzigd.'); }
    setBusy(false);
  };
  const next = steps.list[steps.list.indexOf(step) + 1];

  const choice = (s) => {
    const rest = chosen.filter((x) => x.set !== s);
    return <section class="sr-c" key={s.id}>
      <div class="sr-t"><i class="sqr" style={cvars(color(s.c))} /><span class="m"><b>{s.c.t}</b><small>{s.p.t}{s.must ? '' : ', vrij te kiezen: er mag er meer dan één'}</small></span></div>
      <div role={s.must ? 'radiogroup' : 'group'} aria-label={`${s.c.t}, ${s.p.t}`}>{s.opts.map((o) => {
        const l = by[o.id] || [], on = val(s).includes(o.id), c = clashes(l, rest), room = (most(l.map((m) => m.room).filter(Boolean))[0] || [])[0], no = !data.open || (o.full && !was(s).includes(o.id));
        return <button type="button" role={s.must ? 'radio' : 'checkbox'} aria-checked={on} key={o.id} disabled={no} class={cx('sr-o', !s.must && 'sq', on && 'on')} onClick={() => choose(s, o)}><i>{s.must ? null : <I.Check size={13} />}</i><span class="m"><b>{o.t}</b><small>{hrs.loading ? 'Lesuren worden geladen' : whenOf(l)}</small>{c.length ? <small class="bad"><I.TriangleAlert size={15} />{clashText(l, c)}</small> : null}</span><span class="e">{o.full && !on ? 'Volzet' : room ? <><I.MapPin size={14} />{room}</> : null}</span></button>;
      })}</div>
    </section>;
  };
  const done = (s) => {
    const o = s.opts.filter((x) => val(s).includes(x.id)), l = o.flatMap((x) => by[x.id] || []), c = clashes(l, chosen.filter((x) => x.set !== s));
    return <div class="sr-d" key={s.id}><i class="sqr" style={cvars(color(s.c))} /><span class="m"><b>{s.c.t}</b><small>{s.p.t} · {o.length ? `${listed(o.map((x) => x.t))}${l.length ? ', ' + whenOf(l).replace(/ – .*/, '') : ''}` : 'nog niets gekozen'}</small>{c.length ? <small class="bad"><I.TriangleAlert size={15} />{clashText(l, c)}</small> : null}</span><button type="button" class="lk" onClick={() => setCur(s.id)}>{!data.open ? 'Bekijken' : o.length ? 'Wijzigen' : 'Kiezen'}</button></div>;
  };

  return (
    <div class="lf sr">
      <StepBar steps={steps} cur={step} />
      {loading ? <div class="in"><Skel n={6} h={80} /></div> : err ? <Oops icon={I.CalendarDays} title="Je lesreeksen laden niet" err={err} reload={reload} />
        : !sets.length ? <Empty icon={I.CalendarDays} title="Er zijn nog geen lesreeksen" action={<Btn href={H('/isp/vakken')}>Naar je vakken</Btn>}>Kies eerst je vakken en bewaar ze. Daarna zie je hier welke reeksen er zijn.</Empty> : (
          <div class="sr-b">
            <div class="sr-l scroll">
              <h2>{left.length ? `Nog ${plural(left.length, 'reeks', 'reeksen')} te kiezen` : picks.length ? 'Al je reeksen zijn gekozen' : 'Je hoeft niets te kiezen'}</h2>
              {!data.open ? <Note icon={I.Lock}>Je kan je reeksen nu niet wijzigen.</Note> : data.date && picks.length ? <p class="sub small">Je kan wisselen tot en met {dDate(data.date)}, zolang er plaats is.</p> : null}
              {now1 ? choice(now1) : null}
              {picks.length > (now1 ? 1 : 0) ? <><h3>{left.length > 1 ? 'Je andere vakken' : 'Al gekozen'}</h3>{picks.filter((s) => s !== now1).map(done)}</> : null}
              {fixed ? <p class="sub small sr-f">{fixed === 1 ? 'Eén vak heeft' : `${cap(plural(fixed, 'vak', 'vakken'))} hebben`} maar één reeks. Daar hoef je niets te kiezen.</p> : null}
              {!left.length && !changed.length && next && !steps.P[next.id].ok ? <Btn kind="pri" href={H('/isp/' + next.id)}>Volgende: {low(next.t)}</Btn> : null}
            </div>
            <div class="sr-w">
              <div class="sr-h"><h2>Zo ziet je week eruit</h2><span class="sub small">Week {weekNo(mon)}, vanaf {dMid(mon)}</span><span class="sp" /><span class="prevn"><IconBtn icon={I.ChevronLeft} label="Vorige week" onClick={() => setAt(addDays(mon, -7))} /><IconBtn icon={I.ChevronRight} label="Volgende week" onClick={() => setAt(addDays(mon, 7))} /></span></div>
              {hrs.err ? <Oops title="De lesuren laden niet" err={hrs.err} reload={hrs.reload} /> : <Grid days={days} items={all} still onOpen={(x) => (/ghost/.test(x.cls || '') ? choose(x.set, x.o) : picks.includes(x.set) && setCur(x.set.id))} />}
            </div>
            {changed.length ? <div class="sr-s"><span class="m"><b>{changed.length === 1 ? `${changed[0].c.t}: ${listed(changed[0].opts.filter((o) => val(changed[0]).includes(o.id)).map((o) => o.t.toLowerCase()))}` : `${changed.length} reeksen gewijzigd`}</b><small>Nog niet bewaard</small></span><Btn kind="ghost" onClick={undo} disabled={busy}>Ongedaan maken</Btn><Btn kind="pri" onClick={save} busy={busy}>Bewaren</Btn></div> : null}
          </div>
        )}
    </div>
  );
}
