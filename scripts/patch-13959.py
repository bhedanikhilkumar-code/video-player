# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md a74f1f2f6cb7b2b314f6c3eec9fb1b13d757c55777825da858e346c48051d1b0"
HUNKS_0 = "rounds/NUMBERS.md 1 697"
WHOLEFILE_1 = "scripts/land.py a38d7087826ce80b10ece576aa43debd78a45f8de3251a4f80aa4f2a57162127 931d91e0318c63e23a35da67a9dc4f025a7651028142b4c1554cf826e79f3b1f"
HUNKS_1 = "scripts/land.py 5 7370"
WHOLEFILE_2 = "tests/round13959-version-floor.test.cjs absent 3cbb0af837e1619189fb8bc371b69d479b5f59b129604157aa99ed757a29c214"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 9dfaf62bb..c046eaa9c 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2327,3 +2327,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14024 | w4 | 2026-12-24 | Round 14024 (w4): the page-load step has a timeout, so a hang is a refusal and not a dead call |
 | 14020 | w16 | 2026-12-25 | Round 14020 (w16): the caption review panel announces what it is |
 | 14023 | w14 | 2026-12-25 | Round 14023 (w14): the two visual guards wait for the samples card to settle before clicking it |
+| 13959 | w4 | 2026-12-24 | Round 13959 (w4): the landing writes the version, so a round cannot race another lane |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 60ef0193a..fb4393423 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -2728,8 +2728,11 @@ def put_version_in_tree(root, base):
     do. Three cases, and the tree decides which one this is:
 
       - it already carries the claimed version: the round wrote it, so its own bytes are kept;
