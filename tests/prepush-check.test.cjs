// GUARD-BUDGET: 30 s - measured 18.4 s in a parallel sweep at jobs 6 on 2026-12-17 (slice A of the guard census), against a 5 s
// default. The sweep's jobs number is part of that reading: at six at once the time is partly the box, so the declaration is the
// measurement plus a margin rather than the measurement. Re-measure alone before trimming it.
//
// Round 9104 (worker 8): scripts/prepush-check.sh is the pre-push gate every lane runs before it pushes.
// It used to follow index.html only, so a test-only round walked past the removal-authorship check. This
// test is the gate's own five cases, plus the base-sha check and the short-line rule, run against
// throwaway repositories built in the system temp directory - nothing here touches this repository or the
// network, and nothing depends on a lane's local paths.
//
// The case that must stay red is the second one: a line removed from a file the patch script does not
// cover. If that ever passes, the gate has stopped being a gate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'prepush-check.sh');
const GIT_ENV = Object.assign({}, process.env, {
  GIT_AUTHOR_NAME: 'prepush-check test', GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'prepush-check test', GIT_COMMITTER_EMAIL: 'test@example.invalid'
});
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', env: GIT_ENV });
// Round 8511: rule 7 (identity) arrived after this fixture was written, and the fixture commits as
// test@example.invalid, so every case here failed on the identity check before it reached what it was testing. The gate
// is run with the repository owner's address in the environment it honours - which is also how a lane fixes a wrong
// address for one run - so these cases test what they say they test.
const EXPECT_EMAIL = '226649017+bhedanikhilkumar-code@users.noreply.github.com';
const GATE_ENV = Object.assign({}, process.env, {
  GIT_AUTHOR_EMAIL: EXPECT_EMAIL, GIT_COMMITTER_EMAIL: EXPECT_EMAIL,
  GIT_AUTHOR_NAME: 'prepush-check test', GIT_COMMITTER_NAME: 'prepush-check test',
});
// Round 14901 (queue): a case can hand the gate an extra environment - the lander-write route is an env var, so a case
// that did not set it would be testing the old gate.
const gate = (args, cwd, extra) => spawnSync('sh', [SCRIPT].concat(args), { cwd, encoding: 'utf8', env: Object.assign({}, GATE_ENV, extra || {}) });

// A fixture with its own bare origin, so origin/main exists and the gate has something to compare to.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'prepush-check-'));
const origin = path.join(root, 'origin.git');
const work = path.join(root, 'work');
fs.mkdirSync(origin);
fs.mkdirSync(work);
git(['init', '--bare', '-q', origin], root);
git(['init', '-q'], work);
git(['config', 'user.email', 'test@example.invalid'], work);
git(['config', 'user.name', 'prepush-check test'], work);
git(['remote', 'add', 'origin', origin], work);

const A = path.join(work, 'tests', 'a.test.cjs');
const B = path.join(work, 'tests', 'b.test.cjs');
const C = path.join(work, 'tests', 'c.test.cjs');
const HTML = path.join(work, 'index.html');
const CSS = path.join(work, 'styles.css');
const A_ORIG = '// a test\nconst a = 1;\nassert.equal(a, 1);\n';
const B_ORIG = '// another test\nconst b = 2;\nassert.equal(b, 2);\n';
const HTML_ORIG = '<title>HD Video Player</title>\n<p>a line of app</p>\n';
const CSS_ORIG = '.card {\n  color: red;\n}\n';
fs.mkdirSync(path.join(work, 'tests'));
// Round 9156 added a second step to --with-load: the gate runs the offline shell guard as well as the page-load guard,
// and refuses when that file is absent. So the fixture has to carry both, and this one is tracked from the first
// commit rather than written per case, because reset() cleans untracked files between cases.
// It prints a PASS line rather than being empty on purpose: an empty file exits 0, so the gate would report that it
// ran something it never ran - the defect this fixture exists to catch one level up.
const SHELL = path.join(work, 'tests', 'round9156-the-offline-shell-carries-the-app-script.browser.cjs');
fs.writeFileSync(SHELL, 'console.log("PASS the offline shell boots the app with the network down");\n');
// Round 8511: the bundle-name rule arrived after this fixture too, and it refuses when scripts/check-bundles.sh is
// absent. The fixture carries the real one rather than a stub, because the rule is about what that script proves -
// a bundle's name matching its bytes - and a stub would test the rule against nothing.
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(__dirname, '..', 'scripts', 'check-bundles.sh'), path.join(work, 'scripts', 'check-bundles.sh'));
fs.writeFileSync(A, A_ORIG);
fs.writeFileSync(B, B_ORIG);
fs.writeFileSync(HTML, HTML_ORIG);
fs.writeFileSync(CSS, CSS_ORIG);
// Round 14901 (queue): the lander writes package.json itself when it allocates a version, so the fixture carries one.
const PKG = path.join(work, 'package.json');
const PKG_ORIG = '{\n  "name": "fixture",\n  "version": "1.0.0"\n}\n';
fs.writeFileSync(PKG, PKG_ORIG);
git(['add', '-A'], work);
git(['commit', '-q', '-m', 'fixture'], work);
git(['branch', '-M', 'main'], work);
git(['push', '-q', '-u', 'origin', 'main'], work);
const BASE = git(['rev-parse', 'origin/main'], work).trim();

