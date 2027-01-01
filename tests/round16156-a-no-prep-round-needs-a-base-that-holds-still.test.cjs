// Run: node tests/round16156-a-no-prep-round-needs-a-base-that-holds-still.test.cjs
// Round 16156 (lane w27): the lane notes say a --no-prep round only lands on a base that holds still. Two guard-only attempts
// were lost to it on 16147 - one refused before it started (origin/main had moved four commits), one closed its PR with
// merged_at null when the merge came back http 405 - and nothing in docs/lane-notes said so, so the next lane pays again.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const notes = fs.readFileSync(path.resolve(__dirname, '..', 'docs', 'lane-notes', 'launching.md'), 'utf8');
const at = notes.indexOf('## A --no-prep round only lands on a base that holds still');
assert.ok(at >= 0, 'the lane notes have a section on a --no-prep round and a moving base');
const body = notes.slice(at, at + 2000);
assert.match(body, /no --prep/, 'it names the flag that has nothing to re-apply: ' + body.slice(0, 120));
assert.match(body, /prep-module-/, 'and the shape that does re-apply - a prep module: ' + body.slice(0, 120));
assert.match(body, /merged_at/, 'and what it cost: a PR closed with merged_at null');
console.log('PASS a --no-prep round needs a base that holds still');