-      - it carries a version of its own, different from the base's (13065's shape): the round bumped the file deliberately,
-        and the landing leaves it - the version is the landing's to write only when the round did not write one;
+      - it carries a version of its own, different from the base's (13065's shape): the round bumped the file deliberately.
+        Round 13959 (w4) changed what happens here: the landing writes its own allocated number over it, because a number
+        derived from the base is stale by the time the lock is taken and two lanes derive the same one. A round whose own
+        number is the point passes --declare-version, and that number is kept only when it is not behind the base and not
+        behind the allocated one;
       - it still carries the base's version: the prep (or nobody) left it there, so the landing writes the claimed one.
     """
     claimed = _CLAIMED_VERSION
@@ -2760,13 +2763,39 @@ def put_version_in_tree(root, base):
     # its own version, the write declines to touch it, and the landing dies at the check on a tag another lane published while it
     # waited - gate green, nothing committed. The landing's own number is the landing's to move.
     _mine = bool(_ALLOCATED_VERSION) and '.'.join(str(have).split('.')[:2]) == str(_ALLOCATED_VERSION).lstrip('v')
+    # Round 13959 (w4), from main and three lanes' lost cycles: a bundle round derives its own number from a package.json
+    # that is already old by the time the lock is taken, so two lanes derive the same one and the second dies at the tag check -
+    # w21 twice (v71.5, v71.8), w11 once, w10 once. The version is not the round's to pick: it is what the tags leave free when the
+    # commit is built. So the landing writes its own number over a number the round set for itself, unless the round says with
+    # --declare-version that its number is the point. A declared number is kept only when it is not behind the base AND not behind
+    # the number this landing allocated; the allocated number is the floor, because a number under it is one another lane can also
+    # pick, which is the same race in a politer shape. A declared number behind the base is refused outright: that publishes
+    # backwards over a version that may already be tagged.
+    _overrode = False
     if have != at_base and not _mine:
-        print('land: package.json carries %s, which this round set for itself (the base carries %s), so the landing leaves it - '
-              'the version is the landing\'s to write only when the round did not write one' % (have, at_base))
-        return None
+        round_v = '.'.join(str(have).split('.')[:2])
+        base_v = '.'.join(str(at_base or '').split('.')[:2])
+        if _KEEPS_ROUND_VERSION:
+            if version_key(round_v) and version_key(base_v) and version_key(round_v) < version_key(base_v):
+                stop(6, 'package.json in this tree carries %s and its base carries %s, so this round declares a version behind the '
+                        'base it was written against. Nothing was committed: a version that goes backwards publishes over one that '
+                        'may already be tagged. Write a number above %s, or drop the version from the round and let the landing '
+                        'write %s.' % (have, at_base, at_base, file_version))
+            if version_key(round_v) and version_key(want) and version_key(round_v) >= version_key(want):
+                print('land: package.json carries %s, which this round declares with --declare-version, and it is not behind the '
+                      '%s this landing allocated, so the round keeps its own bytes' % (have, claimed))
+                return None
+            print('land: package.json carries %s, which this round declares, and it is behind the %s this landing allocated - a '
+                  'number under the allocated one is one another lane can pick too, so the landing writes %s over it'
+                  % (have, claimed, file_version))
+        else:
+            print('land: package.json carries %s, which this round set for itself (the base carries %s) - a number derived from '
+                  'the base is stale by the time the lock is taken, so the landing writes its own %s over it. A round whose own '
+                  'number is the point passes --declare-version' % (have, at_base, file_version))
+        _overrode = True
     ahead = version_key('.'.join(have.split('.')[:2]))
     ours = version_key(want)
-    if ahead and ours and ahead > ours:
+    if not _overrode and ahead and ours and ahead > ours:
         print('land: package.json carries %s, which is ahead of the claimed %s, so this landing does not write it backwards - '
               'a file ahead of its claim is the claim\'s problem, and a downgrade here would publish over a version that may '
               'already be tagged' % (have, claimed))
@@ -2789,6 +2818,8 @@ def put_version_in_tree(root, base):
 
 _FIX_VERSION = False
 _DECLARES_VERSION = False
+# Round 13959 (w4): a round that says with --declare-version that its own number is the point. VERSION_FLOOR_IS_THE_ALLOCATION
+_KEEPS_ROUND_VERSION = False
 _FILES = []
 _TOOLING = False
 
@@ -9678,6 +9709,11 @@ def main():
                     help='run one guard through the landing\'s own runner and environment, print where its output went, and exit '
                          'with its status. Nothing is committed, no lock is taken and nothing is pushed: this is how a lane bisects '
                          '"green standalone, red inside the landing" without a landing.')
+    ap.add_argument('--declare-version', dest='declare_version', action='store_true',
+                    help='Round 13959 (w4): this round\'s own package.json version is the point, so keep it instead of '
+                         'letting the landing write the number it allocated. It is kept only when it is not behind the base and '
+                         'not behind the allocated number - the allocated number is the floor, because a number under it is one '
+                         'another lane can pick too. A version behind the base is refused.')
     ap.add_argument('--no-guards', dest='no_guards', action='store_true',
                     help='do not run the node guards that name a file this landing touches. They cost a few seconds '
                          'each and catch the rot the gate does not: a guard that names a file you changed and no longer '
@@ -9787,6 +9823,8 @@ def main():
     _FIX_VERSION = bool(getattr(args, 'fix_version', False))
     global _DECLARES_VERSION
     _DECLARES_VERSION = 'package.json' in (getattr(args, 'files', None) or [])
+    global _KEEPS_ROUND_VERSION
+    _KEEPS_ROUND_VERSION = bool(getattr(args, 'declare_version', False))
     global _FILES
     _FILES = list(getattr(args, 'files', None) or [])
     # Round 13930 (w4), from main and w14's three aborts: --files is one flag with space-separated paths, and a comma-joined
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDEzOTU5ICh3NCksIHRvb2xpbmc6IHRoZSBsYW5kaW5nIHdyaXRlcyB0aGUgdmVyc2lvbiwgc28gYSByb3VuZCB0aGF0IGRlcml2ZWQgaXRzIG93biBudW1iZXIgY2Fubm90IHJhY2UgYW5vdGhlciBsYW5lLgovLwovLyBUaHJlZSBsYW5lcyBsb3N0IGZvdXIgY3ljbGVzIHRvZGF5IHRvIG9uZSBzaGFwZTogYSBidW5kbGUgcm91bmQgZGVyaXZlcyBhIHZlcnNpb24gZnJvbSBwYWNrYWdlLmpzb24sIGFub3RoZXIgbGFuZSBwdWJsaXNoZXMgdGhhdAovLyBudW1iZXIgYmVmb3JlIHRoZSBtZXJnZSwgYW5kIHRoZSBsYW5kaW5nIGRpZXMgYXQgdGhlIHRhZyBjaGVjay4gVGhpcyBkcml2ZXMgcHV0X3ZlcnNpb25faW5fdHJlZSAtIHRoZSBmdW5jdGlvbiB0aGF0IHdyaXRlcyB0aGUKLy8gZmlsZSAtIGluIGEgdGhyb3dhd2F5IHJlcG9zaXRvcnksIGFuZCBhc2tzIHdoYXQgdGhlIHRyZWUgY2FycmllcyBhZnRlcndhcmRzOiB0aGUgbGFuZGluZydzIG93biBhbGxvY2F0ZWQgbnVtYmVyIGJ5IGRlZmF1bHQsIHRoZQovLyByb3VuZCdzIG51bWJlciBvbmx5IHdoZW4gdGhlIHJvdW5kIGRlY2xhcmVzIGl0IEFORCBpdCBpcyBub3QgYmVoaW5kIHRoZSBiYXNlIGFuZCBub3QgYmVoaW5kIHRoZSBhbGxvY2F0aW9uLCBhIHJlZnVzYWwgd2hlbiB0aGUKLy8gcm91bmQncyBudW1iZXIgaXMgYmVoaW5kIHRoZSBiYXNlLCBhbmQgdGhlIHVudG91Y2hlZCBiYXNlIGNhc2UgdGhhdCBhbHJlYWR5IHdvcmtlZC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwoKY29uc3QgRFJJVkVSID0gU3RyaW5nLnJhd2AKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBpbywganNvbiwgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKCkxBTkQsIFJPT1QgPSBzeXMuYXJndlsxXSwgc3lzLmFyZ3ZbMl0Kc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdsYW5kJywgTEFORCkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmRlZiByZXBvKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uKToKICAgIGQgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtdmVyc2lvbi1mbG9vci0nKQogICAgZ2l0ID0gbGFtYmRhICphOiBzdWJwcm9jZXNzLnJ1bihbJ2dpdCddICsgbGlzdChhKSwgY3dkPWQsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKICAgIGdpdCgnaW5pdCcsICctcScpOyBnaXQoJ2NvbmZpZycsICd1c2VyLmVtYWlsJywgJ2dAZXhhbXBsZS5pbnZhbGlkJyk7IGdpdCgnY29uZmlnJywgJ3VzZXIubmFtZScsICdnJykKICAgIHdpdGggb3Blbihvcy5wYXRoLmpvaW4oZCwgJ3BhY2thZ2UuanNvbicpLCAndycpIGFzIGZoOgogICAgICAgIGZoLndyaXRlKCd7XG4gICJuYW1lIjogInZwIixcbiAgInZlcnNpb24iOiAiJXMiXG59XG4nICUgYmFzZV92ZXJzaW9uKQogICAgZ2l0KCdhZGQnLCAnLUEnKTsgZ2l0KCdjb21taXQnLCAnLXFtJywgJ2Jhc2UnKQogICAgYmFzZSA9IGdpdCgncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQogICAgd2l0aCBvcGVuKG9zLnBhdGguam9pbihkLCAncGFja2FnZS5qc29uJyksICd3JykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUoJ3tcbiAgIm5hbWUiOiAidnAiLFxuICAidmVyc2lvbiI6ICIlcyJcbn1cbicgJSB0cmVlX3ZlcnNpb24pCiAgICByZXR1cm4gZCwgYmFzZQoKZGVmIGRyaXZlKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uLCBjbGFpbWVkLCBrZWVwcyk6CiAgICBkLCBiYXNlID0gcmVwbyhiYXNlX3ZlcnNpb24sIHRyZWVfdmVyc2lvbikKICAgIGxhbmQuX0NMQUlNRURfVkVSU0lPTiA9IGNsYWltZWQKICAgIGxhbmQuX0FMTE9DQVRFRF9WRVJTSU9OID0gY2xhaW1lZAogICAgbGFuZC50YWdzX29uX29yaWdpbiA9IGxhbWJkYSByb290OiBbdiBmb3IgdiBpbiBbJ3YnICsgYmFzZV92ZXJzaW9uLnJzcGxpdCgnLicsIDEpWzBdXSBpZiB2ICE9IGNsYWltZWRdCiAgICBpZiBoYXNhdHRyKGxhbmQsICdfS0VFUFNfUk9VTkRfVkVSU0lPTicpOgogICAgICAgIGxhbmQuX0tFRVBTX1JPVU5EX1ZFUlNJT04gPSBrZWVwcwogICAgZWxpZiBrZWVwczoKICAgICAgICByZXR1cm4geydlcnJvcic6ICdubyAtLWRlY2xhcmUtdmVyc2lvbjogdGhlIGxhbmRpbmcgaGFzIG5vIHdheSB0byBrZWVwIGEgcm91bmRcJ3Mgb3duIG51bWJlcid9CiAgICBidWYsIG9sZCA9IGlvLlN0cmluZ0lPKCksIHN5cy5zdGRvdXQKICAgIHN5cy5zdGRvdXQgPSBidWYKICAgIGVyciA9IE5vbmUKICAgIHZhbHVlID0gTm9uZQogICAgdHJ5OgogICAgICAgIHZhbHVlID0gbGFuZC5wdXRfdmVyc2lvbl9pbl90cmVlKGQsIGJhc2UpCiAgICBleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgICAgIGVyciA9ICdleGl0ICVzJyAlIChlLmNvZGUsKQogICAgZXhjZXB0IEV4Y2VwdGlvbiBhcyBlOgogICAgICAgIGVyciA9ICclczogJXMnICUgKHR5cGUoZSkuX19uYW1lX18sIGUpCiAgICBmaW5hbGx5OgogICAgICAgIHN5cy5zdGRvdXQgPSBvbGQKICAgIGhhdmUgPSBOb25lCiAgICB0cnk6CiAgICAgICAgd2l0aCBvcGVuKG9zLnBhdGguam9pbihkLCAncGFja2FnZS5qc29uJykpIGFzIGZoOgogICAgICAgICAgICBoYXZlID0ganNvbi5sb2FkKGZoKS5nZXQoJ3ZlcnNpb24nKQogICAgZXhjZXB0IEV4Y2VwdGlvbjoKICAgICAgICBwYXNzCiAgICBzdWJwcm9jZXNzLnJ1bihbJ3JtJywgJy1yZicsIGRdKQogICAgcmV0dXJuIHsndmFsdWUnOiB2YWx1ZSwgJ2hhdmUnOiBoYXZlLCAnZXJyb3InOiBlcnIsICdzYWlkJzogYnVmLmdldHZhbHVlKCl9CgpvdXQgPSB7fQpvdXRbJ3JvdW5kX251bWJlcl9ieV9kZWZhdWx0J10gPSBkcml2ZSgnNzEuNC4wJywgJzcxLjkuMCcsICd2NzEuNScsIEZhbHNlKQpvdXRbJ2RlY2xhcmVkX2FuZF9haGVhZCddID0gZHJpdmUoJzcxLjQuMCcsICc3MS45LjAnLCAndjcxLjUnLCBUcnVlKQpvdXRbJ2RlY2xhcmVkX2JlaGluZF9iYXNlJ10gPSBkcml2ZSgnNzEuNC4wJywgJzcxLjIuMCcsICd2NzEuNScsIFRydWUpCm91dFsnZGVjbGFyZWRfYmVsb3dfYWxsb2NhdGlvbiddID0gZHJpdmUoJzcxLjQuMCcsICc3MS42LjAnLCAndjcxLjknLCBUcnVlKQpvdXRbJ2NhcnJpZXNfaXRzX2Jhc2UnXSA9IGRyaXZlKCc3MS40LjAnLCAnNzEuNC4wJywgJ3Y3MS41JywgRmFsc2UpCmhlbHBfcnVuID0gc3VicHJvY2Vzcy5ydW4oWydweXRob24zJywgTEFORCwgJy0taGVscCddLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIGN3ZD1ST09UKQpvdXRbJ2hlbHBfaGFzX2ZsYWcnXSA9ICctLWRlY2xhcmUtdmVyc2lvbicgaW4gKGhlbHBfcnVuLnN0ZG91dCArIGhlbHBfcnVuLnN0ZGVycikKcHJpbnQoanNvbi5kdW1wcyhvdXQpKQpgOwoKY29uc3QgcnVuID0gc3Bhd25TeW5jKCdweXRob24zJywgWyctQicsICctYycsIERSSVZFUiwgTEFORCwgUk9PVF0sIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA5MDAwMCB9KTsKaWYgKHJ1bi5zdGF0dXMgIT09IDApIHsKICBjb25zb2xlLmxvZygnRkFJTCB0aGUgdmVyc2lvbiB3cml0ZSBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5maWx0ZXIoQm9vbGVhbikuc2xpY2UoLTMpLmpvaW4oJyB8ICcpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KLy8gQSBsYW5kLnB5IGNoaWxkIHRoYXQgaXMgd2FpdGluZyBmb3IgdGhlIGxvY2sgcHJpbnRzIGl0cyBvd24gbGluZXMgdG8gdGhpcyBwcm9jZXNzJ3Mgc3Rkb3V0LCBhbmQgdW5kZXIgYSBsb2FkZWQgcG9vbCB0aGF0IGlzIHRoZQovLyBsYXN0IGxpbmUgdGhlIGRyaXZlciBzZWVzLiBUaGUgZHJpdmVyJ3MgYW5zd2VyIGlzIHRoZSBsYXN0IGxpbmUgdGhhdCBpcyBhbiBvYmplY3QsIHNvIGZpbmQgaXQgaW5zdGVhZCBvZiB0cnVzdGluZyB0aGUgbGFzdCBsaW5lLgpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5maWx0ZXIoKGwpID0+IGwudHJpbSgpLnN0YXJ0c1dpdGgoJ3snKSkucG9wKCkpOwpsZXQgZmFpbGVkID0gMDsKY29uc3QgY2hlY2sgPSAobmFtZSwgZm4pID0+IHsgdHJ5IHsgZm4oKTsgY29uc29sZS5sb2coJ1BBU1MgJyArIG5hbWUpOyB9IGNhdGNoIChlKSB7IGZhaWxlZCsrOyBjb25zb2xlLmxvZygnRkFJTCAnICsgbmFtZSArICcgOjogJyArIGUubWVzc2FnZSk7IH0gfTsKCmNoZWNrKCdhIHJvdW5kIHRoYXQgc2V0IGl0cyBvd24gbnVtYmVyIGdldHMgdGhlIGxhbmRpbmdcJ3MsIHNvIHR3byBsYW5lcyBjYW5ub3QgZGVyaXZlIHRoZSBzYW1lIG9uZScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5yb3VuZF9udW1iZXJfYnlfZGVmYXVsdC5lcnJvciwgbnVsbCwgJ3RoZSB3cml0ZSB0aHJldzogJyArIHIucm91bmRfbnVtYmVyX2J5X2RlZmF1bHQuZXJyb3IpOwogIGFzc2VydC5lcXVhbChyLnJvdW5kX251bWJlcl9ieV9kZWZhdWx0LmhhdmUsICc3MS41LjAnLCAndGhlIHRyZWUgY2FycmllcyAnICsgci5yb3VuZF9udW1iZXJfYnlfZGVmYXVsdC5oYXZlICsgJyBhZnRlciB0aGUgbGFuZGluZyB3cm90ZScpOwogIGFzc2VydC5lcXVhbChyLnJvdW5kX251bWJlcl9ieV9kZWZhdWx0LnZhbHVlLCAncGFja2FnZS5qc29uJywgJ3RoZSBmdW5jdGlvbiByZXBvcnRlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5yb3VuZF9udW1iZXJfYnlfZGVmYXVsdC52YWx1ZSkpOwp9KTsKCmNoZWNrKCdhIG51bWJlciB0aGUgcm91bmQgZGVjbGFyZXMgYW5kIHRoYXQgaXMgbm90IGJlaGluZCB0aGUgYWxsb2NhdGlvbiBpcyBrZXB0JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmRlY2xhcmVkX2FuZF9haGVhZC5lcnJvciwgbnVsbCwgJ3RoZSB3cml0ZSB0aHJldzogJyArIHIuZGVjbGFyZWRfYW5kX2FoZWFkLmVycm9yKTsKICBhc3NlcnQuZXF1YWwoci5kZWNsYXJlZF9hbmRfYWhlYWQuaGF2ZSwgJzcxLjkuMCcsICd0aGUgdHJlZSBjYXJyaWVzICcgKyByLmRlY2xhcmVkX2FuZF9haGVhZC5oYXZlICsgJywgc28gdGhlIGRlY2xhcmVkIG51bWJlciB3YXMgbG9zdCcpOwogIGFzc2VydC5lcXVhbChyLmRlY2xhcmVkX2FuZF9haGVhZC52YWx1ZSwgbnVsbCwgJ3RoZSBmdW5jdGlvbiByZXBvcnRlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5kZWNsYXJlZF9hbmRfYWhlYWQudmFsdWUpKTsKfSk7CgpjaGVjaygnYSBkZWNsYXJlZCBudW1iZXIgYmVoaW5kIHRoZSBiYXNlIGlzIHJlZnVzZWQsIG5hbWluZyBib3RoIG51bWJlcnMnLCAoKSA9PiB7CiAgYXNzZXJ0Lm1hdGNoKFN0cmluZyhyLmRlY2xhcmVkX2JlaGluZF9iYXNlLmVycm9yKSwgL2V4aXQgNi8sICdpdCB3YXMgbm90IHJlZnVzZWQ6ICcgKyByLmRlY2xhcmVkX2JlaGluZF9iYXNlLmVycm9yKTsKICBhc3NlcnQuZXF1YWwoci5kZWNsYXJlZF9iZWhpbmRfYmFzZS5oYXZlLCAnNzEuMi4wJywgJ3RoZSByZWZ1c2VkIHJvdW5kXCdzIGZpbGUgd2FzIHdyaXR0ZW4gdG8gJyArIHIuZGVjbGFyZWRfYmVoaW5kX2Jhc2UuaGF2ZSk7CiAgYXNzZXJ0Lm1hdGNoKHIuZGVjbGFyZWRfYmVoaW5kX2Jhc2Uuc2FpZCwgLzcxXC4yXC4wLywgJ3RoZSByZWZ1c2FsIGRvZXMgbm90IG5hbWUgdGhlIHJvdW5kXCdzIHZlcnNpb24nKTsKICBhc3NlcnQubWF0Y2goci5kZWNsYXJlZF9iZWhpbmRfYmFzZS5zYWlkLCAvNzFcLjRcLjAvLCAndGhlIHJlZnVzYWwgZG9lcyBub3QgbmFtZSB0aGUgYmFzZVwncyB2ZXJzaW9uJyk7Cn0pOwoKY2hlY2soJ2EgZGVjbGFyZWQgbnVtYmVyIHVuZGVyIHRoZSBhbGxvY2F0ZWQgb25lIGxvc2VzIHRvIHRoZSBhbGxvY2F0aW9uJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmRlY2xhcmVkX2JlbG93X2FsbG9jYXRpb24uZXJyb3IsIG51bGwsICd0aGUgd3JpdGUgdGhyZXc6ICcgKyByLmRlY2xhcmVkX2JlbG93X2FsbG9jYXRpb24uZXJyb3IpOwogIGFzc2VydC5lcXVhbChyLmRlY2xhcmVkX2JlbG93X2FsbG9jYXRpb24uaGF2ZSwgJzcxLjkuMCcsICd0aGUgdHJlZSBjYXJyaWVzICcgKyByLmRlY2xhcmVkX2JlbG93X2FsbG9jYXRpb24uaGF2ZSArICcsIG5vdCB0aGUgYWxsb2NhdGVkIG51bWJlcicpOwp9KTsKCmNoZWNrKCdhIHRyZWUgdGhhdCBzdGlsbCBjYXJyaWVzIGl0cyBiYXNlIGdldHMgdGhlIGxhbmRpbmdcJ3MgbnVtYmVyJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmNhcnJpZXNfaXRzX2Jhc2UuZXJyb3IsIG51bGwsICd0aGUgd3JpdGUgdGhyZXc6ICcgKyByLmNhcnJpZXNfaXRzX2Jhc2UuZXJyb3IpOwogIGFzc2VydC5lcXVhbChyLmNhcnJpZXNfaXRzX2Jhc2UuaGF2ZSwgJzcxLjUuMCcsICd0aGUgdHJlZSBjYXJyaWVzICcgKyByLmNhcnJpZXNfaXRzX2Jhc2UuaGF2ZSk7Cn0pOwoKY2hlY2soJ3RoZSBmbGFnIHRoYXQga2VlcHMgYSByb3VuZFwncyBudW1iZXIgZXhpc3RzIG9uIHRoZSBjb21tYW5kIGxpbmUnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIuaGVscF9oYXNfZmxhZywgdHJ1ZSwgJ2xhbmQucHkgLS1oZWxwIGRvZXMgbm90IG9mZmVyIC0tZGVjbGFyZS12ZXJzaW9uJyk7Cn0pOwoKaWYgKGZhaWxlZCkgeyBjb25zb2xlLmxvZygnRkFJTEVEICcgKyBmYWlsZWQgKyAnIGNoZWNrKHMpJyk7IHByb2Nlc3MuZXhpdCgxKTsgfQo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13959-version-floor.test.cjs') or '.', exist_ok=True)
io.open('tests/round13959-version-floor.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
              'the version is the landing\'s to write only when the round did not write one' % (have, at_base))
        and the landing leaves it - the version is the landing's to write only when the round did not write one;
        print('land: package.json carries %s, which this round set for itself (the base carries %s), so the landing leaves it - '
        return None
      - it carries a version of its own, different from the base's (13065's shape): the round bumped the file deliberately,
    if ahead and ours and ahead > ours:
"""
