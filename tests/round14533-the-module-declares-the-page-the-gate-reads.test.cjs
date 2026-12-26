#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round w13g (w13), from main and w21's two blocked bundle rounds: the page the gate reads is the page the module describes.
//
// w13b regenerates index.html from the bundles the tree carries. On the first path that regeneration runs AFTER the prep
// has written the round's module, so the module declares the whole-file copy the prep made while the tree carries the
// regenerated page - and the gate refuses with w21's sentence: "the patch module declares index.html as a whole file, and
// the copy it carries drops a line no patch script accounts for". The re-prep path rebuilds the module after its prep;
// this guard pins that the first path does the same.
//
// The fixture is w21's shape: the prep writes a whole-file copy of index.html from the base, and a bundle is relinked in
// the tree. The module is built by the real scripts/mkpatch.py, and the assertion is the one the gate makes: the result
// hash the module declares for index.html is the hash of the page the tree actually holds.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import hashlib, importlib.util, io, json, os, re, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
MKPATCH = sys.argv[2]

OLD = 'app-1.aaaaaaaaaa.js'
NEW = 'app-1.bbbbbbbbbb.js'
TAG = '<script src="%s"></script>'


def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)


def write(path, text):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    io.open(path, 'w', encoding='utf-8').write(text)


def sha(path):
    return hashlib.sha256(io.open(path, 'rb').read()).hexdigest()


def repo():
    d = tempfile.mkdtemp(prefix='round-gatemodule-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    for name in (OLD, 'app-2.aaaaaaaaaa.js'):
        write(os.path.join(d, name), '// ' + name + '\n')
    write(os.path.join(d, 'index.html'), '<html>%s%s</html>\n' % (TAG % OLD, TAG % 'app-2.aaaaaaaaaa.js'))
    write(os.path.join(d, 'scripts', 'bundles.manifest'), '%s aaaaaaaaaa\napp-2.aaaaaaaaaa.js aaaaaaaaaa\n' % OLD)
    io.open(os.path.join(d, 'scripts', 'mkpatch.py'), 'w', encoding='utf-8').write(
        io.open(MKPATCH, encoding='utf-8').read())
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    return d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()


def declared(module, path):
    """The result hash the module declares for a path, or None when it declares none."""
    text = io.open(module, encoding='utf-8').read()
    for m in re.finditer(r'^WHOLEFILE_\d+ = "(\S+) (\S+) (\S+)"', text, re.M):
        if m.group(1) == path:
            return m.group(3)
    return None


result = {}

# w21's shape: a relink in the tree, and a prep that wrote the base's whole-file copy of the page.
d, base = repo()
os.unlink(os.path.join(d, OLD))
write(os.path.join(d, NEW), '// ' + NEW + '\n')
write(os.path.join(d, 'index.html'), sh('git', 'show', base + ':index.html', cwd=d).stdout
      .replace('</html>', '<!-- the round\'s own line -->\n</html>'))
module = os.path.join(d, 'module.py')
built = sh('python3', os.path.join(d, 'scripts', 'mkpatch.py'), module, base, 'index.html', cwd=d)
result['mkpatch_status'] = built.returncode
result['mkpatch_said'] = (built.stdout + built.stderr)[-400:]
result['declared_before'] = declared(module, 'index.html')
result['module_before'] = io.open(module, encoding='utf-8').read()
result['page_before'] = sha(os.path.join(d, 'index.html'))

# The landing's own preparation step, driven directly.
out = io.StringIO()
real = sys.stdout
sys.stdout = out
try:
    files = land.prepare_tree_for_gate(d, base, ['index.html'], module)
    code = 0
except SystemExit as e:
    files, code = None, e.code
finally:
    sys.stdout = real
result['files'] = files
result['code'] = code
result['said'] = out.getvalue()
result['declared_after'] = declared(module, 'index.html')
result['module_text'] = io.open(module, encoding='utf-8').read()
result['page_after'] = sha(os.path.join(d, 'index.html'))
result['page_text'] = io.open(os.path.join(d, 'index.html'), encoding='utf-8').read()

# And with no module at all: a tooling round still gets its page regenerated and nothing crashes.
d2, base2 = repo()
os.unlink(os.path.join(d2, OLD))
write(os.path.join(d2, NEW), '// ' + NEW + '\n')
write(os.path.join(d2, 'index.html'), sh('git', 'show', base2 + ':index.html', cwd=d2).stdout)
r2 = land.prepare_tree_for_gate(d2, base2, ['index.html'], None)
result['no_module'] = {'files': r2, 'page': io.open(os.path.join(d2, 'index.html'), encoding='utf-8').read()}

print(json.dumps(result))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND, path.join(ROOT, 'scripts', 'mkpatch.py')],
  { encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 0, 'the driver failed:\n' + (run.stderr || '').slice(-3000));
const r = JSON.parse(run.stdout.trim().split('\n').pop());

assert.equal(r.mkpatch_status, 0, 'the fixture builds its module with the real mkpatch: ' + r.mkpatch_said);
// The gap is real before the step: the module declares the prep's whole-file copy, and the tree is about to hold another.
assert.ok(r.module_before.includes(r.page_before), 'the module declares the page the prep wrote');
// After the landing's own preparation step, the module describes the tree the gate will read.
assert.equal(r.code, 0, 'the step does not stop: ' + String(r.said).slice(0, 400));
assert.match(r.page_text, /app-1\.bbbbbbbbbb\.js/, 'the page names the bundle the tree carries');
assert.notEqual(r.page_after, r.page_before, 'the page the prep wrote is not the page the gate will read');
assert.ok(r.module_text.includes(r.page_after),
  'the module declares the page the tree holds, so the gate has nothing to refuse - the hash it declares for index.html is '
  + 'the hash of the page on disk');
assert.ok(!r.module_text.includes(r.page_before), 'and the page the prep wrote is not declared any more');
assert.ok(r.module_before.includes(r.page_before), 'the fixture is w21\'s shape: the module did declare the prep\'s copy');
assert.deepEqual(r.files, ['index.html', 'scripts/bundles.manifest'],
  'the file list the landing carries is returned, with every path the regeneration wrote');
// A round with no module is not this round's business, and the page is still regenerated.
assert.match(r.no_module.page, /app-1\.bbbbbbbbbb\.js/, 'no module, and the page is still regenerated');
assert.deepEqual(r.no_module.files, ['index.html', 'scripts/bundles.manifest']);

console.log('round w13g guard: after the landing\'s preparation step the module declares the page the tree holds, so the '
  + 'gate has nothing to refuse - in w21\'s shape, and with no module at all');
