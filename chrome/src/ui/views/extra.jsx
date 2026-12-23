/* The smaller parts of a course: who is in it, online lessons, attendance, and tools a teacher linked. */
import { useState } from 'preact/hooks';
import { Avatar, Btn, Chip, Empty, Find, I, Note, Skel, Tag } from '../kit.jsx';
import { Oops, ToolCard, mailto } from '../parts.jsx';
import { api, useData } from '../store.js';
import { Ects } from './ects.jsx';
import { cap, dLong, hm, matches, now, plural, say } from '../util.js';

/** loading, failed or empty; otherwise the list */
const When = ({ r, empty, icon, title, children }) => (r.loading ? <Skel n={5} h={56} /> : r.err ? <Oops title={title} err={r.err} reload={r.reload} /> : !(r.data || []).length ? <Empty icon={icon} title={empty[0]}>{empty[1]}</Empty> : children(r.data));

const Person = ({ p, c }) => {
  const body = <><Avatar name={p.name} size={38} me={p.me} color={p.me ? 0 : p.staff ? c.color : 13} /><span class="m"><b>{p.name}{p.me ? ' (jij)' : ''}</b><small>{say(c, p.role || (c.kind === 'community' ? 'Lid' : 'Student'))}</small></span>{p.email ? <I.Mail size={17} /> : null}</>;
  return p.email ? <a class="pp" href={mailto([p], p.staff ? c.title : '')} target="_blank" rel="noopener" title={'Mail ' + p.name}>{body}</a> : <div class="pp">{body}</div>;
};
function People({ c }) {
  const r = useData('ppl:' + c.pk, () => api.people(c.pk), 6e5), [q, setQ] = useState(''), [k, setK] = useState('');
  return (
    <When r={r} title="De deelnemers laden niet" icon={I.Users} empty={['Geen deelnemers te zien', say(c, 'De docent toont niet wie er in dit vak zit.')]}>{(l) => {
      const st = l.filter((p) => p.staff), stu = l.filter((p) => !p.staff), them = c.kind === 'community' ? 'Leden' : 'Studenten', show = (x) => x.filter((p) => matches(p.name, q));
      return <>
        <div class="bar"><div style={{ width: 280 }}><Find value={q} onInput={setQ} placeholder="Zoek een naam" /></div>{st.length && stu.length ? <div class="chips"><Chip on={!k} onClick={() => setK('')}>Iedereen</Chip><Chip on={k === 'l'} onClick={() => setK('l')} n={st.length}>{say(c, 'Lesgevers')}</Chip><Chip on={k === 's'} onClick={() => setK('s')} n={stu.length}>{them}</Chip></div> : null}</div>
        {[[say(c, 'Lesgevers'), 'l', st], [them, 's', stu]].filter(([, id, x]) => (!k || k === id) && show(x).length).map(([t, id, x]) => <section key={id}><div class="sec"><h2>{t}</h2></div><div class="ppl">{show(x).map((p) => <Person p={p} c={c} key={p.id || p.name} />)}</div></section>)}
        {show(l).length ? null : <p class="sub">{say(c, 'Niemand met die naam in dit vak.')}</p>}
      </>;
    }}</When>
  );
}

