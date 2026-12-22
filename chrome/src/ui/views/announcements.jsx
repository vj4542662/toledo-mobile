/* Tab Aankondigingen: titles on the left, the message on the right. */
import { useEffect, useState } from 'preact/hooks';
import { Avatar, Btn, Empty, Find, I, Skel, Tag } from '../kit.jsx';
import { Html, Oops, Split, mailto, useNarrow } from '../parts.jsx';
import { plain } from '../clean.js';
import { api, H, mutate, useData } from '../store.js';
import { ago, cap, cx, dLong, hm, matches, say } from '../util.js';

export function readAnn(pk, a) {
  if (!a || a.read) return;
  mutate('ann:' + pk, (l) => (l || []).map((x) => (x.id === a.id ? { ...x, read: true } : x)));
  mutate('updates', (l) => (l || []).map((x) => (x.pk === pk && x.aid === a.id ? { ...x, read: true } : x)));
  if (api.readAnnouncement) api.readAnnouncement(pk, a.id).catch(() => {});
}
export function AnnBody({ a, c, more }) {
  // the one who wrote it, or else the first teacher; only with an address there is something to send to
  const to = ((c && c.staff) || []).filter((s) => s.email).sort((x, y) => (y.name === a.author ? 1 : 0) - (x.name === a.author ? 1 : 0))[0];
  return (
    <article class="rd">
      <h2 class="rd-t">{a.title}</h2>
      <div class="by"><Avatar name={a.author} size={40} color={c ? c.color : 0} /><span class="m"><b>{a.author || (c && c.title)}</b><small>{cap(dLong(a.date))} om {hm(a.date)}</small></span></div>
      <Html html={a.body} at={c ? { pk: c.pk } : undefined} />
      {to || more ? <div class="go">{to ? <Btn icon={I.Mail} href={mailto([to], 'Re: ' + a.title)} newTab>{to.name === a.author ? 'Antwoorden per mail' : 'Mail ' + to.name}</Btn> : null}{more}</div> : null}
    </article>
  );
}
export function Announcements({ c, pk, id }) {
  const { data, loading, err, reload } = useData('ann:' + pk, () => api.announcements(pk), 6e4);
  const [q, setQ] = useState('');
  const list = (data || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.date - a.date);
  const cur = list.find((a) => a.id === id) || list.find((a) => !a.read) || list.find((a) => !a.pinned) || list[0];
  const nar = useNarrow();
  useEffect(() => { if (cur && !cur.read && !(nar && !id)) { const t = setTimeout(() => readAnn(pk, cur), 900); return () => clearTimeout(t); } return undefined; }, [cur && cur.id, id, nar]);
  if (loading) return <div class="tabp"><Skel n={6} /></div>;
  if (err) return <Oops title="De aankondigingen laden niet" err={err} reload={reload} />;
  if (!list.length) return <Empty icon={I.Megaphone} title="Nog geen aankondigingen">{say(c, 'Berichten van de docent aan iedereen in het vak komen hier.')}</Empty>;
  return (
    <Split id="annw" sel={!!id} back={[H(`/vak/${pk}/aankondigingen`), 'Alle aankondigingen']} list={(
      <>
        {list.length > 6 ? <div class="ol-h"><Find value={q} onInput={setQ} placeholder="Zoek in de aankondigingen" /></div> : null}
        <div class="scroll ml">{list.filter((a) => matches(a.title + ' ' + plain(a.body), q)).map((a) => (
          <a key={a.id} class={cx('mr', a === cur && 'on', !a.read && 'un')} href={H(`/vak/${pk}/aankondigingen/${a.id}`)}>
            <span class="mr-h"><b>{a.title}</b><small>{ago(a.date)}</small></span><p>{plain(a.body)}</p>
            {a.pinned ? <Tag>Vastgezet</Tag> : null}
          </a>
        ))}</div>
      </>
    )}><div class="scroll rd-s" key={cur.id}><AnnBody a={cur} c={c} /></div></Split>
  );
}
