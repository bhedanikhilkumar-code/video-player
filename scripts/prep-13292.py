#!/usr/bin/env python3
"""Round 13292 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The version rule moves into the gate and a taken tag stops failing a landing that has already happened:

  1. the gate checks the step, not only the shape - the tree's version must be exactly one step above the base's, and a tree
     with no package.json passes;
  2. --fix-version writes the version the rule derives, inside the lock, and prints the from and the to;
  3. publish_release prints MERGED-NOT-TAGGED and finishes as done when the tag is already somebody else's, because the
     merge is on origin by then and only a caveat can be true.

The prep fetches origin/main, resets hard to it and prints the base it applied to, so a base that moved while the gate ran is
not a conflict. The two files this round edits are changed by its own diff rather than by copying whole files in, because
land.py is the file every lane lands through.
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

MARK = 'Round 13292 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the step check is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13292/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the diff did not apply to %s - another round has moved land.py or the 13210 guard, so this '
                         'needs a re-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the version must be one step above the base, --fix-version writes it, and a taken tag is a caveat')

NEW_FILES = {}
NEW_FILES['tests/round13292-the-version-must-be-one-step-above-the-base.test.cjs'] = 'Ly8gUm91bmQgMTMyOTIgKHcxMik6IHJvdW5kIDEzMjEwIGNoZWNrZWQgdGhlIHNoYXBlIG9mIGEgdmVyc2lvbiBhbmQgbm90aGluZyBlbHNlLCBzbyBhIHRyZWUgdGhhdCBrZXB0IGl0cyBiYXNlJ3MgdmVyc2lvbgovLyBsYW5kZWQgLSB3MTkncyAxMzI0OCBtZXJnZWQgY2FycnlpbmcgNDYuOC4wLCB0aGUgc2FtZSB2ZXJzaW9uIGFzIGl0cyBmaXJzdCBwYXJlbnQsIGFuZCB0aGUgbGFuZGluZyB0aGVuIHRyaWVkIHRvIHB1Ymxpc2ggYQovLyB0YWcgdzMgaGFkIGFscmVhZHkgY3V0LiBBIG1lcmdlIHdob3NlIHZlcnNpb24gZXF1YWxzIGl0cyBiYXNlJ3MgY2FuIG5ldmVyIGJlIHJlbGVhc2VkLCBzbyB0aGUgc3RlcCBpcyBjaGVja2VkIGJlZm9yZSB0aGUKLy8gY29tbWl0OiBleGFjdGx5IG9uZSBzdGVwIGFib3ZlIHRoZSBiYXNlLCBvciBhIHJlZnVzYWwgdGhhdCBuYW1lcyB0aGUgdHJlZSwgdGhlIGJhc2UgYW5kIHRoZSB2ZXJzaW9uIHRoZSBydWxlIHNheXMuCi8vIC0tZml4LXZlcnNpb24gd3JpdGVzIHRoZSByaWdodCB2ZXJzaW9uIGluc3RlYWQsIGxvdWRseSwgYW5kIHRoaXMgZ3VhcmQgcGlucyBib3RoIGhhbHZlcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJyk7CgpmdW5jdGlvbiByZXBvKGJhc2VWZXJzaW9uLCB0cmVlVmVyc2lvbikgewogIGNvbnN0IGRpciA9IGZzLm1rZHRlbXBTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3ZlcnN0ZXAtJykpOwogIGNvbnN0IGdpdCA9ICguLi5hKSA9PiBleGVjRmlsZVN5bmMoJ2dpdCcsIGEsIHsgY3dkOiBkaXIsIGVuY29kaW5nOiAndXRmOCcgfSkudHJpbSgpOwogIGdpdCgnaW5pdCcsICctcScpOwogIGdpdCgnY29uZmlnJywgJ3VzZXIuZW1haWwnLCAnZ3VhcmRAZXhhbXBsZS5pbnZhbGlkJyk7CiAgZ2l0KCdjb25maWcnLCAndXNlci5uYW1lJywgJ2d1YXJkJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAncGFja2FnZS5qc29uJyksIEpTT04uc3RyaW5naWZ5KHsgbmFtZTogJ3gnLCB2ZXJzaW9uOiBiYXNlVmVyc2lvbiB9LCBudWxsLCAyKSArICdcbicpOwogIGdpdCgnYWRkJywgJ3BhY2thZ2UuanNvbicpOwogIGdpdCgnY29tbWl0JywgJy1xbScsICd0aGUgYmFzZScpOwogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ3BhY2thZ2UuanNvbicpLCBKU09OLnN0cmluZ2lmeSh7IG5hbWU6ICd4JywgdmVyc2lvbjogdHJlZVZlcnNpb24gfSwgbnVsbCwgMikgKyAnXG4nKTsKICByZXR1cm4geyBkaXIsIGJhc2U6IGdpdCgncmV2LXBhcnNlJywgJ0hFQUQnKSB9Owp9CgpmdW5jdGlvbiBkcml2ZShkaXIsIGJhc2UsIGZpeCwgZGVjbGFyZXMpIHsKICBjb25zdCBzY3JpcHQgPSBgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oImxhbmQiLCAic2NyaXB0cy9sYW5kLnB5IikKbSA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobSkKbS5fREVDTEFSRVNfVkVSU0lPTiA9ICR7ZGVjbGFyZXMgPT09IGZhbHNlID8gIkZhbHNlIiA6ICJUcnVlIn0KY29kZSwgb3V0ID0gMCwgTm9uZQp0cnk6CiAgICBvdXQgPSBtLmNoZWNrX3ZlcnNpb25fc3RlcCgke0pTT04uc3RyaW5naWZ5KGRpcil9LCAke0pTT04uc3RyaW5naWZ5KGJhc2UpfSwgZml4PSR7Zml4ID8gJ1RydWUnIDogJ0ZhbHNlJ30pCmV4Y2VwdCBTeXN0ZW1FeGl0IGFzIGU6CiAgICBjb2RlID0gZS5jb2RlCnByaW50KGpzb24uZHVtcHMoeyJjb2RlIjogY29kZSwgInZlcnNpb24iOiBvdXR9KSkKYDsKICBjb25zdCBmaWxlID0gcGF0aC5qb2luKG9zLnRtcGRpcigpLCAndmVyc3RlcC0nICsgcHJvY2Vzcy5waWQgKyAnLScgKyBNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKDE2KS5zbGljZSgyKSArICcucHknKTsKICBmcy53cml0ZUZpbGVTeW5jKGZpbGUsIHNjcmlwdCk7CiAgY29uc3Qgb3V0ID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgW2ZpbGVdLCB7IGN3ZDogcm9vdCwgZW5jb2Rpbmc6ICd1dGY4JyB9KTsKICByZXR1cm4gSlNPTi5wYXJzZShvdXQudHJpbSgpLnNwbGl0KCdcbicpLnBvcCgpKTsKfQoKLy8gb25lIHN0ZXAgYWJvdmUgdGhlIGJhc2UgcGFzc2VzLCBhbmQgdGhlIHZlcnNpb24gY29tZXMgYmFjawpmb3IgKGNvbnN0IFtiYXNlLCB0cmVlXSBvZiBbWyc0Ni43LjAnLCAnNDYuOC4wJ10sIFsnNDYuOS4wJywgJzQ3LjAuMCddLCBbJzkuOS4wJywgJzEwLjAuMCddXSkgewogIGNvbnN0IHIgPSByZXBvKGJhc2UsIHRyZWUpOwogIGNvbnN0IG91dCA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIGZhbHNlKTsKICBhc3NlcnQuZXF1YWwob3V0LmNvZGUsIDAsIGJhc2UgKyAnIC0+ICcgKyB0cmVlICsgJyBwYXNzZXMgKCcgKyBKU09OLnN0cmluZ2lmeShvdXQpICsgJyknKTsKICBhc3NlcnQuZXF1YWwob3V0LnZlcnNpb24sIHRyZWUsICdhbmQgdGhlIHRyZWUgdmVyc2lvbiBpcyB3aGF0IGl0IHJlYWQgKCcgKyBKU09OLnN0cmluZ2lmeShvdXQpICsgJyknKTsKfQoKLy8gdGhlIHRocmVlIHdheXMgYSByb3VuZCBnZXRzIGl0IHdyb25nIGFsbCByZWZ1c2U6IHRoZSBiYXNlJ3Mgb3duIHZlcnNpb24sIGEgc2tpcHBlZCBzdGVwLCBhbmQgYSB3cm9uZyBtYWpvcgpmb3IgKGNvbnN0IFtiYXNlLCB0cmVlXSBvZiBbWyc0Ni44LjAnLCAnNDYuOC4wJ10sIFsnNDYuNy4wJywgJzQ2LjkuMCddLCBbJzQ2LjcuMCcsICc0Ny4wLjAnXV0pIHsKICBjb25zdCByID0gcmVwbyhiYXNlLCB0cmVlKTsKICBjb25zdCBvdXQgPSBkcml2ZShyLmRpciwgci5iYXNlLCBmYWxzZSk7CiAgYXNzZXJ0LmVxdWFsKG91dC5jb2RlLCA2LCBiYXNlICsgJyAtPiAnICsgdHJlZSArICcgcmVmdXNlcyB3aXRoIGV4aXQgNiAoJyArIEpTT04uc3RyaW5naWZ5KG91dCkgKyAnKScpOwp9CgovLyAtLWZpeC12ZXJzaW9uIHdyaXRlcyB0aGUgdmVyc2lvbiB0aGUgcnVsZSBkZXJpdmVzLCBhbmQgdGhlIHRyZWUgdGhlbiBwYXNzZXMgd2l0aG91dCB0aGUgZmxhZwp7CiAgY29uc3QgciA9IHJlcG8oJzQ2LjguMCcsICc0Ni44LjAnKTsKICBjb25zdCBmaXhlZCA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIHRydWUpOwogIGFzc2VydC5lcXVhbChmaXhlZC5jb2RlLCAwLCAnLS1maXgtdmVyc2lvbiBkb2VzIG5vdCByZWZ1c2UgKCcgKyBKU09OLnN0cmluZ2lmeShmaXhlZCkgKyAnKScpOwogIGFzc2VydC5lcXVhbChmaXhlZC52ZXJzaW9uLCAnNDYuOS4wJywgJ2FuZCBpdCB3cml0ZXMgdGhlIHN0ZXAgYWJvdmUgdGhlIGJhc2UgKCcgKyBKU09OLnN0cmluZ2lmeShmaXhlZCkgKyAnKScpOwogIGNvbnN0IHdyaXR0ZW4gPSBKU09OLnBhcnNlKGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4oci5kaXIsICdwYWNrYWdlLmpzb24nKSwgJ3V0ZjgnKSkudmVyc2lvbjsKICBhc3NlcnQuZXF1YWwod3JpdHRlbiwgJzQ2LjkuMCcsICd0aGUgZmlsZSBvbiBkaXNrIGNhcnJpZXMgaXQgKCcgKyB3cml0dGVuICsgJyknKTsKICBjb25zdCBhZnRlciA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIGZhbHNlKTsKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuY29kZSwgMCwgJ2FuZCB0aGUgdHJlZSBwYXNzZXMgd2l0aG91dCB0aGUgZmxhZyBub3cgKCcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikgKyAnKScpOwp9CgovLyBhIGxhbmRpbmcgdGhhdCBkb2VzIG5vdCBkZWNsYXJlIHBhY2thZ2UuanNvbiBpcyBub3Qgc2V0dGluZyBhIHZlcnNpb246IGl0IHdhcm5zIGluc3RlYWQgb2YgcmVmdXNpbmcsIGJlY2F1c2UgdGhhdCBpcyB3aGF0Ci8vIGV2ZXJ5IHByb2JlIGxhbmRpbmcgaW4gdGhlIGZpeHR1cmUgcmVwb3NpdG9yaWVzIGlzLCBhbmQgYSB3YXJuaW5nIGlzIHRoZSBob25lc3QgdGhpbmcgZm9yIGEgcmVhbCByb3VuZCB0aGF0IGZvcmdvdAp7CiAgY29uc3QgciA9IHJlcG8oJzQ2LjguMCcsICc0Ni44LjAnKTsKICBjb25zdCBvdXQgPSBkcml2ZShyLmRpciwgci5iYXNlLCBmYWxzZSwgZmFsc2UpOwogIGFzc2VydC5lcXVhbChvdXQuY29kZSwgMCwgJ2EgbGFuZGluZyB0aGF0IGRlY2xhcmVzIG5vIHBhY2thZ2UuanNvbiBpcyB3YXJuZWQsIG5vdCByZWZ1c2VkICgnICsgSlNPTi5zdHJpbmdpZnkob3V0KSArICcpJyk7CiAgYXNzZXJ0LmVxdWFsKG91dC52ZXJzaW9uLCAnNDYuOC4wJywgJ2FuZCBpdCBrZWVwcyB0aGUgdmVyc2lvbiB0aGUgdHJlZSBjYXJyaWVzICgnICsgSlNPTi5zdHJpbmdpZnkob3V0KSArICcpJyk7Cn0KCmNvbnNvbGUubG9nKCdQQVNTIHRoZSB2ZXJzaW9uIG11c3QgYmUgZXhhY3RseSBvbmUgc3RlcCBhYm92ZSB0aGUgYmFzZSwgYW5kIC0tZml4LXZlcnNpb24gd3JpdGVzIGl0IHdoZW4gYSBsYW5lIGFza3MnKTsK'
NEW_FILES['tests/round13292-a-taken-tag-is-a-caveat-not-a-failure.test.cjs'] = 'Ly8gUm91bmQgMTMyOTIgKHcxMik6IHcxOSdzIDEzMjQ4IG1lcmdlZCBjbGVhbmx5IGF0IDQ3MDAyMzkwIGFuZCB0aGVuIHJlcG9ydGVkIGEgZmFpbHVyZSwgYmVjYXVzZSB0aGUgdmVyc2lvbiBpdCBjYXJyaWVkIHdhcwovLyBpdHMgYmFzZSdzIGFuZCB0aGUgdGFnIGl0IHRyaWVkIHRvIHB1Ymxpc2ggd2FzIHczJ3MuIE9uY2UgdGhlIG1lcmdlIGlzIG9uIG9yaWdpbiB0aGUgbGFuZGluZyBoYXMgaGFwcGVuZWQ6IGEgdGFrZW4gdGFnIGlzIGEKLy8gY2F2ZWF0LCBwcmludGVkIHdpdGggdGhlIGNvbW1pdCB0aGF0IGhvbGRzIGl0LCBhbmQgdGhlIGxhbmRpbmcgZmluaXNoZXMgYXMgZG9uZS4gQSBsYW5lIHRoYXQgcmVhZHMgImFib3J0ZWQiIGFmdGVyIGEgZ29vZAovLyBtZXJnZSByZS1sYW5kcyB0aGUgcm91bmQsIHdoaWNoIGlzIHdvcnNlIHRoYW4gYSBtZXJnZSB3aXRoIGFuIHVudGFnZ2VkIHZlcnNpb24uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IGV4ZWNGaWxlU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBvcyA9IHJlcXVpcmUoJ25vZGU6b3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3Qgcm9vdCA9IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBzdHViID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJ2ZpeHR1cmVzJywgJ3JlbGVhc2Utc3R1Yi0xMzIxMC5weScpOwpjb25zdCBNRVJHRSA9ICdjJy5yZXBlYXQoNDApOwoKZnVuY3Rpb24gZHJpdmUoZW52KSB7CiAgY29uc3QgbG9nID0gcGF0aC5qb2luKG9zLnRtcGRpcigpLCAnY2F2ZWF0LScgKyBwcm9jZXNzLnBpZCArICctJyArIE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMTYpLnNsaWNlKDIpICsgJy5qc29uJyk7CiAgY29uc3Qgc2NyaXB0ID0gYAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIG9zCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbigibGFuZCIsICJzY3JpcHRzL2xhbmQucHkiKQptID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShtKQpjb2RlLCB0YWcgPSAwLCBOb25lCnRyeToKICAgIHRhZyA9IG0ucHVibGlzaF9yZWxlYXNlKCJ0b2siLCAiJHtNRVJHRX0iKQpleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgY29kZSA9IGUuY29kZQpjYWxscyA9IGpzb24ubG9hZChvcGVuKCR7SlNPTi5zdHJpbmdpZnkobG9nKX0pKSBpZiBvcy5wYXRoLmV4aXN0cygke0pTT04uc3RyaW5naWZ5KGxvZyl9KSBlbHNlIFtdCnByaW50KGpzb24uZHVtcHMoeyJjb2RlIjogY29kZSwgInRhZyI6IHRhZywgImNhbGxzIjogY2FsbHN9KSkKYDsKICBjb25zdCBmaWxlID0gcGF0aC5qb2luKG9zLnRtcGRpcigpLCAnY2F2ZWF0LScgKyBwcm9jZXNzLnBpZCArICctJyArIE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMTYpLnNsaWNlKDIpICsgJy5weScpOwogIGZzLndyaXRlRmlsZVN5bmMoZmlsZSwgc2NyaXB0KTsKICBjb25zdCBvdXQgPSBleGVjRmlsZVN5bmMoJ3B5dGhvbjMnLCBbZmlsZV0sIHsKICAgIGN3ZDogcm9vdCwgZW5jb2Rpbmc6ICd1dGY4JywKICAgIGVudjogT2JqZWN0LmFzc2lnbih7fSwgcHJvY2Vzcy5lbnYsIHsgVlBfTEFORF9BUElfU1RVQjogc3R1YiwgVlBfUkVMX0xPRzogbG9nIH0sIGVudiB8fCB7fSksCiAgfSk7CiAgcmV0dXJuIEpTT04ucGFyc2Uob3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7Cn0KCi8vIHRoZSB0YWcgaXMgYWxyZWFkeSBzb21lYm9keSBlbHNlJ3M6IHRoZSBsYW5kaW5nIGRvZXMgbm90IGZhaWwsIGl0IHNheXMgc28sIGFuZCBpdCBwdWJsaXNoZXMgbm90aGluZwpjb25zdCB0YWtlbiA9IGRyaXZlKHsgVlBfUkVMX1RBR19FWElTVFM6ICcxJywgVlBfUkVMX1ZFUlNJT046ICc0Ni44LjAnIH0pOwphc3NlcnQuZXF1YWwodGFrZW4uY29kZSwgMCwgJ2EgdGFrZW4gdGFnIGRvZXMgbm90IGZhaWwgdGhlIGxhbmRpbmcgKCcgKyBKU09OLnN0cmluZ2lmeSh0YWtlbi5jb2RlKSArICcpJyk7CmFzc2VydC5lcXVhbCh0YWtlbi50YWcsIG51bGwsICdhbmQgbm90aGluZyBpcyBwdWJsaXNoZWQgKCcgKyBKU09OLnN0cmluZ2lmeSh0YWtlbi50YWcpICsgJyknKTsKY29uc3Qgd3JpdGVzID0gdGFrZW4uY2FsbHMuZmlsdGVyKChjKSA9PiBjLm1ldGhvZCA9PT0gJ1BPU1QnKTsKYXNzZXJ0LmRlZXBFcXVhbCh3cml0ZXMsIFtdLCAnbm8gdGFnIG9iamVjdCwgbm8gcmVmIGFuZCBubyBkaXNwYXRjaCBpcyBjcmVhdGVkICgnICsgSlNPTi5zdHJpbmdpZnkod3JpdGVzKSArICcpJyk7CgovLyBhbmQgdGhlIGZyZWUgY2FzZSBzdGlsbCBwdWJsaXNoZXMsIHNvIHRoZSBjYXZlYXQgcGF0aCBoYXMgbm90IHN3YWxsb3dlZCB0aGUgd29ya2luZyBvbmUKY29uc3QgZnJlZSA9IGRyaXZlKHsgVlBfUkVMX1ZFUlNJT046ICc0Ni45LjAnIH0pOwphc3NlcnQuZXF1YWwoZnJlZS5jb2RlLCAwLCAnYSBmcmVlIHRhZyBwdWJsaXNoZXMgYW5kIGV4aXRzIDAgKCcgKyBKU09OLnN0cmluZ2lmeShmcmVlLmNvZGUpICsgJyknKTsKYXNzZXJ0LmVxdWFsKGZyZWUudGFnLCAndjQ2LjknLCAnd2l0aCB0aGUgdGFnIHRoZSB2ZXJzaW9uIG5hbWVzICgnICsgSlNPTi5zdHJpbmdpZnkoZnJlZS50YWcpICsgJyknKTsKCmNvbnNvbGUubG9nKCdQQVNTIGEgdGFrZW4gdGFnIGlzIGEgY2F2ZWF0IG9uIGEgbWVyZ2UgdGhhdCBhbHJlYWR5IGhhcHBlbmVkLCBhbmQgYSBmcmVlIHRhZyBzdGlsbCBwdWJsaXNoZXMnKTsK'

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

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

SECTION = """
## The version rule moves into the gate, and a merge that merged is done (2026-12-22)

