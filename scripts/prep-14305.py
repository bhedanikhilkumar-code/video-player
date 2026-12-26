#!/usr/bin/env python3
"""Round 14305 (w12): a stale copy still cannot restore a cleared list.

A tooling round: it adds the guard for the half of the ten-second reassert that round 14298 left load-bearing and untested.
No app code changes, so no version and no tag.
"""
import base64, glob as _g, io, os, re, subprocess, sys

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

GUARD = 'tests/round14305-a-stale-copy-cannot-restore-a-cleared-list.browser.cjs'
BODY = base64.b64decode('LyogUm91bmQgMTQzMDUgKHcxMik6IGEgdGFiIHRoYXQgbmV2ZXIgc2F3IGEgY2xlYXIgc3RpbGwgY2Fubm90IHB1dCB0aGUgY2xlYXJlZCByb3dzIGJhY2suCiAqCiAqIFRoZSB0ZW4tc2Vjb25kIHJlYXNzZXJ0IGluIHRoZSBsaWJyYXJ5J3Mgc3RvcmFnZSBsaXN0ZW5lciBpcyB3aGF0IG1ha2VzIGEgY2xlYXIgc3RpY2sgYWNyb3NzIHRhYnMgKHJvdW5kIDE0MjIxKSwgYW5kIHJvdW5kCiAqIDE0Mjk4IHRhdWdodCBpdCB0byBrZWVwIGEgcm93IGFub3RoZXIgdGFiIHNhdmVkIG9uIHB1cnBvc2UuIFRoYXQgbGVhdmVzIHRoZSBvdGhlciBoYWxmIGxvYWQtYmVhcmluZyBhbmQgdW50ZXN0ZWQ6IGEgY29weQogKiB3cml0dGVuIGJ5IGEgdGFiIHRoYXQgbmV2ZXIgc2F3IHRoZSBjbGVhciBtdXN0IHN0aWxsIGxvc2UgdGhlIGNsZWFyZWQgcm93cy4gVGhpcyBndWFyZCB3cml0ZXMgZXhhY3RseSB0aGF0IGNvcHkgLSB0aGUKICogbGlicmFyeSdzIG93biBieXRlcyB3aXRoIHRoZSByb3dzIGJhY2sgYW5kIG5vIGNsZWFyIG1hcmsgaW4gdGhlbSAtIGZyb20gdGhlIHNlY29uZCB0YWIsIGFuZCBjaGVja3MgdGhhdCB0aGUgZmlyc3QgdGFiIGRyb3BzCiAqIHRoZW0gYW5kIHRoYXQgdGhlIHN0b3JlIGVuZHMgdXAgZW1wdHkuCiAqCiAqIE1lYXN1cmVkIHJlZCBvbiBhIHRyZWUgd2l0aCB0aGUgcmVhc3NlcnQgYmxvY2sgcmVtb3ZlZDogdGhlIHN0b3JlIGtlZXBzIHRoZSByb3cgdGhlIHN0YWxlIGNvcHkgY2FycmllZC4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgaGFybmVzcyA9IHJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKTsKY29uc3QgZmFrZSA9IHJlcXVpcmUoJy4vZmFrZS1wbGF5ZXItaWZyYW1lLmNqcycpOwpwcm9jZXNzLmNoZGlyKHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKCmNvbnN0IEcgPSB7IGlkOiAnY2NjY2NjY2NjY2MnLCB0aXRsZTogJ0dhbW1hJywgdXJsOiAnaHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1jY2NjY2NjY2NjYycgfTsKCmNvbnN0IHJlYWR5ID0gYXN5bmMgKHEpID0+IHsKICBhd2FpdCBxLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiA2MDAwMCB9KTsKICBhd2FpdCBxLndhaXRGb3JUaW1lb3V0KDQwMCk7CiAgYXdhaXQgcS5ldmFsdWF0ZSgoKSA9PiB7CiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdkZXRhaWxzJykuZm9yRWFjaCgoZCkgPT4geyBkLm9wZW4gPSB0cnVlOyB9KTsKICAgIGNvbnN0IGMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udHJvbHMnKTsKICAgIGlmIChjKSB7IGMuaGlkZGVuID0gZmFsc2U7IGMucmVtb3ZlQXR0cmlidXRlKCdoaWRkZW4nKTsgYy5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnOyB9CiAgfSk7CiAgYXdhaXQgcS53YWl0Rm9yVGltZW91dCgzMjAwKTsKICBhd2FpdCBxLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgc2Vzc2lvblN0b3JhZ2UucmVtb3ZlSXRlbSgndnAtdW5kby1rZWVwLnYxJyk7IH0gY2F0Y2ggKGUpIHt9IGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpOyBpZiAodCkgdC5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7IH0pOwogIGF3YWl0IHEud2FpdEZvclRpbWVvdXQoMzAwKTsKfTsKY29uc3QgZmF2cyA9IChxKSA9PiBxLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgY29uc3QgcyA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSB8fCAne30nKTsgcmV0dXJuIChzLmZhdnMgfHwgW10pLm1hcCgoeCkgPT4geC5pZCk7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIFsndW5yZWFkYWJsZSddOyB9IH0pOwoKKGFzeW5jICgpID0+IHsKICBhd2FpdCBoYXJuZXNzKGFzeW5jICh7IHAsIGMsIG9yaWdpbiB9KSA9PiB7CiAgICBhd2FpdCBmYWtlLmluc3RhbGwocCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKChnKSA9PiB7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJyB9KSk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10sIGZhdnM6IFtnXSwgbGF0ZXI6IFtdLCBoaXN0OiBbXSB9KSk7CiAgICB9LCBHKTsKICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCByZWFkeShwKTsKCiAgICBjb25zdCBCID0gYXdhaXQgYy5uZXdQYWdlKCk7CiAgICBCLnNldERlZmF1bHRUaW1lb3V0KDgwMDApOwogICAgYXdhaXQgZmFrZS5pbnN0YWxsKEIpOwogICAgYXdhaXQgQi5nb3RvKG9yaWdpbiArICcvJywgeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJywgdGltZW91dDogNjAwMDAgfSk7CiAgICBhd2FpdCByZWFkeShCKTsKICAgIGFzc2VydC5kZWVwRXF1YWwoYXdhaXQgZmF2cyhwKSwgW0cuaWRdLCAndGhlIGZhdm91cml0ZSBpcyB0aGVyZSB0byBiZWdpbiB3aXRoJyk7CgogICAgLy8gdGFiIEEgcmVtb3ZlcyB0aGUgbGFzdCBmYXZvdXJpdGU6IHRoZSBsaXN0IGlzIGVtcHR5LCB3aGljaCB0aGUgbGlicmFyeSByZWNvcmRzIGFzIGEgY2xlYXIKICAgIGF3YWl0IHAubG9jYXRvcignI2Zhdkxpc3QnKS5sb2NhdG9yKCdidXR0b24nLCB7IGhhc1RleHQ6IC9eUmVtb3ZlJC8gfSkuZmlyc3QoKS5jbGljaygpOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogICAgYXNzZXJ0LmRlZXBFcXVhbChhd2FpdCBmYXZzKHApLCBbXSwgJ3RoZSBsaXN0IGlzIGVtcHR5Jyk7CiAgICBjb25zdCBtYXJrZWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgcmV0dXJuIEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSB8fCAne30nKS5jbGVhcmVkNzQ3MiB8fCBudWxsOyB9IGNhdGNoIChlKSB7IHJldHVybiBudWxsOyB9IH0pOwogICAgYXNzZXJ0Lm9rKG1hcmtlZCAmJiB0eXBlb2YgbWFya2VkLmZhdnMgPT09ICdudW1iZXInLCAndGhlIGNsZWFyIGlzIHdyaXR0ZW4gaW50byB0aGUgc3RvcmU6ICcgKyBKU09OLnN0cmluZ2lmeShtYXJrZWQpKTsKCiAgICAvLyBhIHRhYiB0aGF0IG5ldmVyIHNhdyB0aGUgY2xlYXIgd3JpdGVzIHRoZSBsaXN0IGJhY2s6IHRoZSBzYW1lIGJ5dGVzIHdpdGhvdXQgdGhlIGNsZWFyIG1hcmsgaW4gdGhlbQogICAgYXdhaXQgQi5ldmFsdWF0ZSgoZykgPT4gewogICAgICBjb25zdCBjdXIgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ3t9Jyk7CiAgICAgIGNvbnN0IHN0YWxlID0geyBxdWV1ZTogW10sIGZhdnM6IFtnXSwgbGF0ZXI6IFtdLCBoaXN0OiBbXSB9OwogICAgICBpZiAoY3VyICYmIHR5cGVvZiBjdXIgPT09ICdvYmplY3QnICYmIGN1ci5xY3VyICE9PSB1bmRlZmluZWQpIHN0YWxlLnFjdXIgPSBjdXIucWN1cjsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeShzdGFsZSkpOwogICAgfSwgRyk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwoKICAgIGFzc2VydC5kZWVwRXF1YWwoYXdhaXQgZmF2cyhwKSwgW10sICd0aGUgZmlyc3QgdGFiIGRyb3BzIHRoZSByb3dzIGEgY29weSB0aGF0IG5ldmVyIHNhdyB0aGUgY2xlYXIgY2FycmllZDogJyArIEpTT04uc3RyaW5naWZ5KGF3YWl0IGZhdnMocCkpKTsKICAgIGFzc2VydC5kZWVwRXF1YWwoYXdhaXQgZmF2cyhCKSwgW10sICdhbmQgdGhlIHN0b3JlIHRoZSBzZWNvbmQgdGFiIHJlYWRzIHNheXMgdGhlIHNhbWUnKTsKICAgIGNvbnN0IHBhaW50ZWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IC9HYW1tYS8udGVzdCgoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Zhdkxpc3QnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycpKTsKICAgIGFzc2VydC5lcXVhbChwYWludGVkLCBmYWxzZSwgJ2FuZCB0aGUgY2xlYXJlZCByb3cgaXMgbm90IHBhaW50ZWQgaW4gdGhlIGZpcnN0IHRhYicpOwoKICAgIGNvbnNvbGUubG9nKCdQQVNTIGEgY29weSBmcm9tIGEgdGFiIHRoYXQgbmV2ZXIgc2F3IHRoZSBjbGVhciBzdGlsbCBsb3NlcyB0aGUgY2xlYXJlZCByb3dzLCBhbmQgdGhlIHN0b3JlIHN0YXlzIGVtcHR5Jyk7CiAgfSk7Cn0pKCk7Cg==').decode('utf-8')

