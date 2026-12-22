/* Studievoortgang: how far you are in your programme, and every result with where you stand. */
import { useState } from 'preact/hooks';
import { Btn, Chip, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { Page } from '../parts.jsx';
import { api, H, useData } from '../store.js';
import { clamp, cx, nf, plural } from '../util.js';

const useStudy = () => useData('study', () => api.study(), 30 * 6e4);
const avg = (l) => { let a = 0, w = 0; l.forEach((c) => { if (c.n != null && c.sp) { a += c.n * c.sp; w += c.sp; } }); return w ? a / w : null; };
const tone = (n) => (n == null ? '' : n < 10 ? 'bad' : n >= 14 ? 'good' : 'mid');

/** where you stand among those who passed: KU Loket gives groups A (best) to E with their share */
export function standing(c) {
  const rk = c.rk || []; if (!rk.length) return null;
  const tot = rk.reduce((a, k) => a + k.pct, 0) || 100, i = rk.findIndex((k) => k.me), pc = (k) => (k.pct / tot) * 100;
  if (i < 0) return { rk, pc, all: rk.reduce((a, k) => a + k.n, 0) };
  const above = rk.slice(0, i).reduce((a, k) => a + pc(k), 0), m = rk[i], hi = Math.floor(m.hi + 0.05) + 1, f = c.n != null && hi > m.lo ? clamp((c.n - m.lo + 0.5) / (hi - m.lo), 0, 1) : 0.5;
  return { rk, pc, me: m, all: rk.reduce((a, k) => a + k.n, 0), top: above + pc(m), below: Math.max(0, 100 - above - pc(m)) + pc(m) * f };
}
function Result({ c, y, onClose }) {
  const s = standing(c), mx = s ? Math.max(...s.rk.map(s.pc), 1) : 1;
  return (
    <Modal title={c.t} width={560} onClose={onClose}>
      <div class="rs-h"><span class={cx('rs-n', tone(c.n))}>{c.n != null ? <>{nf(c.n)}<small>/20</small></> : c.r || c.st}</span><div class="m"><b>{c.ok ? 'Geslaagd' : c.n != null && c.n < 10 ? 'Niet geslaagd' : c.st || ''}</b><small>{[c.code, `${c.sp} studiepunten`, `${y}-${Number(y) + 1}`, c.tries > 1 ? `${c.tries}e poging` : ''].filter(Boolean).join(' · ')}</small></div></div>
      {s ? (
        <>
          {s.me ? <p class="rs-l">{s.top <= 50 ? <>Je hoort bij de beste <b>{Math.ceil(s.top)}%</b> van wie slaagde.</> : <>Ongeveer <b>{Math.round(s.below)}%</b> van wie slaagde, scoorde lager dan jij.</>}</p> : null}
          <div class="hist">{s.rk.slice().reverse().map((k) => <div key={k.g} class={cx(k.me && 'me')}><small>{Math.round(s.pc(k))}%</small><i style={{ height: Math.max(5, (s.pc(k) / mx) * 118) }} /><b>{nf(k.lo)} – {nf(k.hi)}</b>{k.me ? <em>jij</em> : null}</div>)}</div>
          <p class="src">Scores op 20 van {s.all} studenten die slaagden. Wie niet slaagde, telt KU Loket niet mee.</p>
        </>
      ) : <Note>KU Loket toont voor dit vak geen vergelijking met andere studenten.</Note>}
    </Modal>
  );
}
export function Study() {
  const { data, loading, err, reload } = useStudy();
  const [i, setI] = useState(0), [open, setOpen] = useState(null);
  if (loading) return <Page title="Studievoortgang"><Skel n={6} h={70} /></Page>;
  if (err || !data || !data.length) return <Empty icon={I.TrendingUp} title={err ? 'Je resultaten laden niet' : 'Nog geen resultaten'} action={err ? <Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn> : null}>{err ? 'KU Loket antwoordt niet. Misschien moet je je opnieuw aanmelden.' : 'Na je eerste examenperiode zie je hier je punten.'}</Empty>;
  const s = data[i] || data[0], rest = Math.max(0, s.total - s.got - s.now), all = s.years.flatMap((y) => y.c), a = avg(all);
  return (
    <Page title="Studievoortgang" sub={s.name} acts={<Btn icon={I.ExternalLink} href={H('/loket/zr_1017')}>Openen in KU Loket</Btn>}>
      {data.length > 1 ? <div class="chips" style={{ marginBottom: 18 }}>{data.map((x, k) => <Chip key={x.id} on={k === i} onClick={() => setI(k)}>{x.name}</Chip>)}</div> : null}
      <div class="sv">
        <div class="sv-b"><div class="sv-t"><b>{s.done ? 'Diploma behaald' : `${s.got} van ${s.total} studiepunten behaald`}</b><span>{!s.done && rest ? `Na dit jaar nog ${rest} te gaan` : ''}</span></div>
          <div class="sv-p"><i class="g" style={{ width: `${(s.got / s.total) * 100}%` }} /><i class="n" style={{ width: `${(s.now / s.total) * 100}%` }} /></div>
          <div class="sv-k"><span><i class="g" />Behaald {s.got}</span><span><i class="n" />Dit jaar {s.now}</span><span><i />Nog te kiezen {rest}</span></div>
        </div>
        {s.pct != null ? <div class="sv-c"><small>Percentage</small><b>{nf(s.pct, 2)}%</b><span>zoals KU Loket het berekent</span></div> : null}
        {a != null ? <div class="sv-c"><small>Gemiddelde</small><b>{nf(a, 1)}<small>/20</small></b><span>gewogen op studiepunten</span></div> : null}
      </div>
      {s.years.map((y) => { const v = avg(y.c), sum = y.c.reduce((n, c) => n + c.sp, 0), got = y.c.reduce((n, c) => n + (c.ok ? c.sp : 0), 0); return (
        <section key={y.y}><div class="sec"><h2>{y.y}-{Number(y.y) + 1}</h2><span class="sub">{v != null ? `gemiddeld ${nf(v, 1)}/20 · ` : ''}{got === sum ? '' : got ? `${got} van ` : ''}{plural(sum, 'studiepunt', 'studiepunten')}{got ? ' behaald' : ' opgenomen'}</span></div>
          <div class="tb res"><div class="tb-h"><span class="th">Vak</span><span class="th">Studiepunten</span><span class="th">Waar je staat</span><span class="th r">Resultaat</span></div>
            {y.c.map((c) => { const st = standing(c); return <button type="button" class="tb-r" key={c.code} onClick={() => setOpen({ c, y: y.y })}><span class="m"><b>{c.t}</b><small>{c.code}</small></span><span class="sub">{c.sp}</span><span class="rkb" title={st && st.me ? `Groep ${st.me.g}` : ''}>{st && st.me ? st.rk.slice().reverse().map((k) => <i key={k.g} class={cx(k.me && 'on')} style={{ flex: Math.max(6, st.pc(k)) }} />) : null}</span><span class="r">{c.n != null ? <span class={cx('sc', tone(c.n))}>{nf(c.n)}<small>/20</small></span> : <Tag>{c.r || c.st || 'Vrijgesteld'}</Tag>}</span></button>; })}
          </div>
        </section>
      ); })}
      {open ? <Result {...open} onClose={() => setOpen(null)} /> : null}
    </Page>
  );
}
