# For the Chrome Web Store

Nothing here has been submitted. `node build.mjs --store` makes the package in `dist-store/`; zip what is in that folder.
Differences from the version on GitHub: Chrome updates it, no fixed key (so another extension id: settings and transcripts of
the other version do not come along), and no download button for recordings of the video service (Kaltura). A recording that a teacher put on Toledo as a
file can be downloaded, as on Toledo itself.

**Not tested yet:** an update by Chrome itself (`onUpdateAvailable` in `src/ext/up.js`), which only happens with a package from the store.

**Not decided yet:** the icon and the mark in the top left are the logo of Toledo. The store forbids the use of someone else's
mark without permission, so a drawing of our own is safer there.

## Listing (Dutch, category Education, visibility Unlisted)

**Name:** Toledo Desktop (niet officieel)

**Description:**
Toledo Desktop toont Toledo in een rustige vorm die voor de computer gemaakt is.

- Start: je lessen van vandaag en morgen, wat nieuw is en wat je nog moet doen
- Vakken: alles van een vak op één pagina, met je volgende les en je examen ernaast
- Weblectures: een eigen speler, en op je eigen computer laten uitschrijven
- Agenda: lessen, examens en deadlines samen
- ISP, examens, studievoortgang en KU Loket, met uitleg in gewone taal
- Studieplek, Alma, Sport en Printen

Wil je even de gewone Toledo zien? Klik op het icoon van de extensie en zet ze uit.

Je hebt een account van KU Leuven nodig. Deze extensie is niet officieel: ze is niet gemaakt of goedgekeurd door KU Leuven. Ze stuurt geen gegevens naar de maker.

**Privacy policy:** https://github.com/vj4542662/toledo-mobile/blob/beta/chrome/store/PRIVACY.md

**Pictures:** `1-vandaag.jpg` to `5-isp.jpg`, 1280 x 800, invented data.

## Questions about privacy (English)

**Single purpose:** Shows KU Leuven's learning platform Toledo, and the student services it links to, in an interface made for desktop computers.

| Permission | Why |
|---|---|
| storage, unlimitedStorage | Settings, the pages last seen, and transcripts of lectures stay on the computer. A transcript model of about 300 MB is kept there too. |
| scripting | Shows our interface on Toledo's own pages, and stops doing so when the user switches the extension off. |
| downloads | Saves course files that the user asks for. |
| offscreen | Runs speech recognition for a lecture in the background, on the user's own computer. |
| alarms | Chooses a quiet moment to start a new version. |
| cookies | Removes leftover sign-in cookies of KU Loket only, which otherwise make that site answer "400 Bad Request". No cookie is read out or sent. |
| declarativeNetRequestWithHostAccess | Sets the Origin header on the extension's own requests to these sites, which refuse their own forms otherwise. |
| Host permissions | Toledo, Blackboard, KU Loket, course descriptions, enrolment, notices, search, lecture videos, study places, printing, restaurants and sports: each is a screen in the extension. |

**Remote code:** none. All scripts and WebAssembly are in the package. The speech model that is fetched from huggingface.co is data (weights), checked by size and SHA-256.

**Data that is handled:** personally identifiable information, personal communications, website content, authentication information (the existing session, never the password). Nothing is sold, used for anything else, or sent to the developer.

## What only the owner can do

1. Make the developer account, turn on 2-step verification, pay the one-time fee and accept the terms.
2. Say whether the account belongs to a trader (EU rule), and give a contact address.
3. Upload the zip and the texts, and press Submit.
