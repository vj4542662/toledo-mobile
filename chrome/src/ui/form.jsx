/* Forms for what you change at KU Loket: a window with a few fields, a list that helps you type, and the bar that says something is not saved yet. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Btn, I, IconBtn, Modal, Note } from './kit.jsx';
import { why } from './parts.jsx';
import { H, toast } from './store.js';
import { cx } from './util.js';

/** the way back to the page with everything of KU Loket */
export const ToLoket = () => <Btn icon={I.ArrowLeft} href={H('/loket')}>KU Loket</Btn>;
export const Copy = ({ text, label = 'Kopiëren' }) => <IconBtn icon={I.Copy} size={17} label={label} onClick={() => navigator.clipboard.writeText(text).then(() => toast('Gekopieerd'), () => toast('Kopiëren lukte niet'))} />;
/** a few facts under each other; what is empty is left out */
export const Facts = ({ list }) => <dl class="fm-f">{list.filter((x) => x && x[1]).map(([t, v, copy]) => <div key={t}><dt>{t}</dt><dd>{v}{copy ? <Copy text={copy} label={`${t} kopiëren`} /> : null}</dd></div>)}</dl>;
/** a block on such a page: what stands there now, and the button to change it */
export const Card = ({ title, onEdit, edit = 'Wijzigen', lock, children, class: c }) => <div class={cx('fm-c', c)}><header><h3>{title}</h3>{onEdit ? <Btn small icon={I.Pencil} onClick={onEdit}>{edit}</Btn> : lock ? <span class="fm-l" title={lock}><I.Lock size={14} />{lock}</span> : null}</header>{children}</div>;

/* ---- what may be typed */
export const okMail = (v) => /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]{2,}$/.test(v), okTel = (v) => /^[0-9. /()+-]*$/.test(v) && v.replace(/\D/g, '').length >= 8;
export const must = (t) => (v) => (String(v || '').trim() ? '' : t || 'Vul dit in.');

/** one field. type: text, select (with opts), area, or a component of your own (with render) */
export function Field({ f, v, set, bad }) {
  const p = { value: v, onInput: (e) => set(e.currentTarget.value), 'aria-invalid': !!bad, ...(f.auto ? { autocomplete: f.auto } : {}), placeholder: f.ph || '' };
  return (
    <label class={cx(f.half && 'fm-h', bad && 'bad')}><span>{f.t}{f.opt ? <em> (hoeft niet)</em> : null}</span>
      {f.render ? f.render(v, set) : f.type === 'select' ? <select {...p}>{f.opts.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select> : f.type === 'area' ? <textarea rows={f.rows || 4} {...p} /> : <input type={f.type || 'text'} spellcheck={false} {...p} />}
      {bad ? <small class="fm-e">{bad}</small> : f.hint ? <small>{f.hint}</small> : null}
    </label>
  );
}
/** a window to change a few fields at once. save gets only what changed; what KU Loket says when it refuses stays in the window */
export function Edit({ title, intro, base, fields, save, onClose, width = 540, done = 'Bewaard', button = 'Bewaren', always, onChange, children }) {
  const [v, setV] = useState(base), [busy, setBusy] = useState(false), [tried, setTried] = useState(false), [err, setErr] = useState(null);
  useEffect(() => { if (onChange) onChange(v); }, [v]);
  const list = typeof fields === 'function' ? fields(v) : fields, wrong = Object.fromEntries(list.filter((f) => f.bad).map((f) => [f.k, f.bad(v[f.k], v)]).filter(([, m]) => m)), diff = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== base[k]));
  const go = async (e) => {
    e.preventDefault(); setTried(true); if (Object.keys(wrong).length) return; if (!always && !Object.keys(diff).length) { onClose(); return; }
    setBusy(true); setErr(null);
    try { await save(always ? v : diff); toast(done); onClose(); } catch (x) { setErr(x); setBusy(false); }
  };
  return (
    <Modal title={title} onClose={() => !busy && onClose()} width={width} foot={<><Btn kind="ghost" onClick={onClose} disabled={busy}>Annuleren</Btn><Btn kind="pri" busy={busy} onClick={go}>{button}</Btn></>}>
      {intro ? <div class="fm-i">{intro}</div> : null}
      <form class="form fm" onSubmit={go}>{list.map((f) => <Field key={f.k} f={f} v={v[f.k]} bad={tried && wrong[f.k]} set={(x) => setV((o) => ({ ...o, ...(f.put ? f.put(x, o) : { [f.k]: x }) }))} />)}<button type="submit" hidden /></form>
      {children}
      {err ? <Note tone="bad" icon={I.TriangleAlert}><b>Niet bewaard.</b> {why(err)}</Note> : null}
    </Modal>
  );
}

/** type a few letters and choose; look(text) gives the list, show(x) its name. free = what you type may also stay as it is */
export function Combo({ value, look, show, onPick, onText, min = 2, placeholder, none = 'Niets gevonden' }) {
  const [t, setT] = useState(value), [l, setL] = useState(null), [i, setI] = useState(0), [open, setOpen] = useState(false), n = useRef(0), own = useRef(false);
  useEffect(() => { if (own.current) own.current = false; else setT(value); }, [value]); // what you are typing stays, also when it makes the choice before it go away
  const type = (x) => {
    setT(x); setI(0); if (onText && onText(x) !== false) own.current = true; const me = ++n.current; if (x.trim().length < min) { setL(null); setOpen(false); return; }
    setTimeout(() => { if (me !== n.current) return; look(x.trim()).then((r) => { if (me === n.current) { setL(r); setOpen(true); } }, () => { if (me === n.current) setL(null); }); }, 220);
  };
  const pick = (x) => { n.current++; setOpen(false); setT(show(x)); onPick(x); };
  const key = (e) => { if (!open || !l || !l.length) return; if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % l.length); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((i + l.length - 1) % l.length); } else if (e.key === 'Enter') { e.preventDefault(); pick(l[i]); } else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
  return (
    <div class="fm-b" onKeyDownCapture={key}>
      <input value={t} onInput={(e) => type(e.currentTarget.value)} onBlur={() => setTimeout(() => setOpen(false), 160)} placeholder={placeholder} autocomplete="off" spellcheck={false} role="combobox" aria-expanded={open} />
      {open && l ? <ul role="listbox">{l.length ? l.map((x, k) => <li key={show(x)} role="option" aria-selected={k === i} class={cx(k === i && 'on')} onPointerDown={(e) => { e.preventDefault(); pick(x); }}>{show(x)}</li>) : <li class="no">{none}</li>}</ul> : null}
    </div>
  );
}

/** says that you changed something that is not saved yet; stays in sight while you scroll */
export const SaveBar = ({ title, sub = 'Nog niet bewaard', undo = 'Ongedaan maken', save = 'Bewaren', busy, off, onUndo, onSave }) => <div class="sr-s fm-s"><span class="m"><b>{title}</b><small>{sub}</small></span><Btn kind="ghost" onClick={onUndo} disabled={busy}>{undo}</Btn><Btn kind="pri" onClick={onSave} busy={busy} disabled={off}>{save}</Btn></div>;
/** KU Leuven or another school of the association: only when you are enrolled at more than one */
export const School = ({ list, cur, onPick }) => (list.length > 1 ? <nav class="chips" aria-label="Instelling">{list.map((x, i) => <button type="button" key={x.at.id} class={cx('chip', i === cur && 'on')} onClick={() => onPick(i)}>{x.at.t}</button>)}</nav> : null);
