#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round w13h (w13), from main: the lock is claimed over git, and a landing does not start on a nearly spent API budget.
//
// One landing spent 208 API calls tonight, about 130 of them on the lock alone: 36 creates, 35 reads of the lock ref and 29
// heartbeats. The create was a POST per attempt, and every attempt also re-read main and its tree. None of that needs the
// API: the lock commit is a message and a tree this worktree already has, and creating the ref is a git push. A rejected
// push is the same fact a refused create reported - somebody holds it - so the wait and the refusal path are unchanged.
//
// And the budget itself: a landing that starts below the floor dies half way, after the guards, the tests and the gate have
// been paid for. The headers of the first response already say how much is left, so the check costs nothing.
//
// This drives land.push_lock_ref, land.lock_commit_here and land.budget_note on real repositories and real processes, and
// counts API calls: the lock must be claimed and released with none at all.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, json, os, subprocess, sys, tempfile, time

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

CALLS = []
def no_api(method, path, body=None, tok=None, quiet=False):
    CALLS.append((method, path))
    raise AssertionError('the lock path called the API: %s %s' % (method, path))
land.api = no_api


def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)


def repo():
    """A bare origin and two worktrees of it, so two lanes can reach for one ref."""
    d = tempfile.mkdtemp(prefix='round-gitlock-')
    origin = os.path.join(d, 'origin.git')
    sh('git', 'init', '--bare', '-q', origin)
    made = []
    for name in ('a', 'b'):
        w = os.path.join(d, name)
        os.makedirs(w)
        sh('git', 'init', '-q', w)
        sh('git', 'config', 'user.email', 'g@example.invalid', cwd=w)
        sh('git', 'config', 'user.name', 'g', cwd=w)
        io.open(os.path.join(w, 'f.txt'), 'w', encoding='utf-8').write(name + '\n')
        sh('git', 'add', '-A', cwd=w)
        sh('git', 'commit', '-qm', 'base', cwd=w)
        sh('git', 'remote', 'add', 'origin', origin, cwd=w)
        made.append(w)
    sh('git', 'push', '-q', 'origin', 'HEAD:refs/heads/main', cwd=made[0])
    sh('git', 'fetch', '-q', 'origin', cwd=made[1])
    return made


def lock_sha(w):
    out = sh('git', 'ls-remote', 'origin', 'refs/locks/land', cwd=w).stdout.strip()
    return out.split()[0] if out else None


def commit_message(w, sha):
    return sh('git', 'cat-file', 'commit', sha, cwd=w).stdout


result = {}
a, b = repo()

# 1. The claim is a push, and the lock commit is built here: no API call at all.
sha = land.lock_commit_here(a, 'w13/14599', ('index.html', 'scripts/land.py'))
result['built'] = {'sha': sha, 'message': commit_message(a, sha),
                   'tree': sh('git', 'rev-parse', 'HEAD^{tree}', cwd=a).stdout.strip(),
                   'lock_tree': sh('git', 'rev-parse', sha + '^{tree}', cwd=a).stdout.strip()}
result['claim'] = {'ok': land.push_lock_ref(a, sha), 'on_server': lock_sha(a)}

# 2. The second lane is refused, in the words the wait path already understands.
other = land.lock_commit_here(b, 'w5/14600', ('index.html',))
result['second'] = {'ok': land.push_lock_ref(b, other), 'on_server': lock_sha(b)}
result['second_commit'] = other

# 3. Release is a delete, and after it the second lane can take it.
sh('git', 'push', '-q', 'origin', ':refs/locks/land', cwd=a)
result['after_release'] = {'on_server': lock_sha(a), 'second_ok': land.push_lock_ref(b, other), 'now': lock_sha(b)}
result['api_calls'] = len(CALLS)

# 4. The budget floor, in its own process each time: below the floor the landing does not start, above it says nothing.
def budget(remaining):
    out = subprocess.run([sys.executable, '-c', '''
import importlib.util, sys
spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
land.budget_note({'x-ratelimit-remaining': sys.argv[2], 'x-ratelimit-reset': str(int(__import__('time').time()) + 600)})
print('no stop')
''', sys.argv[1], str(remaining)], capture_output=True, text=True)
    return {'code': out.returncode, 'said': out.stdout + out.stderr}

result['budget_low'] = budget(42)
result['budget_ok'] = budget(4000)

print(json.dumps(result))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 0, 'the driver failed:\n' + (run.stderr || '').slice(-3000));
const r = JSON.parse(run.stdout.trim().split('\n').pop());

// 1. Built here, claimed by push, and the holder is in the commit message.
assert.equal(r.built.tree, r.built.lock_tree, 'the lock commit points at this worktree\'s tree');
assert.match(r.built.message, /land lock \S+ by w13\/14599 unit index\.html,scripts\/land\.py pid \d+ run /,
  'the message names the lane and the units, so the holder is read from the object and not from an API call');
assert.equal(r.claim.ok[0], true, 'the push claimed the ref');
assert.equal(r.claim.on_server, r.built.sha, 'and the ref points at that commit');

// 2. A second lane is refused with the fact the wait path acts on, not an error.
assert.deepEqual(r.second.ok, [false, 'held'], 'a rejected push is contention: ' + JSON.stringify(r.second.ok));
assert.equal(r.second.on_server, r.built.sha, 'and the ref did not move');

// 3. Release is a delete; the second lane then takes it.
assert.equal(r.after_release.on_server, null, 'the ref is gone after the release');
assert.equal(r.after_release.second_ok[0], true, 'and the lane that was waiting can take it');
assert.equal(r.after_release.now, r.second_commit, 'the ref now points at the second lane\'s commit');
assert.equal(r.api_calls, 0, 'claim, wait-read and release made no API call at all: ' + r.api_calls);

// 4. Below the floor the landing does not start, and it says what it did not do.
assert.equal(r.budget_low.code, 5, 'a landing below the floor stops before it starts');
assert.match(r.budget_low.said, /the GitHub API budget is low: 42 request\(s\) left and the window resets at \d\d:\d\d/,
  'the sentence carries the number and the window: ' + r.budget_low.said.slice(0, 300));
assert.match(r.budget_low.said, /Nothing was claimed, locked, committed or merged/,
  'and says nothing was spent on it');
assert.equal(r.budget_ok.code, 0, 'a landing with budget goes ahead');
assert.match(r.budget_ok.said, /no stop/);

console.log('round w13h guard: the lock is claimed, read and released over git with no API call, and a landing below the '
  + 'budget floor does not start');
