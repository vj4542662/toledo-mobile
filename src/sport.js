  /* ================================================================== Sport (KU Leuven Sport) */
  // KU Leuven Sport (usc.kuleuven.cloud) is an Angular app on top of Delcom's API. That API answers every site
  // (CORS *), and the schedule and the free hours of the fields are public, so Sport is a screen inside the app
  // itself (Meer > Sport): no jump to another site that boots its own app and sends you to its login.
  // Your sportkaart and bookings need the site's own sign-in: a hidden frame on usc.kuleuven.cloud (sportBridge)
  // reads them there and only sends the result back. Booking and paying happen on the site itself.
  const SPORT_API = 'https://backbone-web-api.production.leuven.delcom.nl';
  const SPORT_SITE = 'https://usc.kuleuven.cloud';
  const SPORT_FIELDS = [
    { k: 'padel', n: 'Padel', re: /^padel$/i },
    { k: 'tennis', n: 'Tennis (outdoor)', re: /^tennis/i },
    { k: 'tafeltennis', n: 'Tafeltennis', re: /^tafeltennis/i },
    { k: 'beachin', n: 'Beachvolleybal (indoor)', re: /^beachvolley.*indoor/i },
    { k: 'beachout', n: 'Beachvolleybal (outdoor)', re: /^beachvolley.*outdoor/i },
    { k: 'basket', n: 'Basketbal (outdoor)', re: /^basketbal/i },
  ];
  const sportNl = (p) => { const t = ((p && p.translations) || []).find((x) => x.language === 'nl'); return (t && t.description) || (p && p.description) || ''; };

  // "Badminton voor personeel (alle niveaus)" -> sport "Badminton", level "alle niveaus", staff only
  function sportName(full) {
    let s = String(full || '').trim();
    let lvl = '';
    const m = /\s*\(([^()]*)\)\s*$/.exec(s);
    if (m) { lvl = m[1].trim(); s = s.slice(0, m.index).trim(); }
    const staff = /\bvoor personeel\b|\bfor staff\b/i.test(s);
    s = s.replace(/\s*\b(voor personeel|for staff)\b\s*/i, ' ').replace(/\s{2,}/g, ' ').trim();
    return { name: s, lvl, staff };
  }
  function sportSlim(b, memberId) {
    const lp = b.linkedProduct || {};
    const np = sportName(sportNl(lp) || lp.description);
    const mine = memberId ? (b.participations || []).find((p) => p.memberId === memberId) : null;
    return {
      id: b.id, s: Date.parse(b.startDate), e: Date.parse(b.endDate), n: np.name, lvl: np.lvl, staff: np.staff,
      room: (b.product && b.product.description) || '',
      free: b.availableParticipantCount, max: b.maxParticipants,
      walk: !!(lp.noReservationAllowed || (b.product && b.product.noReservationAllowed)),
      course: !!(b.courseId || b.course || lp.isCourse),
      mine: mine ? 1 : 0,
    };
  }
  const sportLocal = (t) => `${ymd(t)}T${hhmm(t)}`;
  const sportSchedUrl = () => `/bookings/schedule-bookings?startDateMin=${encodeURIComponent(sportLocal(Date.now() - 2 * 3600e3))}&startDateMax=${ymd(addDays(sod(Date.now()), 14))}&showCourses=true&showBookingsFull=true`;

  /* ---------- hidden frame on usc.kuleuven.cloud: your sportkaart and sessions, read with the site's own sign-in */
  function sportBridge() {
    ss.set('tm4-sbridge', String(Date.now()));
    const say = (m) => { try { W.parent.postMessage(Object.assign({ tm4: 'sport' }, m), PORTAL_ORIGIN); } catch (_) {} };
    const t0 = Date.now();
    let sent = false;
    const read = () => { try { return JSON.parse(localStorage.getItem('delcom_auth') || 'null'); } catch (_) { return null; } };
    const fresh = (a) => {
      const tr = a && a.isLoggedIn && a.tokenResponse;
      if (!tr || !tr.accessToken) return null;
      const exp = ((tr.issuedAt || 0) + (tr.expiresIn || 0)) * 1000;
      return !exp || Date.now() < exp - 30e3 ? tr.accessToken : null;
    };
    const go = (a, tok) => {
      sent = true;
      const m = a.member || {};
      const h = { Accept: 'application/json', Authorization: 'Bearer ' + tok };
      const get = (p) => fetch(SPORT_API + p, { headers: h }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))));
      Promise.all([
        get(`/subscribers?s=${encodeURIComponent(JSON.stringify({ memberId: m.id }))}&join=subscription&join=subscription.translations`).catch(() => null),
        get(sportSchedUrl()).catch(() => null),
      ]).then(([subs, sched]) => {
        const now = Date.now();
        const list = subs ? ((subs.data || subs) || []).map((s) => {
          const sub = s.subscription || {};
          const until = Date.parse(s.endDate || s.dateEnd || s.validUntil || s.expirationDate || sub.endDate || '') || 0;
          const start = Date.parse(s.startDate || s.dateStart || '') || 0;
          return { n: sportNl(sub) || sub.description || 'Abonnement', until, start, off: !!(s.isCancelled || s.cancelled || s.cancelledAt) };
        }).filter((s) => !s.off && (!s.until || s.until > now)) : null;
        const mine = sched ? ((sched.data || sched) || []).map((b) => sportSlim(b, m.id)).filter((x) => x.mine) : null;
        say({ ok: true, me: { id: m.id, fn: m.firstName || '', ln: m.lastName || '', group: m.group || '', card: m.cardNumber || '' }, subs: list, mine });
      });
    };
    const tick = () => {
      if (sent) return;
      const a = read();
      const tok = fresh(a);
      if (tok && !/^\/(pages\/login|oidc)/.test(location.pathname)) { go(a, tok); return; }
      // signed out: the site's own "KU Leuven Authenticator" button (no password: with a KU Leuven session it comes straight back)
      if (/^\/pages\/login/.test(location.pathname) && Date.now() - (Number(ss.get('tm4-sbridge-click')) || 0) > 90e3) {
        const b = document.querySelector('[data-test-id="oidc-login-button"]');
        if (b) { ss.set('tm4-sbridge-click', String(Date.now())); b.click(); return; }
      }
      if (Date.now() - t0 > 25e3) { sent = true; say({ ok: false }); return; }
      setTimeout(tick, 400);
    };
    setTimeout(tick, 300);
  }

  /* ---------- the Sport screen inside the app (Meer > Sport) */
  function sportScreen({ el, on }) {
    const SP = {
      tab: ss.get('tm4-sport-tab') || 'sessies',
      pick: false,
      day: ss.get('tm4-sport-day') || '',
      sess: null, sessErr: false, sessTs: 0,
      fields: null, fieldErr: false, fres: {},
      mine: null, // undefined loading, {ok:false}, {ok:true,...}
      mineTs: 0,
    };
    if (!['sessies', 'velden', 'mijn'].includes(SP.tab)) SP.tab = 'sessies';
    const today = () => ymd(Date.now());
    if (!SP.day || SP.day < today()) SP.day = today();
    const favs = () => store.get('sport:fav') || [];
    const setFavs = (v) => store.set('sport:fav', v);
    const FLT = Object.assign({ mine: true, free: false }, store.get('sport:flt') || {});
    const saveFlt = () => store.set('sport:flt', FLT);
    const DS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
    const nextDays = (n) => Array.from({ length: n }, (_, i) => ymd(addDays(sod(Date.now()), i)));
    const dayChip = (d) => { const x = new Date(fromYmd(d)); return `<button type="button" class="al-day${d === SP.day ? ' on' : ''}" data-act="spday" data-d="${d}"><span>${d === today() ? 'vandaag' : DS[x.getDay()]}</span><b>${x.getDate()}</b></button>`; };
    const get = (p) => fetch(SPORT_API + p, { credentials: 'omit', headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))));
    const staff = () => !!(SP.mine && SP.mine.ok && /personeel|staff|employee/i.test(SP.mine.me.group));
    const site = (p) => SPORT_SITE + p;
    const errCard = (t) => `<div class="card ko-empty">${ico('warn')}<span>${esc(t || 'Kon niet laden. Trek omlaag om opnieuw te proberen.')}</span></div>`;
    const draw = () => { if (on()) { put(el(), html()); fixDays(); } };
    const fixDays = () => { const d = el() && el().querySelector('.al-day.on'); if (d && d.offsetLeft > d.parentNode.clientWidth - 70) d.parentNode.scrollLeft = d.offsetLeft - 16; };

    /* ---------- data: sessions (public schedule, two weeks) */
    function loadSessions(force) {
      if (!force && SP.sess && Date.now() - SP.sessTs < 10 * 60e3) return;
      const kept = store.get('sport:s2');
      if (!SP.sess && kept && kept.v) { SP.sess = kept.v; SP.sessTs = kept.ts; if (Date.now() - kept.ts < 10 * 60e3 && !force) return; }
      if (SP.sessBusy) return;
      SP.sessBusy = true;
      get(sportSchedUrl()).then((j) => {
        const v = ((j && j.data) || j || []).map((b) => sportSlim(b)).filter((x) => x.s && x.n).sort((a, b) => a.s - b.s || a.n.localeCompare(b.n));
        SP.sess = v; SP.sessTs = Date.now(); SP.sessErr = false;
        store.set('sport:s2', { ts: SP.sessTs, v });
      }, () => { SP.sessErr = true; }).then(() => { SP.sessBusy = false; draw(); });
    }
    /* ---------- data: fields (public too): free hour = a slot on a court without a booking */
    function loadFieldTags() {
      if (SP.fields) return Promise.resolve(SP.fields);
      const kept = store.get('sport:ft2');
      if (kept && Date.now() - kept.ts < 7 * 864e5) { SP.fields = kept.v; return Promise.resolve(SP.fields); }
      return get('/public/tags?filter=activeState%7C%7C$eq%7C%7C1').then((j) => {
        const tags = (j && j.data) || j || [];
        const v = SPORT_FIELDS.map((f) => { const t = tags.find((x) => f.re.test((x.description_nl || x.description_en || '').trim())); return t ? { k: f.k, n: t.description_nl || f.n, tag: t.id } : null; }).filter(Boolean);
        store.set('sport:ft2', { ts: Date.now(), v });
        SP.fields = v;
        return v;
      });
    }
    const PRICE = {};
    function loadField(f, d) {
      const key = f.k + '|' + d;
      const r = SP.fres[key];
      if (r && (r.busy || Date.now() - r.ts < 5 * 60e3)) return;
      SP.fres[key] = Object.assign({}, r || {}, { busy: true, ts: Date.now() });
      const from = new Date(fromYmd(d)).toISOString(), to = new Date(fromYmd(d) + 864e5 - 1).toISOString();
      get('/tags/query/availableActivityTagsAndProductIds?tagIds=' + f.tag).then((j) => {
        const ids = ((j && j.productIdsByTagId && j.productIdsByTagId[f.tag]) || []).map(Number);
        if (!ids.length) return [];
        const q = JSON.stringify({ activityProductIds: { $in: ids }, startDate: { $gte: d + 'T00:00:00' }, endDate: { $lte: d + 'T23:59:59' } });
        return get('/products/bookable-slots?s=' + encodeURIComponent(q)).then((sj) => {
          const slots = ((sj && sj.data) || []).filter((x) => x.startDate);
          if (!slots.length) return [];
          const courts = [...new Set(slots.map((x) => x.bookableProductId))];
          const linked = [...new Set(slots.map((x) => x.linkedProductId))].filter((x) => !(x in PRICE));
          const bq = JSON.stringify({ productId: { $in: courts }, startDate: { $gte: from }, endDate: { $lte: to } });
          return Promise.all([
            get('/bookings?s=' + encodeURIComponent(bq)).then((b) => (b && b.data) || []),
            linked.length ? get('/products?s=' + encodeURIComponent(JSON.stringify({ id: { $in: linked } }))).then((p) => ((p && p.data) || []).forEach((x) => { PRICE[x.id] = x.category1Price != null ? x.category1Price : x.price; })).catch(() => {}) : null,
          ]).then(([books]) => {
            const busy = (x) => books.some((b) => b.productId === x.bookableProductId && b.status !== 2 && Date.parse(b.startDate) < Date.parse(x.endDate) && Date.parse(b.endDate) > Date.parse(x.startDate));
            const by = {};
            slots.forEach((x) => {
              const s = Date.parse(x.startDate);
              const o = by[s] || (by[s] = { s, e: Date.parse(x.endDate) + 60e3, n: 0, price: PRICE[x.linkedProductId] });
              if (x.isAvailable !== false && !busy(x)) o.n++;
            });
            return Object.values(by).sort((a, b) => a.s - b.s);
          });
        });
      }).then((v) => { SP.fres[key] = { ts: Date.now(), v }; }, () => { SP.fres[key] = { ts: Date.now() - 4 * 60e3, err: true }; }).then(draw);
    }
    /* ---------- data: your sportkaart and sessions, via the hidden frame */
    let frame = null;
    function loadMine(force) {
      if (frame || (!force && SP.mine && SP.mine.ok && Date.now() - SP.mineTs < 5 * 60e3)) return;
      if (!force && SP.mine && !SP.mine.ok && Date.now() - SP.mineTs < 60e3) return;
      SP.mine = undefined;
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.setAttribute('data-tm4', '');
      f.style.cssText = 'position:fixed;left:-10px;top:-10px;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
      let timer = 0;
      const done = (v) => {
        clearTimeout(timer); W.removeEventListener('message', onMsg); f.remove(); frame = null;
        SP.mine = v; SP.mineTs = Date.now();
        if (v.ok) { store.set('sport:me', { ts: Date.now(), me: v.me, subs: v.subs }); if (v.mine) SP.myIds = v.mine.map((x) => x.id); }
        draw();
      };
      const onMsg = (e) => { if (e.origin !== SPORT_SITE || !e.data || e.data.tm4 !== 'sport') return; done(e.data.ok ? e.data : { ok: false }); };
      W.addEventListener('message', onMsg);
      timer = setTimeout(() => done({ ok: false }), 22e3);
      f.src = SPORT_SITE + '/?tm=sbridge';
      frame = f;
      document.body.appendChild(f);
    }
    const mineIds = () => (SP.mine && SP.mine.ok && SP.mine.mine ? SP.mine.mine.map((x) => x.id) : SP.myIds || []);

    /* ---------- pieces */
    const durTxt = (x) => { const m = Math.round((x.e - x.s) / 60e3); return m >= 120 && m % 60 === 0 ? m / 60 + ' u' : m > 90 && m % 30 === 0 ? String(m / 60).replace('.', ',') + ' u' : m + ' min'; };
    function pill(x) {
      if (x.mine || mineIds().includes(x.id)) return `<span class="sp-pl in">${ico('check')}Ingeschreven</span>`;
      if (x.walk) return '<span class="sp-pl walk">Vrije inloop</span>';
      if (x.free == null) return '';
      if (x.free <= 0) return '<span class="sp-pl full">Vol</span>';
      return `<span class="sp-pl ${x.free <= 3 ? 'few' : 'ok'}">${x.free} vrij</span>`;
    }
    const sessRow = (x, withDay) => `<button type="button" class="sp-row" data-act="spsess" data-id="${x.id}"><span class="sp-tm"><b>${hhmm(x.s)}</b><small>${withDay ? esc(DS[new Date(x.s).getDay()] + ' ' + new Date(x.s).getDate()) : durTxt(x)}</small></span><span class="sp-mn"><b>${esc(x.n)}${x.course ? '<i class="sp-tag">cursus</i>' : ''}</b><span>${esc([x.lvl && !/^alle niveaus$/i.test(x.lvl) ? x.lvl : '', x.room].filter(Boolean).join(' · '))}</span></span>${pill(x)}</button>`;
    const head = () => `<div class="lt"><h1>Sport</h1><p class="lt-sub">KU Leuven Sport · Sportcampus Arenberg</p></div><div class="sp-seg">${segHtml([{ id: 'sessies', label: 'Sessies' }, { id: 'velden', label: 'Velden' }, { id: 'mijn', label: 'Mijn' }], SP.tab, 'sptab')}</div>`;
    const visible = (x) => (staff() || !x.staff) && x.e > Date.now();

    function htmlSessions() {
      const fs = favs();
      const mineMode = FLT.mine && fs.length > 0;
      let h = head();
      if (!mineMode) h += `<div class="al-days sp-days">${nextDays(14).map(dayChip).join('')}</div>`;
      h += '<div class="chips al-flt sp-flt">'
        + (fs.length ? `<button type="button" class="chip${mineMode ? ' on' : ''}" data-act="spmine">${ico('star')}Mijn sporten</button><button type="button" class="chip${mineMode ? '' : ' on'}" data-act="spall">Alles</button>` : '')
        + `<button type="button" class="chip${FLT.free ? ' on' : ''}" data-act="spfree">${FLT.free ? ico('check') : ''}Met plaats</button>`
        + `<button type="button" class="chip al-all" data-act="sppick">${ico(fs.length ? 'star' : 'plus')}${fs.length ? 'Sporten' : 'Kies je sporten'}</button></div>`;
      const list = SP.sess;
      if (!list) return h + (SP.sessErr ? errCard() : skGroup(6));
      const ok = (x) => visible(x) && (!FLT.free || x.walk || (x.free || 0) > 0);
      if (mineMode) {
        const l = list.filter((x) => ok(x) && fs.includes(x.n));
        const byDay = {};
        l.forEach((x) => { (byDay[ymd(x.s)] = byDay[ymd(x.s)] || []).push(x); });
        const ds = Object.keys(byDay).sort();
        if (!ds.length) h += `<div class="card ko-empty">${ico('sport')}<span>Geen sessies van jouw sporten in de komende twee weken${FLT.free ? ' met nog plaats' : ''}.</span></div>`;
        ds.forEach((d) => { const t = fromYmd(d); h += `<div class="gh">${esc(cap(relDay(t)))}${dayDiff(t, Date.now()) > 1 ? '' : ' · ' + esc(dShort(t))}</div><div class="group sp-g">${byDay[d].map((x) => sessRow(x)).join('')}</div>`; });
      } else {
        const l = list.filter((x) => ok(x) && ymd(x.s) === SP.day);
        h += l.length ? `<div class="group sp-g">${l.map((x) => sessRow(x)).join('')}</div>` : `<div class="card ko-empty">${ico('sport')}<span>${SP.day === today() ? 'Vandaag geen sessies meer' : 'Geen sessies op deze dag'}${FLT.free ? ' met nog plaats' : ''}.</span></div>`;
      }
      return h + `<p class="foot al-foot">Tik op een sessie om in te schrijven.</p>`;
    }
    function htmlPick() {
      const fs = favs();
      let h = `<div class="lt"><h1>Mijn sporten</h1><p class="lt-sub">Zet een ster bij wat je doet. Onder Mijn sporten zie je dan alleen die sessies, de komende twee weken.</p></div>`;
      if (!SP.sess) return h + (SP.sessErr ? errCard() : skGroup(8));
      const names = {};
      SP.sess.filter((x) => staff() || !x.staff).forEach((x) => { const n = names[x.n] || (names[x.n] = { n: x.n, c: 0, walk: true }); n.c++; if (!x.walk) n.walk = false; });
      fs.forEach((n) => { if (!names[n]) names[n] = { n, c: 0, walk: false }; });
      const all = Object.values(names).sort((a, b) => a.n.localeCompare(b.n, 'nl'));
      const rowOf = (s) => `<div class="row al-row"><button type="button" class="al-open" data-act="spstar" data-s="${esc(s.n)}"><span class="main"><span class="t">${esc(s.n)}</span><span class="s">${s.c ? `${s.c} ${s.c === 1 ? 'sessie' : 'sessies'} in 2 weken${s.walk ? ' · vrije inloop' : ''}` : 'Nu geen sessies'}</span></span></button><button type="button" class="al-star${fs.includes(s.n) ? ' on' : ''}" data-act="spstar" data-s="${esc(s.n)}" aria-label="${fs.includes(s.n) ? 'Ster weghalen' : 'Ster geven'}">${ico('star')}</button></div>`;
      const letters = {};
      all.forEach((s) => { const l = fold(s.n[0] || '#').toUpperCase(); (letters[l] = letters[l] || []).push(s); });
      Object.keys(letters).sort().forEach((l) => { h += `<div class="gh">${esc(l)}</div><div class="group">${letters[l].map(rowOf).join('')}</div>`; });
      return `<div class="al-pick">${h}<div class="al-done"><button type="button" class="btn" data-act="spdone">${fs.length ? `Klaar (${fs.length})` : 'Klaar'}</button></div></div>`;
    }
    const eur = (v) => (v == null ? '' : '€ ' + (Math.round(v * 100) % 100 ? v.toFixed(2).replace('.', ',') : String(Math.round(v))));
    function htmlFields() {
      let h = head() + `<div class="al-days sp-days">${nextDays(14).map(dayChip).join('')}</div>`;
      if (!SP.fields) return h + (SP.fieldErr ? errCard() : skGroup(4));
      if (!SP.fields.length) return h + errCard('Geen velden gevonden.');
      SP.fields.forEach((f) => {
        const r = SP.fres[f.k + '|' + SP.day];
        const link = `<a href="${esc(site('/bookings/rent?tags=' + f.tag))}">Bekijk op de site</a>`;
        let body, meta = '';
        if (!r || (!r.v && !r.err)) body = '<div class="sp-slots"><span class="sk" style="width:62%;display:block;height:31px"></span></div>';
        else if (r.err) body = `<p class="sp-none">Kon niet laden. ${link}</p>`;
        else {
          const l = r.v.filter((x) => x.e > Date.now());
          const any = l.some((x) => x.n > 0);
          body = !l.length ? '<p class="sp-none">Geen uren op deze dag.</p>'
            : `<div class="sp-slots">${l.map((x) => `<button type="button" class="sp-slot${x.n ? '' : ' x'}" data-act="spslot" data-k="${f.k}" data-t="${x.s}"${x.n ? '' : ' aria-label="Bezet"'}>${hhmm(x.s)}</button>`).join('')}</div>${any ? '' : '<p class="sp-none">Alles is bezet op deze dag.</p>'}`;
          const one = r.v[0];
          if (one) meta = [Math.round((one.e - one.s) / 60e3) + ' min', one.price ? eur(one.price) : ''].filter(Boolean).join(' · ');
        }
        h += `<div class="card sp-field"><div class="sp-fh"><b>${esc(f.n)}</b><span>${esc(meta)}</span></div>${body}</div>`;
      });
      return h + `<p class="foot al-foot">Doorgestreepte uren zijn bezet. Prijs voor studenten en personeel.<br>Een veld huur en betaal je op de site van KU Leuven Sport.</p>`;
    }
    function htmlMine() {
      let h = head();
      const m = SP.mine;
      const kept = store.get('sport:me');
      if (m === undefined && !kept) h += `<div class="gh">Sportkaart en abonnementen</div>${skGroup(2)}`;
      else if (m && !m.ok && !kept) h += `<div class="card sp-login">${ico('lock')}<b>Log in bij KU Leuven Sport</b><span>Je sportkaart en inschrijvingen staan op de site van KU Leuven Sport. Log daar één keer in met je KU Leuven-account en kom dan terug.</span><a class="btn" href="${esc(site('/'))}">Open KU Leuven Sport</a><button type="button" class="sp-retry" data-act="spretry">Opnieuw proberen</button></div>`;
      else {
        const v = m && m.ok ? m : kept;
        const me = v.me || {};
        h += `<div class="group plain sp-me"><div class="prof"><span class="avatar">${esc(initials((me.fn + ' ' + me.ln).trim() || 'KU L'))}</span><span class="main"><span class="t">${esc((me.fn + ' ' + me.ln).trim())}</span><span class="s">${esc([me.group, m === undefined ? 'bijwerken…' : m && !m.ok ? 'niet bijgewerkt' : ''].filter(Boolean).join(' · '))}</span></span></div></div>`;
        h += '<div class="gh">Sportkaart en abonnementen</div>';
        if (!v.subs) h += errCard('Kon je sportkaart niet lezen.');
        else if (!v.subs.length) h += `<div class="card sp-card none"><span class="sp-ci">${ico('idcard')}</span><span><b>Geen sportkaart</b><small>Met een sportkaart (€ 37 per jaar voor studenten) schrijf je je gratis in voor de wekelijkse sessies.</small></span></div>`;
        else h += v.subs.map((s) => `<div class="card sp-card"><span class="sp-ci">${ico('check')}</span><span><b>${esc(s.n)}</b><small>${esc(s.until ? 'Geldig tot ' + dLong(s.until) + (new Date(s.until).getFullYear() !== new Date().getFullYear() ? ' ' + new Date(s.until).getFullYear() : '') : 'Actief')}</small></span></div>`).join('');
        const mine = m && m.ok && m.mine ? m.mine.filter((x) => x.e > Date.now()) : null;
        if (mine) h += `<div class="gh">Ingeschreven</div>${mine.length ? `<div class="group sp-g">${mine.map((x) => sessRow(x, true)).join('')}</div>` : `<div class="card ko-empty">${ico('calendar')}<span>Je bent voor geen sessies ingeschreven de komende twee weken.</span></div>`}`;
      }
      const ic = (i, c) => `<span class="ic" style="--c:${c}">${ico(i)}</span>`;
      h += `<div class="gh">Op de site van KU Leuven Sport</div><div class="group">`
        + row({ href: site('/upcoming/bookings'), iconHtml: ic('calendar', '#2fb36b'), title: 'Al mijn reservaties', sub: 'Sessies en velden, ook uitschrijven', external: true })
        + row({ href: site('/memberships'), iconHtml: ic('idcard', '#1f6f8b'), title: 'Mijn sportkaart en abonnementen', external: true })
        + row({ href: site('/shop/items?type=subscription'), iconHtml: ic('plus', '#e8893a'), title: 'Sportkaart of fitness kopen', sub: 'Sportkaart studenten € 37 per jaar', external: true })
        + row({ href: site('/shop/items?type=course'), iconHtml: ic('sport', '#c2477a'), title: 'Cursussen', sub: 'Lessenreeksen met inschrijving', external: true })
        + '</div>';
      return h;
    }
    function html() {
      if (SP.pick) return htmlPick();
      if (SP.tab === 'velden') return htmlFields();
      if (SP.tab === 'mijn') return htmlMine();
      return htmlSessions();
    }
    // start (or refresh) whatever the screen on view needs
    function need(force) {
      loadSessions(force);
      if (SP.tab === 'velden' && !SP.pick) {
        loadFieldTags().then((fs) => { SP.fieldErr = false; draw(); fs.forEach((f) => { if (force) delete SP.fres[f.k + '|' + SP.day]; loadField(f, SP.day); }); }, () => { SP.fieldErr = true; draw(); });
      }
      if (SP.tab === 'mijn' || (FLT.mine && favs().length && !SP.mine && store.get('sport:me'))) loadMine(force);
    }

    /* ---------- sheets */
    function sessSheet(x) {
      const starred = favs().includes(x.n);
      const mine = x.mine || mineIds().includes(x.id);
      const when = `${cap(dLong(x.s))} · ${hhmm(x.s)}–${hhmm(x.e)} (${durTxt(x)})`;
      const places = x.walk ? 'Vrije inloop: je hoeft niet in te schrijven, kom gewoon langs.' : x.free == null ? '' : x.free <= 0 ? `Volzet (${x.max} plaatsen).` : `Nog ${x.free} van de ${x.max} plaatsen vrij.`;
      const go = site(`/bookings/activities?selectedDate=${ymd(x.s)}`);
      const { sh, close } = openLayer(`<div class="al-sheet"><div class="al-sheet-in"><b class="al-sheet-t">${esc(x.n)}</b><span class="al-sheet-s">${esc(when)}</span>
        <div class="al-tags2">${x.lvl ? `<span>${esc(cap(x.lvl))}</span>` : ''}${x.course ? '<span>Cursus (lessenreeks)</span>' : ''}${x.staff ? '<span>Voor personeel</span>' : ''}${x.room ? `<span>${esc(x.room)}</span>` : ''}</div>
        ${mine ? `<p class="sp-ok">${ico('check')}Je bent ingeschreven.</p>` : places ? `<p class="sp-places">${esc(places)}</p>` : ''}
        ${x.walk ? '' : `<a class="btn" href="${esc(go)}">${mine ? 'Uitschrijven op KU Leuven Sport' : x.free > 0 ? 'Inschrijven op KU Leuven Sport' : 'Bekijk op KU Leuven Sport'}</a>`}
        <button type="button" class="sp-star${starred ? ' on' : ''}" data-x="star">${ico('star')}${starred ? 'Bij mijn sporten' : 'Bij mijn sporten zetten'}</button>
        ${x.walk ? '' : `<p class="sp-note">Op de site kies je ${esc(x.n)} om ${hhmm(x.s)} en tik je op Reserveer. Daarvoor heb je een sportkaart nodig.</p>`}</div></div>`, '', x.n);
      sh.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        const fs = favs();
        setFavs(fs.includes(x.n) ? fs.filter((s) => s !== x.n) : fs.concat(x.n));
        close();
        draw();
      });
    }
    function slotSheet(f, t) {
      const x = ((SP.fres[f.k + '|' + SP.day] || {}).v || []).find((s) => s.s === t);
      const n = x ? x.n : 0;
      sheet({ title: `${f.n} · ${cap(dShort(t))} om ${hhmm(t)}`, msg: n ? `${n === 1 ? 'Nog 1 veld' : `Nog ${n} velden`} vrij${x && x.price ? `, ${eur(x.price)} voor studenten` : ''}. Je kiest het veld en betaalt op de site van KU Leuven Sport.` : 'Dit uur is bezet.', actions: n ? [{ label: 'Huren op KU Leuven Sport', run: () => goTo(site(`/bookings/rent?tags=${f.tag}`)) }] : [] });
    }

    /* ---------- taps (the app's own click handler calls these) */
    const setTab = (t) => { SP.tab = t; SP.pick = false; ss.set('tm4-sport-tab', t); };
    const acts = {
      sptab: (b) => { setTab(b.dataset.id); segSet(el(), SP.tab); W.scrollTo(0, 0); need(); draw(); },
      spday: (b) => { SP.day = b.dataset.d; ss.set('tm4-sport-day', SP.day); need(); draw(); },
      spmine: () => { FLT.mine = true; saveFlt(); draw(); },
      spall: () => { FLT.mine = false; saveFlt(); draw(); },
      spfree: () => { FLT.free = !FLT.free; saveFlt(); draw(); },
      sppick: () => { SP.pick = true; setNav(nav()); W.scrollTo(0, 0); draw(); },
      spdone: () => { SP.pick = false; FLT.mine = favs().length > 0; saveFlt(); setNav(nav()); W.scrollTo(0, 0); draw(); },
      spstar: (b) => { const s = b.dataset.s, fs = favs(); setFavs(fs.includes(s) ? fs.filter((x) => x !== s) : fs.concat(s)); draw(); },
      spsess: (b) => { const id = b.dataset.id; const x = (SP.sess || []).concat((SP.mine && SP.mine.mine) || []).find((s) => String(s.id) === id); if (x) sessSheet(x); },
      spslot: (b) => { const f = (SP.fields || []).find((x) => x.k === b.dataset.k); if (f) slotSheet(f, Number(b.dataset.t)); },
      spretry: () => { loadMine(true); draw(); },
      spback: () => acts.spdone(),
    };
    function nav() {
      if (SP.pick) return { back: { label: 'Sport', href: '#sport', act: 'spback' }, title: 'Mijn sporten' };
      return { back: { label: 'Meer', href: '#meer' }, title: 'Sport' };
    }
    return {
      acts, nav,
      fill() { if (!SP.day || SP.day < today()) SP.day = today(); need(); put(el(), html()); fixDays(); },
      refresh() { SP.sessTs = 0; SP.fres = {}; SP.mineTs = 0; need(true); draw(); },
      wake() { if (SP.day < today()) SP.day = today(); need(); draw(); },
    };
  }
