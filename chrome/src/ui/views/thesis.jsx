/* Handing in a bachelor's or master's thesis (KU Loket 0292): what is still missing on the left, the parts on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { checks, clean, KINDS, label, LANGS, MAIN, MOST, OTHER, refused, wrong } from '../../data/thesis.js';
import { Btn, Empty, I, IconBtn, Modal, Note, Seg, Skel } from '../kit.jsx';
import { Duo, Item, Step, Sure } from '../apply.jsx';
import { Combo, Field, SaveBar } from '../form.jsx';
import { failed, Oops, why } from '../parts.jsx';
import { api, go, refresh, toast, useData } from '../store.js';
import { cx } from '../util.js';

const AT = '/loket/zr_0292', LIST = '~proeven', keyOf = (id) => '~proef:' + id, SHORT = LANGS.slice(0, 2);
/** what you typed and did not save yet stays while this tab is open */
const DRAFT = new Map();
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(n > 1e7 ? 0 : 1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
const lang = (l) => [['', 'Kies de taal'], ...l];

function Upload({ x, done, onClose }) {
  const kinds = KINDS.filter(([k]) => k === OTHER || (x.upload && !(k === MAIN && x.files.some((f) => f.kind === MAIN)))), [kind, setKind] = useState(kinds[0][0]), [file, setFile] = useState(null), [bad, setBad] = useState(''), [big, setBig] = useState(false), [busy, setBusy] = useState(false), el = useRef(null), name = file ? clean(file.name) : '';
  const pick = (f) => { if (f) { setFile(f); setBad(''); setBig(false); } }, no = file ? refused(x, name, file.size, kind) : '', heavy = file && kind === MAIN && file.size > MOST.main;
  const send = async () => {
    if (!file || no) { setBad(no || 'Kies eerst een bestand.'); return; } if (heavy && !big) { setBig(true); return; } setBusy(true); setBad('');
    try { await api.loketFile(...api.thesis.slot(x.id), file, label(name, file.type, kind)); await done(); toast(`${name} staat erbij`); onClose(); } catch (e) { setBad(why(e)); setBusy(false); }
  };
  return (
    <Modal title="Bestand toevoegen" width={560} onClose={() => !busy && onClose()} foot={<><Btn kind="ghost" disabled={busy} onClick={onClose}>Annuleren</Btn><Btn kind="pri" icon={I.Upload} busy={busy} onClick={send}>{big ? 'Toch opladen' : 'Opladen'}</Btn></>}>
      <div class="bp-u apf">
        {kinds.length > 1 ? <Seg label="Soort bestand" items={kinds.map(([id, t]) => ({ id, label: t }))} value={kind} onChange={(k) => { setKind(k); setBad(''); setBig(false); }} /> : null}
        <p class="sub">{kind === OTHER ? 'Alleen voor je opleiding, bijvoorbeeld een voortgangsrapport. Dit telt niet als je proef en komt niet in de bibliotheek.' : kind === MAIN ? 'Je volledige proef als één pdf, kleiner dan 40 MB. Ze komt in de catalogus van de bibliotheek.' : 'Hoort bij je proef en komt mee in de catalogus van de bibliotheek. Hoogstens 300 MB.'}</p>
        <button type="button" class="ap-u" onClick={() => el.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>{file ? <I.FileText size={18} /> : <I.Upload size={18} />}<span><b>{name || 'Kies een bestand'}</b><small>{file ? `${size(file.size)}${name !== file.name ? ' · andere naam, want KU Loket neemt geen spaties of vreemde tekens' : ''}` : 'Of sleep het hierheen.'}</small></span></button>
        <input ref={el} type="file" hidden accept={kind === MAIN ? '.pdf' : undefined} onChange={(e) => { pick(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
        {bad || no ? <Note tone="bad" icon={I.TriangleAlert}>{bad || no}</Note> : big ? <Note tone="warn" icon={I.TriangleAlert}><b>Je hoofdtekst is groter dan 40 MB.</b> KU Loket ziet je proef dan niet als volledig. Maak de pdf kleiner, bijvoorbeeld met foto’s in een lagere resolutie.</Note> : null}
        {kind === MAIN && x.kul ? <Note icon={I.ShieldCheck}>KU Leuven stuurt je hoofdtekst met je naam en e-mailadres naar Turnitin, dat controleert op plagiaat en de tekst bewaart.</Note> : null}
      </div>
    </Modal>
  );
}
function Team({ x, done }) {
  const [out, setOut] = useState(null), [busy, setBusy] = useState('');
  const add = async (w, p) => { setBusy(w.k); try { await api.thesis.add(x.id, w.k, p.id); await done(); toast(`${p.name} toegevoegd`); } catch (e) { failed(e, 'Toevoegen lukte niet.'); } setBusy(''); };
  return <>
    {x.who.map((w) => { const may = x.may && w.view === 'U'; return (
      <div class="bp-w" key={w.k}><h3>{w.t}</h3>
        {w.l.length ? w.l.map((p) => <div class="ap-d" key={p.id}><I.CircleUser size={19} /><span class="m"><b>{p.name}</b></span>{may ? <IconBtn icon={I.X} size={17} label={`${p.name} weghalen`} onClick={() => setOut({ w, p })} /> : null}</div>) : may ? null : <p class="sub">Nog niemand. Je opleiding vult dit in.</p>}
        {may ? busy === w.k ? <p class="sub"><i class="spin" /> Toevoegen</p> : <Combo key={w.l.length} value="" min={3} look={async (t) => (await api.thesis.people(t)).filter((p) => !w.l.some((y) => y.id === p.id)).slice(0, 30)} show={(p) => `${p.name}, ${[p.unit, p.no].filter(Boolean).join(', ')}`} onPick={(p) => add(w, p)} placeholder="Zoek op naam" none="Niemand gevonden met die naam" /> : null}
      </div>); })}
    {out ? <Sure title={`${out.p.name} weghalen?`} button="Weghalen" run={async () => { await api.thesis.remove(x.id, out.w.k, out.p.id); await done(); toast('Weggehaald'); }} onClose={() => setOut(null)}><p>{out.p.name} staat dan niet meer als {out.w.t.toLowerCase()} bij je proef.</p></Sure> : null}
  </>;
}
function FileList({ x, dirty, done }) {
  const [up, setUp] = useState(false), [out, setOut] = useState(null), [busy, setBusy] = useState(false);
  const zip = async () => { const w = api.demo ? null : window.open('', '_blank'); setBusy(true); try { const u = await api.thesis.zip(x.id); if (w) w.location = u; } catch (e) { if (w) w.close(); failed(e, 'De zip is niet gemaakt.'); } setBusy(false); };
  return <>
    {x.files.map((f) => <div class="ap-d" key={f.id}><I.FileText size={19} /><span class="m"><a href={api.thesis.fileUrl(x.id, f)} target="_blank" rel="noopener">{f.name}</a><small>{[(KINDS.find((k) => k[0] === f.kind) || [])[1], size(f.size), f.date].filter(Boolean).join(' · ')}</small></span>{x.may && (x.upload || f.kind === OTHER) ? <IconBtn icon={I.Trash2} size={17} label={`${f.name} weghalen`} onClick={() => setOut(f)} /> : null}</div>)}
    {!x.files.length ? <p class="sub">Er staat nog niets.</p> : null}
    {x.may || x.zip ? <div class="chips bp-a">{x.may ? <Btn icon={I.Plus} onClick={() => (dirty ? toast('Bewaar eerst wat je veranderde') : setUp(true))}>Bestand toevoegen</Btn> : null}{x.zip ? <Btn kind="ghost" icon={I.Download} busy={busy} onClick={zip}>Alles in één zip</Btn> : null}</div> : null}
    {up ? <Upload x={x} done={done} onClose={() => setUp(false)} /> : null}
    {out ? <Sure title="Bestand weghalen?" button="Weghalen" run={async () => { await api.thesis.dropFile(x.id, out); await done(); toast('Weggehaald'); }} onClose={() => setOut(null)}><p>{out.name} verdwijnt bij KU Loket.{out.kind === MAIN ? ' Je proef is dan niet meer volledig ingediend.' : ''}</p></Sure> : null}
  </>;
}

function Thesis({ x, v, setV, done }) {
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), dirty = !!v, now = v || x.v, bad = tried ? wrong(now) : {}, set = (k) => (y) => { const o = { ...now, [k]: y }, same = Object.keys(o).every((i) => o[i] === x.v[i]); setV(same ? null : o); }, text = x.may && x.upload;
  const save = async () => { setTried(true); const w = Object.values(wrong(now)); if (w.length) { toast(w[0]); return; } setBusy(true); try { await api.thesis.save(x, now); await done(); setV(null); setTried(false); toast('Bewaard'); } catch (e) { failed(e, 'Bewaren lukte niet.'); } setBusy(false); };
  /** a field you may change, or what stands in it */
  const F = (k, f, may) => (may ? <Field key={k} f={f} v={now[k]} bad={bad[k]} set={set(k)} /> : null), two = (l, k) => (l.find((y) => y[0] === now[k]) || [])[1];
  const Read = ({ k, t }) => (now[k + 'Text'] ? <div class="bp-r"><b>{t}{two(LANGS, k + 'Lang') ? ` (${two(LANGS, k + 'Lang')})` : ''}</b><p>{now[k + 'Text']}</p></div> : null);
  return (
    <div class="bp">
      <h2>{x.course}</h2><p class="sub">{[x.prog, x.unit].filter(Boolean).join(' · ')}</p>
      {!x.may ? <Note icon={I.Lock}>Je kan nu niets aan je proef veranderen.</Note> : !x.upload ? <Note icon={I.Clock}><b>Je samenvatting, het aantal pagina’s, je hoofdtekst en bijlagen zijn nu niet open.</b> Dat kan enkel in de 5 weken voor je deadline. Ben je al zo ver, vraag je opleiding dan om de deadline na te kijken.</Note> : null}
      {x.embargo ? <Note icon={I.Lock}>Op je proef rust een embargo van {x.embargo} jaar.</Note> : null}
      <span id="titel" /><Step n={1} t="Titel">
        {x.may ? <div class="form fm bp-2">{F('title1Text', { t: 'Titel van je proef' }, true)}{F('title1Lang', { t: 'Taal', type: 'select', opts: lang(LANGS) }, true)}{F('title2Text', { t: 'Vertaalde titel', opt: true }, true)}{F('title2Lang', { t: 'Taal', type: 'select', opts: lang(LANGS) }, true)}</div> : <><Read k="title1" t="Titel" /><Read k="title2" t="Vertaalde titel" />{!now.title1Text ? <p class="sub">Er staat nog geen titel.</p> : null}</>}
        {x.stage === 'U' && x.may ? <div class="form fm bp-s">{F('stageplaats', { t: 'Stageplaats' }, true)}</div> : x.stage && now.stageplaats ? <div class="bp-r"><b>Stageplaats</b><p>{now.stageplaats}</p></div> : null}
      </Step>
      <span id="samenvatting" /><Step n={2} t="Samenvatting">
        {text ? <div class="form fm bp-2">
          {F('abstract1Text', { t: 'In de taal van je proef', type: 'area', rows: 8, hint: `${now.abstract1Text.length} van ${MOST.text} tekens${now.abstract1Text.length > MOST.text ? ', dat is te lang' : ''}` }, true)}{F('abstract1Lang', { t: 'Taal', type: 'select', opts: lang(SHORT) }, true)}
          {F('abstract2Text', { t: 'Vertaald', opt: true, type: 'area', rows: 6, hint: now.abstract2Text ? `${now.abstract2Text.length} van ${MOST.text} tekens` : 'Alleen als je opleiding dat vraagt.' }, true)}{F('abstract2Lang', { t: 'Taal', type: 'select', opts: lang(SHORT) }, true)}
          {F('nrOfPages', { t: 'Aantal pagina’s', type: 'number', half: true }, true)}
          <p class="sub fm-w">Schreef je je proef niet in het Nederlands of Engels? Kijk dan op de website van je opleiding in welke taal de samenvatting moet.</p>
        </div> : <><Read k="abstract1" t="Samenvatting" /><Read k="abstract2" t="Vertaling" />{now.nrOfPages ? <div class="bp-r"><b>Aantal pagina’s</b><p>{now.nrOfPages}</p></div> : null}{!now.abstract1Text ? <p class="sub">Er staat nog geen samenvatting. {x.may ? 'Je kan ze invullen vanaf 5 weken voor je deadline.' : ''}</p> : null}</>}
      </Step>
      <span id="begeleiding" /><Step n={3} t="Begeleiding"><Team x={x} done={done} /></Step>
      <span id="bestanden" /><Step n={4} t="Bestanden"><FileList x={x} dirty={dirty} done={done} /></Step>
      {dirty ? <SaveBar title="Je veranderde iets" busy={busy} off={Math.max(now.abstract1Text.length, now.abstract2Text.length) > MOST.text} onUndo={() => { setV(null); setTried(false); }} onSave={save} /> : null}
    </div>
  );
}

export function ThesisPage({ tab = '' }) {
  const l = useData(LIST, () => api.thesis.all(), 6e5), list = l.data || [], id = tab || (list[0] || {}).id || '', x = useData(id ? keyOf(id) : '', () => api.thesis.one(id), 3e5), [, draw] = useState(0), box = useRef(null), v = DRAFT.get(id) || null, setV = (y) => { if (y) DRAFT.set(id, y); else DRAFT.delete(id); draw((n) => n + 1); };
  const done = () => refresh(keyOf(id), () => api.thesis.one(id)), d = x.data, c = d ? checks(d, v || undefined) : [], full = c.length && c.every((y) => y[2]);
  useEffect(() => { if (!v) return undefined; const f = (e) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f); }, [!!v]);
  const title = 'Bachelorproef of masterproef', to = (k) => { const e = box.current && box.current.querySelector('#' + k); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  if (!l.loading && (l.err || !list.length)) return <Duo title={title} sub="Indienen bij KU Leuven" left={<p class="sub">Hier staat straks wat er nog ontbreekt.</p>}>{l.err ? <Oops title="Je proef laadt niet" err={l.err} reload={l.reload} /> : <Empty icon={I.GraduationCap} title="Je hebt nog geen proef staan">Staat er een bachelorproef of masterproef in je ISP, dan vul je hier later de titel in en laad je ze op.</Empty>}</Duo>;
  return (
    <Duo title={title} sub="Indienen bij KU Leuven" left={<>
      {list.length > 1 ? <>{list.map((y) => <Item key={y.id} icon={I.GraduationCap} t={y.t || y.course} s={y.t ? y.course : y.prog} on={y.id === id} onClick={() => go(`${AT}/${y.id}`)} />)}<h3>Wat moet erin?</h3></> : <h2 class="bp-h">Wat moet erin?</h2>}
      {d ? <><div class="bp-c">{c.map(([k, t, ok]) => <button type="button" key={t} onClick={() => to(k)} class={cx(ok && 'ok')}>{ok ? <I.CircleCheck size={19} /> : <i />}<span>{t}</span></button>)}</div>
        {full ? v ? <Note icon={I.Info}>Bewaar nog wat je veranderde, dan is alles ingediend.</Note> : <Note icon={I.CircleCheck}><b>Alles is ingediend.</b> Je hoeft hier niets meer te doen.</Note> : <p class="sub">Staat dit er allemaal, dan is je proef volledig ingediend. Een aparte knop om in te dienen is er niet.</p>}</> : <Skel n={5} h={40} />}
    </>}>
      <div ref={box}>{x.err ? <Oops title="Je proef laadt niet" err={x.err} reload={x.reload} /> : !d ? <Skel n={5} h={90} /> : <Thesis key={d.id} x={d} v={v} setV={setV} done={done} />}</div>
    </Duo>
  );
}
