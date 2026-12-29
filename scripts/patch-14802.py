# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "rounds/NUMBERS.md 0be0de949e694ff9d47f5f6216eb325d0ee6fc79ba5a48e0f14c7cce4a213713 15a48020df49cfd87aa0b40af8ea68af847cf826831dd6150a9a130d27425cdf"
HUNKS_0 = "rounds/NUMBERS.md 1 1186"
WHOLEFILE_1 = "tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs absent 77290ea57bcede822388cc4df2672fa2159c55e2afded09936a1bb26d0535c84"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 24f9a87cbf..5e74a02585 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2849,7 +2849,7 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14746 | w11 | 2026-12-27 | Round 14746: Copy ratings copies the card, not the store |
 | 14747 | w12 | 2026-12-27 | Round 14747 (w12): three guards read their file from w6 home and were dead everywhere else |
 | 14742 | w19 | 2026-12-27 | Round 14742 (w19): the storage line names the saved files it holds, not the browser's whole IndexedDB estimate |
-| 14750 | w4 | 2026-12-27 | Round 14750 (w4): the row marks watched the moment the video ends |
+| 14750 | w4 | 2026-12-27 | Round 14750 (w4): the row marks watched the moment the video ends - carries 112.2.0 at its merge; its version was never paid, because a version behind the base is refused |
 | 14756 | w12 | 2026-12-27 | Round 14756 (w12): three sleeping guards wait for what they assert |
 | 14741 | w2 | 2026-12-27 | Round 14741 (w2): an emptied queue heading drops its count |
 | 14752 | w12 | 2026-12-27 | Round 14752 (w12): how many guards sleep before they ask, and which of them lie |
"""
F1 = base64.b64decode(r'''Ly8gR3VhcmQ6IHRoZSBsZWRnZXIgc2F5cyB3aGljaCB2ZXJzaW9uIHJvdW5kIDE0NzUwIGNhcnJpZXMgYXQgaXRzIG1lcmdlLgovLyBSdW4gd2l0aDogbm9kZSB0ZXN0cy9yb3VuZDE0ODAyLXRoZS1sZWRnZXItc2F5cy13aGljaC12ZXJzaW9uLTE0NzUwLWNhcnJpZXMudGVzdC5janMKLy8gR1VBUkQtQlVER0VUIDIwCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IGxpbmVzID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCAncm91bmRzL05VTUJFUlMubWQnKSwgJ3V0ZjgnKS5zcGxpdCgnXG4nKTsKY29uc3Qgcm93ID0gbGluZXMuZmluZCgobCkgPT4gL15cfFxzKjE0NzUwXHMqXHwvLnRlc3QobCkpOwphc3NlcnQub2socm93LCAndGhlIGxlZGdlciBoYXMgYSByb3cgZm9yIDE0NzUwJyk7CmFzc2VydC5vaygvMTEyXC4yXC4wLy50ZXN0KHJvdyksICd0aGUgMTQ3NTAgcm93IG5hbWVzIHRoZSB2ZXJzaW9uIGl0IGNhcnJpZXMgYXQgaXRzIG1lcmdlICgxMTIuMi4wKTogJyArIHJvdy50cmltKCkuc2xpY2UoMCwgMTYwKSk7CmFzc2VydC5vaygvbmV2ZXIgcGFpZC8udGVzdChyb3cpLCAndGhlIDE0NzUwIHJvdyBzYXlzIGl0cyB2ZXJzaW9uIHdhcyBuZXZlciBwYWlkOiAnICsgcm93LnRyaW0oKS5zbGljZSgwLCAxNjApKTsKY29uc29sZS5sb2coJ29rIC0gJyArIHJvb3QgKyAnIHJlY29yZHMgMTQ3NTAgYXMgY2FycnlpbmcgMTEyLjIuMCcpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs') or '.', exist_ok=True)
io.open('tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
REMOVED = r"""
| 14750 | w4 | 2026-12-27 | Round 14750 (w4): the row marks watched the moment the video ends |
"""
