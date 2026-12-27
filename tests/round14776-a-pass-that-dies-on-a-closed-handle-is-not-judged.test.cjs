// GUARD-BUDGET: 120 s - two child runs of the harness, one that skips and one that must fail
// Round 14776 (w12): a pass that dies on a handle an earlier pass closed is not judged, and a real failure still fails.
//
// From main and w4's 14758: a guard that keeps a page from one pass and uses it in the next dies with "Target page, context
// or browser has been closed" after the first pass finished every assertion. The run read as HARNESS-FAIL, so a sound guard
// looked broken and a landing paid for it. The harness now says so in its own words - SKIP ... not judged (harness teardown) -
// and only when an earlier pass finished and the error is the closed-target one. This pins both halves: the excused case and
// the case that must stay a failure.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function run(name, body) {
  const file = path.join(os.tmpdir(), 'teardown-' + process.pid + '-' + name + '.browser.cjs');
  fs.writeFileSync(file, "const assert = require('node:assert/strict');\n" +
    "require(" + JSON.stringify(path.join(root, 'tests', 'round538-harness.cjs')) + ")(async ({ p, boot }) => {\n" + body + "\n});\n");
  try {
    const out = execFileSync('node', [file], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000,
      env: Object.assign({}, process.env, { VP_TEST_POINTER: 'both' })
    });
    return { code: 0, out: out };
  } catch (e) {
    return { code: e.status === undefined ? -1 : e.status, out: String((e.stdout || '')) + String((e.stderr || '')) };
  } finally {
    try { fs.unlinkSync(file); } catch (e) {}
  }
}

// 1. a handle kept from the first pass, used in the second: not judged, not a failure
{
  const r = run('kept', "  let saved = global.__vpSaved;\n  await boot();\n  if (!saved) { global.__vpSaved = p; saved = p; }\n  await saved.evaluate(() => document.title);\n  console.log('PASS first pass');");
  assert.ok(/PASS first pass/.test(r.out), 'the first pass finishes its assertions (' + r.out.slice(-200) + ')');
  assert.ok(/SKIP .*not judged \(harness teardown\)/.test(r.out), 'the second pass is not judged (' + r.out.slice(-300) + ')');
  assert.ok(!/HARNESS-FAIL/.test(r.out), 'and it is not reported as a harness failure');
  assert.equal(r.code, 0, 'the run exits clean (' + r.code + ')');
}

// 2. a real failure in the first pass is still a failure
{
  const r = run('fails', "  await boot();\n  assert.equal(1, 2, 'a real failure in the first pass');");
  assert.ok(/HARNESS-FAIL/.test(r.out), 'a failure in the first pass is still a harness failure (' + r.out.slice(-200) + ')');
  assert.ok(!/not judged/.test(r.out), 'and it is never excused');
  assert.notEqual(r.code, 0, 'the run exits non-zero (' + r.code + ')');
}

console.log('PASS a pass that dies on a closed handle is not judged, and a real failure still fails');
