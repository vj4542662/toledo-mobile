/* Kies je vakken: everything your programme offers on the left, your own year on the right. Nothing is kept before you save. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Btn, Chip, Empty, Find, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { failed, Oops } from '../parts.jsx';
import { api, H, mutate, refresh, toast, useData, useKept } from '../store.js';
import { cx, flat, low, matches, nf, plural } from '../util.js';
import { StepBar } from './loket.jsx';

/** what you ticked, unticked or added and did not save yet, per ISP. It stays while Toledo is open */
const draft = {}, at = { pid: '' };
const mine = (r) => (draft[r.pid + r.yr] = draft[r.pid + r.yr] || { set: {}, add: [] });
export const SEM = { 1: 'Eerste semester', 2: 'Tweede semester', 0: 'Hele jaar' };
export const useIspCourses = () => useData('ispvakken', () => api.ispCourses(), 5 * 6e4);
/** courses you changed here and did not save yet, for the page where you hand in */
export const unsaved = (l) => (l || []).reduce((n, x) => { const d = draft[x.reg.pid + x.reg.yr]; return n + (d ? changes(x, d).length : 0); }, 0);
const once = (l) => { const s = new Set(); return l.filter((c) => !s.has(c.code) && s.add(c.code)); };
/** [{ c, on }]: how the draft differs from what KU Loket has */
function changes(x, d) { const all = once(flat(x.groups)); return [...all.filter((c) => c.code in d.set && d.set[c.code].on !== isOn(x, c.code)).map((c) => ({ c, on: d.set[c.code].on })), ...d.add.map((c) => ({ c, on: true, extra: true }))]; }
const isOn = (x, code) => flat(x.groups).some((c) => c.code === code && c.on);
/** after something changed in your ISP, every other page follows */
export function renewIsp() { if (api.renewLoket) api.renewLoket(); refresh('isp', () => api.isp()); refresh('reeksen', () => api.series()); refresh('exams', () => api.exams()); refresh('agenda', () => api.agenda()); }

const TONE = { E: 'bad', W: 'warn', I: '' }, ICON = { E: I.TriangleAlert, W: I.TriangleAlert, I: I.Info };
/** KU Loket's remarks on your ISP */
export const Remarks = ({ list }) => list.map((m) => <Note key={m.code + m.text} tone={TONE[m.sev]} icon={ICON[m.sev]}><b>{m.t}.</b> {m.text}</Note>);
/** the student may have more than one ISP */
export const Which = ({ list, cur, onPick }) => (list.length > 1 ? <div class="chips vk-w">{list.map((x) => <Chip key={x.reg.pid} on={x === cur} onClick={() => { at.pid = x.reg.pid; onPick(); }}>{x.reg.name}</Chip>)}</div> : null);
export const whichOf = (l) => (l || []).find((x) => x.reg.pid === at.pid) || (l || [])[0];
/** study points per half year, as a bar */
export function Points({ list }) {
  const sum = (s) => list.filter((c) => c.sem === s && !c.part).reduce((a, c) => a + c.sp, 0), S = [1, 2, 0].map((s) => [s, sum(s)]), tot = S.reduce((a, x) => a + x[1], 0);
  return <div class="vk-p"><b>{nf(tot)} <small>{tot === 1 ? 'studiepunt' : 'studiepunten'}</small></b><div class="vk-bar">{tot ? S.filter(([, n]) => n).map(([s, n]) => <i key={s} class={'s' + s} style={{ flexGrow: n }} />) : null}</div><ul>{S.filter(([s, n]) => n || s).map(([s, n]) => <li key={s}><i class={'s' + s} />{SEM[s]}<span>{nf(n)}</span></li>)}</ul></div>;
}

