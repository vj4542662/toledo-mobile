/* Pieces that several pages share. */
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { clean } from './clean.js';
import { Cover } from './cover.jsx';
import { Btn, Dot, I, IconBtn, KindIcon, Tag, extKind } from './kit.jsx';
import { api, go, H, mutate, S, savePref, toast, useS } from './store.js';
import { ago, cap, clamp, cvars, cx, dayDiff, dayNum, dLong, durWords, fsize, hm, left, monthS, now, relDay } from './util.js';

/** renders again now and then, so "over 12 min" stays right */
export function useTick(ms = 3e4) { const [, t] = useReducer((n) => n + 1, 0); useEffect(() => { const i = setInterval(t, ms); return () => clearInterval(i); }, [ms]); }

export function Page({ title, sub, acts, children, id, class: c, narrow }) {
  const el = useRef(null);
  useLayoutEffect(() => { if (el.current) el.current.scrollTop = keep.get(id || S.path) || 0; }, [id]);
  return (
    <div class="page" ref={el} onScroll={(e) => keep.set(id || S.path, e.currentTarget.scrollTop)}>
      <div class={cx('in', narrow && 'narrow', c)}>
        {title ? <header class="ph"><div class="t"><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>{acts ? <div class="acts">{acts}</div> : null}</header> : null}
        {children}
      </div>
    </div>
  );
}
const keep = new Map();

export const Sec = ({ title, more, href, onMore, children, class: c }) => (
  <section class={c}><div class="sec"><h2>{title}</h2>{more ? (href ? <a class="more" href={href}>{more}</a> : <button type="button" class="more" onClick={onMore}>{more}</button>) : null}</div>{children}</section>
);

/** text from Blackboard, cleaned */
export function Html({ html, class: c, embed }) {
  const el = useRef(null);
  useLayoutEffect(() => { if (el.current) el.current.replaceChildren(clean(html, { base: api.base, link: api.toOwn, same: api.isOwn, embed })); }, [html]);
  return <div class={cx('txt', c)} ref={el} />;
}

export const roomText = (r) => (r ? [r.code, r.name].filter(Boolean).join(', ') : '');
export const Room = ({ r, icon = true }) => (r && r.code ? (r.id ? <a class="room" href={H('/lokaal/' + r.id)} title="Waar is dit lokaal?" onClick={(e) => e.stopPropagation()}>{icon ? <I.MapPin size={14} /> : null}{roomText(r)}</a> : <span class="room">{icon ? <I.MapPin size={14} /> : null}{roomText(r)}</span>) : null);

/** a floating card next to what was clicked, kept inside the window */
export function Float({ at, onClose, children, width = 340 }) {
  const el = useRef(null);
  const [p, set] = useState(null);
  useLayoutEffect(() => {
    const h = el.current.offsetHeight, m = 12, w = Math.min(width, innerWidth - 2 * m);
    let x = at.right + 10; if (x + w > innerWidth - m) x = at.left - w - 10; if (x < m) x = clamp(at.left, m, innerWidth - w - m);
    set({ left: x, top: clamp(at.top - 8, m, Math.max(m, innerHeight - h - m)), width: w });
  }, [at]);
  useEffect(() => {
    const off = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.composedPath().includes(el.current)) onClose(); };
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off, true);
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off, true); };
  }, []);
  return <div class="float" ref={el} style={p || { visibility: 'hidden', left: 0, top: 0, width }} role="dialog">{children}</div>;
}

