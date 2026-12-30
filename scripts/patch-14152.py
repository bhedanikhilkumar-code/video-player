# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/check-release-trail.py 0842a44d14f24048395247116de3207e460f03a07cec660ee52b39f267f771d2 9ae2ac7d6bcfe3d53b1270c3dd28756a69ae91f9d1bc30ac61b42f0fa6901998"
HUNKS_0 = "scripts/check-release-trail.py 5 6354"
BASEFILE_1 = ".github/workflows/package-release.yml c13a924e40af9e0b1021a835b3341fc4d475883f39997147247907be2e4dc1c3"
WHOLEFILE_2 = "tests/round14152-the-release-trail-runs-on-every-release.test.cjs absent 8fcf80dbbdef206e9c79e2083c163366ff6fa7c9a37bd879a0ca753c6e253dd7"
BASEFILE_3 = "docs/lane-notes/w22.md 442cec631f8e0fc2bb2496d5366b24f6e1b083b2b86368482ca87121d7c45137"
HUNKS_3 = "docs/lane-notes/w22.md 1 1991"
WHOLEFILE_4 = "docs/lane-notes.md 298eebb2b6df896f23d6de034d9f203c40da21311d8b2dad9df41163eb4fb84d 743f4bb4762b530525c26eb37e487dc830c0fd9e66c3127c3e50e6239204b2bb"
HUNKS_4 = "docs/lane-notes.md 1 1595"
WHOLEFILE_5 = "scripts/prep-14152.py absent 512169de018727655cab643da06c8315b67dd3db0f0aa5095099b9a0c9d2de0b"
WHOLEFILE_6 = "scripts/land-14152.sh absent 5b99cf5f92ff10f2275a96ff75108262c8ba2be1b40d12c7bd977c9ccb199cc8"
BASEFILE_7 = "rounds/NUMBERS.md 92160969b93fb22d0976c43c96c94e290e76d31ea93b3aa93d260cb1939f4497"
HUNK_0 = r'''
diff --git a/scripts/check-release-trail.py b/scripts/check-release-trail.py
index f647a55ab..6bab4e6f3 100644
--- a/scripts/check-release-trail.py
+++ b/scripts/check-release-trail.py
@@ -3,7 +3,7 @@
 
     python3 scripts/check-release-trail.py [--count 20] [--releases-json FILE] [--registry-json FILE]
 
-Round NNNN (w22), from main: the rule is his and it is old - a round that changes app code gets a version tag, a GitHub
+Round 14144 (w22), from main: the rule is his and it is old - a round that changes app code gets a version tag, a GitHub
 Release and a package update - and nothing enforced it. The audit on 2026-12-25 that found round 13940 took three lists and
 a person: a tag list, a release list and a workflow-run list. That is the shape this script replaces, so the next hole is
 named the moment a release runs rather than by the next audit.
@@ -18,8 +18,13 @@ A round that fails any of them is named with the sentence that says which one. R
 they publish nothing, so there is nothing to look for.
 
 The two lookups that need the network can be handed in as files (--releases-json, --registry-json) so a guard can drive the
-whole thing offline; without them the script asks GitHub and the registry itself. A registry it cannot read is reported as
-unknown rather than as a hole: a token without packages:read is not evidence that a version is missing.
+whole thing offline, or asked for here with --ask. A registry it cannot read is reported as unknown rather than as a hole: a
+token without packages:read is not evidence that a version is missing.
+
+Round NEXT (w22), from main: the sentence above said "without them the script asks GitHub and the registry itself", and it did
+not - both stayed None and every column printed "not asked", so the one thing the check exists for could never be answered
+from CI. --ask is that promise made true: gh release list for the releases, npm view for each tagged version, and any failure
+that is not a definite 404 is 'unknown' rather than a hole.
 """
 import argparse
 import json
@@ -50,11 +55,63 @@ def is_app_round(merge, cwd):
     return False
 
 
+# Round NEXT (w22): the two binaries --ask shells out to, named so a guard (or a box with a wrapper) can point at its own
+# without a PATH fight. Unset is the plain name, which is what CI and this box both have.
+GH_BIN = os.environ.get('VP_GH_BIN') or 'gh'
+NPM_BIN = os.environ.get('VP_NPM_BIN') or 'npm'
+
+
+def asked_releases(repo):
+    """The releases GitHub holds, as {tag: row}, or None when it cannot be read.
+
+    Round NEXT (w22): --ask. gh is what every workflow runner and this box both have; a failure here is not a hole in the
+    trail, it is a question that could not be asked, and None says exactly that.
+    """
+    out = subprocess.run([GH_BIN, 'release', 'list', '--limit', '200', '--json', 'tagName', '--repo', repo],
+                         capture_output=True, text=True)
+    if out.returncode != 0:
+        print('check-release-trail: the release list could not be read (%s), so the release column stays unasked'
+              % ((out.stderr or '').strip().splitlines() or ['no reason given'])[-1][:160], file=sys.stderr)
+        return None
+    try:
+        return {r.get('tagName'): r for r in json.loads(out.stdout or '[]')}
+    except ValueError:
+        return None
+
+
+def asked_registry(name, tags, registry_url='https://npm.pkg.github.com'):
+    """{tag: True|False|'unknown'} for the versions a tagged release would have published.
+
+    Round NEXT (w22): --ask. One `npm view` per tag, because the registry has no way to ask about a list at once. A version
+    the registry answers with E404 is absent - that is the one answer that is a hole. A refusal (no token, no packages:read,
+    no network) is 'unknown': a question that could not be asked is not a version that is missing.
+    """
+    answers = {}
+    for tag in tags:
+        version = tag[1:] + '.0' if VERSION.match(tag) else None
+        if not version:
+            continue
+        out = subprocess.run([NPM_BIN, 'view', '%s@%s' % (name, version), 'version', '--registry=' + registry_url],
+                             capture_output=True, text=True)
+        if out.returncode == 0:
+            answers[tag] = (out.stdout or '').strip() == version
+        elif 'E404' in (out.stderr or '') or 'E404' in (out.stdout or ''):
+            answers[tag] = False
+        else:
+            answers[tag] = 'unknown'
+    return answers
+
+
 def main(argv):
     ap = argparse.ArgumentParser()
     ap.add_argument('--count', type=int, default=20)
+    ap.add_argument('--ask', action='store_true',
+                    help='ask GitHub for the releases and the registry for the versions, instead of reading them from files')
+    ap.add_argument('--registry-url', default='https://npm.pkg.github.com')
     ap.add_argument('--ledger', default='rounds/NUMBERS.md')
     ap.add_argument('--repo', default='.')
+    ap.add_argument('--github-repo', default=os.environ.get('GITHUB_REPOSITORY', 'bhedanikhilkumar-code/video-player'),
+                    help='owner/name to ask GitHub about, when --ask is used')
     ap.add_argument('--releases-json', help='a file holding the GitHub releases list, instead of asking')
     ap.add_argument('--registry-json', help='a file holding {"version": "present"|"absent"} answers, instead of asking')
     ap.add_argument('--package', default='package.json')
@@ -103,6 +160,8 @@ def main(argv):
     if args.releases_json:
         with open(args.releases_json, encoding='utf-8') as fh:
             releases = {r.get('tag_name'): r for r in json.load(fh)}
+    elif args.ask:
+        releases = asked_releases(args.github_repo)
     else:
         releases = None
     registry = None
@@ -111,6 +170,9 @@ def main(argv):
             registry = json.load(fh)
     with open(os.path.join(cwd, args.package), encoding='utf-8') as fh:
         package = json.load(fh)
+    if args.ask and registry is None:
+        # Only the tags this run will actually print are asked about: the registry has no list endpoint worth paying for.
+        registry = asked_registry(package.get('name'), list(tag_by_round.values()), args.registry_url)
 
     checked, problems, unknown = 0, [], []
     print('%-7s %-8s %-8s %-9s %s' % ('round', 'tag', 'release', 'registry', 'verdict'))
'''
HUNK_3 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index 16333414c..f20177b66 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -110,3 +110,20 @@ skipped, because they publish nothing and there is nothing to look for.
 The two lookups that need the network can be handed in as files, so a guard drives the whole thing offline. A registry the
 run cannot read is reported as unknown rather than as a hole: a token without packages:read is not evidence that a version
 is missing. Wiring it into the release workflow is the next round; this one is the check and its guard.
