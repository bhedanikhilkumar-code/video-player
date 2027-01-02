#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 17061 (w4): a stack does not ask the base tree about the tests its own preps are about to write.
//
// w25's two-commit kit was refused with "no such test file: tests/fixtures/w30-two-seconds.webm, tests/round17047-... are not in this
// tree" before either round's prep had run. The deferral existed for a landing with --prep and not for a stack, whose rounds carry a
// prep each. This reads the landing's own source: the base-tree question must be skipped for a stack exactly as it is for --prep, and
// a landing with neither still asks it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const line = src.split('\n').find((l) => l.includes('_absent = [] if'));
assert.ok(line, 'the landing has no place where it decides whether to ask about its tests');
assert.match(line, /args\.stack/, 'a stack still asks the base tree about tests its own preps write: ' + line.trim());
assert.match(line, /args\.prep/, 'the deferral for a landing with --prep was dropped: ' + line.trim());
assert.match(line, /else no_such_test\(root, args\.test\)/,
  'the question is no longer asked at all for a landing that carries no prep, so a round can name a test nothing will run: ' + line.trim());

console.log('PASS a stack asks about its tests after the rounds\' own preps, and a landing without one still asks the base tree');
