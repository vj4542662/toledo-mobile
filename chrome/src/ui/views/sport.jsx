/* Sport: the sessions and fields of KU Leuven Sport. Choosing happens here, signing up on the site itself. */
import { useMemo, useState } from 'preact/hooks';
import { activityUrl, rentUrl, SITE } from '../../data/sport.js';
import { eur } from '../../data/print.js';
import { Btn, Chip, Empty, Find, I, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Fix, Oops, useTick, why } from '../parts.jsx';
import { api, go, prefs, savePref, useData, useS } from '../store.js';
import { addDays, cap, cx, dLong, dMid, dayDiff, fold, hm, now, plural, relDay, sod, ymd } from '../util.js';

const isStaff = () => prefs.get('sportp') === true, dayName = (t) => { const n = dayDiff(t, now()); return n === 0 ? 'Vandaag' : n === 1 ? 'Morgen' : cap(dMid(t)); };
const long = (x) => { const m = Math.round((x.end - x.start) / 6e4); return m > 90 && m % 30 === 0 ? `${String(m / 60).replace('.', ',')} uur` : `${m} min`; };
const Places = ({ x }) => (x.walk ? <Tag>Vrije inloop</Tag> : x.free == null ? null : x.free <= 0 ? <Tag tone="red">Volzet</Tag> : <Tag tone={x.free <= 3 ? 'orange' : 'green'}>{x.free} vrij</Tag>);
const LINKS = [[I.CalendarDays, 'Mijn reservaties', '/upcoming/bookings'], [I.IdCard, 'Mijn sportkaart', '/memberships'], [I.CreditCard, 'Sportkaart of fitness kopen', '/shop/items?type=subscription'], [I.GraduationCap, 'Lessenreeksen', '/shop/items?type=course']];

