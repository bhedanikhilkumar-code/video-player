# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/w4.md ecb0cbbf5fc573f21ea0568ea01518a3c4603f9fa2a58bd79c492b69c81e7c56"
HUNKS_0 = "docs/lane-notes/w4.md 1 1359"
WHOLEFILE_1 = "docs/lane-notes.md b61aec0e8d0c5e41c6a1f3eef1218f0344cb224767463f75e2c86d784ba35102 db12bc5f56e668e5062e838e286ed26ac7e1b68671c9329e99cd5165b72d6ff7"
HUNKS_1 = "docs/lane-notes.md 1 1878"
WHOLEFILE_2 = "tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs 77290ea57bcede822388cc4df2672fa2159c55e2afded09936a1bb26d0535c84 e898d0005683fbea0ba04f3e8a23361e4d0ac6f7e8b4ba4d7656f51a6bff021d"
WHOLEFILE_3 = "tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs absent e898d0005683fbea0ba04f3e8a23361e4d0ac6f7e8b4ba4d7656f51a6bff021d"
BASEFILE_4 = "rounds/NUMBERS.md fb6afeef13d3ebde8853dcd86e312df353876985cef284ffe601f3aee82b1c9f"
HUNK_0 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index a52fe8df27..4dad149a45 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1824,3 +1824,16 @@ back to its 10 s" is the assertion the old code fails.
 
 The version is the landing s to write: a prep that pins one goes stale the moment another lane moves main, and this one
 did - 112.3.0 was behind the 112.9.0 the base had reached by the time the landing took the lock.