/** list on the left, reading on the right; the line between them can be dragged */
const NARROW = typeof matchMedia === 'function' ? matchMedia('(max-width:900px)') : null;
/** a narrow window, for example half a screen next to a document */
export function useNarrow() {
  const [n, set] = useState(!!NARROW && NARROW.matches);
  useEffect(() => { if (!NARROW) return undefined; const f = () => set(NARROW.matches); NARROW.addEventListener('change', f); return () => NARROW.removeEventListener('change', f); }, []);
  return n;
}
/** list on the left, reading on the right. In a narrow window one at a time: "sel" says that something is chosen, "back" is [address, label] of the list. */
export function Split({ list, children, id = 'split', width = 348, hide, sel, back }) {
  const st = useS();
  const nar = useNarrow();
  const w = clamp(st[id] || width, 260, 520);
  const drag = (e) => {
    e.preventDefault(); const x0 = e.clientX; const el = e.currentTarget.parentNode; let v = w;
    const mv = (m) => { v = clamp(w + m.clientX - x0, 260, 520); el.style.setProperty('--sw', v + 'px'); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); savePref(id, v); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  if (nar && back) return <div class="split solo nar">{sel ? <div class="sp-r"><a class="sp-b" href={back[0]}><I.ChevronLeft size={17} />{back[1]}</a>{children}</div> : <div class="sp-l">{list}</div>}</div>;
  return <div class={cx('split', hide && 'solo')} style={{ '--sw': w + 'px' }}>{hide ? null : <div class="sp-l">{list}</div>}{hide ? null : <div class="sp-h" onPointerDown={drag} onDblClick={() => savePref(id, width)} title="Sleep om breder te maken" />}<div class="sp-r">{children}</div></div>;
}

/* ---- rows and tiles */
export const upIcon = (u) => u.kind;
const UP = { announcement: 'Aankondiging', content: 'Nieuwe inhoud', gradebook: 'Resultaat', due: 'Deadline', advalvas: 'Ad Valvas', course: 'Vak', other: 'Melding' };
export const upKind = (k) => UP[k] || UP.other;
export const upHref = (u) => u.url || (u.kind === 'advalvas' ? H('/updates/' + u.id) : u.pk ? H(`/vak/${u.pk}/${u.kind === 'announcement' ? 'aankondigingen' + (u.aid ? '/' + u.aid : '') : u.kind === 'gradebook' ? 'cijfers' : 'inhoud' + (u.cid ? '/' + u.cid : '')}`) : H('/updates/' + u.id));
export function readUpdate(u) { if (u.read) return; mutate('updates', (l) => (l || []).map((x) => (x.id === u.id ? { ...x, read: true } : x))); api.markRead([u.id]).catch(() => {}); }
export const UpdateRow = ({ u }) => (
  <a class={cx('rw', !u.read && 'un')} href={upHref(u)} onClick={() => readUpdate(u)}>
    <KindIcon kind={u.kind} size={36} />
    <span class="m"><b>{u.title}</b><small>{u.color ? <Dot c={u.color} /> : null}{u.source}</small></span>
    <span class="e">{ago(u.date)}{u.read ? null : <i class="new" title="Nieuw" />}</span>
  </a>
);

export const DateBlock = ({ t, tone }) => <span class={cx('db', tone)}><b>{dayNum(t)}</b><small>{monthS(t)}</small></span>;
export function DueRow({ d }) {
  const n = dayDiff(d.start, now());
  return (
    <a class={cx('rw', d.done && 'dim')} href={H(`/vak/${d.pk}/inhoud/${d.cid}`)}>
      <DateBlock t={d.start} tone={d.done ? '' : n <= 1 ? 'red' : n <= 3 ? 'orange' : ''} />
      <span class="m"><b>{d.title}</b><small><Dot c={d.color} />{d.course || d.sub || d.code}</small></span>
      <span class="e">{d.done ? <Tag tone="green" icon={I.Check}>Ingediend</Tag> : <span class={cx(n <= 1 && 'c-red', n > 1 && n <= 3 && 'c-orange')} title={`${dLong(d.start)}, ${hm(d.start)}`}>{n <= 1 ? `${relDay(d.start)} ${hm(d.start)}` : left(d.start)}</span>}</span>
    </a>
  );
}

export function CourseTile({ c, n }) {
  return (
    <a class="ct" href={H('/vak/' + c.pk)} style={cvars(c.color)}>
      <Cover code={c.code || c.title} color={c.color} src={c.img} />
      <span class="ct-b"><b>{c.title}</b><small>{[c.code, c.staff && c.staff[0] && c.staff[0].name].filter(Boolean).join(' · ')}</small></span>
      {n ? <em class="ct-n">{n} nieuw</em> : null}
    </a>
  );
}

/** a file as a card: open it, or save it */
export const FileCard = ({ f, title }) => (
  <div class="fc act">
    <a class="fc-m" href={f.url} target="_blank" rel="noopener"><KindIcon kind={extKind(f.ext)} size={38} /><span class="m"><b>{title || f.name}</b><small>{[String(f.ext || '').toUpperCase(), fsize(f.size)].filter(Boolean).join(' · ')}</small></span></a>
    <IconBtn icon={I.Download} size={18} label="Downloaden" onClick={() => api.download ? api.download(f) : toast('Bestand gedownload')} />
  </div>
);
export const kindOf = (x) => (x.kind === 'file' && x.file ? extKind(x.file.ext) : x.kind);
export const kindWord = (x) => ({ folder: 'Map', module: 'Module', doc: 'Pagina', video: 'Weblecture', link: 'Website', quiz: 'Test', task: 'Opdracht', forum: 'Discussie', lti: 'Tool', file: x.file ? String(x.file.ext || '').toUpperCase() || 'Bestand' : 'Bestand' })[x.kind] || '';
export const itemMeta = (x) => (x.kind === 'video' ? durWords(x.video.sec) : x.kind === 'file' ? [String(x.file.ext || '').toUpperCase(), fsize(x.file.size)].filter(Boolean).join(' · ') : x.due ? `Tegen ${relDay(x.due)}` : x.kind === 'folder' && x.kids ? `${x.kids.length} onderdelen` : kindWord(x));

export const mailto = (list, subject) => `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(list.map((p) => p.email).filter(Boolean).join(';'))}${subject ? '&subject=' + encodeURIComponent(subject) : ''}`;
export const Source = ({ href, children }) => <p class="src">Bron: <a href={href} target="_blank" rel="noopener">{children || 'KU Leuven'}</a></p>;
