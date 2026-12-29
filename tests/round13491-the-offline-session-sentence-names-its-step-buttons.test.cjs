// Round 13491 (w17), row 6 of the control-label sweep: "Offline session opened. Use Previous and Next in the local
// player. Press Play when ready." named the two step buttons पिछला and अगला in Hindi and પાછલું and આગળનું in Gujarati,
// while the buttons show पीछे / आगे and પાછળ / આગળ. Its Play mention is already right, which is why the sweep found this
// row by its step buttons and not by Play.
//
// The guard reads each button's own row for its label and the sentence's row for its words, and fails when either
// language names either button with anything but the label. The wrong-word test runs first, because આગળનું contains આગળ
// and a label-presence check alone would call that row right.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const ROW = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]) });

const SENTENCE = 'Offline session opened. Use Previous and Next in the local player. Press Play when ready.';
const row = rows.find((r) => r.key === SENTENCE);
assert.ok(row, 'the offline-session sentence is gone; this guard names it, so it has to move with it');

const CONTROLS = [
  { key: 'Back', wrong: { hi: 'पिछला', gu: 'પાછલું' } },
  { key: 'Next', wrong: { hi: 'अगला', gu: 'આગળનું' } },
];
const problems = [];
for (const c of CONTROLS) {
  const button = rows.find((r) => r.key === c.key);
  assert.ok(button, 'the ' + c.key + ' button has no row of its own, so there is no label to agree with');
  for (const lang of ['hi', 'gu']) {
    const text = row[lang];
    const shown = button[lang];
    const script = lang === 'hi' ? '\u0900-\u097F' : '\u0A80-\u0AFF';
    const wrong = new RegExp(c.wrong[lang] + '(?![' + script + '])');
    if (wrong.test(text)) {
      problems.push(lang + ' names the ' + c.key + ' button ' + JSON.stringify(c.wrong[lang]) + ' while the button shows ' + JSON.stringify(shown) + ': ' + JSON.stringify(text));
    } else if (!text.includes(shown)) {
      problems.push(lang + ' does not name the ' + c.key + ' button with the words the button shows (' + JSON.stringify(shown) + '): ' + JSON.stringify(text));
    }
  }
}
assert.deepEqual(problems, [], 'the sentence must name the Previous and Next buttons the way the buttons name themselves:\n  ' + problems.join('\n  '));
console.log('Round 13491: the offline-session sentence names its step buttons with the words the buttons show, in both languages');
