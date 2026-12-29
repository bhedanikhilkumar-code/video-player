# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "docs/lane-notes/w4.md 577249c8c08b377e48188a256d3e7846203ac7f14ddbe8d679c6501205275086 cf998fd80b4c84080da4cebdab82738b9478044de6f2fcbd45b0ee3a59d6d68a"
HUNKS_0 = "docs/lane-notes/w4.md 1 2112"
BASEFILE_1 = "rounds/NUMBERS.md 399b60fcb0c9fc8ab35449a9b9dd241f0a5c75ec4bcca6dca69a923556a0768e"
HUNKS_1 = "rounds/NUMBERS.md 1 679"
WHOLEFILE_2 = "scripts/land.py 675805cf9ea56fd4a68342a2b7f2e225bcc1474d90c728826f54ebd093b462f9 bc139adc651ce869b53a5854a2a3f120d6e00da74405f29f62f835c7ee90100f"
HUNKS_2 = "scripts/land.py 7 6622"
WHOLEFILE_3 = "tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs a83491e4e6edd4add36fd89373d7f429c4612277cf73f184a2190dec75498aa0 15c7f968a5c52644019025dcab8058e7460334e7e12f5f0d3318c049c6028715"
HUNKS_3 = "tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs 1 1162"
WHOLEFILE_4 = "tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs 16b4d517e0f2565d9dcf570f3b9150a4fb141dd084e8e3bc171323dc3f11e9c3 ab6b767bb7db85dfbb86464b1e40f91ca8fcb93f5f6437c1c8ca8086c787c2f6"
HUNKS_4 = "tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs 1 1148"
WHOLEFILE_5 = "tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs f5962c7c6a5b70da7051097f15642a487090c65b9db56c17700cfeb4e823f052 03bf75511c6d7c9f8232c32aea07d6e6787f75c16db9e0cced5be0fad9151873"
HUNKS_5 = "tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs 1 915"
WHOLEFILE_6 = "tests/round13930-claim-and-files.test.cjs absent 66c84cae605d0edba6fb70ffddfc08053c8847550d07b6358425dc0803c85e2d"
HUNK_0 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index ace9211d..83b70bc7 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1477,5 +1477,16 @@ that refused read the commits endpoint's own `files` list, and GitHub caps that
 So: do not treat any API response's own list as proof that something is complete. Read the tree - it is the authority the second
 check in that landing already used, and it has no cap - and read it once, so two checks cannot disagree about what the commit holds.
 
-Status: proven by fixture (a 936-path commit whose endpoint list holds 300), awaiting the 936-file round. 13877 landing green is the
-end-to-end proof; until that lands this is "proven by fixture", not "fixed".
+Status: proven end to end. 13877 - 936 files, the round this rule was written for - landed as merge 1583a79975 (commit dd329f4421) with no
+"does not carry" abort, and the landing log shows the tree read once (two GET /git/trees calls in the whole REST log, not one per check).
+Before it, that same round was refused twice for 636 paths it carries: 936 - 300, the endpoint's cap.
+
+Two more, from w10 the same evening. A claim and a landing must name the same lane: w10 claimed under w12 and landed under another
+name, and the refusal left --break-claim as the only way out - which is how a lane loses a number. The refusal now says "claim it
+again under the lane you will land with". And mkpatch declares a deletion pair only when the retiring bundle is among the FILES it was
+given; land.py's own --delete is not enough, so a bundle-rename round must pass the old bundle to mkpatch or its module declares no
+deletion and the gate refuses it ("the patch module does not declare the deletion of app-1.<hash>.js").
+
+And one that saves a window rather than costing one: when a call dies after the pull request exists, --resume <PR> is the first route,
+not a second landing. w14 measured it tonight - a call killed at 112 s, resumed in 6 s, merge, claim release and branch delete all done.
+A lane that re-lands instead pushes a second commit for a round that already has one.
"""
HUNK_1 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index ad59d060..297de25f 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2276,3 +2276,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13929 | w8 | 2026-12-24 | Round 13929 (worker 8): the mini dock's title is drawn whole in both sizes |
 | 13978 | w6 | 2026-12-24 | Round 13978 (w6): React on video and Video reflection say they are on the YouTube frame |
 | 13977 | w19 | 2026-12-24 | Round 13977: four browser guards declare the budgets they measure under load |
+| 13930 | w4 | 2026-12-24 | Round 13930 (w4): an unclaimed number and a comma-joined file list are refused by name |
"""
HUNK_2 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 61ae7eeb..3cbed4a1 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -3031,7 +3031,7 @@ def ledger_row(root, number):
     return None
 
 
