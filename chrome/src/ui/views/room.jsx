/* A lecture room: where it is, how to get there, what is in it, and which of your lessons are there. */
import { Btn, Empty, I, KindIcon, Skel, Tag } from '../kit.jsx';
import { Page } from '../parts.jsx';
import { useAgenda } from '../shell.jsx';
import { api, H, useData } from '../store.js';
import { cap, dLong, dayDiff, hm, now, plural, relDay } from '../util.js';

export function Room({ id }) {
  const { data: r, loading, err, reload } = useData('room:' + id, () => api.room(id), 864e5);
  const { data: agenda } = useAgenda();
  if (loading) return <Page title="Lokaal"><Skel n={4} h={120} /></Page>;
  if (err || !r) return <Empty icon={I.DoorOpen} title="Dit lokaal laadt niet" action={<Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>} />;
  const next = (agenda || []).filter((x) => x.room && x.room.id === id && x.end > now()).slice(0, 5);
  const q = encodeURIComponent(r.lat ? `${r.lat},${r.lng}` : r.address);
  return (
    <Page title={r.name || r.code} sub={[r.name ? r.code : '', r.building].filter(Boolean).join(' · ')} acts={<><Btn kind="pri" icon={I.Route} href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} newTab>Route</Btn><Btn icon={I.DoorOpen} href={H('/loket/zr_1015')}>Bezetting</Btn></>}>
      <div class="isp-g">
        <div>
          {r.photos && r.photos.length ? <div class="phs">{r.photos.slice(0, 5).map((p, i) => <img key={i} src={p} alt={i ? '' : 'Foto van ' + (r.name || r.code)} loading="lazy" />)}</div> : api.demo ? <div class="phs one"><svg viewBox="0 0 800 330" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Tekening van een aula"><rect width="800" height="330" fill="var(--tint)" /><rect x="235" y="42" width="330" height="116" rx="10" fill="var(--card)" /><rect x="362" y="174" width="76" height="34" rx="6" fill="var(--accent)" opacity=".75" />{r.aula === false ? [0, 1, 2].map((y) => [0, 1, 2, 3].map((x) => <rect key={x + '-' + y} x={196 + x * 108} y={226 + y * 40} width="84" height="20" rx="6" fill="var(--accent)" opacity={0.3 + y * 0.14} />)) : [0, 1, 2, 3].map((k) => <path key={k} d={`M${190 - k * 48} ${238 + k * 30}Q400 ${214 + k * 32} ${610 + k * 48} ${238 + k * 30}`} fill="none" stroke="var(--accent)" stroke-width={13 + k * 2} stroke-linecap="round" opacity={0.24 + k * 0.1} />)}</svg></div> : null}
          <section><div class="sec"><h2>Je volgende lessen hier</h2></div>{next.length ? <div class="rows">{next.map((x) => <a class="rw" key={x.id} href={H('/vak/' + x.pk)}><KindIcon kind={x.kind === 'examen' ? 'gradebook' : 'course'} size={36} /><span class="m"><b>{x.title}</b><small>{cap(dayDiff(x.start, now()) < 7 ? relDay(x.start) : dLong(x.start))}, {hm(x.start)} – {hm(x.end)}</small></span><span class="e">{x.form}</span></a>)}</div> : <p class="sub">Je hebt hier de komende tijd geen lessen.</p>}</section>
        </div>
        <aside>
          <section class="box"><h3>Waar is het?</h3><ul class="fl"><li><I.MapPin size={18} /><span>{r.address}<small>{r.building}</small></span></li><li><I.Layers size={18} /><span>{r.floor}</span></li>{r.seats ? <li><I.Armchair size={18} /><span>{plural(r.seats, 'plaats', 'plaatsen')}</span></li> : null}</ul>{r.plan ? <Btn icon={I.Map} href={r.plan} newTab>Plattegrond</Btn> : null}</section>
          {(r.kit || []).length ? <section class="box"><h3>Wat is er?</h3><div class="chips">{r.kit.map((k) => <Tag key={k}>{k}</Tag>)}</div></section> : null}
        </aside>
      </div>
    </Page>
  );
}
