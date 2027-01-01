// Round 9834 (worker 11): the Channel feed promised a next video and said nothing when it could not find the channel.
//
// The chip's own description: "When the queue runs out, the next unwatched saved video from the same channel plays on
// its own. It stays in its list." When the app has not learned the playing video's channel yet, qChanFeedCand320()
// answers null and the feed does nothing, so the queue ran out in silence while the chip read "Channel feed: on". The
// app already has the sentence for it - "The channel is not known yet for this video." - so this path says that row
// rather than carrying a second copy of the same words.
//
// This drives the app's own qFeedPeek/qFeedPull slice the way the end of a queue does, with the channel feed on and no
// channel learned, and requires the sentence to be said - once, not once per peek.
//
// Mutation check: remove the say line and the first assertion goes red with an empty toast list.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();
// Round 11808: the app's code this guard runs in a stub can start calling a function the stub does not carry - that is how this
// guard died at lunchtime today, with a bare "customName480 is not defined" from inside a pull the guard had just made. A
// missing name now says what the stub is missing and what to do about it, so the next lane reads a sentence instead of a stack.
process.on('uncaughtException', (e) => {
  const missing = /^(\w+) is not defined$/.exec(String((e && e.message) || ''));
  if (missing) {
    console.error('FAIL the stub this guard runs the app\'s code in is missing ' + missing[1] +
      ' - the code it slices calls it now, so add ' + missing[1] + ' to the vm context beside the other app functions (a quiet stub is enough when the guard does not read it)');
    process.exit(1);
  }
  console.error(e && e.stack ? e.stack : String(e));
  process.exit(1);
});


const a = html.indexOf('var feedCount272 = 0');
const b = html.indexOf('// Speed keys (round 148)', a);
assert.ok(a > 0 && b > a, 'the feed slice is where this test expects it');

const elStub = () => ({
  type: '', className: 'chip', id: '', textContent: '', style: {}, dataset: {},
  setAttribute() {}, classList: { toggle() {}, add() {}, remove() {} },
  addEventListener() {}, appendChild() {}, parentNode: { insertBefore() {} }, nextSibling: null
});

const toasts = [];
let listener = null;
const ctx = vm.createContext({
  TR_MSG: {},
  qPlBtn311: elStub(),
  playlists: [],
  prefs: { r271: { favFeed: false, feedMax: 0 }, laterFeed: false, never316: [], r311: { plFeed: "" }, chanFeed320: true, searchFeed471: false },
  neverHas316: () => false,
  curId: 'unknownchan',
  chanMap: {},
  chanMapLearn: () => {},
  lib: { favs: [], hist: [], queue: [], later: [] },
  findIn: (l, id) => l.findIndex((x) => x.id === id),
  saveLib() {}, renderLib() {},
  toast(m) { toasts.push(m); },
  T: (x) => x,
  laterSnoozed: () => false,
  setTimeout: (f) => f(),
  document: { addEventListener(n, f) { listener = f; }, createElement() { return elStub(); } },
  qFeedBtn: elStub(),
  $: () => null,
  // Round 11808: the code this guard slices calls the person's own name for a video when it says which video it pulled, and
  // the stub had no such function - so the slice threw a bare ReferenceError and the guard stopped guarding. The stub answers
  // with nothing, which is what the app answers for a video nobody renamed, and the miss is named below if it happens again.
  customName480: () => "",
  window: { __relang: [], addEventListener() {} }
});
try {
  vm.runInContext(html.slice(a, b), ctx);
} catch (e) {
  const missing = /^(\w+) is not defined$/.exec(String((e && e.message) || ''));
  if (missing) {
    throw new Error('the stub this guard runs the app\'s code in is missing ' + missing[1] +
      ' - the code it slices calls it now, so add it to the vm context beside the other app functions (a quiet stub is enough when the guard does not read it)');
  }
  throw e;
}

// The queue has run out: the app asks for a next video twice (the ended handler asks once, the pull asks again).
assert.equal(ctx.qFeedPull(), false, 'with no channel learned there is nothing to pull');
assert.equal(ctx.qFeedPull(), false, 'and asking again still pulls nothing');
const said = toasts.filter((t) => /the channel is not known yet for this video/i.test(t));
assert.equal(said.length, 1, 'the app says why the feed did nothing, once: ' + JSON.stringify(toasts));

// With the channel known and a saved video from it, the feed pulls and says nothing about a missing channel.
toasts.length = 0;
ctx.chanMap = { unknownchan: 'Lofi Girl' };
ctx.lib.favs = [{ id: 'samechan001', title: 'Same channel', done: false }];
ctx.chanMap.samechan001 = 'Lofi Girl';
assert.equal(ctx.qFeedPull(), true, 'a known channel with a saved video pulls it');
assert.equal(toasts.filter((t) => /not known yet/i.test(t)).length, 0, 'and nothing is said about a missing channel');
assert.ok(toasts.some((t) => /Next up from the channel/.test(t)), 'the pull names the channel: ' + JSON.stringify(toasts));

console.log('PASS the channel feed says why it did nothing when the channel is unknown, once');
