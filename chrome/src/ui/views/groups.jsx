/* Tab Groepen, and all groups of all courses on one page. */
import { useMemo } from 'preact/hooks';
import { Avatar, Btn, Dot, Empty, I, Note, Skel, Tag } from '../kit.jsx';
import { Html, Oops, Page, mailto } from '../parts.jsx';
import { useCourses } from '../shell.jsx';
import { api, go, H, mutate, useData } from '../store.js';
import { cx, dLong, plural, say } from '../util.js';

function Card({ g, c, pk }) {
  const full = g.max && g.n >= g.max, others = g.members.filter((m) => !m.me && m.email), to = api.joinUrl ? api.joinUrl(pk) : undefined;
  return (
    <div class={cx('grp', g.mine && 'mine')}>
      <div class="grp-h"><div class="m"><b>{g.title}</b><small>{g.max ? `${g.n} van ${g.max} plaatsen` : plural(g.n || g.members.length, 'lid', 'leden')}</small></div>{g.mine ? <Tag tone="green" icon={I.Check}>Jouw groep</Tag> : full ? <Tag>Volzet</Tag> : null}</div>
      {g.text ? <Html html={g.text} class="sm" /> : null}
      {g.members.length ? <ul class="mem">{g.members.slice(0, 8).map((m) => <li key={m.name}><Avatar name={m.name} size={30} me={m.me} color={m.me ? 0 : c.color} /><span>{m.me ? 'Jij' : m.name}</span></li>)}{g.members.length > 8 ? <li class="sub">en {g.members.length - 8} anderen</li> : null}</ul> : <p class="sub small">{g.n ? 'Wie erin zit, zie je pas als je lid bent.' : 'Nog niemand zit in deze groep.'}</p>}
      <div class="grp-f">
        {g.mine ? <>{others.length ? <Btn small icon={I.Mail} href={mailto(others, `${c.title}: ${g.title}`)} newTab>Mail de groep</Btn> : null}<Btn small icon={I.MessageCircle} onClick={() => go(`/vak/${pk}/berichten`)}>Bericht</Btn><Btn small icon={I.Armchair} href="https://kurt3.ghum.kuleuven.be/" newTab>Groepslokaal</Btn>{g.canLeave ? <Btn small kind="ghost" href={to} newTab>Wisselen of verlaten</Btn> : null}</>
          : g.canJoin && !full ? <Btn small kind="pri" icon={I.UserPlus} href={to} newTab>Kiezen op Toledo</Btn> : null}
      </div>
    </div>
  );
}
function Sets({ list, c, pk }) {
  const sets = [...new Set(list.map((g) => g.set))];
  return sets.map((s) => {
    const l = list.filter((g) => g.set === s).sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0)), mine = l.some((g) => g.mine), join = l.find((g) => g.canJoin);
    return <section key={s}><div class="sec"><h2>{s || 'Groepen'}</h2></div>{!mine && join ? <Note icon={I.UserPlus}>Je kiest zelf een groep{join.until ? <>, <b>tot en met {dLong(join.until)}</b></> : ''}. Kiezen doe je in het scherm van Toledo zelf, dat opent in een nieuw tabblad.</Note> : null}<div class="grps">{l.map((g) => <Card g={g} c={c} pk={pk} key={g.id} />)}</div></section>;
  });
}
export function Groups({ c, pk }) {
  const { data, loading, err, reload } = useData('grp:' + pk, () => api.groups(pk), 2 * 6e4);
  if (loading) return <div class="tabp"><Skel n={3} h={150} /></div>;
  if (err) return <Oops title="De groepen laden niet" err={err} reload={reload} />;
  if (!(data || []).length) return <Empty icon={I.Users} title={say(c, 'Nog geen groepen in dit vak')}>{say(c, 'Als de docent groepen maakt, zie je hier de jouwe, of kies je er zelf een.')}</Empty>;
  return <div class="scroll tabp"><div class="in flat"><Sets list={data} c={c} pk={pk} /></div></div>;
}
export function AllGroups() {
  const { data: courses } = useCourses();
  const open = useMemo(() => (courses || []).filter((c) => c.open && c.kind === 'vak'), [courses]);
  const { data } = useData(open.length ? 'grp' : null, async () => (await Promise.all(open.map((c) => api.groups(c.pk).then((l) => { mutate('grp:' + c.pk, l); return { pk: c.pk, l }; }, () => ({ pk: c.pk, l: [] }))))), 5 * 6e4);
  const list = (data || []).filter((x) => x.l.length);
  return (
    <Page title="Groepswerken" sub="Je groepen uit al je vakken, met wie erin zit">
      {!data ? <Skel n={3} h={150} /> : !list.length ? <Empty icon={I.Users} title="Je zit nog in geen enkele groep" /> : list.map((x) => { const c = open.find((k) => k.pk === x.pk); return <div key={x.pk} class="gset"><h2 class="wd big"><Dot c={c.color} /><a href={H(`/vak/${c.pk}/groepen`)}>{c.title}</a></h2><Sets list={x.l} c={c} pk={x.pk} /></div>; })}
    </Page>
  );
}
