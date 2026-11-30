/**
 * Toledo Mobile feedback: ontvangt de feedback uit de app.
 * - Bewaart elke melding als rij in de Google Sheet "Toledo Mobile feedback"
 * - Bewaart screenshots in de Drive-map "Toledo Mobile feedback"
 * - Stuurt je een mail met de tekst en de screenshots als bijlage
 * Sheet en map worden automatisch gemaakt bij de eerste melding.
 */
const NAAM = 'Toledo Mobile feedback';
const MAX_FOTO = 6 * 1024 * 1024; // per screenshot

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.k !== 'tm4fb') return uit({ ok: false });
    const tekst = String(d.tekst || '').slice(0, 5000);
    if (!tekst.trim() && !(d.fotos || []).length) return uit({ ok: false });
    const props = PropertiesService.getScriptProperties();

    let map;
    try { map = DriveApp.getFolderById(props.getProperty('map')); } catch (_) {
      map = DriveApp.createFolder(NAAM); props.setProperty('map', map.getId());
    }
    let ss;
    try { ss = SpreadsheetApp.openById(props.getProperty('sheet')); } catch (_) {
      ss = SpreadsheetApp.create(NAAM); props.setProperty('sheet', ss.getId());
      DriveApp.getFileById(ss.getId()).moveTo(map);
      ss.getSheets()[0].appendRow(['Tijd', 'Soort', 'Bericht', 'Mail voor antwoord', 'Versie', 'Scherm', 'Toestel', 'Screenshots']);
      ss.getSheets()[0].setFrozenRows(1);
    }

    const stamp = Utilities.formatDate(new Date(), 'Europe/Brussels', 'yyyy-MM-dd HH.mm');
    const blobs = [], links = [];
    (d.fotos || []).slice(0, 3).forEach((f, i) => {
      const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(f || '');
      if (!m) return;
      const bytes = Utilities.base64Decode(m[2]);
      if (bytes.length > MAX_FOTO) return;
      const blob = Utilities.newBlob(bytes, m[1], stamp + ' screenshot ' + (i + 1) + (m[1] === 'image/png' ? '.png' : '.jpg'));
      links.push(map.createFile(blob).getUrl());
      blobs.push(blob);
    });

    const soort = String(d.soort || 'Feedback').slice(0, 40);
    const mail = String(d.mail || '').slice(0, 120);
    const rij = [new Date(), soort, tekst, mail, String(d.versie || '').slice(0, 30), String(d.scherm || '').slice(0, 60), String(d.toestel || '').slice(0, 300), links.join('\n')];
    ss.getSheets()[0].appendRow(rij);

    const body = soort + '\n\n' + tekst + '\n\n' + (mail ? 'Antwoord naar: ' + mail + '\n' : '') + 'Versie: ' + rij[4] + '\nScherm: ' + rij[5] + '\nToestel: ' + rij[6] + '\n\nAlle meldingen: ' + ss.getUrl();
    const opts = { attachments: blobs, name: 'Toledo Mobile' };
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) opts.replyTo = mail;
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Toledo Mobile: ' + soort + ' - ' + tekst.slice(0, 60).replace(/\s+/g, ' '), body, opts);
    return uit({ ok: true });
  } catch (err) {
    return uit({ ok: false, fout: String(err) });
  }
}

function doGet() { return uit({ ok: true, wat: 'Toledo Mobile feedback werkt' }); }

function uit(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Eenmalig uitvoeren in de editor (▶ Uitvoeren) zodat Google om toestemming vraagt. */
function toestemming() { DriveApp.getRootFolder(); SpreadsheetApp.getActive; MailApp.getRemainingDailyQuota(); }
