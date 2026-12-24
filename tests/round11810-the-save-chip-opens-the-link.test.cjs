// Round 11810 (w2): the downloader's Save chip ran a check the app cannot make. Measured against the live server: /files/
// sends no Access-Control-Allow-Origin, so from the app's own origin both fetch HEAD and fetch GET fail with "Failed to
// fetch" - the check could never succeed, the click was swallowed by it, and the failure sentence sent the person to try
// again. The download itself worked all along because an <a download> navigation is not subject to CORS, which is why
// nobody noticed until they pressed Save.
//
// The chip follows its link now, and the sentence says what is true and what works. This guard holds both halves: the
// old promise is gone, the new sentences exist in English and in both languages, and the click is no longer prevented.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const rows = (page.match(/": \[\s*"/g) || []).length;
assert.ok(rows > 3000, 'premise: the assembled page carries the dictionary rows (' + rows + ' found)');

// 1. the promise that cannot be kept is gone, and nothing else promises it either.
assert.ok(!page.includes('Could not check the Save link. Try Save again.'),
  'the app no longer tells a person to retry a check it cannot make');
assert.ok(!page.includes('Check Save to try it.'),
  'the age warning no longer names a check that does not check');

// 2. the two sentences that do reach a person say what is true and what works.
const says = 'This app cannot look at the file on the server from here. Open the link to see whether it is still there.';
const age = 'Save link may have expired. Open it to see.';
for (const s of [says, age]) {
  assert.ok(page.includes(s), 'the sentence is in the app: ' + s);
  const at = page.indexOf('"' + s + '": [');
  assert.ok(at > 0, 'the sentence has a dictionary row: ' + s);
  const pair = page.slice(at, at + 700).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  assert.ok(pair, 'the row carries a Hindi and a Gujarati string: ' + s);
  assert.match(pair[1], /[\u0900-\u097F]/, 'the Hindi row is in Devanagari: ' + s);
  assert.match(pair[2], /[\u0A80-\u0AFF]/, 'the Gujarati row is in Gujarati script: ' + s);
}

// 3. the click is not swallowed any more: the link the chip carries is what downloads the file.
assert.ok(!/a\.addEventListener\("click", function \(e\) \{ e\.preventDefault\(\); saveQueued8878/.test(page),
  'the Save chip no longer prevents the click that opens the file');
