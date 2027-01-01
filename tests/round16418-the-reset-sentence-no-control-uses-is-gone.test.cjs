// Round 16418 (w2): two sentences promised a settings reset that no control on the page can make.
// Round 17572 (w29): the premise changed - round 16733 gave the reset a control (#resetAllBtn) and a table row for its
// confirm, so the sentence is live now and forbidding it everywhere was the guard lying about the app. What it holds
// instead: the sentence is carried only as the confirm a control opens, and in the bundle only as the row that
// translates it - dead text that promises a feature is still what this round is about.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const SAID = 'Reset all settings to their defaults';
const bundles = fs.readdirSync(root).filter((f) => /^app-[0-9]+\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundles.length >= 1, 'the page ships at least one bundle, the tree carries ' + bundles.length);
// Round 17642 (w17): the raw page comes through the helper too (round 9351's rule), so the path is built in one place.
const page = require('./page-source.cjs').raw(root);
const said = page.split(SAID).length - 1;
const asks = page.split('vpConfirm(T("' + SAID + '?').length - 1;
assert.ok(asks >= 1, 'the reset confirm is a sentence a control opens: vpConfirm(T("' + SAID + '?") is not in the page');
assert.equal(said, asks, 'the sentence is carried only as the confirm a control opens - the page carries it ' + said
  + ' time(s) and opens it ' + asks + ' time(s), so ' + (said - asks) + ' of them promise a reset nothing can make');
assert.ok(page.indexOf('getElementById("resetAllBtn")') >= 0,
  'the control that opens the confirm is on the page: no getElementById("resetAllBtn")');
assert.ok(page.indexOf('id="resetAllBtn"') >= 0, 'and the button it names is in the markup: no id="resetAllBtn"');
const app1 = bundles.filter((f) => f.indexOf('app-1.') === 0);
assert.equal(app1.length, 1, 'the tree carries exactly one app-1 bundle, it carries ' + app1.length);
const one = fs.readFileSync(path.join(root, app1[0]), 'utf8');
const rows = one.split(SAID).length - 1;
const table = (one.match(/"Reset all settings to their defaults\?[^"]*":\s*\[/g) || []).length;
assert.equal(rows, table, 'the bundle carries the sentence only as the table row that translates it: ' + rows
  + ' occurrence(s), ' + table + ' row(s) - anything else is a sentence with no caller');
assert.ok(one.indexOf('Remove older than:') >= 0, 'the message table is still there - "Remove older than:" is a live string in it');
assert.ok(one.indexOf('Clear this day') >= 0, 'and so is "Clear this day"');
console.log('PASS the reset sentence is carried only as the confirm a control opens and the row that translates it, and the live strings beside it are still there');
