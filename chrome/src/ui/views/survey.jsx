/* The survey about your courses (KU Loket 0171): the questionnaires on the left, the questions on the right. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Btn, Empty, Explain, I, Note, Skel } from '../kit.jsx';
import { Duo, Item, Sure } from '../apply.jsx';
import { Oops, why } from '../parts.jsx';
import { api, go, H, mutate, toast, useData } from '../store.js';
import { cx } from '../util.js';

const AT = '/loket/zr_0171', KEY = '~bevraging', MOST = 1000;
/** what you filled in stays while this tab is open, and is never written to the disk */
const DRAFT = new Map();
const name = (x) => x.who || 'Alle docenten';

function Scale({ q, v, set }) {
  const wide = q.opts.some((o) => o.t.length > 14);
  return <div class={cx('bv-o', wide && 'wide')} role="radiogroup" aria-label={q.t}>{q.opts.map((o) => <button type="button" key={o.v} role="radio" aria-checked={v === o.v} class={cx(v === o.v && 'on')} onClick={() => set(v === o.v ? 0 : o.v)}>{o.t || o.v}</button>)}</div>;
}
function Form({ x, next }) {
  const { data: d, loading, err, reload } = useData(x.done ? '' : '~bevraging:' + x.id, () => api.survey.questions(x.id), 36e5), [v, setV] = useState(() => DRAFT.get(x.id) || {}), [ask, setAsk] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(null), mail = useData('~bevraging-mail:' + x.sm, () => api.survey.help(x.sm), 36e5).data, top = useRef(null);
  useEffect(() => { if (top.current) top.current.scrollIntoView({ block: 'start' }); }, []);
  const l = (d || {}).l || [], closed = l.filter((q) => q.kind === 'scale'), open = l.filter((q) => q.kind === 'text'), n = closed.filter((q) => v[q.id]).length, set = (id) => (y) => { const o = { ...v, [id]: y }; DRAFT.set(x.id, o); setV(o); };
  const out = async (how) => { await (how === 'skip' ? api.survey.skip(x.id, l) : api.survey.send(x.id, l, v)); DRAFT.delete(x.id); mutate(KEY, (y) => (y || []).map((z) => (z.id === x.id ? { ...z, done: true } : z))); toast(how === 'skip' ? 'Doorgegeven dat deze niet voor jou is' : 'Je antwoorden zijn verzonden'); if (next) go(`${AT}/${next.id}`); };
  const send = async () => { if (n < closed.length) { setAsk('gaps'); return; } setBusy(true); setBad(null); try { await out(); } catch (e) { setBad(e); setBusy(false); } };
  const head = <div ref={top} class="bv-h"><h2>{x.t}</h2><p class="sub">{[x.code, x.sp && `${x.sp} studiepunten`, name(x)].filter(Boolean).join(' · ')}</p>{x.about.length ? <p class="sub">Over: {x.about.join(', ')}</p> : null}</div>;
  if (x.done || (d && d.done)) return <div class="bv">{head}<Empty icon={I.CircleCheck} title="Deze heb je al verzonden" action={next ? <Btn kind="pri" href={H(`${AT}/${next.id}`)}>Volgende vragenlijst</Btn> : null}>{next ? 'Er staan er nog open.' : 'Alles is ingevuld. Bedankt namens je docenten.'}</Empty></div>;
  return (
    <div class="bv">{head}
      {loading ? <Skel n={5} h={84} /> : err ? <Oops title="De vragen laden niet" err={err} reload={reload} /> : <>
        <Explain title="Hoe werkt dit?"><p>KU Leuven verwerkt je antwoorden anoniem. Je mag vragen openlaten.</p><p>Bij een vak kunnen er meerdere vragenlijsten staan: een over het vak en een per docent. Heb je nooit les gehad van een docent, kies dan Niet van toepassing.</p><p>Je antwoorden tellen pas mee als je op Verzenden klikt.{mail ? <> Een vraag erover? Mail naar <a href={`mailto:${mail}`}>{mail}</a>.</> : null}</p></Explain>
        {closed.map((q) => <section key={q.id} class="bv-q"><h3>{q.t}</h3><Scale q={q} v={v[q.id] || 0} set={set(q.id)} /></section>)}
        {open.length ? <p class="sub bv-i">Docenten hebben veel aan wat je hier schrijft: wat goed is en wat beter kan. Hou het beleefd en concreet.</p> : null}
        {open.map((q) => <section key={q.id} class="bv-q"><h3>{q.t}</h3><textarea rows={4} maxLength={MOST} value={v[q.id] || ''} aria-label={q.t} onInput={(e) => set(q.id)(e.currentTarget.value)} />{(v[q.id] || '').length > MOST - 200 ? <small class="sub">{(v[q.id] || '').length} van {MOST} tekens</small> : null}</section>)}
        {bad ? <Note tone="bad" icon={I.TriangleAlert}><b>Je antwoorden zijn niet verzonden.</b> {why(bad)}</Note> : null}
        <div class="ap-z st-b"><p class="sub small">{closed.length ? `${n} van ${closed.length} vragen beantwoord. ` : ''}Na het verzenden kan je niets meer aanpassen.</p><Btn kind="pri" icon={I.Send} busy={busy} onClick={send}>Verzenden</Btn><Btn kind="ghost" disabled={busy} onClick={() => setAsk('skip')}>Niet van toepassing</Btn></div>
      </>}
      {ask === 'gaps' ? <Sure title="Toch verzenden?" button="Ja, verzenden" back="Verder invullen" run={() => out()} onClose={() => setAsk('')}><p>Je liet {closed.length - n === 1 ? '1 vraag' : `${closed.length - n} vragen`} open. Die {closed.length - n === 1 ? 'telt' : 'tellen'} als “geen mening”.</p></Sure> : ask === 'skip' ? <Sure title="Is deze vragenlijst niet voor jou?" button="Ja, niet van toepassing" run={() => out('skip')} onClose={() => setAsk('')}><p>Kies dit als je nooit les had van {x.who || 'deze docenten'}. De vragenlijst verdwijnt dan uit je lijst en je kan ze niet meer invullen.</p></Sure> : null}
    </div>
  );
}

