// Round 13495 (w17): the class guard for a sentence that names a control with a word the control does not show.
//
// Round 8196 catches a control named in Latin script inside a hi/gu sentence, and 9022 catches a capitalised English phrase
// that has a translation. Neither can see a *translated* synonym: प्ले for चलाएं, अगला for आगे, પાછલું for પાછળ. The sweep
// found five rows that way, and rounds 13446, 13479, 13482 and 13495 fixed them. This is the guard that keeps them
// fixed and catches the next one.
//
// Two rules, both learned the hard way in those rounds:
//   1. The wrong-word test runs BEFORE the label test. આગળનું contains આગળ, so a guard that only asks "is the label in the
//      sentence" calls a row right while it names the button with a longer word.
//   2. A row fails when EITHER language disagrees. Row 5 was wrong in Hindi with the Gujarati side correct, and a guard
//      that failed only when both disagreed would have passed it.
//
// A word counts as naming a control only where a reader is told to use it: next to a press verb, or inside a comma list of
// chips. That is what keeps ordinary language out - "पिछली लिंक" is an adjective, and "કાઢી નાખો" is how Gujarati says
// "delete", not the name of a button.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const unesc = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\\'/g, "'");
const ROW = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const rows = [];
let m;
while ((m = ROW.exec(src))) rows.push({ key: unesc(m[1]), hi: unesc(m[2]), gu: unesc(m[3]) });
const labelOf = (key) => {
  const row = rows.find((r) => r.key === key);
  return row ? { hi: row.hi, gu: row.gu } : null;
};

// each control: the words a sentence has been seen to use for it instead of the label the button shows
const CONTROLS = [
  { key: 'Play', wrong: { hi: ['प्ले', 'चलाओ', 'चलाए', 'चलायें', 'चलाइए', 'बजाओ'], gu: ['પ્લે', 'રમાડો', 'વગાડો'] } },
  { key: 'Pause', wrong: { hi: ['रोको', 'रोकिए', 'पॉज़'], gu: ['રોકો', 'થોભો', 'પોઝ'] } },
  { key: 'Back', wrong: { hi: ['पिछला', 'पिछली', 'बैक'], gu: ['પાછલું', 'પાછલી', 'બેક'] } },
  { key: 'Next', wrong: { hi: ['अगला', 'अगली', 'नेक्स्ट'], gu: ['આગલું', 'આગલી', 'આગળનું', 'નેક્સ્ટ'] } },
];
const SCRIPT = { hi: '\u0900-\u097F', gu: '\u0A80-\u0AFF' };
// a press verb, as a word of its own: दबाएँ / દબાવો, or टैप करें / ટેપ કરો in its two-word form. Bare "टैप" is a noun -
// "अगला टैप" is "the next tap" - and reading it as a verb is how this guard first reported a row that was right.
const PRESS = {
  hi: { one: /^(दबाएं|दबाएँ|दबायें|दबाइए|दबाए)$/, two: /^(टैप|क्लिक)$/, verb: /^(करें|करो|कर)$/ },
  gu: { one: /^(દબાવો|દબાવીએ)$/, two: /^(ટેપ|ક્લિક)$/, verb: /^(કરો|કરીએ)$/ },
};
// ...and the use verbs, which is how a sentence names two controls at once: "पिछला और अगला इस्तेमाल करें" /
// "પાછલું અને આગળનું વાપરો". The verb sits after the second control, so the look-ahead crosses the conjunction.
const USE = {
  hi: /^(इस्तेमाल|उपयोग|वापरो)$/,
  gu: /^(વાપરો|ઉપયોગ|વાપરીએ)$/,
};
const CONJ = { hi: /^(और)$/, gu: /^(અને)$/ };
const pressAfter = (lang, toks, i) => {
  const p = PRESS[lang];
  const next = toks[i + 1] || '';
  if (p.one.test(next)) return true;
  if (p.two.test(next) && p.verb.test(toks[i + 2] || '')) return true;
  // a second control joined by "and", then the verb that governs both
  if (CONJ[lang].test(next) && (PRESS[lang].one.test(toks[i + 3] || '') || USE[lang].test(toks[i + 3] || ''))) return true;
  return USE[lang].test(next);
};
const tok = (s) => s.split(/[\s,.;:!?()"'।—–\/…\[\]{}]+/).filter(Boolean);

const problems = [];
for (const control of CONTROLS) {
  const label = labelOf(control.key);
  assert.ok(label, 'the ' + control.key + ' button has no row of its own, so there is no label to agree with');
  for (const lang of ['hi', 'gu']) {
    const wrongRe = control.wrong[lang].map((w) => new RegExp('^' + w + '$'));
    for (const row of rows) {
      const text = row[lang];
      if (!text) continue;
      const toks = tok(text);
      for (let i = 0; i < toks.length; i++) {
        if (!wrongRe.some((re) => re.test(toks[i]))) continue;
        // does the reader get told to use it? a press verb right after, or a comma on both sides
        const pressed = pressAfter(lang, toks, i);
        const inList = i > 0 && i + 1 < toks.length && /[,،]/.test(text);
        if (!pressed && !inList) continue;
        // a wrong word in a list is only this defect when the sentence is naming chips or controls, not prose
        if (inList && !pressed && !/चिप|ચિપ|chip/i.test(row.key)) continue;
        problems.push(lang + ' names the ' + control.key + ' button ' + JSON.stringify(toks[i]) + ' while the button shows ' + JSON.stringify(label[lang]) + ': ' + JSON.stringify(row.key.slice(0, 70)));
      }
    }
  }
}
assert.deepEqual(problems, [], 'sentences naming a control with a word the button does not show:\n  ' + problems.join('\n  '));
console.log('Round 13495: ' + rows.length + ' rows read; every sentence that names a control uses the words its button shows, in both languages');
