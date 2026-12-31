// GUARD-BUDGET: 25
// Round 17004 (w2): the app's largest bundle speaks the one refusal sentence everywhere.
//
// Batch three of the sweep. After the Note card (16985, 16990) and the playlist family (17001), the rest of app-1 - the
// library rows, the queue, marks, downloads, search cards, settings and the practice loops - still carried 53 sites of the
// older, shorter wording ("Could not save - the browser would not store it. Free some space or allow storage for this site,
// then try again."). One failure, one sentence, whichever card the person is looking at.
//
// The guard reads the bundle the page actually loads (its name comes from index.html) and holds the code form of the
// sentence, so a comment that quotes the old wording to explain the history does not count.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');
const root = path.resolve(__dirname, '..');

// Round 17270 (w29): the page is read through tests/page-source.cjs, so this guard keeps working when the app's script
// moves out of index.html - reading the page directly was the one thing round9351 refuses, and it was right to.
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length, 'the page names an app-1 bundle, so this guard has something to read');
const src = fs.readFileSync(path.join(root, named[0]), 'utf8');

const LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.';
const SHORT_CODE = [/T\("Could not save - the browser would not store it/, /T\('Could not save - the browser would not store it/];

const left = SHORT_CODE.map((re) => (src.match(new RegExp(re.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
assert.equal(left, 0, 'no code path in ' + named[0] + ' still says the older shorter wording (' + left + ' left)');

const long = (src.match(new RegExp(LONG.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
assert.ok(long >= 50, 'the bundle says the app\'s one refusal sentence on every one of those paths (' + long + ' sites)');

console.log('ok round17004 - ' + named[0] + ' speaks one refusal sentence (' + long + ' sites, 0 of the old wording)');
