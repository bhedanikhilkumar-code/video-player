// Controls the feature finder cannot reach, each with its reason.
//
// The finder is the only way some people reach a control, so a control it cannot reach is a feature
// that does not exist for them - rounds 9161 and 9163 were both this, found by hand. The guard in
// round9164-every-control-is-reachable.test.cjs runs the diff that found them across the whole page:
// every control with an id must be a finder target, sit inside one, or be declared here.
//
// Two ways to declare, because the page has two kinds of unreachable control:
//   controls[id]  - this one control, in no finder target and in no named surface
//   surfaces[id]  - a group that appears only after something else runs, so the finder cannot point
//                   at it at load; the note says what the group is and how a reader gets there
//
// The guard fails on a declaration that is no longer needed, so this file shrinks as gaps are fixed.
module.exports = {
  controls: {
    installBtn: 'the browser install prompt, not an app feature',
    secAllBtn: 'collapse-all for the section layout, not a feature',
    todayChip: 'the "today" status chip, shown only when a clip was watched today',
    toTop: 'scroll back to the top of the page',
    sleepPillGo: 'the floating sleep pill, which only exists while a timer runs; the timer itself is listed under #ctl-sleep',
    sleepPillPlus: 'the floating sleep pill, listed under #ctl-sleep',
    sleepPillOff: 'the floating sleep pill, listed under #ctl-sleep',
  },
  surfaces: {
    simpleBanner: 'the simple-mode banner, shown while simple mode hides features; simple mode itself is a row in the settings panel',
    installHelp: 'the one-time install hint, shown until it is dismissed',
    langOffer: 'the first-visit language offer; the language button that replaces it is listed under #langBtn',
    'help-body': 'the settings rows inside the help panel - accessibility, auto-resume, motion, simple mode, reset, never-suggest and the problem report. No finder entry names any of them yet; that is the next round in this lane, and these entries come out as each one lands',
    tipOnRow: 'the tips row in the help panel, shown once tips have been turned off',
    lockPanel288: 'the PIN lock panel, built at load and shown when a PIN is asked for',
    upnextBar: 'the up-next bar, shown when a clip ends and another is queued',
    windBanner: 'the wind-down banner, shown when the wind-down timer offers itself',
    vphotoSheet298: 'the video photo sheet, opened from the note tools',
    miniSleepSheet3390: 'the mini-player sleep sheet, opened from the mini dock',
    tlTrial538: 'the theme trial bar, shown while a look is being tried out',
    lpGalView285: 'the gallery frame view, opened from the gallery row',
    galLens496: 'the gallery lens zoom fieldset, opened from the gallery',
    galReviewDialog494: 'the frame-review dialog, opened from the gallery',
  },
};
