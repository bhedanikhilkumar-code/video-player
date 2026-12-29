/* Round 14298 (w12): a row another tab saved right after this tab emptied a list stays saved.
 *
 * Measured on the base with two real tabs: remove the last favourite in tab A (the list is now empty, which the library
 * reads as a clear), then save the same video from history in tab B. Tab B writes the row and says "Added to favourites:
 * Gamma"; tab A's storage listener treats the arriving row as the one its clear removed and writes the store back without
 * it. The row is gone in both tabs under a note that promised it was saved.
 *
 * This guard holds the source of the fix: before the listener drops a cleared id out of the arriving copy, it asks whether
 * that copy was written by a tab that already knew about the clear (the clear is written into the store as cleared7472,
 * and a tab that saves afterwards carries the mark). A copy that carries the mark and holds the row again is a deliberate
 * re-add and is left alone; a copy from a tab that never saw the clear is still filtered, and the store is still told what
 * the clear said. */
const assert = require('node:assert/strict');
// Round 9351: the assembled page is the thing under test, so it comes from the helper every source reader uses.
const app = require('./page-source.cjs')();

const at = app.indexOf('var reassert7472 = false;');
assert.ok(at > 0, 'the storage listener still carries the reassert block this round edits');
const block = app.slice(at, at + 1400);
assert.ok(/seenBy14298/.test(block), 'the listener asks whether the arriving copy already knew about this clear');
assert.ok(block.indexOf('seenBy14298') < block.indexOf('var gone = libClearedIds7472[k]'),
  'and it asks before it drops a row the clear removed');
assert.ok(/if \(typeof seenBy14298 === "number" && seenBy14298 >= libClearedAt7472\[k\]\) return;/.test(block),
  'a copy written after the clear is not filtered, because a cleared row it holds again was put back on purpose');
assert.ok(/var kept = o\[k\]\.filter\(function \(x\) \{ return !\(x && x\.id && gone\.indexOf\(x\.id\) !== -1\); \}\);/.test(block),
  'a copy from a tab that never saw the clear is still filtered');
assert.ok(/localStorage\.setItem\(LIB_KEY, JSON\.stringify\(stRe7472\)\);/.test(app),
  'and the store is still told what the clear said');
console.log('PASS the listener drops a cleared row only out of a copy that never saw the clear, so a deliberate re-add in another tab is left alone');
