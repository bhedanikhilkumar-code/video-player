// Round 11940 (w2): a landing that hit a merge conflict and then merged left its lock behind.
//
// land.py takes the lock early, releases it before a re-apply, and takes it again in the retry path. That second take
// registers no release: the early take registers an atexit release, the retry take does not, and both post-merge
// releases are guarded by `if _held_early`, which is False in the retry path. So the lock outlives the landing.
//
// Measured on main before this round: round 12437 merged at 12:00:21 IST, its lock ref was stamped 12:00:26, named
// round-12437c, and the remote had no branch for it - a merged landing's lock, five seconds after its merge.
//
// This guard takes the lock the way the retry path does - a plain acquire, no early hold - then lets the process exit
// the way a finished landing does, and reads the ref back. Red before the fix, green after it.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');

const ROOT = '/tmp/vp2';
const REF = 'refs/locks/w2-fixture-11940';
const TOK = '/tmp/tok.txt';

// Round 12792 (w16): this guard drives a lane-local fixture - a clone at /tmp/vp2 and a token at /tmp/tok.txt - and it
// takes a real lock on a real ref. On a box without the fixture the first execFileSync fails with ENOENT on the cwd and
// the guard reads as a defect on main. A guard that cannot run says what it is missing instead of accusing the tree.
for (const needed of [ROOT, TOK]) {
  if (!fs.existsSync(needed)) {
    console.log('SKIP this box has no ' + needed + ', so the fixture this guard drives is not here');
    process.exit(0);
  }
}

const cleanup = () => {
  spawnSync('python3', ['-c', `
import importlib.util, os
os.environ['VP_LOCK_REF'] = '${REF}'
spec = importlib.util.spec_from_file_location('land', '${ROOT}/scripts/land.py')
land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)
tok = open('${TOK}').read().strip()
try:
    land.api('DELETE', '/repos/%s/git/refs/%s' % (land.REPO, land.LOCK_PATH), tok=tok)
except Exception:
    pass
`], { timeout: 60000 });
};

const refPresent = () => {
  const out = execFileSync('git', ['ls-remote', 'origin', REF], { cwd: ROOT, encoding: 'utf8' });
  return out.trim().length > 0;
};

cleanup();
assert.equal(refPresent(), false, 'premise: the fixture ref starts free');

// the retry path's take: no early hold, a plain acquire, then the process exits like a finished landing
const child = spawnSync('python3', ['-c', `
import importlib.util, os
os.environ['VP_LOCK_REF'] = '${REF}'
spec = importlib.util.spec_from_file_location('land', '${ROOT}/scripts/land.py')
land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)
tok = open('${TOK}').read().strip()
land.acquire_lock(tok, 'w2', root='${ROOT}')
print('HELD')
`], { timeout: 90000, encoding: 'utf8' });
assert.equal(child.status, 0, 'the child took the lock and exited normally: ' + (child.stdout || '') + (child.stderr || ''));
assert.match(child.stdout || '', /HELD/, 'the child really took the lock');

const leaked = refPresent();
cleanup();
assert.equal(leaked, false, 'a landing that took the lock and finished gave it back - the ref is still there, so a merged landing can leave every other lane waiting');
console.log('PASS a lock this landing holds goes back when the process ends, whatever path took it');
