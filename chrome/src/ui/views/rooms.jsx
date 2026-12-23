/* Lokalen en bezetting: what you look for on the left, the rooms on the right, each with the hours of the day it is free. The list follows what you choose. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { asks, FROM, gaps, hoursOf, lacks, TO } from '../../data/rooms.js';
import { Btn, Chip, Empty, Find, I, IconBtn, Note, Seg, Skel } from '../kit.jsx';
import { Combo } from '../form.jsx';
import { Bar, Pick, Scale } from '../hours.jsx';
import { failed, Oops, useNarrow } from '../parts.jsx';
import { api, H, useData } from '../store.js';
import { addDays, cap, cx, dMid, fold, fromYmd, now, pad, plural, relDay, safe, words, ymd } from '../util.js';

const clock = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const blank = () => ({ text: '', places: [], types: [], kit: [], some: false, min: '', max: '', days: [], from: 600, to: 720, weeks: 1 });
/** what you looked for stays while Toledo is open, also when you look at a room in between */
let last = null;
const TIMES = Array.from({ length: 33 }, (_, i) => 420 + i * 30).map((m) => [m, clock(m)]), USUAL = ['Leslokaal', 'Vergaderlokaal', 'Computerruimte', 'Collaboratieve ruimte'];
/** the things in a room that people choose it for; the rest stands on the page of the room */
const KIT = [[/beamer/i, 'beamer'], [/krijtbord/i, 'krijtbord'], [/stiftbord/i, 'stiftbord'], [/smartboard/i, 'smartboard'], [/studenten pc/i, 'computers'], [/^\d* ?(studenten|publieke )?stopcontact/i, 'stopcontacten'], [/lesopname/i, 'lesopname'], [/^rolstoeltoegankelijk( mits hulp)?$/i, 'rolstoeltoegankelijk']];
const kitOf = (r) => KIT.filter(([re]) => r.kit.some((k) => re.test(k))).map(([, t]) => t);
const dayText = ([a, b]) => (b && b !== a ? `${dMid(fromYmd(a))} tot ${dMid(fromYmd(b))}` : dMid(fromYmd(a)));

/** the hours of one day of one room: a bar and the same in words */
export function FreeDay({ building, id, day, words: say, sel }) {
  const { data, err, reload } = useData(`~lokdag:${building}:${day}`, () => api.rooms.dayOf(building, day), 6e5);
  if (err) return <p class="sub small">De bezetting laadt niet. <button type="button" class="lk" onClick={reload}>Opnieuw proberen</button></p>;
  if (!data) return <div class="lb-w"><i class="spin" />Bezetting wordt geladen</div>;
  const s = hoursOf(data, id), g = gaps(s);
  return <div class="lb-d"><Bar s={s} lo={FROM} hi={TO} sel={sel} /><Scale lo={FROM} hi={TO} every={2} />{say ? <p class="small">{!g.length ? 'Heel de dag bezet of niet te gebruiken.' : g[0][0] === FROM && g[0][1] === TO ? 'Heel de dag vrij.' : `Vrij van ${g.map(([a, b]) => `${clock(a)} tot ${clock(b)}`).join(', en van ')}.`}</p> : null}</div>;
}
export const DayNav = ({ day, set }) => <span class="lb-n"><IconBtn icon={I.ChevronLeft} size={18} label="Vorige dag" onClick={() => set(ymd(addDays(fromYmd(day), -1)))} /><b>{cap(relDay(fromYmd(day)))}</b><IconBtn icon={I.ChevronRight} size={18} label="Volgende dag" onClick={() => set(ymd(addDays(fromYmd(day), 1)))} /></span>;

