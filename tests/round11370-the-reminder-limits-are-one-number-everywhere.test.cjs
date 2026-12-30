// Round 11370 (w2): the reminder card states its own limits in words, and the code enforces them in numbers. Nothing tied
// the two together, so the sentence a person reads and the wall they hit could drift apart with every guard still green:
// "You can keep 5 reminders. Cancel one first." next to MAX517 = 7, or "within 30 days" next to a 60-day window.
//
// This is a pin, not a fix: it holds today's agreement so a change to one side has to change the other. It reads the
// assembled page (index.html with every script inlined where the page loads it), finds each limit in the code, finds the
// sentence the same branch shows, and requires the same number on both sides. It names the side that disagrees.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const rows = (page.match(/": \[\s*"/g) || []).length;
assert.ok(rows > 3000, 'premise: the assembled page carries the dictionary rows (' + rows + ' found)');

// 1. the number of reminders the card keeps, and the sentence that refuses the next one.
const max = page.match(/MAX517\s*=\s*(\d+)/);
assert.ok(max, 'premise: the reminder card has one limit constant (MAX517)');
const maxN = Number(max[1]);
const capSentence = page.match(/rows\.length\s*>=\s*MAX517\)\s*\{\s*msg517\.textContent\s*=\s*T\("You can keep (\d+) reminders?\./);
assert.ok(capSentence, 'premise: the branch that refuses a reminder over the limit still shows its own sentence');
assert.equal(Number(capSentence[1]), maxN,
  'the refusal names the limit the code enforces: sentence says ' + capSentence[1] + ', MAX517 is ' + maxN);

// 2. the same limit in the card's description, and in the restore line that reports rows dropped for it.
const hint = page.match(/Up to (\d+) reminders stay saved/);
assert.ok(hint, 'premise: the card description states how many reminders stay saved');
assert.equal(Number(hint[1]), maxN,
  'the card description names the limit the code enforces: description says ' + hint[1] + ', MAX517 is ' + maxN);
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const over = page.match(/past the limit of (one|two|three|four|five|six|seven|eight|nine|ten)/);
assert.ok(over, 'premise: the restore line still reports rows dropped for being past the limit');
assert.equal(WORDS[over[1]], maxN,
  'the restore line names the limit the code enforces: it says ' + over[1] + ', MAX517 is ' + maxN);

// 3. the day window a reminder may be set for, and the sentence the same branch shows when a date is outside it.
const window30 = page.match(/Date\.now\(\)\s*\+\s*(\d+)\s*\*\s*864e5\)\s*\{\s*msg517\.textContent\s*=\s*T\("Choose a valid future date and time within (\d+) days\./);
assert.ok(window30, 'premise: the branch that refuses a far date still shows its own sentence');
assert.equal(Number(window30[1]), Number(window30[2]),
  'the far-date refusal names the window the code enforces: code uses ' + window30[1] + ' days, the sentence says ' + window30[2]);
const ahead = page.match(/"more than (\d+) days ahead"/);
assert.ok(ahead, 'premise: the restore line still reports rows dropped for being too far ahead');
assert.equal(Number(ahead[1]), Number(window30[1]),
  'the restore line names the same window: it says ' + ahead[1] + ', the code uses ' + window30[1]);
