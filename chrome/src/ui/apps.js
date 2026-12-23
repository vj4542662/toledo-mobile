/* Every service around Toledo, for the launcher, the search and the KU Loket page. */
import * as I from './icons.js';

const LK = (n) => `/loket/zr_${n}`;
/** id, name, icon, colour, where it goes (a page of ours, or a link by its name in Toledo's own menu) */
export const APPS = [
  { id: 'mail', n: 'Mail', i: I.Mail, c: '#2f7fd1', url: 'https://outlook.office.com/mail/', badge: 'mail' },
  { id: 'isp', n: 'Mijn ISP', i: I.IdCard, c: '#12998f', p: '/isp' },
  { id: 'examens', n: 'Examens', i: I.GraduationCap, c: '#7a5cc4', p: '/examens' },
  { id: 'studie', n: 'Studievoortgang', i: I.TrendingUp, c: '#3397c4', p: '/studie' },
  { id: 'kurt', n: 'Studieplek', i: I.Armchair, c: '#1f6f8b', p: '/studieplek' },
  { id: 'limo', n: 'Limo', i: I.Library, c: '#66788e', link: 'LIMO', url: 'https://limo.libis.be/index.html' },
  { id: 'print', n: 'Printen', i: I.Printer, c: '#dd8136', p: '/printen' },
  { id: 'loket', n: 'KU Loket', i: I.LayoutGrid, c: '#1d4f73', p: '/loket' },
  { id: 'groepen', n: 'Groepswerken', i: I.Users, c: '#bd4a7a', p: '/groepen' },
  { id: 'attesten', n: 'Attesten', i: I.BadgeCheck, c: '#8659cc', p: LK('0202') },
  { id: 'onedrive', n: 'OneDrive', i: I.FolderOpen, c: '#2a6fbb', link: 'KUL-ONEDRIVE', url: 'https://onedrive.kuleuven.be/' },
  { id: 'office', n: 'Office 365', i: I.Sheet, c: '#c2513b', link: 'KUL-MS-OFFICE-365', url: 'https://office.com/' },
  { id: 'media', n: 'Mijn media', i: I.Video, c: '#2b8f86', link: 'KALTURA-MYMEDIA' },
  { id: 'ans', n: 'Ans', i: I.FileCheck, c: '#4469c2', link: 'ANS-STUDENT', url: 'https://toledo.kuleuven.be/ans-examen' },
  { id: 'advalvas', n: 'Ad Valvas', i: I.Newspaper, c: '#6d7f56', p: '/updates/advalvas' },
  { id: 'lokalen', n: 'Lokalen', i: I.DoorOpen, c: '#a8743c', p: LK('1015') },
  { id: 'inhoud', n: 'Content Collection', i: I.Folder, c: '#607d8b', link: 'MY-CONTENT-ULTRA' },
  { id: 'portfolio', n: "Portfolio's", i: I.NotebookPen, c: '#9a6b4f', link: 'PORTFOLIO-ULTRA' },
  { id: 'tracker', n: 'StudyTracker', i: I.Timer, c: '#4b8f5a', p: LK('0184') },
  { id: 'alma', n: 'Alma', i: I.Utensils, c: '#cc524c', url: 'https://www.alma.be/nl/restaurants' },
  { id: 'sport', n: 'Sport', i: I.Dumbbell, c: '#2f9f63', url: 'https://usc.kuleuven.cloud/' },
];
export const FAVS = ['mail', 'isp', 'examens', 'kurt', 'limo', 'print', 'loket', 'studie', 'groepen'];
export const appById = (id) => APPS.find((a) => a.id === id);

