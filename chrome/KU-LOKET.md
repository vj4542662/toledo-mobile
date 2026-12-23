# KU Loket: what is behind the screens that still open in a frame

Read only, in KU Loket itself, on 23/12/2026. The list of screens is `LOKET` in `src/ui/apps.js`. A screen is a service under
`/sap/opu/odata/sap/<service>/`; `$metadata` there says which sets and fields it has.

| Screen | Service |
| --- | --- |
| 0442 ISP | ZC_ISP_ST_OPO_SRV |
| 0363 exam timetable | ZC_IER_SRV |
| 1027 enrolments | ZC_MI_LOOPBAAN_SRV |
| 1009 re-enrolment | ZC_HERINSCHRIJVING_SRV |
| 0332 exemptions | ZC_ST_VRIJ_AANVRAAG_SRV |
| 0292 thesis upload | ZA_ALG_PERS_SRCH_SRV, ZC_CI_UPLOAD_SRV |
| 1001 Stuvo | ZF_STUDIEFINANCIERING_SRV |
| 0187 statutes | ZC_STATUUT_SRV |
| 0358 using facilities | ZC_FAC_INZ_SRV |
| 1010 MOBIB | ZC_MOBIB_SRV |
| 1013 personal data | ZC_MI_ADRES_SRV, ZA_ADDRESS_SRV |
| 1006 finances | ZC_MY_FIN_SRV |
| 1012 privacy | ZC_INSCH_STUDENT_SRV |
| 0216 timetable as a list | ZC_EP_SCHEDULE_SRV |
| 1014 calendar link | ZC_EP_ICAL_SRV |
| 1015 rooms | ZL_RE_LOK_BEZ_SRV |
| 1005 report a defect | ZL_PM_MELDING_SRV |
| 0275 medical certificate | ZL_VGM_STUDENT_SRV |
| 0097 dangerous substances | ZL_BIG_ETIKET_SI_SRV |
| 0171 student survey | ZC_EO_STUDEVAL_SRV |
| 0184 StudyTracker | ZC_TIJDSCHRIJVEN_SRV |

## Lesson series (step 2 of the ISP)

`src/ui/views/series.jsx` is our own screen. It shows when `api.saveSeries` exists, which is only in the demo for now.

- `RegistrationSet?$filter=page eq 'reekskeuze'&$expand=toRkModules/toRkModuleComponents/toRkEventCollections/toRkEvents` gives the
  courses, their parts and the series. A course: `moduleId`, `moduleDescription`, `selectionCompleted`. A part: `moduleComponentId`,
  `moduleComponentDescription`. A choice: `eventCollectionId`, `isEditable`, `isFull`, `isObligated`, `isExempt`. A series: `eventId`,
  `eventDescription`, `isFull`, `isSelected`. `reekskeuzeText` ('open') and `reekskeuzeDate` say until when you can switch.
- The hours of a series are in `rkMomentSet` (`eventId`, `startDate`, `endDate`, `lecturers`, `resourceDescription`,
  `referenceDate` as yyyymmdd). KU Loket asks them for a month at a time. Which filter it wants is not known: every combination of
  the fields we know gives "RFC Error: This line is not contained in the table".
- How KU Loket keeps a choice is not known either. All these sets say that they cannot be created, updated or deleted.
- `src/net.js` lets neither through yet: `rkMomentSet` starts with a small r, and nothing may be written to this service. Changing
  that is a new core.
- `SubmitISP` hands the ISP in, although it is a GET. Never call it; `net.js` refuses every path with "submit".
