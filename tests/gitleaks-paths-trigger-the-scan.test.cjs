// A round that changes a secret-scanning guard must trigger the gate that runs the scan.
//
// ci.yml's push trigger is path-filtered to the gate's own machinery and its security inputs. 13361 changed the Gitleaks
// guard's fixtures - the round that made the scan stop reporting a false positive - and produced no CI run at all,
// because the filter named tests/security_* and nothing under tests/gitleaks-*. The scan only ran because 13341 had
// touched .gitleaks.toml itself. A guard that is invisible to the gate is a guard nobody proves.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORKFLOW = path.join(ROOT, '.github/workflows/ci.yml');

// The push trigger's paths list, read from the workflow as written rather than from a copy of it.
function pushPaths() {
  const lines = fs.readFileSync(WORKFLOW, 'utf8').split('\n');
  const start = lines.findIndex((l) => /^  push:\s*$/.test(l));
  assert.ok(start >= 0, 'ci.yml still carries a push trigger');
  const pathsAt = lines.findIndex((l, i) => i > start && /^\s{4}paths:\s*$/.test(l));
  assert.ok(pathsAt > start, 'the push trigger still carries a paths filter, so a merge is not a gate per commit');
  const out = [];
  for (let i = pathsAt + 1; i < lines.length; i += 1) {
    // YAML allows a comment or a blank line inside a list, and this filter carries one: skip those, and stop at the
    // first line that is neither an entry nor a comment.
    if (/^\s*#/.test(lines[i]) || !lines[i].trim()) continue;
    const m = lines[i].match(/^\s{6}-\s*'?([^'\n]+?)'?\s*$/);
    if (!m) break;
    out.push(m[1]);
  }
  assert.ok(out.length, 'the paths filter still lists at least one path');
  return out;
}

const globToRe = (glob) => new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '$');
const covers = (paths, rel) => paths.some((p) => globToRe(p).test(rel));

test('a round that changes a secret-scanning guard triggers the gate that runs the scan', () => {
  const paths = pushPaths();
  const guards = fs.readdirSync(path.join(ROOT, 'tests'))
    .filter((f) => /^gitleaks-.*\.test\.cjs$/.test(f))
    .map((f) => 'tests/' + f);
  assert.ok(guards.length, 'the tree carries at least one tests/gitleaks-* guard: ' + JSON.stringify(guards));
  for (const guard of guards) {
    assert.ok(covers(paths, guard), guard + ' is inside the push paths filter, so changing it runs the scan: ' + JSON.stringify(paths));
  }
});

test('the filter keeps the security inputs it already names', () => {
  const paths = pushPaths();
  for (const named of ['.github/workflows/ci.yml', '.gitleaks.toml', 'scripts/ci-regressions.py',
    'package.json', 'package-lock.json', 'server/**', 'tests/security_*']) {
    assert.ok(paths.includes(named), 'the push filter still names ' + named + ': ' + JSON.stringify(paths));
  }
});

test('the shape that covers the guards is the guard prefix, not the whole of tests/', () => {
  const paths = pushPaths();
  assert.ok(!paths.includes('tests/**') && !paths.includes('tests/'),
    'the filter does not become a gate per merge by covering every test file: ' + JSON.stringify(paths));
});
