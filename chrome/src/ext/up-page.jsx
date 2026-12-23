/* The page where the extension gets leave to update itself: you point out its folder, and Chrome remembers that. Chrome asks
   its questions here itself. It only offers "every visit" when a page comes back, so the page leaves for a moment in between
   (upHop in up.js). It is also where a waiting version goes in when Chrome did not remember it. */
import css1 from '../ui/style.css';
import css2 from '../ui/views.css';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Btn, Explain, I, Note } from '../ui/kit.jsx';
import { UP_WHY, ZIP } from '../ui/update.jsx';
import { hm } from '../ui/util.js';
import { folder, isOurs, keep, may, RW } from './folder.js';
import { newer } from './version.js';

const VERSION = chrome.runtime.getManifest().version, NL = /^nl/.test(chrome.i18n.getUILanguage());
// what Chrome calls its own buttons
const T = NL ? { yes: 'Toestaan', always: 'Toestaan bij elk bezoek', from: 'Geladen via', load: 'Uitgepakte extensie laden' } : { yes: 'Allow', always: 'Allow on every visit', from: 'Loaded from', load: 'Load unpacked' };
const say = (m) => chrome.runtime.sendMessage(m), state = async () => (await chrome.storage.local.get('p:up'))['p:up'] || {};
const Key = ({ children }) => <span class="up-c">{children}</span>;
const where = () => chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id });
/** the name of our folder when it sits right inside the one you chose */
async function inner(dir) { let n = 0; for await (const [k, h] of dir.entries()) { if (++n > 300) break; if (h.kind === 'directory' && await isOurs(h).catch(() => false)) return k; } return ''; }

const Step = ({ n, on, done, title, children }) => <li class={done ? 'done' : on ? 'on' : ''} aria-current={on ? 'step' : undefined}><span class="up-n">{done ? <I.Check size={18} /> : n}</span><div class="m"><h2>{title}</h2>{children}</div></li>;

