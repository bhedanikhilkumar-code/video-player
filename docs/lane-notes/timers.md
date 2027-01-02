# Lane notes: the timers and the reminders - what each one does when its time arrives

What this lane owns: the sleep timer, the break reminder (the "Eye rest" overlay and the "Break reminder" card),
the "Take a break" chip, the stall watch, and the snooze that parks a Watch later video. The question for every
one of them is the same: when the time it promises arrives, is what it says and does what it promised?

## Driven as a person drives them, on 3049a0a (2026-12-16)

- **Sleep timer, restored from `vp-sleep-end.v1`.** The card counts "Pauses in 0:06 (06:27 PM)", the file plays
  through it, and at the end: the file is paused, the store key is gone, the label reads "Sleep timer finished -
  paused. Press Play to continue.", Off is the lit chip, and "Keep watching 10 more min" appears. Pressing it
  resumes the file and restarts the countdown at "Pauses in 9:59 (06:37 PM)" with the note "Sleep timer: 10 min".
  All of that holds. What did not hold is in round 9810 below.
- **Eye rest (20 min of watching).** The tick opens the overlay: "Rest your eyes" / "Look at something far away
  for 20 seconds. The video continues by itself.", with a live countdown. It counted 20 down to 1, closed at 0,
  resumed the device file by itself and said "Eyes rested - carrying on." The tick the interval calls is
  `window.__vpEyeTick268`, so a test drives 20 minutes of watching in one pass.
- **Take a break (the chip).** It pauses what is playing, asks for the minutes ("Break time"), and shows
  "Break time - 0:59" counting down with "I'm back". I'm back resumes the file. The card's own sentence, "Rest a
  little - the video waits paused.", is what happens.
- **Break reminder (`vp-break.v1`, 15 minutes).** The card appears after fifteen minutes of active watching and not
  before fourteen: "Time for a short break?" / "Rest your eyes for a minute." with "Pause for a break" and "Keep
  watching". It does not pause anything by itself - it suggests, and the file keeps playing while it is up. Keep
  watching closes it and leaves the video playing; the next card arrives a full stretch later, not early. Pause for a
  break closes it and pauses the file. Round 9840 named its tick, so this is measured rather than assumed.
- **Stall watch.** Driven through the harness's fake player, which answers on the player's own origin: the frame
  posts `onStateChange` state 3 (buffering) and holds it. At 24 s the app reloads the video and says "Buffering for
  a long time - reloading the video once...". A second held stall, posted again after the reload, lowered the
  quality to 480p at 22 s, said "Still buffering - quality lowered once to 480p to keep it playing." and reloaded
  once more. Both halves of the chip's hint are true, and this is the first time they have been measured: nothing
  in `tests/` drove the stall watch before.

## Not measured yet, named so the next round starts here

- **The snooze on a Watch later row** ("Snoozed for a day" / 3 days / a week, and the wake-up pass inside
  `renderLib`). The wake-up sentence, "A snoozed video is back in Watch later", has not been read at the moment a
  snooze expires.

## Round 9810: the +10 min and -10 min chips stayed after the timer fired

`checkSleep` writes the finished sentence straight into the label instead of going through `sleepRender`, and
`sleepRender` is the only place that hides `#sleepExtend` and `#sleepShrink`. So the card that said "Sleep timer
finished - paused. Press Play to continue." with Off lit still carried "+10 min" (84x48, on screen) and "-10 min"
beside it, and both handlers open with `if (!sleepEnd) return;` - each press did nothing and said nothing. A visible
control for a timer that is off.

The fix paints the two chips in the path that turns the timer off, so they leave with the timer they belong to.
`tests/round9810-the-sleep-chips-leave-with-the-timer.browser.cjs` holds both directions: both chips are visible
while the timer counts, and both are gone once it fires. Making the fix hide them unconditionally fails the first
half ("while a timer runs, +10 min is there to press").

## Two traps this lane paid for

- **The sleep card lives inside `#controls`, which the app hides while only a device file is loaded.** Measuring
  the card with a local file playing reads a card no one can see (every chip reports a 0x0 box). Load a YouTube
  video - the harness's fake player is enough - before reading anything in it.
- **The note keeps its last text after it hides** (the same trap w6 and history.md record), so a reading of
  `#vpToast` alone shows a sentence that is no longer on screen. Read its class with it.

## Round 9840: the break reminder's own minute, reachable at last

