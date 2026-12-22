#!/usr/bin/env python3
"""Round 13295 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The ref sweep: land.py gains --sweep-version-refs, which lists refs/versions/*, classifies each one, deletes the litter
through the API, reads every deletion back, and prints the list and the count before and after. Three kinds live in that
prefix - a version that merged and was tagged (litter), a version that merged with no tag (the record a backfill works from,
so it stays), and a version that never merged (a claim that died). refs/tags/* and refs/claims/* are never touched: tags are
published history and claims are live.

The prep fetches origin/main, resets hard to it and prints the base it applied to, so a base that moved while the gate ran is
not a conflict. The one tracked file this round edits is changed by its own diff rather than by copying a whole file in,
because land.py is the file every lane lands through.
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

MARK = 'Round 13295 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the sweep is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13295/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the sweep deletes the phantom version refs and leaves tags and claims alone')

NEW_FILES = {}
NEW_FILES['tests/fixtures/sweep-stub-13295.py'] = 'IiIiQSBzdGFuZC1pbiBHaXRIdWIgQVBJIGZvciByb3VuZCAxMzI5NSdzIHN3ZWVwIGd1YXJkLgoKUm91bmQgMTMyOTUgKHcxMikuIFRoZSBzd2VlcCByZWFkcyByZWZzL3ZlcnNpb25zLyosIGRlY2lkZXMgd2hpY2ggb2YgdGhlbSBhcmUgbGl0dGVyLCBkZWxldGVzIHRob3NlIHRocm91Z2ggdGhlIEFQSSBhbmQgcmVhZHMKZWFjaCBvbmUgYmFjay4gVGhpcyBzdHViIHNlcnZlcyBleGFjdGx5IHRob3NlIGVuZHBvaW50cyBhbmQgcmVjb3JkcyBldmVyeSBjYWxsLCBzbyB0aGUgZ3VhcmQgY2FuIGFzc2VydCB0aGUgbmVnYXRpdmUgdGhhdAptYXR0ZXJzOiBub3RoaW5nIHVuZGVyIHJlZnMvdGFncy8gb3IgcmVmcy9jbGFpbXMvIGlzIGV2ZXIgdG91Y2hlZC4KCiAgVlBfU1dFRVBfVkVSU0lPTlMgIEpTT04gbGlzdCBvZiB2ZXJzaW9uIG5hbWVzIHVuZGVyIHJlZnMvdmVyc2lvbnMvKiAoZGVmYXVsdCB2MS4wLCB2MS4yLCB2OS45KQogIFZQX1NXRUVQX0xPRyAgICAgICB3aGVyZSB0byB3cml0ZSB0aGUgY2FsbCBsb2cKIiIiCmltcG9ydCBqc29uCmltcG9ydCBvcwppbXBvcnQgdXJsbGliLmVycm9yCgpDQUxMUyA9IFtdClNUQVRFID0geyd2ZXJzaW9ucyc6IGpzb24ubG9hZHMob3MuZW52aXJvbi5nZXQoJ1ZQX1NXRUVQX1ZFUlNJT05TJykgb3IgJ1sidjEuMCIsICJ2MS4yIiwgInY5LjkiXScpLAogICAgICAgICAnZGVsZXRlZCc6IFtdfQoKCmRlZiBfbG9nKCk6CiAgICBwYXRoID0gb3MuZW52aXJvbi5nZXQoJ1ZQX1NXRUVQX0xPRycpCiAgICBpZiBwYXRoOgogICAgICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcpIGFzIGZoOgogICAgICAgICAgICBqc29uLmR1bXAoQ0FMTFMsIGZoKQoKCmRlZiBhcGkobWV0aG9kLCBwYXRoLCBib2R5PU5vbmUsIHRvaz1Ob25lLCBxdWlldD1GYWxzZSk6CiAgICBDQUxMUy5hcHBlbmQoeydtZXRob2QnOiBtZXRob2QsICdwYXRoJzogcGF0aCwgJ2JvZHknOiBib2R5fSkKICAgIF9sb2coKQogICAgaWYgJy9naXQvbWF0Y2hpbmctcmVmcy92ZXJzaW9ucycgaW4gcGF0aDoKICAgICAgICByZXR1cm4gW3sncmVmJzogJ3JlZnMvdmVyc2lvbnMvJyArIHYsICdvYmplY3QnOiB7J3NoYSc6ICdmJyAqIDQwfX0gZm9yIHYgaW4gU1RBVEVbJ3ZlcnNpb25zJ10KICAgICAgICAgICAgICAgIGlmIHYgbm90IGluIFNUQVRFWydkZWxldGVkJ11dCiAgICBpZiAnL2dpdC9tYXRjaGluZy1yZWZzL3RhZ3MnIGluIHBhdGg6CiAgICAgICAgcmV0dXJuIFt7J3JlZic6ICdyZWZzL3RhZ3MvdjEuMCcsICdvYmplY3QnOiB7J3NoYSc6ICdhJyAqIDQwfX1dCiAgICBpZiAnL2dpdC9tYXRjaGluZy1yZWZzL2NsYWltcycgaW4gcGF0aCBvciBwYXRoLnJzdHJpcCgnLycpLmVuZHN3aXRoKCcvZ2l0L21hdGNoaW5nLXJlZnMvY2xhaW1zJyk6CiAgICAgICAgcmV0dXJuIFt7J3JlZic6ICdyZWZzL2NsYWltcy8xMjM0NScsICdvYmplY3QnOiB7J3NoYSc6ICdiJyAqIDQwfX1dCiAgICBpZiAnL2dpdC9yZWYvdmVyc2lvbnMvJyBpbiBwYXRoIGFuZCBtZXRob2QgPT0gJ0dFVCc6CiAgICAgICAgbmFtZSA9IHBhdGgucnNwbGl0KCcvJywgMSlbLTFdCiAgICAgICAgaWYgbmFtZSBpbiBTVEFURVsnZGVsZXRlZCddOgogICAgICAgICAgICByYWlzZSB1cmxsaWIuZXJyb3IuSFRUUEVycm9yKHBhdGgsIDQwNCwgJ05vdCBGb3VuZCcsIHt9LCBOb25lKQogICAgICAgIHJldHVybiB7J3JlZic6ICdyZWZzL3ZlcnNpb25zLycgKyBuYW1lLCAnb2JqZWN0JzogeydzaGEnOiAnZicgKiA0MH19CiAgICBpZiAnL2dpdC9yZWZzL3ZlcnNpb25zLycgaW4gcGF0aCBhbmQgbWV0aG9kID09ICdERUxFVEUnOgogICAgICAgIFNUQVRFWydkZWxldGVkJ10uYXBwZW5kKHBhdGgucnNwbGl0KCcvJywgMSlbLTFdKQogICAgICAgIHJldHVybiB7fQogICAgcmV0dXJuIHt9Cg=='
NEW_FILES['tests/round13295-the-sweep-leaves-tags-and-claims-alone.test.cjs'] = 'Ly8gUm91bmQgMTMyOTUgKHcxMik6IHRoZSByZWZzL3ZlcnNpb25zLyogcmVmcyBhcmUgcGhhbnRvbXMgb2YgdGhlIGNsYWltIHJ1bGUgdGhhdCByb3VuZCAxMzIxMCByZW1vdmVkLCBhbmQgdGhlIHN3ZWVwIGRlbGV0ZXMKLy8gdGhlbSAtIGJ1dCBvbmx5IHRoZW0uIFRocmVlIGtpbmRzIHNpdCBpbiB0aGF0IHByZWZpeDogYSB2ZXJzaW9uIHRoYXQgbWVyZ2VkIGFuZCB3YXMgdGFnZ2VkIChwdXJlIGxpdHRlciksIGEgdmVyc2lvbiB0aGF0Ci8vIG1lcmdlZCBhbmQgaGFzIG5vIHRhZyB5ZXQgKHRoZSByZWNvcmQgYSBiYWNrZmlsbCB3b3JrcyBmcm9tLCBzbyBpdCBzdGF5cyksIGFuZCBhIHZlcnNpb24gdGhhdCBuZXZlciBtZXJnZWQgKGEgY2xhaW0gdGhhdAovLyBkaWVkKS4gV2hhdCB0aGlzIGd1YXJkIHBpbnMgaXMgdGhlIGNsYXNzaWZpY2F0aW9uLCB0aGUgY291bnQgcHJpbnRlZCBiZWZvcmUgYW5kIGFmdGVyLCBhbmQgdGhlIG5lZ2F0aXZlIHRoYXQgbWF0dGVycyBtb3N0OgovLyBub3RoaW5nIHVuZGVyIHJlZnMvdGFncy8gb3IgcmVmcy9jbGFpbXMvIGlzIHRvdWNoZWQsIGJlY2F1c2UgdGFncyBhcmUgcHVibGlzaGVkIGhpc3RvcnkgYW5kIGNsYWltcyBhcmUgbGl2ZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jLCBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgTEFORCA9IHByb2Nlc3MuZW52LlZQX0xBTkRfUFkgfHwgcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKY29uc3QgU1RVQiA9IHBhdGguam9pbihfX2Rpcm5hbWUsICdmaXh0dXJlcycsICdzd2VlcC1zdHViLTEzMjk1LnB5Jyk7CgovLyBhIHJlcG9zaXRvcnkgb2YgdGhpcyBndWFyZCdzIG93biwgd2l0aCBhIGZpcnN0LXBhcmVudCBsaW5lIHRoYXQgaW50cm9kdWNlZCAxLjAuMCwgMS4xLjAgYW5kIDEuMi4wLCBhbmQgYSB0YWcgb24gdjEuMCBvbmx5CmNvbnN0IHdvcmsgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICdzd2VlcC0nKSk7CmNvbnN0IGRpciA9IHBhdGguam9pbih3b3JrLCAncmVwbycpOwpmcy5ta2RpclN5bmMoZGlyKTsKY29uc3QgZ2l0ID0gKC4uLmEpID0+IGV4ZWNGaWxlU3luYygnZ2l0JywgYSwgeyBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JyB9KS50cmltKCk7CmdpdCgnaW5pdCcsICctcScpOwpnaXQoJ2NvbmZpZycsICd1c2VyLmVtYWlsJywgJ2d1YXJkQGV4YW1wbGUuaW52YWxpZCcpOwpnaXQoJ2NvbmZpZycsICd1c2VyLm5hbWUnLCAnZ3VhcmQnKTsKZm9yIChjb25zdCB2IG9mIFsnMS4wLjAnLCAnMS4xLjAnLCAnMS4yLjAnXSkgewogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ3BhY2thZ2UuanNvbicpLCBKU09OLnN0cmluZ2lmeSh7IG5hbWU6ICd4JywgdmVyc2lvbjogdiB9LCBudWxsLCAyKSArICdcbicpOwogIGdpdCgnYWRkJywgJ3BhY2thZ2UuanNvbicpOwogIGdpdCgnY29tbWl0JywgJy1xbScsICd2ZXJzaW9uICcgKyB2KTsKfQpjb25zdCBmaXJzdCA9IGdpdCgncmV2LWxpc3QnLCAnLS1tYXgtcGFyZW50cz0wJywgJ0hFQUQnKTsKZ2l0KCd0YWcnLCAnLWEnLCAndjEuMCcsICctbScsICd0aGUgZmlyc3QnLCBmaXJzdCk7Ci8vIHRoZSBzd2VlcCByZWFkcyBvcmlnaW4vbWFpbiBhbmQgdGhlIHRhZ3Mgb24gb3JpZ2luLCBzbyB0aGUgZml4dHVyZSBuZWVkcyBhbiBvcmlnaW4gaXQgY2FuIGJlIHJlYWQgZnJvbQpnaXQoJ3JlbW90ZScsICdhZGQnLCAnb3JpZ2luJywgZGlyKTsKZ2l0KCdwdXNoJywgJy1xJywgJ29yaWdpbicsICdIRUFEOnJlZnMvaGVhZHMvbWFpbicpOwpnaXQoJ3B1c2gnLCAnLXEnLCAnb3JpZ2luJywgJ3JlZnMvdGFncy92MS4wJyk7CmdpdCgndXBkYXRlLXJlZicsICdyZWZzL3JlbW90ZXMvb3JpZ2luL21haW4nLCBnaXQoJ3Jldi1wYXJzZScsICdIRUFEJykpOwoKY29uc3QgbG9nID0gcGF0aC5qb2luKHdvcmssICdjYWxscy5qc29uJyk7CmNvbnN0IHJ1biA9IHNwYXduU3luYygncHl0aG9uMycsIFtMQU5ELCAnLS1zd2VlcC12ZXJzaW9uLXJlZnMnLCAnLS1yZXBvLWRpcicsIGRpcl0sIHsKICBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JywKICBlbnY6IE9iamVjdC5hc3NpZ24oe30sIHByb2Nlc3MuZW52LCB7CiAgICBWUF9MQU5EX0FQSV9TVFVCOiBTVFVCLCBWUF9MQU5EX1JFRVhFQzogJzEnLCBWUF9TV0VFUF9MT0c6IGxvZywKICB9KSwKfSk7CmNvbnN0IG91dCA9IChydW4uc3Rkb3V0IHx8ICcnKSArIChydW4uc3RkZXJyIHx8ICcnKTsKYXNzZXJ0LmVxdWFsKHJ1bi5zdGF0dXMsIDAsICd0aGUgc3dlZXAgZXhpdHMgMCAoJyArIG91dC5zbGljZSgtNDAwKSArICcpJyk7CgovLyB0aGUgY2xhc3NpZmljYXRpb24KYXNzZXJ0Lm1hdGNoKG91dCwgL3JlZnNcL3ZlcnNpb25zXC9cKiBiZWZvcmU6IDMvLCAnaXQgbmFtZXMgdGhlIGNvdW50IGJlZm9yZSAoJyArIG91dC5zbGljZSgtNDAwKSArICcpJyk7CmFzc2VydC5tYXRjaChvdXQsIC9kZWxldGVkIC4qdjFcLjAvLCAnYSB2ZXJzaW9uIHRoYXQgbWVyZ2VkIGFuZCB3YXMgdGFnZ2VkIGlzIGRlbGV0ZWQgKCcgKyBvdXQuc2xpY2UoLTQwMCkgKyAnKScpOwphc3NlcnQubWF0Y2gob3V0LCAvZGVsZXRlZCAuKnY5XC45LywgJ2EgdmVyc2lvbiB0aGF0IG5ldmVyIG1lcmdlZCBpcyBkZWxldGVkICgnICsgb3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKG91dCwgL2tlZXBpbmcgdjFcLjIgLSBtZXJnZWQgYXQgWzAtOWEtZl17OH0gYW5kIG5vdCB0YWdnZWQgeWV0LywgJ2EgdmVyc2lvbiB0aGF0IG1lcmdlZCB3aXRoIG5vIHRhZyBpcyBrZXB0LCBhbmQgaXQgc2F5cyB3aHkgKCcgKyBvdXQuc2xpY2UoLTQwMCkgKyAnKScpOwphc3NlcnQubWF0Y2gob3V0LCAvcmVmc1wvdmVyc2lvbnNcL1wqIGFmdGVyOiAxLywgJ2FuZCBpdCBuYW1lcyB0aGUgY291bnQgYWZ0ZXIgKCcgKyBvdXQuc2xpY2UoLTQwMCkgKyAnKScpOwoKY29uc3QgY2FsbHMgPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhsb2csICd1dGY4JykpOwpjb25zdCBkZWxldGVkID0gY2FsbHMuZmlsdGVyKChjKSA9PiBjLm1ldGhvZCA9PT0gJ0RFTEVURScpLm1hcCgoYykgPT4gYy5wYXRoKTsKYXNzZXJ0LmRlZXBFcXVhbChkZWxldGVkLnNvcnQoKSwgWycvcmVwb3MvYmhlZGFuaWtoaWxrdW1hci1jb2RlL3ZpZGVvLXBsYXllci9naXQvcmVmcy92ZXJzaW9ucy92MS4wJywKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICcvcmVwb3MvYmhlZGFuaWtoaWxrdW1hci1jb2RlL3ZpZGVvLXBsYXllci9naXQvcmVmcy92ZXJzaW9ucy92OS45J10sCiAgJ2V4YWN0bHkgdGhlIHR3byBsaXR0ZXIgcmVmcyBhcmUgZGVsZXRlZCwgbm90aGluZyBlbHNlICgnICsgSlNPTi5zdHJpbmdpZnkoZGVsZXRlZCkgKyAnKScpOwoKLy8gdGhlIG5lZ2F0aXZlOiBub3RoaW5nIHVuZGVyIHRhZ3Mgb3IgY2xhaW1zIGlzIGRlbGV0ZWQsIG9yIGV2ZW4gcmVhZCBmb3IgZGVsZXRpb24KY29uc3QgdG91Y2hlZCA9IGNhbGxzLmZpbHRlcigoYykgPT4gYy5tZXRob2QgIT09ICdHRVQnKS5maWx0ZXIoKGMpID0+IC9yZWZzXC90YWdzXC98cmVmc1wvY2xhaW1zXC8vLnRlc3QoYy5wYXRoKSk7CmFzc2VydC5kZWVwRXF1YWwodG91Y2hlZCwgW10sICdubyB3cml0ZSBvZiBhbnkga2luZCB0b3VjaGVzIHJlZnMvdGFncy8qIG9yIHJlZnMvY2xhaW1zLyogKCcgKyBKU09OLnN0cmluZ2lmeSh0b3VjaGVkKSArICcpJyk7Cgpjb25zb2xlLmxvZygnUEFTUyB0aGUgc3dlZXAgZGVsZXRlcyB0aGUgcGhhbnRvbSB2ZXJzaW9uIHJlZnMsIGtlZXBzIHRoZSBvbmUgYSBiYWNrZmlsbCBuZWVkcywgYW5kIG5ldmVyIHRvdWNoZXMgdGFncyBvciBjbGFpbXMnKTsK'

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13295 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## The version refs go, and the release rule learns to bootstrap itself (2026-12-22)

**The sweep.** `refs/versions/*` was the version half of a claim under the rule round 13210 removed. A ref naming a version
reads as a reservation to whoever finds it, and five versions were lost to that reading in one night. `land.py` now has
`--sweep-version-refs`: it lists the refs, classifies each one, deletes the litter through the API, reads every deletion back,
and prints the list and the count before and after.

Three kinds live in that prefix and only one of them is litter. A version that merged and was tagged is litter - the tag is
the record. A version that merged and has no tag yet is NOT: its ref is the record a backfill works from, so the sweep keeps
it and says which merge it came from. A version that never merged is a claim that died, and it goes. `refs/tags/*` and
`refs/claims/*` are never touched - tags are published history, claims are live - and the guard proves that negative rather
than promising it: the call log must contain no write at all against either prefix.

At the last count there were 44 refs: 18 naming versions that never merged, 15 naming versions already tagged, and 11 naming
versions that merged with no tag yet. The count moves while the defect is being cleaned up - it went 36, 41, 43, 44 while
this was being written - so the sweep reads the list when it runs rather than from a note.

**The rule bootstraps itself only once.** A landing runs the `land.py` it reads from `origin/main` when it starts, so a round
that adds a step to the landing cannot run that step on itself: 13210 landed at 07632787 with no tag, and its own version is
untagged like the ones before it. The next landing after it is the first that tags and releases, and that is also the moment
the backfill list stops growing - so a backfill read before that landing is out of date by one.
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
         'tests/fixtures/sweep-stub-13295.py',
         'tests/round13295-the-sweep-leaves-tags-and-claims-alone.test.cjs',
         'scripts/patch-13295.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13295.py', 'scripts/land-13295.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13295.py', base,
        *[f for f in files if f != 'scripts/patch-13295.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13295.py')
