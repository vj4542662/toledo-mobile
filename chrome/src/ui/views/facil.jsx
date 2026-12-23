/* Exam facilities: the period and the facility on the left, the exams you want it for on the right. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Note, Skel, Tag } from '../kit.jsx';
import { Duo, Item, Sure, Tick } from '../apply.jsx';
import { Edit, must, SaveBar } from '../form.jsx';
import { failed, Html, Oops } from '../parts.jsx';
import { api, H, refresh, toast, useData } from '../store.js';
import { dDate, fromYmd, now } from '../util.js';

const HELP = 'https://www.kuleuven.be/stuvo/functiebeperking/faciliteiten/Examenfaciliteiten/hoe', TONE = (x) => (/goed|aanvaard|toege/i.test(x) ? 'green' : /afge|geweig|niet/i.test(x) ? 'red' : 'orange');
/** the exam period that comes next: January, June and September of the calendar year after the one the academic year starts in */
const soon = (s) => { const t = new Date(now()), at = (t.getFullYear() - Number(s.y) - 1) * 12 + t.getMonth(), want = at < 1 ? '005' : at < 6 ? '006' : '007'; return (s.periods.find((p) => p[0] >= want) || s.periods[0])[0]; };
const by = (l, f) => [...l.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) || []), x]), new Map())];
const place = (x) => (x.room ? x.url ? <a class="lk" href={x.url} target="_blank" rel="noopener">{x.room}</a> : x.room : null);
const line = (x) => <>{[x.kind, x.when || (x.none ? 'nog geen moment' : '')].filter(Boolean).join(' · ')}{x.room ? <> · {place(x)}</> : null}</>;

function Asked({ list, per, reload }) {
  const [stop, setStop] = useState(null);
  if (!list.length) return <Empty icon={I.ClipboardCheck} title={`Nog niets aangevraagd voor ${per[1].toLowerCase()}`}>Kies links een faciliteit. Dan zie je voor welke examens je ze kan inzetten.</Empty>;
  return <>
    <h2 class="ap-h">Aangevraagd voor {per[1].toLowerCase()}</h2>
    {by(list, (x) => x.fac).map(([f, l]) => <section class="ap-g" key={f}><h3>{f}</h3>{l.map((x) => <div class="ap-l" key={x.id}><span class="m"><b>{x.t}</b><small>{line(x)}</small>{x.say ? <small class="q">“{x.say}”</small> : null}</span><Tag tone={TONE(x.st)}>{x.st || 'Ingediend'}</Tag>{x.open ? <Btn small kind="ghost" onClick={() => setStop(x)}>Annuleren</Btn> : null}</div>)}</section>)}
    {stop ? <Sure title="Aanvraag annuleren?" button="Ja, annuleer ze" back="Nee, laat staan" onClose={() => setStop(null)} run={async () => { await api.facil.cancel(stop.id); toast('Je aanvraag is geannuleerd'); reload(); }}><p>Je vraagt dan geen <b>{stop.fac}</b> meer voor {stop.t}. Zolang het kan, mag je ze later opnieuw aanvragen.</p></Sure> : null}
  </>;
}

