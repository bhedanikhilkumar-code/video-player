// Round 9837 (worker 11): a channel's remembered volume stays on its channel.
//
// The same shape round 9836 fixed for speed: chVolApply(id) applies a channel's remembered volume by writing
// prefs.volume, and nothing puts the previous volume back when the next video comes from a channel with no entry - so
// channel X's 30% kept playing on channel Y while the Channel volume chip on Y read "off". The chip's own hint is the
// promise: a channel with no entry must not inherit another channel's volume.
//
// The second half is the condition that keeps the fix safe: a volume the person set by hand is theirs, so the
// remembered pre-channel value is dropped the moment they change it (__vpChVolNote), and the next channel keeps it.
//
// Mutation check: remove the restore branch and the second assertion goes red with prefs.volume still at 30.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const a = html.indexOf('var CHVOL_KEY = "vp-chanvol.v1"');
const b = html.indexOf('window.__vpChVolApply = chVolApply;', a);
assert.ok(a > 0 && b > a, 'the channel-volume slice is where this test expects it');

const toasts = [];
let channel = 'Chan X';
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { volume: 80, pvVol: false },
  curId: 'vidA',
  vmem: {},
  vol: { value: 80 },
  ready: true, iframe: null, muted: false,
  send() {}, paintVolLabel() {}, effVol: () => ctx.prefs.volume, savePrefs() {},
  vpSnap467: (o) => JSON.stringify(o),
  vpReadObj467: () => ({}),
  vpMergeSave467: (k, cur) => cur,
  localStorage: { getItem: (k) => (k === 'vp-chanvol.v1' ? JSON.stringify({ 'Chan X': 30 }) : null), setItem: () => {} },
  window: { addEventListener() {}, __relang: [], dispatchEvent() {} },
  document: { addEventListener() {} },
  infoChannel: null,
  toast(m) { toasts.push(m); },
  T: (x) => x,
  $: () => null,
  setTimeout: (f) => f(),
  chanCur: () => ({ n: channel, u: '' }),
  MutationObserver: function () { this.observe = () => {}; }
});
vm.runInContext(html.slice(a, b + 'window.__vpChVolApply = chVolApply;'.length), ctx);
assert.equal(typeof ctx.chVolApply, 'function', 'chVolApply is in the slice');

// 1. Channel X's video: its remembered volume applies.
ctx.chVolApply('vidA');
assert.equal(ctx.prefs.volume, 30, 'channel X applies its own 30%: ' + ctx.prefs.volume);
assert.ok(toasts.some((t) => /Volume 30% for Chan X\./.test(t)), 'and says which channel it came from: ' + JSON.stringify(toasts));

// 2. The next video is from a channel with no entry: the volume goes back, and the app says so.
channel = 'Chan Y';
ctx.curId = 'vidB';
toasts.length = 0;
ctx.chVolApply('vidB');
assert.equal(ctx.prefs.volume, 80, 'channel Y does not inherit channel X\'s volume: ' + ctx.prefs.volume);
assert.ok(toasts.some((t) => /Chan Y/.test(t) && /80/.test(t)), 'and the change is explained: ' + JSON.stringify(toasts));

// 3. A volume the person sets is theirs: it survives the next channel.
ctx.prefs.volume = 80;
ctx.curId = 'vidC'; channel = 'Chan X';
ctx.chVolApply('vidC');
assert.equal(ctx.prefs.volume, 30, 'channel X applies again');
ctx.window.__vpVolAutoT = 0;
ctx.window.__vpChVolNote(55); // the person drags the slider
ctx.prefs.volume = 55;
channel = 'Chan Z'; ctx.curId = 'vidD'; toasts.length = 0;
ctx.chVolApply('vidD');
assert.equal(ctx.prefs.volume, 55, 'a volume the person set is not rolled back: ' + ctx.prefs.volume);

console.log('PASS a channel volume is scoped to its channel, and a volume the person set is kept');