function Rule({ text }) {
  const [open, setOpen] = useState(false), long = text.length > 150 || text.split('\n').length > 2;
  return <p class={cx('vk-n', long && !open && 'cut')}><span>{text}</span>{long ? <button type="button" class="lk" onClick={() => setOpen(!open)}>{open ? 'Minder tonen' : 'Hele regel lezen'}</button> : null}</p>;
}
const FEW = 9;
function Group({ g, depth = 0, row, show, busy }) {
  const all = flat([g]), own = g.items.filter(show), [more, setMore] = useState(false), on = once(all).filter((c) => row.on(c)).length, few = busy || more || own.length <= FEW + 2;
  // a long list first shows what you have in it; the rest is one click away
  const l = few ? own : own.filter((c, i) => row.on(c) || i < 4), kids = g.kids.filter((k) => flat([k]).some(show));
  if (!own.length && !kids.length) return null;
  return <section class={cx('vk-g', depth && 'sub')}>
    <div class="vk-gh">{depth ? <h4>{g.t}</h4> : <h3>{g.t}</h3>}{on ? <span>{on} gekozen</span> : null}</div>
    {g.note ? <Rule text={g.note} /> : null}
    {l.map(row)}
    {few ? null : <button type="button" class="vk-more" onClick={() => setMore(true)}><I.ChevronDown size={17} />Alle {own.length} vakken tonen</button>}
    {kids.map((k) => <Group key={k.id} g={k} depth={depth + 1} row={row} show={show} busy={busy} />)}
  </section>;
}

