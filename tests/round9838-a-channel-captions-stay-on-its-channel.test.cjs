// Round 9838 (worker 11): a channel's remembered captions stay on its channel.
//
// The third instance of the same leak, and the worst one to feel: chCcApply(id) applies a channel's remembered CC
// on/off by writing prefs.cc, and nothing puts the previous state back when the next video comes from a channel with
// no entry - so channel X's captions stayed on for channel Y while the Channel captions chip on Y read "off", and
// captions are visible on the screen, not just a number in a menu.
//
// The condition that keeps the fix safe: a CC state the person changed by hand is theirs. The remembered pre-channel
// state is dropped by the hand-made path (__vpCcNote), and the restore also refuses to fire if prefs.cc has moved away
// from the value the channel applied - so no restore can overwrite a choice the person made.
//
// Mutation check: remove the restore branch and the second assertion goes red with prefs.cc still true.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const a = html.indexOf('var CHCC_KEY = "vp-chancc.v1"');
const end = 'document.addEventListener("vp-video-loaded", function () { chCcAppliedId = null; chCcApply(curId); });';
const b = html.indexOf(end, a);
assert.ok(a > 0 && b > a, 'the channel-captions slice is where this test expects it');

const toasts = [];
let channel = 'Chan X';
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { cc: false, ccLang: 'auto' },
  curId: 'vidA',
  vmem: {},
  ready: true, iframe: null, muted: false,
  send() {}, savePrefs() {}, ccRender() {}, ccApply() {},
  vpSnap467: (o) => JSON.stringify(o),
  vpReadObj467: () => ({}),
  vpMergeSave467: (k, cur) => cur,
  localStorage: { getItem: (k) => (k === 'vp-chancc.v1' ? JSON.stringify({ 'Chan X': true }) : null), setItem: () => {} },
  window: { addEventListener() {}, __relang: [], dispatchEvent() {} },
  document: { addEventListener() {} },
  infoChannel: null,
  toast(m) { toasts.push(m); },
  toastFail9064(m) { toasts.push(m); },
  T: (x) => x,
  $: () => null,
  setTimeout: (f) => f(),
  chanCur: () => ({ n: channel, u: '' }),
  MutationObserver: function () { this.observe = () => {}; }
});
vm.runInContext(html.slice(a, b + end.length) + '\nwindow.__vpCcApply = chCcApply;', ctx);
assert.equal(typeof ctx.chCcApply, 'function', 'chCcApply is in the slice');

// 1. Channel X's video: its remembered captions apply.
ctx.chCcApply('vidA');
assert.equal(ctx.prefs.cc, true, 'channel X turns captions on: ' + ctx.prefs.cc);
assert.ok(toasts.some((t) => /Captions on for Chan X\./.test(t)), 'and says which channel it came from: ' + JSON.stringify(toasts));

// 2. The next video is from a channel with no entry: the captions go back, and the app says so.
channel = 'Chan Y';
ctx.curId = 'vidB';
toasts.length = 0;
ctx.chCcApply('vidB');
assert.equal(ctx.prefs.cc, false, 'channel Y does not inherit channel X\'s captions: ' + ctx.prefs.cc);
assert.ok(toasts.some((t) => /Chan Y/.test(t) && /back to Off/.test(t)), 'and the change is explained: ' + JSON.stringify(toasts));

// 3. A CC state the person changes is theirs: it survives the next channel, and nothing is put back under it.
ctx.curId = 'vidC'; channel = 'Chan X';
ctx.chCcApply('vidC');
assert.equal(ctx.prefs.cc, true, 'channel X applies again');
ctx.window.__vpCcAutoT = 0;
ctx.window.__vpCcNote(); // the person taps CC
ctx.prefs.cc = false;
channel = 'Chan Z'; ctx.curId = 'vidD'; toasts.length = 0;
ctx.chCcApply('vidD');
assert.equal(ctx.prefs.cc, false, 'a CC state the person set is not rolled back: ' + ctx.prefs.cc);
assert.ok(!toasts.some((t) => /back to/.test(t)), 'and no restore is announced over it: ' + JSON.stringify(toasts));

console.log('PASS a channel captions choice is scoped to its channel, and a choice the person made is kept');