Round 13210 gave the landing a version-shape check. It checked the shape and nothing else, so a tree that kept its base's
version passed: w19's 13248 merged at 47002390 carrying 46.8.0, the same version as its first parent, and then tried to
publish v46.8, which w3's 13265 landing had already cut at c05b424b. The merge was fine. The report said the landing failed,
and a lane that reads that re-lands a round that is already on main.

Since then w19's 13291 put a version check in front of the push: a landing whose version is already tagged is refused
while the tree is untouched, which is the right place for that answer, and it is why the caveat below is now the
fallback for the race between that check and the publish rather than the everyday path. w4's 13310 also moved the
release gate into maybe_publish_release(tok, merge_sha, files), so a landing that declares no version skips the release
instead of dying with a NameError after the merge. Neither of those checks the step, which is what this round adds.

Two changes. The gate now checks the step and not only the shape: the tree's version must be exactly one step above the
base's, rolling to the next major after .9, and a tree with no package.json still passes. A round that keeps its base's
version, skips a step, or jumps a major is refused before the commit, and the refusal names the tree's version, the base's,
and the version the rule derives. `--fix-version` writes that version inside the lock instead, and says so loudly: the from,
the to, and the fact that this landing wrote it. It is not the default because a landing that rewrites a lane's version
silently hides the mistake that produced it.

