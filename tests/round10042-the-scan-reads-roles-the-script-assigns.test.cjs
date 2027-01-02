// Round 10042: the mirror of the silent-line scan - is an answer written into a line that has no live region at all?
//
// The question is only answerable if the scan knows which lines are live, and this app mostly does not say so in its
// markup: it assigns roles from its own script at boot. A markup-only pass called 39 answer lines unannounced while the
// booted page had 358 live lines and only 14 of those writes were really unannounced - the instrument fault this lane
// spent the night finding, in a new place. So the scan reads the roles the script assigns as well, and this drives that:
// the two lines asserted here are live only because a template the script builds says so (#findAllMsg388 with
// role='status' in a single-quoted template, #rpMsg from the script's own markup), and each carries an answer sentence
// the scan's patterns match. With the script pass removed, both are reported as unannounced; with it, neither is.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const scan = path.join(root, 'scripts', 'check-unannounced-answers.cjs');

function run(file) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (err) {
    return { code: err.status, out: (err.stdout || '') + (err.stderr || '') };
  }
}

const real = run(scan);
assert.equal(real.code, 0, 'the scan runs on this tree: ' + real.out.slice(-400));

// It says what it read, not only what it found.
const liveLine = /lines read as live: (\d+) \(markup (\d+), script-built markup (\d+), script by id (\d+), script by variable (\d+)\)/.exec(real.out);
assert.ok(liveLine, 'the scan prints the live set it read, by source: ' + real.out.slice(0, 300));
assert.ok(Number(liveLine[3]) > 0, 'the live set includes roles the script builds into its markup (' + liveLine[0] + ')');
assert.ok(Number(liveLine[4]) + Number(liveLine[5]) > 0, 'and roles it assigns by id or by variable (' + liveLine[0] + ')');
assert.match(real.out, /Caveat:[\s\S]*ancestor[\s\S]*appendChild/, 'and says what it cannot see');

// The two lines that are live only because the script says so are not reported as unannounced.
for (const id of ['findAllMsg388', 'rpMsg']) {
  assert.ok(!new RegExp('^\\s+' + id + '\\s', 'm').test(real.out), id + ' is read as live, so its answer is not reported as unannounced: ' + real.out.slice(0, 600));
}

console.log('PASS the scan reads roles the script assigns (' + liveLine[1] + ' live lines: ' + liveLine[2] + ' markup, ' + liveLine[3] + ' script-built markup, ' + liveLine[4] + ' by id, ' + liveLine[5] + ' by variable)');
