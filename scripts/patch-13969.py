# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round8508-week-compare-skips-untracked-days.browser.cjs ccf3795e09fb079bca85faa8655740827cfaf8421020a5def4ec7efc9be2c133 c8102fed8a0f67de97cf4773c07df2ca52c3af92ce8fe1f5e1e4e48b3169cb57"
HUNKS_0 = "tests/round8508-week-compare-skips-untracked-days.browser.cjs 2 4142"
BASEFILE_1 = "docs/lane-notes/w16.md 431ef946ddfedd5e79bb2409e720afa9bd5a54ec62f21e620fb190d4c594256d"
HUNKS_1 = "docs/lane-notes/w16.md 1 2524"
WHOLEFILE_2 = "docs/lane-notes.md e63d7a664f9a0c7fded3a230a082fd8313f15f02e7e5630c7dd761fee5e42b4a e70886d925bfc57046cb4aa3ed5a221771ebc138e3279e22cc64f74c582bf6b6"
HUNKS_2 = "docs/lane-notes.md 1 1570"
HUNK_0 = r"""
diff --git a/tests/round8508-week-compare-skips-untracked-days.browser.cjs b/tests/round8508-week-compare-skips-untracked-days.browser.cjs
index 73c4eb2e..db00cdcb 100644
--- a/tests/round8508-week-compare-skips-untracked-days.browser.cjs
+++ b/tests/round8508-week-compare-skips-untracked-days.browser.cjs
@@ -6,8 +6,8 @@ const assert = require('node:assert/strict');
 require('./round538-harness.cjs')(async ({ p, boot }) => {
   const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
   const ago = (n) => dk(new Date(Date.now() - n * 86400000));
-  const seed = async (firstDay) => {
-    const days = {}; for (let i = 0; i < 10; i++) days[ago(i)] = 1200;
+  const seed = async (firstDay, tracked = 10) => {
+    const days = {}; for (let i = 0; i < tracked; i++) days[ago(i)] = 1200;
     await p.evaluate((s) => {
       localStorage.setItem('vp-stats.v1', JSON.stringify(s));
       localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
@@ -31,18 +31,30 @@ require('./round538-harness.cjs')(async ({ p, boot }) => {
     : weekMins + ' min';
   assert.equal(part[0], 'This week: ' + weekText, 'the week total is the calendar week so far, got ' + JSON.stringify(part));
   const trackedInBoth = Math.min(dow + 1, 3);
+  const mins = (m) => m >= 60 ? Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
   // The note names the span only when the comparison covers fewer days than the week so far. Tracking
   // began nine days ago, so on a Monday or a Tuesday last week's matching weekdays were all seen and the
   // note is correctly absent; from Wednesday on it covers three days of a longer week and must say so.
-  const note = trackedInBoth < dow + 1 ? 'same as last week (' + trackedInBoth + ' ' + (trackedInBoth === 1 ? 'day' : 'days') + ')' : 'same as last week';
-  assert.equal(part[1], note,
-    'the comparison covers only the weekdays both weeks tracked, and says so only when that is fewer, got ' + JSON.stringify(part));
+  // Round 9602 also names the figure it compared, and draws that figure as a piece of its own so a long
+  // one wraps at 320 px instead of being clipped inside an unbreakable piece. The note is still one
+  // sentence to a reader, so it is read across the pieces the card draws it in.
+  const note = trackedInBoth < dow + 1
+    ? 'same as last week (' + trackedInBoth + ' ' + (trackedInBoth === 1 ? 'day' : 'days') + ', ' + mins(trackedInBoth * 20) + ')'
+    : 'same as last week';
+  const noteText = part.slice(1).filter((t) => t && t.trim()).join(' ').replace(/\s+/g, ' ').trim();
+  assert.equal(noteText, note,
+    'the comparison covers only the weekdays both weeks tracked, says so only when that is fewer, and names the figure it compared, got ' + JSON.stringify(part));
 
   // A device that has been tracking for weeks compares the whole week so far, with no day note.
   // A device tracking for weeks compares every weekday, with no day note. The seed puts the same 20 min
   // on each of the last ten days, so the matched weekdays of the two weeks are equal and the honest
   // comparison is "same as last week" - the old expectation of "100% more" never followed from this seed.
-  const whole = await seed(ago(40));
+  // Ten days of rows do not cover last week: Monday of last week is ten days back, so this week's Monday
+  // had nothing to be compared with and the card read "33% more than last week" against three matched
+  // days. A device tracking for weeks has rows for the whole of last week, so the seed spans fourteen days
+  // and the comparison covers the same four weekdays on both sides.
+  const whole = await seed(ago(40), 14);
   assert.equal(whole[1], 'same as last week', 'a fully tracked week needs no note, got ' + JSON.stringify(whole));
+  assert.equal(whole[2], undefined, 'a fully tracked week draws no compared figure, got ' + JSON.stringify(whole));
   console.log('PASS the week comparison skips days before tracking began and names its span');
 });
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 3b55c599..06d16bd2 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1395,3 +1395,30 @@ and a listed name holder filled with a bare sentence. A guard that passes on eve
 
 The caution worth keeping: a source reading narrows the field but does not settle it. Reading these seven classified five
 correctly and two for the wrong reason, and only the runs said which was which.
+
+## A green run of a file that does not exist is not a green run
+
+The lesson first, because it cost the most: I reported round8508's guard green six times and it was `MODULE_NOT_FOUND`
+every time - I was running `tests/round8508-the-sample-reports-its-headroom.test.cjs`, a name I had reasoned to from the
+number instead of reading. `ls tests/*8508*` answers it in a second; the two files are
+`round8508-the-gate-runs-the-guards-that-name-a-touched-file.test.cjs` and
+`round8508-week-compare-skips-untracked-days.browser.cjs`. A guard's own name is read off the directory, never inferred,
+and a "green" that ran no assertion is not a green.
+
+The red, once the right file ran, 18 s:
+`the comparison covers only the weekdays both weeks tracked, and says so only when that is fewer, got ["This week: 1 hr 20 min","same as last week"," (3 days, 1 hr)"]`
+
+Round 8508 put a day span in the This week comparison so three tracked days were not read as a whole week. Round 9602
+gave that note the figure it compared as well, and drew the figure as its own `.vp-piece3469` so a long one -
+"(5 days, 62 hr 30 min)" - wraps to its own line at 320 px instead of being clipped inside a piece round 3471 makes
+unbreakable. The guard kept asserting the older shape, one string holding the span alone, so it read the app's own fix
+as a failure.
+
+The guard now reads the sentence across the pieces the card draws it in and still asserts what matters: the note appears
+only when the comparison covers fewer days than the week so far, and it names the figure it compared. Two mutations each
+fail it - the note never drawn, and the note always drawn.
+
+Its second case seeded ten days of rows and called that a fully tracked last week. Monday of last week is ten days back,
+so this week's Monday was compared against nothing and the card honestly read "33% more than last week". The seed spans
+fourteen days now, so both sides cover the same four weekdays, and the case asserts what its comment says: no note, no
+compared figure. Nothing in the app changed.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 09119e3c..c46ae13a 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 77 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 78 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 1 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 2 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
REMOVED = r"""
    'the comparison covers only the weekdays both weeks tracked, and says so only when that is fewer, got ' + JSON.stringify(part));
    const days = {}; for (let i = 0; i < 10; i++) days[ago(i)] = 1200;
  assert.equal(part[1], note,
  const note = trackedInBoth < dow + 1 ? 'same as last week (' + trackedInBoth + ' ' + (trackedInBoth === 1 ? 'day' : 'days') + ')' : 'same as last week';
  const seed = async (firstDay) => {
  const whole = await seed(ago(40));
| [w16.md](lane-notes/w16.md) | 77 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_3 = "rounds/NUMBERS.md 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7"
WHOLEFILE_3 = "rounds/NUMBERS.md 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7"
