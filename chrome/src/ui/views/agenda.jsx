/* Agenda: day, week, month or list, with everything in one place. The same screen serves one course (tab Kalender). */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Btn, Empty, I, IconBtn, Modal, Seg, Skel, Tag } from '../kit.jsx';
import { Float, Lacks, Oops, Room, dueHref, dueWhat, failed, roomText, useTick } from '../parts.jsx';
import { useAgenda, useCourses } from '../shell.jsx';
import { api, go, H, mutate, S, savePref, toast, useS } from '../store.js';
import { addDays, addMonths, cap, cvars, cx, dLong, dMid, dayDiff, dayNum, dow, dowS, fromYmd, hm, hours, left, monday, month, monthS, now, pad, sod, weekNo, ymd } from '../util.js';

export const KINDS = { les: ['Lessen', 13], examen: ['Examens', 15], deadline: ['Deadlines', 4], plek: ['Studieplekken', 11], eigen: ['Eigen items', 1] };
const colorOf = (x) => (x.color || (KINDS[x.kind] || KINDS.les)[1]);
const isDue = (x) => x.kind === 'deadline';
/** stands above the hours: a deadline, or an exam of which only the day is known */
const isTop = (x) => isDue(x) || !!x.allDay;
const where = (x) => (x.room ? roomText(x.room) : x.place || '');
const Name = ({ x, one }) => <>{one && !isDue(x) && !x.extra && x.form ? x.form : x.title}</>;

/** events that overlap stand side by side */
export function lanes(list) {
  const out = []; let group = [], end = 0;
  const flush = () => { const n = Math.max(1, ...group.map((g) => g.col + 1)); group.forEach((g) => { g.n = n; }); out.push(...group); group = []; };
  [...list].sort((a, b) => a.start - b.start || b.end - a.end).forEach((x) => {
    if (group.length && x.start >= end) { flush(); end = 0; }
    const used = new Set(group.filter((g) => g.x.end > x.start).map((g) => g.col)); let col = 0; while (used.has(col)) col++;
    group.push({ x, col }); end = Math.max(end, x.end);
  });
  if (group.length) flush();
  return out;
}

export function Mini({ value, onPick, items, range }) {
  const [m, setM] = useState(addMonths(value, 0));
  useEffect(() => { setM(addMonths(value, 0)); }, [ymd(value).slice(0, 7)]);
  const first = monday(m), t = now();
  const busy = useMemo(() => new Set((items || []).map((x) => ymd(x.start))), [items]);
  return (
    <div class="mini-m">
      <div class="mini-h"><b>{cap(month(m))} {new Date(m).getFullYear()}</b><IconBtn icon={I.ChevronLeft} size={16} label="Vorige maand" onClick={() => setM(addMonths(m, -1))} /><IconBtn icon={I.ChevronRight} size={16} label="Volgende maand" onClick={() => setM(addMonths(m, 1))} /></div>
      <div class="mini-g">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i}>{dowS(addDays(first, i))[0]}</i>)}
        {Array.from({ length: 42 }, (_, i) => { const d = addDays(first, i); const off = new Date(d).getMonth() !== new Date(m).getMonth(); return <button type="button" key={d} class={cx(off && 'off', dayDiff(d, t) === 0 && 'now', range && d >= range[0] && d < range[1] && 'rng', busy.has(ymd(d)) && 'has')} onClick={() => onPick(d)} aria-label={dLong(d)}>{dayNum(d)}</button>; })}
      </div>
    </div>
  );
}

