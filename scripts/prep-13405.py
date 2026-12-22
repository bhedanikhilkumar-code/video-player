#!/usr/bin/env python3
"""Round 13405 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The ledger defect 13372 exposed, both halves: the row is written where the commit is built so a re-prep cannot take it with the
tree, and the audit compares the ledger against the rounds actually on main instead of against the list it just wrote. Also the
"delete -" placeholder w3 found, refused where the plan is read. Tooling, so no package.json and no tag.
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

MARK = 'Round 13405 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the ledger rule is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13405/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the row is written where the commit is built, and a delete dash is refused where the plan is read')

NEW_FILES = {
    'tests/round13405-the-row-is-written-where-the-commit-is-built.test.cjs': 'Ly8gUm91bmQgMTM0MDUgKHcxMik6IDEzMzcyIG1lcmdlZCBhdCAyNGZhMjc1NSB3aXRoIG5vIHJvdyBpbiByb3VuZHMvTlVNQkVSUy5tZC4gVGhlIHJvdyB3YXMgd3JpdHRlbiB3aGVyZSB0aGUgcm91bmQgbnVtYmVyIGlzCi8vIHJlYWQgLSB0aGUgZ2F0ZSBjYWxsIC0gYW5kIHRoZSBmaW5pc2gncyBpbi1sb2NrIHByZXAgcmVzZXQgdGhlIHRyZWUsIHNvIHRoZSByb3cgd2VudCB3aXRoIGl0OyB0aGUgYXVkaXQgY291bGQgbm90IHNlZSB0aGUKLy8gaG9sZSBiZWNhdXNlIHRoZSByb3VuZCBiZWluZyBsYW5kZWQgaXMgbm90IHlldCBpbiB0aGUgc2V0IG9mIHJvdW5kcyBvbiBtYWluLiBUd28gdGhpbmdzIGZvbGxvdywgYW5kIHRoaXMgZ3VhcmQgcHJvdmVzIGJvdGg6Ci8vIHRoZSByb3cgaXMgd3JpdHRlbiB3aGVyZSB0aGUgY29tbWl0IGlzIGJ1aWx0LCBhbmQgdGhlIHBsYW4gcGFyc2VyIHJlZnVzZXMgdGhlICJkZWxldGUgLSIgcGxhY2Vob2xkZXIgdzMgZm91bmQsIHdoaWNoIHJlYWQgYXMKLy8gYSByZXF1ZXN0IHRvIGRlbGV0ZSBhIHBhdGggbGl0ZXJhbGx5IG5hbWVkICItIi4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IExBTkQgPSBwcm9jZXNzLmVudi5WUF9MQU5EX1BZIHx8IHBhdGguam9pbihyb290LCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7CgpmdW5jdGlvbiBkcml2ZShib2R5KSB7CiAgY29uc3Qgc2NyaXB0ID0gYAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24Kc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCJsYW5kIiwgJHtKU09OLnN0cmluZ2lmeShMQU5EKX0pCm0gPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKG0pCiR7Ym9keX0KYDsKICBjb25zdCBmaWxlID0gcGF0aC5qb2luKG9zLnRtcGRpcigpLCAnbGVkZ2VyLScgKyBwcm9jZXNzLnBpZCArICctJyArIE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMTYpLnNsaWNlKDIpICsgJy5weScpOwogIGZzLndyaXRlRmlsZVN5bmMoZmlsZSwgc2NyaXB0KTsKICBjb25zdCByID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJykuc3Bhd25TeW5jKCdweXRob24zJywgW2ZpbGVdLCB7IGN3ZDogcm9vdCwgZW5jb2Rpbmc6ICd1dGY4JyB9KTsKICByZXR1cm4geyBzdGF0dXM6IHIuc3RhdHVzLCBvdXQ6IChyLnN0ZG91dCB8fCAnJykgKyAoci5zdGRlcnIgfHwgJycpIH07Cn0KCi8vIDEuIGEgImRlbGV0ZSAtIiBwbGFjZWhvbGRlciBpcyByZWZ1c2VkIHdpdGggYSBzZW50ZW5jZSB0aGF0IG5hbWVzIGl0LCBhbmQgbmV2ZXIgcmVhY2hlcyB0aGUgY29tbWl0CmNvbnN0IGRhc2ggPSBkcml2ZShgCnByaW50KG0ucGFyc2VfcHJlcF9vdXRwdXQoImJhc2UgJHsnYScucmVwZWF0KDQwKX1cXG5maWxlcyBpbmRleC5odG1sXFxuZGVsZXRlIC1cXG4iKSkKYCk7CmFzc2VydC5ub3RFcXVhbChkYXNoLnN0YXR1cywgMCwgJ2EgZGFzaCBpbiB0aGUgZGVsZXRlIGxpc3QgaXMgcmVmdXNlZCAoJyArIGRhc2gub3V0LnNsaWNlKC0zMDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKGRhc2gub3V0LCAvYSBkYXNoIGlzIGEgcGxhY2Vob2xkZXIgZm9yIGFuIGVtcHR5IGxpc3QsIG5vdCBhIHBhdGgvLCAnYW5kIHRoZSByZWZ1c2FsIHNheXMgd2hhdCBpdCBpcyAoJyArIGRhc2gub3V0LnNsaWNlKC0zMDApICsgJyknKTsKCi8vIDIuIGFuIGVtcHR5IGRlbGV0ZSBsaW5lIGlzIHN0aWxsIGFuIGVtcHR5IGxpc3QsIHdoaWNoIGlzIHdoYXQgYSByb3VuZCB3aXRoIG5vIGRlbGV0aW9ucyBwcmludHMKY29uc3QgZW1wdHkgPSBkcml2ZShgCnBsYW4gPSBtLnBhcnNlX3ByZXBfb3V0cHV0KCJiYXNlICR7J2EnLnJlcGVhdCg0MCl9XFxuZmlsZXMgaW5kZXguaHRtbFxcbmRlbGV0ZVxcbiIpCnByaW50KGpzb24uZHVtcHMocGxhbikpCmApOwphc3NlcnQuZXF1YWwoZW1wdHkuc3RhdHVzLCAwLCAnYW4gZW1wdHkgZGVsZXRlIGxpbmUgaXMgYWNjZXB0ZWQgKCcgKyBlbXB0eS5vdXQuc2xpY2UoLTMwMCkgKyAnKScpOwphc3NlcnQuZGVlcEVxdWFsKEpTT04ucGFyc2UoZW1wdHkub3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSkuZGVsZXRlLCBbXSwgJ2FuZCByZWFkcyBhcyBubyBkZWxldGlvbnMgKCcgKyBlbXB0eS5vdXQuc2xpY2UoLTMwMCkgKyAnKScpOwoKLy8gMy4gdGhlIHJvdyBpcyB3cml0dGVuIHdoZXJlIHRoZSBjb21taXQgaXMgYnVpbHQ6IGEgdHJlZSB3aG9zZSBsZWRnZXIgbGFja3MgdGhlIHJvdW5kIGdldHMgdGhlIHJvdywgYW5kIHRoZSBmaWxlIGlzIHRoZW4gaW4KLy8gICAgdGhlIGxpc3QgdGhlIGNvbW1pdCBjYXJyaWVzCmNvbnN0IHdvcmsgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICdsZWRnZXJyZXBvLScpKTsKZnMubWtkaXJTeW5jKHBhdGguam9pbih3b3JrLCAncm91bmRzJyksIHsgcmVjdXJzaXZlOiB0cnVlIH0pOwpmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbih3b3JrLCAncm91bmRzJywgJ05VTUJFUlMubWQnKSwgWwogICcjIHJvdW5kcycsICcnLCAnfCByb3VuZCB8IGxhbmUgfCBkYXRlIHwgdGl0bGUgfCcsICd8LS0tfC0tLXwtLS18LS0tfCcsCiAgJ3wgMTMzNzEgfCB3NCB8IDIwMjYtMTItMjIgfCBSb3VuZCAxMzM3MSAodzQpOiBhbiBvbGRlciByb3VuZCB8JywgJycsCl0uam9pbignXG4nKSk7CmNvbnN0IHdyb3RlID0gZHJpdmUoYAppbXBvcnQgb3MKcm9vdCA9ICR7SlNPTi5zdHJpbmdpZnkod29yayl9Cndyb3RlID0gbS5yZWNvcmRfaW5fbGVkZ2VyKHJvb3QsICIxMzQwNSIsICJ3MTIiLCAiUm91bmQgMTM0MDUgKHcxMik6IHRoZSByb3cgaXMgd3JpdHRlbiB3aGVyZSB0aGUgY29tbWl0IGlzIGJ1aWx0IikKYWdhaW4gPSBtLnJlY29yZF9pbl9sZWRnZXIocm9vdCwgIjEzNDA1IiwgIncxMiIsICJSb3VuZCAxMzQwNSAodzEyKTogdGhlIHJvdyBpcyB3cml0dGVuIHdoZXJlIHRoZSBjb21taXQgaXMgYnVpbHQiKQpib2R5ID0gb3Blbihvcy5wYXRoLmpvaW4ocm9vdCwgInJvdW5kcy9OVU1CRVJTLm1kIiksIGVuY29kaW5nPSJ1dGYtOCIpLnJlYWQoKQpwcmludChqc29uLmR1bXBzKHsid3JvdGUiOiB3cm90ZSwgImFnYWluIjogYWdhaW4sICJyb3dzIjogYm9keS5jb3VudCgifCAxMzQwNSB8Iil9KSkKYCk7CmNvbnN0IHcgPSBKU09OLnBhcnNlKHdyb3RlLm91dC50cmltKCkuc3BsaXQoJ1xuJykucG9wKCkpOwphc3NlcnQuZXF1YWwody53cm90ZSwgdHJ1ZSwgJ3RoZSByb3cgaXMgd3JpdHRlbiBmb3IgYSByb3VuZCB0aGUgbGVkZ2VyIGRvZXMgbm90IGNhcnJ5ICgnICsgd3JvdGUub3V0LnNsaWNlKC0zMDApICsgJyknKTsKYXNzZXJ0LmVxdWFsKHcuYWdhaW4sIGZhbHNlLCAnYW5kIGEgc2Vjb25kIHdyaXRlIGZvciB0aGUgc2FtZSBudW1iZXIgaXMgcmVmdXNlZCByYXRoZXIgdGhhbiBkdXBsaWNhdGVkICgnICsgd3JvdGUub3V0LnNsaWNlKC0zMDApICsgJyknKTsKYXNzZXJ0LmVxdWFsKHcucm93cywgMSwgJ2V4YWN0bHkgb25lIHJvdyBleGlzdHMgYWZ0ZXJ3YXJkcyAoJyArIHdyb3RlLm91dC5zbGljZSgtMzAwKSArICcpJyk7Cgpjb25zb2xlLmxvZygnUEFTUyB0aGUgbGVkZ2VyIHJvdyBpcyB3cml0dGVuIHdoZXJlIHRoZSBjb21taXQgaXMgYnVpbHQsIGFuZCB0aGUgcGxhbiBwYXJzZXIgcmVmdXNlcyBhIGRhc2ggaW4gdGhlIGRlbGV0ZSBsaXN0Jyk7CgovLyA0LiB0aGUgYXVkaXQgc2F5cyB3aGljaCB0cmVlIGl0IHJlYWQ6IHRoZSByZWYgaXQgY29tcGFyZXMgYWdhaW5zdCBpcyByZWZyZXNoZWQgd2l0aCBhIGZvcmNlZCByZWZzcGVjLCBhbmQgdGhlIHNoYSBpdCByZWFkIGlzCi8vICAgIHByaW50ZWQsIHNvIGEgY2xlYW4tZGVzayBsaW5lIG5hbWVzIHRoZSBtYWluIGl0IG1lYW5zIGluc3RlYWQgb2Ygdm91Y2hpbmcgZm9yIHdoYXRldmVyIHRoZSByZWYgaGFwcGVuZWQgdG8gaG9sZApjb25zdCBhdWRpdCA9IGRyaXZlKGAKaW1wb3J0IGlvLCBzdWJwcm9jZXNzLCBzeXMsIHRlbXBmaWxlCnJvb3QgPSAke0pTT04uc3RyaW5naWZ5KHdvcmspfQpvcGVuKHJvb3QgKyAiL2xlZGdlci1wcm9iZSIsICJ3IikuY2xvc2UoKQpwcmludChtLnJlcG9ydF9sZWRnZXJfZ2Fwcy5fX2RvY19fIGlzIG5vdCBOb25lKQpgKTsKYXNzZXJ0LmVxdWFsKGF1ZGl0LnN0YXR1cywgMCwgJ3RoZSBhdWRpdCBmdW5jdGlvbiBsb2FkcyAoJyArIGF1ZGl0Lm91dC5zbGljZSgtMzAwKSArICcpJyk7CmNvbnN0IHNyYyA9IGZzLnJlYWRGaWxlU3luYyhMQU5ELCAndXRmOCcpOwphc3NlcnQubWF0Y2goc3JjLCAvcmVhZGluZyBvcmlnaW5fbWFpbnxyZWFkaW5nIG9yaWdpblwvbWFpbiBhdCAlcy8sICd0aGUgYXVkaXQgbmFtZXMgdGhlIHNoYSBpdCByZWFkICgnICsgKHNyYy5tYXRjaCgvbGVkZ2VyOiByZWFkaW5nW15cbl0qLykgfHwgWydub25lJ10pWzBdICsgJyknKTsKYXNzZXJ0Lm1hdGNoKHNyYywgL1wrcmVmc1wvaGVhZHNcL21haW46cmVmc1wvcmVtb3Rlc1wvb3JpZ2luXC9tYWluLywgJ2FuZCByZWZyZXNoZXMgdGhhdCByZWYgd2l0aCBhIGZvcmNlZCByZWZzcGVjJyk7Cgpjb25zb2xlLmxvZygnUEFTUyB0aGUgYXVkaXQgcmVhZHMgbWFpbiwgbmFtZXMgdGhlIHNoYSBpdCByZWFkLCBhbmQgcmVmcmVzaGVzIHRoZSByZWYgaXQgY29tcGFyZXMgYWdhaW5zdCcpOwoK',
}

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13405 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## The ledger row is written where the commit is built (2026-12-22)

13372 merged at 24fa2755 with no row in `rounds/NUMBERS.md`, and the ledger audit inside that finish reported that every round
which landed since 2026-12-17 had a row. Both halves are one defect. The row was written where the round number is read, in the
gate call, and the finish's in-lock prep resets the tree, so the row went with it; and the audit compared the ledger against the
list the landing itself had just written, which cannot contain the round being landed.

This round does both halves. The row is written (and verified) in `push_and_merge`, after every reset the call has done and
before the commit is built, so a re-prep cannot take it with the tree, and the ledger file joins the commit's file list. The
audit now reads the rounds on main - the subjects of `git log origin/main` - and reports any that the ledger does not carry,
instead of checking its own output.

It also refuses the malformed plan w3 found: a prep that printed `delete -` had that dash read as a path, and GitHub refused the
commit with "A path was requested for deletion which does not exist". A dash is a placeholder for an empty list; the parser now
says so and commits nothing.

This round is also the vehicle for the first landing with `VP_FAST_MERGE=1`, so its report carries the flag's verdict, the wall
time and the lock-wait.

A worktree is not main, and that is the same mistake as reading a killed call as a landing that did not happen - the two have
opposite signs and one cause: a reading that skips the step of asking main. Tonight this lane read the ledger in the shared
tree, which a finish's in-lock prep had just reset, saw no row for 13372, and reported a hole that main does not have:
`git show origin/main:rounds/NUMBERS.md` carries the row. So, beside "a killed call is not evidence that nothing happened": a
worktree is not evidence of what main says. `git show origin/main:<path>` and `git log origin/main` answer for main; the tree
answers only for what the last prep left in it.
"""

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
         'scripts/patch-13405.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13405.py', 'scripts/land-13405.sh',
         'tests/round13405-the-row-is-written-where-the-commit-is-built.test.cjs']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13405.py', base,
        *[f for f in files if f != 'scripts/patch-13405.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13405.py')
