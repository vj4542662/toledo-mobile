/* Handing in an assignment without leaving the page: drop your files on it, check, hand in, and the proof stays there.
   What only Toledo's own page can do (questions, a group, a password) still goes there. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Sure } from '../apply.jsx';
import { Copy } from '../form.jsx';
import { Btn, I, IconBtn, Note, Skel } from '../kit.jsx';
import { Html } from '../parts.jsx';
import { api, mutate, refresh, toast, useData } from '../store.js';
import { cap, cx, dayNum, dow, fsize, hm, month, now, plural, words } from '../util.js';
import { saveText } from './agenda.jsx';

/** why an assignment has to be handed in on Toledo's own page */
const THERE = {
  vragen: 'Deze opdracht heeft vragen die je op het scherm van Toledo zelf beantwoordt.', groep: 'Een groepsopdracht dien je in op het scherm van Toledo zelf.', tijd: 'Voor deze opdracht loopt de tijd zodra je begint. Je maakt ze daarom op het scherm van Toledo zelf.',
  beveiligd: 'Deze opdracht vraagt een wachtwoord of een beveiligde browser. Dat kan alleen op het scherm van Toledo zelf.', opmaak: 'Je bent op Toledo al aan een tekst met opmaak begonnen. Werk die daar af, dan gaat er niets verloren.',
};
const when = (t) => `${dow(t)} ${dayNum(t)} ${month(t)} ${new Date(t).getFullYear()} om ${hm(t)}`;
/** what you had chosen, for when you close the assignment and come back */
const held = new Map();

const proof = (c, x, r) => [`Ingediend op ${when(r.on)}`, '', `Vak: ${[c.title, c.code].filter(Boolean).join(', ')}`, `Opdracht: ${x.title}`, r.receipt ? `Ontvangstbewijs van Toledo: ${r.receipt}` : '', ...(r.files.length ? ['', 'Bestanden:', ...r.files.map((f) => `- ${f.name}${f.size ? ` (${fsize(f.size)})` : ''}`)] : []), ...(r.text ? ['', 'Tekst:', r.text] : [])].filter((l, i, a) => l || a[i - 1]).join('\n');
/** one time you handed in: when, what, and Toledo's own number for it */
function Receipt({ c, x, r, n, of, fresh }) {
  return (
    <section class={cx('oi-r', fresh && 'oi-n')} aria-live={fresh ? 'polite' : undefined}>
      <header><I.CircleCheck size={22} /><div class="m"><b>{fresh ? 'Je opdracht is ingediend' : of > 1 ? `Poging ${n} ingediend` : 'Ingediend'}</b><small>{cap(when(r.on))}{r.late ? ', te laat' : ''}</small></div>{r.score ? <span class="oi-p">{r.score}</span> : null}</header>
      {r.files.map((f) => <div class="oi-f" key={f.name}><I.FileText size={17} />{f.url ? <a class="lk m" href={f.url} target="_blank" rel="noopener">{f.name}</a> : <span class="m">{f.name}</span>}{f.size ? <small>{fsize(f.size)}</small> : null}</div>)}
      {r.html ? <div class="oi-t"><Html html={r.html} at={{ pk: c.pk }} /></div> : null}
      <footer>{r.receipt ? <span class="m">Ontvangstbewijs <code>{r.receipt}</code><Copy text={r.receipt} label="Nummer kopiëren" /></span> : <span class="m">Toledo gaf er geen ontvangstbewijs bij.</span>}<Btn small icon={I.Download} onClick={() => { if (saveText(`Bewijs ${x.title.replace(/[\\/:*?"<>|]+/g, ' ')}.txt`, proof(c, x, r))) toast('Bewijs bewaard bij je downloads'); }}>Bewijs bewaren</Btn></footer>
    </section>
  );
}

