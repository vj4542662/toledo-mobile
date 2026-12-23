/* Kies je examenmoment: the moments on the left, your exam period on the right, with the days that stay free to study. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Btn, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { failed, Oops, roomText } from '../parts.jsx';
import { useExams } from '../shell.jsx';
import { api, H, refresh, toast, useData } from '../store.js';
import { addDays, cap, cvars, cx, dayDiff, dayNum, dDate, dLong, hm, hours, low, monday, monthS, now, plural, sod } from '../util.js';
import { StepBar } from './loket.jsx';

/** what you chose and did not save yet stays while Toledo is open */
let draft = {};
const EXAMS = () => api.exams();
export function renewExams() { if (api.renewLoket) api.renewLoket(); refresh('isp', () => api.isp()); refresh('agenda', () => api.agenda()); return refresh('exams', EXAMS); }

/** what this moment means between your other exams: [text, how bad: 2 same hour, 1 same day, 0 fine] */
export function between(m, others) {
  const same = others.filter((x) => dayDiff(x.start, m.start) === 0), hit = same.find((x) => x.start < m.end && m.start < x.end);
  if (hit) return [`Op hetzelfde uur als ${hit.title}`, 2];
  if (same.length) return [`Op dezelfde dag als ${same[0].title}`, 1];
  const near = (l) => l.sort((a, b) => Math.abs(a.start - m.start) - Math.abs(b.start - m.start)).find((x) => Math.abs(dayDiff(x.start, m.start)) < 25);
  const prev = near(others.filter((x) => x.start < m.start)), next = near(others.filter((x) => x.start > m.start)), free = (x) => { const n = Math.abs(dayDiff(x.start, m.start)) - 1; return n ? plural(n, 'dag', 'dagen') : 'Geen dag'; };
  return [[prev && `${free(prev)} na ${prev.title}`, next && `${prev ? free(next).toLowerCase() : free(next)} voor ${next.title}`].filter(Boolean).join(', ') || 'Geen ander examen in de buurt', 0];
}
/** the weeks to show; two or more weeks in a row without anything become one line */
export function weeks(times) {
  if (!times.length) return [];
  const s = new Set(times.map((t) => monday(t))), last = Math.max(...s), out = []; let gap = [];
  const close = () => { if (gap.length > 1) out.push({ gap: gap.length }); else gap.forEach((w) => out.push({ w })); gap = []; };
  for (let w = Math.min(...s); w <= last; w = monday(addDays(w, 8))) { if (s.has(w)) { close(); out.push({ w }); } else gap.push(w); }
  return out;
}

