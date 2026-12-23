# KU Loket: what is behind its screens

Read only, in KU Loket itself and in the code of its screens, on 23/12/2026. The list of screens is `LOKET` in `src/ui/apps.js`. A screen
is a service under `/sap/opu/odata/sap/<service>/`; `$metadata` there says which sets and fields it has. What we may ask and change per
service is `SAP` in `src/net.js`. That list is part of the core: it already holds every service below, so a new screen needs no new core.

**Nothing below was ever sent to the real KU Loket when it changes something.** The changes are known from the code of its screens and are
tested against `test/mock/loket.mjs` (ISP and exams) and `src/data/pretend-loket.js` (the rest). That last one holds raw answers in the shapes of
the real ones and also feeds the demo, so a new screen runs its real code there: add its service to `GET`, `MERGE` or `POST`.

| Screen | Service | Ours |
| --- | --- | --- |
| 0442 ISP | ZC_ISP_ST_OPO_SRV | yes |
| 0363 exam timetable | ZC_IER_SRV | yes |
| 1027 enrolments | ZC_MI_LOOPBAAN_SRV | yes |
| 1009 re-enrolment | ZC_HERINSCHRIJVING_SRV, ZC_MI_ADRES_SRV, ZC_INSCH_STUDENT_SRV | yes, only ever seen closed; looking for another study and the messages open KU Loket |
| 0332 exemptions | ZC_ST_VRIJ_AANVRAAG_SRV | yes |
| 0292 thesis upload | ZA_ALG_PERS_SRCH_SRV, ZC_CI_UPLOAD_SRV | yes |
| 1001 Stuvo | ZF_STUDIEFINANCIERING_SRV | yes |
| 0187 statutes | ZC_STATUUT_SRV | yes |
| 0358 using facilities | ZC_FAC_INZ_SRV | yes |
| 1010 MOBIB | ZC_MOBIB_SRV | yes |
| 1013 personal data | ZC_MI_ADRES_SRV, ZA_ADDRESS_SRV | yes |
| 1006 finances | ZC_MY_FIN_SRV | yes |
| 1012 privacy | ZC_INSCH_STUDENT_SRV | yes |
| 0216 timetable as a list | ZC_EP_SCHEDULE_SRV | yes, the list of our agenda; its pdf not yet |
| 1014 calendar link | ZC_EP_ICAL_SRV | yes |
| 1015 rooms | ZL_RE_LOK_BEZ_SRV | yes, looking for a room; not asking for one, which is another screen KU Loket does not give to students |
| 1005 report a defect | ZL_PM_MELDING_SRV | yes |
| 0275 medical certificate | ZL_VGM_STUDENT_SRV | yes |
| 0097 dangerous substances | ZL_BIG_ETIKET_SI_SRV | yes, the labels are made and printed by us |
| 0171 student survey | ZC_EO_STUDEVAL_SRV | yes, never seen with a questionnaire in it |
| 0184 StudyTracker | ZC_TIJDSCHRIJVEN_SRV | yes |

## How a change is sent (`put` and `batch` in `src/data/loket.js`)

- `HEAD <service>/` with `X-CSRF-Token: Fetch` gives a key; every change carries it.
- One change: a POST that says in `X-HTTP-Method` which kind it is (MERGE changes the fields you give, DELETE removes).
- Several at once: a POST to `$batch` with one changeset. The answer is 202 even when it is refused: the real answer stands inside, a code in
  `error.message.value` and details in `error.innererror.errordetails[]` (`severity`, `target` split on "|"). `net.js` reads such a body
  and only lets series and courses of the ISP through.
- Remarks on what you chose come in headers of a read answer: `validation_messages`, `validation_messages_submit`, `sequentiality_header`
  (url-encoded, parts split by "|"). They arrive as `said` when you ask with `as: 'all'`.
- A GET can change something too: `SubmitISP`, `verwijderAanvraag`, `versturenMail`, `AnnuleerFaciliteitInzetAanvraag`,
  `RegistreerMobibnummer`, `CreateZip`. They have a line of their own in `net.js`, count as a change and are never asked twice.

## Lesson series (step 2 of the ISP, `views/series.jsx`)

