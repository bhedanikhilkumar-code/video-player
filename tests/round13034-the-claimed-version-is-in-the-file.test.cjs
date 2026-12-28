/* Round 13034 (worker 14), repaired in round 13208 (w6): the version in the file moved forward.

   Round 13028 claimed v36.5 with its number and did not put it in package.json, because the round was built on the finding that the
   allocator's --number path hands out no version - true, and beside the point once the number is claimed by --claim, which does hand
   one out. The release workflow refuses a tag whose package.json version does not match it, so a version claimed without the bump is a
   spent version and a red release.

   This guard is the one that would have caught it - but it asked the wrong question. It required package.json to carry the HIGHEST
   version claimed anywhere on origin. Lanes claim a version hours before they land, so that rule and "a round writes a version ahead of
   its base" cannot both hold: a correct round whose base has moved past another lane's unlanded claim fails the gate while being
   exactly right. w17 measured that on the night of 2026-12-21.

   What actually matters is monotonicity along the base: the file's version must be strictly ahead of the version it had before this
   round touched it. That is what this checks now. The claims on origin are still read and printed, so a reader can see them, but no
   other lane's unlanded claim can decide this guard. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const git = (args) => (execFileSync('git', args, {
  cwd: root, encoding: 'utf8', timeout: 30000, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' }),
}) || '').trim();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const key = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v || '').trim()); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null; };
const cmp = (a, b) => { const x = key(a), y = key(b); if (!x || !y) return null; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const versionAt = (rev) => { try { return JSON.parse(git(['show', rev + ':package.json'])).version; } catch (e) { return null; } };

assert.ok(key(pkg.version), 'package.json says ' + JSON.stringify(pkg.version) + ', which is not a version this can compare');

// Which base is this tree measured against? A landing gates a working tree whose package.json has already been bumped, so its base
// is HEAD. A checkout of a commit (main, CI) is measured against the newest ancestor whose version differs, which is the round
// before it - the same property, read from the other side.
// The tracked tree, not just package.json: a landing that forgot the bump entirely has an unchanged package.json and would
// otherwise read as a clean checkout of main, which is the one case this guard exists to catch. Untracked files are ignored,
// so a developer's scratch files cannot make a checkout look like a landing.
const changed = git(['status', '--porcelain', '--untracked-files=no']) !== '';
let baseRev = null, baseVersion = null, how = '';
if (changed) {
  baseRev = 'HEAD';
  baseVersion = versionAt(baseRev);
  how = 'the working tree has changes, so this is a landing and its base is HEAD';
} else {
  const log = git(['log', '--format=%H', '-n', '40', '--', 'package.json']).split('\n').filter(Boolean);
  for (const rev of log) {
    const v = versionAt(rev);
    if (v && cmp(v, pkg.version) !== 0) { baseRev = rev.slice(0, 8); baseVersion = v; break; }
  }
  how = 'package.json matches HEAD, so this tree is a checkout and its base is the newest commit whose version differs';
}

assert.ok(baseVersion, 'cannot find the version package.json carried before this round (' + how + '), so this check cannot say whether it moved forward');
const order = cmp(pkg.version, baseVersion);
assert.ok(order !== null, 'package.json says ' + pkg.version + ' and its base ' + baseRev + ' says ' + baseVersion + ', and one of them is not a version');
assert.ok(order > 0,
  'package.json says ' + pkg.version + ' and its base ' + baseRev + ' says ' + baseVersion + ': the file did not move forward, so a '
  + 'version was claimed without the bump, and the release workflow refuses a tag whose package.json does not match it');

// Reported, never required: another lane's unlanded claim may sit above this round's version, and that is not this round's problem.
let claimed = [];
try {
  const remote = git(['remote', 'get-url', 'origin']) || 'https://github.com/bhedanikhilkumar-code/video-player.git';
  const out = git(['ls-remote', remote, 'refs/versions/*']);
  claimed = out.split('\n').filter(Boolean).map((l) => (l.split('refs/versions/')[1] || '').trim()).filter((v) => /^v\d+\.\d+$/.test(v));
} catch (e) { claimed = []; }
const above = claimed.filter((v) => { const o = cmp(v.slice(1) + '.0', pkg.version); return o !== null && o > 0; });
console.log('PASS package.json ' + pkg.version + ' is ahead of its base ' + baseRev + ' (' + baseVersion + '), '
  + (claimed.length ? 'with ' + claimed.length + ' version(s) claimed on origin' + (above.length ? ', ' + above.length + ' of them above this round and none of them this round\'s business' : '') : 'no version claims readable on origin')
  + ' (' + how + ')');
