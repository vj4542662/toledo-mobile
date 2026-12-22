/* Runs inside Kaltura's own player page (KU Leuven's weblectures). Tells our page which files there are and how far the
   player is, and jumps to a moment when our page asks. It changes nothing in the player. */
(() => {
  const HOME = 'https://ultra.edu.kuleuven.cloud';
  const from = [...(location.ancestorOrigins || [])];
  if (window.top === window || from[from.length - 1] !== HOME) return;
  const tell = (d) => { try { window.top.postMessage({ tmx: 'video', ...d }, HOME); } catch { /* the page is gone */ } };
  let media = null, asked = false, cfg = null, entry = '';
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const files = (s) => ((s && s.progressive) || []).filter((x) => x && x.url).map((x) => ({ h: num(x.height), w: num(x.width), url: String(x.url), rate: num(x.bandwidth || x.bitrate), type: x.mimetype || 'video/mp4' }));
  async function look(k) {
    if (asked || !cfg || !entry) return; asked = true;
    try {
      const p = new k.providers.Provider(cfg.provider || cfg), c = await p.getMediaConfig({ entryId: entry, ...(cfg.ks ? { ks: cfg.ks } : {}) }), l = files(c && c.sources);
      if (l.length) tell({ files: l, sec: num(c.sources.duration) });
    } catch { asked = false; }
  }
  // the page starts its player through one of these; what it was started with is what we need to ask for the files
  let real; const wrap = (f) => function start(o, m, ...r) { try { cfg = (o && o.config) || o || cfg; const i = (o && o.mediaInfo) || m; entry = (i && i.entryId) || entry; } catch { /* not the shape we know */ } return f.call(this, o, m, ...r); };
  try { Object.defineProperty(window, '__thumbnailEmbed', { configurable: true, get: () => real, set: (f) => { real = typeof f === 'function' ? wrap(f) : f; } }); } catch { /* already fixed */ }
  const bound = new WeakSet();
  function tick() {
    const k = window.KalturaPlayer; let p = null;
    if (k && k.getPlayers) { const all = Object.values(k.getPlayers() || {}); p = all[0] || null; }
    if (p) {
      try { cfg = cfg || p.config || p._localPlayer?.config; entry = entry || (p.getMediaInfo && (p.getMediaInfo() || {}).entryId) || (p.sources && p.sources.id) || ''; } catch { /* next time */ }
      if (!asked) { const l = files(p.sources); if (l.length) { asked = true; tell({ files: l, sec: num(p.sources.duration || p.duration) }); } else look(k); }
      if (!bound.has(p)) {
        bound.add(p); media = p; const E = (p.Event && p.Event.Core) || p.Event || {}, on = (n, f) => { try { p.addEventListener(E[n] || n.toLowerCase(), f); } catch { /* another version */ } };
        const now = (playing) => tell({ time: num(p.currentTime), sec: num(p.duration), ...(playing === undefined ? {} : { playing }) });
        on('PLAY', () => now(true)); on('PLAYING', () => now(true)); on('PAUSE', () => now(false)); on('ENDED', () => now(false)); on('SEEKED', () => now()); let t = 0; on('TIME_UPDATE', () => { if (Date.now() - t > 400) { t = Date.now(); now(); } });
      }
    } else {
      // a player we cannot talk to still has an ordinary video in the page
      const v = document.querySelector('video'); if (v && !bound.has(v)) { bound.add(v); media = v; const now = (playing) => tell({ time: num(v.currentTime), sec: num(v.duration), ...(playing === undefined ? {} : { playing }) }); v.addEventListener('play', () => now(true)); v.addEventListener('pause', () => now(false)); v.addEventListener('seeked', () => now()); let t = 0; v.addEventListener('timeupdate', () => { if (Date.now() - t > 400) { t = Date.now(); now(); } }); }
      if (k && k.providers) look(k);
    }
  }
  setInterval(tick, 700);
  addEventListener('message', (e) => { if (e.origin !== HOME || !e.data || e.data.tmx !== 'seek' || !media) return; try { media.currentTime = Math.max(0, num(e.data.t)); media.play(); } catch { /* not ready yet */ } });
})();
