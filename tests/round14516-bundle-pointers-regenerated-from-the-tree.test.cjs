#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round w13b (w13), from main and w21's two blocked bundle rounds: the page's bundle pointers are regenerated from the
// tree, never copied.
//
// Every app round that relinks a bundle changes the same one line of index.html. A round that declares index.html as a
// whole file carries a copy taken before it waited for the landing lock; another lane's relink lands while it waits, and
// the copy names the bundle the tree no longer has. w21's kit blocked twice on it: "the patch module declares index.html
// as a whole file, and the copy it carries drops a line no patch script accounts for". The name is a fact about the tree,
// so the lander reads it from the tree after every prep.
//
// This drives land.regenerate_bundle_pointers and land.carry_bundle_pointers on real git repositories: the two-rounds-in-a-
// row shape main asked for, the idempotent second call, the refusal of a tree that carries two files for one number, and
// the carried file list that makes the fix reach the commit.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

PAGE = '<html><head></head><body>\n%s\n</body></html>\n'
TAG = '<script src="%s"></script>'


def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)


def write(path, text):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    io.open(path, 'w', encoding='utf-8').write(text)


def repo(bundles):
    """A tree that carries these bundles, a page that names them, and a manifest that lists them."""
    d = tempfile.mkdtemp(prefix='round-bundleptr-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    for name in bundles:
        write(os.path.join(d, name), '// ' + name + '\n')
    write(os.path.join(d, 'index.html'), PAGE % '\n'.join(TAG % n for n in bundles))
    write(os.path.join(d, 'scripts', 'bundles.manifest'),
          ''.join('%s %s\n' % (n, n.rsplit('.', 2)[1]) for n in bundles))
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    return d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()


def relink(d, old, new):
    """A relink: the new bundle is written and the old one is deleted, which is what every bundle round does."""
    os.unlink(os.path.join(d, old))
    write(os.path.join(d, new), '// ' + new + '\n')


def copy_page_from_base(d, base):
    """The whole-file copy a bundle round carries: the page as it stood on the round's own base."""
    write(os.path.join(d, 'index.html'), sh('git', 'show', base + ':index.html', cwd=d).stdout)


def page(d):
    return io.open(os.path.join(d, 'index.html'), encoding='utf-8').read()


def manifest(d):
    return io.open(os.path.join(d, 'scripts', 'bundles.manifest'), encoding='utf-8').read()


def run(fn):
    """Call one of the landing's own functions and report what it printed and what it wrote."""
    out = io.StringIO()
    real = sys.stdout
    sys.stdout = out
    try:
        wrote = fn()
        code, text = 0, ''
    except SystemExit as e:
        wrote, code, text = None, e.code, out.getvalue()
    finally:
        sys.stdout = real
    return {'wrote': wrote, 'code': code, 'said': text or out.getvalue()}


result = {}

# 1. The race itself: another lane relinked app-1 while this round waited for the lock, so the round's copy of the page
#    names app-1.aaaaaaaaaa.js and the tree carries app-1.bbbbbbbbbb.js. The pointers come from the tree.
d, base = repo(['app-1.aaaaaaaaaa.js', 'app-2.aaaaaaaaaa.js'])
relink(d, 'app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js')
copy_page_from_base(d, base)
r = run(lambda: land.regenerate_bundle_pointers(d, base))
result['race'] = {'wrote': r['wrote'], 'page': page(d), 'manifest': manifest(d), 'said': r['said']}

# 2. Two bundle rounds one after the other - main's guard. Round A relinks app-1 and its pointers are regenerated; round B
#    relinks app-2 and carries a copy of the page from before A. Both bundles must be named in the one page afterwards.
d2, base2 = repo(['app-1.aaaaaaaaaa.js', 'app-2.aaaaaaaaaa.js'])
relink(d2, 'app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js')
copy_page_from_base(d2, base2)
run(lambda: land.regenerate_bundle_pointers(d2, base2))
after_a = page(d2)
relink(d2, 'app-2.aaaaaaaaaa.js', 'app-2.bbbbbbbbbb.js')
write(os.path.join(d2, 'index.html'), sh('git', 'show', base2 + ':index.html', cwd=d2).stdout)
r = run(lambda: land.regenerate_bundle_pointers(d2, base2))
result['two'] = {'after_a': after_a, 'wrote': r['wrote'], 'page': page(d2), 'manifest': manifest(d2), 'said': r['said']}

# 3. The second call has nothing to do, and says nothing: a fix that rewrites the page on every landing is a change nobody
#    asked for, and it would make every round carry index.html.
r = run(lambda: land.regenerate_bundle_pointers(d2, base2))
result['again'] = {'wrote': r['wrote'], 'said': r['said'], 'page': page(d2)}

# 4. A tree that carries two files for one number is refused, in words that name both.
d3, base3 = repo(['app-1.aaaaaaaaaa.js'])
os.unlink(os.path.join(d3, 'app-1.aaaaaaaaaa.js'))
write(os.path.join(d3, 'app-1.bbbbbbbbbb.js'), '// app-1.bbbbbbbbbb.js\n')
write(os.path.join(d3, 'app-1.cccccccccc.js'), '// app-1.cccccccccc.js\n')
copy_page_from_base(d3, base3)
r = run(lambda: land.regenerate_bundle_pointers(d3, base3))
result['two_files'] = {'wrote': r['wrote'], 'code': r['code'], 'said': r['said']}

# 5. The carried file list: the regeneration's paths reach the commit even when the round never named them, and a path the
#    round did name is not listed twice.
d4, base4 = repo(['app-1.aaaaaaaaaa.js'])
relink(d4, 'app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js')
copy_page_from_base(d4, base4)
r = run(lambda: land.carry_bundle_pointers(d4, ['scripts/land.py'], base4))
result['carry'] = {'files': r['wrote'], 'said': r['said']}
r = run(lambda: land.carry_bundle_pointers(d4, ['index.html', 'scripts/bundles.manifest', 'scripts/land.py'], base4))
result['carry_twice'] = {'files': r['wrote']}

print(json.dumps(result))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 0, 'the driver failed:\n' + (run.stderr || '').slice(-3000));
const r = JSON.parse(run.stdout.trim().split('\n').pop());

