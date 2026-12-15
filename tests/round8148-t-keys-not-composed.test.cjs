/* Round 8148 (w2): a translation key has to be the sentence, because T() looks a key up exactly - no trim,
   no fallback, no partial match. A call that assembles its sentence from pieces and hands the result over
   therefore matches no row, and the sentence stays English in Hindi and Gujarati even though every piece of
   it was translated. That is exactly what happened on the export card (round 8145): two rows sat in the table
   and could not be reached.
   This guard finds the shape in the source: every T() call whose argument has a top-level + is listed, and the
   set must be exactly the two known ones - the bookmarks confirmation, whose four branches compose exactly the
   four rows written for it (pinned by round 8147), and the from/to label, which is two values joined for a
   heading and not a sentence at all. A new composition fails here, at the moment it is written.
   It is a source check: it says nothing about whether the file runs, and it does not see a key that is composed
   somewhere else and passed in as a variable, or a string built outside a T() call and never translated. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.VP_T_SCAN_FILE || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

// Known call sites, by their argument with whitespace collapsed, so a moved line is still recognised.
const KNOWN = [
  { what: 'the bookmarks saved confirmation, whose four branches compose exactly the four rows written for it (round 8147)', arg: '"Bookmarks file saved: " + (n === 1 ? "1 video" : "{n} videos") + " in " + (groups.length === 1 ? "1 folder" : "{m} folders")' },
  { what: 'the from/to heading label - two values joined, not a sentence', arg: "from+' to '+to" },
];

function composed() {
  const hits = [];
  let i = 0;
  while (true) {
    i = src.indexOf('T(', i);
    if (i < 0) break;
    if (i > 0 && (src[i - 1].isalnum?.() || /[\w$.]/.test(src[i - 1]))) { i += 2; continue; }
    let depth = 0, j = i + 1, quote = null, plus = false;
    while (j < src.length) {
      const ch = src[j];
      if (quote) {
        if (ch === '\\') { j += 2; continue; }
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') { depth--; if (depth === 0) break; }
      else if (ch === '+' && depth === 1) plus = true;
      j++;
    }
    if (plus) hits.push({ line: src.slice(0, i).split('\n').length, arg: src.slice(i + 2, j).replace(/\s+/g, ' ') });
    i += 2;
  }
  return hits;
}

const found = composed();
const unexpected = found.filter((h) => !KNOWN.some((k) => h.arg === k.arg));
assert.deepEqual(
  unexpected.map((h) => `index.html:${h.line}  T(${h.arg.slice(0, 120)})`),
  [],
  'a T() call assembles its key from pieces, so the row it was written for can never match it and the sentence stays English in Hindi and Gujarati - pass the whole sentence as the key and put the numbers in with placeholders'
);
for (const k of KNOWN) {
  assert.ok(found.some((h) => h.arg === k.arg), 'the known call site is still there and still reads as documented: ' + k.what);
}
console.log('Round 8148: no T() key is assembled from pieces - ' + found.length + ' composed calls, both known: ' + found.map((h) => 'line ' + h.line).join(', '));
