/* Stuvo: ask for money, a loan or a laptop. First your applications; then one of them, with its steps on the left and the questions of a step on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { badKid, changes, ctx, ask as asks, halfway, KINDS, missing, nameOf, said, steps, TITLE, wrong } from '../../data/stuvoform.js';
import { Btn, Explain, I, IconBtn, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Duo, Files, Item, Step, Sure, Tick } from '../apply.jsx';
import { Facts, Field } from '../form.jsx';
import { failed, Html, Oops } from '../parts.jsx';
import { api, peek, refresh, toast, useData } from '../store.js';
import { loketUrl } from './loket.jsx';

const INFO = 'https://www.kuleuven.be/stuvo/studiekosten', yearT = (y) => (y ? `${y}-${+y + 1}` : ''), plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const kindsOf = (aan) => KINDS.filter(([k]) => aan[k]).map((x) => x[1]).join(', ');

/* ---- one question */
const YN = [['1', 'Ja'], ['2', 'Nee']], NOTHING = { born: '', alim: '', study: '', kot: '', help: '', name: '' };
const Few = ({ q, v, set }) => <Seg label={q.t} value={v} onChange={set} items={q.opts.map(([id, label]) => ({ id, label }))} />;
function Kid({ x, n, full, set, drop, tried }) {
  const bad = tried && badKid(x, full), few = (k, t, opts = YN) => <div class="sq-k"><span>{t}</span><Few q={{ t, opts }} v={x[k]} set={(y) => set({ ...x, [k]: y })} /></div>;
  return <div class="xm-c sq-c"><header><b>{x.name || `Kind ${n}`}</b><IconBtn icon={I.Trash2} size={17} label={`Kind ${n} weghalen`} onClick={drop} /></header>
    <div class="form fm"><Field f={{ t: 'Geboortedatum', type: 'date', half: true }} v={x.born.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3')} set={(y) => set({ ...x, born: y.replace(/-/g, '') })} /></div>
    {full ? <>{few('alim', 'Krijgt dit kind alimentatie?', [...YN, ['3', 'Weet ik niet']])}{few('study', 'Studeert dit kind aan een hogeschool of universiteit?')}{x.study === '1' ? <>{few('kot', 'Zit het op kot?')}{few('help', 'Vraagt het ook steun aan de sociale dienst van zijn school?')}{x.help === '1' ? <div class="form fm"><Field f={{ t: 'Naam' }} v={x.name} set={(y) => set({ ...x, name: y.slice(0, 150) })} /></div> : null}</> : null}</> : null}
    {bad ? <small class="fm-e">{bad}</small> : null}</div>;
}
/** rows you can add to: your children, or schools outside Flanders */
function List({ list, set, add, blank, children }) { const n = useRef(0); return <>{list.map((x, i) => children(x, i, (y) => set(list.map((z) => (z === x ? y : z))), () => set(list.filter((z) => z !== x))))}<Btn icon={I.Plus} onClick={() => set([...list, { ...blank, id: 'nieuw' + ++n.current }])}>{add}</Btn></>; }
function Quest({ q, v, set, bad, tried }) {
  const x = v[q.k], put = (y) => set({ [q.k]: y }), info = q.info ? <Explain title="Uitleg"><Html html={q.info} /></Explain> : null, err = bad && !(q.type === 'kids' && x === '1' && (v.kids || []).length) ? <small class="fm-e">{bad}</small> : null, head = q.head ? <h3 class="sq-h">{q.head}</h3> : null;
  const box = (body) => <>{head}<fieldset class="sq-q"><legend>{q.t}</legend>{info}{body}{err}</fieldset></>;
  switch (q.type) {
    case 'html': return <>{head}<Html html={q.html} class="sq-t" /></>;
    case 'pick': return box(q.opts.every((o) => o[1].length < 14) ? <Few q={q} v={x} set={put} /> : <div role="radiogroup" aria-label={q.t}>{q.opts.map(([k, t]) => <Tick key={k} t={t} on={x === k} onClick={() => put(k)} />)}</div>);
    case 'ticks': return box(<div class="sq-2">{q.opts.map(([k, t]) => <Tick key={k} many t={t} on={!!v[k]} onClick={() => set({ [k]: !v[k] })} />)}{v[q.other[0]] ? <div class="form"><Field f={{ t: 'Welke andere?' }} v={v[q.other[1]] || ''} set={(y) => set({ [q.other[1]]: y.slice(0, q.other[2]) })} /></div> : null}</div>);
    case 'yes': return <>{head}<div class="sq-y"><Tick many t={q.t} s={q.s} on={!!x} onClick={() => put(!x)} />{q.html ? <Html html={q.html} class="sq-t" /> : null}{err}</div></>;
    case 'kids': return box(<><Few q={{ t: q.t, opts: YN }} v={x} set={put} />{x === '1' ? <List list={v.kids || []} blank={NOTHING} add="Kind toevoegen" set={(kids) => set({ kids })}>{(k, i, on, off) => <Kid key={k.id} x={k} n={i + 1} full={q.full} set={on} drop={off} tried={tried} />}</List> : null}</>);
    case 'schools': return <div class="sq-y"><List list={v.schools || []} blank={{ name: '', sp: '' }} add="School toevoegen" set={(schools) => set({ schools })}>{(s, i, on, off) => <div class="sq-r form fm" key={s.id}><Field f={{ t: 'School' }} v={s.name} set={(y) => on({ ...s, name: y.slice(0, 50) })} /><Field f={{ t: 'Studiepunten' }} v={s.sp} set={(y) => on({ ...s, sp: y.replace(/\D/g, '').slice(0, 3) })} /><IconBtn icon={I.Trash2} size={17} label={`${s.name || 'School'} weghalen`} onClick={off} /></div>}</List>{err}</div>;
    case 'studies': return <><h3 class="sq-h">Dit weet KU Loket al</h3>{v.studies.length ? v.studies.map((s, i) => <div class="ap-l" key={i}><span class="m"><b>{s.t}</b><small>{s.at}</small></span></div>) : <p class="sub">{v.main || 'KU Loket vindt nog geen inschrijving.'}</p>}</>;
    default: {
      const money = q.type === 'money', n = String(x || '').length;
      return <>{head}<div class="form fm sq-f"><Field f={{ ...q, type: q.type === 'year' || money ? 'text' : q.type, t: money ? `${q.t} (in euro)` : q.t, half: money || q.type === 'year' || q.type === 'tel' || q.type === 'select', hint: q.max >= 150 && n > q.max * 0.7 ? `${n} van ${q.max} tekens` : q.hint, ...(q.type === 'select' ? { opts: [['', 'Kies'], ...q.opts] } : {}) }} v={x || ''} bad={bad} set={(y) => put(q.type === 'year' ? y.replace(/\D/g, '').slice(0, 4) : money ? y.replace(/[^\d.,]/g, '').slice(0, q.max) : y.slice(0, q.max || 999))} /></div></>;
    }
  }
}

/* ---- the steps */
const Foot = ({ onBack, busy, onLater, onNext, next = 'Verder', icon }) => <div class="ap-z st-b">{onBack ? <Btn kind="ghost" icon={I.ArrowLeft} onClick={onBack} disabled={!!busy}>Vorige</Btn> : null}<span class="sp" />{onLater ? <Btn onClick={onLater} disabled={!!busy} busy={busy === 'list'}>Bewaren voor later</Btn> : null}<Btn kind="pri" icon={icon} onClick={onNext} disabled={!!busy} busy={busy === 'next'}>{next}</Btn></div>;

function Choose({ o, head, wish, done }) {
  const [y, setY] = useState(o.y || (o.years.length === 1 ? o.years[0].id : '')), [a, setA] = useState(o.aan), [busy, setBusy] = useState(''), [tried, setTried] = useState(false), [ask, setAsk] = useState(''), can = useData(y ? 'stuvo-mag:' + y : '', () => api.stuvo.offered(y), 36e5), ok = useData(y ? 'stuvo-school:' + y : '', () => api.stuvo.allowed(y), 36e5);
  const some = KINDS.some(([k]) => a[k]), bad = !y ? 'Kies een academiejaar.' : !some ? 'Duid minstens één soort steun aan.' : a.diagnoz && !a.inkomensgegevens ? 'Kies of je gegevens over jullie inkomen kan bezorgen.' : '', dirty = y !== o.y || Object.keys(a).some((k) => a[k] !== o.aan[k]);
  const save = async (to, sure, more) => {
    const n = more ? { ...a, toelage: true } : a;
    if (dirty || more) { setBusy(to === 'list' ? 'list' : 'next'); try { if (o.ready && sure !== 'wis' && !more && await api.stuvo.wipes(o.key, n)) { setBusy(''); setAsk({ wipe: true, to }); return; } if (n.diagnoz && n.inkomensgegevens === '1' && !n.toelage && sure !== 'zonder' && (can.data || {}).toelage !== false && !(await api.stuvo.hasGrant(y))) { setBusy(''); setAsk({ grant: true, to }); return; } await api.stuvo.choose(o, y, n); await refresh('~stuvo:' + o.key, () => api.stuvo.open(o.key)); } catch (e) { setBusy(''); if (sure) throw e; failed(e, 'Bewaren is niet gelukt.'); return; } }
    setBusy(''); await done(to, dirty || more);
  };
  const go = (to) => { if (to === 'list' && !dirty) return done(to); if (bad) { setTried(true); toast(bad); return undefined; } return save(to); };
  useEffect(() => { wish.current = go; });
  return <>{head}
    <Step t="Academiejaar" need={tried && !y && 'Kies een jaar.'}>{o.years.length ? <Seg label="Academiejaar" value={y} onChange={(x) => { setY(x); setA({ ...Object.fromEntries(Object.keys(a).map((k) => [k, false])), inkomensgegevens: '' }); }} items={o.years.map((x) => ({ id: x.id, label: x.t }))} /> : <p class="sub">KU Loket geeft nu geen academiejaar om een aanvraag voor te doen.</p>}</Step>
    {ok.data && !ok.data.ok ? <Campus /> : null}
    {y ? <Step t="Welke steun vraag je?" need={tried && y && !some && 'Duid er minstens één aan.'}><p class="sub">Je kan er meer dan één kiezen.</p>{can.loading ? <Skel n={5} h={62} /> : KINDS.map(([k, t, s, more]) => { const off = (can.data || {})[k] === false; return <div class="ap-m" key={k}><Tick many t={t} s={off ? 'Dit kan je nu niet aanvragen.' : s} off={off && !a[k]} on={a[k]} onClick={() => setA({ ...a, [k]: !a[k] })} />{a[k] ? <div class="ap-o"><Html html={more} class="sq-t" />{k === 'diagnoz' ? <><Tick t="Ik kan gegevens over het inkomen van mijn gezin bezorgen" on={a.inkomensgegevens === '1'} onClick={() => setA({ ...a, inkomensgegevens: '1' })} /><Tick t="Ik heb die gegevens niet" s="Stuvo contacteert je dan voor een afspraak." on={a.inkomensgegevens === '2'} onClick={() => setA({ ...a, inkomensgegevens: '2' })} />{tried && !a.inkomensgegevens ? <small class="fm-e">Kies wat bij je past.</small> : null}</> : null}</div> : null}</div>; })}</Step> : null}
    {+y > 2025 && (a.toelage || a.voorschot) ? <Note tone="warn" icon={I.TriangleAlert}><b>Voor een studietoelage gelden dit jaar extra voorwaarden.</b> Je neemt minstens 54 studiepunten op en bent jonger dan 30, tenzij je onder een uitzondering valt. Daarom vraagt Stuvo bij je aanvraag ook een <a href={INFO + '/steun/studietoelage-van-de-vlaamse-gemeenschap/verklaring-op-eer-bij-je-aanvraag-voor-studiefinanciering-van-stuvo'} target="_blank" rel="noopener">verklaring op eer over je studiepunten</a>.</Note> : null}
    <Foot busy={busy} onLater={() => go('list')} onNext={() => go('next')} />
    {ask.wipe ? <Sure title="Opnieuw beginnen met de rest?" button="Ja, wijzig mijn keuze" back="Nee, laat staan" onClose={() => setAsk('')} run={() => save(ask.to, 'wis')}><p>Als je deze keuze wijzigt, wist KU Loket alles wat je bij de volgende stappen al invulde, ook je documenten.</p></Sure> : null}
    {ask.grant ? <Modal title="Ook een toelage aanvragen?" width={480} onClose={() => setAsk('')} foot={<><Btn kind="ghost" onClick={() => { setAsk(''); save(ask.to, 'zonder').catch(failed); }}>Nee, alleen het onderzoek</Btn><Btn kind="pri" onClick={() => { setAsk(''); save(ask.to, 'zonder', true).catch(failed); }}>Ja, vraag ook een toelage</Btn></>}><p>Je kan gegevens over jullie inkomen bezorgen. Daarmee kan Stuvo ook berekenen of je recht hebt op een toelage. Die vroeg je voor {yearT(y)} nog niet aan.</p></Modal> : null}
  </>;
}

function Papers({ o, head, wish, done, mark }) {
  const k = `~stuvo:${o.key}:documenten`, { data, loading, err, reload } = useData(k, () => api.stuvo.load('documenten', o), 0), [busy, setBusy] = useState(''), docs = (data || {}).docs || [], left = docs.filter((t) => t.must && !t.files.length);
  useEffect(() => { wish.current = done; if (data) mark('documenten', left.map((t) => t.t)); }, [data]);
  const add = async (t, l) => { setBusy(t.id); const bad = []; for (const x of t.many ? l : l.slice(0, 1)) { try { await api.loketFile(...api.stuvo.slot(), x.file, `${o.key}|${t.id}|${x.file.name}`); } catch { bad.push(x.file.name); } } toast(bad.length ? `${bad.join(', ')} is niet opgeladen. Probeer het nog eens.` : 'Je document is toegevoegd'); await reload(); setBusy(''); };
  return <>{head}{loading ? <Skel n={4} h={90} /> : err ? <Oops title="De documenten laden niet" err={err} reload={reload} /> : <>
    <p class="sub">Voeg elk document toe als pdf of als foto (jpg). Meer bladzijden van één document zet je best samen in één pdf. Heb je nog niet alles? Bewaar je aanvraag dan en kom later terug.</p>
    {docs.map((t) => <Step key={t.id} t={t.t} need={t.must && !t.files.length ? 'Verplicht' : ''}>{t.say ? <Html html={t.say} class="sq-t" /> : null}{busy === t.id ? <p class="sub"><i class="spin" /> Bezig met opladen</p> : null}<Files list={t.files} fresh={[]} setFresh={(l) => add(t, l)} kinds={[]} types={/\.(pdf|jpe?g)$/i} hint="Sleep het hierheen of kies het. Pdf of jpg, hoogstens 10 MB." full={!t.many && t.files.length > 0} href={(f) => api.stuvo.fileUrl(o, f)} onRemove={async (f) => { await api.stuvo.dropFile(o, f); await reload(); }} /></Step>)}
    {docs.length ? null : <p class="sub">Voor deze aanvraag zijn geen documenten nodig.</p>}
    <p class="sub small ap-q">Lukt het niet om een document te bezorgen? Neem dan contact op met <a href={INFO + '/contact'} target="_blank" rel="noopener">Stuvo</a>.</p>
    <Foot busy={busy} onBack={() => done('prev')} onLater={() => done('list')} onNext={() => { if (left.length) toast(`Er ontbreekt nog: ${left.map((t) => t.t).join(', ')}. Je kan verder, maar nog niet doorsturen.`); done('next'); }} />
  </>}</>;
}

function Questions({ id, o, head, wish, done, mark, todo, sent }) {
  const k = `~stuvo:${o.key}:${id}`, c = ctx(o), { data, loading, err, reload } = useData(k, () => api.stuvo.load(id, o), 0), [d, setD] = useState({}), [tried, setTried] = useState(false), [own, setOwn] = useState({}), [busy, setBusy] = useState(''), [ask, setAsk] = useState(false), el = useRef(null), last = id === 'verklaring';
  const v = { ...data, ...d }, list = data ? asks(id, v, c) : [], set = (x) => { setD((p) => ({ ...p, ...x })); if (Object.keys(own).length) setOwn({}); }, bad = (q) => own[q.k] || (tried && wrong(q, v)) || '';
  const dirty = data && (Object.keys(changes(id, data, v, c)).length > 0 || ['kids', 'schools'].some((x) => d[x] && JSON.stringify(d[x]) !== JSON.stringify(data[x])));
  const show = (text) => { setTried(true); toast(text); setTimeout(() => { const x = el.current && el.current.querySelector('.fm-e'); if (x) x.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); };
  const go = async (to) => {
    if (!data || busy) return; if (last) { done(to); return; } // what you confirm here only goes along when you send the form
    const gaps = missing(id, v, c); if (to === 'next' && gaps.length) { show(gaps.length === 1 ? 'Eén vraag is nog niet goed ingevuld' : `${gaps.length} vragen zijn nog niet goed ingevuld`); return; }
    const half = halfway(id, v, c); if (half.length) { show(`Kijk dit eerst na: ${nameOf(half[0])}`); return; }
    if (dirty) {
      setBusy(to === 'next' || to === 'list' ? to : 'other');
      try { if (id === 'gegevens') { const w = await api.stuvo.checkOwn({ ...v, bankrekening: v.bankrekening !== data.bankrekening ? v.bankrekening : '', telefoonNr: v.telefoonNr !== data.telefoonNr ? v.telefoonNr : '' }); if (Object.keys(w).length) { setOwn(w); setBusy(''); show(Object.values(w)[0]); return; } } await api.stuvo.save(id, o, data, v); await refresh(k, () => api.stuvo.load(id, o)); if (['situatie', 'zelf'].includes(id)) await refresh('~stuvo:' + o.key, () => api.stuvo.open(o.key)); } catch (e) { setBusy(''); failed(e, 'Bewaren is niet gelukt.'); return; }
      setBusy('');
    }
    mark(id, gaps.map(([q]) => nameOf(q))); done(to, dirty && ['situatie', 'zelf'].includes(id));
  };
  useEffect(() => { wish.current = go; });
  if (loading) return <>{head}<Skel n={5} h={64} /></>; if (err) return <>{head}<Oops title="Deze stap laadt niet" err={err} reload={reload} /></>;
  const open = last ? Object.entries(todo).filter((x) => x[1].length) : [];
  return <div ref={el} class="sq-b">{head}
    {last ? open.length ? <Note tone="warn" icon={I.TriangleAlert}><b>Er ontbreekt nog iets.</b> Vul dit eerst aan, daarna kan je doorsturen.<ul class="ap-ul">{open.map(([s, l]) => <li key={s}><button type="button" class="sq-a" onClick={() => done(s)}>{TITLE[s]}</button>: {l.join(', ')}</li>)}</ul></Note> : <Note icon={I.CircleCheck}>Alles is ingevuld. Lees de verklaringen en stuur je aanvraag door. {v.email ? <>Een kopie gaat naar {v.email}.</> : 'Je krijgt een kopie in je mailbox van KU Leuven.'}</Note> : null}
    {list.map((q, i) => <Quest key={q.k || q.type + i} q={q} v={v} set={set} bad={bad(q)} tried={tried} />)}
    {last ? <p class="sub small ap-q">KU Leuven gebruikt je gegevens om je aanvraag te behandelen, en kan ze delen met andere diensten van KU Leuven om je een korting, voorrang of uitstel van betaling te geven. <a href="https://www.kuleuven.be/privacy" target="_blank" rel="noopener">Meer over je privacy</a></p> : null}
    <Foot busy={busy} onBack={() => go('prev')} onLater={() => go('list')} next={last ? 'Doorsturen' : 'Verder'} icon={last ? I.Send : null} onNext={() => { if (!last) { go('next'); return; } if (open.length) { toast(`Vul eerst dit aan: ${TITLE[open[0][0]]}`); return; } if (missing(id, v, c).length) show('Vink eerst de verklaringen aan'); else setAsk(true); }} />
    {ask ? <Sure title="Aanvraag doorsturen?" button="Ja, stuur door" back="Nog niet" onClose={() => setAsk(false)} run={async () => { const r = await api.stuvo.review(o); if (Object.keys(r).length) { Object.entries(r).forEach(([s, l]) => mark(s, l)); throw Object.assign(new Error('onvolledig'), { nl: `Er ontbreekt nog iets bij: ${Object.keys(r).map((s) => TITLE[s]).join(', ')}.` }); } await api.stuvo.send(o, v); toast('Je aanvraag is doorgestuurd'); await sent(); }}><p>Je vraagt bij Stuvo aan: <b>{kindsOf(o.aan)}</b>, voor {yearT(o.y)}. Daarna kan je niets meer wijzigen.</p></Sure> : null}
  </div>;
}

/** what you sent, to read again */
function Sent({ o, row }) {
  const { data, loading, err, reload } = useData(`~stuvo:${o.key}:alles`, () => api.stuvo.all(o), 3e5), c = ctx(o);
  return <><div class="ap-t"><h2>{row.t || 'Aanvraag bij Stuvo'}</h2>{row.say ? <Tag tone={/goed|toege/i.test(row.say) ? 'green' : /afge|weiger/i.test(row.say) ? 'red' : ''}>{row.say}</Tag> : null}</div>
    <Facts list={[['Je vroeg aan', kindsOf(o.aan)], ['Academiejaar', yearT(o.y)], ['Doorgestuurd op', row.sent], ['Nummer', o.no, true]]} />
    {loading ? <Skel n={4} h={70} /> : err ? <Oops title="Je antwoorden laden niet" err={err} reload={reload} /> : data.filter(([id]) => id !== 'verklaring').map(([id, v]) => { const l = id === 'documenten' ? null : [...(id === 'studies' ? [['Je studies', v.studies.map((s) => s.t).join(', ') || v.main]] : []), ...asks(id, v, c).filter((q) => q.k).map((q) => [nameOf(q), said(q, v)])].filter((x) => x[1]), docs = l ? [] : v.docs.flatMap((t) => t.files.map((f) => ({ ...f, kind: t.id }))); return l && !l.length ? null : <Step key={id} t={TITLE[id]}>{l ? <Facts list={l} /> : docs.length ? <Files list={docs} fresh={[]} kinds={v.docs.map((t) => [t.id, t.t])} locked href={(f) => api.stuvo.fileUrl(o, f)} /> : <p class="sub">Je voegde geen documenten toe.</p>}</Step>; })}
  </>;
}

const Campus = () => <Note tone="warn" icon={I.TriangleAlert}><b>Is dit voor jouw school?</b> KU Loket vindt dit jaar geen hoofdinschrijving aan een van de scholen waarvoor dit dient: KU Leuven in Leuven, Antwerpen, Kortrijk, Sint-Katelijne-Waver en Geel, UCLL in Leuven en Diest, en LUCA campus Lemmens. Studeer je ergens anders, <a href={INFO + '/aanvraag-financiele-tussenkomst'} target="_blank" rel="noopener">vraag het dan aan je eigen Stuvo</a>.</Note>;
function Start({ onBegin, school }) {
  const [busy, setBusy] = useState(false);
  return <><h2 class="ap-h">Heb je hulp nodig om je studie te betalen?</h2><p class="sub">Stuvo helpt met geld, een renteloze lening, een laptop of de zoektocht naar een studentenjob. Je kan in één aanvraag meer dan één ding vragen.</p>
    {school && !school.ok ? <Campus /> : null}
    <div class="sq-k7">{KINDS.map(([k, t, s]) => <div class="ap-l" key={k}><span class="m"><b>{t}</b><small>{s}</small></span></div>)}</div>
    <div class="ap-z"><Btn kind="pri" icon={I.Plus} busy={busy} onClick={async () => { setBusy(true); try { await onBegin(); } catch (e) { failed(e, 'KU Loket kon geen aanvraag beginnen.'); setBusy(false); } }}>Begin een aanvraag</Btn><p class="sub small">Hou gegevens over je gezin, jullie inkomen en je rekeningnummer klaar. Je kan tussendoor stoppen: niets gaat naar Stuvo voor je zelf op doorsturen klikt.</p></div>
    <p class="sub small ap-q">Wil je een verminderd studiegeld? Dat vraag je niet hier, maar via <a href={INFO + '/je-studie-betalen'} target="_blank" rel="noopener">Je studie betalen</a>.</p></>;
}

export function Stuvo() {
  const h = useData('~stuvo', () => api.stuvo.home(), 6e4), school = useData('stuvo-school:0000', () => api.stuvo.allowed(), 36e5), [cur, setCur] = useState(null), [step, setStep] = useState(''), [todo, setTodo] = useState(null), [ask, setAsk] = useState(false), wish = useRef(null), top = useRef(null);
  const f = useData(cur ? '~stuvo:' + cur.key : '', () => api.stuvo.open(cur.key), 3e4), o = f.data, l = o ? steps(ctx(o)) : [], mark = (id, w) => setTodo((t) => (JSON.stringify((t || {})[id] || []) === JSON.stringify(w) ? t : { ...t, [id]: w }));
  // where you were: the first step that is not finished
  useEffect(() => { if (!o || step || !cur || !cur.open) return; if (!o.ready) { setTodo({}); setStep('aanvraag'); return; } api.stuvo.review(o).then((r) => { setTodo(r); setStep((s) => s || steps(ctx(o)).find((x) => (r[x] || []).length) || 'verklaring'); }, () => { setTodo({}); setStep((s) => s || 'aanvraag'); }); }, [o, cur]);
  const open = (x) => { setCur(x); setStep(''); setTodo(null); wish.current = null; }, home = async () => { open(null); await h.reload(); }, nav = (x) => { if (wish.current) wish.current(x); else if (x === 'list') home(); };
  /** after a step was saved: on to the next one, one you chose, or out */
  const done = async (to, changed) => {
    if (to === 'list') { toast('Je aanvraag is bewaard'); await home(); return; }
    const n = peek('~stuvo:' + cur.key) || o, s = steps(ctx(n)), i = s.indexOf(step), next = to === 'next' ? s[Math.min(i + 1, s.length - 1)] : to === 'prev' ? s[Math.max(i - 1, 0)] : s.includes(to) ? to : s[i];
    if (changed) api.stuvo.review(n).then(setTodo, () => {}); wish.current = null; setStep(next); setTimeout(() => top.current && top.current.scrollIntoView({ block: 'start' }), 30);
  };
  const rows = h.data || { open: [], sent: [] }, item = (x) => <Item key={x.key + x.kind} t={x.t || `Aanvraag ${yearT(x.y) || 'zonder jaar'}`} s={[x.t && yearT(x.y), x.open ? x.made && `begonnen op ${x.made}` : x.sent].filter(Boolean).join(' · ')} on={cur && cur.key === x.key && cur.kind === x.kind} onClick={() => open(x)}>{x.open ? null : <Tag>{x.say}</Tag>}</Item>;
  const inIt = cur && cur.open, left = h.loading ? <Skel n={2} h={56} /> : inIt ? <>
    <Btn icon={I.ArrowLeft} onClick={() => nav('list')}>Alle aanvragen</Btn>
    <h3>{o && o.y ? `Je aanvraag voor ${yearT(o.y)}` : 'Je aanvraag'}</h3>
    {l.map((x, i) => { const n = ((todo || {})[x] || []).length; return <Item key={x} t={`${i + 1}. ${TITLE[x]}`} on={step === x} onClick={() => step !== x && nav(x)}>{!todo || x === 'verklaring' || !o.ready ? null : n ? <Tag tone="orange">{n} open</Tag> : <I.Check size={17} aria-label="In orde" />}</Item>; })}
    {o && !o.ready ? <p class="sub small ap-q">Welke stappen volgen, hangt af van wat je aanvraagt.</p> : null}
    <Btn kind="ghost" icon={I.Trash2} class="sq-d" onClick={() => setAsk(true)}>Aanvraag weggooien</Btn>
  </> : <>
    <Btn kind="pri" icon={I.Plus} onClick={() => open(null)}>Nieuwe aanvraag</Btn>
    {rows.open.length ? <><h3>Nog af te werken</h3>{rows.open.map(item)}</> : null}
    <h3>Doorgestuurd</h3>{rows.sent.map(item)}{rows.sent.length ? null : <p class="sub">Je stuurde nog niets door.</p>}
    <Note>Vragen over geld of je situatie? <a href={INFO + '/contact'} target="_blank" rel="noopener">Contacteer Stuvo</a>.</Note>
  </>;
  const head = <><div class="ap-t sq-top" ref={top}><h2>{TITLE[step]}</h2></div><p class="sub">Stap {l.indexOf(step) + 1}{o && o.ready ? ` van ${l.length}` : ''}</p></>, C = { aanvraag: Choose, documenten: Papers }[step] || Questions;
  return <Duo title="Steun van Stuvo" sub="Toelage, renteloze lening, laptop en meer" acts={<Btn kind="ghost" small icon={I.ExternalLink} href={loketUrl('zr_1001')} newTab>In KU Loket zelf</Btn>} left={left}>
    {h.err ? <Oops title="Je aanvragen laden niet" err={h.err} reload={h.reload} /> : !cur ? <Start school={school.data} onBegin={async () => { const key = await api.stuvo.begin(); await h.reload(); open({ key, kind: '000', open: true }); }} /> : f.err ? <Oops title="Deze aanvraag laadt niet" err={f.err} reload={f.reload} /> : !o || (inIt && !step) ? <Skel n={5} h={70} /> : inIt ? <C key={o.key + step} id={step} o={o} head={head} wish={wish} done={done} mark={mark} todo={todo || {}} sent={home} /> : <Sent o={o} row={cur} />}
    {ask ? <Sure title="Aanvraag weggooien?" button="Ja, gooi weg" back="Nee, laat staan" onClose={() => setAsk(false)} run={async () => { await api.stuvo.drop(cur.key); toast('Je aanvraag is weg'); await home(); }}><p>Alles wat je in deze aanvraag invulde verdwijnt, ook je documenten. Je kan dit niet ongedaan maken.</p></Sure> : null}
  </Duo>;
}
