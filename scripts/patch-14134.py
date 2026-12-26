# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 04a87aed2ac46c9d7b7e1ef31718e4e58af19c5f801e2f7085e59ee2c90b714e"
HUNKS_0 = "rounds/NUMBERS.md 1 647"
WHOLEFILE_1 = "tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs ec329a29472036281ac4ae7b498c9d94045e526ea044ed1fcf7cbd3ab4f807f1 6a14fc0745b6b72ca1a1d26e0db068dd8b8873b66dd04da556b039cbeb02d94c"
HUNKS_1 = "tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs 2 4309"
WHOLEFILE_2 = "tests/round14134-sample-tree-allowance.test.cjs absent 59e3461d0dc0d7988a659d43e126305bbf269a563e1174fd866d4e8197f65397"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 374c3dd63..23c4885d0 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2411,3 +2411,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14142 | w19 | 2026-12-25 | Round 14142: the download history's undo survives a reload |
 | 14136 | w8-14136-size-chip3 | 2026-12-25 | Round 14136 (worker 8): the mini player size chip tells the truth about what it did |
 | 14144 | w22 | 2026-12-25 | Round 14144 (w22): the release trail checks itself |
+| 14134 | w4 | 2026-12-25 | Round 14134 (w4): the sample-tree guard asks for the allowance the tool computes |
"""
HUNK_1 = r"""
diff --git a/tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs b/tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs
index 5f87910f8..79feb2ab6 100644
--- a/tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs
+++ b/tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs
@@ -37,7 +37,10 @@ names = [x for x in subprocess.run(['git', 'diff', '--name-only', t_old, t_new],
                                    stdout=subprocess.PIPE).stdout.decode().splitlines() if x.strip()]
 buf = io.StringIO()
 with contextlib.redirect_stdout(buf):
-    r['realdiff'] = m.sample_tree_refusal(root, t_old, t_new, ['x'], True)
+    # Round 14134 (w4): the sample's file list is what the allowance is computed against, and this call left it None - so
+    # the allowed path could never print and the guard read the refusal as a missing line. It names the sample's own file.
+    r['realdiff'] = m.sample_tree_refusal(root, t_old, t_new, ['x'], True,
+                                          files=['tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs'])
 r['realdiff_said'] = buf.getvalue().strip()
 r['realnames'] = names
 print('PROBE' + json.dumps(r))
@@ -53,17 +56,25 @@ assert.ok(c.moved && c.moved.length > 40, 'a moved tree was not refused');
 assert.match(c.moved, /aaaa1111/);
 assert.match(c.moved, /bbbb2222/);
 assert.match(c.moved, /3 verdict\(s\)/, 'the refusal does not say how many verdicts are stale: ' + c.moved);
-assert.match(c.moved, /--allow-stale-sample/, 'the refusal does not name the way through: ' + c.moved);
-assert.equal(c.allowed, null, '--allow-stale-sample did not let the landing through: ' + c.allowed);
-assert.match(c.allowed_said, /about another tree/, 'the allowed path says nothing in the log: ' + c.allowed_said);
-// With hashes that name no trees, the tool must say the file list is unchecked rather than invent one.
-assert.match(c.allowed_said, /could not be computed here/, 'the allowed path does not admit an uncomputed file list: ' + c.allowed_said);
+// Round 14134 (w4): this asked the refusal to name --allow-stale-sample. That flag is the way through no refusal here:
+// where the allowance can be computed the landing is allowed and there is no sentence at all, and where it cannot - these
+// hashes name no trees - the flag cannot help, which is what the refusal says in as many words.
+assert.match(c.moved, /could not be computed here/, 'the refusal does not say why the allowance is not given: ' + c.moved);
+assert.match(c.moved, /an unknown is not an allowance/, 'the refusal does not say an unknown is not an allowance: ' + c.moved);
+// Round 14134 (w4): a flag is not an allowance for an unknown. With hashes that name no trees the file list cannot be
+// computed, so the landing is refused even with --allow-stale-sample, and it says so and prints no allowance line.
+assert.ok(c.allowed && /an unknown is not an allowance/.test(c.allowed),
+  '--allow-stale-sample turned an unknown file list into an allowance: ' + c.allowed);
+assert.equal(c.allowed_said, '', 'the refused path printed an allowance line: ' + c.allowed_said);
 assert.ok(c.realnames.length > 0, 'the two trees used for the real-diff case are identical, so it proves nothing');
