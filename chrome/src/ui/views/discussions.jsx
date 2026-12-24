/* Tab Discussies: topics on the left, the conversation with its replies on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { Html, Oops, Split, failed, useNarrow, why } from '../parts.jsx';
import { plain, toHtml } from '../clean.js';
import { api, go, H, mutate, toast, useData } from '../store.js';
import { useMe } from '../shell.jsx';
import { ago, cap, cx, dLong, hm, now, plural, say } from '../util.js';

/** a box to write in: grows with the text, sends with Ctrl/Cmd + Enter */
export function Compose({ placeholder, send, button = 'Plaatsen', onCancel, auto, note }) {
  const [v, set] = useState(''), [busy, setBusy] = useState(false), el = useRef(null);
  useEffect(() => { if (auto && el.current) el.current.focus(); }, []);
  const grow = (e) => { e.style.height = 'auto'; e.style.height = Math.min(260, e.scrollHeight) + 'px'; };
  const run = async () => { if (!v.trim() || busy) return; setBusy(true); try { await send(v.trim()); set(''); if (el.current) el.current.style.height = ''; } catch (e) { failed(e, 'Versturen is niet gelukt. Je tekst staat er nog.'); } setBusy(false); };
  return (
    <div class={cx('cmp', v && 'has')}>
      <textarea ref={el} rows={1} value={v} placeholder={placeholder} onInput={(e) => { set(e.currentTarget.value); grow(e.currentTarget); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } }} />
      <div class="cmp-f">{note ? <small>{note}</small> : null}{onCancel ? <Btn kind="ghost" small onClick={onCancel}>Annuleren</Btn> : null}<Btn kind="pri" small icon={I.Send} disabled={!v.trim()} busy={busy} onClick={run}>{button}</Btn></div>
    </div>
  );
}
const add = (l, pid, m) => l.map((x) => (x.id === pid ? { ...x, replies: [...x.replies, m] } : { ...x, replies: add(x.replies, pid, m) }));

