// Round 13446 (w17), from the control-label sweep: the hint that sends a reader to the collection editor named
// that button in English inside both of its sentences - "फिर उसपर Edit collection चुनें." and "પછી તેના પર Edit
// collection પસંદ કરો." - while the button itself shows "संग्रह बदलें" / "સંગ્રહ બદલો". A reader who does not read
// English cannot find the control the sentence tells them to use.
//
// This guard does not spell either word itself: it reads the button's own row for the label and the hint's row for the
// sentence, so the two can only agree by agreeing. It fails when either language names the button in English, and it
// fails when either language names it with a different word than the button shows, which is the wider half of the class
// (a translated synonym is invisible to a Latin-key scan).
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const ROW = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]) });

const HINT = 'No saved collection yet. Save your media queue as a collection first, then choose Edit collection on it.';
const BUTTON = 'Edit collection';

const hint = rows.find((r) => r.key === HINT);
assert.ok(hint, 'the collection hint row is gone; this guard names it, so it has to move with it');
const button = rows.find((r) => r.key === BUTTON);
assert.ok(button, 'the Edit collection button has no translation row, so there is no label to agree with');

const problems = [];
for (const [lang, shown] of [['hi', button.hi], ['gu', button.gu]]) {
  const text = hint[lang];
  if (text.includes(BUTTON)) {
    problems.push(lang + ' names the button in English (' + JSON.stringify(BUTTON) + ') while the button shows ' + JSON.stringify(shown) + ': ' + JSON.stringify(text));
  } else if (!text.includes(shown)) {
    problems.push(lang + ' does not name the button with the words the button shows (' + JSON.stringify(shown) + '): ' + JSON.stringify(text));
  }
}
assert.deepEqual(problems, [], 'the hint must name the button the page shows, in each language:\n  ' + problems.join('\n  '));
console.log('Round 13446: the collection hint names the button as ' + JSON.stringify(button.hi) + ' / ' + JSON.stringify(button.gu) + ', the same words the button shows');
