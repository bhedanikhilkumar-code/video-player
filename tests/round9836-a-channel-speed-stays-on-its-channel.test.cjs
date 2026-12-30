// Round 9836 (worker 11): another channel's remembered speed stayed on, while the chip said "off".
//
// chSpeedApply(id) applies a channel's remembered speed by writing prefs.speed, and nothing puts the previous speed
// back when the next video belongs to a channel with no entry - so channel X's 1.5x kept playing on channel Y while the
// Channel speed chip on Y read "off". The chip's own hint ("Remember a speed for this channel and it applies by itself
// when one of its videos plays") is the promise it breaks: a channel with no entry must not inherit another's speed.
//
// The second half of the guard is the condition that makes the fix safe: a speed the PERSON set must never be rolled
// back. Setting a speed by hand drops the remembered pre-channel value, so the next video keeps it.
//
// Mutation check: remove the restore branch and the second assertion goes red with prefs.speed still at 1.5.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const a = html.indexOf('var CHSPD_KEY = "vp-chanspeed.v1"');
const b = html.indexOf('window.__vpChSpeedApply = chSpeedApply;', a);
assert.ok(a > 0 && b > a, 'the channel-speed slice is where this test expects it');

const toasts = [];
let channel = 'Chan X';
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { speed: 1, speedCap294: 0 },
  curId: 'vidA',
  vmem: {},
  chSpeed: undefined,
  send() {}, markActive() {}, savePrefs() {},
  speedChips: [],
  vpCapSpeed294: (v) => v,
  vpSnap467: (o) => JSON.stringify(o),
  vpReadObj467: () => ({}),
  vpMergeSave467: (k, cur) => cur,
  vpStorageWarn: () => {},
  localStorage: { getItem: () => null, setItem: () => {} },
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
vm.runInContext(html.slice(a, b + 40), ctx);
assert.equal(typeof ctx.chSpeedApply, 'function', 'chSpeedApply is in the slice');

ctx.chSpeed = { 'Chan X': 1.5 };

// 1. Channel X's video: its remembered speed applies.
ctx.chSpeedApply('vidA');
assert.equal(ctx.prefs.speed, 1.5, 'channel X applies its own 1.5x: ' + ctx.prefs.speed);
assert.ok(toasts.some((t) => /Speed 1\.5x for Chan X\./.test(t)), 'and says which channel it came from: ' + JSON.stringify(toasts));

// 2. The next video is from a channel with no entry: the speed goes back, and the app says so.
channel = 'Chan Y';
ctx.curId = 'vidB';
toasts.length = 0;
ctx.chSpeedApply('vidB');
assert.equal(ctx.prefs.speed, 1, 'channel Y does not inherit channel X\'s speed: ' + ctx.prefs.speed);
assert.ok(toasts.some((t) => /Chan Y/.test(t) && /1x|1\.0x|no speed/i.test(t)), 'and the change is explained: ' + JSON.stringify(toasts));

// 3. A speed the person sets is theirs: it survives the next channel.
ctx.chSpeed = { 'Chan X': 1.5 };
ctx.prefs.speed = 1;
ctx.curId = 'vidC'; channel = 'Chan X';
ctx.chSpeedApply('vidC');
assert.equal(ctx.prefs.speed, 1.5, 'channel X applies again');
// the person picks 2x by hand on this video, a moment later (not the app's own auto rate)
ctx.window.__vpRateAutoT = 0;
ctx.window.__vpChSpeedNote(2);
ctx.prefs.speed = 2;
channel = 'Chan Z'; ctx.curId = 'vidD'; toasts.length = 0;
ctx.chSpeedApply('vidD');
assert.equal(ctx.prefs.speed, 2, 'a speed the person set is not rolled back: ' + ctx.prefs.speed);

console.log('PASS a channel speed is scoped to its channel, and a speed the person set is kept');
