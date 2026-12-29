#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14120 (w4), tooling: the allocator reads the version the base's package.json already carries.
//
// w13's find, on 14099's base: package.json said 78.9.0 and the allocator handed out v78.9, because it read the tags on origin
// and the version claims and never the file. The landing then wrote the version the file already had, so nothing changed, the
// module declared nothing for package.json, and the landing aborted on a declaration it never made.
//
// This drives next_version - the function --number calls - on real git repositories with the tags and the claims stubbed empty,
// which is the state that handed out a taken number: the file alone has to stop it. The ACCEPT case is a base below the number
// the rules would hand out, which must still come back one step above the file rather than being pushed further.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo(version):
    d = tempfile.mkdtemp(prefix='round-alloc-')
    sh('git', 'init', '-q', d)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        sh('git', 'config', k, v, cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': version}, indent=2) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    head = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()
    sh('git', 'update-ref', 'refs/remotes/origin/main', head, cwd=d)
    return d

land.tags_on_origin = lambda root: set()
land.versions_claimed = lambda tok: set()

out = {}
out['has_reader'] = hasattr(land, 'package_version_key_at')
if out['has_reader']:
    for name, version in (('taken', '78.9.0'), ('below', '78.4.0')):
        d = repo(version)
        try:
            out[name] = land.next_version(d, 'tok')
        except BaseException as e:
            out[name] = 'raised ' + type(e).__name__ + ': ' + str(e)[:160]
        finally:
            sh('rm', '-rf', d)
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 90000 });
let out;
try { out = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (run.stdout || '') + (run.stderr || ''));
  process.exit(1);
}
assert.equal(out.has_reader, true, 'land.py has no reader for the version the base package.json carries');
// A base whose file already says 78.9.0 must never be handed v78.9 again.
assert.notEqual(String(out.taken).replace(/^v/, ''), '78.9', 'the allocator handed out v78.9 for a base whose package.json already says 78.9.0');
assert.equal(String(out.taken).replace(/^v/, ''), '79.0', 'the allocator gave ' + out.taken + ' for a base at 78.9.0; the next free step is v79.0');
// ACCEPT: a base below the number must still come back one step above the file, not further.
assert.equal(String(out.below).replace(/^v/, ''), '78.5', 'the allocator gave ' + out.below + ' for a base at 78.4.0; one step above is v78.5');

console.log('PASS a base whose package.json already carries the number is stepped past, not handed it again');
console.log('PASS a base below the number still gets one step above the file');
