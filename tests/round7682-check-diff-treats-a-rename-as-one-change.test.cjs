// Run: node tests/round7682-check-diff-treats-a-rename-as-one-change.cjs
// Round 7682: the merge guard counted the paths a PR reported, so a clean rename came back as a discrepancy and the
// habit it taught was to merge past the guard. scripts/check-diff.mjs compares what actually changed - a rename is
// one entry carrying both names - and still fails on an undeclared file or an uncovered removed line.
// Round 9048: only the file name moved. This script loads no browser and no harness, so it belongs in the
// Node job, which runs *.test.cjs; named plain .cjs it ran in neither job. Not one line of the test itself
// changed.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const script = path.resolve(__dirname, '..', 'scripts', 'check-diff.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-diff7682-'));
const run = (...args) => cp.spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
const git = (...args) => cp.execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'test');
fs.writeFileSync(path.join(dir, 'a.txt'), Array.from({ length: 20 }, (_, i) => 'line ' + (i + 1) + '\n').join(''));
git('add', '-A'); git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();
git('mv', 'a.txt', 'b.txt');
fs.writeFileSync(path.join(dir, 'b.txt'), Array.from({ length: 20 }, (_, i) => (i === 2 ? 'Round 9001: one intended line.\n' : 'line ' + (i + 1) + '\n')).join(''));
git('add', '-A'); git('commit', '-qm', 'rename with one intended line');
const head = git('rev-parse', 'HEAD').trim();

// the line the rename takes out is the old text at that position, which is what the cover must name
const rename = 'b.txt:a.txt', cover = 'line 3';
const good = run(base, head, '--rename', rename, '--removed', cover);
assert.equal(good.status, 0, 'a declared rename with only its intended line passes: ' + good.stdout + good.stderr);
assert.match(good.stdout, /DIFF PASS: 1 change\(s\)/, 'both entries are counted and named: ' + good.stdout);
assert.match(good.stdout, /rename a\.txt -> b\.txt/, 'the rename is shown as one entry with both names: ' + good.stdout);

const undeclared = run(base, head, '--file', 'b.txt', '--file', 'a.txt', '--removed', cover);
assert.equal(undeclared.status, 1, 'a rename declared as two separate files is not silently accepted: ' + undeclared.stdout);
assert.match(undeclared.stdout, /undeclared change: rename:/, 'it says the rename was not declared: ' + undeclared.stdout);

const foreign = run(base, head, '--rename', rename);
assert.equal(foreign.status, 1, 'an uncovered removed line fails: ' + foreign.stdout);
assert.match(foreign.stdout, /foreign removed line in b\.txt/, 'it names the file and the line: ' + foreign.stdout);

const extra = run(base, head, '--rename', rename, '--removed', cover, '--file', 'nope.txt');
assert.equal(extra.status, 1, 'a declared change that did not happen fails: ' + extra.stdout);
assert.match(extra.stdout, /declared change did not happen: file:nope\.txt/, 'it says which declaration was empty: ' + extra.stdout);

console.log('PASS the diff guard treats a rename as one change and still fails on anything undeclared');
