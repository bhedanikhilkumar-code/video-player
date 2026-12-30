// Round 10022 (worker 11): turning the data saver off during a channel's video still applies that channel's quality.
//
// The quality chip's own hint is the promise: "Remember a quality for this channel and it applies by itself when one of
// its videos plays. Data saver still wins while it is on." That second sentence says what happens while the saver is on
// and, by saying "while", what happens when it is off. But chQualApply marked the video as applied BEFORE it asked about
// the saver, and chQualAppliedId is what stops a second apply for the same video - so a person who turned the saver off
// during the video never got the channel's quality, and the chip kept showing it.
//
// This drives the app's own channel-quality block: one video, the saver on, then the saver off, then the same call the
// app makes when the channel name settles.
//
// Mutation check: put chQualAppliedId = id back above the saver check and the last two assertions go red - the second
// call returns early, nothing is sent and nothing is said.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const ms = html.indexOf('function vpMergeSave467(');
assert.ok(ms > 0, 'vpMergeSave467 is where this test expects it');
let depth = 0, j = html.indexOf('{', ms);
for (; j < html.length; j++) { if (html[j] === '{') depth++; else if (html[j] === '}') { depth--; if (!depth) break; } }
const mergeSrc = html.slice(ms, j + 1);

const a = html.indexOf('var CHQ_KEY = "vp-chanqual.v1"');
const end = 'window.__vpChQualNote = function (qv) {';
const b = html.indexOf(end, a);
assert.ok(a > 0 && b > a, 'the channel-quality slice is where this test expects it');
const block = html.slice(a, b);

const toasts = [];
const sent = [];
const stored = { 'vp-chanqual.v1': JSON.stringify({ 'Chan X': 'hd1080' }) };
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { quality: 'auto', dataSaver: true, qualityLock: false },
  curId: 'vid1', vmem: {},
  QUALITIES: [{ value: 'auto', label: 'Auto' }, { value: 'large', label: '480p' }, { value: 'hd1080', label: '1080p' }],
  qualityChips: null, markActive() {},
  send(cmd, args) { sent.push([cmd, args[0]]); },
  vpSnap467: (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = JSON.stringify(o[k]); }); return r; },
  vpReadObj467: (k) => {
    try { const v = JSON.parse(stored[k] || 'null'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
    catch (e) { return {}; }
  },
  mergeCorruptSaid9403: {},
  localStorage: { getItem: (k) => (k in stored ? stored[k] : null), setItem: (k, v) => { stored[k] = v; } },
  window: { addEventListener() {}, __relang: [] },
  document: { addEventListener() {} },
  infoChannel: null,
  toast(m) { toasts.push(m); },
  toastFail9064(m) { toasts.push(m); },
  toastUndo(m) { toasts.push(m); },
  T: (x) => x,
  $: () => null,
  setTimeout: (f) => f(),
  chanCur: () => ({ n: 'Chan X', u: '' }),
  MutationObserver: function () { this.observe = () => {}; }
});
// Round 12896 (worker 5, vm sandboxes): the lifted source calls storageWarn, and this sandbox never listed it - a name the
// app defines, missing from a hand-written list, is the shape that made round 11009 red. The stub answers and does
// nothing, which is what these guards need from it; scripts/vm-context-survey.py is what keeps the list honest.
Object.assign(ctx, { storageWarn: function () {} });
vm.runInContext(mergeSrc, ctx);
vm.runInContext(block, ctx);
assert.equal(typeof ctx.chQualApply, 'function', 'chQualApply is in the slice');

// 1. The saver is on: nothing is claimed, because nothing was applied.
ctx.chQualApply('vid1');
assert.equal(toasts.length, 0, 'the saver is on and the app claims nothing: ' + JSON.stringify(toasts));
assert.equal(sent.length, 0, 'and it sent no quality: ' + JSON.stringify(sent));

// 2. The person turns the saver off during the same video, and the app asks again the way it does when the channel
//    name settles. The channel's quality must apply now, and be announced.
ctx.prefs.dataSaver = false;
ctx.chQualApply('vid1');
assert.ok(sent.some((s) => s[0] === 'setPlaybackQuality' && s[1] === 'hd1080'),
  'the channel quality is applied once the saver is off: ' + JSON.stringify(sent));
assert.ok(toasts.some((t) => /Quality 1080p for Chan X\./.test(t)),
  'and the app says so: ' + JSON.stringify(toasts));

console.log('PASS a channel quality applies when the data saver goes off during its video');