function Choose({ s, per, f, v, setV, after }) {
  const { data, loading, err, reload } = useData(`~fac:${s.id}:${per[0]}:${f.id}`, () => api.facil.moments(s, per[0], f.id), 6e4), [add, setAdd] = useState(null), [busy, setBusy] = useState(false), [tried, setTried] = useState(false);
  if (loading) return <Skel n={5} h={62} />;
  if (err) return <Oops title="De examens laden niet" err={err} reload={reload} />;
  const list = [...v.own, ...data.yes], on = list.filter((x) => v.on[x.key] !== undefined), free = data.yes.filter((x) => x.ok), bad = (x) => tried && v.on[x.key] !== undefined && x.must && !v.on[x.key].trim();
  const flip = (x) => { const o = { ...v.on }; if (o[x.key] === undefined) o[x.key] = x.say || ''; else delete o[x.key]; setV({ ...v, on: o, own: v.own.filter((y) => y !== x) }); };
  const open = async () => { setAdd({ list: null }); try { setAdd({ list: await api.facil.courses(s, per[0], f.id) }); } catch (e) { setAdd(null); failed(e); } };
  const send = async () => {
    setTried(true); if (on.some((x) => x.must && !v.on[x.key].trim())) { toast('Vul bij elk aangeduid examen de omschrijving in'); return; }
    setBusy(true); const r = await api.facil.apply(s, per[0], f.id, on.map((x) => ({ ...x, say: v.on[x.key].trim() }))), done = on.slice(0, r.n);
    if (r.n) { const o = { ...v.on }; done.forEach((x) => { delete o[x.key]; }); setV({ on: o, own: v.own.filter((x) => !done.includes(x)) }); toast(r.n === 1 ? 'Je aanvraag is ingediend' : `${r.n} aanvragen zijn ingediend`); }
    if (r.err) failed(r.err, r.n ? `De eerste ${r.n} zijn ingediend, de rest niet.` : 'Je aanvraag is niet ingediend.'); setBusy(false); reload(); after(!r.err);
  };
  return <>
    <div class="ap-t"><h2>{f.t}</h2>{free.length > 1 && !f.limit ? <button type="button" class="lk" onClick={() => setV({ ...v, on: { ...v.on, ...Object.fromEntries(free.filter((x) => v.on[x.key] === undefined).map((x) => [x.key, x.say || ''])) } })}>Alle examens aanduiden</button> : null}</div>
    {f.say ? <Note>{f.say}</Note> : null}{f.limit ? <Note icon={I.TriangleAlert} tone="warn">{f.limit}</Note> : null}
    {list.length ? by(list, (x) => x.t).map(([t, l]) => <section class="ap-g" key={t}><h3>{t}</h3>{l.map((x) => <div class="ap-m" key={x.key}>
      <Tick many on={v.on[x.key] !== undefined} off={!x.ok} t={x.kind || 'Examen'} s={x.ok ? [x.when || (x.none ? 'Nog geen moment' : x.sort === '9999' ? 'Wat niet in je examenrooster staat' : ''), x.room].filter(Boolean).join(' · ') : 'Hiervoor kan je deze faciliteit niet inzetten'} onClick={() => flip(x)} />
      {v.on[x.key] !== undefined ? <label class="ap-o"><input value={v.on[x.key]} placeholder={x.must ? 'Voor welke toets, paper of presentatie?' : 'Opmerking (hoeft niet)'} onInput={(e) => setV({ ...v, on: { ...v.on, [x.key]: e.currentTarget.value } })} aria-invalid={bad(x)} />{bad(x) ? <small class="fm-e">Vul in waarover het gaat.</small> : null}</label> : null}
    </div>)}</section>) : <Empty icon={I.CheckCheck} title="Geen examens meer om te kiezen">Je vroeg deze faciliteit al voor al je examens van deze periode, of KU Loket kent je examens nog niet.</Empty>}
    {s.extra ? <div class="ap-x"><Btn icon={I.Plus} onClick={open} busy={!!add && !add.list}>Toets, paper of presentatie toevoegen</Btn><p class="sub small">Voor iets wat niet in je examenrooster staat.</p></div> : null}
    {data.no.length ? <section class="ap-g dim2"><h3>Hier kan het niet</h3><p class="sub small">Je faculteit kan deze faciliteit niet regelen voor deze vakken, door de inhoud of om praktische redenen. Vragen? Ga naar je examenombuds of zorgcoördinator.</p>{data.no.map((x) => <div class="ap-l" key={x.key}><span class="m"><b>{x.t}</b><small>{[x.kind, x.fac].filter(Boolean).join(' · ')}</small></span></div>)}</section> : null}
    {add && add.list ? <Edit title="Toets, paper of presentatie" button="Toevoegen" done="Toegevoegd, nog niet ingediend" always intro={<p>Bij een paper vul je de dag in waarop je hem moet indienen. Is het een reeks toetsen, neem dan de dag van de eerste.</p>} base={{ sm: '', day: '', say: '' }} onClose={() => setAdd(null)}
      fields={[{ k: 'sm', t: 'Vak', type: 'select', opts: [['', 'Kies een vak'], ...add.list.map((x) => [x.sm, x.t])], bad: must('Kies een vak.') }, { k: 'day', t: 'Dag', type: 'date', bad: must('Kies een dag.') }, { k: 'say', t: 'Waarover gaat het?', ph: 'Bijvoorbeeld: tussentijdse toets hoofdstuk 1 tot 4', bad: must() }]}
      save={async (x) => { const c = add.list.find((y) => y.sm === x.sm), key = `9998-${x.sm}-${x.day}`; if (v.own.some((y) => y.key === key)) throw Object.assign(new Error('dubbel'), { nl: 'Voor dit vak voegde je die dag al iets toe.' }); setV({ on: { ...v.on, [key]: x.say.trim() }, own: [...v.own, { key, sm: c.sm, sort: '9998', t: c.t, kind: 'Toets, paper of presentatie', when: dDate(fromYmd(x.day)), day: x.day, must: true, ok: true }] }); }} /> : null}
    {on.length ? <SaveBar title={on.length === 1 ? '1 examen gekozen' : `${on.length} examens gekozen`} sub="Nog niet ingediend" undo="Leegmaken" save="Indienen" busy={busy} onUndo={() => setV({ on: {}, own: [] })} onSave={send} /> : null}
  </>;
}

