// GUARD-BUDGET: 5 s - measured 1.4 s in this box's own pool on 2026-12-26, plus margin.
// Round 12708 (w4): two bundle rounds stack, and the first commit carries only the first round's work.
//
// A bundle round's file name only exists after that round's relink, and for the second round of a stack it depends on the
// first round's relink - so a lane cannot type it in the --round file before the landing starts. This round lets a round
// name app-N.*.js and has the stack resolve it on the tree that round's prep produced.
//
// The assertion that matters is the first commit's bundle. Under one combined prep and one relink there is a single bundle
// built from both rounds' edits, so the first commit would carry the second round's work with both commits verified and
// both tests green - the history lying. This guard reads the bytes each commit actually carried out of the API stub's log
// (createCommitOnBranch goes through the stub, land.py 240-243), so it is checking the commit, not the landing's sentence.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const RELINK = path.join(ROOT, 'scripts', 'vp-relink.cjs');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

// One scratch repo per case: a page that names one bundle, a manifest that records it, the repo's real relink, and a stub
// gate. The gate is stubbed because this guard is about the stack's file resolution and what each commit carries; the
// gate's own rules have their own guards.
function scratch({ bundles = ['app-1.aaaaaaaaaa.js'], glob = 'app-1.*.js', name = 'case' } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stack-glob-' + name + '-'));
  const work = path.join(tmp, 'work');
  const bare = path.join(tmp, 'origin.git');
  fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
  const tags = bundles.map((b, i) => '  <script src="' + b + '"></script>').join('\n');
  fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html>\n<html><body>\n' + tags + '\n</body></html>\n');
  for (const b of bundles) fs.writeFileSync(path.join(work, b), '/* base */\nvar base = 1;\n');
  fs.writeFileSync(path.join(work, 'scripts', 'bundles.manifest'),
    bundles.map((b) => b + ' ' + require('node:crypto').createHash('sha1')
      .update(fs.readFileSync(path.join(work, b))).digest('hex').slice(0, 10)).sort().join('\n') + '\n');
  fs.writeFileSync(path.join(work, 'scripts', 'vp-relink.cjs'), fs.readFileSync(RELINK));
  fs.writeFileSync(path.join(work, 'scripts', 'mkpatch.py'), fs.readFileSync(path.join(ROOT, 'scripts', 'mkpatch.py')));
  // the smoke load is a stub too: it needs a browser, and this guard is not about the page booting
  fs.writeFileSync(path.join(work, 'scripts', 'smoke-load.cjs'),
    "console.log('SMOKE-OK stub load');\n");
  fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'),
    '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  // the ledger the landing writes its row into, committed, so the row it adds is the ledger's own change and not a dirty tree
  fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
  fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'),
    '# Round numbers\n\nOne line per number, added by the landing that took it.\n\n| number | lane | date | round |\n'
    + '| --- | --- | --- | --- |\n');
  // Round w13: a landing allocates a version and reads it back from the tree it commits, so the fixture carries the
  // file - without it every stack stopped at "carries no version at all".
  fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'probe', version: '36.2.0' }, null, 2));

  // Each round: append its own marker to the bundle the page currently names, relink, print the plan. No reset - a stack's
  // rounds are cumulative and a resetting prep is refused for round two.
  const roundFiles = [];
  for (const [i, marker] of ['ONE', 'TWO'].entries()) {
    const n = i + 1;
    fs.writeFileSync(path.join(work, 'scripts', 'prep' + n + '.cjs'), [
      "const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');",
      "const root = path.resolve(__dirname, '..');",
      "const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');",
      "const named = (page.match(/app-\\d+\\.[0-9a-f]{10}\\.js/g) || [])[0];",
      "if (!named) { console.error('no bundle named in index.html'); process.exit(2); }",
      "const p = path.join(root, named);",
      // Round w13: the landing writes a version into package.json and the commit has to carry it, so the round
      // declares it the way every lane's prep does.
      "const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));",
      "pkg.version = '36." + (9 + n) + ".0';",
      "fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg, null, 2));",
      "fs.appendFileSync(p, 'var MARK_" + marker + " = 1;\\n');",
      "execFileSync('node', ['scripts/vp-relink.cjs', named], { cwd: root, stdio: 'inherit' });",
      "const now = (fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/app-\\d+\\.[0-9a-f]{10}\\.js/g) || [])[0];",
      // Round w13: the relink writes the new bundle and names the old one for deletion, so the prep removes it here - the
      // delete glob is checked against the tree before the commit, and a file the prep left behind fails that check.
      "if (now !== named) { try { fs.unlinkSync(p); } catch (e) {} }",
      "const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();",
      "execFileSync('python3', ['scripts/mkpatch.py', '--declarations-only', 'package.json', 'scripts/patch-" + ("1266" + (n - 1)) + ".py', head, 'index.html', named, now, 'scripts/bundles.manifest', 'tests/round1.cjs', 'tests/round2.cjs', 'rounds/NUMBERS.md', 'package.json'], { cwd: root, stdio: 'inherit' });",
      "console.log('patch scripts/patch-" + ("1266" + (n - 1)) + ".py');",
      "console.log('base ' + head);",
      "console.log('files index.html " + glob + " scripts/bundles.manifest tests/round" + n + ".cjs rounds/NUMBERS.md package.json');",
    ].join('\n'));
    fs.writeFileSync(path.join(work, 'tests', 'round' + n + '.cjs'),
      "const assert = require('assert'); const fs = require('fs'); const path = require('path');\n"
      + "const root = path.resolve(__dirname, '..');\n"
      + "const named = (fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/app-\\d+\\.[0-9a-f]{10}\\.js/g) || [])[0];\n"
      + "assert.ok(named, 'the page names a bundle');\n"
      + "assert.ok(fs.readFileSync(path.join(root, named), 'utf8').includes('MARK_" + marker + "'), 'the shipped bundle carries the marker of round " + n + "');\n"
      + "console.log('round " + n + ": the page names a bundle that carries its marker');\n");
    const msg = path.join(tmp, 'm' + n + '.txt');
    fs.writeFileSync(msg, 'Round 1266' + (n - 1) + ' (w4): probe round ' + n + '\n');
    const t = path.join(tmp, 't' + n + '.txt');
    const b = path.join(tmp, 'b' + n + '.txt');
    // Round 13818 (worker 5): the title file has to name the round it takes. Round 13679 made that a refusal before
    // anything is committed - a merge whose subject carries no number has nothing for a ledger row to be compared
    // against - and this fixture's titles said "probe round 1", so the stack refused at the title instead of ever
    // reaching the file resolution this guard is about. The subject is the round's own, the way a lane writes it.
    fs.writeFileSync(t, 'Round 1266' + (n - 1) + ' (w4): probe round ' + n + '\n');
    fs.writeFileSync(b, 'probe round ' + n + '\n');
    const spec = path.join(tmp, 'round' + n + '.json');
    fs.writeFileSync(spec, JSON.stringify({
      message_file: msg, title_file: t, body_file: b,
      files: ['index.html', glob, 'scripts/bundles.manifest', 'tests/round' + n + '.cjs', 'rounds/NUMBERS.md', 'package.json'],
      // Round 13411 (w17): round 13155's rule refuses a module that declares a path absent unless the path travels in the
      // commit's --delete, and the bundle each round replaces is only named once its prep has relinked. That is exactly what
      // the delete glob is for - "the bundles this round's prep replaced" - so the stack resolves it per round instead of
      // the guard typing the previous round's name.
      prep: 'node scripts/prep' + n + '.cjs', delete: ['app-1.*.js'],
      // From main: the modules are named for their rounds, the way every lane names them. As
      // patch1.py and patch2.py, round_number_of found no number and the subject/module pairing check was skipped - which is
      // why a stack of convention-named modules refused on its first attempt all evening and this guard never noticed.
      patch: ['scripts/patch-' + ('1266' + (n - 1)) + '.py'],
      test: ['tests/round' + n + '.cjs'],
    }));
    roundFiles.push(spec);
  }

  git(work, 'init', '-q', '-b', 'main');
  git(work, 'config', 'user.email', 'guard@example.invalid');
  git(work, 'config', 'user.name', 'guard');
  git(work, 'add', '-A');
  git(work, 'commit', '-qm', 'base');
  const base = git(work, 'rev-parse', 'HEAD');
  git(tmp, 'init', '-q', '--bare', bare);
  git(work, 'remote', 'add', 'origin', bare);
  git(work, 'push', '-q', 'origin', 'main');
  git(work, 'fetch', '-q', 'origin');
  return { tmp, work, base, roundFiles, log: path.join(tmp, 'calls.json') };
}