function Row({ r, day, sel, open, on, pick }) {
  const k = kitOf(r);
  return (
    <div class={cx('lb-r', on && 'on')}>
      <button type="button" class="lb-c" role="checkbox" aria-checked={on} aria-label={`${r.code} kiezen`} onClick={pick}><i>{on ? <I.Check size={13} /> : null}</i></button>
      <a class="m" href={H('/lokaal/' + r.id)}><b>{r.code}{r.name ? <em>{r.name}</em> : null}</b><small>{[r.type, r.seats ? plural(r.seats, 'plaats', 'plaatsen') : '', ...k].filter(Boolean).join(' · ')}</small></a>
      {open ? <div class="lb-b"><FreeDay building={r.b} id={r.id} day={day} sel={sel} /></div> : <I.ChevronRight size={17} class="lb-x" />}
    </div>
  );
}
function Results({ q, day, setDay }) {
  const { data, loading, busy, err, reload } = useData('~lokzoek:' + JSON.stringify(q), () => api.rooms.find(q), 3e5), [open, setOpen] = useState({}), [n, setN] = useState(60), [sel, setSel] = useState([]), [wait, setWait] = useState(false), [ready, setReady] = useState('');
  const groups = useMemo(() => { const m = new Map(); (data || []).forEach((r) => { const k = r.b || r.building; if (!m.has(k)) m.set(k, { k, t: r.building || 'Andere', city: r.city, l: [] }); m.get(k).l.push(r); }); return [...m.values()]; }, [data]);
  if (loading) return <div class="in"><Skel n={7} h={58} /></div>;
  if (err) return <Oops icon={I.DoorOpen} title="De lokalen laden niet" err={err} reload={reload} />;
  const free = q.days.length > 0;
  if (!data.length) return <Empty icon={I.DoorOpen} title={free ? 'Geen lokaal vrij' : 'Geen lokaal gevonden'}>{q.text.trim() && !/[a-z]{2}/i.test(asks(q.text)) ? 'KU Loket zoekt niet op een nummer alleen. Zet er de letters van het gebouw voor, zoals op je uurrooster.' : free ? 'Probeer een ander uur, of laat een van je keuzes vallen.' : 'Kijk na of je het goed geschreven hebt, of laat een van je keuzes vallen.'}</Empty>;
  let left = n;
  const planned = async () => {
    setWait(true); setReady('');
    try { const u = await api.rooms.planned(sel, q.days.length ? [...q.days].sort()[0][0] : day, q.days.length ? q.days.map(([a, b]) => b || a).sort().pop() : day); if (!window.open(u, '_blank')) setReady(u); } catch (e) { failed(e, 'KU Loket gaf geen overzicht terug.'); }
    setWait(false);
  };
  return (
    <>
      <div class="lb-h"><h2>{plural(data.length, 'lokaal', 'lokalen')}{free ? ' vrij' : ''}{busy ? <i class="spin" /> : null}</h2>{free ? <span class="sub small">{q.days.map(dayText).join(', ')}, van {clock(q.from)} tot {clock(q.to)}{q.weeks > 1 ? `, ${q.weeks} weken na elkaar` : ''}</span> : null}<span class="sp" /><DayNav day={day} set={setDay} /></div>
      {groups.map((g) => {
        if (left <= 0) return null; const l = g.l.slice(0, left); left -= l.length; const show = groups.length === 1 || open[g.k];
        return <div class="lb-g" key={g.k}><header><h3>{g.t}</h3><span class="sub small">{[g.city, plural(g.l.length, 'lokaal', 'lokalen')].filter(Boolean).join(' · ')}</span><span class="sp" />{groups.length > 1 ? <button type="button" class="lk" onClick={() => setOpen({ ...open, [g.k]: !show })}>{show ? 'Bezetting verbergen' : 'Bezetting tonen'}</button> : null}</header>
          {l.map((r) => <Row key={r.id} r={r} day={day} sel={free && q.days.some(([a, b]) => day >= a && day <= (b || a)) ? { from: q.from, to: q.to } : null} open={show} on={sel.includes(r.id)} pick={() => { setReady(''); setSel(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id].slice(-100)); }} />)}</div>;
      })}
      {data.length > n ? <Btn onClick={() => setN(n + 100)}>Meer lokalen tonen</Btn> : null}
      {sel.length ? <div class="sr-s"><span class="m"><b>{plural(sel.length, 'lokaal', 'lokalen')} gekozen</b><small>{ready ? 'Je browser hield het nieuwe tabblad tegen.' : 'KU Loket toont welke activiteiten er gepland zijn'}</small></span><Btn kind="ghost" onClick={() => setSel([])}>Wissen</Btn>{ready ? <Btn kind="pri" icon={I.ExternalLink} href={ready} newTab>Openen</Btn> : <Btn kind="pri" icon={I.CalendarDays} busy={wait} onClick={planned}>Wat is er gepland?</Btn>}</div> : null}
    </>
  );
}

