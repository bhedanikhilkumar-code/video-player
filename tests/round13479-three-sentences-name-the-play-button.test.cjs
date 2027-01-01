// Round 13479 (w17), rows 2, 3 and 4 of the control-label sweep: three sentences tell the reader to press "play" and
// name the button प्ले / પ્લે, which is the English word written in the reader's script. The button shows चलाएं / ચલાવો,
// so the name in the sentence is not a name on the page.
//
// The guard spells neither word itself: it reads the Play button's own row for the label and each sentence's row, so the
// three sentences can only pass by naming the button the way the button names itself. It fails when either language uses
// the transliteration, and it fails when either language names something else entirely.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const ROW = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]) });
const byKey = (prefix) => rows.find((r) => r.key.startsWith(prefix));

const button = rows.find((r) => r.key === 'Play');
assert.ok(button, 'the Play button has no row of its own, so there is no label to agree with');
// the transliteration, which is what the sentences said: the English name in the reader's own script
const TRANSLIT = { hi: 'प्ले', gu: 'પ્લે' };

const SENTENCES = [
  'Load a video and press play first.',
  'Pick where this video starts and ends.',
  'The player row carries many chips.',
];

const problems = [];
for (const prefix of SENTENCES) {
  const row = byKey(prefix);
  assert.ok(row, 'the sentence row is gone; this guard names it, so it has to move with it: ' + JSON.stringify(prefix));
  for (const lang of ['hi', 'gu']) {
    const text = row[lang];
    const shown = button[lang];
    const script = lang === 'hi' ? '\u0900-\u097F' : '\u0A80-\u0AFF';
    const asWord = new RegExp(TRANSLIT[lang] + '(?![' + script + '])');
    if (asWord.test(text)) {
      problems.push(lang + ' names the button ' + JSON.stringify(TRANSLIT[lang]) + ' while the button shows ' + JSON.stringify(shown) + ': ' + JSON.stringify(row.key.slice(0, 60)));
    } else if (!text.includes(shown)) {
      problems.push(lang + ' does not name the button with the words the button shows (' + JSON.stringify(shown) + '): ' + JSON.stringify(row.key.slice(0, 60)));
    }
  }
}
assert.deepEqual(problems, [], 'the three sentences must name the Play button the way the button names itself:\n  ' + problems.join('\n  '));
console.log('Round 13479: three sentences name the Play button as ' + JSON.stringify(button.hi) + ' / ' + JSON.stringify(button.gu) + ', the same words the button shows');
