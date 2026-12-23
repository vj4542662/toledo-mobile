/* Runs inside Kaltura's own player page (KU Leuven's weblectures). Tells our page the key and the number of the recording, so our
   own player can play it, and how far this player is for when it is used itself. It changes nothing in the player. */
(() => {
  const HOME = 'https://ultra.edu.kuleuven.cloud';
  const from = [...(location.ancestorOrigins || [])];
  if (window.top === window || from[from.length - 1] !== HOME) return;
  const tell = (d) => { try { window.top.postMessage({ tmx: 'video', ...d }, HOME); } catch { /* the page is gone */ } };
  let media = null, told = false;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  // the script that starts the player holds both
  function look() {
    for (const s of document.scripts) {
      if (s.src || !/thumbnailEmbed|KalturaPlayer\.setup/.test(s.text)) continue;
      const ks = (/"ks"\s*:\s*"([^"]{20,})"/.exec(s.text) || [])[1], entry = (/entryId["']?\s*:\s*["']([01]_[a-z0-9]{6,12})/.exec(s.text) || [])[1];
      if (ks) { told = true; tell({ ks, entry }); return; }
    }
  }
  const bound = new WeakSet();
  function tick() {
    if (!told) look();
    const k = window.KalturaPlayer; let p = null;
    if (k && k.getPlayers) { const all = Object.values(k.getPlayers() || {}); p = all[0] || null; }
    if (p) {
      if (!bound.has(p)) {
        bound.add(p); media = p; const E = (p.Event && p.Event.Core) || p.Event || {}, on = (n, f) => { try { p.addEventListener(E[n] || n.toLowerCase(), f); } catch { /* another version */ } };
        const now = (playing) => tell({ time: num(p.currentTime), sec: num(p.duration), ...(playing === undefined ? {} : { playing }) });
        on('PLAY', () => now(true)); on('PLAYING', () => now(true)); on('PAUSE', () => now(false)); on('ENDED', () => now(false)); on('SEEKED', () => now()); let t = 0; on('TIME_UPDATE', () => { if (Date.now() - t > 400) { t = Date.now(); now(); } });
      }
    } else {
      // a player we cannot talk to still has an ordinary video in the page
      const v = document.querySelector('video'); if (v && !bound.has(v)) { bound.add(v); media = v; const now = (playing) => tell({ time: num(v.currentTime), sec: num(v.duration), ...(playing === undefined ? {} : { playing }) }); v.addEventListener('play', () => now(true)); v.addEventListener('pause', () => now(false)); v.addEventListener('seeked', () => now()); let t = 0; v.addEventListener('timeupdate', () => { if (Date.now() - t > 400) { t = Date.now(); now(); } }); }
    }
  }
  setInterval(tick, 400);
  addEventListener('message', (e) => { if (e.origin !== HOME || !e.data || e.data.tmx !== 'seek' || !media) return; try { media.currentTime = Math.max(0, num(e.data.t)); media.play(); } catch { /* not ready yet */ } });
})();
