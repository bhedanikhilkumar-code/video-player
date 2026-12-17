// Round 9811 (worker 11): the Feed limit stops the Playlist feed too - the behaviour its description did not name.
//
// Round 272 pinned the limit for the Favourites feed. Rounds 311, 320 and 471 then added the playlist, channel and
// search feeds behind the same limit, and each of their blocks says so in its comment ("the shared Feed limit counts
// it"), but nothing drove the limit through them. This drives the app's own qFeedPeek/qFeedPull slice with the
// playlist feed on and a limit of 3: three pulls land, the fourth is refused with "Feed stopped after 3 videos.", and
// a video picked by the person starts the count again. It is the measurement behind round 9811's sentence fix: the
// limit is not two feeds, so the chip may not describe it as two.
//
// Mutation check: move the limit check in qFeedPeek below `return qNext272()` (or delete it) and the fourth pull lands.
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
const rows = Array.from({ length: 6 }, (_, i) => ({ id: 'plrow' + i + 'aa', title: 'Playlist row ' + i }));
const ctx = vm.createContext({
  TR_MSG: {},
  qPlBtn311: elStub(),
  playlists: [{ name: 'Evening', items: rows }],
  prefs: { r271: { favFeed: false, feedMax: 3 }, laterFeed: false, never316: [], r311: { plFeed: 'Evening' }, chanFeed320: false, searchFeed471: false },
  neverHas316: () => false,
  curId: 'startaaaaaa',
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

assert.equal(typeof ctx.qFeedPull, 'function', 'qFeedPull is in the slice');
assert.equal(ctx.feedMax272(), 3, 'the limit is on at 3');

// Three pulls from the playlist feed, each one loaded the way the app loads a video.
for (let i = 0; i < 3; i++) {
  const before = ctx.lib.queue.length;
  assert.equal(ctx.qFeedPull(), true, 'pull ' + (i + 1) + ' comes from the playlist feed');
  assert.equal(ctx.lib.queue.length, before + 1, 'pull ' + (i + 1) + ' added a row to the queue');
  ctx.curId = ctx.lib.queue[ctx.lib.queue.length - 1].id;
  listener();
}
assert.equal(ctx.feedCount272, 3, 'three pulls counted');
assert.equal(toasts.filter((t) => /Feed stopped/.test(t)).length, 0, 'nothing has stopped yet');

// The fourth pull: the limit stops the playlist feed, and says so with the number the person set.
const rowsLeft = rows.length;
assert.equal(ctx.qFeedPull(), false, 'the fourth pull is refused');
assert.equal(ctx.lib.queue.length, 3, 'and nothing joined the queue');
assert.ok(rowsLeft > 3, 'the playlist still had rows to give, so this is the limit refusing, not an empty list');
assert.ok(toasts.includes('Feed stopped after 3 videos.'), 'it says the feed stopped after 3 videos: ' + JSON.stringify(toasts));

// A video picked by the person starts the count again, and the playlist feed pulls once more.
ctx.curId = 'user-picked';
listener();
assert.equal(ctx.qFeedPull(), true, 'after a pick of your own the feed pulls again');
console.log('PASS the feed limit stops the playlist feed at 3 and a pick of your own starts it again');