The card's clock was a bare 5-second interval nothing could call, and its shortest choice is 15 minutes, so its
promise - "Suggests a rest after this much active watching." - had never been measured. The tick is a named function
now, `window.__vpBreakTick`, the way round 8820 named the eye-rest tick, and the guard drives it: `Date.now` is stubbed
inside one synchronous evaluate and stepped 5 seconds per call, so 180 calls is 15 minutes of watching with no real
waiting. It requires no card at 14 minutes, the card by 15.5 with its own words and both answers, the file still
playing while it is up, Keep watching closing it with the video still playing, the next card a full stretch later, and
Pause for a break closing it with the file paused. Doubling the threshold to 30 minutes fails it ("the card is up by
fifteen and a half minutes").

## Round 9842: the snooze that expires while the app is closed

Measured on the tip, with a store holding one expired snooze and one still in the future: at load the expired stamp is
cleared, the row comes back undimmed with its "Snoozed - back" line gone, the future row is untouched, and the app
says "A snoozed video is back in Watch later" 1.1 s after the page starts. Two expired rows say "2 snoozed videos are
back in Watch later". So the wake-up is computed from the stamp at load, not only in a live ticker - no defect here,
and the round is the first guard for the promise
(tests/round9842-the-snooze-wakes-at-load-and-says-so.browser.cjs).

Instrument trap, paid for twice: the note is built lazily by `toastBuild` and replaces `#vpToast`'s node, so a
MutationObserver attached to that element at boot watches a detached copy and reports silence for a sentence that was
said. Record what the note says by polling its text from the page's own start (an init script), not by observing the
element and not by reading it after the boot's readiness flag, which lands after the sentence is gone. Suppressing the
sentence makes the guard fail waiting for it.

## Round 9841: the snooze chip named the opposite of what two of its taps do

A snoozed Watch later row's chip carried the accessible name "Snoozed - tap to wake it sooner" in every snoozed
state, while `laterSnoozeCycle` cycles a day -> three days -> a week -> awake: the first two taps put the video
further away and only the third wakes it. Driven through the chip itself, the name read
"Snoozed - tap to wake it sooner: Snoozed video" with a day left, and tapping it answered "Snoozed for 3 days".

What one tap will do is one function now, `snoozeStep9841`, read by both the cycle and the name, and each name is a
sentence the app already says out loud ("Snoozed for 3 days", "Snoozed for a week", "Back in Watch later",
"Snooze this video for later"), so nothing new is translated. The guard walks all three taps: the name of each is the
sentence that tap produces, the store moves with it (a day, three days, a week, no snooze), and the tap that wakes it
says "Back in Watch later". Putting the old name back fails it with the old name in the message.

Trap: the chip helper composes the accessible name as "<visible label> - <aria>: <row title>", so a guard on the name
must read the half it owns (endsWith) rather than the whole string, and the note keeps its last text after it hides -
poll for the sentence instead of sampling it.

## Landing a bundle round: the numbers (measured on round 9871)

A bundle round renames `app-1` whenever the bundle's content changes, so it lands through `scripts/prep-<round>.py`
with `--no-prep --reapply "python3 scripts/prep-<round>.py"` and the `--files`/`--delete` lines that prep prints. Run
prep on the same fresh base in the same call as the landing, and let prep remove any `app-1.<hash>.js` that
`index.html` does not name: a bundle left behind by an earlier attempt makes the gate refuse the whole tree with "the
page does not name it", and the name changes again whenever the tip moves under the lock.

Measured at a busy tip on 2026-12-17 between 06:30 and 06:40 IST, inside one 118 s call:

- prep, the smoke load and the round's test before the lock: about 45 s (the test itself 17 s)
- the landing lock: 0 to 25 s of waiting, and sometimes a refusal outright when another lane holds it
- the re-apply inside the lock: 1 s, and the round's test again on that tree: 17 s
- the gate on the re-applied tree: 28 s (10 OK lines, no NO line)
- commit, push, pull request, merge and the merge proof: about 35 to 40 s

That is about 140 s of work, so a bundle round carrying a browser test does not fit one call while the tip is busy.
`--no-guards --no-watch` and one test claim instead of four are what brought it from 160 s to 140 s. A test-only round
touches no bundle, so it lands in about half the time, and that is where extra claims belong.

## Rounds 10716, 10715 and 10717: three pins, landed one at a time, and none of them guarded

Three pins landed on 2026-12-17 between 17:47 and 17:51, as three single landings rather than the one stack they were
prepared as: commits `d94e1dc1` (10716, the sleep timer's twelve-hour ceiling), `0927b188` (10715, the daily limit
card's fifteen minutes) and `dfd395e1` (10717, the alarm's snooze ringing ten minutes later), merged as `ad646619`,
`63bef704` and `380a6707`.

**Read those three commits as unguarded.** Every one ran with `--no-guards`, because three browser tests in one gate do
not fit the 120 s wall a landing call gets, and the stack path was down. The gate's own checks ran on each tree and
each round's own test ran and passed; the guard stage, which selects the node guards naming a touched file, did not
run at all. Nothing in those commits says so by itself, which is why it is written here.

**Why they were not a stack: the ledger is written before the clean check.** `land.py` records the round's line in
`rounds/NUMBERS.md` before the gate, so the gate sees the file it will commit - and the stack path then refuses its
own tree with "a stack must start from the base and this tree is not clean: M rounds/NUMBERS.md". The write happens
first, the check second, so a stack can never add its first round's ledger line: any stack whose first round is not
already in the ledger is refused by its own bookkeeping, before a prep runs. The documented fallback is what this
lane took, and the three landings cost three lock takes instead of one.

**What each landing cost, measured inside a 112-116 s call:** gate on the prepared tree about 8 s, the round's own
test 20 s (10716), 35 s (10715) and 21 s (10717), commit, push, pull request, merge and the merge proof 30 to 40 s.
Every one of the three calls printed MERGED and was then cut by the wall, so the branch delete and the lock release
were the dropped steps: finish them by hand (DELETE the branch ref, read `refs/locks/land` back and expect 404) and
prove the commit an ancestor of `origin/main` before starting the next round.

**The count to quote is `land.py --count`, not the repo total.** At `380a6707` it reads 1,423 commits since
2026-12-17T00:00:00+05:30, 707 of them merges, from a full clone; `git rev-list --count` on the same sha reads 14,770,
which is the whole history and answers a different question.

## Three limits this lane measured and could not prove (2026-12-18)

- **The sleep tick in a real background tab.** The timer's one-second tick is throttled there, so a pause can arrive up to about a minute late even though the sentence it leaves is right. A test can set the page's own visibility flag, which is what the app reads, but not what the browser does, so nothing here can prove or disprove the delay. Do not chase it as a bug.
- **The downloader seam.** The downloader only works on non-YouTube links through a server fetch, and this harness aborts every request that is not the local tree, so no download can be started in a test. "A timer set, a download started, the timer fires" needs the real site or a stub download server.
- **The YouTube half of the session minutes.** Round 10742 made the minutes count playing seconds with playing || sleepLocalPlaying445() || referencePlaying445(). The local-file half is proven by its guard. The YouTube half rests on `playing`, which this harness had no player for until round 10744 taught the shared fake player to honour playVideo and pauseVideo - so until that round it was unproven, and the round that proved it is the one that added the tooling.

## Multi-tab staleness is a seam (2026-12-19)

Three rounds in one night found the same shape: state that is true in the tab that changed it and stale in every other tab. The sleep timer stopped only its own tab, so a timer armed here and a video watched there finished having stopped nothing (10754). The alarm rang in the tab it was set in, which the one-tab rule had already paused, so the video in the other tab played over it (10755). The daily limit's "+15 min more" was invisible to a tab opened before it, which interrupted at the minute the other tab had just excused (10756).

Read this as one seam, not three bugs. Before adding a timer, a grant or a switch, ask which tabs hold a copy of it: anything kept in memory at boot goes stale the moment another tab writes, and the tab you are watching in is the one that goes stale. The BroadcastChannel the one-tab rule opens (vp-onetab.v1) is the existing way to reach the others; the store is the other, and reading it on every tick is usually the cheaper answer.

A trigger belongs on a wake that checks a source, never on one that exists to land at a time. A slot wake is unconditional: a relevance filter on it is how a scheduled landing silently does not happen - one fired tonight, the filter judged its own wording unmet, and the slot passed with the round still staged.

## A timer's clock outlives the page (2026-12-19)

The sleep timer keeps its end in `vp-sleep-end.v1` and comes back counting after a reload; the Take a break card kept its
end in a variable, so a reload cancelled a break that was still running - no card, no video, no word about the minutes the
person was still owed. Anything that promises a time has to answer the reload question: where does the end live, and what
does the page do with it when it comes back? The break keeps its end in `vp-break301.v1` now, comes back with the minutes
that are actually left, holds whatever the app started playing meanwhile, and clears the stamp when it ends - and a break
whose end passed while the page was closed does not come back at all.

## The break reaches the other tab too (2026-12-19)

The fourth holder of the multi-tab seam: Take a break paused the tab it was asked in, and this app pauses the tab you leave
when a video starts in another one, so the ordinary two-tab session took a break over a video that kept talking in the
other tab - under a card whose own sentence is "Rest a little - the video waits paused." Round 10757 had just put the
break's end in the store for the reload, and the store is what fixed this: a tab that is already open reads `vp-break301.v1`
on a two-second tick and answers a break once - it pauses what it is playing, says "Paused here - a break started in another
tab.", and gives it back with "Carrying on - the break finished in another tab." when the break ends. The tab running the
card holds itself and does not police the person; a tab that has already answered a break does not pause it again, so a
person who starts the video again during their own break is not fought.

That is the rule the seam keeps paying out: state that two tabs must agree on belongs in the store, and every tab reads it
on its own tick rather than waiting to be told.

## A counter is a clock too (2026-12-19)

Round 10738 gave the break reminder's watching a store for one sitting and the eye rest next door kept counting in the page:
every reload began again at zero, so the rest "after this much watching" never came for anyone who reloads. The eye rest
now writes its count to `vp-eyewatch.v1` on every tick and reads it back at load inside the same ten-minute window, and the
count is cleared when the rest is taken or the setting changes. Two features counting the same thing should keep it the same
way - when one of them learns to survive a reload, look for the other before the next round has to.

## The other half of a restored timer: an end that has already passed (2026-12-19)

Restoring a timer from the store is only half of it. The sleep timer accepted any saved end within the last 24 hours and
fired it at load, so a timer set last night was still a live timer this morning: the card repainted to Off so nothing wrong
was said, but the fire recorded the stop - `sleepPaused` and `__vpSleepStopped300` - and those hold back the app's own
resumes and stand the queue's advance and recovery down until the person presses play. Two rules now: a stored end that has
passed while the page was closed is dropped at load (10757 for the break, this round for the sleep timer), and a restored
timer only ever records a stop it actually made.

## A faded timer is only faded while it is fading (2026-12-19)

The sleep timer's fade lowers the sound in the last minute and remembers the level it faded from, and only the fire put it
back - so "+10 min" pressed inside the fade gave ten more minutes at a whisper, because the end was no longer in the fade
window and the fade branch had nothing left to do. Anything that moves a timer's end has to ask what state the countdown
had already put the app in: the fade belongs to the window, not to the timer, and leaving the window has to undo it.

## A reminder that only counted one player (2026-12-19)

The Wind-down reminder's tick asked whether the page was playing by reading the html class `vp-playing`, and that class is
toggled from the YouTube player's own flag - so a night of downloaded files never earned the nudge the setting promises,
which is the same gate round 12742 fixed for the Auto sleep timer next door. The tick is named now
(`window.__vpWindDownTick`), so the hour it waits for can be driven in a test, and a device file playing counts as a video
playing. When a timer's gate asks "is a video playing", check which player it is really asking about: this app has three,
and only one of them sets that class.

## A pause has to reach every player the app started (2026-12-19)

This app can play two videos at once - the compare card's reference beside the file - and the sleep timer already stops both
(round 445's guard) and the rest card's snapshot already resumes both. What neither rest path did was pause the second one,
so "Take a break" and the reminder's "Pause for a break" left one video talking through a card whose sentence is "the video
waits paused". When a stop is written, count the players: the file, the YouTube frame, and the reference. The reference is
easy to forget because it is a card, not the player.

## The third control that pauses for a rest (2026-12-19)

Round 10763 found the two rest cards pausing the file and the YouTube frame while the compare card's reference video played
on, and the eye rest had the same hole - it is the third control in this seam that stops playback for a rest. All three now
count the players the app can start: the file, the YouTube frame, and the reference. When a stop or a resume is written in
this seam, grep the other stops before closing the round; the hole has been in three of them in one evening.

## The resume side, walked together (2026-12-19)

Three exits decide independently when to bring playback back - the timed break's own end, its "I'm back", and the eye rest's
exits - and nothing walked them together until this round. They agree: the sleep timer holding stops every one of them (two
go through `__vpResumePlayback346`, which returns early while `sleepPaused`, and the eye rest carries the same guard), the
person's own tap still starts what they stopped (10734), and a rest that paused nothing starts nothing (10735). The guard is
`tests/round10765-the-rest-exits-agree.browser.cjs`, and it fails naming the exit and the state that disagreed.

Two conflicts were looked for and could not be reached, which is worth keeping: a break card ending underneath the eye
overlay would restart the video behind a card asking the person to look away, but the eye tick only counts while something
is playing and a break card pauses what it found, so the overlay cannot open over a running break; and the stall watch
cannot reload under a rest because a pause clears the buffering clock it acts on. The eye rest's twenty-second end is the
same call as its "Skip rest" (`eyeClose268(true)`), and 10707 pins that it resumes, so the walk covers the exits that differ.

## The alarm's fade reached the wrong player (2026-12-19)

The alarm's fade-in promises "starts soft and rises to the ring volume over this long", and both halves went to the YouTube
frame: the ring volume itself was one `send("setVolume")`, and the fade's step gate read the html class `vp-playing`, which
only the YouTube player sets. A downloaded alarm therefore rang at the evening volume with no fade and not the ring volume -
the setting looked like it worked and did nothing. The ring volume, the fade's steps and the restore now all reach whichever
player is ringing, and the gate asks whether anything is playing rather than whether the frame is.

This is the fifth surface in this seam to ask the wrong player, after the break reminder (12742), the wind-down reminder
(10762), the rest cards (10763) and the eye rest (10764). The question to ask of any timed behaviour that touches playback:
which player is it really talking to?

## The answer to the tap takes the line (2026-12-20)

The snooze confirmation queued behind whatever was speaking. Measured with the first play's two badges on the line: the
tap was taken at once - chip hidden, playback paused - and the sentence arrived at 9.25s, after "First watch" and "Night
owl" had each had their four seconds. The person asked a question and the app answered with something else for eight
seconds.

Round 9062 already settled the rule for this kind of note: a note that answers something the person just picked takes the
line at once, and what it displaces goes back in the queue rather than being lost. Twelve other confirmations in this app
already pass `now: true` - the clipboard note, "Stats copied", "Went back 15 seconds after the break", the month report.
The snooze confirmation was the one that did not, so the change is on that call rather than on the component's default.

A lead, not a defect, and left as it was: "The snoozed alarm is playing." ten minutes later still queues. Nothing has
measured that broken; it is a different moment from the tap, and a change made because it looks like its neighbour is how
a fix starts undoing another. If the ring note ever is measured late, the flag on that call is the first thing to try.

## The snooze sentence waits out two badges (2026-12-20)

10717 measures the snooze promise and it holds: the chip appears when the alarm rings, the tap pauses the player, and ten
minutes of page clock later the alarm rings again and the video is playing. What did not hold was the guard's own window.
The first play unlocks two badges - "First watch" at the play, "Night owl" after it - and the toast line is shared and
serialised, four seconds each, so measured here the snooze sentence came up at 9.25s against a ten-second budget. Any
third note put it past the window and the guard called a kept promise broken.

The tap was not eaten. The toast is `pointer-events: none` and sits at y 636 while the snooze chip is at y 12992, so no
overlay can take the tap; the guard clicks the element directly, which never goes through hit-testing at all. The question
was never the pointer - it was the queue.

Left open, not fixed here: a person who taps "Snooze 10 min" hears two badges for eight seconds before their own
confirmation. Round 9062's rule in the toast says a note that answers something the person just picked takes the line at
once, and this confirmation is that kind of note but does not pass the flag that would let it. That is a change to the
shared toast component, not to a timer, so it is another lane's call.

## How this lane's numbers land in the ledger (2026-12-20)

`rounds/NUMBERS.md` is not one counter. Each lane owns a block - this one is 107xx, while 128xx belongs to w14 and the
other lanes working tonight - and the table appends in landing order rather than in numeric order. So a 107xx row lands
below the 128xx rows that landed before it, and 10766 sits at the bottom of the file after 12870. It reads like a number
out of sequence in an audit and it is not one: the row is unique, it is this lane's next free number, and its position is
the time it landed.

## A snooze that woke while the app was closed said nothing (2026-12-20)

The lane note carried this as the next thing to measure: the Watch later row snooze, and its sentence "A snoozed video is
back in Watch later" at the moment a snooze expires. Measured both halves.

The open page is fine, and is now held by a guard: a row snoozed for eight seconds with the page open comes back at the
ten-second wake check and says so. The boot path was broken. A row whose snooze ran out while the app was closed does
come back - the wake-up check rides the first list repaint - but the sentence was raised 80ms into the boot, before the
app had built its own note region for the page, and the load replaced the region it was painted into. Instrumented: the
note was on the element at 280ms and gone before 500ms, and empty from then on. The person found the video back with no
explanation.

A delay alone did not fix it (a note raised at 1.5s into the boot vanished the same way). The note now waits for the page
to finish loading, then raises itself 80ms later; the row still comes back at the first repaint, so nothing but the
sentence waits.

The lesson for this seam: a note raised during the boot is not a note a person reads. Anything that fires from a repaint
has to ask whether the app is finished loading before it says anything.

## The countdown reads as a number first (2026-12-20)

A UI round rather than a defect round, so it is measured rather than asserted. The sleep card's countdown was one flat
run at one size - "Pauses in 0:59 (06:29 AM)" - with the number, the words and the clock time all at 14px/600. Measured
with a one-minute timer armed and the panel open: label 355x21, the whole run 165px, no spans.

After: the number and the clock time have their own spans. The number is 16.1px/700 with tabular figures and holds
32.22px across every tick; the clock time is 12.04px at 0.62 opacity; the whole run is 160.34px, a touch narrower than
before, and the label is 355x24.

The pill was tried first with the same treatment and failed round 3380: three lines at 320px, still three at 1.08em, so it
is not only the size - the spans change how the run breaks inside the pill's flex button. The pill keeps its flat mirror,
which is why 3380, 3533, 8713 and 9105 all still pass. If the pill is ever to carry this, it needs a width plan of its
own, not a smaller number.

Open, worth trying as its own round: tabular figures alone on the pill, nothing else. In most fonts a tabular 1 is wider
than a proportional one, so it may widen the run even at the same size - measure it at 320px before believing it fits.

## The last ten seconds look like the last ten seconds (2026-12-20)

A UI round on the timer's own pill. The pill warms at a minute - amber border, amber dot, a faster dot beat - and then
says the same thing for the next fifty seconds. Measured with the timer restored at thirty seconds and at six: the pill's
box 338x66 in both, nothing on it changing as the countdown crossed ten.

After: html carries vp-sleep-ten for the last ten seconds, and the pill beats a ring once a second - opacity 0 at the
ends of the beat and about 0.92 at the peak, measured on two samples 450ms apart.

The ring is a pseudo-element with a box-shadow, not a ring placed at a negative inset. The first version used
`inset:-3px` and round 8713 caught it at once: the pill's own content then measured 145 in a 142 box, because a
positioned element hanging outside the padding box counts as scrollable overflow. A shadow paints outward without
touching the box, and the pill measures 338x66 in both states.

Calm motion, low-fx and reduced-motion keep the ring still and show it steady at 0.85 instead of beating.

Worth knowing for the next timer that wants attention: the app already has three motion opt-outs (html.low-fx,
html.calm-motion, prefers-reduced-motion) and every new animation has to respect all three; a new one that does not is a
guard failure waiting for the person who uses them.

## A beat nobody can see in a still frame is half a signal (2026-12-20)

10771 gave the last ten seconds a beat, and the numbers said it worked: the ring's opacity ran 0 to 0.92 once a second.
Then the screenshots were read and it did not: the ring was amber inside a pill already amber from a minute out, and the
border band moved by about four units - (250.5, 233.4, 211.9) at thirty seconds against (250.6, 231.8, 207.9) at six.

The follow-up gives the last ten seconds a colour of their own: border rgba(255,106,0,.95), a 3px ring at the same
colour, the dot at #ff6a00 beating at 0.6s instead of 1.1s. The band now moves by about 42 units (top/bottom blue 211.9
to 170.2, edge blue 199.9 to 156.6), measured off the same two screenshots.

The beat stays. Motion is what a person watching sees; the colour is what a person glancing sees, and a timer's last ten
seconds has to work for both. The minute state keeps its amber deliberately - the change needs somewhere to move from,
and a rest state that moves to meet it leaves nothing to say.

The lesson: a measured change is not the same as a visible one. Read the pixels, not only the computed styles, because
opacity animating on a surface that is already lit passes every number and changes nothing.

## The timer's end was said in a closed panel (2026-12-20)

Three transitions either side of the last ten seconds, measured one at a time. Two were clean: +10 min inside the last
ten seconds works and clears both the ten state and the minute state (0:05 to 10:04, the ring gone, the note saying
"+10 min - Pauses in 10:04"), and a +10 that crosses from under a minute back into minutes clears the amber with it.

The third was not. With a video playing and the timer restored to end in eight seconds: at the fire the pill hides,
playback pauses, and the note region stays empty for the whole five seconds after it. The app's own sentence - "Sleep
timer finished - paused. Press Play to continue." - is written into the sleep card's label, and the card is a panel that
is closed while a person is watching. The one moment the timer exists for was the one moment the app said nothing on
screen.

The fix raises the same sentence as a note at once, and keeps round 9016's condition: with nothing playing at the end it
says "Sleep timer finished." rather than claiming a pause that never happened. The guard holds both halves.

The lesson: a sentence in a panel is not a sentence the person hears. When a timer ends, ask where the person is looking -
it is not the settings card.

## The other way a timer ends (2026-12-20)

10773 gave the clock timer's end a note. The sleep timer has a second ending - "Stop at end of video" - and it had the
same hole: measured with a file playing and the chip set, the video reaches its end, the card says "Stopped at the end of
the video (sleep timer)." and the note region stays empty. Two code paths set that sentence, the frame's ended handler and
the local player's; both now raise it as a note too.

The pattern to check when a timer gains an ending: a timer can end more than one way, and the sentence for each is
written where the code that knows is, not where the person is looking. Grep the sentence, not the feature - the same
words appearing twice in the bundle is the tell that two paths need the same treatment.

Landing a bundle round when the desk is busy: VP_CALL_BUDGET has to cover the round's work AND a wait for the lock.
100 was never enough - the finish refuses before it runs anything with "a round of this shape has a floor of about 238 s",
and 240 was still short because it covers the work but not a 30 s lock wait. 330 stopped the refusal. A refusal that
happens before anything runs costs nothing; the same shortfall discovered after the commit is how a landing gets cut.

For the fleet: the embedded player IS drivable. tests/fake-player-iframe.cjs serves a fake on the player's own origin,
and `fake.playerFrame(p).evaluate(() => window.__fakeFinish())` posts playerState 0 and onStateChange 0 the way a real
player ends. Any lane that has written "the frame path is not reachable in the harness" now has a way in - this round's
guard walks both the local and the frame ending with it.

Open, found while guarding both paths and not fixed here: after the FRAME's end the chip is still aria-pressed="true" and
the card still reads "Stops at the end of this video." - the app says the timer is still armed after it has just fired.
The local path clears both (the chip goes off and the card says "Stopped..."). The two endings disagree about the state
they leave behind, and the frame's one claims an armed timer that has already gone off.

## The snooze was offered only when something played (2026-12-20)

The alarm's snooze chip promises ten minutes more after a ring, and it was reachable only at the very end of the ring
path - past the branch that starts the music. When the alarm had nothing to play, that branch says "Nothing to play -
load a video or fill the queue first." and returns, so a ring that woke a person with a bell and nothing else offered no
snooze at all. Measured on the tip with the page clock pinned at 06:30:20 and no source: rung 1, the day marked, chip
hidden, no show timer created; the same page with one playlist seeded shows the chip and rings again ten minutes later.
The chip is offered at the ring now, before the play branch, so every ring offers it.

The lesson is the shape of the path, not the chip: a promise made by a ring belongs where the ring happens, not after
the work the ring goes on to do. Anything else added to the play branch would have hidden the chip again.

## A queued ring has to ask the switch again (2026-12-20)

The snooze queues a ring ten minutes out and never asked again whether the alarm was still on. The daily alarm's own
switch sits in the same row and can be tapped a second after the snooze: it says "Daily alarm off." and the queued ring
rang anyway, ten minutes later, and started playing. Measured on the tip with the page clock pinned at 06:30:20 and one
playlist seeded: rung 1, the chip offered, the tap says its sentence, the switch turns the alarm off, and the ring fires
again with the video playing. The ring asks the switch first now, and says why the ring it promised did not come.

The rule for this seam: a timer that fires later than the switch that owns it must read the switch when it fires, not
when it was set. The same question belongs to every queued ring, break and countdown that outlives the control it came
from.

## The eye rest's Off did not take the rest back (2026-12-20)

The eye-rest card's Off chip is the person saying "no rests". It said "Eye rest is off." and reset the counter, and said
nothing to a rest already running: the overlay stayed up for the rest of its twenty seconds, the video stayed paused for
it, and at zero the app said "Eyes rested - carrying on." Measured on the tip with Eye rest at 20 minutes and a video
playing: twenty minutes of the app's own tick opens the rest and pauses playback, the Off tap stores 0 and says its
sentence, and the overlay is still open with the video still paused. The switch takes its own rest back now, and gives
playback back with it.

This is the same shape as the snooze that rang after its alarm was switched off, one control over: a rest that is running
belongs to the switch that started it, and that switch can be turned off while the rest is still counting. When a
setting owns a timer, read the setting's own handler before closing the round.

## A silenced alarm leaves a record (2026-12-20)

Round 10745 gave the quiet-hours alarm a sentence, and it is a toast: said once, at the alarm's own minute. Quiet hours are
the hours a person is asleep, so the one person who needed to know was the one who could not see it - and the card kept
saying its static hint, which cannot tell "quiet hours took it" from "the alarm is broken". Measured on the tip with the
alarm on 06:30 and quiet hours 06:00-07:00, page clock pinned at 06:30:20: no ring, the toast says quiet hours, and
#alarmLab290 still says only "Plays your video every day at the same time...". The day is marked in the store now
(prefs.alarm290.note) and the card carries "Quiet hours kept the 6:30 AM alarm silent today." until the alarm next rings,
across a reload.

The shape is the inverse of tonight's other finds. Those were the app saying something it had not checked; this was the app
doing something and saying nothing anyone could find. When a timer is suppressed on purpose, the word has to survive the
moment it was said - a toast at 6:30 is a message left on a table in a dark room.

## While you were away (2026-12-20)

The seam's timers keep their promises at hours nobody is watching, and the only trace was a toast at the minute it
happened - a message left in a dark room. This is the first function of the night rather than a fix: the sleep timer's end,
the alarm ringing and an alarm quiet hours silenced each write what they did, with the time they did it, to one small
store; the next open shows them on one card, in time order, and says nothing at all when there is nothing to say.

It is a named dialog whose one control takes focus as it opens, so a screen reader announces it and a keyboard user is on
the dismiss rather than at the end of the document - except when the person is already typing in a field, where the card
leaves the caret alone and waits to be reached with Tab - and Escape takes the card down from wherever focus is, so a
keyboard user never has to tab to it at all. It is stamped as seen when it is shown, so a second open does not repeat the
same three lines - new events bring it back once.

Every sentence the card can say has a Hindi and a Gujarati row in the app's translation table: T() falls back to English
when a row is missing, so a card that only reads in English never throws and never gets noticed.
 This round's own guard
could not see that - it reads English - and the prepush coverage check is what refused the tree on four missing rows. The
rows themselves are mine: the check asks only that a row exists, so the wording has not been read by anyone who speaks
Hindi or Gujarati. The first attempt inserted them at the first "TR_MSG[" in the file, which sits inside T() and split the
line; the bundle stopped parsing, and the guard's report of that is a 60-second timeout waiting for the page to boot, which
names nothing. The static check named it.

Three rules it is built to: every line is a record of a write the app made, with that write's own time; nothing happened
means no card, not an empty one; and it can never claim more than the app knows - a night with the app closed writes
nothing, so a card can never imply the timers were being watched. The record rides the same store the alarm card's own note
uses (13067), so the seam's two answers agree: the card for the night, the alarm card for the morning.

## The timer's line waits for the fact it reports (2026-12-21)

Round 13087 repairs 13072, landed 45 minutes earlier. That round put the night's timer events on one card and wrote two
of them before the condition that decides whether they happened, so the card could say a thing had happened when it had
not. "The sleep timer paused the video at 3:36 AM." was written at the top of the timer's end branch, before the app
worked out whether the timer had stopped anything - it has known that since round 8809, where sleepStoppedPlay8477
decides whether "Keep watching" is offered. And "Quiet hours kept the 6:30 AM alarm silent." was written in front of the
quiet-hours test rather than inside it, so an alarm that rang with quiet hours off recorded both that it was silenced and
that it rang: that was the ordinary case, most alarms ring with quiet hours off, and the card lied on nearly every ring
until this landed. The sleep write now sits behind the flag and a timer that stopped nothing says "The sleep timer ended
at 3:36 AM; nothing was playing."; the quiet write sits inside the branch that silences. Both sentences are in Hindi and
Gujarati in the same round, and the guard asserts the sentences a person reads rather than the event keys - including the
pair, that one ring never reads as both kept silent and rang.

## The sleep sentence follows what was playing (2026-12-21)

Round 13093 repairs 10714's guard, not the app. That guard armed the sleep timer nine seconds out and then waited a fixed
8 s before reading the sentence, so which sentence it met depended on which side of the gap between two videos the fire
landed on - the gap where video one has ended and the countdown has not started video two yet. On an idle box it passes
twice in a row; at 4 runnable on this 1-CPU box it goes red, and the red it produces says the app is wrong about a video
it was still playing. A guard whose answer changes with the load on the box is not evidence either way.

The repair takes the clock out of the verdict: arm the timer with the whole run in front of it, wait for the second video
to actually be playing - the frame holds it and the app says it is playing - then make the timer due by shifting the
clock, which only the timer's own arithmetic reads. The sentence is asserted against what the app was playing at that
moment, measured by the guard itself, and the order claim 10714 made is kept: the countdown goes first, and the sleep
timer stops the video the countdown started.

The old guard's verdict moved with the clock rather than with the app, and it did so on an idle box too: the same command
run three times on 16dc2322 passed at 26.5 s, failed at the last assertion on an idle box - the fire landed before the
second video was playing, nothing was playing, and the app's other sentence was true - and failed at the first assertion
under three CPU burners. The repair was measured the same way: PASS on an idle box in 20.6 s, PASS at 5 runnable in 44 s,
and red when the app is mutated to say "finished" while the flag says a video is playing.

## The heading claims what the record can prove (2026-12-21)

Round 13106 repairs 13072 again, and it is the heading rather than a line. The card was titled "While you were away", and
the app cannot know that: it records an event whenever it happens and shows it on the next open, so a person who set the
sleep timer, watched it fire and reopened the app met a card telling them about a minute they were sitting there watching.
13072's own guard proved the case - it asserted that title on a page that was visible the whole time.

What the app does know is whether the tab was hidden at the moment of the write, so that is recorded with the event and not
read at render: the render's visibility says nothing about when the line was written. The heading says "While you were
away" only when every line the card shows was written hidden; one visible line makes the whole card claim nothing, and it
reads "The timers did this" with the same lines and the same times. A browser that reports hidden late, or a write that
lands after a visibility change, is recorded as it reported itself - the heading then claims less, never more.

## A line from another day keeps its day (2026-12-21)

Round 13111 repairs 13072's card again. Its times carried no date, so on a Monday an event from Saturday and one from an hour
ago read alike: "The sleep timer paused the video at 8:24 AM." beside "The alarm rang at 7:24 AM." Both read as this
morning, and the app knew the difference - it wrote the timestamp. A line whose event is not from today now carries the day
in brackets, "8:24 AM (Sat)", and today's lines are unchanged. The brackets are deliberate, and the weekday comes from toLocaleDateString in the app's own language: a day in brackets
reads the same in English, Hindi and Gujarati, so the three sentences the card can say need no new translation rows for it.
"Today" is decided once per card, against the clock the card was rendered with rather than a fresh read per line, so every
line on one card agrees about what today is - an event at 23:59 shown at 00:01 carries its day rather than sliding out of
both days.

The next candidate in this family, not built and not folded in: the store keeps six events and the card shows those six, so
a night with nine writes shows six lines and says nothing about the three it dropped.

## The last static test that read the page directly (2026-12-21)

Round 13118 repairs tests/round13105-undo-second-store-goes-through-the-verdict-helper.test.cjs, which read index.html
directly to find the bundle names - the one thing round 9351 exists to prevent, because a static test that reads the raw
page measures a page with no script in it the moment the extraction lands, and nothing would say so. It was the last
offender on main, so 9351 was red: not because 9351 was wrong, but because a file it watches was.

The test now takes the names from page-source's namedScripts(), the list the helper exists to provide, and reads the
bundles from that. 9351 is untouched; this round's own test runs 9351 unchanged and asserts it passes, which is the proof
that the offender was the file and not the rule.

## The playhead is the fake's clock (2026-12-21)

Round 13119 repairs 10700 and 10702, which both set the playhead by writing window.__t inside the fake player's frame. Since
13074 the fake keeps one clock in state.time and mirrors it into __t on every tick, so the write was overwritten within
250 ms, the app's curTime stayed near zero, and the app's own gate - curTime > rwPause + 2 - never passed. Neither guard
could see a rewind, and neither was measuring the rewind rule: the rewind never fired. The fake now has one way to set its
clock, setTime(page, t), which writes state.time, and both guards use it.

Two counts worth keeping. Exactly two guards wrote the playhead through __t, so this was not a sweep. And on this tip 83
browser guards post their own infoDelivery carrying currentTime rather than using the fake's clock, of which exactly two
ever mention a seek target - round12560 (the continue card) and round12729 (the rewind pin) - and both are green. So none of
the other 81 would change behaviour by moving to setTime: they post a time to put the app in a state for a UI claim, not to
measure the playhead. That is what stops this round reading as the first of eighty-three: setTime becomes the supported way
to move the playhead, and a guard that posts a time is doing something different on purpose.

The method, so it can be run again after the round: count the test files that post an infoDelivery, then intersect that set
with the files that mention seekTo. On b36a626d that is 83 and 2.

## The rewind guard measures the promise, not the box (2026-12-21)

Round 13135 repairs 10702, which went red on main at 11f055a6 with "the rewind keeps the line long enough to read before the
badge takes it back (1812 ms)" against a 2000 ms floor. It was not a regression: the same tree, back to back, gave 13119 a
fail at 1464 ms and then a pass, 10702 alone on a quiet box measured 2284, 2029, 2141 and 2201 ms, and with three CPU
burners the same guard failed at a different assertion because its recorder never saw the rewind line at all.

The recorder was the cause: it sampled #vpToast every 40 ms on the page's faked clock, so the number it produced was when the
sampler landed on a changed line, not how long the app held one, and on a loaded box it could miss a line outright. It now
records on the toast's own DOM change, so a line cannot be missed.

The promise is now asserted as a shape as well as a number: the rewind sentence is the line on screen when the badge sentence
arrives, with no other line between them, and the badge arrives after it. The clock floor stays, at 1200 ms instead of 2000:
the app produces 2029-2284 ms, so the floor has about 800 ms of headroom against the +-300 ms spread, and a badge that cuts
the line short still fails. The floor alone would have passed a badge arriving 2000 ms later; the shape alone would have
passed one arriving 200 ms later. Neither is the promise on its own.

One case the shape cannot cover, written down so nobody later reads it as an untested hole: two toasts raised in the same tick.
The recorder watches the toast's own DOM change, so if the app replaced one line with another inside a single microtask it sees
only the text that survived - measured by mutating the app to raise the badge sentence immediately before the rewind sentence,
which the guard then passed, because the badge never rendered a frame. That is correct rather than lenient: a line nobody could
see is not a line taken from someone. A badge that holds the line for even one frame fails, which is the mutation that reddens
at "the rewind sentence is read".

## The card says what it dropped (2026-12-21)

Round 13128 repairs 13072's card once more, and this time it is what the card leaves out. The store keeps the newest six
events, so a night with nine writes showed six lines and said nothing about the three it dropped: a person reading "The
timers did this" with six lines would believe that was the night. The store now counts what it drops, and the card puts one
line at the top of the list - "3 earlier timer events are not shown." - when the count is above zero. The count is cleared
when the card renders, so a second open does not repeat it, and a night with six or fewer events says nothing about earlier
ones because there were none.

What a person saw, before and after: a night with nine sleep-timer writes showed six lines and nothing to say the other
three existed. Now the card says "Older timer events are not shown: 3." above the six it shows.

One instrument note, because it is the kind of thing that gets trusted to the wrong one: this guard proves the sentence, not
the translations. T() falls back to English silently, so a missing Hindi or Gujarati row looks from inside the app exactly
like a translated one. ci-static's row count is what proves those two rows, which is why they went in this round.

One thing for the next lane that renames a bundle: this round deletes the old one, and a patch module that declares the old
path "absent" is not a deletion - the file stays on main as an orphan and check-bundles fails for every lane. The path travels
in --files and in --delete, and that is the only thing that removes it. Round 13143's rename learned this the hard way tonight;
13153 was the consolidation round.

That is the last of this family in the card: it now claims only what it can prove about the heading, the day, the pause and
the quiet hours, and it names what it cannot show.

## The snoozed alarm, and the switch that was asked the wrong question (2026-12-22)

A snooze taken on a ringing alarm promised a ring ten minutes later and never rang: the app said "The alarm is off - the
snoozed ring did not come." The timer fired on time. The check inside it was the fault - round 10776's, and 10776 was right
about the case it was written for: an alarm switched off a minute after being snoozed must not ring ten minutes later and
start playing.

What it asked was `prefs.alarm290.on` at the moment the ring was due, which is a different fact from "the switch was on when
I promised you this ring". `alarm290` defaults to `{ on: false }`, and the ring can be forced through the app's own hook
without ever switching the alarm on, so a snooze taken there met a sentence about a switch the person never touched. Both
sentences are in the bundle and the guard saw the wrong one.

The fix is two lines: the tap records the switch as it was (`snoozeArmed311`), and the ring is suppressed only when that was
true and the switch is off now. Quiet hours still refuses the ring with its own sentence, untouched.

Proved with both guards, neither of them changed: `round10717-the-snoozed-alarm-rings-ten-minutes-later` is red on the tip
and green with the fix, and `round10776-a-snooze-rings-after-the-alarm-is-off` still passes, so the case 10776 exists for is
still covered. `round10751-the-snoozed-alarm-says-quiet-hours-swallowed-it` also passes with the fix - both alarm reds were
this one defect.

The general shape, worth carrying: when a check refuses an action, ask whether it is testing the state the promise was made
in or the state it is being kept in. Those differ whenever the state can change in between, and the sentence the person
reads is written by whichever one the code happened to pick.

One class this round paid for: a prep's anchors are checked against the tree it just reset, not against what the last round
wrote. This prep looked for its index row with a label left over from the previous round's prep -
`[coverage.md](lane-notes/timers.md)` - so the lookup missed every time, took its "the row is missing, insert one" branch,
and appended a duplicate row on every run. Two runs gave two different patch modules and two different index totals, which is
the one thing the gate's tree hash will not accept. A prep is idempotent when a second run over its own output changes
nothing, and that is worth checking by running it twice rather than assuming it because the prep reads the file it edits.

## The storage key that read like a secret (2026-12-22)

gitleaks' `generic-api-key` rule fired on `index.html`'s break-timer line, `var BRK_KEY301 = "<14-character storage key name>";`. Nothing had
leaked: the rule matches the shape of a name being assigned a string, and `BRK_KEY301` reads like an API key. The fix renames
the identifier to `BRK_STORE301`, which says what it is, and leaves the stored value byte-identical - the string is the name
every person's break timer is filed under, so changing it would drop every running break on the next reload.

The alternative was an allowlist entry for that path, and it was refused: an entry silences the rule there for good, and the
next real finding on that line with it. A rename costs one commit and keeps the scanner sharp.

Proved by re-running `round10757-the-break-keeps-its-clock-across-a-reload`: green before the rename and green after it, with
the stored string unchanged, so this is a name and not a migration. Nothing else in the app reads the identifier: it appears
six times, all in `index.html`, and no app bundle carries it.

## The sentence that named a pause it had not confirmed (2026-12-22)

The sleep timer's line says either "Sleep timer finished - paused. Press Play to continue." or "Sleep timer finished.", and
the fact behind it was `playing` - written only by the player's `onStateChange`. The up-next countdown can start the next
video and the timer can fire before that start is reported, so the timer read "nothing was playing" and said the plain
sentence over a video it had just paused. On a fast box the same flag is already true, which is why the guard that caught
this read as flaky rather than wrong.

A third flag was refused. Two flags already lag - `playing` and the `vp-playing` class it toggles - and a third would be a
third guess at the same fact. The app cannot ask the YouTube frame for its state synchronously, so the timer asks by sending
the pause it sends anyway and reads the answer: the player reports state 2 only if it was playing. The listener is armed
before the pause goes out, because the answer can beat the sentence.

The fallback is the safe sentence. If no answer arrives in two seconds the line does not claim a pause, because a sentence
that claims more than it knows is the bug this round exists for.

`round13217-the-sleep-sentence-waits-for-the-player` holds the state message back on purpose, so the red is about the
sentence every time rather than about a race, and `round10714-the-countdown-and-the-sleep-timer-in-order` - red at the tip
before this round - passes with it.

Round 13307 masks the value in this note. The sentence above quoted the assignment verbatim, and gitleaks' generic-api-key rule reads a name like `BRK_KEY301` being assigned a string as a key - so the scan stayed red on the
note that recorded its own earlier red. The value is unchanged in the app: it is still the name every running break is
filed under, and `BRK_STORE301` still reads it byte for byte.

## Round 14119 (w12) - a due reminder rings once, in one tab, and not again after a reload

The reminder card keeps up to five reminders in `vp-remind517.v1` and rings when one comes due. Measured on the base bundle
with the app's own store, reading the due alert off the tab title (round 519 leads it with an alarm marker; the setup card is
always on the page and is not a signal):

