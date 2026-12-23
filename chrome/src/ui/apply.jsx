/* What the screens to apply for something at KU Loket share: your choices on the left and what they give on the right, rows to tick, files to add,
   and a last question before something is sent. */
import { useRef, useState } from 'preact/hooks';
import { Btn, I, IconBtn, Modal, Note } from './kit.jsx';
import { why } from './parts.jsx';
import { H, toast } from './store.js';
import { cx } from './util.js';

export const Duo = ({ title, sub, acts, left, children }) => (
  <div class="lf sr">
    <header class="lf-h"><a class="ib" href={H('/loket')} title="Terug naar KU Loket" aria-label="Terug"><I.ArrowLeft size={20} /></a><div class="m"><h1>{title}</h1>{sub ? <small>{sub}</small> : null}</div>{acts}</header>
    <div class="sr-b apf"><div class="sr-l scroll">{left}</div><div class="ap-r scroll">{children}</div></div>
  </div>
);
/** a choice on the left: an application you made, a period, a facility */
export const Item = ({ t, s, on, onClick, icon: Ic, children }) => <button type="button" class={cx('ap-i', on && 'on')} aria-pressed={!!on} onClick={onClick}>{Ic ? <Ic size={18} /> : null}<span class="m"><b>{t}</b>{s ? <small>{s}</small> : null}</span>{children}</button>;
/** one of several (or, with many, any number of them) */
export const Tick = ({ t, s, on, off, many, onClick, children }) => <button type="button" class={cx('sr-o', many && 'sq', on && 'on')} role={many ? 'checkbox' : 'radio'} aria-checked={!!on} disabled={off} onClick={onClick}><i>{many ? <I.Check size={13} /> : null}</i><span class="m"><b>{t}</b>{s ? <small>{s}</small> : null}</span>{children}</button>;
export const Step = ({ n, t, children, need }) => <section class="ap-s"><h2>{n ? <em>{n}</em> : null}{t}{need ? <span class="fm-e">{need}</span> : null}</h2>{children}</section>;

const OK = /\.(pdf|docx?|xlsx?|jpe?g|png|gif|txt)$/i, MB = 1048576;
/** KU Loket puts the name of a file in a header and only takes western letters there; a Mac writes é as two signs */
const named = (f) => { const n = f.name.normalize('NFC').replace(/[^\x20-\x7e\xa0-\xff]|\|/g, '_'); return n === f.name ? f : new File([f], n, { type: f.type }); };
/** the files with an application (full: no more may be added). list = already there, fresh = [{ file, kind }] still to be sent, kinds = [[code, name]] */
export function Files({ list = [], fresh, setFresh, kinds, onRemove, href, text = 'Bestand toevoegen', max = 10, types = OK, hint, locked, full, longest }) {
  const el = useRef(null), [busy, setBusy] = useState(''), kindT = (k) => (kinds.find((x) => x[0] === k) || [])[1] || '';
  const add = (l) => {
    const ok = [], bad = [...l].map((f) => (!types.test(f.name) ? `${f.name}: dit soort bestand neemt KU Loket niet aan.` : f.size > max * MB ? `${f.name} is groter dan ${max} MB.` : longest && f.name.length > longest ? `De naam van ${f.name} is te lang. KU Loket neemt hoogstens ${longest} tekens.` : [...list, ...fresh.map((x) => x.file)].some((x) => x.name === named(f).name) ? `${f.name} staat er al bij.` : (ok.push(named(f)), ''))).find(Boolean);
    if (bad) toast(bad); if (ok.length) setFresh([...fresh, ...ok.map((file) => ({ file, kind: (kinds[0] || [''])[0] }))]);
  };
  const drop = async (f) => { setBusy(f.id); try { await onRemove(f); } catch (e) { toast(why(e)); } setBusy(''); };
  return (
    <div class="ap-f">
      {list.map((f) => <div class="ap-d" key={f.id}><I.FileText size={19} /><span class="m">{href ? <a href={href(f)} target="_blank" rel="noopener">{f.name}</a> : <b>{f.name}</b>}{kindT(f.kind) ? <small>{kindT(f.kind)}</small> : null}</span>{onRemove && !locked ? busy === f.id ? <i class="spin" /> : <IconBtn icon={I.Trash2} size={17} label={`${f.name} weghalen`} onClick={() => drop(f)} /> : null}</div>)}
      {fresh.map((x, i) => <div class="ap-d ap-n" key={x.file.name}><I.FileUp size={19} /><span class="m"><b>{x.file.name}</b><small>Wordt mee verstuurd</small></span>{kinds.length > 1 ? <select aria-label="Soort document" value={x.kind} onChange={(e) => setFresh(fresh.map((y, k) => (k === i ? { ...y, kind: e.currentTarget.value } : y)))}>{kinds.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select> : null}<IconBtn icon={I.X} size={17} label={`${x.file.name} weghalen`} onClick={() => setFresh(fresh.filter((y) => y !== x))} /></div>)}
      {locked || full ? null : <button type="button" class="ap-u" onClick={() => el.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}><I.Upload size={18} /><span><b>{text}</b><small>{hint || `Sleep het hierheen of kies het. Pdf, Word, Excel of foto, hoogstens ${max} MB.`}</small></span></button>}
      <input ref={el} type="file" multiple hidden onChange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} />
    </div>
  );
}
/** the last question before something is sent, cancelled or thrown away. run may fail: then the reason stays in the window */
export function Sure({ title, children, button, run, onClose, back = 'Annuleren', width = 460 }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(null);
  const go = async () => { setBusy(true); setErr(null); try { await run(); onClose(); } catch (e) { setErr(e); setBusy(false); } };
  return <Modal title={title} width={width} onClose={() => !busy && onClose()} foot={<><Btn kind="ghost" onClick={onClose} disabled={busy}>{back}</Btn><Btn kind="pri" busy={busy} onClick={go}>{button}</Btn></>}>{children}{err ? <Note tone="bad" icon={I.TriangleAlert}><b>Dat is niet gelukt.</b> {why(err)}</Note> : null}</Modal>;
}
