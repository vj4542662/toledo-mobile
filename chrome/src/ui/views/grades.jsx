/* Cijfers: Toledo's own results (tests and assignments) of one course or of all courses. Final results live on Studievoortgang. */
import { useEffect, useState } from 'preact/hooks';
import { Btn, Dot, Empty, I, KindIcon, Note, Progress, Skel, Tag } from '../kit.jsx';
import { Html, Missing, Oops, Page, isNew, readAll } from '../parts.jsx';
import { useAll, useUpdates } from '../shell.jsx';
import { api, H, useData } from '../store.js';
import { DAY, cap, cvars, cx, dDate, dLong, hm, left, nf, now, plural, relDay } from '../util.js';

const pct = (g) => (g.max > 0 && g.score != null ? (g.score / g.max) * 100 : null);
export const Score = ({ g }) => (g.status === 'graded' ? <span class="sco">{g.text || <>{nf(g.score)}{g.max ? <small>/{nf(g.max)}</small> : null}</>}</span> : g.status === 'sent' ? <Tag tone="blue">Wacht op verbetering</Tag> : g.busy ? <Tag tone="orange">Bezig, niet ingediend</Tag> : !g.cid ? <span class="sub">Nog geen punten</span> : g.due && g.due < now() ? (g.due > now() - 14 * DAY ? <Tag tone="red">Niet ingediend</Tag> : <span class="sub">Niets ingediend</span>) : <span class="sub">Nog te maken</span>);
const isQuiz = (g) => /test|quiz|toets/i.test(g.cat || '');