- one reminder seeded five seconds out fired 548 ms after the page was ready, the store still held it, and a plain reload rang
  it AGAIN 970 ms after ready;
- with two tabs open it rang in both, 4 ms and 10 ms apart.

The cause is `firedSess517`: a map in the tab's memory, lost on reload and never shared, while the cleaner keeps a reminder for
seven days - so a reminder that came due rang on every load for a week, and twice for anyone with two tabs open.

The marker is now written to `vp-remind-fired517.v1` the moment the card is shown. It is a claim rather than a note: the tab
writes it, reads it back, and only the last writer shows the card, so two tabs racing settle on one. Entries older than eight
days are dropped on each write, one day past the cleaner's own window.

What deliberately did not change: a reminder whose time passed while the tab was closed. Nothing is in the map for it, so it
rings once on the next open - "already past" is not "already fired". The guard pins that state beside the two the round fixes,
because a fix for the repeat could easily be written as "do not ring anything that was already due" and take the honest case
with it.

Guard: `tests/round14119-a-due-reminder-rings-once.browser.cjs` drives four states in four contexts - rings once, does not ring
after a reload, rings in exactly one of two tabs, and a reminder missed while the tab was closed still rings once and not twice.

## Round 14148 (w12) - a held sleep timer says it is held

"Count down only while playing" is the switch someone turns on so a phone call does not eat their timer. With it on and
nothing playing, the countdown holds, which is the point. What the screen said while it held did not match: measured on the
base with a video actually playing, the card read "Pauses in 4:59" when armed, and after a pause it still read
"Pauses in 4:58" eleven seconds later, with `vp-sleep-end.v1` pushed forward on every tick. A number that is not moving,
under the words "Pauses in", promises a pause the timer is not counting toward, and a glance cannot tell "waiting for
playback" from "stuck".

