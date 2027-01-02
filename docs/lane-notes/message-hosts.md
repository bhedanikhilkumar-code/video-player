# Message hosts: every element the app writes a sentence into

A guard that asks a person's question has to ask it of the element the app answers in. Reading
`document.body.innerText` carries every inline script with it, so a guard written that way can pass on a
sentence that only lives in code, and it cannot tell one host from another.

This list is generated from the code, not written by hand: every element in `index.html` that announces
itself (`aria-live`, `role="status"`, `role="alert"`) and every element the bundle writes with
`$("id").textContent =`, `.innerText =` or `.innerHTML =`. Regenerate with:

```
python3 scripts/message-hosts.py            # rewrites this file and its row in docs/lane-notes.md
python3 scripts/message-host-scan.py tests  # which guards still read the whole page, and for which host
```

## Announcing elements (105)

| id | aria-live | role |
| --- | --- | --- |
| `(no id)` | - | - |
| `(no id)` | - | status |
| `abLabel` | - | status |
| `backgroundVideo` | polite | - |
| `backupAge` | - | status |
| `battStatus` | - | status |
| `calInfo` | - | status |
| `contTime` | - | status |
| `dataSize` | off | status |
| `dimVal` | - | status |
| `dlError` | - | alert |
| `dlQSr` | polite | status |
| `dlStatus` | - | status |
| `dwellStatus432` | - | status |
| `faqSearchMsg` | - | status |
| `favRateLine` | - | status |
| `favTime` | - | status |
| `fitTimeMsg` | polite | status |
| `focusLabel` | - | status |
| `galReviewStatus494` | - | status |
| `goalStatus` | - | status |
| `gpMsg` | - | status |
| `greetLine` | off | - |
| `histFinLine` | - | status |
| `hxSum` | - | status |
| `inspectResult` | - | status |
| `jumpMsg` | - | status |
| `langOffer` | - | status |
| `langSaid` | polite | status |
| `laterOldLine` | - | status |
| `laterTime` | - | status |
| `libBackupMsg` | - | status |
| `libError` | - | alert |
| `libListMsg` | - | status |
| `libSearchMsg` | - | status |
| `linkError` | - | alert |
| `lockMsg322` | - | status |
| `lpFileErr` | - | status |
| `lpGalMsg285` | - | status |
| `lpJumpMsg` | - | status |
| `lpLinkMsg303` | - | status |
| `lpLoopMsg` | - | status |
| `lpNowName5512` | polite | status |
| `lpPickName` | - | status |
| `lpSessionMsg` | - | status |
| `lpSubMsg` | - | status |
| `lyrFindMsg` | - | status |
| `lyricsStatus` | - | status |
| `markFindMsg` | - | status |
| `markPasteMsg` | - | status |
| `marksTotal` | - | status |
| `noteFindMsg` | - | status |
| `noteStatus` | - | status |
| `offlineBanner` | - | alert |
| `offlineCheckMsg` | - | status |
| `pauseAtMsg` | - | status |
| `plMsg` | - | status |
| `plPasteMsg` | - | status |
| `plStatus` | - | status |
| `plTotalLine` | - | status |
| `playAtLabel` | - | status |
| `playerError` | - | alert |
| `qFilterMsg297` | - | status |
| `qPickCount` | polite | status |
| `qProgSr` | polite | status |
| `qlLocalNote` | - | status |
| `queueModeMsg` | - | status |
| `queueTime` | - | status |
| `reportMsg` | - | status |
| `scCopyMsg` | - | status |
| `scFindCount` | polite | status |
| `scFindEmpty` | polite | status |
| `scSheetFindCount` | polite | status |
| `scSheetFindNone` | polite | status |
| `scratchCount` | - | status |
| `selInfo` | - | status |
| `shareMsg` | - | status |
| `sleepLabel` | off | status |
| `speedCustomMsg` | - | status |
| `spkTestMsg286` | - | status |
| `statsAvg` | - | status |
| `statsBest` | off | status |
| `statsHoursSum` | off | status |
| `statsMonth` | off | status |
| `statsMonthCmp` | - | status |
| `statsPerPlay` | - | status |
| `statsSince` | off | status |
| `statsToday` | off | status |
| `statsTopChan` | - | status |
| `statsTotal` | off | status |
| `statsWeek` | off | status |
| `statsWend` | - | status |
| `statsYest` | - | status |
| `storInfo` | - | status |
| `storKeepInfo` | - | status |
| `subMsg314` | - | status |
| `switchLive431` | polite | - |
| `switchStatus431` | - | status |
| `takeBreakT301` | - | status |
| `updateCheckMsg` | - | status |
| `upnextSr` | polite | status |
| `vpBreakT` | - | status |
| `vpOldCopyRow16097` | - | status |
| `vpSplash` | - | status |
| `wgoalStatus` | - | status |

## Written by the bundle (225, 5 of them also announce)

