#!/usr/bin/env python3
# Round 13931 (w11, tooling): the T-key guard asks for a row, not for the absence of a plus.
import io, sys

BODY = r'''/* Round 8148 (w2), rewritten in round 13931 (w11): a translation key has to be the sentence, because T() looks a key up
   exactly - no trim, no fallback, no partial match. The old rule flagged every T() call whose argument had a top-level +,
   which is not the same thing: a call that assembles its argument from literals and named caps produces a string, and if
   that string is exactly a row, the lookup succeeds and the sentence translates. Measured at the rewrite: 143 such calls in
   the page, 142 of them resolve to a row that exists, and the one that does not resolve is the from/to heading below. So
   the old rule was red about 143 working sentences, and that red sent a lane off to write rows that were never missing.

   The rule now: resolve the argument from its literals and from every named cap read out of the source, then require that
   the assembled sentence IS a row. Anything still unresolved (a runtime number such as n, added or full7398) is listed on
   its own - never counted as passing. A composition that resolves to a sentence with no row fails here.

   It is still a source check: it says nothing about whether the file runs, and it does not see a key composed somewhere
   else and passed in as a variable, or a sentence built outside a T() call and never translated at all. */
const assert = require('node:assert/strict');

const KNOWN_UNRESOLVED = [
  { arg: "from+' to '+to", what: 'the from/to heading - two values joined for a heading, not a sentence' },
];

// Every NAME = <number> in the source, first value wins: the caps are constants, so a composition over them is a fixed
// sentence and can be checked against the rows.
function capsFrom(src) {
  const caps = {};
  for (const m of src.matchAll(/\b([A-Z][A-Z0-9_]{2,})\s*=\s*(\d{1,5})\b/g)) if (!(m[1] in caps)) caps[m[1]] = m[2];
  return caps;
}

// Every T( ... ) call whose argument has a top-level +.
function compositions(src) {
  const hits = [];
  let i = 0;
  while (true) {
    i = src.indexOf('T(', i);
    if (i < 0) break;
    if (i > 0 && /[\w$.]/.test(src[i - 1])) { i += 2; continue; }
    let depth = 0, j = i + 1, quote = null, plus = false;
    while (j < src.length) {
      const ch = src[j];
      if (quote) { if (ch === '\\') { j += 2; continue; } if (ch === quote) quote = null; }
      else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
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

function splitTop(arg) {
  const out = [];
  let cur = '', depth = 0, quote = null;
  for (let i = 0; i < arg.length; i++) {
    const ch = arg[i];
    if (quote) { cur += ch; if (ch === '\\') { cur += arg[++i]; continue; } if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === '+' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

// The assembled sentence, or null when a piece is not a literal or a known cap.
function resolve(arg, caps) {
  let text = '';
  for (const piece of splitTop(arg)) {
    let m;
    if ((m = piece.match(/^"([^"]*)"$/)) || (m = piece.match(/^'([^']*)'$/))) text += m[1];
    else if ((m = piece.match(/^T\("([^"]*)"\)$/))) text += m[1];
    else if (caps[piece] !== undefined) text += caps[piece];
    else return null;
  }
  return text;
}

const hasRow = (src, text) => {
  const esc = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('"' + esc + '"').test(src) || new RegExp("'" + esc + "'").test(src);
};

function check(src) {
  const caps = capsFrom(src);
  const hits = compositions(src);
  const withRow = [], noRow = [], unresolved = [];
  for (const h of hits) {
    const text = resolve(h.arg, caps);
    if (text === null) unresolved.push(h);
    else if (hasRow(src, text)) withRow.push({ line: h.line, text });
    else noRow.push({ line: h.line, text });
  }
  return { hits, withRow, noRow, unresolved };
}

// --- the fixture: a composition whose assembled sentence has no row must be reported, so this guard can go red ---------
const FIXTURE = 'var LATER_CAP = 50;\nfunction f() { return T("Nothing fits (" + LATER_CAP + ")."); }\n';
const fixture = check(FIXTURE);
assert.equal(fixture.hits.length, 1, 'the fixture holds one composition');
assert.equal(fixture.noRow.length, 1, 'a composition that resolves to a sentence with no row is reported');
assert.equal(fixture.noRow[0].text, 'Nothing fits (50).', 'the fixture resolves the cap from the source: ' + JSON.stringify(fixture.noRow));
assert.equal(fixture.unresolved.length, 0, 'the fixture resolves completely');
const FIXTURE_ROW = FIXTURE + 'TR_MSG["Nothing fits (50)."] = ["x", "y"];\n';
assert.equal(check(FIXTURE_ROW).noRow.length, 0, 'the same composition passes once its sentence is a row');

// --- the app ---------------------------------------------------------------------------------------------------------
const src = require('./page-source.cjs')();
const { hits, withRow, noRow, unresolved } = check(src);

console.log('round8148: compositions ' + hits.length
  + ', resolve to a row ' + withRow.length
  + ', resolve to no row ' + noRow.length
  + ', cannot resolve ' + unresolved.length);

assert.deepEqual(
  noRow.map((h) => 'line ' + h.line + '  T(' + h.text.slice(0, 120) + ')'),
  [],
  'a T() call assembles its key from pieces and the sentence it assembles has no row, so it stays English in Hindi and '
  + 'Gujarati - pass the whole sentence as the key and put the numbers in with placeholders'
);

const unexpected = unresolved.filter((h) => !KNOWN_UNRESOLVED.some((k) => h.arg === k.arg));
assert.deepEqual(
  unexpected.map((h) => 'line ' + h.line + '  T(' + h.arg.slice(0, 120) + ')'),
  [],
  'a T() call assembles its key from pieces this check cannot resolve (a runtime number), so nobody knows whether a row '
  + 'can match it - either build the sentence from a placeholder key, or name it in KNOWN_UNRESOLVED with the reason'
);
for (const k of KNOWN_UNRESOLVED) {
  assert.ok(unresolved.some((h) => h.arg === k.arg), 'the known call site is still there and still reads as documented: ' + k.what);
}
'''


def main():
    path = 'tests/round8148-t-keys-not-composed.test.cjs'
    with io.open(path, 'w', encoding='utf8', newline='\n') as f:
        f.write(BODY)
    print('apply: the T-key guard now resolves the assembled sentence and asks for a row')
    return 0


if __name__ == '__main__':
    sys.exit(main())
