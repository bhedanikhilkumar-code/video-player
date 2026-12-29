/* Round 8176 (w2), extended in round 8177: one guard over the app's own Gujarati text for word forms that do
   not fit their context. Each rule below is a form that is wrong wherever it appears, so the guard is general
   and a future row cannot reintroduce one - a check on the rows fixed so far would have let the next one
   through. The rows it has already caught:
     - "કરવાં કંઈ નથી" ("there is nothing to do"): before "કંઈ નથી" the infinitive is "કરવા"; "કરવાં" belongs
       with a plural subject. Caught the empty-queue save and the import with nothing in it (round 8176).
     - "હતીને" and "હતીઓ" where the word for a list row belongs, plus "ચિત્તુકડી" for the tidy-up chips: the
       history-pin line and the "that day only has kept rows" line were unreadable (round 8177). The word the
       rest of the app uses for a row is "પંક્તિ" / "પંક્તિઓ".
     - "ગોથવો" for the word that means arranging a list, which is "ગોઠવો": every "sort by rating or play count"
       line said it, so the whole sort family was unreadable (round 8181).
     - "બાદમાં જુઓ" or a hyphenated "પછી-જુઓ" where Watch later is meant: six rows named the feature with a
       phrase no button shows, and two more wrote it as a compound inside a sentence, while the chip and 162
       other rows say "પછી જુઓ" (rounds 8178 and 8179). The rule covers every form of the wrong name, because
       the next row to use one would otherwise reintroduce it.
   Scope, because a source check is easy to over-trust: this proves no Gujarati string in index.html uses these
   forms. It does not prove rendering, and it is not a grammar checker - a wrong form that is not in this table
   passes. New rules belong in the table with their reason, not in a second check.
   The rows these rules fixed must still exist and still be reachable: a string that is fixed and then orphaned
   passes a text check and helps nobody, so each key is required to appear in the table and again outside it. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.VP_T_SCAN_FILE || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();
// Round 8822 (w6): this used to be src.slice(0, i).split('\n').length, called once per table entry - each call
// copied up to the whole 11 MB page and split it, so the guard took 23 seconds and was skipped by name on every
// bundle landing. One pass over the source builds the line starts and a binary search answers each call; the
// numbers are the same numbers.
const LINE_STARTS = [0];
for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) LINE_STARTS.push(i + 1);
const lineOf = (i) => {
  let lo = 0, hi = LINE_STARTS.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (LINE_STARTS[mid] <= i) lo = mid; else hi = mid - 1; }
  return lo + 1;
};

const RULES = [
  {
    name: 'nothing-to-do infinitive',
    // The construction, not the word: "કરવાં" is right with a plural subject ("કરવાં જોઈએ"), so a rule on the
    // bare form would fire on correct text - and a guard that reports correct lines gets switched off.
    bad: /કરવાં કંઈ/g,
    why: 'before "કંઈ નથી" the infinitive is "કરવા"; "કરવાં" belongs with a plural subject',
  },
  {
    name: 'word for a list row',
    bad: /હતીને|હતીઓ/g,
    why: 'the word for a list row is "પંક્તિ" / "પંક્તિઓ"; "હતી" is the past of "to be" and "હતીઓ" is not a word',
  },
  {
    name: 'tidy-up chips',
    bad: /ચિત્તુકડી/g,
    why: '"ચિત્તુકડી" is not a word for a chip; the chips that tidy history are "સફાઈ કરતી ચિપ્સ"',
  },
  {
    name: 'a bare letter where a word belongs',
    bad: /(?<![A-Za-z\u0A80-\u0AFF])ઘ(?![A-Za-z\u0A80-\u0AFF])/g,
    why: '"ઘ" on its own is a letter, not a word; it stood where "આ" (this) belongs, so the line about a link that '
      + 'did not work began with a stray letter (round 8193). No single Gujarati letter is a word, so a rule on a '
      + 'bare one cannot fire on correct text',
  },
  {
    name: 'the same', bad: /એજ(?! ફેડ)/g,
    why: 'Gujarati writes "the same" as two words, "એ જ"; the joined "એજ" is only the phonetic spelling of English '
      + '"edge" in "મેનૂ એજ ફેડ" (menu edge fade), so that one occurrence is excluded. Five rows said "એજ" where '
      + '"એ જ" belongs, against 64 correct spaced uses (round 8195)',
  },
  {
    name: 'biggest', bad: /સોંતી/g,
    why: '"સોંતી" is not a Gujarati word; the superlative is "સૌથી", so the storage row read "સોંતી મોટી એન્ટ્રી" '
      + 'for "the biggest entries" (round 8194)',
  },
  {
    name: 'yet', bad: /અંજી/g,
    why: '"અંજી" is not a word; the line about the link player not being ready yet wants "હજી" (round 8194)',
  },
  {
    name: 'reading',
    bad: /વંચ/g,
    why: 'the verb is વાંચવું, with the anusvara; "વંચ" is not a word, and every passive form of it was written without '
      + 'it - વંચાય, વંચાઈ, વંચાતું, વંચાયો - in the eight lines that say a file, a photo or the clipboard was read '
      + '(round 8191)',
  },
  {
    name: 'the suffix that is not one',
    bad: /વાલ(?=[ાઓીું])/g,
    why: 'Gujarati builds "the one that ..." with વાળા / વાળો / વાળી / વાળું; the same suffix written with લ is not a '
      + 'word (વાલી on its own means a guardian). The masculine forms sat in four lines - favourites "look loved", the '
      + 'up-next strip, the most-replayed jump, and keep-in-step (round 8190) - and the feminine form in seven more, '
      + 'all of them "સમયવાલી નોંધ" for a timed note (round 8198)',
  },
  {
    name: 'cleared away',
    bad: /ભભસ/g,
    why: 'the word for something being erased is "ભૂંસાઈ"; "ભભસાઈ" is not a word, and it sat in the hint that says '
      + 'emptying the reason clears it (round 8188)',
  },
  {
    name: 'sort word',
    bad: /ગોથ/g,
    why: 'the word for arranging a list is "ગોઠવવું" (ગોઠવો, ગોઠવાયા, ગોઠવાઈ); no form of it is written with થ. The '
      + 'first version of this rule matched only the infinitive "ગોથવો" and the conjugated forms ("ગોથવાયા", '
      + '"ગોથવાયું", "ગોથવાએ") read straight past it in twelve more rows - so the rule is the root, not one form '
      + '(rounds 8181 and 8187)',
  },
  {
    name: 'Watch later',
    // The feature's name in the wrong spellings, not the bare word: "બાદમાં" on its own is an ordinary "later"
    // ("બાદમાં જોઈશું"), so a rule on the bare word would fire on correct text.
    bad: /બાદમાં[ -]જુઓ|પછી-જુઓ/g,
    why: 'the chip the reader taps says "પછી જુઓ", and 162 other rows use it; a second name for the same feature '
      + 'leaves the reader looking for a control nobody shows them (round 8178)',
  },
];

// The Gujarati text is not always literal in the source: some rows are written with \u escapes, so a scan of
// the raw file reads right past them. Every Gujarati value is decoded first, and the hit is reported by the
// key it belongs to, which is what a reader can act on.
const GUJARATI = /[\u0A80-\u0AFF]/;
const entries = [];
const pairRe = /^\s*"((?:[^"\\]|\\.)*)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\],?\s*$/gm;
for (let m; (m = pairRe.exec(src));) {
  entries.push({ key: m[1], line: lineOf(m.index), gu: decode(m[3]) });
}
const sheetRe = /^\s*"(#[A-Za-z0-9_\-]+)":\s*"((?:[^"\\]|\\.)*)",?\s*$/gm;
for (let m; (m = sheetRe.exec(src));) {
  entries.push({ key: m[1], line: lineOf(m.index), gu: decode(m[2]) });
}

function decode(text) {
  if (text.indexOf('\\u') < 0) return text;
  return text.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

// Some forms are only wrong next to their English: "લાઇન" is the right word for a line of text or a subtitle
// line, and the wrong word for a list row. These rules therefore read the pair, not the Gujarati alone.
const PAIR_RULES = [
  {
    name: 'list row',
    english: /\brows?\b/i,
    notEnglish: /line|subtitle/i,
    bad: /લાઇન|લીટી/,
    why: 'the English says a list row and never a line or a subtitle, and the word the rest of the app uses for a '
      + 'row is "પંક્તિ" / "પંક્તિઓ" (round 8183). Rows about a line of text or a subtitle line are left alone, '
      + 'because there "લાઇન" is the right word',
  },
];

PAIR_RULES.push({
  name: 'Favourites list',
  english: /favourite/i,
  notEnglish: /choice|pick|reset|settings/i,
  bad: /પસંદગી/,
  why: 'the list the chips call મનપસંદ was called પસંદગી in nineteen lines, so the reader was pointed at a name no '
    + 'button shows (round 8192). Rows where પસંદગી is the ordinary word for a choice - a daily pick, the '
    + 'downloader choices in the reset sentence - are left alone, because there it is right',
});

const guCount = entries.filter((e) => GUJARATI.test(e.gu)).length;
assert.ok(guCount > 3000, 'the guard is reading Gujarati text at all: ' + guCount + ' values');

for (const rule of RULES) {
  const hits = [];
  for (const e of entries) {
    rule.bad.lastIndex = 0;
    const at = rule.bad.exec(e.gu);
    if (at) {
      // The sentence it would have found, so a reader does not have to open the file to understand the
      // finding: the value around the bad form, cut to fit in a failure message.
      const from = Math.max(0, at.index - 30), to = Math.min(e.gu.length, at.index + at[0].length + 30);
      hits.push(e.key.slice(0, 60) + ' (index.html:' + e.line + '): ...' + e.gu.slice(from, to) + '...');
    }
  }
  assert.deepEqual(hits, [], 'Gujarati text uses the wrong form for the ' + rule.name + ' (' + rule.why + '): ' + hits.join(', '));
}

for (const rule of PAIR_RULES) {
  const hits = [];
  for (const e of entries) {
    if (!rule.english.test(e.key) || rule.notEnglish.test(e.key)) continue;
    const at = rule.bad.exec(e.gu);
    if (at) hits.push(e.key.slice(0, 60) + ' (index.html:' + e.line + '): ...' + e.gu.slice(Math.max(0, at.index - 20), at.index + 20) + '...');
  }
  assert.deepEqual(hits, [], 'Gujarati text uses the wrong word for a ' + rule.name + ' (' + rule.why + '): ' + hits.join(', '));
}

// Fixed rows must still be there, and still be used.
const KEYS = [
  'The queue is empty, so there is nothing to save.',
  'Nothing new to import - use a backup file made by this app.',
  'Keep this row in history - the tidy-up chips will not remove it',
  'That day only has kept rows - unpin them first.',
  'Every old row is pinned - unpin one first.',
  'Every row in history is pinned - unpin one first.',
  'Copy the matching rows',
];
for (const key of KEYS) {
  const at = src.indexOf('"' + key + '"');
  assert.ok(at > 0, 'the fixed line still exists: ' + key);
  assert.ok(src.indexOf('"' + key + '"', at + 1) > 0, 'and is still used somewhere outside its own table row: ' + key);
}

console.log('Round 8176: ' + guCount + ' Gujarati values read, none using a wrong form for the ' + (RULES.length + PAIR_RULES.length) + ' rules, and the ' + KEYS.length + ' lines they fixed are still there and still used');
