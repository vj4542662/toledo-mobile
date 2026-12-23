/* Dangerous substances and their labels (KU Loket 0097): look for a product on the left, all about it on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { label, MOST, SIZES } from '../../data/substance.js';
import { Btn, Empty, Find, I, IconBtn, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Duo, Item, Sure } from '../apply.jsx';
import { Card, Combo, Facts, Field } from '../form.jsx';
import { GHS } from '../ghs.js';
import { Oops, why } from '../parts.jsx';
import { api, go, prefs, savePref, toast, useData, useS } from '../store.js';
import { cx, matches } from '../util.js';
import { Label, printLabels, Sign } from './label.jsx';
import { loketUrl } from './loket.jsx';

const AT = '/loket/zr_0097', LABELS = 'etiketten', DAYS = 864e5, SOME = 60;
const useLabels = () => { const s = useS(), v = s.labels || prefs.get('labels') || { size: 'klein', list: [] }; return [v, (x) => savePref('labels', { ...v, ...x })]; };
const Lines = ({ l }) => <ul class="hz-l">{l.map((x) => <li key={x.c + x.t}><b>{x.c}</b><span>{x.t}</span></li>)}</ul>;

/** one chapter, read when you open it */
function Chapter({ c, all }) {
  const [own, setOwn] = useState(null), open = own === null ? all : own, { data: d, loading, err, reload } = useData(open ? 'stof-deel:' + c.id : '', () => api.stof.chapter(c.id), 7 * DAYS);
  useEffect(() => setOwn(null), [all]);
  return (
    <div class={cx('expl hz-c', open && 'open')}>
      <button type="button" onClick={() => setOwn(!open)} aria-expanded={open}><span>{c.t}</span><I.ChevronDown size={16} class="chev" /></button>
      {open ? <div class="hz-b">{loading ? <Skel n={3} h={30} /> : err ? <p class="sub">{why(err)} <button type="button" class="lk" onClick={reload}>Opnieuw proberen</button></p> : !(d || []).length ? <p class="sub">Hier staat niets over.</p> : d.map((p) => <section key={p.id}><h4>{p.t}</h4>{p.groups.map((g, i) => <dl key={i}>{g.map((r, k) => { const bare = !r.k || /^opmerkingen$/i.test(r.k) || r.k === p.t; return <div key={k} class={cx(bare && 'one')}>{bare ? null : <dt>{r.k}</dt>}<dd>{r.ghs.length ? <span class="hz-s">{r.ghs.map((s) => <Sign key={s} k={s} size={44} />)}</span> : null}{r.v.length > 1 ? <ul>{r.v.map((v) => <li key={v}>{v}</li>)}</ul> : r.v[0]}</dd></div>; })}</dl>)}</section>)}</div> : null}
    </div>
  );
}
function Product({ id }) {
  const { data: x, loading, err, reload } = useData('stof:' + id, () => api.stof.open(id), 7 * DAYS), r = useData('stof-gevaar:' + id, () => api.stof.risks(id), 7 * DAYS), [all, setAll] = useState(false), [kept, keep] = useLabels(), d = r.data;
  if (loading) return <Skel n={6} h={64} />; if (err) return <Oops title="Deze stof laadt niet" err={err} reload={reload} />;
  const make = () => { keep({ list: [...kept.list, label(crypto.randomUUID(), x, d)] }); go(`${AT}/${LABELS}`); toast('Etiket gemaakt. Je kan het nog aanpassen.'); };
  const some = d && (d.h.length || d.ghs.length);
  return (
    <div class="hz">
      <div class="hz-t"><h2>{x.name}</h2>{x.word ? <Tag tone={/gevaar/i.test(x.word) ? 'red' : 'orange'}>{x.word}</Tag> : null}</div>
      {x.names.length ? <p class="sub">Ook: {x.names.join(', ')}</p> : null}
      <div class="hz-a"><Btn kind="pri" icon={I.Printer} disabled={!d} onClick={make}>Etiket maken</Btn><Btn icon={I.FileText} href={api.stof.fileUrl('product', x.id)} newTab>Pdf van KU Leuven</Btn></div>
      <Note icon={I.Phone}><b>Ingeslikt, ingeademd of in je ogen gekregen?</b> Bel het Antigifcentrum op <a href="tel:070245245">070 245 245</a>, dag en nacht gratis. Is iemand in levensgevaar, bel dan 112.</Note>
      {r.loading ? <Skel n={2} h={90} /> : r.err ? <Note tone="bad" icon={I.TriangleAlert} action={<Btn small onClick={r.reload}>Opnieuw</Btn>}><b>De gevaren laden niet.</b> {why(r.err)}</Note> : <>
        {d.ghs.length ? <div class="hz-s hz-n">{d.ghs.map((k) => <figure key={k}><Sign k={k} size={72} /><figcaption>{(GHS[k] || [])[0]}</figcaption></figure>)}</div> : null}
        {!some ? <Note tone="warn" icon={I.TriangleAlert}><b>Er staan geen gevaren bij deze stof.</b> Dat wil niet zeggen dat ze veilig is. Kijk in de hoofdstukken hieronder en vraag het na als je twijfelt.</Note> : null}
        <div class="fm-2 hz-2">{d.h.length ? <Card title="Gevaren"><Lines l={d.h} /></Card> : null}{d.p.length ? <Card title="Zo werk je er veilig mee"><Lines l={d.p} /></Card> : null}</div>
      </>}
      <Card title="Gegevens" class="hz-f"><Facts list={x.facts.map(([t, v]) => [t, t === 'Molecuulmassa' ? v.replace('.', ',') : v, /CAS-nummer|SMILES|InChI/.test(t) ? v : ''])} /></Card>
      {x.parts.length ? <><div class="hz-t hz-h"><h3>Alles over deze stof</h3><button type="button" class="lk" onClick={() => setAll(!all)}>{all ? 'Alles dichtvouwen' : 'Alles openen'}</button></div>{x.parts.map((c) => <Chapter key={c.id} c={c} all={all} />)}</> : null}
    </div>
  );
}

