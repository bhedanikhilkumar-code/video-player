# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/ci-static.test.cjs b9046f7e831b5e188aabf7e4372c7635dcb35c813bc3ffe9a7a2042960f08230 e42a021abe3b46daf9cb5fd10d8a194969628d420c3f02310a8b21cdd0400a9c"
HUNKS_0 = "scripts/ci-static.test.cjs 1 1679"
WHOLEFILE_1 = "scripts/inline-block-parse.cjs absent f5a53e60a7f2e574c534114526300b3629fad429646b768e2b9567b04593dafc"
WHOLEFILE_2 = "tests/round14858-inline-blocks-parse-in-one-pass.test.cjs absent 0f913ef86c5f850701b41c59c92509c760a2b01e856d5e198defa250fd290bc2"
BASEFILE_3 = "docs/lane-notes/queue.md f2c486bc0354c21193e67797cd409906da16dd8d11f68ba96f6ee8209e24e03f"
HUNKS_3 = "docs/lane-notes/queue.md 1 1787"
WHOLEFILE_4 = "docs/lane-notes.md 172c153a42985bdfcf6c67b9481e5fccf6da57323e3e3d31b3c682eff5e3daac 134ac11b53ac4fc0c33081a87820f583c791422023b819ada43efad08e8af4b1"
HUNKS_4 = "docs/lane-notes.md 1 1963"
BASEFILE_5 = "rounds/NUMBERS.md e3cc335d1950ad1fdb7ed868ddecd24643200e12ffd4481bd8ca5269d2670ef1"
HUNK_0 = r"""
diff --git a/scripts/ci-static.test.cjs b/scripts/ci-static.test.cjs
index e07b5ff87..6f27b815a 100644
--- a/scripts/ci-static.test.cjs
+++ b/scripts/ci-static.test.cjs
@@ -46,13 +46,13 @@ const exists = url => {
 const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
   .filter(m => !/\bsrc\s*=|text\/plain|application\/ld\+json|application\/json/i.test(m[1]));
 assert.ok(scripts.length > 0, 'inline scripts must be discovered');
-scripts.forEach((m, i) => test(`inline JavaScript block ${i + 1} parses with node --check`, () => {
-  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ci-syntax-'));
-  try {
-    const file = path.join(dir, /type\s*=\s*["']module["']/i.test(m[1]) ? 'script.mjs' : 'script.js');
-    fs.writeFileSync(file, m[2]);
-    execFileSync(process.execPath, ['--check', file], {stdio:'pipe'});
-  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
+// Round 14858 (lane queue): each block used to be proved by its own `node --check` child - a temp directory, a
+// written file and a process spawn per block, 118 of them, about 2.5 s of an 8 s suite on an idle box and more on a
+// contended one, for work this process does in about 40 ms. scripts/inline-block-parse.cjs parses them in one pass and
+// keeps the child only for a module block, which vm.Script cannot take.
+const blockResults = require('./inline-block-parse.cjs').parseAll(html);
+blockResults.forEach((b) => test(`inline JavaScript block ${b.n} parses`, () => {
+  assert.equal(b.error, null, 'block ' + b.n + ' does not parse: ' + b.error);
 }));
 test('service worker JavaScript syntax', () => new vm.Script(sw));
 const localRefs = new Set();
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index d71f782d6..d387c13f4 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -670,3 +670,11 @@ Measured on the tip (2026-12-27, app-1.app-1.5be7b8f603.js): four rows in Watch
 Favourites has counted both since round 219 ("its own flag or the history's"), and the Queue unwatched chip's own note says it uses "the same rule the Only unwatched filter uses" - so the rule was written down and Watch later's filter was the one place that did not follow it. It reads both now.
 
 The guard seeds four rows with two marked watched, turns the card's own chip on, and compares the rows it shows with the number its heading states. Red on the base (four rows against a heading of two).
+
+## round14858 - the static suite parses the page's inline blocks in one pass
+
+Measured on the tip (2026-12-27, scripts/ci-static.test.cjs): 118 inline blocks, each proved by its own `node --check` child - a temp directory, a written file and a process spawn per block. In the suite's own TAP timings the blocks were the bulk of it (about 2.5 s of an 8 s run on an idle box, and the spawn is the part that grows on a contended one, which is where the gate's 60-75 s comes from).
+
+The same proof now runs once, in this process: a classic block is compiled by the engine through vm.Script (the check V8 makes when the browser loads the page) and a module block keeps the child it always had, because vm.Script cannot take one. One test per block stays, so a broken block is still named by its number. The 118 blocks parse in about 40 ms.
+
+The guard parses the real page (all blocks, under two seconds, and it names any that fail), then breaks a block and a module block and checks both are still caught and numbered.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 6f78fd4ed..f2d590291 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 110 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 34 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 35 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 132 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F1 = base64.b64decode(r'''Ly8gUGFyc2VzIGV2ZXJ5IGlubGluZSA8c2NyaXB0PiBibG9jayBvZiBhIHBhZ2UsIG9uY2UsIGluIHRoaXMgcHJvY2Vzcy4KLy8KLy8gUm91bmQgMTQ4NTggKGxhbmUgcXVldWUpOiB0aGUgc3RhdGljIHN1aXRlIHByb3ZlZCBlYWNoIGJsb2NrIHdpdGggaXRzIG93biBgbm9kZSAtLWNoZWNrYCBjaGlsZCAtIGEgdGVtcCBkaXJlY3RvcnksCi8vIGEgd3JpdHRlbiBmaWxlIGFuZCBhIHByb2Nlc3Mgc3Bhd24gcGVyIGJsb2NrLCAxMTggb2YgdGhlbSwgYWJvdXQgMi41IHMgb2YgYW4gOCBzIHN1aXRlIG9uIGFuIGlkbGUgYm94IGFuZCBmYXIgbW9yZSBvbiBhCi8vIGNvbnRlbmRlZCBvbmUsIGZvciB3b3JrIHRoaXMgcHJvY2VzcyBjYW4gZG8gaW4gYWJvdXQgNDAgbXMuIFRoZSBwcm9vZiBpcyB0aGUgc2FtZSBvbmUgVjggbWFrZXMgd2hlbiB0aGUgYnJvd3NlciBsb2FkcwovLyB0aGUgcGFnZTogYSBjbGFzc2ljIGJsb2NrIGlzIGNvbXBpbGVkIGJ5IHRoZSBlbmdpbmUgdGhyb3VnaCB2bS5TY3JpcHQsIGFuZCBhIG1vZHVsZSBibG9jayAtIHdoaWNoIHZtLlNjcmlwdCBjYW5ub3QKLy8gdGFrZSAtIGtlZXBzIHRoZSBgbm9kZSAtLWNoZWNrYCBjaGlsZCBpdCBhbHdheXMgaGFkLgpjb25zdCB2bSA9IHJlcXVpcmUoJ25vZGU6dm0nKTsKY29uc3QgeyBleGVjRmlsZVN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCi8vIEV2ZXJ5IDxzY3JpcHQ+IGJsb2NrIGluIHRoZSBwYWdlLCBpbiBvcmRlciwgd2l0aCB0aGUgYXR0cmlidXRlcyB0aGF0IGRlY2lkZSBob3cgaXQgaXMgcGFyc2VkLgpmdW5jdGlvbiBibG9ja3MoaHRtbCkgewogIGNvbnN0IG91dCA9IFtdOwogIGNvbnN0IHJlID0gLzxzY3JpcHRcYihbXj5dKik+KFtcc1xTXSo/KTxcL3NjcmlwdD4vZ2k7CiAgbGV0IG07CiAgd2hpbGUgKChtID0gcmUuZXhlYyhodG1sKSkpIG91dC5wdXNoKHsgYXR0cnM6IG1bMV0sIHNvdXJjZTogbVsyXSwgbW9kdWxlOiAvdHlwZVxzKj1ccypbIiddbW9kdWxlWyInXS9pLnRlc3QobVsxXSkgfSk7CiAgcmV0dXJuIG91dDsKfQoKLy8gUGFyc2VzIG9uZSBibG9jay4gUmV0dXJucyBudWxsIHdoZW4gaXQgcGFyc2VzLCBvciB0aGUgZXJyb3IncyBtZXNzYWdlIHdoZW4gaXQgZG9lcyBub3QuCmZ1bmN0aW9uIHBhcnNlT25lKGJsb2NrKSB7CiAgdHJ5IHsKICAgIGlmIChibG9jay5tb2R1bGUpIHsKICAgICAgY29uc3QgZGlyID0gZnMubWtkdGVtcFN5bmMocGF0aC5qb2luKG9zLnRtcGRpcigpLCAndnAtY2ktc3ludGF4LScpKTsKICAgICAgdHJ5IHsKICAgICAgICBjb25zdCBmaWxlID0gcGF0aC5qb2luKGRpciwgJ3NjcmlwdC5tanMnKTsKICAgICAgICBmcy53cml0ZUZpbGVTeW5jKGZpbGUsIGJsb2NrLnNvdXJjZSk7CiAgICAgICAgZXhlY0ZpbGVTeW5jKHByb2Nlc3MuZXhlY1BhdGgsIFsnLS1jaGVjaycsIGZpbGVdLCB7IHN0ZGlvOiAncGlwZScgfSk7CiAgICAgIH0gZmluYWxseSB7IGZzLnJtU3luYyhkaXIsIHsgcmVjdXJzaXZlOiB0cnVlLCBmb3JjZTogdHJ1ZSB9KTsgfQogICAgICByZXR1cm4gbnVsbDsKICAgIH0KICAgIG5ldyB2bS5TY3JpcHQoYmxvY2suc291cmNlLCB7IGZpbGVuYW1lOiAnaW5saW5lLWJsb2NrJyB9KTsKICAgIHJldHVybiBudWxsOwogIH0gY2F0Y2ggKGUpIHsKICAgIHJldHVybiBTdHJpbmcoKGUgJiYgZS5tZXNzYWdlKSB8fCBlKTsKICB9Cn0KCi8vIEV2ZXJ5IGJsb2NrLCBwYXJzZWQgb25jZTogW3tuLCBtb2R1bGUsIGVycm9yfV0gd2l0aCBuIGNvdW50aW5nIGZyb20gMSBhcyB0aGUgcGFnZSByZWFkcy4KZnVuY3Rpb24gcGFyc2VBbGwoaHRtbCkgewogIHJldHVybiBibG9ja3MoaHRtbCkubWFwKChiLCBpKSA9PiAoeyBuOiBpICsgMSwgbW9kdWxlOiBiLm1vZHVsZSwgZXJyb3I6IHBhcnNlT25lKGIpIH0pKTsKfQoKbW9kdWxlLmV4cG9ydHMgPSB7IGJsb2NrcywgcGFyc2VPbmUsIHBhcnNlQWxsIH07Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/inline-block-parse.cjs') or '.', exist_ok=True)
io.open('scripts/inline-block-parse.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F2 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiAzMCBzIC0gcGFyc2VzIHRoZSBwYWdlJ3MgYmxvY2tzIHR3aWNlIGFuZCBhIGJyb2tlbiBjb3B5IG9uY2Ugb24gdGhpcyBib3ggYXQgMjAyNi0xMi0yNyAwNToweC4KLy8gUm91bmQgMTQ4NTggKGxhbmUgcXVldWUpOiB0aGUgc3RhdGljIHN1aXRlIHBhcnNlcyB0aGUgcGFnZSdzIGlubGluZSBibG9ja3MgaW4gb25lIHBhc3MsIGFuZCBzdGlsbCBuYW1lcyB0aGUgb25lIHRoYXQKLy8gZG9lcyBub3QgcGFyc2UuCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSB0aXAgKDIwMjYtMTItMjcsIHNjcmlwdHMvY2ktc3RhdGljLnRlc3QuY2pzKTogMTE4IGJsb2NrcywgZWFjaCBwcm92ZWQgYnkgaXRzIG93biBgbm9kZSAtLWNoZWNrYCBjaGlsZAovLyB3aXRoIGEgdGVtcCBkaXJlY3RvcnkgYW5kIGEgd3JpdHRlbiBmaWxlIC0gYWJvdXQgMi41IHMgb2YgYW4gOCBzIHN1aXRlIG9uIGFuIGlkbGUgYm94LCBhbmQgdGhlIHByb2Nlc3Mgc3Bhd24gaXMgd2hhdAovLyBncm93cyBvbiBhIGNvbnRlbmRlZCBvbmUuIFRoZSBzYW1lIHByb29mIGluIHRoaXMgcHJvY2VzcyB0YWtlcyBhYm91dCA0MCBtcy4KLy8KLy8gVGhlIGd1YXJkIGhvbGRzIGJvdGggaGFsdmVzIG9mIHRoZSBjbGFpbTogdGhlIHBhZ2UncyBibG9ja3MgcGFyc2UgaW4gb25lIHBhc3MsIHF1aWNrbHk7IGFuZCBhIGJsb2NrIHRoYXQgZG9lcyBub3QgcGFyc2UKLy8gaXMgc3RpbGwgcmVwb3J0ZWQsIHdpdGggaXRzIG51bWJlciwgc28gdGhlIGZhc3RlciBwYXRoIGNhbm5vdCBxdWlldGx5IHN0b3AgY2hlY2tpbmcuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCByb290ID0gcHJvY2Vzcy5lbnYuVlBfUk9PVCB8fCBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKLy8gdGhlIHN1aXRlIG11c3QgZ28gdGhyb3VnaCB0aGUgb25lLXBhc3MgaGVscGVyLCBhbmQgbXVzdCBubyBsb25nZXIgc3Bhd24gYSBjaGlsZCBwZXIgYmxvY2sKY29uc3Qgc3VpdGUgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ2NpLXN0YXRpYy50ZXN0LmNqcycpLCAndXRmOCcpOwphc3NlcnQub2soL3JlcXVpcmVcKCdcLlwvaW5saW5lLWJsb2NrLXBhcnNlXC5janMnXCkvLnRlc3Qoc3VpdGUpLCAndGhlIHN0YXRpYyBzdWl0ZSBwYXJzZXMgdGhlIGJsb2NrcyB0aHJvdWdoIHNjcmlwdHMvaW5saW5lLWJsb2NrLXBhcnNlLmNqcywgbm90IG9uZSBjaGlsZCBwZXIgYmxvY2snKTsKYXNzZXJ0Lm9rKCEvZXhlY0ZpbGVTeW5jXChwcm9jZXNzXC5leGVjUGF0aCwgXFsnLS1jaGVjaycvLnRlc3Qoc3VpdGUpLCAnYW5kIHRoZSBwZXItYmxvY2sgYG5vZGUgLS1jaGVja2AgY2hpbGQgaXMgZ29uZSBmcm9tIHRoZSBzdWl0ZScpOwpjb25zdCB7IHBhcnNlQWxsLCBibG9ja3MgfSA9IHJlcXVpcmUocGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ2lubGluZS1ibG9jay1wYXJzZS5janMnKSk7CmNvbnN0IGh0bWwgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdpbmRleC5odG1sJyksICd1dGY4Jyk7Cgpjb25zdCBzdGFydGVkID0gRGF0ZS5ub3coKTsKY29uc3QgYWxsID0gcGFyc2VBbGwoaHRtbCk7CmNvbnN0IG1zID0gRGF0ZS5ub3coKSAtIHN0YXJ0ZWQ7CmFzc2VydC5vayhhbGwubGVuZ3RoID4gNTAsICd0aGUgcGFnZSByZWFsbHkgY2FycmllcyBpdHMgYmxvY2tzOiAnICsgYWxsLmxlbmd0aCk7CmNvbnN0IGJhZCA9IGFsbC5maWx0ZXIoKGIpID0+IGIuZXJyb3IpOwphc3NlcnQuZGVlcEVxdWFsKGJhZCwgW10sICdldmVyeSBibG9jayBwYXJzZXM6ICcgKyBKU09OLnN0cmluZ2lmeShiYWQuc2xpY2UoMCwgMikpKTsKYXNzZXJ0Lm9rKG1zIDwgMjAwMCwgJ2FuZCB0aGV5IHBhcnNlIGluIG9uZSBwYXNzLCBub3Qgb25lIGNoaWxkIHBlciBibG9jazogJyArIG1zICsgJyBtcycpOwoKLy8gYSBibG9jayB0aGF0IGRvZXMgbm90IHBhcnNlIGlzIHN0aWxsIGNhdWdodCwgYW5kIHN0aWxsIG5hbWVkIGJ5IGl0cyBudW1iZXIKY29uc3QgYnJva2VuID0gaHRtbC5yZXBsYWNlKCc8L2JvZHk+JywgJzxzY3JpcHQ+ZnVuY3Rpb24gYnJva2VuKCB7PC9zY3JpcHQ+PC9ib2R5PicpOwpjb25zdCBhZnRlciA9IHBhcnNlQWxsKGJyb2tlbik7CmNvbnN0IGNhdWdodCA9IGFmdGVyLmZpbHRlcigoYikgPT4gYi5lcnJvcik7CmFzc2VydC5lcXVhbChjYXVnaHQubGVuZ3RoLCAxLCAnb25lIGJyb2tlbiBibG9jayBpcyBjYXVnaHQ6ICcgKyBKU09OLnN0cmluZ2lmeShjYXVnaHQubWFwKChiKSA9PiBiLm4pKSk7CmFzc2VydC5lcXVhbChjYXVnaHRbMF0ubiwgYmxvY2tzKGJyb2tlbikubGVuZ3RoLCAnYW5kIGl0IGlzIG5hbWVkIGJ5IGl0cyBvd24gbnVtYmVyOiAnICsgY2F1Z2h0WzBdLm4pOwoKLy8gYSBtb2R1bGUgYmxvY2sga2VlcHMgdGhlIGNoZWNrIHRoYXQgY2FuIHRha2Ugb25lCmNvbnN0IHdpdGhNb2R1bGUgPSBodG1sLnJlcGxhY2UoJzwvYm9keT4nLCAnPHNjcmlwdCB0eXBlPSJtb2R1bGUiPmV4cG9ydCBjb25zdCB4ID0gOzwvc2NyaXB0PjwvYm9keT4nKTsKY29uc3QgbW9kID0gcGFyc2VBbGwod2l0aE1vZHVsZSkuZmlsdGVyKChiKSA9PiBiLmVycm9yKTsKYXNzZXJ0LmVxdWFsKG1vZC5sZW5ndGgsIDEsICdhIGJyb2tlbiBtb2R1bGUgYmxvY2sgaXMgY2F1Z2h0IHRvbzogJyArIEpTT04uc3RyaW5naWZ5KG1vZC5tYXAoKGIpID0+IGIubikpKTsKCmNvbnNvbGUubG9nKCdvayAtICcgKyBhbGwubGVuZ3RoICsgJyBibG9ja3MgaW4gJyArIG1zICsgJyBtczsgYSBicm9rZW4gb25lIHN0aWxsIG5hbWVkICgnICsgY2F1Z2h0WzBdLm4gKyAnKScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14858-inline-blocks-parse-in-one-pass.test.cjs') or '.', exist_ok=True)
io.open('tests/round14858-inline-blocks-parse-in-one-pass.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
    const file = path.join(dir, /type\s*=\s*["']module["']/i.test(m[1]) ? 'script.mjs' : 'script.js');
    execFileSync(process.execPath, ['--check', file], {stdio:'pipe'});
    fs.writeFileSync(file, m[2]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ci-syntax-'));
  try {
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
scripts.forEach((m, i) => test(`inline JavaScript block ${i + 1} parses with node --check`, () => {
| [queue.md](lane-notes/queue.md) | 34 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""