function Form({ c, x, s, due, onDone, id }) {
  const h = held.get(id) || {}, [files, setFiles] = useState(h.files || []), [keep, setKeep] = useState(h.keep || (s.draft ? s.draft.raw : [])), [text, setText] = useState(h.text != null ? h.text : s.draft ? s.draft.text : ''), [typing, setTyping] = useState(!!text || !s.files);
  const [ask, setAsk] = useState(false), [far, setFar] = useState(null), [over, setOver] = useState(false), pick = useRef(null), box = useRef(null);
  const some = files.length + keep.length > 0 || !!text.trim(), late = due && due < now(), n = s.sent.length + 1, name = (f) => (f.fileName || f.name || (f.file && f.file.fileName) || 'Bestand');
  useEffect(() => { held.set(id, { files, keep, text }); }, [files, keep, text]);
  useEffect(() => { if (!files.length && !(text.trim() && !s.draft)) return undefined; const f = (e) => { e.preventDefault(); }; window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f); }, [files.length, !text.trim()]);
  const add = (l) => {
    const now0 = [...files.map((f) => f.name), ...keep.map(name)], bad = [], ok = [];
    for (const f of l) { if (!f.size) bad.push(`${f.name} is leeg of een map.`); else if (s.max && f.size > s.max) bad.push(`${f.name} is te groot. Toledo neemt hoogstens ${fsize(s.max)}.`); else if (now0.includes(f.name) || ok.some((y) => y.name === f.name)) bad.push(`Er staat al een bestand met de naam ${f.name}.`); else ok.push(f); }
    if (bad.length) toast(bad[0]); if (ok.length) setFiles((v) => [...v, ...ok]);
  };
  const put = useRef(add); put.current = add;
  // the whole page of the assignment takes your file, not only the box
  useEffect(() => {
    const el = box.current && box.current.closest('.sh-b'); if (!el || !s.files) return undefined;
    const has = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files'), on = (e) => { if (!has(e)) return; e.preventDefault(); setOver(true); }, off = (e) => { if (!el.contains(e.relatedTarget)) setOver(false); }, drop = (e) => { if (!has(e)) return; e.preventDefault(); setOver(false); put.current(e.dataTransfer.files); };
    el.addEventListener('dragover', on); el.addEventListener('dragleave', off); el.addEventListener('drop', drop);
    return () => { el.removeEventListener('dragover', on); el.removeEventListener('dragleave', off); el.removeEventListener('drop', drop); };
  }, [s.files]);
  const send = async () => { setFar(['Beginnen', 0]); try { const r = await api.submitTask(c.pk, s, { files, keep, text }, (t, p) => setFar([t, p])); held.delete(id); setFiles([]); setText(''); onDone(r); } finally { setFar(null); } };
  return (
    <section class="oi" ref={box}>
      {s.draft ? <p class="sub oi-s">Je was hier al aan begonnen op Toledo. Wat er toen in stond, staat hier klaar.</p> : null}
      {s.files ? <>
        {keep.map((f) => <div class="oi-f" key={'k' + name(f)}><I.FileText size={17} /><span class="m">{name(f)}<small>Staat al klaar op Toledo</small></span><IconBtn icon={I.X} size={16} label={`${name(f)} weghalen`} onClick={() => setKeep(keep.filter((y) => y !== f))} /></div>)}
        {files.map((f) => <div class="oi-f" key={f.name}><I.FileUp size={17} /><span class="m">{f.name}</span><small>{fsize(f.size)}</small><IconBtn icon={I.X} size={16} label={`${f.name} weghalen`} onClick={() => setFiles(files.filter((y) => y !== f))} /></div>)}
        <button type="button" class={cx('oi-d', over && 'over', files.length + keep.length > 0 && 'low')} onClick={() => pick.current.click()}><I.Upload size={files.length + keep.length ? 18 : 24} /><b>{over ? 'Laat maar los' : files.length + keep.length ? 'Nog een bestand toevoegen' : 'Sleep je bestand hierheen'}</b>{files.length + keep.length ? null : <small>of klik om het te kiezen{s.max ? `, hoogstens ${fsize(s.max)}` : ''}</small>}</button>
        <input ref={pick} type="file" multiple hidden onChange={(e) => { add([...e.currentTarget.files]); e.currentTarget.value = ''; }} />
      </> : null}
      {s.text ? typing ? <label class="oi-w"><span>{s.files ? 'Tekst bij je inzending' : 'Je tekst'}</span><textarea rows={s.files ? 4 : 10} value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder="Typ of plak hier je tekst" />{text.trim() ? <small>{plural(words(text).length, 'woord', 'woorden')}</small> : null}</label> : <Btn kind="ghost" small icon={I.PenLine} onClick={() => setTyping(true)}>Tekst toevoegen</Btn> : null}
      {late ? <Note tone="warn" icon={I.TriangleAlert}>De deadline is voorbij. Indienen kan nog, maar je docent ziet dat het te laat is.</Note> : null}
      {s.safe ? <p class="sub small">SafeAssign kijkt na het indienen na of er tekst in staat die ook elders te vinden is.</p> : null}
      <div class="go"><Btn kind="pri" icon={I.Send} disabled={!some} onClick={() => setAsk(true)}>Indienen</Btn><span class="sub small">{s.tries ? (s.tries === 1 ? 'Je kan één keer indienen.' : `Dit wordt poging ${n} van ${s.tries}.`) : 'Je kan zo vaak indienen als je wil.'}</span></div>
      {ask ? <Sure title="Deze opdracht indienen?" button={far ? 'Bezig met indienen' : 'Indienen'} onClose={() => setAsk(false)} run={send}>
        <p>Je docent ziet dit meteen. Je kan het daarna niet meer terugnemen{s.tries && s.left <= 1 ? ', en dit is je laatste poging' : ''}.</p>
        <ul class="oi-l">{[...keep.map((f) => [name(f), 0]), ...files.map((f) => [f.name, f.size])].map(([t, z]) => <li key={t}><I.FileText size={16} /><span class="m">{t}</span>{z ? <small>{fsize(z)}</small> : null}</li>)}{text.trim() ? <li><I.PenLine size={16} /><span class="m">Je tekst</span><small>{plural(words(text).length, 'woord', 'woorden')}</small></li> : null}</ul>
        {far ? <div class="oi-b" role="status"><span>{far[0]}</span><i><b style={{ width: `${Math.round(far[1] * 100)}%` }} /></i></div> : null}
      </Sure> : null}
    </section>
  );
}

