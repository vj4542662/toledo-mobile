/* Berichten: the conversations of one course, or of all courses together. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Dot, Empty, Find, I, Modal, Note, Skel } from '../kit.jsx';
import { Html, Missing, Oops, Split, useNarrow } from '../parts.jsx';
import { plain, toHtml } from '../clean.js';
import { useAll, useCourses, useMe } from '../shell.jsx';
import { api, go, H, mutate, S, set, toast, useData } from '../store.js';
import { ago, cap, cx, dLong, dayDiff, hm, matches, now, plural, say } from '../util.js';
import { Compose } from './discussions.jsx';

const names = (v) => { const n = v.who.length + (v.more || 0); return n > 3 ? `${v.who.slice(0, 2).join(', ')} en ${n - 2} anderen` : v.who.join(', '); };
const lastOf = (v) => v.last || (v.msgs && v.msgs[v.msgs.length - 1]);
/** may you write to someone in this course, or only answer? The teacher decides. */
const useRules = (pk) => useData(pk && api.mailRules ? 'mr:' + pk : null, () => api.mailRules(pk), 36e5).data;

/** with: who it goes to, when you come from a group */
export function NewMessage({ pk, onClose, with: who }) {
  const { data: courses } = useCourses();
  const [cid, setCid] = useState(pk || '');
  const { data: ppl, loading } = useData(cid ? 'ppl:' + cid : null, () => api.people(cid), 6e5);
  const { data: me } = useMe();
  const [q, setQ] = useState(''), [to, setTo] = useState(who || []);
  const rules = useRules(cid), shut = rules && !rules.create, key = (p) => p.id || p.name;
  const left = (ppl || []).filter((p) => !p.me && !(rules && rules.staffOnly && !p.staff) && !to.some((x) => key(x) === key(p)) && matches(p.name, q)).slice(0, 7);
  const send = async (t) => {
    const r = await api.send(cid, to, t);
    const v = { id: (r && r.id) || 'n' + now(), who: to.map((p) => p.name), unread: 0, date: now(), pk: cid, n: 1, last: { id: 'm' + now(), name: me ? me.name : '', me: true, date: now(), html: toHtml(t), read: true, replies: [] } };
    mutate('conv:' + cid, (l) => [v, ...(l || [])]); mutate('conv', (l) => (l ? [v, ...l] : l));
    toast('Verstuurd'); onClose(); go(`${pk ? `/vak/${cid}` : ''}/berichten/${v.id}`);
  };
  return (
    <Modal title="Nieuw bericht" width={560} onClose={onClose}>
      <div class="form">
        {pk ? null : <label><span>Vak of community</span><select value={cid} onChange={(e) => { setCid(e.currentTarget.value); setTo([]); }}><option value="">Kies een vak</option>{[['vak', 'Vakken'], ['community', 'Communities']].map(([k, t]) => { const l = (courses || []).filter((c) => c.open && c.kind === k); return l.length ? <optgroup label={t} key={k}>{l.map((c) => <option value={c.pk} key={c.pk}>{c.title}</option>)}</optgroup> : null; })}</select></label>}
        {shut ? <Note icon={I.Lock}>{say((courses || []).find((c) => c.pk === cid), 'In dit vak kan je zelf geen nieuw bericht beginnen, enkel antwoorden. Je kan de lesgever wel mailen.')}</Note> : null}
        {cid && !shut ? (
          <label><span>Aan</span>
            <div class="toks">{to.map((p) => <button type="button" class="tok" key={key(p)} onClick={() => setTo(to.filter((x) => x !== p))} title="Weghalen">{p.name}<I.X size={13} /></button>)}<input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={to.length ? '' : 'Typ een naam'} onKeyDown={(e) => { if (e.key === 'Enter' && left[0]) { e.preventDefault(); setTo([...to, left[0]]); setQ(''); } if (e.key === 'Backspace' && !q) setTo(to.slice(0, -1)); }} /></div>
          </label>
        ) : null}
        {cid && !shut && (q || !to.length) ? <div class="tokl">{loading ? <Skel n={3} h={40} /> : left.map((p) => <button type="button" class="mi" key={key(p)} onClick={() => { setTo([...to, p]); setQ(''); }}><Avatar name={p.name} size={30} color={13} /><span class="mi-t"><b>{p.name}</b></span><small>{p.role || 'Student'}</small></button>)}</div> : null}
        {to.length ? <Compose auto placeholder="Je bericht" button="Versturen" note="Komt aan op Toledo en ook als mail" send={send} /> : null}
      </div>
    </Modal>
  );
}

