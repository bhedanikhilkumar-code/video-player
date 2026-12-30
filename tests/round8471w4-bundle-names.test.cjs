// Round 8471 (worker 4): scripts/check-bundles.sh, the rule the pre-push gate runs so no lane can ship a bundle whose
// name stopped matching its bytes.
//
// The worker serves app-*.js cache-first under the name in the URL, so an edit without a rename keeps the old name and a
// returning visitor keeps the older bytes: the fix ships and never reaches them. Worker 14 relinked its own landing; this
// keeps the next lane from undoing it, and it is asserted here rather than only in the gate, because a gate rule with no
// test is the shape that shipped blind three times today.
//
// Every case is a small directory, so the check is read where it acts: a consistent tree passes; one byte added to a
// bundle fails and the message names the file and both hashes; a relinked bundle whose page line was not updated fails;
// and a page that names a bundle the tree does not have fails.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(__dirname, '..', 'scripts', 'check-bundles.sh');
const sha1_10 = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 10);

function tree(bundles, pageNames) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundles8471-'));
  for (const [name, body] of Object.entries(bundles)) fs.writeFileSync(path.join(dir, name), body);
  // Round N: the check also compares the tree against scripts/bundles.manifest, so a scratch tree carries one, recorded from
  // the bytes it was built with - otherwise every case here would fail on the missing manifest rather than on its own rule.
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'),
    Object.entries(bundles).map(([name, body]) => name + ' ' + sha1_10(body)).join('\n') + '\n');
  const names = pageNames || Object.keys(bundles);
  fs.writeFileSync(path.join(dir, 'index.html'),
    '<!doctype html><html><body>\n' + names.map((n) => '<script src="' + n + '"></script>').join('\n') + '\n</body></html>\n');
  return dir;
}
function run(dir) {
  const r = spawnSync('sh', [SCRIPT, dir], { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('a bundle named by the hash of its own content passes, and the page names it', () => {
  const body = 'console.log("one");\n';
  const dir = tree({ ['app-1.' + sha1_10(body) + '.js']: body });
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /1 app bundle\(s\) named by index\.html and matching scripts\/bundles\.manifest/);
});

check('one byte added without a rename fails, naming the file and both hashes', () => {
  const body = 'console.log("one");\n';
  const name = 'app-1.' + sha1_10(body) + '.js';
  const dir = tree({ [name]: body + '\n' });
  const r = run(dir);
  assert.equal(r.code, 1, 'the stale name passed: ' + r.out);
  assert.ok(r.out.includes(name), 'the message should name ' + name + ': ' + r.out);
  assert.ok(r.out.includes(sha1_10(body + '\n')), 'the message should carry the content hash: ' + r.out);
  assert.ok(r.out.includes('vp-relink.cjs'), 'the message should say how to fix it: ' + r.out);
});

check('a relinked bundle whose page line was not updated fails', () => {
  const oldBody = 'console.log("one");\n', newBody = 'console.log("two");\n';
  const oldName = 'app-1.' + sha1_10(oldBody) + '.js', newName = 'app-1.' + sha1_10(newBody) + '.js';
  const dir = tree({ [newName]: newBody }, [oldName]);
  const r = run(dir);
  assert.equal(r.code, 1, 'a page that never loads the new bundle passed: ' + r.out);
  assert.ok(r.out.includes(newName) && /does not name it/.test(r.out), 'the message should name the bundle the page skips: ' + r.out);
});

check('a page that names a bundle the tree does not have fails', () => {
  const body = 'console.log("one");\n';
  const name = 'app-1.' + sha1_10(body) + '.js';
  const dir = tree({ [name]: body }, [name, 'app-9.0123456789.js']);
  const r = run(dir);
  assert.equal(r.code, 1, 'a missing bundle passed: ' + r.out);
  assert.ok(r.out.includes('app-9.0123456789.js') && /no such file/.test(r.out), 'the message should name the missing bundle: ' + r.out);
});

check('a bundle whose name carries no hash is accepted, and the manifest is not what ties it', () => {
  // Round w13 changed this on purpose. A stable name used to be tied to its bytes by scripts/bundles.manifest, and that rule can only
  // hold by rewriting the manifest on every bundle round. The tie is scripts/check-bundle-cache-bust.py now - the bytes against the
  // base and against sw.js's vp-shell-v<N> - so a stable bundle is accepted whatever the manifest says, and the manifest is not named
  // as a remedy it no longer is.
  const body = 'console.log("one");\n';
  const dir = tree({ 'app-1.js': body });
  const ok = run(dir);
  assert.equal(ok.code, 0, 'a stable name passes: ' + ok.out);
  fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), 'app-1.js ' + sha1_10('some other bytes') + '\n');
  const r = run(dir);
  assert.equal(r.code, 0, 'and a manifest that records different bytes does not refuse it: ' + r.out);
  assert.ok(!/is not recorded in/.test(r.out) && !/--write/.test(r.out), 'the manifest is not named as the thing that records it: ' + r.out);
});

