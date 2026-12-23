/* StudyTracker: your courses of this week on the left, and the hours you put in one of them on the right. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, IconBtn, Modal, Opt, Seg, Skel, Switch } from '../kit.jsx';
import { Pick } from '../hours.jsx';
import { failed, Oops } from '../parts.jsx';
import { useCourses } from '../shell.jsx';
import { api, H, mutate, refresh, useData } from '../store.js';
import { addDays, cvars, cx, dMid, fromYmd, monday, now, weekNo, ymd } from '../util.js';

const HELP = 'https://www.kuleuven.be/onderwijs/onderwijskwaliteit/faq-studytracker', GRAPHS = 'https://webwsp.aps.kuleuven.be/sap/bc/ui2/flp?sap-language=NL#zr_0439-display';
const text = (n) => (n >= 60 ? `${Math.floor(n / 60)} u${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}` : `${n} min`), sum = (c) => c.kinds.reduce((a, k) => a + k.min, 0), STEPS = [15, 30, 60, 120];
const read = (mon) => ['~tijd:' + mon, () => api.tracker.week(mon)];

/** which courses you keep track of, and how much one press on the button adds */
function Setup({ data, onClose, reload }) {
  const [busy, setBusy] = useState(''), [step, setStep] = useState(data.step);
  const flip = async (c) => { setBusy(c.id); try { await api.tracker.follow(c.id, !c.on); mutate('tijdvakken', (d) => ({ ...d, list: d.list.map((x) => (x.id === c.id ? { ...x, on: !c.on } : x)) })); reload(); } catch (e) { failed(e); } setBusy(''); };
  const save = async (n) => { const was = step; setStep(n); try { await api.tracker.setStep(n); mutate('tijdvakken', (d) => ({ ...d, step: n })); } catch (e) { setStep(was); failed(e); } };
  return (
    <Modal title="Instellingen van StudyTracker" onClose={onClose} width={520} foot={<Btn kind="pri" onClick={onClose}>Klaar</Btn>}>
      <Opt t="Tijd per keer" s="Zoveel komt erbij met één druk op de knop"><Pick label="Tijd per keer" value={step} items={[...new Set([...STEPS, 45, 90, step])].sort((a, b) => a - b).map((n) => [n, text(n)])} onChange={(v) => save(+v)} /></Opt>
      <h3 class="tk-h3">Van welke vakken houd je tijd bij?</h3>
      {data.list.length ? data.list.map((c) => <Opt key={c.id} t={c.t} s={c.code}>{busy === c.id ? <i class="spin" /> : null}<Switch on={c.on} label={c.t} onChange={() => !busy && flip(c)} /></Opt>) : <p class="sub">KU Loket toont geen vakken voor jou.</p>}
    </Modal>
  );
}
/** the weeks before this one, each as long as the time you noted */
function Weeks({ mon, go }) {
  const l = Array.from({ length: 5 }, (_, i) => ymd(addDays(fromYmd(mon), -7 * i))), d = l.map((m) => useData(...read(m), 6e5)), n = d.map((x) => (x.data || []).reduce((a, c) => a + sum(c), 0)), top = Math.max(60, ...n);
  return <div class="tk-w"><h3>De laatste weken</h3>{l.map((m, i) => <button type="button" key={m} class={cx(!i && 'on')} onClick={() => go(m)}><span>Week {weekNo(fromYmd(m))}</span><i><em style={{ width: `${(n[i] / top) * 100}%` }} /></i><b>{d[i].loading ? '' : n[i] ? text(n[i]) : 'niets'}</b></button>)}</div>;
}

