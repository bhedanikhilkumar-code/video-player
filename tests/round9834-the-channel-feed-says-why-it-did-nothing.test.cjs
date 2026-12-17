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
  window: { __relang: [], addEventListener() {} }
});
vm.runInContext(html.slice(a, b), ctx);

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