check('inside a git work tree the refusal names the commit that introduced it', () => {
  const body = 'console.log("one");\n';
  const name = 'app-1.' + sha1_10(body) + '.js';
  const dir = tree({ [name]: body });
  const git = (args) => spawnSync('git', ['-C', dir].concat(args), { encoding: 'utf8' });
  const ident = ['-c', 'user.name=Test lane', '-c', 'user.email=test@example.com'];
  git(['init', '-q']);
  git(['add', '-A']);
  git(ident.concat(['commit', '-q', '-m', 'Round 9999 (test lane): the bundle that will be left behind']));
  const body2 = 'console.log("two");\n';
  const name2 = 'app-1.' + sha1_10(body2) + '.js';
  fs.writeFileSync(path.join(dir, name2), body2);
  fs.writeFileSync(path.join(dir, 'index.html'),
    '<!doctype html><html><body><script src="' + name2 + '"></script></body></html>\n');
  git(['add', '-A']);
  git(ident.concat(['commit', '-q', '-m', 'Round 9998 (test lane): the rename that left the old file behind']));
  const r = run(dir);
  assert.equal(r.code, 1, 'the orphan passed inside a git tree: ' + r.out);
  assert.match(r.out, /introduced by [0-9a-f]+ Round 9999 \(test lane\)/, 'the refusal should name the commit and its subject: ' + r.out);
});


// Round 8692 (worker 4), from w17: the "index.html does not name it" refusal could not tell a file the lane has not
// committed from one that is on main, and the two need different answers - a local leftover is that lane's own cleanup,
// a committed one is what blocks every lane. These two cases hold the same tree state apart, and the first one fails on
// the version of the check that had one sentence for both.
check('a stray bundle the lane has not committed is named as a working-tree leftover', () => {
  const body = 'console.log("one");\n';
  const name = 'app-1.' + sha1_10(body) + '.js';
  const dir = tree({ [name]: body });
  const git = (args) => spawnSync('git', ['-C', dir].concat(args), { encoding: 'utf8' });
  const ident = ['-c', 'user.name=Test lane', '-c', 'user.email=test@example.com'];
  git(['init', '-q']);
  git(['add', '-A']);
  git(ident.concat(['commit', '-q', '-m', 'Round 9997 (test lane): the tree before the leftover']));
  const body2 = 'console.log("two");\n';
  const name2 = 'app-1.' + sha1_10(body2) + '.js';
  fs.writeFileSync(path.join(dir, name2), body2);   // written and never added: a working-tree leftover
  const r = run(dir);
  assert.equal(r.code, 1, 'the uncommitted leftover passed: ' + r.out);
  assert.match(r.out, /in your working tree, not on main/, 'the refusal should say the file is not committed: ' + r.out);
  assert.ok(!/it is on main:/.test(r.out), 'a working-tree leftover must not be reported as being on main: ' + r.out);
});

check('a stray bundle that is on main is named as being on main', () => {
  const body = 'console.log("one");\n';
  const name = 'app-1.' + sha1_10(body) + '.js';
  const dir = tree({ [name]: body });
  const git = (args) => spawnSync('git', ['-C', dir].concat(args), { encoding: 'utf8' });
  const ident = ['-c', 'user.name=Test lane', '-c', 'user.email=test@example.com'];
  git(['init', '-q']);
  git(['add', '-A']);
  git(ident.concat(['commit', '-q', '-m', 'Round 9996 (test lane): the bundle before the relink']));
  const body2 = 'console.log("two");\n';
  const name2 = 'app-1.' + sha1_10(body2) + '.js';
  fs.writeFileSync(path.join(dir, name2), body2);
  fs.writeFileSync(path.join(dir, 'index.html'),
    '<!doctype html><html><body><script src="' + name2 + '"></script></body></html>\n');
  git(['add', '-A']);
  git(ident.concat(['commit', '-q', '-m', 'Round 9995 (test lane): the rename that left the old file behind']));
  git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  const r = run(dir);
  assert.equal(r.code, 1, 'the committed orphan passed: ' + r.out);
  assert.match(r.out, /it is on main: every lane/, 'the refusal should say the file is on main: ' + r.out);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
