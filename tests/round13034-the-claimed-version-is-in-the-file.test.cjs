/* Round 13034 (worker 14): the claimed version is in the file.

   Round 13028 claimed v36.5 with its number and did not put it in package.json, because the round was built on the finding that the
   allocator's --number path hands out no version - true, and beside the point once the number is claimed by --claim, which does hand
   one out. The release workflow refuses a tag whose package.json version does not match it, so a version claimed without the bump is a
   spent version and a red release.

   This guard is the one that would have caught it: it reads the version out of package.json, reads every version claimed on origin, and
   requires the file to carry the highest claim. It fails when no version is claimed at all, so it cannot pass by having nothing to
   compare, and it prints both numbers on failure so the next lane reads them instead of re-deriving them. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const remote = (execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }) || '').trim()
  || 'https://github.com/bhedanikhilkumar-code/video-player.git';
const out = execFileSync('git', ['ls-remote', remote, 'refs/versions/*'], {
  cwd: root, encoding: 'utf8', timeout: 30000, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' }),
});
const claimed = out.split('\n').filter(Boolean)
  .map(l => (l.split('refs/versions/')[1] || '').trim())
  .filter(v => /^v\d+\.\d+$/.test(v));
assert.ok(claimed.length > 0,
  'no version is claimed on origin, so this check cannot say whether package.json matches one: ' + JSON.stringify(claimed));
const key = v => { const m = /^v(\d+)\.(\d+)$/.exec(v); return [Number(m[1]), Number(m[2])]; };
claimed.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1]; });
const highest = claimed[claimed.length - 1];
const want = highest.slice(1) + '.0';
assert.equal(pkg.version, want,
  'package.json says ' + pkg.version + ' and the highest claimed version on origin is ' + highest + ' (' + want + '), so a version '
  + 'was claimed without the bump - the release workflow refuses a tag whose package.json does not match it');
console.log('PASS package.json ' + pkg.version + ' carries the claimed ' + highest + ' (claims: ' + claimed.join(', ') + ')');