export function Survey({ tab = '' }) {
  const { data, loading, err, reload } = useData(KEY, () => api.survey.all(), 3e5), l = data || [], todo = l.filter((x) => !x.done), cur = l.find((x) => x.id === tab) || (tab ? null : todo[0] || l[0]), courses = [...new Map(l.map((x) => [x.sm, x])).values()];
  const next = (x) => { const i = l.indexOf(x), after = [...l.slice(i + 1), ...l.slice(0, i)]; return after.find((y) => !y.done) || null; };
  const left = loading ? <Skel n={5} h={52} /> : err || !l.length ? null : <><p class="sub">{todo.length ? `Nog ${todo.length === 1 ? '1 vragenlijst' : `${todo.length} vragenlijsten`} in te vullen. Dat hoeft niet in één keer.` : 'Je vulde alles in.'}</p>{courses.map((c) => <div key={c.sm} class="bv-c"><h3>{c.t}</h3>{l.filter((x) => x.sm === c.sm).map((x) => <Item key={x.id} icon={x.done ? I.CircleCheck : x.who ? I.CircleUser : I.Users} t={name(x)} s={[x.kind, x.done && 'verzonden'].filter(Boolean).join(' · ')} on={cur === x} onClick={() => go(`${AT}/${x.id}`)} />)}</div>)}</>;
  if (!loading && (err || !l.length)) return <Duo title="Bevraging over je vakken" sub="Wat vind je van je vakken en docenten?" left={<p class="sub">Hier staan straks je vragenlijsten.</p>}>{err ? <Oops title="De vragenlijsten laden niet" err={err} reload={reload} /> : <Empty icon={I.ClipboardList} title="Er staan nu geen vragenlijsten open">Vraagt KU Leuven je mening over je vakken, dan vind je de vragen hier.</Empty>}</Duo>;
  return <Duo title="Bevraging over je vakken" sub="Wat vind je van je vakken en docenten?" left={left}>{loading ? <Skel n={5} h={84} /> : cur ? <Form key={cur.id + cur.done} x={cur} next={next(cur)} /> : <Empty icon={I.ClipboardList} title="Deze vragenlijst staat er niet meer">Kies er links een andere.</Empty>}</Duo>;
}