- `RegistrationSet?$filter=page eq 'reekskeuze'&$expand=toRkModules/toRkModuleComponents/toRkEventCollections/toRkEvents`: courses
  (`moduleDescription` is cut off at 40 characters, `selectionCompleted`), parts, choices and series.
  `isObligated` X = exactly one, and needed before you hand in. Empty = free to choose, may be none or several. `isExempt` DVR/DOO = exempt.
  `isEditable` X = you may change it. `isSelected` X = chosen.
- Hours: `rkMomentSet?$filter=referenceDate eq 'yyyymm01' and academicYear eq 'yyyy'` with the header
  `rkevents: [{"programmeId":"…","events":["…"]}]`; without it: "RFC Error: This line is not contained in the table". An answer covers
  about that month with one or two weeks around it. `startDate` and `endDate` are the hour on the clock, written as if it were UTC.
- Keeping: PUT of the whole `rkEventSet(eventId='…',moduleId='…')` with `isSelected` X or empty, one per changed series, in one changeset.

## Choosing courses (step 1, `views/pick.jsx`, `data/isp.js`)

- `RegistrationSet?$filter=page eq 'boekOpo'`: one per ISP. You may change when (`status` NI, or `IsSubmitable` X and `status` GG) and
  `deadlineText` open and `ispNotAvailable` is not X. `phases` > 1 = KU Loket shows a filter per stage. `hasOA` only decides where its box for
  a free course stands.
- `IndividualStudyProgrammeSet?$filter=programmeId eq … and academicYear eq …` is the tree: `otype` SP/CG/SM/SH (the row SP holds your
  specialisations in `description`, SH is a part of a course and has no study points of its own), `nodeId`, `parentNodeId`, `hierarchyLevel`,
  `startPhase`/`endPhase`, `offerPeriod` 001 year/002 first/003 second/000 none, `opoObligated`, `description` = the rule of a group (html).
  The same course often stands in more than one group. Special groups by title: TOEV, UITW, VPK, CREDITS.
- `bookingStatus`: only bookable and booked can be changed. booked_disabled, booked_disabled_7u (another institution) and booked_for_you are in
  your ISP too. The rest: `ST` in `data/isp.js`.
- Ticking a course: PUT of the node with `bookingStatus` booked or bookable, all changes in one changeset. Only the row you click goes along; the
  other rows of the same course follow by themselves.
- Adding a course freely: GET `ModuleSet(ects='…',organisationId='…',academicYear='…',programmeId='…')`, refused with a code ECTS_… in
  `errordetails[0].message`. Then POST a node, see `saveCourses`. `parentNodeId` is the group TOEV, or a new number when there is none yet.
- KU Loket may keep your courses and have remarks, or refuse everything. So after every save we read the tree again and compare.
- Remarks: header `validation_messages`, parts "<number> <code> … ECTS:<course> … <W, E or I>)". An E stops you from handing in. What each code
  means in plain Dutch: `data/ispwords.js`.

## Handing in (step 4, `views/handin.jsx`)

- `RegistrationSet(page='indienen',…)/toOposBooked`. That answer carries `validation_messages_submit` (an E stops you) and
  `sequentiality_header`: two parts, X in the first = sequentiality, X in the second = progress requirements. Boxes to tick, in KU Leuven's own
  words: always the first of `SAY`; when `isDecreet` X the one about leaving the full first stage; when one of the two X's is there the one about
  sequentiality. Only the ISP with `ispPrio` 0 or 1 can go in, the others after it.