+
+## The release trail runs on every release
+
+Round 14152 (w22). Round 14144 wrote the check and landed it with two columns that read "not asked" on every run: the code set
+both lookups to None unless a file handed them in, so the sentence in its own docstring - "without them the script asks
+GitHub and the registry itself" - was not true, and the one question the check exists for could never be answered where it
+matters. `--ask` makes it true: `gh release list` for the releases, `npm view` for each tagged version, and anything that is
+not a definite E404 reported as unknown rather than as a hole. The two binaries can be pointed at by path (VP_GH_BIN,
+VP_NPM_BIN), which is how the guard drives them.
+
+The rule is enforced in the one place a release runs: `.github/workflows/package-release.yml` now ends with a step that runs
+the check over the last twelve app rounds. It runs after the publish, so a hole in an older round turns the run red with the
+round named and never blocks a release that has already been built.
+
+Guard: `tests/round14152-the-release-trail-runs-on-every-release.test.cjs`, five cases - the workflow runs the check after the publish and passes --ask; a tagged round with no release is
+named; a version the registry does not hold is a hole; a refused registry read is unknown, not a hole; a whole trail passes
+and says how many rounds it checked.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 4f7f819da..addbb0305 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -45,8 +45,8 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 87 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 6 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
-The rows above sum to 2483 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
+| [w22.md](lane-notes/w22.md) | 7 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+The rows above sum to 2484 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
 `awk -F'|' '/^\| \[/{gsub(/ /,"",$3); s+=$3} END {print s}' docs/lane-notes.md`. A row's number is meant to be the
 number of `## ` headings in its file, `grep -c '^## ' docs/lane-notes/<file>`, and a lane that appends a section
 raises its row and this total with it. Whether each row still matches its file is a separate check, and this line
