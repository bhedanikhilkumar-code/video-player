#!/usr/bin/env python3
"""Round 13329 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The merged tip is re-tested only when the merge gave it a different tree from the one the round's tests passed on: a merge
commit's tree is the tree it merges, so two 66 s guard files were costing 198 s against a lock that goes stale in 90. The
skip prints both hashes; a merge that really changed the tree still runs them.

This round is itself tooling: it changes scripts/land.py and adds a guard, so it declares no package.json and cuts no tag.
The prep fetches origin/main, resets hard to it and prints the base it applied to, so a base that moved while the gate ran is
not a conflict.
"""
import base64, glob as _g, io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)
_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier round left behind: %s' % os.path.basename(_f))

MARK = 'Round 13329 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the tree comparison is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13329/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the merged tip is re-tested only when the merge changed the tree')

NEW_FILES = {}
NEW_FILES['tests/round13329-the-merged-tip-is-re-tested-only-when-its-tree-changed.test.cjs'] = 'Ly8gUm91bmQgMTMzMjkgKHcxMik6IGEgZmluaXNoIHdob3NlIG1lcmdlIHdhcyByZWZ1c2VkIGJlY2F1c2UgbWFpbiBtb3ZlZCByZS1hcHBsaWVkIHRoZSByb3VuZCwgcmFuIHRoZSByb3VuZCdzIHRlc3RzIG9uCi8vIHRoZSByZS1hcHBsaWVkIHRyZWUsIGFuZCB0aGVuIHJhbiB0aGVtIGEgdGhpcmQgdGltZSBvbiB0aGUgbWVyZ2VkIHRpcC4gVGhvc2UgYXJlIHRoZSBzYW1lIGJ5dGVzIHVubGVzcyB0aGUgbWVyZ2UgaXRzZWxmCi8vIGNoYW5nZWQgYSBmaWxlIC0gYSBtZXJnZSBjb21taXQncyB0cmVlIGlzIHRoZSB0cmVlIGl0IG1lcmdlcyAtIHNvIHc2J3MgdHdvIDY2IHMgZ3VhcmRzIGNvc3QgMTk4IHMgYWdhaW5zdCBhIGxvY2sgdGhhdCBnb2VzCi8vIHN0YWxlIGluIDkwIHMuIFRoZSBjb21wYXJpc29uIHJlcGxhY2VzIHRoZSB0aGlyZCBydW4sIGFuZCBib3RoIGhhc2hlcyBhcmUgcHJpbnRlZCBzbyBhIHJlYWRlciBzZWVzIHdoeSBpdCBza2lwcGVkLgovLwovLyBCb3RoIGRpcmVjdGlvbnMgYXJlIHJlYWwgbWVyZ2VzIGluIGEgcmVhbCByZXBvc2l0b3J5OiBhIHBsYWluIC0tbm8tZmYgbWVyZ2UgZ2l2ZXMgdGhlIG1lcmdlZCB0aXAgdGhlIHRlc3RlZCB0cmVlLCBhbmQgYQovLyBtZXJnZSB0aGF0IGFkZHMgYSBmaWxlIGdpdmVzIGl0IGEgZGlmZmVyZW50IG9uZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IExBTkQgPSBwcm9jZXNzLmVudi5WUF9MQU5EX1BZIHx8IHBhdGguam9pbihyb290LCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7CgpmdW5jdGlvbiByZXBvKCkgewogIGNvbnN0IGRpciA9IGZzLm1rZHRlbXBTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3RyZWVjbXAtJykpOwogIGNvbnN0IGdpdCA9ICguLi5hKSA9PiBleGVjRmlsZVN5bmMoJ2dpdCcsIGEsIHsgY3dkOiBkaXIsIGVuY29kaW5nOiAndXRmOCcgfSkudHJpbSgpOwogIGdpdCgnaW5pdCcsICctcScpOwogIGdpdCgnY29uZmlnJywgJ3VzZXIuZW1haWwnLCAnZ3VhcmRAZXhhbXBsZS5pbnZhbGlkJyk7CiAgZ2l0KCdjb25maWcnLCAndXNlci5uYW1lJywgJ2d1YXJkJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAnUkVBRE1FLm1kJyksICdiYXNlXG4nKTsKICBnaXQoJ2FkZCcsICcuJyk7IGdpdCgnY29tbWl0JywgJy1xbScsICd0aGUgYmFzZScpOwogIGdpdCgnYnJhbmNoJywgJy1NJywgJ21haW4nKTsKICBnaXQoJ2NoZWNrb3V0JywgJy1xYicsICdyb3VuZCcpOwogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ3JvdW5kLnR4dCcpLCAndGhlIHJvdW5kXG4nKTsKICBnaXQoJ2FkZCcsICcuJyk7IGdpdCgnY29tbWl0JywgJy1xbScsICd0aGUgcm91bmQnKTsKICBjb25zdCB0ZXN0ZWQgPSBnaXQoJ3Jldi1wYXJzZScsICdIRUFEJyk7CiAgZ2l0KCdjaGVja291dCcsICctcScsICdtYWluJyk7CiAgcmV0dXJuIHsgZGlyLCBnaXQsIHRlc3RlZCB9Owp9CgpmdW5jdGlvbiBkcml2ZShkaXIsIG1lcmdlU2hhLCB0ZXN0ZWRTaGEpIHsKICBjb25zdCBzY3JpcHQgPSBgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oImxhbmQiLCAke0pTT04uc3RyaW5naWZ5KExBTkQpfSkKbSA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobSkKY2FsbGVkID0gW10KbS52ZXJpZnlfbWVyZ2VkID0gbGFtYmRhIHJvb3QsIG1lcmdlX3NoYSwgdGVzdHMsIGVudjogY2FsbGVkLmFwcGVuZChtZXJnZV9zaGEpCm91dCA9IG0udmVyaWZ5X21lcmdlZF9pZl90cmVlX2NoYW5nZWQoJHtKU09OLnN0cmluZ2lmeShkaXIpfSwgJHtKU09OLnN0cmluZ2lmeShtZXJnZVNoYSl9LCAke0pTT04uc3RyaW5naWZ5KHRlc3RlZFNoYSl9LCBbXSwge30pCnByaW50KGpzb24uZHVtcHMoeyJjYWxsZWQiOiBjYWxsZWQsICJyZXR1cm5lZCI6IG91dH0pKQpgOwogIGNvbnN0IGZpbGUgPSBwYXRoLmpvaW4ob3MudG1wZGlyKCksICd0cmVlY21wLScgKyBwcm9jZXNzLnBpZCArICctJyArIE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMTYpLnNsaWNlKDIpICsgJy5weScpOwogIGZzLndyaXRlRmlsZVN5bmMoZmlsZSwgc2NyaXB0KTsKICBjb25zdCBvdXQgPSBleGVjRmlsZVN5bmMoJ3B5dGhvbjMnLCBbZmlsZV0sIHsgY3dkOiByb290LCBlbmNvZGluZzogJ3V0ZjgnIH0pOwogIGNvbnN0IGpzb24gPSBKU09OLnBhcnNlKG91dC50cmltKCkuc3BsaXQoJ1xuJykucG9wKCkpOwogIGpzb24uc3Rkb3V0ID0gb3V0OwogIHJldHVybiBqc29uOwp9CgovLyAxLiBhIHBsYWluIG1lcmdlOiB0aGUgbWVyZ2VkIHRpcCBjYXJyaWVzIHRoZSB0ZXN0ZWQgdHJlZSwgc28gdGhlIHRlc3RzIGRvIG5vdCBydW4gYWdhaW4sIGFuZCB0aGUgbGluZSBwcmludHMgYm90aCBoYXNoZXMKewogIGNvbnN0IHsgZGlyLCBnaXQsIHRlc3RlZCB9ID0gcmVwbygpOwogIGdpdCgnbWVyZ2UnLCAnLS1uby1mZicsICctcScsICctbScsICdtZXJnZSB0aGUgcm91bmQnLCAncm91bmQnKTsKICBjb25zdCBtZXJnZSA9IGdpdCgncmV2LXBhcnNlJywgJ0hFQUQnKTsKICBjb25zdCBvdXQgPSBkcml2ZShkaXIsIG1lcmdlLCB0ZXN0ZWQpOwogIGFzc2VydC5kZWVwRXF1YWwob3V0LmNhbGxlZCwgW10sICd0aGUgdGVzdHMgYXJlIG5vdCBydW4gYWdhaW4gd2hlbiB0aGUgbWVyZ2VkIHRpcCBjYXJyaWVzIHRoZSB0ZXN0ZWQgdHJlZSAoJyArIEpTT04uc3RyaW5naWZ5KG91dC5jYWxsZWQpICsgJyknKTsKICBjb25zdCBtZXJnZWRUcmVlID0gZ2l0KCdyZXYtcGFyc2UnLCAnSEVBRF57dHJlZX0nKS5zbGljZSgwLCAxMik7CiAgYXNzZXJ0Lm1hdGNoKG91dC5zdGRvdXQsIG5ldyBSZWdFeHAobWVyZ2VkVHJlZSArICcgPSAnICsgbWVyZ2VkVHJlZSksICd0aGUgbGluZSBwcmludHMgYm90aCB0cmVlIGhhc2hlcyBhbmQgdGhleSBhcmUgZXF1YWwgKCcgKyBvdXQuc3Rkb3V0LnNsaWNlKC0zMDApICsgJyknKTsKICBhc3NlcnQubWF0Y2gob3V0LnN0ZG91dCwgL3NvIHRoZXkgd2VyZSBub3QgcnVuIGFnYWluIG9uIGl0LywgJ2FuZCBpdCBzYXlzIHdoeSBpdCBza2lwcGVkICgnICsgb3V0LnN0ZG91dC5zbGljZSgtMzAwKSArICcpJyk7Cn0KCi8vIDIuIGEgbWVyZ2UgdGhhdCBhZGRzIGEgZmlsZTogdGhlIG1lcmdlZCB0aXAncyB0cmVlIGlzIG5vdCB0aGUgdGVzdGVkIG9uZSwgc28gdGhlIHRlc3RzIHJ1biBhZ2Fpbgp7CiAgY29uc3QgeyBkaXIsIGdpdCwgdGVzdGVkIH0gPSByZXBvKCk7CiAgZ2l0KCdtZXJnZScsICctLW5vLWZmJywgJy0tbm8tY29tbWl0JywgJy1xJywgJ3JvdW5kJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAncmVzb2x1dGlvbi50eHQnKSwgJ2FkZGVkIGJ5IHRoZSBtZXJnZVxuJyk7CiAgZ2l0KCdhZGQnLCAnLicpOyBnaXQoJ2NvbW1pdCcsICctcW0nLCAnbWVyZ2UgdGhlIHJvdW5kIGFuZCBhZGQgdGhlIHJlc29sdXRpb24nKTsKICBjb25zdCBtZXJnZSA9IGdpdCgncmV2LXBhcnNlJywgJ0hFQUQnKTsKICBjb25zdCBvdXQgPSBkcml2ZShkaXIsIG1lcmdlLCB0ZXN0ZWQpOwogIGFzc2VydC5kZWVwRXF1YWwob3V0LmNhbGxlZCwgW21lcmdlXSwgJ3RoZSB0ZXN0cyBydW4gYWdhaW4gd2hlbiB0aGUgbWVyZ2UgY2hhbmdlZCB0aGUgdHJlZSAoJyArIEpTT04uc3RyaW5naWZ5KG91dC5jYWxsZWQpICsgJyknKTsKICBhc3NlcnQubWF0Y2gob3V0LnN0ZG91dCwgL3NvIHRoZSByb3VuZCdzIHRlc3RzIHJ1biBhZ2FpbiBvbiB0aGUgbWVyZ2UvLCAnYW5kIGl0IHNheXMgc28gKCcgKyBvdXQuc3Rkb3V0LnNsaWNlKC0zMDApICsgJyknKTsKICBhc3NlcnQubm90RXF1YWwoZ2l0KCdyZXYtcGFyc2UnLCAnSEVBRF57dHJlZX0nKSwgZ2l0KCdyZXYtcGFyc2UnLCB0ZXN0ZWQgKyAnXnt0cmVlfScpLCAndGhlIHR3byB0cmVlcyByZWFsbHkgYXJlIGRpZmZlcmVudCcpOwp9Cgpjb25zb2xlLmxvZygnUEFTUyB0aGUgbWVyZ2VkIHRpcCBpcyByZS10ZXN0ZWQgb25seSB3aGVuIGl0cyB0cmVlIGRpZmZlcnMgZnJvbSB0aGUgb25lIHRoZSB0ZXN0cyBwYXNzZWQgb24sIGFuZCB0aGUgc2tpcCBwcmludHMgYm90aCBoYXNoZXMnKTsK'

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13329 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
# round declares no version and cuts no tag - a version per tooling round is how the numbers stop meaning anything.
TOOLING = True


