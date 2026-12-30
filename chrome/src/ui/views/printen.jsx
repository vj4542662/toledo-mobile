/* Printen: KU Leuven Print. First what you have and what waits, printing itself happens in a window on top. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { countPages, eur, MAX, PRICE, TAKES, TOPUP } from '../../data/print.js';
import { Btn, extKind, I, IconBtn, KindIcon, Modal, Note, Seg, Skel } from '../kit.jsx';
import { failed, Fix, Page, why } from '../parts.jsx';
import { api, mutate, prefs, toast, useData } from '../store.js';
import { cap, cx, dDate, dayDiff, fsize, hm, now, plural, relDay } from '../util.js';

const MIN = 6e4, pagesText = (n) => (n == null ? '' : plural(n, 'pagina', "pagina's"));
const when = (t) => (t ? `${dayDiff(t, now()) > -7 ? cap(relDay(t)) : dDate(t)}, ${hm(t)}` : '');
const cost = (o, pages) => pages * o.copies * (o.color === 'col' ? PRICE.col : PRICE.bw);
const kindOf = (name) => extKind(String(name || '').split('.').pop());

/** what PaperCut calls it, in Dutch */
const PAY = [[/print/i, 'Afgedrukt'], [/web payment|gateway|online/i, 'Opgeladen'], [/card/i, 'Code ingewisseld'], [/transfer/i, 'Doorgegeven'], [/refund/i, 'Terugbetaald'], [/initial/i, 'Beginsaldo'], [/adjust/i, 'Aangepast door KU Leuven']];
const payWord = (p) => (PAY.find(([re]) => re.test(p.type)) || [0, p.type])[1];

