/* Enrolling again for the next academic year (KU Loket 1009): the parts to go through on the left, the one you are at on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { str } from '../../data/loket.js';
import { KOT } from '../../data/mine.js';
import { combined, follow, further, page, ready, span } from '../../data/reenrol.js';
import { Btn, Explain, I, IconBtn, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Duo, Item, Step, Sure, Tick } from '../apply.jsx';
import { Combo, Facts, okMail, okTel } from '../form.jsx';
import { failed, Html, Oops, why } from '../parts.jsx';
import { api, go, H, refresh, toast, useData } from '../store.js';
import { cx, dDate, plural } from '../util.js';
import { You } from './details.jsx';

const AT = '/loket/zr_1009', HOME = '~herin', END = 'indienen', WEB = 'https://www.kuleuven.be/onderwijs/student/inschrijven/herinschrijving', TITLE = 'Herinschrijving';
const phaseT = (p) => `Fase ${parseInt(p, 10)}`;
/** the buttons under a part: on to the next one */
const Next = ({ x, from }) => { const l = x.parts.filter((p) => p.own && !p.ok && !p.free && p.own !== from), n = l[0]; return n ? <Btn kind="pri" icon={I.ArrowRight} href={H(`${AT}/${n.own}`)}>Verder met: {n.t.toLowerCase()}</Btn> : ready(x) ? <Btn kind="pri" icon={I.ArrowRight} href={H(`${AT}/${END}`)}>Nakijken en indienen</Btn> : null; };

/* ---- who you are and where you live */
function Personal({ x, done }) {
  const key = '~herin-p:' + x.id, load = () => api.mine.details({ id: x.id, y: x.y, t: x.t }, 'HIN').then((l) => l[0]), { data: d, loading, err, reload } = useData(key, load, 3e5), [kot0, setKot] = useState(''), [town, setTown] = useState(null), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), part = x.parts.find((p) => p.own === 'gegevens') || {};
  if (loading) return <Skel n={5} h={90} />; if (err) return <Oops icon={I.CircleUser} title="Je gegevens laden niet" err={err} reload={reload} />;
  const f = d.form, S = d.show, kot = kot0 || d.kot, other = kot !== d.kot || !!town, zip = town ? town.zip : f.now.zip, whole = !!(f.now.zip && f.now.city && f.now.street && f.now.nr), bits = f.now.street || f.now.nr, gone = kot === 'zoek' && !!town;
  const lacks = [
    !(d.home.zip && d.home.city && d.home.street) && 'Je domicilieadres is niet volledig. Dat kan alleen de dienst Inschrijvingen aanpassen.',
    !okTel(f.gsm) && 'Vul je gsm-nummer in.', S.own && !okMail(f.own) && 'Vul je privé-e-mailadres in.',
    S.ice && !(f.iceFirst && f.iceLast && f.iceWho && okTel(f.iceTel) && okMail(f.iceMail)) && 'Vul in wie KU Leuven mag bellen bij een noodgeval.',
    S.kot && !kot && 'Zeg of je op kot gaat.', S.kot && kot === 'ja' && !whole && 'Vul je kotadres in, bij Adressen.', S.kot && kot === 'zoek' && !zip && 'Kies de gemeente waar je een kot zoekt.', S.kot && kot === 'zoek' && !!bits && !town && !whole && 'Je kotadres is niet volledig ingevuld.',
    f.corr === 'A002' && (gone || !(f.now.city && f.now.street)) && 'Je post gaat nu naar je kot, maar dat adres is niet volledig. Kies een ander adres voor je post.',
  ].filter(Boolean);
  const save = async (v) => { await api.mine.saveDetails(d.at, v, 'HIN'); await refresh(key, load); refresh('~gegevens', () => api.mine.details()).catch(() => {}); };
  const confirm = async () => {
    setTried(true); if (lacks.length) { toast(lacks[0]); return; } setBusy(true);
    try { await api.mine.saveDetails(d.at, { ...(S.kot ? { kot } : {}), ...(S.kot && gone ? { now: { ...f.now, land: 'BE', landName: 'België', zip: town.zip, city: town.city, state: town.state, street: '', nr: '', box: '' } } : {}), seen: true }, 'HIN'); await done(); await refresh(key, load); setKot(''); setTown(null); setTried(false); toast('Je gegevens zijn bevestigd'); } catch (e) { failed(e, 'Bevestigen lukte niet.'); }
    setBusy(false);
  };
  return (
    <div class="rh rh-y">
      <h2 class="ap-h">Kloppen je gegevens nog?</h2><p class="sub">Kijk alles na en pas aan wat niet meer klopt. Bevestig daarna onderaan.</p>
      {S.kot ? <Step t="Ga je op kot?" need={tried && (!kot || (kot === 'zoek' && !zip)) && 'Vul dit in.'}>
        <div class="rh-k">{KOT.map(([id, , t]) => <Tick key={id} t={t} on={kot === id} onClick={() => setKot(id)} />)}</div>
        {kot === 'zoek' ? <div class="rh-t"><p class="sub">In welke gemeente zoek je een kot?</p><Combo value={zip ? `${zip} ${town ? town.city : f.now.city}` : ''} look={api.mine.towns} show={(t) => `${t.zip} ${t.city}${t.of && t.of !== t.city ? ` (${t.of})` : ''}`} onPick={setTown} placeholder="Typ een postcode of gemeente" none="Geen gemeente gevonden" />{gone && whole ? <p class="sub">Je kotadres van nu, {f.now.street} {f.now.nr} in {f.now.city}, wordt dan gewist.</p> : null}</div> : kot === 'ja' && !whole ? <Note icon={I.MapPin}>Vul hieronder bij Adressen je kotadres in.</Note> : null}
        {d.text.kot ? <Explain title="Waarom vraagt KU Leuven dit?"><Html html={d.text.kot} /></Explain> : null}
      </Step> : null}
      <div class="rh-g"><You x={d} save={save} /></div>
      {tried && lacks.length ? <Note tone="bad" icon={I.TriangleAlert}><b>Dit ontbreekt nog:</b><ul class="ap-ul">{lacks.map((t) => <li key={t}>{t}</li>)}</ul></Note> : null}
      <div class="ap-z">{part.ok && !other ? <Next x={x} from="gegevens" /> : <Btn kind="pri" icon={I.Check} busy={busy} onClick={confirm}>Alles klopt, bevestig</Btn>}</div>
    </div>
  );
}

