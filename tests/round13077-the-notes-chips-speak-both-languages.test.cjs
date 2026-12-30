// Round 13077 (w2, desk): the feature finder's two notes chips have a row in Hindi and in Gujarati.
//
// round468 audits that every name in the finder has a TR_MSG row. It was red on "Clear all notes with Undo" and "Copy all
// notes" - labels the notes card stopped using when it renamed its chips to "Clear all written notes" and "Copy all written
// notes", while the finder kept the old words. So the finder showed two entries whose labels fell back to English.
//
// This guard does not assert the words: it reads each notes chip's label out of the finder itself, then asserts the dictionary
// carries that label with BOTH rows - so a reword moves the guard with the app instead of reddening it, and a row that loses
// one language is caught.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const SELECTORS = ['#notesClearAllBtn', '#notesCopyAllBtn'];

const labelFor = (sel) => {
  const re = new RegExp('\\["((?:[^"\\\\]|\\\\.)+)"\\s*,\\s*"(?:[^"\\\\]|\\\\.)*"\\s*,\\s*"' + sel + '"\\]');
  const m = re.exec(src);
  return m ? m[1] : null;
};

const rowFor = (label) => {
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp('"' + esc + '"\\s*:\\s*\\[\\s*"((?:[^"\\\\]|\\\\.)*)"\\s*,\\s*"((?:[^"\\\\]|\\\\.)*)"\\s*\\]').exec(src);
  return m ? [m[1], m[2]] : null;
};

const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;

for (const sel of SELECTORS) {
  const label = labelFor(sel);
  assert.ok(label, 'the feature finder has no entry for ' + sel + ', so this guard is looking at nothing');
  const row = rowFor(label);
  assert.ok(row, 'the finder entry for ' + sel + ' ("' + label + '") has no dictionary row, so it falls back to English in Hindi and Gujarati');
  assert.ok(DEVANAGARI.test(row[0]), 'the row for "' + label + '" has no Hindi text: ' + JSON.stringify(row));
  assert.ok(GUJARATI.test(row[1]), 'the row for "' + label + '" has no Gujarati text: ' + JSON.stringify(row));
}

console.log('PASS both notes chips in the feature finder answer in Hindi and Gujarati');
