  /* ================================================================== KURT (study places) */
  // kurt3.ghum.kuleuven.be is KU Leuven's study place booking app (Angular, JSON API under /api/, same origin, signed in
  // through the KU Leuven login). The app rebuilds it: your bookings and the libraries with live occupancy first, a
  // library shows its rooms with how many seats are free at the chosen hour, and a room opens straight on its floor
  // plan: tap a green seat, pick until when, book. Things the app doesn't cover (group rooms, laptops, check-in)
  // open KURT's own pages (?tm=orig).
  // your bookings that haven't ended yet, short, for the Agenda tab on the portal
  function krList(list) {
    const now = Date.now();
    return (Array.isArray(list) ? list : []).filter((r) => r && r.id != null && r.startDate && r.endDate && (String(r.endTime).slice(0, 5) === '00:00' ? fromYmd(r.endDate, '24:00') : fromYmd(r.endDate, r.endTime)) > now)
      .slice(0, 20).map((r) => ({ id: String(r.id), sd: r.startDate, st: String(r.startTime).slice(0, 5), ed: r.endDate, et: String(r.endTime).slice(0, 5), n: String(r.resourceName || '') }));
  }
  // the Agenda opens KURT in a hidden frame (?tm=krb, same site so you're signed in): read the bookings and hand them over
  function kurtBridge() {
    const say = (m) => { try { W.parent.postMessage(Object.assign({ tm4: 'kr' }, m), PORTAL_ORIGIN); } catch (_) {} };
    fetch(location.origin + '/api/reservations', { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((list) => { if (!Array.isArray(list)) throw new Error('geen lijst'); store.set('kurt:res', { ts: Date.now(), v: list }); say({ ok: true, list: krList(list) }); })
      .catch(() => say({ ok: false }));
  }
  function kurtApp() {
    const K = location.origin;
    const ORIG = (p) => K + (p || '/') + ((p || '/').includes('?') ? '&' : '?') + 'tm=orig';
    takeover('Studieplek', []);
    buildShell([
      { id: 'vandaag', label: 'Vandaag', icon: 'house', href: PORTAL + '?tm=vandaag' },
      { id: 'vakken', label: 'Vakken', icon: 'book', href: PORTAL + '?tm=vakken' },
      { id: 'rooster', label: 'Agenda', icon: 'calendar', href: PORTAL + '?tm=rooster' },
      { id: 'updates', label: 'Updates', icon: 'bell', href: PORTAL + '?tm=updates' },
      { id: 'meer', label: 'Meer', icon: 'grid', href: PORTAL + '?tm=meer' },
    ], 'meer');
    const main = $('#tm-main');
    const sec = document.createElement('section');
    sec.className = 'view on';
    sec.setAttribute('data-tm4', '');
    main.appendChild(sec);
    keepAlive('kurt', [[K + '/api/information']]);

    /* ---------- data */
    const get = (p) => api(K + '/api' + p, { cache: 'no-store' });
    const send = async (method, p, body) => {
      const r = await fetch(K + '/api' + p, { method, credentials: 'include', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const txt = await r.text();
      let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) {}
      if (!r.ok) { const e = new Error((typeof j === 'string' && j) || (j && (j.detail || j.message || j.title || j.error)) || txt.slice(0, 200) || 'HTTP ' + r.status); e.status = r.status; throw e; }
      return j;
    };
    let ME = store.get('kurt:me');
    const meP = get('/information').then((m) => { ME = m; store.set('kurt:me', m); return m; });
    // not signed in: KURT's own /login sends you through the KU Leuven login and back here
    const signIn = () => {
      const last = Number(ss.get('tm4-kurt-login')) || 0;
      if (Date.now() - last > 60e3) { ss.set('tm4-kurt-login', String(Date.now())); location.replace(K + '/login?returnUrl=' + encodeURIComponent(location.href)); return true; }
      return false;
    };
    meP.catch((e) => {
      if ((e && e.auth) || (e instanceof TypeError)) {
        if (!signIn()) put(sec, empty('lock', 'Niet aangemeld bij KURT', 'Meld je aan met je KU Leuven-account.', `<p style="margin-top:14px"><a class="btn" href="${esc(K + '/login?returnUrl=' + encodeURIComponent(location.href))}">Aanmelden</a></p>`));
      }
    });

    const nm = (s) => String(s || '').replace(/^.*? - /, '').replace(/\bSilent Study Seat\b/i, 'Plaats').replace(/\bStudy Seat\b/i, 'Plaats').replace(/\bSeat\b/i, 'Plaats').trim() || s;
    const seatNo = (s) => (/(\d+[A-Za-z]?)\s*$/.exec(String(s || '')) || [])[1] || nm(s);
    const NL_TYPES = { 302: 'Studieplek', 303: 'Collectieplek', 1: 'Groepswerkruimte', 307: 'Videocallplek', 55: 'Mediaruimte', 12: 'Laptop', 11: 'Audiokit', 22: 'Pentablet', 48: 'Podcastset', 13: 'Projectorkit', 14: 'Videokit', 15: 'Webconferentiekit', 101: 'Databank-pc', 52: 'Bibliotheekspel', 56: 'Studio', 21: 'Camerakit' };
    const NL_TAGS = { 'power socket nearby': 'Stopcontact', silence: 'Stilte', 'adjustable desk': 'Verstelbaar bureau', 'desk lamp': 'Bureaulamp', window: 'Aan het raam', screen: 'Scherm' };
    const NL_CITY = { Leuven: 'Leuven', Antwerp: 'Antwerpen', Bruges: 'Brugge', Brussels: 'Brussel', Kortrijk: 'Kortrijk', 'Learning Lab': 'Learning Lab' };
    const hours = (s) => { const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? `${m[1]}:${m[2]}–${m[3]}:${m[4]}` : ''; };
    // where today's opening hours stand right now: before opening, open, closing within the hour, or closed again
    const openNow = (l, now = new Date()) => {
      if (l.closedToday || /closed/i.test(l.openingHoursToday || '')) return { closed: true, txt: 'Vandaag gesloten' };
      const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(String(l.openingHoursToday || ''));
      if (!m) return { closed: false, txt: '' };
      const from = +m[1] * 60 + +m[2];
      let to = +m[3] * 60 + +m[4];
      if (to <= from) to += 24 * 60; // open past midnight
      const t = now.getHours() * 60 + now.getMinutes();
      const end = `${m[3]}:${m[4]}`;
      if (t < from) return { closed: false, txt: `Opent om ${m[1]}:${m[2]} (tot ${end})` };
      if (t >= to) return { closed: true, txt: 'Nu gesloten' };
      if (to - t <= 60) return { closed: false, txt: `Open · sluit om ${end}` };
      return { closed: false, txt: 'Open ' + hours(l.openingHoursToday) };
    };
    const openTxt = (l) => openNow(l).txt;
    const isClosed = (l) => openNow(l).closed;
    const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
    const hm = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
    const dur = (min) => (min % 60 ? `${Math.floor(min / 60)} u ${min % 60}` : `${min / 60} u`);
    const dayLbl = (v) => { const t = fromYmd(v); const n = dayDiff(t, Date.now()); return n === 0 ? 'Vandaag' : n === 1 ? 'Morgen' : cap(dShort(t)); };
    const enDate = (v) => new Date(fromYmd(v)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
    const occBar = (o) => {
      if (!o || !o.capacity) return '';
      const p = Math.min(100, Math.round((o.occupancy / o.capacity) * 100));
      return `<span class="ko-bar${p >= 90 ? ' full' : p >= 70 ? ' busy' : ''}"><i style="width:${p}%"></i></span>`;
    };
    const occTxt = (o) => (o && o.capacity ? (o.closed ? 'gesloten' : `${Math.max(0, o.capacity - o.occupancy)} van ${o.capacity} vrij`) : '');
    const favs = () => store.get('kurt:fav') || [];
    const seatFavs = () => store.get('kurt:seats') || [];
    const isSeatFav = (rid) => seatFavs().some((f) => f.rid === rid);
    const GROUP = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.2" r="3.2"/><path d="M3.2 19.6c.5-3.4 2.9-5.4 5.8-5.4s5.3 2 5.8 5.4"/><circle cx="16.8" cy="9.2" r="2.5"/><path d="M15.6 14.4c2.6-.5 4.7 1.2 5.2 4.4"/></svg>';
    const DOTS = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>';
    const PEN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h3.8L19 8.8a2 2 0 0 0 0-2.8l-1-1a2 2 0 0 0-2.8 0L4.5 15.7v3.8zM13.8 6.4l3.8 3.8"/></svg>';
    const TRASH = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6.8h15M9.5 6.8V4.6h5v2.2M6.6 6.8l.9 12.4a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5l.9-12.4M10.2 10.6v6.4M13.8 10.6v6.4"/></svg>';
    const STAR = (on) => `<svg class="i kstar${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>`;
    // known rooms (from the libraries you opened): id -> { l: library, n: name, t: resource types }, so a floor plan opens without asking KURT first
    const ZONES = store.get('kurt:zones') || {};
    const keepZones = (lid, zones) => { (zones || []).forEach((z) => { ZONES[z.id] = { l: Number(lid), n: (z.name || '').trim(), t: z.resourceTypeIds || [] }; }); store.set('kurt:zones', ZONES); };
    // answers KURT gave a moment ago are reused while you move between screens and when the page is opened again
    // (library -> floor plan opens at once). Kept in memory and in sessionStorage; cleared after booking or cancelling.
    const MEM = new Map();
    const MK = 'tm4-km:';
    const memo = (key, maxAge, fn) => {
      const c = MEM.get(key);
      if (c && Date.now() - c.ts < maxAge) return c.p;
      try {
        const sv = JSON.parse(sessionStorage.getItem(MK + key) || 'null');
        if (sv && Date.now() - sv.ts < maxAge) { const pv = Promise.resolve(sv.v); MEM.set(key, { ts: sv.ts, p: pv }); return pv; }
      } catch (_) {}
      const ts = Date.now();
      const pr = fn().then((v) => { try { sessionStorage.setItem(MK + key, JSON.stringify({ ts, v })); } catch (_) {} return v; });
      MEM.set(key, { ts, p: pr });
      pr.catch(() => MEM.delete(key));
      return pr;
    };
    const memoClear = () => {
      MEM.clear();
      try { Object.keys(sessionStorage).filter((k) => k.startsWith(MK)).forEach((k) => sessionStorage.removeItem(k)); } catch (_) {}
    };
    const parFor = (lid, types) => memo(`par:${lid}:${mainType(types)}`, 10 * 60e3, () => get(`/parameters?locationId=${lid}&resourceTypeId=${mainType(types)}`));
    const zoneAvail = (lid, zid, d, t) => memo(`za:${zid}:${d}:${t}`, 90e3, () => get(`/zoneavailabilities?locationId=${lid}&zoneId=${zid}&startDate=${d}&startTime=${t}`));
    // when do you want to come? One choice for the whole app (this visit); "Nu" = the first hour you can still book
    const WHEN = {
      get() { try { const w = JSON.parse(ss.get('tm4-kurt-when') || 'null'); return w && w.d >= ymd(Date.now()) ? w : null; } catch (_) { return null; } },
      set(w) { if (w) ss.set('tm4-kurt-when', JSON.stringify(w)); else ss.del('tm4-kurt-when'); },
    };

    /* ---------- router: #/ home, #/l/<location>, #/z/<zone>[?seat=<resource>], #/g/<location>[?d=<day>] group rooms,
       #/s/<reservation> find my seat */
    // KURT's own addresses (/locations/10, /zone/1) become the app's
    // Groepswerken (on Toledo) hands over a group: ?tmg=<name>&tmm=<email,email>. It opens #/gk (pick a library), then
    // KURT's normal group-room steps; the booking sheet adds the whole group at once. The group is only "active" during
    // that trip (sessionStorage tm4-kurt-g, dropped as soon as you go elsewhere in Studieplek). It is also kept in
    // kurt:groups, so the booking sheet can offer it later when you start from Studieplek yourself.
    const GRPS = () => store.get('kurt:groups') || [];
    {
      const sp = new URLSearchParams(location.search);
      // all your groups (Toledo hands them over: name~course~e-mail,e-mail!...), so the booking sheet can offer every one
      const all = sp.get('tmgs');
      if (all != null) {
        const list = String(all).split('!').map((x) => { const [n, c, m] = x.split('~'); const mm2 = String(m || '').split(',').map((y) => y.trim().toLowerCase()).filter((y) => /^[^@\s]+@[^@\s]+$/.test(y)).slice(0, 12); return n && mm2.length ? { n: n.slice(0, 60), c: String(c || '').slice(0, 80), m: mm2, id: (String(c || '') + '|' + n).toLowerCase() } : null; }).filter(Boolean).slice(0, 12);
        store.set('kurt:groups', list);
        if (!sp.get('tmm')) { try { history.replaceState(null, '', K + '/' + (location.hash || '#/')); } catch (_) {} }
      }
      const mm = (sp.get('tmm') || '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+$/.test(x)).slice(0, 12);
      if (mm.length) {
        const g = { n: (sp.get('tmg') || 'Groep').slice(0, 60), m: mm, c: (sp.get('tmc') || '').slice(0, 80), ts: Date.now() };
        g.id = (g.c + '|' + g.n).toLowerCase();
        store.set('kurt:groups', [g].concat(GRPS().filter((x) => x.id !== g.id)).slice(0, 8));
        ss.set('tm4-kurt-g', g.id);
        if (/^https:\/\/ultra\.edu\.kuleuven\.cloud\//.test(document.referrer)) ss.set('tm4-kurt-gback', document.referrer); else ss.del('tm4-kurt-gback');
        try { history.replaceState(null, '', K + '/#/gk'); } catch (_) {}
      }
    }
    const activeGrp = () => { const id = ss.get('tm4-kurt-g'); return id ? GRPS().find((x) => x.id === id) || null : null; };
    {
      const m = /^\/(locations|zone)\/(\d+)/.exec(location.pathname);
      const r = m ? `#/${m[1] === 'zone' ? 'z' : 'l'}/${m[2]}` : (/^#\//.test(location.hash) ? location.hash : '#/');
      try { history.replaceState(null, '', K + '/' + r); } catch (_) {}
    }
    const route = () => {
      const h = location.hash.replace(/^#/, '') || '/';
      const [path, q] = h.split('?');
      const p = path.split('/').filter(Boolean);
      return { name: p[0] || 'home', id: p[1] || '', q: new URLSearchParams(q || '') };
    };
    let depth = 0;
    const nav = (hash) => { depth++; location.hash = hash; };
    const back = () => { if (depth > 0) { depth--; history.back(); } else { const r = route(); location.replace(K + '/' + (r.name === 'z' && zoneLoc[r.id] ? '#/l/' + zoneLoc[r.id] : r.name === 'g' ? (activeGrp() ? '#/gk' : '#/l/' + r.id) : '#/')); } };
    const zoneLoc = store.get('kurt:zl') || {};
    let token = 0, keepY = 0;
    const show = (anim) => {
      const my = ++token;
      const r = route();
      if (r.name !== 'g' && r.name !== 'gk') ss.del('tm4-kurt-g'); // the group from Groepswerken doesn't stay behind in Studieplek
      closeBook();
      document.body.classList.toggle('kfull', r.name === 'z' || r.name === 's');
      sec.classList.remove('push', 'pop');
      if (anim) { void sec.offsetWidth; sec.classList.add(anim); }
      W.scrollTo(0, keepY); keepY = 0;
      if (r.name === 'ci') { ciWant = { rid: r.id, d: r.q.get('d') || '', t: r.q.get('t') || '' }; quiet = true; location.replace(K + '/#/'); return; }
      if (r.name === 'l') viewLoc(r.id, my);
      else if (r.name === 'z') viewZone(r.id, r.q, my);
      else if (r.name === 's') viewFind(r.id, my);
      else if (r.name === 'g') viewGroup(r.id, r.q, my);
      else if (r.name === 'gk' && activeGrp()) viewGk(my);
      else viewHome(my);
    };
    let lastLen = history.length, quiet = false;
    W.addEventListener('hashchange', () => { show(quiet ? '' : history.length > lastLen ? 'push' : 'pop'); quiet = false; lastLen = history.length; });
    // back in Safari after a while: occupancy and "open / gesloten" are stale, so draw the list again where you were
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      const r = route();
      if (!hiddenAt || Date.now() - hiddenAt < 3 * 60e3 || !['home', 'l'].includes(r.name) || $('.kb.on')) return;
      hiddenAt = 0;
      keepY = W.scrollY;
      show('');
    });

    /* ---------- home */
    // the libraries and their opening hours change once a day: fetched once a day; occupancy every time
    async function locData() {
      const today = ymd(Date.now());
      const old = store.get('kurt:locinfo');
      let tiles, info;
      if (old && old.day === today && old.tiles && old.v === 2) ({ tiles, info } = old);
      else {
        tiles = await get('/tiles');
        info = {};
        await Promise.all(tiles.flatMap((t) => t.locations).map((loc) => Promise.all([get('/locations/' + loc.id), get('/resourcetypes?locationId=' + loc.id).catch(() => [])]).then(([l, ty]) => {
          info[loc.id] = { unit: l.unit, address: l.address, openingHoursToday: l.openingHoursToday, closedToday: l.closedToday, zones: (l.zones || []).length, types: (ty || []).map((x) => x.id) };
          keepZones(loc.id, l.zones);
        }, () => {})));
        store.set('kurt:locinfo', { day: today, tiles, info, v: 2 });
      }
      const extra = {};
      await Promise.all(tiles.flatMap((t) => t.locations).map((loc) => get('/occupancies/' + loc.id).then((o) => o, () => null).then((o) => {
        extra[loc.id] = { l: info[loc.id], o: o && { capacity: o.capacity, occupancy: o.occupancy, closed: o.closed } };
      })));
      return { tiles, extra };
    }
    /* ---------- check in / check out (KURT's own /check-in page does the same: POST /validations/) */
    // a booking says "Booked" until you check in; remember our own check-ins too, KURT may be slow to show them
    const ciMap = () => { const m = store.get('kurt:ci') || {}; Object.keys(m).forEach((k) => { if (Date.now() - m[k] > 20 * 3600e3) delete m[k]; }); return m; };
    const isIn = (r) => !/checked[ -]?out|uitgecheckt/i.test(r.status || '') && (/checked[ -]?in|ingecheckt/i.test(r.status || '') || !!ciMap()[r.id]);
    const setIn = (id, on) => { const m = ciMap(); if (on) m[id] = Date.now(); else delete m[id]; store.set('kurt:ci', m); };
    // KURT's messages are a little markdown: keep bold and line breaks, drop links to its own pages
    const md = (t) => esc(String(t || '')).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    function ciDone(ok, title, sub, msgs) {
      const { layer, close } = openLayer(`<div class="sg upd-c">
        <span class="upd-ok${ok ? '' : ' warn'}">${ico(ok ? 'check' : 'warn')}</span>
        <h2>${esc(title)}</h2>
        ${sub ? `<p class="upd-v">${esc(sub)}</p>` : ''}
        ${msgs && msgs.length ? `<div class="kci-msg">${msgs.map((m) => `<p>${md(m)}</p>`).join('')}</div>` : ''}
        <button type="button" class="btn upd-go">Klaar</button></div>`, 'upd-layer', title);
      layer.querySelector('.upd-go').addEventListener('click', close);
    }
    async function validate(b, action) {
      const { r: rid, id, n } = b.dataset;
      const label = b.textContent;
      b.disabled = true; b.innerHTML = `<span class="spin"></span> ${action === 10 ? 'Inchecken' : 'Uitchecken'}…`;
      let res;
      try { res = await send('POST', '/validations/', { resourceId: Number(rid), action }); }
      catch (err) { b.disabled = false; b.textContent = label; ciDone(false, action === 10 ? 'Inchecken lukte niet' : 'Uitchecken lukte niet', n, [err.message || 'Probeer het straks opnieuw.']); return; }
      const st = res && res.status, msgs = (res && res.messages) || [];
      if (st === 10 || st === 13) setIn(id, true);
      if (st === 14) setIn(id, false);
      freshRes(); memoClear(); show();
      if (st === 10) ciDone(true, 'Ingecheckt', n, msgs);
      else if (st === 13) ciDone(true, 'Je bent al ingecheckt', n, msgs);
      else if (st === 14) ciDone(true, 'Uitgecheckt', n, msgs);
      else if (st === 11) ciDone(false, 'Geen reservatie op deze plaats', n, msgs);
      else ciDone(false, action === 10 ? 'Inchecken lukte niet' : 'Uitchecken lukte niet', n, msgs);
    }

    function locRow(loc, x) {
      const l = (x && x.l) || {};
      const o = x && x.o;
      const closed = isClosed(l);
      const sub = [openTxt(l), !closed && occTxt(o)].filter(Boolean).join(' · ');
      const th = loc.thumbnailUrl ? `<span class="ko-th" style="background-image:url('${esc(K + '/' + loc.thumbnailUrl)}')"></span>` : `<span class="ic soft">${ico('seat')}</span>`;
      return row({ href: '#/l/' + loc.id, iconHtml: th, title: loc.unit, subHtml: `${esc(sub || l.address || '')}${closed ? '' : occBar(o)}`, cls: 'ko-row' + (closed ? ' off' : '') });
    }
    function warm(lid) {
      const L = store.get('kurt:loc:' + lid);
      const zp = L && L.l && L.l.zones ? Promise.resolve(L.l.zones)
        : memo('loc:' + lid, 10 * 60e3, () => get('/locations/' + lid)).then((l) => { keepZones(lid, l.zones); return l.zones || []; });
      return zp.then((zones) => {
        if (!zones.length) return null;
        return parFor(lid, zones[0].resourceTypeIds).then((par) => {
          const sel = pickTime(par);
          if (sel.t) zones.forEach((z) => zoneAvail(lid, z.id, sel.d.value, sel.t.value).catch(() => {}));
        });
      }).catch(() => {});
    }
    // start loading the moment a finger touches a library or room, not when the tap ends
    document.addEventListener('pointerdown', (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#/"]');
      const m = a && /^#\/(l|z)\/(\d+)/.exec(a.getAttribute('href'));
      if (!m) return;
      const lid = m[1] === 'l' ? m[2] : ZONES[m[2]] && ZONES[m[2]].l;
      if (lid) warm(lid);
    }, { passive: true });
    // a booking only names its seat ("Agora - Silent Study Seat 111"): find its library by that prefix
    // Some prefixes don't match ("CBA - Boekenzaal Seat 109" is 2Bergen Arenberg): then KURT's resource details say it
    // (resLoc, remembered per seat in kurt:rl).
    const RL = store.get('kurt:rl') || {};
    const resLoc = (rid) => (RL[rid] ? Promise.resolve(RL[rid]) : memo('rl:' + rid, 10 * 60e3, () => get('/resources/' + rid + '?withDetails=true')).then((x) => {
      if (x && x.locationId) { RL[rid] = x.locationId; store.set('kurt:rl', RL); }
      return RL[rid] || null;
    }));
    function libOf(r, locs) {
      const lid = r.locationId || RL[r.resourceId];
      if (lid) return locs.find((l) => l.id === lid) || { id: lid, unit: '' };
      const pre = fold(String(r.resourceName || '').split(' - ')[0]);
      const w1 = pre.split(' ')[0];
      return (pre && (locs.find((l) => fold(l.unit).startsWith(pre) || fold(l.unit).includes(pre)) || (w1.length > 3 && locs.find((l) => fold(l.unit).startsWith(w1))))) || null;
    }
    function viewHome(my) {
      document.title = 'Studieplek';
      setNav({ title: 'Studieplek', back: { label: 'Meer', href: PORTAL + '?tm=meer', act: 'meer' } });
      const draw = (d) => {
        if (my !== token) return;
        const { tiles, extra } = d.loc || { tiles: null, extra: {} };
        const name = (ME && ME.firstName) || '';
        let h = `<div class="lt"><h1>Studieplek</h1><p class="lt-sub">KURT</p></div>`;
        // bookings: always first
        const res = (d.res || []).slice().sort((a, b) => (a.startDate + a.startTime).localeCompare(b.startDate + b.startTime));
        h += `<div class="sh"><h2>Mijn reservaties</h2>${res.length ? `<span class="sh-note">${res.length}</span>` : ''}</div>`;
        if (d.res === undefined) h += skGroup(1);
        else if (!res.length) h += `<div class="card ko-empty">${ico('seat')}<span>Je hebt geen reservaties. Kies hieronder een favoriet of een bibliotheek.</span></div>`;
        else {
          h += res.map((r) => {
            const now = Date.now(), s = fromYmd(r.startDate, r.startTime), e = r.endTime === '00:00' ? fromYmd(r.endDate, '24:00') : fromYmd(r.endDate, r.endTime);
            const live = now >= s - 15 * 60e3 && now < e;
            const hit = libOf(r, d.loc ? d.loc.tiles.flatMap((t) => t.locations) : []);
            if (!hit && d.loc && r.resourceId && !RL[r.resourceId]) resLoc(r.resourceId).then((x) => { if (x) draw(d); }, () => {});
            const isRoom = !/\d\s*$/.test(String(r.resourceName || ''));
            const unit = hit ? hit.unit : '';
            const cin = live && isIn(r);
            const dn = esc(nm(r.resourceName) + ' · ' + dayLbl(r.startDate) + ' ' + r.startTime + '–' + (r.endTime === '00:00' ? '24:00' : r.endTime));
            return `<div class="card kr${live ? ' live' : ''}"><div class="kr-top">${isRoom ? `<span class="kr-seat kr-room">${GROUP}</span>` : `<span class="kr-seat">${esc(seatNo(r.resourceName))}</span>`}<span class="kr-main"><b>${esc(isRoom ? 'Groepsruimte ' + nm(r.resourceName) : nm(r.resourceName))}</b><span>${esc(unit || (r.resourceName || '').split(' - ')[0])}</span></span><button type="button" class="kr-del kr-more" data-act="more" data-id="${esc(r.id)}" data-room="${isRoom ? 1 : ''}" data-edit="${r.isEditable === false ? '' : 1}" data-n="${esc(nm(r.resourceName) + ' · ' + dayLbl(r.startDate) + ' ' + r.startTime)}" aria-label="Meer opties" aria-haspopup="menu">${DOTS}</button></div>
              <div class="kr-when">${ico('clock')}<span><b>${esc(dayLbl(r.startDate))}</b> ${esc(r.startTime)}–${esc(r.endTime === '00:00' ? '24:00' : r.endTime)}${cin ? ' · <em>ingecheckt</em>' : live ? ' · <em>nu</em>' : until(s).toLowerCase() === dayLbl(r.startDate).toLowerCase() ? '' : ` · ${esc(until(s))}`}</span>${!cin && hasRem(r) && now < s + 30 * 60e3 ? `<span class="kr-bell" title="Herinnering staat in je agenda">${ico('bell')}</span>` : ''}</div>
              ${live ? `<div class="kr-acts"><button type="button" class="${cin ? 'red' : 'pri'}" data-act="${cin ? 'checkout' : 'checkin'}" data-r="${esc(r.resourceId)}" data-id="${esc(r.id)}" data-n="${dn}">${cin ? 'Uitchecken' : 'Inchecken'}</button></div>` : ''}</div>`;
          }).join('');
          h += `<p class="ko-hint">${ico('info')}Check in met de knop Inchecken of met de QR-code op je plek, binnen het eerste halfuur. 3 keer niet komen opdagen in 14 dagen = een week geen reservaties.</p>`;
        }
        if (!tiles) { h += `<div class="sh"><h2>Bibliotheken</h2></div>${skGroup(6)}`; put(sec, h); watchTitle(sec); return; }
        const all = tiles.flatMap((t) => t.locations);
        const fl = favs().map((id) => all.find((l) => l.id === id)).filter(Boolean);
        const fs = seatFavs();
        h += `<div class="sh"><h2>Favorieten</h2></div>`;
        if (!fl.length && !fs.length) h += `<div class="card ko-empty">${STAR(false)}<span>Tik op de ster bij een bibliotheek of bij een stoel, dan vind je ze hier terug.</span></div>`;
        if (fl.length) h += `<div class="group">${fl.map((l) => locRow(l, extra[l.id])).join('')}</div>`;
        if (fs.length) h += `<div class="group kfs-g"${fl.length ? ' style="margin-top:12px"' : ''}>${fs.map((f) => row({ href: `#/z/${f.zone}?seat=${f.rid}`, iconHtml: `<span class="kr-seat">${esc(seatNo(f.name))}</span>`, title: nm(f.name), sub: [f.unit, f.zname].filter(Boolean).join(' · '), cls: 'kfs' })).join('')}</div>`;
        h += `<div class="sh"><h2>Bibliotheken</h2></div>`;
        tiles.filter((t) => t.tileGroup === 1).forEach((t) => {
          h += `<div class="gh">${esc(NL_CITY[t.name] || t.name)}</div><div class="group">${t.locations.map((l) => locRow(l, extra[l.id])).join('')}</div>`;
        });
        const other = tiles.filter((t) => t.tileGroup !== 1);
        if (other.length) h += `<details class="rp-more"><summary>Faculteiten en diensten</summary>${other.map((t) => `<div class="gh">${esc(NL_CITY[t.name] || t.name)}</div><div class="group">${t.locations.map((l) => locRow(l, extra[l.id])).join('')}</div>`).join('')}</details>`;
        h += `<p class="fresh"><a href="${esc(ORIG('/'))}">Open de originele KURT</a></p>`;
        put(sec, h);
        watchTitle(sec);
      };
      const d = { res: store.get('kurt:res') ? store.get('kurt:res').v : undefined, loc: null };
      const cached = store.get('kurt:locs');
      if (cached) d.loc = cached.v;
      draw(d);
      // favourite seats: free right now, and until when?
      // your favourites are probably next: get them ready
      setTimeout(() => { if (my === token) [...new Set(favs().concat(seatFavs().map((f) => f.loc)))].slice(0, 4).forEach(warm); }, 700);
      get('/reservations').then((r) => { d.res = Array.isArray(r) ? r : []; store.set('kurt:res', { ts: Date.now(), v: d.res }); draw(d); if (my === token) ciOffer(d.res); }, () => { if (d.res === undefined) { d.res = []; draw(d); } });
      if (!cached || Date.now() - cached.ts > 3 * 60e3) {
        once('kurt:locs', locData).then((v) => { store.set('kurt:locs', { ts: Date.now(), v }); d.loc = v; draw(d); }, (e) => {
          if (my === token && !d.loc && !(e && e.auth)) put(sec, empty('warn', 'KURT reageert niet', 'Probeer het straks opnieuw.', `<p style="margin-top:14px"><a class="btn" href="${esc(ORIG('/'))}">Open KURT</a></p>`));
        });
      }
    }

    /* ---------- a library: its rooms, with free seats at the chosen hour */
    const mainType = (ids) => [302, 303, 1, 5, 6, 55, 131].find((t) => (ids || []).includes(t)) || (ids && ids[0]) || 302;
    let PAR = null; // the opening hours of the library on screen, for the time sheet
    function pickTime(par) {
      const ds = (par && par.startDates) || [];
      const w = WHEN.get();
      let d = (w && ds.find((x) => x.value === w.d)) || ds[0];
      if (!d || !d.startTimes.length) return { ds, d: null, t: null, now: true };
      const t = (w && d.value === w.d && (d.startTimes.find((x) => x.value === w.t) || d.startTimes.find((x) => x.value > w.t))) || d.startTimes[0];
      return { ds, d, t, now: !w || (d === ds[0] && t === d.startTimes[0] && d.value === ymd(Date.now())) };
    }
    const whenPill = (sel) => !sel.d ? '' : `<button type="button" class="kw" data-act="when">${ico('clock')}<span class="kw-t"><b>${sel.now ? 'Nu' : esc(dayLbl(sel.d.value))}</b><span>${sel.now ? `${esc(dayLbl(sel.d.value)).toLowerCase()} vanaf ${esc(sel.t.display)}` : `vanaf ${esc(sel.t.display)}`}</span></span><span class="kw-ch">Wijzig</span></button>`;
    function whenSheet(after) {
      const par = PAR;
      if (!par || !par.startDates || !par.startDates.length) return;
      const sel = pickTime(par);
      let day = sel.d.value;
      const layer = kbLayer('<div class="kw-h"><b>Wanneer wil je komen?</b></div><div class="kw-body"></div>');
      const scrim = layer.querySelector('.scrim'), kb = layer.querySelector('.kb'), body = layer.querySelector('.kw-body');
      const close = () => { scrim.classList.remove('on'); kb.classList.remove('on'); setTimeout(() => layer.remove(), 320); };
      const draw = () => {
        const d = par.startDates.find((x) => x.value === day) || par.startDates[0];
        put(body, `<button type="button" class="btn kw-now${sel.now ? ' on' : ''}" data-w="now">${ico('clock')}Nu, zo snel mogelijk</button>
          <div class="kb-l">Of kies een dag</div>
          <div class="chips kw-days">${par.startDates.map((x) => `<button type="button" class="chip${x.value === day ? ' on' : ''}" data-day="${esc(x.value)}">${esc(dayLbl(x.value))}</button>`).join('')}</div>
          <div class="kb-l">en een beginuur</div>
          <div class="kw-hours">${d.startTimes.map((x) => `<button type="button" class="kw-hr${!sel.now && d.value === sel.d.value && x.value === sel.t.value ? ' on' : ''}" data-t="${esc(x.value)}">${esc(x.display)}</button>`).join('')}</div>`);
      };
      draw();
      scrim.addEventListener('click', close);
      kb.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.day) { day = b.dataset.day; draw(); return; }
        if (b.dataset.w === 'now') WHEN.set(null);
        else if (b.dataset.t) WHEN.set({ d: day, t: b.dataset.t });
        else return;
        close();
        if (after) after(); else { keepY = W.scrollY; show(''); }
      });
    }
    async function viewLoc(id, my) {
      setNav({ back: { label: 'Studieplek', act: 'kback', href: '#/' }, title: '' });
      const c = store.get('kurt:loc:' + id);
      const draw = (L, par, avail) => {
        if (my !== token) return;
        const l = L.l, o = L.o;
        const fav = favs().includes(Number(id));
        document.title = l.unit;
        setNav({ back: { label: 'Studieplek', act: 'kback', href: '#/' }, title: l.unit, right: `<button type="button" class="nb" data-act="fav" data-id="${esc(id)}" aria-label="${fav ? 'Uit favorieten' : 'Bij favorieten'}">${STAR(fav)}</button>` });
        if (par) PAR = par;
        const sel = pickTime(par);
        const zones = l.zones || [];
        zones.forEach((z) => { zoneLoc[z.id] = Number(id); });
        store.set('kurt:zl', zoneLoc);
        keepZones(id, zones);
        let h = l.fullImageUrl ? `<div class="ko-hero" style="background-image:url('${esc(K + '/' + l.fullImageUrl)}')"></div>` : '';
        const ll = l.navigationUrl && /query=([-\d.]+)%2C([-\d.]+)/.exec(l.navigationUrl);
        const rt = [ll ? `<a href="https://maps.apple.com/?daddr=${ll[1]},${ll[2]}&q=${encodeURIComponent(l.unit)}">Route</a>` : '', l.navigationUrl ? `<a href="${esc(l.navigationUrl)}">${ll ? 'Google Maps' : 'Route'}</a>` : ''].filter(Boolean);
        h += `<div class="lt"><h1${l.unit.length > 22 ? ' class="long"' : ''}>${esc(l.unit)}</h1><p class="lt-sub">${esc([openTxt(l), l.address].filter(Boolean).join(' · '))}</p>${rt.length ? `<p class="kroute">${ico('pin')}${rt.join('<i>·</i>')}</p>` : ''}</div>`;
        if (o && o.capacity && !o.closed) h += `<div class="ko-occ"><span><b>${Math.max(0, o.capacity - o.occupancy)}</b> van ${o.capacity} plaatsen vrij nu</span>${occBar(o)}</div>`;
        if ((L.types || []).some((t) => t.id === 1)) h += `<a class="card kg-cta" href="#/g/${esc(id)}"><span class="kg-ic">${GROUP}</span><span class="kr-main"><b>Groepswerkruimte reserveren</b><span>Zie welke lokalen vrij zijn en reserveer</span></span><svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1.5 1.5 6.5 7l-5 5.5"/></svg></a>`;
        if (zones.length) {
          h += `<div class="sh"><h2>Kies je plek</h2></div>`;
          h += par ? whenPill(sel) : '<div class="kw sk"></div>';
          h += `<div class="kz-list">${zones.map((z) => {
            const a = avail && avail[z.id];
            const free = a ? a.availabilities.filter((s) => s.availableHours > 0) : null;
            const best = free && free.length ? Math.max(...free.map((s) => s.availableHours)) : 0;
            const fp = a && a.floorPlan && a.floorPlan.floorPlanUrl;
            const fpc = fp || (store.get('kurt:fp') || {})[z.id];
            return `<a class="kz${free && !free.length ? ' none' : ''}" href="#/z/${z.id}"><span class="kz-fp"${fpc ? ` style="background-image:url('${esc(fpc)}')"` : ''}></span><span class="kz-t"><b>${esc(z.name.trim())}</b><span>${free == null ? '<span class="sk" style="display:inline-block;width:90px"></span>' : free.length ? `<em>${free.length} vrij</em> · max. ${best} u` : 'Niets vrij op dit uur'}</span></span><span class="kz-go">${ico('pin')}Kaart</span></a>`;
          }).join('')}</div>`;
        } else h += `<div class="card ko-none">${ico('info')}<span>Deze locatie heeft geen plattegrond in KURT. Reserveer hier via KURT zelf.</span></div>`;
        const types = (L.types || []).filter((t) => t.id !== 1 && (!zones.length || ![302, 303].includes(t.id)));
        if (types.length) h += `<div class="gh">Ook te reserveren</div><div class="group">${types.map((t) => row({ href: ORIG('/locations/' + id), icon: 'seat', soft: true, title: NL_TYPES[t.id] || t.name, sub: 'In KURT zelf', external: true })).join('')}</div>`;
        if (L.news && L.news.length) h += `<details class="rp-more"><summary>Berichten van ${esc(l.unit)}</summary>${L.news.map((n) => `<p class="rp-list">${esc(textOf(n.title || ''))}${n.title ? ': ' : ''}${esc(textOf(n.content || n.text || ''))}</p>`).join('')}</details>`;
        put(sec, h);
        watchTitle(sec);
      };
      // everything at once: the library, its hours and the free seats per room (rooms known from last time start right away)
      let L = c, par = null, avail = null;
      const redraw = () => { if (L) draw(L, par, avail); };
      if (c) redraw();
      else put(sec, `<div class="ko-hero sk"></div><div class="lt"><h1>&nbsp;</h1></div>${skGroup(3)}`);
      const loadAvail = (zones) => {
        if (!zones.length) return Promise.resolve();
        return parFor(id, zones[0].resourceTypeIds).catch(() => null).then((p) => {
          par = p; if (my !== token) return null;
          redraw();
          const sel = pickTime(par);
          if (!sel.t) return null;
          const got = {};
          return Promise.all(zones.map((z) => zoneAvail(id, z.id, sel.d.value, sel.t.value).then((a) => { got[z.id] = a; }, () => { got[z.id] = { availabilities: [] }; })))
            .then(() => {
              const fpm = store.get('kurt:fp') || {};
              Object.keys(got).forEach((zid) => { const u = got[zid].floorPlan && got[zid].floorPlan.floorPlanUrl; if (u) fpm[zid] = u; });
              store.set('kurt:fp', fpm);
              avail = got; redraw();
            });
        });
      };
      const early = c && (c.l.zones || []).length ? loadAvail(c.l.zones) : null;
      try {
        const [l, o, types, news] = await Promise.all([get('/locations/' + id), get('/occupancies/' + id).catch(() => null), get('/resourcetypes?locationId=' + id).catch(() => []), get('/news?locationId=' + id).catch(() => null)]);
        L = { l, o, types, news: Array.isArray(news) ? news : news ? [news] : [] };
        store.set('kurt:loc:' + id, L);
        redraw();
        const same = c && JSON.stringify((c.l.zones || []).map((z) => z.id)) === JSON.stringify((l.zones || []).map((z) => z.id));
        if (!early || !same) await loadAvail(l.zones || []); else await early;
      } catch (e) {
        if (my === token && !c && !(e && e.auth)) put(sec, empty('warn', 'Locatie kon niet geladen worden', '', `<p style="margin-top:14px"><a class="btn" href="${esc(ORIG('/locations/' + id))}">Open in KURT</a></p>`));
      }
    }

    /* ---------- group work rooms: a day, every room with its free hours, tap an hour to book */
    // one request gives every room of the day with its hours (startTime '' = the whole day)
    const roomsFor = (lid, day) => memo(`gr:${lid}:${day}`, 60e3, async () => {
      let all = [];
      for (let pg = 0; pg < 6; pg++) {
        const a = await get(`/resourcetypeavailabilities?locationId=${lid}&zoneId=-1&resourceTypeId=1&pageNumber=${pg}&startDate=${day}&startTime=&endDate=${day}&endTime=&participantCount=-1&tagIds=&exactMatch=false&onlyFavorites=false&resourceNameInfix=&version=2.0`);
        const v = (a && a.availabilities) || [];
        all = all.concat(v);
        if (v.length < 25) break;
      }
      return all;
    });
    const roomCode = (n) => String(n || '').split(' - ')[0].replace(/^\S+\s+/, '');
    // the hours of a room: free = 'A' and not already over
    const roomSlots = (a, day) => {
      const al = a.slotAllocation || '';
      const slot = Math.round(1440 / (al.length || 24)) || 60;
      const nowMin = day === ymd(Date.now()) ? (Date.now() - fromYmd(day)) / 60e3 : -1;
      const out = [];
      for (let i = 0; i < al.length; i++) {
        if (al[i] === 'C') continue;
        out.push({ i, m: i * slot, free: al[i] === 'A' && (i + 1) * slot > nowMin + 10 });
      }
      return { slot, out };
    };
    const blocks = (sl) => {
      const b = [];
      sl.out.forEach((x) => { if (!x.free) return; const l = b[b.length - 1]; if (l && l.e === x.m) l.e = x.m + sl.slot; else b.push({ s: x.m, e: x.m + sl.slot }); });
      return b;
    };
    let GR = null; // the group room page on screen
    // from Groepswerken: first which library (only those with group rooms, your favourites first), then the normal steps
    async function viewGk(my) {
      const g = activeGrp();
      document.title = 'Groepsruimte boeken';
      setNav({ back: { label: ss.get('tm4-kurt-gback') ? 'Groepswerken' : 'Studieplek', act: 'gkback', href: '#/' }, title: '', always: true });
      const head = `<div class="lt"><h1>Groepsruimte boeken</h1><p class="lt-sub">Voor ${esc(g.n)}${g.c ? ' · ' + esc(g.c) : ''} · ${g.m.length + 1} personen</p></div><div class="sh"><h2>Kies een bibliotheek</h2></div>`;
      const draw = (d) => {
        if (my !== token) return;
        if (!d) { put(sec, head + skGroup(6)); return; }
        const all = d.tiles.flatMap((t) => t.locations).filter((l) => ((d.extra[l.id] || {}).l || {}).types && d.extra[l.id].l.types.includes(1));
        const fav = favs();
        const rowG = (l) => {
          const x = d.extra[l.id] || {}, li = x.l || {};
          const closed = isClosed(li);
          const th = l.thumbnailUrl ? `<span class="ko-th" style="background-image:url('${esc(K + '/' + l.thumbnailUrl)}')"></span>` : `<span class="ic soft">${GROUP}</span>`;
          return row({ href: '#/g/' + l.id, iconHtml: th, title: (fav.includes(l.id) ? '★ ' : '') + l.unit, sub: openTxt(li) || li.address || '', cls: 'ko-row' + (closed ? ' off' : '') });
        };
        const top = fav.map((id) => all.find((l) => l.id === id)).filter(Boolean);
        let h = head;
        if (!all.length) h += empty('info', 'Geen bibliotheken gevonden', 'KURT geeft nu geen bibliotheken met groepswerkruimtes.');
        if (top.length) h += `<div class="gh">Favorieten</div><div class="group">${top.map(rowG).join('')}</div>`;
        d.tiles.forEach((t) => {
          const ls = t.locations.filter((l) => all.includes(l) && !top.includes(l));
          if (ls.length) h += `<div class="gh">${esc(NL_CITY[t.name] || t.name)}</div><div class="group">${ls.map(rowG).join('')}</div>`;
        });
        put(sec, h);
      };
      const cached = store.get('kurt:locs');
      draw(cached && cached.v);
      if (!cached || Date.now() - cached.ts > 3 * 60e3) once('kurt:locs', locData).then((v) => { store.set('kurt:locs', { ts: Date.now(), v }); draw(v); }, () => { if (!cached) put(sec, head + empty('warn', 'KURT reageert niet', 'Probeer het straks opnieuw.')); });
    }
    async function viewGroup(lid, q, my) {
      const info = ((store.get('kurt:locinfo') || {}).info || {})[lid] || {};
      const unit = info.unit || (((store.get('kurt:loc:' + lid) || {}).l) || {}).unit || '';
      document.title = 'Groepswerkruimtes';
      setNav({ back: { label: 'Terug', act: 'kback', href: '#/l/' + lid }, title: 'Groepsruimtes', always: true });
      store.set('kurt:glast', Number(lid));
      const ag = activeGrp();
      const head = `<div class="lt"><h1>Groepswerkruimtes</h1><p class="lt-sub">${esc(unit)}${ag ? ' · voor ' + esc(ag.n) : ''}</p></div>`;
      put(sec, head + '<div class="kg-days sk" style="height:50px"></div>' + skGroup(4));
      let par;
      try { par = await parFor(lid, [1]); } catch (e) { if (my === token && !(e && e.auth)) put(sec, head + empty('warn', 'Groepsruimtes konden niet geladen worden', '', `<p style="margin-top:14px"><a class="btn" href="${esc(ORIG('/locations/' + lid))}">Open in KURT</a></p>`)); return; }
      if (my !== token) return;
      const days = ((par && par.startDates) || []).map((d) => d.value);
      let day = q.get('d');
      if (!days.includes(day)) day = days[0];
      const dayRow = `<div class="kg-days">${days.map((v) => `<button type="button" class="chip${v === day ? ' on' : ''}" data-act="gday" data-l="${esc(lid)}" data-d="${v}">${esc(dayLbl(v))}<small>${esc(String(new Date(fromYmd(v)).getDate()))}/${new Date(fromYmd(v)).getMonth() + 1}</small></button>`).join('')}</div>`;
      if (!day) { put(sec, head + empty('info', 'Geen dagen om te reserveren', 'KURT geeft voor deze bibliotheek geen dagen voor groepsruimtes.')); return; }
      put(sec, head + dayRow + skGroup(4));
      const onDay = sec.querySelector('.kg-days .on'); if (onDay) onDay.scrollIntoView({ block: 'nearest', inline: 'center' });
      let rooms;
      try { rooms = await roomsFor(lid, day); } catch (e) { if (my === token && !(e && e.auth)) put(sec, head + dayRow + empty('warn', 'Groepsruimtes konden niet geladen worden', '')); return; }
      if (my !== token) return;
      const list = rooms.map((a) => { const sl = roomSlots(a, day); return { a, sl, b: blocks(sl) }; });
      list.sort((x, y) => (y.b.length > 0) - (x.b.length > 0) || String(x.a.name).localeCompare(String(y.a.name)));
      GR = { lid, day, unit, list };
      // first when, then which room: start hour and length at the top, below them the rooms that are free then
      let lo = 99, hi = 0;
      list.forEach(({ sl }) => { if (sl.out.length) { lo = Math.min(lo, sl.out[0].i); hi = Math.max(hi, sl.out[sl.out.length - 1].i + 1); } });
      if (lo >= hi) { lo = 8; hi = 22; }
      const slotM = (list[0] && list[0].sl.slot) || 60;
      const freeAt = (it, i) => { const x = it.sl.out.find((y) => y.i === i); return !!(x && x.free); };
      const runFrom = (it, i) => { let k = i; while (k < hi && freeAt(it, k)) k++; return k - i; };
      const hrs = [];
      for (let i = lo; i < hi; i++) if (list.some((it) => it.sl.out.some((x) => x.i === i && x.free)) || hrs.length) hrs.push(i);
      while (hrs.length && !list.some((it) => freeAt(it, hrs[hrs.length - 1]))) hrs.pop();
      const maxU = Math.max(1, Math.floor(Math.max(...list.map((x) => x.a.maxDurationMinutes || 240)) / slotM));
      const durs = [1, 2, 3, 4].filter((u) => u <= maxU);
      // rooms with the same name ("Tulp 1" three times): name them by their code instead
      const cnt = {};
      list.forEach(({ a }) => { const k = nm(a.name); cnt[k] = (cnt[k] || 0) + 1; });
      const names = (a) => { const dup = cnt[nm(a.name)] > 1 && roomCode(a.name); return { title: dup ? roomCode(a.name) : nm(a.name), sub: [dup ? nm(a.name) : roomCode(a.name), `${a.minParticipants}–${a.maxParticipants} pers.`].filter(Boolean).join(' · ') }; };
      let t = Number(q.get('t')), u = Number(q.get('u')) || store.get('kurt:gu') || 2;
      if (!hrs.includes(t)) t = hrs.find((i) => list.some((it) => runFrom(it, i) >= Math.min(u, 2))) != null ? hrs.find((i) => list.some((it) => runFrom(it, i) >= Math.min(u, 2))) : hrs[0];
      if (!durs.includes(u)) u = Math.min(2, durs[durs.length - 1]);
      const n = hi - lo, pct = (i) => ((i - lo) / n) * 100;
      const mini = (it) => {
        const cells = [];
        for (let i = lo; i < hi; i++) { const x = it.sl.out.find((y) => y.i === i); cells.push(`<i class="${x ? (x.free ? 'f' : 'b') : 'c'}"></i>`); }
        return `<span class="kg-mini">${cells.join('')}<span class="kg-win" style="left:${pct(t).toFixed(2)}%;width:${((u / n) * 100).toFixed(2)}%"></span></span>`;
      };
      const draw = () => {
        try { history.replaceState(null, '', K + `/#/g/${lid}?d=${day}&t=${t}&u=${u}`); } catch (_) {}
        const tEnd = t + u;
        const full = [], part = [], none = [];
        list.forEach((it) => { const run = t == null ? 0 : runFrom(it, t); (run >= u ? full : run > 0 ? part : none).push({ it, run }); });
        const row = ({ it, run }, kind) => {
          const { a } = it, nmv = names(a);
          let st, btn = '';
          if (kind === 'full') { st = `<em class="ok">Vrij ${hm(t * slotM)}–${hm(tEnd * slotM)}</em>`; btn = '<span class="kg-go">Kies</span>'; }
          else if (kind === 'part') { st = `<em class="half">Vrij tot ${hm((t + run) * slotM)}</em>`; btn = '<span class="kg-go alt">Kies</span>'; }
          else { const nx = it.sl.out.find((x) => x.i > t && x.free); st = `<em>${nx ? `Bezet · vrij vanaf ${hm(nx.i * slotM)}` : 'Bezet'}</em>`; }
          const end = kind === 'full' ? tEnd * slotM : (t + run) * slotM;
          return `<button type="button" class="kgr2 ${kind}" data-act="groom" data-r="${a.id}"${kind !== 'none' ? ` data-t="${t}" data-e="${end}"` : ''}${kind === 'none' && !it.b.length ? ' disabled' : ''}><span class="kr-main"><b>${esc(nmv.title)}</b><span>${esc(nmv.sub)}</span>${st}${mini(it)}</span>${btn}</button>`;
        };
        let h = head + dayRow;
        if (!hrs.length) {
          h += `<div class="card ko-empty">${ico('info')}<span>Alle ${list.length} lokalen zijn volzet ${esc(dayLbl(day).toLowerCase())}. Kies hierboven een andere dag.</span></div>`;
        } else {
          h += `<div class="kg-pick"><div class="kb-l">Beginuur</div><div class="kg-tchips">${hrs.map((i) => `<button type="button" class="chip${i === t ? ' on' : ''}" data-act="gt" data-v="${i}">${hm(i * slotM)}</button>`).join('')}</div>
            <div class="kb-l">Hoelang?</div><div class="kg-seg">${durs.map((d) => `<button type="button" class="${d === u ? 'on' : ''}" data-act="gu" data-v="${d}">${d} uur</button>`).join('')}</div></div>`;
          h += `<p class="kg-sum">${full.length ? `<b>${full.length}</b> ${full.length === 1 ? 'lokaal is' : 'lokalen zijn'} vrij van ${hm(t * slotM)} tot ${hm(tEnd * slotM)}.` : `Geen lokaal is de hele tijd vrij van ${hm(t * slotM)} tot ${hm(tEnd * slotM)}.${part.length ? ' Deze zijn korter vrij:' : ''}`}</p>`;
          if (full.length) h += `<div class="group kg-list2">${full.map((x) => row(x, 'full')).join('')}</div>`;
          if (part.length) h += `${full.length ? `<div class="gh">Korter vrij vanaf ${hm(t * slotM)}</div>` : ''}<div class="group kg-list2">${part.map((x) => row(x, 'part')).join('')}</div>`;
          if (none.length) h += `<details class="rp-more kg-full"><summary>${none.length} ${none.length === 1 ? 'lokaal' : 'lokalen'} bezet om ${hm(t * slotM)}</summary><div class="group kg-list2">${none.map((x) => row(x, 'none')).join('')}</div></details>`;
        }
        h += `<p class="fresh"><a href="${esc(ORIG('/locations/' + lid))}">Open in de originele KURT</a></p>`;
        put(sec, h);
        const a1 = sec.querySelector('.kg-days .on'); if (a1) a1.scrollIntoView({ block: 'nearest', inline: 'center' });
        const a2 = sec.querySelector('.kg-tchips .on'); if (a2) a2.scrollIntoView({ block: 'nearest', inline: 'center' });
      };
      GR.set = (k, v) => { const y = W.scrollY; if (k === 't') t = v; else { u = v; store.set('kurt:gu', v); } draw(); W.scrollTo(0, y); };
      draw();
    }

    // book a group room: until when, a subject and your group (KURT asks at least minParticipants people, you included)
    async function pickRoom(rid, at, wantEnd) {
      if (!GR) return;
      const it = GR.list.find((x) => String(x.a.id) === String(rid));
      if (!it) return;
      const { a, sl } = it, day = GR.day, slot = sl.slot;
      closeBook();
      const al = a.slotAllocation || '';
      const maxMin = a.maxDurationMinutes || 240;
      const starts = sl.out.filter((x) => x.free).map((x) => x.i);
      if (!starts.length) return;
      const endsFrom = (si) => { const e = []; for (let k = si; k < al.length && al[k] === 'A' && (k - si + 1) * slot <= maxMin; k++) e.push((k + 1) * slot); return e; };
      const me = ME || {};
      const st = {
        si: at == null ? starts[0] : (starts.find((i) => i >= at) != null ? starts.find((i) => i >= at) : starts[starts.length - 1]),
        end: 0,
        subj: store.get('kurt:gsubj') || 'Groepswerk',
        ppl: me.uid ? [{ uid: me.uid, email: me.email, me: true }] : [],
        q: '', busy: false, err: '',
      };
      const pickEnd = () => { const e = endsFrom(st.si); st.end = e[Math.min(e.length, 2) - 1]; };
      pickEnd();
      if (wantEnd && endsFrom(st.si).includes(wantEnd)) st.end = wantEnd;
      const dupName = GR.list.filter((x) => nm(x.a.name) === nm(a.name)).length > 1 && roomCode(a.name);
      const layer = kbLayer(`
        <div class="kb-h"><span class="kr-seat kr-room">${GROUP}</span><span class="kr-main"><b>${esc(dupName ? roomCode(a.name) : nm(a.name))}</b><span>${esc([dupName ? nm(a.name) : roomCode(a.name), GR.unit].filter(Boolean).join(' · '))}</span></span></div>
        <div class="kb-when kb-when-s">${ico('clock')}<span><b>${esc(dayLbl(day))}</b> · vrij ${esc(it.b.map((x) => `${hm(x.s)}–${hm(x.e)}`).join(', '))}</span></div>
        <div class="kb-body"></div>`);
      bookLayer = layer;
      const scrim = layer.querySelector('.scrim'), kb = layer.querySelector('.kb'), body = kb.querySelector('.kb-body');
      scrim.addEventListener('click', closeBook);
      let res = null;
      memo('res:' + a.id, 30 * 60e3, () => get(`/resources/${a.id}?withDetails=true`)).then((x) => { res = x; draw(); }, () => {});
      // saved groups with someone who isn't in the list yet
      const grpIn = (g) => g.m.every((em) => st.ppl.some((y) => String(y.email || '').toLowerCase() === em) || (me.email && String(me.email).toLowerCase() === em));
      // came from Kies with a start hour and a length already chosen: show them, don't ask again (Wijzig opens the chips)
      st.pick = !(wantEnd && st.end === wantEnd);
      if (!st.pick) kb.querySelector('.kb-when').hidden = true;
      const mates = () => (store.get('kurt:mates') || []).filter((m) => !st.ppl.some((x) => x.uid.toUpperCase() === m.uid.toUpperCase()));
      const draw = () => {
        if (!layer.isConnected) return;
        const n = st.ppl.length, min = a.minParticipants || 1, max = a.maxParticipants || 99;
        const need = Math.max(0, min - n);
        const subjOk = !(res && res.subjectIsRequired) || st.subj.trim().length >= 4;
        const ok = !need && subjOk && st.ppl.length && !st.busy;
        const rules = ((res && (res.conditionsOfUseNlUrl || res.conditionsOfUseEnUrl)) || '').trim();
        const start = st.si * slot, ends = endsFrom(st.si);
        const G = GRPS();
        body.innerHTML = (st.pick ? `<div class="kb-l">Vanaf</div>
          <div class="chips kb-ends kg-starts">${starts.map((i) => `<button type="button" class="chip${i === st.si ? ' on' : ''}${starts.includes(i - 1) ? '' : ' gap'}" data-act="start" data-i="${i}">${hm(i * slot)}</button>`).join('')}</div>
          <div class="kb-l">Tot</div>
          <div class="chips kb-ends">${ends.map((m) => `<button type="button" class="chip${m === st.end ? ' on' : ''}" data-act="end" data-m="${m}">${hm(m)}<small>${dur(m - start)}</small></button>`).join('')}</div>`
          : `<div class="kb-when kg-chosen">${ico('clock')}<span><b>${esc(dayLbl(day))}</b> · ${hm(start)}–${hm(st.end)} <small>(${dur(st.end - start)})</small></span><button type="button" data-act="gtime">Wijzig</button></div>`) + `
          <label class="kb-l" for="kg-subj">Onderwerp</label>
          <input id="kg-subj" class="kg-in" type="text" maxlength="100" autocomplete="off" value="${esc(st.subj)}" placeholder="Waarvoor? Bv. Groepswerk statistiek">
          <div class="kb-l kg-pl">Groepsleden <b>${n}</b><span> · ${min === max ? min : `${min} tot ${max}`} personen, jij inbegrepen</span></div>
          <div class="kg-ppl">${st.ppl.map((x) => `<div class="kg-p"><span class="kg-av">${esc((x.me ? (me.firstName || 'Jij') : x.email || x.uid).slice(0, 1).toUpperCase())}</span><span class="kr-main"><b>${esc(x.me ? 'Jij' : String(x.email || '').split('@')[0].replace(/\./g, ' ') || x.uid)}</b><span>${esc(x.uid)}</span></span>${x.me ? '' : `<button type="button" class="kg-x" data-act="gdel" data-u="${esc(x.uid)}" aria-label="Verwijder">${ico('close')}</button>`}</div>`).join('')}</div>
          ${G.length ? `<div class="kb-l kg-ml">Je groepen</div><div class="kg-glist">${G.map((g, i) => { const inn = grpIn(g); return `<div class="kg-g"><span class="kg-gi">${GROUP}</span><span class="kr-main"><b>${esc(g.n)}</b><span>${esc([g.c, (g.m.length + 1) + ' personen'].filter(Boolean).join(' · '))}</span></span>${inn ? `<span class="kg-gok">${ico('check')}Erin</span>` : `<button type="button" class="kg-gadd" data-act="ggrp" data-i="${i}"${st.busy || n >= max ? ' disabled' : ''}>Voeg toe</button>`}</div>`; }).join('')}</div>` : ''}
          ${n < max ? `<div class="kb-l kg-ml">${G.length ? 'Of iemand anders' : 'Voeg iemand toe'}</div><form class="kg-add"><input id="kg-q" class="kg-in" type="text" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="r-nummer of e-mail" value="${esc(st.q)}"><button type="submit" class="kg-addb"${st.busy ? ' disabled' : ''}>${st.busy ? '<span class="spin"></span>' : 'Voeg toe'}</button></form>` : ''}
          ${st.err ? `<p class="ko-hint err">${ico('warn')}${esc(st.err)}</p>` : ''}
          ${n < max && mates().length ? `<div class="kb-l kg-ml">Eerder in je groep</div><div class="kg-mates">${mates().slice(0, 8).map((m) => `<button type="button" class="chip" data-act="gmate" data-u="${esc(m.uid)}">+ ${esc(String(m.email || '').split('@')[0].replace(/\./g, ' ') || m.uid)}</button>`).join('')}</div>` : ''}
          <button type="button" class="btn kb-go" data-act="gbook"${ok ? '' : ' disabled'}>${need ? `Nog ${need} ${need === 1 ? 'groepslid' : 'groepsleden'} nodig` : !subjOk ? 'Vul een onderwerp in (min. 4 tekens)' : `Reserveer · ${hm(start)}–${hm(st.end)}`}</button>
          <p class="kb-legal">Je gaat akkoord met het ${rules ? `<a href="${esc(rules)}">reglement</a>` : 'reglement'}. Check in met de QR-code in het lokaal, binnen het eerste halfuur.</p>`;
        const on = body.querySelector('.kb-ends .chip.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
      };
      const add = async (idf) => {
        idf = String(idf || '').trim();
        if (!idf || st.busy) return;
        if (/^[rusbm]\d{5,}$/i.test(idf)) idf = idf.toUpperCase();
        st.busy = true; st.err = ''; draw();
        try {
          const x = await get('/participants/' + encodeURIComponent(idf));
          if (!x || !x.uid) throw new Error('');
          if (st.ppl.some((y) => y.uid.toUpperCase() === x.uid.toUpperCase())) st.err = 'Die persoon staat al in je groep.';
          else { st.ppl.push({ uid: x.uid, email: x.email }); st.q = ''; }
        } catch (e) { st.err = `Niemand gevonden voor "${idf}". Typ een r-nummer (bv. r0123456) of een KU Leuven-mailadres.`; }
        st.busy = false; draw();
        const q = body.querySelector('#kg-q'); if (q && !st.q && st.ppl.length < (a.maxParticipants || 99) && st.ppl.length < (a.minParticipants || 1)) q.focus();
      };
      // a whole group at once (from Groepswerken): look everyone up by e-mail, one after the other
      const addGroup = async (g) => {
        if (!g || st.busy) return;
        st.busy = true; st.err = ''; draw();
        const miss = [];
        for (const em of g.m) {
          if (st.ppl.length >= (a.maxParticipants || 99)) { miss.push(em); continue; }
          if (st.ppl.some((y) => String(y.email || '').toLowerCase() === em || (me.email && String(me.email).toLowerCase() === em))) continue;
          try {
            const x = await memo('pp:' + em, 24 * 3600e3, () => get('/participants/' + encodeURIComponent(em)));
            if (!x || !x.uid) throw new Error('');
            if (!st.ppl.some((y) => y.uid.toUpperCase() === x.uid.toUpperCase())) st.ppl.push({ uid: x.uid, email: x.email });
          } catch (_) { miss.push(em); }
        }
        if (g.n && (!st.subj || st.subj === 'Groepswerk')) st.subj = (g.c ? g.c + ' – ' : '') + g.n;
        st.busy = false;
        if (miss.length) st.err = st.ppl.length >= (a.maxParticipants || 99) ? `Dit lokaal is voor max. ${a.maxParticipants} personen: niet iedereen past erin.` : `Niet gevonden in KURT: ${miss.join(', ')}. Voeg ze toe met hun r-nummer.`;
        draw();
      };
      body.addEventListener('input', (e) => { if (e.target.id === 'kg-subj') { st.subj = e.target.value; const b = body.querySelector('[data-act="gbook"]'); const need = Math.max(0, (a.minParticipants || 1) - st.ppl.length); const ok = !need && (!(res && res.subjectIsRequired) || st.subj.trim().length >= 4); b.disabled = !ok; b.textContent = need ? `Nog ${need} ${need === 1 ? 'groepslid' : 'groepsleden'} nodig` : ok ? `Reserveer · ${hm(st.si * slot)}–${hm(st.end)}` : 'Vul een onderwerp in (min. 4 tekens)'; } else if (e.target.id === 'kg-q') st.q = e.target.value; });
      body.addEventListener('submit', (e) => { e.preventDefault(); add(st.q); });
      kb.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'end') { st.end = Number(b.dataset.m); draw(); return; }
        if (act === 'start') { st.si = Number(b.dataset.i); pickEnd(); draw(); return; }
        if (act === 'gdel') { st.ppl = st.ppl.filter((x) => x.me || x.uid !== b.dataset.u); draw(); return; }
        if (act === 'gmate') { const m = (store.get('kurt:mates') || []).find((x) => x.uid === b.dataset.u); if (m && st.ppl.length < (a.maxParticipants || 99)) { st.ppl.push({ uid: m.uid, email: m.email }); draw(); } return; }
        if (act === 'gtime') { st.pick = true; draw(); return; }
        if (act === 'ggrp') { addGroup(GRPS()[Number(b.dataset.i)]); return; }
        if (act === 'done') { closeBook(); ss.del('tm4-kurt-g'); nav('#/'); return; }
        if (act === 'rem') { if (lastBooked) { b.innerHTML = `${ico('check')}Herinnering toegevoegd`; addReminder(lastBooked, lastBooked.unit); } return; }
        if (act !== 'gbook' || b.disabled) return;
        b.disabled = true; b.innerHTML = '<span class="spin"></span> Reserveren…';
        try {
          if (!res) res = await memo('res:' + a.id, 30 * 60e3, () => get(`/resources/${a.id}?withDetails=true`));
          const end = st.end, start = st.si * slot;
          const endDate = end >= 1440 ? ymd(addDays(fromYmd(day), 1)) : day;
          const endTime = end >= 1440 ? '00:00' : hm(end);
          const parts = st.ppl.map(({ uid, email }) => ({ uid, email }));
          const subject = st.subj.trim() || res.name;
          // the same reservation KURT's own page sends
          const payload = {
            id: res.id, resourceName: res.name, subject, purpose: '', resourceId: a.id,
            startDate: day, startTime: hm(start), endDate, endTime, participants: parts,
            summary: [`Resource **${a.name}**`, `at **${a.unit}**`, `for **${parts.map((x) => String(x.email || '').replace('@', '&commat;')).join(', ')}**`, `from **${enDate(day)} ${hm(start)}** until **${enDate(endDate)} ${endTime}**`],
            withCheckIn: false,
          };
          if (res.additionalFields) payload.additionalFields = res.additionalFields;
          await send('POST', '/reservations/', payload);
          store.set('kurt:gsubj', subject);
          const others = parts.filter((x) => !me.uid || x.uid !== me.uid);
          store.set('kurt:mates', others.concat((store.get('kurt:mates') || []).filter((m) => !others.some((o) => o.uid === m.uid))).slice(0, 12));
          freshRes(); memoClear();
          kb.querySelector('.kb-when').hidden = true;
          body.innerHTML = `<div class="kb-ok">${ico('check')}<b>Gereserveerd</b><span>${esc(nm(a.name))} · ${esc(dayLbl(day))} ${hm(start)}–${hm(end)}</span><span>${parts.length} personen. Check in met de QR-code in het lokaal, binnen het eerste halfuur.</span></div><button type="button" class="btn ghost kb-rem" data-act="rem">${ico('bell')}Herinnering toevoegen</button><button type="button" class="btn kb-go" data-act="done">Klaar</button>`;
          lastBooked = { resourceId: a.id, resourceName: res.name || a.name, startDate: day, startTime: hm(start), endDate, endTime, unit: a.unit };
        } catch (err) {
          st.err = err.message || 'Reserveren lukte niet'; draw();
        }
      });
      draw();
      if (activeGrp()) addGroup(activeGrp());
    }

    /* ---------- a room: the floor plan */
    let Z = null; // current map state
    async function viewZone(id, q, my) {
      const lid = zoneLoc[id];
      setNav({ back: { label: 'Terug', act: 'kback', href: lid ? '#/l/' + lid : '#/' }, title: '', always: true });
      const known = ZONES[id];
      const fp0 = (store.get('kurt:fp') || {})[id];
      put(sec, `<div class="kmap-wrap"><div class="kw sk"></div><div class="kmap sk">${fp0 ? `<img class="kmap-pre" src="${esc(fp0)}" alt="">` : ''}</div></div>${skGroup(2)}`);
      let zone;
      if (known) zone = { id: Number(id), locationId: known.l, name: known.n, resourceTypeIds: known.t };
      else {
        try { zone = await get('/zones/' + id); } catch (e) { if (my === token) put(sec, empty('warn', 'Plattegrond kon niet geladen worden', '', `<p style="margin-top:14px"><a class="btn" href="${esc(ORIG('/zone/' + id))}">Open in KURT</a></p>`)); return; }
        ZONES[id] = { l: zone.locationId, n: (zone.name || '').trim(), t: zone.resourceTypeIds || [] }; store.set('kurt:zones', ZONES);
      }
      zoneLoc[id] = zone.locationId; store.set('kurt:zl', zoneLoc);
      const par = await parFor(zone.locationId, zone.resourceTypeIds).catch(() => null);
      if (par) PAR = par;
      const sel = pickTime(par);
      if (my !== token) return;
      if (!sel.t) { put(sec, empty('clock', 'Geen tijden beschikbaar', 'Deze ruimte is de komende dagen niet te reserveren.')); return; }
      let a;
      try { a = await zoneAvail(zone.locationId, id, sel.d.value, sel.t.value); } catch (e) { if (my === token) put(sec, empty('warn', 'Plattegrond kon niet geladen worden', '')); return; }
      if (my !== token) return;
      const unit = (a.location && a.location.unit) || '';
      document.title = ((a.zone && a.zone.name) || zone.name || '').trim() || 'Plattegrond';
      setNav({ back: { label: 'Terug', act: 'kback', href: '#/l/' + zone.locationId }, title: (a.zone && a.zone.name) || zone.name, always: true });
      const seats = a.availabilities || [];
      const free = seats.filter((s) => s.availableHours > 0).sort((x, y) => y.availableHours - x.availableHours || String(x.resourceName).localeCompare(String(y.resourceName), 'nl', { numeric: true }));
      const fp = a.floorPlan || {};
      const W0 = fp.floorPlanWidth || 1000, H0 = fp.floorPlanHeight || 1000;
      let h = `<div class="kmap-wrap">${whenPill(sel)}
        <div class="kmap" id="kmap"><div class="kp" style="width:${W0}px;height:${H0}px">${fp.floorPlanUrl ? `<img src="${esc(fp.floorPlanUrl)}" alt="Plattegrond ${esc(zone.name)}" draggable="false">` : ''}
        ${seats.map((s) => `<i class="ks${s.availableHours > 0 ? ' free' : ''}${isSeatFav(s.resourceId) ? ' fav' : ''}" data-r="${s.resourceId}" style="left:${s.positionX}px;top:${s.positionY}px">${s.availableHours > 0 ? s.availableHours : ''}</i>`).join('')}</div>
        <div class="kmap-tools"><button type="button" data-act="zin" aria-label="Inzoomen">+</button><button type="button" data-act="zout" aria-label="Uitzoomen">−</button><button type="button" data-act="zfit" aria-label="Hele plattegrond">⤢</button></div>
        <div class="kmap-cnt${free.length ? '' : ' none'}"><b>${free.length || 'Niets'}</b> ${free.length === 1 ? 'plaats' : 'plaatsen'} vrij</div>
        <div class="kmap-leg"><span><i class="ks free">n</i> n uur vrij</span><span><i class="ks"></i> bezet</span></div>
        <button type="button" class="kmap-list" data-act="list">${free.length ? `Lijst (${free.length})` : 'Lijst'}</button></div></div>`;
      put(sec, h);
      // favourite seats first, then the longest free
      free.sort((x, y) => (isSeatFav(y.resourceId) ? 1 : 0) - (isSeatFav(x.resourceId) ? 1 : 0));
      Z = { id, zone, sel, seats, free, unit, W0, H0 };
      initMap();
      // from a favourite: open that seat
      const want = Number(q.get('seat'));
      if (want) {
        const st = seats.find((x) => x.resourceId === want);
        if (st) setTimeout(() => pickSeat(want), 250);
        try { history.replaceState(null, '', K + '/#/z/' + id); } catch (_) {}
      }
    }

    /* ---------- find my seat: from a booking to the library, the room and the seat on its floor plan */
    // KURT knows where each library is (address + coordinates) and where each seat sits on its room's floor plan, but a
    // booking doesn't say which room: all rooms of the library are asked once (at the booked hour, in parallel) and the
    // answer is remembered per seat (kurt:sz).
    async function viewFind(id, my) {
      setNav({ back: { label: 'Terug', act: 'kback', href: '#/' }, title: '', always: true });
      put(sec, `<div class="card kf-card"><div class="sk" style="height:46px"></div><div class="sk" style="height:38px;margin-top:10px"></div></div><div class="kmap-wrap"><div class="kmap sk"></div></div>`);
      const fail = (t, sub) => { if (my === token) put(sec, empty('warn', t, sub || '', `<p style="margin-top:14px"><a class="btn" href="#/">Naar Studieplek</a></p>`)); };
      let list = store.get('kurt:res') ? store.get('kurt:res').v : null;
      let r = list && list.find((x) => String(x.id) === id);
      if (!r) {
        try { list = await get('/reservations'); store.set('kurt:res', { ts: Date.now(), v: list }); } catch (e) { fail('KURT reageert niet', 'Probeer het straks opnieuw.'); return; }
        r = (list || []).find((x) => String(x.id) === id);
      }
      if (my !== token) return;
      if (!r) { fail('Deze reservatie bestaat niet meer'); return; }
      const isRoom = !/\d\s*$/.test(String(r.resourceName || ''));
      const what = isRoom ? 'Groepsruimte ' + nm(r.resourceName) : nm(r.resourceName);
      document.title = what;
      setNav({ back: { label: 'Terug', act: 'kback', href: '#/' }, title: what, always: true });
      let tiles = (store.get('kurt:locinfo') || {}).tiles;
      if (!tiles) { try { tiles = await memo('tiles', 10 * 60e3, () => get('/tiles')); } catch (_) { tiles = []; } }
      let hit = libOf(r, tiles.flatMap((t) => t.locations));
      if (!hit) { const x = await resLoc(r.resourceId).catch(() => null); if (x) hit = { id: x }; }
      if (my !== token) return;
      if (!hit) { fail('Bibliotheek niet gevonden', nm(r.resourceName)); return; }
      const lid = hit.id;
      let L;
      try { L = await memo('loc:' + lid, 10 * 60e3, () => get('/locations/' + lid)); } catch (e) { fail('KURT reageert niet', 'Probeer het straks opnieuw.'); return; }
      if (my !== token) return;
      keepZones(lid, L.zones);
      // which room? the one we found before, else ask all rooms of the library at once
      const SZ = store.get('kurt:sz') || {};
      const zones = L.zones || [];
      const look = (z) => zoneAvail(lid, z.id, r.startDate, r.startTime).then((a) => ({ z, a, st: (a.availabilities || []).find((x) => x.resourceId === r.resourceId) }), () => null);
      let f = null;
      const known = zones.find((z) => z.id === SZ[r.resourceId]);
      if (known) { f = await look(known); if (f && !f.st) f = null; }
      if (!f) f = (await Promise.all(zones.map(look))).find((x) => x && x.st) || null;
      if (my !== token) return;
      if (f) { SZ[r.resourceId] = f.z.id; store.set('kurt:sz', SZ); zoneLoc[f.z.id] = lid; store.set('kurt:zl', zoneLoc); }
      const ll = L.navigationUrl && /query=([-\d.]+)%2C([-\d.]+)/.exec(L.navigationUrl);
      const route = ll ? `https://maps.apple.com/?daddr=${ll[1]},${ll[2]}&dirflg=w&q=${encodeURIComponent(L.unit)}` : L.address ? `https://maps.apple.com/?daddr=${encodeURIComponent(L.address)}&dirflg=w` : '';
      const now = Date.now(), s0 = fromYmd(r.startDate, r.startTime), e0 = r.endTime === '00:00' ? fromYmd(r.endDate, '24:00') : fromYmd(r.endDate, r.endTime);
      const live = now >= s0 - 15 * 60e3 && now < e0;
      const cin = live && isIn(r);
      const dn = esc(nm(r.resourceName) + ' · ' + dayLbl(r.startDate) + ' ' + r.startTime + '–' + (r.endTime === '00:00' ? '24:00' : r.endTime));
      const ciBtn = (cls) => `<button type="button" class="${cls}${cin ? ' red' : ' pri'}" data-act="${cin ? 'checkout' : 'checkin'}" data-r="${esc(r.resourceId)}" data-id="${esc(r.id)}" data-n="${dn}">${cin ? 'Uitchecken' : 'Inchecken'}</button>`;
      const zname = f ? (f.z.name || '').trim() : '';
      const street = String(L.address || '').replace(/\s*,\s*\d{4}\s.*$/, '').replace(/\s+/g, ' ').trim();
      const seat = seatNo(r.resourceName);
      let h = `<div class="card kf-card">
        <div class="kr-top">${isRoom ? `<span class="kr-seat kr-room">${GROUP}</span>` : `<span class="kr-seat">${esc(seat)}</span>`}<span class="kr-main"><b>${esc(what)}</b><span>${esc(dayLbl(r.startDate))} ${esc(r.startTime)}–${esc(r.endTime === '00:00' ? '24:00' : r.endTime)}${cin ? ' · ingecheckt' : live ? ' · nu' : ' · ' + esc(until(s0))}</span></span></div>
        <ol class="kf-steps">
          <li><i>1</i><span class="kr-main"><b>${esc(L.unit)}</b><span>${esc([street, openTxt(L)].filter(Boolean).join(' · '))}</span></span>${route ? `<a class="kf-go" href="${esc(route)}">${ico('pin')}Route</a>` : ''}</li>
          ${f ? `<li><i>2</i><span class="kr-main"><b>${esc(zname)}</b><span>${isRoom ? 'Het lokaal' : `Plaats ${esc(seat)}`} staat hieronder op de plattegrond</span></span></li>` : ''}
        </ol></div>`;
      if (!f || !f.a.floorPlan || !f.a.floorPlan.floorPlanUrl) {
        h += `<p class="ko-hint">${ico('info')}KURT heeft geen plattegrond voor deze plaats. Vraag de weg aan de balie van de bibliotheek.</p>`;
        if (live) h += `<div class="kr-acts kf-ci">${ciBtn('')}</div>`;
        put(sec, h);
        return;
      }
      const fp = f.a.floorPlan, W0 = fp.floorPlanWidth || 1000, H0 = fp.floorPlanHeight || 1000;
      const seats = f.a.availabilities || [];
      h += `<div class="kmap-wrap"><div class="kmap kf-map" id="kmap"><div class="kp" style="width:${W0}px;height:${H0}px"><img src="${esc(fp.floorPlanUrl)}" alt="Plattegrond ${esc(zname)}" draggable="false">
        ${seats.map((x) => (x.resourceId === r.resourceId ? '' : `<i class="ks" style="left:${x.positionX}px;top:${x.positionY}px"></i>`)).join('')}
        <i class="ks me${isRoom ? ' room' : ''}" data-r="${f.st.resourceId}" style="left:${f.st.positionX}px;top:${f.st.positionY}px">${isRoom ? '' : esc(seat)}</i></div>
        <div class="kmap-tools"><button type="button" data-act="zin" aria-label="Inzoomen">+</button><button type="button" data-act="zout" aria-label="Uitzoomen">−</button><button type="button" data-act="zfit" aria-label="Hele plattegrond">⤢</button><button type="button" data-act="zme" aria-label="Naar mijn plaats">${ico('pin')}</button></div>
        <div class="kmap-cnt kf-tag">${isRoom ? 'Hier is je lokaal' : `Hier is <b>plaats ${esc(seat)}</b>`}</div>
        ${live ? ciBtn('kmap-list kf-cib') : ''}</div></div>`;
      put(sec, h);
      Z = { id: f.z.id, zone: f.z, seats: [f.st], free: [], unit: L.unit, W0, H0, find: r.resourceId };
      initMap();
      // zoom in on the seat, and again once the map has its final size
      const go = () => { if (Z && Z.find === r.resourceId && Z.focus && $('#kmap')) Z.focus(r.resourceId); };
      setTimeout(go, 60); setTimeout(go, 480);
    }

    function listSheet() {
      if (!Z) return;
      const { free, sel } = Z;
      const layer = kbLayer(`
        <div class="kw-h"><b>${free.length ? `${free.length} ${free.length === 1 ? 'plaats' : 'plaatsen'} vrij` : 'Niets vrij'}</b><span class="kl-sub">${esc(dayLbl(sel.d.value))} vanaf ${esc(sel.t.display)} · ${esc((Z.zone.name || '').trim())}</span></div>
        ${free.length ? `<div class="kfree">${free.map((x) => `<button type="button" class="kf${isSeatFav(x.resourceId) ? ' fav' : ''}" data-r="${x.resourceId}"><b>${esc(seatNo(x.resourceName))}</b><span>${x.availableHours} u</span></button>`).join('')}</div>` : `<p class="ko-hint">${ico('info')}Kies een ander uur of een andere ruimte.</p>`}
        <button type="button" class="btn ghost kl-when" data-w="1">${ico('clock')}Andere dag of uur</button>
        <p class="fresh"><a href="${esc(ORIG('/zone/' + Z.id))}">Open in KURT</a></p>`);
      const scrim = layer.querySelector('.scrim'), kb = layer.querySelector('.kb');
      const close = () => { scrim.classList.remove('on'); kb.classList.remove('on'); setTimeout(() => layer.remove(), 320); };
      scrim.addEventListener('click', close);
      kb.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.r) { close(); pickSeat(Number(b.dataset.r)); }
        else if (b.dataset.w) { close(); whenSheet(); }
      });
    }

    function initMap() {
      const box = $('#kmap');
      if (!box) return;
      const kp = box.querySelector('.kp');
      // the map takes the rest of the screen, so the page itself doesn't need to scroll
      const fitH = () => {
        const tabs = $('#tm-tabs');
        const top = box.getBoundingClientRect().top + W.scrollY;
        const vh = Math.min(W.innerHeight, document.documentElement.clientHeight || W.innerHeight);
        box.style.height = Math.max(300, vh - top - (tabs ? tabs.offsetHeight : 0) - 10) + 'px';
      };
      fitH();
      // once the slide-in is over, measure again (and fit the plan to the final size)
      setTimeout(() => { if ($('#kmap') === box) { const h0 = box.style.height; fitH(); if (box.style.height !== h0) reset(false); } }, 420);
      const { W0, H0 } = Z;
      let s = 1, x = 0, y = 0, fit = 1;
      const bw = () => box.clientWidth, bh = () => box.clientHeight;
      const clamp = () => {
        const w = W0 * s, hh = H0 * s;
        x = w <= bw() ? (bw() - w) / 2 : Math.min(0, Math.max(bw() - w, x));
        y = hh <= bh() ? (bh() - hh) / 2 : Math.min(0, Math.max(bh() - hh, y));
      };
      const apply = (anim) => {
        clamp();
        kp.style.transition = anim ? 'transform .28s cubic-bezier(.2,.85,.25,1)' : 'none';
        kp.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`;
        kp.style.setProperty('--k', String(1 / s));
      };
      const MAX = () => Math.max(fit * 4, 1.2);
      const zoomAt = (ns, cx, cy, anim) => {
        ns = Math.max(fit, Math.min(MAX(), ns));
        x = cx - ((cx - x) * ns) / s; y = cy - ((cy - y) * ns) / s; s = ns; apply(anim);
      };
      const reset = (anim) => { fit = Math.min(bw() / W0, bh() / H0); s = fit; x = 0; y = 0; apply(anim); };
      Z.reset = reset;
      Z.focus = (rid) => {
        const st = Z.seats.find((q) => q.resourceId === rid);
        if (!st) return;
        const ns = Math.max(s, Math.min(MAX(), fit * 2.6));
        s = ns; x = bw() / 2 - st.positionX * s; y = bh() * 0.3 - st.positionY * s; apply(true);
        if (Z.find) return;
        $$('.ks.sel', kp).forEach((n) => n.classList.remove('sel'));
        const n = kp.querySelector(`.ks[data-r="${rid}"]`);
        if (n) n.classList.add('sel');
      };
      Z.zoom = (f) => zoomAt(s * f, bw() / 2, bh() / 2, true);
      reset(false);
      const img = kp.querySelector('img');
      if (img && !img.complete) img.addEventListener('load', () => box.classList.remove('sk'), { once: true }); else box.classList.remove('sk');
      W.addEventListener('resize', () => { if ($('#kmap') === box) { fitH(); reset(false); } });
      // touch: one finger pans, two fingers pinch, a tap picks the nearest seat, a double tap zooms in
      const pts = new Map();
      let start = null, lastTap = 0;
      const mid = () => { const v = [...pts.values()]; return v.length > 1 ? { cx: (v[0].x + v[1].x) / 2, cy: (v[0].y + v[1].y) / 2, d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) } : { cx: v[0].x, cy: v[0].y, d: 0 }; };
      const rel = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      box.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.kmap-tools')) return;
        box.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, rel(e));
        const m = mid();
        start = { s, x, y, m, t: Date.now(), moved: false, multi: pts.size > 1 || (start && start.multi && pts.size > 1) };
      });
      box.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId) || !start) return;
        pts.set(e.pointerId, rel(e));
        const m = mid();
        if (Math.hypot(m.cx - start.m.cx, m.cy - start.m.cy) > 7 || pts.size > 1) start.moved = true;
        if (pts.size > 1 && start.m.d) {
          const ns = Math.max(fit * 0.85, Math.min(MAX(), start.s * (m.d / start.m.d)));
          x = m.cx - ((start.m.cx - start.x) * ns) / start.s; y = m.cy - ((start.m.cy - start.y) * ns) / start.s; s = ns;
        } else { x = start.x + (m.cx - start.m.cx); y = start.y + (m.cy - start.m.cy); }
        apply(false);
      });
      const up = (e) => {
        if (!pts.has(e.pointerId)) return;
        const p = pts.get(e.pointerId);
        pts.delete(e.pointerId);
        if (pts.size) { start = { s, x, y, m: mid(), t: Date.now(), moved: true }; return; }
        if (s < fit) { s = fit; apply(true); }
        if (start && !start.moved && Date.now() - start.t < 450) {
          const now = Date.now();
          const px = (p.x - x) / s, py = (p.y - y) / s;
          let best = null, bd = Infinity;
          Z.seats.forEach((q) => { const d = Math.hypot(q.positionX - px, q.positionY - py) * s; if (d < bd) { bd = d; best = q; } });
          if (!Z.find && best && bd < 26) { lastTap = 0; pickSeat(best.resourceId); }
          else if (now - lastTap < 320) { lastTap = 0; zoomAt(s * 2, p.x, p.y, true); }
          else lastTap = now;
        }
        start = null;
      };
      box.addEventListener('pointerup', up);
      box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', (e) => { e.preventDefault(); const r = rel(e); zoomAt(s * (e.deltaY < 0 ? 1.15 : 0.87), r.x, r.y, false); }, { passive: false });
      box.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      box.addEventListener('gesturestart', (e) => e.preventDefault());
    }

    /* ---------- bottom sheets: one way to open them (closing differs per sheet) */
    function kbLayer(inner) {
      const layer = document.createElement('div');
      layer.setAttribute('data-tm4', '');
      layer.innerHTML = `<div class="scrim"></div><div class="kb" role="dialog" aria-modal="true"><div class="kb-grab"></div><div class="kb-in">${inner}</div></div>`;
      document.body.appendChild(layer);
      const sc = layer.querySelector('.scrim'), kb = layer.querySelector('.kb');
      requestAnimationFrame(() => requestAnimationFrame(() => { sc.classList.add('on'); kb.classList.add('on'); }));
      return layer;
    }
    /* ---------- booking sheet */
    let bookLayer = null;
    function closeBook() {
      if (!bookLayer) return;
      const l = bookLayer; bookLayer = null;
      l.querySelector('.scrim').classList.remove('on'); l.querySelector('.kb').classList.remove('on');
      setTimeout(() => l.remove(), 320);
      $$('.ks.sel').forEach((n) => n.classList.remove('sel'));
    }
    async function pickSeat(rid) {
      if (!Z) return;
      const st = Z.seats.find((q) => q.resourceId === rid);
      if (!st) return;
      if (Z.focus) Z.focus(rid);
      closeBook();
      const { d, t } = Z.sel;
      const layer = kbLayer(`
        <div class="kb-h"><span class="kr-seat">${esc(seatNo(st.resourceName))}</span><span class="kr-main"><b>${esc(nm(st.resourceName))}</b><span>${esc(Z.unit)} · ${esc((Z.zone.name || '').trim())}</span></span><button type="button" class="kb-fav" data-act="sfav" aria-label="Favoriete stoel">${STAR(isSeatFav(rid))}</button></div>
        <button type="button" class="kb-when" data-act="swhen">${ico('clock')}<span><b>${esc(dayLbl(d.value))}</b> vanaf ${esc(t.display)}</span><em>Wijzig</em></button>
        <div class="kb-body">${skRows(2)}</div>`);
      bookLayer = layer;
      const scrim = layer.querySelector('.scrim'), kb = layer.querySelector('.kb'), body = kb.querySelector('.kb-body');
      scrim.addEventListener('click', closeBook);
      let book = null; // filled in once KURT says the seat can be booked
      kb.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'sfav') {
          const f = seatFavs(), on = isSeatFav(rid);
          store.set('kurt:seats', on ? f.filter((x) => x.rid !== rid) : [{ rid, name: st.resourceName, zone: Number(Z.id), zname: (Z.zone.name || '').trim(), loc: Z.zone.locationId, unit: Z.unit }].concat(f).slice(0, 8));
          b.innerHTML = STAR(!on);
          const n = document.querySelector(`.ks[data-r="${rid}"]`); if (n) n.classList.toggle('fav', !on);
          toast(on ? 'Uit je favorieten' : 'Favoriete stoel: je vindt hem op Studieplek');
          return;
        }
        if (act === 'swhen') {
          // another day or hour, then straight back to this seat
          const zid = Z.id;
          closeBook();
          whenSheet(() => { quiet = true; location.replace(K + '/#/z/' + zid + '?seat=' + rid); });
          return;
        }
        if (act === 'done') { closeBook(); nav('#/'); return; }
        if (act === 'rem') { if (lastBooked) { b.innerHTML = `${ico('check')}Herinnering toegevoegd`; addReminder(lastBooked, lastBooked.unit); } return; }
        if (!book) return;
        if (act === 'end') { book.end = Number(b.dataset.m); book.draw(); return; }
        if (act !== 'book' || b.disabled) return;
        b.disabled = true; b.innerHTML = '<span class="spin"></span> Reserveren…';
        const { av, res, end } = book;
        const me = ME || {};
        const endDate = end >= 1440 ? ymd(addDays(fromYmd(d.value), 1)) : d.value;
        const endTime = end >= 1440 ? '00:00' : hm(end);
        const parts = me.uid ? [{ uid: me.uid, email: me.email }] : [];
        // the same reservation KURT's own page sends
        const payload = {
          id: res.id, resourceName: res.name, subject: res.name, purpose: '', resourceId: av.id,
          startDate: d.value, startTime: t.value, endDate, endTime, participants: parts,
          summary: [`Resource **${av.name}**`, `at **${av.unit}**`, `for **${parts.map((x) => x.email.replace('@', '&commat;')).join(', ')}**`, `from **${enDate(d.value)} ${t.value}** until **${enDate(endDate)} ${endTime}**`],
          withCheckIn: false,
        };
        if (res.additionalFields) payload.additionalFields = res.additionalFields;
        try {
          await send('POST', '/reservations/', payload);
          freshRes(); memoClear();
          book = null;
          kb.querySelector('.kb-when').hidden = true;
          put(body, `<div class="kb-ok">${ico('check')}<b>Gereserveerd</b><span>${esc(nm(st.resourceName))} · ${esc(dayLbl(d.value))} ${esc(t.display)}–${hm(end)}</span><span>Check in met de QR-code op je plek, binnen het eerste halfuur.</span></div><button type="button" class="btn ghost kb-rem" data-act="rem">${ico('bell')}Herinnering toevoegen</button><button type="button" class="btn kb-go" data-act="done">Klaar</button>`);
          lastBooked = { resourceId: av.id, resourceName: st.resourceName || av.name, startDate: d.value, startTime: t.value, endDate, endTime, unit: av.unit };
        } catch (err) {
          book.draw();
          body.insertAdjacentHTML('afterbegin', `<p class="ko-hint err">${ico('warn')}${esc(err.message || 'Reserveren lukte niet')}</p>`);
        }
      });
      const taken = `<p class="ko-hint">${ico('info')}Deze plaats is niet vrij ${esc(dayLbl(d.value).toLowerCase())} om ${esc(t.display)}. Tik hierboven op Wijzig voor een andere dag of een ander uur.</p>`;
      let ra, res;
      try {
        const e1 = toMin(t.value) + 60;
        const ed = e1 >= 1440 ? ymd(addDays(fromYmd(d.value), 1)) : d.value;
        [ra, res] = await Promise.all([
          get(`/resourceavailabilities?resourceId=${rid}&startDate=${d.value}&startTime=${t.value}&endDate=${ed}&endTime=${e1 >= 1440 ? '00:00' : hm(e1)}&participantCount=1&exactMatch=false`),
          memo('res:' + rid, 30 * 60e3, () => get(`/resources/${rid}?withDetails=true`)),
          meP.catch(() => ME),
        ]);
      } catch (e) { if (bookLayer === layer) put(body, `<p class="ko-hint">${ico('warn')}Deze plaats kon niet geladen worden.</p>`); return; }
      if (bookLayer !== layer) return;
      const list = (ra && ra.availabilities) || [];
      const av = list.find((q) => q.id === rid) || list[0];
      if (!av || !av.slotAllocation) { put(body, taken); return; }
      const slot = Math.round(1440 / (av.slotAllocation.length || 24)) || 60;
      const si = Math.round(toMin(t.value) / slot);
      const maxMin = av.maxDurationMinutes || 960;
      const ends = [];
      for (let i = si; i < av.slotAllocation.length && av.slotAllocation[i] === 'A' && (i - si + 1) * slot <= maxMin; i++) ends.push((i + 1) * slot);
      if (!ends.length) { put(body, taken); return; }
      const tags = (av.tags || []).map((g) => NL_TAGS[g.id] || g.name).filter(Boolean);
      const rules = ((res && (res.conditionsOfUseNlUrl || res.conditionsOfUseEnUrl)) || '').trim();
      book = { av, res, end: ends[Math.min(ends.length, 4) - 1] }; // up to 4 hours by default
      book.draw = () => {
        const s0 = toMin(t.value);
        put(body, `${tags.length ? `<p class="kb-tags">${tags.map((g) => `<span>${esc(g)}</span>`).join('')}</p>` : ''}
          <div class="kb-l">Tot wanneer?</div>
          <div class="chips kb-ends">${ends.map((m) => `<button type="button" class="chip${m === book.end ? ' on' : ''}" data-act="end" data-m="${m}">${hm(m)}<small>${dur(m - s0)}</small></button>`).join('')}</div>
          <button type="button" class="btn kb-go" data-act="book">Reserveer ${esc(seatNo(st.resourceName))} · ${esc(t.display)}–${hm(book.end)}</button>
          <p class="kb-legal">Je gaat akkoord met het ${rules ? `<a href="${esc(rules)}">reglement</a>` : 'reglement'}. Vergeet niet in te checken met de QR-code op je plek.</p>`);
        const on = body.querySelector('.kb-ends .chip.on');
        if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
      };
      book.draw();
    }

    // after booking or cancelling: get the list again right away, so the Agenda tab gets the new one
    function freshRes() { store.del('kurt:res'); get('/reservations').then((r) => { if (Array.isArray(r)) store.set('kurt:res', { ts: Date.now(), v: r }); }, () => {}); }
    /* ---------- your bookings go along to the Agenda tab (the portal is another site): ?kr=id~day~from~day~until~name!... */
    const withRes = (u) => {
      const c = store.get('kurt:res');
      if (!c || !Array.isArray(c.v) || !/^https:\/\/toledo\.kuleuven\.be\/portal/.test(u)) return u;
      const kr = krList(c.v).map((r) => [r.id, r.sd, r.st, r.ed, r.et, r.n.replace(/[~!]/g, ' ')].join('~')).join('!');
      return u + (u.includes('?') ? '&' : '?') + 'kr=' + encodeURIComponent(kr);
    };
    /* ---------- check-in reminder: an .ics with 2 items for the iPhone's own Agenda (alerts come from Agenda, also when Safari is closed)
       item 1 = the booking, alert at the start; item 2 = 5 minutes at start+25, alert "nog 5 min". iOS shows the item's title in the
       alert, not the VALARM text, so the second message needs its own item. Link in the item: #/ci/<resourceId>?d=<day>&t=<time> */
    const remMap = () => { const m = store.get('kurt:rem') || {}; const now = Date.now(); Object.keys(m).forEach((k) => { if (m[k] < now - 864e5) delete m[k]; }); return m; };
    const remKey = (r) => r.resourceId + '|' + r.startDate + '|' + r.startTime;
    const hasRem = (r) => !!remMap()[remKey(r)];
    const ciLink = (r) => K + '/#/ci/' + r.resourceId + '?d=' + r.startDate + '&t=' + encodeURIComponent(r.startTime);
    function addReminder(r, unit) {
      const s = fromYmd(r.startDate, r.startTime);
      const e = r.endTime === '00:00' && r.endDate !== r.startDate ? fromYmd(r.endDate, '24:00') : fromYmd(r.endDate || r.startDate, r.endTime);
      if (s + 25 * 60e3 < Date.now()) { toast('Deze reservatie is al meer dan 25 minuten bezig'); return; }
      const isRoom = !/\d\s*$/.test(String(r.resourceName || ''));
      const what = isRoom ? 'Groepsruimte ' + nm(r.resourceName) : nm(r.resourceName);
      const u = unit || String(r.resourceName || '').split(' - ')[0];
      const z = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      const tx = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
      // fold long lines (max 75 bytes: 60 characters stays below that, also with é or –)
      const fold = (l) => { let o = ''; while (l.length > 60) { o += l.slice(0, 60) + '\r\n '; l = l.slice(60); } return o + l; };
      const link = ciLink(r), uid = 'kurt-' + r.resourceId + '-' + r.startDate + '-' + r.startTime.replace(':', '');
      const ev = (id, a, b, title, desc, transp) => ['BEGIN:VEVENT', 'UID:' + id + '@toledo-mobile', 'DTSTAMP:' + z(Date.now()), 'DTSTART:' + z(a), 'DTEND:' + z(b),
        'SUMMARY:' + tx(title), 'LOCATION:' + tx(u), 'URL:' + link, 'DESCRIPTION:' + tx(desc), transp ? 'TRANSP:TRANSPARENT' : 'TRANSP:OPAQUE',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Toledo Mobile//Studieplek//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
        .concat(ev(uid + '-a', s, e, 'Inchecken · ' + what, 'Check in binnen 30 minuten na de start, anders telt het als no-show.\n\nNu inchecken: ' + link, false))
        .concat(ev(uid + '-b', s + 25 * 60e3, s + 30 * 60e3, 'Nog 5 min om in te checken', 'Als je dat nog niet gedaan hebt: ' + what + ', ' + u + '.\n\nNu inchecken: ' + link, true))
        .concat(['END:VCALENDAR']);
      const ics = lines.map(fold).join('\r\n') + '\r\n';
      const m = remMap(); m[remKey(r)] = e; store.set('kurt:rem', m);
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      // iPhone: open the file itself, then iOS shows "Voeg toe aan agenda". Elsewhere: download it
      if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))) location.href = url;
      else { const a = document.createElement('a'); a.href = url; a.download = 'studieplek-' + r.startDate + '.ics'; document.body.appendChild(a); a.click(); a.remove(); }
      setTimeout(() => URL.revokeObjectURL(url), 60e3);
    }
    const resById = (id) => { const c = store.get('kurt:res'); return c && Array.isArray(c.v) ? c.v.find((x) => String(x.id) === String(id)) : null; };
    const unitOf = (r) => { const c = store.get('kurt:locs'); const hit = libOf(r, c && c.v && c.v.tiles ? c.v.tiles.flatMap((t) => t.locations) : []); return hit && hit.unit ? hit.unit : ''; };
    // opened from the link in the Agenda item: show Studieplek and offer the check-in for that booking
    let ciWant = null;
    function ciOffer(list) {
      if (!ciWant) return;
      const w = ciWant; ciWant = null;
      const r = list.find((x) => String(x.resourceId) === w.rid && x.startDate === w.d && x.startTime === w.t);
      if (!r) { toast('Deze reservatie staat er niet meer'); return; }
      const b = sec.querySelector(`[data-act="checkin"][data-id="${CSS.escape(String(r.id))}"], [data-act="checkout"][data-id="${CSS.escape(String(r.id))}"]`);
      if (!b) { toast('Inchecken kan vanaf 15 minuten voor het begin'); return; }
      const card = b.closest('.card'); if (card) card.scrollIntoView({ block: 'center' });
      if (b.dataset.act === 'checkout') { toast('Je bent al ingecheckt'); return; }
      sheet({ title: 'Nu inchecken?', msg: b.dataset.n, actions: [{ label: 'Inchecken', run: () => validate(b, 10) }] });
    }
    /* ---------- ⋯ menu on a reservation card: Vind mijn stoel, Uren aanpassen, Verwijderen */
    let menuEl = null;
    let lastBooked = null;
    let menuBg = null;
    function closeMenu() {
      if (menuBg) { menuBg.remove(); menuBg = null; }
      if (menuEl) { const m = menuEl; menuEl = null; m.classList.remove('on'); setTimeout(() => m.remove(), 180); }
    }
    function openMenu(b) {
      closeMenu();
      const id = b.dataset.id, room = !!b.dataset.room;
      const m = document.createElement('div');
      m.className = 'kr-menu'; m.setAttribute('data-tm4', ''); m.setAttribute('role', 'menu');
      const rr = resById(id);
      const canRem = rr && fromYmd(rr.startDate, rr.startTime) + 25 * 60e3 > Date.now();
      m.innerHTML = (canRem ? `<button type="button" role="menuitem" data-m="rem">${hasRem(rr) ? 'Herinnering opnieuw toevoegen' : 'Herinner mij'}${ico('bell')}</button>` : '')
        + `<button type="button" role="menuitem" data-m="find">${room ? 'Vind het lokaal' : 'Vind mijn stoel'}${ico('pin')}</button>`
        + (b.dataset.edit ? `<button type="button" role="menuitem" data-m="edit">Uren aanpassen${PEN}</button>` : '')
        + `<button type="button" role="menuitem" class="red" data-m="del">Verwijderen${TRASH}</button>`;
      // an invisible layer over the whole page: a tap anywhere closes the menu (iOS sends no click for taps on plain text)
      menuBg = document.createElement('div');
      menuBg.className = 'kr-mbg'; menuBg.setAttribute('data-tm4', '');
      menuBg.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeMenu(); });
      menuBg.addEventListener('touchmove', closeMenu, { passive: true });
      document.body.appendChild(menuBg);
      document.body.appendChild(m);
      const r = b.getBoundingClientRect();
      m.style.top = Math.round(r.bottom + 6) + 'px';
      m.style.right = Math.max(10, Math.round(innerWidth - r.right)) + 'px';
      menuEl = m;
      requestAnimationFrame(() => m.classList.add('on'));
      m.addEventListener('click', (e) => {
        const x = e.target.closest('[data-m]');
        if (!x) return;
        e.stopPropagation();
        closeMenu();
        if (x.dataset.m === 'rem') { const q = resById(id); if (q) addReminder(q, unitOf(q)); }
        else if (x.dataset.m === 'find') nav('#/s/' + id);
        else if (x.dataset.m === 'edit') editRes(id);
        else askCancel(id, b.dataset.n);
      });
    }
    W.addEventListener('scroll', closeMenu, { passive: true });
    function askCancel(id, n) {
      sheet({ title: 'Reservatie verwijderen?', msg: n, actions: [{ label: 'Reservatie verwijderen', red: true, run: () => {
        send('DELETE', '/reservations/' + encodeURIComponent(id) + '/').then(() => { toast('Reservatie verwijderd'); freshRes(); memoClear(); show(); }, (err) => toast(err.message || 'Annuleren lukte niet'));
      } }] });
    }
    /* ---------- change the hours of a booking: same seat, same day (KURT's own edit page: GET /reservations/<id>, PUT /reservations/) */
    let editLayer = null;
    function closeEdit() {
      if (!editLayer) return;
      const l = editLayer; editLayer = null;
      l.querySelector('.scrim').classList.remove('on'); l.querySelector('.kb').classList.remove('on');
      setTimeout(() => l.remove(), 320);
    }
    // cancel + book the same seat again (only for a booking that already started and gets a later start)
    async function moveRes(r, nw, av) {
      const parts = r.participants && r.participants.length ? r.participants : (ME && ME.uid ? [{ uid: ME.uid, email: ME.email }] : []);
      const body = (x) => ({
        id: r.resourceId, resourceName: r.resourceName, subject: r.subject || r.resourceName, purpose: r.purpose || '', resourceId: r.resourceId,
        startDate: x.startDate, startTime: x.startTime, endDate: x.endDate, endTime: x.endTime, participants: parts,
        summary: [`Resource **${(av && av.name) || r.resourceName}**`, `at **${(av && av.unit) || String(r.resourceName || '').split(' - ')[0]}**`, `for **${parts.map((q) => String(q.email || '').replace('@', '&commat;')).join(', ')}**`, `from **${enDate(x.startDate)} ${x.startTime}** until **${enDate(x.endDate)} ${x.endTime}**`],
        withCheckIn: false,
      });
      await send('DELETE', '/reservations/' + encodeURIComponent(r.id) + '/');
      try { await send('POST', '/reservations/', body(nw)); }
      catch (err) {
        // put the old booking back so you don't lose your seat
        let back = false;
        try { await send('POST', '/reservations/', body(r)); back = true; } catch (_) {}
        throw new Error((err.message || 'Verplaatsen lukte niet') + (back ? ' Je oude reservatie staat er weer.' : ' Je oude reservatie kon niet teruggezet worden.'));
      }
    }
    async function editRes(id) {
      closeEdit();
      const layer = kbLayer(`<div class="kb-body">${skRows(3)}</div>`);
      editLayer = layer;
      const kb = layer.querySelector('.kb'), body = kb.querySelector('.kb-body');
      layer.querySelector('.scrim').addEventListener('click', closeEdit);
      const fail = (msg) => { if (editLayer === layer) put(body, `<p class="ko-hint err">${ico('warn')}${esc(msg)}</p><p class="fresh"><a href="${esc(ORIG('/edit-reservation/' + id))}">Open in de originele KURT</a></p>`); };
      let r;
      try { r = await get('/reservations/' + encodeURIComponent(id)); } catch (e) { fail('Deze reservatie kon niet geladen worden.'); return; }
      if (editLayer !== layer) return;
      if (!r || !r.resourceId) { fail('Deze reservatie kon niet geladen worden.'); return; }
      const day = r.startDate;
      const s0 = toMin(r.startTime), e0 = r.endTime === '00:00' && r.endDate !== day ? 1440 : toMin(r.endTime);
      const isRoom = !/\d\s*$/.test(String(r.resourceName || ''));
      // the day's slots: A = free, and your own booking counts as free too
      let avR = null, alloc = '', slot = r.slotResolutionMinutes || 60, maxMin = r.maxDurationMinutes || 0, minMin = r.minDurationMinutes || 0;
      try {
        // empty times = the whole day (asking for your own hours gives "not available")
        const ra = await get(`/resourceavailabilities?resourceId=${r.resourceId}&startDate=${day}&startTime=&endDate=${day}&endTime=&participantCount=1&exactMatch=false`);
        const list = (ra && ra.availabilities) || [];
        const av = list.find((q) => q.id === r.resourceId) || list[0];
        if (av) avR = av;
        if (av && av.slotAllocation) { alloc = av.slotAllocation; slot = Math.round(1440 / alloc.length) || 60; if (!maxMin) maxMin = av.maxDurationMinutes || 0; }
      } catch (_) {}
      if (editLayer !== layer) return;
      if (!maxMin) maxMin = 960;
      const pd = (r.possibleStartDates || []).find((x) => x.value === day);
      // a booking that has started: KURT refuses a new start ("Cannot change start when reservation has started"),
      // so a later start is done by cancelling and booking the same seat again
      const started = Date.now() >= fromYmd(day, r.startTime);
      const okStart = !started && pd && pd.startTimes ? new Set(pd.startTimes.map((x) => toMin(x.value))) : null;
      const free = (i) => i * slot >= s0 && i * slot < e0 ? true : alloc ? alloc[i] === 'A' : true;
      const n = alloc ? alloc.length : Math.round(1440 / slot);
      const nowMin = day === ymd(new Date()) ? new Date().getHours() * 60 + new Date().getMinutes() : -1;
      // start: free slots that are not over yet (the current start always stays possible)
      const starts = [];
      // the hour that is going on now: KURT's edit page leaves it out, but a new booking from that hour is allowed
      const nowSlot = nowMin >= 0 ? Math.floor(nowMin / slot) * slot : -1;
      for (let i = 0; i < n; i++) { const m = i * slot; if (m === s0 || (free(i) && (!okStart || okStart.has(m) || m === nowSlot) && m + slot > nowMin)) starts.push(m); }
      // KURT won't take this start with a change: cancel + book again
      const needMove = (st) => st !== s0 && (started || (okStart && !okStart.has(st)));
      const endsFor = (st) => { const out = []; for (let i = st / slot; i < n && free(i) && (i + 1) * slot - st <= maxMin; i++) if ((i + 1) * slot - st >= minMin) out.push((i + 1) * slot); return out; };
      const ed = { s: s0, e: e0 };
      const title = isRoom ? 'Groepsruimte ' + nm(r.resourceName) : nm(r.resourceName);
      const draw = (err) => {
        const ends = endsFor(ed.s);
        if (!ends.includes(ed.e)) ed.e = ends.length ? ends.reduce((a, b) => (Math.abs(b - ed.s - (e0 - s0)) < Math.abs(a - ed.s - (e0 - s0)) ? b : a)) : 0;
        const same = ed.s === s0 && ed.e === e0, move = needMove(ed.s);
        const b0 = Math.min(8 * 60, s0), b1 = 1440, bs = Math.max(slot, 60);
        let bar = '';
        for (let m = b0; m < b1; m += bs) {
          const i = Math.floor(m / slot);
          const mine = m >= ed.s && m < ed.e, ok = free(i) && (bs <= slot || free(i + bs / slot - 1));
          bar += `<i class="${mine ? 'me' : ok ? '' : 'x'}"></i>`;
        }
        const tick = [b0, b0 + (b1 - b0) / 4, b0 + (b1 - b0) / 2, b0 + 3 * (b1 - b0) / 4, b1].map((m) => `<span>${Math.round(m / 60)}u</span>`).join('');
        put(body, `<div class="kb-h"><span class="kr-seat${isRoom ? ' kr-room' : ''}">${isRoom ? GROUP : esc(seatNo(r.resourceName))}</span><span class="kr-main"><b>Uren aanpassen</b><span>${esc(title)} · ${esc(dayLbl(day).toLowerCase())}</span></span></div>
          ${err ? `<p class="ko-hint err">${ico('warn')}${esc(err)}</p>` : ''}
          ${alloc ? `<div class="ke-bar" aria-hidden="true">${bar}</div><div class="ke-ticks">${tick}</div>` : ''}
          <div class="kb-l">Begin</div>
          <div class="chips kb-ends ke-starts">${starts.map((m) => `<button type="button" class="chip${m === ed.s ? ' on' : ''}" data-act="es" data-m="${m}">${hm(m)}</button>`).join('')}</div>
          <div class="kb-l">Einde</div>
          <div class="chips kb-ends ke-ends">${ends.length ? ends.map((m) => `<button type="button" class="chip${m === ed.e ? ' on' : ''}" data-act="ee" data-m="${m}">${hm(m)}<small>${dur(m - ed.s)}</small></button>`).join('') : '<span class="ke-none">Vanaf dit uur is je plaats niet vrij.</span>'}</div>
          <div class="kb-when ke-sum">${ico('clock')}<span>${same ? `<b>${hm(s0)}–${hm(e0)}</b>` : `<s>${hm(s0)}–${hm(e0)}</s> → <b>${hm(ed.s)}–${hm(ed.e || ed.s)}</b>`}</span></div>
          <button type="button" class="btn kb-go ke-go" data-act="esave"${same || !ed.e ? ' disabled' : ''}>${same ? 'Kies andere uren' : move ? 'Verplaats naar ' + hm(ed.s) + '–' + hm(ed.e || ed.s) : 'Opslaan'}</button>
          <p class="kb-legal">${move ? `${started ? 'Je reservatie is al begonnen. KURT laat dan geen ander beginuur toe' : 'KURT laat geen beginuur toe dat al voorbij is'}, dus de app verwijdert ze en reserveert dezelfde plaats opnieuw.${isIn(r) ? ' Je moet daarna opnieuw inchecken.' : ' Vergeet niet in te checken.'}` : `Je plaats blijft dezelfde.${isRoom ? ' Je groep blijft erbij.' : ''}`}</p>`);
        body.querySelectorAll('.kb-ends .chip.on').forEach((c) => c.scrollIntoView({ block: 'nearest', inline: 'center' }));
      };
      draw();
      kb.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'es') { ed.s = Number(b.dataset.m); draw(); return; }
        if (act === 'ee') { ed.e = Number(b.dataset.m); draw(); return; }
        if (act === 'done') { closeEdit(); return; }
        if (act !== 'esave' || b.disabled) return;
        b.disabled = true; b.innerHTML = '<span class="spin"></span> Opslaan…';
        const endDate = ed.e >= 1440 ? ymd(addDays(fromYmd(day), 1)) : day;
        // the same object KURT's own edit page sends back, with the new hours
        const payload = Object.assign({}, r, { startDate: day, startTime: hm(ed.s), endDate, endTime: ed.e >= 1440 ? '00:00' : hm(ed.e) });
        try {
          if (needMove(ed.s)) await moveRes(r, payload, avR);
          else await send('PUT', '/reservations/', payload);
          freshRes(); memoClear();
          if (editLayer !== layer) return;
          put(body, `<div class="kb-ok">${ico('check')}<b>${needMove(ed.s) ? 'Verplaatst' : 'Aangepast'}</b><span>${esc(title)} · ${esc(dayLbl(day))} ${hm(ed.s)}–${hm(ed.e)}</span>${needMove(ed.s) ? '<span>Check in vanaf het nieuwe beginuur, binnen het eerste halfuur.</span>' : ''}</div><button type="button" class="btn kb-go" data-act="done">Klaar</button>`);
          show();
        } catch (err) { draw(err.message || 'Aanpassen lukte niet'); }
      });
    }
    /* ---------- taps */
    W.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('#tm-tabs a');
      if (t) { e.preventDefault(); goTo(withRes(t.getAttribute('href')), { dir: 'back' }); return; }
      const a = e.target.closest && e.target.closest('a[href^="#/"]');
      if (a) {
        e.preventDefault();
        const href = a.getAttribute('href');
        nav(href);
        return;
      }
      if (menuEl && !(e.target.closest && e.target.closest('.kr-menu, [data-act="more"]'))) closeMenu();
      const b = e.target.closest && e.target.closest('[data-act]');
      if (!b || b.closest('.kb')) return;
      const act = b.dataset.act;
      if (act === 'kback') { e.preventDefault(); back(); }
      else if (act === 'gkback') { e.preventDefault(); const u = ss.get('tm4-kurt-gback'); ss.del('tm4-kurt-g'); if (u && history.length > 1) history.back(); else if (u) goTo(ULTRA + '/ultra/calendar?tm=groepen', { dir: 'back' }); else location.replace(K + '/#/'); }
      else if (act === 'meer') { e.preventDefault(); goTo(withRes(PORTAL + '?tm=meer'), { dir: 'back' }); }
      else if (act === 'when') { e.preventDefault(); whenSheet(); }
      else if (act === 'list') { e.preventDefault(); listSheet(); }
      else if (act === 'seat') { e.preventDefault(); pickSeat(Number(b.dataset.r)); }
      else if (act === 'zin' || act === 'zout') { e.preventDefault(); if (Z && Z.zoom) Z.zoom(act === 'zin' ? 1.6 : 1 / 1.6); }
      else if (act === 'zfit') { e.preventDefault(); if (Z && Z.reset) Z.reset(true); }
      else if (act === 'zme') { e.preventDefault(); if (Z && Z.focus && Z.find) Z.focus(Z.find); }
      else if (act === 'fav') {
        e.preventDefault();
        const id = Number(b.dataset.id); const f = favs();
        store.set('kurt:fav', f.includes(id) ? f.filter((x) => x !== id) : [id].concat(f).slice(0, 6));
        b.innerHTML = STAR(!f.includes(id));
        toast(f.includes(id) ? 'Uit je favorieten' : 'Bij je favorieten op Studieplek');
      } else if (act === 'gday') {
        e.preventDefault();
        quiet = true; location.replace(K + '/#/g/' + b.dataset.l + '?d=' + b.dataset.d);
      } else if (act === 'groom') {
        e.preventDefault();
        if (!b.disabled) pickRoom(b.dataset.r, b.dataset.t ? Number(b.dataset.t) : undefined, b.dataset.e ? Number(b.dataset.e) : undefined);
      } else if (act === 'gt' || act === 'gu') {
        e.preventDefault();
        if (GR && GR.set) GR.set(act === 'gt' ? 't' : 'u', Number(b.dataset.v));
      } else if (act === 'checkin') {
        e.preventDefault();
        if (!b.disabled) validate(b, 10);
      } else if (act === 'checkout') {
        e.preventDefault();
        sheet({ title: 'Uitchecken?', msg: b.dataset.n + '. Je plaats komt meteen vrij voor iemand anders.', actions: [{ label: 'Uitchecken', red: true, run: () => validate(b, 20) }] });
      } else if (act === 'more') {
        e.preventDefault();
        if (menuEl && menuEl.dataset.id === b.dataset.id) { closeMenu(); return; }
        openMenu(b); menuEl.dataset.id = b.dataset.id;
      } else if (act === 'cancel') {
        e.preventDefault();
        askCancel(b.dataset.id, b.dataset.n);
      }
    });
    pullRefresh(() => { store.del('kurt:locs'); freshRes(); memoClear(); show(); return new Promise((r) => setTimeout(r, 900)); });
    show();
  }

