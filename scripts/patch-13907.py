# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/landing-recipe.md adbafb49c3e6d5a814d3e8d265215bbda81800e76eb38991b0920e96cd6f800e"
HUNKS_0 = "docs/landing-recipe.md 1 2603"
BASEFILE_1 = "rounds/NUMBERS.md 662459c4812cd2209af6626f54ba6708798192cd9f06514d68c66761c79a2026"
HUNKS_1 = "rounds/NUMBERS.md 1 691"
WHOLEFILE_2 = "scripts/land.py bc139adc651ce869b53a5854a2a3f120d6e00da74405f29f62f835c7ee90100f 78c4ffeeb7315dd533452dc1e588095dbb865d67fc6f4dddb0a4890a586209d6"
HUNKS_2 = "scripts/land.py 1 1067"
WHOLEFILE_3 = "tests/round13907-stack-recipe.test.cjs absent 0cb8e40a5b8f850caeaae18f8daf7ebf4206b4a86bf4a64b2d7a026d20ef94dd"
HUNK_0 = r"""
diff --git a/docs/landing-recipe.md b/docs/landing-recipe.md
index 461d8a0f..cd701159 100644
--- a/docs/landing-recipe.md
+++ b/docs/landing-recipe.md
@@ -472,3 +472,36 @@ The lane must not: let two rounds write one ledger row; stack a round that chang
 cap round aborted on exactly that); or stack a land.py round with page rounds in a four-minute window, because a land.py round runs
 54 guards in the sampler and does not fit beside them.
 
+### The round file, and the numbers that decide how many fit
+
+Round 13907 (w4). Section 9 says what a round owes a stack; this is the file it hands `--round`, and the four numbers that decide
+how many rounds fit in one call. A lane should be able to copy this and change the names.
+
+```json
+{
+  "message_file": "/tmp/msg13886", "title_file": "/tmp/title13886", "body_file": "/tmp/body13886",
+  "files": ["scripts/land.py", "tests/round13886-lock-422.test.cjs", "rounds/NUMBERS.md"],
+  "delete": [],
+  "patch": ["scripts/patch-13886.py"],
+  "test": ["tests/round13886-lock-422.test.cjs"],
+  "prep": "VP_NUM=13886 node /downloads/prep-lock422.cjs $PWD"
+}
+```
+
+Then one call: `--stack --round /tmp/round-13886.json --round /tmp/round-13885.json --lane w4 --branch w4/stack-<a>-<b> --base
+$(git rev-parse HEAD)`. Each round is one commit, stacked on the previous one; the gate, the pull request and the merge are one each.
+
+**The version belongs to the last round.** A stack that ships something carries `package.json` in exactly one round's `files` - the
+last one - and the landing allocates the number under the lock. A tooling stack carries none: no version, no tag.
+
+**Four numbers decide how many rounds fit one call**, and they are in `scripts/land.py`:
+
+- `GUARD_SAMPLE` = 24 and `GUARDS_PER_ROUND` = 8: the sample is `max(24, 8 x rounds)`, so four rounds get 32 guards and no round is
+  starved to pay for the others. This is why a stack is not paid for in proof.
+- `GUARD_JOBS_MAX` = 6: six guards run at once on one core, so a stack's sample costs about a sixth of its declared budgets.
+- the call budget: `VP_CALL_BUDGET` is 2400 s, and the guard stage's ceiling is the sum of the sampled guards' declared budgets. A
+  tooling stack of two has measured 380 s end to end where the same two rounds as singles took 429 s and 580 s.
+- `--stack` takes up to 4 `--round` flags (`STACK_MAX`). Past that, the sample stops growing per round and the call budget, not the model, is
+  what runs out.
+
+The measured shape to size a window against: two tooling rounds, 380 s; one land.py round alone, 400-800 s depending on the lock.
"""
HUNK_1 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 4eed1cde..59cb224e 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2282,3 +2282,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13972 | w13 | 2026-12-24 | Round 13972 (w13): the file name the tab and the OS card show never carries the extension |
 | 13979 | w17 | 2026-12-24 | Round 13979 (w17): the gallery stops re-rendering itself, and closing a frame puts focus back on the frame |
 | 13983 | w3-storage | 2026-12-24 | Round 13983 (w3-storage): a damaged history store is copied before it is replaced |