// 1. The page names the bundle the tree carries, and the name it copied is gone.
assert.match(r.race.page, /app-1\.bbbbbbbbbb\.js/, 'the page must name the bundle the tree carries');
assert.doesNotMatch(r.race.page, /app-1\.aaaaaaaaaa\.js/, 'the copied name must not survive');
assert.match(r.race.page, /app-2\.aaaaaaaaaa\.js/, 'the other bundle is untouched');
assert.match(r.race.manifest, /^app-1\.bbbbbbbbbb\.js bbbbbbbbbb$/m, 'the manifest follows the tree');
assert.deepEqual(r.race.wrote, ['index.html', 'scripts/bundles.manifest'],
  'both files are reported as written, in a fixed order');
assert.match(r.race.said, /the page's bundle pointers are regenerated from the tree, not copied: app-1\.bbbbbbbbbb\.js, app-2\.aaaaaaaaaa\.js/,
  'the landing says which bundles it named, so a lane reading the log sees the step');

// 2. Two rounds in a row: both bundles named in one page, neither old name anywhere.
assert.match(r.two.after_a, /app-1\.bbbbbbbbbb\.js/, 'round A named its own relink');
assert.match(r.two.page, /app-1\.bbbbbbbbbb\.js/, "round B's stale copy must not drop round A's relink");
assert.match(r.two.page, /app-2\.bbbbbbbbbb\.js/, "round B's own relink is named too");
assert.doesNotMatch(r.two.page, /app-1\.aaaaaaaaaa\.js|app-2\.aaaaaaaaaa\.js/, 'no old line survives');
assert.match(r.two.manifest, /^app-1\.bbbbbbbbbb\.js bbbbbbbbbb$/m);
assert.match(r.two.manifest, /^app-2\.bbbbbbbbbb\.js bbbbbbbbbb$/m);

// 3. Idempotent: the second call writes nothing and says nothing.
assert.deepEqual(r.again.wrote, [], 'a tree that already names its bundles is left alone');
assert.equal(r.again.said.trim(), '', 'and nothing is printed for a no-op');
assert.equal(r.again.page, r.two.page, 'the page is byte-for-byte the same');

// 4. Two files for one number: refused, and the sentence names both.
assert.equal(r.two_files.code, 2, 'the ambiguity is a refusal, not a guess');
assert.match(r.two_files.said, /ABORT: the tree carries 2 bundles numbered app-1 \(app-1\.bbbbbbbbbb\.js, app-1\.cccccccccc\.js\)/,
  'the sentence names the files: ' + r.two_files.said.slice(0, 400));
assert.match(r.two_files.said, /Nothing was committed/);

// 5. The fix reaches the commit: the paths are carried, and not twice.
assert.deepEqual(r.carry.files, ['scripts/land.py', 'index.html', 'scripts/bundles.manifest'],
  'the regenerated paths are carried beside the round\'s own file');
assert.match(r.carry.said, /is carried by this landing because the pointer regeneration wrote it/);
assert.deepEqual(r.carry_twice.files, ['index.html', 'scripts/bundles.manifest', 'scripts/land.py'],
  'a path the round already names is not listed twice');

console.log('round w13b guard: the page\'s bundle pointers are regenerated from the tree, in both rounds of a pair, '
  + 'and the regenerated paths are carried');
