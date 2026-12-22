/* Updates: everything new from all courses, by day, with the message itself next to it. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Btn, Chip, Empty, Find, I, KindIcon, Skel } from '../kit.jsx';
import { Html, Oops, Split, isNew, readAll, readUpdate, upKind } from '../parts.jsx';
import { useCourses, useUpdates } from '../shell.jsx';
import { api, H, useData } from '../store.js';
import { DAY, ago, cap, cx, dLong, hm, matches, plural, relDay, sod } from '../util.js';
import { AnnBody } from './announcements.jsx';

const F = [['', 'Alles'], ['announcement', 'Aankondigingen'], ['content', 'Inhoud'], ['gradebook', 'Cijfers'], ['advalvas', 'Ad Valvas']];
/** a message of KU Leuven itself: Toledo only gives the title, the text comes from Ad Valvas */
function Valvas({ u }) {
  const { data: v, loading, err, reload } = useData(u.vid && api.valvas ? 'valvas:' + u.vid : null, () => api.valvas(u.vid), 30 * DAY);
  if (loading) return <Skel n={5} h={18} />;
  if (err) return <Oops title="De tekst laadt niet" err={err} reload={reload} icon={I.Newspaper} />;
  const t = u.text || (v && v.text);
  return <>{v && v.from ? <p class="sub" style={{ margin: '-10px 0 18px' }}>Van {v.from}</p> : null}{t ? <Html html={t} /> : null}</>;
}
function Detail({ u }) {
  const { data: courses } = useCourses();
  const c = (courses || []).find((x) => x.pk === u.pk);
  const isAnn = u.kind === 'announcement' && u.pk;
  const { data: anns, loading } = useData(isAnn ? 'ann:' + u.pk : null, () => api.announcements(u.pk), 6e4);
  const a = isAnn && (anns || []).find((x) => x.id === u.aid || x.title === u.title);
  if (isAnn && loading) return <div class="rd"><Skel n={4} /></div>;
  if (a) return <AnnBody a={a} c={c} more={<Btn kind="ghost" href={H(`/vak/${u.pk}/aankondigingen/${a.id}`)}>Alle aankondigingen van dit vak</Btn>} />;
  const to = { content: ['Openen in het vak', `/vak/${u.pk}/inhoud${u.cid ? '/' + u.cid : ''}`], gradebook: ['Naar je cijfers', `/vak/${u.pk}/cijfers`] }[u.kind];
  return (
    <div class="rd">
      <h2 class="rd-t">{u.title}</h2>
      <div class="by"><KindIcon kind={u.kind} size={40} /><span class="m"><b>{u.source}</b><small>{upKind(u.kind)} · {cap(dLong(u.date))} om {hm(u.date)}</small></span></div>
      {u.kind === 'advalvas' ? <Valvas u={u} /> : null}
      <div class="go">{to && u.pk ? <Btn kind="pri" href={H(to[1])}>{to[0]}</Btn> : null}{u.link ? <Btn icon={I.ExternalLink} href={u.link} newTab>{u.kind === 'advalvas' ? 'Openen op Ad Valvas' : 'Openen op Toledo'}</Btn> : null}</div>
    </div>
  );
}
export function Updates({ id }) {
  const { data, loading, err, reload } = useUpdates();
  const k0 = F.some((f) => f[0] === id) ? id : '';
  const [k, setK] = useState(k0), [q, setQ] = useState(''), [un, setUn] = useState(false);
  useEffect(() => { if (k0) setK(k0); }, [k0]);
  const list = useMemo(() => (data || []).filter((u) => (!k || u.kind === k) && (!un || !u.read) && matches(u.title + ' ' + u.source, q)).sort((a, b) => b.date - a.date), [data, k, q, un]);
  const cur = list.find((u) => u.id === id) || (data || []).find((u) => u.id === id) || list[0];
  const n = (data || []).filter(isNew).length;
  useEffect(() => { if (cur && !cur.read && cur.id === id) readUpdate(cur); }, [cur && cur.id, id]);
  let day = 0;
  return (
    <div class="crs solo">
      <header class="hd row"><div class="m"><h1>Updates</h1><p>{data ? (n ? `${plural(n, 'nieuw bericht', 'nieuwe berichten')} uit je vakken en van Ad Valvas` : 'Je bent helemaal bij') : ' '}</p></div><div class="acts"><Btn icon={I.Settings} href={H('/meldingen')}>Meldingen instellen</Btn>{n ? <Btn icon={I.CheckCheck} onClick={() => readAll(data)}>Alles gelezen</Btn> : null}</div></header>
      <div class="crs-b">
        {loading ? <div class="tabp"><Skel n={8} h={56} /></div> : err ? <Oops title="Je updates laden niet" err={err} reload={reload} /> : (
          <Split id="upw" width={420} sel={!!id && !k0} back={[H('/updates'), 'Alle updates']} list={(
            <>
              <div class="ol-h"><div class="fnd"><Find value={q} onInput={setQ} placeholder="Zoek in je updates" /><Chip on={un} onClick={() => setUn(!un)}>Ongelezen</Chip></div><div class="chips sm">{F.map(([v, l]) => <Chip key={v} on={k === v} onClick={() => setK(v)}>{l}</Chip>)}</div></div>
              <div class="scroll ml">{list.map((u) => { const d = sod(u.date), h = d !== day; day = d; return <><>{h ? <div class="ml-d">{cap(relDay(u.date))}</div> : null}</><a key={u.id} class={cx('mr av-r', u === cur && 'on', !u.read && 'un')} href={H('/updates/' + u.id)} onClick={() => readUpdate(u)}><KindIcon kind={u.kind} size={36} /><span class="mr-b"><span class="mr-h"><b>{u.title}</b><small>{ago(u.date)}</small></span><p class="one">{u.source}</p></span></a></>; })}{list.length ? null : <Empty icon={I.CheckCheck} title={un ? 'Alles is gelezen' : 'Niets gevonden'} />}</div>
            </>
          )}>{cur ? <div class="scroll rd-s" key={cur.id}><Detail u={cur} /></div> : <Empty icon={I.Bell} title="Kies een bericht" />}</Split>
        )}
      </div>
    </div>
  );
}
