// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w10's 03:00 measurement: the refusal must name the cure - the prep contract - and the notes must carry it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const at = src.indexOf("carries the base\\'s own bytes for");
assert.ok(at > 0, 'the refusal for a tree that carries the base\'s own bytes must still exist');
const sentence = src.slice(at, at + 1400);

assert.match(sentence, /git reset --hard restores TRACKED files to the base/, 'the refusal must say what reset --hard does to tracked and untracked files');
assert.match(sentence, /leaves untracked ones/, 'and that it leaves untracked ones in place');
assert.match(sentence, /index\.html and scripts\/bundles\.manifest/, 'and name the tracked files a bundle prep must rewrite');
assert.match(sentence, /docs\/lane-notes\/launching\.md/, 'and point at the notes that carry the contract');

const notes = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'launching.md'), 'utf8');
assert.ok(notes.includes('A prep must re-apply its change to the tree it is given on every run'),
  'the notes must carry the contract, not only the refusal');
assert.ok(notes.includes('untracked') && notes.includes('in place'), 'and say why: reset --hard leaves untracked files in place');
console.log('ok - the refusal says what a prep must do');
