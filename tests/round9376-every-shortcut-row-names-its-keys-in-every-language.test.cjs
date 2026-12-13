// Round 9376: a shortcut row names the same keys in Hindi and Gujarati as it does in English.
//
// A row whose translation drops the key leaves a Hindi reader looking at a sentence with no way to find the key - the
// sheet is a reference, and the key name is the part that has to survive translation. This is a guard, not a fix: the
// sheet is correct today (one row's bold text is a button name, "Next end", and is skipped by the key rule below). It
// reads index.html as text, the way round 9196 reads the storage card's names, so it needs no browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// The keys the sheet can name: one character, an F-key, a modifier combination, or one of the named keys.
const KEY = /^(?:.|F\d{1,2}|(?:Shift|Ctrl|Alt|Cmd)\s*\+\s*.+|Home|End|Insert|Space|Esc|Page Up|Page Down|Next end)$/;
const isKey = (token) => KEY.test(token.trim()) && !/^Next end$/.test(token.trim());

const rows = {};
for (const m of html.matchAll(/<li id="(sc\d+)">(.*?)<\/li>/gs)) rows[m[1]] = m[2];
assert.ok(Object.keys(rows).length > 50, 'the sheet has its rows (' + Object.keys(rows).length + ')');

const translated = {};
for (const m of html.matchAll(/\["#(sc\d+)", "((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)"\]/g)) translated[m[1]] = { hi: m[2 + 1] };
for (const m of html.matchAll(/"(#sc\d+)": "((?:[^"\\]|\\.)*)"/g)) translated[m[1].slice(1)] = Object.assign({}, translated[m[1].slice(1)], { gu: m[2] });

// A key written as a JS escape (\\ for the backslash row) is compared as the one character a person sees.
const boldKeys = (text) => [...text.matchAll(/<b>(.*?)<\/b>/g)]
  .map((m) => m[1].trim().replace(/\\\\/g, '\\'))
  .filter(isKey)
  .sort();
const problems = [];
for (const id of Object.keys(rows)) {
  const en = boldKeys(rows[id]);
  if (!en.length) continue;
  const t = translated[id];
  if (!t || t.hi === undefined || t.gu === undefined) { problems.push(id + ': no Hindi or Gujarati row'); continue; }
  const hi = boldKeys(t.hi), gu = boldKeys(t.gu);
  if (hi.join('|') !== en.join('|')) problems.push(id + ': Hindi names ' + JSON.stringify(hi) + ', English names ' + JSON.stringify(en));
  if (gu.join('|') !== en.join('|')) problems.push(id + ': Gujarati names ' + JSON.stringify(gu) + ', English names ' + JSON.stringify(en));
}

assert.deepEqual(problems, [], 'every shortcut row names the same keys in Hindi and Gujarati');
console.log('Round 9376: ' + Object.keys(rows).length + ' shortcut rows name the same keys in all three languages');
