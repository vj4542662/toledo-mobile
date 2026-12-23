/* A lecture room: where it is, how to get there, what is in it, and which of your lessons are there. */
import { useState } from 'preact/hooks';
import { Btn, I, KindIcon, Note, Skel, Tag } from '../kit.jsx';
import { Oops, Page } from '../parts.jsx';
import { useAgenda } from '../shell.jsx';
import { api, H, useData } from '../store.js';
import { cap, dLong, dayDiff, hours, now, plural, relDay, ymd } from '../util.js';
import { DayNav, FreeDay } from './rooms.jsx';

/** a room number reads as building, floor, room: HBS 02.21 */
function Sign({ r }) {
  const f = Number(r.sign.f), no = String(r.sign.r).replace(/^0+(?=\d)/, '');
  return (
    <>
      <div class="sign"><div><small>Gebouw</small><b>{r.sign.b}</b><span>{r.building}</span></div><div><small>Verdieping</small><b>{r.sign.f}</b><span>{r.floor}</span></div><div><small>Lokaal</small><b>{r.sign.r}</b><span>op die verdieping</span></div></div>
      <Note icon={I.MapPin}>Ga naar gebouw <b>{r.sign.b}</b>, {f === 0 ? <>blijf op het <b>gelijkvloers</b></> : f < 0 ? <>ga naar <b>kelder {f}</b></> : <>ga naar de <b>{f}e verdieping</b></>} en zoek lokaal <b>{no}</b>.</Note>
    </>
  );
}
function Photos({ r }) {
  const [bad, setBad] = useState([]);
  const l = (r.photos || []).filter((p) => !bad.includes(p)).slice(0, 5);
  return l.length ? <div class={'phs' + (l.length === 1 ? ' one' : '')}>{l.map((p, i) => <a href={p} target="_blank" rel="noopener" key={p}><img src={p} alt={i ? '' : 'Foto van ' + (r.name || r.code)} loading="lazy" onError={() => setBad([...bad, p])} /></a>)}</div> : null;
}
function Free({ r }) {
  const [day, setDay] = useState(ymd(now()));
  return <section><div class="sec"><h2>Is het vrij?</h2><DayNav day={day} set={setDay} /></div><FreeDay building={r.b} id={r.id} day={day} words /></section>;
}
export function Room({ id }) {
  const { data: r, loading, err, reload } = useData('room:' + id, () => api.room(id), 864e5);
  const { data: agenda } = useAgenda();
  if (loading) return <Page title="Lokaal"><Skel n={4} h={120} /></Page>;
  if (err || !r) return <Oops icon={I.DoorOpen} title="Dit lokaal laadt niet" err={err} reload={reload} />;
  const next = (agenda || []).filter((x) => x.room && x.room.id === id && x.end > now()).slice(0, 6), q = encodeURIComponent(r.address);
  return (
    <Page title={r.name || r.code} sub={[r.name ? r.code : '', r.building].filter(Boolean).join(' · ')} acts={<>{r.address ? <Btn kind="pri" icon={I.Route} href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} newTab>Route ernaartoe</Btn> : null}{r.route ? <Btn icon={I.DoorOpen} href={r.route} newTab>Route in het gebouw</Btn> : null}</>}>
      <div class="isp-g">
        <div>
          <Photos r={r} />
          {r.sign ? <section><div class="sec"><h2>Zo vind je het</h2></div><Sign r={r} /></section> : null}
          {r.b ? <Free r={r} /> : null}
          <section><div class="sec"><h2>{next.some((x) => x.kind === 'examen') ? (next.every((x) => x.kind === 'examen') ? 'Jouw examens hier' : 'Jouw lessen en examens hier') : 'Jouw volgende lessen hier'}</h2></div>{next.length ? <div class="rows">{next.map((x) => <a class="rw" key={x.id} href={H(x.pk ? '/vak/' + x.pk : '/agenda')}><KindIcon kind={x.kind === 'examen' ? 'gradebook' : 'course'} size={36} /><span class="m"><b>{x.title}</b><small>{cap(dayDiff(x.start, now()) < 7 ? relDay(x.start) : dLong(x.start))}, {hours(x)}</small></span><span class="e">{x.form}</span></a>)}</div> : <p class="sub">Je hebt hier de komende tijd geen lessen of examens.</p>}</section>
        </div>
        <aside>
          <section class="box"><h3>Waar is het?</h3>
            <ul class="fl">{r.address ? <li><I.MapPin size={18} /><span>{r.address}<small>{r.building}</small></span></li> : null}{r.floor ? <li><I.Layers size={18} /><span>{r.floor}</span></li> : null}{r.seats ? <li><I.Armchair size={18} /><span>{plural(r.seats, 'plaats', 'plaatsen')}{r.examSeats ? <small>{r.examSeats} tijdens een examen</small> : null}</span></li> : null}{r.access ? <li><I.Accessibility size={18} /><span>{r.access}</span></li> : null}</ul>
            <div class="chips">{(r.plans || []).map((p, i) => <Btn small icon={I.Map} href={p} newTab key={p}>{r.plans.length > 1 ? `Plattegrond ${i + 1}` : 'Plattegrond'}</Btn>)}{r.map ? <Btn small icon={I.MapPin} href={r.map} newTab>KU Leuven-kaart</Btn> : null}<Btn small icon={I.Search} href={H('/loket/zr_1015')}>Ander lokaal zoeken</Btn>{r.b ? <Btn small icon={I.Wrench} href={H('/loket/zr_1005/' + id)}>Iets stuk? Meld het</Btn> : null}</div>
          </section>
          {(r.kit || []).length ? <section class="box"><h3>Wat is er?</h3>{r.kit.map((g) => <div class="kitg" key={g.t}><small>{g.t}</small><div class="chips">{g.l.map((k) => <Tag key={k}>{k}</Tag>)}</div></div>)}</section> : null}
        </aside>
      </div>
    </Page>
  );
}