function Study({ s, pick }) {
  const [p, setP] = useState(soon(s)), [f, setF] = useState(''), [kept, setKept] = useState({}), k = `${p}/${f}`, per = s.periods.find((x) => x[0] === p), key = '~facgevraagd:' + s.id, read = () => api.facil.asked(s);
  const had = useData(key, read, 6e4), fac = useData(`~facs:${s.id}:${p}`, () => api.facil.facilities(s, p), 6e5), cur = (fac.data || []).find((x) => x.id === f), mine = (had.data || []).filter((x) => x.per === p), open = (id) => Object.keys((kept[`${p}/${id}`] || { on: {} }).on).length;
  const left = <>{pick}
    <h3>Examenperiode</h3>{s.periods.map(([id, t]) => { const n = (had.data || []).filter((x) => x.per === id).length; return <Item key={id} t={t} s={n ? `${n} aangevraagd` : ''} on={id === p} onClick={() => setP(id)} />; })}
    <h3>Wat je kan inzetten</h3><Item icon={I.ClipboardCheck} t="Wat je al vroeg" on={!cur} onClick={() => setF('')}>{mine.length ? <em>{mine.length}</em> : null}</Item>
    {fac.loading ? <Skel n={3} h={50} /> : fac.err ? <Oops title="Je faciliteiten laden niet" err={fac.err} reload={fac.reload} /> : fac.data.length ? fac.data.map((x) => <Item key={x.id} t={x.t} s={open(x.id) ? 'Nog niet ingediend' : ''} on={x === cur} onClick={() => setF(x.id)}>{open(x.id) ? <em>{open(x.id)}</em> : null}</Item>) : <p class="sub">Voor deze periode heb je geen faciliteiten.</p>}
    <Note>Vraag alleen wat je echt gaat gebruiken bij dat examen. Niet elke opleiding werkt hiermee: kijk eerst wat je faculteit vraagt.</Note>
  </>;
  return <Duo title="Examenfaciliteiten inzetten" sub={s.t} acts={<Btn kind="ghost" small icon={I.HelpCircle} href={HELP} newTab>Regels per faculteit</Btn>} left={left}>
    {cur ? <Choose key={k} s={s} per={per} f={cur} v={kept[k] || { on: {}, own: [] }} setV={(v) => setKept((o) => ({ ...o, [k]: v }))} after={(all) => { refresh(key, read); if (all) setF(''); }} /> : had.loading ? <Skel n={4} h={66} /> : had.err ? <Oops title="Je aanvragen laden niet" err={had.err} reload={had.reload} /> : <Asked list={mine} per={per} reload={had.reload} />}
  </Duo>;
}

export function Facil() {
  const { data, loading, err, reload } = useData('~faciliteiten', () => api.facil.studies(), 6e5), [id, setId] = useState(''), s = (data || []).find((x) => x.id === id) || (data || []).find((x) => x.has) || (data || [])[0];
  const pick = data && data.length > 1 ? <><h3>Opleiding</h3>{data.map((x) => <Item key={x.id} t={x.t} s={x.at} on={x === s} onClick={() => setId(x.id)} />)}</> : null;
  if (s && s.has) return <Study key={s.id} s={s} pick={pick} />;
  return <Duo title="Examenfaciliteiten inzetten" sub="Bijvoorbeeld meer tijd of een apart lokaal bij je examens" left={pick || <Note icon={I.Info}>Heb je een statuut, dan kies je hier per examen welke faciliteiten je wil gebruiken. Dat doe je elke examenperiode opnieuw.</Note>}>
    {loading ? <Skel n={4} h={66} /> : err ? <Oops title="Je faciliteiten laden niet" err={err} reload={reload} /> : !s ? <Empty icon={I.Accessibility} title="Geen inschrijving gevonden">KU Loket vindt dit academiejaar geen opleiding waarvoor je faciliteiten kan inzetten.</Empty> : <Empty icon={I.Accessibility} title="Je hebt nog geen examenfaciliteiten" action={<div class="oops"><Btn kind="pri" href={H('/loket/zr_0187')}>Statuut aanvragen</Btn><Btn icon={I.ExternalLink} href={HELP} newTab>Meer uitleg</Btn></div>}><Html html={s.none} /></Empty>}
  </Duo>;
}
