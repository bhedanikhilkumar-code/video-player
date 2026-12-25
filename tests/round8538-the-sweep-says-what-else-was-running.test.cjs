#!/usr/bin/env node
// Round 8538 (worker 4). Twice in one hour the sweep reported timeouts that were the machine rather than the guards: at ten
// to twenty node processes on a box fifteen other lanes share, a one-second guard took thirty, and the sweep recorded that
// as the guard's cost. A timing that does not say what else was running is a measurement of the machine.
//
// So every record carries the load average and the number of node processes alive at launch, and the sweep refuses to run
// wider than six unless it is told the times will not be trusted.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');

const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-load-'));
fs.mkdirSync(path.join(tree, 'tests'));
fs.writeFileSync(path.join(tree, 'tests', 'a.test.cjs'), 'console.log("a");\n');
fs.writeFileSync(path.join(tree, 'tests', 'b.test.cjs'), 'console.log("b");\n');

const tooWide = spawnSync('python3', [sweep, '--root', tree, '--jobs', '20'], { encoding: 'utf8' });
assert.equal(tooWide.status, 2, 'twenty at once is refused: ' + tooWide.stdout + tooWide.stderr);
assert.match(tooWide.stdout, /wider than this box can measure honestly/, 'and the refusal explains itself');
assert.match(tooWide.stdout, /--force/, 'and names the way past it');

const forced = spawnSync('python3', [sweep, '--root', tree, '--jobs', '20', '--force', '--json'], { encoding: 'utf8' });
assert.equal(forced.status, 0, 'with --force it runs: ' + forced.stdout + forced.stderr);
assert.equal(JSON.parse(forced.stdout).ran, 2, 'and both guards ran');

const normal = spawnSync('python3', [sweep, '--root', tree, '--jobs', '2'], { encoding: 'utf8' });
assert.equal(normal.status, 0, 'two at once is fine');
// Round 13639 (w9-notes): the provenance line moved from the load average to the process count. It now reads
// "provenance - jobs 2, 2 to 3 node processes alive. A time measured while this container is stalled is the machine,
// not the guard." - the same promise (say what else was running) measured the way the sweep now measures it, because a
// load average counts processes that hold no CPU. The assertion asks for the job count and the process range, which is
// the sentence's meaning rather than its old wording.
assert.match(normal.stdout, /provenance - jobs 2, \d+ to \d+ node processes alive/, 'the summary carries the provenance: ' + normal.stdout);
const json = JSON.parse(spawnSync('python3', [sweep, '--root', tree, '--jobs', '1', '--json'], { encoding: 'utf8' }).stdout);
assert.equal(json.ran, 2, 'both guards are in the result');

fs.rmSync(tree, { recursive: true, force: true });
console.log('round8538: the sweep refuses to run wider than it can measure, and says what else was running');
