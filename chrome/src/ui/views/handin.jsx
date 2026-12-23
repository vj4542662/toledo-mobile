/* Dien je ISP in: everything once more on one page, what still stands in the way, and only then the button. Handing in cannot be undone. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Modal, Note, Skel } from '../kit.jsx';
import { failed, Oops } from '../parts.jsx';
import { ISP_STATUS } from '../notices.js';
import { api, H, refresh, toast, useData, useKept } from '../store.js';
import { cx, dDate, nf } from '../util.js';
import { StepBar } from './loket.jsx';
import { Points, Remarks, renewIsp, SEM, unsaved, Which, whichOf } from './pick.jsx';

/** what KU Leuven wants you to confirm, in its own words: these count, so they are not reworded */
const SAY = {
  all: 'Ik bevestig dat ik bovenstaande opleidingsonderdelen wil opnemen in het huidige academiejaar.',
  first: 'Studenten die zich voor het eerst in een bacheloropleiding inschrijven moeten (uitsluitend) het volledige programma van de eerste fase opnemen. Ik bevestig dat ik een aanvraag wil indienen om af te wijken van deze regel.',
  rule: 'Ik bevestig dat ik een aanvraag wil indienen om af te wijken van de volgtijdelijkheidsregels en/of voortgangsvereisten.',
};
const Tick = ({ on, onChange, children }) => <label class="cb em-s"><input type="checkbox" checked={!!on} onChange={(e) => onChange(e.currentTarget.checked)} /><i><I.Check size={13} /></i><span>{children}</span></label>;

export function HandIn({ steps, cur: step }) {
  const { data, loading, err, reload } = useData('~indienen', () => api.handIn(), 0), picks = useKept('ispvakken');
  const [, redraw] = useState(0), [ok, setOk] = useState({}), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false);
  const x = whichOf(data);
  if (loading || err || !x) return <div class="lf sr"><StepBar steps={steps} cur={step} />{loading ? <div class="in"><Skel n={6} h={80} /></div> : err ? <Oops icon={I.IdCard} title="Je ISP laadt niet" err={err} reload={reload} /> : <Empty icon={I.IdCard} title="Je hebt nog geen ISP voor dit jaar" />}</div>;
  const r = x.reg, S = ISP_STATUS[r.status] || {}, sent = r.status === 'IG' || r.status === 'IB' || (r.status === 'GG' && !x.can), need = ['all', x.ask.first && 'first', (x.ask.seq || x.ask.req) && 'rule'].filter(Boolean), left = need.filter((k) => !ok[k]).length, loose = unsaved(picks);
  const todo = steps.list.slice(0, 3).filter((s) => steps.P[s.id].ok === false), stop = x.remarks.some((m) => m.sev === 'E'), can = x.can && !left && !loose;
  const send = async () => {
    setBusy(true);
    try { await api.submitIsp(r, x.ask); setAsk(false); toast('Je ISP is ingediend'); } catch (e) { setAsk(false); failed(e, 'Indienen is niet gelukt. Kijk na of je ISP is ingediend voor je het opnieuw probeert.'); }
    setOk({}); await refresh('~indienen', () => api.handIn()); refresh('ispvakken', () => api.ispCourses()); renewIsp(); setBusy(false);
  };
  return (
    <div class="lf sr">
      <StepBar steps={steps} cur={step} />
      <div class="hi scroll"><div class="hi-g">
        <div>
          <h2>{sent ? 'Dit is je ISP' : 'Kijk je ISP nog eens na'}</h2><p class="sub">{r.name}</p>
          <Which list={data} cur={x} onPick={() => { setOk({}); redraw((n) => n + 1); }} />
          {x.list.length ? [1, 2, 0].map((s) => { const l = x.list.filter((c) => c.sem === s); return l.length ? <section class="hi-s" key={s}><div class="ispl-h"><b>{SEM[s]}</b><span>{nf(l.reduce((a, c) => a + c.sp, 0))} studiepunten</span></div>{l.map((c) => <div class="hi-c" key={c.code}><span class="m"><b>{c.t}</b><small>{[c.code, c.note].filter(Boolean).join(' · ')}</small></span><em>{nf(c.sp)} sp</em></div>)}</section> : null; }) : <Empty icon={I.Layers} title="Nog geen vakken gekozen" action={<Btn kind="pri" href={H('/isp/vakken')}>Vakken kiezen</Btn>} />}
        </div>
        <aside>
          <Points list={x.list} />
          {sent ? <Note icon={I.CircleCheck}><b>{S.t}.</b> {r.status === 'GG' ? 'Je hoeft niets meer te doen.' : 'Je krijgt een mail zodra het is goedgekeurd. Zelf kan je nu niets meer wijzigen.'}</Note>
            : !r.open || r.off ? <Note icon={I.Lock}><b>Je kan je ISP nu niet indienen.</b> {r.until ? 'De periode is niet open.' : ''}</Note> : <>
              {r.until ? <p class="hi-d"><I.Clock size={17} /><span>Indienen kan tot en met <b>{dDate(r.until)}</b>.</span></p> : null}
              {loose ? <Note tone="warn" icon={I.TriangleAlert}><b>Je hebt nog wijzigingen die niet bewaard zijn.</b> <a class="lk" href={H('/isp/vakken')}>Bewaar ze eerst</a>.</Note> : null}
              {todo.map((s) => <Note key={s.id} tone="warn" icon={I.TriangleAlert}><b>{s.t}.</b> {steps.P[s.id].s}. <a class="lk" href={H('/isp/' + s.id)}>Nu doen</a>.</Note>)}
              <Remarks list={x.remarks} />
              {x.list.length ? <div class={cx('hi-b', !x.can && 'off')}>
                {x.can ? need.map((k) => <Tick key={k} on={ok[k]} onChange={(v) => setOk({ ...ok, [k]: v })}>{SAY[k]}</Tick>) : null}
                <Btn kind="pri" disabled={!can} onClick={() => setAsk(true)}>ISP indienen</Btn>
                <p class="sub small">{stop || !x.can ? 'Dat kan nog niet: los eerst op wat hierboven staat.' : left ? 'Vink eerst alles aan om te bevestigen.' : 'Hierna kan je zelf niets meer wijzigen.'}</p>
              </div> : null}
            </>}
          <p class="hi-q"><a class="lk" href={H('/isp/contact')}>Vraag iets aan je ISP-verantwoordelijke</a></p>
        </aside>
      </div></div>
      {ask ? <Modal title="Je ISP nu indienen?" width={500} onClose={() => !busy && setAsk(false)} foot={<><Btn onClick={() => setAsk(false)} disabled={busy}>Nog niet</Btn><Btn kind="pri" onClick={send} busy={busy}>Definitief indienen</Btn></>}>
        <p class="em-p">Je dient {x.list.length} vakken in, samen {nf(x.list.reduce((a, c) => a + c.sp, 0))} studiepunten.</p>
        <Note tone="warn" icon={I.TriangleAlert}><b>Dit is definitief.</b> Daarna kan alleen je ISP-verantwoordelijke nog iets wijzigen{todo.length ? `. Je moet nog dit doen: ${todo.map((s) => steps.P[s.id].s.toLowerCase()).join(', ')}` : ''}.</Note>
      </Modal> : null}
    </div>
  );
}