/** a course from outside your programme, by its code */
function Free({ x, d, redraw }) {
  const [code, setCode] = useState(''), [got, setGot] = useState(null), [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  const look = async (e) => {
    e.preventDefault(); const c = code.trim().toUpperCase(); if (!c) return;
    const have = once(flat(x.groups)).find((y) => y.code === c); setGot(null); setBad('');
    if (have || d.add.some((y) => y.code === c)) { setBad(have ? `${have.t} staat al in de lijst van je vakken.` : 'Dit vak heb je al toegevoegd.'); return; }
    setBusy(true); try { setGot(await api.findCourse(x.reg, c)); } catch (err) { setBad(err.nl || 'Zoeken is niet gelukt. Probeer het nog eens.'); } setBusy(false);
  };
  return <section class="vk-s"><h3>Een vak van buiten je opleiding</h3>
    <p class="sub small">Mag dat van je opleiding, vul dan de ECTS-code in. Je vindt ze in het <a class="lk" href="https://onderwijsaanbod.kuleuven.be/" target="_blank" rel="noopener">onderwijsaanbod</a>, bijvoorbeeld D0R04A.</p>
    <form class="vk-f" onSubmit={look}><Find value={code} onInput={(v) => { setCode(v); setBad(''); }} placeholder="ECTS-code" /><Btn busy={busy} disabled={!code.trim()} type="submit">Zoeken</Btn></form>
    {bad ? <p class="vk-e">{bad}</p> : null}
    {got ? <div class="vk-r"><span class="m"><b>{got.t}</b><small>{[got.code, SEM[got.sem], plural(got.sp, 'studiepunt', 'studiepunten'), got.org].filter(Boolean).join(' · ')}</small></span><Btn small kind="pri" onClick={() => { d.add.push(got); setGot(null); setCode(''); redraw(); }}>Toevoegen</Btn></div> : null}
  </section>;
}

export function Pick({ steps, cur: step }) {
  const { data, loading, err, reload } = useIspCourses(), isp = useKept('isp');
  const [, draw] = useState(0), redraw = () => draw((n) => n + 1), [q, setQ] = useState(''), [sem, setSem] = useState(null), [ph, setPh] = useState(0), [only, setOnly] = useState(false), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false);
  const x = whichOf(data), d = x ? mine(x.reg) : null, all = useMemo(() => (x ? once(flat(x.groups)) : []), [x]);
  useEffect(() => { setSem(null); setPh(0); setOnly(false); }, [x && x.reg.pid]);
  if (loading || err || !x) return <div class="lf sr"><StepBar steps={steps} cur={step} />{loading ? <div class="in"><Skel n={8} h={64} /></div> : err ? <Oops icon={I.Layers} title="Je vakken laden niet" err={err} reload={reload} /> : <Empty icon={I.Layers} title="Je hebt nog geen ISP voor dit jaar">Je ISP opent zodra je inschrijving actief is.</Empty>}</div>;
  const on = (c) => (c.code in d.set ? d.set[c.code].on : isOn(x, c.code)), diff = changes(x, d), phases = [...new Set(all.map((c) => c.from).filter((n) => n > 0))].sort();
  const flip = (c) => { if (!x.can || !c.can) return; const v = !on(c); if (v === isOn(x, c.code)) delete d.set[c.code]; else d.set[c.code] = { id: c.id, on: v }; redraw(); };
  const chosen = [...all.filter(on), ...d.add], show = (c) => (!q || matches(`${c.t} ${c.code}`, q)) && (sem == null || c.sem === sem) && (!ph || (c.from <= ph && c.to >= ph)) && (!only || on(c)), filt = !!q || sem != null || !!ph || only, any = all.some(show);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.saveCourses(x.reg, { set: Object.entries(d.set).map(([code, v]) => ({ code, id: v.id, on: v.on })), add: d.add });
      d.set = {}; d.add = []; await refresh('ispvakken', () => api.ispCourses()); renewIsp(); toast(r.remarks.some((m) => m.sev !== 'I') ? 'Je vakken zijn bewaard. Lees nog even de opmerkingen.' : 'Je vakken zijn bewaard. Dien je ISP in als je klaar bent.');
    } catch (e) {
      await refresh('ispvakken', () => api.ispCourses()); if (e.remarks) mutate('ispvakken', (l) => (l || []).map((y) => (y.reg.pid === x.reg.pid ? { ...y, remarks: e.remarks } : y)));
      failed(e, 'Bewaren is niet gelukt. Kijk na wat er nu staat.');
    }
    setBusy(false); redraw();
  };
  // a course with lesson series or an exam moment loses those too
  const lose = diff.filter((y) => !y.on), start = () => (lose.length ? setAsk(true) : save());
  const row = (c) => {
    const v = on(c), can = x.can && c.can, was = isOn(x, c.code), Box = can ? 'button' : 'div';
    return <div class={cx('vk-c', v && 'on', !c.can && !v && 'vk-no')} key={c.id}>
      <Box {...(can ? { type: 'button', role: 'checkbox', 'aria-checked': v, onClick: () => flip(c) } : {})} class="vk-b"><i class={cx(!can && 'no')}>{v ? <I.Check size={14} /> : null}</i><span class="m"><b>{c.t}</b><small>{[c.code, SEM[c.sem], c.part ? 'deel van een vak' : '', c.again ? 'je volgde dit al eens' : ''].filter(Boolean).join(' · ')}</small></span></Box>
      {v !== was ? <Tag tone="blue">{v ? 'Nieuw' : 'Weg'}</Tag> : c.tag ? <Tag tone={/^(Behaald|Vrijgesteld|Getolereerd)/.test(c.tag) ? 'green' : ''}>{c.tag}</Tag> : c.must ? <Tag>Verplicht</Tag> : null}
      <em>{c.sp ? `${nf(c.sp)} sp` : ''}</em>{c.url ? <a class="ib" href={c.url} target="_blank" rel="noopener" title="ECTS-fiche openen" aria-label={`ECTS-fiche van ${c.t}`}><I.BookOpen size={17} /></a> : <span class="vk-x" />}
    </div>;
  };
  row.on = on;
  const next = steps.list[steps.list.indexOf(step) + 1], text = isp && isp.status === 'NI' && x.reg.status !== 'GI' ? 'De periode om je ISP te maken is voorbij.' : { IG: 'Je ISP is ingediend.', IB: 'Je ISP is ingediend en wordt bekeken.', GG: 'Je ISP is goedgekeurd.' }[x.reg.status] || '';
  return (
    <div class="lf sr">
      <StepBar steps={steps} cur={step} />
      <div class="sr-b vk">
        <div class="vk-l scroll">
          <div class="vk-t"><h2>Kies je vakken</h2>{x.spec ? <span class="sub small">{x.spec}</span> : null}</div>
          <Which list={data} cur={x} onPick={redraw} />
          {x.reg.off ? <Note icon={I.Lock}>Je ISP is nog niet beschikbaar voor deze opleiding.</Note> : !x.can ? <Note icon={I.Lock}><b>Je kan je vakken nu niet wijzigen.</b> {text}</Note> : null}
          {all.length ? <div class="vk-h"><Find value={q} onInput={setQ} placeholder="Zoek een vak of code" />
            <div class="chips"><Chip on={only} onClick={() => setOnly(!only)}>Gekozen</Chip>{[1, 2, 0].filter((s) => all.some((c) => c.sem === s)).map((s) => <Chip key={s} on={sem === s} onClick={() => setSem(sem === s ? null : s)}>{SEM[s]}</Chip>)}{phases.length > 1 ? phases.map((n) => <Chip key={'f' + n} on={ph === n} onClick={() => setPh(ph === n ? 0 : n)}>Fase {n}</Chip>) : null}</div>
          </div> : null}
          {x.groups.map((g) => <Group key={x.reg.pid + g.id} g={g} row={row} show={show} busy={filt} />)}
          {all.length && !any ? <Empty icon={I.Search} title="Geen vakken gevonden" action={<Btn onClick={() => { setQ(''); setSem(null); setPh(0); setOnly(false); }}>Alles tonen</Btn>}>Zoek op een ander woord of haal een filter weg.</Empty> : null}
        </div>
        <aside class="vk-a scroll">
          <h2>Je programma</h2>
          <Points list={chosen} />
          {diff.length ? <section class="vk-s"><h3>Nog niet bewaard</h3>{diff.map(({ c, on: v, extra }) => <div class="vk-d" key={c.code}><span class={v ? 'plus' : 'min'}>{v ? <I.Plus size={15} /> : <I.Minus size={15} />}</span><span class="m"><b>{c.t}</b><small>{v ? 'komt erbij' : 'gaat weg'}, {nf(c.sp)} sp</small></span><button type="button" class="lk" onClick={() => { if (extra) d.add = d.add.filter((y) => y !== c); else delete d.set[c.code]; redraw(); }}>Terug</button></div>)}</section> : null}
          {x.remarks.length ? <section class="vk-s"><h3>Opmerkingen van KU Loket</h3><Remarks list={x.remarks} /></section> : null}
          {!diff.length && chosen.length && next && x.can ? <Btn kind="pri" href={H('/isp/' + ((steps.list.slice(1).find((s) => steps.P[s.id].ok !== true) || next).id))}>Volgende: {low((steps.list.slice(1).find((s) => steps.P[s.id].ok !== true) || next).t)}</Btn> : null}
          {x.can ? <Free x={x} d={d} redraw={redraw} /> : null}
          <section class="vk-s"><h3>Een vraag over je vakken?</h3><a class="lk" href={H('/isp/contact')}>Vraag het aan je ISP-verantwoordelijke</a></section>
        </aside>
        {diff.length ? <div class="sr-s"><span class="m"><b>{plural(diff.length, 'vak gewijzigd', 'vakken gewijzigd')}</b><small>Nog niet bewaard</small></span><Btn kind="ghost" onClick={() => { d.set = {}; d.add = []; redraw(); }} disabled={busy}>Ongedaan maken</Btn><Btn kind="pri" onClick={start} busy={busy}>Bewaren</Btn></div> : null}
      </div>
      {ask ? <Modal title={lose.length === 1 ? `${lose[0].c.t} weghalen?` : `${lose.length} vakken weghalen?`} width={500} onClose={() => setAsk(false)} foot={<><Btn onClick={() => setAsk(false)}>Terug</Btn><Btn kind="pri" onClick={() => { setAsk(false); save(); }}>Bewaren</Btn></>}>
        {lose.length > 1 ? <ul class="vk-u">{lose.map(({ c }) => <li key={c.code}>{c.t}</li>)}</ul> : null}<p>Koos je hier al een lesreeks of examenmoment voor? Reken er dan op dat je die plaats kwijt bent, ook als je het vak later terug toevoegt.</p>
      </Modal> : null}
    </div>
  );
}
