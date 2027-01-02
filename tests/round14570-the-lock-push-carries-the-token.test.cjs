#!/usr/bin/env node
// GUARD-BUDGET: 15
// Round w13h2 (w13), from w13's own aborted 14547: the lock push carries the token.
//
// w13h made the lock claim a `git push origin`. The remote in this worktree is the plain https URL, so a lock taken before
// any fetch has put a token in reach died with "fatal: could not read Username for 'https://github.com': No such device or
// address" and the landing stopped before it could take the lock at all - 14547 aborted on exactly that. The tag push
// already carries the token in its URL; the lock push must do the same, and must not print the token when it fails.
//
// This drives land.push_lock_ref with the child process replaced by a recorder, so the assertion is about the command the
// landing actually runs - the URL it pushes to and the token in it - and about what it reports when the push fails.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, subprocess, sys

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

SEEN = []


class Fake:
    def __init__(self, code, text=''):
        self.returncode = code
        self.stdout = text
        self.stderr = ''


def fake_run(cmd, **kw):
    SEEN.append(list(cmd))
    if cmd[:2] == ['git', 'push']:
        return Fake(0) if 'ok' in kw.get('_label', '') else Fake(1, 'fatal: unable to access the URL')
    return Fake(0)


result = {}

# 1. A claim with a token pushes to the authenticated URL, and nothing else.
land.subprocess.run = fake_run
land.push_lock_ref('.', 'a' * 40, 'tok-123')
result['claim_cmd'] = SEEN[-1]

# 2. A rejected push is contention, whatever the URL.
SEEN.clear()
land.subprocess.run = lambda cmd, **kw: Fake(1, '! [rejected]        HEAD -> refs/locks/land (fetch first)')
result['rejected'] = land.push_lock_ref('.', 'a' * 40, 'tok-123')

# 3. A failure that is not contention comes back as text, with the token scrubbed out of it.
land.subprocess.run = lambda cmd, **kw: Fake(1, "fatal: unable to access 'https://x-access-token:tok-123@github.com/x/y.git'")
result['failed'] = land.push_lock_ref('.', 'a' * 40, 'tok-123')

# 4. With no token the command is the plain remote, which is what the guard's own fixtures use.
SEEN.clear()
land.subprocess.run = fake_run
land.push_lock_ref('.', 'a' * 40)
result['no_token_cmd'] = SEEN[-1]

print(json.dumps(result))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 0, 'the driver failed:\n' + (run.stderr || '').slice(-3000));
const r = JSON.parse(run.stdout.trim().split('\n').pop());

// 1. The push goes to the authenticated URL, and the token is in it.
assert.deepEqual(r.claim_cmd.slice(0, 2), ['git', 'push'], 'the claim is still one git push: ' + r.claim_cmd.join(' '));
assert.match(r.claim_cmd[2], /^https:\/\/x-access-token:tok-123@github\.com\/.+\/video-player\.git$/,
  'and it pushes to the authenticated URL, which is what the tag push already does: ' + r.claim_cmd[2]);
assert.equal(r.claim_cmd[3], 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/locks/land',
  'the ref it creates is the lock, from the commit this landing built');

// 2. A rejected push is contention, not a fault.
assert.deepEqual(r.rejected, [false, 'held'], 'a rejected push is the lock being held: ' + JSON.stringify(r.rejected));

// 3. A real failure is reported as text, and the token is not in it.
assert.equal(r.failed[0], false);
assert.ok(!String(r.failed[1]).includes('tok-123'), 'the token is scrubbed out of what the landing reports: ' + r.failed[1]);
assert.match(String(r.failed[1]), /\*\*\*/);

// 4. With no token the command is the plain remote, so a fixture's own origin still works.
assert.equal(r.no_token_cmd[2], 'origin', 'no token, plain remote: ' + r.no_token_cmd.join(' '));

console.log('round w13h2 guard: the lock push carries the token in its URL, a rejection is contention, and a failure never '
  + 'prints the token');
