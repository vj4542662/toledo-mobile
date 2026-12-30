/* Studieplek: study places and group rooms of KURT. Libraries on the left, the floor plan in the middle, booking on the right. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { clock, dayWord, ends, fit, libOf, live, mustMove, openAt, ROOM, SEAT, slots, starts } from '../../data/kurt.js';
import { Floor } from '../floor.jsx';
import { Bar, FromTo, Pick, Scale, span } from '../hours.jsx';
import { Btn, Chip, Empty, Find, I, IconBtn, Note, Seg, Skel, Tag } from '../kit.jsx';
import { failed, Fix, Oops, useTick, why } from '../parts.jsx';
import { api, go, H, mutate, peek, prefs, refresh, S, savePref, set, toast, useData, useKept, useS } from '../store.js';
import { cap, cx, fold, now, plural } from '../util.js';
import { useAllGroups } from './groups.jsx';

const KURT_URL = 'https://kurt3.ghum.kuleuven.be/', MIN = 6e4;
const useLibs = (want) => useData('kurt:libs', () => api.kurt.libs([want, prefs.get('last:lib'), ...(prefs.get('kfav') || [])].filter(Boolean), (v) => mutate('kurt:libs', v)), 3 * MIN);
const useMine = () => { const r = useData('kurt:mine', () => api.kurt.bookings(), 2 * MIN); useEffect(() => { if (r.data && api.redo) api.redo(); }, [r.data]); return r; }; // your agenda shows them too
const useMyself = () => useData('kurt:me', () => api.kurt.me(), 864e5);
const again = () => refresh('kurt:mine', () => api.kurt.bookings());
const zonesOf = (l) => l.zones.filter((z) => !z.types.length || z.types.some((t) => SEAT.includes(t)));
const hasSeats = (l) => l.types.some((t) => SEAT.includes(t.id)), hasRooms = (l) => l.types.some((t) => t.id === ROOM);
const whenText = (b) => `${dayWord(b.day)}, ${clock(b.from)} tot ${clock(b.to)}`;
const hoursText = (m) => plural(Math.round((m / 60) * 10) / 10, 'uur', 'uur').replace('.', ',');
/** checked in through us; KURT's list doesn't always say so */
const inNow = (b) => b.state === 'in' || (prefs.get('last:in') || []).includes(b.id);
const lateText = (b) => clock(Math.min(b.from + 30, b.to) % 1440);

/** the day and hours you are looking for, held inside what KURT takes */
function useWhen(days) {
  const w = useS().kwhen || {}, l = days || [];
  const day = l.find((x) => x.d === w.d) || l[0]; if (!day) return null;
  const from = day.t.includes(w.from) ? w.from : day.t.find((m) => m > w.from) ?? day.t[0], step = day.t.length > 1 ? day.t[1] - day.t[0] : 60, last = day.t[day.t.length - 1] + step;
  const to = Math.min(last, w.to > from ? w.to : from + (w.len || 240));
  return { d: day.d, from, to, t: day.t, last, step, put: (p) => set({ kwhen: { ...w, d: day.d, from, to, ...p } }) };
}
function When({ days, w }) {
  if (!w) return null;
  const until = []; for (let m = w.from + w.step; m <= w.last; m += w.step) until.push([m, clock(m)]);
  return (
    <div class="kp-when">
      {days.length > 4 ? <Pick label="Dag" icon={I.CalendarDays} value={w.d} items={days.map((x) => [x.d, dayWord(x.d)])} onChange={(d) => w.put({ d })} /> : <div class="chips">{days.map((x) => <Chip key={x.d} on={x.d === w.d} onClick={() => w.put({ d: x.d })}>{dayWord(x.d)}</Chip>)}</div>}
      <div class="ftrow"><Pick label="Van" icon={I.Clock} value={w.from} items={w.t.map((m) => [m, clock(m)])} onChange={(v) => w.put({ from: +v, to: Math.min(w.last, +v + (w.to - w.from)) })} /><span>tot</span><Pick label="Tot" value={w.to} items={until} onChange={(v) => w.put({ to: +v })} /></div>
    </div>
  );
}

/* ---- left: your bookings and the libraries */
const Star = ({ on, label, onClick }) => <button type="button" class={cx('kp-star', on && 'on')} aria-pressed={on} aria-label={label} title={label} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }}><I.Star size={16} /></button>;
const useFav = () => { const s = useS(), l = s.kfav || prefs.get('kfav') || []; return [l, (id) => savePref('kfav', l.includes(id) ? l.filter((x) => x !== id) : [...l, id])]; };
const useSeats = () => { const s = useS(), l = s.kseats || prefs.get('kseats') || []; return [l, (x) => savePref('kseats', l.some((y) => y.id === x.id) ? l.filter((y) => y.id !== x.id) : [...l, x])]; };

