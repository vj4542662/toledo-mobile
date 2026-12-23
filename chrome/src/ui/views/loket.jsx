/* KU Loket: every student screen in plain words, and the screens themselves inside our frame. */
import { useEffect, useState } from 'preact/hooks';
import { LOKET, loketById, loketTo } from '../apps.js';
import { Btn, Empty, Find, I } from '../kit.jsx';
import { Page } from '../parts.jsx';
import { api, H } from '../store.js';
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

const Wiz = ({ steps, cur }) => <ol class="wiz">{steps.list.map((s, n) => <li key={s.id} class={cx(s === cur && 'on', steps.P[s.id].ok && 'ok')}><a href={H('/isp/' + s.id)}><i>{steps.P[s.id].ok ? <I.Check size={14} /> : n + 1}</i>{s.t}</a></li>)}</ol>;
/** the four steps of the ISP, above each of them */
export const StepBar = ({ steps, cur }) => <header class="lf-h"><a class="ib" href={H('/isp')} title="Terug naar Mijn ISP" aria-label="Terug"><I.ArrowLeft size={20} /></a><Wiz steps={steps} cur={cur} /><Ask to="isp">Vragen over je ISP</Ask></header>;

export function LoketFrame({ app, tab }) {
  const x = loketById(app), [wait, setWait] = useState(true), [src, setSrc] = useState(''), name = (x && x.n) || 'KU Loket';
  useEffect(() => { let on = true; Promise.resolve(api.beforeLoket && api.beforeLoket()).catch(() => {}).then(() => { if (on) setSrc(loketUrl(app, tab)); }); return () => { on = false; }; }, [app, tab]);
  useEffect(() => { const t = setTimeout(() => setWait(false), 12e3); return () => clearTimeout(t); }, []);
  if (x && x.web) return <Empty icon={x.i} title={x.n} action={<Btn kind="pri" icon={I.ExternalLink} href={x.web} newTab>Openen</Btn>}>KU Loket toont dit op een andere site. Het opent in een nieuw tabblad.</Empty>;
  return (
    <div class="lf">
      <header class="lf-h">
        <a class="ib" href={H('/loket')} title="Terug naar KU Loket" aria-label="Terug"><I.ArrowLeft size={20} /></a><div class="m"><h1>{name}</h1><small>{x && x.d}</small></div>
        <Btn kind="line" small icon={I.ExternalLink} href={loketUrl(app, tab)} newTab>Nieuw tabblad</Btn>
      </header>
      <div class="lf-f">
        {api.demo ? <Empty icon={x ? x.i : I.IdCard} title={name}>In de extensie staat hier het scherm van KU Loket zelf.</Empty> : src ? <iframe src={src} title={name} onLoad={() => setWait(false)} /> : null}
        {wait && !api.demo ? <div class="lf-w"><i class="spin" />KU Loket wordt geopend</div> : null}
      </div>
    </div>
  );
}
