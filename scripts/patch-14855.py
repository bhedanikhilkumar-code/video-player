# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 4fd73ff7901962b0ac8dac6bd9993dc5f0fde9cbfdfab889d64e96840ce14bfc ce2e264ac3cabf415d88a642c5fb7ff3284f90789f7324d3848036e52a5eb645"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.2f97a61556.js absent f0274d378286221333823708be743c5ccfa08446afd629729ef3afa492fa390f"
WHOLEFILE_2 = "scripts/bundles.manifest b82fab91faa75b02cead7186cd972f9e18d2c4a7121ae2abee0317da1f2c883a b02a20370f5ea16cc5bb422b5aabfadfcfbde2ff53592df452b7e77a116e993b"
WHOLEFILE_3 = "tests/round14855-one-mute-state-for-the-dock-chip-and-the-local-chip.browser.cjs absent a7b4b25e01af2923df078b4c35664ada840444a2df35140722d8ba5ace66ec9c"
BASEFILE_4 = "docs/lane-notes/w16.md b8dcff40f4a1a5ce14be72d51cb31de3d5b25ea83f15fa215bef3aee2d805e83"
HUNKS_4 = "docs/lane-notes/w16.md 1 1711"
WHOLEFILE_5 = "docs/lane-notes.md 7eda87e4151390b3fe305644860ec17bc8c32eaa3756748a2acaf1d36c9d2b1f 25828d7250eadcd05a6dc1069d365d1785204bb2ee292056ce72069867dee59d"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md e99cb1add8853c63812cab51a9d1943babc10dc754fdba4095cec8c941f49b8b"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 9e132bc7b..e5bf53e6f 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.3abb633940.js"></script>
+<script src="app-1.2f97a61556.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 59cb174ab..0321fa5c5 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2149,3 +2149,19 @@ sentence and the unreadable sentence are untouched.
 The guard holds three files: a valid backup with no rows (the new sentence, and never "made by this app"), a backup whose
 only row the library already holds (round 14739's sentence, not the new one), and a file that is not a backup (the
 unreadable sentence, unchanged).