/* ---- which study, and the choices in it */
function Complete({ s, c, text, done, onClose }) {
  const [ph, setPh] = useState(null), [phase, setPhase] = useState(''), [l, setL] = useState(null), [on, setOn] = useState([]), [all, setAll] = useState(false), [subs, setSubs] = useState(null), [teach, setTeach] = useState([str(c.raw.stiel1), str(c.raw.stiel2)]), [err, setErr] = useState(null), [busy, setBusy] = useState(false), turn = useRef(0), locked = !!str(c.raw.stiel1);
  const opts = async (p, every) => { const me = ++turn.current; setL(null); setOn([]); setErr(null); try { const r = await api.again.options(s, c, p, every); if (me !== turn.current) return; setL(r); setOn(every ? [] : follow(r)); setAll(every); } catch (e) { if (me === turn.current) setErr(e); } };
  const start = async () => { setErr(null); try { const r = await api.again.phases(s, c); setPh(r); if (r.teach) { setSubs(await api.again.subjects()); setPhase(r.phase); } else if (r.phase) { setPhase(r.phase); opts(r.phase, false); } } catch (e) { setErr(e); } };
  useEffect(() => { start(); }, []);
  const choosePhase = (p) => { setPhase(p); if (!ph.teach) opts(p, false); };
  // one list for every choice: what you chose at 1 decides what is left at 2, and so on
  const lists = []; if (l) for (let i = 0; i < 3; i++) { const n = further(l, on.slice(0, i)); if (!n.length) break; lists.push(n); if (!on[i]) break; }
  const more = l && on.length ? further(l, on).length > 0 : false, set = l && on.length ? combined(l, on) : null, same = teach[1] && teach[0] === teach[1], fixed = !all && l ? follow(l).length : 0;
  const ok = ph && phase && (ph.teach ? teach[0] && !same : l && (!l.length || (on.length && !more && set)));
  const save = async () => {
    setBusy(true); setErr(null);
    try { const nm = (id) => (subs || []).find((x) => x.id === id); await api.again.keep(s, c, { phase, show: ph.show, ...(ph.teach ? { teach: teach.filter(Boolean).map(nm).filter(Boolean) } : l.length ? { picks: on.map((id) => l.find((x) => x.id === id)), set } : {}) }); await done(); toast('Je keuze is bewaard'); onClose(); } catch (e) { setErr(e); setBusy(false); }
  };
  return (
    <Modal title={c.t} width={620} onClose={() => !busy && onClose()} foot={<><Btn kind="ghost" disabled={busy} onClick={onClose}>Annuleren</Btn><Btn kind="pri" busy={busy} disabled={!ok} onClick={save}>Bewaren</Btn></>}>
      <div class="rh-m apf">
        {!ph && !err ? <Skel n={3} h={56} /> : null}
        {ph && ph.list.length ? <Step t="In welke fase volg je de meeste studiepunten?"><Seg label="Fase" items={ph.list.map((id) => ({ id, label: phaseT(id) }))} value={phase} onChange={choosePhase} /><p class="sub">Je lessenrooster en examenrooster worden op die fase gemaakt. Een fase is een jaar van het modeltraject.</p></Step> : null}
        {ph && ph.teach && phase && subs ? <Step t="Je onderwijsvakken"><div class="form fm">{[0, 1].map((i) => <label class={cx('fm-h', i && same && 'bad')} key={i}><span>{i ? 'Tweede vak' : 'Eerste vak'}{i ? <em> (hoeft niet)</em> : null}</span><select value={teach[i]} disabled={locked} onChange={(e) => { const v = e.currentTarget.value; setTeach((t) => t.map((y, k) => (k === i ? v : y))); }}><option value="">Kies een vak</option>{subs.map((x) => <option key={x.id} value={x.id}>{x.t}</option>)}</select>{i && same ? <small class="fm-e">Kies twee verschillende vakken.</small> : null}</label>)}</div>{text.ONDERWIJSVAK ? <Html html={text.ONDERWIJSVAK} /> : null}</Step> : null}
        {ph && !ph.teach && phase ? !l && !err ? <Skel n={3} h={48} /> : l && l.length ? <>
          {lists.map((n, i) => <Step key={i} t={['Kies je optie', 'Kies een tweede optie', 'Kies een derde optie'][i]}><div class="rh-o">{(i < fixed ? n.filter((o) => o.id === on[i]) : n).map((o) => <Tick key={o.id} t={o.t} on={on[i] === o.id} off={i < fixed} onClick={() => setOn(follow(l, [...on.slice(0, i), o.id]))} />)}</div></Step>)}
          {on.length && !more && !set ? <Note tone="warn" icon={I.TriangleAlert}>KU Loket kent deze combinatie niet. Kies iets anders.</Note> : null}
          {set && set.name ? <p class="sub">Afstudeerrichting: {set.name}</p> : null}
          {fixed ? <><p class="sub">Dit volgt uit wat je nu al volgt.</p><Btn small icon={I.RefreshCw} onClick={() => opts(phase, true)}>Andere opties kiezen</Btn></> : all ? <Btn small icon={I.Undo2} onClick={() => opts(phase, false)}>Terug naar je eigen opties</Btn> : null}
        </> : l ? <Note icon={I.CircleCheck}>Voor deze opleiding hoef je geen opties te kiezen.</Note> : null : null}
        {err ? <Note tone="bad" icon={I.TriangleAlert} action={ph && l ? null : <Btn small onClick={() => (ph && phase ? opts(phase, all) : start())}>Opnieuw</Btn>}>{why(err)}</Note> : null}
      </div>
    </Modal>
  );
}
const line = (c) => [c.seen && +c.phase ? phaseT(c.phase) : '', ...c.opts, ...c.teach, c.from ? `van ${dDate(c.from)} tot ${dDate(c.to)}` : ''].filter(Boolean).join(' · ');
function Study({ x, done }) {
  const s = { id: x.id, y: x.y }, key = '~herin-s:' + x.id, load = () => api.again.study(s), { data: d, loading, err, reload } = useData(key, load, 6e4), [open, setOpen] = useState(null), [out, setOut] = useState(null), [busy, setBusy] = useState(''), away = useRef(false), part = x.parts.find((p) => p.own === 'studie') || {};
  const both = async () => { await refresh(key, load); await done(); };
  // back from KU Loket's own page: look at what you added there
  useEffect(() => { const f = () => { if (away.current && document.visibilityState === 'visible') { away.current = false; both().catch(() => {}); } }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [x.id]);
  if (loading) return <Skel n={4} h={80} />; if (err) return <Oops title="Je studiekeuze laadt niet" err={err} reload={reload} />;
  const add = async (c) => { setBusy(c.id); try { const full = await api.again.offer(s, c.id); if (full.ok) { await api.again.keep(s, full); await both(); toast(`${full.t} toegevoegd`); } else setOpen(full); } catch (e) { failed(e, 'Toevoegen lukte niet.'); } setBusy(''); };
  const any = d.list.length + d.courses.length, T = d.text;
  return (
    <div class="rh">
      <h2 class="ap-h">Wat ga je studeren in {span(x.y)}?</h2>
      {['STUDIEVOORTGANG', 'NEGATIEF LEERKREDIET', 'PREAFSTUDEREND'].filter((k) => T[k]).map((k) => <Note key={k} tone="warn" icon={I.TriangleAlert}><Html html={T[k]} /></Note>)}
      {T['BIJKOMENDE TOELATING'] && d.list.some((c) => c.extra) ? <Note tone="warn" icon={I.TriangleAlert}><Html html={T['BIJKOMENDE TOELATING']} /></Note> : null}
      <Step t="Gekozen">
        {d.list.map((c) => <div class="ap-d" key={c.id}><I.GraduationCap size={19} /><span class="m"><b>{c.t}</b>{line(c) ? <small>{line(c)}</small> : null}</span>{c.ok ? <Tag tone="green">Volledig</Tag> : <Btn small kind="pri" onClick={() => setOpen(c)}>Vervolledigen</Btn>}<IconBtn icon={I.Trash2} size={17} label={`${c.t} weghalen`} onClick={() => setOut({ c })} /></div>)}
        {d.courses.map((c) => <div class="ap-d" key={c.id + c.prog}><I.BookOpen size={19} /><span class="m"><b>{c.t}</b><small>{c.at || 'Los vak met een creditcontract'}</small></span><IconBtn icon={I.Trash2} size={17} label={`${c.t} weghalen`} onClick={() => setOut({ v: c })} /></div>)}
        {any ? null : <p class="sub">Je koos nog niets.{d.offer.length ? ' Kies hieronder uit wat KU Leuven voorstelt.' : ''}</p>}
      </Step>
      {d.offer.length ? <Step t="Voorstel van KU Leuven">{d.before.length ? <p class="sub">Je was in {span(String(+x.y - 1))} ingeschreven voor {d.before.join(' en ')}.</p> : null}{d.offer.map((c) => <div class="ap-d" key={c.id}><I.GraduationCap size={19} /><span class="m"><b>{c.t}</b></span><Btn small icon={I.Plus} busy={busy === c.id} disabled={!!busy} onClick={() => add(c)}>Toevoegen</Btn></div>)}</Step> : null}
      <Step t="Iets anders?"><p class="sub">Een andere opleiding, een los vak of een micro-credential zoek je op de pagina van KU Loket. Kom daarna terug, dan staat je keuze hier.</p><div class="ap-z rh-a"><Btn icon={I.ExternalLink} href={page(s, 'stud')} newTab onClick={() => { away.current = true; }}>Zoeken in KU Loket</Btn></div></Step>
      {part.ok ? <div class="ap-z"><Next x={x} from="studie" /></div> : null}
      {open ? <Complete s={s} c={open} text={T} done={both} onClose={() => setOpen(null)} /> : null}
      {out ? <Sure title="Weghalen uit je keuze?" button="Weghalen" onClose={() => setOut(null)} run={async () => { await (out.c ? api.again.drop(s, out.c) : api.again.dropCourse(s, out.v)); await both(); toast('Weggehaald'); }}><p>{(out.c || out.v).t} staat dan niet meer in je herinschrijving. Je kan het later opnieuw toevoegen.</p></Sure> : null}
    </div>
  );
}

/* ---- privacy: the questions of KU Loket again, for the new year */
function Ask({ x, done }) {
  const at = { id: x.id, y: x.y, t: x.t }, key = '~herin-v:' + x.id, load = () => api.mine.privacyOf(at, 'HIN'), { data: d, loading, err, reload } = useData(key, load, 3e5), [v, setV] = useState({}), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), part = x.parts.find((p) => p.own === 'privacy') || {};
  if (loading) return <Skel n={4} h={84} />; if (err) return <Oops icon={I.ShieldCheck} title="De vragen laden niet" err={err} reload={reload} />;
  const val = (q) => v[q.k] || q.v, open = d.list.filter((q) => !val(q));
  const save = async () => { setTried(true); if (open.length) { toast(`Beantwoord nog: ${open[0].t}`); return; } setBusy(true); try { await api.mine.savePrivacy(at, Object.fromEntries(d.list.map((q) => [q.k, val(q)])), 'HIN'); await done(); await refresh(key, load); setV({}); toast('Je antwoorden zijn bewaard'); } catch (e) { failed(e, 'Bewaren lukte niet.'); } setBusy(false); };
  return (
    <div class="rh">
      <h2 class="ap-h">Wat mag KU Leuven met je gegevens doen?</h2><p class="sub">Beantwoord elke vraag met ja of nee. Later kan je dit altijd nog aanpassen.</p>
      {d.intro ? <Explain title="Uitleg van KU Leuven"><Html html={d.intro} /></Explain> : null}
      <div class="opts pv">{d.list.map((q) => <div class="opt" key={q.k}><span class="m"><b>{q.t}</b>{q.text ? <Html html={q.text} /> : null}</span>{val(q) ? null : <Tag tone={tried ? 'red' : 'orange'}>Nog te kiezen</Tag>}<Seg label={q.t} value={val(q)} onChange={(y) => setV({ ...v, [q.k]: y })} items={[{ id: 'X', label: 'Ja' }, { id: '-', label: 'Nee' }]} /></div>)}</div>
      <div class="ap-z">{part.ok && !Object.keys(v).length ? <Next x={x} from="privacy" /> : <Btn kind="pri" icon={I.Check} busy={busy} onClick={save}>Bewaren</Btn>}</div>
    </div>
  );
}

