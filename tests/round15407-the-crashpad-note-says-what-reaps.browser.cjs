// GUARD-BUDGET: 180 s - one child harness run (about 16 s on a quiet box) plus a note read.
// Round 15407 (w4): 15196 closed with a sentence saying its launch flags were "the class gone rather than the symptom".
// Measured on Chrome 157.0.8103.78 that is false: every launch still spawned two chrome_crashpad_handler children and
// each stayed <defunct> afterwards - with no flags, with --disable-crash-reporter --disable-breakpad, and with every
// extra crash flag tried on top. Playwright already passes --disable-breakpad by default. What collects the handlers is
// round 13513's subreaper re-exec (scripts/run-under-subreaper.py), not a flag.
// Red on the tree before this round: the note still carried "class gone rather than the symptom".
// Run with: node tests/round15407-the-crashpad-note-says-what-reaps.browser.cjs
const R = __dirname + '/';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const root = path.resolve(__dirname, '..');

function crashpadZombies() {
  let n = 0;
  for (const p of fs.readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(p)) continue;
    try {
      const comm = fs.readFileSync('/proc/' + p + '/comm', 'utf8').trim();
      if (!comm.includes('crashpad')) continue;
      const st = fs.readFileSync('/proc/' + p + '/stat', 'utf8');
      if (st.slice(st.lastIndexOf(')') + 2)[0] === 'Z') n += 1;
    } catch (e) {}
  }
  return n;
}

// The note is the deliverable of this round, so it is asserted before anything is launched: the false sentence gone,
// and the measured account in its place. Without this the round would pass on a note that still misleads the next lane.
const note = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w4.md'), 'utf8');
assert.ok(!/class gone rather than the symptom/.test(note),
  'the lane note no longer claims the flags removed the crashpad class: that sentence was false on Chrome 157');
assert.match(note, /inert/i, 'the note says what was measured about the flags');
assert.match(note, /subreaper/i, 'and names what actually reaps the handlers');
assert.match(note, /chrome_crashpad/, 'and names the process class it is talking about');
console.log('round15407: the note carries the measured account, not the old sentence');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  // Live evidence, through the real entry path: a guard run as every guard runs, then the count. A stand-in launch from
  // this file would have proved nothing - a browser started straight from playwright is exactly what leaks two handlers.
  const before = crashpadZombies();
  const child = cp.spawnSync(process.execPath, ['tests/round3260-qr-svg-name.browser.cjs'],
    { cwd: root, encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env) });
  const out = String(child.stdout || '') + String(child.stderr || '');
  for (let i = 0; i < 12; i += 1) { if (crashpadZombies() === before) break; cp.spawnSync('sleep', ['0.25']); }
  const after = crashpadZombies();
  console.log('round15407: a real guard run through this harness added ' + (after - before) +
    ' chrome_crashpad zombie(s) (' + before + ' -> ' + after + '), child exit ' + child.status);
  assert.ok(/PASS|^ok/m.test(out),
    'the child guard actually ran a browser and reported a result, so the count is not of nothing: ' + JSON.stringify(out.slice(-240)));
  assert.ok(after - before <= 0,
    'a harness run leaves no new chrome_crashpad zombie behind: it added ' + (after - before));
  assert.ok(fs.existsSync(path.join(root, 'scripts', 'run-under-subreaper.py')),
    'the subreaper wrapper the note names is in the repo: scripts/run-under-subreaper.py');
  console.log('ok - the crashpad note says what reaps, and a harness run leaves no handler behind');
});
