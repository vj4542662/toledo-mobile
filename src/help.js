  /* ================================================================== Hulp (help centre, opened from Meer)
     Two parts: how Toledo Mobile works, and KU Leuven IT help for students (wifi, KU Leuven Authenticator,
     password, mail, Office) with buttons that do the work. The IT texts follow the ICTS pages
     (admin.kuleuven.be/icts/studenten, /services/wifi, /services/mfa, /services/mfa/mfa-reset), checked 2026-12-01. */
  // one tap wifi: the signed eduroam CAT profile of the KU Leuven Association (profile 1242) sets up eduroam and
  // campusroam at once; Safari offers it as a configuration profile, installed under Settings, Profile downloaded
  const HP_WIFI = 'https://cat.eduroam.org/user/API.php?action=downloadInstaller&lang=nl&profile=1242&device=apple_global&generatedfor=user';
  const HP_ICTS = { tel: '+3216322800', telShow: '016 32 28 00', wa: 'https://wa.me/32479580685', mail: 'icts@kuleuven.be', web: 'https://www.kuleuven.be/icts/servicepunt' };
  const HP_APPSTORE = {
    auth: 'https://apps.apple.com/be/app/ku-leuven-authenticator/id1313409950',
    geteduroam: 'https://apps.apple.com/be/app/geteduroam/id1504076137',
    outlook: 'https://apps.apple.com/be/app/microsoft-outlook/id951937596',
  };
  // ICTS Servicepunt: Monday to Friday 8.30-12 and 12.30-17 (Belgian time, which is the phone's time here)
  function ictsOpen(now) {
    const d = new Date(now || Date.now());
    const m = d.getHours() * 60 + d.getMinutes(), wd = d.getDay();
    const workday = wd >= 1 && wd <= 5;
    if (workday && ((m >= 510 && m < 720) || (m >= 750 && m < 1020))) return { open: true, txt: m >= 990 || (m >= 690 && m < 720) ? 'Nu bereikbaar, ' + (m < 720 ? 'tot 12 u.' : 'tot 17 u.') : 'Nu bereikbaar' };
    if (workday && m >= 720 && m < 750) return { open: false, txt: 'Middagpauze, terug om 12.30 u.' };
    if (workday && m < 510) return { open: false, txt: 'Bereikbaar vanaf 8.30 u.' };
    const next = wd === 5 || wd === 6 ? 'maandag' : 'morgen';
    return { open: false, txt: `Nu gesloten, weer bereikbaar ${next} om 8.30 u.` };
  }

  const hpSteps = (arr) => `<ol class="hp-steps">${arr.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>`;
  const hpTip = (html, icon) => `<div class="hp-tip">${ico(icon || 'info')}<p>${html}</p></div>`;
  // a big button: { label, href | act, icon, sub, ext, data }
  const hpBtn = (o, second) => {
    const attrs = (o.href ? ` href="${esc(o.href)}"` : ` type="button" data-act="${o.act}"`) + (o.data ? Object.entries(o.data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('') : '');
    const tag = o.href ? 'a' : 'button';
    return `<${tag} class="${second ? 'hp-b2' : 'btn hp-b1'}"${attrs}>${o.icon ? ico(o.icon) : ''}<span>${esc(o.label)}</span></${tag}>`;
  };
  const hpBtns = (list) => `<div class="hp-btns">${list.map((o, i) => hpBtn(o, i > 0 || o.second)).join('')}</div>`;
  const hpCopy = (label, value, note) => `<div class="group plain hp-copy"><span class="main"><span class="s">${esc(label)}</span><span class="t">${esc(value)}</span>${note ? `<span class="n">${esc(note)}</span>` : ''}</span><button type="button" data-act="hpcopy" data-v="${esc(value)}">Kopieer</button></div>`;
  const hpLinks = (list) => `<div class="group">${list.map((o) => row({ href: o.href, iconHtml: `<span class="ic" style="--c:${o.c || '#8a96a3'}">${ico(o.i || 'link')}</span>`, title: o.t, sub: o.s, external: /^https?:|^tel:|^mailto:/.test(o.href) })).join('')}</div>`;
  const hpH = (t) => `<div class="gh">${esc(t)}</div>`;
  const hpP = (html) => `<p class="hp-p">${html}</p>`;

  // ctx: { rn, go: { studieplek, printen, groepen, alma, sport, attesten, toledoHelp } }
  function helpTopics(ctx) {
    const user = ctx.rn ? ctx.rn + '@kuleuven.be' : '';
    const userHtml = user ? `<b>${esc(user)}</b>` : 'je r-nummer met <b>@kuleuven.be</b> erachter (bv. r0123456@kuleuven.be)';
    const go = ctx.go || {};
    const contactRows = () => hpLinks([
      { href: 'tel:' + HP_ICTS.tel, i: 'phone', c: '#2fb36b', t: 'Bel het ICTS Servicepunt', s: HP_ICTS.telShow + ' · ma-vr 8.30-12 u. en 12.30-17 u.' },
      { href: HP_ICTS.wa, i: 'bubble', c: '#25a35a', t: 'Stuur een WhatsApp-bericht', s: 'Handig met een screenshot erbij' },
      { href: 'mailto:' + HP_ICTS.mail, i: 'mail', c: '#0a84ff', t: 'Mail ' + HP_ICTS.mail },
    ]);
    return [
      /* ---------------- Toledo Mobile */
      { id: 'app', sec: 'app', t: 'Zo werkt de app', s: 'Vandaag, Vakken, Agenda, Updates en Meer', i: 'grid', c: '#1f6f8b', kw: 'tabbladen start begin uitleg onderaan balk',
        body: () => hpP('Onderaan staan vijf knoppen. Zo vind je alles terug:')
          + hpLinks([
            { href: '#vandaag', i: 'house', c: '#1f6f8b', t: 'Vandaag', s: 'Je lessen van vandaag, deadlines die eraan komen en nieuwe updates' },
            { href: '#vakken', i: 'book', c: '#34aadc', t: 'Vakken', s: 'Al je vakken. Tik op de ster voor favorieten en zoek in al je vakken tegelijk' },
            { href: '#rooster', i: 'calendar', c: '#e8893a', t: 'Agenda', s: 'Lessen, studieplek-reservaties, deadlines en examens per dag' },
            { href: '#updates', i: 'bell', c: '#c2477a', t: 'Updates', s: 'Aankondigingen, nieuw materiaal en punten uit Toledo' },
            { href: '#meer', i: 'grid', c: '#5d6b73', t: 'Meer', s: 'Studieplek, Printen, Mail, Alma, Sport, Attesten en meer' },
          ])
          + hpTip('Trek een lijst naar beneden om ze te vernieuwen. Tik nog eens op de knop onderaan om terug naar boven te gaan.') },
      { id: 'studieplek', sec: 'app', t: 'Een studieplek reserveren', s: 'Een stoel in de bib, inchecken en uitchecken', i: 'desk', c: '#1f6f8b', kw: 'kurt bib bibliotheek stoel plaats reservatie reserveren inchecken uitchecken vind mijn stoel plattegrond agora',
        body: () => hpSteps([
          'Open <b>Meer</b> en tik op <b>Studieplek</b>.',
          'Kies een bibliotheek. Bovenaan zie je hoeveel plaatsen er vrij zijn.',
          'Tik op een groene stoel op de plattegrond, of gebruik <b>Lijst</b> om alle vrije stoelen te zien.',
          'Kies de dag en het uur (tot een week op voorhand) en reserveer.',
          'Je reservatie staat bovenaan in Studieplek en ook in je <b>Agenda</b>.',
        ]) + hpH('Ter plaatse')
          + hpSteps(['Tik bij je reservatie op <b>Vind mijn stoel</b>: je krijgt de route, de juiste zaal en je plaats op de plattegrond.', 'Zit je op je plaats? Tik op <b>Inchecken</b>.', 'Ga je weg? Tik op <b>Uitchecken</b>, zo komt de plaats weer vrij voor iemand anders.'])
          + hpTip('Zet een ster bij je favoriete bib of stoel. Dan zie je meteen of je vaste plek vrij is.', 'star')
          + hpBtns([{ label: 'Open Studieplek', href: go.studieplek, icon: 'desk' }]) },
      { id: 'groepsruimte', sec: 'app', t: 'Een groepswerkruimte boeken', s: 'Een lokaal voor je groep, met je groepsleden erbij', i: 'people', c: '#c2477a', kw: 'groep groepswerk groepsruimte lokaal boeken groepsleden r-nummer',
        body: () => hpSteps([
          'Open <b>Meer</b>, tik op <b>Studieplek</b> en kies een bibliotheek.',
          'Tik op <b>Groepswerkruimtes</b>. Kies bovenaan je beginuur en hoelang je het lokaal nodig hebt.',
          'Je ziet meteen welke lokalen dan vrij zijn. Tik op <b>Kies</b>.',
          'Voeg je groepsleden toe met hun r-nummer en bevestig.',
        ]) + hpTip('Snel: in <b>Groepswerken</b> tik je bij je groep op <b>Groepsruimte boeken</b>. Je groepsleden staan dan al klaar.', 'people')
          + hpBtns([{ label: 'Open Groepswerken', href: go.groepen, icon: 'people' }, { label: 'Open Studieplek', href: go.studieplek, icon: 'desk' }]) },
      { id: 'printen', sec: 'app', t: 'Printen vanaf je iPhone', s: 'Saldo, opladen en een bestand afdrukken', i: 'printer', c: '#e8893a', kw: 'print printen papercut saldo opladen pdf word afdrukken printer studentenkaart scannen',
        body: () => hpSteps([
          'Open <b>Meer</b> en tik op <b>Printen</b>. Je ziet meteen je saldo.',
          'Te weinig saldo? Tik op <b>Opladen</b>, kies een bedrag en betaal.',
          'Tik op <b>Afdrukken</b> en kies een PDF of Word-bestand van je iPhone.',
          'Ga naar eender welke KU Leuven-printer, scan je studentenkaart en druk af.',
        ]) + hpBtns([{ label: 'Open Printen', href: go.printen, icon: 'printer' }]) },
      { id: 'vakken', sec: 'app', t: 'Vakken, bestanden en opdrachten', s: 'Favorieten, zoeken, quizzen en weblectures', i: 'book', c: '#34aadc', kw: 'vak vakken cursus bestand slides zoeken ster favoriet quiz opdracht inleveren weblecture video kaltura',
        body: () => hpSteps([
          'Tik onderaan op <b>Vakken</b> en open een vak.',
          'Tik bovenaan op de <b>ster</b> om je favoriete vakken te kiezen. Die staan dan bovenaan, ook in Toledo zelf.',
          'Zoek je een bestand maar weet je niet in welk vak? Typ een woord in het zoekveld en tik op <b>Zoek in al je vakken</b>.',
          'Een quiz of opdracht opent in de app met de deadline, punten en of je al ingeleverd hebt. Met één knop start je ze in Blackboard.',
        ]) + hpTip('Staat er bij een vak dat het nog niet beschikbaar is? Dan heeft je docent het nog niet opengezet. Dat lost zich vanzelf op.')
          + hpBtns([{ label: 'Naar Vakken', href: '#vakken', icon: 'book' }]) },
      { id: 'agenda', sec: 'app', t: 'Agenda en examens', s: 'Lessen, lokalen, deadlines en je examenrooster', i: 'calendar', c: '#e8893a', kw: 'agenda rooster uurrooster lessen lokaal examen examens examenrooster deadline',
        body: () => hpSteps([
          'Tik onderaan op <b>Agenda</b>. De lijst springt meteen naar vandaag.',
          'Veeg opzij of tik op een dag in de week om verder te kijken.',
          'Tik op een les om naar het vak te gaan, en op het blauwe lokaal om de route naar de zaal te zien.',
          'Bovenaan kies je <b>Examens</b>: daar zie je je examens en hoeveel dagen je ertussen hebt.',
        ]) + hpTip('Je lessen en examens komen uit KU Loket. Staat er niets? Tik dan op de knop om je rooster te laden.')
          + hpBtns([{ label: 'Naar Agenda', href: '#rooster', icon: 'calendar' }]) },
      { id: 'punten', sec: 'app', t: 'Punten, studievoortgang en ISP', s: 'Je resultaten en je studieprogramma', i: 'trend', c: '#34aadc', kw: 'punten cijfers resultaten examenresultaten studievoortgang isp studieprogramma studiepunten credits kuloket',
        body: () => hpP('Onder <b>Meer</b> vind je <b>Studievoortgang en punten</b> en <b>Mijn ISP</b>. Die gegevens komen uit KU Loket en blijven op je eigen iPhone.')
          + hpSteps(['Open <b>Studievoortgang en punten</b> om je resultaten per vak en je studiepunten te zien.', 'Tik op een vak voor de details.', 'Staat er nog niets? Tik op <b>Laden uit KU Loket</b>. Soms vraagt KU Loket om even opnieuw aan te melden.'])
          + hpBtns([{ label: 'Studievoortgang en punten', href: '#studie', icon: 'trend' }, { label: 'Mijn ISP', href: '#isp', icon: 'idcard' }]) },
      { id: 'attesten', sec: 'app', t: 'Een attest aanvragen', s: 'Inschrijvingsbewijs, transcript en andere attesten', i: 'cert', c: '#8e5bd6', kw: 'attest attesten inschrijvingsbewijs inschrijvingsattest transcript bewijs kinderbijslag groeipakket',
        body: () => hpSteps(['Open <b>Meer</b> en tik op <b>Attesten</b>.', 'Kies het attest dat je nodig hebt en tik op aanvragen.', 'KU Loket mailt het attest naar je studentenmail. Dat kan tot een 5-tal minuten duren.'])
          + hpBtns([{ label: 'Open Attesten', href: go.attesten, icon: 'cert' }]) },
      { id: 'alma', sec: 'app', t: 'Alma en Sport', s: 'Het menu van vandaag en sessies van KU Leuven Sport', i: 'food', c: '#d9534f', kw: 'alma eten menu resto restaurant sport sportkaart sessie padel tennis fitness',
        body: () => hpP('<b>Alma</b> toont wat er vandaag op het menu staat, met prijzen en openingsuren. Geef je vaste Alma een ster, dan opent die meteen. Je kan filteren op veggie, vegan of allergenen.')
          + hpP('<b>Sport</b> toont de sessies van KU Leuven Sport per dag met de vrije plaatsen. Zet een ster bij je eigen sporten. Onder <b>Mijn</b> zie je je sportkaart en je inschrijvingen.')
          + hpBtns([{ label: 'Open Alma', href: go.alma, icon: 'food' }, { label: 'Open Sport', href: go.sport, icon: 'sport' }]) },
      { id: 'mailapp', sec: 'app', t: 'Mail openen vanuit de app', s: 'In de Outlook-app of in Safari', i: 'mail', c: '#0a84ff', kw: 'mail outlook safari ongelezen',
        body: () => hpP('Tik in <b>Meer</b> op <b>Mail</b>. Het getal op het icoon is het aantal ongelezen mails.')
          + hpP('Standaard opent je mail in de Outlook-app, daar blijf je aangemeld. Liever in Safari? Kies het in <b>Instellingen</b>, bij Mail openen in.')
          + hpBtns([{ label: 'Naar Instellingen', href: '#instellingen', icon: 'sliders' }, { label: 'Outlook-app downloaden', href: HP_APPSTORE.outlook, icon: 'mail' }]) },
      { id: 'update', sec: 'app', t: 'De app updaten', s: 'Een nieuwe versie installeren', i: 'refresh', c: '#2fb36b', kw: 'update updaten nieuwe versie userscripts installeren',
        body: () => hpP('Is er een nieuwe versie, dan zie je een melding en een rood bolletje bij <b>Instellingen</b>. Tik erop: de app toont je de stappen met plaatjes.')
          + hpSteps(['Tik links in de adresbalk van Safari op het pagina-icoon en kies <b>Userscripts</b>.', 'Tik bovenaan op het <b>wolkje</b>.', 'Tik op <b>Check Updates</b> en daarna naast Toledo Mobile op <b>Update</b>.', 'Sluit Userscripts en herlaad de pagina.'])
          + hpBtns([{ label: 'Naar Instellingen', href: '#instellingen', icon: 'sliders' }]) },
      { id: 'klassiek', sec: 'app', t: 'Iets niet gevonden in de app?', s: 'Even terug naar de gewone Toledo', i: 'swap', c: '#5d6b73', kw: 'klassiek klassieke toledo gewone website blackboard terug app uitzetten feedback fout probleem idee',
        body: () => hpP('Zoek je iets dat de app (nog) niet toont? Open dan de gewone website: in <b>Instellingen</b> tik je op <b>Klassieke Toledo</b>. Met de knop onderaan ga je altijd terug naar de app.')
          + hpP('Loopt er iets mis of heb je een idee? Laat het weten via <b>Feedback</b> onderaan in Meer. Je naam of r-nummer gaan niet mee.')
          + hpBtns([{ label: 'Feedback geven', href: '#feedback', icon: 'bubble' }, { label: 'Naar Instellingen', href: '#instellingen', icon: 'sliders' }]) },

      /* ---------------- KU Leuven IT */
      { id: 'wifi', sec: 'it', t: 'Wifi op de campus', s: 'campusroam en eduroam in één tik instellen', i: 'wifi', c: '#0a84ff', kw: 'wifi wi-fi internet eduroam campusroam netwerk verbinden geteduroam profiel draadloos kot residentie',
        body: () => hpP('In de bibliotheken, aula\'s en Alma\'s is er gratis wifi. <b>campusroam</b> is het eigen KU Leuven-netwerk en het snelste. <b>eduroam</b> werkt ook op andere universiteiten, wereldwijd. Je stelt het één keer in, daarna verbindt je iPhone vanzelf.')
          + (user ? hpCopy('Je gebruikersnaam voor wifi', user, 'Je wachtwoord is je gewone KU Leuven-wachtwoord.') : '')
          + hpBtns([{ label: 'Wifi instellen', act: 'hpwifi', icon: 'wifi' }])
          + hpH('Zo gaat het')
          + hpSteps([
            'Tik op <b>Wifi instellen</b> en kies <b>Sta toe</b>.',
            'Open de app <b>Instellingen</b>. Bovenaan staat <b>Profiel gedownload</b>: tik erop.',
            'Tik rechtsboven op <b>Installeer</b> en geef de code van je iPhone.',
            `Vul als gebruikersnaam ${userHtml} in, daarna je KU Leuven-wachtwoord.`,
            'Tik op <b>Gereed</b>. Je iPhone verbindt nu vanzelf met campusroam en eduroam.',
          ])
          + hpTip('Dit profiel komt rechtstreeks van eduroam en is gemaakt door de KU Leuven-associatie. Liever een app? Gebruik <a href="' + HP_APPSTORE.geteduroam + '">geteduroam</a> en kies KU Leuven.', 'lock')
          + hpH('Zelf instellen')
          + hpSteps([
            'Ga naar <b>Instellingen</b>, <b>Wifi</b> en tik op <b>campusroam</b> (of eduroam).',
            `Gebruikersnaam: ${userHtml}. Wachtwoord: je KU Leuven-wachtwoord.`,
            'Tik op <b>Verbind</b>.',
            'Je krijgt een certificaat te zien. Staat er <b>radius.kuleuven.be</b>? Tik dan op <b>Vertrouw</b>.',
          ])
          + hpH('Lukt het niet?')
          + `<div class="group plain hp-faq">${[
            ['Je gebruikersnaam eindigt op @kuleuven.be', 'Dus niet op @student.kuleuven.be, en zonder je naam. Laat een veld "anonieme identiteit" leeg.'],
            ['Je wachtwoord net veranderd?', 'Ga naar Instellingen, Wifi, tik op de (i) naast campusroam en kies Vergeet dit netwerk. Verbind daarna opnieuw met je nieuwe wachtwoord.'],
            ['Je ziet campusroam niet', 'Dan is er waarschijnlijk geen KU Leuven-wifi waar je nu bent. Kies campusroam-2.4 of eduroam-2.4 alleen als je het gewone netwerk niet ziet: die zijn trager.'],
            ['Op kot in een KU Leuven-residentie', 'In full wifi-residenties verbind je met eduroam, op dezelfde manier. Zonder wifi is er een netwerkpoort op je kamer: sluit daar een eigen router op aan.'],
          ].map(([q, a]) => `<details><summary>${esc(q)}${CHEV}</summary><p>${esc(a)}</p></details>`).join('')}</div>`
          + hpH('Meer')
          + hpLinks([
            { href: 'https://icts.kuleuven.be/apps/maps', i: 'pin', c: '#e8893a', t: 'Kaart met wifi op de campus' },
            { href: 'https://admin.kuleuven.be/icts/services/wifi', i: 'globe', c: '#8a96a3', t: 'Alle info over wifi bij ICTS' },
          ]) },
      { id: 'authenticator', sec: 'it', t: 'KU Leuven Authenticator', s: 'Aanmelden, nieuwe gsm of gsm kwijt', i: 'shield', c: '#1f6f8b', kw: 'authenticator mfa aanmelden inloggen login tweestaps gsm telefoon nieuw kwijt verloren gestolen pincode resetcode itsme eid',
        body: () => hpP('Bij het aanmelden bij KU Leuven bevestig je met de app <b>KU Leuven Authenticator</b>. Dat is verplicht voor alle studenten en beschermt je account, zoals een bank-app.')
          + hpBtns([{ label: 'KU Leuven Authenticator downloaden', href: HP_APPSTORE.auth, icon: 'shield' }, { label: 'Toestel registreren', href: 'https://account.kuleuven.be/multiFactorRegistration', icon: 'phone' }])
          + hpH('Nieuwe gsm')
          + hpSteps(['Installeer KU Leuven Authenticator op je nieuwe gsm.', 'Voeg je nieuwe gsm toe via <b>Mijn toestellen</b>, terwijl je oude gsm nog werkt.', 'Pas daarna wis je je oude gsm.'])
          + hpBtns([{ label: 'Mijn toestellen', href: 'https://account.kuleuven.be/mfa', icon: 'phone', second: true }])
          + hpTip('Je mag Authenticator op meer dan één eigen toestel zetten, bv. je gsm en je iPad. Zo heb je altijd een reserve.', 'star')
          + hpH('Gsm kwijt, gewist of app verwijderd')
          + hpP('Dan moet je je toestellen resetten. Dat kan op drie manieren:')
          + hpSteps([
            'Via een <b>ander toestel</b> waarop Authenticator nog werkt: verwijder daar je oude gsm bij Mijn toestellen.',
            'Met de <b>resetcode</b> die je kreeg toen je Authenticator registreerde.',
            'Met je <b>eID of itsme</b>, als je een Belgisch rijksregisternummer hebt.',
          ])
          + hpBtns([{ label: 'Toestellen resetten', href: 'https://account.kuleuven.be/mfareset', icon: 'refresh', second: true }])
          + hpTip('Pincode vergeten, maar Face ID werkt nog? Dan kan je je toestellen ook resetten via Mijn toestellen. Lukt niets? Bel het ICTS Servicepunt, zij controleren wie je bent en helpen je verder.')
          + hpLinks([{ href: 'https://admin.kuleuven.be/icts/services/mfa/faq', i: 'help', t: 'Vaak gestelde vragen over Authenticator' }]) },
      { id: 'wachtwoord', sec: 'it', t: 'Wachtwoord en account', s: 'Wachtwoord vergeten, je r-nummer en veilig blijven', i: 'lock', c: '#e8893a', kw: 'wachtwoord paswoord vergeten reset account r-nummer gebruikersnaam studentenkaart phishing veilig',
        body: () => (user ? hpCopy('Je r-nummer', ctx.rn, 'Staat ook op de voorkant van je studentenkaart en blijft je hele studie hetzelfde.') : hpP('Je gebruikersnaam is je <b>r-nummer</b>. Het staat op de voorkant van je studentenkaart en blijft je hele studie hetzelfde.'))
          + hpH('Wachtwoord vergeten')
          + hpP('Via Accountbeheer van KU Leuven kies je een nieuw wachtwoord.')
          + hpBtns([{ label: 'Nieuw wachtwoord kiezen', href: 'https://account.kuleuven.be/requestActivationCode', icon: 'lock' }])
          + hpTip('Na een nieuw wachtwoord: ook je wifi en mail-apps vragen het nieuwe. Bij wifi: Instellingen, Wifi, (i) naast campusroam, Vergeet dit netwerk, en opnieuw verbinden.', 'wifi')
          + hpH('Veilig blijven')
          + hpP('KU Leuven vraagt nooit je wachtwoord via mail, sms of telefoon. Twijfel je over een mail? Klik niet op de link, maar ga zelf naar de website.')
          + hpLinks([
            { href: 'https://admin.kuleuven.be/icts/e-mune/wachtwoorden', i: 'lock', t: 'Tips voor een goed wachtwoord' },
            { href: 'https://www.kuleuven.be/e-mune', i: 'shield', t: 'e-mune: veilig online' },
          ]) },
      { id: 'mail', sec: 'it', t: 'Je KU Leuven-mail', s: 'Op je iPhone, mailbox vol, grote bestanden', i: 'mail', c: '#0a84ff', kw: 'mail email e-mail outlook mailbox vol opslag bijlage groot adres studentenmail',
        body: () => hpP('Je adres is <b>voornaam.naam@student.kuleuven.be</b>. Alle officiële berichten van KU Leuven komen daar binnen, dus kijk er geregeld in.')
          + hpP('Op je iPhone werkt de <b>Outlook-app</b> het best. De ingebouwde Mail-app van je iPhone mag ook.')
          + hpBtns([{ label: 'Outlook-app downloaden', href: HP_APPSTORE.outlook, icon: 'mail' }, { label: 'Mail openen in Safari', href: 'https://outlook.com/owa/kuleuven.be', icon: 'globe' }])
          + hpH('Goed om te weten')
          + `<div class="group plain hp-faq">${[
            ['Hoe groot is mijn mailbox?', 'Ongeveer 2,9 GB. Ben je bijna vol, dan krijg je een waarschuwing. Is hij vol, dan kan je geen mail meer sturen of ontvangen.'],
            ['Een groot bestand versturen', 'Een mail met bijlagen mag samen 25 MB zijn. Iets groters? Deel het via OneDrive.'],
            ['Na je studie', 'Je mailbox wordt ongeveer half oktober na je laatste academiejaar verwijderd. Bewaar daarvoor wat je wil houden.'],
          ].map(([q, a]) => `<details><summary>${esc(q)}${CHEV}</summary><p>${esc(a)}</p></details>`).join('')}</div>`
          + hpLinks([{ href: 'https://admin.kuleuven.be/icts/services/email', i: 'globe', t: 'Mail instellen op andere toestellen' }]) },
      { id: 'office', sec: 'it', t: 'Gratis Office en OneDrive', s: 'Word, Excel, PowerPoint en 50 GB opslag', i: 'cloud', c: '#2f6fde', kw: 'office microsoft 365 word excel powerpoint onedrive opslag cloud software gratis licentie teams',
        body: () => hpP('Als student krijg je <b>Microsoft 365</b> gratis: Word, Excel, PowerPoint en meer, op je laptop, op het web en op je gsm. Je meldt je aan met je KU Leuven-account.')
          + hpP('Daarbij krijg je <b>50 GB</b> opslag in OneDrive. Handig om je bestanden overal bij te hebben en samen aan een document te werken.')
          + hpBtns([{ label: 'Office op het web', href: 'https://office.kuleuven.be', icon: 'doc' }, { label: 'OneDrive openen', href: 'https://onedrive.kuleuven.be', icon: 'cloud' }])
          + hpTip('Op je eigen laptop meld je je bij Windows niet aan met je KU Leuven-account maar met een persoonlijk Microsoft-account. Daarna activeer je Office en OneDrive wel met je KU Leuven-account.', 'info')
          + hpLinks([
            { href: 'https://admin.kuleuven.be/icts/services/microsoft365', i: 'globe', t: 'Office installeren op je laptop' },
            { href: 'https://admin.kuleuven.be/icts/services/software', i: 'globe', t: 'Andere software met korting' },
          ]) },
      { id: 'pc', sec: 'it', t: 'Laptop stuk of geen pc?', s: 'Pc-klassen, een laptop huren en het pc-lab', i: 'swap', c: '#6e7f95', kw: 'laptop pc computer stuk kapot huren verhuur pc-klas pc-lab reparatie poster plotter',
        body: () => hpP('Zonder computer kan je terecht in de <b>pc-klassen</b> van ICTS en in de bibliotheken. Je kan er ook printen, scannen en posters laten afdrukken.')
          + hpLinks([
            { href: 'https://icts.kuleuven.be/sc/pc-lab', i: 'warn', c: '#e5484d', t: 'Pc stuk? Naar het pc-lab' },
            { href: 'https://icts.kuleuven.be/sc/pc-verhuur_studenten', i: 'swap', c: '#6e7f95', t: 'Een laptop huren' },
            { href: 'https://admin.kuleuven.be/icts/services/pcklas', i: 'pin', c: '#e8893a', t: 'Pc-klassen en openingsuren' },
            { href: 'https://icts.kuleuven.be/sc/plotter', i: 'printer', c: '#e8893a', t: 'Posters afdrukken op groot formaat' },
            { href: 'https://admin.kuleuven.be/icts/klantencentrum/laptop-tips', i: 'info', t: 'Tips om een laptop te kopen' },
          ]) },
      { id: 'toledo', sec: 'it', t: 'Hulp bij Toledo en KU Loket', s: 'De handleidingen van KU Leuven zelf', i: 'help', c: '#8a96a3', kw: 'toledo blackboard kuloket ku loket handleiding faq vragen',
        body: () => hpLinks([
          { href: go.toledoHelp, i: 'help', t: 'Hulp bij Toledo (studenten Leuven)' },
          { href: 'https://admin.kuleuven.be/icts/servicepunt/faq/toledo', i: 'help', t: 'Vaak gestelde vragen over Toledo' },
          { href: 'https://admin.kuleuven.be/icts/servicepunt/faq/kuloket', i: 'help', t: 'Vaak gestelde vragen over KU Loket' },
          { href: 'https://admin.kuleuven.be/icts/servicepunt/faq', i: 'globe', t: 'Alle vragen aan ICTS' },
        ]) },
      { id: 'contact', sec: 'it', t: 'ICTS Servicepunt contacteren', s: 'Bellen, WhatsApp of mailen', i: 'phone', c: '#2fb36b', kw: 'contact helpdesk servicedesk servicepunt icts bellen telefoon whatsapp mail hulp',
        body: () => { const o = ictsOpen(); return hpP('Het ICTS Servicepunt helpt je met alle IT-problemen: je account, Authenticator, wifi, mail en je laptop.')
          + `<p class="hp-open${o.open ? ' on' : ''}"><i></i>${esc(o.txt)}</p>`
          + contactRows()
          + hpTip('Studeer je aan een hogeschool van de associatie (Vives, LUCA, Thomas More, UCLL, Odisee)? Kijk dan op <a href="https://support.associatie.kuleuven.be/">support.associatie.kuleuven.be</a>.')
          + hpLinks([{ href: HP_ICTS.web, i: 'globe', t: 'Website van het ICTS Servicepunt' }]); } },
    ];
  }
