# KU Loket: what is behind its screens

Read only, in KU Loket itself and in the code of its screens, on 23/12/2026. The list of screens is `LOKET` in `src/ui/apps.js`. A screen
is a service under `/sap/opu/odata/sap/<service>/`; `$metadata` there says which sets and fields it has. What we may ask and change per
service is `SAP` in `src/net.js`. That list is part of the core: it already holds every service below, so a new screen needs no new core.

**Nothing below was ever sent to the real KU Loket when it changes something.** The changes are known from the code of its screens and are
tested against `test/mock/loket.mjs`.

| Screen | Service | Ours |
| --- | --- | --- |
| 0442 ISP | ZC_ISP_ST_OPO_SRV | overview, lesson series |
| 0363 exam timetable | ZC_IER_SRV | yes |
| 1027 enrolments | ZC_MI_LOOPBAAN_SRV | |
| 1009 re-enrolment | ZC_HERINSCHRIJVING_SRV | |
| 0332 exemptions | ZC_ST_VRIJ_AANVRAAG_SRV | |
| 0292 thesis upload | ZA_ALG_PERS_SRCH_SRV, ZC_CI_UPLOAD_SRV | |
| 1001 Stuvo | ZF_STUDIEFINANCIERING_SRV | |
| 0187 statutes | ZC_STATUUT_SRV | |
| 0358 using facilities | ZC_FAC_INZ_SRV | |
| 1010 MOBIB | ZC_MOBIB_SRV | |
| 1013 personal data | ZC_MI_ADRES_SRV, ZA_ADDRESS_SRV | |
| 1006 finances | ZC_MY_FIN_SRV | |
| 1012 privacy | ZC_INSCH_STUDENT_SRV | |
| 0216 timetable as a list | ZC_EP_SCHEDULE_SRV | |
| 1014 calendar link | ZC_EP_ICAL_SRV | |
| 1015 rooms | ZL_RE_LOK_BEZ_SRV | |
| 1005 report a defect | ZL_PM_MELDING_SRV | |
| 0275 medical certificate | ZL_VGM_STUDENT_SRV | |
| 0097 dangerous substances | ZL_BIG_ETIKET_SI_SRV | |
| 0171 student survey | ZC_EO_STUDEVAL_SRV | |
| 0184 StudyTracker | ZC_TIJDSCHRIJVEN_SRV | |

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

## Choosing courses and handing in (steps 1 and 4, still in the frame)

- `IndividualStudyProgrammeSet?$filter=programmeId eq … and academicYear eq …` is the tree: `otype` SP/CG/SM/SH, `nodeId`, `parentNodeId`,
  `hierarchyLevel`, `drillState`, `startPhase`/`endPhase`, `offerPeriod` 001 year/002 first/003 second, `opoObligated`, `bookingStatus`
  bookable, booked, credit, bookable_disabled, booked_disabled, exceptionally_not_…. Special groups: TOEV, UITW, VPK, CREDITS.
- Ticking a course: PUT/MERGE of the node with `bookingStatus` booked or bookable, also on other nodes with the same `ectsCode`, in one changeset.
- Adding a course freely (when `hasOA`): GET `ModuleSet(ects='…',organisationId='…',academicYear='…',programmeId='…')`, then POST a node:
  bookingStatus booked, bookreason TOEV, credits as text, description empty, drillState leaf, ectsCode, ectsURL = link, endPhase 4,
  hierarchyLevel 2, objectId = objid, offerPeriod, order empty, otype SM, parentObjectId 99999999, programmeId, startPhase 1, studentId,
  timesBooked empty, title = description, nodeId, the icons, parentNodeId.
- You may change when (`status` NI, or `IsSubmitable` X and `status` GG) and `deadlineText` open and `ispNotAvailable` is not X.
- Handing in: `RegistrationSet?$filter=page eq 'indienen'` with `toOposBooked`. That answer carries `validation_messages_submit` (an E stops
  you) and `sequentiality_header`: two parts, X in the first = sequentiality, X in the second = progress requirements. Boxes to tick: always
  "Ik bevestig dat ik bovenstaande opleidingsonderdelen wil opnemen in het huidige academiejaar."; when `isDecreet` X the one about leaving the
  full first stage; when one of the two X's is there the one about sequentiality. Only the ISP with `ispPrio` 0 or 1 can go in, the others after it.