function Online({ c }) {
  const r = useData('col:' + c.pk, () => api.sessions(c.pk), 2 * 6e4), t = now();
  const go = <div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.toolUrl ? api.toolUrl(c.pk, 'collaborate') : undefined} newTab>Openen in Toledo</Btn><span class="sub small">Deelnemen doe je in het scherm van Toledo zelf. Kies daar links in de lijst Class Collaborate en neem deel aan de sessie.</span></div>;
  return (
    <When r={r} title="De online lessen laden niet" icon={I.Video} empty={['Geen online lessen gepland', say(c, 'Als de docent een online les of vergadering plant, zie je ze hier.')]}>{(l) => {
      const room = l.filter((s) => s.room), up = l.filter((s) => !s.room && (!s.end || s.end > t)).sort((a, b) => a.start - b.start), past = l.filter((s) => !s.room && s.end && s.end <= t).sort((a, b) => b.start - a.start);
      const Row = ({ s, sub }) => <div class="rw" key={s.id}><span class="ki" style={{ '--k': '#8659cc', width: 38, height: 38 }}><I.Video size={20} /></span><span class="m"><b>{s.name}</b><small>{sub || `${cap(dLong(s.start))}, ${hm(s.start)}${s.end ? ' tot ' + hm(s.end) : ''}`}</small></span><span class="e">{s.start <= t && (!s.end || s.end > t) && !s.room ? <Tag tone="green">Nu bezig</Tag> : null}</span></div>;
      return <>
        {up.length ? <section><div class="sec"><h2>Gepland</h2></div><div class="rows">{up.map((s) => <Row s={s} />)}</div></section> : null}
        {room.length ? <section><div class="sec"><h2>Vaste ruimte</h2></div><div class="rows">{room.map((s) => <Row s={s} sub={say(c, 'Een online lokaal dat altijd bestaat. De docent beslist wanneer het open is.')} />)}</div></section> : null}
        {go}
        {past.length ? <section><div class="sec"><h2>Voorbij</h2></div><div class="rows dim">{past.slice(0, 20).map((s) => <Row s={s} />)}</div></section> : null}
      </>;
    }}</When>
  );
}

const PRES = { Aanwezig: 'green', 'Te laat': 'orange', Afwezig: 'red' };
function Presence({ c }) {
  const r = useData('att:' + c.pk, () => api.attendance(c.pk), 10 * 6e4);
  return (
    <When r={r} title="De aanwezigheden laden niet" icon={I.ListChecks} empty={['Geen aanwezigheden', say(c, 'De docent houdt in dit vak niet op Toledo bij wie er aanwezig was.')]}>{(l) => {
      const did = l.filter((x) => x.status), n = did.filter((x) => x.status === 'Aanwezig' || x.status === 'Te laat').length;
      return <>
        {did.length ? <Note icon={I.CircleCheck}><b>{n} van {plural(did.length, 'les', 'lessen')}</b> {say(c, 'waarvoor de docent iets noteerde, was je aanwezig.')}</Note> : null}
        <div class="rows" style={{ marginTop: 14 }}>{l.map((x) => <div class="rw" key={x.id}><span class="m"><b>{x.title}</b><small>{x.date ? `${cap(dLong(x.date))}, ${hm(x.date)}` : 'Geen datum'}</small></span><span class="e">{x.status ? <Tag tone={PRES[x.status]}>{x.status}</Tag> : 'Niet genoteerd'}</span></div>)}</div>
      </>;
    }}</When>
  );
}

function Tools({ c }) {
  const r = useData('lti:' + c.pk, () => api.tools(c.pk), 30 * 6e4);
  return <When r={r} title="De tools laden niet" icon={I.Puzzle} empty={[say(c, 'Geen extra tools in dit vak'), say(c, 'De docent koppelde hier geen digitale boeken of oefenplatformen.')]}>{(l) => <div class="fcs" style={{ marginTop: 0 }}>{l.map((x) => <ToolCard key={x.id} t={x.name} s={x.text || 'Opent in een nieuw tabblad'} url={x.url} />)}</div>}</When>;
}

export const EXTRA = {
  ects: ['ECTS-fiche', 'Wat je leert, hoe de lessen verlopen en hoe het examen is.', Ects],
  deelnemers: ['Deelnemers', 'Wie dit vak geeft en wie het volgt. Klik op iemand om een mail te sturen.', People],
  collaborate: ['Class Collaborate', 'De online lessen en vergaderingen van dit vak.', Online],
  aanwezigheid: ['Aanwezigheden', 'Hoe vaak je aanwezig was, als de docent dat op Toledo bijhoudt.', Presence],
  tools: ['Boeken en tools', 'Digitale boeken en oefenplatformen die de docent aan dit vak koppelde.', Tools],
};
