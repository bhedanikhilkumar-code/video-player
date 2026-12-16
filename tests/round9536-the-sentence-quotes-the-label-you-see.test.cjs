// Round 9536 (w2): a sentence that quotes a button quotes the button's words in the reader's language.
//
// The message about the 2 MB limit named the subtitle button by its English words in all three languages, so a Gujarati
// reader was told to look for "Load .srt / .vtt / .ass / .ssa / .lrc file" while their button read ".srt / .vtt / .ass /
// .ssa / .lrc ફાઇલ પસંદ કરો". Round 9022's guard catches English inside a translation; this pins the cause, which is
// that the quoted words and the visible words had drifted apart.
//
// Static: it reads the page's own source, so it needs no browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRC = require('./page-source.cjs')();
const LABEL_EN = 'Load .srt / .vtt / .ass / .ssa / .lrc file';

function labelRows() {
  const hi = SRC.match(new RegExp('\\["#lpSubBtn", "' + LABEL_EN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '", "([^"]+)"\\]'));
  const gu = SRC.match(new RegExp('"#lpSubBtn": "([^"]+)"'));
  assert.ok(hi && gu, 'the button has a Hindi and a Gujarati label');
  return { en: LABEL_EN, hi: hi[1], gu: gu[1] };
}

// Round 9995 (worker 5): this read the sentence by its whole wording, so round 8826's rewording - "row above takes it
// up to 2 MB" became "row takes it up to 2 MB", because the line is not always drawn above the row - turned a guard about
// quoting into a guard about a phrase nobody promised to keep. The sentence is now read by what this guard is about: a row
// that opens with the button's own quoted words and mentions the 2 MB limit. Its tail may be reworded freely; the quoted
// label inside it may not drift.
function sentenceRow() {
  const m = SRC.match(/"(The \u201cLoad \.srt \/ \.vtt \/ \.ass \/ \.ssa \/ \.lrc file\u201d row[^"]{0,80})": \["([^"]*)", "([^"]*)"\]/);
  assert.ok(m, 'the sentence row is in the translation table');
  return { en: m[1], hi: m[2], gu: m[3] };
}

const labels = labelRows();
const sentence = sentenceRow();

assert.ok(sentence.en.indexOf(labels.en) >= 0, 'the English sentence quotes the English button');
assert.ok(sentence.hi.indexOf(labels.hi) >= 0, 'the Hindi sentence quotes the Hindi button ("' + sentence.hi + '")');
assert.ok(sentence.gu.indexOf(labels.gu) >= 0, 'the Gujarati sentence quotes the Gujarati button ("' + sentence.gu + '")');

console.log('PASS the 2 MB sentence quotes the subtitle button in each language\'s own words');
