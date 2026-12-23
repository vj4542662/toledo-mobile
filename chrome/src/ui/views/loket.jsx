/* KU Loket: every student screen in plain words. */
import { useEffect, useState } from 'preact/hooks';
import { LOKET, loketById, loketTo } from '../apps.js';
import { Btn, Empty, Find, I } from '../kit.jsx';
import { Page } from '../parts.jsx';
import { go, H } from '../store.js';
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

/** an address of KU Loket that has no screen here: another page of ours shows it, or it opens in a new tab. Nothing opens in a frame any more. */
export function LoketElsewhere({ app, tab }) {
  const x = loketById(app), own = x && x.own;
  useEffect(() => { if (own) go(own, true); }, [own]);
  return own ? null : <Empty icon={x ? x.i : I.IdCard} title={x ? x.n : 'KU Loket'} action={<Btn kind="pri" icon={I.ExternalLink} href={(x && x.web) || loketUrl(app, tab)} newTab>Openen</Btn>}>KU Leuven toont dit op een andere site. Het opent in een nieuw tabblad.</Empty>;
}