export function Tracker() {
  const [mon, setMon] = useState(ymd(monday(now()))), [cur, setCur] = useState(''), [set1, setSet] = useState(false), [step, setStep] = useState(0), [busy, setBusy] = useState('');
  const all = useData('tijdvakken', () => api.tracker.courses(), 36e5), [key, fn] = read(mon), wk = useData(key, fn, 6e4), { data: mine } = useCourses();
  const color = (c) => ((mine || []).find((x) => x.code && x.code.toUpperCase() === c.code.toUpperCase()) || {}).color || 0;
  const list = wk.data || [], c = list.find((x) => x.id === cur) || list[0], full = list.length > 0 && list.every((x) => x.done), by = step || (all.data || {}).step || 30, this1 = ymd(monday(now())), none = all.data && !all.data.list.some((x) => x.on);
  const patch = (id, f) => mutate(key, (l) => l.map((x) => (x.id === id ? f(x) : x)));
  const act = async (name, f, g) => { setBusy(name); try { await f(); g(); } catch (e) { failed(e, 'Bewaren is niet gelukt.'); refresh(key, fn); } setBusy(''); };
  const add = (k, n) => { const real = n < 0 ? -Math.min(-n, k.min) : n; if (real) act(k.id + (n < 0 ? '-' : '+'), () => api.tracker.add(c, k, real), () => patch(c.id, (x) => ({ ...x, kinds: x.kinds.map((y) => (y.id === k.id ? { ...y, min: y.min + real } : y)) }))); };
  return (
    <div class="lf sr">
      <header class="lf-h"><a class="ib" href={H('/loket')} title="Terug naar KU Loket" aria-label="Terug"><I.ArrowLeft size={20} /></a><div class="m"><h1>StudyTracker</h1><small>Bijhouden hoeveel tijd je aan een vak besteedt</small></div><Btn kind="ghost" small icon={I.HelpCircle} href={HELP} newTab>Uitleg</Btn><Btn kind="ghost" small icon={I.TrendingUp} href={GRAPHS} newTab>Grafieken</Btn><Btn small icon={I.SlidersHorizontal} disabled={!all.data} onClick={() => setSet(true)}>Vakken kiezen</Btn></header>
      <div class="sr-b">
        <div class="sr-l scroll">
          <div class="tk-n"><IconBtn icon={I.ChevronLeft} label="Vorige week" onClick={() => setMon(ymd(addDays(fromYmd(mon), -7)))} /><span class="m"><b>{mon === this1 ? 'Deze week' : `Week ${weekNo(fromYmd(mon))}`}</b><small>{dMid(fromYmd(mon))} tot {dMid(addDays(fromYmd(mon), 6))}</small></span><IconBtn icon={I.ChevronRight} label="Volgende week" onClick={() => setMon(ymd(addDays(fromYmd(mon), 7)))} disabled={mon >= this1} /></div>
          {wk.loading ? <Skel n={5} h={54} /> : wk.err ? <Oops title="Je uren laden niet" err={wk.err} reload={wk.reload} /> : list.map((x) => <button type="button" key={x.id} class={cx('tk-c', x === c && 'on')} onClick={() => setCur(x.id)}><i class="sqr" style={cvars(color(x))} /><span class="m"><b>{x.t}</b><small>{x.done ? 'Volledig ingevuld' : x.code}</small></span>{x.done ? <I.Check size={16} /> : null}<em>{text(sum(x))}</em></button>)}
          {list.length ? <Btn kind={full ? 'soft' : 'pri'} icon={full ? I.Undo2 : I.CheckCheck} busy={busy === 'week'} onClick={() => act('week', () => api.tracker.weekDone(mon, !full), () => mutate(key, (l) => l.map((x) => ({ ...x, done: !full }))))}>{full ? 'Week weer openzetten' : 'Deze week is volledig'}</Btn> : null}
        </div>
        <div class="tk-r scroll">
          {wk.loading || all.loading ? <Skel n={4} h={64} /> : !c ? <Empty icon={I.Timer} title={none ? 'Je houdt nog geen vakken bij' : 'Niets in te vullen'} action={all.data ? <Btn kind="pri" onClick={() => setSet(true)}>Vakken kiezen</Btn> : null}>{none ? 'Kies van welke vakken je de tijd wil bijhouden. Daarna vul je per week in hoelang je eraan werkte.' : 'KU Loket heeft voor deze week geen vakken om in te vullen.'}</Empty> : <>
            <div class="tk-t"><i class="sqr" style={cvars(color(c))} /><h2>{c.t}</h2><span class="sp" /><b>{text(sum(c))}</b></div>
            <div class="tk-s"><span class="sub small">Per druk op de knop</span><Seg label="Tijd per keer" value={by} onChange={setStep} items={[...new Set([...STEPS, by])].sort((a, b) => a - b).map((n) => ({ id: n, label: text(n) }))} /></div>
            {c.kinds.map((k) => <div class="tk-k" key={k.id}><span class="m"><b>{k.t}</b></span><IconBtn icon={I.Minus} label={`${text(by)} minder`} disabled={!k.min || !!busy} onClick={() => add(k, -by)} /><em>{text(k.min)}</em><IconBtn icon={I.Plus} label={`${text(by)} meer`} disabled={!!busy} onClick={() => add(k, by)} /></div>)}
            <Opt t="Volledig ingevuld" s="Je hebt alles van deze week genoteerd voor dit vak"><Switch on={c.done} label="Volledig ingevuld" onChange={(v) => act('af', () => api.tracker.done(c, v), () => patch(c.id, (x) => ({ ...x, done: v })))} /></Opt>
            <Weeks mon={mon} go={setMon} />
          </>}
        </div>
      </div>
      {set1 ? <Setup data={all.data} onClose={() => setSet(false)} reload={() => refresh(key, fn)} /> : null}
    </div>
  );
}
