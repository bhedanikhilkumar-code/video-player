/* ROUNDMARK (w11): clearing a history of one entry asks "Clear the history? 1 entries will be removed."
   The clear-history confirm builds its question from T("Clear the history? {n} entries will be removed.") with {n} replaced by
   lib.hist.length, and it has no singular form, so one entry reads "1 entries". The confirm itself belongs to w19's dialog from
   14037 - this round only gives its question the one-entry form, and does not touch the dialog or its wording.
   The guard asks the call site and the rows together: the branch must exist and the sentence it prints must have its Hindi and
   Gujarati rows, so it cannot pass on a branch that prints a key with no row. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const src = require('./page-source.cjs')();
const SINGULAR = 'Clear the history? 1 entry will be removed.';
const PLURAL = 'Clear the history? {n} entries will be removed.';
const BRANCH = 'lib.hist.length===1?T("Clear the history? 1 entry will be removed.")';

const OLD = 'vpConfirm(T("Clear the history? {n} entries will be removed.").replace("{n}", lib.hist.length), T("Clear"))';
assert.equal(OLD.indexOf(BRANCH) >= 0, false, 'the fixture: a confirm without the one-entry branch is reported');
const NEW = 'vpConfirm(lib.hist.length===1?T("Clear the history? 1 entry will be removed."):T("Clear the history? {n} entries will be removed.").replace("{n}", lib.hist.length), T("Clear"))';
assert.equal(NEW.indexOf(BRANCH) >= 0, true, 'and the fixed confirm passes');

assert.ok(src.indexOf(BRANCH) >= 0, 'clearing one entry says "1 entries will be removed" - the confirm needs a one-entry question');
assert.ok(src.indexOf('vpConfirm(') > 0, 'the confirm dialog is still the one w19 shipped, not a second one');

const row = new RegExp('"' + SINGULAR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":\\s*\\["([^"]+)",\\s*"([^"]+)"\\]');
const m = src.match(row);
assert.ok(m, 'the one-entry question has its Hindi and Gujarati rows');
assert.match(m[1], /[\u0900-\u097F]/, 'the Hindi row is Hindi: ' + m[1]);
assert.match(m[2], /[\u0A80-\u0AFF]/, 'the Gujarati row is Gujarati: ' + m[2]);
assert.ok(src.indexOf('"' + PLURAL + '"') > 0, 'the counted question is still there for two or more');
console.log('ROUNDMARK: one entry reads "Clear the history? 1 entry will be removed." and two or more keep the counted question');