/** the sentences on a label: take one away, or look for another by code or words */
function Pick({ kind, title, l, set }) {
  const all = useData('stof-zinnen:' + kind, () => api.stof.sentences(kind), 30 * DAYS), most = MOST[kind];
  return (
    <div class="hz-p"><h3>{title} <small>{l.length} van hoogstens {most}</small></h3>
      {l.map((x) => <div class="hz-x" key={x.c + x.t}><b>{x.c}</b><span>{x.t}</span><IconBtn icon={I.X} size={15} label={`${x.c} weghalen`} onClick={() => set(l.filter((y) => y !== x))} /></div>)}
      {l.length < most ? <Combo key={l.length} value="" min={1} show={(x) => `${x.c} ${x.t}`} look={async (t) => (all.data || await api.stof.sentences(kind)).filter((x) => matches(`${x.c} ${x.t}`, t) && !l.some((y) => y.c === x.c && y.t === x.t)).slice(0, 40)} onPick={(x) => set([...l, x])} placeholder={kind === 'h' ? 'Voeg toe: H225 of ontvlambaar' : 'Voeg toe: P280 of handschoenen'} none="Geen zin gevonden" /> : null}
    </div>
  );
}
function EditLabel({ x: x0, size, save, onClose }) {
  const [x, setX] = useState(x0), [tight, setTight] = useState(false), set = (k) => (v) => setX((o) => ({ ...o, [k]: v })), ok = x.name.trim();
  return (
    <Modal title={x0.name ? 'Etiket aanpassen' : 'Leeg etiket invullen'} width={980} onClose={onClose} foot={<><Btn kind="ghost" onClick={onClose}>Annuleren</Btn><Btn kind="pri" disabled={!ok} onClick={() => { save({ ...x, name: x.name.trim() }); onClose(); }}>Bewaren</Btn></>}>
      <div class="hz-e apf">
        <div class="form fm">
          <Field f={{ t: 'Naam' }} v={x.name} set={set('name')} />
          <Field f={{ t: 'CAS-nummer', opt: true, half: true }} v={x.cas} set={set('cas')} /><Field f={{ t: 'Formule', opt: true, half: true }} v={x.formula} set={set('formula')} />
          <div class="hz-p"><h3>Signaalwoord</h3><Seg label="Signaalwoord" items={[{ id: '', label: 'Geen' }, { id: 'Waarschuwing', label: 'Waarschuwing' }, { id: 'Gevaar', label: 'Gevaar' }]} value={x.word} onChange={set('word')} /></div>
          <div class="hz-p"><h3>Symbolen <small>{x.ghs.length} van hoogstens {MOST.ghs}</small></h3><div class="hz-k">{Object.keys(GHS).map((k) => { const on = x.ghs.includes(k); return <button type="button" key={k} class={cx(on && 'on')} aria-pressed={on} title={GHS[k][0]} disabled={!on && x.ghs.length >= MOST.ghs} onClick={() => set('ghs')(on ? x.ghs.filter((y) => y !== k) : [...x.ghs, k].sort())}><Sign k={k} size={46} /></button>; })}</div></div>
          <Pick kind="h" title="Gevaren" l={x.h} set={set('h')} /><Pick kind="p" title="Voorzorg" l={x.p} set={set('p')} />
          <Field f={{ t: 'Eigen tekst', opt: true, type: 'area', rows: 3, ph: 'Bijvoorbeeld concentratie, datum en je naam' }} v={x.free} set={set('free')} />
        </div>
        <div class="hz-v"><h3>Zo ziet het eruit</h3><div class="hz-w"><Label x={x} size={size} onTight={(t) => t !== tight && setTight(t)} /></div>{tight ? <Note tone="warn" icon={I.TriangleAlert}>Er staat te veel op om nog goed te lezen. {size.id === 'klein' ? 'Kies grote etiketten of haal' : 'Haal'} enkele zinnen weg.</Note> : null}</div>
      </div>
    </Modal>
  );
}
function Labels() {
  const [v, keep] = useLabels(), size = SIZES.find((s) => s.id === v.size) || SIZES[0], [edit, setEdit] = useState(null), [wipe, setWipe] = useState(false), there = useData('~stof-etiketten', () => api.stof.kept(), 6e5).data, l = v.list, n = l.reduce((a, x) => a + x.n, 0), per = size.cols * size.rows;
  const put = (x) => keep({ list: l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x] }), blank = () => setEdit(label(crypto.randomUUID()));
  const old = there && there.n ? <Note icon={I.Info} action={<Btn small href={api.stof.fileUrl('labels', there.id)} newTab>Pdf</Btn>}>In KU Loket zelf {there.n === 1 ? 'staat nog 1 etiket' : `staan nog ${there.n} etiketten`} van je. Aanpassen doe je <a href={loketUrl('zr_0097')} target="_blank" rel="noopener">daar</a>.</Note> : null;
  const box = edit ? <EditLabel x={edit} size={size} save={put} onClose={() => setEdit(null)} /> : null;
  if (!l.length) return <><Empty icon={I.Printer} title="Nog geen etiketten" action={<Btn icon={I.Plus} onClick={blank}>Leeg etiket</Btn>}>Zoek links een stof en klik op Etiket maken. De symbolen en zinnen staan er dan al op. Of begin met een leeg etiket.</Empty>{old}{box}</>;
  return (
    <div class="hz">
      <div class="hz-t"><h2>Mijn etiketten</h2></div>
      <div class="hz-a"><Btn kind="pri" icon={I.Printer} onClick={() => printLabels(l, size)}>{n === 1 ? 'Etiket afdrukken' : `${n} etiketten afdrukken`}</Btn><Btn icon={I.Plus} onClick={blank}>Leeg etiket</Btn><Btn kind="ghost" icon={I.Trash2} onClick={() => setWipe(true)}>Alles weg</Btn></div>
      <Seg label="Grootte" items={SIZES.map((s) => ({ id: s.id, label: s.t }))} value={size.id} onChange={(id) => keep({ size: id })} />
      <p class="sub hz-i">Er gaan {per} etiketten op een A4, {size.cols} naast elkaar. Zet bij het afdrukken de schaal op 100% en gebruik een stickervel met die maat.</p>
      <div class="hz-o">{l.map((x) => (
        <div key={x.id} class="hz-q"><button type="button" class="hz-w" onClick={() => setEdit(x)} aria-label={`${x.name} aanpassen`}><Label x={x} size={size} /></button>
          <div><IconBtn icon={I.Minus} size={16} label="Eén minder" disabled={x.n < 2} onClick={() => put({ ...x, n: x.n - 1 })} /><b>{x.n} ×</b><IconBtn icon={I.Plus} size={16} label="Eén meer" disabled={x.n > 98} onClick={() => put({ ...x, n: x.n + 1 })} /><span class="m" /><IconBtn icon={I.Pencil} size={16} label="Aanpassen" onClick={() => setEdit(x)} /><IconBtn icon={I.Trash2} size={16} label="Weghalen" onClick={() => { keep({ list: l.filter((y) => y !== x) }); toast('Etiket weggehaald', { t: 'Zet terug', run: () => savePref('labels', { ...v, list: l }) }); }} /></div>
        </div>))}</div>
      {old}{box}
      {wipe ? <Sure title="Al je etiketten weghalen?" button="Ja, alles weg" run={async () => keep({ list: [] })} onClose={() => setWipe(false)}><p>{l.length === 1 ? 'Je etiket verdwijnt' : `Je ${l.length} etiketten verdwijnen`} van deze computer.</p></Sure> : null}
    </div>
  );
}

