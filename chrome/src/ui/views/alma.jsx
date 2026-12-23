/* Alma: what there is to eat. The restaurants on the left with yours on top, the menu of the day on the right. */
import { useMemo, useState } from 'preact/hooks';
import { ALLERGENS, ALMAS, eco, ECOWORD, GROUPS, meat, pageOf, status, told, vegan, veggie } from '../../data/alma.js';
import { eur } from '../../data/print.js';
import { Pick } from '../hours.jsx';
import { Btn, Chip, Empty, I, Modal, Note, Pop, Skel, Tag } from '../kit.jsx';
import { Oops, useTick } from '../parts.jsx';
import { api, H, prefs, savePref, useData, useS } from '../store.js';
import { addDays, cap, cx, dMid, fromYmd, now, sod, ymd } from '../util.js';

const FOLD = ['Ontbijt', 'Dessert', 'Drank', 'Diversen'], FIRST = ['warm buffet', 'soep', 'broodjes', 'salades', 'diverse snacks'];
const rank = (n) => { const i = FIRST.indexOf(n.toLowerCase()); return i >= 0 ? i : FOLD.includes(n) ? 50 + FOLD.indexOf(n) : 20; };
const dayWord = (d) => (d === ymd(now()) ? 'Vandaag' : d === ymd(addDays(sod(now()), 1)) ? 'Morgen' : cap(dMid(fromYmd(d))));
const dietOf = (x) => (vegan(x) ? 'Vegan' : veggie(x) ? 'Veggie' : meat(x).some((l) => /^vis$/i.test(l)) ? 'Vis' : '');
const Diet = ({ x }) => { const d = dietOf(x), e = eco(x); return <>{d ? <Tag tone={d === 'Vis' ? 'blue' : 'green'}>{d}</Tag> : null}{e ? <span class={'al-eco ' + e} title={`Klimaatimpact ${ECOWORD[e]}`}>{e}</span> : null}</>; };