/* ---- looking it over and handing it in */
function Finish({ x, done }) {
  const s = { id: x.id, y: x.y }, ok = ready(x), { data: d, loading, err, reload } = useData(ok ? '~herin-o:' + x.id : '', () => api.again.overview(s), 0), [ask, setAsk] = useState(false), miss = x.parts.filter((p) => !p.ok && !p.free);
  if (!ok) return <div class="rh"><h2 class="ap-h">Nog niet alles is klaar</h2><p class="sub">Je kan indienen zodra deze onderdelen in orde zijn:</p><div class="rh-l">{miss.map((p) => <Row key={p.id} x={x} p={p} />)}</div></div>;
  if (loading) return <Skel n={4} h={80} />; if (err) return <Oops title="Je overzicht laadt niet" err={err} reload={reload} />;
  return (
    <div class="rh">
      <h2 class="ap-h">Klopt alles?</h2><p class="sub">Dit dien je in voor {span(x.y)} bij {x.t}.</p>
      <div class="rh-c"><Facts list={[['Naam', d.name], ['Studentennummer', d.nr]]} /></div>
      {d.list.map((c, i) => <div class="rh-c" key={i}><b>{c.t}</b>{c.spec ? <p>{c.spec}</p> : null}{c.opts.concat(c.courses).map((t) => <p key={t}>{t}</p>)}{c.from ? <p class="sub">Van {dDate(c.from)} tot {dDate(c.to)}</p> : null}</div>)}
      {d.extras.length ? <Step t="Extra’s en voordelen"><ul class="ap-ul">{d.extras.map((t) => <li key={t}>{t}</li>)}</ul></Step> : null}
      {d.docs.length ? <Step t="Documenten"><ul class="ap-ul">{d.docs.map((o) => <li key={o.t}>{o.t}{o.st ? ` (${o.st})` : ''}</li>)}</ul></Step> : null}
      <Step t="Waar je mee akkoord gaat">{x.sign ? <Html html={x.sign} /> : <p class="sub">Je inschrijving wordt definitief en je betaalt studiegeld.</p>}</Step>
      <div class="ap-z"><Btn kind="pri" icon={I.Send} onClick={() => setAsk(true)}>Herinschrijving indienen</Btn></div>
      {ask ? <Sure title="Je herinschrijving indienen?" button="Ja, dien in" back="Nog niet" onClose={() => setAsk(false)} run={async () => { await api.again.handIn(s); await done(); toast('Je herinschrijving is ingediend'); go(AT); }}><p>Je schrijft je in voor {d.list.map((c) => c.t).join(' en ') || 'wat je koos'} in {span(x.y)}. <b>Je inschrijving wordt daarmee definitief</b> en KU Leuven rekent studiegeld aan. Hier kan je daarna niets meer wijzigen.</p></Sure> : null}
    </div>
  );
}

