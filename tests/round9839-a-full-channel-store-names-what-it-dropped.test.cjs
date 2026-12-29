// Round 9839 (worker 11): the channel store keeps 30 and says which channel it dropped to stay there.
//
// The four per-channel memories (speed, quality, volume, captions) are capped at 30 in vpMergeSave467, which evicts
// ks.slice(0, ks.length - cap) - the FIRST keys in insertion order, so the channel a person has used longest is the one
// that goes. Every chip's set path says "remembered for {new}" and nothing else, so the loss is invisible: the person
// keeps using a channel whose memory silently stopped existing.
//
// This drives the real store and the real merge helper, not a stub: the captions chip is built for real (a fake button
// for ccMuteBtn so its listener is registered), 30 channels are seeded, and a 31st is set through the chip's own click
// handler.
//
// Mutation check: remove the dropped-channel toast and the fourth assertion goes red while the first three still pass.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// the real merge helper, brace matched, so the cap and its eviction order are the app's own
const ms = html.indexOf('function vpMergeSave467(');
assert.ok(ms > 0, 'vpMergeSave467 is where this test expects it');
let depth = 0, j = html.indexOf('{', ms);
for (; j < html.length; j++) { if (html[j] === '{') depth++; else if (html[j] === '}') { depth--; if (!depth) break; } }
const mergeSrc = html.slice(ms, j + 1);

const a = html.indexOf('var CHCC_KEY = "vp-chancc.v1"');
const end = 'document.addEventListener("vp-video-loaded", function () { chCcAppliedId = null; chCcApply(curId); });';
const b = html.indexOf(end, a);
assert.ok(a > 0 && b > a, 'the channel-captions slice is where this test expects it');

const toasts = [];
const stored = {};
const seed = {};
for (let n = 1; n <= 30; n++) seed['Chan ' + String(n).padStart(2, '0')] = true;
stored['vp-chancc.v1'] = JSON.stringify(seed);

const listeners = {};
const btn = {
  type: '', className: '', id: '', textContent: '', title: '',
  setAttribute() {}, classList: { toggle() {} },
  addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
};
const anchor = { parentNode: { insertBefore() {} }, nextSibling: null };
const channel = 'Chan 31';
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { cc: true, ccLang: 'auto' },
  curId: 'vidA', vmem: {},
  ready: true, iframe: null, muted: false,
  send() {}, savePrefs() {}, ccApply() {},
  vpSnap467: (o) => JSON.stringify(o),
  vpReadObj467: (k) => {
    try { const v = JSON.parse(stored[k] || 'null'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
    catch (e) { return {}; }
  },
  mergeCorruptSaid9403: {},
  localStorage: { getItem: (k) => (k in stored ? stored[k] : null), setItem: (k, v) => { stored[k] = v; } },
  window: { addEventListener() {}, __relang: [] },
  document: { addEventListener() {}, createElement: () => btn },
  infoChannel: null,
  toast(m) { toasts.push(m); },
  toastFail9064(m) { toasts.push(m); },
  T: (x) => x,
  $: (id) => (id === 'ccMuteBtn' ? anchor : null),
  setTimeout: (f) => f(),
  chanCur: () => ({ n: channel, u: '' }),
  MutationObserver: function () { this.observe = () => {}; }
});
// Round 12896 (worker 5, vm sandboxes): the lifted source calls storageWarn, and this sandbox never listed it - a name the
// app defines, missing from a hand-written list, is the shape that made round 11009 red. The stub answers and does
// nothing, which is what these guards need from it; scripts/vm-context-survey.py is what keeps the list honest.
Object.assign(ctx, { storageWarn: function () {} });
vm.runInContext(mergeSrc, ctx);
assert.equal(typeof ctx.vpMergeSave467, 'function', 'the real merge helper is in the context');
// Round 12765 (w3-storage): round 11005 moved the kept-row check into a helper that lives outside the slice this test
// evals, so the slice threw ReferenceError before it asserted anything - the guard had been dead since then, which
// reads exactly like a red and is worse. The real helper is loaded into the context, brace matched, the same way the
// merge helper above is: a stub would pass whatever the app did.
const ks = html.indexOf('function chKept11005(');
assert.ok(ks > 0, 'the kept-row guard helper is where this test expects it');
let kd = 0, k = html.indexOf('{', ks);
for (; k < html.length; k++) { if (html[k] === '{') kd++; else if (html[k] === '}') { kd--; if (!kd) break; } }
vm.runInContext(html.slice(ks, k + 1), ctx);
assert.equal(typeof ctx.chKept11005, 'function', 'the real kept-row helper is in the context');
// Round 14561 (w3-storage): the captions block reads CHAN_CAP - the cap the four channel stores share, declared with BIN_CAP, LYR_CAP and
// NOTES_CAP at the top of the page - and this context is a hand-written list of names, so the slice threw
// ReferenceError before it asserted anything: the guard had been dead since the cap became a constant, which reads
// exactly like a red. The declaration is read out of the page and run here, the same way the two helpers above are, so
// a changed number arrives with it instead of being stubbed.
const capDecl = /var CHAN_CAP = (\d+);/.exec(html);
assert.ok(capDecl, 'the channel cap is declared in the page');
vm.runInContext(capDecl[0], ctx);
assert.equal(ctx.CHAN_CAP, 30, 'the four channel stores keep 30');

vm.runInContext(html.slice(a, b + end.length), ctx);
assert.ok(listeners.click && listeners.click.length, 'the captions chip registered its click handler');

toasts.length = 0;
listeners.click.forEach((fn) => fn());

const after = JSON.parse(stored['vp-chancc.v1']);
const keys = Object.keys(after);
assert.equal(keys.length, 30, 'the store keeps 30 channels: ' + keys.length);
assert.ok('Chan 31' in after, 'the channel just saved is remembered: ' + keys.join(','));
assert.ok(!('Chan 01' in after), 'the oldest saved channel is the one that went');
assert.ok(toasts.some((t) => /Chan 01/.test(t)),
  'and the app says which channel it dropped: ' + JSON.stringify(toasts));
assert.ok(toasts.some((t) => new RegExp('stop at ' + ctx.CHAN_CAP + '.').test(t)),
  'and that saved channels stop at ' + ctx.CHAN_CAP + ': ' + JSON.stringify(toasts));

console.log('PASS a full channel store names the channel it dropped to stay at 30');
// The other three stores carry the same block, so check each one's own set path carries its own store name and its own
// "forgotten" sentence - a copy that kept the wrong store name would compile and would name the wrong thing.
const stores = [['chSpeed', 'Channel speed forgotten for {c}.'], ['chQual', 'Channel quality forgotten for {c}.'],
                ['chVol', 'Channel volume forgotten for {c}.'], ['chCc', 'Channel captions forgotten for {c}.']];
for (const [store, sentence] of stores) {
  const at = html.indexOf('var before9839 = Object.keys(' + store + ');');
  assert.ok(at > 0, store + ' set path remembers the keys before it saves');
  const window = html.slice(at, at + 900);
  assert.ok(window.indexOf('!' + store + 'Find(k)') > 0, store + ' compares against its own store');
  assert.ok(window.indexOf(sentence) > 0, store + ' names the channel with its own sentence: ' + sentence);
}
console.log('PASS every one of the four channel stores says what it dropped');