export function Substances({ tab = '' }) {
  const [t, setT] = useState(''), [q, setQ] = useState(''), [more, setMore] = useState(false), [seen, setSeen] = useState(!!tab), [v] = useLabels(), timer = useRef(0), { data: f, loading, err, reload } = useData(q ? 'stof-zoek:' + q : '', () => api.stof.find(q), DAYS);
  const type = (x) => { setT(x); setSeen(false); setMore(false); clearTimeout(timer.current); const y = x.trim(); if (y.length < 2) setQ(''); else timer.current = setTimeout(() => setQ(y), 350); }, l = (f || {}).l || [], open = (to) => { setSeen(true); go(`${AT}/${to}`); }, here = decodeURIComponent(tab);
  useEffect(() => () => clearTimeout(timer.current), []);
  const left = <>
    <Find value={t} onInput={type} placeholder="Naam of CAS-nummer" />
    <div class={cx('hz-r', seen && 'seen')}>
      {!q ? null : loading ? <Skel n={5} h={44} /> : err ? <Note tone="bad" icon={I.TriangleAlert} action={<Btn small onClick={reload}>Opnieuw</Btn>}>{why(err)}</Note> : !l.length ? <p class="sub">Geen stof gevonden. Probeer een deel van de naam, de Engelse naam of het CAS-nummer.</p> : <>
        <h3>{f.loose ? 'Geen stof met al die woorden. Deze lijken erop:' : l.length === 1 ? '1 stof' : `${l.length} stoffen`}</h3>
        {l.slice(0, more ? 400 : SOME).map((x) => <Item key={x.id} t={x.t} s={x.o === 3 && !f.loose && /[a-z]/i.test(q) ? 'Gevonden op een andere naam' : ''} on={x.id === here} onClick={() => open(encodeURIComponent(x.id))} />)}
        {l.length > SOME && !more ? <Btn onClick={() => setMore(true)}>Toon er meer</Btn> : null}{more && l.length > 400 ? <p class="sub">Dit zijn de eerste 400. Typ meer van de naam.</p> : null}
      </>}
    </div>
    <h3>Etiketten</h3><Item icon={I.Printer} t="Mijn etiketten" s={v.list.length ? `${v.list.length} klaar om af te drukken` : 'Nog geen gemaakt'} on={here === LABELS} onClick={() => open(LABELS)} />
  </>;
  return (
    <Duo title="Gevaarlijke stoffen" sub="Veiligheidsinfo en etiketten voor in het labo" left={left}>
      {here === LABELS ? <Labels /> : here ? <Product id={here} key={here} /> : <Empty icon={I.FlaskConical} title="Zoek een stof">Je ziet de gevaren, hoe je er veilig mee werkt en wat je doet als het misgaat. Een etiket maken kan ook.</Empty>}
    </Duo>
  );
}
