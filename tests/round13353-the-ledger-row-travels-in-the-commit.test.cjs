// Round 13353 (w19): the ledger row travels in the commit, not on the disk.
//
// The row was written into rounds/NUMBERS.md before the gate, so a landing left a modified ledger in the worktree behind
// it - which is why a guard could not drive a landing to the place it was testing. The row still belongs in its own merge,
// so it is computed from the tip plus this round and carried as the file's committed contents, and the worktree file stays
// exactly as the base has it. Moving the row out of the merge instead would leave it to a later commit from some lane,
// which is the state round11311's guard exists to catch.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'ledger-' + process.pid + '.py');
fs.writeFileSync(file, `
import base64, io, json, os, subprocess, tempfile
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

HEAD = '| 1 | w1 | 2026-12-20 | Round 1: the first row |\\n'
ROW = '| 99999 | w19 | 2026-12-22 | Round 99999: a probe |'
out = {}

def repo():
    d = tempfile.mkdtemp()
    run = lambda *a: subprocess.run(a, cwd=d, capture_output=True, text=True)
    run('git', 'init', '-q', '.')
    run('git', 'config', 'user.email', 'w19@example.invalid')
    run('git', 'config', 'user.name', 'w19')
    os.makedirs(os.path.join(d, 'rounds'), exist_ok=True)
    head = '# Ledger\\n\\n| number | lane | date | round |\\n|---|---|---|---|\\n' + HEAD
    open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write(head)
    open(os.path.join(d, 'other.txt'), 'w').write('other contents\\n')
    run('git', 'add', '-A')
    run('git', 'commit', '-q', '-m', 'base')
    sha = run('git', 'rev-parse', 'HEAD').stdout.strip()
    run('git', 'update-ref', 'refs/remotes/origin/main', sha)
    return d

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

# A. the text is computed and the file is not touched.
def compute():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    before = open(p).read()
    text = m.merge_ledger_with_tip(d, 99999, 'w19', 'Round 99999: a probe', write=False)
    after = open(p).read()
    return {'text_has_row': ROW.split('|')[1].strip() in (text or ''),
            'text': (text or '')[-200:],
            'unchanged': before == after,
            'is_text': isinstance(text, str)}

out['compute'] = attempt(compute)

# B. write=True still writes, so nothing that relied on the old shape lost it.
def writes():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    m.merge_ledger_with_tip(d, 99999, 'w19', 'Round 99999: a probe')
    return {'written': '99999' in open(p).read()}

out['writes'] = attempt(writes)

# C. the commit's blobs: the ledger comes from the text, everything else from the tree, and the tree is untouched.
def blobs():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    before = open(p).read()
    text = m.merge_ledger_with_tip(d, 99999, 'w19', 'Round 99999: a probe', write=False)
    adds = m.commit_additions(d, ['rounds/NUMBERS.md', 'other.txt'], [], text)
    by_path = {a['path']: base64.b64decode(a['contents']).decode() for a in adds}
    return {'ledger_from_text': by_path.get('rounds/NUMBERS.md') == text,
            'other_from_tree': by_path.get('other.txt') == 'other contents\\n',
            'tree_unchanged': open(p).read() == before,
            'count': len(adds)}

out['blobs'] = attempt(blobs)

# D. a path in the delete list is not an addition, even when it is the ledger.
def deleted():
    d = repo()
    text = m.merge_ledger_with_tip(d, 99999, 'w19', 'Round 99999: a probe', write=False)
    adds = m.commit_additions(d, ['rounds/NUMBERS.md', 'other.txt'], ['rounds/NUMBERS.md'], text)
    return {'paths': [a['path'] for a in adds]}

out['deleted'] = attempt(deleted)

print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const compute = out.compute;
assert.ok(!compute.error, 'the ledger text can be computed without writing the file: ' + (compute.error || ''));
assert.equal(compute.is_text, true, 'and what comes back is the text the commit will carry: ' + JSON.stringify(compute.text));
assert.equal(compute.text_has_row, true, 'with this round\'s row in it: ' + JSON.stringify(compute.text));
assert.equal(compute.unchanged, true, 'and rounds/NUMBERS.md on disk exactly as the base had it, so a landing leaves the tree clean');

const writes = out.writes;
assert.ok(!writes.error, 'the write path still works: ' + (writes.error || ''));
assert.equal(writes.written, true, 'a caller that asks for the write still gets it: ' + JSON.stringify(writes));

const blobs = out.blobs;
assert.ok(!blobs.error, 'the commit blobs can be built: ' + (blobs.error || ''));
assert.equal(blobs.ledger_from_text, true, 'the ledger blob is the text, not the tree\'s copy: ' + JSON.stringify(blobs));
assert.equal(blobs.other_from_tree, true, 'every other file is still read from the tree: ' + JSON.stringify(blobs));
assert.equal(blobs.tree_unchanged, true, 'and building the blobs does not touch the tree either: ' + JSON.stringify(blobs));
assert.equal(blobs.count, 2, 'both paths are carried: ' + JSON.stringify(blobs));

const deleted = out.deleted;
assert.ok(!deleted.error, 'a deleted path is skipped: ' + (deleted.error || ''));
assert.deepEqual(deleted.paths, ['other.txt'], 'even when the deleted path is the ledger: ' + JSON.stringify(deleted.paths));

console.log('PASS the ledger row travels in the commit, and the worktree file stays as the base has it');