The held line now reads "Held at 4:58", in Hindi and Gujarati in the same row of the translation table. The number keeps its
own span and the line keeps its width, because the pill mirrors this label as flat text and round 3380 is the guard that says
whether the pill still fits. The clock time stays dropped while held (round 13650), because the end moves the moment
playback resumes.

Three states, and the round changes exactly one of them:

- held (the switch on, nothing playing): "Held at 4:58", not moving;
- running (something playing): "Pauses in 4:58 (11:45 PM)", counting;
- the default timer, which counts down through a pause on purpose: still "Pauses in", still counting, untouched.

Guard: `tests/round14148-a-held-timer-says-it-is-held.browser.cjs` drives all three with the app's own player, and
`tests/round14148-a-held-timer-says-it-is-held.test.cjs` holds the words in all three languages and the dropped clock.

## Round 14169 (w12) - the gesture pad says where brightness is

"Brightness swipe" is a switch in the Gesture pad card: with it on, a swipe up or down on the left third of the pad changes
the picture brightness and the rest of the pad still changes volume. Measured on the base with the switch ON, driving the pad
with real pointer events and a linked video playing:

- a swipe on the left third took the picture from 100% to 115%, flash `☀️ 115%`, line "Brightness 115%.";
- the pad's own line still read "Swipe up or down: volume";
- its aria-label still said "Swipe up or down to change the volume".

