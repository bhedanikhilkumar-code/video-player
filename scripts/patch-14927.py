# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/w4.md a3a8cda68f0d2e48cb4dea7f23a64221cb44364a015b58cffc395f545b980a18"
HUNKS_0 = "docs/lane-notes/w4.md 1 2710"
WHOLEFILE_1 = "docs/lane-notes.md 672e5a344fa2e34e5291c0f8e5bfc2a1c00d5e4335e687becb14e6f468899586 c8c068eb04e49e8cc7c5e3a0e88245830fbb23f6445ec78e6ed26d591011bbf7"
HUNKS_1 = "docs/lane-notes.md 1 1878"
WHOLEFILE_2 = "tests/round14927-the-accessibility-surface-is-written-down.test.cjs absent 837ce12104624689aa6f76f992f532fe0baf5694091ee393422984866b1dd3db"
HUNK_0 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index 7ecd50a388..8d5630f335 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1876,3 +1876,28 @@ one text node failed: the restore-point chip (#rpSave) drew var(--teal-deep) - #
 
 tests/round14919-the-pages-text-meets-aa-contrast-in-both-themes.browser.cjs sweeps every text node in both themes
 through the app's own switch. Run it red first: the dark pass names #rpSave at 1.75.
+
+## Round 14927 (w4): the accessibility surface, measured (reference)
+What a person using a screen reader, a keyboard or a narrow phone actually gets, measured on the page rather than read
+off the stylesheet. Each line says where the measurement lives, so a later round can re-run it instead of guessing.
+
+- Contrast: every text node at 320 and 390, in the light theme and the dark one, meets WCAG AA. Two failures were found
+  and fixed: the Watched pill at 2.09:1 (14850) and the NEXT pill at 4.0:1 (14861); the dark theme then gave up the
+  restore-point chip at 1.75:1 (14919). The sweeps are held by tests/round14898-... (light) and tests/round14919-...
+  (both themes).
+- Target size: no interactive element is under 24x24 at 320 or 390 with the app big-tap mode on, and big-tap lifts the
+  one that is small without it - the sleep-timer dot, 16x8 - to 44x44. Calendar day cells are 37x44 at 320, inside AA.
+- Text at 200%: the page does not scroll sideways at either width; the only clipping is the deliberate ellipsis on
+  titles and sr-only text.
+- Reduced motion: covered globally (a * rule turns transitions off and scroll-behavior to auto) plus per-animation
+  overrides for the toast, the ask card and the cinema veil.
+- Names: every control in a queue row carries one - "Remove: <title>", "Add to favourites: <title>", "Move up: <title>"
+  and so on. The two unnamed chips in the player bar are hidden until they have something to say, which is by design.
+- Focus: tabbing from a row walks its controls in order and every stop paints a 3px outline; edge controls that cannot
+  act (Move up on the first row) are disabled and skipped.
+- Status messages: a toast builds its own inner element with role="status", aria-live="polite" and aria-atomic="true",
+  and undo notes have their own polite region; the feature sections carry their own role="status" lines (the restore
+  card says "Restore point saved." in #rpMsg).
+- One interaction note for guard writers: the Remove chip arms on a real pointer press and cancels on pointermove, but a
+  synthetic element.click() removes at once and skips the arm. A guard that means to test the arm has to drive the
+  pointer, and one that only wants the row gone can click.
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index df335dc8f4..251a5aed94 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 76 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 77 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 192 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''Ly8gR3VhcmQ6IHRoZSBsYW5lIG5vdGUgY2FycmllcyB0aGUgbWVhc3VyZWQgYWNjZXNzaWJpbGl0eSBzdXJmYWNlLCBuYW1pbmcgdGhlIHJvdW5kcyB0aGF0IGZpeGVkIHdoYXQgaXQgZm91bmQuCi8vIFJ1biB3aXRoOiBub2RlIHRlc3RzL3JvdW5kMTQ5MjctdGhlLWFjY2Vzc2liaWxpdHktc3VyZmFjZS1pcy13cml0dGVuLWRvd24udGVzdC5janMKLy8gR1VBUkQtQlVER0VUIDIwCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IG5vdGUgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdkb2NzL2xhbmUtbm90ZXMvdzQubWQnKSwgJ3V0ZjgnKTsKYXNzZXJ0Lm9rKC90aGUgYWNjZXNzaWJpbGl0eSBzdXJmYWNlLCBtZWFzdXJlZC8udGVzdChub3RlKSwgJ3RoZSBsYW5lIG5vdGUgaGFzIHRoZSBhY2Nlc3NpYmlsaXR5IHNlY3Rpb24nKTsKWycxNDg1MCcsICcxNDg2MScsICcxNDkxOSddLmZvckVhY2goKG4pID0+IGFzc2VydC5vayhub3RlLmluY2x1ZGVzKG4pLCAndGhlIHNlY3Rpb24gbmFtZXMgcm91bmQgJyArIG4pKTsKYXNzZXJ0Lm9rKC9UYXJnZXQgc2l6ZS8udGVzdChub3RlKSAmJiAvUmVkdWNlZCBtb3Rpb24vLnRlc3Qobm90ZSkgJiYgL1N0YXR1cyBtZXNzYWdlcy8udGVzdChub3RlKSwgJ3RoZSBzZWN0aW9uIGNvdmVycyB0YXJnZXRzLCBtb3Rpb24gYW5kIHN0YXR1cyBtZXNzYWdlcycpOwpjb25zb2xlLmxvZygnb2sgLSAnICsgcm9vdCArICcgcmVjb3JkcyB0aGUgbWVhc3VyZWQgYWNjZXNzaWJpbGl0eSBzdXJmYWNlJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14927-the-accessibility-surface-is-written-down.test.cjs') or '.', exist_ok=True)
io.open('tests/round14927-the-accessibility-surface-is-written-down.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
| [w4.md](lane-notes/w4.md) | 76 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""

BASEFILE_3 = "rounds/NUMBERS.md ae93613b28619ff3b142acefafe11714ce76b1c502c22afdb81fa3e967891c31"
WHOLEFILE_3 = "rounds/NUMBERS.md ae93613b28619ff3b142acefafe11714ce76b1c502c22afdb81fa3e967891c31 ae93613b28619ff3b142acefafe11714ce76b1c502c22afdb81fa3e967891c31"
