// Round 9809 (w2): the bookmarks export said its sentence in two languages at once.
//
// The message is assembled at the call site from fragments passed to one T() call:
//   T("Bookmarks file saved: " + (n === 1 ? "1 video" : "{n} videos") + " in " + (groups.length === 1 ? "1 folder" : "{m} folders"))
// Three of those fragments have no translation row - " in ", "1 folder", "{m} folders" - so a Hindi reader is shown
// "बुकमार्क फ़ाइल सेव हुई: 1 वीडियो in 1 folder". The four whole sentences that DO have rows and correct Hindi and Gujarati
// word order - "Bookmarks file saved: 1 video in 1 folder" and its three siblings - were dead rows nobody called.
//
// This guard is static on purpose: it asserts the call site passes whole sentences to T() and no fragment of the sentence
// through a concatenation, and that all four whole rows exist with both translations. It reads the page as the browser
// assembles it, like every static guard in this lane.
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const files = fs.readdirSync(root).filter((f) => /^app-[0-9]+\.[0-9a-f]+\.js$/.test(f)).sort().map((f) => path.join(root, f));
// Round 8514: the page goes through tests/page-source.cjs like every other source reader, so this list is the page a
// browser assembles rather than the source page with its script still external.
const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n') + '\n' + require('./page-source.cjs')();

// 1. the call site
const call = src.match(/bmExpMsg"\)\.textContent = ([^;]{0,400});/g) || [];
const exportCall = call.find((c) => /Bookmarks file saved/.test(c)) || '';
assert.ok(exportCall, 'the bookmarks export message is not where this round left it - re-read the call site');
if (/"\s*in\s*"/.test(exportCall) || /"\s*1 folder"/.test(exportCall) || /"\{m\} folders"/.test(exportCall)) {
  throw new Error('the bookmarks message is still assembled from fragments, so its middle stays English in Hindi: ' + exportCall.slice(0, 160));
}
if (!/n === 1/.test(exportCall) || !/groups\.length === 1/.test(exportCall)) {
  throw new Error('the bookmarks message no longer picks a sentence for each count: ' + exportCall.slice(0, 160));
}

// 2. the four whole sentences, each with both translations
for (const key of [
  'Bookmarks file saved: 1 video in 1 folder',
  'Bookmarks file saved: {n} videos in 1 folder',
  'Bookmarks file saved: 1 video in {m} folders',
  'Bookmarks file saved: {n} videos in {m} folders',
]) {
  const row = src.match(new RegExp('"' + key.replace(/[{}]/g, '\\$&') + '":\\s*\\[\\s*"([^"]+)"\\s*,\\s*"([^"]+)"\\s*\\]'));
  assert.ok(row, 'no row for ' + JSON.stringify(key));
  assert.ok(/[\u0900-\u097F]/.test(row[1]), 'the Hindi row for ' + JSON.stringify(key) + ' is not Hindi');
  assert.ok(/[\u0A80-\u0AFF]/.test(row[2]), 'the Gujarati row for ' + JSON.stringify(key) + ' is not Gujarati');
}
console.log('PASS the bookmarks message is one whole sentence per count, in all three languages');