- `a11yCalmT` `abApply` `abCountInLab338` `abFromLab`
- `abLoopHint` `abLoopLab` `abRestLab299` `abToLab`
- `acStatus448` `acValue448` `alBad9440` `alClear`
- `alEmpty` `alMore9435` `alSave9441` `appendReview443`
- `appendStatus443` `autoLockDesc345` `autoLockPin345` `autoLockTitle345`
- `bmDestLab` `bmExpBtn` `bmExpMsg` `bmkCopy`
- `bmkMsg` `calClose` `calmMotionHint` `ceAdd422`
- `ceCancel422` `ceExport422` `ceFileLabel422` `ceHint422`
- `ceLimit422` `ceStatus422` `circuitAdd421` `circuitClear421`
- `circuitLength421` `circuitNext421` `circuitPresetHint421` `circuitPresetLabel421`
- `circuitPresetSave421` `circuitPresetStatus421` `circuitStatus421` `clCount422`
- `clHint422` `clStatus422` `clipMsg` `clipOnT`
- `compareMsg266` `dlFromTxt267` `dlToTxt267` `dustMsg`
- `dwellStatus432` `errClear295` `errCopy295` `errMsg295`
- `favCtlLab` `fdGainOut446` `fdStatus446` `fdThresholdOut446`
- `findAllSum388` `fitTimeGo` `fitTimeHint` `fitTimeLab`
- `fmMarks446` `greetCloseBtn296` `greetH296` `greetLine296`
- `gsMsg` `ivError419` `ivRoutineHint440` `ivRoutineLabel440`
- `ivRoutineSave440` `ivRoutineStatus440` `laterNudgeText` `lcName445`
- `lcOffsetHint445` `lcStatus445` `loF` `loMsg`
- `loQ` `lockAwayLabel345` `lockDesc322` `lockIdleDesc345`
- `lockIdleLabel345` `lockSum322` `loopClear419` `loopCount419`
- `loopLibHint296` `loopLibSum296` `loopMore419` `lqeEmpty443`
- `lqeHint443` `lqeStatus443` `lqeTitle443` `lqeUndo443`
- `lsjHint445` `lsjNextTitle445` `lsjNow445` `lsjNowTitle445`
- `lsjPastTitle445` `lsjStatus445` `lsjTitle445` `lyricLibHint377`
- `lyricLibSum377` `mediaCollectionMsg349` `mediaCollectionSave349` `mediaCollectionsHint349`
- `mediaCollectionsUnread349` `mediaEditorHint349` `mediaEditorMsg349` `mediaExportCount349`
- `mediaExportHint349` `mediaImportMsg347` `mediaQueueMsg347` `mediaQueueRecoveryMsg349`
- `mediaQueueSkipLabel349` `mediaQueueStay349` `mediaRecoveryHint349` `mediaResumeClear347`
- `mediaResumeMsg347` `mediaShelfSave346` `mediaShelfUse346` `metroBeatLab331`
- `metroBpmLab331` `metroTap331` `miniSleepClose3390` `miniSleepMinus3390`
- `miniSleepOff3390` `miniSleepPlus3390` `miniSleepRemaining3390` `miniSleepTitle3390`
- `momLibHint378` `momLibSum378` `musicModeBtn` `navStudy261`
- `noteLibHint381` `noteLibSum381` `noteStatus` `offlineCount432`
- `offlineStatus432` `padMsg274` `pairHint446` `panReset266`
- `pcStatus446` `picCompare266` `picPresetMsg266` `picReset266`
- `picSave266` `practiceEmpty` `practiceHeading` `practiceHint`
- `practiceSave` `queueModeMsg` `quickSeekBackText` `quickSeekForwardText`
- `quickSeekHint` `rampMsg260` `rbCount` `rcAL261`
- `rcAttachL261` `rcCancel261` `rcCount261` `rcQL261`
- `rcSL261` `rcSave261` `recentReplayHint` `recentReplayLab`
- `recoveryMsg346` `recoveryPosition346` `recoverySource346` `resumeText`
- `rpL1` `rpL2` `rvA261` `rvDue261`
- `rvOnlyL261` `rvProgress261` `rvQ261` `rvSchedule261`
- `slH478` `slHint478` `slQueueBtn478` `slShufBtn478`
- `spBtn` `spCancel` `spInfo` `spKnown`
- `spMsg` `spStart` `spTotal` `splitLab281`
- `studyHeading261` `studyHint261` `studySheetBtn` `swipeLab266`
- `switchLive431` `switchStatus431` `tcPoints446` `tcStatus446`
- `tlResult538` `tlStatus538` `tnoteFindSum383` `tnoteLibHint382`
- `tnoteLibSum382` `trMsg` `undoSeekBtn` `undoSeekHint`
- `upnextT` `vmemEmptyTx280` `vmemH280` `vmemHint280`
- `vnoteLibHint380` `vnoteLibSum380` `vpEndedLater` `vpEndedQ`
- `vpEndedReplay` `vpEndedSurprise` `vpEndedT` `vpLockMsg288`
- `vpLockT288` `vphotoLibHint381` `vphotoLibSum381` `wipeStatus448`
- `wipeValue448`

## The hosts the guards were reading through the whole page

Each of these is where the sentence a guard looks for actually lives; a guard that reads the page
instead can pass without it.

| host | what it says |
| --- | --- |
| `#vpToast` | the app's toast: notices, refusals, one-line answers |
| `#queueModeMsg` | what auto-next is doing, including "Auto-next stopped. Tap Next when you are ready." |
| `#libSearchMsg` | the library search result line |
| `#deadChkMsg328` / `#deadChkList328` | the saved-video check's summary and its detail |
| `#linkHeading` | the translated heading that shows which language the app is in |
| `#plStatus` / `#plMsg` | playlist status and its own message line |
| `#lpFileErr` / `#lpSubMsg` | the local file's error line and its subtitle |
| `#offlineBanner` / `#offlineCheckMsg` | offline state and the offline check's answer |
| `#libError` | a library store that could not be read |