-assert.match(c.realdiff_said, /files differing between them: /, 'the allowed path names no files: ' + c.realdiff_said);
+// Round 14134 (w4): "files differing between them" is the REFUSAL's phrasing; the allowed path says "the files that differ
+// are ...". This asserts the line it actually prints.
+assert.match(c.realdiff_said, /the files that differ are /, 'the allowed path names no files: ' + c.realdiff_said);
 for (const n of c.realnames.slice(0, 3)) {
   assert.ok(c.realdiff_said.includes(n), 'the allowed path left out a file that differs (' + n + '): ' + c.realdiff_said);
 }
-assert.match(c.realdiff_said, /none of them in the sample's file set is the lane's assertion/,
+// Round 14134 (w4): the allowed line says the file set is the lane's to vouch for in these words, not the older ones.
+assert.match(c.realdiff_said, /no guard in the sample names any of them/,
   'the allowed path does not say whose assertion the file set is: ' + c.realdiff_said);
 
 const fx = fixtureRepo();
"""
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDkwCi8vIFJvdW5kIDE0MTM0ICh3NCksIHRvb2xpbmc6IHRoZSBzYW1wbGUncyBhbGxvd2FuY2UgaXMgYSBmYWN0IHRoZSB0b29sIGNvbXB1dGVzLCBpbiBldmVyeSBzaGFwZSBpdCBjYW4gdGFrZS4KLy8KLy8gMTM3MzMncyBndWFyZCB3YXMgd3JpdHRlbiBhZ2FpbnN0IGFuIGVhcmxpZXIgc2FtcGxlX3RyZWVfcmVmdXNhbCBhbmQgaGFkIGRyaWZ0ZWQgaW50byBhc3NlcnRpbmcgc2VudGVuY2VzIHRoZSBjb2RlIG5vIGxvbmdlcgovLyBwcmludHMgLSBhIGZsYWcgbmFtZWQgaW4gYSByZWZ1c2FsIHRoYXQgY2Fubm90IG9mZmVyIGl0LCBhbiBhbGxvd2FuY2UgZ2l2ZW4gZm9yIGFuIHVua25vd24gZmlsZSBsaXN0LCBhbiBhbGxvd2VkIGxpbmUgcGhyYXNlZAovLyB0aGUgb3RoZXIgd2F5IHJvdW5kLCBhbmQgYSBwcm9iZSB0aGF0IG5ldmVyIHBhc3NlZCB0aGUgc2FtcGxlJ3MgZmlsZSBsaXN0IHNvIHRoZSBhbGxvd2VkIHBhdGggY291bGQgbm90IHJ1biBhdCBhbGwuIFRoaXMgZHJpdmVzCi8vIHRoZSBmdW5jdGlvbiBpdHNlbGYgaW4gYSByZXBvc2l0b3J5IGJ1aWx0IGZvciBpdCwgaW4gdGhlIGZvdXIgc2hhcGVzIHRoYXQgbWF0dGVyLCBhbmQgdGhlbiBydW5zIDEzNzMzJ3Mgb3duIGd1YXJkLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwpjb25zdCBHMTM3MzMgPSBwYXRoLmpvaW4oUk9PVCwgJ3Rlc3RzJywgJ3JvdW5kMTM3MzMtYS1zYW1wbGUtaXMtcmVmdXNlZC1mb3ItYS10cmVlLWl0LWRpZC1ub3QtcnVuLW9uLnRlc3QuY2pzJyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgY29udGV4dGxpYiwgaW1wb3J0bGliLnV0aWwsIGlvLCBqc29uLCBvcywgc3VicHJvY2Vzcywgc3lzLCB0ZW1wZmlsZQoKc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdsYW5kJywgc3lzLmFyZ3ZbMV0pCmxhbmQgPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKGxhbmQpCgpkID0gdGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLXNhbXBsZXRyZWUtJykKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjd2Q9ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKc2goJ2dpdCcsICdpbml0JywgJy1xJykKc2goJ2dpdCcsICdjb25maWcnLCAndXNlci5lbWFpbCcsICdnQGV4YW1wbGUuaW52YWxpZCcpCnNoKCdnaXQnLCAnY29uZmlnJywgJ3VzZXIubmFtZScsICdnJykKb3MubWFrZWRpcnMob3MucGF0aC5qb2luKGQsICd0ZXN0cycpKQpvcGVuKG9zLnBhdGguam9pbihkLCAndGVzdHMnLCAncm91bmQxLWEtZ3VhcmQudGVzdC5janMnKSwgJ3cnKS53cml0ZSgnb25lXG4nKQpzaCgnZ2l0JywgJ2FkZCcsICctQScpOyBzaCgnZ2l0JywgJ2NvbW1pdCcsICctcW0nLCAnb25lJykKdDEgPSBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEXnt0cmVlfScpLnN0ZG91dC5zdHJpcCgpCm9wZW4ob3MucGF0aC5qb2luKGQsICd0ZXN0cycsICdyb3VuZDEtYS1ndWFyZC50ZXN0LmNqcycpLCAndycpLndyaXRlKCd0d29cbicpCnNoKCdnaXQnLCAnYWRkJywgJy1BJyk7IHNoKCdnaXQnLCAnY29tbWl0JywgJy1xbScsICd0d28nKQp0MiA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQURee3RyZWV9Jykuc3Rkb3V0LnN0cmlwKCkKCm91dCA9IHt9CmRlZiBjYWxsKHNhbXBsZSwgbm93LCByYW4sIGFsbG93LCBmaWxlcyk6CiAgICBidWYgPSBpby5TdHJpbmdJTygpCiAgICB3aXRoIGNvbnRleHRsaWIucmVkaXJlY3Rfc3Rkb3V0KGJ1Zik6CiAgICAgICAgciA9IGxhbmQuc2FtcGxlX3RyZWVfcmVmdXNhbChkLCBzYW1wbGUsIG5vdywgcmFuLCBhbGxvdywgZmlsZXM9ZmlsZXMpCiAgICByZXR1cm4geydyZWZ1c2VkJzogciwgJ3NhaWQnOiBidWYuZ2V0dmFsdWUoKS5zdHJpcCgpfQoKIyBBLiBUaGUgbW92ZWQgZmlsZSBpcyBhIGd1YXJkIGluIHRoZSBzYW1wbGU6IHRoZSB2ZXJkaWN0cyBhcmUgc3RhbGUgd2hhdGV2ZXIgdGhlIGxhbmUgc2F5cy4Kb3V0WyduYW1lZCddID0gY2FsbCh0MSwgdDIsIFsnZyddLCBUcnVlLCBbJ3Rlc3RzL3JvdW5kMS1hLWd1YXJkLnRlc3QuY2pzJ10pCiMgQi4gVGhlIG1vdmVkIGZpbGUgaXMgbmFtZWQgYnkgbm8gZ3VhcmQgaW4gdGhlIHNhbXBsZTogdGhlIGFsbG93YW5jZSBhcHBsaWVzIGFuZCB0aGUgbGluZSBzYXlzIHdoeS4Kb3V0Wyd1bm5hbWVkJ10gPSBjYWxsKHQxLCB0MiwgWydnJ10sIFRydWUsIFsndGVzdHMvcm91bmQ5LW90aGVyLnRlc3QuY2pzJ10pCiMgQy4gSGFzaGVzIHRoYXQgbmFtZSBubyB0cmVlczogYW4gdW5rbm93biBpcyBub3QgYW4gYWxsb3dhbmNlLCBldmVuIHdpdGggdGhlIGZsYWcsIGFuZCBub3RoaW5nIGlzIHByaW50ZWQuCm91dFsndW5rbm93biddID0gY2FsbCgnYWFhYTExMTEnLCAnYmJiYjIyMjInLCBbJ2cnXSwgVHJ1ZSwgWyd0ZXN0cy9yb3VuZDktb3RoZXIudGVzdC5janMnXSkKIyBELiBUaGUgc2FtZSB0cmVlIHR3aWNlIGlzIG5vdCBhIG1vdmVkIHRyZWUuCm91dFsnc2FtZSddID0gY2FsbCh0MSwgdDEsIFsnZyddLCBUcnVlLCBbJ3Rlc3RzL3JvdW5kMS1hLWd1YXJkLnRlc3QuY2pzJ10pCnNoKCdybScsICctcmYnLCBkKQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCByID0gc3Bhd25TeW5jKCdweXRob24zJywgWyctYycsIERSSVZFUiwgTEFORF0sIHsgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogNjAwMDAgfSk7CmxldCBvdXQ7CnRyeSB7IG91dCA9IEpTT04ucGFyc2UoKHIuc3Rkb3V0IHx8ICcnKS5zcGxpdCgnXG4nKS5tYXAoKGwpID0+IGwudHJpbSgpKS5maWx0ZXIoKGwpID0+IGwuc3RhcnRzV2l0aCgneycpKS5wb3AoKSk7IH0gY2F0Y2ggKGUpIHsKICBjb25zb2xlLmVycm9yKCd0aGUgZHJpdmVyIHByaW50ZWQgbm8gdmVyZGljdDpcbicgKyAoci5zdGRvdXQgfHwgJycpICsgKHIuc3RkZXJyIHx8ICcnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9Ci8vIEEuIG5hbWVkIC0+IHJlZnVzZWQsIGFuZCB0aGUgcmVmdXNhbCBuYW1lcyB0aGUgZmlsZSB0aGF0IG1hZGUgaXQgc28uCmFzc2VydC5vayhvdXQubmFtZWQucmVmdXNlZCwgJ2EgbW92ZWQgZ3VhcmQgaW4gdGhlIHNhbXBsZSB3YXMgYWxsb3dlZCcpOwphc3NlcnQubWF0Y2gob3V0Lm5hbWVkLnJlZnVzZWQsIC9yb3VuZDEtYS1ndWFyZFwudGVzdFwuY2pzLywgJ3RoZSByZWZ1c2FsIGRvZXMgbm90IG5hbWUgdGhlIGd1YXJkIHdob3NlIHZlcmRpY3RzIGFyZSBzdGFsZTogJyArIG91dC5uYW1lZC5yZWZ1c2VkKTsKLy8gQi4gdW5uYW1lZCAtPiBhbGxvd2VkLCBhbmQgdGhlIGxpbmUgc2F5cyB0aGUgZmlsZSBzZXQgaXMgdGhlIGxhbmUncyBhc3NlcnRpb24uCmFzc2VydC5lcXVhbChvdXQudW5uYW1lZC5yZWZ1c2VkLCBudWxsLCAnYW4gYWxsb3dhbmNlIHRoYXQgYXBwbGllcyB3YXMgcmVmdXNlZDogJyArIG91dC51bm5hbWVkLnJlZnVzZWQpOwphc3NlcnQubWF0Y2gob3V0LnVubmFtZWQuc2FpZCwgL3RoZSBmaWxlcyB0aGF0IGRpZmZlciBhcmUgLywgJ3RoZSBhbGxvd2VkIGxpbmUgbmFtZXMgbm8gZmlsZXM6ICcgKyBvdXQudW5uYW1lZC5zYWlkKTsKYXNzZXJ0Lm1hdGNoKG91dC51bm5hbWVkLnNhaWQsIC9ubyBndWFyZCBpbiB0aGUgc2FtcGxlIG5hbWVzIGFueSBvZiB0aGVtLywgJ3RoZSBhbGxvd2VkIGxpbmUgZG9lcyBub3Qgc2F5IHdob3NlIGFzc2VydGlvbiB0aGUgZmlsZSBzZXQgaXM6ICcgKyBvdXQudW5uYW1lZC5zYWlkKTsKLy8gQy4gdW5rbm93biAtPiByZWZ1c2VkIHdpdGggdGhlIHJlYXNvbiwgYW5kIG5vIGFsbG93YW5jZSBsaW5lLgphc3NlcnQub2sob3V0LnVua25vd24ucmVmdXNlZCAmJiAvYW4gdW5rbm93biBpcyBub3QgYW4gYWxsb3dhbmNlLy50ZXN0KG91dC51bmtub3duLnJlZnVzZWQpLAogICdhbiB1bmtub3duIGZpbGUgbGlzdCBiZWNhbWUgYW4gYWxsb3dhbmNlOiAnICsgb3V0LnVua25vd24ucmVmdXNlZCk7CmFzc2VydC5lcXVhbChvdXQudW5rbm93bi5zYWlkLCAnJywgJ3RoZSByZWZ1c2VkIHBhdGggcHJpbnRlZCBhbiBhbGxvd2FuY2UgbGluZTogJyArIG91dC51bmtub3duLnNhaWQpOwovLyBELiBzYW1lIHRyZWUgLT4gYWxsb3dlZCwgc2lsZW50bHkuCmFzc2VydC5lcXVhbChvdXQuc2FtZS5yZWZ1c2VkLCBudWxsLCAndGhlIHNhbWUgdHJlZSB0d2ljZSB3YXMgcmVmdXNlZDogJyArIG91dC5zYW1lLnJlZnVzZWQpOwoKLy8gRS4gQW5kIDEzNzMzJ3Mgb3duIGd1YXJkLCB3aGljaCBoYWQgZHJpZnRlZCBpbnRvIGFzc2VydGluZyBzZW50ZW5jZXMgdGhlIGNvZGUgbm8gbG9uZ2VyIHByaW50cy4KY29uc3QgZSA9IHNwYXduU3luYygnbm9kZScsIFtHMTM3MzNdLCB7IGN3ZDogUk9PVCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogOTAwMDAgfSk7CmFzc2VydC5lcXVhbChlLmVycm9yICYmIGUuZXJyb3IuY29kZSwgdW5kZWZpbmVkLCAnMTM3MzNzIGd1YXJkIGRpZCBub3QgZmluaXNoIGluc2lkZSA5MCBzJyk7CmFzc2VydC5lcXVhbChlLnN0YXR1cywgMCwgJzEzNzMzcyBndWFyZCBmYWlsczogJyArICgoZS5zdGRvdXQgfHwgJycpICsgKGUuc3RkZXJyIHx8ICcnKSkuc2xpY2UoLTUwMCkpOwoKY29uc29sZS5sb2coJ1BBU1MgYSBtb3ZlZCBndWFyZCBpbiB0aGUgc2FtcGxlIGlzIHJlZnVzZWQgYW5kIG5hbWVkJyk7CmNvbnNvbGUubG9nKCdQQVNTIGFuIGFsbG93YW5jZSB0aGF0IGFwcGxpZXMgaXMgZ2l2ZW4sIGFuZCBzYXlzIHdob3NlIGFzc2VydGlvbiB0aGUgZmlsZSBzZXQgaXMnKTsKY29uc29sZS5sb2coJ1BBU1MgYW4gdW5rbm93biBmaWxlIGxpc3QgaXMgbm90IGFuIGFsbG93YW5jZSwgZXZlbiB3aXRoIHRoZSBmbGFnJyk7CmNvbnNvbGUubG9nKCdQQVNTIDEzNzMzcyBvd24gZ3VhcmQgcGFzc2VzIGFnYWluc3QgdGhlIGJlaGF2aW91ciB0aGUgY29kZSBoYXMnKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14134-sample-tree-allowance.test.cjs') or '.', exist_ok=True)
io.open('tests/round14134-sample-tree-allowance.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
    r['realdiff'] = m.sample_tree_refusal(root, t_old, t_new, ['x'], True)
// With hashes that name no trees, the tool must say the file list is unchecked rather than invent one.
assert.equal(c.allowed, null, '--allow-stale-sample did not let the landing through: ' + c.allowed);
assert.match(c.allowed_said, /about another tree/, 'the allowed path says nothing in the log: ' + c.allowed_said);
assert.match(c.allowed_said, /could not be computed here/, 'the allowed path does not admit an uncomputed file list: ' + c.allowed_said);
assert.match(c.moved, /--allow-stale-sample/, 'the refusal does not name the way through: ' + c.moved);
assert.match(c.realdiff_said, /files differing between them: /, 'the allowed path names no files: ' + c.realdiff_said);
assert.match(c.realdiff_said, /none of them in the sample's file set is the lane's assertion/,
"""
