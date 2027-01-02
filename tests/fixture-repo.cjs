// A repository of a guard's own, and a stub for the network, in one line.
//
// Round 12818 (w16): twenty guards invoke scripts/land.py as a subprocess against this repository - the one the guard
// itself lives in. Two of them (8494 and 8994) pass a complete landing invocation, so the only thing between them and a
// pushed branch was a refusal firing. That is not a safety property: on 2026-12-19 the old 8994 shape, pointed at this
// repo to show it red, came back with an uncommitted test file reset and rounds/NUMBERS.md rewritten, and it stopped
// there because a refusal caught it, not because anything was designed to.
//
// The other eighteen are safe only because an argument happens to be missing, which is the same luck with a shorter
// leash. Fixing twenty call sites by hand invites the twenty-first to be written the old way, so the fix is to make the
// safe thing the short thing:
//
//     const fx = fixtureRepo();
//     const out = fx.run(['--branch', 'probe', '--base', fx.head, '--files', 'index.html']);
//
// fx.dir is a real repository with its own refs that shares nothing writable with this one, fx.env carries
// VP_LAND_API_STUB so no call can reach GitHub, and fx.run() is spawnSync of land.py already pointed at both. The
// assertions a guard should make on the way out are fx.rootBranches() (unchanged) and fx.pushed() (empty).
//
// Why the fixture is built rather than cloned: `git clone` against this repo takes 40 s, because the source is shallow
// and git ignores --local and --shared and copies 320 MB. A git init, an alternates file pointing at this repo's
// objects, and one update-ref take 1.7 s. Safety that costs 40 s per guard is safety lanes skip.
//
// The fixture stands on origin/main rather than on this checkout: a lane is often a few commits behind while it works,
// and a guard that reads its own HEAD as the tip accuses the landing of being behind when the lane is.
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');

// Round 13702 (w4), from main: the tree carries the pid of the guard that made it, so land.py can remove exactly one
// guard's leftovers after it is killed, and remove itself on the way out. The name is the only change to the fixture; what the
// fixture builds and what it hands back are untouched.
const FIXTURE_PREFIX = 'vp-fixture-' + process.pid + '-';
const _FIXTURE_DIRS = [];
function _cleanFixtures() {
  while (_FIXTURE_DIRS.length) {
    const dir = _FIXTURE_DIRS.pop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* a tree already gone is the point */ }
  }
}
if (!process.__vpFixtureCleanup) {
  process.__vpFixtureCleanup = true;
  process.on('exit', _cleanFixtures);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { _cleanFixtures(); process.exit(1); });
}

// Round 14982 (w12): a repository someone else is using is not a guard's finding.
//
// Measured on 2026-12-27: four guards that build this fixture went red with `Error: Command failed: git reset -q --hard
// main` while a landing ran in the same tree, and passed at the same sha minutes later when nothing else had it. Git packs a
// repository in the background after a fetch or a commit, and the pack holds the tree for a moment. The reset below is the
// step that trips on it, so it is retried for as long as the refusal says the tree is busy - and a refusal that says anything
// else is raised on the first attempt, because that one is a real finding.
const BUSY = /index\.lock|another git process|unable to create|Unable to create|pack|lock file/i;
function retryBusy(fn, attempts = 8, wait = 200) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try { return fn(i); } catch (e) {
      last = e;
      if (!BUSY.test(String((e && e.message) || e))) throw e;
      if (i + 1 < attempts) execFileSync('sleep', [String(wait / 1000)]);
    }
  }
  throw last;
}

