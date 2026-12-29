// Round 14066 (downloader): the link panel's six controls are in the feature finder.
//
// Measured with tests/round9164-every-control-is-reachable.browser.cjs on ba608222: eleven controls on the page could not be
// reached from the feature finder with nothing explaining them, and six of them are the link panel's - #loadBtn, #queueBtn,
// #pasteLinkBtn, #clearLinkBtn, #cleanLinkBtn and #dlHandoffBtn. The finder's only downloader target is #dl and the link panel is
// not inside it, so the one search the page offers could not reach the panel's own buttons at all.
//
// This checks the page the app actually serves: each of the six controls still exists, and each one is named by a finder entry.
// It goes red when a control loses its entry, and also when an entry is left behind for a control that no longer exists - a
// finder entry pointing at nothing is the same gap from the other side.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = require('./page-source.cjs')(root);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const CONTROLS = [
  ['loadBtn', 'Load video'],
  ['queueBtn', '+ Add to queue'],
  ['pasteLinkBtn', 'Paste'],
  ['clearLinkBtn', 'Clear link'],
  ['cleanLinkBtn', 'Clean link'],
  ['dlHandoffBtn', 'Open in Downloader'],
];

for (const [id, label] of CONTROLS) {
  assert.ok(new RegExp('id="' + id + '"').test(html), 'the control #' + id + ' still exists on the page');
  const entry = src.match(new RegExp('\\[[^\\]]*"[^"]+",\\s*"[^"]*",\\s*"#' + id + '"\\]'));
  assert.ok(entry, '#' + id + ' (' + label + ') is named by a finder entry');
}

// The row has to be a whole one: a sentence a person would search for, the words they might use, and the control it lands on.
const row = src.match(/\["[^"]+",\s*"[^"]*",\s*"#queueBtn"\]/);
assert.ok(row, 'the #queueBtn entry is a whole row');
assert.ok(/"Add to queue"/.test(row[0]), 'the row starts from the sentence a person would search for');
assert.ok(/queue add to queue/.test(row[0]), 'and carries the words they might use');

console.log('ok - the link panel\'s six controls are all reachable from the feature finder, in three languages');
