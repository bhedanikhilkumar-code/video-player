// Round ROUNDNUM (w22), from main and a measurement: scripts/check-release-trail.py validated a declared exception only when
// that round fell inside the run's --count window, so every line older than the window was never looked at. Two bad lines added
// to the real file (one naming a merge that does not exist, one naming the wrong merge for a declared round) produced the usual
// hole report and nothing else; a malformed line was skipped by the reader without a word.
//
// This drives stale_declarations over a throwaway repository whose exception file holds one good line and five bad ones, and
// pins that every bad one is named - the good line is not.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import importlib.util
_spec = importlib.util.spec_from_file_location('trail', os.path.join(os.getcwd(), 'scripts', 'check-release-trail.py'))
trail = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(trail)
d = tempfile.mkdtemp(prefix='round-exc-')
def sh(*a):
    return subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)
sh('init', '-q', '-b', 'main')
sh('config', 'user.email', 'g@example.invalid'); sh('config', 'user.name', 'g')
def commit(msg):
    open(os.path.join(d, 'f.txt'), 'a').write(msg + chr(10))
    sh('add', '-A'); sh('commit', '-qm', msg)
    return sh('rev-parse', 'HEAD').stdout.strip()
good = commit('Merge pull request: Round 13990: a round that merged without a version')
wrong = commit('Merge pull request: Round 13991: another round')
tagged = commit('Merge pull request: Round 13992: a round that was tagged later')
sh('tag', 'v120.1', tagged)
sh('update-ref', 'refs/remotes/origin/main', 'HEAD')
open(os.path.join(d, 'exc.txt'), 'w').write(
    '# comment\\n'
    '%s %s - declared, and this line is right\\n' % (13990, good) +
    'this line is not a declaration at all\\n'
    '13993 deadbeefdeadbeefdeadbeefdeadbeefdeadbeef - a merge that does not exist\\n'
    '13991 %s - the line names the wrong merge\\n' % good +
    '13990 %s - declared twice\\n' % good +
    '13992 %s - declared, but it has been tagged since\\n' % tagged)
bad = trail.stale_declarations(d, 'exc.txt')
print('---')
for line in bad:
    print(line)
print('--- count %d' % len(bad))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the exception check could not be driven: ' + (e.stderr || e.message));
}
const body = out.split('---')[1] || '';
const count = Number((out.match(/--- count (\d+)/) || [])[1]);
assert.equal(count, 5,
  'five bad lines are named - the malformed one, the merge that does not exist, the wrong merge, the duplicate and the tagged '
  + 'one: ' + out);
assert.match(body, /is not "<round> <merge> - <reason>"/, 'a line the reader cannot parse is named, not skipped: ' + body);
assert.match(body, /is not a commit/, 'a merge that does not exist is named: ' + body);
assert.match(body, /names the wrong merge/, 'a line whose subject names another round is named: ' + body);
assert.match(body, /declared twice/, 'a round declared twice is named: ' + body);
assert.match(body, /now names its merge/, 'a declared round that has since been tagged is named: ' + body);
assert.doesNotMatch(body, /13990 is declared in .* and that is not a commit/, 'the good line is not called bad: ' + body);
console.log('PASS every declared exception line is checked, and a wrong one is named');
