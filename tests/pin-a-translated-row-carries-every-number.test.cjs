// Round 16273 (w2): every sentence the app can show in Hindi or Gujarati sits in TR_MSG as one row - the English key, the
// Hindi string and the Gujarati string - and a number that lives in the English sentence has to live in both translations.
// The fleet has paid for this by hand more than once: rounds 16185, 16191, 16230 and 16236 each chased rows that had lost
// a word or a count, one row at a time, because nothing could read all of them at once. This reads them all.
//
// The rule is one way only on purpose. A translation may write a number as words ("one hour" -> "1 घंटा") or convert a
// unit the way Indian English does (16 million -> 1.6 crore), so a row is allowed MORE numbers than its English sentence.
// What it may never do is carry FEWER: that is a count, a limit or a size quietly missing for the person reading it.
// HTML entities are stripped first, because "&#39;" is an apostrophe and not the number 39.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = /<script src="(app-1\.[0-9a-f]+\.js)"/.exec(html);
assert.ok(bundle, 'premise: index.html names the app-1 bundle the page loads');

const text = fs.readFileSync(path.join(root, bundle[1]), 'utf8');
const ROW = /"((?:[^"\\]|\\.)*)"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = new Map();
let m;
while ((m = ROW.exec(text))) {
  let k, hi, gu;
  try {
    k = JSON.parse('"' + m[1] + '"');
    hi = JSON.parse('"' + m[2] + '"');
    gu = JSON.parse('"' + m[3] + '"');
  } catch (e) { continue; }
  if (!rows.has(k)) rows.set(k, { k, hi, gu });
}
assert.ok(rows.size > 5000, 'premise: the bundle carries the whole translation table, it read ' + rows.size + ' row(s)');

const digits = (s) => (String(s).replace(/&#\d+;/g, ' ').match(/\d+/g) || []);
const short = [];
let withNumbers = 0;
for (const r of rows.values()) {
  const en = digits(r.k);
  if (!en.length) continue;
  withNumbers++;
  const hi = digits(r.hi);
  const gu = digits(r.gu);
  if (hi.length < en.length) short.push({ lang: 'Hindi', en: r.k, got: r.hi, want: en, have: hi });
  if (gu.length < en.length) short.push({ lang: 'Gujarati', en: r.k, got: r.gu, want: en, have: gu });
}
assert.equal(short.length, 0, 'a translated row must carry every number its English sentence states, and ' + short.length +
  ' row(s) do not: ' + JSON.stringify(short.slice(0, 3).map((s) => ({ lang: s.lang, en: s.en.slice(0, 90), want: s.want, have: s.have }))));

console.log('PASS every one of the ' + rows.size + ' translation rows carries its numbers: ' + withNumbers +
  ' rows state a number in English and all ' + (withNumbers * 2) + ' Hindi and Gujarati strings carry at least as many (bundle ' + bundle[1] + ')');
