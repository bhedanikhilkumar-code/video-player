/* Round 9022: a Hindi or Gujarati row must not carry an English phrase that the app has a translation
   for. Round 8196 checks the control names inside sentences; this is the wider case - any capitalised
   English phrase inside a translation that is itself a key in the table, so a sentence cannot name a
   feature in English while the button for it is translated.

   Two allowlists, each entry carrying the reason the English is CORRECT, not a description of the
   phrase. A phrase that is in neither list fails the guard, so an unclassified one is a standing red
   rather than a silent pass. */
const assert = require('node:assert/strict');
const fs = require('node:fs');

const src = require('./page-source.cjs')();
const rowRe = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const rows = [];
let m;
while ((m = rowRe.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]), line: src.slice(0, m.index).split('\n').length });
// Round 9799 (w2): 611 rows are written with single quotes - the transcript and format card's rows among them - and this
// scan read only the double-quoted shape, so those rows were never checked for an English word the app has a translation
// for. Read here with the same rule and the same allowlists; the first run found "Play" left in English in both languages
// of one row, where the app has "Play": ["चलाएं", "ચલાવો"].
const sqRowRe = /'((?:[^'\\]|\\.){2,400})':\s*\[\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\]/g;
while ((m = sqRowRe.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]), line: src.slice(0, m.index).split('\n').length });
const keys = new Set(rows.map((r) => r.key));

// Names that are the same in every language because they are somebody else's name.
const BRANDS = {
  'YouTube': 'the name of the service, printed the same in every language',
  'MP3': 'the name of the audio format, printed the same in every language',
  'QR': 'the name of the code type, printed the same in every language',
  'HD': 'a video quality label the player prints as HD in every language',
  'PNG': 'the name of the image format, printed the same in every language',
  'CSV': 'the name of the spreadsheet format, printed the same in every language',
  'GIF': 'the name of the image format, printed the same in every language',
  'Wi-Fi': 'the name of the wireless standard, printed the same in every language',
  'JPEG': 'the name of the image format, printed the same in every language',
  'WebP': 'the name of the image format, printed the same in every language',
  'TXT': 'the name of the plain-text format, printed the same in every language',
  'URL': 'the word for a web address, printed the same in every language',
  'OK': 'a button label the browser or the keyboard prints in English, so the sentence must match it',
  'PDF': 'the name of the document format, printed the same in every language',
  'iOS': 'the name of the phone platform, printed the same in every language',
  'Android': 'the name of the phone platform, printed the same in every language',
  'Chrome': 'the name of the browser, printed the same in every language',
  'Safari': 'the name of the browser, printed the same in every language',
  'Firefox': 'the name of the browser, printed the same in every language',
  'Edge': 'the name of the browser, printed the same in every language',
  'HD Video Player': 'the app\'s own product name',
};

// Phrases the app itself keeps in English, with the reason that makes that correct.
const KEPT_ENGLISH = {
  'Nightcore': 'the app\'s own row for this speed preset says "Nightcore" in Hindi and Gujarati too, so the sentence matches its control',
  'BPM': 'a unit, printed as BPM in every language like min and hr',
  'Home': 'a keyboard key name, printed on the key itself in English',
  'End': 'a keyboard key name, printed on the key itself in English',
  'Question': 'a TSV column name, and the file format\'s columns are fixed in English so a spreadsheet can read it',
  'Answer': 'a TSV column name, fixed in English by the file format',
  'Video': 'a TSV column name, fixed in English by the file format',
  'Time': 'a TSV column name, fixed in English by the file format',
  'Lyrics': 'the literal tag text "(Lyrics)" being stripped from a saved title, not a label the app shows',
};

for (const [phrase, why] of [...Object.entries(BRANDS), ...Object.entries(KEPT_ENGLISH)]) {
  assert.ok(typeof why === 'string' && why.length > 15, 'the allowlist entry for ' + JSON.stringify(phrase) + ' needs a reason a reader can check, not a name');
}

// One row keeps an English word that is correct only there, so the exception is scoped to the row
// instead of widening the list for every other sentence.
const ROW_KEPT_ENGLISH = {
  "Use a Bluetooth or USB game controller to control playback. A: play/pause, B: mute, X: previous, Y: next, LB/RB: back/forward 10 seconds, D-pad: seek left/right and volume up/down, Start: full screen. Press any button once so the browser notices the controller.": {
    'Start': 'the Start button on a game controller, printed on the controller itself like the A, B, X and Y named in the same sentence',
  },
};
for (const [key, phrases] of Object.entries(ROW_KEPT_ENGLISH)) {
  assert.ok(keys.has(key), 'a row exception must name a row that exists: ' + JSON.stringify(key.slice(0, 50)));
  for (const [phrase, why] of Object.entries(phrases)) {
    assert.ok(typeof why === 'string' && why.length > 15, 'the row exception for ' + JSON.stringify(phrase) + ' needs a reason a reader can check');
  }
}

const found = [];
for (const r of rows) {
  for (const [lang, text] of [['hi', r.hi], ['gu', r.gu]]) {
    const phrases = text.match(/\b[A-Z][A-Za-z0-9'’-]*(?:\s+[A-Z0-9][A-Za-z0-9'’-]*)*\b/g) || [];
    for (const p of phrases) {
      if (p.length < 3 || !keys.has(p)) continue;
      if (BRANDS[p] || KEPT_ENGLISH[p]) continue;
      if (ROW_KEPT_ENGLISH[r.key] && ROW_KEPT_ENGLISH[r.key][p]) continue;
      found.push(lang + ' line ' + r.line + ': ' + JSON.stringify(p) + ' in ' + JSON.stringify(r.key.slice(0, 70)));
    }
  }
}
assert.deepEqual(found, [], 'translated rows carrying an English phrase the app has a translation for:\n  ' + found.join('\n  '));
console.log('Round 9022: ' + rows.length + ' rows read; every English phrase inside a translation is either translated or allowed with a reason');