/* ---- the page */
const Mark = ({ p }) => (p.ok ? <I.CircleCheck size={19} class="ok" /> : <i class={cx(p.begun && 'half')} />);
/** one part: ours opens here, the others on the page of KU Loket */
const Row = ({ x, p, on }) => { const body = <><Mark p={p} /><span class="m"><b>{p.t}</b><small>{p.ok ? 'In orde' : p.free ? 'Hoeft niet' : p.begun ? 'Nog niet volledig' : 'Nog te doen'}</small></span></>; return p.own ? <a class={cx(on && 'on')} aria-current={on ? 'page' : undefined} href={H(`${AT}/${p.own}`)}>{body}</a> : <a href={page(x, p.link)} target="_blank" rel="noopener">{body}<I.ExternalLink size={15} /></a>; };
const Flow = ({ x }) => (x.steps.length ? <ol class="rh-f">{x.steps.map((s) => <li key={s.id} class={cx(s.st === 'Success' && 'ok', s.st === 'Warning' && 'on')}><i>{s.st === 'Success' ? <I.Check size={13} /> : null}</i>{s.t}</li>)}</ol> : null);
const HOW = [['Je gegevens nakijken', 'Je adres, je gsm-nummer en of je op kot gaat.'], ['Je opleiding kiezen', 'KU Leuven stelt voor wat bij je past. Een fase en opties kies je zelf.'], ['Privacyvragen beantwoorden', 'Je zegt telkens ja of nee.'], ['Alles nakijken en indienen', 'Daarna is je inschrijving definitief. Je ISP vul je pas later in, in september.']];

