// Round 13332 (w9): a runner says SKIP with a reason, not red for the environment.
//
// CI has been red on main for a day, and the log says why: thirteen guards died on "the author a commit would record (git var
// GIT_AUTHOR_IDENT) is empty, so this landing would commit as nobody", six on a vault token path that only a lane box has,
// two on a dependency the job never installed. None of that is a defect in the code, and all of it reads like one - which is
// how a CI nobody can trust gets ignored on the day it is right.
//
// Two things this guard drives, because they are the two the round actually changes in code: the token comes from the
// environment when the environment has one, and a script that stops for want of a token is counted as a skip with its reason
// in the summary rather than as a failure. The workflow steps - the committer identity, the deepened checkout and yt-dlp -
// are asserted from the workflow file itself, because a runner is the one thing this box cannot be.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (env, code) => execFileSync('python3', ['-c', `
import importlib.util, os, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${code}
`], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });

// 1. The token comes from the environment when the environment has one.
{
  let out = '', code = 0;
  try {
    out = py({ VP_GITHUB_TOKEN: 'from-the-environment', VP_GH_TOKEN_FILE: '/nonexistent/token' },
      'print(m.token())').trim();
  } catch (e) {
    code = e.status;
    out = String(e.stdout || '') + String(e.stderr || '');
  }
  assert.equal(code, 0, 'token() succeeds when the environment carries one, rather than looking for the file first: '
    + out.slice(-400));
  assert.equal(out, 'from-the-environment', 'token() reads VP_GITHUB_TOKEN before it looks for a file: ' + out);
}

// 2. With no token anywhere it stops with a sentence a runner can recognise, not a traceback.
{
  let said = '', code = 0;
  try {
    py({ VP_GITHUB_TOKEN: '', GITHUB_TOKEN: '', VP_GH_TOKEN_FILE: '/nonexistent/token' }, 'm.token()');
  } catch (e) {
    code = e.status;
    said = String(e.stdout || '') + String(e.stderr || '');
  }
  assert.notEqual(code, 0, 'a missing token is not a silent success: ' + said);
  assert.match(said, /no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset/,
    'and it says which two the environment did not have and which file it could not read: ' + said);
}

// 3. The runner counts that as a skip, with its reason, in the summary line.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-skip-'));
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  fs.copyFileSync(path.join(root, 'scripts', 'ci-regressions.py'), path.join(dir, 'scripts', 'ci-regressions.py'));
  fs.writeFileSync(path.join(dir, 'tests', 'round90001-needs-a-token.test.cjs'), `
console.log('ABORT: no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset and /srv/token could not be read '
  + '(No such file or directory). A lane box keeps the token; a runner has neither');
process.exit(3);
`);
  fs.writeFileSync(path.join(dir, 'tests', 'round90002-really-broken.test.cjs'), `
console.log('AssertionError [ERR_ASSERTION]: the landing did not print LANDED');
process.exit(1);
`);
  let out = '', code = 0;
  try {
    out = execFileSync('python3', ['scripts/ci-regressions.py', 'node', '--shard', '0', '--shards', '1'],
      { cwd: dir, encoding: 'utf8' });
  } catch (e) {
    code = e.status;
    out = String(e.stdout || '') + String(e.stderr || '');
  }
  assert.match(out, /SKIP tests\/round90001-needs-a-token\.test\.cjs: .*no GitHub token/,
    'the token script is a skip and its reason is printed: ' + out.slice(-700));
  assert.match(out, /1 failed/, 'the script that failed on its own assertion is still a failure: ' + out.slice(-700));
  assert.match(out, /1 skipped/, 'and the summary counts the skip rather than hiding it: ' + out.slice(-700));
  assert.equal(code, 1, 'the shard still fails, because one script really did fail: ' + out.slice(-400));
  fs.rmSync(dir, { recursive: true, force: true });
}

// 4. The workflow gives a runner what these scripts need: a committer, a parent commit and yt-dlp.
{
  const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(wf, /git config --global user\.name/, 'the node job sets a committer identity');
  assert.match(wf, /git config --global user\.email/, 'and its email');
  assert.match(wf, /git fetch --quiet --deepen/, 'the checkout is deepened so origin\/main~1 exists');
  assert.match(wf, /pip install --quiet yt-dlp/, 'and yt-dlp is installed for the guard that imports it');
}

console.log('round 13332: a runner skips what it cannot run, with the reason in the summary, and stays red for a real failure');