const Picked = ({ l, off }) => (l.length ? <div class="lb-p">{l.map((x, i) => <span key={x.key}>{x.t}{x.sub ? <small>{x.sub}</small> : null}{x.more || null}<button type="button" aria-label={`${x.t} weglaten`} title="Weglaten" onClick={() => off(i)}><I.X size={14} /></button></span>)}</div> : null);
function When({ q, put }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [span, setSpan] = useState(false), today = ymd(now());
  const add = (x, y) => { if (!x || x < '2000' || (y && y < x)) return; // while you type a year it is 0002 for a moment
    put({ days: [...q.days.filter((d) => d[0] !== x), [x, y || x]].sort((p, r) => p[0].localeCompare(r[0])) }); setA(''); setB(''); };
  const soon = () => { const m = new Date(now()), s = Math.max(420, Math.min(1320, Math.floor((m.getHours() * 60 + m.getMinutes()) / 30) * 30)); put({ days: [[today, today]], from: s, to: Math.min(1380, s + 120) }); };
  return (
    <>
      <h3>Wanneer moet het vrij zijn?</h3>
      {!q.days.length ? <div class="chips"><Chip onClick={soon}>Nu, twee uur lang</Chip><Chip onClick={() => add(today)}>Vandaag</Chip><Chip onClick={() => add(ymd(addDays(now(), 1)))}>Morgen</Chip></div> : null}
      <Picked l={q.days.map((d) => ({ key: d[0], t: dayText(d) }))} off={(i) => put({ days: q.days.filter((_, k) => k !== i), ...(q.days.length === 1 ? { weeks: 1 } : {}) })} />
      <div class="lb-f"><label><span>{span ? 'Eerste dag' : q.days.length ? 'Nog een dag' : 'Dag'}</span><input type="date" value={a} onChange={(e) => { const v = e.currentTarget.value; if (span) setA(v); else add(v); }} /></label>{span ? <label><span>Laatste dag</span><input type="date" value={b} min={a} onChange={(e) => { const v = e.currentTarget.value; setB(v); if (a && v >= a) { add(a, v); setSpan(false); } }} /></label> : <button type="button" class="lk" onClick={() => setSpan(true)}>Meerdere dagen na elkaar</button>}</div>
      {q.days.length ? <div class="ftrow"><Pick label="Van" value={q.from} items={TIMES.slice(0, -1)} onChange={(v) => put({ from: +v, to: Math.max(q.to, +v + 30) })} /><span>tot</span><Pick label="Tot" value={q.to} items={TIMES.filter(([m]) => m > q.from)} onChange={(v) => put({ to: +v })} /></div> : null}
      {q.days.length ? <div class="ftrow"><Pick label="Aantal weken" wide value={q.weeks} items={Array.from({ length: 52 }, (_, i) => [i + 1, i ? `${i + 1} weken na elkaar` : 'Alleen die week'])} onChange={(v) => put({ weeks: +v })} /></div> : null}
    </>
  );
}
function Wishes({ q, put, opt }) {
  const [all, setAll] = useState(false), o = opt || { places: [], types: [], kit: [] };
  const types = [...o.types].sort((a, b) => (USUAL.indexOf(a.t) + 1 || 9) - (USUAL.indexOf(b.t) + 1 || 9)), shown = all ? types : types.filter((t, i) => i < 4 || q.types.includes(t.id));
  const look = (list, text) => { const w = words(text), h = (x) => fold(x.t + ' ' + (x.kind || '')); return Promise.resolve(list.filter((x) => w.every((k) => h(x).includes(k))).sort((a, b) => fold(b.t).startsWith(w[0]) - fold(a.t).startsWith(w[0])).slice(0, 9)); };
  const main = o.places.filter((p) => p.k === 'campusId' && /binnenstad|arenberg|gasthuisberg|odisee\/ku leuven campus brussel/i.test(p.t)).slice(0, 4), short = (t) => t.replace(/^(Odisee\/)?KU Leuven\s*(Campus|-)\s*/i, '').replace(/^Leuven /, '');
  const place = (p) => { if (!q.places.some((x) => x.k === p.k && x.id === p.id)) put({ places: [...q.places, p] }); };
  return (
    <>
      <h3>Waar?</h3>
      <Picked l={q.places.map((p) => ({ key: p.k + p.id, t: p.k === 'campusId' ? short(p.t) : p.t, sub: p.kind.toLowerCase() }))} off={(i) => put({ places: q.places.filter((_, k) => k !== i) })} />
      <Combo key={'p' + q.places.length} value="" min={2} placeholder="Campus, gebouw, straat of stad" look={(t) => look(o.places, t)} show={(p) => `${p.t} (${p.kind.toLowerCase()})`} onPick={place} />
      {!q.places.length && main.length ? <div class="chips">{main.map((p) => <Chip key={p.id} onClick={() => place(p)}>{cap(short(p.t))}</Chip>)}</div> : null}
      <h3>Voor hoeveel mensen?</h3>
      <div class="lb-f two"><label><span>Minstens</span><input inputmode="numeric" value={q.min} onInput={(e) => put({ min: e.currentTarget.value.replace(/\D/g, '').slice(0, 4) })} /></label><label><span>Hoogstens</span><input inputmode="numeric" value={q.max} onInput={(e) => put({ max: e.currentTarget.value.replace(/\D/g, '').slice(0, 4) })} /></label></div>
      <h3>Welke soort?</h3>
      <div class="chips">{shown.map((t) => <Chip key={t.id} on={q.types.includes(t.id)} onClick={() => put({ types: q.types.includes(t.id) ? q.types.filter((x) => x !== t.id) : [...q.types, t.id] })}>{t.t}</Chip>)}{types.length > 4 ? <button type="button" class="lk" onClick={() => setAll(!all)}>{all ? 'Minder' : 'Alle soorten'}</button> : null}</div>
      <h3>Wat moet er zijn?</h3>
      <Picked l={q.kit.map((k, i) => ({ key: k.t, t: k.t, more: k.many ? <input class="lb-q" inputmode="numeric" aria-label={`Hoeveel ${k.t}`} title="Hoeveel" placeholder="1" value={k.n || ''} onInput={(e) => { const n = +e.currentTarget.value.replace(/\D/g, '').slice(0, 3); put({ kit: q.kit.map((x, j) => (j === i ? { ...x, n } : x)) }); }} /> : null }))} off={(i) => put({ kit: q.kit.filter((_, k) => k !== i) })} />
      <Combo key={'k' + q.kit.length} value="" min={1} placeholder="Beamer, krijtbord, stopcontacten" look={(t) => look(o.kit, t)} show={(k) => k.t} onPick={(k) => put({ kit: [...q.kit.filter((x) => x.t !== k.t), { t: k.t, n: 0, many: k.n }] })} />
      {q.kit.length > 1 ? <div class="lb-s"><Seg label="Uitrusting" value={q.some ? 'some' : 'all'} onChange={(v) => put({ some: v === 'some' })} items={[{ id: 'all', label: 'Alles' }, { id: 'some', label: 'Minstens één' }]} /></div> : null}
    </>
  );
}