- `SubmitISP` (GET): academicYear, programmeId, studentId, sequentiality, progressReq (the two X's). It cannot be undone: only after an
  explicit last yes of the student, and never in a test.
- Codes and their Dutch sentences: SAVE_Sequentiality, SAVE_ProgressRequirements, SAVE_DuplicateOposAttempted, SAVE_CreditDifferentProgramme,
  SAVE_BookingDifferentProgramme, SAVE_IBookingDifferentProgramme, SAVE_Fase1Failed, SAVE_HasPartialResult, SAVE_ISP_STUDENT_LOCK,
  SAVE_ISP_EVENT_LOCK, SAVE_TECHERROR, SAVE_IllegalAction, OPEN_BookedInDifferentProgramme, OPEN_MoreCreditsInAw, OPEN_LessCreditsInAw,
  OPEN_TolleranceAndBooking, OPEN_BookingPreviouseYear, OPEN_NoClassGroup, OPEN_InvalidSpecialisation, OPEN_CreditAndBooking, OPEN_CC_Status,
  OPEN_CC_More_Opos, OPEN_CC_Less_Opos, AUTO_ObligatedOpoNotBooked, AUTO_FreelyAddedFailedOpoNotBooked, EVENTSELECTION_EventDeadlinePassed,
  SUBMIT_NotSubmitAble (another ISP first), SUBMIT_MissingOlaFreeBooking (an obligated series is missing).

## Exam moments (`views/moments.jsx`)

- `EvaluationSet`: `evaluationStatus` 01 to choose, 02 something to do, 03 nothing booked, 04 chosen or given, 05 over, 06 signed out.
  `updateFrom`/`updateUntil` = choosing, `deregisterFrom`/`deregisterUntil` = signing out. `periodId` 007 = second chance.
- The moments: `ExamSet?$filter=evaluationId eq '…' and academicYear eq '…'`, `chosen` = the one you have. Empty when there is no choice.
- Choosing: MERGE `EvaluationSet(evaluationId,academicYear,periodId,offerNo)` of the **new** moment with `{offerNo}`. Signing out: the same key
  of your moment with `{deregistered: true}`; it costs the exam chance for good.
- The exam card is a pdf that KU Loket makes in its own screen, so that button opens KU Loket.

## The other screens: what they call

- 1027: TekstSet, AcademicYearSet, ProgramSet, OptionSet; reads only.
- 0332: reads RegistrationSet ModuleRequestSet TeachingActivityRequestSet NameValueSet AttachmentSet AcquiredCreditSet ModuleComponentSet
  PriorCourseOfStudySet ModuleSet LongTextSet; creates ModuleRequestSet, attachments.
- 0292: zipSet ThesisSupervisorLinkSet thesises attachments supervisors coSupervisors evaluators files voorzitterSet verslaggeverSet assessorSet
  begeleiderSet, PersoonSet; creates, changes and removes; CreateZip.
- 1009: StudentSet(0) InstitutionSet ApplicationSet ApplicationStatusSet RubriekSet LongTextSet CommunicationSet; creates and changes ApplicationSet.
- 1001: creates mijnFormulierenSet gezinSet studiesSet, removes DocumentSet, many changesets; checkToelageStudent checkTussenkomsten
  controleBijlagen controleCampus controleRekening controleTelnr versturenMail verwijderAanvraag.
- 1006: SaldoSet JaarSaldoSet(StudentId,InstellingId,Academiejaar) DerdeBetalerSet DerdeBetalerRegSet StudentSet(0); changes the last three;
  RegistreerDerdeBetaler (POST).
- 1012: InstitutionSet LongTextSet BlockSet, PrivacySet(username,institution,toepassing); changes PrivacySet.
- 1013: PersonalInfoSet(toepassing,instelling) CorrEmailAddressSet BlockSet LongTextSet StateForCitySet InstitutionSet StudentFotoSet, and from
  ZA_ADDRESS_SRV StateSet NationalitySet LanguageSet CitySet StreetSet CountrySet with validate… functions; changes PersonalInfoSet.
- 1014: StudentSet, changed to switch the calendar link on. 0216: Users AcademicCals Events, and a Pdf.
- 1015: TimeSlotSet RoomSet EquipmGroupSet FileTypeSet UserSet CustomerSet TextSet; creates ReservationSet and RequestSet, removes RoomRequestedSet.
- 1005: prefBuildings notifs attachments contactPersons funcLocations spaces configs messages.
- 1010: StudentSet(0) DossierSet TrajectSet, RegistreerMobibnummer?Mobibnummer=… 0275: types diplomas documents pdfs. 0184: PeriodeSet BoekingSet
  CategorieSet StudentSet.
- 0187: StatuteApplicationSet AttachmentSet ChatlineSet ChatboxSet RegistrationSet TextSet AllStatutesSet FaciliteitStatuutSet,
  ReadApplicationSettings CheckChangeStatuteApplication CheckAutorisatie LopendeStatuutAanvragen. 0358: FaciliteitInzetAanvraagSet
  InzetbaarMomentSet FaciliteitSet RegistratieSet BoekingSet, GeattesteerdeFaciliteiten InzetbareMomenten NietInzetbareMomenten
  InzetbareBoekingen AnnuleerFaciliteitInzetAanvraag.
- 0097: products nodes subNodes productDatas labels labelUnits hPhrases pPhrases dangerSymbols definitions productPdfs synonyms labelPdfs.
- 0171: QuestionnaireMasters(acad_year,semester,appraisalid) Courses Formats Teachers QuestionnaireDetails QuestionsFixed AnswerOptions
  QuestionsVariable Activities VariableTexts AnswerContents; creates Answers.