export function Moments({ steps, cur: step, id }) {
  const { data: exams, loading, err, reload } = useExams();
  const picks = (exams || []).filter((x) => x.choose || x.swap), key = picks.map((x) => x.id).join('+');
  const opt = useData(key ? 'momenten:' + key : null, async () => Object.fromEntries(await Promise.all(picks.map(async (x) => [x.id, await api.examDays(x.key)]))), 2 * 6e4);
  const [, redraw] = useState(0), [cur, setCur] = useState(id || ''), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false);
  useEffect(() => { if (id) setCur(id); }, [id]);
  const of = (x) => (opt.data || {})[x.id] || [], was = (x) => { const o = of(x); return ((x.start && o.find((m) => m.key.o === x.key.o && m.key.p === x.key.p)) || o.find((m) => m.on) || {}).id || ''; };
  const val = (x) => (of(x).some((m) => m.id === draft[x.id]) ? draft[x.id] : was(x)), // a moment you chose may be gone since
    chosen = (x) => of(x).find((m) => m.id === val(x)), left = picks.filter((x) => !val(x)), changed = picks.filter((x) => val(x) !== was(x));
  const x1 = picks.find((x) => x.id === cur) || left[0] || picks[0];
  // your period as it will be: a moment you chose here counts for the other exams too
  const all = useMemo(() => (exams || []).filter((x) => !x.gone).map((x) => { const m = picks.includes(x) ? chosen(x) : null; return m ? { ...x, ...m, id: x.id } : x; }).filter((x) => x.start), [exams, opt.data, draft, cur]);
  const others = x1 ? all.filter((x) => x.id !== x1.id) : all, mine = x1 ? of(x1) : [], span = mine.map((m) => m.start), a = Math.min(...span), b = Math.max(...span);
  const show = span.length ? others.filter((x) => x.start > addDays(a, -15) && x.start < addDays(b, 15)) : others.filter((x) => x.end > now()), W = weeks([...span, ...show.map((x) => x.start)]);
  const choose = (x, m) => { draft = { ...draft, [x.id]: m.id }; setCur(x.id); redraw((n) => n + 1); };
  const undo = () => { draft = {}; redraw((n) => n + 1); };
  const save = async () => {
    setBusy(true); setAsk(false); const done = [];
    try { for (const x of changed) { await api.chooseExam(chosen(x).key); done.push(x.id); } draft = {}; toast(done.length > 1 ? 'Je examenmomenten zijn bewaard' : 'Je examenmoment is bewaard'); } catch (e) {
      done.forEach((k) => { const { [k]: _, ...r } = draft; draft = r; }); // what went through is no longer a draft
      failed(e, done.length ? `${plural(done.length, 'moment is', 'momenten zijn')} bewaard, de rest niet. Probeer het opnieuw.` : 'Bewaren is niet gelukt. Er is niets gewijzigd.');
    }
    if (done.length) await renewExams(); await opt.reload(); setBusy(false);
  };
  const clash = changed.map((x) => [x, between(chosen(x), all.filter((y) => y.id !== x.id))]).filter(([, [, n]]) => n), next = steps && steps.list[steps.list.indexOf(step) + 1];

  const day = (d) => {
    const ex = others.filter((x) => dayDiff(x.start, d) === 0), ms = mine.filter((m) => dayDiff(m.start, d) === 0), we = [0, 6].includes(new Date(d).getDay());
    return <div key={d} class={cx('em-d', we && 'w', sod(now()) === d && 'now')}><span class="em-n">{dayNum(d)}{dayNum(d) === 1 || new Date(d).getDay() === 1 ? ' ' + monthS(d) : ''}</span>
      {ex.map((x) => <span class="em-e" key={x.id} style={cvars(x.color)} title={`${x.title}, ${hours(x)}`}><b>{x.title}</b><small>{hours(x, '–')}</small></span>)}
      {ms.map((m) => { const on = val(x1) === m.id; return <button type="button" class={cx('em-e', on ? 'on' : 'can')} key={m.id} style={cvars(x1.color)} aria-pressed={on} title={`${x1.title}, ${dLong(m.start)}, ${hours(m)}`} onClick={() => choose(x1, m)}><b>{on ? x1.title : 'Mogelijk'}</b><small>{hours(m, '–')}</small></button>; })}
    </div>;
  };
  const row = (x) => {
    const m = chosen(x), w = m && between(m, all.filter((y) => y.id !== x.id));
    return <div class="sr-d" key={x.id}><i class="sqr" style={cvars(x.color)} /><span class="m"><b>{x.title}</b><small>{m ? `${cap(dLong(m.start))}, ${hours(m)}` : 'nog geen moment'}</small>{w && w[1] ? <small class="bad"><I.TriangleAlert size={15} />{w[0]}</small> : null}</span><button type="button" class="lk" onClick={() => setCur(x.id)}>{m ? 'Wijzigen' : 'Kiezen'}</button></div>;
  };
  const limit = x1 && (x1.choose || x1.swap || {}).until;

  return (
    <div class="lf sr em">
      {steps ? <StepBar steps={steps} cur={step} /> : <header class="lf-h"><a class="ib" href={H('/examens')} title="Terug naar je examens" aria-label="Terug"><I.ArrowLeft size={20} /></a><div class="m"><h1>Kies je examenmoment</h1></div></header>}
      {loading ? <div class="in"><Skel n={6} h={80} /></div> : err ? <Oops icon={I.GraduationCap} title="Je examens laden niet" err={err} reload={reload} />
        : !picks.length && !all.length ? <Empty icon={I.GraduationCap} title="Er zijn nog geen examens om te kiezen" action={next ? <Btn kind="pri" href={H('/isp/' + next.id)}>Volgende: {low(next.t)}</Btn> : <Btn href={H('/examens')}>Naar je examens</Btn>}>Alleen bij sommige opleidingen kies je zelf een moment. Ben je nieuw aan het kiezen voor je ISP? Bewaar dan eerst je vakken.</Empty> : (
          <div class="sr-b">
            <div class="sr-l scroll">
              <h2>{!picks.length ? 'Je hoeft niets te kiezen' : opt.loading ? 'Je momenten worden geladen' : left.length ? `Nog ${plural(left.length, 'examen', 'examens')} te kiezen` : 'Al je examens hebben een moment'}</h2>
              {!picks.length ? <p class="sub small">Je examens krijgen vanzelf een datum. Hiernaast zie je wat er al bekend is.</p> : limit ? <p class="sub small">{x1.start ? 'Wisselen' : 'Kiezen'} kan tot en met {dDate(limit)}. Een moment kan intussen vol geraken.</p> : null}
              {opt.err ? <Oops title="De momenten laden niet" err={opt.err} reload={opt.reload} /> : opt.loading ? <Skel n={3} h={64} /> : x1 ? (
                <section class="sr-c">
                  <div class="sr-t"><i class="sqr" style={cvars(x1.color)} /><span class="m"><b>{x1.title}</b>{x1.note ? <small>{x1.note}</small> : null}</span></div>
                  {mine.length ? <div role="radiogroup" aria-label={'Examenmoment voor ' + x1.title}>{mine.map((m) => {
                    const on = val(x1) === m.id, [w, bad] = between(m, others);
                    return <button type="button" role="radio" aria-checked={on} key={m.id} class={cx('sr-o', on && 'on')} onClick={() => choose(x1, m)}><i /><span class="m"><b>{cap(dLong(m.start))}</b><small>{[hours(m), roomText(m.room), m.group, m.people].filter(Boolean).join(' · ')}</small><small class={bad ? 'bad' : 'em-f'}>{bad ? <I.TriangleAlert size={15} /> : null}{w}</small></span>{m.second ? <Tag>2e kans</Tag> : null}</button>;
                  })}</div> : <Note>KU Loket geeft nu geen momenten waaruit je kan kiezen.</Note>}
                </section>
              ) : null}
              {picks.length > 1 && !opt.loading && !opt.err ? <><h3>Je andere keuzes</h3>{picks.filter((x) => x !== x1).map(row)}</> : null}
              {!left.length && !changed.length && next && !steps.P[next.id].ok && !opt.loading ? <Btn kind="pri" href={H('/isp/' + next.id)}>Volgende: {low(next.t)}</Btn> : null}
            </div>
            <div class="sr-w">
              <div class="sr-h"><h2>Zo ziet je examenperiode eruit</h2></div>
              {W.length ? <div class="em-w scroll"><div class="em-r em-h" aria-hidden="true">{['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((d) => <span key={d}>{d}</span>)}</div>{W.map((r) => (r.gap ? <div class="em-g" key={'g' + r.gap}>{r.gap} weken zonder examens</div> : <div class="em-r" key={r.w}>{Array.from({ length: 7 }, (_, i) => day(addDays(r.w, i)))}</div>))}</div> : <Empty icon={I.CalendarDays} title="Er staat nog niets vast">Zodra je een moment kiest, zie je het hier.</Empty>}
            </div>
            {changed.length ? <div class="sr-s"><span class="m"><b>{changed.length === 1 ? `${changed[0].title}: ${dLong(chosen(changed[0]).start)} om ${hm(chosen(changed[0]).start)}` : `${changed.length} examens gewijzigd`}</b><small>Nog niet bewaard</small></span><Btn kind="ghost" onClick={undo} disabled={busy}>Ongedaan maken</Btn><Btn kind="pri" onClick={() => (clash.length ? setAsk(true) : save())} busy={busy}>Bewaren</Btn></div> : null}
          </div>
        )}
      {ask ? <Modal title="Toch dit moment?" width={460} onClose={() => setAsk(false)} foot={<><Btn onClick={() => setAsk(false)}>Terug</Btn><Btn kind="pri" onClick={save}>Toch bewaren</Btn></>}>{clash.map(([x, [w]]) => <p key={x.id}><b>{x.title}</b>: {w[0].toLowerCase() + w.slice(1)}.</p>)}</Modal> : null}
    </div>
  );
}

/** signing out costs you the exam chance: said before you can do it */
export function SignOut({ x, onClose }) {
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const run = async () => { setBusy(true); try { await api.leaveExam(x.key); toast(`Je bent uitgeschreven voor ${x.title}`); await renewExams(); onClose(); } catch (e) { failed(e, 'Uitschrijven is niet gelukt. Er is niets gewijzigd.'); setBusy(false); } };
  return <Modal title={`Uitschrijven voor ${x.title}`} width={520} onClose={onClose} foot={<><Btn onClick={onClose} disabled={busy}>Niet uitschrijven</Btn><Btn kind="danger" onClick={run} busy={busy} disabled={!sure}>Uitschrijven</Btn></>}>
    <p class="em-p">{cap(dLong(x.start))}, {hours(x)}</p>
    <Note tone="bad" icon={I.TriangleAlert}><b>Je verliest deze examenkans definitief.</b> Je kan je achteraf niet opnieuw inschrijven. Twijfel je? Vraag eerst raad aan je studietrajectbegeleider.</Note>
    <label class="cb em-s"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.currentTarget.checked)} /><i><I.Check size={13} /></i><span>Ik begrijp dat ik deze examenkans verlies.</span></label>
  </Modal>;
}
