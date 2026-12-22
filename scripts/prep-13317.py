#!/usr/bin/env python3
"""Round 13317 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

A tooling round declares no version, and the landing now says so rather than trusting a prep to remember:

  1. a landing that declares package.json but whose changed set carries no player source is refused before the commit;
  2. a round that declares itself tooling with --tooling and carries package.json anyway is refused as a contradiction;
  3. a tooling round that declares nothing prints that it is tooling, and a round that does carry a player file derives its
     version exactly as before.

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

MARK = 'Round 13317 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the tooling rule is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13317/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('a tooling change declares no version, and a tooling round cannot declare one')

NEW_FILES = {}
NEW_FILES['tests/round13317-a-tooling-change-carries-no-version.test.cjs'] = 'Ly8gUm91bmQgMTMzMTcgKHcxMik6ICJ0b29saW5nIGRlY2xhcmVzIG5vIHZlcnNpb24iIHdhcyBhIGhhYml0IGluIGEgcHJlcCwgbm90IGEgcnVsZSBpbiB0aGUgbGFuZGluZywgYW5kIHRvZGF5IGl0IGZhaWxlZAovLyB0aGUgd2F5IGEgaGFiaXQgZG9lcyAtIGV2ZXJ5IHRvb2xpbmcgcm91bmQgdGhpcyBsYW5lIGxhbmRlZCBjYXJyaWVkIGEgdmVyc2lvbiwgYW5kIHR3byBvZiB0aGVtICh2NDkuMCBvbiBhIG5vdGUtb25seSByb3VuZAovLyBhbmQgdjQ5LjMgb24gMTMyOTIpIGN1dCB0YWdzIHRoYXQgbWVhbiBub3RoaW5nLiBUaGUgZ2F0ZSBub3cgcmVmdXNlcyBib3RoIHNoYXBlcyBieSBuYW1lOiBhIGNoYW5nZWQgc2V0IHdpdGggbm8gcGxheWVyCi8vIHNvdXJjZSBpbiBpdCBtYXkgbm90IGRlY2xhcmUgcGFja2FnZS5qc29uLCBhbmQgYSByb3VuZCB0aGF0IHNheXMgaXQgaXMgdG9vbGluZyBtYXkgbm90IGRlY2xhcmUgb25lIGVpdGhlci4gQSBjaGFuZ2UgdGhhdAovLyByZWFsbHkgZG9lcyB0b3VjaCB0aGUgcGxheWVyIHN0aWxsIGRlcml2ZXMgaXRzIHZlcnNpb24gLSB0aGF0IGNvbnRyb2wgaXMgaGVyZSBzbyB0aGUgcnVsZSBjYW5ub3QgcXVpZXRseSBlYXQgYSByZWFsIHJvdW5kLgovLyBUaGUgc3VyZmFjZSBpcyBkZXJpdmVkIGJ5IGludmVyc2lvbiwgbm90IGxpc3RlZDogYSBQYWdlcyBwcm9qZWN0IHdpdGggbm8gYnVpbGQgc3RlcCBzZXJ2ZXMgdGhlIHJlcG9zaXRvcnkgcm9vdCwgc28gYQovLyBwYXRoIGlzIHRvb2xpbmcgb25seSB3aGVuIGl0IHNpdHMgdW5kZXIgYSB0b29saW5nIGRpcmVjdG9yeSBvciBpcyBhIHJvb3QgZmlsZSBvbmx5IGRldmVsb3BlcnMgcmVhZC4gQSBuZXcgZGlyZWN0b3J5IGlzCi8vIHZpc2libGUgdW50aWwgc29tZW9uZSBzYXlzIG90aGVyd2lzZSwgd2hpY2ggaXMgdGhlIGRpcmVjdGlvbiB0aGF0IGNvc3RzIGEgdmVyc2lvbiBpbnN0ZWFkIG9mIGEgbWVhbmluZ2xlc3MgdGFnLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBleGVjRmlsZVN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgTEFORCA9IHByb2Nlc3MuZW52LlZQX0xBTkRfUFkgfHwgcGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmZ1bmN0aW9uIHJlcG8oYmFzZVZlcnNpb24sIHRyZWVWZXJzaW9uKSB7CiAgY29uc3QgZGlyID0gZnMubWtkdGVtcFN5bmMocGF0aC5qb2luKG9zLnRtcGRpcigpLCAndG9vbGluZy0nKSk7CiAgY29uc3QgZ2l0ID0gKC4uLmEpID0+IGV4ZWNGaWxlU3luYygnZ2l0JywgYSwgeyBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JyB9KS50cmltKCk7CiAgZ2l0KCdpbml0JywgJy1xJyk7CiAgZ2l0KCdjb25maWcnLCAndXNlci5lbWFpbCcsICdndWFyZEBleGFtcGxlLmludmFsaWQnKTsKICBnaXQoJ2NvbmZpZycsICd1c2VyLm5hbWUnLCAnZ3VhcmQnKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdwYWNrYWdlLmpzb24nKSwgSlNPTi5zdHJpbmdpZnkoeyBuYW1lOiAneCcsIHZlcnNpb246IGJhc2VWZXJzaW9uIH0sIG51bGwsIDIpICsgJ1xuJyk7CiAgZ2l0KCdhZGQnLCAncGFja2FnZS5qc29uJyk7CiAgZ2l0KCdjb21taXQnLCAnLXFtJywgJ3RoZSBiYXNlJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAncGFja2FnZS5qc29uJyksIEpTT04uc3RyaW5naWZ5KHsgbmFtZTogJ3gnLCB2ZXJzaW9uOiB0cmVlVmVyc2lvbiB9LCBudWxsLCAyKSArICdcbicpOwogIHJldHVybiB7IGRpciwgYmFzZTogZ2l0KCdyZXYtcGFyc2UnLCAnSEVBRCcpIH07Cn0KCmZ1bmN0aW9uIGRyaXZlKGRpciwgYmFzZSwgeyBmaWxlcywgZGVjbGFyZXMsIHRvb2xpbmcgfSkgewogIGNvbnN0IHNjcmlwdCA9IGAKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBqc29uCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbigibGFuZCIsICR7SlNPTi5zdHJpbmdpZnkoTEFORCl9KQptID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShtKQptLl9ERUNMQVJFU19WRVJTSU9OID0gJHtkZWNsYXJlcyA/ICdUcnVlJyA6ICdGYWxzZSd9Cm0uX0ZJTEVTID0gJHtKU09OLnN0cmluZ2lmeShmaWxlcyl9Cm0uX1RPT0xJTkcgPSAke3Rvb2xpbmcgPyAnVHJ1ZScgOiAnRmFsc2UnfQpjb2RlLCBvdXQgPSAwLCBOb25lCnRyeToKICAgIG91dCA9IG0uY2hlY2tfdmVyc2lvbl9zdGVwKCR7SlNPTi5zdHJpbmdpZnkoZGlyKX0sICR7SlNPTi5zdHJpbmdpZnkoYmFzZSl9KQpleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgY29kZSA9IGUuY29kZQpwcmludChqc29uLmR1bXBzKHsiY29kZSI6IGNvZGUsICJ2ZXJzaW9uIjogb3V0fSkpCmA7CiAgY29uc3QgZmlsZSA9IHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3Rvb2xpbmctJyArIHByb2Nlc3MucGlkICsgJy0nICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygxNikuc2xpY2UoMikgKyAnLnB5Jyk7CiAgZnMud3JpdGVGaWxlU3luYyhmaWxlLCBzY3JpcHQpOwogIGNvbnN0IG91dCA9IGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFtmaWxlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcgfSk7CiAgY29uc3QganNvbiA9IEpTT04ucGFyc2Uob3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7CiAganNvbi5zdGRlcnIgPSBvdXQ7CiAgcmV0dXJuIGpzb247Cn0KCmNvbnN0IFRPT0xJTkdfU0VUID0gWydzY3JpcHRzL2xhbmQucHknLCAnZG9jcy9sYW5lLW5vdGVzL2xhdW5jaGluZy5tZCcsICd0ZXN0cy9yb3VuZDEzMzE3LXgudGVzdC5janMnXTsKY29uc3QgVE9PTElOR19NRVRBREFUQSA9IFsncGFja2FnZS5qc29uJywgJ1JFQURNRS5tZCcsICdyb3VuZHMvTlVNQkVSUy5tZCcsICcuZ2l0aHViL3dvcmtmbG93cy9jaS55bWwnXTsKCi8vIDEuIGEgdG9vbGluZy1zaGFwZWQgY2hhbmdlIHRoYXQgZGVjbGFyZXMgYSB2ZXJzaW9uIGlzIHJlZnVzZWQsIGFuZCB0aGUgcmVmdXNhbCBuYW1lcyB3aGF0IGlzIG1pc3NpbmcKewogIGNvbnN0IHIgPSByZXBvKCc0OS4zLjAnLCAnNDkuNC4wJyk7CiAgY29uc3Qgb3V0ID0gZHJpdmUoci5kaXIsIHIuYmFzZSwgeyBmaWxlczogVE9PTElOR19TRVQsIGRlY2xhcmVzOiB0cnVlLCB0b29saW5nOiBmYWxzZSB9KTsKICBhc3NlcnQuZXF1YWwob3V0LmNvZGUsIDYsICdhIHRvb2xpbmcgY2hhbmdlIHRoYXQgZGVjbGFyZXMgcGFja2FnZS5qc29uIGlzIHJlZnVzZWQgKCcgKyBKU09OLnN0cmluZ2lmeShvdXQuY29kZSkgKyAnKScpOwogIGFzc2VydC5tYXRjaChvdXQuc3RkZXJyLCAvbm90aGluZyBpbiBpdHMgY2hhbmdlZCBzZXQgaXMgYSBmaWxlIGEgcGVyc29uIHVzaW5nIHRoZSBwbGF5ZXIgY2FuIHNlZS8sCiAgICAnYW5kIGl0IHNheXMgd2hpY2ggY29uZGl0aW9uIGZhaWxlZCAoJyArIG91dC5zdGRlcnIuc2xpY2UoLTMwMCkgKyAnKScpOwp9CgovLyAyLiBhIHJvdW5kIHRoYXQgc2F5cyBpdCBpcyB0b29saW5nIGFuZCBkZWNsYXJlcyBhIHZlcnNpb24gYW55d2F5IGlzIHJlZnVzZWQsIGJ5IHRoZSBvdGhlciBuYW1lCnsKICBjb25zdCByID0gcmVwbygnNDkuMy4wJywgJzQ5LjQuMCcpOwogIGNvbnN0IG91dCA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIHsgZmlsZXM6IFRPT0xJTkdfU0VULCBkZWNsYXJlczogdHJ1ZSwgdG9vbGluZzogdHJ1ZSB9KTsKICBhc3NlcnQuZXF1YWwob3V0LmNvZGUsIDYsICctLXRvb2xpbmcgd2l0aCBwYWNrYWdlLmpzb24gaXMgcmVmdXNlZCAoJyArIEpTT04uc3RyaW5naWZ5KG91dC5jb2RlKSArICcpJyk7CiAgYXNzZXJ0Lm1hdGNoKG91dC5zdGRlcnIsIC9kZWNsYXJlZCB0b29saW5nIFwoLS10b29saW5nXCkgYW5kIGl0IGRlY2xhcmVzIHBhY2thZ2VcLmpzb24gYW55d2F5LywKICAgICdhbmQgdGhlIHJlZnVzYWwgbmFtZXMgdGhlIGNvbnRyYWRpY3Rpb24gKCcgKyBvdXQuc3RkZXJyLnNsaWNlKC0zMDApICsgJyknKTsKfQoKLy8gMmIuIHJvb3QgbWV0YWRhdGEgaXMgdG9vbGluZyB0b28sIHNvIGEgcm91bmQgdGhhdCBvbmx5IHRvdWNoZXMgaXQgYW5kIGRlY2xhcmVzIGEgdmVyc2lvbiBpcyByZWZ1c2VkIHRoZSBzYW1lIHdheQp7CiAgY29uc3QgciA9IHJlcG8oJzQ5LjMuMCcsICc0OS40LjAnKTsKICBjb25zdCBvdXQgPSBkcml2ZShyLmRpciwgci5iYXNlLCB7IGZpbGVzOiBUT09MSU5HX01FVEFEQVRBLCBkZWNsYXJlczogdHJ1ZSwgdG9vbGluZzogZmFsc2UgfSk7CiAgYXNzZXJ0LmVxdWFsKG91dC5jb2RlLCA2LCAnYSByb3VuZCB0b3VjaGluZyBvbmx5IHJvb3QgbWV0YWRhdGEgYW5kIGRlY2xhcmluZyBhIHZlcnNpb24gaXMgcmVmdXNlZCAoJyArIEpTT04uc3RyaW5naWZ5KG91dC5jb2RlKSArICcpJyk7Cn0KCi8vIDMuIGEgdG9vbGluZyByb3VuZCB0aGF0IGRlY2xhcmVzIG5vIHZlcnNpb24gcGFzc2VzLCBhbmQgc2F5cyBzbyByYXRoZXIgdGhhbiB3YXJuaW5nCnsKICBjb25zdCByID0gcmVwbygnNDkuMy4wJywgJzQ5LjMuMCcpOwogIGNvbnN0IG91dCA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIHsgZmlsZXM6IFRPT0xJTkdfU0VULCBkZWNsYXJlczogZmFsc2UsIHRvb2xpbmc6IHRydWUgfSk7CiAgYXNzZXJ0LmVxdWFsKG91dC5jb2RlLCAwLCAnYSB0b29saW5nIHJvdW5kIHdpdGggbm8gdmVyc2lvbiBwYXNzZXMgKCcgKyBKU09OLnN0cmluZ2lmeShvdXQpICsgJyknKTsKICBhc3NlcnQubWF0Y2gob3V0LnN0ZGVyciwgL3RoaXMgcm91bmQgaXMgdG9vbGluZyBcKC0tdG9vbGluZ1wpOiBpdCBkZWNsYXJlcyBubyBwYWNrYWdlXC5qc29uLywKICAgICdhbmQgdGhlIGxhbmRpbmcgc2F5cyBpdCBpcyB0b29saW5nICgnICsgb3V0LnN0ZGVyci5zbGljZSgtMzAwKSArICcpJyk7CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChvdXQuc3RkZXJyLCAvV0FSTklORyB0aGlzIGxhbmRpbmcgZG9lcyBub3QgZGVjbGFyZSBwYWNrYWdlXC5qc29uLywKICAgICd3aXRob3V0IHRoZSB3YXJuaW5nIGEgZm9yZ290dGVuIHZlcnNpb24gd291bGQgZ2V0ICgnICsgb3V0LnN0ZGVyci5zbGljZSgtMzAwKSArICcpJyk7Cn0KCi8vIDQuIHRoZSBjb250cm9sOiBhIGNoYW5nZSBhIHBlcnNvbiBjb3VsZCBzZWUgZGVyaXZlcyBpdHMgdmVyc2lvbiBleGFjdGx5IGFzIGJlZm9yZS4gVGhlIGxpc3QgaXMgZGVsaWJlcmF0ZWx5IHdpZGVyIHRoYW4gdGhlCi8vIGZpbGVzIGEgcGxheWVyIGNoYW5nZSB1c3VhbGx5IHRvdWNoZXM6IHRoZSBidWlsZCBvdXRwdXQsIHRoZSBQYWdlcyBjb25maWcsIGEgc2VydmVyIHBhdGggYW5kIGFuIHVua25vd24gZGlyZWN0b3J5IGFyZSBhbGwKLy8gdmlzaWJsZSwgd2hpY2ggaXMgdGhlIGNvbnNlcnZhdGl2ZSBkaXJlY3Rpb24KZm9yIChjb25zdCBzZXJ2ZWQgb2YgWydpbmRleC5odG1sJywgJ2FwcC0xLjUyMzIxMzY2M2IuanMnLCAnYXNzZXRzLzMtZGVtby5naWYnLCAnZGlzdC92aWRlby1wbGF5ZXIvaW5kZXguaHRtbCcsCiAgICAgICAgICAgICAgICAgICAgICAnX2hlYWRlcnMnLCAnX3JlZGlyZWN0cycsICdzZXJ2ZXIveC5qcycsICduZXdkaXIvdGhpbmcudHh0J10pIHsKICBjb25zdCByID0gcmVwbygnNDkuMy4wJywgJzQ5LjQuMCcpOwogIGNvbnN0IG91dCA9IGRyaXZlKHIuZGlyLCByLmJhc2UsIHsgZmlsZXM6IFtzZXJ2ZWQsICdzY3JpcHRzL2xhbmQucHknXSwgZGVjbGFyZXM6IHRydWUsIHRvb2xpbmc6IGZhbHNlIH0pOwogIGFzc2VydC5lcXVhbChvdXQuY29kZSwgMCwgJ2Egcm91bmQgY2FycnlpbmcgJyArIHNlcnZlZCArICcgZGVyaXZlcyBpdHMgdmVyc2lvbiAoJyArIEpTT04uc3RyaW5naWZ5KG91dCkgKyAnKScpOwogIGFzc2VydC5lcXVhbChvdXQudmVyc2lvbiwgJzQ5LjQuMCcsICdhbmQgaXQgaXMgdGhlIHN0ZXAgYWJvdmUgdGhlIGJhc2UgKCcgKyBKU09OLnN0cmluZ2lmeShvdXQpICsgJyknKTsKfQoKY29uc29sZS5sb2coJ1BBU1MgYSB0b29saW5nIGNoYW5nZSBkZWNsYXJlcyBubyB2ZXJzaW9uLCBhIHRvb2xpbmcgcm91bmQgY2Fubm90IGRlY2xhcmUgb25lLCBhbmQgYSByb3VuZCB0aGF0IHRvdWNoZXMgdGhlIHBsYXllciBzdGlsbCBnZXRzIGl0cyB2ZXJzaW9uJyk7Cg=='

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13317 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## A tooling round declares no version, and the landing says so (2026-12-22)

Two rounds today cut tags that meant nothing: v49.0 on a note-only round and v49.3 on 13292, both tooling. The rule was
already the right one - a version is a new function - but it lived in a prep as a habit, and a habit is only as good as the
prep that remembers it. So it moves into the gate, where every landing passes, and it refuses in two directions by name.

The first refusal: a landing that declares package.json but whose changed set carries no player source is refused before the
commit. The surface is derived rather than listed, because a list answers the narrower question of what a player change
usually touches. This Pages project has no build step - no wrangler.toml, no _routes.json, no workflow that says otherwise -
so it serves the repository root, and everything in that tree is visible unless it is plainly tooling: `scripts/`, `tests/`,
`docs/`, `rounds/`, `.github/`, and the root files only developers read. That makes `dist/` visible, `_headers` and
`_redirects` visible, and any directory nobody has seen before visible until someone says otherwise. A wrong "this is
visible" costs a version; a wrong "this is tooling" is what cut v49.0 and v49.3, so the rule is written to make only the
first mistake.

The second: a round that declares itself tooling with `--tooling` and carries package.json anyway is refused as a
contradiction. Both cannot be true, so the refusal says to drop one or the other rather than picking for the lane.

Both refusals name the condition that failed, not only the exit code, and a tooling round that declares nothing prints that it
is tooling instead of the warning a forgotten version used to get. The control matters as much as the refusals: a round whose
changed set does carry a player file derives its version exactly as before, and the guard drives that case too, so the rule
cannot quietly eat a repair that really does touch the player.

The guard is red on the base for the right reason. On the tree before this round, a tooling-shaped change that declares
package.json returns its version and lands; v49.0 and v49.3 are the two merges that say so."""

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
         'tests/round13292-the-version-must-be-one-step-above-the-base.test.cjs',
         'tests/round13317-a-tooling-change-carries-no-version.test.cjs',
         'scripts/patch-13317.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13317.py', 'scripts/land-13317.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13317.py', base,
        *[f for f in files if f != 'scripts/patch-13317.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13317.py')
