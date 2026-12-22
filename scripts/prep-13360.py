#!/usr/bin/env python3
"""Round 13360 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The lock is held for the merge, not for the gate: under VP_FAST_MERGE=1 the prep, the tests and the gate run outside the
lock, the lock is taken for the merge alone, and the base the gate proved is compared with the live tip before anything is
committed. A self-held lock is a no-op rather than a wait, and the wait rides on the MERGED line in seconds.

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

MARK = 'Round 13360 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the fast merge is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13360/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the lock is held for the merge alone, and the base the gate proved is compared with the live tip')

NEW_FILES = {}
NEW_FILES['tests/round13360-the-lock-is-held-for-the-merge-alone.test.cjs'] = 'Ly8gUm91bmQgMTMzNjAgKHcxMik6IHRoZSBsYW5kaW5nIGxvY2sgd2FzIHRha2VuIGJlZm9yZSB0aGUgcHJlcCBhbmQgaGVsZCB0aHJvdWdoIHRoZSBwcmVwLCB0aGUgcm91bmQncyB0ZXN0cyBhbmQgdGhlIGdhdGUsCi8vIHNvIGEgbGFuZGluZyBoZWxkIGl0IGZvciA5NS0xMjAgcyBhbmQgdGhlIG5leHQgbGFuZSB3YWl0ZWQgdGhhdCBsb25nIG9yIGRpZWQgd2FpdGluZy4gVGhlIGZhc3QgcGF0aCB0YWtlcyBpdCBmb3IgdGhlIG1lcmdlCi8vIGFsb25lOiB0aGUgZ2F0ZSBydW5zIG91dHNpZGUgaXQsIGFuZCBvbmNlIHRoZSBsb2NrIGlzIG91cnMgdGhlIGJhc2UgdGhlIGdhdGUgcHJvdmVkIGlzIGNvbXBhcmVkIHdpdGggdGhlIGxpdmUgdGlwIC0gYQovLyBzdHJpbmcgY29tcGFyaXNvbiAtIGJlZm9yZSBhbnl0aGluZyBpcyBjb21taXR0ZWQuCi8vCi8vIFRoZSBkZWNpc2lvbiBpcyBvbmUgZnVuY3Rpb24gc28gdGhpcyBndWFyZCBjYW4gZHJpdmUgZXZlcnkgYnJhbmNoIG9mIGl0OiBtZXJnZSBvbiBhIG1hdGNoLCBhbmQgdGhlIHR3byBkaWZmZXJlbnQKLy8gc3RhbGVuZXNzZXMgbmFtZWQgYXBhcnQsIGJlY2F1c2UgdzEzIHNwZW50IGEgd2luZG93IGNoYXNpbmcgYSBmZXRjaCB0aGF0IHdhcyBuZXZlciBzdGFsZS4gVGhlIGZhbGxiYWNrIG1hdHRlcnMgbW9zdDogd2hlbgovLyB0aGUgY29tcGFyaXNvbiBjYW5ub3QgYmUgbWFkZSwgdGhlIGZhc3QgcGF0aCBnb2VzIGJhY2sgdG8gdGhlIHNsb3cgb25lIHJhdGhlciB0aGFuIGd1ZXNzaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBleGVjRmlsZVN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgTEFORCA9IHByb2Nlc3MuZW52LlZQX0xBTkRfUFkgfHwgcGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmZ1bmN0aW9uIGRyaXZlKGJvZHkpIHsKICBjb25zdCBzY3JpcHQgPSBgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oImxhbmQiLCAke0pTT04uc3RyaW5naWZ5KExBTkQpfSkKbSA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobSkKJHtib2R5fQpgOwogIGNvbnN0IGZpbGUgPSBwYXRoLmpvaW4ob3MudG1wZGlyKCksICdmYXN0bWVyZ2UtJyArIHByb2Nlc3MucGlkICsgJy0nICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygxNikuc2xpY2UoMikgKyAnLnB5Jyk7CiAgZnMud3JpdGVGaWxlU3luYyhmaWxlLCBzY3JpcHQpOwogIGNvbnN0IG91dCA9IGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFtmaWxlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcgfSk7CiAgcmV0dXJuIEpTT04ucGFyc2Uob3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7Cn0KCmNvbnN0IEEgPSAnYScucmVwZWF0KDQwKSwgQiA9ICdiJy5yZXBlYXQoNDApLCBDID0gJ2MnLnJlcGVhdCg0MCk7CgovLyAxLiB0aGUgZm91ciB2ZXJkaWN0cywgZnJvbSB0aHJlZSBzaGFzIGFuZCBub3RoaW5nIGVsc2UKY29uc3QgdmVyZGljdHMgPSBkcml2ZShgCnByaW50KGpzb24uZHVtcHMoewogICJtYXRjaCI6IG0uZmFzdF9tZXJnZV92ZXJkaWN0KCIke0F9IiwgIiR7QX0iLCAiJHtBfSIpLAogICJkdXJpbmciOiBtLmZhc3RfbWVyZ2VfdmVyZGljdCgiJHtBfSIsICIke0J9IiwgIiR7QX0iKSwKICAiYXRfcHJlcCI6IG0uZmFzdF9tZXJnZV92ZXJkaWN0KCIke0F9IiwgIiR7Qn0iLCAiJHtDfSIpLAogICJub19iYXNlIjogbS5mYXN0X21lcmdlX3ZlcmRpY3QoTm9uZSwgIiR7Qn0iLCAiJHtBfSIpLAogICJub190aXAiOiBtLmZhc3RfbWVyZ2VfdmVyZGljdCgiJHtBfSIsIE5vbmUsICIke0F9IiksCn0pKQpgKTsKYXNzZXJ0LmVxdWFsKHZlcmRpY3RzLm1hdGNoLCAnbWVyZ2UnLCAnYSBiYXNlIHRoYXQgaXMgc3RpbGwgdGhlIGxpdmUgdGlwIG1lcmdlcyAoJyArIEpTT04uc3RyaW5naWZ5KHZlcmRpY3RzKSArICcpJyk7CmFzc2VydC5lcXVhbCh2ZXJkaWN0cy5kdXJpbmcsICdiZWhpbmQtZHVyaW5nLWdhdGUnLCAnYSBiYXNlIHRoYXQgd2FzIHRoZSB0aXAgYXQgcHJlcCBhbmQgaXMgbm90IG5vdyB3ZW50IGJlaGluZCBkdXJpbmcgdGhlIGdhdGUgKCcgKyBKU09OLnN0cmluZ2lmeSh2ZXJkaWN0cykgKyAnKScpOwphc3NlcnQuZXF1YWwodmVyZGljdHMuYXRfcHJlcCwgJ2JlaGluZC1hdC1wcmVwJywgJ2EgYmFzZSB0aGF0IHdhcyBhbHJlYWR5IGJlaGluZCBhdCBwcmVwIGlzIHRoZSBwcmVwIGJlaW5nIHN0YWxlICgnICsgSlNPTi5zdHJpbmdpZnkodmVyZGljdHMpICsgJyknKTsKYXNzZXJ0LmVxdWFsKHZlcmRpY3RzLm5vX2Jhc2UsICdjYW5ub3QtY29tcGFyZScsICdhIHJlcG9ydCB3aXRoIG5vIGJhc2UgY2Fubm90IGJlIGNvbXBhcmVkICgnICsgSlNPTi5zdHJpbmdpZnkodmVyZGljdHMpICsgJyknKTsKYXNzZXJ0LmVxdWFsKHZlcmRpY3RzLm5vX3RpcCwgJ2Nhbm5vdC1jb21wYXJlJywgJ2FuIHVucmVhZGFibGUgdGlwIGNhbm5vdCBiZSBjb21wYXJlZCAoJyArIEpTT04uc3RyaW5naWZ5KHZlcmRpY3RzKSArICcpJyk7CgovLyAyLiBhIGxvY2sgdGhhdCBhbHJlYWR5IG5hbWVzIHRoaXMgYnJhbmNoIGlzIGhlbGQsIG5vdCB3YWl0ZWQgZm9yIC0gdGhlIGRlYWRsb2NrIHcxMyBoaXQgb24gaXRzIHJldHJ5CmNvbnN0IGhlbGQgPSBkcml2ZShgCm0ubG9ja19oZWxkX2J5X21lID0gbGFtYmRhIHJvb3QsIGxhbmUsIHRvazogVHJ1ZQpkZWYgYm9vbSgqYSwgKiprKToKICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKCJhY3F1aXJlX2xvY2sgd2FzIGNhbGxlZCBmb3IgYSBsb2NrIHRoaXMgY2FsbCBhbHJlYWR5IGhvbGRzIikKbS5hY3F1aXJlX2xvY2sgPSBib29tCnByaW50KGpzb24uZHVtcHMoeyJyZXR1cm5lZCI6IG0udGFrZV9sb2NrKCJ0b2siLCAidzEyL3JvdW5kLTEiLCByb290PSIuIil9KSkKYCk7CmFzc2VydC5lcXVhbChoZWxkLnJldHVybmVkLCAnaGVsZCBieSB0aGlzIGNhbGwnLCAnYSBzZWxmLWhlbGQgbG9jayBpcyBhIG5vLW9wICgnICsgSlNPTi5zdHJpbmdpZnkoaGVsZCkgKyAnKScpOwoKLy8gMy4gYSBmcmVlIGxvY2sgaXMgdGFrZW4sIGFuZCB0aGUgd2FpdCBpcyByZWNvcmRlZCBzbyB0aGUgbWVyZ2UgbGluZSBjYW4gY2FycnkgaXQKY29uc3QgdG9vayA9IGRyaXZlKGAKY2FsbHMgPSBbXQptLmxvY2tfaGVsZF9ieV9tZSA9IGxhbWJkYSByb290LCBsYW5lLCB0b2s6IEZhbHNlCm0uYWNxdWlyZV9sb2NrID0gbGFtYmRhIHRvaywgbGFuZSwgcm9vdD0nLicsIHVuaXRzPU5vbmU6IGNhbGxzLmFwcGVuZChsYW5lKSBvciAnc2hhJwpnb3QgPSBtLnRha2VfbG9jaygidG9rIiwgIncxMi9yb3VuZC0xIiwgcm9vdD0iLiIpCnByaW50KGpzb24uZHVtcHMoeyJnb3QiOiBnb3QsICJjYWxscyI6IGNhbGxzLCAid2FpdCI6IG0uX0xPQ0tfV0FJVF9TRUNPTkRTID49IDB9KSkKYCk7CmFzc2VydC5lcXVhbCh0b29rLmdvdCwgJ3NoYScsICdhIGZyZWUgbG9jayBpcyB0YWtlbiAoJyArIEpTT04uc3RyaW5naWZ5KHRvb2spICsgJyknKTsKYXNzZXJ0LmRlZXBFcXVhbCh0b29rLmNhbGxzLCBbJ3cxMi9yb3VuZC0xJ10sICdleGFjdGx5IG9uY2UgKCcgKyBKU09OLnN0cmluZ2lmeSh0b29rKSArICcpJyk7CmFzc2VydC5lcXVhbCh0b29rLndhaXQsIHRydWUsICdhbmQgdGhlIHdhaXQgaXMgcmVjb3JkZWQgZm9yIHRoZSBtZXJnZSBsaW5lICgnICsgSlNPTi5zdHJpbmdpZnkodG9vaykgKyAnKScpOwoKLy8gNC4gdGhlIG1lcmdlIGxpbmUgY2FycmllcyB0aGUgd2FpdCB3aGVuIHRoZXJlIHdhcyBvbmUsIGFuZCBzdGF5cyBjbGVhbiB3aGVuIHRoZXJlIHdhcyBub3QKY29uc3QgbGluZXMgPSBkcml2ZShgCm0uX0xPQ0tfV0FJVF9TRUNPTkRTID0gMzcuMAp3YWl0ZWQgPSBtLm1lcmdlX2xpbmUoImJhc2UwMDAwIiwgImNvbW1pdDAwIiwgIm1lcmdlMDAwIiwgMTIzNCwgTm9uZSkKbS5fTE9DS19XQUlUX1NFQ09ORFMgPSAwLjAKZnJlZSA9IG0ubWVyZ2VfbGluZSgiYmFzZTAwMDAiLCAiY29tbWl0MDAiLCAibWVyZ2UwMDAiLCAxMjM0LCBOb25lKQpwcmludChqc29uLmR1bXBzKHsid2FpdGVkIjogd2FpdGVkLCAiZnJlZSI6IGZyZWV9KSkKYCk7CmFzc2VydC5tYXRjaChsaW5lcy53YWl0ZWQsIC9sb2NrLXdhaXQ9MzdzLywgJ3RoZSBtZXJnZSBsaW5lIGNhcnJpZXMgdGhlIGxvY2sgd2FpdCAoJyArIGxpbmVzLndhaXRlZCArICcpJyk7CmFzc2VydC5kb2VzTm90TWF0Y2gobGluZXMuZnJlZSwgL2xvY2std2FpdC8sICdhbmQgc2F5cyBub3RoaW5nIHdoZW4gdGhlcmUgd2FzIG5vIHdhaXQgKCcgKyBsaW5lcy5mcmVlICsgJyknKTsKCmNvbnNvbGUubG9nKCdQQVNTIHRoZSBmYXN0IHBhdGggbWVyZ2VzIG9uIGEgbWF0Y2gsIG5hbWVzIHRoZSB0d28gc3RhbGVuZXNzZXMgYXBhcnQsIGZhbGxzIGJhY2sgd2hlbiBpdCBjYW5ub3QgY29tcGFyZSwgYW5kIGEgc2VsZi1oZWxkIGxvY2sgaXMgYSBuby1vcCcpOwo='

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13360 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## The lock is held for the merge, not for the gate (2026-12-22)

The landing lock was taken before the prep and held through the prep, the round's tests and the gate. A landing therefore held
it for 95 to 120 seconds - the number w12 measured across fourteen attempts tonight - and the next lane waited that long or
died waiting inside a call that could not live long enough. At one landing at a time with each hold that long, the lock was
the fleet's ceiling, not the lanes' work.

With `VP_FAST_MERGE=1` the lock is taken for the merge alone. The prep, the tests and the gate run outside it; the lock is
taken; the base the gate proved is compared with the live tip; and on a match the commit and merge happen immediately, with no
re-prep and no second gate. On a mismatch the two ways a base goes behind are named apart, because they are different
problems: "went behind during the gate" when the base was the live tip at prep, and "was behind when the prep ran" when it was
already behind then. w13 spent a window tonight chasing a fetch that was never stale because the old message could not tell
those two apart.

The comparison is three shas and nothing else, in one function so it can be driven. When it cannot be made - a report with no
base, an unreadable tip - the fast path falls back to the slow one rather than guessing, because a merge on an unproved
comparison is the one outcome worse than a slow landing.

Two smaller things ride along. A lock whose ref already names this branch is a lock this call holds, not one it waits for: w13's
retry deadlocked on its own lock and had to kill the process and delete a ref it owned, and the retry path the fast path adds
is exactly where that shows up. And the wait is now one line with the seconds, and the seconds ride on the MERGED line, so a
fleet-wide number can be read off lane logs without a second instrument."""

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
         'tests/round13360-the-lock-is-held-for-the-merge-alone.test.cjs',
         'scripts/patch-13360.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13360.py', 'scripts/land-13360.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13360.py', base,
        *[f for f in files if f != 'scripts/patch-13360.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13360.py')
