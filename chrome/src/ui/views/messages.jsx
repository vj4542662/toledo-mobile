/* Berichten: the conversations of one course, or of all courses together. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Dot, Empty, Find, I, Modal, Note, Skel } from '../kit.jsx';
import { Html, Split, useNarrow } from '../parts.jsx';
import { plain } from '../clean.js';
import { useCourses, useMe } from '../shell.jsx';
import { api, go, H, mutate, toast, useData } from '../store.js';
import { ago, cap, cx, dayDiff, dLong, hm, matches, now, plural } from '../util.js';
import { Compose } from './discussions.jsx';

const names = (v) => (v.who.length > 3 ? `${v.who.slice(0, 2).join(', ')} en ${v.who.length - 2} anderen` : v.who.join(', '));
const bubble = (t) => (api.toHtml ? api.toHtml(t) : `<p>${t.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x])}</p>`);

export function NewMessage({ pk, onClose }) {
  const { data: courses } = useCourses();
  const [cid, setCid] = useState(pk || '');
  const { data: ppl, loading } = useData(cid ? 'ppl:' + cid : null, () => api.people(cid), 6e5);
  const { data: me } = useMe();
  const [q, setQ] = useState(''), [to, setTo] = useState([]);
  const left = (ppl || []).filter((p) => !to.includes(p) && matches(p.name, q)).slice(0, 7);
  const send = async (t) => {
    const r = await api.send(cid, to, t);
    mutate('conv:' + cid, (l) => [{ id: (r && r.id) || 'n' + now(), who: to.map((p) => p.name), unread: 0, date: now(), pk: cid, msgs: [{ id: 'm' + now(), name: me ? me.name : '', me: true, date: now(), html: bubble(t), read: true, replies: [] }] }, ...(l || [])]);
    toast('Verstuurd'); onClose(); go(pk ? `/vak/${cid}/berichten/${(r && r.id) || ''}` : '/berichten');
  };
  return (
    <Modal title="Nieuw bericht" width={560} onClose={onClose}>
      <div class="form">
        {pk ? null : <label><span>Vak</span><select value={cid} onChange={(e) => { setCid(e.currentTarget.value); setTo([]); }}><option value="">Kies een vak</option>{(courses || []).filter((c) => c.open && c.kind === 'vak').map((c) => <option value={c.pk} key={c.pk}>{c.title}</option>)}</select></label>}
        {cid ? (
          <label><span>Aan</span>
            <div class="toks">{to.map((p) => <button type="button" class="tok" key={p.name} onClick={() => setTo(to.filter((x) => x !== p))} title="Weghalen">{p.name}<I.X size={13} /></button>)}<input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={to.length ? '' : 'Typ een naam'} onKeyDown={(e) => { if (e.key === 'Enter' && left[0]) { e.preventDefault(); setTo([...to, left[0]]); setQ(''); } if (e.key === 'Backspace' && !q) setTo(to.slice(0, -1)); }} /></div>
          </label>
        ) : null}
        {cid && (q || !to.length) ? <div class="tokl">{loading ? <Skel n={3} h={40} /> : left.map((p) => <button type="button" class="mi" key={p.name} onClick={() => { setTo([...to, p]); setQ(''); }}><Avatar name={p.name} size={30} color={13} /><span class="mi-t"><b>{p.name}</b></span><small>{p.role || 'Student'}</small></button>)}</div> : null}
        {to.length ? <Compose auto placeholder="Je bericht" button="Versturen" send={send} /> : null}
      </div>
    </Modal>
  );
}

function Thread({ v, pk, c }) {
  const { data: full } = useData(!v.msgs && api.conversation ? 'cmsg:' + v.id : null, () => api.conversation(pk, v.id), 2e4);
  const msgs = v.msgs || full, end = useRef(null);
  const { data: me } = useMe();
  useEffect(() => { if (end.current) end.current.scrollTop = 1e6; }, [v.id, msgs && msgs.length]);
  const send = async (t) => {
    const r = await api.send(pk, null, t, v.id);
    const m = { id: (r && r.id) || 'm' + now(), name: me ? me.name : '', me: true, date: now(), html: bubble(t), read: true, replies: [] };
    if (v.msgs) mutate('conv:' + pk, (l) => (l || []).map((x) => (x.id === v.id ? { ...x, date: m.date, msgs: [...x.msgs, m] } : x))); else mutate('cmsg:' + v.id, (l) => [...(l || []), m]);
  };
  return (
    <div class="chat">
      <header><Avatar name={v.who[0]} size={40} color={c ? c.color : 13} /><span class="m"><b>{names(v)}</b><small>{c ? c.title : ''}</small></span></header>
      <div class="scroll chat-l" ref={end}>
        {msgs ? msgs.map((m, i) => {
          const p = msgs[i - 1], day = !p || dayDiff(p.date, m.date) !== 0;
          return <div key={m.id}>{day ? <div class="chat-d">{cap(dLong(m.date))}</div> : null}<div class={cx('bub', m.me && 'me')}>{!m.me && v.who.length > 1 ? <b>{m.name}</b> : null}<Html html={m.html} /><small>{hm(m.date)}</small></div></div>;
        }) : <Skel n={3} h={60} />}
      </div>
      {v.closed ? <Note icon={I.Lock}>Op dit bericht kan je niet antwoorden.</Note> : <Compose placeholder={`Schrijf aan ${v.who.length > 1 ? 'iedereen in dit gesprek' : v.who[0]}`} button="Versturen" send={send} />}
    </div>
  );
}

export function Inbox({ list, base, pk, id, courses, one }) {
  const [q, setQ] = useState(''), [form, setForm] = useState(false);
  const cur = list.find((v) => v.id === id) || list[0];
  const cOf = (v) => (courses || []).find((c) => c.pk === (v.pk || pk));
  const nar = useNarrow();
  useEffect(() => { if (!cur || !cur.unread || (nar && !id)) return undefined; const k = cur.pk || pk; const t = setTimeout(() => { mutate('conv:' + k, (l) => (l || []).map((x) => (x.id === cur.id ? { ...x, unread: 0 } : x))); mutate('conv', (l) => (l ? l.map((x) => (x.id === cur.id ? { ...x, unread: 0 } : x)) : l)); if (api.readConversation) api.readConversation(k, cur.id).catch(() => {}); }, 1200); return () => clearTimeout(t); }, [cur && cur.id, id, nar]);
  const btn = <Btn kind="pri" icon={I.PenLine} onClick={() => setForm(true)} class="wide">Nieuw bericht</Btn>;
  return (
    <>
      {list.length ? (
        <Split id="convw" width={330} sel={!!id} back={[H(base), 'Alle berichten']} list={(
          <>
            <div class="ol-h">{btn}{list.length > 5 ? <Find value={q} onInput={setQ} placeholder="Zoek in je berichten" /> : null}</div>
            <div class="scroll ml">{list.filter((v) => matches(v.who.join(' ') + ' ' + (v.msgs || []).map((m) => plain(m.html)).join(' '), q)).map((v) => {
              const l = v.msgs ? v.msgs[v.msgs.length - 1] : v.last, c = cOf(v);
              return <a key={v.id} class={cx('mr av-r', v === cur && 'on', v.unread && 'un')} href={H(`${base}/${v.id}`)}><Avatar name={v.who[0]} size={38} color={c ? c.color : 13} /><span class="mr-b"><span class="mr-h"><b>{names(v)}</b><small>{ago(v.date)}</small></span><p>{l ? (l.me ? 'Jij: ' : '') + plain(l.html) : ''}</p>{one || !c ? null : <small class="mr-c"><Dot c={c.color} />{c.title}</small>}</span></a>;
            })}</div>
          </>
        )}><Thread v={cur} pk={cur.pk || pk} c={cOf(cur)} key={cur.id} /></Split>
      ) : <Empty icon={I.MessageCircle} title="Nog geen berichten" action={<Btn kind="pri" icon={I.PenLine} onClick={() => setForm(true)}>Nieuw bericht</Btn>}>Stuur een bericht aan een lesgever of een medestudent uit {one ? 'dit vak' : 'een van je vakken'}.</Empty>}
      {form ? <NewMessage pk={one ? pk : ''} onClose={() => setForm(false)} /> : null}
    </>
  );
}
export function Messages({ c, pk, id }) {
  const { data, loading, err, reload } = useData('conv:' + pk, () => api.conversations(pk), 6e4);
  if (loading) return <div class="tabp"><Skel n={5} h={66} /></div>;
  if (err) return <Empty icon={I.TriangleAlert} title="De berichten laden niet" action={<Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>} />;
  return <Inbox list={data || []} base={`/vak/${pk}/berichten`} pk={pk} id={id} courses={[c]} one />;
}
/** all courses together */
export function AllMessages({ id }) {
  const { data: courses } = useCourses();
  const open = useMemo(() => (courses || []).filter((c) => c.open && c.kind === 'vak'), [courses]);
  const { data, loading } = useData(open.length ? 'conv' : null, async () => {
    const l = await Promise.all(open.map((c) => api.conversations(c.pk).then((v) => { mutate('conv:' + c.pk, v); return v.map((x) => ({ ...x, pk: c.pk })); }, () => [])));
    return l.flat();
  }, 6e4);
  // the courses keep their own list up to date after sending or reading
  const list = (data || []).map((v) => v).sort((a, b) => b.date - a.date);
  return <div class="crs solo"><header class="hd"><h1>Berichten</h1><p>{data ? `${plural(list.length, 'gesprek', 'gesprekken')} uit al je vakken` : ' '}</p></header><div class="crs-b">{loading || !data ? <div class="tabp"><Skel n={5} h={66} /></div> : <Inbox list={list} base="/berichten" id={id} courses={courses} />}</div></div>;
}
