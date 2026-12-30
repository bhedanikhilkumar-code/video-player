// Round 9423: a run that cannot boot and a run that fails an assertion used to look the same in a log - and under load
// they both looked like nothing at all, because a killed process writes no last line. Four browsers at once on this box
// take boot from about 2.9 s to 31-32 s, so a boot failure under load is the common case. The harness now names the phase
// it died in. This drives a real boot failure through a child process: an origin that refuses the connection.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const child = path.join(os.tmpdir(), 'round9423-child.cjs');
fs.writeFileSync(child, 'require(' + JSON.stringify(path.resolve(__dirname, 'round538-harness.cjs')) + ')(async function () { console.log("CHILD-TEST-RAN"); });\n');
// a port nothing listens on: the page can never be reached, so the harness fails before the test callback
const out = cp.spawnSync(process.execPath, [child], { env: Object.assign({}, process.env, { VP_TEST_ORIGIN: 'http://127.0.0.1:9' }), encoding: 'utf8', timeout: 180000 });
const text = String(out.stdout || '') + String(out.stderr || '');
assert.notEqual(out.status, 0, 'a run that cannot boot exits non-zero: ' + out.status);
assert.match(text, /HARNESS-FAIL round9423-child\.cjs phase=boot :: /, 'the log says which phase failed: ' + JSON.stringify(text.slice(-400)));
assert.doesNotMatch(text, /CHILD-TEST-RAN/, 'and it never reached the test callback: ' + JSON.stringify(text.slice(-200)));
// the other half: a failure inside the callback is the test's, and says so
const child2 = path.join(os.tmpdir(), 'round9423-child2.cjs');
fs.writeFileSync(child2, 'require(' + JSON.stringify(path.resolve(__dirname, 'round538-harness.cjs')) + ')(async function () { throw new Error("a deliberate assertion"); });\n');
const out2 = cp.spawnSync(process.execPath, [child2], { env: Object.assign({}, process.env), encoding: 'utf8', timeout: 180000 });
const text2 = String(out2.stdout || '') + String(out2.stderr || '');
assert.notEqual(out2.status, 0, 'a failing test exits non-zero: ' + out2.status);
assert.match(text2, /HARNESS-FAIL round9423-child2\.cjs phase=test :: a deliberate assertion/, 'a failure inside the callback is named as the test phase: ' + JSON.stringify(text2.slice(-400)));
console.log('PASS a boot failure names its phase (' + (text.match(/HARNESS-FAIL[^\n]*/) || [''])[0].slice(0, 120) + ')');