function runStack(s, extra) {
  const args = [LAND, '--repo-dir', s.work, '--stack', '--branch', 'lane4/stack-probe', '--base', s.base,
    '--lane', 'w4'].concat(s.roundFiles.map((r) => ['--round', r]).flat()).concat(extra || []);
  return spawnSync('python3', args, {
    cwd: s.work, encoding: 'utf8', timeout: 100000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
      VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: s.base, VP_LAND_API_STUB_LOG: s.log,
      // Round 16181 (w14): this fixture's package.json is 36.2.0, so the stand-in answers 36.2.0 for origin/main too.
      // Without it the landing compared its 36.3.0 against the stand-in's hardcoded 44.4.0 and refused the stack.
      VP_LAND_API_STUB_BASE_VERSION: '36.2.0', VP_LAND_API_STUB_MERGE_VERSION: '36.3.0' },
  });
}

const commits = (logPath) => JSON.parse(fs.readFileSync(logPath, 'utf8'))
  .filter((c) => c.path === '/graphql')
  .map((c) => c.body.variables.input.fileChanges);

const decode = (additions, re) => additions.find((a) => re.test(a.path));

// 1. the case that must work: two bundle rounds, each naming the bundle by glob, and the first commit carries only its own
const ok = scratch({ name: 'ok' });
const okRun = runStack(ok);
const okOut = String(okRun.stdout || '') + String(okRun.stderr || '');
require('node:fs').writeFileSync('/tmp/g-12708-full.txt', okOut);
assert.equal(okRun.status, 0, 'a stack of two bundle rounds should land: ' + okOut.slice(-900));
const steps = commits(ok.log);
assert.equal(steps.length, 2, 'the stack should make one commit per round, got ' + steps.length);