const patchFile = (name, body) => { const p = path.join(root, name); fs.writeFileSync(p, body); return p; };
const reset = () => { git(['checkout', '--', '.'], work); git(['clean', '-fdq'], work); };
const rows = [];

try {
  // 1. A test-only round whose patch authors the line it removes. Run from the work tree with no --repo,
  //    because that is how a lane runs it.
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  // Round 13457 (worker 4): 13385 made "every changed tracked file is named by a patch" the rule, so a patch that only
  // carried the removed line no longer names the file it patches, and the gate refuses the worktree as changes it did
  // not make. The case's meaning is unchanged - an authored removal passes - so the patch names its file as well.
  const p1 = patchFile('patch1.py', 'p = "tests/a.test.cjs"\nold="// a test"\n');
  let r = gate([p1], work);
  assert.equal(r.status, 0, 'a test-only round with an authored removal passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /removed lines checked: 1/, 'it checked the one removed line');
  assert.match(r.stdout, /tests\/a\.test\.cjs  \+1 -1/, 'the changed set is printed with its counts');
  assert.match(r.stdout, /note: index\.html is not in the changed set/, 'and it says index.html is not in the set');
  assert.match(r.stdout, /no scripts\/prepush-parse\.mjs in this repo - the parse check is skipped/, 'a fixture without the parse check says so instead of pretending it ran');
  rows.push('test-only, authored: exit 0, 1 removed line checked, stat line tests/a.test.cjs +1 -1, and the output says index.html is not in the set');

  // 2. The case that must stay red: a second test file is edited and no patch script names it. The gate has to
  //    say the worktree holds a change this patch did not make - not accuse the patch of deleting a line.
  fs.writeFileSync(B, '// another test, revised\nconst b = 2;\nassert.equal(b, 2);\n');
  r = gate(['--repo', work, p1], root);
  assert.equal(r.status, 1, 'a change the patch did not make fails the gate: ' + r.stdout);
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'it names the real state');
  assert.match(r.stderr, /tests\/b\.test\.cjs/, 'and the file');
  assert.doesNotMatch(r.stderr, /unauthored removal/, 'without accusing the patch of a deletion it did not make');
  rows.push('a second file the patch never names: exit 1, called a change the patch did not make');
  reset();

  // 2c. Round 13457 (worker 4): the hole 13385 closed, and the case this guard could not see. A tracked file that only
  //     GAINS a line has no removal to author, so before 13385 it passed the gate untouched - a round could change a
  //     file no patch declares as long as it only added to it. It is the same complaint, asked of every changed tracked
  //     file whether its lines went in or came out.
  fs.appendFileSync(B, '// a line this patch never carries\n');
  r = gate(['--repo', work, p1], root);
  assert.equal(r.status, 1, 'a tracked file that only gained a line, unnamed by the patch, fails: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'it is the changed-set complaint, not a deletion one');
  assert.match(r.stderr, /tests\/b\.test\.cjs/, 'and it names the file that only gained');
  assert.doesNotMatch(r.stderr, /unauthored removal/, 'nothing was removed, so nothing may be accused of it');
  rows.push('a tracked file that only gained a line, unnamed: exit 1, the changed-set complaint');
  reset();

  // 2b. A file the patch does name, whose removed line the patch does not carry, is the removals complaint -
  //     the escape-trap case, and the one that message is for.
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  const p2 = patchFile('patch2.py', 'p = "tests/a.test.cjs"\nold = "a line that is not the one that went"\n');
  r = gate(['--repo', work, p2], root);
  assert.equal(r.status, 1, 'an unauthored removal in a named file fails: ' + r.stdout);
  assert.match(r.stderr, /unauthored removal in tests\/a\.test\.cjs/, 'the gate accuses the line, not the tree');
  assert.doesNotMatch(r.stderr, /changes this patch did not make/, 'and does not blame the worktree');
  rows.push('named file, unauthored line: exit 1, the removals message');
  reset();

  // 2d. Round 14901 (queue), to w13's lander: the lander writes the version itself, and rule 3 used to refuse that file as
  //     a change the patch did not make - so a round could not land its own version bump. PREPUSH_LANDER_WRITES names it,
  //     and it counts as authored only while its whole diff is the version line.
  fs.writeFileSync(PKG, PKG_ORIG.replace('"1.0.0"', '"1.0.1"'));
  r = gate(['--repo', work, p1], root, { PREPUSH_LANDER_WRITES: 'package.json' });
  assert.equal(r.status, 0, 'a version-only lander write passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /package\.json is the lander's own write/, 'and the gate says whose it was');
  rows.push('a version-only lander write: exit 0, named as the lander\'s own');

  // 2e. The same file with one more line changed is not a lander write any more: that route would otherwise hide any
  //     change at all behind the version bump.
  fs.writeFileSync(PKG, PKG_ORIG.replace('"1.0.0"', '"1.0.2"').replace('"name": "fixture"', '"name": "fixture-renamed"'));
  r = gate(['--repo', work, p1], root, { PREPUSH_LANDER_WRITES: 'package.json' });
  assert.equal(r.status, 1, 'a lander write that carries another line fails: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /package\.json is declared a lander write, but its diff is more than the version line/, 'it names the rule that refused');
  assert.match(r.stderr, /fixture-renamed/, 'and prints the line that was not the version');
  rows.push('a lander write with another line: exit 1, refused by name with the line printed');

  // 2f. And without the declaration the file is what it always was: a change the patch did not make.
  fs.writeFileSync(PKG, PKG_ORIG.replace('"1.0.0"', '"1.0.3"'));
  r = gate(['--repo', work, p1], root);
  assert.equal(r.status, 1, 'a version bump nobody declared still fails: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'the ordinary changed-set complaint');
  rows.push('a version bump with no declaration: exit 1, the ordinary changed-set complaint');
  reset();

  // 3. A gate that checks nothing passes everything, so an empty change set fails.
  r = gate(['--repo', work, p1], root);
  assert.equal(r.status, 1, 'nothing changed fails: ' + r.stdout);
  assert.match(r.stderr, /nothing changed against origin\/main/, 'and says why');
  rows.push('nothing changed: exit 1');

  // 4. The index.html road still works - the change the old gate was written for.
  fs.writeFileSync(HTML, '<title>HD Video Player</title><!-- a comment -->\n<p>a line of app</p>\n');
  const p4 = patchFile('patch4.py', 'p = "index.html"\nold="<title>HD Video Player</title>"\n');
  const BG4 = path.join(work, 'tests', 'round8513-inline-scripts-parse.browser.cjs');
  fs.writeFileSync(BG4, 'console.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work, '--with-load', p4], root);
  assert.equal(r.status, 0, 'an authored index.html change passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /removed lines checked: 1/, 'it checked the one removed line');
  assert.match(r.stdout, /index\.html  \+1 -1/, 'the stat line names index.html with its counts');
  assert.doesNotMatch(r.stdout, /index\.html is not in the changed set/, 'and it does not claim index.html is absent');
  assert.match(r.stdout, /the offline shell: PASS the offline shell boots the app with the network down/,
    'and it ran the offline shell guard it now asks for, rather than skipping it');
  rows.push('index.html, authored: exit 0, 1 removed line checked, stat line index.html +1 -1, offline shell ran');
  fs.unlinkSync(BG4);
  reset();

  // 5. A brand-new test file has no removals to author, and must not be treated as an error.
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  r = gate(['--repo', work, p1], root);
  assert.equal(r.status, 0, 'a new untracked test file passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /tests\/c\.test\.cjs  new file \(untracked\), 2 lines/, 'the stat line names the new file, its size and that it is untracked');
  assert.match(r.stdout, /removed lines checked: 0/, 'and checks no removals');
  rows.push('new untracked test file: exit 0, 0 removed lines, stat line says new file (untracked), 2 lines');
  reset();

  // 6. The base check: the sha the patch was applied on has to still be origin/main.
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  r = gate(['--repo', work, '--base', '0'.repeat(40), p1], root);
  assert.equal(r.status, 1, 'a stale base fails: ' + r.stdout);
  assert.match(r.stderr, /main moved since the patch was applied/, 'and says main moved');
  const baseFile = path.join(root, 'base.txt');
  fs.writeFileSync(baseFile, BASE + '\n');
  r = gate(['--repo', work, '--base-file', baseFile, p1], root);
  assert.equal(r.status, 0, 'the matching base recorded in a file passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /ok base: patched on/, 'and it reports the base it checked');
  rows.push('base: stale sha exit 1, matching sha from a file exit 0');
  reset();

  // 7. A short removed line has to match a whole line in a patch script, not a substring of one. The
  //    closing brace of a rule is one character, and it appears inside almost any patch script.
  fs.writeFileSync(CSS, '.card {\n  color: red;\n');
  const p7 = patchFile('patch7.py', 'p = "styles.css"\nold = ".card {"\n');
  r = gate(['--repo', work, p7], root);
  assert.equal(r.status, 1, 'a short unauthored removal fails: ' + r.stdout);
  assert.match(r.stderr, /unauthored removal in styles\.css: \}/, 'the one-character line is caught');
  rows.push('short removed line: exit 1 unless a patch script has it as a whole line');
  reset();

  // 8. A round that removes nothing needs no patch script at all. Most test-only rounds have this shape, and
  //    a gate that demands a placeholder here teaches people to stop reading its arguments.
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 0, 'a change with no removals and no patch script passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /no patch scripts given/, 'it says it had no patch scripts to check against');
  assert.match(r.stdout, /removed lines checked: 0/, 'and that there was nothing to author');
  rows.push('no removals and no patch script: exit 0, says it had no patch scripts');
  reset();

  // 9. The same invocation with a removal in it has to fail, and say what is missing.
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 1, 'a removal with no patch script fails: ' + r.stdout);
  // Round 13457 (worker 4): 13385 asks the changed-set question before the removals one, so with no patch at all
  // nothing names the file and that is the complaint it makes. The case still holds - a removal with no patch
  // script is refused - and the gate now names the state instead of counting a line it has no author for.
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'and says the change has no author');
  assert.match(r.stderr, /tests\/a\.test\.cjs/, 'naming the file it refuses');
  rows.push('a removal and no patch script: exit 1, the changed-set complaint names the file');
  reset();

  // 10. The parse check refuses the push and its block-and-line message is shown.
  fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
  const PARSE = path.join(work, 'scripts', 'prepush-parse.mjs');
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  fs.writeFileSync(PARSE, 'console.log(JSON.stringify({ block: 7, startsAtLine: 41234, atBlockLine: 9, error: "Unexpected token }" }));\nprocess.exit(1);\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 1, 'an unparseable index.html fails the gate: ' + r.stdout);
  assert.match(r.stderr, /index\.html does not parse/, 'it says the page does not parse');
  assert.match(r.stderr, /"block":7,"startsAtLine":41234,"atBlockLine":9/, 'and keeps the block and line the check named');
  rows.push('parse check fails: exit 1, keeps the block and line it named');

  // 11. And when it passes, the gate quotes it rather than saying nothing.
  fs.writeFileSync(PARSE, 'console.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 0, 'a parseable tree passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /OK - PASS all 97 inline script blocks in index\.html parse/, 'it reports the check in its own words');
  rows.push('parse check passes: exit 0, quotes "PASS all 97 inline script blocks"');

  // 12. A landing must not launch a browser. The fuller guard is present and writes a marker when it runs;
  //     the default gate leaves no marker, and --with-load does.
  const GUARD = path.join(work, 'tests', 'round8513-inline-scripts-parse.test.cjs');
  const MARK = path.join(root, 'guard-ran.txt');
  fs.writeFileSync(GUARD, 'require("node:fs").writeFileSync(' + JSON.stringify(MARK) + ', "ran");\nconsole.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 0, 'the default landing passes without the page load: ' + r.stdout + r.stderr);
  assert.equal(fs.existsSync(MARK), false, 'the browser guard did not run at landing time');
  rows.push('default landing: the page-load guard does not run, so a landing stays slot-free');
  r = gate(['--repo', work, '--with-load'], root);
  assert.equal(r.status, 0, '--with-load runs the fuller guard: ' + r.stdout + r.stderr);
  assert.equal(fs.existsSync(MARK), true, 'and with the flag the guard ran');
  rows.push('--with-load: the page-load guard runs on request');
  fs.unlinkSync(GUARD);
  fs.rmSync(MARK, { force: true });
  fs.unlinkSync(PARSE);
  reset();

  // 13. --with-load finds its own module path, so the page-load guard cannot fail on a module the patch never
  //     touched. A fixture with node_modules/playwright and a guard is enough to see it say where it looked.
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  const GUARD2 = path.join(work, 'tests', 'round8513-inline-scripts-parse.test.cjs');
  fs.writeFileSync(GUARD2, 'console.log("PASS all 97 inline script blocks in index.html parse");\n');
  fs.mkdirSync(path.join(work, 'node_modules', 'playwright'), { recursive: true });
  fs.writeFileSync(path.join(work, 'node_modules', 'playwright', 'package.json'), '{"name":"playwright","version":"0.0.0"}\n');
  r = spawnSync('sh', [SCRIPT, '--repo', work, '--with-load'], { cwd: root, encoding: 'utf8', env: Object.assign({}, GATE_ENV, { NODE_PATH: '' }) });
  assert.equal(r.status, 0, 'a repo with its own playwright passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /node modules for the page-load guard: .*\/node_modules/, 'it says which module path it used');
  rows.push('module path: --with-load sets NODE_PATH from the repo\'s own node_modules and says so');
  fs.unlinkSync(GUARD2);
  fs.rmSync(path.join(work, 'node_modules'), { recursive: true, force: true });
  reset();

  // 14. A lane that points at a shared module directory must not list its symlink as a change every round.
  //     node_modules is left out of the changed set and the count of what was left out is printed.
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  fs.mkdirSync(path.join(work, 'node_modules', 'left-pad'), { recursive: true });
  fs.writeFileSync(path.join(work, 'node_modules', 'left-pad', 'index.js'), 'module.exports = 1;\n');
  r = gate(['--repo', work], root);
  assert.equal(r.status, 0, 'a tree with node_modules passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /ignored 1 path\(s\) under node_modules/, 'it says it ignored one');
  assert.doesNotMatch(r.stdout, /node_modules\/left-pad\/index\.js/, 'and does not list the file as a change');
  assert.match(r.stdout, /tests\/c\.test\.cjs  new file \(untracked\), 2 lines/, 'while the real change is still listed');
  rows.push('node_modules: left out of the changed set, counted, and the real change still listed');
  fs.rmSync(path.join(work, 'node_modules'), { recursive: true, force: true });
  reset();

  // 15. A short sha of the right commit passes. Comparing a 12-character sha to a 40-character one as strings
  //     used to say "main moved" when main had not moved, which sends a lane looking for a rebase it does not
  //     need - the defect this round fixes.
  fs.writeFileSync(C, '// a new test\nassert.ok(true);\n');
  const SHORT = BASE.slice(0, 7);
  r = gate(['--repo', work, '--base', SHORT], root);
  assert.equal(r.status, 0, 'a 7-character sha of current main passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /ok base: patched on /, 'and it reports the base it checked');
  assert.doesNotMatch(r.stderr, /main moved/, 'without claiming main moved');
  rows.push('base: a 7-character sha of current main passes');

  // 16. A base that is genuinely one commit behind still fails, in the same words.
  git(['commit', '--allow-empty', '-m', 'advance main for the base test'], work);
  git(['push', '-q', 'origin', 'main'], work);
  r = gate(['--repo', work, '--base', BASE], root);
  assert.equal(r.status, 1, 'a base one commit behind fails: ' + r.stdout);
  assert.match(r.stderr, /main moved since the patch was applied/, 'in the same words it always used');
  rows.push('base: one commit behind fails with "main moved since the patch was applied"');
  reset();

  // 17. A very long removed line - the shape of every minified line in index.html - is checked like any other.
  //     The gate used to hand the line to grep as an argument, and a 400-line patch of long lines overflowed the
  //     argument list: grep failed, the check that would have authored the lines never ran, and the gate reported
  //     the tree as foreign. Measured on this repository, the type-scale round refused three times that way.
  const LONG = 'const longLine = "' + 'x'.repeat(4000) + Date.now() + '";';
  fs.writeFileSync(C, LONG + '\nconst c = 3;\n');
  git(['add', '-A'], work);
  git(['commit', '-q', '-m', 'a very long line'], work);
  git(['push', '-q', 'origin', 'main'], work);
  fs.writeFileSync(C, 'const c = 3;\n');
  const pLong = patchFile('patchLong.py', 'p = "tests/c.test.cjs"\n' + LONG + '\n');
  r = gate(['--repo', work, pLong], root);
  assert.equal(r.status, 0, 'a 4000-character removed line that a patch carries passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /removed lines checked: 1/, 'it checked the one removed line');
  rows.push('a 4000-character removed line, authored: exit 0');
  reset();

  // 17b. And the same line unauthored is still refused - the fix must not weaken the check it unblocked.
  const LONG2 = LONG.replace('"', '"y');
  fs.writeFileSync(C, LONG2 + '\nconst c = 3;\n');
  git(['add', '-A'], work);
  git(['commit', '-q', '-m', 'a very long line, again'], work);
  git(['push', '-q', 'origin', 'main'], work);
  fs.writeFileSync(C, 'const c = 3;\n');
  const pOther = patchFile('patchOther.py', 'p = "tests/c.test.cjs"\nold = "a line that is not the one that went"\n');
  assert.ok(LONG2 !== LONG, 'the second long line differs from the first');
  r = gate(['--repo', work, pOther], root);
  assert.equal(r.status, 1, 'the same long line unauthored still fails: ' + r.stdout);
  assert.match(r.stderr, /unauthored removal in tests\/c\.test\.cjs/, 'and the message names the file');
  rows.push('a 4000-character removed line, unauthored: exit 1');
  reset();

  // 18. The state most lanes are actually in: an untracked node_modules. --commit has to ignore it, because no
  //     commit carries a module directory by design, and a check that lists it as a file the commit does not
  //     contain refuses every lane that ran its browser tests in place. The other direction holds too: a real
  //     uncommitted file is still refused, and named without module noise around it.
  fs.mkdirSync(path.join(work, 'node_modules', 'left-pad'), { recursive: true });
  fs.writeFileSync(path.join(work, 'node_modules', 'left-pad', 'index.js'), 'module.exports = 1;\n');
  fs.appendFileSync(C, '// and one more line\n');
  git(['add', 'tests/c.test.cjs'], work);
  git(['commit', '-q', '-m', 'a committed new test'], work);
  // Round 13457 (worker 4): the committed change to tests/c.test.cjs is a changed tracked file, and since 13385 the gate
  // wants a patch to name it. A patch that names it and removes nothing is all this case needs; the node_modules
  // question it asks is untouched.
  const p18 = patchFile('patch18.py', 'p = "tests/c.test.cjs"\n');
  r = gate(['--repo', work, '--commit', 'HEAD', p18], root);
  assert.equal(r.status, 0, 'an untracked node_modules is not a change the commit lacks: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /ok commit: every changed file is in HEAD/, 'it approves the commit');
  assert.doesNotMatch(r.stdout + r.stderr, /node_modules\/left-pad/, 'and never names the module file');
  rows.push('--commit with an untracked node_modules: exit 0, node_modules never named');
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  r = gate(['--repo', work, '--commit', 'HEAD'], root);
  assert.equal(r.status, 1, 'a real uncommitted file is still refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /tests\/a\.test\.cjs/, 'the refusal names the real file');
  assert.doesNotMatch(r.stderr, /node_modules/, 'and says nothing about node_modules');
  rows.push('--commit with a real uncommitted file, node_modules present: exit 1, names only the real file');
  fs.rmSync(path.join(work, 'node_modules'), { recursive: true, force: true });
  reset();

  // 18. The state most lanes are actually in: an untracked node_modules. --commit has to ignore it, because no
  //     commit carries a module directory by design, and a check that lists it as a file the commit does not
  //     contain refuses every lane that ran its browser tests in place. The other direction holds too: a real
  //     uncommitted file is still refused, and named without module noise around it.
  fs.mkdirSync(path.join(work, 'node_modules', 'left-pad'), { recursive: true });
  fs.writeFileSync(path.join(work, 'node_modules', 'left-pad', 'index.js'), 'module.exports = 1;\n');
  fs.appendFileSync(C, '// and one more line\n');
  git(['add', 'tests/c.test.cjs'], work);
  git(['commit', '-q', '-m', 'a committed new test'], work);
  r = gate(['--repo', work, '--commit', 'HEAD', p18], root);
  assert.equal(r.status, 0, 'an untracked node_modules is not a change the commit lacks: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /ok commit: every changed file is in HEAD/, 'it approves the commit');
  assert.doesNotMatch(r.stdout + r.stderr, /node_modules\/left-pad/, 'and never names the module file');
  rows.push('--commit with an untracked node_modules: exit 0, node_modules never named');
  fs.writeFileSync(A, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  r = gate(['--repo', work, '--commit', 'HEAD'], root);
  assert.equal(r.status, 1, 'a real uncommitted file is still refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /tests\/a\.test\.cjs/, 'the refusal names the real file');
  assert.doesNotMatch(r.stderr, /node_modules/, 'and says nothing about node_modules');
  rows.push('--commit with a real uncommitted file, node_modules present: exit 1, names only the real file');
  fs.rmSync(path.join(work, 'node_modules'), { recursive: true, force: true });
  reset();

  // 19. --with-load has to find the guard under the name the repository gives it, and has to fail when it cannot. The
  //     guard was renamed to .browser.cjs when the repository started separating browser tests by suffix, and the gate
  //     kept looking for .test.cjs: every --with-load run since said "no guard in this repo - skipped" and passed, which
  //     is the one answer an explicit request for a page load must never give.
  const D = path.join(work, 'tests', 'd.test.cjs');
  fs.writeFileSync(D, '// a new test\nassert.ok(true);\n');
  const BGUARD = path.join(work, 'tests', 'round8513-inline-scripts-parse.browser.cjs');
  const MARK2 = path.join(root, 'guard2-ran.txt');
  fs.writeFileSync(BGUARD, 'require("node:fs").writeFileSync(' + JSON.stringify(MARK2) + ', "ran");\nconsole.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work, '--with-load', p18], root);
  assert.equal(r.status, 0, '--with-load runs a guard named .browser.cjs: ' + r.stdout + r.stderr);
  assert.equal(fs.existsSync(MARK2), true, 'and the browser-named guard actually ran');
  rows.push('--with-load finds the guard under its .browser.cjs name and runs it');
  fs.unlinkSync(BGUARD);
  r = gate(['--repo', work, '--with-load', p18], root);
  assert.equal(r.status, 1, '--with-load with no guard fails instead of skipping: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /--with-load was asked for/, 'and says the page load was asked for and could not run');
  rows.push('--with-load with no guard in the repository: exit 1, not a silent skip');
  fs.unlinkSync(D);
  fs.rmSync(MARK2, { force: true });
  reset();

  // 20. A change to the boot path requires the page load, and the gate refuses without it. The flag used to be
  //     something a lane had to remember; this keys the requirement to what changed, so it cannot be forgotten.
  fs.writeFileSync(HTML, '<title>HD Video Player</title><!-- a boot-path edit -->\n<p>a line of app</p>\n');
  const p20 = patchFile('patch20.py', 'p = "index.html"\nold="<title>HD Video Player</title>"\n');
  r = gate(['--repo', work, p20, p18], root);
  assert.equal(r.status, 1, 'an index.html change without --with-load is refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /index\.html is on the boot path/, 'and says why');
  assert.match(r.stderr, /--with-load/, 'and names the flag that satisfies it');
  rows.push('index.html changed, no --with-load: exit 1, says it is the boot path');
  const BG2 = path.join(work, 'tests', 'round8513-inline-scripts-parse.browser.cjs');
  fs.writeFileSync(BG2, 'console.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work, '--with-load', p20, p18], root);
  assert.equal(r.status, 0, 'the same change with --with-load passes: ' + r.stdout + r.stderr);
  rows.push('index.html changed with --with-load: exit 0');
  fs.unlinkSync(BG2);
  reset();

  // 21. A step that exits 0 and prints no PASS line has proved nothing, and the gate used to report it as a pass: an
  //     empty stub exits 0, so the OK line read "OK - the offline shell: " with nothing after the colon. Same defect
  //     as a fixture that returns what the code looks for, one level up: the gate trusted an exit status instead of
  //     the step's own words. Both --with-load steps now have to print their proof, in their own direction.
  fs.writeFileSync(SHELL, '');
  const p21 = patchFile('patch21.py', "p = 'tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs'\nold = 'console.log(\"PASS the offline shell boots the app with the network down\");'\n");
  const BG21 = path.join(work, 'tests', 'round8513-inline-scripts-parse.browser.cjs');
  fs.writeFileSync(BG21, 'console.log("PASS all 97 inline script blocks in index.html parse");\n');
  r = gate(['--repo', work, '--with-load', p21, p18], root);
  assert.equal(r.status, 1, 'a guard that prints no PASS line fails the gate: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /the offline shell guard printed no proven line/, 'and the gate says the guard proved nothing');
  assert.match(r.stderr, /exited 0 but printed no PASS line/, 'in words that name what it saw');
  assert.doesNotMatch(r.stdout, /OK - the offline shell:\s*$/m, 'it never prints an OK line with nothing after the colon');
  rows.push('a guard that exits 0 and prints no PASS line: exit 1, "printed no proven line"');
  fs.writeFileSync(SHELL, 'console.log("PASS the offline shell boots the app with the network down");\n');
  fs.writeFileSync(BG21, '// says nothing at all\n');
  r = gate(['--repo', work, '--with-load', p18], root);
  assert.equal(r.status, 1, 'the page-load guard is held to the same rule: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /the page-load guard printed no proven line/, 'and is named the same way');
  rows.push('the page-load guard held to the same rule: exit 1, "printed no proven line"');
  fs.unlinkSync(BG21);
  reset();

  // 21. A test file that does not parse is a red in the suite, and the diff cannot show it. The gate parses every test
  //     file in the tree, so a corrupted one is named here with its error instead of being found later by whoever
  //     happens to run that file.
  const REAL = path.join(__dirname, '..');
  fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
  fs.copyFileSync(path.join(REAL, 'scripts', 'check-test-syntax.cjs'), path.join(work, 'scripts', 'check-test-syntax.cjs'));
  const BROKEN = path.join(work, 'tests', 'zz-broken.test.cjs');
  fs.writeFileSync(BROKEN, 'const a = ;\n');
  r = gate(['--repo', work, p18], root);
  assert.equal(r.status, 1, 'a test file that does not parse fails the gate: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /zz-broken\.test\.cjs/, 'and the gate names the file');
  assert.match(r.stderr, /Unexpected token/, 'and quotes the parse error it hit');
  rows.push('a test file that does not parse: exit 1, the file named with its parse error');
  fs.writeFileSync(BROKEN, 'assert.ok(true);\n');
  r = gate(['--repo', work, p18], root);
  assert.equal(r.status, 0, 'and once it parses the gate is green again: ' + r.stdout + r.stderr);
  // Round 14871 (lane queue): the gate now proves only the test files in its changed set, so the line names that count.
  assert.match(r.stdout, /OK - (?:\d+ of \d+ test file\(s\) in the changed set|all \d+ test files) parse/, 'reporting the count it parsed');
  rows.push('the same file once it parses: exit 0, the count it parsed');
  fs.unlinkSync(BROKEN);
  fs.rmSync(path.join(work, 'scripts'), { recursive: true, force: true });
  reset();

  // 22. A whole-file deletion is authorised by its hash pair, wholesale - not line by line. Worker 3's round 9369
  //     deleted a 2 MB file, the pair was verified, and the line check still ran over that file's hunks and refused
  //     the landing as an unauthored removal. A deletion whose base hash holds is now decided before any line of the
  //     file is looked at, and the gate says in its own words that the removal was authorised wholesale.
  const crypto = require('node:crypto');
  const blobHash = (rev) => crypto.createHash('sha256').update(git(['cat-file', 'blob', 'origin/main:' + rev], work)).digest('hex');
  fs.unlinkSync(B);
  // 22d. The pair names the file the way the lane's diff printed it. A leading ./ used to miss the lookup, so a
  //      verified deletion fell through to the line check and was refused as an unauthored removal - that is the
  //      false positive this case exists for, and it is why the lookup normalises the path now.
  const p22d = patchFile('patch22d.py', 'WHOLEFILE_0 = "./tests/b.test.cjs ' + blobHash('tests/b.test.cjs') + ' absent"\n');
  r = gate(['--repo', work, p22d, p18], root);
  assert.equal(r.status, 0, 'a deletion declared with a leading ./ still authorises the removal: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /tests\/b\.test\.cjs is authorised by hash for its removal/, 'the lookup normalises the path');
  rows.push('a deletion declared as ./tests/b.test.cjs: exit 0, the pair still authorises it');
  const p22 = patchFile('patch22.py', 'WHOLEFILE_0 = "tests/b.test.cjs ' + blobHash('tests/b.test.cjs') + ' absent"\n');
  r = gate(['--repo', work, p22, p18], root);
  assert.equal(r.status, 0, 'a deletion authorised by its hash pair passes: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /tests\/b\.test\.cjs is authorised by hash for its removal: wholesale, not line by line/,
    'and the gate says the removal was authorised wholesale, not line by line');
  assert.doesNotMatch(r.stderr, /unauthored removal/, 'it does not accuse the patch of a line it did not carry');
  rows.push('a file deleted with its hash pair: exit 0, "authorised by hash for its removal: wholesale, not line by line"');


  // 22b. The pair is a claim about one specific file, so a base hash that is not origin/main's refuses the deletion by
  //      name instead of walking 400,000 removed lines looking for an author for each one.
  const p22b = patchFile('patch22b.py', 'WHOLEFILE_0 = "tests/b.test.cjs ' + '0'.repeat(64) + ' absent"\n');
  r = gate(['--repo', work, p22b, p18], root);
  assert.equal(r.status, 1, 'a deletion with the wrong base hash fails: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /the deletion of tests\/b\.test\.cjs is not authorised/, 'and the gate names the deletion, not a line');
  assert.match(r.stderr, /declare WHOLEFILE_/, 'and says how to author it');
  rows.push('a deletion with the wrong base hash: exit 1, "the deletion of tests/b.test.cjs is not authorised"');
  reset();

  // 22c. The hash path authorises one file, not the round: a kept file whose removed line no patch carries still
  //      fails beside a verified pair for another file.
  fs.writeFileSync(CSS, '.card {\n  color: red;\n');
  const aHash = blobHash('tests/a.test.cjs');
  const p22c = patchFile('patch22c.py', 'WHOLEFILE_0 = "tests/a.test.cjs ' + aHash + ' ' + aHash + '"\np = "styles.css"\nold = ".card {"\n');
  r = gate(['--repo', work, p22c, p18], root);
  assert.equal(r.status, 1, 'a kept file with an unauthored removal still fails: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /unauthored removal in styles\.css/, 'and the gate still names the line');
  rows.push('a kept file with an unauthored removal beside a verified pair: exit 1, the line is still named');
  reset();

  console.log('PASS the pre-push gate follows the files that changed\n  ' + rows.join('\n  '));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
