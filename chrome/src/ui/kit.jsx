/* Building blocks: icons, buttons, chips, menus, empty states. Every screen is made of these. */
import mark from '../assets/icon.svg';
import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as L from './icons.js';
import { cx, cvars, initials } from './util.js';

export const I = L;

export function Btn({ kind = 'soft', icon: Ic, children, href, onClick, disabled, small, class: c, title, newTab, busy, ...rest }) {
  const k = cx('btn', kind, small && 'sm', !children && 'ico', c);
  const body = <>{busy ? <i class="spin" /> : Ic ? <Ic size={small ? 15 : 17} /> : null}{children ? <span>{children}</span> : null}</>;
  if (href && !disabled) return <a class={k} href={href} onClick={onClick} title={title} aria-label={!children ? title : undefined} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>{body}</a>;
  return <button type="button" class={k} onClick={onClick} disabled={disabled || busy} title={title} aria-label={!children ? title : undefined} {...rest}>{body}</button>;
}

/** round icon button used in bars */
export function IconBtn({ icon: Ic, label, badge, on, onClick, href, size = 20, ...rest }) {
  const body = <><Ic size={size} />{badge ? <b class="bdg">{badge > 99 ? '99+' : badge}</b> : null}</>;
  const p = { class: cx('ib', on && 'on'), title: label, 'aria-label': label, onClick, ...rest };
  return href ? <a href={href} {...p}>{body}</a> : <button type="button" {...p}>{body}</button>;
}

export const Chip = ({ on, children, onClick, n, dot }) => (
  <button type="button" class={cx('chip', on && 'on')} onClick={onClick} aria-pressed={!!on}>{dot ? <i class="dot" style={cvars(dot)} /> : null}{children}{n ? <em>{n}</em> : null}</button>
);
export const Tag = ({ tone, children, icon: Ic }) => <span class={cx('tag', tone)}>{Ic ? <Ic size={13} /> : null}{children}</span>;

export function Seg({ items, value, onChange, label }) {
  return (
    <div class="seg" role="tablist" aria-label={label}>
      {items.map((it) => <button type="button" role="tab" aria-selected={it.id === value} class={cx(it.id === value && 'on')} onClick={() => onChange(it.id)}>{it.icon ? <it.icon size={16} /> : null}{it.label}{it.n ? <em>{it.n}</em> : null}</button>)}
    </div>
  );
}

export const Avatar = ({ name, size = 34, me, color, src }) => (
  <span class={cx('av', me && 'me')} style={{ width: size, height: size, fontSize: Math.round(size * 0.38), ...(color ? cvars(color) : {}) }} aria-hidden="true">{initials(name).toUpperCase()}{src ? <img src={src} alt="" onError={(e) => e.currentTarget.remove()} /> : null}</span>
);
/** Toledo's own mark, the one of the phone app */
export const Logo = ({ size = 34 }) => <i class="logo" style={{ width: size, height: size }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: mark }} />;
export const Dot = ({ c }) => <i class="dot" style={cvars(c)} />;

export function Empty({ icon: Ic = L.Inbox, title, children, action }) {
  return <div class="empty"><span class="empty-i"><Ic size={26} /></span><b>{title}</b>{children ? <p>{children}</p> : null}{action}</div>;
}
export const Skel = ({ n = 5, h = 52 }) => <div class="skel" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i style={{ height: h, animationDelay: `${i * 70}ms` }} />)}</div>;

/** a quiet explanation, folded open on demand */
export function Explain({ title, children, open: o0 = false }) {
  const [open, set] = useState(o0);
  return (
    <div class={cx('expl', open && 'open')}>
      <button type="button" onClick={() => set(!open)} aria-expanded={open}><L.HelpCircle size={17} /><span>{title}</span><L.ChevronDown size={16} class="chev" /></button>
      {open ? <div class="expl-b">{children}</div> : null}
    </div>
  );
}
export const Note = ({ icon: Ic = L.Info, tone, children, action }) => <div class={cx('note', tone)}><Ic size={18} /><div class="note-t">{children}</div>{action}</div>;

/** a setting: what it is, a few words about it, and the thing to press */
export const Opt = ({ t, s, children }) => <div class="opt"><span class="m"><b>{t}</b>{s ? <small>{s}</small> : null}</span>{children}</div>;
export const Switch = ({ on, onChange, label }) => <button type="button" class={'sw' + (on ? ' on' : '')} role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;