/** t: what Task knows about the assignment; there: the button to Toledo's own page */
export function HandIn({ c, x, t, there }) {
  const id = `sub:${c.pk}:${x.id}`, { data: s, loading, err } = useData(`~${id}`, () => api.assignment(c.pk, x.id, t.col), 6e4), [fresh, setFresh] = useState(''), [again, setAgain] = useState(false);
  if (loading) return <Skel n={2} h={70} />;
  if (err || !s) return there();
  const l = s.sent, due = t.due || x.due, stop = s.left < 1 ? 'Je hebt al je pogingen gebruikt.' : due && due < now() && s.noLate ? 'De deadline is voorbij en te laat indienen kan niet bij deze opdracht.' : '', own = !s.why && !t.group;
  const done = (r) => {
    setFresh(r.id); setAgain(false); mutate(`~${id}`, (v) => ({ ...v, draft: null, sent: [r, ...v.sent.filter((y) => y.id !== r.id)], left: Math.max(0, v.left - 1) }));
    mutate('cont:' + c.pk, (v) => { const f = (y) => (y.id === x.id ? { ...y, state: 'done', task: { ...y.task, used: ((y.task && y.task.used) || 0) + 1, sent: true, on: r.on } } : y.kids ? { ...y, kids: y.kids.map(f) } : y); return v && v.map(f); });
    if (api.task) refresh(`task:${c.pk}:${x.id}`, () => api.task(c.pk, x.id)).catch(() => {});
  };
  return (
    <>
      {l.map((r, i) => <Receipt key={r.id} c={c} x={x} r={r} n={l.length - i} of={l.length} fresh={r.id === fresh} />)}
      {stop ? (l.length ? null : <Note icon={I.Lock}>{stop}</Note>) : !own ? there(THERE[t.group ? 'groep' : s.why]) : l.length && !again ? <div class="go"><Btn icon={I.Upload} onClick={() => setAgain(true)}>Opnieuw indienen</Btn><span class="sub small">{s.tries ? `Je hebt nog ${plural(s.left, 'poging', 'pogingen')}.` : 'Je mag nog eens indienen.'}</span></div> : <Form key={l.length} id={id} c={c} x={x} s={s} due={due} onDone={done} />}
      {own && !stop ? <p class="sub small oi-o">Liever op Toledo zelf? <a class="lk" href={api.taskUrl ? api.taskUrl(c.pk, x) : undefined}>Open de opdracht daar</a>.</p> : null}
    </>
  );
}