function Closed({ x }) {
  return (
    <div class="rh">
      {x.done ? <><h2 class="ap-h">Je bent ingeschreven voor {span(x.y)}</h2>{x.text ? <Html html={x.text} /> : null}<div class="ap-z"><Btn icon={I.GraduationCap} href={H('/loket/zr_1027')}>Je inschrijvingen bekijken</Btn></div></> : null}
      <Note icon={I.Clock}><b>Herinschrijven {x.done ? `voor ${span(String(+x.y + 1))} ` : ''}kan nu nog niet.</b> {x.done ? '' : <Html html={x.no} />} KU Leuven mailt je een uitnodiging zodra het kan. Dan open je deze pagina opnieuw.</Note>
      <How />
      <Step t="Dit kan je nu al nakijken"><div class="chips"><Btn icon={I.CircleUser} href={H('/loket/zr_1013')}>Je gegevens</Btn><Btn icon={I.ShieldCheck} href={H('/loket/zr_1012')}>Privacy</Btn><Btn icon={I.Wallet} href={H('/loket/zr_1006')}>Studiegeld</Btn></div></Step>
    </div>
  );
}
const How = () => <Step t="Zo gaat het"><ol class="cl-s">{HOW.map(([t, s]) => <li key={t}><span><b>{t}.</b> {s}</span></li>)}</ol><p class="sub"><a href={WEB} target="_blank" rel="noopener">Alles over herinschrijven bij KU Leuven</a></p></Step>;
function Begin({ x, done }) {
  const [busy, setBusy] = useState(false), start = async () => { setBusy(true); try { await api.again.begin({ id: x.id, y: x.y }); await done(); go(`${AT}/gegevens`); } catch (e) { failed(e, 'Beginnen lukte niet.'); } setBusy(false); };
  return <div class="rh"><h2 class="ap-h">Schrijf je opnieuw in voor {span(x.y)}</h2><p class="sub">{x.before.length ? `Voor ${span(String(+x.y - 1))} ben je ingeschreven voor ${x.before.join(' en ')}. ` : ''}Het duurt een paar minuten. Je kan tussendoor stoppen en later verder gaan.</p><How /><div class="ap-z"><Btn kind="pri" icon={I.ArrowRight} busy={busy} onClick={start}>Begin je herinschrijving</Btn><p class="sub small">Er is niets definitief tot je op het einde zelf indient.</p></div></div>;
}
const Sent = ({ x }) => <div class="rh"><h2 class="ap-h">Je herinschrijving is ingediend</h2>{x.text ? <Html html={x.text} /> : <p class="sub">KU Leuven bekijkt ze. Je hoeft nu niets te doen.</p>}</div>;

