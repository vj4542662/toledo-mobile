/* Tab Groepen, and all groups of all courses on one page. */
import { useState } from 'preact/hooks';
import { Avatar, Btn, Dot, Empty, I, Note, Skel, Tag } from '../kit.jsx';
import { Sure } from '../apply.jsx';
import { Html, Missing, Oops, Page, mailto } from '../parts.jsx';
import { useAll } from '../shell.jsx';
import { api, go, H, mutate, set, toast, useData } from '../store.js';
import { cx, dLong, plural, say } from '../util.js';

/** choosing a group, changing to another one, or leaving. The list is asked again afterwards, so what you see is what Toledo has */
const after = (pk) => api.groups(pk).then((l) => { mutate('grp:' + pk, l); mutate('grp', (a) => a && a.map((x) => (x.pk === pk ? { ...x, l } : x))); }, () => {});
function Choose({ g, from, pk, onClose }) {
  const run = async () => { await api.joinGroup(pk, g, from); await after(pk); toast(`Je zit in ${g.title}`); }, till = g.until ? ` tot en met ${dLong(g.until)}` : '';
  return <Sure title={from ? `Wisselen naar ${g.title}?` : `${g.title} kiezen?`} button={from ? 'Wisselen' : 'Kiezen'} run={run} onClose={onClose}><p>{from ? `Je verlaat dan ${from.title}. Is je plaats daar ondertussen ingenomen, dan kan je niet terug.` : g.swap ? `Je kan daarna nog van groep wisselen${till}.` : 'Daarna kan je zelf niet meer van groep wisselen. Dat kan dan alleen de docent.'}</p></Sure>;
}
const Leave = ({ g, pk, onClose }) => <Sure title={`${g.title} verlaten?`} button="Verlaten" run={async () => { await api.leaveGroup(pk, g); await after(pk); toast(`Je zit niet meer in ${g.title}`); }} onClose={onClose}><p>Je plaats komt meteen vrij voor iemand anders.{g.until ? ` Een nieuwe groep kiezen kan tot en met ${dLong(g.until)}.` : ''}</p></Sure>;

