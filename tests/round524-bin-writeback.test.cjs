const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = require('./page-source.cjs')();

// Round 13539 (w3): the page names its keep window now - BIN_KEEP_DAYS = 30, used six times - so a pin that only read the
// literal 30 stopped reading the direction it exists to read, and the direction is the whole point of 12874's assertion.
// The pin reads either spelling, pins the constant to the number the sentence names, and checks that a flipped comparison
// does not read as the keep window, so the next rewrite of this line cannot pass by writing it backwards.
const KEEP_DAYS = '(?:30|BIN_KEEP_DAYS)';
const KEEPING = new RegExp('Date\\.now\\(\\) - b\\.at < ' + KEEP_DAYS + ' \\* 86400000');
const DROPPING = new RegExp('Date\\.now\\(\\) - [A-Za-z0-9_]+\\.at >= ' + KEEP_DAYS + ' \\* 86400000');
assert(/BIN_KEEP_DAYS\s*=\s*30\b/.test(html), 'the named keep window is thirty days');
assert(DROPPING.test(html), 'the aged-row count uses the same window from the other side');
assert.equal(KEEPING.test('Date.now() - b.at > BIN_KEEP_DAYS * 86400000'), false,
  'a flipped comparison must not read as the keep window');
assert.equal(KEEPING.test('Date.now() - b.at < 30 * 86400000'), true, 'and the literal spelling still reads');

// Every script block parses, and the main boot flag is present.
let blocks = 0;
for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) { blocks++; new vm.Script(m[1]); }
assert.ok(blocks >= 79, 'all script blocks parse');
assert(html.indexOf('window.__vpMainOk325 = true') > 0, 'main flag');

// --- Round 524 fix 1: expired bin entries must be written back, not just filtered -----
// The Recently removed bin drops rows older than 30 days (and invalid rows) when it
// loads, and again when the cross-tab listener re-reads vp-bin.v1. Before this fix the
// dropped rows stayed in storage until the next add/restore/empty, so a list meant to
// expire only ever grew. Both paths now persist the cleaned list when anything dropped.
const load = html.match(/try \{ var bin0 = JSON\.parse[\s\S]*?\} catch \(e\) \{\}/);
assert(load, 'bin load block exists');
assert(/if \(binItems\.length !== bin0\.length\) \{ try \{ localStorage\.setItem\(BIN_KEY, JSON\.stringify\(binItems\)\); \} catch \(e1\) \{\} \}/.test(load[0]), 'load writes back when entries were dropped');
// Round 12874 (w19): the write-back assertions read that the cleaned list is what gets stored, and nothing here reads which
// way the expiry compares. Flip it - Date.now() - b.at > 30 * 86400000 - and the bin keeps only the rows older than a
// month and drops every fresh removal on the next load, while this pin still printed OK. round7332, round7359 and
// round3316 go red on that flip, so the behaviour is held elsewhere; what lies is this pin, and a lane auditing coverage
// off it would believe the expiry direction was checked here.
assert(KEEPING.test(load[0]),
  'the load keeps the rows newer than thirty days, rather than the expired ones: '
  + (load[0].match(/Date\.now\(\) - b\.at [<>=!]+ [A-Za-z0-9_]+ \* 86400000/) || ['no comparison found'])[0]);

const sync = html.match(/binItems = Array\.isArray\(freshB407\)[\s\S]*?binBaseline407 = JSON\.stringify\(binItems\);/);
assert(sync, 'cross-tab bin re-read exists');
assert(/if \(Array\.isArray\(freshB407\) && binItems\.length !== freshB407\.length\) \{ try \{ localStorage\.setItem\(BIN_KEY, JSON\.stringify\(binItems\)\); \} catch \(e3\) \{\} \}/.test(sync[0]), 'cross-tab re-read writes back when entries were dropped');
assert(KEEPING.test(sync[0]),
  'and the cross-tab re-read keeps the same direction: '
  + (sync[0].match(/Date\.now\(\) - b\.at [<>=!]+ [A-Za-z0-9_]+ \* 86400000/) || ['no comparison found'])[0]);

// The 30-day expiry and 20-row cap still guard both reads.
assert.equal((html.match(/(?:30|BIN_KEEP_DAYS) \* 86400000/g) || []).length >= 3, true,
  'the keep window on load, sync and merge, in whichever spelling the page uses');
// Round 14105: the row cap has a name now, so the guard asks for the name and for the number behind it.
assert.equal([...html.matchAll(/var BIN_CAP\s*=\s*(\d+);/g)].length, 1, 'the bin declares its row cap once');
assert.equal(Number((html.match(/var BIN_CAP\s*=\s*(\d+);/) || [])[1]), 20, 'and the cap is twenty rows');
assert(/\.slice\(0, BIN_CAP\)/.test(load[0]) && /\.slice\(0, BIN_CAP\)/.test(sync[0]), 'the row cap is kept on both reads');

console.log('Round 524 bin write-back wiring OK (' + blocks + ' script blocks parse)');
