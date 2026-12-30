// Round 13378 (w19): both ledger writers leave the worktree alone, and the commit carries the row.
//
// 13353 converted merge_ledger_with_tip and the commit's blobs so the row would travel in the commit instead of the
// worktree - and the tree was still left dirty, because record_in_ledger is the FIRST writer and it still wrote the file
// before the gate. 13353's guard tested the two functions it had changed and said nothing about the other writer, so it
// was green while the behaviour was unchanged. This guard covers both writers, and it names the landing's own call so a
// third writer cannot appear unnoticed.
//
// The full version - a fake landing driven through main() - is the better test and it is what I tried first. It stops in
// the desk's pre-flight chain (a patch module for the files the fake round changes, the tree hash, the round claim), and
// every one of those refusals is the desk being right rather than a defect. Getting through them is its own round; this
// one covers the writers the defect was in.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'writers-' + process.pid + '.py');
fs.writeFileSync(file, `
import base64, io, json, os, subprocess, tempfile
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

out = {}
NL = chr(10)

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

def repo():
    d = tempfile.mkdtemp()
    run = lambda *a: subprocess.run(a, cwd=d, capture_output=True, text=True)
    run('git', 'init', '-q', '.')
    run('git', 'config', 'user.email', 'w19@example.invalid')
    run('git', 'config', 'user.name', 'w19')
    os.makedirs(os.path.join(d, 'rounds'), exist_ok=True)
    open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write('# Ledger' + NL + NL + '| 1 | w1 | 2026-12-20 | Round 1: first |' + NL)
    open(os.path.join(d, 'other.txt'), 'w').write('other' + NL)
    run('git', 'add', '-A')
    run('git', 'commit', '-q', '-m', 'base')
    sha = run('git', 'rev-parse', 'HEAD').stdout.strip()
    run('git', 'update-ref', 'refs/remotes/origin/main', sha)
    return d

# A. the first writer, in text mode: the row comes back and the file is untouched.
def first_writer():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    before = open(p).read()
    text = m.record_in_ledger(d, 99003, 'w19', 'Round 99003: a fake round', write=False)
    return {'is_text': isinstance(text, str), 'has_row': '99003' in (text or ''),
            'unchanged': open(p).read() == before}

out['first'] = attempt(first_writer)

# B. the second writer, in text mode: same promise, because a prep resets the tree and it runs again.
def second_writer():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    before = open(p).read()
    text = m.merge_ledger_with_tip(d, 99004, 'w19', 'Round 99004: a fake round', write=False)
    return {'is_text': isinstance(text, str), 'has_row': '99004' in (text or ''),
            'unchanged': open(p).read() == before}

out['second'] = attempt(second_writer)

# C. the commit carries that text, and reading the blobs does not touch the tree either.
def blobs():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    before = open(p).read()
    text = m.record_in_ledger(d, 99005, 'w19', 'Round 99005: a fake round', write=False)
    adds = m.commit_additions(d, ['rounds/NUMBERS.md', 'other.txt'], [], text)
    by = {a['path']: base64.b64decode(a['contents']).decode() for a in adds}
    return {'from_text': by.get('rounds/NUMBERS.md') == text, 'other_from_tree': by.get('other.txt') == 'other' + NL,
            'unchanged': open(p).read() == before}

out['blobs'] = attempt(blobs)

# D. both writers still write when asked, so nothing that relied on the old shape lost it.
def still_writes():
    d = repo()
    p = os.path.join(d, 'rounds', 'NUMBERS.md')
    m.record_in_ledger(d, 99006, 'w19', 'Round 99006: a fake round')
    a = '99006' in open(p).read()
    m.merge_ledger_with_tip(d, 99007, 'w19', 'Round 99007: a fake round')
    b = '99007' in open(p).read()
    return {'first': a, 'second': b}

out['writes'] = attempt(still_writes)
print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const first = out.first;
assert.ok(!first.error, 'the first writer can be asked for the text instead of a write: ' + (first.error || ''));
assert.equal(first.is_text, true, 'what comes back is the text the commit will carry: ' + JSON.stringify(first));
assert.equal(first.has_row, true, 'with this round\'s row in it: ' + JSON.stringify(first));
assert.equal(first.unchanged, true, 'and rounds/NUMBERS.md on disk exactly as the base had it - the assertion that fails on 13353 as landed');

const second = out.second;
assert.ok(!second.error, 'the second writer can be asked the same way: ' + (second.error || ''));
assert.equal(second.is_text, true, 'it returns text too: ' + JSON.stringify(second));
assert.equal(second.unchanged, true, 'and leaves the file alone: ' + JSON.stringify(second));

const blobs = out.blobs;
assert.ok(!blobs.error, 'the commit blobs can be built: ' + (blobs.error || ''));
assert.equal(blobs.from_text, true, 'the ledger blob is the text, not the tree\'s copy: ' + JSON.stringify(blobs));
assert.equal(blobs.other_from_tree, true, 'every other file is still read from the tree: ' + JSON.stringify(blobs));
assert.equal(blobs.unchanged, true, 'and building them does not touch the tree: ' + JSON.stringify(blobs));

const writes = out.writes;
assert.ok(!writes.error, 'the write path still works: ' + (writes.error || ''));
assert.equal(writes.first, true, 'the first writer still writes when asked: ' + JSON.stringify(writes));
assert.equal(writes.second, true, 'and so does the second: ' + JSON.stringify(writes));

// E. the landing asks the first writer for text. A third writer, or a call that still writes, would pass every assertion
// above and still leave the tree dirty, which is exactly what happened on 13353.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const call = source.indexOf('record_in_ledger(root, _number, _lane, _title, write=False)');
assert.ok(call > 0, 'the landing asks the first writer for the text rather than a write: ' + call);
// Round 13549 (w4): a second call site was added deliberately - it writes the row after every reset this call has done and before the
// commit, which is the last moment the tree the commit is built from can carry it. The claim the guard was making is kept: exactly
// one site WRITES (the other asks for the text with write=False), and it writes before the commit step.
const writers = [...source.matchAll(/record_in_ledger\(root, _number[^)]*\)/g)].filter((m) => !/write=False/.test(m[0]));
assert.equal(writers.length, 1, 'and exactly one call site writes the row: ' + JSON.stringify(writers.map((m) => m[0])));
const atWrite = writers[0].index;
const atCommitStep = source.indexOf('# 2. The commit, the PR and the merge');
assert.ok(atCommitStep > 0 && atWrite > 0 && atWrite < atCommitStep,
  'and it writes before the commit step, so the row is in the tree the commit is built from: ' + JSON.stringify([atWrite, atCommitStep]));

console.log('PASS both ledger writers leave the worktree alone, the commit carries the row, and the landing asks for the text');
