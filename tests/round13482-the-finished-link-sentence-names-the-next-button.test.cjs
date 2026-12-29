// Round 13482 (w17), row 5 of the control-label sweep: "This link finished. Press Next for the next queued link." tells
// the Hindi reader to press अगला while the button shows आगे. The Gujarati sentence already says આગળ, which is the label.
//
// This is the row that proves the rule has two sides: one language is wrong and the other is right, so a guard that fails
// only when both disagree would pass it. The guard reads the Next button's own row for the label and the sentence's row
// for its words, and fails when either language names the button with anything but the label - including the case where
// one language is right and the other is not.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const ROW = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]) });

const button = rows.find((r) => r.key === 'Next');
assert.ok(button, 'the Next button has no row of its own, so there is no label to agree with');
const SENTENCE = 'This link finished. Press Next for the next queued link.';
const row = rows.find((r) => r.key === SENTENCE);
assert.ok(row, 'the sentence row is gone; this guard names it, so it has to move with it');

// the word the sentence used for the control, in each language, when it is not the label
const WRONG = { hi: 'अगला', gu: 'આગલું' };
const problems = [];
for (const lang of ['hi', 'gu']) {
  const text = row[lang];
  const shown = button[lang];
  const script = lang === 'hi' ? '\u0900-\u097F' : '\u0A80-\u0AFF';
  const wrong = new RegExp(WRONG[lang] + '(?![' + script + '])');
  if (wrong.test(text)) {
    problems.push(lang + ' names the button ' + JSON.stringify(WRONG[lang]) + ' while the button shows ' + JSON.stringify(shown) + ': ' + JSON.stringify(text));
  } else if (!text.includes(shown)) {
    problems.push(lang + ' does not name the button with the words the button shows (' + JSON.stringify(shown) + '): ' + JSON.stringify(text));
  }
}
assert.deepEqual(problems, [], 'the sentence must name the Next button the way the button names itself, in each language:\n  ' + problems.join('\n  '));
console.log('Round 13482: the finished-link sentence names the Next button as ' + JSON.stringify(button.hi) + ' / ' + JSON.stringify(button.gu) + ', the same words the button shows');
