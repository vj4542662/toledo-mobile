/* Sport: the sessions and fields of KU Leuven Sport, and what is yours there. A session you choose and leave here; renting and paying happen on the site itself. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { activityUrl, rentUrl, SITE } from '../../data/sport.js';
import { eur } from '../../data/print.js';
import { Btn, Chip, Empty, Find, I, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Sure } from '../apply.jsx';
import { Fix, Oops, useTick, why } from '../parts.jsx';
import { api, go, H, mutate, prefs, refresh, savePref, toast, useData, useKept, useS } from '../store.js';
import { ZIP } from '../update.jsx';
import { addDays, cap, cx, dDate, dLong, dMid, dayDiff, fold, fromYmd, hm, now, plural, relDay, sod, ymd } from '../util.js';

const isStaff = () => prefs.get('sportp') === true, dayName = (t) => { const n = dayDiff(t, now()); return n === 0 ? 'Vandaag' : n === 1 ? 'Morgen' : cap(dMid(t)); };
const long = (x) => { const m = Math.round((x.end - x.start) / 6e4); return m > 90 && m % 30 === 0 ? `${String(m / 60).replace('.', ',')} uur` : `${m} min`; };
const Places = ({ x }) => (x.walk ? <Tag>Vrije inloop</Tag> : x.free == null ? null : x.free <= 0 ? <Tag tone="red">Volzet</Tag> : <Tag tone={x.free <= 3 ? 'orange' : 'green'}>{x.free} vrij</Tag>);
const LINKS = [[I.CreditCard, 'Sportkaart of fitness kopen', '/shop/items?type=subscription'], [I.GraduationCap, 'Lessenreeksen', '/shop/items?type=course']];

/* ---- what is yours. Signing in at Sport asks for your permission the first time, so nothing of this happens before you ask for it yourself */
const MY = 'sport:mijn', SHOP = SITE + '/shop/items?type=subscription';
const useMine = (want) => { const r = useData(want ? MY : null, () => api.sport.mine(), 5 * 6e4); useEffect(() => { if (r.data && api.redo) api.redo(); }, [r.data]); return r; };
/** both lists again after a change: the places that are left, and yours */
const again = async () => { refresh('sport:sessies', () => api.sport.sessions()).catch(() => {}); const l = await api.sport.mine(); mutate(MY, l); if (api.redo) api.redo(); };
const Quit = ({ x, onClose }) => <Sure title={`Uitschrijven voor ${x.name}?`} button="Uitschrijven" run={async () => { await api.sport.quit(x); await again().catch(() => mutate(MY, (m) => m && { ...m, l: m.l.filter((y) => y.id !== x.id) })); toast('Je bent uitgeschreven'); }} onClose={onClose}><p>{cap(dLong(x.start))} van {hm(x.start)} tot {hm(x.end)}. Je plaats komt vrij voor iemand anders.</p></Sure>;
/** signing up, once Sport knows who you are and that you have a card */
function useEnrol(x, done) {
  const [busy, setBusy] = useState(false), [stop, setStop] = useState(null);
  const run = async () => {
    setBusy(true); setStop(null);
    try {
      const m = await api.sport.mine(); mutate(MY, m);
      if (m.l.some((y) => y.id === x.id)) toast('Je was al ingeschreven'); else if (!m.cards || !m.cards.length) { setStop({ card: true, none: !!m.cards }); setBusy(false); return; } else { await api.sport.enrol(x); await again().catch(() => {}); toast(`Je bent ingeschreven voor ${x.name}`); }
      done();
    } catch (e) { setStop({ e }); setBusy(false); }
  };
  return { busy, stop, run };
}
/** what else you have at that hour */
const clash = (l, x) => (l || []).find((y) => y.kind !== 'deadline' && y.kind !== 'sport' && !y.allDay && y.start < x.end && y.end > x.start);

