/* Financiële gegevens: what is still to pay and how, what each year cost, and the account KU Leuven pays you back on. */
import { useState } from 'preact/hooks';
import { groups, iban } from '../../data/mine.js';
import { Btn, I, Note, Skel, Tag } from '../kit.jsx';
import { Oops, Page } from '../parts.jsx';
import { Card, Edit, Facts, must, okMail, ToLoket } from '../form.jsx';
import { api, mutate, useData } from '../store.js';
import { cx, dDate, nf, now, sod } from '../util.js';
import { loketUrl } from './loket.jsx';

const euro = (n) => `€ ${Math.abs(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
const account = (opt) => (v) => (!String(v || '').trim() ? (opt ? '' : 'Vul een rekeningnummer in.') : iban(v) ? '' : 'Dit rekeningnummer klopt niet. Je vindt het op je bankkaart of in je bankapp. Heb je een rekening van buiten Europa, contacteer dan je studentenadministratie.');

const key = (y) => `~geld:${y.at}:${y.y}`;
function Year({ y }) {
  const [open, setOpen] = useState(false), { data, err, reload } = useData(open ? key(y) : null, () => api.mine.moneyYear(y), 36e5);
  return (
    <div class={cx('mn-y', open && 'open')}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><span class="m"><b>{y.t}</b><small>{euro(y.sum)} aangerekend{y.cat ? ` · ${y.cat}` : ''}</small></span>{y.left > 0 ? <Tag tone="orange">Nog {euro(y.left)}</Tag> : y.left < 0 ? <Tag tone="blue">{euro(y.left)} terug</Tag> : <Tag tone="green" icon={I.Check}>Betaald</Tag>}<I.ChevronDown size={17} class="chev" /></button>
      {!open ? null : !data ? (err ? <Oops title="Dit jaar laadt niet" err={err} reload={reload} /> : <Skel n={2} h={44} />) : <div class="mn-d">
        {data.costs.map((c) => <div class="mn-r" key={c.t}><span class="m"><b>{c.t}</b><small>{[c.left > 0 ? `nog ${euro(c.left)} te betalen` : c.state, c.left > 0 && c.until ? `te betalen tegen ${dDate(c.until)}` : ''].filter(Boolean).join(' · ')}</small></span><em>{euro(c.sum)}</em></div>)}
        <Facts list={[['Studietoelage', [y.cat, y.catState].filter(Boolean).join(', ')], ['Mededeling', y.ref, y.ref], ['Opleiding', data.progs.join(', ')]]} />
        {data.list.length ? <><h4>Vakken die meetellen</h4>{data.list.map((m) => <div class="mn-r" key={m.code + m.t}><span class="m"><b>{m.t}</b><small>{m.code}{m.pct && parseFloat(m.pct) !== 100 ? ` · ${nf(parseFloat(m.pct))}% aangerekend` : ''}</small></span><em>{nf(m.paid || m.sp)} sp</em></div>)}</> : null}
        {y.canThird || data.third ? <p class="src">{data.third || y.third ? 'Iemand anders betaalt je studiegeld van dit jaar.' : 'Betaalt je werkgever of een andere organisatie je studiegeld?'} <a href={loketUrl('zr_1006')} target="_blank" rel="noopener">{data.third || y.third ? 'Bekijk dat in KU Loket' : 'Geef dat door in KU Loket'}</a></p> : null}
      </div>}
    </div>
  );
}

/** what you have to do now: pay this, before then, with these words; or nothing */
function Owed({ s, many }) {
  const y = s.left > 0 && s.years.find((v) => v.left > 0), { data } = useData(y ? key(y) : null, () => api.mine.moneyYear(y), 36e5), by = data ? Math.min(...data.costs.filter((c) => c.left > 0 && c.until).map((c) => c.until)) : Infinity, late = by < sod(now());
  if (s.left > 0) return <div class="mn-t mn-due"><small>Nog te betalen{many ? '' : ` aan ${s.t}`}{Number.isFinite(by) ? `, ${late ? 'moest betaald zijn tegen' : 'ten laatste op'} ${dDate(by)}` : ''}{late ? <Tag tone="red">Te laat</Tag> : null}</small><b>{euro(s.left)}</b><Facts list={[['Rekening', groups(s.to), s.to.replace(/\s/g, '')], ['Mededeling', s.ref, s.ref]]} /></div>;
  return <div class="mn-t"><I.CircleCheck size={26} /><div><b>{s.left < 0 ? `Je krijgt ${euro(s.left)} terug` : 'Je hebt niets openstaan'}</b><small>{s.left < 0 ? 'KU Leuven stort dat op je rekeningnummer.' : 'Alles is betaald.'}</small></div></div>;
}

export function Money() {
  const { data: d, loading, err, reload } = useData('~geld', () => api.mine.money(), 30 * 6e4), [edit, setEdit] = useState('');
  if (loading || err) return <Page title="Financiële gegevens" acts={<ToLoket />}>{loading ? <Skel n={4} h={90} /> : <Oops icon={I.Wallet} title="Je financiële gegevens laden niet" err={err} reload={reload} />}</Page>;
  const save = async (v) => mutate('~geld', await api.mine.saveMoney(d.id, v)), many = d.at.length > 1;
  return (
    <Page title="Financiële gegevens" sub="Wat je nog moet betalen, en waar KU Leuven je geld terugstort" acts={<ToLoket />}>
      <div class="fm-g"><div>
        {d.bad ? <Note tone="bad" icon={I.TriangleAlert}><b>{d.bad.t}</b> Net betaald? Dan duurt het tot vijf werkdagen voor KU Leuven dat ziet.</Note> : null}
        {d.at.map((s) => <section key={s.id}>
          {many ? <div class="sec"><h2>{s.t}</h2></div> : null}
          <Owed s={s} many={many} />
          {s.years.filter((y) => y.bad).map((y) => <Note key={y.y} tone="bad" icon={I.TriangleAlert}><b>{y.t}.</b> {y.bad.t}{y.bad.from ? ` Dat gebeurt vanaf ${dDate(y.bad.from)}.` : ''}</Note>)}
          <div class="sec mn-h"><h2>Per academiejaar</h2></div>
          <div class="opts">{s.years.map((y) => <Year key={y.y} y={y} />)}{s.years.length ? null : <p class="mn-0">Nog niets aangerekend.</p>}</div>
          {s.moves.length ? <><div class="sec mn-h"><h2>Betalingen en terugbetalingen</h2></div><div class="opts mn-l">{s.moves.map((m, i) => <div class="mn-r" key={i}><span class="m"><b>{m.t}</b><small>{m.on ? dDate(m.on) : ''}</small></span><em>{euro(m.sum)}</em></div>)}</div></> : null}
        </section>)}
      </div><aside>
        <Card title="Je rekeningnummer" onEdit={() => setEdit('acc')}><Facts list={[['Terugbetaling studiegeld', groups(d.acc) || 'Nog niet ingevuld'], d.acc2 == null ? null : ['Terugbetaling onkosten', groups(d.acc2) || 'Nog niet ingevuld']]} /></Card>
        <Card title="Wie volgt je rekeningen op?" onEdit={() => setEdit('who')}><p class="sub small">Bijvoorbeeld een ouder die je studiegeld betaalt.</p><Facts list={[['Wie', d.who], ['E-mail', d.mail || 'Niemand anders']]} /></Card>
        <p class="src">Is betalen moeilijk? <a href="https://www.kuleuven.be/stuvo/studiekosten/steun" target="_blank" rel="noopener">Zo kan Stuvo je helpen</a></p>
      </aside></div>
      {edit === 'acc' ? <Edit title="Je rekeningnummer" base={{ acc: groups(d.acc), ...(d.acc2 == null ? {} : { acc2: groups(d.acc2) }) }} onClose={() => setEdit('')} save={save} done="Je rekeningnummer is bewaard" fields={[{ k: 'acc', t: 'Terugbetaling van studiegeld', ph: 'BE00 0000 0000 0000', bad: account(!d.acc) }, ...(d.acc2 == null ? [] : [{ k: 'acc2', t: 'Terugbetaling van onkosten', opt: !d.acc2, hint: 'Bijvoorbeeld voor een stage of een excursie.', ph: 'BE00 0000 0000 0000', bad: account(!d.acc2) }])]} /> : null}
      {edit === 'who' ? <Edit title="Wie volgt je rekeningen op?" base={{ who: d.who, mail: d.mail }} onClose={() => setEdit('')} save={save} fields={[{ k: 'who', t: 'Wie is dat voor jou?', ph: 'Bijvoorbeeld mama of voogd', bad: (v, o) => (o.mail && !v.trim() ? 'Vul in wie dit is.' : '') }, { k: 'mail', t: 'E-mailadres', type: 'email', bad: (v, o) => (o.who.trim() && !v.trim() ? must()(v) : v.trim() && !okMail(v.trim()) ? 'Dit e-mailadres klopt niet.' : '') }]} /> : null}
    </Page>
  );
}