/** floating menu under a button; closes on a click outside or Escape */
export function Pop({ button, children, align = 'right', class: c, width }) {
  const [open, set] = useState(false);
  const box = useRef(null), pop = useRef(null);
  // stays inside the panel it belongs to: turns to the other side, or opens upwards, when there is no room
  useLayoutEffect(() => {
    const e = pop.current;
    if (!open || !e) return undefined;
    const fit = () => {
      e.style.cssText = width ? `width:${width}px` : '';
      const b = box.current.getBoundingClientRect(), r = e.getBoundingClientRect(), inside = box.current.closest('.scroll,.page,.crs,.modal');
      const p = (inside || document.documentElement).getBoundingClientRect(), left = Math.max(p.left, 0) + 8, right = Math.min(p.right, innerWidth) - 8, low = Math.min(inside ? p.bottom : innerHeight, innerHeight) - 8;
      let x = align === 'right' ? b.right - r.width : b.left;
      if (x < left) x = Math.min(b.left, right - r.width);
      if (x + r.width > right) x = Math.max(left, b.right - r.width);
      e.style.left = x - b.left + 'px'; e.style.right = 'auto';
      if (b.bottom + 8 + r.height > low && b.top - 8 - r.height > Math.max(p.top, 0)) { e.style.top = 'auto'; e.style.bottom = 'calc(100% + 8px)'; }
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(e);
    return () => ro.disconnect();
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const off = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current || !e.composedPath().includes(box.current)) set(false); };
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off, true);
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off, true); };
  }, [open]);
  return (
    <div class="pop-w" ref={box}>
      {button({ open, toggle: () => set(!open) })}
      {open ? <div class={cx('pop', align, c)} ref={pop} role="menu">{typeof children === 'function' ? children(() => set(false)) : children}</div> : null}
    </div>
  );
}
export const MenuItem = ({ icon: Ic, children, sub, onClick, href, danger, on, newTab }) => {
  const p = { class: cx('mi', danger && 'danger', on && 'on'), role: 'menuitem', onClick };
  const body = <>{Ic ? <Ic size={18} /> : null}<span class="mi-t"><b>{children}</b>{sub ? <small>{sub}</small> : null}</span>{on ? <L.Check size={16} /> : null}</>;
  return href ? <a {...p} href={href} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}>{body}</a> : <button type="button" {...p}>{body}</button>;
};

/** a dialog in the middle of the screen */
export function Modal({ title, children, onClose, width = 560, foot }) {
  const el = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    const f = el.current && el.current.querySelector('input,textarea,button.pri');
    if (f) f.focus();
    return () => window.removeEventListener('keydown', k, true);
  }, []);
  return (
    <div class="modal-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="modal" ref={el} style={{ width }} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><IconBtn icon={L.X} label="Sluiten" onClick={onClose} /></header>
        <div class="modal-b">{children}</div>
        {foot ? <footer>{foot}</footer> : null}
      </div>
    </div>
  );
}

/** search box inside a list */
export const Find = ({ value, onInput, placeholder }) => (
  <label class="find"><L.Search size={16} /><input value={value} onInput={(e) => onInput(e.currentTarget.value)} placeholder={placeholder} spellcheck={false} />{value ? <button type="button" onClick={() => onInput('')} aria-label="Wissen"><L.X size={14} /></button> : null}</label>
);

export const Progress = ({ v, c }) => <span class="prog"><i style={{ width: `${Math.max(0, Math.min(100, v))}%`, ...(c ? { background: c } : {}) }} /></span>;

/** the icon of a file or a content item, coloured by what it is */
const KIND = {
  folder: [L.Folder, '#5d7f8d'], module: [L.Layers, '#5d7f8d'], doc: [L.FileText, '#1f6f8b'], pdf: [L.FileText, '#c8564b'], slides: [L.Presentation, '#cf7a32'], sheet: [L.Sheet, '#3a8f63'],
  word: [L.FileText, '#3f73b8'], image: [L.Image, '#8a63b8'], video: [L.Play, '#1f6f8b'], audio: [L.AudioLines, '#8a63b8'], zip: [L.Archive, '#7b7466'], link: [L.Link, '#4a86a8'], quiz: [L.ListChecks, '#8a63b8'], task: [L.PenLine, '#b0588b'],
  forum: [L.MessagesSquare, '#3a8f83'], lti: [L.Puzzle, '#6a7f35'], file: [L.File, '#66777e'], announcement: [L.Megaphone, '#1f6f8b'], gradebook: [L.Award, '#8a63b8'], due: [L.Clock, '#cf7a32'], advalvas: [L.Newspaper, '#66777e'], content: [L.FileText, '#3a8f63'], course: [L.Book, '#5d7f8d'], other: [L.Bell, '#66777e'],
};
export const KindIcon = ({ kind, size = 34 }) => { const [Ic, c] = KIND[kind] || KIND.file; return <span class="ki" style={{ '--k': c, width: size, height: size }}><Ic size={Math.round(size * 0.53)} /></span>; };
export const extKind = (ext) => ({ pdf: 'pdf', ppt: 'slides', pptx: 'slides', key: 'slides', xls: 'sheet', xlsx: 'sheet', csv: 'sheet', doc: 'word', docx: 'word', txt: 'doc', png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', svg: 'image', webp: 'image', mp4: 'video', mov: 'video', webm: 'video', m4v: 'video', mp3: 'audio', wav: 'audio', m4a: 'audio', zip: 'zip', rar: 'zip', '7z': 'zip' }[String(ext || '').toLowerCase()] || 'file');

/** text with the searched words marked */
/** the words you searched for in a colour; `whole` = only the exact phrase */
export function Mark({ text, q, whole }) {
  const s = String(q || '').trim(), w = (whole ? [s] : s.split(/\s+/)).filter((x) => x.length > 1);
  if (!w.length) return <>{text}</>;
  const re = new RegExp(`(${w.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return <>{String(text).split(re).map((p, i) => (i % 2 ? <mark>{p}</mark> : <Fragment>{p}</Fragment>))}</>;
}

/** keeps a scroll position per key, so going back lands where you were */
const pos = new Map();
export function Scroll({ id, class: c, children, ...rest }) {
  const el = useRef(null);
  useLayoutEffect(() => { if (el.current) el.current.scrollTop = pos.get(id) || 0; }, [id]);
  return <div class={cx('scroll', c)} ref={el} onScroll={(e) => pos.set(id, e.currentTarget.scrollTop)} {...rest}>{children}</div>;
}