The step check applies only to a landing that declares package.json. A landing that does not is not setting a version, and
the probe rounds the landing guards drive are exactly that case; refusing them would turn a guard red over a file it never
meant to write. Those landings get a warning that the merge will carry its base's version and that version cannot be
released, which is the honest thing to say to a real round that forgot to bump.

A tag that is already published is now a caveat on a merge that has happened, not a failure of it. `publish_release` prints
`MERGED-NOT-TAGGED` with the tag, the commit that holds it and the fact that the backfill owns the version, publishes
nothing, and the landing finishes as done with exit 0. Exit 7 was the old answer and it was wrong for the same reason: after
the merge, the landing has happened, so only a caveat can be true. With 13291 in front of the push this is the race
path, not the common one, and it is exactly the path a lane meets when the older land.py is the one running its own
landing. The two guards are
`round13292-the-version-must-be-one-step-above-the-base` and `round13292-a-taken-tag-is-a-caveat-not-a-failure`, and the
older `round13210-a-landing-publishes-its-tag` now asserts the caveat where it used to assert the refusal."""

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

files = ['scripts/land.py', 'package.json',
         'tests/round13210-a-landing-publishes-its-tag.test.cjs',
         'tests/round13292-the-version-must-be-one-step-above-the-base.test.cjs',
         'tests/round13292-a-taken-tag-is-a-caveat-not-a-failure.test.cjs',
         'scripts/patch-13292.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13292.py', 'scripts/land-13292.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13292.py', base,
        *[f for f in files if f != 'scripts/patch-13292.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13292.py')