So a third of the pad did the opposite of what the visible line and the screen reader both said. The switch's own hint in the
card explained it; the pad, which is the thing the hand is on, did not.

The line now reads "Swipe up or down: volume (left third: brightness)" while the switch is on, and the label adds the card's own
brightness sentence (reused, not retyped, so the two cannot drift). The switch repaints both as it flips, because a sentence
that only corrects itself after a reload is wrong for as long as the person is looking at it. With the switch off, both keep
exactly the words they had.

What was measured and left alone, because it was already true: the pad's -10s/+10s labels follow the Double-tap skip setting,
its "swipe left or right: {n}s" line follows the horizontal swipe distance (set 60, the line said 60s and the pad jumped 60),
the hold hint and the label follow the rush-speed setting, and the volume and brightness feedback matched the stored value and
the command the player received.

Guards: `tests/round14169-the-pad-says-where-brightness-is.browser.cjs` drives the three states (off, on, and flipped in
place) and checks that the left third really changes brightness while the rest really changes volume; the node guard holds the
three languages, the reuse of the card's row, and the repaint on the switch.

## Round 14198 (w12) - the card says the pad is for a linked video

The gesture pad drives a linked video only: with one of the person's own files loaded, a tap on the pad answers "The pad works
with a linked video. Your own file uses the player's own controls." Measured on the base with one of the tree's own clips
loaded, that is exactly what it says, and it is the first time the person hears it. The card said nothing about it, while its
own promises ("Double-tap -10s", "swipe up or down: volume", "swipe left or right: 30s") read as unconditional.