function Card({ g, c, pk, named, from }) {
  const [ask, setAsk] = useState(''), here = !!api.joinGroup;
  const full = g.max && g.n >= g.max, mates = g.members.filter((m) => !m.me), others = mates.filter((m) => m.email), to = api.joinUrl ? api.joinUrl(pk) : undefined;
  return (
    <div class={cx('grp', g.mine && 'mine')}>
      {named ? <a class="grp-c" href={H(`/vak/${pk}/groepen`)}><Dot c={c.color} />{c.title}</a> : null}
      <div class="grp-h"><div class="m"><b>{g.title}</b><small>{named && g.set ? g.set + ' · ' : ''}{g.max ? `${g.n} van ${g.max} plaatsen bezet` : plural(g.n || g.members.length, 'lid', 'leden')}</small></div>{g.mine ? <Tag tone="green" icon={I.Check}>Jouw groep</Tag> : full ? <Tag>Volzet</Tag> : null}</div>
      {g.text ? <Html html={g.text} class="sm" /> : null}
      {g.members.length ? <ul class="mem">{g.members.slice(0, 8).map((m) => <li key={m.name}><Avatar name={m.name} size={30} me={m.me} color={m.me ? 0 : c.color} /><span>{m.me ? 'Jij' : m.name}</span></li>)}{g.members.length > 8 ? <li class="sub">en {g.members.length - 8} anderen</li> : null}</ul> : <p class="sub small">{g.n ? 'Wie erin zit, zie je pas als je lid bent.' : 'Nog niemand zit in deze groep.'}</p>}
      <div class="grp-f">
        {g.mine ? <>{others.length ? <Btn small icon={I.Mail} href={mailto(others, `${c.title}: ${g.title}`)} newTab>Mail de groep</Btn> : null}<Btn small icon={I.MessageCircle} onClick={() => { set({ mto: { pk, l: mates.filter((m) => m.name) } }); go(`/vak/${pk}/berichten`); }}>Bericht</Btn><Btn small icon={I.Armchair} href={H('/studieplek/groep')} onClick={() => set({ kmates: others.map((m) => ({ name: m.name, email: m.email })) })}>Groepslokaal</Btn>{!g.canLeave ? null : here ? <Btn small kind="ghost" onClick={() => setAsk('leave')}>Verlaten</Btn> : <Btn small kind="ghost" href={to} newTab>Wisselen of verlaten</Btn>}</>
          : full || !(g.canJoin || (here && from && g.canSwap)) ? null : here ? <Btn small kind={from ? 'soft' : 'pri'} icon={I.UserPlus} onClick={() => setAsk('join')}>{from ? 'Hierheen wisselen' : 'Kiezen'}</Btn> : <Btn small kind="pri" icon={I.UserPlus} href={to} newTab>Kiezen op Toledo</Btn>}
      </div>
      {ask === 'join' ? <Choose g={g} from={from} pk={pk} onClose={() => setAsk('')} /> : ask === 'leave' ? <Leave g={g} pk={pk} onClose={() => setAsk('')} /> : null}
    </div>
  );
}
const order = (a, b) => a.title.localeCompare(b.title, 'nl', { numeric: true });
/** groups made for one purpose. Once you have yours, the others are only there for who wants to look. */
function GroupSet({ s, l, c, pk }) {
  const [all, setAll] = useState(false), mine = l.filter((g) => g.mine), rest = l.filter((g) => !g.mine).sort(order), join = rest.find((g) => g.canJoin), more = mine.length && rest.length, from = mine.find((g) => g.canLeave);
  return (
    <section>
      <div class="sec"><h2>{s || 'Groepen'}</h2>{more ? <button type="button" class="more" onClick={() => setAll(!all)}>{all ? 'Alleen mijn groep' : rest.length === 1 ? 'Ook de andere groep tonen' : `Ook de ${rest.length} andere groepen tonen`}</button> : null}</div>
      {!mine.length && join ? <Note icon={I.UserPlus}>Je kiest zelf een groep{join.until ? <>, <b>tot en met {dLong(join.until)}</b></> : ''}.{api.joinGroup ? '' : ' Kiezen doe je in het scherm van Toledo zelf, dat opent in een nieuw tabblad.'}</Note> : null}
      <div class="grps">{[...mine, ...(more && !all ? [] : rest)].map((g) => <Card g={g} c={c} pk={pk} from={from} key={g.id} />)}</div>
    </section>
  );
}
const setsOf = (l) => [...new Set(l.map((g) => g.set))].map((s) => ({ s, l: l.filter((g) => g.set === s) }));
export function Groups({ c, pk }) {
  const { data, loading, err, reload } = useData('grp:' + pk, () => api.groups(pk), 2 * 6e4);
  if (loading) return <div class="tabp"><Skel n={3} h={150} /></div>;
  if (err) return <Oops title="De groepen laden niet" err={err} reload={reload} />;
  if (!(data || []).length) return <Empty icon={I.Users} title={say(c, 'Nog geen groepen in dit vak')}>{say(c, 'Als de docent groepen maakt, zie je hier de jouwe, of kies je er zelf een.')}</Empty>;
  return <div class="scroll tabp"><div class="in flat">{setsOf(data).map((x) => <GroupSet {...x} c={c} pk={pk} key={x.s} />)}</div></div>;
}
/** the groups of all your open courses and communities: [{pk, l, c}] */
export function useAllGroups() {
  const { data, open, err, reload, miss } = useAll('grp', async (pk) => { const l = await api.groups(pk); mutate('grp:' + pk, l); return [{ pk, l }]; }, 5 * 6e4, ['vak', 'community']);
  return { err, reload, miss, data: data && data.map((x) => ({ ...x, c: open.find((k) => k.pk === x.pk) })).filter((x) => x.l.length && x.c) };
}
export function AllGroups() {
  const { data, err, reload, miss } = useAllGroups(), list = data || [];
  const mine = list.flatMap((x) => x.l.filter((g) => g.mine).map((g) => ({ g, c: x.c })));
  // a choice that is still open: groups you can join while you have none of them yet
  const todo = list.flatMap((x) => setsOf(x.l).filter((y) => !y.l.some((g) => g.mine) && y.l.some((g) => g.canJoin)).map((y) => ({ s: y.s, c: x.c, until: y.l.find((g) => g.canJoin).until })));
  return (
    <Page title="Groepswerken" sub="Jouw groepen uit al je vakken en communities, met wie erin zit">
      <Missing what="De groepen" miss={miss} reload={reload} />
      {todo.map((x) => <Note key={x.c.pk + x.s} icon={I.UserPlus} action={<Btn small kind="pri" href={H(`/vak/${x.c.pk}/groepen`)}>Groep kiezen</Btn>}><b>Kies nog een groep voor {x.s || x.c.title}.</b> {x.c.title}{x.until ? `, tot en met ${dLong(x.until)}` : ''}.</Note>)}
      {err ? <Oops icon={I.Users} title="Je groepen laden niet" err={err} reload={reload} /> : !data ? <Skel n={3} h={150} /> : mine.length ? <div class="grps">{mine.map(({ g, c }) => <Card g={g} c={c} pk={c.pk} named key={g.id} />)}</div> : <Empty icon={I.Users} title="Je zit nog in geen enkele groep">Zodra een docent je in een groep zet, of je er zelf een kiest, staat die hier.</Empty>}
    </Page>
  );
}