+| 13907 | w4 | 2026-12-24 | Round 13907 (w4): the stack recipe quotes the code |
"""
HUNK_2 = r"""
diff --git a/scripts/land.py b/scripts/land.py
index 3cbed4a1..5e078b12 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -9463,7 +9463,7 @@ def main():
     ap.add_argument('--stack', action='store_true',
                     help='land several rounds as one stack: a separate commit per round on one branch, one gate, one pull '
                          'request and one merge. Opt-in, so a fault in the stack path cannot reach a single-round landing, '
-                         'and capped at three rounds. A lane that hits a fault here falls back to single landings.')
+                         'and capped at STACK_MAX rounds (four unless a lane raises it). A lane that hits a fault here falls back to single landings.')
     ap.add_argument('--round', action='append', default=[], metavar='JSON',
                     help='one round of a --stack, as a JSON file naming {"message_file","title_file","body_file","files",'
                          '"patch","delete","test","prep"}. `prep` is a shell command that produces that round\'s tree, and a round '
"""
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDEzOTA3ICh3NCksIGRvY3M6IHRoZSBzdGFjayByZWNpcGUgcXVvdGVzIHRoZSBjb2RlLCBhbmQgdGhlIGNvZGUncyBvd24gaGVscCBsaW5lIGFncmVlcyB3aXRoIGl0LgovLwovLyBBIHJlY2lwZSB0aGF0IGRyaWZ0cyBmcm9tIHRoZSBjb2RlIGlzIHdvcnNlIHRoYW4gbm8gcmVjaXBlLCBiZWNhdXNlIGl0IGlzIHJlYWQgYXMgaW5zdHJ1Y3Rpb25zLiBTbyB0aGlzIHJlYWRzIGRvY3MvbGFuZGluZy1yZWNpcGUubWQKLy8gYW5kIHNjcmlwdHMvbGFuZC5weSB0b2dldGhlcjogZXZlcnkgbnVtYmVyIHRoZSByZWNpcGUgdGVsbHMgYSBsYW5lIHRvIHNpemUgYSBzdGFjayB3aXRoIG11c3QgYmUgdGhlIG51bWJlciB0aGUgY29kZSB1c2VzLCB0aGUgcm91bmQKLy8gZmlsZSBpdCBzaG93cyBtdXN0IG5hbWUgdGhlIGtleXMgLS1yb3VuZCByZWFkcywgYW5kIHRoZSAtLXN0YWNrIGhlbHAgbXVzdCBub3QgY2xhaW0gYSBjYXAgdGhlIGNvZGUgZG9lcyBub3QgZW5mb3JjZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IGRvYyA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4oUk9PVCwgJ2RvY3MnLCAnbGFuZGluZy1yZWNpcGUubWQnKSwgJ3V0ZjgnKTsKY29uc3QgbGFuZCA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpLCAndXRmOCcpOwpjb25zdCBudW0gPSAobmFtZSwgZmFsbGJhY2spID0+IHsKICBjb25zdCBtID0gbGFuZC5tYXRjaChuZXcgUmVnRXhwKCdeJyArIG5hbWUgKyAnXFxzKj1cXHMqKD86aW50XFwob3NcXC5lbnZpcm9uXFwuZ2V0XFwoW14sXSssXFxzKltcJyJdKShcXGQrKScsICdtJykpOwogIHJldHVybiBtID8gbVsxXSA6IGZhbGxiYWNrOwp9Owpjb25zdCBHVUFSRF9TQU1QTEUgPSBudW0oJ0dVQVJEX1NBTVBMRScsICcyNCcpOwpjb25zdCBQRVJfUk9VTkQgPSBudW0oJ0dVQVJEU19QRVJfUk9VTkQnLCAnOCcpOwpjb25zdCBKT0JTID0gbnVtKCdHVUFSRF9KT0JTX01BWCcsICc2Jyk7CmNvbnN0IFNUQUNLX01BWCA9IG51bSgnU1RBQ0tfTUFYJywgJzQnKTsKY29uc3Qgc2VjdGlvbiA9IGRvYy5zbGljZShkb2MuaW5kZXhPZignIyMjIFRoZSByb3VuZCBmaWxlLCBhbmQgdGhlIG51bWJlcnMgdGhhdCBkZWNpZGUgaG93IG1hbnkgZml0JykpOwoKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygndGhlIHJlY2lwZSBleGlzdHMgYW5kIHNob3dzIGEgcm91bmQgZmlsZScsICgpID0+IHsKICBhc3NlcnQub2soc2VjdGlvbi5sZW5ndGggPiAyMDAsICdkb2NzL2xhbmRpbmctcmVjaXBlLm1kIGhhcyBubyBzdGFjay1yZWNpcGUgc2VjdGlvbicpOwogIGZvciAoY29uc3Qga2V5IG9mIFsnbWVzc2FnZV9maWxlJywgJ3RpdGxlX2ZpbGUnLCAnYm9keV9maWxlJywgJ2ZpbGVzJywgJ2RlbGV0ZScsICdwYXRjaCcsICd0ZXN0JywgJ3ByZXAnXSkgewogICAgYXNzZXJ0Lm9rKHNlY3Rpb24uaW5jbHVkZXMoJyInICsga2V5ICsgJyInKSwgJ3RoZSBleGFtcGxlIHJvdW5kIGZpbGUgZG9lcyBub3QgbmFtZSAiJyArIGtleSArICciJyk7CiAgfQp9KTsKCmNoZWNrKCdldmVyeSBudW1iZXIgaXQgcXVvdGVzIGlzIHRoZSBudW1iZXIgdGhlIGNvZGUgdXNlcycsICgpID0+IHsKICBhc3NlcnQub2soc2VjdGlvbi5pbmNsdWRlcygnR1VBUkRfU0FNUExFJykgJiYgc2VjdGlvbi5pbmNsdWRlcygnPSAnICsgR1VBUkRfU0FNUExFKSwgJ3RoZSByZWNpcGUgZG9lcyBub3QgcXVvdGUgR1VBUkRfU0FNUExFIGFzICcgKyBHVUFSRF9TQU1QTEUpOwogIGFzc2VydC5vayhzZWN0aW9uLmluY2x1ZGVzKCdHVUFSRFNfUEVSX1JPVU5EJykgJiYgc2VjdGlvbi5pbmNsdWRlcygnPSAnICsgUEVSX1JPVU5EKSwgJ3RoZSByZWNpcGUgZG9lcyBub3QgcXVvdGUgR1VBUkRTX1BFUl9ST1VORCBhcyAnICsgUEVSX1JPVU5EKTsKICBhc3NlcnQub2soc2VjdGlvbi5pbmNsdWRlcygnR1VBUkRfSk9CU19NQVgnKSAmJiBzZWN0aW9uLmluY2x1ZGVzKCc9ICcgKyBKT0JTKSwgJ3RoZSByZWNpcGUgZG9lcyBub3QgcXVvdGUgR1VBUkRfSk9CU19NQVggYXMgJyArIEpPQlMpOwogIGFzc2VydC5vayhuZXcgUmVnRXhwKCd1cCB0byAnICsgU1RBQ0tfTUFYICsgJ1xcYicpLnRlc3Qoc2VjdGlvbiksICd0aGUgcmVjaXBlIGRvZXMgbm90IHNheSB0aGUgc3RhY2sgdGFrZXMgdXAgdG8gJyArIFNUQUNLX01BWCArICcgcm91bmRzJyk7Cn0pOwoKY2hlY2soJ3RoZSAtLXN0YWNrIGhlbHAgbmFtZXMgdGhlIGNhcCB0aGUgY29kZSBlbmZvcmNlcycsICgpID0+IHsKICBhc3NlcnQub2soL2NhcHBlZCBhdCBTVEFDS19NQVggcm91bmRzLy50ZXN0KGxhbmQpLCAndGhlIC0tc3RhY2sgaGVscCBzdGlsbCBjbGFpbXMgYSBjYXAgdGhlIGNvZGUgZG9lcyBub3QgZW5mb3JjZScpOwogIGFzc2VydC5vayghL2NhcHBlZCBhdCB0aHJlZSByb3VuZHMvLnRlc3QobGFuZCksICd0aGUgLS1zdGFjayBoZWxwIHN0aWxsIHNheXMgdGhyZWUgcm91bmRzJyk7Cn0pOwoKaWYgKGZhaWxlZCkgeyBjb25zb2xlLmxvZygnRkFJTEVEICcgKyBmYWlsZWQgKyAnIGNoZWNrKHMpJyk7IHByb2Nlc3MuZXhpdCgxKTsgfQo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13907-stack-recipe.test.cjs') or '.', exist_ok=True)
io.open('tests/round13907-stack-recipe.test.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
                         'and capped at three rounds. A lane that hits a fault here falls back to single landings.')
"""
