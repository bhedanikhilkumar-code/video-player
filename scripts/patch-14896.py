# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/strip-script.mjs 2073f166c5d49ed1d7ee8a2483ebe47f051f47cfe49d50c0f38c23c1160dbf94 c5e833f7468913858d2d938b9934054e1d76f175c915ce552e2d00636f201cf6"
HUNKS_0 = "scripts/strip-script.mjs 3 4309"
WHOLEFILE_1 = "tests/round14896-the-strip-remembers-its-output.test.cjs absent 3a0e2fce75c46fd0748a2abb3c0f675ce35cd5314461c254a67e87a2fc068576"
BASEFILE_2 = "docs/lane-notes/queue.md 5634f40707868db6b39cc2242ba296367264b49a071e4f579bae0d987e024db1"
HUNKS_2 = "docs/lane-notes/queue.md 1 1802"
WHOLEFILE_3 = "docs/lane-notes.md a05f160d5409afe0c5ffa742ee3a5b496646f8df367c8d1c470dd81b57b116f3 e74269f13f18164e9aae6aaf1674a2eeef0570ea0fe07b4268efacbc41aa1166"
HUNKS_3 = "docs/lane-notes.md 1 1963"
BASEFILE_4 = "rounds/NUMBERS.md 5884e46b4dbe099e77a94b7e63bdd7e38c257a3498a5e941ad6242f8d0e04e87"
HUNK_0 = r"""
diff --git a/scripts/strip-script.mjs b/scripts/strip-script.mjs
index 64ebe2a21..fde907b9b 100644
--- a/scripts/strip-script.mjs
+++ b/scripts/strip-script.mjs
@@ -14,6 +14,11 @@
 // user's browser therefore lands on the line a person would open in the repository, and the emitted source map maps
 // line to line on top of that.
 import { createRequire } from 'node:module';
+import { execFileSync } from 'node:child_process';
+import { createHash } from 'node:crypto';
+import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
+import path from 'node:path';
+import { fileURLToPath } from 'node:url';
 const require = createRequire(import.meta.url);
 
 function acorn() {
@@ -64,8 +69,38 @@ function mergeRanges(ranges) {
 // Deletes comments outright, including their newlines, and removes leading indentation outside strings and
 // templates. The output is shorter in lines as well as bytes, so it carries a real line map: every output line
 // knows which line of the original it came from, and a stack trace resolves through the emitted source map.
+// Round 14896 (lane queue): the strip is a pure function of the source, and the package build is paid per tree - so a
+// round re-applied on a moved base strips the same 12 MB again for nothing (1.7 s each time). The output is cached in the
+// repository's git directory, keyed by the source's own sha256; the git common dir rather than the tree, so every worktree
+// shares one cache and no check that reads a clean worktree has to know about it. VP_STRIP_CACHE overrides the place.
+function stripCacheDir() {
+  if (process.env.VP_STRIP_CACHE) return process.env.VP_STRIP_CACHE;
+  try {
+    const root = fileURLToPath(new URL('../', import.meta.url));
+    const gitDir = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
+    return path.join(path.resolve(root, gitDir), 'vp-strip-cache');
+  } catch (e) { return null; }
+}
+// A cache that grows without bound is a second defect: the bundle changes most rounds, so keep the newest few and drop the
+// rest by mtime. Six is well over what one round touches (the bundle plus the language packs) and bounds the directory.
+const STRIP_CACHE_KEEP = 6;
+function pruneStripCache(dir) {
+  try {
+    const files = readdirSync(dir).map(name => ({ name, at: statSync(path.join(dir, name)).mtimeMs })).sort((a, b) => b.at - a.at);
+    for (const { name } of files.slice(STRIP_CACHE_KEEP)) unlinkSync(path.join(dir, name));
+  } catch (e) { /* housekeeping: a cache that cannot prune is still a working cache */ }
+}
+function stripCacheKey(code, keepLines) {
+  return createHash('sha256').update(keepLines ? 'keep' : 'cut').update('\u0000').update(code).digest('hex');
+}
+
 export function stripJs(code, filename = 'source', options = {}) {
   const keepLines = !!options.keepLines;
+  const cacheDir = stripCacheDir();
+  const cacheKey = cacheDir ? stripCacheKey(code, keepLines) : null;
+  if (cacheDir) {
+    try { return JSON.parse(readFileSync(path.join(cacheDir, cacheKey + '.json'), 'utf8')); } catch (e) { /* a miss is the normal case */ }
+  }
   const A = acorn();
   const comments = [];
   const base = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, onComment: comments };
@@ -137,7 +172,15 @@ export function stripJs(code, filename = 'source', options = {}) {
   }
   const lineCount = out.split('\n').length;
   while (lines.length < lineCount) lines.push(lines.length ? lines[lines.length - 1] : 0);
-  return { code: out, comments: comments.length, removed: code.length - out.length, lines: lineCount, lineMap: lines.slice(0, lineCount) };
+  const result = { code: out, comments: comments.length, removed: code.length - out.length, lines: lineCount, lineMap: lines.slice(0, lineCount) };
+  if (cacheDir) {
+    try {
+      mkdirSync(cacheDir, { recursive: true });
+      writeFileSync(path.join(cacheDir, cacheKey + '.json'), JSON.stringify(result));
+      pruneStripCache(cacheDir);
+    } catch (e) { /* a cache that cannot write is a slow build, not a broken one */ }
+  }
+  return result;
 }
 
 // CSS has one comment form and two quote forms, and no escapes that matter for finding the end of a comment. The
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index 97123de85..3a5d196eb 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -694,3 +694,9 @@ Measured on the tip (2026-12-27): scripts/check-test-syntax.cjs compiled every t
 A round changes a handful of test files; the rest are main's, and main's CI proved them on the push that carried them. The script now takes `--changed-file` naming the gate's changed set, parses only the test files in it, and says how many it checked. Without the flag it parses the whole tree, which is what CI runs.
 
 The guard runs it both ways: the whole tree parses and the count is reported, a changed list with no test file in it checks none and passes, and a broken test file named in a list still fails and is named. Red on the base (the script ignores the flag and always parses the whole tree, so the "0 of 0" line never appears).
+
+## round14896 - the strip remembers the bytes it produced for a source
+
+Measured on the tip (2026-12-27): stripJs over the 12 MB bundle is 1.7 s of the package build's 3.2 s, and the build is paid per tree - so a round re-applied on a moved base, which tonight happened to almost every landing, strips the same bytes again for nothing. The strip is a pure function of the source text, so its output is cached, keyed by the source's own sha256, in the repository's git directory (the common dir, so every worktree shares one cache) rather than in the tree, where it would have to be ignored by every check that reads a clean worktree.
+
+A cache that could answer for a different source would be worse than no cache, so the key is the source's hash and the guard proves both directions: the same source twice comes back byte-identical and much faster, and a changed source is stripped again.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c982c59ad..72da8c8b9 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 110 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 37 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 38 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 132 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F1 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiA2MCBzIC0gdHdvIHN0cmlwcyBvZiBhIHN5bnRoZXRpYyBzb3VyY2UgYW5kIG9uZSBvZiBhIGNoYW5nZWQgc291cmNlIG9uIHRoaXMgYm94IGF0IDIwMjYtMTItMjcgMDU6MnguCi8vIFJvdW5kIDE0ODk2IChsYW5lIHF1ZXVlKTogdGhlIHN0cmlwIHJlbWVtYmVycyB0aGUgYnl0ZXMgaXQgcHJvZHVjZWQgZm9yIGEgc291cmNlLCBzbyB0aGUgc2FtZSBidW5kbGUgaXMgc3RyaXBwZWQgb25jZS4KLy8KLy8gTWVhc3VyZWQgb24gdGhlIHRpcCAoMjAyNi0xMi0yNyk6IHN0cmlwSnMgb3ZlciB0aGUgMTIgTUIgYnVuZGxlIGlzIDEuNyBzIG9mIHRoZSBwYWNrYWdlIGJ1aWxkJ3MgMy4yIHMsIGFuZCB0aGUgYnVpbGQgaXMKLy8gcGFpZCBwZXIgdHJlZSAtIHNvIGEgcm91bmQgcmUtYXBwbGllZCBvbiBhIG1vdmVkIGJhc2UgKHdoaWNoIHRvbmlnaHQgaGFwcGVuZWQgdG8gYWxtb3N0IGV2ZXJ5IGxhbmRpbmcpIHN0cmlwcyB0aGUgc2FtZQovLyBieXRlcyBhZ2Fpbi4gVGhlIHN0cmlwIGlzIGEgcHVyZSBmdW5jdGlvbiBvZiB0aGUgc291cmNlLCBzbyBpdHMgb3V0cHV0IGlzIGNhY2hlZCBpbiB0aGUgcmVwb3NpdG9yeSdzIGdpdCBkaXJlY3RvcnksCi8vIGtleWVkIGJ5IHRoZSBzb3VyY2UncyBvd24gaGFzaDsgdGhlIGNhY2hlIGxpdmVzIHRoZXJlIHJhdGhlciB0aGFuIGluIHRoZSB0cmVlIHNvIGV2ZXJ5IHdvcmt0cmVlIHNoYXJlcyBpdC4KLy8KLy8gVGhlIGd1YXJkIHN0cmlwcyBvbmUgc291cmNlIHR3aWNlICh0aGUgc2Vjb25kIG11c3QgY29tZSBmcm9tIHRoZSBjYWNoZSwgbXVzdCBiZSBieXRlLWlkZW50aWNhbCwgYW5kIG11c3QgYmUgbXVjaCBmYXN0ZXIpCi8vIGFuZCB0aGVuIGEgY2hhbmdlZCBzb3VyY2UgKHdoaWNoIG11c3QgbWlzcyBhbmQgcHJvZHVjZSBpdHMgb3duIG91dHB1dCkuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IHJvb3QgPSBwcm9jZXNzLmVudi5WUF9ST09UIHx8IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBjYWNoZURpciA9IGZzLm1rZHRlbXBTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3N0cmlwLWNhY2hlLScpKTsKcHJvY2Vzcy5lbnYuVlBfU1RSSVBfQ0FDSEUgPSBjYWNoZURpcjsKY29uc3QgeyBzdHJpcEpzIH0gPSByZXF1aXJlKHBhdGguam9pbihyb290LCAnc2NyaXB0cycsICdzdHJpcC1zY3JpcHQubWpzJykpOwoKLy8gYSBzb3VyY2UgYmlnIGVub3VnaCB0aGF0IGEgc3RyaXAgdGFrZXMgbG9uZyBlbm91Z2ggdG8gdGVsbCBhIGNhY2hlIGhpdCBmcm9tIGEgcmVhbCBzdHJpcApjb25zdCBib2R5ID0gQXJyYXkuZnJvbSh7IGxlbmd0aDogNDAwMCB9LCAoXywgaSkgPT4gYC8vIGNvbW1lbnQgJHtpfSAkeyd4Jy5yZXBlYXQoNDApfVxuZnVuY3Rpb24gZiR7aX0oYSkgeyByZXR1cm4gYSArICR7aX07IH1gKS5qb2luKCdcbicpOwpjb25zdCBzcmMgPSBib2R5ICsgJ1xuJzsKCmNvbnN0IHQxID0gRGF0ZS5ub3coKTsgY29uc3QgYSA9IHN0cmlwSnMoc3JjLCAncHJvYmUtYS5qcycpOyBjb25zdCBjb2xkID0gRGF0ZS5ub3coKSAtIHQxOwpjb25zdCB0MiA9IERhdGUubm93KCk7IGNvbnN0IGIgPSBzdHJpcEpzKHNyYywgJ3Byb2JlLWEuanMnKTsgY29uc3Qgd2FybSA9IERhdGUubm93KCkgLSB0MjsKYXNzZXJ0LmRlZXBFcXVhbChiLCBhLCAndGhlIGNhY2hlZCBzdHJpcCBpcyBpZGVudGljYWwgdG8gdGhlIGZpcnN0IG9uZSwgbGluZSBtYXAgaW5jbHVkZWQnKTsKYXNzZXJ0Lm9rKHdhcm0gPCBNYXRoLm1heCg1LCBjb2xkIC8gNCksICdhbmQgY29tZXMgZnJvbSB0aGUgY2FjaGU6ICcgKyBjb2xkICsgJyBtcyBjb2xkLCAnICsgd2FybSArICcgbXMgd2FybScpOwphc3NlcnQub2soYS5jb2RlLmxlbmd0aCA8IHNyYy5sZW5ndGgsICd0aGUgc3RyaXAgcmVhbGx5IHJlbW92ZWQgc29tZXRoaW5nOiAnICsgc3JjLmxlbmd0aCArICcgLT4gJyArIGEuY29kZS5sZW5ndGgpOwphc3NlcnQub2soYS5saW5lTWFwLmxlbmd0aCA+IDEwMCwgJ2FuZCBrZXB0IHRoZSBsaW5lIG1hcCB0aGUgYnVpbGQgd3JpdGVzIGFzIGl0cyBzb3VyY2UgbWFwOiAnICsgYS5saW5lTWFwLmxlbmd0aCArICcgbGluZXMnKTsKCmNvbnN0IHQzID0gRGF0ZS5ub3coKTsgY29uc3QgYyA9IHN0cmlwSnMoc3JjICsgJ1xuLy8gb25lIG1vcmUgY29tbWVudFxuJywgJ3Byb2JlLWEuanMnKTsgY29uc3QgY2hhbmdlZCA9IERhdGUubm93KCkgLSB0MzsKYXNzZXJ0Lm5vdEVxdWFsKGMuY29kZSwgYS5jb2RlLCAnYSBjaGFuZ2VkIHNvdXJjZSBpcyBzdHJpcHBlZCBhZ2Fpbiwgbm90IGFuc3dlcmVkIGZyb20gdGhlIGNhY2hlJyk7CmFzc2VydC5vayhjaGFuZ2VkID49IE1hdGgubWluKGNvbGQgLyA0LCAxKSwgJ2FuZCB0aGF0IG9uZSB3YXMgcmVhbCB3b3JrOiAnICsgY2hhbmdlZCArICcgbXMnKTsKCi8vIFRoZSBjYWNoZSBtdXN0IG5vdCBncm93IHdpdGhvdXQgYm91bmQ6IHRoZSBidW5kbGUgY2hhbmdlcyBtb3N0IHJvdW5kcywgc28gb25seSB0aGUgbmV3ZXN0IGZldyBhcmUga2VwdC4KZm9yIChsZXQgaSA9IDA7IGkgPCA4OyBpKyspIHN0cmlwSnMoc3JjICsgJ1xuLy8gdmFyaWFudCAnICsgaSArICdcbicsICdwcm9iZS1hLmpzJyk7CmNvbnN0IGtlcHQgPSBmcy5yZWFkZGlyU3luYyhjYWNoZURpcikubGVuZ3RoOwphc3NlcnQub2soa2VwdCA8PSA2LCAndGhlIGNhY2hlIGtlZXBzIG9ubHkgdGhlIG5ld2VzdCBmZXcgZW50cmllcywgbm90IGV2ZXJ5IGJ1bmRsZSBldmVyIHN0cmlwcGVkOiAnICsga2VwdCArICcgZmlsZXMnKTsKCmZzLnJtU3luYyhjYWNoZURpciwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pOwpjb25zb2xlLmxvZygnb2sgLSAnICsgY29sZCArICcgbXMgY29sZCwgJyArIHdhcm0gKyAnIG1zIGNhY2hlZCwgJyArIGNoYW5nZWQgKyAnIG1zIGNoYW5nZWQsICcgKyBrZXB0ICsgJyBlbnRyaWVzIGtlcHQnKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14896-the-strip-remembers-its-output.test.cjs') or '.', exist_ok=True)
io.open('tests/round14896-the-strip-remembers-its-output.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
REMOVED = r"""
  return { code: out, comments: comments.length, removed: code.length - out.length, lines: lineCount, lineMap: lines.slice(0, lineCount) };
| [queue.md](lane-notes/queue.md) | 37 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""
