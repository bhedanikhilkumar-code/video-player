// Controls that are on screen and are not reachable through the feature finder, each with its reason.
//
// The finder is the only way some people reach a control, so a control it cannot reach is a feature
// that does not exist for them - rounds 9161 and 9163 were both this, found by hand. The guard in
// round9164-every-control-is-reachable.test.cjs runs the diff that found them across the whole page:
// every control with an id must be a finder target, or sit inside one, or be listed here with a reason.
//
// Two kinds belong here: chrome that is not a feature (installing the app, collapsing sections,
// scrolling to the top), and a control whose action is listed under another element because the pill
// it lives in only exists while something is running.
module.exports = {
  installBtn: 'the browser install prompt, not an app feature',
  secAllBtn: 'collapse-all for the section layout, not a feature',
  toTop: 'scroll back to the top of the page',
  sleepPillGo: 'the floating sleep pill, which only exists while a timer runs; the timer itself is listed under #ctl-sleep',
  sleepPillPlus: 'the floating sleep pill, listed under #ctl-sleep',
  sleepPillOff: 'the floating sleep pill, listed under #ctl-sleep',
};
