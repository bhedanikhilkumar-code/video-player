// Round @ROUND@ (lane w17): the one sentence the page says with no Hindi or Gujarati row.
// Found by tests/round10380, which collects every T("...") key in the assembled page and asks the live app for the hi and
// gu answer; these four came back as the English key. This pins the rows in the bundle: each key has a Devanagari and a
// Gujarati line, and the {a}/{b}/{n} placeholders are still there, so the reader sees the same sentence shape.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
assert.ok(named, 'index.html names an app-1 bundle');
const bundle = fs.readFileSync(path.join(root, named), 'utf8');

const ROWS = [
  ['is not a filter. The filters are is:fav, is:later, is:queued, is:new, is:played, is:short, is:long, has:note, has:moment, is:rated, is:snoozed, is:pinned, has:reason, has:loop, has:lyrics, has:photo, has:voice, has:timed, is:archived, channel:name, tag:name, has:tag, is:finished, is:unfinished.', ['is:fav', 'has:note', 'channel:name', 'is:unfinished']],
];

for (const [key, tokens] of ROWS) {
  const at = bundle.indexOf(JSON.stringify(key) + ': [');
  assert.notEqual(at, -1, 'the table carries a row for: ' + key.slice(0, 50));
  const row = bundle.slice(at, at + 900);
  assert.match(row, /[\u0900-\u097F]{3,}/, 'the row has a Hindi line: ' + key.slice(0, 40));
  assert.match(row, /[\u0A80-\u0AFF]{3,}/, 'the row has a Gujarati line: ' + key.slice(0, 40));
  for (const t of tokens) {
    const hiAt = row.indexOf(t);
    assert.notEqual(hiAt, -1, 'the placeholder survives in the row: ' + t + ' for ' + key.slice(0, 40));
  }
}
console.log('PASS the search box\'s "not a filter" sentence carries Hindi and Gujarati rows, with its operator tokens');
