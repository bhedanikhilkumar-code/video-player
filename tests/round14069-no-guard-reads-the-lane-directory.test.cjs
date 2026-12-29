// Round 14069 (w19): no guard reads the harness from one lane's directory.
// Measured before this round: eight browser guards carried "/home/sandbox/w19land/tests/" in a const R, so a guard run
// from any other checkout loaded a harness from a tree that may not exist, or from a different tree than the one under
// test - the failure it produces then belongs to the checkout, not to the change.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const DIR = __dirname;
const files = fs.readdirSync(DIR).filter((f) => /\.cjs$/.test(f));

const LANE = /(require\(|setInputFiles\(|const R = )\s*'\/home\/sandbox\//;
const withLanePath = files.filter((f) => LANE.test(fs.readFileSync(path.join(DIR, f), 'utf8')));
assert.deepEqual(withLanePath, [], 'no test file loads a harness or a fixture from a lane directory: ' + JSON.stringify(withLanePath));

// the guards this round converted must resolve their harness from their own tree
const CONVERTED = [
  'round12434-removing-a-preset-names-the-preset.browser.cjs',
  'round13597-the-bin-restore-names-say-which-list.browser.cjs',
  'round13598-the-emptied-queue-drops-the-batch-line.browser.cjs',
  'round13814-text-contrast.browser.cjs',
  'round13831-restore-names-rows-it-could-not-read.browser.cjs',
  'round13844-the-bin-panel-scrolls-inside-itself.browser.cjs',
  'round13878-the-qr-code-lands-in-view.browser.cjs',
  'round13980-the-copy-matches-chip-needs-a-match.browser.cjs',
  'round14019-the-check-card-s-queue-meter-follows-the-queue.browser.cjs',
  'round14037-clearing-the-queue-asks-first.browser.cjs',
];
const missing = CONVERTED.filter((f) => !files.includes(f));
assert.deepEqual(missing, [], 'every converted guard is still in the tree: ' + JSON.stringify(missing));
const notOwnTree = CONVERTED.filter((f) => !fs.readFileSync(path.join(DIR, f), 'utf8').includes('__dirname'));
assert.deepEqual(notOwnTree, [], 'and each reads from its own tree through __dirname: ' + JSON.stringify(notOwnTree));

console.log('PASS guard-dirname files=' + files.length + ' converted=' + CONVERTED.length + ' lanePaths=0');
process.exit(0);
