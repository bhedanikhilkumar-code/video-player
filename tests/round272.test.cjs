// Run: node tests/round272.test.cjs. No dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = require('./page-source.cjs')();
// Fix 1: Watch stats, Recently removed, channel list and lyrics sync warn when a save fails.
for (const [fn, key] of [['saveStats', 'STATS_KEY'], ['binSave', 'BIN_KEY'], ['vpChansSave', 'CHANS_KEY']]) {
  const i = html.indexOf('function ' + fn + '()'); assert.ok(i > 0, fn);
  // Round 9408: this read only the function's first line, which held while all three were one-liners. Round 9405 made
  // vpChansSave longer - it keeps the bytes of a store it cannot read before writing - so the line check went red while
  // the app still warned, which tests/round9408-a-refused-channel-save-still-warns proves by making the write fail.
  // The contract is the warning, not the shape of the line, so the body is read - the same reading round 9324 forced on
  // the merge helper below.
  const end = html.indexOf('\n  }', i);
  const body = html.slice(i, end > i ? end : html.indexOf('\n', i));
  assert.ok(body.includes('storageWarn()'), fn + ' must warn on a failed save');
  assert.ok(!/catch \(e\) \{\s*\}/.test(body), fn + ' must not swallow the error');
}
// Round 474: lyrSyncSave routes through the round-467 merge helper; the warning contract
// lives there (the empty catch in the helper was the regression this round fixed).
// Round 11211 (w19): this pinned the one-line shape `function lyrSyncSave() { lyrSync = vpMergeSave467(`. Round 10013
// replaced that line with a try/catch that returns false when the write is refused - the contract got stronger and the
// expression the guard looked for was gone. The contract is what is guarded: the save routes through the merge helper,
// and a refused write is warned about rather than swallowed. tests/round10013-... drives the false return.
{
  const l0 = html.indexOf('function lyrSyncSave()');
  assert.ok(l0 > 0, 'lyrSyncSave must exist');
  const l1 = html.indexOf('\n  }', l0);
  const lyr = html.slice(l0, l1 > l0 ? l1 : html.indexOf('\n', l0));
  assert.ok(lyr.includes('vpMergeSave467('), 'lyrSyncSave must route through the merge helper');
  assert.ok(lyr.includes('storageWarn()'), 'lyrSyncSave must warn on a failed save');
  assert.ok(!/catch \(e\) \{\s*\}/.test(lyr), 'lyrSyncSave must not swallow the error');
}
// Round 9324 changed the helper's shape: it returns the value the store now holds, so the catch returns a value
// instead of falling through to `return latest`. The round-474 contract this line guards is unchanged - a refused
// write is warned about and not swallowed - so the guard asks that, not the old line's exact text.
{
  const h0 = html.indexOf('function vpMergeSave467(');
  const h1 = html.indexOf('\n  }', h0);
  const helper = html.slice(h0, h1);
  assert.ok(/catch \(e\) \{[\s\S]*?storageWarn\(\)/.test(helper), 'merge helper must warn on a failed save');
  assert.ok(!/catch \(e\) \{\}/.test(helper), 'merge helper must not swallow the error');
}
console.log('round272 fix1 ok');
// Fix 2: stats cross-tab.
assert.ok(html.includes('window.addEventListener("pagehide", function () { if (statsDirty) { statsDirty = false; saveStats(); } });'));
assert.ok(!html.includes('window.addEventListener("pagehide", saveStats);'));
// Round 9909 (w18): the cross-tab property is driven, not string-matched. Round 9904 replaced the expression this
// line used to look for when it made a removal win over the other tab's next save, so the string is gone while the
// property got stronger. tests/round9909-the-stats-cross-tab-listener-four-cases.browser.cjs drives the four cases:
// a write is adopted and repaints, a removal empties the numbers and the merge base, an unrelated key does nothing,
// and a tab with unsaved watch time keeps its own numbers.
console.log('round272 fix2 ok');
// Fix 3: changing blocked channels keeps the title words.
// Round 16765 (w14): this pinned the one-line shape `... prefs.r271 = o; savePrefs(); }`. A later round made the helper
// return the save result (`return savePrefs();`), so the exact line the guard looked for was gone while the contract it
// was written for - keep the other prefs, clean the incoming block, write them, save - held. The body is read now.
{
  const i = html.indexOf('function put(arr)');
  assert.ok(i > 0, 'the blocked-channel put helper exists');
  const end = html.indexOf('\n', i);
  const body = html.slice(i, end > i ? end : i + 500);
  assert.ok(body.includes('cleanR271(prefs.r271)'), 'the helper keeps the other prefs it holds');
  assert.ok(body.includes('o.block = cleanR271({ block: arr }).block'), 'the incoming block is cleaned');
  assert.ok(body.includes('prefs.r271 = o'), 'the cleaned value is written back');
  assert.ok(body.includes('savePrefs()'), 'the write is saved');
}
assert.ok(!html.includes('prefs.r271 = cleanR271({ block: arr })'));
console.log('round272 fix3 ok');
// New 1: Favourites feed pick rule (least recently played favourite, never-played first, not queued, not playing).
{
  // Round 322 fix: the slice used to run to qFeedPull, but rounds 311 and 320 added the
  // playlist-feed and channel-feed blocks in between, whose eval-time code (a $() chip
  // lookup and an Object.assign(TR_MSG, ...)) dies in this bare context before any
  // assertion runs. This test only exercises qFavPeek272, so stop the slice right after
  // it, at the round 311 block's leading comment.
  const vm = require('node:vm'); const a = html.indexOf('function qFavPeek272()'); const b = html.indexOf('// Round 311 new 1: the chosen playlist', a);
  // Round 318 fix 2: round 316 made the feed skip never-suggest videos via neverHas316,
  // which this context never defined, so the test died with ReferenceError before
  // asserting anything. Mirror the app's helper and cover the skip itself.
  const ctx = vm.createContext({ prefs: { r271: { favFeed: true }, never316: [] }, curId: 'cccccccccc1', lib: { favs: [{ id: 'aaaaaaaaaa1' }, { id: 'bbbbbbbbbb1' }, { id: 'cccccccccc1' }, { id: 'dddddddddd1' }], hist: [{ id: 'bbbbbbbbbb1' }, { id: 'aaaaaaaaaa1' }], queue: [] }, findIn(l, id) { return l.findIndex(x => x.id === id); }, neverHas316(id) { return ctx.prefs.never316.indexOf(id) >= 0; } });
  vm.runInContext(html.slice(a, b), ctx);
  assert.equal(ctx.qFavPeek272(), 100003); // d: never played
  ctx.prefs.never316.push('dddddddddd1'); assert.equal(ctx.qFavPeek272(), 100000); // d flagged: a is oldest in history
  ctx.prefs.never316.length = 0;
  ctx.lib.queue.push({ id: 'dddddddddd1' }); assert.equal(ctx.qFavPeek272(), 100000); // a: oldest in history (index 1)
  ctx.prefs.r271.favFeed = false; assert.equal(ctx.qFavPeek272(), -1);
}
console.log('round272 new1 ok');
// Fix 4: r271 must be a default pref so an import on a fresh device restores it.
assert.ok(html.includes('r271: { block: [], words: [], favFeed: false, feedMax: 0 }, '));
console.log('round272 fix4 ok');
// New 2: Feed limit counts pulls, stops at the limit, resets when a video outside the feed loads.
{
  const vm = require('node:vm'); const a = html.indexOf('var feedCount272 = 0'); const b = html.indexOf('// Speed keys (round 148)', a);
  assert.ok(a > 0 && b > a);
  const toasts = []; let listener = null;
  // Round 474 fix 2: round 471's search-feed block landed inside this slice and runs
  // document.createElement, qFeedBtn, $ and window at eval time, so the test died with
  // "document.createElement is not a function" before asserting anything (the same class
  // of harness break rounds 318 and 322 patched). Stub the DOM surface it touches.
  const elStub = () => ({ type: '', className: 'chip', id: '', textContent: '', style: {}, dataset: {}, setAttribute() {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, appendChild() {}, parentNode: { insertBefore() {} }, nextSibling: null });
  // Round 322 fix: the slice now also covers round 320's channel-feed block, whose
  // Object.assign(TR_MSG, ...) runs at eval time, so the test died with
  // ReferenceError: TR_MSG is not defined before asserting anything (the same class of
  // harness break round 318 fix 2 patched for neverHas316). Mirror a plain TR_MSG object.
  // Round 322 fix, part 2: the same slice ends with round 320's chip-building IIFE, which
  // reads qPlBtn311 (declared in round 311's block, outside the slice). Mirroring it as
  // null makes the IIFE return early, exactly like a page without that chip.
  // Round 11211 (w19): round 11004's rollback path names the video it queued (customName480), so this bare context died
  // with ReferenceError before asserting anything - the same class of harness break rounds 318, 322 and 474 patched. The
  // app's helper returns a person's custom name for a video id or an empty string, which the callers fall back from.
  // What the mirror costs, said plainly: with customName480 stubbed here, this test can no longer notice if the page
  // loses that helper - it would return '' and pass. Its existence is not pinned by any static guard (nothing matches
  // "function customName480" in tests/); what covers it is the browser path, tests/round10048-the-labels-name-the-video-
  // the-row-names.browser.cjs, which renames a video through the app and reads the labels back.
  const ctx = vm.createContext({ TR_MSG: {}, qPlBtn311: null,
  // Round 14105: the feed reads the page's own cap, so the sandbox gets the number the page declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]), customName480: () => '', prefs: { r271: { favFeed: true, feedMax: 3 }, laterFeed: false, never316: [] }, neverHas316(id) { return ctx.prefs.never316.indexOf(id) >= 0; }, curId: 'x', lib: { favs: Array.from({ length: 8 }, (_, i) => ({ id: 'fav' + i + 'aaaaaaa'.slice(0, 7), title: 't' + i })), hist: [], queue: [], later: [] }, findIn(l, id) { return l.findIndex(x => x.id === id); }, saveLib() {}, renderLib() {}, toast(m) { toasts.push(m); }, T: x => x, laterSnoozed: () => false, setTimeout: f => f(), document: { addEventListener(n, f) { listener = f; }, createElement() { return elStub(); } }, qFeedBtn: elStub(), $: function () { return null; }, window: { __relang: [], addEventListener() {} } });
  vm.runInContext(html.slice(a, b), ctx);
  for (let i = 0; i < 3; i++) { assert.equal(ctx.qFeedPull(), true); ctx.curId = ctx.lib.queue[ctx.lib.queue.length - 1].id; listener(); }
  assert.equal(ctx.qFeedPull(), false); assert.ok(toasts.some(t => t === 'Feed stopped after {n} videos.'.replace('{n}', 3)));
  ctx.curId = 'user-picked'; listener(); assert.equal(ctx.qFeedPull(), true); // picking a video yourself starts again
  ctx.prefs.r271.feedMax = 0; for (let i = 0; i < 3; i++) assert.equal(ctx.qFeedPull(), true); // no limit
}
console.log('round272 new2 ok');
