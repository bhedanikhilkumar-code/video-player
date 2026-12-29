// Round 13325 (w19): where a round landed is a question about commits, not about merge subjects.
//
// A stack lands several rounds as several commits under ONE merge, and the merge is titled with the first round's number.
// So "did 13275 land?" asked by grepping merge subjects finds nothing, and the answer "it never landed" is wrong - w4's
// stack landed at 16:51 as d5dffe79 with three commits, and a lane reading merge titles would have re-landed it, with three
// duplicate commits and three duplicate rows behind it. The commits are the record: each round of a stack carries its own
// subject, so the round is found from the commit and the merge is found from the commit.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'landed-' + process.pid + '.py');
fs.writeFileSync(file, `
import io, json, os, subprocess, tempfile
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

out = {}

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

def sh(d, *a):
    return subprocess.run(a, cwd=d, capture_output=True, text=True)

# A repository shaped like the desk's: a base, a stack of three rounds merged under one PR titled with the first round,
# then a later single-round landing on top of it.
def repo():
    d = tempfile.mkdtemp()
    sh(d, 'git', 'init', '-q', '.')
    sh(d, 'git', 'config', 'user.email', 'w19@example.invalid')
    sh(d, 'git', 'config', 'user.name', 'w19')
    os.makedirs(os.path.join(d, 'rounds'), exist_ok=True)
    open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write('# Ledger\\n\\n| number | lane | date | round |\\n|---|---|---|---|\\n')
    sh(d, 'git', 'add', '-A'); sh(d, 'git', 'commit', '-q', '-m', 'base')
    sh(d, 'git', 'branch', '-M', 'main')
    sh(d, 'git', 'checkout', '-q', '-b', 'stack')
    for num, title in ((13274, 'round12690 pins the default'), (13275, 'round12467 beats'), (13276, 'round12606 floor')):
        open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'a').write('| %d | w4 | 2026-12-22 | Round %d (w4): %s |\\n' % (num, num, title))
        open(os.path.join(d, 'f%d.txt' % num), 'w').write('x')
        sh(d, 'git', 'add', '-A'); sh(d, 'git', 'commit', '-q', '-m', 'Round %d (w4): %s' % (num, title))
    sh(d, 'git', 'checkout', '-q', 'main')
    sh(d, 'git', 'merge', '-q', '--no-ff', 'stack', '-m', 'Merge pull request: Round 13274 (w4): round12690 pins the default')
    sh(d, 'git', 'checkout', '-q', '-b', 'later')
    open(os.path.join(d, 'later.txt'), 'w').write('y')
    sh(d, 'git', 'add', '-A'); sh(d, 'git', 'commit', '-q', '-m', 'Round 13277 (w4): round10809 runs a sample')
    sh(d, 'git', 'checkout', '-q', 'main')
    sh(d, 'git', 'merge', '-q', '--no-ff', 'later', '-m', 'Merge pull request: Round 13277 (w4): round10809 runs a sample')
    sh(d, 'git', 'checkout', '-q', '-b', 'single')
    open(os.path.join(d, 'single.txt'), 'w').write('z')
    sh(d, 'git', 'add', '-A'); sh(d, 'git', 'commit', '-q', '-m', 'Round 13320 (w19): where a round landed is read from its commit')
    sh(d, 'git', 'checkout', '-q', 'main')
    sh(d, 'git', 'merge', '-q', '--no-ff', 'single', '-m', 'Merge pull request: Round 13320: where a round landed is read from its commit')
    sh(d, 'git', 'update-ref', 'refs/remotes/origin/main', sh(d, 'git', 'rev-parse', 'HEAD').stdout.strip())
    return d

D = repo()

def look(n):
    got = m.landed_round(D, n)
    return {'found': bool(got), 'commit': (got or {}).get('commit', ''), 'merge': (got or {}).get('merge', ''),
            'row': (got or {}).get('row'), 'subject': (got or {}).get('subject', '')}

out['stack_middle'] = attempt(lambda: look(13275))
out['stack_last'] = attempt(lambda: look(13276))
out['first'] = attempt(lambda: look(13274))
out['missing'] = attempt(lambda: look(13999))
out['single'] = attempt(lambda: look(13320))
out['sentence'] = attempt(lambda: m.landed_round_sentence(D, 13275))
out['sentence_missing'] = attempt(lambda: m.landed_round_sentence(D, 13999))
out['stack_merge'] = attempt(lambda: sh(D, 'git', 'rev-list', '--merges', '--ancestry-path',
                                       '%s..origin/main' % (look(13275).get('commit') or 'HEAD')).stdout.split()[-1].strip())
print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const mid = out.stack_middle;
assert.ok(!mid.error, 'a round in the middle of a stack can be found: ' + (mid.error || ''));
assert.equal(mid.found, true, 'the middle round of a stack has a commit on main, even though no merge names it: ' + JSON.stringify(mid));
assert.match(mid.subject || '', /Round 13275/, 'and the commit that names it is the one reported: ' + JSON.stringify(mid));
assert.ok(!out.stack_merge.error, 'the stack merge can be read: ' + (out.stack_merge.error || ''));
assert.equal(mid.merge, out.stack_merge, 'the merge named is the one that carried it, not a later landing: ' + JSON.stringify([mid.merge, out.stack_merge]));
assert.equal(mid.row, true, 'and its ledger row is reported present: ' + JSON.stringify(mid));

const last = out.stack_last;
assert.ok(!last.error, 'the last round of a stack can be found: ' + (last.error || ''));
assert.equal(last.found, true, 'the last round of a stack has a commit too: ' + JSON.stringify(last));
assert.equal(last.merge, out.stack_merge, 'under the same merge: ' + JSON.stringify(last.merge));

const first = out.first;
assert.ok(!first.error, 'the first round of a stack can be found: ' + (first.error || ''));
assert.equal(first.found, true, 'and so does the round the merge is titled with: ' + JSON.stringify(first));

const missing = out.missing;
assert.ok(!missing.error, 'a number that never landed is answered, not thrown: ' + (missing.error || ''));
assert.equal(missing.found, false, 'and it says there is no commit for it: ' + JSON.stringify(missing));

const single = out.single;
assert.ok(!single.error, 'a round whose own merge names it is answered too: ' + (single.error || ''));
assert.equal(single.found, true, 'it is found: ' + JSON.stringify(single));
assert.match(single.subject || '', /^Round 13320/, 'the commit reported is the ROUND\'s commit, not the merge that names it - a merge subject names the round too, and answering with the merge is the same wrong answer this round exists to stop: ' + JSON.stringify(single));
assert.ok(single.merge && single.merge !== single.commit, 'and the merge is named separately: ' + JSON.stringify(single));

const said = out.sentence;
assert.ok(!said.error, 'the sentence prints: ' + (said.error || ''));
assert.match(said, /round 13275 is commit [0-9a-f]{8}/, 'naming the commit: ' + said);
assert.match(said, /ledger row present/, 'and the row: ' + said);
assert.match(out.sentence_missing || '', /NO commit/, 'and a round with no commit says so plainly: ' + out.sentence_missing);

console.log('PASS where a round landed is read from its commit, so a stack round that no merge names is still found');