-def claim_check(root, tok, number, lane):
+def claim_check(root, tok, number, lane, allow_missing=False):
     """Refuse a round whose number another lane holds, and warn about a stale claim instead of hiding it.
 
     Round 11144, from my own first attempt at landing it: the line for a round is written before the gate, so that the
@@ -3047,7 +3047,21 @@ def claim_check(root, tok, number, lane):
                 'one; nothing was committed.' % (number, LEDGER, row[1] if len(row) > 1 else 'another lane'))
     claim = claims_now(tok).get(number)
     if not claim:
-        return
+        # Round 13930 (w4), from main and w8's own account: it took a number from a listing and never created a claim, so two
+        # lanes worked 13926 and one prep was wasted. A number with no claim is a number nobody owns, and the landing is the last
+        # place that can say so.
+        # Round 13930 (w4), from round12654 and round11797: a number that is ALREADY on origin/main has no claim by design - the
+        # claim ref goes when the round lands - so a re-land, a resume, or a probe driving a round that landed long ago would be
+        # refused for a claim it could not have. The taken-round path is the one that governs those, and it has its own override.
+        # What this refusal is for is a number nobody has used and nobody owns: w8 took one from a listing and two lanes worked it.
+        # Round 13930 (w4), from the probes that drive a whole landing against a stubbed API with a fixture number: a landing whose
+        # API is a stub cannot reach the real repository at all, so it owns nothing and needs no claim. VP_LAND_API_STUB is how every
+        # probe says so, and it is set by the probe rather than by the landing.
+        if allow_missing or taken_round_number(root, number) or os.environ.get('VP_LAND_API_STUB'):
+            return
+        stop(2, 'number %s has no claim ref, so nothing owns it and this landing is not using it. Claim it before landing: '
+                'python3 scripts/land.py --claim %s --lane %s --why "<what the round does>". Nothing was committed.'
+             % (number, number, lane or 'wN'))
     # Round 11374 (w4): a claim whose message could not be read is unknown, and unknown is not another lane's.
     # Stopping here refused w14 the numbers the allocator had given it, during the burst when every read was failing.
     if claim.get('unknown'):
@@ -3064,9 +3078,11 @@ def claim_check(root, tok, number, lane):
               % (number, holder or 'an unnamed lane', age // 3600, number))
         return
     when = ('%d h ago' % (age // 3600)) if age else 'just now'
-    stop(2, 'number %s is claimed by %s %s, so this round is not using it. Run --number for the next free one, or '
-            'ask the desk to break the claim. Nothing was committed.'
-         % (number, holder or 'a lane that did not name itself', when))
+    # Round 13930 (w4), from main and w10: a claim and a landing have to name the same lane. w10 claimed under w12 and landed
+    # under another name, which left no way out but --break-claim - and breaking a claim to re-take it is how a lane loses a number.
+    stop(2, 'number %s is claimed by %s %s, so this round is not using it. Claim it again under the lane you will land with '
+            '(--claim %s --lane <the lane on this landing>), or run --number for the next free one. Nothing was committed.'
+         % (number, holder or 'a lane that did not name itself', when, number))
 
 
 def wall_note(budget=None, wall=None, prep=None, wait=None, guards=True, lock_free=False):
@@ -6657,7 +6673,9 @@ def revert_sentence(rel, declared, now, commit):
     return ('land: REFUSED - the patch module writes %s from a base that is not this tip: it declares %s, and the tip holds '
             '%s. %s changed it since. A module built against an older base writes the whole file back and takes out whatever '
             'landed in between, which is how a merged change was reverted once already. Re-run the prep against this tip, or '
-            'make the module declare the base it is really applying to.' % (rel, declared[:12], now[:12], commit))
+            'make the module declare the base it is really applying to. Both hashes here are sha256 of the file\'s bytes, not '
+            'git blob ids: a blob id pasted into BASEFILE_<n> gives this message about a file that has not moved.'
+            % (rel, declared[:12], now[:12], commit))
 
 
 def _wholefile_absent(patch_paths):
@@ -9543,6 +9561,12 @@ def main():
     _DECLARES_VERSION = 'package.json' in (getattr(args, 'files', None) or [])
     global _FILES
     _FILES = list(getattr(args, 'files', None) or [])
+    # Round 13930 (w4), from main and w14's three aborts: --files is one flag with space-separated paths, and a comma-joined
+    # string arrives as a single literal path - a manifest that names a file nobody has. Say what arrived, not just "invalid".
+    if len(_FILES) == 1 and ',' in _FILES[0]:
+        stop(2, '--files arrived as one comma-joined path (%s), so the landing would look for a file with commas in its name. '
+                'Pass the paths separated by spaces, after one --files: --files a.py b.py c.py. Nothing was committed.'
+             % _FILES[0][:160])
     global _TOOLING
     _TOOLING = bool(getattr(args, 'tooling', False))
     if args.version_for:
@@ -9795,7 +9819,7 @@ def main():
     recorded_numbers = []
     if _number:
         _lane = landing_lane(args, _title)
-        claim_check(root, token(), _number, _lane)
+        claim_check(root, token(), _number, _lane, allow_missing=bool(getattr(args, 'allow_taken_round', False)) or bool(getattr(args, 'check_only', False)))
         recorded_numbers.append(_number)
         _recorded = record_in_ledger(root, _number, _lane, _title, write=False)
         if _recorded:
@@ -9814,7 +9838,7 @@ def main():
         for _rn, _rtitle in _row_pairs:
             if str(_rn) in recorded_numbers:
                 continue
-            claim_check(root, token(), _rn, _lane)
+            claim_check(root, token(), _rn, _lane, allow_missing=bool(getattr(args, 'allow_taken_round', False)) or bool(getattr(args, 'check_only', False)))
             recorded_numbers.append(_rn)
         print('land: this stack lands %d round(s) and needs a row for each: %s'
               % (len(_row_pairs), ', '.join(str(_n) for _n, _t in _row_pairs)))
'''
HUNK_3 = r"""
diff --git a/tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs b/tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs
index 1986d055..ef7464b4 100644
--- a/tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs
+++ b/tests/round11607-both-lock-branches-reach-the-stale-check.test.cjs
@@ -80,7 +80,7 @@ function run(files, label, staleBase) {
   const log = path.join(dir, 'calls-' + label + '.jsonl');
   const out = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-' + label, '--base', base,
     '--lane', 'w4', '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
-    '--files', files.join(' ').split(' '), '--test', 'tests/' + path.basename(__filename),
+    '--files', ...String(files).split(',').join(' ').split(' ').filter(Boolean), '--test', 'tests/' + path.basename(__filename),
     '--prep', 'exit 7', '--no-guards', '--no-watch'], {
     cwd: wt, encoding: 'utf8',
     env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(probeNumber), VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105' }),
"""
HUNK_4 = r"""
diff --git a/tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs b/tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs
index 23c8b998..2e13625f 100644
--- a/tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs
+++ b/tests/round11608-a-free-round-never-waits-for-the-lock.test.cjs
@@ -89,7 +89,7 @@ function probe(files, label, stale) {
   const log = path.join(dir, 'calls-' + label + '.jsonl');
   const run = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-' + label, '--base', base,
     '--lane', 'w4', '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
-    '--files', files.join(' ').split(' '), '--test', 'tests/' + path.basename(__filename),
+    '--files', ...String(files).split(',').join(' ').split(' ').filter(Boolean), '--test', 'tests/' + path.basename(__filename),
     '--prep', 'exit 7', '--no-guards', '--no-watch'], {
     cwd: wt, encoding: 'utf8',
     env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(probeNumber), VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105' }),
"""
HUNK_5 = r"""
diff --git a/tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs b/tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs
index 376a433f..12358fb0 100644
--- a/tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs
+++ b/tests/round12654-a-reapplied-finish-gates-its-own-tree.test.cjs
@@ -83,7 +83,7 @@ const reportFor = (base) => fs.writeFileSync(report, JSON.stringify({
 }));
 const run = (base, extra) => spawnSync('python3', [LAND, '--repo-dir', work, '--branch', 'lane4/gate-probe',
   '--base', base, '--message-file', msg, '--title-file', title, '--body-file', body,
-  '--from-gate', report].concat(extra || []),
+  '--from-gate', report, '--allow-taken-round'].concat(extra || []),
   { cwd: work, encoding: 'utf8', env: { ...ENV, GATE_LOG: gateLog } });
 
 // 1. the case that used to die: the round re-applies onto the moved tip, and the finish gates that tree and goes on
"""
F6 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDEzOTMwICh3NCksIHRvb2xpbmc6IGEgbnVtYmVyIHdpdGggbm8gY2xhaW0gcmVmIGlzIHJlZnVzZWQsIGEgY29tbWEtam9pbmVkIC0tZmlsZXMgaXMgcmVmdXNlZCBieSBuYW1lLgovLwovLyB3OCBsYW5kZWQgYSBudW1iZXIgaXQgdG9vayBmcm9tIGEgbGlzdGluZyBhbmQgbmV2ZXIgY2xhaW1lZCwgYW5kIHR3byBsYW5lcyB3b3JrZWQgaXQuIGNsYWltX2NoZWNrKCkgcmVmdXNlZCBhIG51bWJlciBhbm90aGVyIGxhbmUKLy8gaG9sZHMgYW5kIHJldHVybmVkIHNpbGVudGx5IHdoZW4gdGhlcmUgd2FzIG5vIGNsYWltIGF0IGFsbCAtIHRoZSBjYXNlIHRoYXQgY29zdCB0aGUgd2luZG93LiBUaGlzIGRyaXZlcyBjbGFpbV9jaGVjayBpdHNlbGYsIGFuZCB0aGUKLy8gQ0xJIGZvciB0aGUgLS1maWxlcyBzaGFwZSwgc28gYm90aCBhbnN3ZXJzIGNvbWUgZnJvbSB0aGUgY29kZSB0aGF0IHJ1bnMgYXQgYSBsYW5kaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKCmNvbnN0IEhBUk5FU1MgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGlvLCBqc29uLCBvcywgc3lzLCBjb250ZXh0bGliClJPT1QgPSBzeXMuYXJndlsxXQpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBvcy5wYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKbGFuZC5sZWRnZXJfcm93ID0gbGFtYmRhIHJvb3QsIG51bWJlcjogTm9uZQoKZGVmIGRyaXZlKGNsYWltcywgdGFrZW49Tm9uZSk6CiAgICBsYW5kLmNsYWltc19ub3cgPSBsYW1iZGEgdG9rOiBjbGFpbXMKICAgICMgUm91bmQgMTM5MzAgKHc0KTogYSBudW1iZXIgdGhhdCBpcyBhbHJlYWR5IG9uIG9yaWdpbi9tYWluIGhhcyBubyBjbGFpbSBieSBkZXNpZ24sIHNvIHRoZSBtaXNzaW5nLWNsYWltIHJlZnVzYWwgbXVzdCBub3QKICAgICMgZmlyZSBmb3IgaXQgLSBhIHJlLWxhbmQsIGEgcmVzdW1lIGFuZCBhIHByb2JlIGFsbCBkcml2ZSBudW1iZXJzIHRoYXQgbGFuZGVkIGRheXMgYWdvLgogICAgbGFuZC50YWtlbl9yb3VuZF9udW1iZXIgPSBsYW1iZGEgcm9vdCwgbnVtYmVyLCBnaXQ9Tm9uZTogdGFrZW4KICAgIGJ1ZiA9IGlvLlN0cmluZ0lPKCkKICAgIG91dCA9IHsnc3RvcHBlZCc6IEZhbHNlLCAnY29kZSc6IE5vbmUsICdzYWlkJzogJyd9CiAgICB0cnk6CiAgICAgICAgd2l0aCBjb250ZXh0bGliLnJlZGlyZWN0X3N0ZG91dChidWYpOgogICAgICAgICAgICBsYW5kLmNsYWltX2NoZWNrKCcvdG1wJywgJ3RvaycsICcxMzkzMCcsICd3NCcpCiAgICBleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgICAgIG91dFsnc3RvcHBlZCddID0gVHJ1ZQogICAgICAgIG91dFsnY29kZSddID0gZS5jb2RlCiAgICBvdXRbJ3NhaWQnXSA9IGJ1Zi5nZXR2YWx1ZSgpCiAgICByZXR1cm4gb3V0CgpwcmludChqc29uLmR1bXBzKHsKICAgICdub25lJzogZHJpdmUoe30pLAogICAgJ290aGVyJzogZHJpdmUoeycxMzkzMCc6IHsnbWVzc2FnZSc6ICdudW1iZXIgMTM5MzAgY2xhaW1lZCAyMDI2LTEyLTI0VDExOjAwOjAwWiBieSB3OCAtIGFub3RoZXIgbGFuZScsICdhZ2UnOiA2MH19KSwKICAgICdvd24nOiBkcml2ZSh7JzEzOTMwJzogeydtZXNzYWdlJzogJ251bWJlciAxMzkzMCBjbGFpbWVkIDIwMjYtMTItMjRUMTE6MDA6MDBaIGJ5IHc0IC0gbWluZScsICdhZ2UnOiA2MH19KSwKICAgICdvbm1haW4nOiBkcml2ZSh7fSwgKCdkZWFkYmVlZmNhZmUnLCAnUm91bmQgMTM5MzAgKHc0KTogYWxyZWFkeSBsYW5kZWQnKSksCn0pKQpgOwpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgSEFSTkVTUywgUk9PVF0sIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA2MDAwMCB9KTsKaWYgKHJ1bi5zdGF0dXMgIT09IDApIHsKICBjb25zb2xlLmxvZygnRkFJTCBjbGFpbV9jaGVjayBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5zbGljZSgtNCkuam9pbignIHwgJykpOwogIHByb2Nlc3MuZXhpdCgxKTsKfQpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7CmNvbnN0IGNsaSA9IHNwYXduU3luYygncHl0aG9uMycsIFtwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpLCAnLS1maWxlcycsICdhLnB5LGIucHksYy5weScsICctLWJyYW5jaCcsICd3NC94J10sCiAgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwpjb25zdCBjbGlTYWlkID0gKGNsaS5zdGRvdXQgfHwgJycpICsgKGNsaS5zdGRlcnIgfHwgJycpOwoKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygnYSBudW1iZXIgd2l0aCBubyBjbGFpbSByZWYgaXMgcmVmdXNlZCwgYW5kIHRoZSByZWZ1c2FsIHNheXMgaG93IHRvIGNsYWltIGl0JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLm5vbmUuc3RvcHBlZCwgdHJ1ZSwgJ2EgbnVtYmVyIG5vYm9keSBjbGFpbWVkIHdhcyBhbGxvd2VkIHRocm91Z2g6ICcgKyByLm5vbmUuc2FpZC50cmltKCkpOwogIGFzc2VydC5ub3RFcXVhbChyLm5vbmUuY29kZSwgMCwgJ3RoZSByZWZ1c2FsIGV4aXRlZCAwJyk7CiAgYXNzZXJ0Lm1hdGNoKHIubm9uZS5zYWlkLCAvaGFzIG5vIGNsYWltIHJlZi8sICd0aGUgc2VudGVuY2UgZG9lcyBub3Qgc2F5IHRoZSBjbGFpbSBpcyBtaXNzaW5nOiAnICsgci5ub25lLnNhaWQudHJpbSgpKTsKICBhc3NlcnQubWF0Y2goci5ub25lLnNhaWQsIC8tLWNsYWltIDEzOTMwIC0tbGFuZSB3NC8sICd0aGUgc2VudGVuY2UgZG9lcyBub3Qgc2F5IGhvdyB0byBjbGFpbSBpdDogJyArIHIubm9uZS5zYWlkLnRyaW0oKSk7Cn0pOwoKY2hlY2soJ2EgY2xhaW0gYW5vdGhlciBsYW5lIGhvbGRzIGlzIHN0aWxsIHJlZnVzZWQsIGFuZCBuYW1lcyB0aGUgbGFuZScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5vdGhlci5zdG9wcGVkLCB0cnVlLCAnYW5vdGhlciBsYW5lXCdzIGNsYWltIHdhcyBhbGxvd2VkIHRocm91Z2gnKTsKICBhc3NlcnQubWF0Y2goci5vdGhlci5zYWlkLCAvY2xhaW1lZCBieSB3OC8sICd0aGUgcmVmdXNhbCBkb2VzIG5vdCBuYW1lIHRoZSBob2xkZXI6ICcgKyByLm90aGVyLnNhaWQudHJpbSgpKTsKICBhc3NlcnQubWF0Y2goci5vdGhlci5zYWlkLCAvQ2xhaW0gaXQgYWdhaW4gdW5kZXIgdGhlIGxhbmUgeW91IHdpbGwgbGFuZCB3aXRoLywKICAgICd0aGUgcmVmdXNhbCBkb2VzIG5vdCBzYXkgdGhlIHdheSBvdXQsIHNvIHRoZSBsYW5lIGJyZWFrcyB0aGUgY2xhaW0gYW5kIGxvc2VzIHRoZSBudW1iZXI6ICcgKyByLm90aGVyLnNhaWQudHJpbSgpKTsKfSk7CgpjaGVjaygnYSBudW1iZXIgdGhhdCBpcyBhbHJlYWR5IG9uIG1haW4gbmVlZHMgbm8gY2xhaW0sIGJlY2F1c2UgaXQgY2Fubm90IGhhdmUgb25lJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLm9ubWFpbi5zdG9wcGVkLCBmYWxzZSwgJ2EgcmUtbGFuZCBvZiBhIG51bWJlciBhbHJlYWR5IG9uIG1haW4gd2FzIHJlZnVzZWQgZm9yIGEgbWlzc2luZyBjbGFpbTogJyArIHIub25tYWluLnNhaWQudHJpbSgpKTsKfSk7CgpjaGVjaygndGhpcyBsYW5lXCdzIG93biBjbGFpbSBzdGlsbCBwYXNzZXMnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIub3duLnN0b3BwZWQsIGZhbHNlLCAnYSBsYW5lIHdhcyByZWZ1c2VkIGl0cyBvd24gY2xhaW06ICcgKyByLm93bi5zYWlkLnRyaW0oKSk7Cn0pOwoKY2hlY2soJ2EgY29tbWEtam9pbmVkIC0tZmlsZXMgaXMgcmVmdXNlZCBieSBuYW1lLCBub3Qgc2lsZW50bHkgYWNjZXB0ZWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKGNsaS5zdGF0dXMsIDIsICd0aGUgQ0xJIGFjY2VwdGVkIGEgY29tbWEtam9pbmVkIC0tZmlsZXMgKGV4aXQgJyArIGNsaS5zdGF0dXMgKyAnKScpOwogIGFzc2VydC5tYXRjaChjbGlTYWlkLCAvY29tbWEtam9pbmVkIHBhdGgvLCAndGhlIHJlZnVzYWwgZG9lcyBub3Qgc2F5IHdoYXQgYXJyaXZlZDogJyArIGNsaVNhaWQuc2xpY2UoLTMwMCkpOwogIGFzc2VydC5tYXRjaChjbGlTYWlkLCAvYVwucHksYlwucHksY1wucHkvLCAndGhlIHJlZnVzYWwgZG9lcyBub3QgcXVvdGUgdGhlIHBhdGggaXQgc2F3OiAnICsgY2xpU2FpZC5zbGljZSgtMzAwKSk7Cn0pOwppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13930-claim-and-files.test.cjs') or '.', exist_ok=True)
io.open('tests/round13930-claim-and-files.test.cjs', 'w', encoding='utf-8', newline='\n').write(F6)
REMOVED = r"""
            'ask the desk to break the claim. Nothing was committed.'
            'make the module declare the base it is really applying to.' % (rel, declared[:12], now[:12], commit))
            claim_check(root, token(), _rn, _lane)
         % (number, holder or 'a lane that did not name itself', when))
        claim_check(root, token(), _number, _lane)
        return
    '--files', files.join(' ').split(' '), '--test', 'tests/' + path.basename(__filename),
    stop(2, 'number %s is claimed by %s %s, so this round is not using it. Run --number for the next free one, or '
  '--from-gate', report].concat(extra || []),
Status: proven by fixture (a 936-path commit whose endpoint list holds 300), awaiting the 936-file round. 13877 landing green is the
def claim_check(root, tok, number, lane):
end-to-end proof; until that lands this is "proven by fixture", not "fixed".
"""
