/* Tab Discussies: topics on the left, the conversation with its replies on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { Html, Split, useNarrow } from '../parts.jsx';
import { plain } from '../clean.js';
import { api, go, H, mutate, toast, useData } from '../store.js';
import { useMe } from '../shell.jsx';
import { ago, cap, cx, dLong, hm, now, plural } from '../util.js';

/** a box to write in: grows with the text, sends with Ctrl/Cmd + Enter */
export function Compose({ placeholder, send, button = 'Plaatsen', onCancel, auto, note }) {
  const [v, set] = useState(''), [busy, setBusy] = useState(false), el = useRef(null);
  useEffect(() => { if (auto && el.current) el.current.focus(); }, []);
  const grow = (e) => { e.style.height = 'auto'; e.style.height = Math.min(260, e.scrollHeight) + 'px'; };
  const run = async () => { if (!v.trim() || busy) return; setBusy(true); try { await send(v.trim()); set(''); if (el.current) el.current.style.height = ''; } catch (e) { toast((e && e.nl) || 'Versturen is niet gelukt. Je tekst staat er nog.'); } setBusy(false); };
  return (
    <div class={cx('cmp', v && 'has')}>
      <textarea ref={el} rows={1} value={v} placeholder={placeholder} onInput={(e) => { set(e.currentTarget.value); grow(e.currentTarget); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } }} />
      <div class="cmp-f">{note ? <small>{note}</small> : null}{onCancel ? <Btn kind="ghost" small onClick={onCancel}>Annuleren</Btn> : null}<Btn kind="pri" small icon={I.Send} disabled={!v.trim()} busy={busy} onClick={run}>{button}</Btn></div>
    </div>
  );
}
const add = (l, pid, m) => l.map((x) => (x.id === pid ? { ...x, replies: [...x.replies, m] } : { ...x, replies: add(x.replies, pid, m) }));

function Msg({ m, d, onReply, canPost, c }) {
  const [open, setOpen] = useState(false);
  return (
    <div class={cx('dm', d && 'sub-m', !m.read && 'un')}>
      <Avatar name={m.name} size={d ? 32 : 38} me={m.me} color={m.me ? 0 : m.staff ? c.color : 13} />
      <div class="dm-b">
        <div class="dm-h"><b>{m.me ? 'Jij' : m.name}</b>{m.staff ? <Tag tone="blue">Lesgever</Tag> : null}<small title={`${dLong(m.date)} ${hm(m.date)}`}>{ago(m.date)}</small>{m.read ? null : <i class="new" />}</div>
        <Html html={m.html} />
        {canPost ? <button type="button" class="dm-r" onClick={() => setOpen(!open)}>Reageren</button> : null}
        {open ? <Compose auto placeholder={`Antwoord aan ${m.me ? 'jezelf' : m.name.split(' ')[0]}`} button="Antwoorden" onCancel={() => setOpen(false)} send={async (t) => { await onReply(m, t); setOpen(false); }} /> : null}
        {m.replies.length ? <div class="dm-s">{m.replies.map((r) => <Msg m={r} d={d + 1} key={r.id} onReply={onReply} canPost={canPost} c={c} />)}</div> : null}
      </div>
    </div>
  );
}
export function Discussions({ c, pk, id }) {
  const { data, loading, err, reload } = useData('disc:' + pk, () => api.discussions(pk), 6e4);
  const { data: me } = useMe();
  const [form, setForm] = useState(null);
  const list = data || [], cur = list.find((d) => d.id === id) || list[0];
  const put = (did, f) => mutate('disc:' + pk, (l) => (l || []).map((d) => (d.id === did ? f(d) : d)));
  const { data: full } = useData(cur && !cur.msgs && api.discussion ? 'dmsg:' + cur.id : null, () => api.discussion(pk, cur.id), 3e4);
  const msgs = cur ? cur.msgs || full : null;
  const nar = useNarrow();
  useEffect(() => { if (!cur || !cur.unread || (nar && !id)) return undefined; const t = setTimeout(() => { put(cur.id, (d) => ({ ...d, unread: 0 })); if (api.readDiscussion) api.readDiscussion(pk, cur.id).catch(() => {}); }, 1500); return () => clearTimeout(t); }, [cur && cur.id, id, nar]);
  const mine = (t, r) => ({ id: r.id || 'x' + now(), name: me ? me.name : '', me: true, date: now(), html: api.toHtml ? api.toHtml(t) : `<p>${t.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x])}</p>`, read: true, replies: [] });
  const post = async (t) => { const r = await api.post(pk, cur.id, t); put(cur.id, (d) => ({ ...d, n: d.n + 1, msgs: [...(msgs || []), mine(t, r || {})] })); toast('Geplaatst'); };
  const reply = async (m, t) => { const r = await api.reply(pk, cur.id, m, t); put(cur.id, (d) => ({ ...d, n: d.n + 1, msgs: add(msgs || [], m.id, mine(t, r || {})) })); toast('Je antwoord staat erbij'); };
  if (loading) return <div class="tabp"><Skel n={5} h={74} /></div>;
  if (err) return <Empty icon={I.TriangleAlert} title="De discussies laden niet" action={<Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>} />;
  if (!list.length) return <Empty icon={I.MessagesSquare} title="Nog geen discussies in dit vak" action={api.canStart && api.canStart(pk) ? <Btn kind="pri" icon={I.Plus} onClick={() => setForm({})}>Nieuwe discussie</Btn> : null}>De docent kan hier een plek maken om samen vragen te bespreken.</Empty>;
  return (
    <Split id="discw" width={330} sel={!!id} back={[H(`/vak/${pk}/discussies`), 'Alle discussies']} list={<div class="scroll ml">{list.map((d) => (
      <a key={d.id} class={cx('mr', d === cur && 'on', d.unread && 'un')} href={H(`/vak/${pk}/discussies/${d.id}`)}>
        <span class="mr-h"><b>{d.title}</b><small>{ago(d.date)}</small></span><p>{plain(d.html)}</p>
        <span class="mr-f"><small>{plural(d.n, 'bericht', 'berichten')}</small>{d.unread ? <Tag tone="blue">{d.unread} nieuw</Tag> : null}</span>
      </a>
    ))}</div>}>
      <div class="scroll rd-s" key={cur.id}>
        <div class="rd">
          <h2 class="rd-t">{cur.title}</h2>
          <div class="by"><Avatar name={cur.by} size={40} color={cur.staff ? c.color : 13} /><span class="m"><b>{cur.by}</b><small>{cap(dLong(cur.date))} om {hm(cur.date)}</small></span></div>
          <Html html={cur.html} />
          {cur.graded ? <Note icon={I.Award}>Je bijdrage telt mee voor {cur.graded} punten{cur.due ? `, tot ${dLong(cur.due)}` : ''}.</Note> : null}
          {cur.canPost ? <div class="dm-new"><Compose placeholder="Schrijf een bericht in deze discussie" note="Iedereen in het vak kan dit lezen" send={post} /></div> : <Note icon={I.Lock}>Deze discussie is gesloten. Je kan ze nog lezen.</Note>}
          {msgs ? <div class="dms">{msgs.map((m) => <Msg m={m} d={0} key={m.id} canPost={cur.canPost} onReply={reply} c={c} />)}</div> : <Skel n={4} h={80} />}
        </div>
      </div>
      {form ? <Modal title="Nieuwe discussie" onClose={() => setForm(null)}><Compose auto placeholder="Waarover wil je het hebben?" send={async (t) => { await api.startDiscussion(pk, t); setForm(null); reload(); }} /></Modal> : null}
    </Split>
  );
}