export function Reenrol({ tab = '' }) {
  const { data, loading, err, reload } = useData(HOME, () => api.again.home(), 6e4), [cur, setCur] = useState(''), x = (data || []).find((y) => y.id === cur) || (data || [])[0], done = () => refresh(HOME, () => api.again.home());
  if (!x) return <Duo title={TITLE} sub="Voor het volgende academiejaar" left={null}>{loading ? <Skel n={5} h={70} /> : err ? <Oops title="Je herinschrijving laadt niet" err={err} reload={reload} /> : <Note icon={I.Info}>KU Loket vindt geen inschrijving die je kan verlengen.</Note>}</Duo>;
  const busy = x.state === 'busy', todo = x.parts.filter((p) => !p.ok && !p.free), at = busy ? (x.parts.some((p) => p.own === tab) || tab === END ? tab : ready(x) ? END : (todo.find((p) => p.own) || {}).own || END) : '';
  const left = <>
    {data.length > 1 ? <>{data.map((y) => <Item key={y.id} icon={I.GraduationCap} t={y.t} s={span(y.y)} on={y === x} onClick={() => { setCur(y.id); go(AT); }} />)}<div class="rh-s" /></> : null}
    {busy ? <>
      <h2 class="bp-h">Herinschrijven voor {span(x.y)}</h2>
      {x.back ? <Note tone="warn" icon={I.TriangleAlert}><b>KU Leuven vraagt een aanpassing.</b> Lees de berichten, pas aan wat nodig is en dien opnieuw in.</Note> : null}
      <div class="rh-l">{x.parts.map((p) => <Row key={p.id} x={x} p={p} on={p.own === at} />)}<a class={cx(at === END && 'on')} aria-current={at === END ? 'page' : undefined} href={H(`${AT}/${END}`)}><I.Send size={18} /><span class="m"><b>Nakijken en indienen</b><small>{ready(x) ? 'Klaar om in te dienen' : `Nog ${plural(todo.length, 'onderdeel', 'onderdelen')} te doen`}</small></span></a></div>
    </> : <><h2 class="bp-h">Je inschrijving voor {span(x.y)}</h2>{x.state === 'new' ? <p class="sub">Je begon nog niet.</p> : <Flow x={x} />}</>}
    {x.state === 'busy' || x.state === 'sent' ? <div class="ap-z"><Btn icon={I.MessagesSquare} href={page(x, 'chat')} newTab>{x.mail ? plural(x.mail, 'nieuw bericht', 'nieuwe berichten') : 'Vraag aan Inschrijvingen'}</Btn></div> : null}
  </>;
  return <Duo title={TITLE} sub={x.t} acts={<Btn kind="ghost" small icon={I.ExternalLink} href={WEB} newTab>Uitleg van KU Leuven</Btn>} left={left}>
    {x.state === 'closed' ? <Closed x={x} /> : x.state === 'new' ? <Begin x={x} done={done} /> : x.state === 'sent' ? <Sent x={x} /> : <div key={x.id + at}>{at === 'gegevens' ? <Personal x={x} done={done} /> : at === 'studie' ? <Study x={x} done={done} /> : at === 'privacy' ? <Ask x={x} done={done} /> : <><Finish x={x} done={done} />{x.text ? <Explain title="Uitleg van KU Leuven"><Html html={x.text} /></Explain> : null}</>}</div>}
  </Duo>;
}