function Thread({ v, pk, c }) {
  const { data: full, err, reload } = useData(!v.msgs && api.conversation ? 'cmsg:' + v.id : null, () => api.conversation(pk, v.id), 2e4);
  const msgs = v.msgs || full, end = useRef(null), rules = useRules(pk);
  const { data: me } = useMe();
  useEffect(() => { if (end.current) end.current.scrollTop = 1e6; }, [v.id, msgs && msgs.length]);
  const send = async (t) => {
    const r = await api.send(pk, null, t, v.id);
    const m = { id: (r && r.id) || 'm' + now(), name: me ? me.name : '', me: true, date: now(), html: toHtml(t), read: true, replies: [] };
    if (v.msgs) mutate('conv:' + pk, (l) => (l || []).map((x) => (x.id === v.id ? { ...x, date: m.date, msgs: [...x.msgs, m] } : x))); else { mutate('cmsg:' + v.id, (l) => [...(l || []), m]); const f = (l) => (l ? l.map((x) => (x.id === v.id ? { ...x, date: m.date, last: m } : x)) : l); mutate('conv:' + pk, f); mutate('conv', f); }
  };
  return (
    <div class="chat">
      <header><Avatar name={v.who[0]} size={40} color={c ? c.color : 13} /><span class="m"><b>{names(v)}</b><small>{c ? c.title : ''}</small></span></header>
      <div class="scroll chat-l" ref={end}>
        {msgs ? msgs.map((m, i) => {
          const p = msgs[i - 1], day = !p || dayDiff(p.date, m.date) !== 0;
          return <div key={m.id}>{day ? <div class="chat-d">{cap(dLong(m.date))}</div> : null}<div class={cx('bub', m.me && 'me')}>{!m.me && v.who.length > 1 ? <b>{m.name}</b> : null}<Html html={m.html} at={{ pk }} /><small>{hm(m.date)}</small></div></div>;
        }) : err ? <Oops title="Dit gesprek laadt niet" err={err} reload={reload} /> : <Skel n={3} h={60} />}
      </div>
      {v.closed || (rules && !rules.reply) ? <Note icon={I.Lock}>Op dit bericht kan je niet antwoorden.</Note> : <Compose placeholder={`Schrijf aan ${v.who.length > 1 ? 'iedereen in dit gesprek' : v.who[0]}`} button="Versturen" note="Komt aan op Toledo en ook als mail" send={send} />}
    </div>
  );
}

