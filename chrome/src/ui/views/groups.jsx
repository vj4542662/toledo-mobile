/* Tab Groepen, and all groups of all courses on one page. */
import { useMemo, useState } from 'preact/hooks';
import { Avatar, Btn, Dot, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { Page, mailto } from '../parts.jsx';
import { useCourses } from '../shell.jsx';
import { api, go, H, mutate, toast, useData } from '../store.js';
import { cx, dLong, plural } from '../util.js';

function Card({ g, c, pk }) {
  const [ask, setAsk] = useState(null), [busy, setBusy] = useState(false);
  const full = g.max && g.n >= g.max, others = g.members.filter((m) => !m.me);
  const run = async (join) => {
    setBusy(true);
    try { await api.join(pk, g, join); mutate('grp:' + pk, (l) => (l || []).map((x) => (x.id === g.id ? { ...x, mine: join, n: x.n + (join ? 1 : -1) } : join && x.set === g.set ? { ...x, canJoin: false } : x))); toast(join ? `Je zit nu in ${g.title}` : `Je bent uit ${g.title}`); setAsk(null); } catch (e) { toast((e && e.nl) || 'Dat is niet gelukt. Probeer het nog eens.'); }
    setBusy(false);
  };
  return (
    <div class={cx('grp', g.mine && 'mine')}>
      <div class="grp-h"><div class="m"><b>{g.title}</b><small>{g.max ? `${g.n} van ${g.max} plaatsen` : plural(g.n || g.members.length, 'lid', 'leden')}</small></div>{g.mine ? <Tag tone="green" icon={I.Check}>Jouw groep</Tag> : full ? <Tag>Volzet</Tag> : null}</div>
      {g.members.length ? <ul class="mem">{g.members.slice(0, 8).map((m) => <li key={m.name}><Avatar name={m.name} size={30} me={m.me} color={m.me ? 0 : c.color} /><span>{m.me ? 'Jij' : m.name}</span></li>)}{g.members.length > 8 ? <li class="sub">en {g.members.length - 8} anderen</li> : null}</ul> : <p class="sub small">Wie erin zit, zie je pas als je lid bent.</p>}
      <div class="grp-f">
        {g.mine ? <><Btn small icon={I.Mail} href={mailto(others, `${c.title}: ${g.title}`)} newTab>Mail de groep</Btn><Btn small icon={I.MessageCircle} onClick={() => go(`/vak/${pk}/berichten`)}>Bericht</Btn><Btn small icon={I.Armchair} href="https://kurt3.ghum.kuleuven.be/" newTab>Groepslokaal</Btn>{g.canLeave ? <Btn small kind="ghost" onClick={() => setAsk('leave')}>Verlaten</Btn> : null}</>
          : g.canJoin && !full ? <Btn small kind="pri" icon={I.UserPlus} onClick={() => setAsk('join')}>Kies deze groep</Btn> : null}
      </div>
      {ask ? <Modal title={ask === 'join' ? `${g.title} kiezen?` : `${g.title} verlaten?`} width={440} onClose={() => setAsk(null)} foot={<><Btn kind="ghost" onClick={() => setAsk(null)}>Annuleren</Btn><Btn kind="pri" busy={busy} onClick={() => run(ask === 'join')}>{ask === 'join' ? 'Ja, zet me in deze groep' : 'Verlaten'}</Btn></>}><p>{ask === 'join' ? `Je komt meteen in ${g.title} van ${c.title}. ${g.until ? `Wisselen kan tot en met ${dLong(g.until)}, als de docent dat toelaat.` : ''}` : 'Je plaats komt vrij voor iemand anders.'}</p></Modal> : null}
    </div>
  );
}
function Sets({ list, c, pk }) {
  const sets = [...new Set(list.map((g) => g.set))];
  return sets.map((s) => {
    const l = list.filter((g) => g.set === s).sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0)), mine = l.some((g) => g.mine), join = l.find((g) => g.canJoin);
    return <section key={s}><div class="sec"><h2>{s || 'Groepen'}</h2></div>{!mine && join ? <Note icon={I.UserPlus}>Je kiest hier zelf een groep{join.until ? <>, <b>tot en met {dLong(join.until)}</b></> : ''}.</Note> : null}<div class="grps">{l.map((g) => <Card g={g} c={c} pk={pk} key={g.id} />)}</div></section>;
  });
}
export function Groups({ c, pk }) {
  const { data, loading, err, reload } = useData('grp:' + pk, () => api.groups(pk), 2 * 6e4);
  if (loading) return <div class="tabp"><Skel n={3} h={150} /></div>;
  if (err) return <Empty icon={I.TriangleAlert} title="De groepen laden niet" action={<Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>} />;
  if (!(data || []).length) return <Empty icon={I.Users} title="Nog geen groepen in dit vak">Als de docent groepen maakt, zie je hier de jouwe, of kies je er zelf een.</Empty>;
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
