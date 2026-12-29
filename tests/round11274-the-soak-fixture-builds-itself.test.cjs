// Run: node tests/round11274-the-soak-fixture-builds-itself.test.cjs. No dependencies beyond ffmpeg.
//
// Round 11274 (worker 19): the eleven browser tests that open /tmp/soak.mp4 depend on a file /tmp does not keep. On a box
// whose /tmp was reset, round 9389 came back as a TimeoutError - a store that never recovers - when the real story was a
// video that was not there. This guard proves the fixture can build itself, so that failure cannot be mistaken for the
// app's again.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const soakFixture = require('./soak-fixture.cjs');

const target = path.join(os.tmpdir(), 'soak-guard-' + process.pid + '.mp4');
try { fs.unlinkSync(target); } catch (e) {}
const made = soakFixture(target);
assert.equal(made, target, 'the helper returns the path it was asked for');
const st = fs.statSync(target);
assert.ok(st.size > 1000, 'the fixture it built is a real file (' + st.size + ' bytes)');
// The control: a second call reuses what is there instead of rebuilding, so eleven tests do not each pay for it.
const first = fs.statSync(target).mtimeMs;
const again = soakFixture(target);
assert.equal(again, target, 'a second call returns the same path');
assert.equal(fs.statSync(target).mtimeMs, first, 'and does not rebuild a file that is already there');
fs.unlinkSync(target);
console.log('round11274 ok');
