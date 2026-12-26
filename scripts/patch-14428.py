# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/w22.md 70db44e50958a1808951b464ad121d7695af587263ac0fa684c770609c92f409"
HUNKS_0 = "docs/lane-notes/w22.md 1 1586"
WHOLEFILE_1 = "docs/lane-notes.md 9f7283a1546bc454dfcc0f59f2a19eaa8617029cbb7629071188562df7991229 8ace2bc26ae49d4eecc2ff7fa78b1f154e6fb8279f2613ea34d44b0aa065545c"
HUNKS_1 = "docs/lane-notes.md 1 1535"
WHOLEFILE_2 = "scripts/prep-14428.py absent 5fc64f37d5d6241b10cbb64c430f13810b3035239486ee9c751870b6b7199789"
WHOLEFILE_3 = "scripts/land-14428.sh absent 53df4c3448cb883a28e54b416345e21179e974691f43f8739600b3e51a66a52d"
BASEFILE_4 = "rounds/NUMBERS.md 5b4e4ed9b571464340e74e4502ab1ffa5432c3b76aadb2000e1af06d2c419c05"
HUNK_0 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index ac17efd5b..6bdda787c 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -186,3 +186,19 @@ are exempted here, with the reason, the same way `vp-dl-url` and `vp-breakwatch.
 
 The guard stays red until w21 exports the two choices, and it should: this round narrows the red to exactly what is still wrong
 instead of hiding it.
+
+## The lane counter's two numbers, and which one to say out loud
+
+Round 14428 (w22). The lane reports main's size to the main agent every fifteen minutes, and the two numbers were being read as
+one. They are not the same measurement:
+
+- **commits** is `git rev-list --count --since=<local midnight> origin/main`: every commit reachable from main since midnight,
+  merges included. On 2026-12-26 at 01:30 that was 45.
+- **merges** is the same with `--merges`: how many of those are merge commits, which on this repository is how many rounds
+  landed. At the same moment that was 23, and `--first-parent` over the same window was also 23, because main's own line is
+  exactly the merges - every round lands as a pull-request merge.
+
+45 = 23 merges + 22 ordinary commits (each round's own commit on its branch), so "45 commits" counts every round twice. Until
+2026-12-26 the Complete line carried the commits number, for continuity within the day; from 2026-12-27 it carries merges,
+because that is how many rounds landed. Either number is only true with the window written beside it - the sha and the
+`--since` value - which is why every report now prints both.
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 31fba2c8f..fbb430c70 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -45,7 +45,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 99 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 13 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 3 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 6 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDQyOCAodzIyKSBwcmVwOiB0aGUgdHdvIGNvdW50aW5nIGRlZmluaXRpb25zIGdvIGluIHRoZSBsYW5lIG5vdGUuIiIiCmltcG9ydCBvcywgcmUsIHN1YnByb2Nlc3MsIHN5cwoKUk9PVCA9IG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5hYnNwYXRoKF9fZmlsZV9fKSkpCm9zLmNoZGlyKFJPT1QpCk4gPSBvcy5lbnZpcm9uLmdldCgnVlBfTlVNJykgb3IgJzE0NDI4JwpQQVRDSCA9ICdzY3JpcHRzL3BhdGNoLScgKyBOICsgJy5weScKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKCk5PVEVfVEVYVCA9ICIiIgojIyBUaGUgbGFuZSBjb3VudGVyJ3MgdHdvIG51bWJlcnMsIGFuZCB3aGljaCBvbmUgdG8gc2F5IG91dCBsb3VkCgpSb3VuZCAlcyAodzIyKS4gVGhlIGxhbmUgcmVwb3J0cyBtYWluJ3Mgc2l6ZSB0byB0aGUgbWFpbiBhZ2VudCBldmVyeSBmaWZ0ZWVuIG1pbnV0ZXMsIGFuZCB0aGUgdHdvIG51bWJlcnMgd2VyZSBiZWluZyByZWFkIGFzCm9uZS4gVGhleSBhcmUgbm90IHRoZSBzYW1lIG1lYXN1cmVtZW50OgoKLSAqKmNvbW1pdHMqKiBpcyBgZ2l0IHJldi1saXN0IC0tY291bnQgLS1zaW5jZT08bG9jYWwgbWlkbmlnaHQ+IG9yaWdpbi9tYWluYDogZXZlcnkgY29tbWl0IHJlYWNoYWJsZSBmcm9tIG1haW4gc2luY2UgbWlkbmlnaHQsCiAgbWVyZ2VzIGluY2x1ZGVkLiBPbiAyMDI2LTEyLTI2IGF0IDAxOjMwIHRoYXQgd2FzIDQ1LgotICoqbWVyZ2VzKiogaXMgdGhlIHNhbWUgd2l0aCBgLS1tZXJnZXNgOiBob3cgbWFueSBvZiB0aG9zZSBhcmUgbWVyZ2UgY29tbWl0cywgd2hpY2ggb24gdGhpcyByZXBvc2l0b3J5IGlzIGhvdyBtYW55IHJvdW5kcwogIGxhbmRlZC4gQXQgdGhlIHNhbWUgbW9tZW50IHRoYXQgd2FzIDIzLCBhbmQgYC0tZmlyc3QtcGFyZW50YCBvdmVyIHRoZSBzYW1lIHdpbmRvdyB3YXMgYWxzbyAyMywgYmVjYXVzZSBtYWluJ3Mgb3duIGxpbmUgaXMKICBleGFjdGx5IHRoZSBtZXJnZXMgLSBldmVyeSByb3VuZCBsYW5kcyBhcyBhIHB1bGwtcmVxdWVzdCBtZXJnZS4KCjQ1ID0gMjMgbWVyZ2VzICsgMjIgb3JkaW5hcnkgY29tbWl0cyAoZWFjaCByb3VuZCdzIG93biBjb21taXQgb24gaXRzIGJyYW5jaCksIHNvICI0NSBjb21taXRzIiBjb3VudHMgZXZlcnkgcm91bmQgdHdpY2UuIFVudGlsCjIwMjYtMTItMjYgdGhlIENvbXBsZXRlIGxpbmUgY2FycmllZCB0aGUgY29tbWl0cyBudW1iZXIsIGZvciBjb250aW51aXR5IHdpdGhpbiB0aGUgZGF5OyBmcm9tIDIwMjYtMTItMjcgaXQgY2FycmllcyBtZXJnZXMsCmJlY2F1c2UgdGhhdCBpcyBob3cgbWFueSByb3VuZHMgbGFuZGVkLiBFaXRoZXIgbnVtYmVyIGlzIG9ubHkgdHJ1ZSB3aXRoIHRoZSB3aW5kb3cgd3JpdHRlbiBiZXNpZGUgaXQgLSB0aGUgc2hhIGFuZCB0aGUKYC0tc2luY2VgIHZhbHVlIC0gd2hpY2ggaXMgd2h5IGV2ZXJ5IHJlcG9ydCBub3cgcHJpbnRzIGJvdGguCiIiIiAlIE4KCgpkZWYgc2goKmEpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCgpkZWYgd3JpdGUocGF0aCwgdGV4dCk6CiAgICB3aXRoIG9wZW4ocGF0aCwgJ3cnLCBlbmNvZGluZz0ndXRmLTgnLCBuZXdsaW5lPSdcbicpIGFzIGZoOgogICAgICAgIGZoLndyaXRlKHRleHQpCgoKc2goJ2dpdCcsICdyZXNldCcsICctLWhhcmQnLCAnb3JpZ2luL21haW4nKQppZiBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykucmV0dXJuY29kZSAhPSAwOgogICAgcHJpbnQoJ3ByZXA6IGNvdWxkIG5vdCByZXNldCB0byBvcmlnaW4vbWFpbicsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCm5vdGUgPSBvcGVuKE5PVEUsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQp3cml0ZShOT1RFLCBub3RlLnJzdHJpcCgnXG4nKSArICdcbicgKyBOT1RFX1RFWFQpCgppbmRleCA9IG9wZW4oJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpyb3cgPSByZS5zZWFyY2gocidcW3cyMlwubWRcXVwobGFuZS1ub3Rlcy93MjJcLm1kXCkgXHwgKFxkKykgXHwnLCBpbmRleCkKaWYgbm90IHJvdzoKICAgIHByaW50KCdwcmVwOiBubyB3MjIgcm93IGluIGRvY3MvbGFuZS1ub3Rlcy5tZCAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQppbmRleCA9IGluZGV4Wzpyb3cuc3RhcnQoMSldICsgc3RyKGludChyb3cuZ3JvdXAoMSkpICsgMSkgKyBpbmRleFtyb3cuZW5kKDEpOl0Kd3JpdGUoJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGluZGV4KQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtOT1RFLCAnZG9jcy9sYW5lLW5vdGVzLm1kJywgUFJFUCwgTEFORF0KciA9IHNoKCdweXRob24zJywgJ3NjcmlwdHMvbWtwYXRjaC5weScsIFBBVENILCBiYXNlLCAqZmlsZXMpCnN5cy5zdGRvdXQud3JpdGUoci5zdGRvdXQpCmlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgc3lzLnN0ZGVyci53cml0ZShyLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCnByaW50KCdiYXNlICcgKyBiYXNlKQpwcmludCgnZmlsZXMgJyArICcgJy5qb2luKGZpbGVzICsgW1BBVENIXSkpCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14428.py') or '.', exist_ok=True)
io.open('scripts/prep-14428.py', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDQyOCAodzIyKSBsYW5kaW5nOiB0aGUgbGFuZSBjb3VudGVyIGRvY3VtZW50cyBpdHMgdHdvIG51bWJlcnMuIEZvcmVncm91bmQsIG9uZSBjYWxsLCBQYWdlcyB3YXRjaGVkLgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD0xMjAwIFZQX0xBTkRfUkVFWEVDPTEgUFlUSE9ORE9OVFdSSVRFQllURUNPREU9MQpleHBvcnQgR0lUX0FVVEhPUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0FVVEhPUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpleHBvcnQgR0lUX0NPTU1JVFRFUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0NPTU1JVFRFUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpOPSR7TEFORF9OVU1CRVI6LTE0NDI4fQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpwcmludGYgJyVzXG4nICdSb3VuZCAxNDQyOCAodzIyKTogdGhlIGxhbmUgY291bnRlciBkb2N1bWVudHMgaXRzIHR3byBudW1iZXJzJyA+IC90bXAvbXNnJE4KY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKVG9vbGluZyByb3VuZDogdGhlIGxhbmUgY291bnRlcidzIHR3byBudW1iZXJzIGFyZSB3cml0dGVuIGRvd24gd2hlcmUgdGhlIG5leHQgbGFuZSB3aWxsIGZpbmQgdGhlbS4gTm8gdXNlci1mYWNpbmcgY2hhbmdlLgoKVGhlIGxhbmUgcmVwb3J0cyBtYWluJ3Mgc2l6ZSB0byB0aGUgbWFpbiBhZ2VudCBldmVyeSBmaWZ0ZWVuIG1pbnV0ZXMsIGFuZCB0aGUgdHdvIG51bWJlcnMgd2VyZSBiZWluZyByZWFkIGFzIG9uZS4gImNvbW1pdHMiIGlzCmV2ZXJ5IGNvbW1pdCByZWFjaGFibGUgZnJvbSBtYWluIHNpbmNlIGxvY2FsIG1pZG5pZ2h0LCBtZXJnZXMgaW5jbHVkZWQgLSA0NSBvbiAyMDI2LTEyLTI2IGF0IDAxOjMwLiAibWVyZ2VzIiBpcyBob3cgbWFueSBvZgp0aG9zZSBhcmUgbWVyZ2UgY29tbWl0cywgd2hpY2ggb24gdGhpcyByZXBvc2l0b3J5IGlzIGhvdyBtYW55IHJvdW5kcyBsYW5kZWQgLSAyMyBhdCB0aGUgc2FtZSBtb21lbnQsIHRoZSBzYW1lIGFzIC0tZmlyc3QtcGFyZW50LApiZWNhdXNlIGV2ZXJ5IHJvdW5kIGxhbmRzIGFzIGEgcHVsbC1yZXF1ZXN0IG1lcmdlLiA0NSA9IDIzICsgMjIgb3JkaW5hcnkgY29tbWl0cywgc28gIjQ1IGNvbW1pdHMiIGNvdW50cyBlYWNoIHJvdW5kIHR3aWNlLgoKVW50aWwgMjAyNi0xMi0yNiB0aGUgQ29tcGxldGUgbGluZSBjYXJyaWVkIGNvbW1pdHMsIGZvciBjb250aW51aXR5IHdpdGhpbiB0aGUgZGF5OyBmcm9tIDIwMjYtMTItMjcgaXQgY2FycmllcyBtZXJnZXMuIEVpdGhlcgpudW1iZXIgaXMgb25seSB0cnVlIHdpdGggaXRzIHdpbmRvdyBiZXNpZGUgaXQsIHdoaWNoIGlzIHdoeSBldmVyeSByZXBvcnQgcHJpbnRzIHRoZSBzaGEgYW5kIHRoZSAtLXNpbmNlIHZhbHVlIHdpdGggaXQuCkJPRFkKcHl0aG9uMyBzY3JpcHRzL2xhbmQucHkgLS10b29saW5nIC0tZ3VhcmRzLXN1YnNldCAtLWxhbmUgdzIyIC0tYnJhbmNoIHcyMi9yb3VuZC0kTiAtLWJhc2UgIiRCQVNFIiBcCiAgLS1tZXNzYWdlLWZpbGUgL3RtcC9tc2ckTiAtLXRpdGxlLWZpbGUgL3RtcC90aXRsZSROIC0tYm9keS1maWxlIC90bXAvYm9keSROIFwKICAtLWZpbGVzIGRvY3MvbGFuZS1ub3Rlcy93MjIubWQgXAogICAgdGVzdHMvcm91bmQkTi10aGUtZXhjZXB0aW9uLWxpc3QtaG9sZHMtdXAudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tcHJlcCAiVlBfTlVNPSROIHB5dGhvbjMgc2NyaXB0cy9wcmVwLSROLnB5IiAtLXJlcG8tZGlyICIkUkVQTyIgPiAvdG1wL2xhbmQkTi5sb2cgMj4mMQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14428.sh') or '.', exist_ok=True)
io.open('scripts/land-14428.sh', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 13 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
