/* Runs just before screens that came from GitHub. Such a script only gets to send messages, so this gives it the few parts of
   chrome.* it uses, by way of the service worker (screens.js). It also watches whether the screens start at all. */
const real = chrome.runtime, v = globalThis.tmVersion, changed = new Set(), said = new Set();
const area = Object.fromEntries(['get', 'set', 'remove', 'getKeys'].map((k) => [k, (...a) => real.sendMessage({ tm: k, a })]));
real.onMessage.addListener((m, s, answer) => {
  if (m && m.tm === 'changed') { changed.forEach((f) => f(m.ch, m.area)); return undefined; }
  let r; said.forEach((f) => { r = f(m, { ...s, id: real.id }, answer) || r; }); return r;
});
let late = window.top === window && setTimeout(() => real.sendMessage({ tm: 'dead', v }).catch(() => {}), 2e4);
globalThis.chrome = {
  runtime: { id: real.id, getManifest: () => ({ version: v }), sendMessage: (m) => real.sendMessage(m), onMessage: { addListener: (f) => said.add(f) } },
  storage: { local: area, onChanged: { addListener: (f) => changed.add(f), removeListener: (f) => changed.delete(f) } },
  alive() { if (late) { clearTimeout(late); late = 0; real.sendMessage({ tm: 'alive', v }).catch(() => {}); } },
};
