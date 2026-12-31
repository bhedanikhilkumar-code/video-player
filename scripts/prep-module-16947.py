#!/usr/bin/env python3
"""Round 16947 (w2): the in-lock re-apply frees a read-only tree before it resets onto the new tip."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16947'
LAND = 'scripts/land.py'
TEST = 'tests/round16947-the-re-apply-frees-a-read-only-tree.test.cjs'
PREP = 'scripts/prep-module-16947.py'
TEST_SRC = '/tmp/guard16947.cjs'
ANCHOR = """    moved = subprocess.run(['git', 'reset', '--hard', '-q', tip], cwd=root, capture_output=True, text=True)
    if moved.returncode != 0:
        stop(5, 'the base moved to"""
NEW = """    moved = subprocess.run(['git', 'reset', '--hard', '-q', tip], cwd=root, capture_output=True, text=True)
    if moved.returncode != 0:
        # Round %s (w2): a prep's last step leaves part of the tree read-only (`chmod a-w tests/fixtures`, so the commit
        # cannot leave a .pyc behind), and git cannot unlink a read-only file - so every landing whose base moved under it
        # aborted here with "unable to unlink old 'tests/fixtures/...': Permission denied" and nothing committed. Three
        # aborts in two lanes came from this. Free the paths git names, then retry the reset once; the prep that runs after
        # this puts the read-only bits back itself.
        freed = free_read_only_paths(root, (moved.stderr or '') + (moved.stdout or ''))
        if freed:
            moved = subprocess.run(['git', 'reset', '--hard', '-q', tip], cwd=root, capture_output=True, text=True)
    if moved.returncode != 0:
        stop(5, 'the base moved to""" % N
HELPER = '''def free_read_only_paths(root, text):
    """Make the paths git could not write writable, so one reset can be retried. Round %s (w2).

    git names them in its own words - "error: unable to unlink old 'tests/fixtures/x': Permission denied" or "error: unable
    to create file 'tests/fixtures/y': Permission denied" - and only those paths are freed, so a tree a prep deliberately
    left read-only stays that way everywhere else. Returns True when it freed something, which is what makes the retry worth
    trying: a reset that failed for another reason must not be run twice for nothing.
    """
    names = re.findall(r"unable to (?:unlink old|create file|remove|open) '([^']+)'", text or '')
    freed = False
    for name in names:
        path = os.path.join(root, name)
        for target in (path, os.path.dirname(path)):
            try:
                mode = os.stat(target).st_mode
                os.chmod(target, mode | 0o200)
                freed = True
            except OSError:
                pass
    return freed


''' % N
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
s = run(['git', 'show', base + ':' + LAND])
if 'Round %s (w2)' % N in s:
    print('prep: the tool already carries the change')
else:
    if s.count(ANCHOR) != 1:
        raise SystemExit('prep: the move anchor matches %d times' % s.count(ANCHOR))
    s = s.replace(ANCHOR, NEW, 1)
    marker = 'def move_tree_onto(root, tip, said):'
    if s.count(marker) != 1:
        raise SystemExit('prep: move_tree_onto appears %d times' % s.count(marker))
    s = s.replace(marker, HELPER + marker, 1)
    with io.open(os.path.join(ROOT, LAND), 'w', encoding='utf-8', newline=chr(10)) as fh:
        fh.write(s)
    print('prep: the re-apply frees the paths git names and retries once')
with io.open(os.path.join(ROOT, TEST), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(TEST_SRC, encoding='utf-8').read())
print('prep: the read-only move test is in the tree')
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = [LAND, TEST, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)