function Session({ x, own, card, fav, star, onClose }) {
  const [quit, setQuit] = useState(false), { busy, stop: no, run } = useEnrol(x, onClose), stop = no || (card === false ? { card: true, none: true } : null), late = x.start <= now(), other = clash(useKept('agenda'), x), site = <Btn kind={stop ? 'pri' : 'ghost'} icon={I.ArrowUpRight} href={stop && stop.none ? SHOP : activityUrl(x.start)} newTab>{stop && stop.none ? 'Sportkaart kopen' : 'Naar de site'}</Btn>;
  if (quit) return <Quit x={own} onClose={onClose} />;
  return (
    <Modal title={x.name} onClose={onClose} width={480} foot={<><Btn kind="ghost" icon={I.Star} onClick={star}>{fav ? 'Uit mijn sporten' : 'Bij mijn sporten'}</Btn>{x.walk ? <Btn kind="pri" onClick={onClose}>Sluiten</Btn> : own ? late ? <Btn kind="pri" onClick={onClose}>Sluiten</Btn> : <Btn kind="soft" onClick={() => setQuit(true)}>Uitschrijven</Btn> : stop && (stop.card || stop.e.old) ? site : x.course || x.free <= 0 || late ? site : <Btn kind="pri" icon={I.Check} busy={busy} onClick={run}>{stop ? 'Opnieuw proberen' : 'Inschrijven'}</Btn>}</>}>
      <ul class="fl"><li><I.Clock size={18} /><span>{cap(dLong(x.start))}, {hm(x.start)} tot {hm(x.end)}<small>{long(x)}</small></span></li>{x.room ? <li><I.MapPin size={18} /><span>{x.room}<small>Sportcampus Arenberg</small></span></li> : null}<li><I.Users size={18} /><span>{x.walk ? 'Vrije inloop' : x.free == null ? 'Aantal plaatsen onbekend' : x.free > 0 ? `Nog ${x.free} van de ${x.max} plaatsen vrij` : `Volzet, er zijn ${x.max} plaatsen`}<small>{[x.level, x.course ? 'deel van een lessenreeks' : '', x.staff ? 'voor personeel' : ''].filter(Boolean).join(' · ')}</small></span></li></ul>
      <div class="spo-n">
        {other && !own ? <Note icon={I.CalendarDays}>Je hebt dan ook <b>{other.title}</b>, van {hm(other.start)} tot {hm(other.end)}.</Note> : null}
        {own ? <Note tone="ok" icon={I.Check}>Je bent ingeschreven.</Note> : x.walk ? <Note icon={I.Info}>Je hoeft niet in te schrijven, kom gewoon langs.</Note>
          : stop && stop.card ? <Note tone="warn" icon={I.IdCard}><b>{stop.none ? 'Je hebt geen sportkaart.' : 'We zien niet of je een sportkaart hebt.'}</b> {stop.none ? 'Zonder kaart kan je je niet inschrijven.' : 'Schrijf je daarom in op de site zelf.'}</Note>
            : stop && stop.e.old ? <Note icon={I.Info}>Inschrijven gaat hier pas met de nieuwste map van de extensie. Op de site kies je {x.name} om {hm(x.start)} en klik je op Reserveer.</Note>
              : stop ? <><Note tone="bad" icon={I.TriangleAlert}><b>Je bent nog niet ingeschreven.</b> {why(stop.e, true)}</Note>{stop.e.auth ? <Fix err={stop.e} small /> : null}</>
                : x.course ? <Note icon={I.Info}>Deze sessie hoort bij een lessenreeks. Daarvoor schrijf je je in op de site.</Note> : x.free > 0 && !late && card === undefined ? <Note icon={I.IdCard}>Je hebt een sportkaart nodig. De eerste keer vraagt KU Leuven Sport of het je naam mag kennen.</Note> : null}
      </div>
    </Modal>
  );
}
function Sessions() {
  const { data, err, reload } = useData('sport:sessies', () => api.sport.sessions(), 10 * 6e4), st = useS(), own = useMine(!!useKept(MY)).data, my = new Map(((own && own.l) || []).map((x) => [x.id, x])), next = own && own.l.find((x) => x.end > now()), favs = st.sports || prefs.get('sports') || [], [q, setQ] = useState(''), [only, setOnly] = useState(''), [mine, setMine] = useState(favs.length > 0), [free, setFree] = useState(false), [day, setDay] = useState(''), [see, setSee] = useState(null), staff = isStaff();
  const list = useMemo(() => (data || []).filter((x) => x.end > now() && (staff || !x.staff)), [data, staff]);
  const kinds = useMemo(() => { const o = {}; list.forEach((x) => { o[x.name] = (o[x.name] || 0) + 1; }); favs.forEach((n) => { o[n] = o[n] || 0; }); return Object.entries(o).sort((a, b) => a[0].localeCompare(b[0], 'nl')); }, [list, favs]);
  const star = (n) => savePref('sports', favs.includes(n) ? favs.filter((x) => x !== n) : [...favs, n]), some = mine && favs.length > 0;
  const base = list.filter((x) => (only ? x.name === only : !some || favs.includes(x.name)) && (!free || x.walk || x.free > 0)), wide = !!only || some, on = [...new Set(base.map((x) => ymd(x.start)))].sort(), d0 = on.includes(day) ? day : wide ? '' : on[0] || ymd(now()), shown = base.filter((x) => !d0 || ymd(x.start) === d0), byDay = [...new Set(shown.map((x) => ymd(x.start)))];
  const Kind = ([n, c]) => { const on = favs.includes(n); return <div class={cx('spo-k', only === n && 'on')} key={n}><button type="button" onClick={() => { setOnly(only === n ? '' : n); setDay(''); }} aria-pressed={only === n}><b>{n}</b><small>{c ? plural(c, 'sessie', 'sessies') : 'nu geen'}</small></button><button type="button" class={cx('kp-star', on && 'on')} aria-pressed={on} aria-label={`${n}, favoriet`} title={on ? 'Uit mijn sporten' : 'Bij mijn sporten'} onClick={() => star(n)}><I.Star size={16} /></button></div>; };
  if (err) return <Oops icon={I.Dumbbell} title="De sessies laden niet" err={err} reload={reload} />; if (!data) return <div class="tabp"><Skel n={8} h={52} /></div>;
  return (
    <div class="spo-2">
      <aside class="spo-l scroll"><Find value={q} onInput={setQ} placeholder="Zoek een sport" />{favs.length ? <h4>Mijn sporten</h4> : null}{kinds.filter(([n]) => favs.includes(n) && fold(n).includes(fold(q))).map(Kind)}<h4>{favs.length ? 'Andere sporten' : 'Alle sporten'}</h4>{kinds.filter(([n]) => !favs.includes(n) && fold(n).includes(fold(q))).map(Kind)}</aside>
      <div class="spo-r2 scroll">
        {next ? <a class="spo-x" href={H('/sport/mijn')}><I.Dumbbell size={20} /><span class="m"><b>Je volgende sessie: {next.name}</b><small>{cap(relDay(next.start))} van {hm(next.start)} tot {hm(next.end)}{next.room ? `, ${next.room}` : ''}</small></span><I.ChevronRight size={18} /></a> : null}
        <div class="svc-bar"><div class="chips">{wide ? <Chip on={!d0} onClick={() => setDay('')}>Alle dagen</Chip> : null}{on.map((d) => fromYmd(d)).map((t) => <Chip key={t} on={ymd(t) === d0} onClick={() => setDay(ymd(t))}>{dayName(t)}</Chip>)}</div></div>
        <div class="svc-bar spo-f"><div class="chips">{only ? <Chip on onClick={() => setOnly('')}>{only}<I.X size={14} /></Chip> : favs.length ? <><Chip on={some} onClick={() => { setMine(true); setDay(''); }}>Mijn sporten</Chip><Chip on={!some} onClick={() => { setMine(false); setDay(''); }}>Alles</Chip></> : null}<Chip on={free} onClick={() => setFree(!free)}>Alleen met plaats</Chip></div></div>
        {!favs.length && !only ? <p class="sub spo-h">Zet links een ster bij wat je doet. Dan zie je die sessies van de komende twee weken meteen onder elkaar.</p> : null}
        {!shown.length ? <Empty icon={I.Dumbbell} title="Geen sessies de komende twee weken">{free ? 'Met een plaats die nog vrij is, toch.' : 'Kies een andere sport.'}</Empty> : byDay.map((d) => { const l = shown.filter((x) => ymd(x.start) === d), n = dayDiff(l[0].start, now()); return <section key={d}><div class="sec"><h2>{n < 2 ? cap(relDay(l[0].start)) : cap(dLong(l[0].start))}</h2></div><div class="rows">{l.map((x) => <button type="button" class="rw spo-w" key={x.id} onClick={() => setSee(x)}><span class="spo-t"><b>{hm(x.start)}</b><small>{long(x)}</small></span><span class="m"><b>{x.name}</b><small>{[x.level, x.room, x.course ? 'lessenreeks' : ''].filter(Boolean).join(' · ')}</small></span><span class="e">{my.has(x.id) ? <Tag tone="green" icon={I.Check}>Ingeschreven</Tag> : <Places x={x} />}</span></button>)}</div></section>; })}
      </div>
      {see ? <Session x={see} own={my.get(see.id)} card={own && own.cards ? own.cards.length > 0 : undefined} fav={favs.includes(see.name)} star={() => star(see.name)} onClose={() => setSee(null)} /> : null}
    </div>
  );
}
function Field({ f, day }) {
  const { data, err, reload } = useData(`~sport:${f.tag}:${day}`, () => api.sport.hoursOf(f.tag, day), 5 * 6e4), l = (data || []).filter((x) => x.end > now()), one = l[0];
  return (
    <section class="box spo-fd"><h3>{f.name}</h3><p class="sub small">{one ? [long(one), one.price ? `${eur(one.price)} voor studenten en personeel` : ''].filter(Boolean).join(' · ') : ' '}</p>
      {err ? <div class="sub small"><p>{why(err, true)}</p><Fix err={err} reload={reload} small /></div> : !data ? <Skel n={1} h={76} /> : !l.length ? <p class="sub">Geen uren op deze dag.</p> : <div class="spo-hs">{l.map((x) => (x.n ? <a key={x.start} href={rentUrl(f.tag)} target="_blank" rel="noopener" title={`${plural(x.n, 'veld', 'velden')} vrij. Huren doe je op de site van KU Leuven Sport.`}><b>{hm(x.start)}</b><small>{x.n} vrij</small></a> : <span key={x.start} title="Bezet"><b>{hm(x.start)}</b><small>bezet</small></span>))}</div>}
    </section>
  );
}
function Fields() {
  const { data, err, reload } = useData('sport:velden', () => api.sport.fields(), 7 * 864e5), [day, setDay] = useState(ymd(now()));
  if (err) return <Oops icon={I.Dumbbell} title="De velden laden niet" err={err} reload={reload} />;
  return <div class="spo-r2 scroll"><div class="svc-bar"><div class="chips">{Array.from({ length: 14 }, (_, i) => addDays(sod(now()), i)).map((t) => <Chip key={t} on={ymd(t) === day} onClick={() => setDay(ymd(t))}>{dayName(t)}</Chip>)}</div></div>{!data ? <Skel n={4} h={120} /> : !data.length ? <Empty icon={I.Dumbbell} title="Geen velden gevonden" /> : <div class="spo-fs">{data.map((f) => <Field key={f.tag + day} f={f} day={day} />)}</div>}<p class="sub small spo-h">Klik op een vrij uur om het te huren. Kiezen en betalen doe je op de site van KU Leuven Sport.</p></div>;
}
function Mine() {
  const { data, err, reload } = useMine(true), [quit, setQuit] = useState(null), l = data && data.l.filter((x) => x.end > now());
  if (err && err.old) return <Empty icon={I.Dumbbell} title="Hiervoor heb je de nieuwste map nodig" action={<Btn kind="pri" icon={I.Download} href={ZIP}>Nieuwste map ophalen</Btn>}>Je eigen sessies zitten in een deel van de extensie dat niet vanzelf bijwerkt. Pak de map uit en zet alles wat erin zit in de map van de extensie. Tot dan staan ze op <a class="lk" href={SITE + '/upcoming/bookings'} target="_blank" rel="noopener">de site van KU Leuven Sport</a>.</Empty>;
  if (err && !data) return <Oops icon={I.Dumbbell} title="Je sessies laden niet" err={err} reload={reload} />;
  if (!data) return <div class="spo-r2 scroll"><p class="sub spo-h">Even aanmelden bij KU Leuven Sport.</p><Skel n={3} h={64} /></div>;
  return (
    <div class="spo-r2 scroll"><div class="spo-m">
      <div class="sec"><h2>Je sessies</h2></div>
      {l.length ? <div class="rows">{l.map((x) => <div class="rw spo-w" key={x.id}><span class="spo-t"><b>{hm(x.start)}</b><small>{long(x)}</small></span><span class="m"><b>{x.name}</b><small>{[cap(relDay(x.start)), x.level, x.room].filter(Boolean).join(' · ')}</small></span><span class="e">{x.start > now() ? <Btn small onClick={() => setQuit(x)}>Uitschrijven</Btn> : <Tag tone="green">Bezig</Tag>}</span></div>)}</div> : <Empty icon={I.Dumbbell} title="Je bent nergens ingeschreven" action={<Btn kind="pri" href={H('/sport')}>Sessies bekijken</Btn>} />}
      <div class="sec"><h2>Je sportkaart</h2></div>
      {!data.cards ? <p class="sub">KU Leuven Sport geeft je kaart nu niet door.</p> : data.cards.length ? <div class="rows">{data.cards.map((c) => <div class="rw" key={c.name + c.until}><I.IdCard size={20} /><span class="m"><b>{c.name}</b><small>{c.until ? `Geldig tot en met ${dDate(c.until)}` : 'Geldig'}</small></span></div>)}</div> : <Note icon={I.IdCard} action={<Btn small kind="pri" icon={I.ArrowUpRight} href={SHOP} newTab>Kopen</Btn>}><b>Je hebt geen sportkaart.</b> Je hebt er een nodig om je in te schrijven voor sessies.</Note>}
      <p class="sub small spo-h">Een veld of een lessenreeks regel je op <a class="lk" href={SITE + '/upcoming/bookings'} target="_blank" rel="noopener">de site van KU Leuven Sport</a>.</p>
    </div>{quit ? <Quit x={quit} onClose={() => setQuit(null)} /> : null}</div>
  );
}
export function Sport({ tab }) {
  useTick(6e4);
  return <div class="kp"><header class="kp-top"><h1>Sport</h1><Seg label="Wat zoek je?" value={tab === 'velden' ? 'v' : tab === 'mijn' ? 'm' : 's'} onChange={(v) => go({ v: '/sport/velden', m: '/sport/mijn' }[v] || '/sport')} items={[{ id: 's', label: 'Sessies', icon: I.Users }, { id: 'v', label: 'Velden huren', icon: I.LayoutGrid }, { id: 'm', label: 'Van mij', icon: I.CircleUser }]} /><span class="sp" /><div class="chips">{LINKS.map(([Ic, t, p]) => <Btn small kind="ghost" key={p} icon={Ic} href={SITE + p} newTab>{t}</Btn>)}</div></header>{tab === 'velden' ? <Fields /> : tab === 'mijn' ? <Mine /> : <Sessions />}</div>;
}