const Booked = ({ b, on, onClick }) => (
  <button type="button" class={cx('kp-bk', on && 'on', live(b) && 'live')} onClick={onClick} aria-pressed={on}>
    <span class="kp-no">{b.room ? <I.Users size={18} /> : b.no}</span><span class="m"><b>{b.name}</b><small>{live(b) && b.start <= now() ? `Nu, tot ${clock(b.to)}` : live(b) ? `Straks, om ${clock(b.from)}` : whenText(b)}</small></span>{live(b) && !inNow(b) ? <Tag tone="orange">Inchecken</Tag> : inNow(b) ? <Tag tone="green" icon={I.Check}>Ingecheckt</Tag> : null}
  </button>
);
function LibRow({ l, on, href, fav, star }) {
  const o = openAt(l), k = l.occ, closed = !o.open && !o.soon;
  return (
    <a class={cx('kp-lib', on && 'on', closed && 'shut')} href={href} aria-current={on ? 'true' : undefined}>
      {l.img ? <img src={l.img} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span class="kp-ph"><I.Library size={19} /></span>}
      <span class="m"><b>{l.name}</b><small>{[k && !closed && !k.shut ? `${k.free} vrij` : '', o.t].filter(Boolean).join(' · ') || l.address}</small>{k && !closed ? <span class={cx('kp-occ', k.pct >= 90 ? 'full' : k.pct >= 75 && 'busy')} title={`${k.pct}% bezet op dit moment`}><i style={{ width: k.pct + '%' }} /></span> : null}</span>
      <Star on={fav} label={fav ? 'Uit je favorieten halen' : 'Bij je favorieten zetten'} onClick={() => star(l.id)} />
    </a>
  );
}
function Left({ list, cur, group, bk, setBk, mine }) {
  const [fav, star] = useFav(), [q, setQ] = useState(''), [more, setMore] = useState(false), todo = (useKept('kurt:libs') || {}).todo;
  const shown = list.filter((l) => !q || fold(l.name + ' ' + l.city).includes(fold(q))), favs = shown.filter((l) => fav.includes(l.id)), rest = shown.filter((l) => !fav.includes(l.id)), main = rest.filter((l) => !l.other), other = rest.filter((l) => l.other);
  const towns = [...new Set(main.map((l) => l.city))], Row = (l) => <LibRow key={l.id} l={l} on={cur && l.id === cur.id} fav={fav.includes(l.id)} star={star} href={H(`/studieplek/${group ? 'groep/' : ''}${l.id}`)} />;
  return (
    <aside class="kp-l scroll">
      <h4>Mijn reservaties</h4>
      {mine.err ? <div class="kp-err"><p>{why(mine.err, true)}</p><Fix err={mine.err} reload={mine.reload} small /></div> : !mine.data ? <Skel n={1} h={50} /> : mine.data.length ? mine.data.map((b) => <Booked key={b.id} b={b} on={bk === b.id} onClick={() => setBk(bk === b.id ? '' : b.id)} />) : <p class="kp-hint">Je hebt nu niets gereserveerd.</p>}
      {list.length > 9 ? <div class="kp-find"><Find value={q} onInput={setQ} placeholder="Zoek een bibliotheek" /></div> : null}
      {favs.length ? <><h4>Favorieten</h4>{favs.map(Row)}</> : null}
      {towns.map((t) => <div key={t}><h4>{t || 'Bibliotheken'}</h4>{main.filter((l) => l.city === t).map(Row)}</div>)}
      {other.length ? <><button type="button" class="kp-more" onClick={() => setMore(!more)} aria-expanded={more || !!q}>Faculteiten en diensten<I.ChevronDown size={15} /></button>{more || q ? other.map(Row) : null}</> : null}
      {todo ? <Skel n={3} h={56} /> : null}
      {q && !shown.length && !todo ? <p class="kp-hint">Geen bibliotheek met die naam.</p> : null}
      <a class="kp-out" href={KURT_URL} target="_blank" rel="noopener">Een laptop, camera of studio lenen kan op KURT zelf<I.ArrowUpRight size={14} /></a>
    </aside>
  );
}

