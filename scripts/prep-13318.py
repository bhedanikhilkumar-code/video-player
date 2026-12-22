#!/usr/bin/env python3
"""Round 13318 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The claim sweep: land.py gains --sweep-claims, which deletes a claim only when nothing can be holding it - no commit on main,
no branch on the remote, and below the live window floor. The floor is the highest round on main less forty, with the
ledger's outliers ignored the way the allocator ignores them. Every keeper prints its reason.

This round is itself tooling: it changes scripts/land.py and adds a guard, so it declares no package.json and cuts no tag.

The prep fetches origin/main, resets hard to it and prints the base it applied to, so a base that moved while the gate ran is
not a conflict. land.py is changed by its own diff rather than by copying a whole file in, because it is the file every lane
lands through.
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

MARK = 'Round 13318 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the claim sweep is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13318/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the claim sweep deletes only claims no lane can be holding')

NEW_FILES = {}
NEW_FILES['tests/fixtures/claim-sweep-stub-13318.py'] = 'IiIiQSBzdGFuZC1pbiBHaXRIdWIgQVBJIGZvciByb3VuZCAxMzMxOCdzIGNsYWltIHN3ZWVwLgoKUm91bmQgMTMzMTggKHcxMikuIFRoZSBzd2VlcCByZWFkcyByZWZzL2NsYWltcy8qLCByZWZzL2hlYWRzLyogYW5kIHRoZSBsb2csIHRoZW4gZGVsZXRlcyB0aGUgY2xhaW1zIG5vIGxhbmUgY2FuIGJlIGhvbGRpbmcuClRoaXMgc3R1YiBzZXJ2ZXMgZXhhY3RseSB0aG9zZSBlbmRwb2ludHMgYW5kIHJlY29yZHMgZXZlcnkgY2FsbCwgc28gdGhlIGd1YXJkIGNhbiBhc3NlcnQgdGhlIG5lZ2F0aXZlIHRoYXQgbWF0dGVyczogYSBjbGFpbQp3aXRoIGEgY29tbWl0LCBhIGNsYWltIHdpdGggYSBicmFuY2ggYW5kIGEgY2xhaW0gYXQgb3IgYWJvdmUgdGhlIGZsb29yIGFyZSBuZXZlciBkZWxldGVkLgoKICBWUF9DTEFJTV9TV0VFUF9DTEFJTVMgICAgSlNPTiBsaXN0IG9mIGNsYWltIG51bWJlcnMgKGRlZmF1bHQgWyIxMjc0MSIsICIxMjc0MiIsICIxMzMwMSJdKQogIFZQX0NMQUlNX1NXRUVQX0JSQU5DSEVTICBKU09OIGxpc3Qgb2YgYnJhbmNoIG5hbWVzIChkZWZhdWx0IFsidzQvcm91bmQtMTI3NDEiXSkKICBWUF9DTEFJTV9TV0VFUF9MT0cgICAgICAgd2hlcmUgdG8gd3JpdGUgdGhlIGNhbGwgbG9nCiIiIgppbXBvcnQganNvbgppbXBvcnQgb3MKaW1wb3J0IHVybGxpYi5lcnJvcgoKQ0FMTFMgPSBbXQpTVEFURSA9IHsKICAgICdjbGFpbXMnOiBqc29uLmxvYWRzKG9zLmVudmlyb24uZ2V0KCdWUF9DTEFJTV9TV0VFUF9DTEFJTVMnKSBvciAnWyIxMjc0MSIsICIxMjc0MiIsICIxMzMwMSJdJyksCiAgICAnYnJhbmNoZXMnOiBqc29uLmxvYWRzKG9zLmVudmlyb24uZ2V0KCdWUF9DTEFJTV9TV0VFUF9CUkFOQ0hFUycpIG9yICdbInc0L3JvdW5kLTEyNzQxIl0nKSwKICAgICdkZWxldGVkJzogW10sCn0KCgpkZWYgX2xvZygpOgogICAgcGF0aCA9IG9zLmVudmlyb24uZ2V0KCdWUF9DTEFJTV9TV0VFUF9MT0cnKQogICAgaWYgcGF0aDoKICAgICAgICB3aXRoIG9wZW4ocGF0aCwgJ3cnLCBlbmNvZGluZz0ndXRmLTgnKSBhcyBmaDoKICAgICAgICAgICAganNvbi5kdW1wKENBTExTLCBmaCkKCgpkZWYgYXBpKG1ldGhvZCwgcGF0aCwgYm9keT1Ob25lLCB0b2s9Tm9uZSwgcXVpZXQ9RmFsc2UpOgogICAgQ0FMTFMuYXBwZW5kKHsnbWV0aG9kJzogbWV0aG9kLCAncGF0aCc6IHBhdGgsICdib2R5JzogYm9keX0pCiAgICBfbG9nKCkKICAgIGlmICcvZ2l0L21hdGNoaW5nLXJlZnMvY2xhaW1zLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4gW3sncmVmJzogJ3JlZnMvY2xhaW1zLycgKyBuLCAnb2JqZWN0JzogeydzaGEnOiAnYycgKiA0MH19CiAgICAgICAgICAgICAgICBmb3IgbiBpbiBTVEFURVsnY2xhaW1zJ10gaWYgbiBub3QgaW4gU1RBVEVbJ2RlbGV0ZWQnXV0KICAgIGlmICcvZ2l0L21hdGNoaW5nLXJlZnMvaGVhZHMvJyBpbiBwYXRoOgogICAgICAgIHJldHVybiBbeydyZWYnOiAncmVmcy9oZWFkcy8nICsgYiwgJ29iamVjdCc6IHsnc2hhJzogJ2QnICogNDB9fSBmb3IgYiBpbiBTVEFURVsnYnJhbmNoZXMnXV0KICAgIGlmICcvZ2l0L3JlZnMvY2xhaW1zLycgaW4gcGF0aCBhbmQgbWV0aG9kID09ICdERUxFVEUnOgogICAgICAgIG4gPSBwYXRoLnNwbGl0KCcvZ2l0L3JlZnMvY2xhaW1zLycpWy0xXQogICAgICAgIFNUQVRFWydkZWxldGVkJ10uYXBwZW5kKG4pCiAgICAgICAgcmV0dXJuIHt9CiAgICBpZiAnL2dpdC9yZWYvY2xhaW1zLycgaW4gcGF0aCBhbmQgbWV0aG9kID09ICdHRVQnOgogICAgICAgIG4gPSBwYXRoLnNwbGl0KCcvZ2l0L3JlZi9jbGFpbXMvJylbLTFdCiAgICAgICAgaWYgbiBpbiBTVEFURVsnZGVsZXRlZCddOgogICAgICAgICAgICByYWlzZSB1cmxsaWIuZXJyb3IuSFRUUEVycm9yKHBhdGgsIDQwNCwgJ05vdCBGb3VuZCcsIHt9LCBOb25lKQogICAgICAgIHJldHVybiB7J3JlZic6ICdyZWZzL2NsYWltcy8nICsgbiwgJ29iamVjdCc6IHsnc2hhJzogJ2MnICogNDB9fQogICAgcmV0dXJuIHt9Cg=='
NEW_FILES['tests/round13318-the-claim-sweep-keeps-what-a-lane-could-hold.test.cjs'] = 'Ly8gUm91bmQgMTMzMTggKHcxMik6IGEgY2xhaW0gaXMgdGFrZW4gYmVmb3JlIGEgYnJhbmNoIGlzIHB1c2hlZCwgc28gIm5vIGNvbW1pdCBhbmQgbm8gYnJhbmNoIiBjYW5ub3QgdGVsbCBhIGRlYWQgbGFuZSBmcm9tIGEKLy8gbGl2ZSBwcmVwIC0gYXQgMTc6MzUgdG9uaWdodCAzNiBjbGFpbXMgaGFkIG5laXRoZXIsIGFuZCBvbmUgb2YgdGhlbSB3YXMgYSBsYW5lIG1pZC1yb3VuZC4gVGhlIHN3ZWVwIHRoZXJlZm9yZSBkZWxldGVzIGEKLy8gY2xhaW0gb25seSB3aGVuIGFsbCB0aHJlZSBob2xkOiBubyBjb21taXQgb24gbWFpbiwgbm8gcm91bmQtPG4+IGJyYW5jaCwgYW5kIGJlbG93IHRoZSBsaXZlIHdpbmRvdyBmbG9vci4gVGhpcyBndWFyZCBwbGFudHMKLy8gb25lIGNsYWltIG9mIGVhY2ggc2hhcGUgYW5kIHNob3dzIHRoZSB0aHJlZSBrZWVwZXJzIGFyZSB1bnRvdWNoZWQsIHRoZW4gcGxhbnRzIGEgZGVhZCBvbmUgYW5kIHNob3dzIGl0IGdvZXMuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBvcyA9IHJlcXVpcmUoJ25vZGU6b3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBMQU5EID0gcHJvY2Vzcy5lbnYuVlBfTEFORF9QWSB8fCBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwpjb25zdCBTVFVCID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJ2ZpeHR1cmVzJywgJ2NsYWltLXN3ZWVwLXN0dWItMTMzMTgucHknKTsKCi8vIGEgcmVwb3NpdG9yeSBvZiB0aGlzIGd1YXJkJ3Mgb3duLCB3aXRoIGEgbGVkZ2VyIHRoYXQgcHV0cyB0aGUgbGl2ZSB3aW5kb3cgZmxvb3IgYXQgMTMzMDAgLSA0MCA9IDEzMjYwCmNvbnN0IHdvcmsgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICdjbGFpbXN3ZWVwLScpKTsKY29uc3QgZGlyID0gcGF0aC5qb2luKHdvcmssICdyZXBvJyk7CmZzLm1rZGlyU3luYyhwYXRoLmpvaW4oZGlyLCAncm91bmRzJyksIHsgcmVjdXJzaXZlOiB0cnVlIH0pOwpjb25zdCBnaXQgPSAoLi4uYSkgPT4gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJykuZXhlY0ZpbGVTeW5jKCdnaXQnLCBhLCB7IGN3ZDogZGlyLCBlbmNvZGluZzogJ3V0ZjgnIH0pLnRyaW0oKTsKZ2l0KCdpbml0JywgJy1xJyk7CmdpdCgnY29uZmlnJywgJ3VzZXIuZW1haWwnLCAnZ3VhcmRAZXhhbXBsZS5pbnZhbGlkJyk7CmdpdCgnY29uZmlnJywgJ3VzZXIubmFtZScsICdndWFyZCcpOwpmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdyb3VuZHMnLCAnTlVNQkVSUy5tZCcpLCBbCiAgJyMgcm91bmRzJywgJycsICd8IHJvdW5kIHwgbGFuZSB8IGRhdGUgfCB0aXRsZSB8JywgJ3wtLS18LS0tfC0tLXwtLS18JywKICAnfCAxMzMwMCB8IHc0IHwgMjAyNi0xMi0yMiB8IFJvdW5kIDEzMzAwICh3NCk6IHRoZSBuZXdlc3Qgcm91bmQgb24gbWFpbiB8JywKICAnfCAxMjc0MiB8IHc5IHwgMjAyNi0xMi0yMSB8IFJvdW5kIDEyNzQyICh3OSk6IGEgbnVtYmVyIGEgY29tbWl0IG9uIG1haW4gbmFtZXMgfCcsCiAgJycsCl0uam9pbignXG4nKSk7CmZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ1JFQURNRS5tZCcpLCAnZml4dHVyZVxuJyk7CmdpdCgnYWRkJywgJy4nKTsgZ2l0KCdjb21taXQnLCAnLXFtJywgJ1JvdW5kIDEyMTAwICh3OSk6IGEgbnVtYmVyIGEgY29tbWl0IG9uIG1haW4gbmFtZXMnKTsKZ2l0KCdyZW1vdGUnLCAnYWRkJywgJ29yaWdpbicsIGRpcik7CmdpdCgncHVzaCcsICctcScsICdvcmlnaW4nLCAnSEVBRDpyZWZzL2hlYWRzL21haW4nKTsKZ2l0KCdmZXRjaCcsICctcScsICdvcmlnaW4nKTsKZ2l0KCd1cGRhdGUtcmVmJywgJ3JlZnMvcmVtb3Rlcy9vcmlnaW4vbWFpbicsIGdpdCgncmV2LXBhcnNlJywgJ0hFQUQnKSk7Cgpjb25zdCBsb2cgPSBwYXRoLmpvaW4od29yaywgJ2NhbGxzLmpzb24nKTsKY29uc3QgcnVuID0gKGV4dHJhKSA9PiB7CiAgY29uc3QgciA9IHNwYXduU3luYygncHl0aG9uMycsIFtMQU5ELCAnLS1zd2VlcC1jbGFpbXMnLCAnLS1yZXBvLWRpcicsIGRpcl0uY29uY2F0KGV4dHJhIHx8IFtdKSwgewogICAgY3dkOiBkaXIsIGVuY29kaW5nOiAndXRmOCcsCiAgICBlbnY6IE9iamVjdC5hc3NpZ24oe30sIHByb2Nlc3MuZW52LCB7CiAgICAgIFZQX0xBTkRfQVBJX1NUVUI6IFNUVUIsIFZQX0xBTkRfUkVFWEVDOiAnMScsIFZQX0NMQUlNX1NXRUVQX0xPRzogbG9nLAogICAgICAvLyAxMjc0MSBoYXMgYSBicmFuY2gsIDEyNzQyIGhhcyBhIGNvbW1pdCBvbiBtYWluLCAxMzMwMSBpcyBhYm92ZSB0aGUgZmxvb3IsIDEyMDAwIGlzIGRlYWQKICAgICAgVlBfQ0xBSU1fU1dFRVBfQ0xBSU1TOiBKU09OLnN0cmluZ2lmeShbJzExOTk5JywgJzEyMDAwJywgJzEyMTAwJywgJzEyNTAwJywgJzEzMzAxJ10pLAogICAgICBWUF9DTEFJTV9TV0VFUF9CUkFOQ0hFUzogSlNPTi5zdHJpbmdpZnkoWyd3NC9yb3VuZC0xMjAwMCddKSwKICAgIH0pLAogIH0pOwogIHJldHVybiB7IHN0YXR1czogci5zdGF0dXMsIG91dDogKHIuc3Rkb3V0IHx8ICcnKSArIChyLnN0ZGVyciB8fCAnJykgfTsKfTsKCi8vIDEuIHRoZSBkcnkgcnVuIG5hbWVzIHRoZSBmbG9vciwga2VlcHMgdGhlIHRocmVlLCBhbmQgZGVsZXRlcyBub3RoaW5nCmNvbnN0IGRyeSA9IHJ1bihbJy0tZHJ5LXJ1bicsICctLWNsYWltLWZsb29yJywgJzEyNDAwJ10pOwphc3NlcnQuZXF1YWwoZHJ5LnN0YXR1cywgMCwgJ3RoZSBkcnkgcnVuIGV4aXRzIDAgKCcgKyBkcnkub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKGRyeS5vdXQsIC9yZWZzXC9jbGFpbXNcL1wqIGJlZm9yZTogNS8sICdpdCBjb3VudHMgdGhlIGNsYWltcyBiZWZvcmUgKCcgKyBkcnkub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKGRyeS5vdXQsIC9saXZlIHdpbmRvdyBmbG9vciBpcyAxMjQwMCBcKGdpdmVuIGJ5IHRoZSBjYWxsZXJcKS8sICdpdCBwcmludHMgdGhlIGZsb29yIGl0IHdhcyBnaXZlbiAoJyArIGRyeS5vdXQuc2xpY2UoLTQwMCkgKyAnKScpOwphc3NlcnQubWF0Y2goZHJ5Lm91dCwgL2tlZXBpbmcgY2xhaW0gMTI1MDAgLSBhdCBvciBhYm92ZSB0aGUgbGl2ZSB3aW5kb3cgZmxvb3IgMTI0MDAvLCAnYSBjbGFpbSBiZWxvdyBtYWluIG93biBmbG9vciBidXQgaW5zaWRlIHRoZSBsaXZlIHdpbmRvdyBzdGF5cyAtIHRoZSB3MTcgc2hhcGUgKCcgKyBkcnkub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKGRyeS5vdXQsIC9rZWVwaW5nIGNsYWltIDEyMDAwIC0gYSBicmFuY2ggbmFtZXMgaXQvLCAndGhlIGNsYWltIHdpdGggYSBicmFuY2ggaXMga2VwdCAoJyArIGRyeS5vdXQuc2xpY2UoLTQwMCkgKyAnKScpOwphc3NlcnQubWF0Y2goZHJ5Lm91dCwgL2tlZXBpbmcgY2xhaW0gMTIxMDAgLSBhIGNvbW1pdCBvbiBtYWluIG5hbWVzIGl0LywgJ3RoZSBjbGFpbSB3aXRoIGEgY29tbWl0IGlzIGtlcHQgKCcgKyBkcnkub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKGRyeS5vdXQsIC9rZWVwaW5nIGNsYWltIDEzMzAxIC0gYXQgb3IgYWJvdmUgdGhlIGxpdmUgd2luZG93IGZsb29yLywgJ3RoZSBjbGFpbSBhYm92ZSB0aGUgZmxvb3IgaXMga2VwdCAoJyArIGRyeS5vdXQuc2xpY2UoLTQwMCkgKyAnKScpOwphc3NlcnQubWF0Y2goZHJ5Lm91dCwgL3dvdWxkIGRlbGV0ZSAxIGNsYWltXChzXCk6IDExOTk5LywgJ2FuZCBleGFjdGx5IHRoZSBkZWFkIGNsYWltIHdvdWxkIGdvICgnICsgZHJ5Lm91dC5zbGljZSgtNDAwKSArICcpJyk7CmNvbnN0IGRyeUNhbGxzID0gSlNPTi5wYXJzZShmcy5yZWFkRmlsZVN5bmMobG9nLCAndXRmOCcpKTsKYXNzZXJ0LmRlZXBFcXVhbChkcnlDYWxscy5maWx0ZXIoKGMpID0+IGMubWV0aG9kID09PSAnREVMRVRFJyksIFtdLCAnYSBkcnkgcnVuIGRlbGV0ZXMgbm90aGluZycpOwoKLy8gMi4gdGhlIHJlYWwgcnVuIGRlbGV0ZXMgdGhlIGRlYWQgb25lIGFuZCBsZWF2ZXMgdGhlIHRocmVlCmNvbnN0IHJlYWwgPSBydW4oWyctLWNsYWltLWZsb29yJywgJzEyNDAwJ10pOwphc3NlcnQuZXF1YWwocmVhbC5zdGF0dXMsIDAsICd0aGUgc3dlZXAgZXhpdHMgMCAoJyArIHJlYWwub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0Lm1hdGNoKHJlYWwub3V0LCAvZGVsZXRlZCAxIGNsYWltXChzXCksIGNvdWxkIG5vdCBjb25maXJtIDA6IDExOTk5LywgJ2l0IGRlbGV0ZXMgdGhlIGRlYWQgY2xhaW0gKCcgKyByZWFsLm91dC5zbGljZSgtNDAwKSArICcpJyk7CmFzc2VydC5tYXRjaChyZWFsLm91dCwgL3JlZnNcL2NsYWltc1wvXCogYWZ0ZXI6IDQvLCAnYW5kIHRoZSBjb3VudCBhZnRlciBpcyB0aHJlZSAoJyArIHJlYWwub3V0LnNsaWNlKC00MDApICsgJyknKTsKY29uc3QgY2FsbHMgPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhsb2csICd1dGY4JykpOwpjb25zdCBkZWxldGVkID0gY2FsbHMuZmlsdGVyKChjKSA9PiBjLm1ldGhvZCA9PT0gJ0RFTEVURScpLm1hcCgoYykgPT4gYy5wYXRoKTsKYXNzZXJ0LmRlZXBFcXVhbChkZWxldGVkLCBbJy9yZXBvcy9iaGVkYW5pa2hpbGt1bWFyLWNvZGUvdmlkZW8tcGxheWVyL2dpdC9yZWZzL2NsYWltcy8xMTk5OSddLAogICdleGFjdGx5IG9uZSBjbGFpbSBpcyBkZWxldGVkLCBhbmQgaXQgaXMgdGhlIGRlYWQgb25lICgnICsgSlNPTi5zdHJpbmdpZnkoZGVsZXRlZCkgKyAnKScpOwoKLy8gMy4gd2l0aG91dCBhIGZsb29yIHRoZSBzd2VlcCBkZWxldGVzIG5vdGhpbmc6IGEgZmxvb3IgZGVyaXZlZCBmcm9tIG1haW4gY2Fubm90IHNlZSBhIGxhbmUgdGhhdCBoYXMgbm90IHB1c2hlZCB5ZXQKY29uc3Qgbm9mbG9vciA9IHJ1bihbJy0tZHJ5LXJ1biddKTsKYXNzZXJ0LmVxdWFsKG5vZmxvb3Iuc3RhdHVzLCAwLCAnYSBydW4gd2l0aG91dCBhIGZsb29yIGV4aXRzIDAgKCcgKyBub2Zsb29yLm91dC5zbGljZSgtMzAwKSArICcpJyk7CmFzc2VydC5tYXRjaChub2Zsb29yLm91dCwgL25vIC0tY2xhaW0tZmxvb3Igd2FzIGdpdmVuLCBzbyBub3RoaW5nIGlzIGRlbGV0ZWQvLCAnYW5kIGl0IHNheXMgd2h5IGl0IGRlbGV0ZXMgbm90aGluZyAoJyArIG5vZmxvb3Iub3V0LnNsaWNlKC00MDApICsgJyknKTsKYXNzZXJ0LmRvZXNOb3RNYXRjaChub2Zsb29yLm91dCwgL3dvdWxkIGRlbGV0ZS8sICdpdCBkb2VzIG5vdCBldmVuIG5hbWUgYSBkZWxldGlvbiAoJyArIG5vZmxvb3Iub3V0LnNsaWNlKC00MDApICsgJyknKTsKCmNvbnNvbGUubG9nKCdQQVNTIHRoZSBjbGFpbSBzd2VlcCBkZWxldGVzIHRoZSBjbGFpbSBub2JvZHkgY2FuIGhvbGQgYW5kIGxlYXZlcyB0aGUgb25lcyBhIGNvbW1pdCwgYSBicmFuY2ggb3IgdGhlIGxpdmUgd2luZG93IGNvdWxkIHN0aWxsIGJlIHVzaW5nJyk7Cg=='

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13318 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## A claim goes only when nothing can be holding it (2026-12-22)

The desk skips claimed numbers, so a claim nobody will ever use blocks a number forever. At 17:35 tonight 65 claims were on
origin and 36 of them had no commit on main and no branch - which looks like 36 dead lanes and is not: a claim is taken
before a branch is pushed, so the same test that finds dead ones also finds every lane mid-round, including mine.

So the sweep asks three questions instead of one, and deletes a claim only when all three answers say nobody can be holding
it: the number has no commit on main, no branch on the remote names it, and it sits below the live window floor. Anything
with a commit stays, because the number is used. Anything with a branch stays, because a lane is working. Anything at or
above the floor stays, because a lane may be prepping it. Every keeper prints its reason, so the list reads as an argument
rather than a list of survivors.

The floor comes from the caller, not from main, and that is the part main corrected. A floor derived from main's maximum
cannot see a lane that has taken a claim and not pushed yet, and that is exactly how w17's 13268 and 13270 looked tonight:
live rounds, scheduled at 17:40 and 18:05, with a claim and no branch. My first run would have deleted both and freed their
numbers for another lane to take. So the floor is the lowest number a live lane is still scheduled to use, supplied with
`--claim-floor`; without one the sweep lists the claims and deletes nothing, and says why.

The run is still not the ledger's maximum: the ledger carries 88888, 99999
and one real 227939, and taking the maximum would put the floor above every claim in tonight's run and delete a live lane's
number. The run is the highest number that is not more than a thousand above the number below it, which is the test the
allocator already uses to ignore those outliers.

On tonight's refs, with the floor the desk gave me (13267), that is 65 claims, 50 kept and 15 deleted: 12741 12742 12743
12756 12761 12771 12779 12789 12796 12808 12846 12913 12954 12977 12981. The two the derived floor would also have taken,
13268 and 13270, stay because they are above the floor the caller set. The
guard plants one claim of each shape, shows the three keepers untouched, then plants a dead one and shows it goes."""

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
         'tests/fixtures/claim-sweep-stub-13318.py',
         'tests/round13318-the-claim-sweep-keeps-what-a-lane-could-hold.test.cjs',
         'scripts/patch-13318.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13318.py', 'scripts/land-13318.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13318.py', base,
        *[f for f in files if f != 'scripts/patch-13318.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13318.py')
