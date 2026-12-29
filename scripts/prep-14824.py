#!/usr/bin/env python3
"""Round 14824 (w22) prep: the ledger is refreshed at merge time, once."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14824'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-merge-refreshes-the-ledger-once.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/ledgermerge'

NOTE_TEXT = """
## The merge refreshes the ledger once

Round 14824 (w22), from main. 14810 derives the ledger text again just before the commit, which closed the gate, the sample and
the round's own test. One window is left: the commit to the merge - the pull request, the Pages check, the 405 retries. A row that
lands in those thirty to sixty seconds is in neither copy, and the merge deletes it. That is the window that took 14798's row.

Immediately before the first merge ask the text is derived once more, and when it changed the branch head is rebuilt with the fresh
record - the same shape as the version blob, a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
The refresh runs once and never again: a merge refused after a refresh is refused for main's own reasons, and a second rebuild on a
fleet that lands every ninety seconds is a loop. A refresh that would drop a row is refused before anything is rebuilt, so the
record is never refreshed into a loss.

That closes the last ledger window. The record is now derived from the newest main at three points - before the gate, before the
commit and before the merge - and each derivation refuses to drop a row.
"""


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(LAND_PY, encoding='utf-8').read()

BLOB = '''def refresh_ledger_blob(tok, branch, message, text):
    """Rebuild a landed branch's head with `text` as rounds/NUMBERS.md, and return the new commit sha.

    Round 14824 (w22), from main: the ledger text is derived before the commit, and a row that lands between the commit and the
    merge is in neither copy - the last thirty to sixty seconds of a landing, the only window left after 14810. The branch head is
    rebuilt the way the version blob is: a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
    The worktree is untouched; this is the commit the merge will carry.
    """
    ref = api('GET', '/repos/%s/git/ref/heads/%s' % (REPO, branch), tok=tok)
    head = ref['object']['sha']
    commit = api('GET', '/repos/%s/git/commits/%s' % (REPO, head), tok=tok)
    blob = api('POST', '/repos/%s/git/blobs' % REPO, {'content': text, 'encoding': 'utf-8'}, tok=tok)
    tree = api('POST', '/repos/%s/git/trees' % REPO,
               {'base_tree': commit['tree']['sha'],
                'tree': [{'path': LEDGER, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']}]}, tok=tok)
    made = api('POST', '/repos/%s/git/commits' % REPO,
               {'message': message, 'tree': tree['sha'], 'parents': [head]}, tok=tok)
    api('PATCH', '/repos/%s/git/refs/heads/%s' % (REPO, branch), {'sha': made['sha'], 'force': True}, tok=tok)
    return made['sha']


def merge_with_ledger_refresh(merge_once, pull, pr_title, refresh, sleep=None, pauses=(3, 8)):
    """Refresh the record once, then ask for the merge - and never refresh again.

    Round 14824 (w22), from main: the refresh is called exactly once, immediately before the first ask. A merge that is refused
    after a refresh is refused for main's own reasons, and refreshing again on every refusal would loop on a fleet that lands every
    ninety seconds. A refresh that raises is reported and the merge goes ahead with the text derived before the commit: the
    post-merge audit names the row rather than the landing dying at the last step.
    """
    if refresh is not None:
        try:
            refresh()
        except Exception as e:
            print('land: the ledger could not be refreshed at merge time (%s), so this merge carries the text derived before '
                  'the commit' % e)
    return merge_with_405_backoff(merge_once, pull, pr_title, sleep=sleep, pauses=pauses)


def refresh_version_blob(args, root, versioned):'''.replace('14824', N)

anchor_blob = 'def refresh_version_blob(args, root, versioned):'
if live.count(anchor_blob) != 1:
    print('prep: the refresh_version_blob anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_blob, BLOB, 1)

anchor_once = """    def merge_once(pull, pr_title):
        return api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number']),
                   {'merge_method': 'merge', 'commit_title': 'Merge pull request: ' + pr_title}, tok=tok)"""
add_once = anchor_once + """

    _LEDGER_REFRESHED = {'done': False}

    def refresh_ledger_at_merge():
        \"\"\"Derive the ledger text once more, just before the merge, and rebuild the branch head with it.

        Round 14824 (w22), from main and 14798's row: the text derived before the commit is a snapshot of main from before the
        pull request and the merge retries, so a row that lands in those seconds is in neither copy and the merge deletes it. This
        runs once - the flag is set before the work, so a refused merge cannot refresh a second time - and a refresh that would
        drop a row stops the landing instead of rebuilding.
        \"\"\"
        if _LEDGER_REFRESHED['done'] or not _number:
            return False
        _LEDGER_REFRESHED['done'] = True
        current = globals().get('_LEDGER_TEXT')
        if not current:
            return False
        _now, _changed, _lost = refresh_ledger_text(
            root, _number, _lane, _title,
            _declared_deletions | declared_row_deletions(args.patch, root), _declared_replacements, current)
        if _lost:
            stop(6, 'the ledger text derived again at merge time would drop the row(s) %s that the committed text carries, so '
                    'nothing was merged: the record is never refreshed into a loss.' % ', '.join(_lost))
        if not _changed:
            return False
        _made = refresh_ledger_blob(tok, args.branch, open(args.message_file, encoding='utf8').read().strip(), _now)
        globals()['_LEDGER_TEXT'] = _now
        print('land: the ledger text is derived again at merge time, and the branch head is rebuilt with it as %s, so the merge '
              'carries the row(s) that landed between the commit and now' % _made[:8], flush=True)
        return True""".replace('14824', N)
if live.count(anchor_once) != 1:
    print('prep: the merge_once anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_once, add_once, 1)

for old, new in (("merge = merge_with_405_backoff(merge_once, pr, title)",
                  "merge = merge_with_ledger_refresh(merge_once, pr, title, refresh_ledger_at_merge)"),):
    if live.count(old) != 2:
        print('prep: expected 2 merge call sites, found %d' % live.count(old), file=sys.stderr)
        sys.exit(1)
    live = live.replace(old, new)

write(LAND_PY, live)
print('prep: the merge refreshes the ledger once')

guard = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14824', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT.replace('14824', N))

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [LAND_PY, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