The card now carries that same sentence as a hint, built from the same string the refusal uses, asked for through `T()`, so
the card and the pad cannot drift apart in a later edit and the line exists in Hindi and Gujarati in the same row of the
translation table. The hint is added by the pad's own module rather than in the page's markup, which keeps this a bundle
round, and it repaints when the language changes.

The rest of the pad's promises were measured in the round before this one and were true: the double-tap step, the horizontal
swipe distance and the rush speed all follow their settings, and the volume and brightness feedback matched the value stored
and the command the player received.

Guard: `tests/round14198-the-card-says-the-pad-is-for-a-linked-video.browser.cjs` loads a local file, taps the pad, and
asserts the refusal and the card's line are the same words; then loads a linked video and asserts the pad acts instead of
refusing; and checks the line is the Hindi sentence after a language switch. The node guard holds the single shared sentence
and its two translations.

## Round 14220 (w12) - the note's bar runs, and a late Alt+Z answers

Two promises on the same note, both measured false on the base.

The thin bar along the note's bottom edge is meant to run for exactly as long as the note lives (round 173), so a glance says
how long an Undo still has. Sampled every 500 ms for 16 s after a queue removal: the note never carried `vp-drain` and its
`::before` stayed at `scaleX(0)` - the bar never appeared - while `--tms` correctly said `10000ms`. The class was only ever
added on the queue's own repaint path, never where a note is painted, so every note painted straight to the line (every Undo
note among them) had no bar at all. It now starts in the same block that sets the note's own `--tms`, which is the rule round
9385 wrote for the queue path.