export function Rooms({ tab }) {
  const [q, setQ] = useState(() => (tab ? { ...blank(), text: safe(tab) } : last || blank())), [live, setLive] = useState(q), [day, setDay] = useState(q.days[0] ? q.days[0][0] : ymd(now()));
  const opt = useData('lokkeuzes', () => api.rooms.options(), 864e5), put = (x) => setQ((o) => ({ ...o, ...x }));
  // asks KU Loket only when you stop typing or choosing for a moment
  useEffect(() => { last = q; const t = setTimeout(() => setLive(q), 450); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (q.days.length && !q.days.some(([a, b]) => day >= a && day <= b)) setDay(q.days[0][0]); }, [q.days]);
  const narrow = useNarrow(), [more, setMore] = useState(false), no = lacks(q), any = JSON.stringify(q) !== JSON.stringify(blank());
  return (
    <div class="lf sr">
      <header class="lf-h"><a class="ib" href={H('/loket')} title="Terug naar KU Loket" aria-label="Terug"><I.ArrowLeft size={20} /></a><div class="m"><h1>Lokalen en bezetting</h1><small>Een lokaal zoeken en zien of het vrij is</small></div>{any ? <Btn kind="ghost" small icon={I.X} onClick={() => setQ(blank())}>Alles wissen</Btn> : null}</header>
      <div class="sr-b lb">
        <div class="sr-l scroll">
          <Find value={q.text} onInput={(text) => put({ text })} placeholder="Lokaal of gebouw, zoals MTC1 00.03" />
          <When q={q} put={put} />{!narrow || more ? <Wishes q={q} put={put} opt={opt.data} /> : <Btn icon={I.SlidersHorizontal} onClick={() => setMore(true)}>Plaats, grootte, soort en uitrusting</Btn>}
          {opt.err ? <Note tone="bad" icon={I.TriangleAlert}>De keuzelijsten laden niet. <button type="button" class="lk" onClick={opt.reload}>Opnieuw proberen</button></Note> : null}
        </div>
        <div class="lb-l scroll">{no ? <Empty icon={I.DoorOpen} title={no === 'none' ? 'Welk lokaal zoek je?' : 'Nog één ding'}>{no === 'none' ? 'Typ links de naam van een lokaal of gebouw, of kies een plaats. Kies je ook een moment, dan zie je alleen wat dan vrij is.' : no}</Empty> : lacks(live) ? <div class="in"><Skel n={7} h={58} /></div> : <Results key={JSON.stringify(live)} q={live} day={day} setDay={setDay} />}</div>
      </div>
    </div>
  );
}