function Page() {
  const [at, setAt] = useState(null); // 'map' | 'altijd' | 'klaar' | 'nu'
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), [up, setUp] = useState({});
  useEffect(() => {
    (async () => {
      const dir = await folder(), hash = location.hash.slice(1), s = await state(), lasts = await may(dir);
      setUp(s);
      if (hash === 'klaar' || (lasts && !hash)) { if (!lasts) setAt(dir ? 'altijd' : 'map'); else if (await isOurs(dir)) setAt('klaar'); else { setAt('map'); setMsg({ t: UP_WHY.folder }); } return; }
      if (hash === 'nog') setMsg({ t: `Chrome onthoudt het nog niet. Klik op Verder en kies nu "${T.always}".` });
      if (hash) { setAt(dir ? 'altijd' : 'map'); return; }
      setAt(dir && newer(s.v, VERSION) ? 'nu' : 'map');
    })();
    const f = (c, a) => { if (a === 'local' && c['p:up']) setUp(c['p:up'].newValue || {}); };
    chrome.storage.onChanged.addListener(f); return () => chrome.storage.onChanged.removeListener(f);
  }, []);
  const run = (f) => async () => { setMsg(null); setBusy(true); try { await f(); } catch (e) { setMsg({ t: 'Dat is niet gelukt. Probeer het nog eens.', d: String(e.message || e) }); } finally { setBusy(false); } };

  const pick = run(async () => {
    let dir; try { dir = await showDirectoryPicker({ id: 'toledo-desktop', mode: 'readwrite', startIn: 'documents' }); } catch (e) {
      if (e.name !== 'AbortError') throw e;
      setMsg({ t: `Er is nog niets ingesteld. Kies de map en klik daarna op "${T.yes}".` }); return;
    }
    if (!(await may(dir))) { setMsg({ t: `Chrome kreeg geen toestemming. Probeer het opnieuw en klik daarna op "${T.yes}".` }); return; }
    if (!(await isOurs(dir))) { const n = await inner(dir); setMsg(n ? { t: `Je koos de map erboven. Kies "${n}", die zit erin.` } : { t: `Chrome gebruikt nu een andere map dan "${dir.name}". Welke, staat bij Nakijken helemaal onderaan. Wil je liever "${dir.name}" gebruiken, kies ze daar dan bovenaan via "${T.load}".`, where: true }); return; }
    await keep(dir); await say({ op: 'upHop', next: 'altijd' });
  });
  const always = run(async () => {
    if ((await (await folder()).requestPermission(RW)) !== 'granted') { setMsg({ t: 'Er is nog niets ingesteld. Klik opnieuw op Verder en sta het dan toe.' }); return; }
    await say({ op: 'upHop', next: 'nog' });
  });
  const now = run(async () => {
    if ((await (await folder()).requestPermission(RW)) !== 'granted') { setMsg({ t: 'Zonder toestemming kan de extensie haar bestanden niet vervangen. Klik opnieuw en sta het dan toe.' }); return; }
    const r = await say({ op: 'upNow' }); if (r.why) { if (r.why === 'folder') setAt('map'); setMsg({ t: UP_WHY[r.why] }); }
  });

  if (!at) return null;
  const more = msg ? <div class="up-m" role="alert"><Note tone="warn" icon={I.TriangleAlert} action={msg.where ? <Btn small icon={I.ExternalLink} onClick={where}>Nakijken</Btn> : null}>{msg.t}{msg.d ? <><br /><small>{msg.d}</small></> : null}</Note></div> : null;
  return (
    <main>
      <div class="up-b"><img src="icons/on-128.png" alt="" />Toledo Desktop</div>
      {at === 'klaar' ? (
        <div class="up-ok">
          <span class="nt-i"><I.Check size={24} /></span>
          <h1>Klaar. De extensie werkt zichzelf bij.</h1>
          <p class="lead">Je hoeft niets meer te doen. Een nieuwe versie komt erin als je Toledo even niet gebruikt.</p>
          <p class="lead">Je hebt versie {VERSION}{up.ts && !up.v ? `, dat is de nieuwste (nagekeken om ${hm(up.ts)})` : ''}.</p>
          <Btn kind="pri" href="https://toledo.kuleuven.be/portal/">Naar Toledo</Btn>
        </div>
      ) : at === 'nu' ? (
        <div class="up-ok">
          <span class="nt-i"><I.Download size={24} /></span>
          <h1>Versie {up.v} staat klaar</h1>
          <p class="lead">Chrome vraagt of de extensie haar bestanden mag vervangen. Met <Key>{T.always}</Key> gebeurt het voortaan vanzelf.</p>
          <Btn kind="pri" busy={busy} onClick={now}>Nu bijwerken</Btn>{more}
        </div>
      ) : (
        <>
          <h1>Laat de extensie zichzelf bijwerken</h1>
          <p class="lead">Dit stel je één keer in. Daarna komen nieuwe versies er vanzelf in.</p>
          <ol class="up-s">
            <Step n={1} on={at === 'map'} done={at === 'altijd'} title="Wijs de map van de extensie aan">
              {at === 'map' ? <><p>Dat is de map die je koos toen je de extensie in Chrome zette, meestal "Toledo Desktop". Chrome vraagt daarna of ze bestanden mag bewerken. Klik op <Key>{T.yes}</Key>.</p><Btn kind="pri" icon={I.FolderOpen} busy={busy} onClick={pick}>Map aanwijzen</Btn>{more}</> : null}
            </Step>
            <Step n={2} on={at === 'altijd'} title="Laat Chrome dat onthouden">
              {at === 'altijd' ? <><p>Chrome vraagt het nog één keer. Kies de middelste knop, <Key>{T.always}</Key>.</p><Btn kind="pri" busy={busy} onClick={always}>Verder</Btn>{more}</> : <p>Chrome vraagt het nog één keer. Daarna is alles klaar.</p>}
            </Step>
          </ol>
        </>
      )}
      {at === 'klaar' ? null : (
        <div class="up-f">
          <Explain title="Wat doet de extensie met die map?"><p>Ze kijkt elk uur op GitHub of er een nieuwe versie is. Is die er, dan zet ze de nieuwe bestanden in deze map en start ze opnieuw. Aan andere mappen kan ze niet.</p></Explain>
          <Explain title="Weet je niet meer waar de map staat?"><p>Open het scherm van de extensie in Chrome. Helemaal onderaan, bij "{T.from}", staat de map.</p><Btn small icon={I.ExternalLink} onClick={where}>Scherm openen</Btn></Explain>
          <Explain title="Liever zelf bijwerken?"><p><a class="lk" href={ZIP}>Haal de nieuwste versie op</a>, pak ze uit en zet alles wat erin zit in de map van de extensie. Klik daarna bij <b>chrome://extensions</b> op het herlaadpijltje.</p></Explain>
        </div>
      )}
    </main>
  );
}

const sheet = new CSSStyleSheet(); sheet.replaceSync(css1 + css2); document.adoptedStyleSheets = [sheet];
const dark = matchMedia('(prefers-color-scheme:dark)'), root = document.body.appendChild(document.createElement('div'));
const look = async () => { const t = (await chrome.storage.local.get('p:theme'))['p:theme'] || 'auto', on = t === 'dark' || (t === 'auto' && dark.matches); root.className = 'tmx up' + (on ? ' dark' : ''); document.body.style.background = on ? '#0c1418' : '#e8f0f3'; };
dark.addEventListener('change', look); look().then(() => render(<Page />, root));
