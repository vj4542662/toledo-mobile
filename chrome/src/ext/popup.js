/* The small window under the icon: on or off, and nothing you have to think about. */
import { newer } from './version.js';
const $ = (id) => document.getElementById(id);
const PORTAL = 'https://toledo.kuleuven.be', ULTRA = 'https://ultra.edu.kuleuven.cloud';
let tab = null, at = null; // where you are: null (elsewhere), {mode:'app'|'tool'|'orig'} or {mode:'plain'} for Toledo without us

function show(on) {
  $('on').checked = on;
  $('say').textContent = on ? 'Staat aan' : 'Staat uit';
  $('more').textContent = !on ? 'Je ziet de gewone Toledo van KU Leuven. Zet de schakelaar aan om de nieuwe weergave terug te krijgen.'
    : at && at.mode === 'orig' ? 'In dit tabblad kijk je naar de gewone Toledo.'
      : at && at.mode === 'tool' ? 'Dit scherm is van Toledo zelf, omdat je hier iets invult of indient.'
        : 'Zet hem uit om de gewone Toledo te zien. Je blijft op dezelfde pagina en er gaat niets verloren.';
  const b = $('open');
  b.hidden = !!at && !(on && (at.mode === 'orig' || at.mode === 'plain'));
  b.textContent = at ? 'Toon de nieuwe weergave' : 'Toledo openen';
}
/** the weblecture that is being written out right now */
async function job() {
  const w = (await chrome.storage.session.get('writes')).writes, on = !!w && Date.now() - w.ts < 9e4, m = Math.round((on && w.left ? w.left : 0) / 60);
  $('job').hidden = !on; if (!on) return;
  $('job').children[0].textContent = w.name || 'Weblecture';
  $('job').children[1].textContent = `${w.phase || 'Aan het uitschrijven'}, ${Math.floor((w.p || 0) * 100)}%${m ? `, nog ongeveer ${m} min` : ''}`;
  $('job').querySelector('i i').style.width = (w.p || 0) * 100 + '%';
}
/** a newer version of the extension that did not go in by itself yet */
async function fresh() {
  const u = (await chrome.storage.local.get('p:up'))['p:up'] || {}, is = newer(u.v, chrome.runtime.getManifest().version), b = $('new').querySelector('button');
  $('new').hidden = !is; if (!is) return;
  $('new').firstElementChild.textContent = `Versie ${u.v} staat klaar`;
  b.disabled = !!u.busy && Date.now() - u.busy < 9e4; b.textContent = b.disabled ? 'Bezig' : 'Bijwerken';
  b.onclick = async () => { b.disabled = true; const r = await chrome.runtime.sendMessage({ op: 'upNow', tab: at && at.mode === 'app' ? tab.id : 0 }); if (r && r.why === 'busy') $('new').firstElementChild.textContent = 'Kan zodra je les uitgeschreven is'; else if (r && r.why && r.why !== 'folder') $('new').firstElementChild.textContent = 'Niet gelukt, probeer het straks'; };
}
chrome.storage.onChanged.addListener((c, a) => { if (a === 'session') job(); else if (c['p:up']) fresh(); });
job(); fresh();
(async () => {
  const s = await chrome.runtime.sendMessage({ op: 'state' });
  $('ver').textContent = s.version;
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.url && [PORTAL, ULTRA].includes(new URL(tab.url).origin)) at = (await chrome.tabs.sendMessage(tab.id, { op: 'where' }).catch(() => null)) || { mode: 'plain' };
  show(s.on);
  $('on').onchange = async (e) => { const on = e.target.checked; show(on); await chrome.runtime.sendMessage({ op: 'power', on }); at = at && { mode: on ? 'app' : 'plain' }; show(on); };
  $('open').onclick = async (e) => {
    e.preventDefault();
    if (!at) await chrome.tabs.create({ url: PORTAL + '/portal/' });
    else if (at.mode === 'orig') await chrome.tabs.sendMessage(tab.id, { op: 'enter' }).catch(() => chrome.tabs.reload(tab.id));
    else await chrome.tabs.reload(tab.id);
    window.close();
  };
})();