/** all KU Loket screens for students, in KU Loket's own grouping, with what you do there in plain words */
export const LOKET = [
  { g: 'Je studie', items: [
    { id: '0442', n: 'ISP', d: 'Je vakken van dit jaar kiezen, je uurrooster vervolledigen en indienen', i: I.IdCard, own: '/isp' },
    { id: '0363', n: 'Examenrooster (IER)', d: 'Je examens bekijken, een moment kiezen en je examenkaart', i: I.GraduationCap, own: '/examens' },
    { id: '1017', n: 'Studievoortgang', d: 'Je resultaten, studiepunten en leerkrediet', i: I.TrendingUp, own: '/studie' },
    { id: '1027', n: 'Overzicht inschrijvingen', d: 'De opleidingen waarvoor je ingeschreven bent', i: I.ScrollText },
    { id: '0332', n: 'Vrijstellingen', d: 'Een vrijstelling aanvragen en opvolgen', i: I.FileCheck2 },
    { id: '0292', n: 'Bachelor- of masterproef', d: 'Je eindwerk opladen', i: I.Upload },
  ] },
  { g: 'Inschrijven en aanvragen', items: [
    { id: '1009', n: 'Herinschrijving', d: 'Je opnieuw inschrijven voor een academiejaar', i: I.RefreshCw },
    { id: '0122', n: 'Studeren in het buitenland', d: 'Een studieperiode in het buitenland aanvragen', i: I.Plane, web: 'https://webwsp.aps.kuleuven.be/sap/bc/webdynpro/sap/zc_adum_student?sap-language=NL' },
    { id: '1001', n: 'Studiefinanciering Stuvo', d: 'Financiële steun aanvragen bij Stuvo', i: I.HandHeart },
    { id: '0187', n: 'Statuten en faciliteiten', d: 'Een statuut of faciliteiten aanvragen', i: I.Accessibility },
    { id: '0358', n: 'Faciliteiten inzetten', d: 'Je goedgekeurde faciliteiten gebruiken', i: I.SlidersHorizontal },
    { id: '1010', n: 'MOBIB', d: 'Je MOBIB-kaart', i: I.Bus },
  ] },
  { g: 'Je gegevens', items: [
    { id: '1013', n: 'Persoons- en contactgegevens', d: 'Je adres, telefoon en contactpersonen', i: I.CircleUser },
    { id: '1006', n: 'Financiële gegevens', d: 'Je rekeningnummer en wat je nog moet betalen', i: I.Wallet },
    { id: '0202', n: 'Attesten', d: 'Een attest aanvragen', i: I.BadgeCheck },
    { id: '1012', n: 'Privacy', d: 'Wat KU Leuven met je gegevens mag doen', i: I.ShieldCheck },
  ] },
  { g: 'Agenda en lokalen', items: [
    { id: '0367', n: 'Uurrooster (kalender)', d: 'Je lessen per dag, week of maand', i: I.CalendarDays, own: '/agenda' },
    { id: '0216', n: 'Uurrooster (lijst)', d: 'Dezelfde lessen onder elkaar', i: I.List },
    { id: '1014', n: 'Agenda koppelen', d: 'Je uurrooster in je eigen agenda (iCal)', i: I.CalendarPlus },
    { id: '1015', n: 'Lokalen en bezetting', d: 'Een lokaal zoeken en zien of het vrij is', i: I.DoorOpen },
  ] },
  { g: 'Hulp en veiligheid', items: [
    { id: '1004', n: 'KU Leuven Service Desk', d: 'Een vraag of probleem melden', i: I.Headset, web: 'https://kuleuven.be/itsm' },
    { id: '1003', n: 'ICT-ondersteuning', d: 'Waar je terechtkunt per instelling', i: I.Wrench, web: 'https://associatie.kuleuven.be/support' },
    { id: '1005', n: 'Technisch defect melden', d: 'Iets stuk in een gebouw? Meld het hier', i: I.TriangleAlert },
    { id: '0424', n: 'Mijn meldingen', d: 'De defecten die je gemeld hebt. KU Leuven vraagt daar een aparte aanmelding', i: I.ListChecks, web: 'https://webwsp.aps.kuleuven.be/sap/bc/ui2/flp?sap-language=NL#zr_0424-display' },
    { id: '0275', n: 'Medisch onderzoek', d: 'Je attest van het medisch onderzoek', i: I.Stethoscope },
    { id: '0097', n: 'Gevaarlijke stoffen', d: 'Etiketten en veiligheidsinfo', i: I.FlaskConical },
    { id: '1002', n: 'Handleiding KU Loket', d: 'Uitleg bij KU Loket', i: I.BookOpen, web: 'https://icts.kuleuven.be/docs/at/s/het-vernieuwde-ku-loket' },
  ] },
  { g: 'Bevraging', items: [
    { id: '0171', n: 'Studentenbevraging onderwijs', d: 'Je mening geven over je vakken', i: I.MessageCircle },
    { id: '0184', n: 'StudyTracker', d: 'Bijhouden hoeveel tijd je aan een vak besteedt', i: I.Timer },
  ] },
];
/** where a screen of KU Loket opens: here, or in a tab of its own when KU Loket itself sends you to another site (looked up in its own list on 23/12/2026) */
export const loketTo = (x, H) => (x.web ? { href: x.web, target: '_blank', rel: 'noopener' } : { href: H(x.own || `/loket/zr_${x.id}`) });
export const loketById = (zr) => LOKET.flatMap((g) => g.items).find((x) => 'zr_' + x.id === zr);