function Msg({ m, d, onReply, canPost, c, at }) {
  const [open, setOpen] = useState(false);
  return (
    <div class={cx('dm', d && 'sub-m', !m.read && 'un')}>
      <Avatar name={m.name} size={d ? 32 : 38} me={m.me} color={m.me ? 0 : m.staff ? c.color : 13} />
      <div class="dm-b">
        <div class="dm-h"><b>{m.me ? 'Jij' : m.name}</b>{m.staff ? <Tag tone="blue">Lesgever</Tag> : null}<small title={`${dLong(m.date)} ${hm(m.date)}`}>{ago(m.date)}</small>{m.read ? null : <i class="new" />}</div>
        <Html html={m.html} at={at} />
        {canPost ? <button type="button" class="dm-r" onClick={() => setOpen(!open)}>Reageren</button> : null}
        {open ? <Compose auto placeholder={`Antwoord aan ${m.me ? 'jezelf' : m.name.split(' ')[0]}`} button="Antwoorden" onCancel={() => setOpen(false)} send={async (t) => { await onReply(m, t); setOpen(false); }} /> : null}
        {m.replies.length ? <div class="dm-s">{m.replies.map((r) => <Msg m={r} d={d + 1} key={r.id} onReply={onReply} canPost={canPost} c={c} at={at} />)}</div> : null}
      </div>
    </div>
  );
}
/** starting a topic yourself: a title and your question */
function Start({ pk, onClose, done }) {
  const [t, setT] = useState(''), [v, setV] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(null), ok = t.trim() && v.trim();
  const run = async () => { if (!ok || busy) return; setBusy(true); setErr(null); try { await done(await api.startTopic(pk, t.trim(), v.trim()), t.trim(), v.trim()); onClose(); } catch (e) { setErr(e); setBusy(false); } };
  return (
    <Modal title="Nieuwe discussie" onClose={() => !busy && onClose()} foot={<><Btn kind="ghost" onClick={onClose} disabled={busy}>Annuleren</Btn><Btn kind="pri" icon={I.Send} disabled={!ok} busy={busy} onClick={run}>Plaatsen</Btn></>}>
      <div class="form"><label><span>Titel</span><input value={t} maxLength={250} onInput={(e) => setT(e.currentTarget.value)} placeholder="Waar gaat het over?" /></label><label><span>Je vraag of bericht</span><textarea rows={6} value={v} onInput={(e) => setV(e.currentTarget.value)} /></label></div>
      {err ? <Note tone="bad" icon={I.TriangleAlert}><b>Je discussie staat er nog niet.</b> {why(err)}</Note> : <p class="sub small">Iedereen in het vak kan dit lezen, ook de docent.</p>}
    </Modal>
  );
}
export function Discussions({ c, pk, id }) {
  const { data, loading, err, reload } = useData('disc:' + pk, () => api.discussions(pk), 6e4);
  const { data: me } = useMe();
  const { data: may } = useData(api.canStart ? 'canst:' + pk : null, () => api.canStart(pk), 36e5);
  const list = data || [], cur = list.find((d) => d.id === id) || list.find((d) => id && d.fid === id) || list[0], at = { pk };
  const put = (did, f) => mutate('disc:' + pk, (l) => (l || []).map((d) => (d.id === did ? f(d) : d)));
  const msgs = cur ? cur.msgs || [] : null;
  const nar = useNarrow(), [make, setMake] = useState(false);
  // the content of a course names a discussion by the number of its forum
  useEffect(() => { if (id && cur && cur.id !== id && cur.fid === id) go(`/vak/${pk}/discussies/${cur.id}`, true); }, [id, cur && cur.id]);
  useEffect(() => { if (!cur || !cur.unread || (nar && !id)) return undefined; const t = setTimeout(() => { const was = cur; put(cur.id, (d) => ({ ...d, unread: 0 })); mutate('n:' + pk, (n) => (n ? { ...n, disc: Math.max(0, n.disc - was.unread) } : n)); if (api.readDiscussion) api.readDiscussion(pk, was.id, was).catch(() => {}); }, 1500); return () => clearTimeout(t); }, [cur && cur.id, id, nar]);
  const mine = (t, r) => ({ id: r.id || 'x' + now(), name: me ? me.name : '', me: true, date: now(), html: toHtml(t), read: true, replies: [] });
  const post = async (t) => { const r = await api.post(pk, cur.id, t); put(cur.id, (d) => ({ ...d, n: d.n + 1, last: now(), first: false, msgs: [mine(t, r || {}), ...(msgs || [])] })); toast('Geplaatst'); if (cur.first) reload(); };
  const reply = async (m, t) => { const r = await api.reply(pk, cur.id, m, t); put(cur.id, (d) => ({ ...d, n: d.n + 1, last: now(), msgs: add(msgs || [], m.id, mine(t, r || {})) })); toast('Je antwoord staat erbij'); };
  const made = async (r, t, v) => { if (r && r.id) { mutate('disc:' + pk, (l) => [{ id: r.id, fid: r.fid, root: r.root, title: t, by: me ? me.name : '', mine: true, date: now(), last: now(), unread: 0, n: 0, html: toHtml(v), canPost: true, msgs: [] }, ...(l || [])]); go(`/vak/${pk}/discussies/${r.id}`); } else reload(); toast('Je discussie staat erbij'); };
  if (loading) return <div class="tabp"><Skel n={5} h={74} /></div>;
  if (err) return <Oops title="De discussies laden niet" err={err} reload={reload} />;
  const start = !may ? null : <Btn kind={list.length ? 'soft' : 'pri'} icon={I.Plus} class={list.length ? 'wide' : ''} {...(api.startTopic ? { onClick: () => setMake(true) } : { href: api.startUrl(pk), title: 'Een discussie starten gebeurt in het scherm van Toledo zelf' })}>Nieuwe discussie</Btn>;
  const form = make ? <Start pk={pk} onClose={() => setMake(false)} done={made} /> : null;
  if (!list.length) return <><Empty icon={I.MessagesSquare} title={say(c, 'Nog geen discussies in dit vak')} action={start}>{say(c, may ? 'In dit vak mag je er zelf een starten.' : 'De docent kan hier een plek maken om samen vragen te bespreken.')}</Empty>{form}</>;
  return (
    <><Split id="discw" width={330} sel={!!id} back={[H(`/vak/${pk}/discussies`), 'Alle discussies']} list={<>{start ? <div class="ol-h">{start}</div> : null}<div class="scroll ml">{list.map((d) => (
      <a key={d.id} class={cx('mr', d === cur && 'on', d.unread && 'un')} href={H(`/vak/${pk}/discussies/${d.id}`)}>
        <span class="mr-h"><b>{d.title}</b><small title={d.last ? 'Laatste bericht' : ''}>{ago(d.last || d.date)}</small></span><p>{plain(d.html)}</p>
        <span class="mr-f"><small>{[d.set, plural(d.n, 'bericht', 'berichten')].filter(Boolean).join(' · ')}</small>{d.unread ? <Tag tone="blue">{d.unread} nieuw</Tag> : null}</span>
      </a>
    ))}</div></>}>
      <div class="scroll rd-s" key={cur.id}>
        <div class="rd">
          <h2 class="rd-t">{cur.title}</h2>
          <div class="by"><Avatar name={cur.by} size={40} color={cur.staff ? c.color : 13} /><span class="m"><b>{cur.mine ? 'Jij' : cur.by || c.title}</b><small>{cap(dLong(cur.date))} om {hm(cur.date)}</small></span></div>
          <Html html={cur.html} at={at} />
          {cur.graded ? <Note icon={I.Award}>De docent geeft punten op je bijdrage{cur.due ? <>, <b>tegen {dLong(cur.due)}, {hm(cur.due)}</b></> : ''}.</Note> : null}
          {cur.canPost && cur.until ? <Note icon={I.Clock}>Reageren kan tot en met {dLong(cur.until)}, {hm(cur.until)}.</Note> : null}
          {cur.first ? <Note icon={I.Eye}>De reacties van anderen zie je pas als je zelf iets geplaatst hebt. Zo stelde de docent het in.</Note> : null}
          {cur.canPost ? <div class="dm-new"><Compose placeholder="Schrijf een bericht in deze discussie" note="Iedereen in het vak kan dit lezen" send={post} /></div> : <Note icon={I.Lock}>Deze discussie is gesloten. Je kan ze nog lezen.</Note>}
          {msgs.length ? <div class="dms">{msgs.map((m) => <Msg m={m} d={0} key={m.id} canPost={cur.canPost} onReply={reply} c={c} at={at} />)}</div> : cur.first ? null : <p class="sub" style={{ marginTop: 18 }}>Nog niemand reageerde.</p>}
        </div>
      </div>
    </Split>{form}</>
  );
}
