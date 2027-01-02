// The 120-second testsrc video eleven browser tests open. It lives at /tmp/soak.mp4 because that path is what those tests
// name, and /tmp does not survive a box reset - which is how round 9389 came back red on main as a TimeoutError: the page
// never reached readyState 2 because the file it was handed did not exist, and the failure read as a store that never
// recovers. A guard that cannot be run is not a guard, so the file is built here when it is missing.
//
// Round 11274 (worker 19). The recipe is the one docs/lane-notes/moments-notes-lyrics.md records: a generated 120-second
// testsrc mp4, `ffmpeg -f lavfi -i testsrc=size=160x120:rate=5 -t 120`.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

module.exports = function soakFixture(target) {
  const path = target || '/tmp/soak.mp4';
  try {
    // 100 KB, not "any file": round 9391 writes a 2 KB file at this same name on purpose (a different file now sits
    // where the remembered one was), and a helper that accepted any non-empty file would hand that junk to every later
    // test on the box. The generated fixture is about 220 KB.
    const st = fs.statSync(path);
    if (st.size > 100000) return path;
  } catch (e) { /* missing: build it */ }
  const made = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=5', '-t', '120', '-y', path], { timeout: 120000 });
  if (made.error || made.status !== 0) {
    throw new Error('soak-fixture: could not build ' + path + ' - this box needs ffmpeg on PATH for the tests that open it ('
      + (made.error ? made.error.message : 'ffmpeg exited ' + made.status) + '). That is a missing tool, not a defect in the app.');
  }
  const st = fs.statSync(path);
  if (!st.size) throw new Error('soak-fixture: ffmpeg ran but ' + path + ' is empty');
  return path;
};
