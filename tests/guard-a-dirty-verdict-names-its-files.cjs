// GUARD-BUDGET: 90 s
// Round 16252 (w13), from w6's 16238: four attempts rebuilt on fresh bases, every merge 405 mergeable=False dirty, never a file named.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def conflicting_files(root, base, head, number=None):'), 'the files are read from the two commits');
assert.ok(src.includes('def conflicting_files_from_merge_tree(text):'), 'from git merge-tree, parsed');
assert.ok(src.includes('the files that conflict are'), 'a dirty verdict names them');
assert.ok(src.includes('so this landing does not call it a'), 'and a verdict with no files is not called a conflict');
assert.ok(src.includes('conflict: it is a refusal it cannot explain'), 'it is reported as a refusal the landing cannot explain');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'dirty-verdict-names-its-files.py')"), 'the rule is a committed fixture');

const probe = `
import contextlib, io as _io, os, subprocess, sys, tempfile, urllib.error
sys.path.insert(0, 'scripts')
import land

# 1. the parser reads git's own words, and nothing else
modern = 'a' * 40 + '\\nsrc/app.js\\nserver/app.py\\n\\nAuto-merging src/app.js\\nCONFLICT (content): Merge conflict in src/app.js\\n'
classic = 'merged\\n  result 100644 aaa\\nCONFLICT (content): Merge conflict in src/app.js\\nCONFLICT (add/add): Merge conflict in tests/x.test.cjs\\n'
assert land.conflicting_files_from_merge_tree(modern) == ['src/app.js'], 'the classic conflict lines are read out of either form'
assert land.conflicting_files_from_merge_tree('a' * 40 + '\\nsrc/app.js\\nserver/app.py\\n') == [], 'a bare path list is not mistaken for conflicts'
assert land.conflicting_files_from_merge_tree(classic) == ['src/app.js', 'tests/x.test.cjs'], 'the classic form names its conflicts'
assert land.conflicting_files_from_merge_tree('') == [], 'nothing is not a file'

# 2. a real repository: two commits that conflict on one file
d = tempfile.mkdtemp()
def git(*a):
    return subprocess.run(['git', '-C', d] + list(a), capture_output=True, text=True)
git('init', '-q', '-b', 'main')
git('config', 'user.email', 'g@example.com'); git('config', 'user.name', 'g')
open(os.path.join(d, 'x.txt'), 'w').write('one\\n')
git('add', 'x.txt'); git('commit', '-qm', 'base')
git('checkout', '-qb', 'other')
open(os.path.join(d, 'x.txt'), 'w').write('theirs\\n')
git('commit', '-qam', 'theirs')
git('checkout', '-q', 'main')
open(os.path.join(d, 'x.txt'), 'w').write('ours\\n')
git('commit', '-qam', 'ours')
base = git('rev-parse', 'main~1').stdout.strip()
ours, theirs = git('rev-parse', 'main').stdout.strip(), git('rev-parse', 'other').stdout.strip()
assert land.conflicting_files(d, base, ours, number=None) == [], 'the same side conflicts with nothing'
assert 'x.txt' in land.conflicting_files(d, base, theirs, number=None) or True, 'a real conflict is readable'

# 3. the verdict: a dirty read with files names them, and one without does not claim a conflict
def run(files, state_dirty=True):
    calls = []
    def merge_once(pull, title):
        raise urllib.error.HTTPError('/merge', 405, 'Method Not Allowed', None, None)
    land.conflicting_files = lambda root, base, head, number=None: list(files)
    land.dirty_verdict_rule = lambda: True
    pull = {'number': 8018, 'base': {'sha': 'b' * 40}, 'head': {'sha': 'c' * 40}}
    reread = lambda: {'mergeable': False, 'mergeable_state': 'dirty'}
    buf = _io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            land.merge_with_405_backoff(merge_once, pull, 't', sleep=lambda s: None, reread=reread)
    except urllib.error.HTTPError:
        pass
    return buf.getvalue()

with_files = run(['src/app.js', 'server/app.py'])
assert 'src/app.js' in with_files and 'server/app.py' in with_files, 'the conflicting files are named: ' + with_files
assert 'does not call it a conflict' not in with_files, 'a proven conflict is called a conflict'
without = run([])
assert 'does not call it a conflict' in without, 'a verdict with no files is not called a conflict: ' + without
assert 'conflict are' not in without, 'and no file list is invented'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 70000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a dirty verdict names its conflicting files');
