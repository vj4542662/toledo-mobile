/* KU Loket: every student screen in plain words, and the screens themselves inside our frame. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { LOKET, loketById, loketTo } from '../apps.js';
import { Btn, Empty, Find, I, IconBtn, Note } from '../kit.jsx';
import { Page } from '../parts.jsx';
import { api, H, refresh } from '../store.js';
import { cx, matches } from '../util.js';
import { Ask } from './faq.jsx';

export const loketUrl = (app, tab) => `https://webwsp.aps.kuleuven.be/sap/bc/ui2/flp?sap-language=NL#${app}-display${tab ? `&/?tab=${tab}` : ''}`;

export function Loket() {
  const [q, setQ] = useState('');
  const G = LOKET.map((g) => ({ ...g, items: g.items.filter((x) => matches(x.n + ' ' + x.d, q)) })).filter((g) => g.items.length);
  return (
    <Page title="KU Loket" sub="Alles wat je bij KU Leuven zelf regelt, op één plek" acts={<div style={{ width: 280 }}><Find value={q} onInput={setQ} placeholder="Wat wil je doen?" /></div>}>
      {G.length ? G.map((g) => <section key={g.g}><div class="sec"><h2>{g.g}</h2></div><div class="lks">{g.items.map((x) => <a class="lkc" key={x.id} {...loketTo(x, H)}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><x.i size={20} /></span><span class="m"><b>{x.n}</b><small>{x.d}</small></span>{x.web ? <I.ExternalLink size={16} class="lkc-x" /> : null}</a>)}</div></section>) : <Empty icon={I.Search} title="Niets gevonden">Probeer een ander woord.</Empty>}
    </Page>
  );
}

/** a picture of KU Loket's course choice for the demo, where the real one cannot load */
function DemoLoket({ cur }) {
  const L = [['Economie en bedrijfseconomie', [['Micro-economie', 8, 1], ['Financiële rapportering', 8, 1], ['Marketingmanagement', 8, 1], ['Kostprijsberekening', 6, 1], ['Internationale economie', 6, 1], ['Openbare financiën', 6, 0]]], ['Kwantitatieve methoden', [['Statistiek II', 8, 1], ['Bedrijfsinformatica', 6, 1], ['Operationeel onderzoek', 6, 0]]]];
  return <div class="dml"><Note icon={I.Eye}>In dit voorbeeld zie je een tekening. In de extensie staat hier het scherm van KU Loket zelf{cur ? `, meteen op "${cur.t}"` : ''}.</Note>{L.map(([t, l]) => <div key={t}><h4>{t}</h4>{l.map(([n, sp, on]) => <div class={cx('dml-r', on && 'on')} key={n}><i>{on ? <I.Check size={14} /> : null}</i><b>{n}</b><span>{sp} sp</span></div>)}</div>)}</div>;
}

const Wiz = ({ steps, cur }) => <ol class="wiz">{steps.list.map((s, n) => <li key={s.id} class={cx(s === cur && 'on', steps.P[s.id].ok && 'ok')}><a href={H('/isp/' + s.id)}><i>{steps.P[s.id].ok ? <I.Check size={14} /> : n + 1}</i>{s.t}</a></li>)}</ol>;
/** the four steps of the ISP above a step that has a screen of its own */
export const StepBar = ({ steps, cur }) => <header class="lf-h"><a class="ib" href={H('/isp')} title="Terug naar Mijn ISP" aria-label="Terug"><I.ArrowLeft size={20} /></a><Wiz steps={steps} cur={cur} /><Ask to="isp">Vragen over je ISP</Ask></header>;

export function LoketFrame({ app, tab, steps, back, title, sub }) {
  const x = loketById(app), el = useRef(null);
  const [wait, setWait] = useState(true), [help, setHelp] = useState(true), [src, setSrc] = useState('');
  useEffect(() => { let on = true; Promise.resolve(api.beforeLoket && api.beforeLoket()).catch(() => {}).then(() => { if (on) setSrc(loketUrl(app, tab)); }); return () => { on = false; }; }, [app, tab]);
  useEffect(() => { const t = setTimeout(() => setWait(false), 12e3); return () => clearTimeout(t); }, []);
  // something may have changed in there: what we show about it is asked again when you go to another step or leave
  useEffect(() => () => { if (/0442|0363/.test(app) && api.renewLoket) setTimeout(() => { api.renewLoket(); refresh('isp', () => api.isp()); refresh('exams', () => api.exams()); refresh('agenda', () => api.agenda()); }, 400); }, [app, tab]);
  if (x && x.web) return <Empty icon={x.i} title={x.n} action={<Btn kind="pri" icon={I.ExternalLink} href={x.web} newTab>Openen</Btn>}>KU Loket toont dit op een andere site. Het opent in een nieuw tabblad.</Empty>;
  const cur = steps && steps.cur, i = cur ? steps.list.indexOf(cur) : -1;
  return (
    <div class="lf">
      <header class="lf-h">
        <a class="ib" href={H(back ? back.p : '/loket')} title={'Terug naar ' + (back ? back.t : 'KU Loket')} aria-label="Terug"><I.ArrowLeft size={20} /></a>
        {steps ? <Wiz steps={steps} cur={cur} /> : <div class="m"><h1>{title || (x && x.n) || 'KU Loket'}</h1><small>{sub || (x && x.d)}</small></div>}
        <IconBtn icon={I.HelpCircle} label="Uitleg bij dit scherm" on={help && !!cur} onClick={() => setHelp(!help)} style={cur ? null : { display: 'none' }} />
        <Btn kind="line" small icon={I.ExternalLink} href={loketUrl(app, tab)} newTab>Nieuw tabblad</Btn>
      </header>
      <div class="lf-b">
        <div class="lf-f">
          {api.demo ? <DemoLoket cur={cur} /> : src ? <iframe ref={el} src={src} title={title || (x && x.n) || 'KU Loket'} onLoad={() => setWait(false)} /> : null}
          {wait && !api.demo ? <div class="lf-w"><i class="spin" />KU Loket wordt geopend</div> : null}
        </div>
        {cur && help ? <aside class="lf-s"><b>Stap {i + 1} van {steps.list.length}</b><h2>{cur.t}</h2><p>{cur.w}</p><p class="small">In KU Loket heet dit "{cur.k}".</p><ul>{cur.tip.map((t) => <li key={t}><I.Check size={16} />{t}</li>)}</ul><div class="lf-n">{steps.list[i + 1] ? <Btn kind="pri" href={H('/isp/' + steps.list[i + 1].id)}>Volgende: {steps.list[i + 1].t.toLowerCase()}</Btn> : <Btn kind="pri" href={H('/isp')}>Terug naar mijn ISP</Btn>}</div></aside> : null}
      </div>
    </div>
  );
}
