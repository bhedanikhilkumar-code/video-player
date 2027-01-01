// GUARD-BUDGET: 25 s - measured 1 s in this box's own pool on 2026-12-30 (one python import and one git log), plus margin.
// Round 16526 (w13), from main and 16522: a call whose round is already merged does not say "nothing was committed".
//
// Another lane's landing merges the pull requests that are already gate-green against the tip, so the merge train can land a round
// while its own call is still running. That call then meets its own refusal and prints ABORT, and a lane reading it rebuilds work
// that is on main. This asks what a lane asks: does the sentence tell the truth?
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const py = [
  'import importlib.util, io, sys, contextlib, os, json',
  'land_py, root, title_file = sys.argv[1], sys.argv[2], sys.argv[3]',
  'os.environ["VP_REPO_DIR"] = root',
  'sys.argv = ["land.py", "--title-file", title_file]',
  'spec = importlib.util.spec_from_file_location("landmod", land_py)',
  'm = importlib.util.module_from_spec(spec)',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'buf = io.StringIO()',
  'code = 0',
  'with contextlib.redirect_stdout(buf):',
  '    try:',
  '        m.stop(5, "the --prep command failed inside the lock (exit 1), so the round was not re-applied")',
  '    except SystemExit as e:',
  '        code = e.code or 0',
  'print(json.dumps({"code": code, "out": buf.getvalue()}))',
].join('\n');

// A round that is on main: its title is the subject the merge carries.
const onMain = execFileSync('git', ['log', 'origin/main', '--format=%s', '-40'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n').find((l) => /^Merge pull request: Round \d+/.test(l));
assert.ok(onMain, 'this guard needs a merge subject on main to name');
const title = onMain.replace(/^Merge pull request: /, '');
const fs = require('node:fs');
const os = require('node:os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-main-'));
const titleFile = path.join(tmp, 't.txt');
fs.writeFileSync(titleFile, title + '\n');

const got = JSON.parse(execFileSync('python3', ['-c', py, path.join(ROOT, 'scripts', 'land.py'), ROOT, titleFile],
  { cwd: ROOT, encoding: 'utf8' }).trim());
assert.equal(got.code, 0, 'a call whose round is on main should not fail the landing, and it exited ' + got.code + ': ' + got.out.slice(-300));
assert.match(got.out, /ALREADY ON MAIN/, 'the call should say the round is already on main, and it said: ' + got.out.slice(-300));
assert.doesNotMatch(got.out, /^ABORT:/m, 'it should not print ABORT for a round that is on main: ' + got.out.slice(-300));

console.log('round 16526: a call whose round the merge train already landed says so instead of ABORT');
