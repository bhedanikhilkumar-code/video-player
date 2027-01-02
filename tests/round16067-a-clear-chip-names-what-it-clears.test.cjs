// Run: node tests/round16067-a-clear-chip-names-what-it-clears.test.cjs
// Round 16067 (lane w27): the queue head carries three chips that empty something - "Clear watched", "Clear upcoming"
// and a bare "Clear". The third one clears the whole queue (its own confirm asks "Clear the queue? N videos will be
// removed."), but its accessible name is the single word "Clear", so a screen-reader user hears three chips that all
// say "Clear" with nothing saying which list each one empties. Measured on the base: #clearPlayedBtn "Clear watched",
// #clearUpcomingBtn "Clear upcoming", #clearQueueBtn "Clear" with no aria-label.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');

const nameOf = (id) => {
  const m = html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>([^<]*)<'));
  if (!m) return null;
  const tag = m[0];
  const aria = (tag.match(/aria-label="([^"]*)"/) || [])[1];
  return (aria || m[1] || '').trim();
};

const watched = nameOf('clearPlayedBtn');
const upcoming = nameOf('clearUpcomingBtn');
const whole = nameOf('clearQueueBtn');
assert.equal(watched, 'Clear watched', 'the watched chip names what it clears: ' + watched);
assert.equal(upcoming, 'Clear upcoming', 'the upcoming chip names what it clears: ' + upcoming);
assert.ok(whole, 'the whole-queue chip has a name: ' + whole);
assert.notEqual(whole, 'Clear', 'the whole-queue chip does not answer to a bare "Clear": ' + whole);
assert.match(whole, /^Clear\b/, 'and its name still starts with the word on the chip, so "Clear" still finds it: ' + whole);
assert.match(whole, /queue/i, 'and it says which list it empties: ' + whole);
assert.equal(new Set([watched, upcoming, whole]).size, 3, 'the three clear chips are three different names: ' + [watched, upcoming, whole].join(' | '));
console.log('PASS every clear chip names the list it empties: ' + [watched, upcoming, whole].join(' | '));
