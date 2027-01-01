// Round 17530 (w17): a comment that names a round names the round it came from.
//
// Nine comments in index.html were written with a placeholder where the round number belongs - the token was meant to be
// substituted and was not. The code is unaffected, but a reader of the page source cannot follow the comment back to the
// commit that made the change, and the placeholder ships in every checkout. A landing writes its number into the words
// before it lands; this holds that the page never carries a stand-in instead.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// "Round ROUNDNNN", "Round NNNNNN", "Round NNN" - a run of N's, or the word ROUND, standing where the number goes.
const PLACEHOLDER = /\bRound\s+(?:ROUNDN+|N{3,})\b/;
const hits = html.split('\n').map((line, i) => ({ n: i + 1, line })).filter((l) => PLACEHOLDER.test(l.line));

console.log('  comments naming a round: ' + (html.match(/\bRound \d{3,}\b/g) || []).length);
console.log('  comments carrying a placeholder: ' + hits.length + (hits.length ? ' (' + hits.map((h) => 'line ' + h.n).join(', ') + ')' : ''));
assert.deepEqual(hits.map((h) => h.n), [], 'no comment carries a placeholder where its round number belongs');
console.log('PASS 2');