The note also advertises `Undo (Alt+Z)`, and once the note had gone the key did nothing at all: the handler returned unless a
note was showing, so a person one second late got silence. An offer that has gone now answers once, within a minute of being
made - "Too late to undo - that offer has gone." in Hindi and Gujarati in the same row - and a press with no offer behind it
still does nothing, so the key does not become a running commentary.

What was measured and left alone: with the note up, Alt+Z still clicks the live Undo and the row comes back.

Guard: `tests/round14220-the-notes-bar-runs-and-a-late-undo-says-so.browser.cjs` drives the bar (present, running for the
note's own time, visibly drained two seconds in), the late press (says so, restores nothing) and the live press (still undoes,
no late sentence). The node guard holds the paint block, the three languages, and the once-only rule.

## Round 14265 (w12) - a second undo note no longer eats the first

Measured on the base: remove a favourite, then a Watch later row 250 ms later. The second note replaces the first, exactly one
Undo chip exists, and it restores only the Watch later row - the favourite is gone for good, under a note that had promised
"Removed from favourites - Undo (Alt+Z)". The note queue already holds a note that carries a live Undo until the line is free,
so the machinery for a second chance was there; what was missing was putting the displaced offer back on it.

A chip now carries its own offer (its message, its undo function and its done message), and a displaced offer goes back on the
queue as a keep note with the same function. After the newer note's time the earlier note returns with its own Undo, so both
removals stay undoable, in the order they were made. The queue's cap of three still bounds the stack, and a note the cap drops
is already counted and reported by round 9808.

Two things this does not change: exactly one Undo is on the line at a time, and the newest action always owns it first. An
offer that has been spent (its Undo pressed, or the note it belonged to replaced twice) is not queued again.

Guard: `tests/round14265-a-second-undo-note-keeps-the-first.browser.cjs` removes a favourite and a Watch later row a quarter of
a second apart, undoes the newer one, waits for the earlier note to come back with its own Undo, undoes that, and checks both
rows are home. The node guard holds the offer on the chip, the queue push with the same function, and the cap.

## Round 14298 (w12) - a row another tab saved right after a list was emptied stays saved

Two real tabs on one library, measured on the base: remove the last favourite in tab A, so the list is empty, then press Save
on the same video in tab B's history. B writes the row and says "Added to favourites: Gamma"; tab A's storage listener takes
the arriving row for one its clear removed and writes the store back without it. The row is gone in both tabs under a note
that promised it was saved - the note is honest about the press and wrong about the result.

The cause is that a list a single removal emptied is a clear to the library (round 14221), and the ten-second reassert that
keeps a clear stuck could not tell the clear's row coming back from a deliberate re-add. It can: the clear is written into the
store as `cleared7472`, and every later save carries that mark forward, so a copy whose mark is this clear or newer was
written by a tab that knew the list was empty. The listener now drops a cleared row only out of a copy that never saw the
clear. A copy that carries the mark and holds the row again is a re-add and is kept, and the store is still told what the
clear said.

Measured after: the row B saved is in the store, painted in both tabs, still there four seconds later (inside the old window),
and still there after tab A reloads.

Guard: `tests/round14298-a-save-after-an-empty-list-survives.browser.cjs` drives the two tabs, the removal that empties the
list, the save in the other tab, the four-second wait and the reload; red on the base with "the row tab B just saved is in the
library, not wiped by tab A". The node guard holds the order of the check (before the drop) and that a copy from a tab that
never saw the clear is still filtered.

## Round 14305 (w12) - the guard for the other half of the reassert

Round 14298 taught the ten-second reassert to keep a row another tab saved on purpose, which left the other half of that
block load-bearing and untested: a copy written by a tab that never saw the clear must still lose the cleared rows. This
round adds the guard for it, and changes no app code.

`tests/round14305-a-stale-copy-cannot-restore-a-cleared-list.browser.cjs` opens two tabs, removes the last favourite in the
first (so the list is empty and the clear is written into the store), then has the second tab write the library's own bytes
back with the row in them and no clear mark - exactly what a tab that has been sitting open since before the clear writes.
The first tab's listener drops those rows, the store ends empty, and the cleared row is not painted.

