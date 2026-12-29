// Round 10024 (worker 11): the channel feed's toast has no empty slot when the channel name is not known.
//
// The line is T("Next up from the channel") + " " + (chanMap[curId] || "") + ": " + title, so when the app does not know
// which channel the playing video belongs to the sentence prints a hole: "Next up from the channel : Cand 0". A sentence
// built to name the channel, shaped for a state it is not in.
//
// This drives the app's own qFeedPull through the channel branch: once with a known channel name, once without.
//
// Mutation check: put the unconditional " " back and the second assertion goes red on the space before the colon.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// Round 10128 (worker 11): this slice used to start on the exact text of the counter declaration and end on the exact text of
// the Watch later toast. Round 10092 added a flag to that declaration and round 10120 changed that toast, so both landmarks
// moved and the guard went red on main over lines it was only using to find its way. The landmarks are the declaration's
// prefix and the qFeedPull function itself now - brace-matched - so neither can move it again.
const a = html.indexOf('var feedCount272 = 0, feedIds272 = {}');
assert.ok(a > 0, 'the feed slice is where this test expects it');
const fnAt = html.indexOf('function qFeedPull() {', a);
assert.ok(fnAt > a, 'qFeedPull follows the feed counter');
let i = html.indexOf('{', fnAt), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const block = html.slice(a, i);

function run(chanMap) {
  const toasts = [];
  const real = {
    TR_MSG: {},
    prefs: { r271: { feedMax: 0 }, laterFeed: false, chanFeed320: true },
    curId: 'seed', chanMap,
    lib: { queue: [], later: [], favs: [], hist: [] },
    saveLib: () => true, renderLib: () => {},
    toast: (m) => toasts.push(m),
    T: (x) => x,
    setTimeout: (f) => f(),
    document: { addEventListener() {}, querySelector: () => null },
    window: { addEventListener() {} },
    $: () => null,
    findIn: (arr, id) => (arr || []).findIndex((x) => x && x.id === id),
    // Round 10128 (worker 11): round 10120 made the toasts name the video the way every list does, so the slice reads
    // the person's own name first. No custom name here, so it falls through to the title exactly as before.
    customName480: () => '',
    neverHas316: () => false,
    laterSnoozed: () => false,
    qNext272: () => -1,
    qFavPeek272: () => -1,
    qPlFeedPeek311: () => -1,
    qChanFeedPeek320: () => 300000,
    qChanFeedCand320: () => ({ id: 'cand1', title: 'Cand 0' }),
    qPlBtn311: null, qFeedBtn: null, qLimBtn272: null, plFeedWrap311: null, plFeedMsg311: null, plFeedLast311: null,
    plFeedPl311: () => null, plFeedPaint311: () => {}, qFeedLimPaint272: () => {},
    // Round 14117: the channel feed reads the page's own cap, so the sandbox gets the number it declares.
    QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1])
  };
  const ctx = vm.createContext(real);
  vm.runInContext(block, ctx);
  // the slice declares its own qNext272 and qChanFeedCand320, so the channel branch is set up after it runs
  real.qNext272 = () => 300000;
  real.qChanFeedCand320 = () => ({ id: 'cand1', title: 'Cand 0' });
  ctx.qFeedPull();
  return toasts;
}

// 1. A known channel keeps its name in the sentence, exactly as before.
const named = run({ seed: 'Chan X' });
assert.ok(named.some((t) => /^Next up from the channel Chan X: Cand 0$/.test(t)),
  'a known channel is still named: ' + JSON.stringify(named));

// 2. An unknown channel leaves no slot behind.
const unnamed = run({});
assert.ok(unnamed.some((t) => /^Next up from the channel: Cand 0$/.test(t)),
  'an unknown channel says the sentence without a hole: ' + JSON.stringify(unnamed));
assert.ok(!unnamed.some((t) => / : /.test(t)),
  'and nothing prints a space before the colon: ' + JSON.stringify(unnamed));

console.log('PASS the channel feed names the channel or leaves no slot for it');