function Row({ d, word, set, items }) { return <div class="prt-o"><span>{word}</span><Seg label={word} value={d} onChange={set} items={items.map(([id, label]) => ({ id, label }))} /></div>; }
/** the window in which you print. files: what was dropped on the page */
function PrintWindow({ start, bal, onClose, onDone }) {
  const [files, setFiles] = useState([]), [o, setO] = useState({ color: 'bw', paper: 'A4', sides: '2', ...(prefs.get('print') || {}), copies: 1 }), [step, setStep] = useState(''), [res, setRes] = useState(null), [over, setOver] = useState(false), inp = useRef(null);
  const add = async (list) => {
    const no = [], ok = [];
    for (const f of list) {
      if (!TAKES.split(',').includes('.' + f.name.split('.').pop().toLowerCase())) { no.push(`${f.name} kan niet geprint worden. Kies een pdf, Word- of tekstbestand.`); continue; }
      if (f.size > MAX) { no.push(`${f.name} is te groot. Een bestand mag tot 55 MB zijn.`); continue; }
      ok.push({ f, pages: /\.pdf$/i.test(f.name) ? countPages(new Uint8Array(await f.arrayBuffer())) : 0 });
    }
    if (no.length) toast(no[0]);
    setFiles((l) => [...l, ...ok.filter((x) => !l.some((y) => y.f.name === x.f.name))]);
  };
  useEffect(() => { if (start && start.length) add(start); }, []);
  const put = (p) => setO((x) => ({ ...x, ...p })), all = files.length > 0 && files.every((x) => x.pages), pages = files.reduce((s, x) => s + x.pages, 0), price = cost(o, pages), short = all && bal != null && price > bal + 0.001, a3 = o.paper === 'A3';
  const send = async () => {
    const { copies, ...keep } = o; prefs.set('print', keep); setStep('Klaarzetten');
    try { setRes(await api.printer.print(files.map((x) => x.f), o, setStep)); onDone(); } catch (e) { failed(e, 'Versturen lukte niet.'); onDone(); }
    setStep('');
  };
  const close = () => { if (!step) onClose(); };
  if (res) {
    const bad = res.filter((r) => !r.ok);
    return (
      <Modal title={bad.length === res.length ? 'Dat is niet gelukt' : 'Verstuurd'} onClose={onClose} width={520} foot={<Btn kind="pri" onClick={onClose}>Klaar</Btn>}>
        <div class="rows">{res.map((r) => <div class="rw" key={r.doc}><KindIcon kind={kindOf(r.doc)} size={36} /><span class="m"><b>{r.doc}</b><small>{r.ok ? [r.pages ? pagesText(r.pages) : '', r.cost != null ? eur(r.cost) : '', r.ready ? '' : 'wordt nog verwerkt'].filter(Boolean).join(' · ') : r.text || 'KU Leuven Print kon dit document niet verwerken.'}</small></span><span class="e">{r.ok ? <I.CircleCheck size={20} class="prt-ok" /> : <I.TriangleAlert size={20} class="prt-no" />}</span></div>)}</div>
        {bad.length < res.length ? <Note icon={I.IdCard}><b>Ga nu naar een printer van KU Leuven.</b> Hou je studentenkaart voor de lezer en kies je document. Je betaalt pas als het afgedrukt is.</Note> : null}
      </Modal>
    );
  }
  return (
    <Modal title="Document printen" onClose={close} width={600} foot={<>
      <span class="prt-sum">{step ? <><i class="spin" />{step}</> : files.length ? <><b>{all ? `${pagesText(pages * o.copies)}, ongeveer ${eur(price)}` : 'De prijs zie je na het versturen'}</b><small>Je betaalt pas als het afgedrukt is</small></> : null}</span>
      <Btn kind="ghost" disabled={!!step} onClick={close}>Annuleren</Btn><Btn kind="pri" icon={I.Printer} disabled={!files.length || !!step} onClick={send}>Versturen</Btn></>}>
      <div class={cx('prt-drop', over && 'over', files.length && 'low')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); if (!step) add([...e.dataTransfer.files]); }}>
        {files.length ? null : <><I.Upload size={26} /><b>Sleep je bestanden hierheen</b><span>pdf, Word of tekst, tot 55 MB per bestand</span></>}
        <Btn small icon={files.length ? I.Plus : I.FolderOpen} disabled={!!step} onClick={() => inp.current.click()}>{files.length ? 'Nog een bestand' : 'Kies een bestand'}</Btn>
        <input ref={inp} type="file" multiple accept={TAKES} hidden onChange={(e) => { add([...e.currentTarget.files]); e.currentTarget.value = ''; }} />
      </div>
      {files.length ? <div class="prt-f">{files.map((x) => <div key={x.f.name}><KindIcon kind={kindOf(x.f.name)} size={38} /><span class="m"><b>{x.f.name}</b><small>{[x.pages ? pagesText(x.pages) : '', fsize(x.f.size)].filter(Boolean).join(' · ')}</small></span><IconBtn icon={I.X} size={17} label="Weghalen" disabled={!!step} onClick={() => setFiles(files.filter((y) => y !== x))} /></div>)}</div> : null}
      <div class={cx('prt-os', step && 'off')}>
        <Row word="Kleur" d={o.color} set={(color) => put({ color })} items={[['bw', 'Zwart-wit'], ['col', 'Kleur']]} />
        <Row word="Papier" d={o.paper} set={(paper) => put({ paper })} items={[['A4', 'A4'], ['A3', 'A3']]} />
        {a3 ? <div class="prt-o"><span>Zijden</span><span class="sub">Op A3 kan alleen enkelzijdig</span></div> : <Row word="Zijden" d={o.sides} set={(sides) => put({ sides })} items={[['2', 'Dubbelzijdig'], ['1', 'Enkelzijdig']]} />}
        <div class="prt-o"><span>Aantal keer</span><span class="prt-n"><IconBtn icon={I.Minus} size={16} label="Eén minder" disabled={o.copies < 2} onClick={() => put({ copies: o.copies - 1 })} /><b aria-live="polite">{o.copies}</b><IconBtn icon={I.Plus} size={16} label="Eén meer" disabled={o.copies > 98} onClick={() => put({ copies: o.copies + 1 })} /></span></div>
      </div>
      {short ? <Note tone="warn" icon={I.Wallet} action={<Btn small href={TOPUP} newTab>Opladen</Btn>}>Je saldo is {eur(bal)}. Dat is te weinig om dit af te drukken. Versturen kan al wel.</Note> : o.color === 'col' && files.length ? <p class="small sub prt-t">Pagina's zonder kleur in je document kunnen goedkoper zijn.</p> : null}
    </Modal>
  );
}

