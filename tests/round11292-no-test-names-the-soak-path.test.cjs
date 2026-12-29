// Run: node tests/round11292-no-test-names-the-soak-path.test.cjs. No dependencies.
//
// Round 11292 (worker 19): round 11274 gave the eleven tests that open the 120-second testsrc video a fixture helper that
// builds it when the box does not have it. Before that, a box whose /tmp had been reset turned round 9389 into a
// TimeoutError that read as a store which never recovers. This is the rule that keeps the gap closed: no test names the
// path itself, so no test can go back to depending on a file /tmp does not keep.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname);
const HELPER = 'soak-fixture.cjs';
const SELF = path.basename(__filename);  // this rule quotes the literal, so it is not a test that opens the file
const LITERAL = "'/tmp/soak.mp4'";
const offenders = [];
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.cjs') || f === HELPER || f === SELF) continue;
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  if (src.includes(LITERAL)) offenders.push(f);
}
assert.deepEqual(offenders, [],
  'a test may not name the soak fixture path directly - ask tests/soak-fixture.cjs for it, which builds the file when the '
  + 'box does not have it. Found: ' + offenders.join(', '));

// The control: the helper is still the thing that names it, so a fix that deleted the fixture altogether cannot pass.
const helper = fs.readFileSync(path.join(dir, HELPER), 'utf8');
assert.ok(helper.includes(LITERAL), 'the helper names the path it builds');
assert.ok(/ffmpeg/.test(helper), 'and it builds it with ffmpeg when it is missing');
console.log('round11292 ok');
