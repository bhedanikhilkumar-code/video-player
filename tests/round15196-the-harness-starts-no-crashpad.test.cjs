// Guard: the guard harness starts no crashpad handler, so a killed guard cannot leave chrome zombies behind.
// Round 15196 (w4): measured on 2026-12-28 at 02:25, the box carried 119 chrome processes, every one <defunct>, reparented
// to PID 1, age about 1,000 s. Chrome spawns chrome_crashpad_handler children of its own; when a guard is killed at its
// budget the main process dies first and those grandchildren land on PID 1, which never reaps them. A zombie cannot be
// killed - kill(2) on one is a no-op - so prevention is the only lever, and prevention is a launch flag.
// Run with: node tests/round15196-the-harness-starts-no-crashpad.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const harness = fs.readFileSync(path.join(root, 'tests', 'round538-harness.cjs'), 'utf8');

// the launch line itself, so a flag added to a comment somewhere else cannot satisfy this
const launch = harness.split('\n').filter((l) => /chromium\.launch\(|args:\s*\[/.test(l));
assert.ok(launch.length > 0, 'the harness still launches a browser: ' + launch.length + ' launch line(s) found');
const argsLine = launch.find((l) => /args:\s*\[/.test(l));
assert.ok(argsLine, 'the launch names its args on one line: ' + JSON.stringify(launch.slice(0, 2)));
assert.match(argsLine, /--disable-crash-reporter/, 'the launch passes --disable-crash-reporter: ' + argsLine.trim().slice(0, 160));
assert.match(argsLine, /--disable-breakpad/, 'the launch passes --disable-breakpad: ' + argsLine.trim().slice(0, 160));
assert.match(argsLine, /--no-sandbox/, 'and it still passes the flags it passed before, so this is an addition: ' + argsLine.trim().slice(0, 160));

// the manual sweep, for the case it does cover: a live browser left behind by a guard that was cut short
const sweep = path.join(root, 'scripts', 'reap-chrome.sh');
assert.ok(fs.existsSync(sweep), 'the manual sweep is in the repo: scripts/reap-chrome.sh');
const sweepText = fs.readFileSync(sweep, 'utf8');
assert.match(sweepText, /etimes|ps -eo/, 'the sweep reads process age rather than guessing');
assert.match(sweepText, /defunct|zombie/i, 'and it says out loud that a zombie cannot be killed');
assert.match(sweepText, /before total=|after total=/, 'and it prints before and after counts, so a run that killed nothing says so');

// the note, so the next lane does not re-derive why a sweep does not clear a pile
const note = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w4.md'), 'utf8');
assert.match(note, /zombie cannot be swept|a zombie cannot be swept/i, 'the lane note records that a zombie cannot be swept');
assert.match(note, /container restart|PID 1/, 'and names the only route that clears one');

console.log('ok - the harness starts no crashpad handler, and the sweep and the note say what they can and cannot do');