if os.path.exists(os.path.join(root, GUARD)) and sh('git', 'ls-files', '--error-unmatch', GUARD).returncode != 0:
    os.remove(os.path.join(root, GUARD))
    print('prep: removed the untracked copy of %s so the patch can create it' % GUARD)
if not os.path.exists(os.path.join(root, GUARD)):
    io.open(os.path.join(root, GUARD), 'w', encoding='utf-8', newline='\n').write(BODY)
    print('prep: wrote %s' % GUARD)

SECTION = '## Round 14305 (w12) - the guard for the other half of the reassert\n\nRound 14298 taught the ten-second reassert to keep a row another tab saved on purpose, which left the other half of that\nblock load-bearing and untested: a copy written by a tab that never saw the clear must still lose the cleared rows. This\nround adds the guard for it, and changes no app code.\n\n`tests/round14305-a-stale-copy-cannot-restore-a-cleared-list.browser.cjs` opens two tabs, removes the last favourite in the\nfirst (so the list is empty and the clear is written into the store), then has the second tab write the library\'s own bytes\nback with the row in them and no clear mark - exactly what a tab that has been sitting open since before the clear writes.\nThe first tab\'s listener drops those rows, the store ends empty, and the cleared row is not painted.\n\nMeasured both ways: green on main, and red on a tree whose reassert was disabled on purpose ("the first tab drops the rows a\ncopy that never saw the clear carried: [\\"ccccccccccc\\"]"). A guard that cannot be made to fail is not a guard.\n'

note = os.path.join(root, 'docs/lane-notes/timers.md')
body = io.open(note, encoding='utf-8').read()
head_line = SECTION.strip().splitlines()[0]
if head_line in body:
    print('prep: timers.md already carries this section')
else:
    io.open(note, 'w', encoding='utf-8', newline='\n').write(body.rstrip('\n') + '\n\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/timers.md')

sections = len(re.findall(r'^## ', io.open(note, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', body, re.M)
if row and int(row.group(1)) != sections:
    body = body[:row.start(1)] + str(sections) + body[row.end(1):]
    print('prep: the timers.md row now states %d sections (was %s)' % (sections, row.group(1)))
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if tot and int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = ['docs/lane-notes/timers.md', 'docs/lane-notes.md', GUARD,
         'scripts/prep-14305.py', 'scripts/land-14305.sh', 'scripts/patch-14305.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14305.py', base, *files)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-14305.py')