/** what the teacher wrote with it is asked for when you open the row */
function Feedback({ g, pk }) {
  const { data, loading, err } = useData(g.feedback || !api.feedback ? null : `fb:${pk}:${g.id}`, () => api.feedback(pk, g.id), 10 * 6e4), html = g.feedback || data;
  return html ? <div class="fb"><b>Feedback van de docent</b><Html html={html} at={{ pk }} /></div> : loading ? <Skel n={1} h={46} /> : <p class="sub">{err ? 'De feedback laadt nu niet.' : 'De docent schreef geen feedback.'}</p>;
}
function Row({ g, pk, open, onOpen }) {
  const p = pct(g);
  return (
    <div class={cx('gr', open && 'open')}>
      <button type="button" class="gr-r" onClick={onOpen} aria-expanded={open}>
        <KindIcon kind={isQuiz(g) ? 'quiz' : 'task'} size={36} />
        <span class="m"><b>{g.title}</b><small>{g.cat || 'Opdracht'}</small></span>
        <span class="gr-d">{g.due ? <>{cap(relDay(g.due))}, {hm(g.due)}{g.status === 'open' && g.due > now() ? <small>{left(g.due)}</small> : null}</> : <span class="sub">Geen deadline</span>}</span>
        <span class="gr-p">{p != null ? <Progress v={p} /> : null}</span>
        <span class="gr-s"><Score g={g} /></span>
        <I.ChevronDown size={17} class="chev" />
      </button>
      {open ? (
        <div class="gr-b">
          {g.on ? <p><b>{g.status === 'graded' ? 'Verbeterd' : 'Ingediend'}</b> op {dLong(g.on)} om {hm(g.on)}</p> : null}
          {g.status === 'graded' ? <Feedback g={g} pk={pk} /> : null}
          {g.status === 'open' && !g.busy && g.cid && g.due && g.due < now() ? <p>Op Toledo staat geen indiening van jou. Diende iemand van je groep het in, of gaf je het op een andere manier af? Dan kan dat kloppen.</p> : null}
          {g.cid ? <Btn small href={H(`/vak/${pk}/inhoud/${g.cid}`)}>{g.status === 'open' ? (isQuiz(g) ? 'Naar de test' : 'Naar de opdracht') : 'Bekijk je indiening'}</Btn> : <p class="sub">{g.status === 'open' ? 'De docent zet hier later een resultaat bij. Je hoeft op Toledo niets in te dienen.' : 'Bij dit resultaat hoort geen opdracht op Toledo.'}</p>}
        </div>
      ) : null}
    </div>
  );
}
export function CourseGrades({ pk }) {
  const { data, loading, err, reload } = useData('gr:' + pk, () => api.grades(pk), 2 * 6e4);
  const [open, setOpen] = useState('');
  if (loading) return <div class="tabp"><Skel n={5} h={60} /></div>;
  if (err) return <Oops title="De cijfers laden niet" err={err} reload={reload} />;
  const l = (data || []).slice().sort((a, b) => (b.on || 0) - (a.on || 0) || (a.due || 9e15) - (b.due || 9e15));
  if (!l.length) return <Empty icon={I.Award} title="Nog geen cijfers in dit vak">Punten op tests en opdrachten van dit vak komen hier. Je eindresultaat staat bij Studievoortgang.</Empty>;
  const done = l.filter((g) => pct(g) != null);
  return (
    <div class="scroll tabp"><div class="in narrow flat">
      <div class="grl"><div class="grl-h"><span>Onderdeel</span><span class="gr-d">Deadline</span><span class="gr-p" /><span class="gr-s">Resultaat</span><i /></div>{l.map((g) => <Row g={g} pk={pk} key={g.id} open={open === g.id} onOpen={() => setOpen(open === g.id ? '' : g.id)} />)}</div>
      <Note>{done.length ? `${plural(done.length, 'onderdeel heeft', 'onderdelen hebben')} al een resultaat. ` : ''}Dit zijn de punten die de docent op Toledo zet. Je officiële eindresultaat komt later bij <a class="lk" href={H('/studie')}>Studievoortgang</a>.</Note>
    </div></div>
  );
}
export function AllGrades() {
  const { data: all, open, loading, err, reload, miss } = useAll('gr', async (pk) => [{ pk, l: await api.grades(pk) }], 2 * 6e4);
  const [o, setO] = useState('');
  const data = (all || []).map((x) => ({ ...x, c: open.find((c) => c.pk === x.pk) })).filter((x) => x.c), list = data.filter((x) => x.l.length), none = data.filter((x) => !x.l.length); // a course may be gone since
  // what you look at here no longer counts as new, in the menu and in your updates
  const { data: ups } = useUpdates(), seen = (ups || []).filter((u) => u.kind === 'gradebook' && isNew(u));
  useEffect(() => { if (!all || !seen.length) return undefined; const t = setTimeout(() => readAll(seen), 1200); return () => clearTimeout(t); }, [!all, seen.length]);
  const res = list.flatMap((x) => x.l.filter((g) => g.status === 'graded').map((g) => ({ ...g, c: x.c }))).sort((a, b) => (b.on || 0) - (a.on || 0));
  return (
    <Page title="Cijfers" sub="Punten op tests en opdrachten in je vakken" acts={<Btn icon={I.TrendingUp} href={H('/studie')}>Eindresultaten</Btn>} narrow>
      <Missing what="De cijfers" miss={miss} reload={reload} />
      {loading ? <Skel n={6} h={60} /> : err ? <Oops icon={I.Award} title="De cijfers laden niet" err={err} reload={reload} /> : !list.length ? <Empty icon={I.Award} title="Nog geen cijfers">Zodra een docent punten geeft op Toledo, zie je ze hier.</Empty> : (
        <>
          {res.length ? <div class="big-r">{res.slice(0, 3).map((g) => <a key={g.id} href={H(`/vak/${g.c.pk}/cijfers`)} style={cvars(g.c.color)}><small><Dot c={g.c.color} />{g.c.title}</small><b>{g.title}</b><span class="sco">{g.text || <>{nf(g.score)}<small>/{nf(g.max)}</small></>}</span><em>{g.on ? dDate(g.on) : ''}</em></a>)}</div> : null}
          {list.map((x) => { const c = x.c; return <section key={x.pk}><div class="sec"><h2 class="wd"><Dot c={c.color} />{c.title}</h2><a class="more" href={H(`/vak/${c.pk}`)}>Naar het vak</a></div><div class="grl">{x.l.map((g) => <Row g={g} pk={x.pk} key={g.id} open={o === x.pk + g.id} onOpen={() => setO(o === x.pk + g.id ? '' : x.pk + g.id)} />)}</div></section>; })}
          {none.length ? <p class="src">Nog geen onderdelen met punten in {none.map((x) => x.c.title).join(', ')}.</p> : null}
        </>
      )}
    </Page>
  );
}
