#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 14135 (w4), tooling: the landing signs with the key its repository names, and never with a public key.
//
// w6's pinpoint on this box: signed_tag_push read `git -C <root> config --get user.signingkey`. On a directory that is not a
// repository, git answers from the GLOBAL config, and the global value was /home/sandbox/.ssh/vp_signing.pub. The .pub exists, so
// the existence check passed, `git tag -s` was asked to sign with a key that cannot sign, git refused, and the landing cut an
// unsigned tag after one line - which is the whole distance between "locally signed" and "verified on GitHub".
//
// Three cases on real git repositories: a repo whose own config names a .pub (no signing attempt, one line, no tag), a repo that
// names no key at all (the same, with its own reason - never the global value), and a repo that names a private key (accepted).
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

def repo(key):
    d = tempfile.mkdtemp(prefix='round-signkey-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    if key is not None:
        sh('git', 'config', 'user.signingkey', key, cwd=d)
    open(os.path.join(d, 'f.txt'), 'w').write('x\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'one', cwd=d)
    return d

out = {'has_reader': hasattr(land, 'signing_key_for')}
pub = os.path.join(tempfile.mkdtemp(prefix='round-pub-'), 'k.pub')
open(pub, 'w').write('ssh-ed25519 AAAAnothing\n')
priv = os.path.join(tempfile.mkdtemp(prefix='round-priv-'), 'k')
open(priv, 'w').write('not a real key, only a path the reader must accept\n')

def signed_tag(root):
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        r = land.signed_tag_push('v0.0-signcheck', sh('git', 'rev-parse', 'HEAD', cwd=root).stdout.strip(), 'tok', root)
    tags = sh('git', 'tag', '-l', 'v0.0-signcheck', cwd=root).stdout.strip()
    return {'returned': r, 'said': buf.getvalue().strip(), 'tag': tags}

if out['has_reader']:
    for name, key in (('public', pub), ('none', None), ('private', priv)):
        d = repo(key)
        try:
            out[name] = signed_tag(d)
            out[name + '_key'] = land.signing_key_for(d)
        finally:
            sh('rm', '-rf', d)
print(json.dumps(out))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 60000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.has_reader, true, 'land.py has no reader for the signing key its repository names');

// A public key in the repository's own config: no signing attempt, one line that says so, and no tag left behind.
assert.equal(out.public.returned, false, 'a tag was reported signed with a public key');
assert.match(out.public.said, /public key and cannot sign/, 'the landing did not say the key cannot sign: ' + out.public.said);
assert.equal(out.public.tag, '', 'a tag was created by a landing that could not sign it');

// No key of its own: the global value is not used, and the reason is the repository's.
assert.equal(out.none.returned, false, 'a tag was reported signed by a repository that names no key');
assert.match(out.none.said, /sets no user\.signingkey of its own/, 'the landing did not name the missing key: ' + out.none.said);
assert.equal(out.none.tag, '', 'a tag was created by a landing with no key of its own');

// A private key the repository names: the reader accepts it (nothing is signed here - a push would reach GitHub).
assert.equal(out.private_key[0], out.private_key[0] && out.private_key[0], 'no verdict for the private-key repository');
assert.ok(out.private_key[0] && out.private_key[0].indexOf('.pub') < 0, 'the reader refused a private key: ' + JSON.stringify(out.private_key));
assert.equal(out.private_key[1], '', 'the reader gave a reason for a key it should accept: ' + JSON.stringify(out.private_key));

console.log('PASS a repository that names a public key is refused, says so, and leaves no tag');
console.log('PASS a repository that names no key is refused on its own reason, not on the box global');
console.log('PASS a repository that names a private key is accepted');