- `SubmitISP` (GET): academicYear, programmeId, studentId, sequentiality, progressReq (the two X's). It cannot be undone: only after an
  explicit last yes of the student, never asked twice, and never in a test on the real site. Afterwards we read the status again.

## Asking about your ISP (`views/isptalk.jsx`)

- `RegistrationSet(page='comm',…)/toCommunication`: `emails`, `url`, `showRemarks` X = there is a list of remarks.
- `ComRemarkSet?$filter=programmeId eq '…'`: `author` (a full name), `timestamp` (the hour on the clock, as if it were UTC), `text`.
  A new one: POST `{author: '', timestamp, text, programmeId, academicYear}`.

## Exam moments (`views/moments.jsx`)

- `EvaluationSet`: `evaluationStatus` 01 to choose, 02 something to do, 03 nothing booked, 04 chosen or given, 05 over, 06 signed out.
  `updateFrom`/`updateUntil` = choosing, `deregisterFrom`/`deregisterUntil` = signing out. `periodId` 007 = second chance.
- The moments: `ExamSet?$filter=evaluationId eq '…' and academicYear eq '…'`, `chosen` = the one you have. Empty when there is no choice.
- Choosing: MERGE `EvaluationSet(evaluationId,academicYear,periodId,offerNo)` of the **new** moment with `{offerNo}`. Signing out: the same key
  of your moment with `{deregistered: true}`; it costs the exam chance for good.
- The exam card is a pdf that KU Loket makes in its own screen, so that button opens KU Loket.

## Your own data (`data/mine.js`, `views/mine.jsx`, `money.jsx`, `details.jsx`; windows and fields in `ui/form.jsx`)

- 1027: `AcademicYearSet?$expand=toProgramSet/toOptionSet`, `TekstSet` (INTRO). Only the years KU Loket calls current or future.
- 1012: per row of `InstitutionSet`: `BlockSet` (acjaar, instelling, applicationCode '0', toepassing 'STU') says which questions are asked: blok
  062 with subblok 621 … 629, see `ASK`. `LongTextSet` (rubriek PRIVACY) holds the texts; one that starts with "Privacy vraag" is only a
  placeholder. `PrivacySet(username='0',institution,toepassing)`: X yes, - no, empty = not answered. KU Loket saves only when every question
  it asks has an answer, and wants the whole thing back.
- 1014: `StudentSet` → `Schedulelink`. A MERGE of `StudentSet('<Studentid>')` with only `{Studentid}` makes a new link; it may take a while.
- 1006: `StudentSet('0')?$expand=toSaldo/toJaarSaldo,toSaldo/toVerrichtingen`, one saldo per institution. More than 0 = to pay, less = you get it
  back. `Wanbetalerstatus` 01 reminder, 02 last reminder, 03 blocked, 04 blocked from a date. A year:
  `JaarSaldoSet(InstellingId,StudentId,Academiejaar)?$expand=toKostengroepen/toKosten,toModules,toProgrammas,toDerdeBetalerRegs`; `UitstelTot` is the
  day a cost has to be paid by, `toKosten` is empty when nothing is open. Changing: MERGE `StudentSet('<Id>')` with ReknrIns (study fee paid
  back), ReknrOnk (expenses, only when `ToonReknrOnk`), EmailadresRekopvolger, RelatieRekopvolger.
  Someone else pays (derde betaler, only when `DerdeBetalerTypes`): `RegistreerDerdeBetaler`, a form with an invoice address. Ours links to KU Loket.
- 1013: `PersonalInfoSet(toepassing='STU',instelling)`, `CorrEmailAddressSet`, `BlockSet` (blok 004/001 call name, 004/002 private mail, 005 home,
  006 where you stay, 007 emergency, 009 work, 010 abroad, 014 photo), `LongTextSet` by `longTextId`. `corrAddress` A001 home, A002 where you stay,
  A003 work, A004 abroad. The home address can't be changed here. Saving: MERGE of the whole object plus toepassing and instelling.
  KU Loket's own rules: gsm and private mail are needed, all fields of the emergency contact, a call name starts with a capital.
  Photo: POST `StudentFotoSet`, the file itself, header `slug: <instelling>|STU`, cut to 3 by 4.
- `ZA_ADDRESS_SRV`: `CountrySet`, `StateSet` (countryCode), `CitySet` (country and search; only Belgium has towns, `region` is the province that goes
  in `state`), `StreetSet` (countryCode, postalCode, name).

## The other screens: what they call

- 0332 (`data/exempt.js`, `views/exempt.jsx`): RegistrationSet, `editable` X = you may apply. Its ModuleRequest needs `$filter=courseOfStudy eq '…'` (else 400).
  Status NI (not handed in) and EX (more information asked) can be changed, IG IB VG NV not; nothing new while one is IB, IG or EX; only NI can be deleted.
  NameValueSet says which fields of an earlier study are needed (V must, O may), the kinds of document (TYPEBIJLAGE EXA ECT AND) and the reasons for a refusal.
  ModuleComponentSet gives the parts of a course, exclusionCode = why you cannot ask it. Saving = one POST ModuleRequestSet with ToTeachingActivityRequest,
  ToAcquiredCredit and ToAttachment, then each document to `ModuleRequestSet(…)/ToAttachment` with the header `slug: name|KIND`. Handing in = MERGE
  RegistrationSet {fileStatus: 'IG'}, after which nothing can be added. Documents: pdf, docx, xlsx, xls, jpg, gif, png, 10 MB.
- 0292: zipSet ThesisSupervisorLinkSet thesises attachments supervisors coSupervisors evaluators files voorzitterSet verslaggeverSet assessorSet
  begeleiderSet, PersoonSet; creates, changes and removes; CreateZip.
- 0216: Users AcademicCals Events, and a Pdf.
- 1015: `RoomSelectionSet?$filter=` with generalSearch, provinceId, city, campusId, subCampusId, street, buildingId, minCapacity, maxCapacity, roomType,
  equipment ("Krijtbord(2)"), switch (true: one of them is enough), available ("dd/mm/yyyy" or "dd/mm/yyyy - dd/mm/yyyy"), from and to (HHMMSS), noWeeks.
  All values are strings. available needs from, to and one thing more. An unknown filter is ignored and gives all 4,500 rooms. generalSearch takes one word:
  names and the letters of a building, not "MTC1 00.03" (rooms.js asks one word and looks for the rest itself). There is no list of taken hours:
  dayOf() asks "free from .. to .." 28 times for a building, with $select=roomId. ReservationSet (POST, RoomSet inside) books nothing, it gives the address
  of a page with what is planned. Asking for a room (RequestSet) belongs to the same app opened with param=AR, which students do not get.
- 1005 (`data/defect.js`, `views/defect.jsx`): notifs('0') is an empty report with your name, configs('0') the kinds of files. `funcLocations?$filter=
  substringof('..',searchString)` takes one piece of text. `funcLocations('831-04')` answers 400 with a sentence for a building that is not looked after
  this way (all of campus Brussels that we tried), while its `/spaces` do come; $expand=spaces is refused with it. A space has xao `02.0021` for the room 02.21.
  Sending = POST notifs with type Z2, then each file raw to `attachments` with the headers filename, overwrite X, meldingsnr, serial-number, type.
  The list notifs itself is not made (501): your reports are in 0424, a page with a sign-in of its own.
- 1010: `StudentSet('0')` has Status: 0 no bus pass asked for, 1 handed on to De Lijn, 2 your number is missing, 3 not at your school. DossierSet is the list for
  2. RegistreerMobibnummer (a GET that changes) hands your number on. Numbers of De Lijn start with 629852; another card has to be registered in a shop first.
- 0275: `types?$expand=documents`; "there is none" is a document without a url.
- 0184: BoekingSet without headers is every course of yours, Uitstappen X = you do not follow it. With the headers begda and endda (yyyymmdd, monday and sunday)
  and `$expand=NPBoeking2Categorie` it is one week with the hours per kind of work. POST CategorieSet adds Tijd "00:30" or takes "-00:30" away; the same with
  Compleet closes a course, and with the header `week: X` the whole week. POST BoekingSet {OpoObjid, Uitstappen}, POST StudentSet {interval}. Its graphs are
  another app (zr_0439), which we link to. On 23/12/2026 the real account followed no course, so the real names of the kinds of work were not seen.
- 0187 (`data/statute.js`, `views/statute.jsx`): kinds BI FB KU MZ SO SP WS, per school and academic year. statutematrixSet (status 'nieuw' or VO, ID, …) says
  which parts of the form are shown; a part it does not name is shown. VO = kept, ID = handed in, AN = cancelled. FaciliteitStatuutSet = what you can ask, for a new
  application with a filter, for one that exists under StatuteApplicationSet(GUID='…'). TextSet = the explanations (SubType algemeen, voorupload, upload,
  communicatie, faciliteiten, INTROFB), DomeinSet = the lists to choose from. Saving = POST StatuteApplicationSet with ToFaciliteitStatuutSet, documents to
  `StatuteApplicationSet(GUID='…')/ToAttachmentSet` (slug as in 0332), chat = POST ChatlineSet {hostId, chatLine}. From 2026 on BI needs a facility or
  BioStudyGrantCertificateRequired. Looking up a study you are not enrolled in is another library: we link to KU Loket for that.
- 0358 (`data/facil.js`, `views/facil.jsx`): RegistratieSet, Examenverwerkingstype R = January, June, September (Perid 005 006 007), else first and second chance
  (006 007). InzetbareMomenten, NietInzetbareMomenten and InzetbareBoekingen take stobjid, scobjid, acjaar, perid, faciliteit. FacultInzetbaar X = may be chosen;
  FacultInperking = a limit of the faculty, then KU Loket has no "select all". Bsoort 9998 = a test or paper you add yourself (Evaluatiemoment and a remark needed),
  9999 = "Andere" (remark needed). One POST FaciliteitInzetAanvraagSet per exam; AnnuleerFaciliteitInzetAanvraag is a GET that changes something.
- 0097: products nodes subNodes productDatas labels labelUnits hPhrases pPhrases dangerSymbols definitions productPdfs synonyms labelPdfs.
- 0171: QuestionnaireMasters(acad_year,semester,appraisalid) Courses Formats Teachers QuestionnaireDetails QuestionsFixed AnswerOptions
  QuestionsVariable Activities VariableTexts AnswerContents; creates Answers.
- 1001 (`data/stuvoform.js` = the questions and rules, `data/stuvo.js` = asking and saving, `views/stuvo.jsx`): one form (formKey) with a set per step,
  each saved with MERGE of the changed fields only. `POST mijnFormulierenSet {}` makes an empty form right away, so only after a click on "Begin".
  Lists: `status eq '00'` (not finished) and `status ge '10'` (sent). What you ask: booleans on aanvraagSet, checked with checkTussenkomsten;
  `verwijderAanvraag` (a GET) tells whether that choice makes KU Loket throw away the rest. matrixSet says which parts (elemId) and steps (routeId) to
  show for it. Children and schools: first the yes on the step itself, then POST {parentKey} for an empty row, then MERGE. Yes/no is '1'/'2', don't
  know '3', an empty year '0000'. Documents: slug `formKey|documentType|name`, only pdf and jpg; the parts of documentId stand in another order for
  opening (`formNr|type|id`) than for deleting (`type|id|formNr`). Sending = MERGE verklaringSet with status '10', then GET versturenMail for the copy.

## Dangerous substances (0097, `views/substances.jsx`, `views/label.jsx`, `data/substance.js`)

- Looking: `products?$filter=searchString eq '*aceton*'` looks in names, other names and numbers, with * for "anything" (order counts). Without *
  it has to be the whole name or number (CAS, BIG, KU Leuven; not UN). `ne` is not "not": it gives everything with one of the words, and a
  CAS number then gives all 13,000.
- `products('id')?$expand=nodes,synonyms`; a chapter in one go: `nodes('…')/subNodes?$expand=productDatas`. `unit` X or a "|" before the
  group = KU Loket colours the row grey, every other group: that is how you see which rows belong together. `etikghs02.jpg` = symbol 02.
- `product_Hphrases|product_Pphrases|product_DangerSymbols?productId='…'`. `voorkeur` 1 = put this one on the label first.
- `hPhrases|pPhrases?$filter=substringof('e',searchString)` looks in the sentence only, not in its code, and stops at about 617. "e" and "n"
  together give them all. Some still have a gap to fill in (`<blootstellingsroute vermelden>`).
- Labels at KU Loket: `labels` (one per student), `labelUnits`, `link_Phrases`, pdf at `labels('id')/labelPdfs/$value`. The core does not let us
  change labels, and that is not needed: ours stay in the settings (`labels`) and go to the printer from the browser. At most 12 H, 6 P and 5
  symbols, as at KU Loket. Small 70 x 50 mm (15 on a page), big 105 x 74 (8).

## The survey about courses (0171, `views/survey.jsx`, `data/survey.js`)

On 23/12/2026 there was no questionnaire to look at (the list was empty), so all of this comes from the code of the screen.

- `QuestionnaireMasters?$expand=CourseSet,ActivitySet,TeacherSet,FormatSet`: one per course, and one per teacher. `status_document` 4 = to fill in,
  5 = sent. `anonymous` X = about all teachers. Of the activities only those of that teacher (`objid_cp`) count.
- `QuestionnaireDetails('id')?$expand=QuestionFixedSet/AnswerOptionSet,QuestionVariableSet/AnswerOptionSet`. `layout_text` X = you write
  (1000 characters). A fixed question with one answer is not shown: it is sent as 1, or as 0 when the questionnaire was not for you.
- `Answers` with `AnswerContentSet` [element_id, objid_9v, answer]: the number of the answer, 0 = no opinion. It cannot be changed afterwards.

## Handing in a thesis (0292, `views/thesis.jsx`, `data/thesis.js`)

- `thesises` is one row per thesis in your ISP. `updateAllowed` = you may change something; `uploadAllowed` = summary, pages, main text and
  appendix are open (35 days before the deadline). `showinfo` = KU Loket says that this time is over or not there yet. `deadline5..7` exist but
  its own screen does not show them, so we do not know what they mean. `files` cannot be listed (501), `attachments` can.
- People: `<role>View` U = you add and remove them, D = you see them, empty = not used. Read as `voorzitters`, added to `voorzitterSet`, and so on
  (`WHO` in the code). Added with { thesisid, id: pernr }. Staff: `PersoonSet?$filter=isEmployed eq true and isExternal eq true and lastname
  eq '…' and firstname eq '…'` looks at the start of a name and stops at 100. The answers also hold dates of birth: we throw those away.
- Saving: MERGE of the whole row, as KU Loket does. `nrOfPages` is text of four digits.
- A file: POST to `thesises('id')/files` with the header `slug: name|type|kind`; kind = hoofdtekstS, bijlageS or variaS. Names: letters, digits,
  - _ and . only, 50 characters. One main text, a pdf, under 40 MB, and only with a saved summary. Others up to 300 MB.
- There is no handing in: KU Loket calls it complete when title, summary, pages, supervisor and main text are there.
- All files in one: POST to `zipSet` with the header `Slug: <thesis>`, then `zipSet('Id')/$value`.

## Enrolling again (1009, `views/reenrol.jsx`, `data/reenrol.js`)

On 23/12/2026 it was closed, so what comes after "begin" is known from the code of its screens only.

- Per row of `InstitutionSet` (institution, academicYear): `ApplicationSet(institution='..',academicYear='..')`. 404 = not begun (KU Loket's own page then
  makes one at once, with a POST; ours asks first), 400 with a sentence = closed. `status` 005 yours to fill in, 030 sent back to you for a change; anything
  else is handed in. Handing in = the same object back with status 010 (from 005) or 035 (from 030), only when every part but 007 is complete.
- `ApplicationStatusSet` = the steps (Success, Warning, None), `RubriekSet` = the parts: `status` 1 nothing, 2 incomplete, 3 complete, `rubrieklink` persInf,
  stud, priv are ours, the rest is `zc_oi_appl_<link>/index.html`. `LongTextSet` with rubriek OVERZICHT (statusText, statusTextOverzicht = what you agree to)
  or STUDIEKEUZE. `OverviewSet(..)?$expand=toOverviewChoices/toCourseChoice,..` is what you sign for.
- Personal data: the services of 1013 with toepassing HIN and sectie 002; blok 011 asks whether you live in a student room (`KOT` in `data/mine.js`:
  opKotNee, opKotJa, opKotJaMaar = still looking, then only a town, opKotMisschien). `confirmed: true` makes the part complete.
- Privacy: the service of 1012 with username '1', toepassing HIN, applicationCode '1' and sectie 006.
- Studies: `ProposalSet` is what KU Leuven proposes (the list leaves the phase and the combination out, so ask the one you add by its key),
  `toChoiceOfStudySet` what you chose. Adding and changing are both a POST `ChoiceOfStudySet` with all fields, taking away a DELETE. `complete` = nothing left to choose.
  `getPhaseAmount`: amount = how many phases, overruleAllowed = you choose one, isEducatiefGraduaat = school subjects (`OnderwijsvakSet`, stiel1 and
  stiel2) instead of options.
- `OptionSet?$filter=programmeId, stage, moduleGroupingId, academicYear&$expand=toOptionCombinationSet`: options only go together in the combinations it
  gives (firstChoice, secondChoice, thirdChoice, 00000000 = none). `moduleGroupingId eq null` = every option, not only what follows from what you take now;
  `verleng` 1, 2, 3 = the one you follow already. The combination you end on goes in `moduleGroupingId`.
- Not in the core yet, so these open KU Loket in a new tab: messages with Inschrijvingen (ZA_CHATBOX_SRV) and looking for another study, a loose course or a
  micro-credential (`be.kuleuven.zc_zoek_opl`, ZoekSc, ZoekOpo, ZoekMc; their service was not looked up). Take them along when the core changes anyway.
