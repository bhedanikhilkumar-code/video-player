// Round 8580 (worker 4, from main through w2's diagnosis). The gate compared the working tree to a freshly read origin/main, so a
// lane that prepared its tree on a base main then moved past was told its tree removed another lane's bundle - a removal it had
// never authored, because the comparison was against a main its tree never had. w2's 9707 spent 45 s preparing and was refused for
// another lane's file. --reapply cannot help there: it has not run yet.
//
// --ref names the commit the working tree is compared to, so the prepared-tree call can gate against the base that tree was built
// from, and a moved main is reported instead of refused. Driven against a real git repository here: the same tree, the same moved
// main, refused without --ref and gated with it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gate8580-'));
const git = (...a) => execFileSync('git', ['-c', 'user.name=w4', '-c', 'user.email=w4@example.com', ...a], { cwd: tmp, encoding: 'utf8' }).trim();

fs.mkdirSync(path.join(tmp, 'scripts'));
fs.copyFileSync(path.join(root, 'scripts', 'prepush-check.sh'), path.join(tmp, 'scripts', 'prepush-check.sh'));
fs.writeFileSync(path.join(tmp, 'index.html'), '<p>the tree the lane prepared</p>\n');
git('init', '-q', '-b', 'main');
git('add', '-A');
git('commit', '-qm', 'the base the lane prepared on');
const base = git('rev-parse', 'HEAD');
// Main moves on: another lane's bundle lands, and this lane's tree does not have it.
fs.writeFileSync(path.join(tmp, 'app-1.other.js'), '// another lane\n');
git('add', '-A');
git('commit', '-qm', 'another lane lands');
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'));
git('reset', '-q', '--hard', base);
// And the lane's own change, uncommitted, on the tree it prepared.
fs.writeFileSync(path.join(tmp, 'index.html'), '<p>the tree the lane prepared, with its change</p>\n');

const run = (...args) => spawnSync('sh', [path.join(tmp, 'scripts', 'prepush-check.sh'), '--repo', tmp, '--base', base, ...args],
  { cwd: tmp, encoding: 'utf8' });
const out = (r) => (r.stdout || '') + (r.stderr || '');

// Without --ref, the refusal w2 met: the comparison is against a main this tree never had.
const plain = run();
assert.match(out(plain), /main moved since the patch was applied/, 'without --ref a moved main is still a refusal: ' + JSON.stringify(out(plain).slice(0, 300)));
assert.notEqual(plain.status, 0, 'and the run stops');

// With --ref, the same tree is gated against the base it was built from, and the moved main is a fact in the log.
const withRef = run('--ref', base);
assert.match(out(withRef), /ok base: gating against .* the base this tree was built from; origin\/main is now/,
  'with --ref the base line says which base this tree is being gated against: ' + JSON.stringify(out(withRef).slice(0, 400)));
assert.doesNotMatch(out(withRef), /main moved since the patch was applied/, 'and the moved main is not a refusal');
assert.doesNotMatch(out(withRef), /app-1\.other\.js/, 'and another lane\'s file is not in the changed set: ' + JSON.stringify(out(withRef).slice(0, 600)));

// A --ref that is not the base the patch was applied on is refused, so --ref cannot be used to gate against anything convenient.
const wrong = run('--ref', 'origin/main');
assert.match(out(wrong), /is not the base the patch was applied on/, 'a --ref that is not the base is refused: ' + JSON.stringify(out(wrong).slice(0, 300)));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8580: the prepared tree is gated against its own base, and a moved main is a fact in the log, not a refusal');