export function Inbox({ list, base, pk, id, courses, one }) {
  const [q, setQ] = useState(''), [who] = useState(() => (one && S.mto && S.mto.pk === pk ? S.mto.l : null)), [form, setForm] = useState(who && who.length ? 'group' : '');
  useEffect(() => { if (S.mto) set({ mto: null }); }, []);
  const cur = list.find((v) => v.id === id) || list[0];
  const cOf = (v) => (courses || []).find((c) => c.pk === (v.pk || pk));
  const nar = useNarrow(), rules = useRules(one ? pk : ''), may = !rules || rules.create;
  useEffect(() => { if (!cur || !cur.unread || (nar && !id)) return undefined; const k = cur.pk || pk; const t = setTimeout(() => { mutate('conv:' + k, (l) => (l || []).map((x) => (x.id === cur.id ? { ...x, unread: 0 } : x))); mutate('conv', (l) => (l ? l.map((x) => (x.id === cur.id ? { ...x, unread: 0 } : x)) : l)); mutate('n:' + k, (n) => (n ? { ...n, conv: Math.max(0, n.conv - cur.unread) } : n)); mutate('unread', (n) => (n ? Math.max(0, n - cur.unread) : n)); if (api.readConversation) api.readConversation(k, cur.id).catch(() => {}); }, 1200); return () => clearTimeout(t); }, [cur && cur.id, id, nar]);
  const btn = may ? <Btn kind="pri" icon={I.PenLine} onClick={() => setForm('new')} class="wide">Nieuw bericht</Btn> : null;
  return (
    <>
      {list.length ? (
        <Split id="convw" width={330} sel={!!id} back={[H(base), 'Alle berichten']} list={(
          <>
            {btn || list.length > 5 ? <div class="ol-h">{btn}{list.length > 5 ? <Find value={q} onInput={setQ} placeholder="Zoek in je berichten" /> : null}</div> : null}
            <div class="scroll ml">{list.filter((v) => !q || matches(v.who.join(' ') + ' ' + (v.msgs || [lastOf(v)]).map((m) => (m ? plain(m.html) : '')).join(' '), q)).map((v) => {
              const l = lastOf(v), c = cOf(v);
              return <a key={v.id} class={cx('mr av-r', v === cur && 'on', v.unread && 'un')} href={H(`${base}/${v.id}`)}><Avatar name={v.who[0]} size={38} color={c ? c.color : 13} /><span class="mr-b"><span class="mr-h"><b>{names(v)}</b><small>{ago(v.date)}</small></span><p>{l ? (l.me ? 'Jij: ' : '') + plain(l.html) : ''}</p>{one || !c ? null : <small class="mr-c"><Dot c={c.color} />{c.title}</small>}</span></a>;
            })}</div>
          </>
        )}><Thread v={cur} pk={cur.pk || pk} c={cOf(cur)} key={cur.id} /></Split>
      ) : <Empty icon={I.MessageCircle} title="Nog geen berichten" action={may ? <Btn kind="pri" icon={I.PenLine} onClick={() => setForm('new')}>Nieuw bericht</Btn> : null}>{may ? `Stuur een bericht aan een lesgever of een medestudent uit ${one ? 'dit vak' : 'een van je vakken'}.` : 'Als iemand je in dit vak een bericht stuurt, kan je hier antwoorden. Zelf een nieuw bericht beginnen, laat dit vak niet toe.'}</Empty>}
      {form ? <NewMessage pk={one ? pk : ''} with={form === 'group' ? who : null} onClose={() => setForm('')} /> : null}
    </>
  );
}
export function Messages({ c, pk, id }) {
  const { data, loading, err, reload } = useData('conv:' + pk, () => api.conversations(pk), 6e4);
  if (loading) return <div class="tabp"><Skel n={5} h={66} /></div>;
  if (err) return <Oops title="De berichten laden niet" err={err} reload={reload} />;
  return <Inbox list={data || []} base={`/vak/${pk}/berichten`} pk={pk} id={id} courses={[c]} one />;
}
/** all courses together */
export function AllMessages({ id }) {
  const { data, courses, err, reload, miss } = useAll('conv', async (pk) => { const l = await api.conversations(pk); mutate('conv:' + pk, l); return l.map((x) => ({ ...x, pk })); }, 6e4, ['vak', 'community']);
  // the courses keep their own list up to date after sending or reading
  const list = (data || []).slice().sort((a, b) => b.date - a.date), n = data ? list.reduce((s, v) => s + (v.unread || 0), 0) : -1;
  useEffect(() => { if (n >= 0) mutate('unread', n); }, [n]);
  return <div class="crs solo"><header class="hd"><h1>Berichten</h1><p>{data ? `${plural(list.length, 'gesprek', 'gesprekken')} uit al je vakken en communities` : ' '}</p><Missing what="De berichten" miss={miss} reload={reload} /></header><div class="crs-b">{err ? <Oops title="De berichten laden niet" err={err} reload={reload} /> : !data ? <div class="tabp"><Skel n={5} h={66} /></div> : <Inbox list={list} base="/berichten" id={id} courses={courses} />}</div></div>;
}