/* ---- right: one seat */
const Head = ({ no, room, title, sub, children }) => <div class="kp-h"><span class="kp-no big">{room ? <I.Users size={20} /> : no}</span><span class="m"><b>{title}</b><small>{sub}</small></span>{children}</div>;
function SeatPanel({ id, w, lib, zone, onDone }) {
  const { data: s, err, reload } = useData(`~kseat:${id}:${w.d}`, () => api.kurt.seat(id, w.d), MIN), { data: me } = useMyself();
  const [own, setOwn] = useState(null), [busy, setBusy] = useState(false), [fav, star] = useSeats();
  useEffect(() => { setOwn(null); }, [id, w.d, w.from, w.to]);
  const h = useMemo(() => slots(s && s.alloc, w.d), [s, w.d]);
  if (err) return <Oops icon={I.Armchair} title="Deze plaats laadt niet" err={err} reload={reload} />;
  if (!s) return <Skel n={4} h={46} />;
  const no = (/(\d+[A-Za-z]?)\s*$/.exec(s.raw) || [])[1] || '', name = s.raw.replace(/^.*? - /, '').replace(/\b(Silent )?(Study )?Seat\b/i, 'Plaats').trim(), [lo, hi] = span([h]), sel = own || fit(h, w.from, w.to, s.max), at = ends(h, sel ? sel.from : 0, 1440), till = at[at.length - 1], clash = sel && (peek('kurt:mine') || []).find((b) => b.day === w.d && b.from < sel.to && b.to > sel.from), isFav = fav.some((x) => x.id === id);
  const go1 = async () => {
    setBusy(true);
    try { await api.kurt.book({ id: s.id, raw: s.raw, unit: s.unit, extra: s.extra }, w.d, sel.from, sel.to, [me || (await api.kurt.me())]); toast(`${name} is van jou, ${dayWord(w.d).toLowerCase()} van ${clock(sel.from)} tot ${clock(sel.to)}`); await again(); onDone(s.id, w.d, sel); } catch (e) { failed(e, 'Reserveren lukte niet.'); reload(); }
    setBusy(false);
  };
  return (
    <>
      <Head no={no} title={name} sub={[zone && zone.name, lib.name].filter(Boolean).join(', ')}><Star on={isFav} label={isFav ? 'Niet meer bewaren' : 'Deze plaats bewaren'} onClick={() => star({ id, name, no, lib: lib.id, unit: lib.name, zone: zone ? zone.id : 0 })} /></Head>
      {s.tags.length ? <div class="chips kp-tags">{s.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div> : null}
      <h4>{dayWord(w.d)}</h4>
      <Bar s={h} lo={lo} hi={hi} sel={sel} onSel={(x) => x && setOwn(x)} max={s.max} len={w.to - w.from} /><Scale lo={lo} hi={hi} every={hi - lo > 720 ? 2 : 1} />
      {sel ? <>
        <h4>Van wanneer tot wanneer?</h4>
        <FromTo s={h} sel={sel} onSel={setOwn} max={s.max} />
        <p class="kp-hint">{hoursText(sel.to - sel.from)}. {till > sel.to ? `De plaats blijft vrij tot ${clock(till)}.` : 'Daarna is ze niet meer vrij.'}{!own && sel.from !== w.from ? ` Om ${clock(w.from)} is ze niet vrij.` : ''}</p>
        {clash ? <Note icon={I.Info}>Je hebt dan al een reservatie: {clash.name}, {clock(clash.from)} tot {clock(clash.to)}.</Note> : null}
        <Btn kind="pri" class="wide" icon={I.Check} busy={busy} onClick={go1}>Reserveren</Btn>
        <p class="kp-hint">Check op tijd in: dat kan tot 30 minuten na het begin, hier of met de QR-code op de tafel.</p>
      </> : <Note icon={I.Clock}>Deze plaats is {dayWord(w.d).toLowerCase()} niet meer vrij. Kies een andere, of een andere dag.</Note>}
      {s.rules ? <a class="lk small" href={s.rules} target="_blank" rel="noopener">Reglement van deze plaats</a> : null}
    </>
  );
}
function SeatHint({ lib, setSeat, zones }) {
  const [fav] = useSeats(), l = fav.filter((x) => x.lib === lib.id);
  return (
    <>
      <div class="kp-tip"><I.Armchair size={24} /><b>Kies een plaats op de plattegrond</b><p>Het cijfer zegt hoeveel uur de plaats nog vrij is. Donkergroen is vrij voor heel de tijd die je zoekt.</p></div>
      {l.length ? <><h4>Jouw bewaarde plaatsen</h4>{l.map((x) => <button type="button" class="kp-bk" key={x.id} onClick={() => setSeat(x.id)}><span class="kp-no">{x.no}</span><span class="m"><b>{x.name}</b><small>{(zones.find((z) => z.id === x.zone) || {}).name || x.unit}</small></span></button>)}</> : null}
    </>
  );
}

/* ---- right: one of your bookings */
function Change({ b, onClose }) {
  const { data: e, err, reload } = useData(`~kedit:${b.id}:${b.from}:${b.to}`, () => api.kurt.editable(b.id), MIN), [sel, setSel] = useState({ from: b.from, to: b.to }), [busy, setBusy] = useState(false);
  if (err) return <Note tone="warn" icon={I.TriangleAlert} action={<Btn small onClick={reload}>Opnieuw</Btn>}>{why(err)}</Note>;
  if (!e) return <Skel n={2} h={42} />;
  const [lo, hi] = span([e.hours]), st = starts(e.hours), l = st.includes(b.from) ? st : [b.from, ...st], same = sel.from === b.from && sel.to === b.to, move = mustMove(e, sel.from);
  const save = async () => { setBusy(true); try { await api.kurt.change(e, sel.from, sel.to); toast(`Aangepast: ${clock(sel.from)} tot ${clock(sel.to)}`); await again(); onClose(true); } catch (x) { failed(x, 'Aanpassen lukte niet.'); await again(); } setBusy(false); };
  return (
    <div class="kp-edit">
      <h4>Nieuwe uren</h4>
      <Bar s={e.hours} lo={lo} hi={hi} sel={sel} onSel={(x) => x && setSel(x)} max={e.max} len={b.to - b.from} /><Scale lo={lo} hi={hi} every={hi - lo > 720 ? 2 : 1} />
      <FromTo s={e.hours} sel={sel} onSel={setSel} max={e.max} min={e.min} starts={l} />
      {move ? <p class="kp-hint">{e.b.start <= now() || inNow(b) ? 'Je reservatie is al begonnen.' : 'Dit uur is al bezig.'} KURT kan het begin dan niet verschuiven. We verwijderen ze en reserveren dezelfde plaats meteen opnieuw.{inNow(b) ? ' Je moet daarna opnieuw inchecken.' : ''}</p> : null}
      <div class="kp-acts"><Btn kind="pri" busy={busy} disabled={same} onClick={save}>Bewaren</Btn><Btn kind="ghost" onClick={() => onClose()}>Toch niet</Btn></div>
    </div>
  );
}
function BookPanel({ b, lib, spot, onGone }) {
  useTick(MIN / 2);
  const [part, setPart] = useState(''), [busy, setBusy] = useState(''), on = live(b), inn = inNow(b), room = b.room;
  useEffect(() => { setPart(''); }, [b.id]);
  const check = async (into) => {
    setBusy('check');
    try {
      const r = await api.kurt.check(b.rid, into), l = (prefs.get('last:in') || []).filter((x) => x !== b.id);
      savePref('last:in', r.state === 'in' ? [...l, b.id].slice(-20) : l);
      if (r.state === 'in') toast(`Je bent ingecheckt op ${b.name}`); else if (r.state === 'out') toast('Je bent uitgecheckt. De plaats is weer vrij voor iemand anders.'); else toast(r.state === 'none' ? 'KURT vindt nu geen reservatie van jou op deze plaats.' : r.text || 'KURT aanvaardde dit niet.');
      await again(); setPart('');
    } catch (e) { failed(e); } setBusy('');
  };
  const drop = async () => { setBusy('drop'); try { await api.kurt.cancel(b.id); mutate('kurt:mine', (l) => (l || []).filter((x) => x.id !== b.id)); toast('Je reservatie is verwijderd'); onGone(); again(); } catch (e) { failed(e, 'Verwijderen lukte niet.'); setBusy(''); } };
  const maps = lib && (lib.pin || lib.address) ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lib.pin || lib.address)}` : '';
  return (
    <>
      <Head room={room} no={b.no} title={b.name} sub={lib ? lib.name : b.unit}><IconBtn icon={I.X} size={18} label="Sluiten" onClick={onGone} /></Head>
      <ul class="fl kp-fl"><li><I.Clock size={18} /><span>{whenText(b)}<small>{hoursText(b.to - b.from)}{b.subject && b.subject !== b.raw ? ` · ${b.subject}` : ''}</small></span></li>
        {spot && spot.name ? <li><I.Layers size={18} /><span>{spot.name}<small>{room ? 'De zaal waar je lokaal is' : 'Je plaats staat op de plattegrond hiernaast'}</small></span></li> : null}
        {lib && lib.address ? <li><I.MapPin size={18} /><span>{lib.address}{maps ? <small><a class="lk" href={maps} target="_blank" rel="noopener">Route ernaartoe</a></small> : null}</span></li> : null}</ul>
      {part === 'edit' ? <Change b={b} onClose={() => setPart('')} /> : part === 'drop' ? <Note tone="warn" icon={I.Trash2}><b>Deze reservatie verwijderen?</b><div class="kp-acts"><Btn small kind="danger" busy={busy === 'drop'} onClick={drop}>Verwijderen</Btn><Btn small kind="ghost" onClick={() => setPart('')}>Laten staan</Btn></div></Note>
        : part === 'out' ? <Note icon={I.LogOut}><b>Uitchecken?</b> De plaats komt meteen vrij voor iemand anders.<div class="kp-acts"><Btn small kind="pri" busy={busy === 'check'} onClick={() => check(false)}>Uitchecken</Btn><Btn small kind="ghost" onClick={() => setPart('')}>Nog niet</Btn></div></Note>
          : <div class="kp-stack">
            {on ? (inn ? <Btn icon={I.LogOut} onClick={() => setPart('out')}>Uitchecken</Btn> : <Btn kind="pri" icon={I.Check} busy={busy === 'check'} onClick={() => check(true)}>Inchecken</Btn>) : null}
            {b.edit ? <Btn icon={I.Clock} onClick={() => setPart('edit')}>Uren aanpassen</Btn> : null}
            <Btn kind="ghost" icon={I.Trash2} onClick={() => setPart('drop')}>Verwijderen</Btn>
          </div>}
      {!inn ? <p class="kp-hint">{on ? `Check in voor ${lateText(b)}, anders kan KURT je plaats aan iemand anders geven.` : 'Inchecken kan vanaf een kwartier voor het begin tot een halfuur erna.'} Drie keer niet komen opdagen in 14 dagen betekent een week lang niet reserveren.</p> : null}
    </>
  );
}
/** looks up where a booked seat is, and shows it on the plan */
function useSpot(b, libs) {
  const { data: lid } = useData(b && libs && !libOf(b, libs) ? `kurt:lib:${b.rid}` : null, () => api.kurt.libOfSeat(b.rid), 864e5 * 30), lib = b && libs ? libOf(b, libs) || libs.find((l) => l.id === lid) || null : null;
  const r = useData(b && lib ? `~kfind:${b.id}:${b.rid}` : null, () => api.kurt.find(b, lib), 10 * MIN);
  return { lib, spot: r.data, looking: !!lib && r.loading };
}
const FindSeat = ({ b, f }) => (f.spot && f.spot.plan ? <><div class="kp-bar"><b>{b.room ? 'Hier is je lokaal' : 'Hier zit je'}</b><span class="sub">{[f.spot.name, f.lib && f.lib.name].filter(Boolean).join(', ')}</span></div><Floor id={'mijn' + b.id} plan={f.spot.plan} seats={f.spot.seats} only={b.rid} room={b.room} /></>
  : f.looking || !f.lib ? <Skel n={1} h={420} /> : <Empty icon={I.Map} title="Dit staat niet op een plattegrond">{f.lib.address ? `Je vindt het in ${f.lib.name}, ${f.lib.address}.` : 'Vraag aan de balie van de bibliotheek waar je moet zijn.'}</Empty>);

/* ---- the frame both screens share */
function Frame({ group, list, lib, mine, days, w, bk, setBk, children, right }) {
  const [open, setOpen] = useState(false), b = bk && (mine.data || []).find((x) => x.id === bk), f = useSpot(b, list);
  useEffect(() => { setOpen(false); }, [lib && lib.id, bk]);
  return (
    <div class="kp">
      <header class="kp-top"><h1>Studieplek</h1><Seg label="Wat zoek je?" value={group ? 'g' : 's'} onChange={(v) => { setBk(''); go(v === 'g' ? '/studieplek/groep' : '/studieplek'); }} items={[{ id: 's', label: 'Studieplek', icon: I.Armchair }, { id: 'g', label: 'Groepsruimte', icon: I.Users }]} />
        <span class="kp-lb"><Btn small icon={I.Library} onClick={() => setOpen(!open)}>{lib ? lib.name : 'Bibliotheken'}</Btn></span><span class="sp" />{b ? null : <When days={days || []} w={w} />}</header>
      <div class={cx('kp-3', open && 'list')} onClick={(e) => { if (open && !e.target.closest('.kp-l')) setOpen(false); }}>
        <Left list={list.filter(group ? hasRooms : hasSeats)} cur={b ? null : lib} group={group} bk={bk} setBk={setBk} mine={mine} />
        <div class="kp-c">{b ? <FindSeat b={b} f={f} /> : children}</div>
        <aside class="kp-r scroll">{b ? <BookPanel key={b.id} b={b} lib={f.lib} spot={f.spot} onGone={() => setBk('')} /> : right}</aside>
      </div>
    </div>
  );
}
/** the booking that is open; coming from your agenda it is the one you clicked */
const useOpenBk = () => { const r = useState(S.kbk || ''); useEffect(() => { if (S.kbk) set({ kbk: null }); }, []); return r; };
function useStart(list, want, ok) {
  const [fav] = useFav(), l = (list || []).filter(ok), last = prefs.get('last:lib');
  const cur = l.find((x) => String(x.id) === String(want)) || l.find((x) => x.id === last) || l.find((x) => fav.includes(x.id)) || l.find((x) => !x.other && openAt(x).open) || l[0] || null;
  useEffect(() => { if (cur && want && cur.id !== last) prefs.set('last:lib', cur.id); }, [cur && cur.id, want]);
  return cur;
}

/* ---- study places */
function Seats({ libs, want, zone: wz }) {
  const lib = useStart(libs, want, hasSeats), mine = useMine(), [bk, setBk] = useOpenBk(), [seat, setSeat] = useState(0);
  const { data: days, err: dErr, reload: dAgain } = useData(lib ? `~kdays:${lib.id}` : null, () => api.kurt.days(lib.id, lib.types.map((t) => t.id)), 10 * MIN), w = useWhen(days), zones = lib ? zonesOf(lib) : [];
  const key = lib && w ? `~kplan:${lib.id}:${w.d}:${w.from}` : null;
  const plans = useData(key, async () => { let bad; const l = await Promise.all(zones.map((z) => api.kurt.plan(lib.id, z.id, w.d, w.from).then((p) => ({ ...p, id: z.id, name: z.name || p.name }), (e) => { bad = e; return null; }))); if (bad && !l.some(Boolean)) throw bad; return l.filter(Boolean); }, 1.5 * MIN);
  useEffect(() => { setSeat(0); }, [lib && lib.id]);
  const need = w ? w.to - w.from : 0, l = (plans.data || []).filter((p) => p.seats.length), good = (p) => p.seats.filter((s) => s.free * 60 >= need).length;
  const holds = seat && l.find((p) => p.seats.some((s) => s.id === seat)), cur = l.find((p) => String(p.id) === String(wz)) || holds || [...l].sort((a, b) => good(b) - good(a))[0];
  const pickZone = (id) => { setSeat(0); go(`/studieplek/${lib.id}/${id}`, true); };
  const pickSeat = (id) => { const p = l.find((x) => x.seats.some((s) => s.id === id)); if (p && p !== cur) go(`/studieplek/${lib.id}/${p.id}`, true); setSeat(id); };
  return (
    <Frame list={libs} lib={lib} mine={mine} days={days} w={w} bk={bk} setBk={setBk} right={!lib || !w ? null : seat ? <SeatPanel key={seat} id={seat} w={w} lib={lib} zone={holds} onDone={async () => { plans.reload(); setSeat(0); const n = (await api.kurt.bookings().catch(() => [])).find((b) => b.rid === seat && b.day === w.d); if (n) setBk(n.id); }} /> : <SeatHint lib={lib} setSeat={pickSeat} zones={zones} />}>
      {!lib ? <Empty icon={I.Library} title="Geen bibliotheken gevonden">KURT geeft nu geen enkele bibliotheek terug.</Empty> : dErr || plans.err ? <Oops icon={I.Armchair} title="De plaatsen laden niet" err={dErr || plans.err} reload={dErr ? dAgain : plans.reload} />
        : days && !w ? <Empty icon={I.Clock} title="Hier kan je nu niet reserveren">{lib.name} heeft de komende dagen geen vrije uren in KURT.</Empty>
          : !plans.data ? <Skel n={1} h={460} /> : !cur ? <Empty icon={I.Map} title="Geen plaatsen op dit uur">Kies een ander uur of een andere bibliotheek.</Empty> : <>
            <div class="kp-bar">{l.length > 4 || (innerWidth < 1420 && l.map((p) => p.name).join('').length > 38) ? <Pick label="Zaal" icon={I.Layers} value={cur.id} items={l.map((p) => [p.id, `${p.name} (${good(p)} vrij)`])} onChange={pickZone} /> : l.length > 1 ? <Seg label="Zaal" value={cur.id} onChange={pickZone} items={l.map((p) => ({ id: p.id, label: p.name, n: String(good(p)) }))} /> : <b>{cur.name}</b>}
              <span class="kp-cnt">{good(cur) ? <><b>{good(cur)}</b> van {cur.seats.length} vrij van {clock(w.from)} tot {clock(w.to)}</> : <>Geen enkele plaats is vrij van {clock(w.from)} tot {clock(w.to)}</>}</span></div>
            {cur.plan ? <Floor id={cur.id} plan={cur.plan} seats={cur.seats} need={need} sel={seat} onPick={(s) => setSeat(s.id)} /> : <div class="kp-list scroll">{cur.seats.map((s) => <button type="button" key={s.id} class={cx('kp-s', s.free * 60 >= need ? 'ok' : s.free ? 'part' : 'no', s.id === seat && 'on')} onClick={() => setSeat(s.id)}>{s.no || s.name}<small>{s.free ? `${s.free} u` : ''}</small></button>)}</div>}
            <div class="kp-leg"><span><i class="ok">4</i>vrij voor heel de tijd</span><span><i class="part">1</i>maar even vrij</span><span><i class="no" />niet vrij</span><span class="sp" /><span>Het cijfer is het aantal uren dat de plaats vrij blijft</span></div>
          </>}
    </Frame>
  );
}

/* ---- group rooms */
const nice = (p) => p.name || cap(String(p.email || '').split('@')[0].split('.')[0]) + ' ' + String(p.email || '').split('@')[0].split('.').slice(1).map((x) => cap(x)).join(' ');
function People({ who, setWho, me }) {
  const [q, setQ] = useState(''), [busy, setBusy] = useState(false), { data: gr } = useAllGroups(), last = prefs.get('last:mates') || [];
  const has = (p) => who.some((x) => (x.uid && x.uid === p.uid) || (x.email && fold(x.email) === fold(p.email))) || (me && (p.uid === me.uid || fold(p.email) === fold(me.email)));
  const add = async (list) => {
    setBusy(true); const out = [], no = [];
    for (const p of list) { if (has(p) || out.some((x) => fold(x.email) === fold(p.email))) continue; try { out.push(p.uid && p.email && !p.look ? p : { ...(await api.kurt.person(p.q || p.email)), name: p.name }); } catch (e) { if (e.auth) { failed(e); break; } no.push(p.name || p.q); } }
    if (out.length) setWho((l) => [...l, ...out.filter((x) => !(me && x.uid === me.uid) && !l.some((y) => y.uid === x.uid))]);
    if (no.length) toast(`KURT vindt ${no.join(', ')} niet. Probeer het r-nummer.`); setBusy(false); return !no.length;
  };
  const mates = (gr || []).flatMap((x) => x.l.filter((g) => g.mine).map((g) => ({ id: g.id, t: g.title, c: x.c && x.c.title, l: g.members.filter((m) => !m.me && m.email).map((m) => ({ email: m.email, name: m.name, look: true })) }))).filter((g) => g.l.length && g.l.length < 16);
  return (
    <>
      <h4>Met wie?</h4>
      {!who.length && (last.length || mates.length) ? <div class="kp-mates">{last.length ? <button type="button" onClick={() => add(last)} disabled={busy}><I.Users size={16} /><span class="m"><b>Zelfde als vorige keer</b><small>{last.map(nice).join(', ')}</small></span></button> : null}{mates.slice(0, 4).map((g) => <button type="button" key={g.id} onClick={() => add(g.l)} disabled={busy} title={g.l.map((p) => p.name).join(', ')}><I.UserPlus size={16} /><span class="m"><b>{g.t}</b><small>{[g.c, plural(g.l.length, 'groepsgenoot', 'groepsgenoten')].filter(Boolean).join(' · ')}</small></span></button>)}</div> : null}
      <ul class="kp-who"><li><b>Jij</b><small>{me ? me.uid.toLowerCase() : ''}</small></li>{who.map((p) => <li key={p.uid}><b>{nice(p)}</b><small>{p.uid.toLowerCase()}</small><IconBtn icon={I.X} size={15} label={`${nice(p)} weghalen`} onClick={() => setWho((l) => l.filter((x) => x.uid !== p.uid))} /></li>)}</ul>
      <form class="kp-add" onSubmit={async (e) => { e.preventDefault(); const l = q.split(/[\s,;]+/).filter(Boolean).map((x) => ({ q: x, look: true })); if (l.length && (await add(l))) setQ(''); }}><label class="find"><I.UserPlus size={16} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="r-nummer of e-mailadres" aria-label="Iemand toevoegen" spellcheck={false} /></label><Btn type="submit" busy={busy} disabled={!q.trim()} title="Toevoegen" icon={I.Plus} onClick={(e) => e.currentTarget.form.requestSubmit()} /></form>
    </>
  );
}
function RoomPanel({ r, sel, setSel, w, h, who, setWho, onDone }) {
  const { data: me } = useMyself(), { data: s } = useData(`~kseat:${r.id}:${w.d}`, () => api.kurt.seat(r.id, w.d), MIN), [sub, setSub] = useState(''), [busy, setBusy] = useState(false);
  const n = who.length + 1, less = r.min - n, over = r.max ? n - r.max : 0, noSub = !!(s && s.subject) && sub.trim().length < 4, stop = less > 0 ? `Nog ${plural(less, 'persoon', 'personen')} nodig` : over > 0 ? `${plural(over, 'persoon', 'personen')} te veel` : noSub ? 'Zeg nog waarvoor' : '';
  const go1 = async () => {
    setBusy(true);
    try { await api.kurt.book({ id: r.id, raw: r.raw, unit: r.unit, extra: s && s.extra }, w.d, sel.from, sel.to, [me || (await api.kurt.me()), ...who], sub.trim()); if (who.length) prefs.set('last:mates', who); toast(`${r.name} is van jullie, ${dayWord(w.d).toLowerCase()} van ${clock(sel.from)} tot ${clock(sel.to)}`); await again(); onDone(r.id); } catch (e) { failed(e, 'Reserveren lukte niet.'); }
    setBusy(false);
  };
  return (
    <>
      <Head room title={r.name} sub={[r.code, r.max ? `${r.min} tot ${r.max} personen` : ''].filter(Boolean).join(' · ')} />
      {r.tags.length ? <div class="chips kp-tags">{r.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div> : null}
      <h4>{dayWord(w.d)}</h4><FromTo s={h} sel={sel} onSel={setSel} max={r.long} />
      <p class="kp-hint">{hoursText(sel.to - sel.from)}. In dit lokaal kan je tot {hoursText(r.long)} na elkaar reserveren.</p>
      <People who={who} setWho={setWho} me={me} />
      <h4>Waarvoor?</h4><label class="find"><input value={sub} onInput={(e) => setSub(e.currentTarget.value)} placeholder="Bijvoorbeeld groepswerk marketing" aria-label="Waarvoor is het?" maxLength={80} /></label>
      <Btn kind="pri" class="wide" icon={stop ? undefined : I.Check} disabled={!!stop} busy={busy} onClick={go1}>{stop || 'Reserveren'}</Btn>
      {s && s.rules ? <a class="lk small" href={s.rules} target="_blank" rel="noopener">Reglement van dit lokaal</a> : null}
    </>
  );
}
function Rooms({ libs, want }) {
  const lib = useStart(libs, want, hasRooms), mine = useMine(), [bk, setBk] = useOpenBk(), [ch, setCh] = useState(null), [who, setWho] = useState([]), pre = useS().kmates;
  const { data: days, err: dErr, reload: dAgain } = useData(lib ? `~kdays:${lib.id}:g` : null, () => api.kurt.days(lib.id, [ROOM]), 10 * MIN), w = useWhen(days);
  const { data: rooms, err, reload } = useData(lib && w ? `~krooms:${lib.id}:${w.d}` : null, () => api.kurt.rooms(lib.id, w.d), MIN);
  useEffect(() => { setCh(null); }, [lib && lib.id, w && w.d]);
  // coming from a group of a course: its members are filled in
  useEffect(() => { if (!pre || !pre.length) return; set({ kmates: null }); Promise.all(pre.map((p) => api.kurt.person(p.email).then((x) => ({ ...x, name: p.name }), () => null))).then((l) => { const ok = l.filter(Boolean); setWho(ok); if (ok.length < pre.length) toast(`KURT vindt ${pre.filter((_, i) => !l[i]).map((p) => p.name).join(', ')} niet. Voeg ${pre.length - ok.length > 1 ? 'hen' : 'die persoon'} toe met het r-nummer.`); }); }, [pre]);
  const l = useMemo(() => (rooms || []).map((r) => ({ r, s: slots(r.alloc, w.d) })), [rooms, w && w.d]), [lo, hi] = useMemo(() => span(l.map((x) => x.s)), [l]);
  const fits = (r) => !who.length || !r.max || (who.length + 1 >= r.min && who.length + 1 <= r.max), cur = ch && l.find((x) => x.r.id === ch.id), len = Math.min(w ? w.to - w.from : 120, 120);
  return (
    <Frame group list={libs} lib={lib} mine={mine} days={days} w={null} bk={bk} setBk={setBk} right={cur && ch.sel ? <RoomPanel key={cur.r.id} r={cur.r} h={cur.s} sel={ch.sel} setSel={(sel) => sel && setCh({ ...ch, sel })} w={w} who={who} setWho={setWho} onDone={async (rid) => { reload(); setCh(null); const n = (await api.kurt.bookings().catch(() => [])).find((b) => b.rid === rid && b.day === w.d); if (n) setBk(n.id); }} />
      : <div class="kp-tip"><I.Users size={24} /><b>Sleep over de vrije uren van een lokaal</b><p>Klik voor twee uur, of sleep zo lang als je wil. Daarna kies je met wie je komt.</p></div>}>
      {!lib ? <Empty icon={I.Users} title="Geen groepsruimtes">KURT geeft nu geen bibliotheek met groepsruimtes terug.</Empty> : dErr || err ? <Oops icon={I.Users} title="De groepsruimtes laden niet" err={dErr || err} reload={dErr ? dAgain : reload} />
        : days && !w ? <Empty icon={I.Clock} title="Hier kan je nu niet reserveren">{lib.name} heeft de komende dagen geen vrije uren in KURT.</Empty>
          : !rooms ? <Skel n={7} h={52} /> : !rooms.length ? <Empty icon={I.Users} title="Geen groepsruimtes op deze dag">Kies een andere dag of een andere bibliotheek.</Empty> : <>
            <div class="kp-bar"><b>{lib.name}</b><span class="sp" /><div class="chips">{days.slice(0, 8).map((x) => <Chip key={x.d} on={x.d === w.d} onClick={() => w.put({ d: x.d })}>{dayWord(x.d)}</Chip>)}</div></div>
            <div class="kp-grid scroll">
              <div class="kp-gr head"><span /><Scale lo={lo} hi={hi} /></div>
              {l.map(({ r, s }) => { const f = fit(s, w.from, w.from + len, r.long); return <div class={cx('kp-gr', ch && ch.id === r.id && 'on', !fits(r) && !(ch && ch.id === r.id) && 'dim')} key={r.id}><button type="button" class="kp-rn" disabled={!f} onClick={() => f && setCh({ id: r.id, sel: f })} title={f ? 'Dit lokaal kiezen' : 'Niet meer vrij op deze dag'}><b>{r.name}</b><small>{[r.code, r.max ? `${r.min} tot ${r.max} pers.` : ''].filter(Boolean).join(' · ')}</small></button><Bar tall s={s} lo={lo} hi={hi} max={r.long} len={len} sel={ch && ch.id === r.id ? ch.sel : null} onSel={(sel) => sel && setCh({ id: r.id, sel })} /></div>; })}
            </div>
            <div class="kp-leg"><span><i class="ok" />vrij</span><span><i class="no" />niet vrij</span>{who.length ? <span class="sp" /> : null}{who.length ? <span>Lichter getoond: te klein of te groot voor {plural(who.length + 1, 'persoon', 'personen')}</span> : null}</div>
          </>}
    </Frame>
  );
}

export function Studieplek({ parts }) {
  const group = parts[0] === 'groep', { data, err, loading, reload } = useLibs(group ? parts[1] : parts[0]);
  if (loading) return <div class="kp"><header class="kp-top"><h1>Studieplek</h1></header><div class="tabp"><Skel n={6} h={64} /></div></div>;
  if (err || !data) return <Oops icon={I.Armchair} title="Studieplek laadt niet" err={err} reload={reload} />;
  return group ? <Rooms libs={data.l} want={parts[1]} /> : <Seats libs={data.l} want={parts[0]} zone={parts[1]} />;
}