/** still: only to look at, as in the choice of lesson series; an item can bring its own class along (cls) */
export function Grid({ days, items, onOpen, onNew, one, still }) {
  useTick(6e4);
  const el = useRef(null), t = now();
  const [room, setRoom] = useState(0);
  useEffect(() => { const o = new ResizeObserver(() => { if (el.current) setRoom(el.current.clientHeight); }); o.observe(el.current); return () => o.disconnect(); }, []);
  const timed = items.filter((x) => !isTop(x));
  const inView = timed.filter((x) => x.start < addDays(days[days.length - 1], 1) && x.end > days[0]);
  const from = Math.min(8, ...inView.map((x) => new Date(x.start).getHours())), to = Math.max(19, ...inView.map((x) => new Date(x.end).getHours() + (new Date(x.end).getMinutes() ? 1 : 0)));
  const hrs = Array.from({ length: to - from }, (_, i) => from + i);
  const hourH = Math.max(48, Math.min(76, (room - 26) / hrs.length || 50)); // the day fills the height there is
  useEffect(() => { if (el.current) el.current.scrollTop = Math.max(0, (Math.min(...inView.map((x) => new Date(x.start).getHours() + new Date(x.start).getMinutes() / 60), 9) - from - 0.5) * hourH); }, [days[0], days.length]);
  const y = (ms, d) => ((ms - d) / 36e5 - from) * hourH;
  const dues = days.map((d) => items.filter((x) => isTop(x) && (x.full ? x.start < addDays(d, 1) && x.end > d : dayDiff(x.start, d) === 0)));
  return (
    <div class="wk" style={{ '--n': days.length }}>
      <div class="wk-h"><span class="wk-w">W{weekNo(days[0])}</span>{days.map((d) => <button type="button" key={d} class={cx('wk-d', dayDiff(d, t) === 0 && 'now', still && 'still')} tabIndex={still ? -1 : undefined} onClick={still ? undefined : () => go('/agenda/dag/' + ymd(d))}><small>{days.length > 1 ? dowS(d) : dow(d)}</small><b>{dayNum(d)}</b></button>)}</div>
      {dues.some((l) => l.length) ? <div class="wk-a"><span class="wk-w" title="Deadlines"><I.Clock size={14} /></span>{dues.map((l, i) => <div key={i}>{l.map((x) => <button type="button" key={x.id} class={cx('due', x.done && 'done')} style={cvars(colorOf(x))} onClick={(e) => onOpen(x, e)} title={x.title}>{x.done ? <I.Check size={12} /> : null}<span>{x.title}</span></button>)}</div>)}</div> : null}
      <div class="wk-s scroll" ref={el}>
        <div class="wk-b" style={{ height: hrs.length * hourH }}>
          <div class="wk-l">{hrs.map((h) => <span key={h} style={{ top: (h - from) * hourH }}>{pad(h)}:00</span>)}</div>
          {days.map((d) => (
            <div key={d} class={cx('wk-c', dayDiff(d, t) === 0 && 'now')} onDblClick={(e) => { if (e.target !== e.currentTarget || !onNew) return; const h = from + e.offsetY / hourH; onNew(d + Math.floor(h * 2) * 18e5); }}>
              {hrs.map((h) => <i key={h} style={{ top: (h - from) * hourH }} />)}
              {lanes(timed.filter((x) => x.start < addDays(d, 1) && x.end > d)).map(({ x, col, n }) => {
                const hgt = Math.max(24, y(x.end, d) - y(x.start, d) - 3);
                return (
                  <button type="button" key={x.id} class={cx('ev', x.kind, x.cls, x.end < t && !still && 'past', hgt < 40 ? 'flat' : hgt < 86 && 'mid', hgt < 64 && 'two')} title={[x.title, hours(x), x.room ? [x.room.code, x.room.name].filter(Boolean).join(', ') : x.place].filter(Boolean).join('\n')} onClick={(e) => onOpen(x, e)} style={{ ...cvars(colorOf(x)), top: y(x.start, d) + 1, height: hgt, left: `calc(${(col / n) * 100}% + 3px)`, width: `calc(${100 / n}% - 6px)` }}>
                    <b><Name x={x} one={one} /></b><span>{n > 1 && days.length > 1 ? hm(x.start) : hours(x)}</span>{x.room || x.place ? <span class="r">{x.room ? x.room.name || x.room.code : x.place}</span> : null}
                  </button>
                );
              })}
              {dayDiff(d, t) === 0 && (t - d) / 36e5 > from && (t - d) / 36e5 < to ? <span class="wk-n" style={{ top: y(t, d) }} /> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Month({ at, items, onOpen, one }) {
  const first = monday(addMonths(at, 0)), t = now(), m = new Date(at).getMonth();
  const n = dayDiff(addDays(first, 35), addMonths(at, 1)) >= 0 ? 5 : 6;
  return (
    <div class="mo">
      <div class="mo-h">{[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i}>{dow(addDays(first, i))}</span>)}</div>
      <div class="mo-g" style={{ gridTemplateRows: `repeat(${n},minmax(0,1fr))` }}>
        {Array.from({ length: n * 7 }, (_, i) => {
          const d = addDays(first, i), l = items.filter((x) => x.start < addDays(d, 1) && x.end > d && (!isTop(x) || dayDiff(x.start, d) === 0));
          return (
            <div key={d} class={cx(new Date(d).getMonth() !== m && 'off', dayDiff(d, t) === 0 && 'now')}>
              <button type="button" class="mo-d" onClick={() => go('/agenda/dag/' + ymd(d))}>{dayNum(d)}</button>
              {l.slice(0, l.length > 4 ? 3 : 4).map((x) => <button type="button" key={x.id} class={cx('mo-e', x.kind, x.end < t && 'past')} style={cvars(colorOf(x))} onClick={(e) => onOpen(x, e)}><i class="dot" /><span><Name x={x} one={one} /></span><small>{x.allDay ? '' : hm(x.start)}</small></button>)}
              {l.length > 4 ? <button type="button" class="mo-m" onClick={() => go('/agenda/dag/' + ymd(d))}>nog {l.length - 3}</button> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EvRow({ x, onOpen, sub, one }) {
  return (
    <button type="button" class={cx('rw evr', x.end < now() && 'dim')} onClick={(e) => onOpen(x, e)} style={cvars(colorOf(x))}>
      <span class="evr-t">{x.allDay ? <small>{x.full ? 'Hele dag' : 'Uur volgt'}</small> : isDue(x) || x.noEnd ? hm(x.start) : <>{hm(x.start)}<small>{hm(x.end)}</small></>}</span>
      <i class="bar" />
      <span class="m"><b><Name x={x} one={one} /></b><small>{sub || [isDue(x) ? (x.what === 'event' ? x.form : 'Deadline') : one ? '' : x.form, where(x)].filter(Boolean).join(' · ')}</small></span>
      <span class="e">{x.done ? <Tag tone="green" icon={I.Check}>Ingediend</Tag> : x.kind === 'examen' ? <Tag tone="orange">Examen</Tag> : isDue(x) && x.start > now() ? <Tag tone="blue">{left(x.start)}</Tag> : null}</span>
    </button>
  );
}
function Listing({ items, onOpen, from, one }) {
  const [n, setN] = useState(60);
  const list = items.filter((x) => x.end >= sod(from));
  const days = []; list.slice(0, n).forEach((x) => { const d = sod(Math.max(x.start, sod(from))); const g = days[days.length - 1]; if (g && g.d === d) g.l.push(x); else days.push({ d, l: [x] }); });
  if (!list.length) return <Empty icon={I.CalendarDays} title="Niets gepland" />;
  return (
    <div class="scroll ls">
      {days.map((g) => <div class="ls-g" key={g.d}><div class={cx('ls-d', dayDiff(g.d, now()) === 0 && 'now')}><b>{dayNum(g.d)}</b><span>{cap(dow(g.d))}<small>{cap(month(g.d))}</small></span></div><div class="rows">{g.l.map((x) => <EvRow x={x} key={x.id} onOpen={onOpen} one={one} />)}</div></div>)}
      {list.length > n ? <Btn kind="ghost" onClick={() => setN(n + 60)}>Meer tonen</Btn> : null}
    </div>
  );
}

export const ics = (x) => {
  const f = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), e = (s) => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toledo voor Chrome//NL', 'BEGIN:VEVENT', `UID:${x.id}@toledo-chrome`, `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(x.start)}`, `DTEND:${f(x.end)}`, `SUMMARY:${e(x.title)}`, `LOCATION:${e([where(x), ...(x.more || []).map(roomText)].filter(Boolean).join(' / '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
};
export function saveText(name, text, type = 'text/plain') { if (api.demo) { toast('In dit voorbeeld wordt niets echt gedownload'); return false; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); return true; }

export function EvCard({ x, close, onEdit }) {
  const { data: courses } = useCourses();
  const c = (courses || []).find((k) => k.pk === x.pk);
  const own = x.kind === 'eigen' && !x.fixed;
  const del = async () => { close(); try { if (api.delItem) await api.delItem(x.id); mutate('agenda', (l) => (l || []).filter((y) => y.id !== x.id)); toast('Verwijderd uit je agenda'); } catch (e) { failed(e, 'Verwijderen is niet gelukt.'); } };
  return (
    <div class="evc" style={cvars(colorOf(x))}>
      <div class="evc-h"><i class="sqr" /><div class="m"><b>{x.title}</b><small>{[isDue(x) ? dueWhat(x) : x.form, x.code].filter(Boolean).join(' · ')}</small></div><IconBtn icon={I.X} size={17} label="Sluiten" onClick={close} /></div>
      <ul>
        <li><I.Clock size={17} /><span>{cap(dLong(x.start))}<small>{isDue(x) ? `${x.what === 'event' ? 'Om' : 'Tegen'} ${hm(x.start)}${x.start > now() ? ', ' + left(x.start) : ''}` : x.full ? 'Hele dag' : x.allDay ? 'Het uur is nog niet bekend' : x.noEnd ? `Vanaf ${hm(x.start)}, het einduur staat niet in KU Loket` : hours(x, ' tot ')}</small></span></li>
        {x.room ? <li><I.MapPin size={17} /><span><Room r={x.room} icon={false} />{(x.more || []).map((r) => <span key={r.code} style={{ display: 'block' }}><Room r={r} icon={false} /></span>)}{x.room.id ? <small>Klik voor foto's, plattegrond en route</small> : null}</span></li> : x.place ? <li><I.MapPin size={17} /><span>{x.place}</span></li> : null}
        {x.people ? <li><I.CircleUser size={17} /><span>{x.people}</span></li> : null}
        {x.note ? <li><I.Info size={17} /><span>{x.note}</span></li> : null}
      </ul>
      <div class="evc-f">
        {isDue(x) && x.what !== 'event' ? <Btn kind="pri" small href={dueHref(x)}>{!x.cid ? 'Naar je cijfers' : x.what === 'quiz' ? 'Naar de test' : 'Naar de opdracht'}</Btn> : c ? <Btn kind="pri" small href={H('/vak/' + x.pk)}>Naar het vak</Btn> : null}
        {own ? <><Btn small icon={I.Pencil} onClick={() => onEdit(x)}>Wijzigen</Btn><Btn small kind="danger" icon={I.Trash2} title="Verwijderen" onClick={del} /></> : <Btn small icon={I.CalendarPlus} onClick={() => saveText(x.title.replace(/[^\w -]+/g, '') + '.ics', ics(x), 'text/calendar')}>In mijn agenda</Btn>}
      </div>
    </div>
  );
}

const mins = (h) => +h.slice(0, 2) * 60 + +h.slice(3, 5), clock = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
/** a time in quarters of an hour, always in 24 hours, whatever language Chrome is in */
function Time({ v, set, after }) {
  const l = Array.from({ length: 96 }, (_, i) => clock(i * 15)); if (after) l.push('23:59'); if (!l.includes(v)) l.push(v);
  return <select value={v} onChange={(e) => set(e.currentTarget.value)}>{l.sort().filter((x) => !after || x > after).map((x) => <option key={x} value={x}>{x}</option>)}</select>;
}
export function NewItem({ at, item, onClose }) {
  const s0 = item ? item.start : at || Math.ceil(now() / 36e5) * 36e5;
  const [v, set] = useState({ title: item ? item.title : '', d: ymd(s0), a: hm(s0), b: hm(item ? item.end : s0 + 36e5), note: item ? item.note || '' : '' });
  const [busy, setBusy] = useState(false), [cal, setCal] = useState(false);
  const start = new Date(fromYmd(v.d)); start.setHours(+v.a.slice(0, 2), +v.a.slice(3, 5));
  const ok = v.title.trim() && v.d && v.b > v.a;
  // a later start moves the end along, so it lasts as long as before
  const from = (a) => set({ ...v, a, b: clock(Math.min(1439, mins(a) + Math.max(15, mins(v.b) - mins(v.a)))) });
  const save = async () => {
    setBusy(true);
    const end = new Date(fromYmd(v.d)); end.setHours(+v.b.slice(0, 2), +v.b.slice(3, 5));
    const x = { ...(item || {}), kind: 'eigen', title: v.title.trim(), start: start.getTime(), end: end.getTime(), note: v.note.trim(), form: 'Eigen item', color: 0, pk: '', code: '' };
    try { const r = await api.addItem(x); x.id = item ? item.id : r.id; mutate('agenda', (l) => [...(l || []).filter((y) => y.id !== x.id), x].sort((p, q) => p.start - q.start)); toast(item ? 'Gewijzigd' : 'Toegevoegd aan je agenda'); onClose(); } catch (e) { failed(e, 'Bewaren is niet gelukt. Probeer het nog eens.'); setBusy(false); }
  };
  const f = (k) => ({ value: v[k], onInput: (e) => set({ ...v, [k]: e.currentTarget.value }) });
  return (
    <Modal title={item ? 'Item wijzigen' : 'Nieuw item in je agenda'} width={460} onClose={onClose} foot={<><Btn kind="ghost" onClick={onClose}>Annuleren</Btn><Btn kind="pri" disabled={!ok} busy={busy} onClick={save}>Bewaren</Btn></>}>
      <div class="form">
        <label><span>Titel</span><input {...f('title')} placeholder="Bijvoorbeeld: groepswerk" onKeyDown={(e) => { if (e.key === 'Enter' && ok) save(); }} /></label>
        <div class="form-3"><label><span>Dag</span><button type="button" class={cx('fld', cal && 'on')} aria-expanded={cal} onClick={() => setCal(!cal)}><span class="ell">{cap(dMid(fromYmd(v.d)))}</span><I.CalendarDays size={16} /></button></label><label><span>Van</span><Time v={v.a} set={from} /></label><label><span>Tot</span><Time v={v.b} after={v.a} set={(b) => set({ ...v, b })} /></label></div>
        {cal ? <div class="fcal"><Mini value={fromYmd(v.d)} range={[fromYmd(v.d), addDays(fromYmd(v.d), 1)]} onPick={(d) => { set({ ...v, d: ymd(d) }); setCal(false); }} /></div> : null}
        <label><span>Notitie</span><textarea rows={3} {...f('note')} /></label>
        <p class="small sub">Dit komt in je persoonlijke kalender van Toledo.</p>
      </div>
    </Modal>
  );
}

/** pk: only this course (used inside a course) */
export function AgendaView({ pk, view: v0, day: d0 }) {
  const { data, loading, err, reload } = useAgenda();
  const { data: courses } = useCourses();
  const st = useS();
  const hidden = st.agHide || [];
  const [view, setView] = useState(v0 || (pk ? 'maand' : st.agView || 'week'));
  const [at, setAt] = useState(d0 || sod(now()));
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null);
  useEffect(() => { if (v0) setView(v0); if (d0) setAt(d0); }, [v0, d0]);
  const pick = (v) => { setView(v); if (!pk) { savePref('agView', v); if (v0 || d0) go('/agenda', true); } };
  const items = useMemo(() => (data || []).filter((x) => (pk ? x.pk === pk : !hidden.includes(x.kind) && !hidden.includes(x.pk || '-'))), [data, hidden, pk]);
  const step = (n) => setAt(view === 'maand' ? addMonths(at, n) : addDays(at, n * (view === 'dag' ? 1 : 7)));
  const mon = monday(at);
  const weekend = items.some((x) => { const w = new Date(x.start).getDay(); return (w === 0 || w === 6) && x.start >= mon && x.start < addDays(mon, 7); });
  const days = view === 'dag' ? [sod(at)] : Array.from({ length: weekend ? 7 : 5 }, (_, i) => addDays(mon, i));
  const end = days[days.length - 1];
  const title = view === 'maand' ? `${cap(month(at))} ${new Date(at).getFullYear()}` : view === 'dag' ? cap(dLong(at)) : view === 'lijst' ? 'Vanaf ' + dMid(at) : month(mon) === month(end) ? `${dayNum(mon)} – ${dayNum(end)} ${month(end)}` : `${dayNum(mon)} ${monthS(mon)} – ${dayNum(end)} ${monthS(end)}`;
  const onOpen = (x, e) => setOpen({ x, at: e.currentTarget.getBoundingClientRect() });
  const toggle = (k) => savePref('agHide', hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]);
  useEffect(() => {
    const k = (e) => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.composedPath()[0] || {}).tagName || '') || S.pal || form) return; if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); else if (e.key === 't') setAt(sod(now())); else return; e.preventDefault(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const range = view === 'maand' ? null : view === 'dag' ? [sod(at), addDays(sod(at), 1)] : [mon, addDays(mon, 7)];
  const mine = (courses || []).filter((c) => (data || []).some((x) => x.pk === c.pk)), kinds = Object.entries(KINDS).filter(([k]) => k !== 'plek' || (data || []).some((x) => x.kind === k));
  return (
    <div class={cx('ag', pk && 'one')}>
      {pk ? null : (
        <aside class="ag-s scroll">
          <Btn kind="pri" icon={I.Plus} class="wide" onClick={() => setForm({})}>Nieuw item</Btn>
          <Mini value={at} items={items} range={range} onPick={(d) => { setAt(d); if (view === 'maand') return; }} />
          <div class="ag-f"><b>Tonen</b>{kinds.map(([k, [n, c]]) => <label key={k} style={cvars(c)}><input type="checkbox" checked={!hidden.includes(k)} onChange={() => toggle(k)} /><span class="ck" /><span>{n}</span></label>)}</div>
          <div class="ag-f"><b>Vakken</b>{mine.map((c) => <label key={c.pk} style={cvars(c.color)}><input type="checkbox" checked={!hidden.includes(c.pk)} onChange={() => toggle(c.pk)} /><span class="ck" /><span>{c.title}</span></label>)}</div>
          <a class="ag-l" href={H('/loket/zr_1014')}><I.Link size={16} />Koppelen met je eigen agenda</a>
        </aside>
      )}
      <div class="ag-m">
        <div class="ag-h">
          <Btn kind="line" small onClick={() => setAt(sod(now()))}>Vandaag</Btn>
          <span class="prevn"><IconBtn icon={I.ChevronLeft} label="Vorige" onClick={() => step(-1)} /><IconBtn icon={I.ChevronRight} label="Volgende" onClick={() => step(1)} /></span>
          <h2>{title}</h2>
          <span class="sp" />
          {pk ? null : <Btn kind="pri" small class="ag-n" icon={I.Plus} title="Nieuw item" onClick={() => setForm({})} />}
          <Seg label="Weergave" value={view} onChange={pick} items={[{ id: 'dag', label: 'Dag' }, { id: 'week', label: 'Week' }, { id: 'maand', label: 'Maand' }, { id: 'lijst', label: 'Lijst' }]} />
        </div>
        <Lacks reload={reload} />
        {loading ? <div style={{ padding: 24 }}><Skel n={6} h={80} /></div> : err ? <Oops title="Je agenda laadt niet" err={err} reload={reload} />
          : view === 'maand' ? <Month at={at} items={items} onOpen={onOpen} one={!!pk} /> : view === 'lijst' ? <Listing items={items} onOpen={onOpen} from={at} one={!!pk} /> : <Grid days={days} items={items} onOpen={onOpen} one={!!pk} onNew={pk ? null : (t) => setForm({ at: t })} />}
      </div>
      {open ? <Float at={open.at} width={336} onClose={() => setOpen(null)}><EvCard x={open.x} close={() => setOpen(null)} onEdit={(x) => { setOpen(null); setForm({ item: x }); }} /></Float> : null}
      {form ? <NewItem at={form.at} item={form.item} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
export const Agenda = ({ view, day }) => <AgendaView view={['dag', 'week', 'maand', 'lijst'].includes(view) ? view : undefined} day={day ? fromYmd(day) : undefined} />;