const firstBundle = decode(steps[0].additions, /^app-1\.[0-9a-f]{10}\.js$/);
assert.ok(firstBundle, 'the first commit carries an app-1 bundle: ' + JSON.stringify(steps[0].additions.map((a) => a.path)));
const firstBody = Buffer.from(firstBundle.contents, 'base64').toString('utf8');
assert.ok(firstBody.includes('MARK_ONE'), 'the first commit\'s bundle carries round one\'s work');
assert.ok(!firstBody.includes('MARK_TWO'),
  'the first commit\'s bundle must NOT carry round two\'s work - one bundle built from both edits is the dishonest shape');


const firstPage = Buffer.from(decode(steps[0].additions, /^index\.html$/).contents, 'base64').toString('utf8');
assert.ok(firstPage.includes(path.basename(firstBundle.path)),
  'the first commit\'s page names the bundle the first commit carries');
const firstManifest = Buffer.from(decode(steps[0].additions, /bundles\.manifest$/).contents, 'base64').toString('utf8');
assert.ok(firstManifest.includes(path.basename(firstBundle.path)),
  'the first commit\'s manifest records the bundle the first commit carries');

const secondBundle = decode(steps[1].additions, /^app-1\.[0-9a-f]{10}\.js$/);
assert.ok(secondBundle, 'the second commit carries an app-1 bundle');
const secondBody = Buffer.from(secondBundle.contents, 'base64').toString('utf8');
assert.ok(secondBody.includes('MARK_ONE') && secondBody.includes('MARK_TWO'),
  'the second commit\'s bundle carries both rounds, because the second round is built on the first');
// The byte-exact half, and the answer to "does the second commit carry only the second round's work": each commit's bundle
// must be the previous one with exactly that round's line appended. Anything else - a helper, a second edit, the other
// round's marker - shows up here as a difference the markers alone would not catch.
// read the blob untrimmed: a trailing newline is part of the bytes a commit carries
const baseBody = execFileSync('git', ['show', ok.base + ':app-1.aaaaaaaaaa.js'],
  { cwd: ok.work, encoding: 'utf8' });
assert.equal(firstBody, baseBody + 'var MARK_ONE = 1;\n',
  'the first commit\'s bundle is the base with exactly round one\'s line appended');
assert.equal(secondBody, firstBody + 'var MARK_TWO = 1;\n',
  'the second commit\'s bundle is the first commit\'s with exactly round two\'s line appended, so the second commit '
  + 'carries only round two\'s work');

assert.notEqual(secondBundle.path, firstBundle.path, 'the two commits carry different bundles');
assert.ok((steps[1].deletions || []).some((d) => d.path === firstBundle.path),
  'the second commit carries the deletion of the first round\'s bundle name');

const firstPageBlob = decode(steps[0].additions, /^index\.html$/).contents;
const secondPageBlob = decode(steps[1].additions, /^index\.html$/).contents;
assert.notEqual(firstPageBlob, secondPageBlob,
  'the two commits\' pages differ - a page byte-identical across the pair is the "the prep changed nothing" refusal');

// 2. a glob that matches two bundles refuses by name rather than picking one, because picking one drops a file from the commit
const two = scratch({ bundles: ['app-1.aaaaaaaaaa.js', 'app-2.bbbbbbbbbb.js'], glob: 'app-*.*.js', name: 'two' });
const twoRun = runStack(two);
const twoOut = String(twoRun.stdout || '') + String(twoRun.stderr || '');
assert.notEqual(twoRun.status, 0, 'a glob matching two bundles should refuse: ' + twoOut.slice(-500));
assert.ok(/matches 2 file\(s\)/.test(twoOut), 'the refusal should say how many files it matched: ' + twoOut.slice(-500));
assert.ok(/Nothing was committed/.test(twoOut), 'the refusal should say nothing was committed');

console.log('round 12708: two bundle rounds stack with the glob resolved per round, the first commit carries only the first '
  + 'round\'s work, its page and manifest name the bundle it carries, and a glob matching two bundles refuses by name');
