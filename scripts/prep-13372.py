#!/usr/bin/env python3
"""Round 13372 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

The beat decides whether a lock holder is dead: a merged round whose claim is gone may shorten the wait to one beat and no
lower, because a landing keeps working for up to 150 s after its merge while still holding the lock. And a release deletes
only a lock that names this run, so a lane whose lock was broken cannot delete the next holder's lock on its way out.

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

MARK = 'Round 13372 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the lock rule is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13372/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the beat decides whether a lock holder is dead, and a release leaves another run\'s lock alone')

NEW_FILES = {}
NEW_FILES['tests/round13372-a-live-holder-is-not-declared-dead.test.cjs'] = 'Ly8gUm91bmQgMTMzNjIgKHcxMik6IHRoZSBsYW5kaW5nIGxvY2sncyBhYmFuZG9ubWVudCBydWxlIGNhbGxlZCBhIGxpdmUgaG9sZGVyIGRlYWQuIEEgbGFuZGluZyByZWxlYXNlcyBpdHMgY2xhaW0gcmlnaHQgYWZ0ZXIKLy8gaXRzIG1lcmdlIGFuZCB0aGVuIGtlZXBzIHdvcmtpbmcgZm9yIHVwIHRvIDE1MCBzIC0gYnJhbmNoIGRlbGV0ZSwgcGFnZXMgd2F0Y2ggLSBzdGlsbCBob2xkaW5nIHRoZSBsb2NrLCBzbyBmb3IgdGhhdCB3aG9sZQovLyB3aW5kb3cgZXZlcnkgd2FpdGluZyBsYW5lIGNvbXB1dGVkIHJvdW5kX21lcmdlZD1UcnVlIGFuZCBicm9rZSB0aGUgcmVmICJ3aGF0ZXZlciB0aGUgYmVhdCBzYXlzIi4gdzEzIGhlbGQgMjE6Mjc6MzIgdG8KLy8gMjE6Mjk6MjggdG9uaWdodCBhbmQgdzE3J3MgbWVyZ2UgYXQgMjE6Mjk6MjYgd2FzIGluc2lkZSBpdC4gVGhlIHNlY29uZCBoYWxmOiB0aGUgcmVsZWFzZSBkZWxldGVkIHdoYXRldmVyIHdhcyBhdCB0aGUgcmVmLAovLyBzbyB0aGUgbGFuZSB3aG9zZSBsb2NrIGhhZCBiZWVuIGJyb2tlbiBkZWxldGVkIHRoZSBuZXh0IGhvbGRlcidzIGxvY2sgb24gaXRzIHdheSBvdXQuCi8vCi8vIFRoZSBiZWF0IGRlY2lkZXMgbGl2ZW5lc3MuIEEgbWVyZ2VkIHJvdW5kIG1heSBzaG9ydGVuIHRoZSB3YWl0IHRvIG9uZSBiZWF0IGFuZCBub3QgYmVsb3cgaXQsIGFuZCBhIHJlbGVhc2Ugd2hvc2UgcmVmIG5hbWVzCi8vIGFub3RoZXIgcnVuIGxlYXZlcyBpdCBhbG9uZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IExBTkQgPSBwcm9jZXNzLmVudi5WUF9MQU5EX1BZIHx8IHBhdGguam9pbihyb290LCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7CgpmdW5jdGlvbiBkcml2ZShib2R5KSB7CiAgY29uc3Qgc2NyaXB0ID0gYAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24Kc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCJsYW5kIiwgJHtKU09OLnN0cmluZ2lmeShMQU5EKX0pCm0gPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKG0pCiR7Ym9keX0KYDsKICBjb25zdCBmaWxlID0gcGF0aC5qb2luKG9zLnRtcGRpcigpLCAnbG9ja3J1bGUtJyArIHByb2Nlc3MucGlkICsgJy0nICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygxNikuc2xpY2UoMikgKyAnLnB5Jyk7CiAgZnMud3JpdGVGaWxlU3luYyhmaWxlLCBzY3JpcHQpOwogIGNvbnN0IG91dCA9IGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFtmaWxlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcgfSk7CiAgcmV0dXJuIEpTT04ucGFyc2Uob3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7Cn0KCi8vIDEuIHRoZSBhYmFuZG9ubWVudCBydWxlOiBhIG1lcmdlZCByb3VuZCB3aXRoIGEgbGl2ZSBiZWF0IGlzIE5PVCBkZWFkOyB3aXRoIGEgc3RvcHBlZCBiZWF0IGl0IGlzCmNvbnN0IHJ1bGVzID0gZHJpdmUoYApwcmludChqc29uLmR1bXBzKHsKICAibWVyZ2VkX2ZyZXNoIjogbS5sb2NrX2FiYW5kb25lZCgzLCAidzEzL3JvdW5kLTEzMzU3IiwgRmFsc2UsIHJvdW5kX21lcmdlZD1UcnVlKSwKICAibWVyZ2VkX29uZV9iZWF0IjogbS5sb2NrX2FiYW5kb25lZChpbnQobS5MT0NLX0JFQVQpICsgMSwgIncxMy9yb3VuZC0xMzM1NyIsIEZhbHNlLCByb3VuZF9tZXJnZWQ9VHJ1ZSksCiAgIm1lcmdlZF9kZWFkIjogbS5sb2NrX2FiYW5kb25lZChpbnQobS5MT0NLX0RFQURfQUZURVIpICsgMSwgIncxMy9yb3VuZC0xMzM1NyIsIEZhbHNlLCByb3VuZF9tZXJnZWQ9VHJ1ZSksCiAgInVubWVyZ2VkX2ZyZXNoIjogbS5sb2NrX2FiYW5kb25lZCgzLCAidzE3L3JvdW5kLTEzMzY5IiwgRmFsc2UsIHJvdW5kX21lcmdlZD1GYWxzZSksCiAgInVubWVyZ2VkX2RlYWQiOiBtLmxvY2tfYWJhbmRvbmVkKGludChtLkxPQ0tfREVBRF9BRlRFUikgKyAxLCAidzE3L3JvdW5kLTEzMzY5IiwgRmFsc2UsIHJvdW5kX21lcmdlZD1GYWxzZSksCn0pKQpgKTsKYXNzZXJ0LmVxdWFsKHJ1bGVzLm1lcmdlZF9mcmVzaCwgZmFsc2UsICdhIG1lcmdlZCByb3VuZCB3aG9zZSBob2xkZXIgaXMgc3RpbGwgYmVhdGluZyBpcyBOT1QgZGVhZCAoJyArIEpTT04uc3RyaW5naWZ5KHJ1bGVzKSArICcpJyk7CmFzc2VydC5lcXVhbChydWxlcy5tZXJnZWRfb25lX2JlYXQsIHRydWUsICdhIG1lcmdlZCByb3VuZCB3aG9zZSBiZWF0IGhhcyBzdG9wcGVkIGZvciBhIGJlYXQgaXMgZGVhZCAoJyArIEpTT04uc3RyaW5naWZ5KHJ1bGVzKSArICcpJyk7CmFzc2VydC5lcXVhbChydWxlcy5tZXJnZWRfZGVhZCwgdHJ1ZSwgJ2FuZCBvbmUgdGhhdCBoYXMgc3RvcHBlZCBmb3IgdHdvIGJlYXRzIGlzIGRlYWQgKCcgKyBKU09OLnN0cmluZ2lmeShydWxlcykgKyAnKScpOwphc3NlcnQuZXF1YWwocnVsZXMudW5tZXJnZWRfZnJlc2gsIGZhbHNlLCAnYSBmcmVzaCB1bm1lcmdlZCBob2xkZXIgaXMgYWxpdmUgKCcgKyBKU09OLnN0cmluZ2lmeShydWxlcykgKyAnKScpOwphc3NlcnQuZXF1YWwocnVsZXMudW5tZXJnZWRfZGVhZCwgdHJ1ZSwgJ2Egc3RhbGUgdW5tZXJnZWQgaG9sZGVyIGlzIGRlYWQgKCcgKyBKU09OLnN0cmluZ2lmeShydWxlcykgKyAnKScpOwoKLy8gMi4gdGhlIHJlbGVhc2UgbGVhdmVzIGFub3RoZXIgcnVuJ3MgbG9jayBhbG9uZSwgYW5kIGRlbGV0ZXMgdGhpcyBydW4ncyBvd24KY29uc3QgcmVsID0gZHJpdmUoYApjYWxscyA9IFtdCnN0YXRlID0geyJtZXNzYWdlIjogImxhbmQgbG9jayAyMDI2LTEyLTIyVDIxOjI5OjAwWiBieSB3MTIvcm91bmQtOSB1bml0IGFsbCBwaWQgMSBydW4gb3RoZXItcnVuIn0KZGVmIGFwaShtZXRob2QsIHBhdGgsIGJvZHk9Tm9uZSwgdG9rPU5vbmUsIHF1aWV0PUZhbHNlKToKICAgIGNhbGxzLmFwcGVuZCh7Im1ldGhvZCI6IG1ldGhvZCwgInBhdGgiOiBwYXRofSkKICAgIGlmIG1ldGhvZCA9PSAnR0VUJyBhbmQgJy9naXQvcmVmLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4geyJvYmplY3QiOiB7InNoYSI6ICJlIiAqIDQwfX0KICAgIGlmIG1ldGhvZCA9PSAnR0VUJyBhbmQgJy9naXQvY29tbWl0cy8nIGluIHBhdGg6CiAgICAgICAgcmV0dXJuIHsibWVzc2FnZSI6IHN0YXRlWyJtZXNzYWdlIl0sICJjb21taXR0ZXIiOiB7ImRhdGUiOiAiMjAyNi0xMi0yMlQyMToyOTowMFoifX0KICAgIGlmIG1ldGhvZCA9PSAnREVMRVRFJzoKICAgICAgICByZXR1cm4ge30KICAgIHJldHVybiB7fQptLmFwaSA9IGFwaQptLnN0b3BfaGVhcnRiZWF0ID0gbGFtYmRhOiBOb25lCm0uUlVOX0lEID0gInRoaXMtcnVuIgpvdXQgPSBtLnJlbGVhc2VfbG9jaygidG9rIikKcHJpbnQoanNvbi5kdW1wcyh7InJldHVybmVkIjogb3V0LCAiZGVsZXRlcyI6IFtjIGZvciBjIGluIGNhbGxzIGlmIGNbIm1ldGhvZCJdID09ICJERUxFVEUiXX0pKQpgKTsKYXNzZXJ0LmVxdWFsKHJlbC5yZXR1cm5lZCwgZmFsc2UsICdhIHJlbGVhc2Ugd2hvc2UgcmVmIG5hbWVzIGFub3RoZXIgcnVuIHJlcG9ydHMgdGhhdCBpdCBkaWQgbm90IHJlbGVhc2UgKCcgKyBKU09OLnN0cmluZ2lmeShyZWwpICsgJyknKTsKYXNzZXJ0LmRlZXBFcXVhbChyZWwuZGVsZXRlcywgW10sICdhbmQgZGVsZXRlcyBub3RoaW5nICgnICsgSlNPTi5zdHJpbmdpZnkocmVsKSArICcpJyk7Cgpjb25zdCBvd24gPSBkcml2ZShgCmNhbGxzID0gW10Kc3RhdGUgPSB7Im1lc3NhZ2UiOiAibGFuZCBsb2NrIDIwMjYtMTItMjJUMjE6Mjk6MDBaIGJ5IHcxMi9yb3VuZC05IHVuaXQgYWxsIHBpZCAxIHJ1biB0aGlzLXJ1biIsICJnb25lIjogRmFsc2V9CmRlZiBhcGkobWV0aG9kLCBwYXRoLCBib2R5PU5vbmUsIHRvaz1Ob25lLCBxdWlldD1GYWxzZSk6CiAgICBjYWxscy5hcHBlbmQoeyJtZXRob2QiOiBtZXRob2QsICJwYXRoIjogcGF0aH0pCiAgICBpZiBtZXRob2QgPT0gJ0dFVCcgYW5kICcvZ2l0L3JlZi8nIGluIHBhdGg6CiAgICAgICAgaWYgc3RhdGVbImdvbmUiXToKICAgICAgICAgICAgaW1wb3J0IHVybGxpYi5lcnJvcgogICAgICAgICAgICByYWlzZSB1cmxsaWIuZXJyb3IuSFRUUEVycm9yKHBhdGgsIDQwNCwgJ05vdCBGb3VuZCcsIHt9LCBOb25lKQogICAgICAgIHJldHVybiB7Im9iamVjdCI6IHsic2hhIjogImUiICogNDB9fQogICAgaWYgbWV0aG9kID09ICdHRVQnIGFuZCAnL2dpdC9jb21taXRzLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4geyJtZXNzYWdlIjogc3RhdGVbIm1lc3NhZ2UiXSwgImNvbW1pdHRlciI6IHsiZGF0ZSI6ICIyMDI2LTEyLTIyVDIxOjI5OjAwWiJ9fQogICAgaWYgbWV0aG9kID09ICdERUxFVEUnOgogICAgICAgIHN0YXRlWyJnb25lIl0gPSBUcnVlCiAgICAgICAgcmV0dXJuIHt9CiAgICByZXR1cm4ge30KbS5hcGkgPSBhcGkKbS5zdG9wX2hlYXJ0YmVhdCA9IGxhbWJkYTogTm9uZQptLlJVTl9JRCA9ICJ0aGlzLXJ1biIKbS5fUkVMRUFTRUQgPSBGYWxzZQpvdXQgPSBtLnJlbGVhc2VfbG9jaygidG9rIikKcHJpbnQoanNvbi5kdW1wcyh7InJldHVybmVkIjogb3V0LCAiZGVsZXRlcyI6IFtjIGZvciBjIGluIGNhbGxzIGlmIGNbIm1ldGhvZCJdID09ICJERUxFVEUiXX0pKQpgKTsKYXNzZXJ0LmVxdWFsKG93bi5yZXR1cm5lZCwgdHJ1ZSwgJ2EgcmVsZWFzZSB3aG9zZSByZWYgbmFtZXMgdGhpcyBydW4gcmVsZWFzZXMgaXQgKCcgKyBKU09OLnN0cmluZ2lmeShvd24pICsgJyknKTsKYXNzZXJ0LmVxdWFsKG93bi5kZWxldGVzLmxlbmd0aCwgMSwgJ2FuZCBkZWxldGVzIGV4YWN0bHkgb25jZSAoJyArIEpTT04uc3RyaW5naWZ5KG93bikgKyAnKScpOwoKCi8vIDMuIGNsZWFyaW5nIGEgZGVhZCBsb2NrIGlzIGEgY29tcGFyZS1hbmQtc3dhcDogYSBjbGVhciB0aGF0IHJhY2VzIGFub3RoZXIgd2FpdGVyIGxlYXZlcyB0aGUgZnJlc2ggaG9sZGVyJ3MgbG9jayBhbG9uZQpjb25zdCBjYXMgPSBkcml2ZShgCmltcG9ydCB1cmxsaWIuZXJyb3IKY2FsbHMgPSBbXQpyZWFkcyA9IHsibiI6IDB9CmRlZiBhcGkobWV0aG9kLCBwYXRoLCBib2R5PU5vbmUsIHRvaz1Ob25lLCBxdWlldD1GYWxzZSk6CiAgICBjYWxscy5hcHBlbmQoeyJtZXRob2QiOiBtZXRob2QsICJwYXRoIjogcGF0aH0pCiAgICBpZiBtZXRob2QgPT0gJ0dFVCcgYW5kICcvZ2l0L3JlZi8nIGluIHBhdGg6CiAgICAgICAgcmVhZHNbIm4iXSArPSAxCiAgICAgICAgc2hhID0gImEiICogNDAgaWYgcmVhZHNbIm4iXSA9PSAxIGVsc2UgImIiICogNDAgICAjIHRoZSByZWYgY2hhbmdlZCBiZXR3ZWVuIHRoZSBkZWNpc2lvbiBhbmQgdGhlIGNsZWFyCiAgICAgICAgcmV0dXJuIHsib2JqZWN0IjogeyJzaGEiOiBzaGF9fQogICAgaWYgbWV0aG9kID09ICdHRVQnIGFuZCAnL2dpdC9jb21taXRzLycgaW4gcGF0aDoKICAgICAgICByZXR1cm4geyJtZXNzYWdlIjogImxhbmQgbG9jayAyMDI2LTEyLTIyVDE2OjAzOjE2WiBieSB3MTMvMTMzNTcgdW5pdCBhbGwgcGlkIDk5IHJ1biBkZWFkLXJ1biIsCiAgICAgICAgICAgICAgICAiY29tbWl0dGVyIjogeyJkYXRlIjogIjIwMjYtMTItMjJUMTY6MDM6MTZaIn19CiAgICBpZiBtZXRob2QgPT0gJ0RFTEVURSc6CiAgICAgICAgcmV0dXJuIHt9CiAgICByZXR1cm4ge30KbS5hcGkgPSBhcGkKbS5icmFuY2hfcmVmX3ByZXNlbnQgPSBsYW1iZGEgcm9vdCwgYnJhbmNoOiBGYWxzZQptLnJvdW5kX29uX21haW4gPSBsYW1iZGEgbnVtYmVyLCByb290OiBGYWxzZQptLmNsYWltX2lzX2dvbmUgPSBsYW1iZGEgbnVtYmVyLCB0b2s6IFRydWUKb3V0ID0gbS5icmVha19pZl9hYmFuZG9uZWQoIi9ob21lL3NhbmRib3gvdnAiLCAidG9rIikKcHJpbnQoanNvbi5kdW1wcyh7InJldHVybmVkIjogb3V0LCAiZGVsZXRlcyI6IFtjIGZvciBjIGluIGNhbGxzIGlmIGNbIm1ldGhvZCJdID09ICJERUxFVEUiXX0pKQpgKTsKYXNzZXJ0LmVxdWFsKGNhcy5yZXR1cm5lZCwgZmFsc2UsICdhIGNsZWFyIHdob3NlIHJlZiBjaGFuZ2VkIHVuZGVybmVhdGggaXQgZG9lcyBub3RoaW5nICgnICsgSlNPTi5zdHJpbmdpZnkoY2FzKSArICcpJyk7CmFzc2VydC5kZWVwRXF1YWwoY2FzLmRlbGV0ZXMsIFtdLCAnYW5kIGRlbGV0ZXMgbm8gcmVmIGF0IGFsbCAoJyArIEpTT04uc3RyaW5naWZ5KGNhcykgKyAnKScpOwoKY29uc29sZS5sb2coJ1BBU1MgdGhlIGJlYXQgZGVjaWRlcyBsaXZlbmVzcywgYSBtZXJnZWQgcm91bmQgY2Fubm90IGJyZWFrIGEgYmVhdGluZyBob2xkZXIsIGFuZCBhIHJlbGVhc2UgbGVhdmVzIGFub3RoZXIgcnVuXCdzIGxvY2sgYWxvbmUnKTsK'

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13372 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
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
## A live holder is not dead, and a release does not delete somebody else's lock (2026-12-22)

Two landings believed they held the landing lock at the same instant tonight. w13 held it from 21:27:32 to 21:29:28 and w17's
merge at 21:29:26 happened inside that window. The create is atomic - `POST /git/refs` refuses when the ref exists, and there
is no force flag on that path - so the collision was not two creates winning.

It was the abandonment rule calling a live holder dead. `lock_abandoned()` fired when the holder's round was on main and its
claim was gone, "whatever the beat says". A landing releases its claim immediately after its merge and then keeps working for up
to 150 seconds - branch delete, pages watch - still holding the lock. For that whole window every waiting lane computed
`round_merged=True`, broke the ref and took it. The rule was written for a zombie from hours ago and cannot tell a zombie from a
lane doing its post-merge cleanup, because both have their round on main and their claim gone: it answered a question about the
past when the question is about now.

The beat decides liveness. A merged round may shorten the wait to one beat and no lower, because a beat that has not stopped is
a holder that is alive.

The second half would not have stayed a two-lane problem. `release_lock()` deleted whatever was at `refs/locks/land` and read the
ref back only to word a message, so the lane whose lock had been broken deleted the next holder's lock on its way out and a third
lane walked in. The release now reads the ref first and deletes only when the lock names this run. It compares the run id and not
the commit sha, because a live holder re-points the ref at a fresh commit every beat and the sha therefore changes under its own
feet - the run id is the only stable identity in that message.

The guard drives all five shapes of the abandonment rule and both release directions: a merged round with a live beat is not
dead, one whose beat has stopped is, and a release naming another run deletes nothing while one naming this run deletes once."""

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
         'tests/round13372-a-live-holder-is-not-declared-dead.test.cjs',
         'scripts/patch-13372.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13372.py', 'scripts/land-13372.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13372.py', base,
        *[f for f in files if f != 'scripts/patch-13372.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13372.py')
