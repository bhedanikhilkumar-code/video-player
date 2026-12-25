#!/usr/bin/env node
// Round 13872 (worker 8). The lane note is appended by each landing's prep, and the check that was supposed to make
// that idempotent looked for the round number in the text ("if '13693: ' not in t") - but the paragraphs it appended
// carried no round number at all, so the check was always true and the note said the same five things twice: once from
// round 13840 and once from 13867, lines 192-196 and 198-202 of the same file.
//
// A note that repeats itself is not a cosmetic problem: the next lane reads it as two findings instead of one, and the
// duplication hides which landing wrote what. This guard holds the property the append needs - no paragraph appears
// twice - so the next prep that appends the same block a second time is caught here rather than in a reader's head.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

function duplicates(text) {
  const seen = new Map();
  const dups = [];
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    // A paragraph is one long line in this file by convention; short lines are headings, code fences and blanks.
    if (line.length <= 80) continue;
    if (seen.has(line)) dups.push({ line: line.slice(0, 70), first: seen.get(line) + 1 });
    else seen.set(line, seen.size ? seen.size : 0);
  }
  return dups;
}

// Counted by position, not by a map of insertion order, so the message can name the line the first copy sits on.
function duplicatesWithPositions(text) {
  const first = new Map();
  const dups = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line.length <= 80) return;
    if (first.has(line)) dups.push({ at: i + 1, firstAt: first.get(line) + 1, line: line.slice(0, 70) });
    else first.set(line, i);
  });
  return dups;
}

const note = path.join(__dirname, '..', 'docs', 'lane-notes', 'w8.md');
const text = fs.readFileSync(note, 'utf8');
const dups = duplicatesWithPositions(text);
assert.deepEqual(dups, [], 'the lane note repeats itself:\n  ' +
  dups.map((d) => 'line ' + d.at + ' repeats line ' + d.firstAt + ': "' + d.line + '..."').join('\n  '));

// Shown to refuse as well as accept: the same block twice must be caught, and a file with no duplicates must pass.
const P = 'x'.repeat(90);
assert.ok(duplicatesWithPositions('a\n' + P + '\nb\n' + P + '\n').length > 0, 'this guard accepts a file that says the same paragraph twice, so it proves nothing');
assert.deepEqual(duplicatesWithPositions('a\n' + P + '\nb\n' + 'y'.repeat(90) + '\n'), [], 'this guard refuses two different paragraphs, so it would fail a correct note');

console.log('PASS the lane note carries no duplicate paragraph (' +
  text.split('\n').filter((l) => l.trimEnd().length > 80).length + ' paragraph lines checked in docs/lane-notes/w8.md)');
