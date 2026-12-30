// Round w13: the landing lock is read and given back over the git protocol, not the API.
//
// 14335's tally: 150 API calls per landing, 133 of them the lock. The release alone is four - two reads to learn whose lock it
// is, a delete, and a read-back - and every one of them is a git question. Git traffic is not charged to the shared budget.
//
// This runs the two helpers against a real bare remote: a lock ref is pushed, read back over git, dropped with a push of a
// delete, and read back again. Nothing here can reach GitHub, so a helper that still asked the API would fail outright.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-gitlock-'));
const remote = path.join(base, 'remote.git');
const work = path.join(base, 'work');
execFileSync('git', ['init', '-q', '--bare', remote], { encoding: 'utf8' });
fs.mkdirSync(work);
execFileSync('git', ['init', '-q'], { cwd: work });
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('config', 'user.email', 'g@x');
git('config', 'user.name', 'guard');
git('remote', 'add', 'origin', remote);
fs.writeFileSync(path.join(work, 'a.js'), 'one\n');
git('add', '-A');
git('commit', '-qm', 'base');
git('push', '-q', 'origin', 'HEAD:refs/heads/main');
const sha = git('rev-parse', 'HEAD').trim();
git('push', '-q', 'origin', sha + ':refs/locks/land');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
state, msg = m.git_lock_message(${JSON.stringify(work)})
print('STATE ' + state)
print('MSG ' + (msg or '').replace(chr(10), ' '))
print('DROP ' + str(m.git_drop_lock(${JSON.stringify(work)})))
state2, _ = m.git_lock_message(${JSON.stringify(work)})
print('AFTER ' + state2)
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || '');
assert.strictEqual(r.status, 0, 'the helpers ran: ' + out.slice(-400));

assert.match(out, /STATE held/, 'the lock is seen as held, read over git:\n' + out);
assert.match(out, /MSG .*base/, 'and the ref own commit message comes back:\n' + out);
assert.match(out, /DROP True/, 'the release over git reports success:\n' + out);
assert.match(out, /AFTER gone/, 'and the ref is gone afterwards:\n' + out);

const ls = execFileSync('git', ['ls-remote', 'origin', 'refs/locks/land'], { cwd: work, encoding: 'utf8' });
assert.strictEqual(ls.trim(), '', 'the remote really holds no lock ref any more');

console.log('PASS the landing lock is read and given back over git');