def _derive_version():
    _base_pj = sh('git', 'show', '%s:package.json' % base).stdout
    try:
        base_version = json.loads(_base_pj).get('version')
    except ValueError:
        base_version = None
    if not base_version:
        raise SystemExit('prep: the base carries no package.json version to derive from')


    def _parts(v):
        m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', (v or '').strip())
        if not m:
            raise SystemExit('prep: the base version %r is not major.minor.patch, so the next one cannot be derived' % v)
        return tuple(int(x) for x in m.groups())


    _major, _minor, _patch = _parts(base_version)
    if _patch != 0:
        print('prep: the base carries %s, a patch step the rule does not make; this landing reads it as %d.%d.0'
              % (base_version, _major, _minor))
    if _minor == 9:
        CLAIMED_VERSION = '%d.0.0' % (_major + 1)
    else:
        CLAIMED_VERSION = '%d.%d.0' % (_major, _minor + 1)
    print('prep: the base carries %s, so this landing derives %s' % (base_version, CLAIMED_VERSION))
    pj = os.path.join(root, 'package.json')
    if os.path.exists(pj):
        d = json.load(io.open(pj, encoding='utf-8'))
        if d.get('version') != CLAIMED_VERSION:
            d['version'] = CLAIMED_VERSION
            io.open(pj, 'w', encoding='utf-8', newline='\n').write(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
            print('prep: package.json version set to %s' % CLAIMED_VERSION)
    _now = json.load(io.open(pj, encoding='utf-8')).get('version') if os.path.exists(pj) else None
    if _now != CLAIMED_VERSION:
        raise SystemExit('prep: package.json says %s and this landing derived %s, so the commit and the tag would disagree'
                         % (_now, CLAIMED_VERSION))


if TOOLING:
    print('prep: this round is tooling (land.py and its guards), so it declares no version and cuts no tag')
else:
    _derive_version()

SECTION = """
## The merged tip is re-tested only when the merge changed the tree (2026-12-22)

w6 landed a round whose guards take 66 seconds each and the finish asked for them three times: on the prepared tree, again on
the re-applied tree after main moved under the merge, and a third time on the merged tip. That is 198 seconds of tests
against a landing lock that goes stale in 90, which is not slowness - it is an arithmetic refusal waiting to happen, and it
cost w6 two calls on one landing.

The third run was nearly pure waste. A merge commit's tree is the tree it merges; only a conflict resolution or an automatic
edit gives it another one. So when the merge carries the same tree the tests just passed on, the tests are not run again, and
the line prints both hashes - the merged tip's tree and the tested tree - so a reader sees why it skipped rather than trusting
it. When the trees differ the tests run, because then the merge really did change what was tested.

The middle run stays. A re-apply changes the base, and round 8566 exists because a test that passed on the old tree is
evidence about a tree that no longer exists. What this round removes is the run that proves the same bytes twice, not the one
that proves the bytes after they moved.

The guard builds both cases as real merges in a real repository: a plain `--no-ff` merge gives the merged tip the tested
tree and the tests do not run, and a merge that adds a file gives it a different tree and they do. Both hashes are asserted in
the skip line."""

note_path = os.path.join(root, 'docs/lane-notes/launching.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: launching.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/launching.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[launching\.md\]\(lane-notes/launching\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the launching.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for launching.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = ['scripts/land.py',
         'tests/round13329-the-merged-tip-is-re-tested-only-when-its-tree-changed.test.cjs',
         'scripts/patch-13329.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13329.py', 'scripts/land-13329.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13329.py', base,
        *[f for f in files if f != 'scripts/patch-13329.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13329.py')
