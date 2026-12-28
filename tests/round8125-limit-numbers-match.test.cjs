/* Round 8125 (w2): every limit the app states in words has a number in it, and that number lives
   twice - once in the sentence a person reads, once in the check that enforces it. Round 8124 found
   the shape in the shortcut sheet (a row said 10 seconds while the keys moved 5); this is the same
   shape in the limit sentences, which is worse, because a limit is the thing a person acts on: trim
   the file to what the app says is allowed, and it is still refused.
   Measured on the tree before the fix: 7 of these 8 limits agreed with the code, and one did not -
   "That file is too big. Use a text file under 200 KB." was enforced as 200000 bytes, which is
   195.3 KB, so a file between 195.3 KB and 200 KB was refused by a message that said it was fine.
   Each case below reads the number out of the sentence, reads the number out of the check, converts
   both to the same unit, and fails when they disagree - so changing one side alone goes red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = require('./page-source.cjs')();
const lines = src.split('\n');

const KB = 1024, MB = 1024 * 1024, DAY = 864e5;

// sentence: the words a person reads. check: the expression that enforces the limit, matched on the
// same line when both sit in one statement, or anywhere when the two live apart. unit/checkUnit turn
// each side's number into the same unit so the comparison is between limits, not between literals.
const cases = [
  { label: 'text file import size', sentence: 'That file is too big. Use a text file under 200 KB.',
    check: /f\.size > ([\d\s*]+)\)/, unit: KB, checkUnit: 1, sameLine: true },
  // Round 9577 (w2): round 9255 put a sentence between this check and its refusal ("the row above takes it up to
  // 2 MB"), so the check and the sentence are three lines apart in the same block instead of on one line. The limit
  // still agrees - 600 KB stated, 600 * 1024 enforced - so this case looks through the lines around the sentence
  // rather than the sentence's own line alone.
  { label: 'subtitle size (own subtitles)', sentence: 'That file is too large for subtitles (600 KB max).',
    check: /f\.size > ([\d\s*]+)\)/, unit: KB, checkUnit: 1, nearLine: 4 },
  { label: 'subtitle size (loaded subtitles)', sentence: 'That subtitle file is too large (over 2 MB).',
    check: /f\.size > ([\d\s*]+)\)/, unit: MB, checkUnit: 1, sameLine: true },
  { label: 'chapters in one file', sentence: 'A file can hold up to 20 chapters. Delete one first.',
    check: /list\.length >= (\d+)\)/, unit: 1, checkUnit: 1, sameLine: true },
  { label: 'chapter lists kept', sentence: 'Chapter lists are full at 50 files. The chapters saved for',
    check: /while \(ks\.length > (\d+)\) \{ var dk466/, unit: 1, checkUnit: 1 },
  /* Round 15360 (w22): the cap on this list is now counted with the rows the save is about to add - the code reads
     lib.later.length + add358.length >= 50 nine lines above the sentence - so the row follows the shape the code has
     now instead of the one it had when the check sat on the sentence's own line. The stated 50 is unchanged. */
  { label: 'watch later size', sentence: 'Watch later is full (50 videos). Remove one first.',
    check: /lib\.later\.length \+ [A-Za-z_$][\w$]*\.length >= (\d+)\)/, unit: 1, checkUnit: 1, nearLine: 12 },
  { label: 'undo window', sentence: 'Available for 12 seconds',
    check: /setTimeout\(clearUndoSeek, (\d+)\)/, unit: 1000, checkUnit: 1 },
  { label: 'parked rows trimmed after', sentence: 'Nothing parked over 30 days.',
    check: /var cutoff = Date\.now\(\) - (\d+) \* 864e5/, unit: DAY, checkUnit: DAY },
];

const failures = [];
for (const c of cases) {
  // The sentence appears twice: once in the code that shows it and once in the translation table.
  // The code line is the one that also carries the check, so look for that pair first.
  const paired = c.sameLine ? lines.find((l) => l.includes(c.sentence) && c.check.test(l)) : null;
  let near = null;
  if (c.nearLine) {
    // The sentence is also in the translation table, and that copy has no check near it - so every copy is tried, not
    // only the first one found.
    lines.forEach((l, at) => {
      if (near || !l.includes(c.sentence)) return;
      for (let i = Math.max(0, at - c.nearLine); i <= Math.min(lines.length - 1, at + c.nearLine); i++) {
        if (c.check.test(lines[i])) { near = lines[i]; break; }
      }
    });
  }
  const m = paired ? paired.match(c.check) : near ? near.match(c.check) : (c.sameLine || c.nearLine ? null : src.match(c.check));
  if (!m) {
    failures.push(c.label + (src.includes(c.sentence)
      ? ': the sentence is there but the check that enforces it is not beside it any more'
      : ': the sentence is not in the app any more'));
    continue;
  }
  const stated = Number(c.sentence.match(/(\d+(?:\.\d+)?)/)[1]) * c.unit;
  const enforced = Function('return ' + m[1])() * c.checkUnit;
  if (enforced !== stated) {
    failures.push(c.label + ': the sentence says ' + stated + ' but the code enforces ' + enforced +
      ' (' + m[0].trim() + ')');
  }
}
assert.deepEqual(failures, [], 'every stated limit matches the code that enforces it: ' + JSON.stringify(failures, null, 1));

// The paste box caps what it will take, and the sentence above names the same cap in characters.
const cap = src.match(/id="plPasteBox"[^>]*maxlength="(\d+)"/);
assert.ok(cap, 'the paste box states its cap');
// Round 9464: the row that named this cap spoke for the .txt import, which reads a whole file since round 9458 - a
// sentence for a cut the app no longer makes. That row is the paste box's own cap sentence now, and this guard still
// reads the number out of the box's maxlength, so the sentence and the attribute cannot drift apart.
assert.ok(src.includes('The box holds ' + cap[1] + ' characters'),
  'the sentence names the same cap the box enforces: ' + cap[1]);

console.log('PASS round8125: ' + cases.length + ' stated limits match the code, and the paste box cap names itself');
