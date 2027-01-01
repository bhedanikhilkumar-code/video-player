// GUARD-BUDGET: 40 s
// Round w13, from main and w22's box: --check-token says whether this box can land at all, in one line.
//
// w22's box has no vault and no VP_GITHUB_TOKEN, so every landing aborted at "no GitHub token" after the lane had prepared a
// round and waited - six minutes to learn a fact that takes a second. The abort message stays as it is; this is the cheap
// question in front of it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const fx = fixtureRepo();
try {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-token-'));
  // a box with no token anywhere: no env, and a token file that is not there
  const bare = spawnSync('python3', [LAND, '--check-token', '--repo-dir', fx.dir], {
    cwd: fx.dir, encoding: 'utf8', timeout: 30000,
    env: { ...fx.env, VP_GITHUB_TOKEN: '', GITHUB_TOKEN: '', VP_GH_TOKEN_FILE: path.join(dir, 'nope') },
  });
  const said = String(bare.stdout || '') + String(bare.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-token-said.txt'), said);
  assert.equal(bare.status, 1, 'a box with no token must say so and exit 1: ' + said.slice(-600));
  assert.match(said, /no GitHub token on this box/,
    'and say it in one line a lane can act on, not after a whole cycle: ' + said.slice(-600));
  assert.doesNotMatch(said, /Traceback/, 'and without a traceback: ' + said.slice(-400));

  // a box that has one: the file is there
  const has = path.join(dir, 'token');
  fs.writeFileSync(has, 'a-token\n');
  const ok = spawnSync('python3', [LAND, '--check-token', '--repo-dir', fx.dir], {
    cwd: fx.dir, encoding: 'utf8', timeout: 30000,
    env: { ...fx.env, VP_GITHUB_TOKEN: '', GITHUB_TOKEN: '', VP_GH_TOKEN_FILE: has },
  });
  const okSaid = String(ok.stdout || '') + String(ok.stderr || '');
  assert.equal(ok.status, 0, 'a box with a token must exit 0: ' + okSaid.slice(-600));
  assert.match(okSaid, /token ok/, 'and say it has one: ' + okSaid.slice(-600));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a box can say whether it has a GitHub token, in one line');