Measured both ways: green on main, and red on a tree whose reassert was disabled on purpose ("the first tab drops the rows a
copy that never saw the clear carried: [\"ccccccccccc\"]"). A guard that cannot be made to fail is not a guard.

## Round 14331 (w12) - the playlist delete-undo keeps another tab's playlist

The playlists area had no guard from this lane, and its delete offers an Undo that puts the row back into the list. Measured
with two real tabs on one playlist store: delete a playlist in the first tab, save a new playlist in the second while the
undo is still on the line, then press Undo in the first. The deleted playlist comes back and the second tab's playlist is
still there, in the store both tabs read and in the rows both tabs paint.

Measured while proving the guard: a tree whose undo writes the captured row back over the list (`playlists = [gone]`) still
passes it, because the second tab's copy is repaired back into the store by the listener. The guard therefore pins the
outcome a person sees, not that one class of write, and that is the honest description of what it protects.

Proved able to fail: with the undo's restore removed, it goes red on "the deleted playlist is back". A guard that cannot be
made to fail is not a guard.

Guard: `tests/round14331-a-playlist-undo-keeps-another-tabs-playlist.browser.cjs` (about 32 s - two boots and a reload).

## Round 14359 (w12) - a playlist saved in one tab shows up in the other

The playlists store is written whole on every save, so two tabs on it are the shape where one tab's write can quietly drop
the other's playlist. Measured with two real tabs on one store: tab A saves the queue as "MixA" and tab B paints its row
without a reload; tab B then saves its own "MixB" and both tabs hold both, before and after a reload of the tab that saved
first. Nothing in this lane had a guard on the playlists store until 14331, and that one covers the delete-undo.

Proved able to fail: with the playlists storage listener ignoring its key (`if (e.key !== PL_KEY) return;` disabled), the
guard goes red on "the other tab paints the row for the playlist this one saved" with 0 rows. Worth knowing why the store
check alone would not have caught it: the store is shared, so a tab that never hears the change still reads it, and the row
on screen is what separates the two.

Guard: `tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs` (about 39 s - two boots and a reload).

## Round 14364 (w12) - an import in one tab keeps the save the other tab makes

The backup import merges a file into the library the store holds, and a second tab can write to that store while the merge
is running. Measured with two real tabs: tab A imports a 500-row backup while tab B saves a video to favourites in the same
instant. B's save is in the store in both tabs, the import's rows are there too (up to the queue's own 50-row cap), no id
appears twice, and both tabs still agree after a reload of the tab that imported.

Proved able to fail: with the import's change handler returning early, the guard goes red on "the import put rows in the
queue" with 2. Two other edits were tried and did not make it fail, which is the more useful finding: an import that wipes
the favourites list before merging, and one that swallows the other tab's row, are both repaired back by the second tab's
own copy. So the guard pins the outcome a person sees and catches an import that stops merging - it is not a trap for every
way a write could go wrong underneath.

Guard: `tests/round14364-an-import-keeps-the-other-tabs-save.browser.cjs` (about 45 s - two boots, the import and a reload).

## Round 14379 (w12) - an import says what it took, and both tabs paint what landed

The import merges a file into the library the store holds, and the queue keeps its own cap of 50 rows. Measured with a
500-row backup imported into a 2-row queue: the import's own line reads "Imported 48 queued, 0 favourites and 0 playlists.
Not added because the queue is full at 50: 452." - the rows that landed and the rows the cap refused, in one sentence. Both
tabs paint the 50 rows without a reload, and the tab that imported still paints them after one.

Nothing was broken here. Round 14364 pins the store both tabs read; this one pins the sentence a person reads and the rows a
person sees, which is the half that guard could not cover.

Proved able to fail: with the queue-cap sentence silenced (`if (capN && 0)`), it goes red on "and names the rows the cap
refused instead of dropping them in silence" with the line reading only "Imported 48 queued, 0 favourites and 0 playlists."
That is the exact shape of the defect the sentence exists to prevent.

Guard: `tests/round14379-an-import-says-what-it-took.browser.cjs` (about 45 s - two boots, the import and a reload).

## Round 14381 (w12) - a clear in one tab and an import in the other both stand

The clear is a decision about the shared list and the import is a write of its own rows, and both land in the same store in
the same instant. Measured with two real tabs: tab A clears a 2-row queue while tab B imports a 20-row backup. The queue
ends up holding the 20 imported rows in both tabs, A says "Queue cleared - Undo", B says "Imported 20 queued", and when the
person presses that Undo the two cleared rows come back in front of the imported ones - 22 rows, in both tabs, and still
there after a reload.

Nothing was broken. This is the pin, because the same shape has gone wrong elsewhere in the seam: a snapshot write that
replaced the list instead of merging into it.

Proved able to fail: with the clear's own undo made to restore nothing, the guard goes red on "the cleared rows come back
first". A snapshot write at that site did not make it fail - the other tab repairs the list back - which is why the guard
pins the outcome a person sees rather than the write.

Guard: `tests/round14381-a-clear-and-an-import-both-stand.browser.cjs` (about 35 s - two boots, the clear, the import and a reload).

## Round 14405 (w12) - both tabs show the winning rename

Two tabs opened the same history row and submitted different names together. Both completed the storage write and both received
native storage events, but the losing tab still showed its own name under "Renamed." until reload. The generic listener skipped
custom names once this tab had touched the map, and did not explicitly repaint the rows for a name change.

Video names now follow the current stored map even in a tab that edited it. The listener reads storage rather than an event that
may be queued behind a newer write, then repaints the library and any playing title that changed. The rename handler waits briefly
before acknowledging its own write and checks the actual stored name. If another tab won, it says the name changed in another tab,
with Hindi and Gujarati translations. A refused save keeps its existing storage warning.

The browser guard opens both dialogs before either Save handler runs. It checks both writes and both native events, both rendered
rows against the stored winner before reload, the winner and loser notices, and the rendered name after reload. Red on the base:
NameB was in storage but tab A showed NameA and both said "Renamed." Green after: both showed NameB, and only tab B said
"Renamed."

## Round 14511 (w12): the note fix moves to w11, and what the landing path cost

Round 14453 - a focused note box must not write an older note over another tab's save - was prepared and proven on w12: the gate passed 16 OK lines, all 11 guards naming the touched files passed, and the two-tab browser guard was red on the clean base and green with the fix. It did not land here. That round needs about 130 s of work inside a 120 s call (gate, guard sample, round test, then commit, pull request and merge) and the landing lock stayed busy for minutes at a time, so main moved the round to w11. w12 released its claim and the version ref that named it; the prepared tree, the prep and the guard went with the round to its new owner.

## Round 14453 (w12): leaving an untouched note cannot undo a save in another tab

Measured on main with two real tabs. Tab A focused the video’s note without editing. Tab B replaced the note and saved it.
The native storage event reached A, but A kept the old text because the field was focused. Leaving that field then wrote the
old text back and said "Note saved", even though nobody typed in A.

The box now remembers the text it last painted or saved, and focus or blur alone cannot turn that text into an edit. The
storage listener shows the latest saved text in a clean box even with focus. An actual draft stays in the box and keeps the
existing retry on a refused save. A successful save and an explicit revert update what the box considers unchanged.

The two-tab browser guard was red on the base when A’s unedited blur restored the old note. It proves B’s edit survives A’s
focus, blur and reload, then confirms a real edit in A still reaches both tabs.

## Round 14531 (w12): the queue-place fix moves to w11

Round 14531 was measured and proven on w12: with two real tabs on one queue, a favourite in one tab flipped the shared queue
place from the other tab's row to its own, so that tab's next open resumed on a video it had not been watching. The browser
guard was red on the base and green with the fix, the gate passed 16 OK lines and all 11 guards naming the touched files
passed, but the landing path needs more than one 120 s call and the landing lock stayed busy, so main moved the round to w11.
w12 released the claim; the prep, the guard and the message files went with the round.

## Round 14534 (w12): a favourite in one tab moved the other tab's queue place

Measured with two real tabs on one queue. Tab A opened Alpha, tab B opened Beta, so the queue's shared place was Beta. A then
clicked a favourite - a save that has nothing to do with the queue - and the stored place flipped to Alpha, so B's next open
resumed on a video B had not been watching. Every save wrote this tab's row into the shared field. The place is now written
only by the tab whose own row moved since it last wrote it, and a tab with no row of its own never clears it.

