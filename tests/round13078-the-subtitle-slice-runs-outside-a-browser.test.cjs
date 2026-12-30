// Round 13078 (w2, desk): the subtitle converter runs outside a browser, and the five guards that slice it prove it.
//
// Five guards (3200, 3202, 3302, 3303, 3304) slice the converter out of the page source - from `function assToVtt` to
// `function subDecode` - and run it with `new Function`, which is how the app's own subtitle rules are tested without a browser.
// They all went red on "ReferenceError: window is not defined": the slice assigns window.__vpBadTimingLines12950 at the top of
// the region without asking whether window exists, while the sibling assignment twenty lines above it does ask. The app was
// inconsistent with its own pattern, and the guards were right.
//
// So this guard holds two things: every `window.` assignment inside the slice is guarded by a `typeof window` test, and the five
// guards that run the slice all pass.
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const src = require('./page-source.cjs')();

const a = src.indexOf('function assToVtt');
const b = src.indexOf('function subDecode', a);
assert.ok(a > 0 && b > a, 'the subtitle converter is not in the page source any more, so this guard is looking at nothing');
const slice = src.slice(a, b);

// 1. every assignment to window inside the slice asks whether window is there first
const unguarded = slice.split('\n').filter((line) => /^\s*window\.[A-Za-z0-9_$]+\s*=/.test(line) && !/typeof\s+window/.test(line));
assert.deepEqual(unguarded, [],
  'the subtitle slice assigns to window without asking whether it exists, so any harness outside a browser throws at the first '
  + 'line of the function: ' + JSON.stringify(unguarded));

// 2. and the five guards that run the slice pass
const GUARDS = [
  'round3200-ass-ssa-subtitle-import.test.cjs',
  'round3202-lrc-file-loads-as-captions.test.cjs',
  'round3302-ass-time-overflow.test.cjs',
  'round3303-srt-time-overflow.test.cjs',
  'round3304-lrc-caption-offset-drop.test.cjs',
];
for (const g of GUARDS) {
  const out = spawnSync('node', [path.join(__dirname, g)], { encoding: 'utf8', timeout: 60000 });
  const text = (out.stdout || '') + (out.stderr || '');
  assert.equal(out.status, 0, g + ' does not pass on the subtitle slice: ' + text.trim().split('\n').slice(-3).join(' | '));
}

console.log('PASS the subtitle converter runs outside a browser and its five guards pass');
