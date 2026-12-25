// Round 11349 (worker 4), from main: when the release delete races the ref, the read-back proves the lock is gone - but the
// line started with the HTTP error, so a landing that succeeded ended with something that reads like a failure. The sentence
// leads with the release now and carries the raced answer as the footnote it is. The words are the contract here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(src, /print\('land: the landing lock is released - the read-back shows the ref is gone\./, 'the line leads with the release, not with the error it raced');
assert.match(src, /which is not a lock left held\./, 'and says the raced answer is not a lock left held');
assert.ok(!/print\('land: the release call answered %s and the read-back/.test(src), 'the old line, which led with the error, is gone');
console.log('PASS a released lock reads as released, with the raced answer as its footnote');
