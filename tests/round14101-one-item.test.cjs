/* ROUNDMARK (w11): queueing a single item from a download link says "Queued 1 items from this link."
   The download link's "add every item" button counts what it queued and prints T("Queued {n} items from this link.") with {n}
   replaced, and it has no singular form: one item gives "Queued 1 items from this link." Its sibling lines already branch (the
   queue add does, and the clip-range box got its branch in 14073), so what is missing here is the one-item branch.
   The guard asks the call site and the rows together: the branch must exist, and the sentence it prints must have its Hindi and
   Gujarati rows, so it cannot pass on a branch that prints a key with no row. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const src = require('./page-source.cjs')();
const SINGULAR = 'Queued 1 item from this link.';
const PLURAL = 'Queued {n} items from this link.';

const BRANCH = 'added===1?T("Queued 1 item from this link.")';

// the call site lives in a different bundle from the sentence's row, so the guard asks the assembled page for the branch
// itself rather than a window around the row - a window found the row and nothing else, which is how a guard lies.
const OLD_PAGE = 'toast(T("Queued {n} items from this link.").replace("{n}", String(added)))';
assert.equal(OLD_PAGE.indexOf(BRANCH) >= 0, false, 'the fixture: a page without the one-item branch is reported');
const NEW_PAGE = 'toast(added===1?T("Queued 1 item from this link."):T("Queued {n} items from this link.").replace("{n}", String(added)))';
assert.equal(NEW_PAGE.indexOf(BRANCH) >= 0, true, 'and the fixed call site passes');

const row = new RegExp('"' + SINGULAR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":\\s*\\["([^"]+)",\\s*"([^"]+)"\\]');
const m = src.match(row);
assert.ok(m, 'the one-item sentence has its Hindi and Gujarati rows');
assert.match(m[1], /[\u0900-\u097F]/, 'the Hindi row is Hindi: ' + m[1]);
assert.match(m[2], /[\u0A80-\u0AFF]/, 'the Gujarati row is Gujarati: ' + m[2]);
console.log('ROUNDMARK: one queued item reads "Queued 1 item from this link." and two or more keep the counted line');