+
+## Round 14807 (w4): the version 14750 carries is recorded where it survives
+Round 14750 landed carrying 112.2.0 - the version w2 had already written and tagged on its parent commit - so its own
+version was owed and could not be paid afterwards: a version behind the base is refused by design, and nothing tags an
+already-landed merge. Round 14802 tried to record that in `rounds/NUMBERS.md`; the landing writes that file itself at
+commit time and the note did not survive, which left 14802 own guard red on main.
+
+The record lives here instead, and that guard reads this note now: **14750 carries 112.2.0 at its merge (b2cfa728); its
+version was never paid.**
+
+tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs and the rewritten
+tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs both read this note. Run them red first on a tree
+without this section.
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c284d26b1e..55b4b0ed38 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 71 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 72 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 188 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''Ly8gR3VhcmQ6IHRoZSBsYW5lIG5vdGUgc2F5cyB3aGljaCB2ZXJzaW9uIHJvdW5kIDE0NzUwIGNhcnJpZXMgYXQgaXRzIG1lcmdlLgovLyBSdW4gd2l0aDogbm9kZSB0ZXN0cy9yb3VuZDE0ODA3LXRoZS1sYW5lLW5vdGUtc2F5cy13aGljaC12ZXJzaW9uLTE0NzUwLWNhcnJpZXMudGVzdC5janMKLy8gR1VBUkQtQlVER0VUIDIwCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IG5vdGUgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdkb2NzL2xhbmUtbm90ZXMvdzQubWQnKSwgJ3V0ZjgnKTsKYXNzZXJ0Lm9rKC8xNDc1MC8udGVzdChub3RlKSAmJiAvMTEyXC4yXC4wLy50ZXN0KG5vdGUpLCAndGhlIGxhbmUgbm90ZSBuYW1lcyAxNDc1MCBhbmQgdGhlIHZlcnNpb24gaXQgY2FycmllcyAoMTEyLjIuMCknKTsKYXNzZXJ0Lm9rKC9uZXZlciBwYWlkLy50ZXN0KG5vdGUpLCAndGhlIGxhbmUgbm90ZSBzYXlzIHRoZSB2ZXJzaW9uIHdhcyBuZXZlciBwYWlkJyk7Ci8vIGFuZCB0aGUgbGVkZ2VyIHJvdyBpcyB0aGUgbGFuZGVyJ3Mgb3duOiBpdCBleGlzdHMsIGFuZCBpdCBjYXJyaWVzIG5vIHZlcnNpb24gY2xhaW0sIGJlY2F1c2UgYSBwcmVwIHRoYXQgd3JpdGVzIG9uZSB0aGVyZQovLyBsb3NlcyBpdCBhdCBjb21taXQgdGltZSBhbmQgbGVhdmVzIGEgcmVkIGd1YXJkIGJlaGluZCAtIHdoaWNoIGlzIGV4YWN0bHkgd2hhdCByb3VuZCAxNDgwMiBkaWQuCmNvbnN0IHJvd3MgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdyb3VuZHMvTlVNQkVSUy5tZCcpLCAndXRmOCcpLnNwbGl0KCdcbicpOwpjb25zdCByb3cgPSByb3dzLmZpbmQoKGwpID0+IC9eXHxccyoxNDc1MFxzKlx8Ly50ZXN0KGwpKTsKYXNzZXJ0Lm9rKHJvdywgJ3RoZSBsZWRnZXIgc3RpbGwgaGFzIGEgcm93IGZvciAxNDc1MCwgd3JpdHRlbiBieSB0aGUgbGFuZGluZycpOwphc3NlcnQub2soIS8xMTJcLlxkLy50ZXN0KHJvdyksICd0aGUgMTQ3NTAgcm93IGNhcnJpZXMgbm8gdmVyc2lvbiBjbGFpbSBvZiBpdHMgb3duIC0gdGhlIGxlZGdlciByb3cgaXMgdGhlIGxhbmRlclwncywgdGhlIG5vdGUgbGl2ZXMgaGVyZTogJyArIHJvdy50cmltKCkuc2xpY2UoMCwgMTQwKSk7CmNvbnNvbGUubG9nKCdvayAtICcgKyByb290ICsgJyByZWNvcmRzIDE0NzUwIGFzIGNhcnJ5aW5nIDExMi4yLjAgaW4gaXRzIGxhbmUgbm90ZScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs') or '.', exist_ok=True)
io.open('tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gR3VhcmQ6IHRoZSBsYW5lIG5vdGUgc2F5cyB3aGljaCB2ZXJzaW9uIHJvdW5kIDE0NzUwIGNhcnJpZXMgYXQgaXRzIG1lcmdlLgovLyBSdW4gd2l0aDogbm9kZSB0ZXN0cy9yb3VuZDE0ODA3LXRoZS1sYW5lLW5vdGUtc2F5cy13aGljaC12ZXJzaW9uLTE0NzUwLWNhcnJpZXMudGVzdC5janMKLy8gR1VBUkQtQlVER0VUIDIwCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IG5vdGUgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdkb2NzL2xhbmUtbm90ZXMvdzQubWQnKSwgJ3V0ZjgnKTsKYXNzZXJ0Lm9rKC8xNDc1MC8udGVzdChub3RlKSAmJiAvMTEyXC4yXC4wLy50ZXN0KG5vdGUpLCAndGhlIGxhbmUgbm90ZSBuYW1lcyAxNDc1MCBhbmQgdGhlIHZlcnNpb24gaXQgY2FycmllcyAoMTEyLjIuMCknKTsKYXNzZXJ0Lm9rKC9uZXZlciBwYWlkLy50ZXN0KG5vdGUpLCAndGhlIGxhbmUgbm90ZSBzYXlzIHRoZSB2ZXJzaW9uIHdhcyBuZXZlciBwYWlkJyk7Ci8vIGFuZCB0aGUgbGVkZ2VyIHJvdyBpcyB0aGUgbGFuZGVyJ3Mgb3duOiBpdCBleGlzdHMsIGFuZCBpdCBjYXJyaWVzIG5vIHZlcnNpb24gY2xhaW0sIGJlY2F1c2UgYSBwcmVwIHRoYXQgd3JpdGVzIG9uZSB0aGVyZQovLyBsb3NlcyBpdCBhdCBjb21taXQgdGltZSBhbmQgbGVhdmVzIGEgcmVkIGd1YXJkIGJlaGluZCAtIHdoaWNoIGlzIGV4YWN0bHkgd2hhdCByb3VuZCAxNDgwMiBkaWQuCmNvbnN0IHJvd3MgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdyb3VuZHMvTlVNQkVSUy5tZCcpLCAndXRmOCcpLnNwbGl0KCdcbicpOwpjb25zdCByb3cgPSByb3dzLmZpbmQoKGwpID0+IC9eXHxccyoxNDc1MFxzKlx8Ly50ZXN0KGwpKTsKYXNzZXJ0Lm9rKHJvdywgJ3RoZSBsZWRnZXIgc3RpbGwgaGFzIGEgcm93IGZvciAxNDc1MCwgd3JpdHRlbiBieSB0aGUgbGFuZGluZycpOwphc3NlcnQub2soIS8xMTJcLlxkLy50ZXN0KHJvdyksICd0aGUgMTQ3NTAgcm93IGNhcnJpZXMgbm8gdmVyc2lvbiBjbGFpbSBvZiBpdHMgb3duIC0gdGhlIGxlZGdlciByb3cgaXMgdGhlIGxhbmRlclwncywgdGhlIG5vdGUgbGl2ZXMgaGVyZTogJyArIHJvdy50cmltKCkuc2xpY2UoMCwgMTQwKSk7CmNvbnNvbGUubG9nKCdvayAtICcgKyByb290ICsgJyByZWNvcmRzIDE0NzUwIGFzIGNhcnJ5aW5nIDExMi4yLjAgaW4gaXRzIGxhbmUgbm90ZScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs') or '.', exist_ok=True)
io.open('tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
// Guard: the ledger says which version round 14750 carries at its merge.
// Run with: node tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs
assert.ok(/112\.2\.0/.test(row), 'the 14750 row names the version it carries at its merge (112.2.0): ' + row.trim().slice(0, 160));
assert.ok(/never paid/.test(row), 'the 14750 row says its version was never paid: ' + row.trim().slice(0, 160));
assert.ok(row, 'the ledger has a row for 14750');
console.log('ok - ' + root + ' records 14750 as carrying 112.2.0');
const lines = fs.readFileSync(path.join(root, 'rounds/NUMBERS.md'), 'utf8').split('\n');
const row = lines.find((l) => /^\|\s*14750\s*\|/.test(l));
| [w4.md](lane-notes/w4.md) | 71 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""
