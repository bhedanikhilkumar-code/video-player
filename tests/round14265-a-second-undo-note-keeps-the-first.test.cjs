/* Round 14265 (w12): a displaced undo offer goes behind the newer one, not into the bin.
 *
 * The browser guard drives it. This one holds the source: the chip carries its own offer (message, undo function, done
 * message), a displaced offer is pushed onto the note queue as a keep note with the same function, and the queue's cap is
 * still enforced so the stack cannot grow without bound. */
const assert = require('node:assert/strict');
// Round 9351: the assembled page is the thing under test - index.html alone is a page with no script in it once the app
// lives in its own file - so it comes from the helper every source reader uses.
const app = require('./page-source.cjs')();

// the chip remembers its own offer
assert.ok(app.includes('b._undoOffer14265 = { msg: msg, undoFn: undoFn, doneMsg: doneMsg, spent: false };'),
  'the Undo chip carries its own offer');
// a displaced offer is queued, with the same function, as a keep note, before the paint clears the chip
const tu = app.slice(app.indexOf('function toastUndo(msg, undoFn, doneMsg)'), app.indexOf('function toastUndo(msg, undoFn, doneMsg)') + 2500);
assert.ok(/carried14265/.test(tu), 'the undo toast looks for the offer already on the line');
assert.ok(/toastQueue9263\.push\(\{ msg: offer14265\.msg, ms: 10000, keep: true/.test(tu), 'and puts it back on the note queue as a keep note');
assert.ok(/attachUndo9075\(offer14265\.msg, offer14265\.undoFn, offer14265\.doneMsg\)/.test(tu), 'whose turn re-attaches the same undo');
assert.ok(/while \(toastQueue9263\.length > TOAST_CAP9263\) toastDropOldest9263\(\)/.test(tu), 'and the queue cap still bounds the stack');
assert.ok(tu.indexOf('carried14265') < tu.indexOf('toast(msg, 10000'), 'the stash happens before the paint that clears the chip');
console.log('PASS a displaced undo offer is stashed before the paint clears it, queued with its own function as a keep note, and the cap still bounds the stack');