+
+## One mute state: the dock chip and the local chip always agree
+
+With a link playing in the floating dock, the dock's mute chip and the local card's mute chip showed opposite states on
+one screen. Pressing the dock chip flipped it to muted and the player really got the mute command, while the local chip
+still read "not muted". They were two separate states: the dock chip mirrors the player's own mute button, and the local
+chip was its own.
+
+The player's mute button is now the one state. The local chip drives it when pressed and follows it when the player's
+state changes, and the local video's `muted` follows it too, so the sound that is actually playing is the sound the chips
+describe. The guard presses each chip from both sides - with a link playing in the dock and with a local file open - and
+holds that both chips always read the same state.
+
+A measurement lesson for this lane, learned while finding this: a real mouse click can land on something else when the
+card scrolls under the pointer, so a state-flip measurement calls the control's own `click()` and reads the result; real
+mouse input stays for the arm and double-press rules, where the pointer really is the subject.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index e8ac4a3fc..091f6c74e 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 117 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 118 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 33 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuMmY5N2E2MTU1Ni5qcyAyZjk3YTYxNTU2CmFwcC0yLjNjZGQzMTA2MzcuanMgM2NkZDMxMDYzNwphcHAtMy40ZjNlODViZmViLmpzIDRmM2U4NWJmZWIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gT25lIGFwcC1sZXZlbCBtdXRlIHN0YXRlOiB3aGljaGV2ZXIgY2hpcCBpcyBwcmVzc2VkIG11dGVzIHdoYXQgaXMgcGxheWluZywgYW5kIGJvdGggY2hpcHMgc2hvdyB0aGUgc2FtZSBzdGF0ZS4KLy8gTWVhc3VyZWQgYmVmb3JlIHRoaXMgcm91bmQ6IHdpdGggYSBsaW5rIHBsYXlpbmcsIHByZXNzaW5nIHRoZSBkb2NrJ3MgI21pbmlNdXRlIGZsaXBwZWQgdGhhdCBjaGlwIHRvIG11dGVkIGFuZCB0aGUKLy8gcGxheWVyIGdvdCB0aGUgbXV0ZSBjb21tYW5kLCB3aGlsZSB0aGUgbG9jYWwgY2FyZCdzICNscE11dGVCdG4gc3RpbGwgcmVhZCBhcmlhLXByZXNzZWQ9ImZhbHNlIiAtIHR3byB2aXNpYmxlIGNvbnRyb2xzLAovLyBvcHBvc2l0ZSBzdGF0ZXMsIG9uZSBzY3JlZW4uIFRoZSBkb2NrIGNoaXAgbWlycm9ycyB0aGUgcGxheWVyJ3Mgb3duIG11dGUgYnV0dG9uLCBzbyB0aGF0IGJ1dHRvbiBpcyB0aGUgc2hhcmVkIHN0YXRlOwovLyB0aGUgbG9jYWwgY2hpcCBub3cgZHJpdmVzIGl0IGFuZCBmb2xsb3dzIGl0LCBhbmQgdGhlIGxvY2FsIHZpZGVvIGZvbGxvd3MgaXQgdG9vLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QsIG9wZW5Tb3VyY2UgfSkgPT4gewogIGNvbnN0IGZha2UgPSByZXF1aXJlKCcuL2Zha2UtcGxheWVyLWlmcmFtZS5janMnKTsKICBjb25zdCBwbGF5ID0gcmVxdWlyZSgnLi9wbGF5LWxpbmsuY2pzJyk7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CgogIGNvbnN0IHJlYWQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGcgPSAoaWQpID0+IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTsKICAgIGNvbnN0IHByID0gKGlkKSA9PiAoZyhpZCkgPyBnKGlkKS5nZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcpIDogbnVsbCk7CiAgICBjb25zdCB2ID0gZygnbHBWaWRlbycpOwogICAgcmV0dXJuIHsgbWluaTogcHIoJ21pbmlNdXRlJyksIGxvY2FsOiBwcignbHBNdXRlQnRuJyksIGxvY2FsVHh0OiBnKCdscE11dGVCdG4nKSA/IFN0cmluZyhnKCdscE11dGVCdG4nKS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpLnNsaWNlKDAsIDEyKSA6IG51bGwsIG1pbmlUeHQ6IGcoJ21pbmlNdXRlJykgPyBTdHJpbmcoZygnbWluaU11dGUnKS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpLnNsaWNlKDAsIDQpIDogbnVsbCwgdmlkZW9NdXRlZDogdiA/IHYubXV0ZWQgOiBudWxsIH07CiAgfSk7CiAgY29uc3QgcHJlc3MgPSBhc3luYyAoaWQpID0+IHsgYXdhaXQgcC5ldmFsdWF0ZSgoaSkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaSkuY2xpY2soKSwgaWQpOyBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDQwMCk7IH07CiAgY29uc3Qgc2FtZSA9IChyLCB3aGF0KSA9PiBhc3NlcnQuZXF1YWwoci5taW5pLCByLmxvY2FsLCAnYm90aCBtdXRlIGNoaXBzIHNob3cgb25lIHN0YXRlIGFmdGVyICcgKyB3aGF0ICsgJywgZ290IG1pbmk9JyArIHIubWluaSArICcgbG9jYWw9JyArIHIubG9jYWwpOwoKICAvLyBBLiBhIGxpbmsgaXMgcGxheWluZzogdGhlIGRvY2sgY2hpcCBpcyB0aGUgb25lIGluIGZyb250IG9mIHRoZSBwZXJzb24KICBhd2FpdCBmYWtlLmluc3RhbGwocCk7CiAgYXdhaXQgcGxheS5wbGF5TGluayhwLCB7IGluc3RhbGxlZDogdHJ1ZSwgdXJsOiAnaHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1lZWVlZWVlZWVlZScgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5zY3JvbGxUbygwLCAzMDAwKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogIGNvbnN0IGEwID0gYXdhaXQgcmVhZCgpOwogIHNhbWUoYTAsICd0aGUgcGFnZSBzZXR0bGVzJyk7CiAgYXdhaXQgcHJlc3MoJ21pbmlNdXRlJyk7CiAgY29uc3QgYTEgPSBhd2FpdCByZWFkKCk7CiAgc2FtZShhMSwgJ3RoZSBkb2NrIG11dGUgY2hpcCBpcyBwcmVzc2VkJyk7CiAgYXNzZXJ0LmVxdWFsKGExLm1pbmksICd0cnVlJywgJ3RoZSBkb2NrIGNoaXAgcmVhZHMgbXV0ZWQsIGdvdCAnICsgYTEubWluaSk7CiAgYXNzZXJ0LmVxdWFsKGExLmxvY2FsLCAndHJ1ZScsICdhbmQgdGhlIGxvY2FsIGNhcmQgY2hpcCBhZ3JlZXMsIGdvdCAnICsgYTEubG9jYWwpOwogIGF3YWl0IHByZXNzKCdscE11dGVCdG4nKTsKICBjb25zdCBhMiA9IGF3YWl0IHJlYWQoKTsKICBzYW1lKGEyLCAndGhlIGxvY2FsIG11dGUgY2hpcCBpcyBwcmVzc2VkJyk7CiAgYXNzZXJ0LmVxdWFsKGEyLm1pbmksICdmYWxzZScsICd1bm11dGluZyBmcm9tIHRoZSBsb2NhbCBjaGlwIGNsZWFycyB0aGUgZG9jayBjaGlwIHRvbywgZ290ICcgKyBhMi5taW5pKTsKICBhd2FpdCBwcmVzcygnbWluaU11dGUnKTsKICBzYW1lKGF3YWl0IHJlYWQoKSwgJ3RoZSBkb2NrIGNoaXAgaXMgcHJlc3NlZCBhZ2FpbicpOwogIGF3YWl0IHByZXNzKCdscE11dGVCdG4nKTsKICBjb25zdCBhMyA9IGF3YWl0IHJlYWQoKTsKICBzYW1lKGEzLCAndGhlIGxvY2FsIGNoaXAgaXMgcHJlc3NlZCBhZ2FpbicpOwogIGFzc2VydC5lcXVhbChhMy5taW5pLCAnZmFsc2UnLCAnYW5kIGJvdGggZW5kIHVubXV0ZWQsIGdvdCAnICsgYTMubWluaSk7CgogIC8vIEIuIGEgbG9jYWwgZmlsZSBpcyBwbGF5aW5nOiB0aGUgc2FtZSBzdGF0ZSwgZnJvbSB0aGUgb3RoZXIgc2lkZQogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBvcGVuU291cmNlKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNvbnN0IGIwID0gYXdhaXQgcmVhZCgpOwogIHNhbWUoYjAsICdhIGxvY2FsIGZpbGUgb3BlbnMnKTsKICBhd2FpdCBwcmVzcygnbHBNdXRlQnRuJyk7CiAgY29uc3QgYjEgPSBhd2FpdCByZWFkKCk7CiAgc2FtZShiMSwgJ3RoZSBsb2NhbCBjaGlwIGlzIHByZXNzZWQgd2l0aCBhIGZpbGUgb3BlbicpOwogIGFzc2VydC5lcXVhbChiMS52aWRlb011dGVkLCBiMS5sb2NhbCA9PT0gJ3RydWUnLCAndGhlIGxvY2FsIHZpZGVvIGZvbGxvd3MgdGhlIGNoaXBzLCBnb3QgbXV0ZWQ9JyArIGIxLnZpZGVvTXV0ZWQgKyAnIGNoaXBzPScgKyBiMS5sb2NhbCk7CiAgYXdhaXQgcHJlc3MoJ2xwTXV0ZUJ0bicpOwogIGNvbnN0IGIyID0gYXdhaXQgcmVhZCgpOwogIHNhbWUoYjIsICd0aGUgbG9jYWwgY2hpcCBpcyBwcmVzc2VkIGJhY2snKTsKICBhc3NlcnQuZXF1YWwoYjIubG9jYWwsICdmYWxzZScsICdhbmQgYm90aCByZWFkIHVubXV0ZWQgYWdhaW4sIGdvdCAnICsgYjIubG9jYWwpOwoKICBjb25zb2xlLmxvZygnUEFTUyBvbmUgbXV0ZSBzdGF0ZTogdGhlIGRvY2sgY2hpcCBhbmQgdGhlIGxvY2FsIGNoaXAgYWx3YXlzIHJlYWQgdGhlIHNhbWUsIGZyb20gZWl0aGVyIHNpZGUsIHdpdGggYSBsaW5rIG9yIGEgbG9jYWwgZmlsZScpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14855-one-mute-state-for-the-dock-chip-and-the-local-chip.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14855-one-mute-state-for-the-dock-chip-and-the-local-chip.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.3abb633940.js"></script>
app-1.3abb633940.js 3abb633940
| [w16.md](lane-notes/w16.md) | 117 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.3abb633940.js 73fec993c50f6b0065c7adf27f5df78c5b790795d6602bd8310bc7f0d0845994 absent"
