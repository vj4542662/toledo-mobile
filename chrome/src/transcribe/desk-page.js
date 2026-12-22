/* The hidden page of the extension. It holds the worker that writes out weblectures, passes messages between that worker
   and the service worker, and gives the work to a fresh worker when something breaks: a graphics chip can be taken away
   for a moment, for example when the computer wakes up. */
const jobs = new Map(), dropping = []; // video -> the message that started it, with how far it got since
let work = null, tries = 0;
const up = (m) => chrome.runtime.sendMessage(m).catch(() => {});

function begin() {
  work = new Worker('work.js', { type: 'module' });
  work.onmessage = ({ data: m }) => {
    if (m.op === 'dropped') { dropping.splice(0).forEach((f) => f({})); return; }
    if (m.op === 'broken') { again(m.id); return; }
    const j = m.patch && jobs.get(m.id);
    if (j && m.patch.state) jobs.delete(m.id); else if (j && m.patch.lines) { Object.assign(j, { at: m.patch.at, lines: m.patch.lines }); tries = 0; }
    up(m);
  };
  work.onerror = (e) => { console.warn('uitschrijven', e.message); again([...jobs.keys()][0]); };
}
/** once more from where it was. Three times without getting any further is enough. */
function again(id) {
  work.terminate(); dropping.splice(0).forEach((f) => f({}));
  if (++tries > 2) { tries = 0; if (jobs.delete(id)) up({ op: 'trPut', id, patch: { state: 'error', err: 'Uitschrijven is niet gelukt. Probeer het later opnieuw. Wat er al staat, blijft bewaard.' } }); }
  begin(); jobs.forEach((m) => work.postMessage(m));
}
chrome.runtime.onMessage.addListener((m, s, answer) => {
  if (s.id !== chrome.runtime.id || m.to !== 'desk') return undefined;
  if (m.op === 'start') jobs.set(m.v.id, m); else if (m.op === 'stop') jobs.delete(m.id); else jobs.clear();
  work.postMessage(m); if (m.op !== 'drop') { answer({}); return undefined; }
  dropping.push(answer); return true;
});
begin();