function fixtureRepo(options = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), FIXTURE_PREFIX));
  _FIXTURE_DIRS.push(work);
  const dir = path.join(work, 'repo');
  fs.mkdirSync(dir);
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
  const head = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: ROOT, encoding: 'utf8' }).trim();
  // Round 13055 (w4): ROOT is often a worktree, where .git is a file and .git/objects does not exist - the fixture then built
  // an alternates line at a directory that is not there, and every guard that used it failed inside a landing. The objects
  // live in the common dir, which git names itself.
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const objects = path.resolve(ROOT, common, 'objects');
  git('init', '-q', '.');
  fs.writeFileSync(path.join(dir, '.git', 'objects', 'info', 'alternates'), objects + '\n');
  // Round 13452: the fixture commits as the owner, because a landing driven here is a landing, and the gate reads the address
  // a commit would record before it commits. Without this the fixture inherits whatever global identity the box has - Instinct
  // Agent on the desk, "CI runner" on a runner - and the gate refuses it, correctly, for a reason that has nothing to do with
  // the guard. Read from the repository's own last commit, so the fixture lands as the repo does.
  const ownerName = execFileSync('git', ['log', '-1', '--format=%an', head], { cwd: ROOT, encoding: 'utf8' }).trim();
  const ownerEmail = execFileSync('git', ['log', '-1', '--format=%ae', head], { cwd: ROOT, encoding: 'utf8' }).trim();
  git('config', 'user.name', ownerName);
  git('config', 'user.email', ownerEmail);
  git('update-ref', 'refs/heads/main', head);
  git('symbolic-ref', 'HEAD', 'refs/heads/main');
  // Round 15129 (w4): this repository is often a partial clone (remote.origin.partialclonefilter = blob:none), and the alternates line
  // above points at an object store where a blob that never materialised is simply absent - a read through alternates does
  // not trigger the parent's promisor fetch, so the reset below died with "unable to read sha1 file" and then "Could not
  // reset index file to revision 'main'". Measured on a blob:none tree with 16,789 objects missing: the fixture now carries
  // its own promisor remote, so a missing blob is fetched here, and it checks out only the text a landing touches - the media
  // fixtures and the 981 MB of scripts/patch-*.py stay unfetched. That is 106 MB and 0.65 s instead of a failed reset; a full
  // clone has nothing missing, so the whole block is a no-op there.
  // Round 16451 (w13), from main: the fixture keeps its own origin. It used to point `origin` at this repository, which is a
  // read a guard does not get to make: a landing driven here read the live claims, versions and tags, so a guard's verdict
  // could turn on what another lane claimed a minute before it ran. `origin` is a bare repository inside the fixture's work
  // directory now, seeded with main and with the claims a guard asks for (options.claims); the real repository stays as a
  // promisor READ remote under another name, because the objects here are borrowed through alternates and a missing blob still
  // has to come from somewhere.
  const realOrigin = (() => { try { return execFileSync('git', ['config', '--get', 'remote.origin.url'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } })();
  const originDir = path.join(work, 'origin.git');
  fs.mkdirSync(path.join(originDir, 'objects', 'info'), { recursive: true });
  execFileSync('git', ['init', '-q', '--bare', originDir]);
  fs.writeFileSync(path.join(originDir, 'objects', 'info', 'alternates'), objects + '\n');
  execFileSync('git', ['update-ref', 'refs/heads/main', head], { cwd: originDir });
  for (const claim of options.claims || []) {
    const sha = execFileSync('git', ['commit-tree', head + '^{tree}', '-m',
      'number ' + claim.number + ' claimed by ' + (claim.lane || 'a guard') + ' - ' + (claim.why || 'seeded by a guard')],
      { cwd: originDir, encoding: 'utf8' }).trim();
    execFileSync('git', ['update-ref', 'refs/claims/' + claim.number, sha], { cwd: originDir });
  }
  git('config', 'remote.origin.url', originDir);
  git('config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*');
  try {
    const originUrl = realOrigin;
    if (originUrl) {
      git('remote', 'add', 'upstream', originUrl);
      git('config', 'remote.upstream.promisor', 'true');
      git('config', 'remote.upstream.partialclonefilter', 'blob:none');
      git('config', 'extensions.partialClone', 'upstream');
      git('sparse-checkout', 'init', '--no-cone');
      git('sparse-checkout', 'set', '--no-cone', '/*', '!/scripts/patch-*.py', '!/tests/*.mp4', '!/tests/*.wav',
        '!/tests/*.webm', '!/tests/*.png', '!/tests/*.jpg');
    }
  } catch (e) { /* a full clone, or a git without sparse-checkout: the reset below is the check that matters */ }
  retryBusy(() => git('reset', '-q', '--hard', 'main'));
  git('update-ref', 'refs/remotes/origin/main', head);

  // Round 16451 (w13): the stand-in answered a hardcoded 44.4.0 base version, and the real refs the fixture used to read hid it.
  // With the fixture's own origin there is nothing to hide it, so the version this fixture's package.json carries is handed to
  // the stub - the landing allocates the next one, and the merge carries what the commit carries, which is what those guards are
  // about. A guard that wants the 44.x shape still passes its own value through options.env.
  const pkgVersion = (() => {
    try { return String(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version || ''); } catch (e) { return ''; }
  })();
  const nextVersion = pkgVersion.replace(/^(\d+)\.(\d+)\.\d+$/, (m, a, b) => a + '.' + (Number(b) + 1) + '.0');
  const callsPath = path.join(work, 'calls.json');
  const env = {
    ...process.env,
    PYTHONDONTWRITEBYTECODE: '1',
    VP_CALL_BUDGET: '900',
    VP_LAND_REEXEC: '1',
    VP_LAND_API_STUB: STUB,
    VP_LAND_API_STUB_LOG: callsPath,
    VP_LAND_API_STUB_MAIN: head,
    ...(pkgVersion ? { VP_LAND_API_STUB_BASE_VERSION: pkgVersion, VP_LAND_API_STUB_MERGE_VERSION: nextVersion } : {}),
    // Round w13, from main and w12's fourth pass: a landing driven in a fixture loads the page, and the load guard needs
    // playwright. A lane's landing inherits the lane's NODE_PATH and passes; the same guard on a quiet tree - the sweep, or a
    // pass like w12's - aborted with "Cannot find module 'playwright'" and read as red on main. The same directories a landing
    // resolves, so the guard means one thing however it is run.
    // Round 16826 (w4), from the sweep and 15040: the candidate list named three directories that this desk does not have, so the
    // fixture handed a landing no NODE_PATH at all and every fixture landing aborted "the tree does not load cleanly". The list
    // is the directories a landing actually resolves now - VP_NODE_PATH when the desk sets it, then the tree's own install and
    // the pool the desk's landings use - and it is filtered by playwright being there, because that is what the load needs.
    NODE_PATH: [
      ...String(process.env.VP_NODE_PATH || '').split(path.delimiter),
      ...String(process.env.NODE_PATH || '').split(path.delimiter),
      path.join(ROOT, 'node_modules'),
      '/tmp/deps4/node_modules',
      '/tmp/pw/node_modules',
      '/downloads/pw/node_modules',
      path.join(process.env.HOME || '/root', 'node_modules'),
    ].filter((p) => { try { return p && fs.existsSync(path.join(p, 'playwright')); } catch (e) { return false; } })
      .filter((p, i, all) => all.indexOf(p) === i).join(path.delimiter) || undefined,
    // Round 17662 (w4), from w24's measurement: a landing driven inside a guard must not sample guards of its own - the sha1
    // sample can pick the very guard that is running it, which cost 283 s and then the guard's own timeout. The fixture
    // lands with the sample off, so the guard measures the round and not itself.
    VP_GUARDS_PER_ROUND: '0',
    VP_GUARD_SAMPLE: '0',
    VP_BROWSER_SAMPLE: '0',
    // the identity the gate reads, so a landing here commits as the owner on any box
    GIT_AUTHOR_NAME: ownerName,
    GIT_AUTHOR_EMAIL: ownerEmail,
    GIT_COMMITTER_NAME: ownerName,
    GIT_COMMITTER_EMAIL: ownerEmail,
    ...(options.env || {}),
  };
  const calls = () => (fs.existsSync(callsPath) ? JSON.parse(fs.readFileSync(callsPath, 'utf8')) : []);
  const fxOptions = { cwd: dir, encoding: 'utf8', timeout: 60000, env };
  const fx = {
    dir,
    work,
    origin: originDir,
    env,
    head,
    calls,
    // every API call land.py made, narrowed to the one kind that changes the repository
    pushed: () => calls().filter((c) => c.method === 'POST' && /\/git\/refs$/.test(c.path)
      && /refs\/heads\//.test(JSON.stringify(c.body || {}))),
    rootBranches: () => execFileSync('git', ['branch', '--list', '--format=%(refname)'], { cwd: ROOT, encoding: 'utf8' }).trim(),
    // spread it into spawnSync and the guard is safe: cwd, env and the stub, with nothing to decide
    options: fxOptions,
    land: LAND,
    run: (args, more = {}) => spawnSync('python3', [LAND].concat(args), { ...fxOptions, ...more }),
    cleanup: () => fs.rmSync(work, { recursive: true, force: true }),
  };
  process.on('exit', () => { try { fs.rmSync(work, { recursive: true, force: true }); } catch (e) { /* already gone */ } });
  return fx;
}

module.exports = { fixtureRepo, retryBusy, FIXTURE_PREFIX, ROOT, LAND, STUB };