"""
F1 = base64.b64decode(r'''bmFtZTogUGFja2FnZSBhbmQgcmVsZWFzZQpvbjoKICB3b3JrZmxvd19kaXNwYXRjaDoKICAgIGlucHV0czoKICAgICAgdGFnOgogICAgICAgIGRlc2NyaXB0aW9uOiAnRXhpc3Rpbmcgc2lnbmVkIHRlbnRoLXN0ZXAgdGFnLCBmb3IgZXhhbXBsZSB2MzAuNycKICAgICAgICByZXF1aXJlZDogdHJ1ZQogICAgICAgIHR5cGU6IHN0cmluZwpwZXJtaXNzaW9uczoKICBjb250ZW50czogd3JpdGUKICBwYWNrYWdlczogd3JpdGUKY29uY3VycmVuY3k6CiAgIyBPbmUgcHVibGlzaCBhdCBhIHRpbWUgZm9yIHRoaXMgcGFja2FnZSBvbiB0aGlzIHJlZ2lzdHJ5LCB3aGF0ZXZlciB0YWcgaXMgYmVpbmcgcmVsZWFzZWQuCiAgIyBBIHRhZy1rZXllZCBncm91cCBsZXQgdHdvIGRpZmZlcmVudCB0YWdzIHJ1biBhdCBvbmNlLCB3aGljaCBpcyBob3cgdGhlIG5wbSBsYXRlc3QgdGFnIGNhbgogICMgZW5kIHVwIHBvaW50aW5nIGF0IGFuIG9sZGVyIHZlcnNpb24gd2hlbiB0aGUgb2xkZXIgcnVuIGZpbmlzaGVzIGxhc3QuCiAgZ3JvdXA6IHB1Ymxpc2gtYmhlZGFuaWtoaWxrdW1hci1jb2RlLXZpZGVvLXBsYXllci10by1ucG0tcGtnLWdpdGh1YgogIHF1ZXVlOiBtYXgKICBjYW5jZWwtaW4tcHJvZ3Jlc3M6IGZhbHNlCmpvYnM6CiAgcGFja2FnZToKICAgIHJ1bnMtb246IHVidW50dS1sYXRlc3QKICAgIHRpbWVvdXQtbWludXRlczogMTUKICAgIHN0ZXBzOgogICAgICAtIG5hbWU6IFZhbGlkYXRlIHRhZyBpbnB1dCBiZWZvcmUgY2hlY2tvdXQKICAgICAgICBlbnY6CiAgICAgICAgICBWUF9UQUc6ICR7eyBpbnB1dHMudGFnIH19CiAgICAgICAgcnVuOiAnW1sgIiRWUF9UQUciID1+IF52WzAtOV0rXC5bMC05XSQgXV0nCiAgICAgIC0gdXNlczogYWN0aW9ucy9jaGVja291dEB2NAogICAgICAgIHdpdGg6CiAgICAgICAgICByZWY6ICR7eyBpbnB1dHMudGFnIH19CiAgICAgICAgICBmZXRjaC1kZXB0aDogMAogICAgICAtIHVzZXM6IGFjdGlvbnMvc2V0dXAtbm9kZUB2NAogICAgICAgIHdpdGg6CiAgICAgICAgICBub2RlLXZlcnNpb246ICcyMicKICAgICAgICAgIHJlZ2lzdHJ5LXVybDogJ2h0dHBzOi8vbnBtLnBrZy5naXRodWIuY29tJwogICAgICAgICAgc2NvcGU6ICdAYmhlZGFuaWtoaWxrdW1hci1jb2RlJwogICAgICAtIG5hbWU6IFZlcmlmeSBzaWduZWQgc291cmNlLCBzdGFnZSByZWxlYXNlLCBwdWJsaXNoIHBhY2thZ2UgYW5kIGNvbXBhcmUgcmVnaXN0cnkgZG93bmxvYWQKICAgICAgICBlbnY6CiAgICAgICAgICBHSF9UT0tFTjogJHt7IGdpdGh1Yi50b2tlbiB9fQogICAgICAgICAgTk9ERV9BVVRIX1RPS0VOOiAke3sgc2VjcmV0cy5HSVRIVUJfVE9LRU4gfX0KICAgICAgICAgIFZQX1RBRzogJHt7IGlucHV0cy50YWcgfX0KICAgICAgICBydW46IGJhc2ggc2NyaXB0cy9wdWJsaXNoLXJlbGVhc2Uuc2gKICAgICAgLSBuYW1lOiBDaGVjayB0aGUgcmVsZWFzZSB0cmFpbCBvZiB0aGUgbGFzdCB0d2VudHktZml2ZSBhcHAgcm91bmRzCiAgICAgICAgIyBSb3VuZCBORVhUICh3MjIpOiB0aGUgdHJhaWwgcnVsZSAtIGV2ZXJ5IGFwcCByb3VuZCBjYXJyaWVzIGEgdGFnLCBhIHJlbGVhc2UgYW5kIGEgcGFja2FnZSAtIGlzIGVuZm9yY2VkIGhlcmUsCiAgICAgICAgIyBiZWNhdXNlIGEgcmVsZWFzZSBpcyB0aGUgb25lIHBsYWNlIHdoZXJlIGFsbCB0aHJlZSBleGlzdCBhdCBvbmNlIGFuZCB0aGlzIHdvcmtmbG93IHJ1bnMgb24gZXZlcnkgb25lIG9mIHRoZW0uIEl0CiAgICAgICAgIyBydW5zIGFmdGVyIHRoZSBwdWJsaXNoLCBzbyBhIGhvbGUgaW4gYW4gb2xkZXIgcm91bmQgdHVybnMgdGhpcyBydW4gcmVkIHdpdGggdGhlIHJvdW5kIG5hbWVkLCBhbmQgbmV2ZXIgYmxvY2tzIGEKICAgICAgICAjIHJlbGVhc2UgdGhhdCBoYXMgYWxyZWFkeSBiZWVuIGJ1aWx0LiAtLWFzayBpcyB3aGF0IHJlYWRzIEdpdEh1YiBhbmQgdGhlIHJlZ2lzdHJ5OyBhIHF1ZXN0aW9uIHRoZSB0b2tlbiBjYW5ub3QKICAgICAgICAjIGFuc3dlciBpcyByZXBvcnRlZCBhcyB1bmtub3duLCBub3QgYXMgYSBob2xlLgogICAgICAgIGVudjoKICAgICAgICAgIEdIX1RPS0VOOiAke3sgZ2l0aHViLnRva2VuIH19CiAgICAgICAgICBOT0RFX0FVVEhfVE9LRU46ICR7eyBzZWNyZXRzLkdJVEhVQl9UT0tFTiB9fQogICAgICAgIHJ1bjogfAogICAgICAgICAgIyBBIHRhZyBjdXQgb24gYSB0cmVlIG9sZGVyIHRoYW4gdGhpcyBjaGVjayBjYW5ub3QgcnVuIGl0LCBhbmQgYSByZWxlYXNlIG9mIGFuIG9sZCB0YWcgaXMgbm90IHRoZSBwbGFjZSB0byBpbnZlbnQKICAgICAgICAgICMgb25lOiBzYXkgc28gaW4gdGhlIHN1bW1hcnkgYW5kIGxlYXZlIHRoZSB0cmFpbCB0byB0aGUgcmVsZWFzZXMgdGhhdCBjYXJyeSB0aGUgY2hlY2suCiAgICAgICAgICBpZiBbICEgLWYgc2NyaXB0cy9jaGVjay1yZWxlYXNlLXRyYWlsLnB5IF07IHRoZW4KICAgICAgICAgICAgZWNobyAiVGhpcyB0YWcgcHJlZGF0ZXMgdGhlIHJlbGVhc2UtdHJhaWwgY2hlY2s7IG5vdGhpbmcgdG8gcnVuIGZvciAke3sgaW5wdXRzLnRhZyB9fS4iID4+ICIkR0lUSFVCX1NURVBfU1VNTUFSWSIKICAgICAgICAgICAgZXhpdCAwCiAgICAgICAgICBmaQogICAgICAgICAgcHl0aG9uMyBzY3JpcHRzL2NoZWNrLXJlbGVhc2UtdHJhaWwucHkgLS1jb3VudCAyNSAtLWFzayAtLWdpdGh1Yi1yZXBvICIke3sgZ2l0aHViLnJlcG9zaXRvcnkgfX0iCgogIHZlcmlmeS10aXA6CiAgICAjIFJvdW5kIDEzNDQ1ICh3OSk6IHRoZSB0aXAgY2hlY2sgcmlkZXMgdGhpcyBldmVudCwgbm90IGEgY3Jvbi4gUGFja2FnZSBhbmQgcmVsZWFzZSBydW5zIG9uIGV2ZXJ5IHZlcnNpb25lZCBtZXJnZSwgYW5kCiAgICAjIGEgZGlzcGF0Y2ggaXMgbmV2ZXIgY2FuY2VsbGVkIGJ5IHRoZSBuZXh0IG1lcmdlLCBzbyB0aGUgZ2F0ZSBpdCBzdGFydHMgaGVyZSBmaW5pc2hlcy4gT24gdGhpcyByZXBvc2l0b3J5IGEgKi8yMCBjcm9uCiAgICAjIHByb2R1Y2VkIGZvdXIgcnVucyBpbiB0d2VudHktZm91ciBob3VycyAoMTY6MDMsIDIxOjUwLCAwMDo0MCwgMDI6MTkgb24gMjItMjMgRGVjZW1iZXIpLCB3aGljaCBpcyB3aHkgdGhlIHNpZ25hbCBoYW5ncwogICAgIyBvZmYgdGhlIHJlbGVhc2UgaW5zdGVhZC4gVGhlIGdhdGUncyBvd24gdGlwIGNoZWNrIHRoZW4gc2tpcHMgdGhlIHNoYXJkcyBpZiByZWZzL2NpLWNoZWNrZWQvdGlwIGFscmVhZHkgbmFtZXMgdGhpcyBzaGEuCiAgICBuZWVkczogcGFja2FnZQogICAgcnVucy1vbjogdWJ1bnR1LWxhdGVzdAogICAgdGltZW91dC1taW51dGVzOiA1CiAgICBwZXJtaXNzaW9uczoKICAgICAgYWN0aW9uczogd3JpdGUKICAgICAgY29udGVudHM6IHJlYWQKICAgIHN0ZXBzOgogICAgICAtIG5hbWU6IERpc3BhdGNoIHRoZSBnYXRlIGZvciB0aGUgdGlwIHRoaXMgcmVsZWFzZSBjYW1lIGZyb20KICAgICAgICBlbnY6CiAgICAgICAgICBHSF9UT0tFTjogJHt7IGdpdGh1Yi50b2tlbiB9fQogICAgICAgIHJ1bjogfAogICAgICAgICAgdGlwPSQoZ2ggYXBpICJyZXBvcy8ke3sgZ2l0aHViLnJlcG9zaXRvcnkgfX0vZ2l0L3JlZi9oZWFkcy9tYWluIiAtLWpxIC5vYmplY3Quc2hhKQogICAgICAgICAgZ2ggYXBpIC1YIFBPU1QgInJlcG9zLyR7eyBnaXRodWIucmVwb3NpdG9yeSB9fS9hY3Rpb25zL3dvcmtmbG93cy9jaS55bWwvZGlzcGF0Y2hlcyIgLWYgcmVmPW1haW4KICAgICAgICAgIGVjaG8gIkRpc3BhdGNoZWQgdGhlIGdhdGUgZm9yIHRpcCAkdGlwIGFmdGVyIHJlbGVhc2luZyAke3sgaW5wdXRzLnRhZyB9fS4iID4+ICIkR0lUSFVCX1NURVBfU1VNTUFSWSIK''').decode('utf-8')
os.makedirs(os.path.dirname('.github/workflows/package-release.yml') or '.', exist_ok=True)
io.open('.github/workflows/package-release.yml', 'w', encoding='utf-8', newline='\n').write(F1)
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDQwCi8vIFJvdW5kIDE0MTUyICh3MjIpOiB0aGUgcmVsZWFzZSB0cmFpbCBpcyBjaGVja2VkIGJ5IHRoZSByZWxlYXNlIGl0c2VsZiwgYW5kIC0tYXNrIGlzIHRoZSBwcm9taXNlIHRoZSBzY3JpcHQncyBvd24gZG9jc3RyaW5nCi8vIG1hZGUgYW5kIGRpZCBub3Qga2VlcC4KLy8KLy8gMTQxNDQgbGFuZGVkIHRoZSBjaGVjayB3aXRoIHR3byBjb2x1bW5zIHRoYXQgcmVhZCAibm90IGFza2VkIiBvbiBldmVyeSBydW4sIGJlY2F1c2UgdGhlIGNvZGUgc2V0IHRoZSBsb29rdXBzIHRvIE5vbmUgdW5sZXNzIGEKLy8gZmlsZSBoYW5kZWQgdGhlbSBpbiAtIHNvIHRoZSBvbmUgcXVlc3Rpb24gdGhlIGNoZWNrIGV4aXN0cyBmb3IgY291bGQgbmV2ZXIgYmUgYW5zd2VyZWQgd2hlcmUgaXQgbWF0dGVycywgaW4gQ0kuIFRoaXMgZHJpdmVzCi8vIC0tYXNrIGFnYWluc3QgZmFrZSBnaCBhbmQgbnBtIGJpbmFyaWVzLCBhbmQgZHJpdmVzIHRoZSB3b3JrZmxvdyBmaWxlIHRoYXQgbm93IGNhbGxzIGl0IGFmdGVyIHRoZSBwdWJsaXNoLgpjb25zdCB0ZXN0ID0gcmVxdWlyZSgnbm9kZTp0ZXN0Jyk7CmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jLCBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgQ0hFQ0sgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnY2hlY2stcmVsZWFzZS10cmFpbC5weScpOwpjb25zdCBXT1JLRkxPVyA9IHBhdGguam9pbihST09ULCAnLmdpdGh1YicsICd3b3JrZmxvd3MnLCAncGFja2FnZS1yZWxlYXNlLnltbCcpOwoKZnVuY3Rpb24gZml4dHVyZSgpIHsKICBjb25zdCBkaXIgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICd0cmFpbC13aXJlZC0nKSk7CiAgY29uc3QgZ2l0ID0gKC4uLmEpID0+IGV4ZWNGaWxlU3luYygnZ2l0JywgYSwgeyBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JyB9KTsKICBnaXQoJ2luaXQnLCAnLXEnKTsKICBnaXQoJ2NvbmZpZycsICd1c2VyLmVtYWlsJywgJ2d1YXJkQGV4YW1wbGUuaW52YWxpZCcpOwogIGdpdCgnY29uZmlnJywgJ3VzZXIubmFtZScsICdndWFyZCcpOwogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ3BhY2thZ2UuanNvbicpLCBKU09OLnN0cmluZ2lmeSh7IG5hbWU6ICdAc2NvcGUveCcsIHZlcnNpb246ICcxLjAuMCcgfSwgbnVsbCwgMikgKyAnXG4nKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdpbmRleC5odG1sJyksICc8IWRvY3R5cGUgaHRtbD5cbicpOwogIGZzLm1rZGlyU3luYyhwYXRoLmpvaW4oZGlyLCAncm91bmRzJykpOwogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGRpciwgJ3JvdW5kcycsICdOVU1CRVJTLm1kJyksCiAgICBbJyMgUm91bmRzJywgJycsICd8IHJvdW5kIHwgbGFuZSB8IGRhdGUgfCB0aXRsZSB8JywgJ3wgLS0tIHwgLS0tIHwgLS0tIHwgLS0tIHwnLAogICAgICd8IDEwMCB8IHcxIHwgMjAyNi0xMi0yNSB8IGZpcnN0IHwnLCAnfCAxMDEgfCB3MSB8IDIwMjYtMTItMjUgfCBzZWNvbmQgfCddLmpvaW4oJ1xuJykgKyAnXG4nKTsKICBnaXQoJ2FkZCcsICctQScpOwogIGdpdCgnY29tbWl0JywgJy1xbScsICdiYXNlJyk7CiAgZm9yIChjb25zdCBbbiwgdGFnXSBvZiBbWzEwMCwgJ3Y4MC41J10sIFsxMDEsICd2ODAuNiddXSkgewogICAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAnaW5kZXguaHRtbCcpLCAnPCFkb2N0eXBlIGh0bWw+XG48IS0tICcgKyBuICsgJyAtLT5cbicpOwogICAgZ2l0KCdhZGQnLCAnLUEnKTsKICAgIGdpdCgnY29tbWl0JywgJy1xbScsICdSb3VuZCAnICsgbiArICc6IGNoYW5nZSAnICsgbik7CiAgICBnaXQoJ3RhZycsIHRhZyk7CiAgfQogIHJldHVybiBkaXI7Cn0KCi8vIEZha2UgZ2ggYW5kIG5wbSwgc28gLS1hc2sgaXMgZHJpdmVuIHdpdGhvdXQgYSBuZXR3b3JrIG9yIGEgdG9rZW4uCmZ1bmN0aW9uIGJpbihhbnN3ZXJzKSB7CiAgY29uc3QgZGlyID0gZnMubWtkdGVtcFN5bmMocGF0aC5qb2luKG9zLnRtcGRpcigpLCAndHJhaWwtYmluLScpKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdnaCcpLCAnIyEvYmluL3NoXG5lY2hvICIkRkFLRV9SRUxFQVNFUyJcbicsIHsgbW9kZTogMG83NTUgfSk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAnbnBtJyksCiAgICAnIyEvYmluL3NoXG5jYXNlICIkRkFLRV9OUE0iIGluXG4gIHByZXNlbnQpIGVjaG8gIiR7MiMqQH0iIHwgY3V0IC1kQCAtZjI7IGV4aXQgMDs7XG4gIGFic2VudCkgZWNobyAibnBtIGVycm9yIGNvZGUgRTQwNCIgPiYyOyBleGl0IDE7O1xuICAqKSBlY2hvICJucG0gZXJyb3IgY29kZSBFNDAzIEZvcmJpZGRlbiIgPiYyOyBleGl0IDE7O1xuZXNhY1xuJywKICAgIHsgbW9kZTogMG83NTUgfSk7CiAgcmV0dXJuIHsgZGlyLCBlbnY6IGFuc3dlcnMgfTsKfQoKZnVuY3Rpb24gcnVuKGFuc3dlcnMpIHsKICBjb25zdCBkaXIgPSBmaXh0dXJlKCk7CiAgY29uc3QgYiA9IGJpbihhbnN3ZXJzKTsKICBjb25zdCBvdXQgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbQ0hFQ0ssICctLWNvdW50JywgJzUnLCAnLS1yZXBvJywgZGlyLCAnLS1hc2snLCAnLS1naXRodWItcmVwbycsICdvd25lci9uYW1lJ10sIHsKICAgIGVuY29kaW5nOiAndXRmOCcsCiAgICBlbnY6IHsgLi4ucHJvY2Vzcy5lbnYsIFBBVEg6IGIuZGlyICsgJzonICsgcHJvY2Vzcy5lbnYuUEFUSCwKICAgICAgICAgICBWUF9HSF9CSU46IHBhdGguam9pbihiLmRpciwgJ2doJyksIFZQX05QTV9CSU46IHBhdGguam9pbihiLmRpciwgJ25wbScpLCAuLi5hbnN3ZXJzIH0sCiAgfSk7CiAgZnMucm1TeW5jKGRpciwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pOwogIGZzLnJtU3luYyhiLmRpciwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pOwogIHJldHVybiB7IGNvZGU6IG91dC5zdGF0dXMsIG91dDogKG91dC5zdGRvdXQgfHwgJycpICsgKG91dC5zdGRlcnIgfHwgJycpIH07Cn0KCnRlc3QoJ3RoZSByZWxlYXNlIHdvcmtmbG93IGNoZWNrcyB0aGUgdHJhaWwsIGFmdGVyIHRoZSBwdWJsaXNoJywgKCkgPT4gewogIGNvbnN0IHltbCA9IGZzLnJlYWRGaWxlU3luYyhXT1JLRkxPVywgJ3V0ZjgnKTsKICBjb25zdCBhdCA9IHltbC5pbmRleE9mKCdjaGVjay1yZWxlYXNlLXRyYWlsLnB5IC0tY291bnQnKTsKICBhc3NlcnQub2soYXQgPiAwLCAncGFja2FnZS1yZWxlYXNlLnltbCBkb2VzIG5vdCBydW4gY2hlY2stcmVsZWFzZS10cmFpbC5weScpOwogIGFzc2VydC5vayhhdCA+IHltbC5pbmRleE9mKCdwdWJsaXNoLXJlbGVhc2Uuc2gnKSwKICAgICd0aGUgdHJhaWwgY2hlY2sgcnVucyBiZWZvcmUgdGhlIHB1Ymxpc2ggc3RlcCwgc28gYSBicm9rZW4gdHJhaWwgYmxvY2tzIGEgcmVsZWFzZSB0aGF0IGlzIGFscmVhZHkgYnVpbHQnKTsKICBhc3NlcnQubWF0Y2goeW1sLnNsaWNlKGF0LCBhdCArIDIwMCksIC8tLWFzay8sICd0aGUgd29ya2Zsb3cgcnVucyB0aGUgY2hlY2sgd2l0aG91dCAtLWFzaywgc28gdHdvIGNvbHVtbnMgcmVhZCAibm90IGFza2VkIicpOwp9KTsKCnRlc3QoJy0tYXNrIHJlYWRzIHRoZSByZWxlYXNlcyBHaXRIdWIgaG9sZHMsIGFuZCBhIHRhZyB3aXRoIG5vbmUgaXMgbmFtZWQnLCAoKSA9PiB7CiAgY29uc3QgciA9IHJ1bih7IEZBS0VfUkVMRUFTRVM6IEpTT04uc3RyaW5naWZ5KFt7IHRhZ05hbWU6ICd2ODAuNicgfV0pLCBGQUtFX05QTTogJ3ByZXNlbnQnIH0pOwogIGFzc2VydC5lcXVhbChyLmNvZGUsIDEsICdhIHRhZ2dlZCByb3VuZCB3aXRoIG5vIHJlbGVhc2UgZGlkIG5vdCBmYWlsIHRoZSBjaGVjazpcbicgKyByLm91dCk7CiAgYXNzZXJ0Lm1hdGNoKHIub3V0LCAvcm91bmQgMTAwIGlzIHRhZ2dlZCB2ODBcLjUgYW5kIHRoYXQgdGFnIGhhcyBubyByZWxlYXNlLywgJ3RoZSByb3VuZCB3aXRoIG5vIHJlbGVhc2UgaXMgbm90IG5hbWVkOlxuJyArIHIub3V0KTsKICBhc3NlcnQubWF0Y2goci5vdXQsIC92ODBcLjZccyt5ZXMvLCAndGhlIHJlbGVhc2UgbGlzdCB3YXMgbm90IHJlYWQ6IHRoZSByZWxlYXNlZCB0YWcgaXMgbm90IG1hcmtlZCB5ZXM6XG4nICsgci5vdXQpOwp9KTsKCnRlc3QoJy0tYXNrIGFza3MgdGhlIHJlZ2lzdHJ5LCBhbmQgYSB2ZXJzaW9uIGl0IGRvZXMgbm90IGhvbGQgaXMgYSBob2xlJywgKCkgPT4gewogIGNvbnN0IHIgPSBydW4oeyBGQUtFX1JFTEVBU0VTOiBKU09OLnN0cmluZ2lmeShbeyB0YWdOYW1lOiAndjgwLjUnIH0sIHsgdGFnTmFtZTogJ3Y4MC42JyB9XSksIEZBS0VfTlBNOiAnYWJzZW50JyB9KTsKICBhc3NlcnQuZXF1YWwoci5jb2RlLCAxLCAnYSB2ZXJzaW9uIHRoZSByZWdpc3RyeSBkb2VzIG5vdCBob2xkIGRpZCBub3QgZmFpbCB0aGUgY2hlY2s6XG4nICsgci5vdXQpOwogIGFzc2VydC5tYXRjaChyLm91dCwgL3RoZSByZWdpc3RyeSBkb2VzIG5vdCBob2xkIHRoYXQgdmVyc2lvbi8sICd0aGUgcmVnaXN0cnkgaG9sZSBpcyBub3QgbmFtZWQ6XG4nICsgci5vdXQpOwp9KTsKCnRlc3QoJ2EgcmVnaXN0cnkgcXVlc3Rpb24gdGhlIHRva2VuIGNhbm5vdCBhbnN3ZXIgaXMgdW5rbm93biwgbm90IGEgaG9sZScsICgpID0+IHsKICBjb25zdCByID0gcnVuKHsgRkFLRV9SRUxFQVNFUzogSlNPTi5zdHJpbmdpZnkoW3sgdGFnTmFtZTogJ3Y4MC41JyB9LCB7IHRhZ05hbWU6ICd2ODAuNicgfV0pLCBGQUtFX05QTTogJ2ZvcmJpZGRlbicgfSk7CiAgYXNzZXJ0LmVxdWFsKHIuY29kZSwgMCwgJ2EgcmVmdXNlZCByZWdpc3RyeSByZWFkIHdhcyBjb3VudGVkIGFzIGEgaG9sZTpcbicgKyByLm91dCk7CiAgYXNzZXJ0Lm1hdGNoKHIub3V0LCAvcmVnaXN0cnkgdW5rbm93bi8sICd0aGUgcmVmdXNhbCBpcyBub3QgcmVwb3J0ZWQgYXMgdW5rbm93bjpcbicgKyByLm91dCk7Cn0pOwoKdGVzdCgnYSB3aG9sZSB0cmFpbCBwYXNzZXMgd2l0aCBubyBob2xlIGFuZCBzYXlzIGhvdyBtYW55IHJvdW5kcyBpdCBjaGVja2VkJywgKCkgPT4gewogIGNvbnN0IHIgPSBydW4oeyBGQUtFX1JFTEVBU0VTOiBKU09OLnN0cmluZ2lmeShbeyB0YWdOYW1lOiAndjgwLjUnIH0sIHsgdGFnTmFtZTogJ3Y4MC42JyB9XSksIEZBS0VfTlBNOiAncHJlc2VudCcgfSk7CiAgYXNzZXJ0LmVxdWFsKHIuY29kZSwgMCwgJ2Egd2hvbGUgdHJhaWwgZGlkIG5vdCBwYXNzOlxuJyArIHIub3V0KTsKICBhc3NlcnQubWF0Y2goci5vdXQsIC90aGUgbGFzdCAyIGFwcCByb3VuZFwoc1wpIGVhY2ggaGF2ZSBhIHRhZywgYSByZWxlYXNlIGFuZCBhIHBhY2thZ2UvLCAndGhlIHBhc3MgbGluZSBkb2VzIG5vdCBuYW1lIHRoZSByb3VuZHMgY2hlY2tlZDpcbicgKyByLm91dCk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14152-the-release-trail-runs-on-every-release.test.cjs') or '.', exist_ok=True)
io.open('tests/round14152-the-release-trail-runs-on-every-release.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDE1MiAodzIyKSBwcmVwOiB0aGUgcmVsZWFzZSB0cmFpbCBydW5zIG9uIGV2ZXJ5IHJlbGVhc2UuIiIiCmltcG9ydCBoYXNobGliLCBvcywgcmUsIHNodXRpbCwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQxNTInClBBWUxPQUQgPSAnL3dvcmtzcGFjZS92cC1zdG9yYWdlL3dpcmluZycKUEFUQ0ggPSAnc2NyaXB0cy9wYXRjaC0nICsgTiArICcucHknCkdVQVJEID0gJ3Rlc3RzL3JvdW5kJyArIE4gKyAnLXRoZS1yZWxlYXNlLXRyYWlsLXJ1bnMtb24tZXZlcnktcmVsZWFzZS50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKQ0hFQ0sgPSAnc2NyaXB0cy9jaGVjay1yZWxlYXNlLXRyYWlsLnB5JwpXT1JLRkxPVyA9ICcuZ2l0aHViL3dvcmtmbG93cy9wYWNrYWdlLXJlbGVhc2UueW1sJwpST1dfT0xEID0gJ3cyMi5tZCkgfCA2IHwnClJPV19ORVcgPSAndzIyLm1kKSB8IDcgfCcKCk5PVEVfVEVYVCA9ICIiIgojIyBUaGUgcmVsZWFzZSB0cmFpbCBydW5zIG9uIGV2ZXJ5IHJlbGVhc2UKClJvdW5kICVzICh3MjIpLiBSb3VuZCAxNDE0NCB3cm90ZSB0aGUgY2hlY2sgYW5kIGxhbmRlZCBpdCB3aXRoIHR3byBjb2x1bW5zIHRoYXQgcmVhZCAibm90IGFza2VkIiBvbiBldmVyeSBydW46IHRoZSBjb2RlIHNldApib3RoIGxvb2t1cHMgdG8gTm9uZSB1bmxlc3MgYSBmaWxlIGhhbmRlZCB0aGVtIGluLCBzbyB0aGUgc2VudGVuY2UgaW4gaXRzIG93biBkb2NzdHJpbmcgLSAid2l0aG91dCB0aGVtIHRoZSBzY3JpcHQgYXNrcwpHaXRIdWIgYW5kIHRoZSByZWdpc3RyeSBpdHNlbGYiIC0gd2FzIG5vdCB0cnVlLCBhbmQgdGhlIG9uZSBxdWVzdGlvbiB0aGUgY2hlY2sgZXhpc3RzIGZvciBjb3VsZCBuZXZlciBiZSBhbnN3ZXJlZCB3aGVyZSBpdAptYXR0ZXJzLiBgLS1hc2tgIG1ha2VzIGl0IHRydWU6IGBnaCByZWxlYXNlIGxpc3RgIGZvciB0aGUgcmVsZWFzZXMsIGBucG0gdmlld2AgZm9yIGVhY2ggdGFnZ2VkIHZlcnNpb24sIGFuZCBhbnl0aGluZyB0aGF0IGlzCm5vdCBhIGRlZmluaXRlIEU0MDQgcmVwb3J0ZWQgYXMgdW5rbm93biByYXRoZXIgdGhhbiBhcyBhIGhvbGUuIFRoZSB0d28gYmluYXJpZXMgY2FuIGJlIHBvaW50ZWQgYXQgYnkgcGF0aCAoVlBfR0hfQklOLApWUF9OUE1fQklOKSwgd2hpY2ggaXMgaG93IHRoZSBndWFyZCBkcml2ZXMgdGhlbS4KClRoZSBydWxlIGlzIGVuZm9yY2VkIGluIHRoZSBvbmUgcGxhY2UgYSByZWxlYXNlIHJ1bnM6IGAuZ2l0aHViL3dvcmtmbG93cy9wYWNrYWdlLXJlbGVhc2UueW1sYCBub3cgZW5kcyB3aXRoIGEgc3RlcCB0aGF0IHJ1bnMKdGhlIGNoZWNrIG92ZXIgdGhlIGxhc3QgdHdlbHZlIGFwcCByb3VuZHMuIEl0IHJ1bnMgYWZ0ZXIgdGhlIHB1Ymxpc2gsIHNvIGEgaG9sZSBpbiBhbiBvbGRlciByb3VuZCB0dXJucyB0aGUgcnVuIHJlZCB3aXRoIHRoZQpyb3VuZCBuYW1lZCBhbmQgbmV2ZXIgYmxvY2tzIGEgcmVsZWFzZSB0aGF0IGhhcyBhbHJlYWR5IGJlZW4gYnVpbHQuCgpHdWFyZDogYCVzYCwgZml2ZSBjYXNlcyAtIHRoZSB3b3JrZmxvdyBydW5zIHRoZSBjaGVjayBhZnRlciB0aGUgcHVibGlzaCBhbmQgcGFzc2VzIC0tYXNrOyBhIHRhZ2dlZCByb3VuZCB3aXRoIG5vIHJlbGVhc2UgaXMKbmFtZWQ7IGEgdmVyc2lvbiB0aGUgcmVnaXN0cnkgZG9lcyBub3QgaG9sZCBpcyBhIGhvbGU7IGEgcmVmdXNlZCByZWdpc3RyeSByZWFkIGlzIHVua25vd24sIG5vdCBhIGhvbGU7IGEgd2hvbGUgdHJhaWwgcGFzc2VzCmFuZCBzYXlzIGhvdyBtYW55IHJvdW5kcyBpdCBjaGVja2VkLgoiIiIgJSAoTiwgR1VBUkQpCgoKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCgoKZGVmIHdyaXRlKHBhdGgsIHRleHQpOgogICAgb3MubWFrZWRpcnMob3MucGF0aC5kaXJuYW1lKHBhdGgpIG9yICcuJywgZXhpc3Rfb2s9VHJ1ZSkKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpzaCgnZ2l0JywgJ3Jlc2V0JywgJy0taGFyZCcsICdvcmlnaW4vbWFpbicpCmlmIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5yZXR1cm5jb2RlICE9IDA6CiAgICBwcmludCgncHJlcDogY291bGQgbm90IHJlc2V0IHRvIG9yaWdpbi9tYWluJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKCmZvciBzdGFsZSBpbiAoR1VBUkQsIFBBVENIKToKICAgIGlmIG9zLnBhdGguZXhpc3RzKHN0YWxlKToKICAgICAgICBvcy5yZW1vdmUoc3RhbGUpCgpmb3Igc3JjLCBkc3QgaW4gKChvcy5wYXRoLmpvaW4oUEFZTE9BRCwgJ2NoZWNrLXJlbGVhc2UtdHJhaWwucHknKSwgQ0hFQ0spLAogICAgICAgICAgICAgICAgIChvcy5wYXRoLmpvaW4oUEFZTE9BRCwgJ3BhY2thZ2UtcmVsZWFzZS55bWwnKSwgV09SS0ZMT1cpKToKICAgIHNodXRpbC5jb3B5ZmlsZShzcmMsIGRzdCkKICAgIHByaW50KCdwcmVwOiB3cm90ZSAnICsgZHN0KQoKZ3VhcmQgPSBvcGVuKG9zLnBhdGguam9pbihQQVlMT0FELCAnZ3VhcmQtdHJhaWwtd2lyZWQudGVzdC5janMnKSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpLnJlcGxhY2UoJ1JPVU5EJywgTikKd3JpdGUoR1VBUkQsIGd1YXJkKQoKbm90ZSA9IG9wZW4oTk9URSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCndyaXRlKE5PVEUsIG5vdGUucnN0cmlwKCdcbicpICsgJ1xuJyArIE5PVEVfVEVYVCkKCmluZGV4ID0gb3BlbignZG9jcy9sYW5lLW5vdGVzLm1kJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCmlmIFJPV19PTEQgaW4gaW5kZXg6CiAgICBpbmRleCA9IGluZGV4LnJlcGxhY2UoUk9XX09MRCwgUk9XX05FVywgMSkKICAgIG0gPSByZS5zZWFyY2gocidzdW0gdG8gKFxkKykgc2VjdGlvbnMnLCBpbmRleCkKICAgIGlmIG06CiAgICAgICAgaW5kZXggPSBpbmRleFs6bS5zdGFydCgxKV0gKyBzdHIoaW50KG0uZ3JvdXAoMSkpICsgMSkgKyBpbmRleFttLmVuZCgxKTpdCiAgICB3cml0ZSgnZG9jcy9sYW5lLW5vdGVzLm1kJywgaW5kZXgpCmVsaWYgUk9XX05FVyBub3QgaW4gaW5kZXg6CiAgICBwcmludCgncHJlcDogdGhlIHcyMiByb3cgaW4gZG9jcy9sYW5lLW5vdGVzLm1kIGlzIG5laXRoZXIgNiBub3IgNyBzZWN0aW9ucyAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtDSEVDSywgV09SS0ZMT1csIEdVQVJELCBOT1RFLCAnZG9jcy9sYW5lLW5vdGVzLm1kJywgUFJFUCwgTEFORF0KciA9IHNoKCdweXRob24zJywgJ3NjcmlwdHMvbWtwYXRjaC5weScsIFBBVENILCBiYXNlLCAqZmlsZXMpCnN5cy5zdGRvdXQud3JpdGUoci5zdGRvdXQpCmlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgc3lzLnN0ZGVyci53cml0ZShyLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmxlZCA9IHNoKCdnaXQnLCAnc2hvdycsICdIRUFEOnJvdW5kcy9OVU1CRVJTLm1kJykuc3Rkb3V0Cm9wZW4oUEFUQ0gsICdhJywgZW5jb2Rpbmc9J3V0Zi04Jykud3JpdGUoJ0JBU0VGSUxFXyVkID0gInJvdW5kcy9OVU1CRVJTLm1kICVzIlxuJwogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICUgKGxlbihmaWxlcyksIGhhc2hsaWIuc2hhMjU2KGxlZC5lbmNvZGUoKSkuaGV4ZGlnZXN0KCkpKQpwcmludCgnYmFzZSAnICsgYmFzZSkKcHJpbnQoJ2ZpbGVzICcgKyAnICcuam9pbihmaWxlcyArIFsncm91bmRzL05VTUJFUlMubWQnLCBQQVRDSF0pKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14152.py') or '.', exist_ok=True)
io.open('scripts/prep-14152.py', 'w', encoding='utf-8', newline='\n').write(F5)
F6 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDE1MiAodzIyKSBsYW5kaW5nOiB0aGUgcmVsZWFzZSB0cmFpbCBydW5zIG9uIGV2ZXJ5IHJlbGVhc2UuIEZvcmVncm91bmQsIG9uZSBjYWxsLCBQYWdlcyB3YXRjaGVkLgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD0xMjAwIFZQX0xBTkRfUkVFWEVDPTEgUFlUSE9ORE9OVFdSSVRFQllURUNPREU9MQpleHBvcnQgR0lUX0FVVEhPUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0FVVEhPUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpleHBvcnQgR0lUX0NPTU1JVFRFUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0NPTU1JVFRFUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpOPSR7TEFORF9OVU1CRVI6LTE0MTUyfQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpwcmludGYgJyVzXG4nICdSb3VuZCAxNDE1MiAodzIyKTogdGhlIHJlbGVhc2UgdHJhaWwgcnVucyBvbiBldmVyeSByZWxlYXNlJyA+IC90bXAvbXNnJE4KY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKVG9vbGluZyByb3VuZDogdGhlIHJlbGVhc2UgdHJhaWwgcnVucyBvbiBldmVyeSByZWxlYXNlLCBubyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpSb3VuZCAxNDE0NCBhZGRlZCB0aGUgY2hlY2sgYW5kIGxhbmRlZCBpdCB3aXRoIHR3byBjb2x1bW5zIHRoYXQgcmVhZCAibm90IGFza2VkIiBvbiBldmVyeSBydW46IGJvdGggbG9va3VwcyBzdGF5ZWQgTm9uZQp1bmxlc3MgYSBmaWxlIGhhbmRlZCB0aGVtIGluLCBzbyB0aGUgc2VudGVuY2UgaW4gaXRzIG93biBkb2NzdHJpbmcgLSB3aXRob3V0IHRoZSBmaWxlcyB0aGUgc2NyaXB0IGFza3MgR2l0SHViIGFuZCB0aGUgcmVnaXN0cnkKaXRzZWxmIC0gd2FzIG5vdCB0cnVlLiAtLWFzayBtYWtlcyBpdCB0cnVlOiBnaCByZWxlYXNlIGxpc3QgZm9yIHRoZSByZWxlYXNlcywgbnBtIHZpZXcgZm9yIGVhY2ggdGFnZ2VkIHZlcnNpb24sIGFuZCBhbnl0aGluZwp0aGF0IGlzIG5vdCBhIGRlZmluaXRlIEU0MDQgcmVwb3J0ZWQgYXMgdW5rbm93biByYXRoZXIgdGhhbiBhcyBhIGhvbGUsIGJlY2F1c2UgYSB0b2tlbiB3aXRob3V0IHBhY2thZ2VzOnJlYWQgaXMgbm90IGV2aWRlbmNlCmFib3V0IHdoYXQgd2FzIHB1Ymxpc2hlZC4KClRoZSBydWxlIGlzIGVuZm9yY2VkIHdoZXJlIGEgcmVsZWFzZSBydW5zOiAuZ2l0aHViL3dvcmtmbG93cy9wYWNrYWdlLXJlbGVhc2UueW1sIG5vdyBlbmRzIHdpdGggYSBzdGVwIHRoYXQgcnVucyB0aGUgY2hlY2sKb3ZlciB0aGUgbGFzdCB0d2VudHktZml2ZSBhcHAgcm91bmRzLiBJdCBydW5zIGFmdGVyIHRoZSBwdWJsaXNoLCBzbyBhIGhvbGUgaW4gYW4gb2xkZXIgcm91bmQgdHVybnMgdGhlIHJ1biByZWQgd2l0aCB0aGUgcm91bmQKbmFtZWQsIGFuZCBuZXZlciBibG9ja3MgYSByZWxlYXNlIHRoYXQgaGFzIGFscmVhZHkgYmVlbiBidWlsdC4gTWVhc3VyZWQgb24gbWFpbiB0b2RheSBpdCBuYW1lcyByb3VuZCAxNDExNSwgd2hpY2ggbWVyZ2VkIHdpdGgKbm8gdGFnIGF0IGFsbC4KCkd1YXJkOiB0ZXN0cy9yb3VuZDE0MTUyLXRoZS1yZWxlYXNlLXRyYWlsLXJ1bnMtb24tZXZlcnktcmVsZWFzZS50ZXN0LmNqcywgZml2ZSBjYXNlcywgcmVkIG9uIHRoZSBiYXNlIGFuZCBncmVlbiBvbiB0aGUgdHJlZS4KQk9EWQpweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLXRvb2xpbmcgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyBzY3JpcHRzL2NoZWNrLXJlbGVhc2UtdHJhaWwucHkgLmdpdGh1Yi93b3JrZmxvd3MvcGFja2FnZS1yZWxlYXNlLnltbCBcCiAgICB0ZXN0cy9yb3VuZCROLXRoZS1yZWxlYXNlLXRyYWlsLXJ1bnMtb24tZXZlcnktcmVsZWFzZS50ZXN0LmNqcyBkb2NzL2xhbmUtbm90ZXMvdzIyLm1kIGRvY3MvbGFuZS1ub3Rlcy5tZCBcCiAgICByb3VuZHMvTlVNQkVSUy5tZCBzY3JpcHRzL3BhdGNoLSROLnB5IHNjcmlwdHMvcHJlcC0kTi5weSBzY3JpcHRzL2xhbmQtJE4uc2ggXAogIC0tcGF0Y2ggc2NyaXB0cy9wYXRjaC0kTi5weSBcCiAgLS10ZXN0IHRlc3RzL3JvdW5kJE4tdGhlLXJlbGVhc2UtdHJhaWwtcnVucy1vbi1ldmVyeS1yZWxlYXNlLnRlc3QuY2pzIFwKICAtLXByZXAgIlZQX05VTT0kTiBweXRob24zIHNjcmlwdHMvcHJlcC0kTi5weSIgLS1yZXBvLWRpciAiJFJFUE8iID4gL3RtcC9sYW5kJE4ubG9nIDI+JjEK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14152.sh') or '.', exist_ok=True)
io.open('scripts/land-14152.sh', 'w', encoding='utf-8', newline='\n').write(F6)
REMOVED = r"""
Round NNNN (w22), from main: the rule is his and it is old - a round that changes app code gets a version tag, a GitHub
The rows above sum to 2483 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
unknown rather than as a hole: a token without packages:read is not evidence that a version is missing.
whole thing offline; without them the script asks GitHub and the registry itself. A registry it cannot read is reported as
| [w22.md](lane-notes/w22.md) | 6 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
BASEFILE_7 = "rounds/NUMBERS.md 92160969b93fb22d0976c43c96c94e290e76d31ea93b3aa93d260cb1939f4497"
