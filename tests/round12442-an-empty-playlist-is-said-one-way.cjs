// Round 12442 (playlists lane): an empty playlist is said one way on the card.
//
// The card answers an empty playlist at eight chips. Five say its own sentence - "No videos in this playlist yet." -
// which round 9823 named as the card's sentence for an empty playlist. The three chips added later (All watched, Mark
// unwatched, To Watch later) said "This playlist has no videos yet." instead: one state, two sentences, and two
// different Hindi and Gujarati rows for it. A person reading the card sees two different answers to the same press.
//
// Mutation check: put any one site back on the other sentence and this guard names it.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const sites = [...html.matchAll(/if \(!pl\.items\.length\) \{ plSay\(T\("([^"]+)"\)\); return; \}/g)].map((m) => m[1]);
assert.equal(sites.length, 8, 'the card answers an empty playlist at 8 chips, found ' + sites.length);
const ways = [...new Set(sites)];
assert.deepEqual(ways, ['No videos in this playlist yet.'],
  'all 8 chips say the card\'s own sentence, not ' + JSON.stringify(ways));
assert.ok(!html.includes('This playlist has no videos yet.'),
  'the second sentence for the same state, and its translation row, are gone from the tree');
console.log('PASS an empty playlist is said one way on the card, at ' + sites.length + ' chips');
