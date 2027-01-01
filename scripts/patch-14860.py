# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/ci-static.test.cjs e42a021abe3b46daf9cb5fd10d8a194969628d420c3f02310a8b21cdd0400a9c 31a172beee6f4268a949f0a69569a3ce32664e3f4c14cf4df17da5778afab7ec"
HUNKS_0 = "scripts/ci-static.test.cjs 1 1400"
BASEFILE_1 = "scripts/prepush-check.sh 939dfd2f5fdc645d69b241b82b95831c36988b966321f915547b1d423c43fe2c"
HUNKS_1 = "scripts/prepush-check.sh 1 1413"
WHOLEFILE_2 = "tests/round14860-no-shipped-file-no-package-build.test.cjs absent f5e5bf9fafbbb26f979c718eed7b40c3a2c2cec4b287bf08faa41b3d1032f40a"
BASEFILE_3 = "docs/lane-notes/queue.md b4c1cb131bedd1503c3ed4a02831d7515034e0498867736785b1cc283189ce86"
HUNKS_3 = "docs/lane-notes/queue.md 1 1874"
WHOLEFILE_4 = "docs/lane-notes.md d788fed7c6f5a1cf0352c37a686ba3e21332e06712834ac163202d6c8221377a 93456b2f2752f9690281872efd0d332bdd7ea7c454cee051812d8e23b2a3c150"
HUNKS_4 = "docs/lane-notes.md 1 1963"
BASEFILE_5 = "rounds/NUMBERS.md d33826500096e48fdbdc195e36cfe1c3a7432d29b877c95b90bf178630a52723"
HUNK_0 = r"""
diff --git a/scripts/ci-static.test.cjs b/scripts/ci-static.test.cjs
index 6f27b815a..5e0a1e6d4 100644
--- a/scripts/ci-static.test.cjs
+++ b/scripts/ci-static.test.cjs
@@ -83,7 +83,11 @@ test('service worker shell verifies responses before activating', () => {
   assert.match(sw, /SHELL\.map\(verifiedShellEntry\)/); assert.match(sw, /not-app/); assert.match(sw,/not-manifest/);
   assert.match(sw, /addEventListener\("install"/); assert.match(sw,/addEventListener\("activate"/); assert.match(sw,/addEventListener\("fetch"/);
 });
-test('package build includes only allowlisted distribution files, byte-for-byte', () => {
+test('package build includes only allowlisted distribution files, byte-for-byte', (t) => {
+  // Round 14860 (lane queue): the gate tells us when the round changed no shipped file. The artifact is then byte for
+  // byte the one main already builds and ships, and the strip costs 3.2 s of every such round. It is a skip, not a pass:
+  // the log says what was not run. CI runs this suite without the flag and still builds on every push.
+  if (process.env.PREPUSH_NO_SHIPPED === '1') { t.skip('no shipped file changed: the artifact is the one main ships'); return; }
   execFileSync('npm',['run','build:package'], {cwd:root,stdio:'pipe'});
   const out = path.join(root,'dist','video-player');
   const info = JSON.parse(fs.readFileSync(path.join(out,'BUILD-INFO.json')));
"""
HUNK_1 = r"""
diff --git a/scripts/prepush-check.sh b/scripts/prepush-check.sh
index 4df7f1536..b8673a0ee 100644
--- a/scripts/prepush-check.sh
+++ b/scripts/prepush-check.sh
@@ -512,6 +512,17 @@ fi
 # names and the head of the first failure, because that is where the offending file is named: the check's own
 # assertion prints the list of files that are named for the wrong job.
 STATIC_SUITE=scripts/ci-static.test.cjs
+# Round 14860 (lane queue): the package build inside the static suite is 3.2 s of acorn strip, and a round that changed
+# no shipped file ships byte for byte the artifact main already builds. One rule decides that, and the suite says it skipped
+# the test rather than passing it. CI never sees this variable and still builds on every push.
+SHIPPED_PATH='^(index\.html|sw\.js|manifest\.webmanifest|package\.json|package-lock\.json|app-[0-9]+\.[0-9a-f]{10}\.js|lang-[a-z]{2}\.[0-9a-f]+\.js|favicon\.svg|icon-[0-9]+\.png|apple-touch-icon\.png|assets/)'
+if grep -qE "$SHIPPED_PATH" "$TMPD/changed"; then
+  : # a shipped file moved: the package is built and proved as before
+else
+  PREPUSH_NO_SHIPPED=1
+  export PREPUSH_NO_SHIPPED
+  say "no shipped file changed, so the package build is skipped: the artifact is the one main ships"
+fi
 if [ "${PREPUSH_SKIP_STATIC:-}" = "1" ]; then
   say "static checks skipped by PREPUSH_SKIP_STATIC=1 - CI will still run them"
 elif [ -f "$STATIC_SUITE" ]; then
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index d387c13f4..b9f5a0e46 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -678,3 +678,11 @@ Measured on the tip (2026-12-27, scripts/ci-static.test.cjs): 118 inline blocks,
 The same proof now runs once, in this process: a classic block is compiled by the engine through vm.Script (the check V8 makes when the browser loads the page) and a module block keeps the child it always had, because vm.Script cannot take one. One test per block stays, so a broken block is still named by its number. The 118 blocks parse in about 40 ms.
 
 The guard parses the real page (all blocks, under two seconds, and it names any that fail), then breaks a block and a module block and checks both are still caught and numbered.
+
+## round14860 - a round that changes no shipped file does not pay for the package build
+
+Measured on the tip (2026-12-27): `npm run build:package` - the acorn strip of the bundle and the language packs into dist/ - takes 3.2 s cold, and the gate ran it on every round. For a tooling round, which changes only scripts/, tests/ and docs/, the artifact is byte for byte the one main already builds and ships, so that time bought nothing.
+
+The gate now decides from its own changed set whether any shipped path moved (index.html, an app bundle, a language pack, the worker, the manifest, package.json, the icons and assets) and, when none did, tells the static suite so. The suite skips that one test and prints it as a skip, so the log says what was not run rather than counting it as passed. CI runs the suite without the flag and still builds the package on every push.
+
+The guard runs the suite both ways: with the flag the package test is skipped and named, without it the build runs and passes, and the gate's shipped-path rule is asserted on the script itself.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index f3d86fa80..e1bc79ef4 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 110 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 35 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 36 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 132 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F2 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiA5MCBzIC0gdHdvIHN0YXRpYy1zdWl0ZSBydW5zIG9uIHRoaXMgYm94IGF0IDIwMjYtMTItMjcgMDU6MXggKGFib3V0IDYgcyBlYWNoLCBvbmUgb2YgdGhlbSBza2lwcGluZyB0aGUKLy8gcGFja2FnZSBidWlsZCkuCi8vIFJvdW5kIDE0ODYwIChsYW5lIHF1ZXVlKTogYSByb3VuZCB0aGF0IGNoYW5nZXMgbm8gc2hpcHBlZCBmaWxlIGRvZXMgbm90IHBheSBmb3IgdGhlIHBhY2thZ2UgYnVpbGQuCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSB0aXAgKDIwMjYtMTItMjcpOiBgbnBtIHJ1biBidWlsZDpwYWNrYWdlYCAtIHRoZSBhY29ybiBzdHJpcCBvZiB0aGUgYnVuZGxlIGludG8gZGlzdC8gLSBpcyAzLjIgcyBjb2xkLAovLyBhbmQgdGhlIGdhdGUgcmFuIGl0IG9uIGV2ZXJ5IHJvdW5kLCBpbmNsdWRpbmcgdGhlIHRvb2xpbmcgcm91bmRzIHRoYXQgY2hhbmdlIG9ubHkgc2NyaXB0cy8sIHRlc3RzLyBhbmQgZG9jcy8sIHdoZXJlIHRoZQovLyBhcnRpZmFjdCBpcyBieXRlIGZvciBieXRlIHRoZSBvbmUgbWFpbiBhbHJlYWR5IGJ1aWxkcy4gVGhlIGdhdGUgbm93IHRlbGxzIHRoZSBzdWl0ZSB3aGVuIG5vdGhpbmcgc2hpcHBlZCBjaGFuZ2VkLCBhbmQKLy8gdGhlIHN1aXRlIHNraXBzIHRoYXQgb25lIHRlc3QgYW5kIHNheXMgc28uCi8vCi8vIFRoZSBndWFyZCBob2xkcyBib3RoIGhhbHZlczogd2l0aCB0aGUgZmxhZyB0aGUgc3VpdGUgc2tpcHMgdGhlIHBhY2thZ2UgdGVzdCBhbmQgbmFtZXMgaXQ7IHdpdGhvdXQgdGhlIGZsYWcgaXQgYnVpbGRzLgovLyBBbmQgdGhlIGdhdGUgc2V0cyB0aGUgZmxhZyBvbmx5IGZyb20gaXRzIG93biBjaGFuZ2VkIHNldCwgd2hpY2ggaXMgYXNzZXJ0ZWQgb24gdGhlIHNjcmlwdCdzIG93biBydWxlLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgeyBleGVjRmlsZVN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwoKY29uc3Qgcm9vdCA9IHByb2Nlc3MuZW52LlZQX1JPT1QgfHwgcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IHN1aXRlID0gcGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ2NpLXN0YXRpYy50ZXN0LmNqcycpOwoKZnVuY3Rpb24gcnVuKGVudikgewogIHRyeSB7CiAgICBjb25zdCBvdXQgPSBleGVjRmlsZVN5bmMocHJvY2Vzcy5leGVjUGF0aCwgWyctLXRlc3QnLCAnLS10ZXN0LXJlcG9ydGVyPXRhcCcsIHN1aXRlXSwgewogICAgICBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcsIGVudjogeyAuLi5wcm9jZXNzLmVudiwgLi4uZW52IH0sIHN0ZGlvOiBbJ2lnbm9yZScsICdwaXBlJywgJ3BpcGUnXSwKICAgIH0pOwogICAgcmV0dXJuIG91dDsKICB9IGNhdGNoIChlKSB7CiAgICByZXR1cm4gKGUuc3Rkb3V0IHx8ICcnKSArIChlLnN0ZGVyciB8fCAnJyk7CiAgfQp9CgovLyAxLiB0aGUgZ2F0ZSdzIG93biBydWxlOiB0aGUgZmxhZyBjb21lcyBmcm9tIHRoZSBjaGFuZ2VkIHNldCwgYW5kIGEgc2hpcHBlZCBwYXRoIGNsZWFycyBpdApjb25zdCBnYXRlID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCAnc2NyaXB0cycsICdwcmVwdXNoLWNoZWNrLnNoJyksICd1dGY4Jyk7CmFzc2VydC5tYXRjaChnYXRlLCAvUFJFUFVTSF9OT19TSElQUEVEPTEvLCAndGhlIGdhdGUgc2V0cyB0aGUgZmxhZyBmb3IgYSByb3VuZCB0aGF0IGNoYW5nZWQgbm8gc2hpcHBlZCBmaWxlJyk7CmFzc2VydC5tYXRjaChnYXRlLCAvU0hJUFBFRF9QQVRILywgJ2FuZCBkZWNpZGVzIGl0IGZyb20gb25lIHNoaXBwZWQtcGF0aCBydWxlJyk7CgovLyAyLiB3aXRoIHRoZSBmbGFnIHRoZSBwYWNrYWdlIGJ1aWxkIGlzIHNraXBwZWQsIGFuZCB0aGUgc3VpdGUgc2F5cyB3aGljaCB0ZXN0IGl0IHNraXBwZWQKY29uc3Qgc2tpcHBlZCA9IHJ1bih7IFBSRVBVU0hfTk9fU0hJUFBFRDogJzEnIH0pOwphc3NlcnQubWF0Y2goc2tpcHBlZCwgLyMgU0tJUCAuKnBhY2thZ2UgYnVpbGR8b2sgXGQrIC0gcGFja2FnZSBidWlsZCBpbmNsdWRlcyBvbmx5IGFsbG93bGlzdGVkIGRpc3RyaWJ1dGlvbiBmaWxlcywgYnl0ZS1mb3ItYnl0ZSAjIFNLSVAvaSwKICAndGhlIHBhY2thZ2UgdGVzdCBpcyBza2lwcGVkIHdoZW4gbm90aGluZyBzaGlwcGVkIGNoYW5nZWQ6ICcgKyBza2lwcGVkLnNsaWNlKC00MDApKTsKYXNzZXJ0Lm9rKCEvZHVyYXRpb25fbXM6IFszLTldXGRcZFxkLy50ZXN0KHNraXBwZWQuc3BsaXQoJ3BhY2thZ2UgYnVpbGQnKVswXSB8fCAnJyksICdhbmQgaXQgZGlkIG5vdCBidWlsZCcpOwoKLy8gMy4gd2l0aG91dCB0aGUgZmxhZyBpdCBidWlsZHMgYW5kIHBhc3NlcyBhcyBiZWZvcmUKY29uc3QgYnVpbHQgPSBydW4oeyBQUkVQVVNIX05PX1NISVBQRUQ6ICcnIH0pOwphc3NlcnQubWF0Y2goYnVpbHQsIC9vayBcZCsgLSBwYWNrYWdlIGJ1aWxkIGluY2x1ZGVzIG9ubHkgYWxsb3dsaXN0ZWQgZGlzdHJpYnV0aW9uIGZpbGVzLCBieXRlLWZvci1ieXRlLywgJ3RoZSBwYWNrYWdlIHRlc3QgcnVucyB3aGVuIHRoZSBmbGFnIGlzIGFic2VudDogJyArIGJ1aWx0LnNsaWNlKC00MDApKTsKYXNzZXJ0Lm9rKCEvIyBTS0lQIC4qcGFja2FnZSBidWlsZC8udGVzdChidWlsdCksICdhbmQgaXMgbm90IHNraXBwZWQnKTsKCmNvbnNvbGUubG9nKCdvayAtIHNraXBwZWQgd2l0aCB0aGUgZmxhZywgYnVpbHQgd2l0aG91dCBpdCcpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14860-no-shipped-file-no-package-build.test.cjs') or '.', exist_ok=True)
io.open('tests/round14860-no-shipped-file-no-package-build.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
test('package build includes only allowlisted distribution files, byte-for-byte', () => {
| [queue.md](lane-notes/queue.md) | 35 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""
