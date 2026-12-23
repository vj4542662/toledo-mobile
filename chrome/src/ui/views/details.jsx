/* Persoons- en contactgegevens: everything KU Loket knows about you, and a window per part to change it. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Btn, I, IconBtn, Modal, Note, Skel, Tag } from '../kit.jsx';
import { failed, Html, Oops, Page } from '../parts.jsx';
import { Card, Combo, Copy, Edit, Facts, must, okMail, okTel, School, ToLoket } from '../form.jsx';
import { api, refresh, toast, useData, useKept } from '../store.js';
import { clamp, dDate } from '../util.js';
import { Face } from '../shell.jsx';

const LANG = { N: 'Nederlands', E: 'Engels' }, tel = (t) => (v) => (!String(v || '').trim() ? t : okTel(v.trim()) ? '' : 'Dit nummer klopt niet. Gebruik cijfers, spaties, en eventueel + of /.');
const mail = (v) => (!String(v || '').trim() ? 'Vul een e-mailadres in.' : okMail(v.trim()) ? '' : 'Dit e-mailadres klopt niet.');
const name = (v) => (!v.trim() ? '' : !/^\p{Lu}/u.test(v.trim()) ? 'Begin met een hoofdletter.' : /^[\p{L} '\-.]+$/u.test(v.trim()) ? '' : 'Gebruik alleen letters, spaties en streepjes.');
const line = (a) => [[a.street, [a.nr, a.box && `bus ${a.box}`].filter(Boolean).join(' ')].filter(Boolean).join(' '), [a.zip, a.city].filter(Boolean).join(' '), a.land && a.land !== 'BE' ? a.landName : ''].filter(Boolean);
/** KU Loket's codes for where your post goes */
const POST = [['A001', 'home', 'Je domicilie'], ['A002', 'now', 'Je verblijfplaats'], ['A003', 'work', 'Je dienstadres'], ['A004', 'abroad', 'Je adres in het buitenland']];
const LAND = { BE: 'België' };

/** an address: in Belgium from KU Loket's own list of towns and streets, elsewhere what you type */
const place = (lands, states) => (v) => {
  const be = v.land === 'BE', any = v.land || v.city || v.street || v.nr;
  const need = (t) => (x) => (any && !String(x || '').trim() ? t : '');
  return [
    { k: 'land', t: 'Land', type: 'select', opts: [['', 'Kies een land'], ...(lands || Object.entries(LAND).map(([id, t]) => ({ id, t }))).map((l) => [l.id, l.t])], put: (x) => ({ land: x, landName: ((lands || []).find((l) => l.id === x) || {}).t || '', zip: '', city: '', state: '', street: '', nr: '', box: '' }), bad: need('Kies een land.') },
    ...(be ? [
      { k: 'city', t: 'Postcode en gemeente', bad: (x, o) => (o.zip && o.city ? '' : 'Kies je gemeente uit de lijst.'), put: (x) => x, render: (x, set) => <Combo value={v.zip ? `${v.zip} ${v.city}` : ''} look={api.mine.towns} show={(t) => `${t.zip} ${t.city}${t.of && t.of !== t.city ? ` (${t.of})` : ''}`} onText={() => { if (!v.zip) return false; set({ zip: '', city: '', state: '' }); return true; }} onPick={(t) => set({ zip: t.zip, city: t.city, state: t.state, street: '', nr: '', box: '' })} placeholder="Typ een postcode of gemeente" none="Geen gemeente gevonden" /> },
      { k: 'street', t: 'Straat', bad: need('Vul je straat in.'), render: (x, set) => <Combo value={x} look={(t) => (v.zip ? api.mine.streets(v.zip, t) : Promise.resolve([]))} show={(t) => t} onText={(t) => { set(t); return t !== x; }} onPick={set} placeholder={v.zip ? 'Typ je straat' : 'Kies eerst je gemeente'} none="Deze straat staat niet in de lijst" /> },
    ] : any ? [
      { k: 'zip', t: 'Postcode', half: true, bad: need('Vul de postcode in.') }, { k: 'city', t: 'Plaats', half: true, bad: need('Vul de plaats in.') }, ...(states && states.length ? [{ k: 'state', t: 'Staat of provincie', type: 'select', opts: [['', 'Kies'], ...states.map((s) => [s.id, s.t])], bad: need('Kies een staat of provincie.') }] : []), { k: 'street', t: 'Straat', bad: need('Vul de straat in.') },
    ] : []),
    ...(any ? [{ k: 'nr', t: 'Nummer', half: true, bad: need('Vul het nummer in.') }, { k: 'box', t: 'Bus', half: true, opt: true }, { k: 'tel', t: 'Telefoon op dit adres', opt: true, bad: (x) => (x.trim() && !okTel(x.trim()) ? 'Dit nummer klopt niet.' : '') }] : []),
  ];
};