/** money to someone else. Nothing goes out before the second screen, which says to whom. */
function Give({ bal, onClose, onDone }) {
  const [a, setA] = useState(''), [to, setTo] = useState(''), [note, setNote] = useState(''), [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const v = Number(a.replace(',', '.')), good = /^\d+([.,]\d{1,2})?$/.test(a.trim()) && v > 0 && v <= bal, who = to.trim().toLowerCase(), okTo = /^[a-z]\d{7}$/.test(who);
  const run = async () => { setBusy(true); try { await api.printer.give(v, who, note.trim()); toast(`${eur(v)} doorgegeven aan ${who}`); onDone(); onClose(); } catch (e) { failed(e); onDone(); setBusy(false); } };
  return sure ? <Modal title="Klopt dit?" onClose={() => !busy && onClose()} width={440} foot={<><Btn kind="ghost" disabled={busy} onClick={() => setSure(false)}>Terug</Btn><Btn kind="pri" busy={busy} onClick={run}>Ja, doorgeven</Btn></>}><p>Je geeft <b>{eur(v)}</b> van je printsaldo aan <b>{who}</b>. Daarna blijft er {eur(bal - v)} over. Kijk het nummer goed na, want je kan dit hier niet terugdraaien.</p></Modal>
    : <Modal title="Saldo doorgeven" onClose={onClose} width={440} foot={<><Btn kind="ghost" onClick={onClose}>Annuleren</Btn><Btn kind="pri" disabled={!good || !okTo} onClick={() => setSure(true)}>Verder</Btn></>}><div class="form">
      <label><span>Hoeveel euro?</span><input inputMode="decimal" value={a} onInput={(e) => setA(e.currentTarget.value)} placeholder="Bijvoorbeeld 2,50" />{a && !good ? <small class="prt-w">{v > bal ? `Je hebt maar ${eur(bal)}.` : 'Vul een bedrag in, bijvoorbeeld 2,50.'}</small> : null}</label>
      <label><span>Aan wie?</span><input value={to} onInput={(e) => setTo(e.currentTarget.value)} placeholder="r-nummer, bijvoorbeeld r0123456" spellcheck={false} />{to.length > 7 && !okTo ? <small class="prt-w">Een r-nummer is de letter r met zeven cijfers.</small> : null}</label>
      <label><span>Boodschap (hoeft niet)</span><input value={note} maxLength={100} onInput={(e) => setNote(e.currentTarget.value)} /></label></div></Modal>;
}
function Code({ onClose, onDone }) {
  const [c, setC] = useState(''), [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { await api.printer.redeem(c.trim()); toast('Je code is ingewisseld'); onDone(); onClose(); } catch (e) { failed(e); setBusy(false); } };
  return <Modal title="Code inwisselen" onClose={onClose} width={420} foot={<><Btn kind="ghost" onClick={onClose}>Annuleren</Btn><Btn kind="pri" busy={busy} disabled={c.trim().length < 4} onClick={run}>Inwisselen</Btn></>}><div class="form"><label><span>De code op je printkaart</span><input value={c} onInput={(e) => setC(e.currentTarget.value)} spellcheck={false} autocomplete="off" /></label></div></Modal>;
}

const Lost = ({ q }) => <div class="prt-lost"><p>{why(q.err, true)}</p><Fix err={q.err} reload={q.reload} small /></div>;
function Waiting({ q, reload }) {
  const [ask, setAsk] = useState(''), [busy, setBusy] = useState(false);
  const drop = async (j) => { setBusy(true); try { await api.printer.drop(j); mutate('print:held', (l) => (l || []).filter((x) => x.id !== j.id)); toast('Verwijderd. Dit document wordt niet afgedrukt.'); reload(); } catch (e) { failed(e, 'Verwijderen lukte niet.'); } setBusy(false); setAsk(''); };
  if (q.err) return <Lost q={q} />; if (!q.data) return <Skel n={2} h={56} />;
  return q.data.length ? <div class="rows">{q.data.map((j) => <div class="rw" key={j.id}><KindIcon kind={kindOf(j.doc)} size={36} /><span class="m"><b>{j.doc}</b><small>{[pagesText(j.pages), j.how, when(j.t)].filter(Boolean).join(' · ')}</small></span><span class="e">{ask === j.id ? <>Niet afdrukken?<Btn small kind="danger" busy={busy} onClick={() => drop(j)}>Verwijderen</Btn><Btn small kind="ghost" onClick={() => setAsk('')}>Laten staan</Btn></> : <>{eur(j.cost)}{j.href ? <IconBtn icon={I.Trash2} size={17} label={`${j.doc} verwijderen`} onClick={() => setAsk(j.id)} /> : null}</>}</span></div>)}</div>
    : <p class="sub">Er wacht nu niets. Wat je verstuurt, staat hier tot je het aan een printer afdrukt.</p>;
}
function Past() {
  const [pay, setPay] = useState(false), h = useData('print:past', () => api.printer.history(), 5 * MIN), p = useData(pay ? 'print:pay' : null, () => api.printer.payments(), 5 * MIN), q = pay ? p : h;
  return (
    <section><div class="sec"><h2>Geschiedenis</h2><Seg label="Wat wil je zien?" value={pay ? 'p' : 'h'} onChange={(v) => setPay(v === 'p')} items={[{ id: 'h', label: 'Afgedrukt' }, { id: 'p', label: 'Saldo' }]} /></div>
      {q.err ? <Lost q={q} /> : !q.data ? <Skel n={3} h={56} /> : !q.data.length ? <p class="sub">Hier staat nog niets.</p>
        : <div class="rows">{pay ? p.data.map((x, i) => <div class="rw" key={i}><span class={cx('ki', 'prt-k', x.amount > 0 && 'plus')}>{x.amount > 0 ? <I.Plus size={18} /> : <I.Minus size={18} />}</span><span class="m"><b>{payWord(x)}</b><small>{[when(x.t), x.note].filter(Boolean).join(' · ')}</small></span><span class="e"><b class={x.amount > 0 ? 'prt-in' : ''}>{x.amount > 0 ? '+ ' : ''}{eur(x.amount)}</b><small class="prt-a">saldo {eur(x.after)}</small></span></div>)
          : h.data.map((x, i) => <div class="rw" key={i}><KindIcon kind={kindOf(x.doc)} size={36} /><span class="m"><b>{x.doc}</b><small>{[when(x.t), pagesText(x.pages), x.paper, x.two ? 'dubbelzijdig' : '', x.color ? `${x.color} in kleur` : '', x.state].filter(Boolean).join(' · ')}</small></span><span class="e">{x.free ? 'gratis' : eur(x.cost)}</span></div>)}</div>}
    </section>
  );
}
export function Printen() {
  const b = useData('print:bal', () => api.printer.balance(), 2 * MIN), held = useData('print:held', () => api.printer.held(), MIN), [win, setWin] = useState(''), [start, setStart] = useState(null), [over, setOver] = useState(false), bal = b.data ? b.data.bal : null;
  const fresh = () => { b.reload(); held.reload(); };
  // back from the page where you top up: the new amount
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') fresh(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const hasFile = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files'), openWith = (l) => { setStart(l); setWin('print'); };
  return (
    <div class={cx('prt', over && !win && 'over')} onDragOver={(e) => { if (hasFile(e)) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={(e) => { if (!hasFile(e)) return; e.preventDefault(); setOver(false); if (!win) openWith([...e.dataTransfer.files]); }}>
      <Page title="Printen" sub="Sleep een bestand op deze pagina, of kies er een" acts={<Btn kind="pri" icon={I.Printer} onClick={() => openWith(null)}>Document printen</Btn>}>
        <div class="prt-3">
          <section class="box"><h3>Je saldo</h3>{b.err ? <Lost q={b} /> : bal == null ? <Skel n={1} h={84} /> : <><b class="prt-big">{eur(bal)}</b><p class="sub">Genoeg voor {Math.max(0, Math.floor(bal / PRICE.bw + 0.001))} pagina's zwart-wit of {Math.max(0, Math.floor(bal / PRICE.col + 0.001))} in kleur</p></>}
            <div class="chips"><Btn small kind="pri" icon={I.Plus} href={TOPUP} newTab>Opladen</Btn><Btn small disabled={!bal} onClick={() => setWin('give')}>Doorgeven</Btn><Btn small kind="ghost" onClick={() => setWin('code')}>Code</Btn></div></section>
          <section class="box"><h3>Zo werkt het</h3><ol class="prt-how"><li><i>1</i>Verstuur je document</li><li><i>2</i>Hou je kaart voor een printer van KU Leuven</li><li><i>3</i>Kies je document en druk het af</li></ol></section>
          <section class="box"><h3>Al afgedrukt</h3>{b.data ? <><b class="prt-big">{b.data.pages ?? 0}</b><p class="sub">pagina's, in {plural(b.data.jobs ?? 0, 'document', 'documenten')}</p></> : b.err ? <p class="sub">Dat zie je na het aanmelden.</p> : <Skel n={1} h={84} />}</section>
        </div>
        <section><div class="sec"><h2>Klaar om af te drukken</h2></div><Waiting q={held} reload={fresh} /></section>
        <Past />
      </Page>
      {over && !win ? <div class="prt-over"><I.Upload size={30} /><b>Laat los om te printen</b></div> : null}
      {win === 'print' ? <PrintWindow start={start} bal={bal} onClose={() => setWin('')} onDone={fresh} /> : win === 'give' ? <Give bal={bal} onClose={() => setWin('')} onDone={fresh} /> : win === 'code' ? <Code onClose={() => setWin('')} onDone={fresh} /> : null}
    </div>
  );
}
