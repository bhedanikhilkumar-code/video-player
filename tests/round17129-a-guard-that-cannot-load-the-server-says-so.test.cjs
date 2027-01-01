// Guard (red-first on the unguarded shape): a python guard that imports the server module with nothing around it dies with a
// ModuleNotFoundError traceback and exits 1 on a box without flask - a red nobody can read, for an environment that cannot
// drive the server at all. The repaired guards print the sentence scripts/ci-regressions.py counts as a skip and exit 2.
// This proves the shape with a flask stub that refuses to import, on real guard files, so it cannot pass by reading source.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const STUB = "raise ModuleNotFoundError(\"No module named 'flask'\")\n";
const REPAIRED = [
  'round13164-muted-download-no-audio_test.py',
  'round13204-the-filename-is-decided-where-the-browser-obeys_test.py',
  'round13990-the-same-request-is-the-same-task_test.py',
  'round16030-a-private-video-and-an-age-gated-one-are-named_test.py',
  'security_api_test.py',
  'sites_test.py',
];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'noflask-'));
fs.writeFileSync(path.join(dir, 'flask.py'), STUB);

try {
  for (const name of REPAIRED) {
    const file = path.join(__dirname, name);
    assert.ok(fs.existsSync(file), 'premise: the guard exists: ' + name);
    const r = spawnSync('python3', [file], { encoding: 'utf8', env: { ...process.env, PYTHONPATH: dir } });
    const out = (r.stdout || '') + (r.stderr || '');
    assert.equal(r.status, 2, name + ' exits 2 when the server module cannot load, not ' + r.status + ': ' + out.slice(-200));
    assert.match(out, /flask is not loadable on this box .*cannot be driven here/, name + ' says why in the sentence the CI counts as a skip: ' + out.slice(-200));
    assert.doesNotMatch(out, /Traceback \(most recent call last\)/, name + ' does not leave a traceback: ' + out.slice(-200));
  }
  console.log('PASS a guard that cannot load the server says so and exits 2, with no traceback');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
