// Round w13p (w13), from main and w17's 14448: the log said "this landing writes v93.3" and the merge carried 93.2.0. The
// version was allocated inside the lock, after the row and the file list had been settled outside it, and the fast path never
// settled them again - so put_version_in_tree never ran and package.json never reached the commit. 14439 and 14448 both merged
// that way: app code on main, no bump, no tag, no Release.
//
// Three facts are asserted here, all from the file rather than from the log:
//   the writer puts the claimed version into package.json and names the file
//   the landing re-establishes the row and the file list after the allocation, before the merge is reported
//   a merge that does not carry the claimed version publishes nothing, because a tag cut there would name a number the tree
//   does not have
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verwrite-'));

// 1. The writer, on a real tree: the claimed version lands in the file and the file is named for the commit.
const tree = path.join(dir, 'tree');
fs.mkdirSync(tree);
fs.writeFileSync(path.join(tree, 'package.json'), JSON.stringify({ name: 'player', version: '93.2.0' }, null, 2) + '\n');
execFileSync('git', ['init', '-q'], { cwd: tree });
execFileSync('git', ['add', 'package.json'], { cwd: tree });
execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base'], { cwd: tree });
const writer = path.join(dir, 'writer.py');
fs.writeFileSync(writer, `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._CLAIMED_VERSION = 'v93.3'
m._ALLOCATED_VERSION = 'v93.3'
m.tags_on_origin = lambda root: set()
print(json.dumps({'returned': m.put_version_in_tree(sys.argv[1], 'HEAD')}))
`);
const wrote = JSON.parse(execFileSync('python3', [writer, tree], { cwd: root, encoding: 'utf8',
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
const after = JSON.parse(fs.readFileSync(path.join(tree, 'package.json'), 'utf8')).version;
assert.equal(wrote.returned, 'package.json', 'the writer names the file it wrote: ' + JSON.stringify(wrote));
assert.equal(after, '93.3.0', 'and the claimed version is in the file: ' + after);

// 2. The landing re-establishes the row and the file list after the allocation, and before the merge is reported.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const allocated = src.indexOf('allocate_version_if_needed(tok, root, _number, _lane, args.files,');
const reestablished = src.indexOf('the version was allocated after the row and the file list were settled');
const reported = src.indexOf('maybe_publish_release(tok, merge[');
assert.ok(allocated > 0, 'the landing allocates its version');
assert.ok(reestablished > allocated, 'and writes it into the row and the file list after it exists');
assert.ok(reported > reestablished, 'before the merge it made is reported and published');

// 3. A merge that does not carry the claimed version publishes nothing, and one that does still publishes.
const pub = path.join(dir, 'pub.py');
fs.writeFileSync(pub, `
import contextlib, importlib.util, io, json, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._CLAIMED_VERSION = 'v93.3'
m.declares_version = lambda files: True
m.merge_introduces_version = lambda tok, sha: True
m.version_in_commit = lambda tok, sha: sys.argv[1]
published = []
m.publish_release = lambda tok, sha: published.append(sha) or {'tag': 'v93.3'}
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    got = m.maybe_publish_release('t', 'a' * 40, ['package.json'])
print(json.dumps({'got': got, 'published': published, 'lines': [l for l in buf.getvalue().splitlines() if l.strip()]}))
`);
function publish(carried) {
  const raw = execFileSync('python3', [pub, carried], { cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());
}
const wrong = publish('93.2.0');
assert.deepEqual(wrong.published, [], 'a merge carrying another version is not tagged: ' + JSON.stringify(wrong));
assert.equal(wrong.got, null, 'and the landing reports no release for it');
assert.ok(wrong.lines.some((l) => /the merge .* carries 93\.2\.0, so the version did not reach the commit/.test(l)),
  'it says what the merge carries against what it was given: ' + JSON.stringify(wrong.lines));
const right = publish('93.3.0');
assert.deepEqual(right.published, ['a'.repeat(40)], 'a merge that carries the claimed version still publishes: ' + JSON.stringify(right));


// 4. The two shapes a round can meet, from w19's 14456: when land.py writes the version, the module must declare those bytes
// or the gate refuses "your worktree has changes this patch did not make: package.json". When the round's own module writes
// package.json, land.py must not write it a second time - and the pair the module carries is the one the gate reads.
const shapes = path.join(dir, 'shapes.py');
fs.writeFileSync(shapes, `
import importlib.util, io, json, os, sys, tempfile
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.tags_on_origin = lambda root: set()
out = {}

def tree_with(version):
    d = tempfile.mkdtemp()
    with io.open(os.path.join(d, 'package.json'), 'w', encoding='utf-8') as fh:
        fh.write('{"name": "player", "version": "%s"}\\n' % version)
    return d

# 1. only land.py writes: the file is named, and the module is given the whole-file pair that authorises those bytes.
d = tree_with('93.2.0')
mod = os.path.join(d, 'patch.py')
io.open(mod, 'w', encoding='utf-8').write('# a module with no declaration for package.json\\n')
m._CLAIMED_VERSION = 'v93.3'
m._ALLOCATED_VERSION = 'v93.3'
wrote = m.put_version_in_tree(d, 'HEAD')
declared = m.declare_wholefile_in_module(mod, 'package.json', 'HEAD', root=d)
text = io.open(mod, encoding='utf-8').read()
out['only_landing'] = {'wrote': wrote, 'declared': declared,
                       'pairs': text.count('WHOLEFILE_'), 'has_pair': 'package.json ' in text}

# 2. the round writes it: the file already carries the claimed version, so the landing writes nothing a second time, and a
# module that already carries a pair keeps exactly one pair - replaced with the bytes in the tree, not a second one.
d2 = tree_with('93.3.0')
mod2 = os.path.join(d2, 'patch.py')
io.open(mod2, 'w', encoding='utf-8').write('WHOLEFILE_0 = "package.json ' + 'a' * 64 + ' ' + 'b' * 64 + '"\\n')
wrote2 = m.put_version_in_tree(d2, 'HEAD')
declared2 = m.declare_wholefile_in_module(mod2, 'package.json', 'HEAD', root=d2)
text2 = io.open(mod2, encoding='utf-8').read()
out['round_wrote'] = {'wrote': wrote2, 'declared': declared2, 'pairs': text2.count('WHOLEFILE_')}
print(json.dumps(out))
`);
const raw2 = execFileSync('python3', [shapes], { cwd: root, encoding: 'utf8',
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const shapesOut = JSON.parse(raw2.split('\n').filter((l) => l.startsWith('{')).pop());
assert.equal(shapesOut.only_landing.wrote, 'package.json', 'land.py names the file it wrote: ' + JSON.stringify(shapesOut.only_landing));
assert.equal(shapesOut.only_landing.has_pair, true, 'and the module gets the pair the gate needs for those bytes');
assert.equal(shapesOut.only_landing.pairs, 1, 'exactly one pair, not a stack of them');
assert.equal(shapesOut.round_wrote.wrote, null, 'a file that already carries the claimed version is not written a second time');
assert.equal(shapesOut.round_wrote.pairs, 1, 'and a module that already declared it keeps one pair, replaced rather than added to');

console.log('PASS the version the landing writes is in the merge, and a merge that lacks it is not tagged');