/** cuts a photo to the shape of your student card: drag to move it, the slider makes it bigger */
const W = 300, HH = 400;
function Photo({ at, onClose }) {
  const [src, setSrc] = useState(null), [z, setZ] = useState(1), [p, setP] = useState({ x: 0, y: 0 }), [busy, setBusy] = useState(false), img = useRef(null), base = src ? Math.max(W / src.w, HH / src.h) : 1, s = base * z;
  const fit = (q, k = s) => ({ x: clamp(q.x, W - src.w * k, 0), y: clamp(q.y, HH - src.h * k, 0) });
  const take = (f) => { if (!f || !/^image\//.test(f.type)) { toast('Kies een foto, zoals een jpg of png'); return; } const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { if (i.naturalWidth < 300 || i.naturalHeight < 400) { toast('Deze foto is te klein'); return; } const b = Math.max(W / i.naturalWidth, HH / i.naturalHeight); setSrc({ u, w: i.naturalWidth, h: i.naturalHeight }); setZ(1); setP({ x: (W - i.naturalWidth * b) / 2, y: (HH - i.naturalHeight * b) / 2 }); }; i.onerror = () => toast('Deze foto kan niet geopend worden'); i.src = u; };
  useEffect(() => () => src && URL.revokeObjectURL(src.u), [src]);
  const drag = (e) => { e.preventDefault(); const a = { x: e.clientX, y: e.clientY }, b = p, mv = (m) => setP(fit({ x: b.x + m.clientX - a.x, y: b.y + m.clientY - a.y })), up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); };
  const zoom = (k) => { const n = base * k; setP(fit({ x: W / 2 - ((W / 2 - p.x) / s) * n, y: HH / 2 - ((HH / 2 - p.y) / s) * n }, n)); setZ(k); };
  const send = async () => {
    setBusy(true);
    try { const c = document.createElement('canvas'); c.width = 600; c.height = 800; c.getContext('2d').drawImage(img.current, (p.x / s) * -1, (p.y / s) * -1, W / s, HH / s, 0, 0, 600, 800); await api.mine.saveFace(at, await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9))); toast('Je foto is opgeladen'); onClose(true); } catch (e) { failed(e, 'Je foto is niet opgeladen. Probeer het nog eens.'); setBusy(false); }
  };
  return (
    <Modal title="Je foto" width={460} onClose={() => !busy && onClose()} foot={<><Btn kind="ghost" disabled={busy} onClick={() => onClose()}>Annuleren</Btn>{src ? <Btn kind="pri" busy={busy} onClick={send}>Opladen</Btn> : null}</>}>
      <p class="sub">Deze foto komt op je studentenkaart, voor je hele studie. Kijk recht in de camera, alleen, met een neutrale achtergrond. Je hoofd vult ongeveer twee derde van het kader.</p>
      {src ? <><div class="ft-c" onPointerDown={drag}><img ref={img} src={src.u} alt="" draggable={false} style={{ width: src.w * s, height: src.h * s, transform: `translate(${p.x}px,${p.y}px)` }} /></div><label class="ft-z"><I.Minus size={16} /><input type="range" min="1" max="4" step="0.02" value={z} aria-label="Groter of kleiner" onInput={(e) => zoom(+e.currentTarget.value)} /><I.Plus size={16} /></label></> : null}
      <label class="btn soft ft-f"><I.Upload size={17} /><span>{src ? 'Andere foto' : 'Kies een foto'}</span><input type="file" accept="image/jpeg,image/png" onChange={(e) => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} /></label>
    </Modal>
  );
}