function Dish({ x, group, onClose, url }) {
  const e = eco(x);
  return (
    <Modal title={x.n} onClose={onClose} width={480} foot={<><Btn kind="ghost" href={url} newTab icon={I.ExternalLink}>Allergenen op alma.be</Btn><Btn kind="pri" onClick={onClose}>Sluiten</Btn></>}>
      {x.big ? <img class="al-big" src={x.big} alt="" onError={(v) => v.currentTarget.remove()} /> : null}
      <div class="chips al-tags">{x.sub && !/optioneel/i.test(x.sub) ? <Tag>{x.sub}</Tag> : null}{dietOf(x) ? <Tag tone="green">{dietOf(x)}</Tag> : null}{meat(x).filter((l) => !/^vis$/i.test(l)).map((l) => <Tag key={l}>{l}</Tag>)}{e ? <Tag>Klimaatimpact {ECOWORD[e]} ({e})</Tag> : null}</div>
      <ul class="al-pr">{GROUPS.map(([k, n]) => <li key={k} class={k === group ? 'on' : ''}><span>{n}</span><b>{eur(x.p[k])}</b></li>)}</ul>
    </Modal>
  );
}
export function Alma({ slug }) {
  useTick();
  const st = useS(), favs = st.almas || prefs.get('almas') || [], flt = { diet: '', no: [], cheap: false, ...(st.almaf || prefs.get('almaf')) }, group = st.almap || prefs.get('almap') || 'kul', setF = (p) => savePref('almaf', { ...flt, ...p });
  const { data: where } = useData('alma:places', () => api.alma.places(), 6 * 36e5), today = ymd(now()), serves = (s, d) => { const h = ((where && where[s] && where[s].hours) || {})[d]; return !!h && ((h.warm || []).length > 0 || (h.snack || []).length > 0); };
  // nothing chosen yet: one that is open today, not a closed one
  const cur = ALMAS.find((a) => a.s === slug) || ALMAS.find((a) => a.s === (favs[0] || prefs.get('last:alma'))) || (serves(ALMAS[1].s, today) ? null : ALMAS.find((a) => serves(a.s, today))) || ALMAS[1], [pick, setDay] = useState(''), [open, setOpen] = useState([]), [dish, setDish] = useState(null);
  if (slug && prefs.get('last:alma') !== cur.s) prefs.set('last:alma', cur.s);
  const hours = (where && where[cur.s] && where[cur.s].hours) || {};
  const days = [...new Set([today, ...Object.keys(hours).filter((d) => d > today && serves(cur.s, d)).sort()])].slice(0, 7), day = days.includes(pick) ? pick : serves(cur.s, today) ? today : days[1] || today;
  const { data: m, err, reload } = useData(`~alma:${cur.s}:${day}:${flt.no.join('.')}`, () => api.alma.menu(cur.s, day, flt.no), 15 * 6e4), s = status(hours[day], day), addr = where && where[cur.s] && where[cur.s].addr;
  const cats = useMemo(() => ((m && m.cats) || []).map((c) => ({ n: c.n, l: c.l.filter((x) => !flt.diet || !told(x) || (flt.diet === 'vegan' ? vegan(x) : veggie(x))) })).filter((c) => c.l.length).sort((a, b) => rank(a.n) - rank(b.n)).map((c) => (flt.cheap ? { ...c, l: [...c.l].sort((a, b) => (a.p[group] ?? 99) - (b.p[group] ?? 99)) } : c)), [m, flt.diet, flt.cheap, group]);
  const star = (x) => savePref('almas', favs.includes(x) ? favs.filter((y) => y !== x) : [...favs, x]), warm = ((m && m.cats) || []).some((c) => /warm|soep/i.test(c.n));
  const Row = (a) => { const o = where && where[a.s] && status((where[a.s].hours || {})[today], today), on = favs.includes(a.s); return <a class={cx('kp-lib al-r', a.s === cur.s && 'on')} key={a.s} href={H('/alma/' + a.s)}><i class={cx('al-dot', o && o.s)} /><span class="m"><b>{a.n}</b><small>{where ? (o ? o.t : 'Vandaag gesloten') : ' '}</small></span><button type="button" class={cx('kp-star', on && 'on')} aria-pressed={on} title={on ? 'Niet meer bij jouw Alma\'s' : 'Bij jouw Alma\'s zetten'} aria-label={`${a.n}, favoriet`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); star(a.s); }}><I.Star size={16} /></button></a>; };
  const camps = [...new Set(ALMAS.map((a) => a.c))];
  return (
    <div class="svc">
      <aside class="svc-l scroll"><h2>Alma</h2>{favs.length ? <><h4>Jouw Alma's</h4>{favs.map((f) => ALMAS.find((a) => a.s === f)).filter(Boolean).map(Row)}</> : null}{camps.map((c) => { const l = ALMAS.filter((a) => a.c === c && !favs.includes(a.s)); return l.length ? <div key={c}><h4>{c}</h4>{l.map(Row)}</div> : null; })}
        <h4>Prijzen voor</h4><div class="al-g"><Pick wide label="Prijzen voor" value={group} items={GROUPS} onChange={(v) => savePref('almap', v)} /></div></aside>
      <div class="svc-r scroll"><div class="svc-in">
        <header class="ph"><div class="t"><h1>{cur.n}</h1><p>{addr || cur.c}{addr ? <> · <a class="lk" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`} target="_blank" rel="noopener">Route</a></> : null}</p></div></header>
        <div class="svc-bar"><div class="chips">{days.map((d) => <Chip key={d} on={d === day} onClick={() => setDay(d)}>{dayWord(d)}</Chip>)}</div></div>
        {s ? <p class="al-st"><i class={cx('al-dot', s.s)} /><b>{s.t}</b>{s.all && s.all !== s.t ? <span>{s.all}</span> : null}</p> : null}
        <div class="svc-bar"><div class="chips"><Chip on={flt.diet === 'veggie'} onClick={() => setF({ diet: flt.diet === 'veggie' ? '' : 'veggie' })}>Veggie</Chip><Chip on={flt.diet === 'vegan'} onClick={() => setF({ diet: flt.diet === 'vegan' ? '' : 'vegan' })}>Vegan</Chip><Chip on={flt.cheap} onClick={() => setF({ cheap: !flt.cheap })}>Goedkoopste eerst</Chip>
          <Pop align="left" width={320} button={({ toggle }) => <Chip on={flt.no.length > 0} n={flt.no.length} onClick={toggle}>Zonder…</Chip>}><div class="al-al"><p>Laat weg wat dit bevat</p><div class="chips">{ALLERGENS.map((a) => <Chip key={a.k} on={flt.no.includes(a.k)} onClick={() => setF({ no: flt.no.includes(a.k) ? flt.no.filter((x) => x !== a.k) : [...flt.no, a.k] })}>{a.n}</Chip>)}</div><small>Alma filtert dit zelf. Ben je allergisch, vraag het dan ook na aan de toog.</small></div></Pop></div></div>
        {err ? <Oops icon={I.Utensils} title="Het menu laadt niet" err={err} reload={reload} /> : !m ? <Skel n={4} h={88} /> : !cats.length ? <Empty icon={I.Utensils} title={flt.diet || flt.no.length ? 'Niets dat bij je keuze past' : 'Geen menu voor deze dag'} action={flt.diet || flt.no.length ? <Btn onClick={() => setF({ diet: '', no: [] })}>Alles tonen</Btn> : undefined}>{flt.diet || flt.no.length ? '' : 'Alma heeft nog niets online gezet, of is dan gesloten.'}</Empty> : <>
          {day > today && !warm ? <Note icon={I.Info}>De warme gerechten van deze dag staan nog niet online. Dit vind je er elke dag.</Note> : null}
          {cats.map((c) => { const shut = FOLD.includes(c.n) && !open.includes(c.n); return <section key={c.n}><div class="sec"><h2>{c.n}</h2>{FOLD.includes(c.n) ? <button type="button" class="more" aria-expanded={!shut} onClick={() => setOpen(shut ? [...open, c.n] : open.filter((x) => x !== c.n))}>{shut ? `Toon ${c.l.length}` : 'Verbergen'}</button> : null}</div>
            {shut ? null : <div class="al-gr">{c.l.map((x, i) => <button type="button" class="al-d" key={i} onClick={() => setDish(x)}><span class="al-ph">{x.img ? <img src={x.img} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} /> : null}<I.Utensils size={20} /></span><span class="m"><b>{x.n}</b><span class="al-t">{eur(x.p[group])}<Diet x={x} /></span></span></button>)}</div>}</section>; })}
        </>}
        <p class="src">Bron: <a href={pageOf(cur.s, day)} target="_blank" rel="noopener">{cur.n} op alma.be</a></p>
      </div></div>
      {dish ? <Dish x={dish} group={group} url={pageOf(cur.s, day)} onClose={() => setDish(null)} /> : null}
    </div>
  );
}