function Session({ x, fav, star, onClose }) {
  return (
    <Modal title={x.name} onClose={onClose} width={480} foot={<><Btn kind="ghost" icon={I.Star} onClick={star}>{fav ? 'Uit mijn sporten' : 'Bij mijn sporten'}</Btn>{x.walk ? <Btn kind="pri" onClick={onClose}>Sluiten</Btn> : <Btn kind="pri" icon={I.ArrowUpRight} href={activityUrl(x.start)} newTab>{x.free > 0 ? 'Inschrijven op de site' : 'Bekijken op de site'}</Btn>}</>}>
      <ul class="fl"><li><I.Clock size={18} /><span>{cap(dLong(x.start))}, {hm(x.start)} tot {hm(x.end)}<small>{long(x)}</small></span></li>{x.room ? <li><I.MapPin size={18} /><span>{x.room}<small>Sportcampus Arenberg</small></span></li> : null}<li><I.Users size={18} /><span>{x.walk ? 'Vrije inloop' : x.free == null ? 'Aantal plaatsen onbekend' : x.free > 0 ? `Nog ${x.free} van de ${x.max} plaatsen vrij` : `Volzet, er zijn ${x.max} plaatsen`}<small>{[x.level, x.course ? 'deel van een lessenreeks' : '', x.staff ? 'voor personeel' : ''].filter(Boolean).join(' · ')}</small></span></li></ul>
      <div class="spo-n">{x.walk ? <Note icon={I.Info}>Je hoeft niet in te schrijven, kom gewoon langs.</Note> : <Note icon={I.Info}>Op de site kies je {x.name} om {hm(x.start)} en klik je op Reserveer. Daarvoor heb je een sportkaart nodig.</Note>}</div>
    </Modal>
  );
}
function Sessions() {
  const { data, err, reload } = useData('sport:sessies', () => api.sport.sessions(), 10 * 6e4), st = useS(), favs = st.sports || prefs.get('sports') || [], [q, setQ] = useState(''), [only, setOnly] = useState(''), [mine, setMine] = useState(favs.length > 0), [free, setFree] = useState(false), [day, setDay] = useState(''), [see, setSee] = useState(null), staff = isStaff();
  const list = useMemo(() => (data || []).filter((x) => x.end > now() && (staff || !x.staff)), [data, staff]);
  const kinds = useMemo(() => { const o = {}; list.forEach((x) => { o[x.name] = (o[x.name] || 0) + 1; }); favs.forEach((n) => { o[n] = o[n] || 0; }); return Object.entries(o).sort((a, b) => a[0].localeCompare(b[0], 'nl')); }, [list, favs]);
  const star = (n) => savePref('sports', favs.includes(n) ? favs.filter((x) => x !== n) : [...favs, n]), some = mine && favs.length > 0;
  const base = list.filter((x) => (only ? x.name === only : !some || favs.includes(x.name)) && (!free || x.walk || x.free > 0)), wide = !!only || some, d0 = day || (wide ? '' : ymd(now())), shown = base.filter((x) => !d0 || ymd(x.start) === d0), byDay = [...new Set(shown.map((x) => ymd(x.start)))];
  const Kind = ([n, c]) => { const on = favs.includes(n); return <div class={cx('spo-k', only === n && 'on')} key={n}><button type="button" onClick={() => { setOnly(only === n ? '' : n); setDay(''); }} aria-pressed={only === n}><b>{n}</b><small>{c ? plural(c, 'sessie', 'sessies') : 'nu geen'}</small></button><button type="button" class={cx('kp-star', on && 'on')} aria-pressed={on} aria-label={`${n}, favoriet`} title={on ? 'Uit mijn sporten' : 'Bij mijn sporten'} onClick={() => star(n)}><I.Star size={16} /></button></div>; };
  if (err) return <Oops icon={I.Dumbbell} title="De sessies laden niet" err={err} reload={reload} />; if (!data) return <div class="tabp"><Skel n={8} h={52} /></div>;
  return (
    <div class="spo-2">
      <aside class="spo-l scroll"><Find value={q} onInput={setQ} placeholder="Zoek een sport" />{favs.length ? <h4>Mijn sporten</h4> : null}{kinds.filter(([n]) => favs.includes(n) && fold(n).includes(fold(q))).map(Kind)}<h4>{favs.length ? 'Andere sporten' : 'Alle sporten'}</h4>{kinds.filter(([n]) => !favs.includes(n) && fold(n).includes(fold(q))).map(Kind)}</aside>
      <div class="spo-r2 scroll">
        <div class="svc-bar"><div class="chips">{wide ? <Chip on={!d0} onClick={() => setDay('')}>Alle dagen</Chip> : null}{Array.from({ length: 14 }, (_, i) => addDays(sod(now()), i)).filter((t, i) => i < 7 || ymd(t) === day || wide === false).map((t) => <Chip key={t} on={ymd(t) === d0} onClick={() => setDay(ymd(t))}>{dayName(t)}</Chip>)}</div></div>
        <div class="svc-bar spo-f"><div class="chips">{only ? <Chip on onClick={() => setOnly('')}>{only}<I.X size={14} /></Chip> : favs.length ? <><Chip on={some} onClick={() => { setMine(true); setDay(''); }}>Mijn sporten</Chip><Chip on={!some} onClick={() => { setMine(false); setDay(''); }}>Alles</Chip></> : null}<Chip on={free} onClick={() => setFree(!free)}>Alleen met plaats</Chip></div></div>
        {!favs.length && !only ? <p class="sub spo-h">Zet links een ster bij wat je doet. Dan zie je die sessies van de komende twee weken meteen onder elkaar.</p> : null}
        {!shown.length ? <Empty icon={I.Dumbbell} title={d0 ? 'Geen sessies op deze dag' : 'Geen sessies de komende twee weken'}>{free ? 'Met een plaats die nog vrij is, toch.' : 'Kies een andere dag of een andere sport.'}</Empty> : byDay.map((d) => { const l = shown.filter((x) => ymd(x.start) === d), n = dayDiff(l[0].start, now()); return <section key={d}><div class="sec"><h2>{n < 2 ? cap(relDay(l[0].start)) : cap(dLong(l[0].start))}</h2></div><div class="rows">{l.map((x) => <button type="button" class="rw spo-w" key={x.id} onClick={() => setSee(x)}><span class="spo-t"><b>{hm(x.start)}</b><small>{long(x)}</small></span><span class="m"><b>{x.name}</b><small>{[x.level, x.room, x.course ? 'lessenreeks' : ''].filter(Boolean).join(' · ')}</small></span><span class="e"><Places x={x} /></span></button>)}</div></section>; })}
      </div>
      {see ? <Session x={see} fav={favs.includes(see.name)} star={() => star(see.name)} onClose={() => setSee(null)} /> : null}
    </div>
  );
}
function Field({ f, day }) {
  const { data, err, reload } = useData(`~sport:${f.tag}:${day}`, () => api.sport.hoursOf(f.tag, day), 5 * 6e4), l = (data || []).filter((x) => x.end > now()), one = l[0];
  return (
    <section class="box spo-fd"><h3>{f.name}</h3><p class="sub small">{one ? [long(one), one.price ? `${eur(one.price)} voor studenten en personeel` : ''].filter(Boolean).join(' · ') : ' '}</p>
      {err ? <div class="sub small"><p>{why(err)}</p><Fix err={err} reload={reload} small /></div> : !data ? <Skel n={1} h={76} /> : !l.length ? <p class="sub">Geen uren op deze dag.</p> : <div class="spo-hs">{l.map((x) => (x.n ? <a key={x.start} href={rentUrl(f.tag)} target="_blank" rel="noopener" title={`${plural(x.n, 'veld', 'velden')} vrij. Huren doe je op de site van KU Leuven Sport.`}><b>{hm(x.start)}</b><small>{x.n} vrij</small></a> : <span key={x.start} title="Bezet"><b>{hm(x.start)}</b><small>bezet</small></span>))}</div>}
    </section>
  );
}
function Fields() {
  const { data, err, reload } = useData('sport:velden', () => api.sport.fields(), 7 * 864e5), [day, setDay] = useState(ymd(now()));
  if (err) return <Oops icon={I.Dumbbell} title="De velden laden niet" err={err} reload={reload} />;
  return <div class="spo-r2 scroll"><div class="svc-bar"><div class="chips">{Array.from({ length: 14 }, (_, i) => addDays(sod(now()), i)).map((t) => <Chip key={t} on={ymd(t) === day} onClick={() => setDay(ymd(t))}>{dayName(t)}</Chip>)}</div></div>{!data ? <Skel n={4} h={120} /> : !data.length ? <Empty icon={I.Dumbbell} title="Geen velden gevonden" /> : <div class="spo-fs">{data.map((f) => <Field key={f.tag + day} f={f} day={day} />)}</div>}<p class="sub small spo-h">Klik op een vrij uur om het te huren. Kiezen en betalen doe je op de site van KU Leuven Sport.</p></div>;
}
export function Sport({ tab }) {
  useTick(6e4);
  return <div class="kp"><header class="kp-top"><h1>Sport</h1><Seg label="Wat zoek je?" value={tab === 'velden' ? 'v' : 's'} onChange={(v) => go(v === 'v' ? '/sport/velden' : '/sport')} items={[{ id: 's', label: 'Sessies', icon: I.Users }, { id: 'v', label: 'Velden huren', icon: I.LayoutGrid }]} /><span class="sp" /><div class="chips">{LINKS.map(([Ic, t, p]) => <Btn small kind="ghost" key={p} icon={Ic} href={SITE + p} newTab>{t}</Btn>)}</div></header>{tab === 'velden' ? <Fields /> : <Sessions />}</div>;
}