export function Details() {
  const { data, loading, err, reload } = useData('~gegevens', () => api.mine.details(), 10 * 6e4), [i, setI] = useState(0);
  const head = { title: 'Persoons- en contactgegevens', sub: 'Zo bereikt KU Leuven je. Kijk na of alles nog klopt.', acts: <ToLoket /> };
  if (loading || err) return <Page {...head}>{loading ? <Skel n={5} h={90} /> : <Oops icon={I.CircleUser} title="Je gegevens laden niet" err={err} reload={reload} />}</Page>;
  const x = data[i] || data[0]; if (!x) return <Page {...head}><Note>KU Loket heeft nu geen gegevens van jou.</Note></Page>;
  return <Page {...head}><School list={data} cur={i} onPick={setI} /><You x={x} save={async (v) => { await api.mine.saveDetails(x.at, v); await refresh('~gegevens', () => api.mine.details()); }} /></Page>;
}
/** everything about you with a button to change each part. Also used when you enrol again, where KU Loket asks to look it all over */
export function You({ x, save }) {
  const [edit, setEdit] = useState(''), [nr, setNr] = useState(false), { data: lands } = useData(edit && ['now', 'work', 'abroad'].includes(edit) ? 'landen' : null, () => api.mine.countries(), 30 * 864e5);
  const f = x.form, S = x.show, filled = (a) => !!(a.city || a.street), adr = { home: x.home, now: f.now, work: f.work, abroad: f.abroad }, post = POST.filter(([, k]) => filled(adr[k]) || (POST.find((p) => p[0] === f.corr) || [])[1] === k), close = () => setEdit('');
  const Adr = ({ k, t, lock, hint }) => { const a = adr[k], l = line(a), here = (POST.find((p) => p[0] === f.corr) || [])[1] === k; return (
    <Card title={t} lock={lock} edit={filled(a) ? 'Wijzigen' : 'Toevoegen'} onEdit={lock ? null : () => setEdit(k)}>{l.length ? <p class="ad">{l.map((y) => <span key={y}>{y}</span>)}{a.tel ? <span class="sub">{a.tel}</span> : null}{here ? <Tag tone="blue" icon={I.Mail}>Je post komt hier</Tag> : null}</p> : <p class="sub small">{hint || 'Nog niet ingevuld.'}</p>}</Card>
  ); };
  const intro = (h) => (h ? <Html html={h} /> : null);
  return (
    <>
      <div class="fm-g"><div>
        <h2 class="fm-t">Contact</h2>
        <div class="fm-2">
          <Card title="Zo ben je bereikbaar" onEdit={() => setEdit('contact')}><Facts list={[['Gsm', f.gsm || 'Nog niet ingevuld'], S.own ? ['Privé-e-mail', f.own || 'Nog niet ingevuld'] : null, ['Mails van KU Leuven', f.mail], ['Taal', LANG[f.lang]], S.call ? ['Roepnaam', f.call] : null]} /></Card>
          {S.ice ? <Card title="Bij een noodgeval" onEdit={() => setEdit('ice')}><Facts list={[['Wie', [f.iceFirst, f.iceLast].filter(Boolean).join(' ') || 'Nog niet ingevuld'], ['Relatie', f.iceWho], ['Telefoon', f.iceTel], ['E-mail', f.iceMail]]} /></Card> : null}
        </div>
        <h2 class="fm-t">Adressen</h2>
        <div class="fm-2">
          <Adr k="home" t="Domicilie" lock="Niet te wijzigen" />
          {S.now ? <Adr k="now" t="Kot of andere verblijfplaats" hint="Woon je op kot of ergens anders dan op je domicilie?" /> : null}
          {S.abroad || filled(f.abroad) ? <Adr k="abroad" t="In het buitenland" hint="Alleen als je in het buitenland verblijft." /> : null}
          {S.work || filled(f.work) ? <Adr k="work" t="Dienstadres" hint="Alleen als je ook bij KU Leuven werkt." /> : null}
        </div>
        <div class="opts fm-o"><div class="opt"><span class="m"><b>Waar wil je je post krijgen?</b><small>{(POST.find((p) => p[0] === f.corr) || [])[2] || 'Nog niet gekozen'}</small></span><Btn small onClick={() => setEdit('post')}>Kiezen</Btn></div></div>
      </div><aside>
        <div class="fm-c fm-me"><Face size={92} /><b>{x.me.name}</b>{S.face ? <Btn small icon={I.Upload} onClick={() => setEdit('face')}>Andere foto</Btn> : null}</div>
        <Card title="Wie je bent" lock="Niet te wijzigen"><Facts list={[['Geboren', x.me.born ? `${dDate(x.me.born)}${x.me.place ? `, ${x.me.place}` : ''}` : x.me.place], ['Nationaliteit', x.me.nation], ['Studentenmail', x.me.school], x.me.nr ? ['Rijksregisternummer', <button type="button" class="lk" onClick={() => setNr(!nr)}>{nr ? x.me.nr : 'Tonen'}</button>] : null]} /></Card>
        {x.text.intro ? <Note><Html html={x.text.intro} /></Note> : null}
      </aside></div>

      {edit === 'contact' ? <Edit title="Zo ben je bereikbaar" onClose={close} save={save} base={{ gsm: f.gsm, ...(S.own ? { own: f.own } : {}), mail: f.mail, lang: f.lang, ...(S.call ? { call: f.call } : {}) }} fields={[{ k: 'gsm', t: 'Gsm-nummer', auto: 'tel', bad: tel('Vul je gsm-nummer in.') }, ...(S.own ? [{ k: 'own', t: 'Privé-e-mailadres', type: 'email', auto: 'email', bad: mail }] : []), { k: 'mail', t: 'Mails van KU Leuven krijgen op', type: 'select', opts: x.mails.map((m) => [m, m]) }, { k: 'lang', t: 'Taal', type: 'select', opts: Object.entries(LANG) }, ...(S.call ? [{ k: 'call', t: 'Roepnaam', opt: true, bad: name, hint: 'Alleen als die anders is dan je voornaam. Docenten zien deze naam, dus kies geen grapje.' }] : [])]} /> : null}
      {edit === 'ice' ? <Edit title="Bij een noodgeval" intro="Wie mag KU Leuven bellen als er iets met jou gebeurt, in België of in het buitenland?" onClose={close} save={save} base={{ iceFirst: f.iceFirst, iceLast: f.iceLast, iceTel: f.iceTel, iceMail: f.iceMail, iceWho: f.iceWho }} fields={[{ k: 'iceFirst', t: 'Voornaam', half: true, bad: must('Vul de voornaam in.') }, { k: 'iceLast', t: 'Naam', half: true, bad: must('Vul de naam in.') }, { k: 'iceWho', t: 'Wie is dat voor jou?', ph: 'Bijvoorbeeld mama, broer of partner', bad: must('Vul in wie dit is.') }, { k: 'iceTel', t: 'Telefoon', bad: tel('Vul een telefoonnummer in.') }, { k: 'iceMail', t: 'E-mailadres', type: 'email', bad: mail }]} /> : null}
      {edit === 'post' ? <Edit title="Waar wil je je post krijgen?" onClose={close} save={save} base={{ corr: f.corr }} fields={[{ k: 'corr', t: 'Adres', type: 'select', opts: [...(f.corr ? [] : [['', 'Kies een adres']]), ...post.map(([id, k, t]) => [id, `${t}: ${line(adr[k]).join(', ') || 'nog leeg'}`])], bad: must('Kies een adres.'), hint: 'Staat het juiste adres er niet bij? Vul het dan eerst in.' }]} /> : null}
      {['now', 'work', 'abroad'].includes(edit) ? <PlaceEdit key={edit} k={edit} a={f[edit]} lands={lands} intro={intro(x.text[edit])} post={(POST.find((p) => p[0] === f.corr) || [])[1] === edit} onClose={close} save={save} /> : null}
      {edit === 'face' ? <Photo at={x.at} onClose={(did) => { close(); if (did && api.photo) refresh('foto', () => api.photo()); }} /> : null}
    </>
  );
}
const TITLE = { now: 'Kot of andere verblijfplaats', work: 'Dienstadres', abroad: 'Adres in het buitenland' };
function PlaceEdit({ k, a, lands, intro, post, onClose, save }) {
  const [sure, setSure] = useState(false), [land, setLand] = useState(''), { data: states } = useData(land && land !== 'BE' ? 'staten:' + land : null, () => api.mine.states(land), 30 * 864e5), had = !!(a.city || a.street), start = { ...a, ...(a.land ? {} : k === 'abroad' ? {} : { land: 'BE', landName: 'België' }) };
  if (sure) return <Edit title="Dit adres wissen?" intro="KU Leuven gebruikt dit adres dan niet meer." width={440} always button="Wissen" done="Het adres is gewist" base={{}} fields={[]} onClose={onClose} save={() => save({ [k]: { land: '', landName: '', zip: '', city: '', state: '', street: '', nr: '', box: '', tel: '' } })} />;
  return <Edit title={TITLE[k]} intro={intro} onClose={onClose} always base={start} fields={place(lands, states)} onChange={(v) => setLand(v.land)} save={(v) => save({ [k]: v })}>{had && !post ? <button type="button" class="lk fm-w" onClick={() => setSure(true)}>Dit adres wissen</button> : null}</Edit>;
}
