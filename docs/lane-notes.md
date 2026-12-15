# Lane notes: captions, settings, shortcut help, i18n

Standing rules this lane has earned the hard way. Read the one that covers
what you are about to add before you add it.

## Hunt with a file a person would have, not a fixture you built to prove a point

Four rounds of this lane swept surfaces with small synthetic inputs and found nothing. The first file built to
look like a person's - an SRT with tags, an overlapping cue, a 200 ms cue, a cue that runs past the end of the
video and an ASS positioning code - found two defects in one pass, and they pointed in opposite directions: the
reader left the positioning code in the text, the own-subtitle overlay threw away a brace pair that was content.

So the method, before sweeping any surface again: build the file a real person would load. For captions that means
tags (`<i>`, `<c.yellow>`), cue settings (`line:85% align:start position:10%`), inline timestamps
(`<00:00:05.000>`), a NOTE and a STYLE block, overlapping cues, a very short cue, a cue past the end, a
positioning code, a CRLF line ending, and a BOM. For a settings card it means the states, not the defaults. For a
list it means a list with one item, with none, and with more than the fold.

Synthetic inputs confirm what you already believe. Realistic ones tell you what you missed.

## One sentence, one writer

A sentence a person reads is a value. If more than one place writes it, the
places drift, and the drift shows up as a line that describes a state that
changed under it.

The line under the subtitle search box cost three rounds:

- round 6004: the search pass learned to add "Subtitles off", so a jump into
  hidden captions made sense.
- round 8210: pressing Enter rewrote the line as "1 / 1 match" and dropped
  that note - the second writer. `line8210()` now builds the line for both
  the search pass and the Enter key.
- round 8211: the note was only written when the search ran, so hiding the
  captions with the chip left a stale line over a blank screen. The chip now
  asks the line to rewrite itself.

A fourth writer goes through `line8210()` - not beside it. If a new way to
change what that line says appears, route it through the builder or make the
thing that changed the state call `window.__vpSubSearchRefresh8207`, and pin
the line in a browser test that drives the change rather than setting the
value.

The same test applies to any status line in these panels: one function that
builds it, every path that changes its inputs going through that function, and
a pin that drives each path.

## A new store rides four lists

This app keeps four hand-written lists for a saved store: the backup's export
keys, the restore's accept list, the storage panel's names, and the Reset all
settings list. A store in three of them and not the fourth is a defect that
looks like a feature.

The reset list is the one that goes stale most quietly, because the dialog
promises the whole class out loud. Round 8156 found a subtitle-timing store
missing from all four; round 8212 found the seven sort memories from rounds
5645-5655 missing from the reset list only, so "Reset all settings" left every
list sorted the way it had been left while the dialog named "list sort orders".

When you add a store, add it to all four in the same commit, and pin the reset
by driving it: seed the store, click the chip, confirm the dialog, wait for the
reload, read the store back. A pin that reads the list instead of driving the
chip agrees with itself.

The standing check for that direction is `tests/round8269-every-reset-setting-rides-the-backup.test.cjs`:
it reads the reset list and the export arrays out of `index.html`, exempts the stores exported under
another name with a reason each, and fails on a store the reset clears that no export names. Add your
store's exemption there with its reason, or it will be reported as lost.

## The language sweep

`tests/round9155-visible-english-leaves.test.cjs` loads the page in Hindi and in Gujarati and reports
any element **on screen** whose visible text still holds two or more Latin words. Requiring a rendered
rect is what turns it from a list of suspicions into a list of defects: the first version of this sweep
flagged 22 elements and all but one were invisible.

Legitimate English lives in `tests/visible-english-allow.cjs`, one entry per word with its reason - a
value a person types or reads literally (a URL, a file's column names, a key name, a unit) or a brand.
Add an entry only when the reason fits one of those; if the word is a sentence, translate it instead.

The guard runs a negative control first, so a detector that stopped seeing English cannot pass by
finding nothing, and it was checked against the commit before round 9154, where it reports the storage
hint - the defect that round fixed.

## Before you build a control, grep the words it would say

A string with a translation row is a fact that already has a home. Round 9157 nearly shipped a second
size control for the own subtitle line: the row was written, the store was added to the four lists, and
the translation gate failed because "Own subtitle size" already had a row with different words - the
control has existed since round 329 and works. One `grep '"The words it would say"' index.html` costs a
minute and answers "does this already exist" before a branch exists to throw away.

## The merge API's two tells, both seen in one evening

A merge call is not a merge. Twice in one evening a `PUT .../pulls/N/merge` returned no error body and
left the pull request open: once with an empty response, once with "Base branch was modified" because
another lane merged while the pull request was being opened. Both times the retry merged cleanly.

The tell is always the same pair: the call's own message, then `merge^2` against your head. A merge
commit on `origin/main` whose second parent is not your head is somebody else's merge, and reading
`origin/main` alone cannot tell the difference. Retry the call, then prove it with the four checks.

## A preference nobody reads

A control that saves a value nothing reads is a control that does nothing, and it looks exactly like
one that works: the box moves, the value is in `vp-prefs.v1`, and the page behaves as if it were never
touched. Round 9183 found one that way. The single-switch card's "Announce choices to a screen reader"
box stored `prefs.switchSpeak431`, and the live region was written on every paint regardless, so
unticking it changed nothing and ticking it changed nothing either.

The shortlist is one command and takes a second. Count the mentions of every stored preference and read
the ones at the bottom, because a preference that works is mentioned where it is declared, where it is
loaded, where it is painted and where it is used:

    node -e "const s=require('fs').readFileSync('index.html','utf8'),n={},re=/prefs\.([A-Za-z0-9_]+)/g;let m;while((m=re.exec(s)))n[m[1]]=(n[m[1]]||0)+1;console.log(Object.entries(n).sort((a,b)=>a[1]-b[1]).filter(x=>x[1]<=3).map(x=>x[0]+':'+x[1]).join(' '))"

Each name it prints is a candidate, not a verdict: a write and a read can share a line, and
`prefs[k]` in a loop hides both. Grep the candidate for every spelling - dotted, bracket, and any
`window.__vp*` helper that wraps it - before calling it dead. Of the preferences in the file at the time
of round 9183, that command's shortlist was the only one with no reader.

When the fix is to make the box real, keep the behaviour the box was supposed to control for anyone who
never touched it. Round 9183 could have gated the announcement off by default, which is the literal
reading of an opt-in, and that would have taken an announcement away from the screen-reader users
relying on it in order to give a checkbox meaning. It starts ticked instead, and the visible status line
keeps its own `role="status"` so the states are still spoken with the box off.

## The writer and loader sweep, and what it does not see

Round 8215 named a class worth sweeping for: a store where the writer saves a value the loader rejects. The
value goes in, the page behaves as if it never did, and nothing on screen says so.

The sweep compares the values the code assigns against the sets the loaders accept, which is cheap and found
several. Its limit is the one that mattered: it only ever sees literal writes. Round 9210 was the case it
missed. The speed chips pass their rate to one shared setter, so the literal sits at the button and the write
is `lp.rate = rate` - a variable - while the loader read the saved rate back through `>= 0.0625 && <= 3`. The
row runs to 4x in steps, so eighteen rates were saved and thrown away on the next load, and a file a person
had set to 3.5x came back at 1.

So "no mismatch" from that sweep is a claim about literal writes, not about the class. When a value reaches a
store through a function argument, the number to compare lives at the call site: read the arguments of the
shared setter, not the body of the store. That is the same mistake as pointing the fold grep at the wrong
text - the comparison was aimed at where the value is used rather than where it is decided.

The guard for it reads both sides from the code: every rate passed to the setter, and the bounds the loader
accepts, failing by naming the rates that fall outside. A live half sets the fastest chip, reloads, and reads
the rate the file starts at, because the static half cannot see a loader that clamps somewhere else.

A second limit, found on the finder and worth keeping beside this one. I first reported that the finder
sorts an exact heading match above a keyword match and cuts the list after that. That was wrong: the finder
has no ranking and no cap. `shown = items.filter(...)` keeps the order the rows were built in and returns all
of them, so an exact match appearing first is a coincidence of where the entry sits in `FEATS`, not a rule the
code keeps. The honest sentence is the smaller one - a heading is findable only if some entry carries it - and
that is the property a guard can hold, because build order can change without anyone noticing the finder.

## A row that is offered and then does nothing

The finder's `jump(sel)` does not jump. It returns the function that jumps - `run: jump("#x")` is the shape
every row in that list uses, and reading it as a call is easy when you are adding a row rather than reading
the file. Round 9215's card-heading row wrote `run: function () { jump("#x"); }`, so picking one closed the
finder, ran a function nobody invoked, and the page stayed exactly where it was: no scroll, no flash, no word.

What let it ship was the test, not the mistake. Both 9215 and 9216 typed a query and read the labels back -
which is the half of the finder that was being changed - and neither ever picked a row. Typing proves a row
exists; only picking proves it does anything. The guard for a row is a pick: something must move, or the
toast must say why it cannot, and the test should require both halves so a jump that only ever toasts fails
too. A row that is offered and then does nothing is worse than a row that is not offered.

## A clip too short to tell a jump from a clamp

The shortcut sweep fired every key the sheet names and reported seven of them silent. Five were fine. The
fixture was a two second clip, so `J` (back ten seconds), `0` (jump to the start) and the frame keys all landed
where the playhead already was, and a seek that clamps to the same second looks exactly like a key that does
nothing. A thirty second clip generated with ffmpeg (testsrc plus a sine tone, 384 KB) and a starting point in
the middle of it separated the two: every seek moved, and the only real silence left was `u`, which needs a
seek the app itself made rather than one written straight to `currentTime`.

Two habits fall out of it. Measure with a fixture that can show the difference you are looking for: a short
clip, an empty list, a quiet toast all read as "nothing happened". And compare what changed, not how it is
stored - the same sweep first called Alt+Z broken because the queue came back with different timestamps; the
list itself had been restored exactly.

## A new key shape is a new place to be forgotten

The finder's rows carry a stable key so a stored pick survives a language switch: `sec:` for a section, `act:` for
an action, `feat:` for a feature. Round 9215 added a fourth, `head:`, for the card headings it indexes, and the
rows worked - searching, picking, pinning all fine. What broke was a test written years earlier in the same file:
`/^(sec|act|feat):/` decided whether a stored value was a stable key or an old translated label. A `head:` value
failed that test, fell into the label branch, matched no row, and was dropped - and the store was rewritten
without it. A pick lived exactly as long as the palette stayed open.

Pins survived the same change because pins are kept by the catalogue, which records every row's key whatever its
shape; recents were kept by a shape test. Two readers of the same store, one future-proof and one not.

The habit: when you add a shape to a value the app already stores, grep for every place that decides what a stored
value is, not just the place you are writing. `/^(sec|act|feat):/` had two hits and both needed the new name.

## Carrying a removed line into the pre-push gate

The gate compares every removed line against the patch script as raw text, so a patch script that
writes the line as a Python repr literal fails while containing it. Round 9183 hit this twice on the one
huge `prefs` line: `repr` escapes the backslashes in `\d{4}` and the comparison is byte for byte.

Write the removed line verbatim inside a plain quoted string, backslashes and indentation intact, taken
from a print of the file rather than from memory. If the line is long enough that quoting it by hand is
error prone, have the script that generates the patch read the line out of the file and embed it in a
triple-quoted string, then run the gate against the patched tree before committing.

## One fold, and the grep that proves it

Hindi and Gujarati are written with or without the chandrabindu and the nukta, so the same word has two
spellings a reader uses interchangeably. Every finder has to compare both sides folded, and rounds 9184
and 9185 found that four of them did not: the shortcut sheet's finder, the help search over the
questions, and the settings list's filter, each of which found nothing for the plain spelling while the
rows on screen carried the word.

The fold is one function, `window.__vpFoldHi`, defined next to `T()`. The palette's and the caption
search's local copies were deleted rather than left beside it, so a new search box has one place to get
this right instead of a third copy to write. The check that the class is closed is one grep:

    rg -n 'toLowerCase\(\)\.indexOf' index.html

Any hit that compares text a reader can see or type is a finder that will miss the other spelling. The
remaining hits are comparisons over English-only content (video titles, playlist names) and the one
exception below, which is why the grep is a shortlist and not a verdict, the same way the dead-preference
scan is.

The one that needed more than a line, and how it was done: the transcript reader's search filtered cue
text raw, and its highlight marked from a case-only offset map, so folding the filter alone would have
listed rows whose matched word was not highlighted. `foldRun5612` now builds the folded string and
carries every folded character back to the run of original characters it came from, and `markRun5582`
marks through it. Fold and offset-aware mark belong in one round, because neither is correct alone.

The same shape turned up once more after the grep looked clean, in "Find in all notes": user-typed text
compared raw, so a note written with the nukta was found by that spelling only. Notes are the likeliest
place to meet the other spelling, because the text is the reader's own. It folds through the same two
helpers now. The lesson is that the grep finds comparisons, not text: a search that slices or highlights
from a match needs the offsets as well as the fold.

## A caption's paint, and where it can be measured

The browser draws a `<track>`'s cues itself. That paint cannot be measured in this harness, in two
independent ways, and both were checked before it was written down here:

- there is no DOM node for the cue, and `getComputedStyle(video, '::cue')` returns the same size, family
  and background for `lp-cc-s`, `lp-cc-m` and `lp-cc-l`, so it does not resolve class-scoped cue rules
  and a pin written against it would pass on all three;
- a screenshot does not contain the caption. A minimal standalone page - one `<video>`, one `<track>`
  with `mode: "showing"`, one active cue, `video::cue{font-size:40px;background:#000;color:#fff}` -
  screenshotted in the same headless Chrome shows the frame and no caption text. A pixel probe over the
  local row's line would measure nothing while looking like it worked.

So measure the paint only where the line is a DOM element. The chips in the local block also write to
`#subOv314`, which is the line for a subtitle loaded through the YouTube row's picker (`#subFile314`)
while a local file plays; it is visible there, has its text in the DOM, and its size, place, font and
background can be read off a computed style.
`tests/round9191-overlay-line-is-measured-where-it-is-a-dom-element.test.cjs` measures them there, and
asserts the line is on screen with the cue in it so a hidden element cannot pass.

`tests/round9192-dark-frame.mp4` is a real video for that kind of work: two seconds, 320x180, one solid
dark frame, silent audio, about four kilobytes. The older local fixtures are a WAV, which is fine for
playback and useless for anything visual.

## A list of names, and the guard that replaces it

Reset all settings cleared the stores named in its own list, and that list was extended by hand four
times for the same fault: a store added later survived a full reset (rounds 6013, 8156, 8212, 9193).
The fourth round found three keys at once - one by driving the reset, two only because a scan read what
the code writes. `tests/round9193-reset-clears-the-lock-store-and-every-new-store-is-covered.test.cjs` is
that scan: every `vp-*` key written with a literal name must be cleared by the reset or named in an
exemption with a reason, and an exemption the code has moved past fails the test too.

Two things that guard taught, both worth carrying to the next list of names:

- A reset broader than the backup is a data-loss bug wearing a fix's clothes. Adding the keys to the
  reset alone made `tests/round8269` fail, correctly, because the reset then cleared stores a restore
  could not bring back. Both lists move together.
- A remembered choice is a preference, not content. `vp-land-auto.v1` was tempting to exempt; the
  exemption list holds content and transient stores only, and "not decided yet" is not a reason.

## Carrying a removed line into the gate when the line is enormous

The gate greps the patch script for each removed line, so the line has to appear in the script text, but
it does not have to be the thing the script matches on. For the single enormous array lines, edit by
position and carry the removed lines verbatim in a `RECORD` constant at the top of the script:

    RECORD = r'''
    <the removed lines, printed from the file, backslashes and indentation intact>
    '''
    lines = io.open(p, encoding="utf-8").read().split("\n")
    i = [k for k, l in enumerate(lines) if l.strip().startswith("<a key on that line>")]
    assert len(i) == 1
    lines[i[0]] = <the replacement, which may be several lines>

The gate finds the lines in `RECORD`, and the edit never has to survive quoting, escaping or matching.
Captured text has to be byte-perfect; a position has to be the right position.

## Two loaders for one file is two places to forget

The caption work has two doors for the same subtitle file: the `<track>` row (`#lpSubFile`) and the
📄 Own subtitle file row (`#subFile314`), which is the one the timing chips and the overlay read. Round
9225 taught the first row to name lines that can never show; the second row kept the same bad lines and
said only how many it had. Round 9229 found the same thing from the other side: its parser dropped a line
that ends before it starts, and a line whose words are all tags, without a word.

When a fix is about what a person is told, grep for every path that can put that file in the player, not
just the one the report named. Two rows, two parsers, two message builders: each one needs the sentence or
the person hears it on one door and not the other.

## One rule, asked twice, is one rule in one place

The second half of that lesson is the fix for it. "Starts after the video ends" was counted inline in the
track row; adding the same sentence to the own row would have made two copies of the rule that can drift.
`window.__vpShapes9230(cues, dur)` now owns both shape rules and both rows ask it - the track row hands it
the browser's cues, the own row hands it its parsed cues, and each row only decides what to say with the
counts. A count is stored on the entry (`drop: { past, back, blank }`), never as a finished English
sentence, so a language switch rebuilds the line instead of freezing it in the language it loaded in.

## Measure the state the action changes, from a page that is still

Sweeping the command palette - pick every row, see whether anything happened - taught the same lesson three
times, and each time the app was right and the measurement was wrong.

- A row that scrolls to its control changes the scroll position. The reset scrolled to the top and read at
  once, while the previous row's smooth scroll was still travelling, so the next row was measured from
  wherever the last one had got to. Four rows read as dead; all four worked.
- A pick that scrolls has a duration. A fixed 280 ms wait read the page before it had moved. Dozens of speed,
  volume and jump chips read as dead. Wait until the scroll position stops changing, not for a guessed time.
- A pick whose control is already on screen scrolls nowhere. The only sign it did anything is the 2.4 s flash
  the palette leaves on the control, so that flash belongs in the signature. Without it, every row in a
  collapsed section that was already visible read as dead.

The rule: a signature must include every state the action can change - scroll, focus, classes on the target,
toasts, live regions, storage, dialogs - and it must be read after the page is still, from a state the reset
actually restored. A fixed wait is a guess about an animation; waiting for stillness is a measurement.

## Shapes ruled out, so the next run does not walk them again

Three sweeps of the settings and shortcut surfaces came up empty. Written down so the next run starts past
them: every visible aria-pressed control that writes a setting repaints itself (the one hit was the Cast chip
writing a usage counter, not a setting); no two settings rows share a label, and only two selects paint from
`prefs` at all, so there is no second store to disagree with; toggling Left-handed layout does repaint the
gesture pad's two sides and its aria-label; the list's own find box and the ? sheet's box agree exactly on the
same query (52, 4 and 0 of 63); rebinding a key in Customize shortcuts rewrites both the panel row and the
sheet's copy; and of 714 What's new entries only three point at a selector the finder does not carry, each
findable through its row's own entry.

The pattern that keeps producing real rounds is narrower than "two places show one setting": it is one fact
whose two controls were written in different rounds and never compared. Guessing at candidates costs a sweep
each; driving both controls and diffing what each says finds them.


## Never measure what is not laid out, and never measure while it moves

One rule, two ways it bites. A measurement only means something if the thing measured is on screen and still.

- **Not laid out.** Sweeping Low-end mode for glass that survives it named two workbenches that "still" computed
  `blur(12px)` while three neighbours went to none. Both were closed `<details>`: while a panel is not rendered its
  computed style does not follow the class the switch adds, and neither an inline `background: none` nor an
  `!important` rule changes the reading. Opened, both report none. The Help card in the design lane was the same
  trap an hour earlier. If the only way to open a thing is a control, open it through that control and measure after.
- **Still moving.** A row that scrolls to its control changes the scroll position, a pick that scrolls has a
  duration, and a pick whose control is already on screen scrolls nowhere and leaves only its 2.4 s flash. A fixed
  wait is a guess about an animation; waiting for stillness is a measurement.

A computed style or a rect from something that is not currently laid out describes a state nobody sees, and a fix
written against it is a fix for a defect that does not exist.

## Read the actual control before measuring it

Three sweeps in one day were wrong for the same reason: the thing measured was not the thing a person touches.

- The Calm motion sweep set a checkbox id that does not exist, then reported 29 animations still running - under a
  class that had never been applied. With the real switch (`#a11yCalm`) the count is zero and the surface is clean.
- The accent row was checked for `aria-pressed`; its dots mark themselves with a class, so every reading said "no
  colour chosen" including the ones that were fine.
- The Low-end glass sweep read computed styles from closed `<details>` and nearly shipped a fix for a blur nobody
  sees.

Before sweeping a setting, find the control by the id the code actually binds and read the attribute it actually
sets. A sweep is only as good as that lookup, and a wrong lookup produces a confident, wrong finding.

## A persistence sweep has to say which kind of reset it found

Toggling every checkbox, reloading and comparing found five that came back different. All five were options inside a
form - a routine's sound toggle, a recall card's attach box, the clip and queue builder choices - which reset because
they belong to an item you save, not to the app. None was a switch forgetting its setting.

The distinction belongs in the line, not in the head of whoever ran it: a per-form option that resets by design is
not a defect, and a ruled-out list that does not say which kind each hit was cannot be trusted later.

## A key that does nothing where nothing needs doing is not a dead key

Pressing every key the shortcut list documents, with a file open, and calling the ones with no visible change dead
named four. Three were working exactly as they should on that fixture: `\` sets the speed back to 1x and it was
already 1x, `F8` zeroes the subtitle timing and it was already zero, and `]` moves forward thirty seconds on a
two-second fixture whose end is the end. Only the fourth was worth looking at.

Before calling a key dead, ask what it would have changed and whether that thing was already in the state the key
produces. The shortcut list names the state each key sets; the fixture decides whether pressing it can show
anything. A short fixture, a speed that is already default and a timing that is already zero are three ways to make
a working key look broken.

## When two formatters disagree, find out whether the difference is the point

Sweeping every duration formatter with the same values found five that printed minutes and seconds with no hour
field, and two that disagree on purpose: `fmtWatch` rounds to the nearest minute and `fmtWatchFloor8528` floors. The
goal line uses both in one sentence - "Today's goal: 59 min / 1 hr" - and reads right, because the progress should
not claim an hour it has not reached while the target should be the round number the person chose.

So a difference between two formatters is a defect only when both print the same kind of thing. Rounding a
progress figure and flooring a target are different jobs that happen to take a duration; a position and a length
are the same job and must agree at the same boundary. Before unifying two formatters, name what each one prints and
who reads it. If the answer differs, the difference is the point and belongs in a note rather than in a patch.

The guard from that sweep carries the same idea: it flags a formatter that divides by 60 and builds a clock string
without handling hours, and it exempts three shapes on purpose - one that divides seconds into hours itself, one
that asks the shared hour-aware clock, and one that builds its hour field from the minutes. An exemption with a
reason is not a hole in the guard; an exemption without one is.

## An offer has to be checked against the surface it appears on

The transcript reader now says why a subtitle file cannot line up with the video: the first line starts at 0:10 and
this video ends at 0:02, so the timing does not match. The next question was whether the same sentence should also
say what to do about it, because the player has a subtitle timing control that takes any value from -60 to 60
seconds. Measured: typing -10 there shifts the player's captions (the app confirms "Subtitles shifted by -10.0 s.")
and leaves the reader's card saying the identical sentence, with the identical numbers, because the reader reads the
file's own timestamps and the shift belongs to the player.

So no clause was added. It would send a person to a control that changes nothing on the card they were reading. The
arithmetic agrees for that file: its two lines span twelve seconds on a two-second video, so no shift brings them
inside, and the file is simply timed for a different cut.

The rule: before a sentence tells someone what to do, check that the control it names changes the thing the sentence
is about, on the surface where the sentence appears. A diagnosis that stops is better than an offer that leaves the
same words on screen.

The line itself repaints when the video is loaded after the file, when the playback target changes, and on a
language switch. All three were measured rather than assumed, because a line built from a video's length is only as
good as the moment it is rebuilt.

## Never amend a merge commit, and never apply a patch onto a base that has moved

A round was built the wrong way: the local branch was amended over the previous merge commit, and the change was carried
across with `git apply --3way` onto a main that had moved since the patch was cut. The test passed, the page worked, and
the commit was wrong - the removed-lines diff showed seven lines from another lane's round coming out of `index.html`.
The three-way merge had resolved to the older side of lines someone else had just changed, so the commit would have
silently reverted their work while looking like a four-line addition.

The rule: build every edit fresh from current main. Fetch, reset the branch to `origin/main`, make the change again with
the editor, and commit. Do not amend over a merge, and do not carry a patch across a base that has moved, even when the
apply reports success.

The removed-lines diff is the check that catches this, and it has to be read even when every test is green: a test asks
whether the page works, never whether someone else's fix is still in the tree. Seven lines leaving a file is the whole
signal, and it is invisible to anything but that diff.

## A measurement inside an inactive section is meaningless, not merely wrong

Two reports went out wrong for the same reason: a card was measured while the section holding it was not the active
one. In the first, five cards read as having no text at all - `innerText` is empty for anything that is not laid out,
even though `textContent` had the sentences the whole time. In the second, the theme fitting room's trial panel was
read as "all the card's buttons hide and a new control appears somewhere else", which was the opposite of the truth:
the buttons stay, and the panel is `position: fixed` near the top of the window - measured at y 90 while the card sat
at y 6933 - so it is nowhere near the card and never inside its screenshot.

The rule: activate the section before measuring anything inside it, and treat "hidden" as a property of the section
rather than of the card. `offsetParent` is null for every element in a display:none subtree, so a check built on it
reports whatever the reader expects to find. When a card's text matters, read `textContent`; when its layout matters,
open the section and look at pixels.

The theme case is the one to remember: the element screenshot of the card could not show the trial panel at all,
because a fixed panel belongs to the window and not to the card. A picture of the right card can still be a picture of
the wrong thing.

## A typo claim needs the source line, not the pixels

Two strings in the backup card were read as wrong from a 1280-wide screenshot, and both were right. The first looked
like "मेच" where it should be "मैच"; the source has "मैच". The second read as "बैकअप निकालें उसे वापस लाता है", which
would make export and import say the same thing; the source says "उसे सेव करता है" - export saves it, import brings it
back, exactly as the English does.

Devanagari matras are thin at body size in a screenshot and the eye fills them in, which is how a correct string becomes
a confident finding. Grep the source for the string before calling it a typo. A commit that changes a correct string
costs more than the bug it was meant to fix, and it teaches the next reader to distrust the rest of the round.

## Round 9524 measurement: the app's white hairline nearly vanishes on light-mode cards

Measured while scoping round 9524, recorded here as an observation, not fixed there - it is wider than that round's
two rules and wider than tonight's scope.

`.help-card` draws `border:1px solid var(--hairline)`, and in light mode `--hairline` resolves to rgba(255,255,255,.48),
a white line. The card's own background is `var(--soft)` and the page behind it is near-white, so in light mode the
card's edge is close to invisible: a 500% zoom of the card's top-left corner shows almost no line, while the same crop
in dark mode shows a clean bright edge. Measured colours on the same page, same boot: help card rgba(255,255,255,.48)
in both themes, deck card after round 9524 rgba(31,26,28,.12) light and rgba(255,255,255,.1) dark.

Why it matters: any round that "matches the app's glass edge" on a light-mode white surface by copying
rgba(255,255,255,.48) is deleting a border, not matching one. That white line reads on the player's dark surfaces.

## Pin the target, not the resting position, when the layout settles late

Round 9526's first test read the card's position on screen after a fixed wait, and it failed and passed on the same
code: the finder's jump scrolls at once, but a section that builds its content on the way open keeps moving the card
afterwards - measured, the page was already at the right offset while the card came down from 7608px to 11px over
about a second and a half. A pixel read at a fixed time measures the layout settling, not the jump.

What the jump does say, and what the test pins now: it puts vp-find-flash on the element it landed on, 80ms after the
pick, and clears it 2400ms later. That is the target itself, so the assertion is "the card flashed, its section did
not" - which is also the only way to tell a jump to the card from a jump to the section holding it. When a jump or a
navigation moves something, assert the thing it chose, not where the page happened to be when you looked.

## A state-changing key needs its own page

Measuring the twelve shortcut rows marked "with a link open", I pressed all twelve in a row on one page and got ten
"NOTHING CHANGED" - which reads like ten dead keys. It was not. S had already saved a moment and moved the page into a
state the later keys answer differently in, and every key after it was measured against a page the previous key had
changed. Pressing each key on its own fresh page: 11 of 12 change something a person can see or find later, and the
twelfth ("," / "." previous and next saved moment) correctly does nothing because no moment was saved.

The rule: a key that changes state cannot be measured in a sequence. Boot a fresh page per key, or measure a
before/after that you can attribute to that key alone. The same applies to any control that toggles, saves or
navigates - a batch of them on one page measures the batch, not the controls.

## The transcript reader follows the link player's clock, not the local file's

The reader's "Current line" and its mismatch sentence are computed from the YouTube player's reported time, because that
is the player the card was built for. Open a local file, load the same cues, put the local video at a moment inside a cue,
and press "Current line" - it says "No subtitle at the current time." That is true of the link player (which is at 0:00 or
wherever it was left), and false of the local video the person is watching. Measured: at 0.8s and 1.2s on the local file
the button said nothing was there, and with the link player's stub reporting 30s it said the same sentence.

So a reading of "the reader is lying about the current line" is usually the wrong player being read. Check which player
the card is asking before calling it a defect.

## Two sheet keys that need a stub hook before they can be measured

M (mute) and N (next in queue) could not be measured with `tests/youtube-stub-9332.cjs` as it stands, and the reason
is in the harness, not in the app.

Mute is painted from what the embed reports: the infoDelivery handler sets `muted` and swaps the chip between "🔊 Mute"
and "🔇 Unmute", and `#miniMute` mirrors it in `aria-pressed`. The stub's infoDelivery carries only `currentTime`,
`duration` and `playerState`, so pressing M posts "mute" into the iframe and nothing comes back. Measured: the chip
text and `#miniMute`'s `aria-pressed` stayed put after M, which says nothing about whether the key sent the command.

N clicks `nextBtn`, and that button does work: clicking it directly moved the time label from "0:01 / 3:20" to
"0:00 / 0:00" as the next queued video loaded. Pressing N afterwards left the same label, which again says nothing -
the stub answers `onReady` and `infoDelivery` once, for the first video, and never for the one loaded next, so the
player has no duration and no new video id to show a difference.

To measure either one, the stub needs to echo `muted` in infoDelivery and answer for a second video id when the app
loads one. Until then, "my signal did not move" is a fact about the harness. Six wrong findings tonight came from
reading a signal that did not mean what I thought it meant; this pair is the same trap with the harness as the cause.

## To hear what the player sends, shadow contentWindow with a MessagePort

The link player talks to the YouTube embed by posting into the iframe, and the embed frame is cross-origin, so its
`postMessage` cannot be patched from the page - setting any property on `iframe.contentWindow` throws a SecurityError.
What can be patched is the frame element's own getter: `Object.defineProperty(iframe, 'contentWindow', { get: () => standIn })`
shadows the prototype getter, and every command the app posts lands on the stand-in.

The stand-in has to be a `MessagePort`, not a plain object with a `postMessage` method. Two reasons, both found by the
first attempt throwing rather than by reading a spec:

- `new MessageEvent('message', { source: plainObject })` throws - a MessageEvent's source must be a WindowProxy, a
  MessagePort or a ServiceWorker.
- the app's own handler starts with `if (!iframe || e.source !== iframe.contentWindow) return;`, so the stand-in has to be
  the same object the app compares against and something a reply can legally name as its source. A port satisfies both:
  shadow the getter to return it, and send replies with `source: port`.

`tests/youtube-stub-9332.cjs` has this as `recordCommands(p)`, opt in per test: `window.__vpStubCmds534` collects what the
app sent, and `window.__vpStubReply534(data)` sends a reply the app will believe. That is how M (mute) and N (next in
queue) were finally measured - a command that leaves the page, and a chip or a frame that changes when the reply lands.

## A toast lags the key, and a chip keeps its state in a class

Two signals that look like "the key did nothing" and are not.

The toast text is a few hundred milliseconds behind the key press. Reading it 300ms after each of four Insert presses
showed the same stale line three times and then the first press's message on the fourth, which reads as three dead
presses and a delayed one. With 700ms waits the same presses showed Small -> Medium -> Large -> Small. Clear the toast
before each press and read it after the transition, or read the state the toast is describing instead of the toast.

The subtitle-size chips carry their state in an `active` class, not in their text - all three labels read the same
whatever is chosen. So `textContent` of the group is "SmallMediumLarge" at every moment, and the Insert key looked inert
until the class was read. A control that shows its state with styling needs the class read, not the words.

Both are the same lesson as the `#vpToast` node itself: read the state, not the sentence about the state.

## Four sheet rows that need a state this harness does not have

These rows are honest as far as reading the code goes, but nothing has measured them, and the reason is the harness,
not the app. Recorded here so nobody counts them as verified:

- `@` with a file open - choose the speaker. **Half measured in round 9573**, and the note that was here was wrong: it
  said the row needed "a file with more than one audio track", but the row moves this tab's sound to another OUTPUT
  device and the file's tracks have nothing to do with it. The limit is the browser: headless Chrome here has
  `AudioContext.setSinkId`, `navigator.mediaDevices` and `video.setSinkId`, but no `selectAudioOutput` and no output
  device to offer. Measured: the Speaker chip is on the page with a file open, `@` presses it, and the answer is the
  honest "This tab's sound could not be moved there." Not measured: a successful move. A person with a second output
  device can move the sound; this harness cannot, which is a sentence about the harness and not about the app.
- `` ` `` with a file open - cast to a screen. **Half measured in round 9574**, and this note was wrong too: it said the
  harness has neither the Remote Playback API nor a device, but this Chrome does have the API - the video carries a
  `remote` object with a `prompt` function - so the Cast button is on the page, not hidden. What the harness lacks is a
  cast device. Measured: with no file open the key says nothing; with a file open the Cast button is on the page and the
  key presses it, and a browser with no device answers "No cast device took the video. Is the TV on the same wifi?".
  Not measured: an actual cast. A person with a TV on the same wifi can cast; this harness cannot, which is a sentence
  about the harness and not about the app.
- `(` and `)` with a file open - previous / next frame step size. **Measured in round 9572**, with one correction to
  what that round first claimed. The row is honest, and it has two halves:
  - Before the file has played, nothing is measured, so the list sits on its own 30 fps default and the hint says the
    steps are approximate. `)` moves the size to 60 and toasts it, `.` then steps 1/60 s, `(` moves it back to 1/30 s.
  - After the file has played, the player measures the frame from the file (requestVideoFrameCallback, median gap), adds
    "From this file (25 fps)" and picks it, and one step is exactly 1/25 s.
  The 30 fps clip (tests/round9572-30fps.mp4) proves the first half and cannot prove the second: 30 is also the list's
  default, so it passes whether the code reads the file or its own constant. The 25 fps clip
  (tests/round9572-25fps.mp4) separates them, which is the whole reason it exists. Writing the first version of this
  note as "the list starts on the file's own 30 fps" was the same mistake the clip was meant to catch.
- `Ctrl + Z` / `Ctrl + Shift + Z` in the frame editor and the audio excerpt editor. **Measured in rounds 9575 and
  9576**, both halves, and the row is honest.
  - Frame editor: capture a frame, add one mark through the card's own coordinate path ("Marks: 1 of 60"), Ctrl+Z takes
    it to 0 and Ctrl+Shift+Z puts it back.
  - Audio excerpt editor: start 0 to 0.5 enables Undo, Ctrl+Z takes the start back to 0, Ctrl+Shift+Z puts 0.5 back.
  Round 9575 called the excerpt half unreachable, and that was a fixture error worth remembering: it set `.value` and
  dispatched a "change" event, and this card listens on "input". Typing fires "input"; assigning `.value` does not, so
  the history never recorded and Undo stayed disabled. A control that "does nothing" from a script is usually the
  script, and the third time tonight that a wrong fixture read as an app fault.

Until one of those states exists, "the row does what it says" is a reading of the code, not a measurement - and the
three rows I did measure tonight (V / W / Y, F6 / F7 with Shift, Insert) are the ones with evidence behind them.

## A function moved between closures throws at boot, and the page reports nothing

Round 9558's first version replaced a self-contained formatter with a call to a new shared helper. The helper lived
inside the transcript reader's closure; the listening card that called it is a sibling IIFE in the same script block,
not a child of it, so the call threw on the first paint - at boot.

What that looked like from outside: no error in the harness's `errors` array, the reader fine, and five cue pickers
permanently empty. A throw inside a boot-time IIFE aborts the rest of that block, so everything registered after it
never registered, and the symptom appears in a card nobody connected to the change. Three probes went into blaming the
harness for pickers that "had always been empty".

The tell was a pre-existing test of a neighbour: `round5541-long-cue-not-cut` passed on main and failed on the patch,
waiting for a picker that never filled. Run the neighbours of anything you touch before believing a measurement, and
treat "no errors and an empty control" as a boot-time throw until it is ruled out - the error is often swallowed
because the throw happened in a block that had already done its own work.
## Read the attribute, not the label; and a queue moves a pointer, it does not pop

Round 9568 measured M and N with the echo in the stub, found both honest, and nearly wrote up two defects that were
not there. Both are worth a line because the next person will read the same two things and reach the same wrong
conclusion.

The file player's mute chip keeps the label "Mute or unmute" after M. Read as text it looks like a control that never
says its state, while the YouTube chip beside it flips between "Mute" and "Unmute". It is a state-free accessible name
with `aria-pressed` carrying the state, which is the correct shape for a toggle and is what a screen reader announces.
I was reading `textContent` and calling the absence of a state word a defect. The YouTube chip is the other legal
shape - a name that changes with the state. Both report the state; only one does it in words.

After N the queue still held two items, which reads like N failing to advance. The queue is a list with a position
pointer (`qPos`), not a stack that pops: the played item stays in the list and the pointer moves. The things a person
actually sees - the frame's id, the up-next card, the info card - all moved, and the up-next card hid itself when
nothing followed. Length was the one number that could not move.

So: a toggle's state lives in the attribute when its name is state-free; and before calling a list "not advanced",
find out whether it pops or moves a pointer, and measure what a person sees rather than the array's length.

## The stub's own two traps, found building the echo

Round 9567 taught the stub to answer the app. Two things broke the measurement first, both in the stub, and both would
have produced a confident wrong finding:

- The app rebuilds the iframe when it loads another video, and a rebuilt frame is a new element with a real
  `contentWindow` again. The app's guard is `e.source !== iframe.contentWindow`, so every reply was dropped in silence
  and the app kept showing the previous video's length. A stub that shadows `contentWindow` has to re-shadow the
  element that is on the page now, every time the app loads something.
- Once the echo answered commands, the app's own `onReady` handshake sent `setVolume`, the echo answered it, and that
  answer carried the stub's old length and overwrote the one just reported - the app showed 3:20 for a video answered
  as 5:21. The stub's state has to be the new video's state before it echoes anything.

Both looked like app defects for a few minutes each. A measurement harness that answers can also answer wrong, and the
first suspicion should be the thing that was just changed.

## The palette was never empty - my probe was

I had a note against the Ctrl+K palette: it opens and the list draws, but a query for `[data-sel]` returned nothing,
which looked like rows that exist on screen and nowhere in the DOM. It was my selector. The palette's rows are
`.vp-pal-item`, built in `render()`; there is no `data-sel` attribute anywhere in `index.html`. Measured on the real
page in Hindi (harness, fresh prefs, `lang: "hi"`), pressing Ctrl+K gives 1888 rows, and everything a reader meets is
translated: the title reads खोजें, the close chip बंद करें, the placeholder and the spelled-out hint are Hindi, and the
group captions go through `T(it.group)` so they read सेक्शन / एक्शन / प्लेयर / फ़ीचर / कार्ड rather than English. Typing
"theme" narrows it to 13 rows and the live region says "13 परिणाम".

Two things that made this worth writing down rather than just fixing:

- The group captions are the one translation surface round 373 cannot see: `T(it.group)` hands `T()` a variable, not a
  literal, so a group name with no row would read English in all three languages and no guard would say so. All eight
  names ("Pinned", "Recently used", "Your videos", "Sections", "Actions", "Player", "Cards", "Features") do have rows
  today - checked directly - but a new group added to `buildItems()` is invisible to every existing check.
- The palette's "Copy the shortcut list" chip and its finder row read the sheet from the live DOM (`#scBox ul li`), not
  from a hand-typed copy, so the sheet and the copy cannot drift apart. That is the pattern the rest of this lane keeps
  having to be talked into.

A probe that finds nothing is only worth a note when the probe itself was the suspect; here it was, twice over.

## The translation hole, in numbers, and how a guard of mine hid half of it

`T()` has 8,802 call sites in `index.html`. 7,768 hand it a string literal, and round 373 covers those. The other
1,034 hand it something else, and that is the hole, written down once so nobody has to rediscover it: 356 index into
a list, 309 are conditionals, 199 hand over a plain variable, 88 a property, 28 a function call, and the rest are
compound expressions or nothing at all. Four guards now cover three of those shapes - conditionals (round 9580),
iterated pair tables (round 9581) and plain variables (round 9582) - and each is driven from the code it reads rather
than from a list.

The lesson that cost two rounds: a scan is only as wide as its pattern, and this file writes the same table two ways.
A row is `"key": [...]` or `'key': [...]`, and `TR_MSG["key"] = [...]` or `TR_MSG['key'] = [...]`. Round 9578's
duplicate guard read only the double-quoted pair, and the three scans built on it inherited that. So rounds 9580 and
9581 reported 29 and 59 strings with "no row" when 69 of them had rows written single-quoted further down the file -
the rows they added were dead text, and the later wording is what the app shows. Round 9583 deleted them and widened
all four guards to the four shapes.

The second lesson is about the guard itself. A guard that reports a leak is unverified until it has been pointed at a
file it should pass. Mine was pointed at the file it should fail on, which only proves it can shout. The check that
would have caught this in one minute is the other direction: does the same scan, run against the current tree, agree
with what the app actually shows?

The exact split, measured against the tree each round landed on, with a key counted as existing if it appears anywhere
in either quoting style: round 9580 added 29 rows, 27 of whose keys already existed, 2 real ("pinned video was
cleared too", "pinned videos were cleared too"). Round 9581 added 59 rows and every one of those keys already
existed: 0 real. Of the 88, 69 conflicted (different words, later row wins) and 19 did not - 2 new and 17 exact
duplicates. So the honest summary of those two rounds is a duplicate-row cleanup and a wider guard, plus two
translation rows, not 88 translations.

## Glossary for the workbench descriptions (batch 1)

The 42 untranslated `data-ws` descriptions in the joint-profile workbench are not a new kind of text: 47 sibling
descriptions in the same card are already translated, so the vocabulary exists and is taken from them rather than
invented. Batch 1 fixes these terms; later batches reuse them, and a new term is added here in the batch that needs it.

| English | Hindi | Gujarati |
| --- | --- | --- |
| histogram | हिस्टोग्राम | હિસ્ટોગ્રામ |
| bin | बिन | બિન |
| occupied (bin) | भरा | ભરેલો |
| support (of a bin) | सपोर्ट | સપોર્ટ |
| opposite channel | विपरीत चैनल | સામેની ચૅનલ |
| positive counts | सकारात्मक गिनती | હકારાત્મક ગણતરી |
| sample weight / mass | सैंपल भार | સૅમ્પલ વજન |
| strict inclusion | सख्त समावेशन | ચુસ્ત સમવણી |
| subset | उपसमुच्चय | ઉપસમૂહ |
| interval | अंतराल | અંતરાલ |
| profile | प्रोफाइल | પ્રોફાઇલ |
| chain | श्रृंखला | શૃંખલા |
| diamond | डायमंड | ડાયમંડ |
| route | मार्ग | માર્ગ |
| component | घटक | ઘટક |
| interior (support) | आंतरिक | આંતરિક |
| endpoint | सिरा | છેડો |
| playback | प्लेबैक | પ્લેબૅક |
| upload | अपलोड | અપલોડ |

Two rules that came out of the first batch. Numbers and units are copied, never translated: "64 by 64" becomes
"64 गुणा 64" / "64 ગુણ્યા 64" - the digits stay, the word between them is translated. And an HTML entity is a
character, not a number: "bin&#39;s" holds an apostrophe, so round 8137's digit check now strips entities before it
counts, or a correct Hindi sentence fails for not reproducing a 39.

Terms added in batch 4 (atoms and the interval-shape checks). Same rule: taken from the card's translated siblings
where they exist, transliterated where Hindi has no settled word, and reused from here on.

| English | Hindi | Gujarati |
| --- | --- | --- |
| atom | एटम | એટમ |
| coatom | कोएटम | કોએટમ |
| immediate successor | तुरंत उत्तराधिकारी | તાત્કાલિક અનુગામી |
| immediate predecessor | तुरंत पूर्ववर्ती | તાત્કાલિક પૂર્વગામી |
| union | संघ | સંઘ |
| intersection | प्रतिच्छेदन | છેદ |
| matching | मिलान | મેચિંગ |
| layer | परत | સ્તર |
| deficit | घाटा | ખાધ |
| vertex copy | शीर्ष प्रति | શિરોબિંદુ નકલ |
| edge | किनारा | કિનાર |
| bipartite graph | द्विपक्षीय ग्राफ़ | દ્વિપક્ષીય ગ્રાફ |
| width | चौड़ाई | પહોળાઈ |
| antichain | एंटीचेन | એન્ટિચેઇન |
| Sperner | स्पर्नर | સ્પર્નર |
| incomparable | अतुलनीय | અતુલનીય |
| isolated | अलग | એકલું |

Terms added in batch 5 (the atom-coatom incidence graph). Transliterated where Hindi has no settled word.

| English | Hindi | Gujarati |
| --- | --- | --- |
| bridge | ब्रिज | બ્રિજ |
| nonbridge edge | गैर-ब्रिज किनारा | બિન-બ્રિજ કિનાર |
| articulation | आर्टिक्युलेशन | આર્ટિક્યુલેશન |
| cut copy | कट प्रति | કટ નકલ |
| incident edges | आपतित किनारे | આપત કિનાર |
| cycle rank | चक्र रैंक | ચક્ર રેન્ક |
| cyclic / acyclic | चक्रीय / अचक्रीय | ચક્રીય / અચક્રીય |
| forest | फ़ॉरेस्ट | ફોરેસ્ટ |
| loop | लूप | લૂપ |
| perfect match | पूरा मिलान | પૂરી મેચિંગ |
| shortfall | कमी | ઘટ |
| balanced / imbalance | संतुलित / असंतुलन | સંતુલિત / અસંતુલન |

Terms added in batch 6 (trees, distances and girth).

| English | Hindi | Gujarati |
| --- | --- | --- |
| spanning tree | स्पैनिंग ट्री | સ્પેનિંગ ટ્રી |
| tree / forest | ट्री / फ़ॉरेस्ट | ટ્રી / ફોરેસ્ટ |
| Laplacian | लाप्लासियन | લાપ્લેશિયન |
| determinant | सारणिक | નિશ્ચાયક |
| eccentricity | उत्केंद्रता | ઉત્કેન્દ્રતા |
| diameter / radius | व्यास / त्रिज्या | વ્યાસ / ત્રિજ્યા |
| reachable / unreachable pair | पहुँचने योग्य / अपहुँच जोड़ी | પહોંચી શકાય તેવી / અપહોંચ જોડી |
| shortest-path distance | सबसे छोटे मार्ग की दूरी | સૌથી ટૂંકા માર્ગનું અંતર |
| girth | गर्थ | ગર્થ |
| simple cycle | सरल चक्र | સાદું ચક્ર |
| parallel edges | समांतर किनारे | સમાંતર કિનાર |
| bucket | बकेट | બકેટ |
| walk | वॉक | વૉક |
| Wiener polarity index | वीनर पोलैरिटी इंडेक्स | વીનર પોલેરિટી ઇન્ડેક્સ |

Terms added in batch 7 (rectangles, six-cycles, degree indices).

| English | Hindi | Gujarati |
| --- | --- | --- |
| rectangle (four-cycle) | आयत | લંબચોરસ |
| chord | कॉर्ड | કૉર્ડ |
| induced cycle | प्रेरित चक्र | પ્રેરિત ચક્ર |
| rotation / reversal | घुमाव / उलटाव | પરિભ્રમણ / ઉલટાવ |
| inclusion-exclusion | समावेशन-बहिष्करण | સમાવેશ-બાહ્યકરણ |
| closed walk | बंद वॉक | બંધ વૉક |
| degree | डिग्री | ડિગ્રી |
| Zagreb index | ज़ाग्रेब इंडेक्स | ઝાગ્રેબ ઇન્ડેક્સ |
| biregular | द्वि-नियमित | દ્વિ-નિયમિત |
| complete bipartite | पूरा द्विपक्षीय | પૂરો દ્વિપક્ષીય |
| star | स्टार | સ્ટાર |
| degree spread | डिग्री फैलाव | ડિગ્રી ફેલાવો |

Formulas stay byte-identical: d(v)^2, H=F+2*M2, S=F-2*M2, M1=16 and the rest are copied, never translated. The
prose around them is translated; the symbols are not touched.

Terms added in batch 8 (rooted forests, blocks, cores).

| English | Hindi | Gujarati |
| --- | --- | --- |
| rooted forest | जड़ वाला फ़ॉरेस्ट | મૂળવાળું ફોરેસ્ટ |
| matrix-forest theorem | मैट्रिक्स-फ़ॉरेस्ट प्रमेय | મૅટ્રિક્સ-ફોરેસ્ટ પ્રમેય |
| root | जड़ | મૂળ |
| biconnected block | द्वि-संयोजित ब्लॉक | દ્વિ-જોડાયેલ બ્લોક |
| block | ब्लॉक | બ્લોક |
| two-core / k-core | दो-कोर / k-कोर | બે-કોર / k-કોર |
| peel round | छीलने का दौर | છોલવાનો રાઉન્ડ |
| degeneracy | अपक्षय | અપક્ષય |
| shell number | शेल संख्या | શેલ સંખ્યા |
| induced subgraph | प्रेरित उपग्राफ़ | પ્રેરિત ઉપગ્રાફ |
| clique number | क्लिक संख्या | ક્લિક સંખ્યા |

Terms added in batch 9 (atom/coatom intervals, finite distance indices, GF(2) rank).

| English | Hindi | Gujarati |
| --- | --- | --- |
| strict interval | सख्त अंतराल | ચુસ્ત અંતરાલ |
| atom / coatom | एटम / कोएटम | એટમ / કોએટમ |
| support | सपोर्ट | સપોર્ટ |
| copy | प्रति | નકલ |
| transmission | ट्रांसमिशन | ટ્રાન્સમિશન |
| hyper-Wiener index | हाइपर-वीनर इंडेक्स | હાઇપર-વીનર ઇન્ડેક્સ |
| degree distance | डिग्री दूरी | ડિગ્રી અંતર |
| eccentric distance | उत्केंद्र दूरी | ઉત્કેન્દ્ર અંતર |
| eccentricity | उत्केंद्रता | ઉત્કેન્દ્રતા |
| connected component | जुड़ा घटक | જોડાયેલ ઘટક |
| biadjacency matrix | द्वि-आसन्नता मैट्रिक्स | દ્વિ-આસન્નતા મેટ્રિક્સ |
| rank over GF(2) | GF(2) पर रैंक | GF(2) પર રેન્ક |
| row elimination | पंक्ति विलोपन | હરોળ વિલોપન |
| nullity | शून्यता | શૂન્યતા |
| linear dependence | रैखिक निर्भरता | રેખીય નિર્ભરતા |
| edgeless | बिना किनारे वाला | કિનાર વગરનું |
| incidence side | आपतन तरफ़ | આપતન બાજુ |

Batch 9 keeps the two interval conventions apart in both languages: the finite-component distance sums are

named `परिमित`/`પરિમિત`, and the infinite-distance convention for disconnected graphs is named

`अनंत-दूरी`/`અનંત-અંતર`, so the sentence that says one is not the other still reads as a contrast.

Terms added in batch 10 (deletion impact, strict neighborhood inclusion, eccentric indices, line graphs).

| English | Hindi | Gujarati |
| --- | --- | --- |
| impact | प्रभाव | અસર |
| articulation copy | जोड़ प्रति | જોડ નકલ |
| fragment | टुकड़ा | ટુકડો |
| leaf deletion | पत्ती विलोपन | પાન વિલોપન |
| strict neighborhood inclusion | सख्त पड़ोस समावेशन | ચુસ્ત પડોશ સમાવેશ |
| twin | जुड़वाँ | જોડિયું |
| dominance | प्रभुत्व | પ્રભુત્વ |
| line graph | लाइन ग्राफ़ | લાઇન ગ્રાફ |
| line vertex / line degree | लाइन शीर्ष / लाइन डिग्री | લાઇન શિરોબિંદુ / લાઇન ડિગ્રી |
| line triangle | लाइन त्रिभुज | લાઇન ત્રિકોણ |
| eccentric connectivity index | उत्केंद्र कनेक्टिविटी इंडेक्स | ઉત્કેન્દ્ર કનેક્ટિવિટી ઇન્ડેક્સ |
| eccentric Zagreb index | उत्केंद्र ज़ाग्रेब इंडेक्स | ઉત્કેન્દ્ર ઝાગ્રેબ ઇન્ડેક્સ |
| cover relation | कवर संबंध | કવર સંબંધ |
| self loop | स्व-लूप | સ્વ-લૂપ |

Batch 10 repeats the batch 9 convention split: `परिमित`/`પરિમિત` for the finite component-local indices and

`अनंत`/`અનંત` for the infinite-distance convention the text says these are not. `impact` is translated as

`प्रभाव`/`અસર` everywhere, never as a quality word, because the paragraph uses it for lost surviving-pair

connectivity and says so twice. `choose(degree(v),3)` and `n*(n-1)/2` stay byte-identical.

Terms added in batch 11 (twin classes, the simple complement).

| English | Hindi | Gujarati |
| --- | --- | --- |
| twin class | जुड़वाँ वर्ग | જોડિયા વર્ગ |
| open-neighborhood false twins | खुले-पड़ोस वाले झूठे जुड़वाँ | ખુલ્લા-પડોશવાળા ખોટા જોડિયા |
| nonsingleton class | एक-से-अधिक आकार वाला वर्ग | એકથી વધુ કદવાળો વર્ગ |
| diamond interval | हीरा अंतराल | હીરો અંતરાલ |
| simple complement | सरल पूरक | સાદું પૂરક |
| complement degree | पूरक डिग्री | પૂરક ડિગ્રી |
| complement triangle | पूरक त्रिभुज | પૂરક ત્રિકોણ |
| complement cycle rank | पूरक चक्र रैंक | પૂરક ચક્ર રેન્ક |
| clique component | क्लिक घटक | ક્લિક ઘटक |
| mixed triple | मिश्रित त्रिक | મિશ્ર ત્રિક |

Batch 11 is the last of the 42. `K3,3` and `Kpq` stay in Latin letters, `m(m-1)/2` and `E-V+C` stay

byte-identical, and `twin` keeps the batch 10 wording (`जुड़वाँ`/`જોડિયું`) so the two batches read as one

text rather than two.


The property guard (round 9586) went red-then-green as agreed. Against the tree before batch 1

(f6cdd4d) it reports 35 dataset strings with no row; against this tree it reports 0, over 43 dataset

properties and 12 functions that feed T(). The 42 workbench paragraphs are read from `data-ws` and handed

to T() as a variable, which is why the property guard rather than a call-site scan is what covers them:

a call-site scan sees `T(el.dataset.ws)` and nothing to check.

Round 9599 widened the table guard (round 9581) without finding a hole.

The guard read only `.forEach(function (name)` and skipped every other callback shape. This file walks pair
tables with `.map(function (name)` in three places, so those were outside the guard's sight. It now reads
forEach and map, with function and arrow callbacks, and the callback body is still bounded at the next table on
the same line so one table's T() cannot be read as another's.

Nothing changed in the product: 186 tables and 2849 labels before and after, every label with a row. The proof
that the widening does what it claims is a mutation test on a copy of the page - a `.map` table carrying one
untranslated label. The old guard passes that copy; the widened guard fails it and names the label.

What the index family looks like from the end: 3375 labels handed to T() from inline pair tables (forEach and
map), 0 without a row; the named-list producers (NAMES, names, labels, TIPS, LOOKS, PALS534, POS, FONTS359,
SUB_SIZES and the local `actions` list behind the practice panel's Try again line) hand T() only machine values
(element ids, css filters, hex colours, note names) or sentences that already have rows. A guard over those
lists needs scope-aware reading, because NAMES and names are each defined several times in different functions
with different element types; a name-only scan would report false gaps. That is the next piece of coverage, not
a translation gap.

Round 9600: a guard over the named lists, scope-aware rather than name-aware.

The lists (NAMES, names, labels, TIPS, LOOKS, PALS534, POS, FONTS359, SUB_SIZES) hand T() a label through
`T(NAME[i])` or `T(NAME[i][1])`. Round 373 sees only a quoted argument inside T(; round 9581 reads inline
arrays. So a sentence added to one of those lists had no guard on it.

What made this worth doing carefully: NAMES is declared three times, names four, and `o`, `x`, `w`, `pr`, `r`
are usually callback parameters, not lists. A name-only scan would read the wrong binding and report gaps that
are not there. So the guard resolves each call site by walking outward from the enclosing function to the top
of the script and taking the first scope that declares the name exactly once. A scope that declares it twice is
ambiguous, so the site is left alone instead of guessed at; a parameter or property has no list to read, so
there is nothing to check. 230 of the 356 sites resolve; the other 126 are outside the guard's reach, which the
guard says out loud in its own output and guards with a floor, not an exception list.

The element index matters here and the guard reads it: LOOKS holds ["vivid", "Vivid", "saturate(1.55)
contrast(1.08)"], so T(LOOKS[i][1]) is the label and a scan that read every string in the list would demand a
row for a css filter. A pair table read with a variable index cannot be resolved and is left alone.

Result: 95 sentence labels from named lists, 0 without a row. Proof it reads what it claims, on a copy of the
page: a fourth entry added to `labels` with no row makes the guard fail and name it at each of the four sites
that read that list. On the tree it is green.

Round 9601: the translated workbench descriptions, measured at 320 px in all three languages.

Method: the page at a 320 px viewport, the WAV samples workbench opened the way a person opens it (the
details summary), the section unhidden the way a scan unhides it, then the paragraph's own box measured -
clientWidth against scrollWidth for horizontal overflow, clientHeight against scrollHeight for clipping.
A screenshot of each language scrolled to the longest paragraph confirms the numbers by eye.

The longest paragraph (wsAtomComplement715, 2472 English characters) in a 210 px box inside a 240 px section:

| language | rendered chars | lines | height | clientWidth/scrollWidth | clientHeight/scrollHeight |
| --- | --- | --- | --- | --- | --- |
| English | 2472 | 76 | 1629 px | 210/210 | 1629/1629 |
| Hindi | 1888 | 47 | 1008 px | 210/210 | 1008/1008 |
| Gujarati | 1776 | 45 | 965 px | 210/210 | 965/965 |

Across all 409 data-ws paragraphs on the page: 0 with horizontal overflow, 0 clipped, page width 320/320, in
English, Hindi and Gujarati. The tallest in Hindi and Gujarati is wsAtomTwin704 at 1029 px (48 lines); the
tallest in English is wsAtomComplement715 at 1629 px (76 lines). The translations run shorter here, not longer:
English fits about 32 characters to the line in this box and Devanagari about 40, so the same content needs
fewer lines. Nothing was sized by eye against the English in a way the longer script now breaks.

15 of the 409 stayed hidden at the point of the sweep - their section is only revealed once a scan produces
that result - and were measured with the section forced visible instead: same result, no overflow, no clipping.

One thing outside my lane, noticed while measuring and not caused by the translations: inside the player card,
six range inputs (lpGain, lpZoom, lpEqB, lpEqM, lpEqT, lpBal) are 268 px wide and put 4 px of content past the
268 px body, which clips them at overflow:hidden. Identical in all three languages, so it predates this work and
belongs to whoever owns the volume and EQ controls.

Round 9602: the two measurement attempts I threw away, so the next person does not repeat them.

The 320 px measurement above took three passes. The first two produced real numbers and both were wrong, which
is why they are written down rather than quietly replaced.

1. Forced `hidden` only, on the paragraph's ancestors, and measured. The paragraphs live inside a `<details>`
   workbench, so their content had no rendered box: the elements were laid out at y = 21,453 on a page 6,405 px
   tall, stacked past the end of the document, unreachable and unpainted. Every number looked plausible - real
   widths, real line counts, zero overflow - because a box nobody can scroll to still has a layout.
2. Opened the details but not the section. The section that holds each description stays `hidden` until a scan
   produces that result, so every paragraph measured 0 x 0 and the guard-shaped question "does it overflow"
   answered no for the worst possible reason.
3. What the numbers come from: open the workbench, unhide the section, scroll it into view, and check with
   `elementFromPoint` that the paragraph is the element painted at that point, before reading clientWidth and
   scrollWidth. The painted check is the part that separates pass 3 from passes 1 and 2; without it a measurement
   cannot tell a box a person reads from a box that merely has a size.

The same rule already in these notes for guards applies to layout probes: a probe that reports is unverified
until it has been pointed at a state where the answer is known. Here the known answer was "this element is the
thing under the cursor at 320 px", and only the third pass could state it.

Round 9603: tonight's other surfaces measured at 320 px, in en / hi / gu. Clean.

Same third-pass method as the workbench measurement: make the surface show the way a person makes it show, then
read the box. Where a surface needs a loaded file or a video before it exists, the container was forced visible
and that is said here rather than glossed.

Toast - the least room and the most variable content. Four composites, fired through the real toast():

| message | width | margins | height | clientW/scrollW | clientH/scrollH |
| --- | --- | --- | --- | --- | --- |
| Skipped 3 YouTube link(s) (not downloadable). | 277 px | 22 px each side | 62 px | 292/292 | 64/64 |
| Added 3 to the queue. Skipped 2 YouTube link(s) ... | 277 px | 22 px each side | 74 px | 292/292 | 77/77 |
| Try again. This shortcut is for: Fullscreen toggle | 277 px | 22 px each side | 62 px | 292/292 | 64/64 |
| Already in the queue - nothing new was added. | 269 px | 25 px each side | 62 px | 284/284 | 64/64 |

Hindi and Gujarati are the same box with the same numbers; white-space normal, so the two-sentence composite
wraps to three lines and still fits. Nothing is clipped and nothing leaves the viewport.

Why-disabled lines (the disabled-reason sentences): 12 declared, 7 visible at boot and 5 forced - the lyric,
note and moments cards only exist once a video is loaded. All 12 are 268 px or 234 px wide, one line of 21 px,
white-space normal, text-overflow clip, no line clamp, and a clone with every clamp removed needs exactly the
height they get. So none of them is silently ellipsised, which is what a height comparison alone would miss.

The balance row that renders T("Left")/T("Right") + n + "%": 61 px in English, 56 px in Hindi, 56 px in
Gujarati, with a 268 px hint of three lines and a night-sound button of 144 / 128 / 134 px. Everything fits;
the translations are narrower than the English here too.

Whole-page sweep of visible text elements: exactly one reports scrollWidth past clientWidth, `#toTop` (42 against
45 px), and its overflow is visible so nothing is clipped. Same in all three languages, so it is not translation.

Result: no overflow, no clipping and no line running past its box on any surface tonight's work touched, in any
of the three languages. Nothing to land as a fix.

Seen while measuring and not a layout fault: the queue toast in Hindi reads "जोड़े गए 3 कतार में." because the
number is spliced between two translated fragments (T("Added ") + n + T(" to the queue.")). The words are
translated and they fit, but the order is English order in a Hindi sentence. A whole-sentence row with the count
as a placeholder is the fix, and it is a code change in the queue path rather than a row, so it wants routing.

Round 9608: the clause-joining sweep - 58 assembled sentences rendered, one wrong.

Method: every expression on the page that joins two T() fragments with a literal " - " or ". " was reduced to
the fragments plus their literal separators (variables replaced by a middle dot) and evaluated in the page, so
what was judged was the assembled sentence, not the fragments - the defect only shows in the join.

58 expressions, rendered in English, Hindi and Gujarati:
- 41 are the settings label-and-description pattern, "Label - one sentence about it.". The dash reads as a
  separator in both scripts and the description is a whole sentence on its own. Left alone.
- 15 are two full sentences joined with ". " ("Blank screen while listening. The black screen saves battery on
  OLED phones."). Both halves are complete sentences in both scripts. Left alone.
- 1 is the channel-speed label with two dashes in one line, which is how the English is written too. Reads.
- 1 was wrong: the touch-lock veil's label was T("Touch locked") + ". " + T("hold to unlock"), and the second
  fragment starts lowercase, so a screen reader heard "Touch locked. hold to unlock". The sentence already
  exists as one row, "Touch locked. Hold the lock to unlock.", and the veil now uses it. Verified on the element
  with touch lock engaged: "Touch locked. Hold the lock to unlock." / "टच लॉक हुआ. खोलने के लिए लॉक को दबाकर
  रखें." / "ટચ લૉક થયું. ખોલવા લૉકને દબાવી રાખો."

So the family is one site, not eighteen: the count splices were the defect, and the dash and full-stop joins
were written as joins that already read as one sentence in both languages.

Round 9609: swept for English written straight into the DOM, without T(). Clean.

The guards only cover strings handed to T(). A label assigned as a literal never reaches them, so a Hindi
screen would show English and no test would say so. Four shapes checked, prose only (a space, lowercase letters,
8 to 140 characters, no CSS punctuation, no escapes):

| shape | raw literal assignments | prose-like | real defect |
| --- | --- | --- | --- |
| textContent / innerText / placeholder / title | 286 | 1 | 0 |
| createTextNode | 0 | 0 | 0 |
| setAttribute("aria-label", "...") | 0 | 0 | 0 |
| innerHTML | 0 | 0 | 0 |

The single prose-like hit was `textContent = "Clear link"` at line 74865, inside a comment describing the write
guard - not code. The real assignment is T("Clear link") at 89163.

Static markup is a different route: 965 prose text nodes and 73 text attributes sit in the HTML itself. The page
translates them at runtime, checked rather than assumed - "Simple mode: off" reads "सिंपल मोड: बंद" in Hindi and
"સિમ્પલ મોડ: બંધ" in Gujarati, "Clear link" reads "लिंक हटाएं" / "લિંક કાઢો", and the app title stays English
because it is a name.

So there is no untranslated-literal class left that I can find: everything a person reads either goes through T(),
or is static markup the runtime walker rewrites.

Round 9611: notes - scans read comments, and three subtitle measurements.

Scans read comments. The literal-assignment sweep reported one prose hit, `textContent = "Clear link"`, and it
was a comment describing the write guard, not code; round 373's scan had the same shape earlier when a comment
of mine was read as a call site. Every scan in this lane strips nothing, so a sentence in a comment is a
candidate. When a hit looks like prose nobody could see, read the line before believing it - and when writing a
comment, do not put a whole English sentence in a form the scan is looking for unless you mean it as a fixture.

The three subtitle cases, measured at 320 px with a local video loaded so the length is known:

1. A cue whose end comes before its start. Before this round the reader said "2 lines" for a three-cue file and
   nothing else - the cue was dropped silently. Round 9610 makes the parser count what it drops and the card's
   notice line say it. Fixed and verified in all three languages.
2. A cue that runs past the end of the video. A 2-second video with a cue at 10 to 40 seconds: the line is listed
   like any other and the card says nothing. The card's mismatch notice (round 9508) covers only the case where
   the first line starts after the length, so a later cue beyond the end is invisible. Not fixed here - the honest
   fix needs a decision about what to say for a file that is simply longer than the video, which can be a wrong
   video choice rather than a bad file.
3. A second-file offset large enough to push cues before zero. Two cues at 5 s and 20 s with an offset of -30 land
   at -25 s and -10 s, and every row reads "No overlapping second line." That answer is true, but nothing says the
   offset is what removed the overlap, so a person who mistyped the offset cannot tell it from a file that does not
   match at all. Not fixed here either, for the same reason: it wants a sentence that names the offset.

Case 3 landed in round 9613, and its neighbour in 9614:

- 9613: when the second file's last line, after the offset, still ends before the first file's first line starts,
  the card's own line names the offset instead of leaving every row reading "No overlapping second line." The
  English is "The offset of -30 seconds moves every line in the second file before the first file starts, so no
  line has a partner to overlap with." The count goes in as one row with {o}, so Hindi and Gujarati put it where
  their own word order does. The card stays silent at offset 0, because there is no offset to describe.
- 9614: the offset field takes -600 to 600 and the only way back to zero was typing it. A "Reset offset" chip now
  sits beside Apply and shows only while the offset is not zero, so it is never a control that changes nothing.
  Measured at 320 px with an offset of -30: no overflow in any language (card scrollWidth - clientWidth 0, body
  0), the chip is 44 px tall and one line at 108 / 130 / 129 px wide (en / hi / gu). At 320 px it wraps under
  Apply in all three, since Apply plus Reset do not fit in 266 px together.

9615: the parallel card's status line did two jobs. "No transcript lines" and "no second file" shared one arm, so with
both files open a search that matched nothing emptied the list and printed "Open both subtitle files to compare." -
advice for a problem the person did not have. The card now asks for the second file only when it is missing, and
otherwise says "No matching lines.", the transcript card's own row, so both cards answer a dead search alike.
Measured with both files open in en / hi / gu: dead search prints "No matching lines." / "कोई मेल खाती पंक्ति नहीं." /
"કોઈ મેળ ખાતી પંક્તિ નથી.", and a matching search brings the counter back ("1 line · page 1 of 1").

9616: the overrun line pinned its number to the wrong thing. "The last line ends at {l}" took {l} from the furthest
cue end across the whole file, so a file whose third cue ran 0:00.800 to 0:10.000 with a last cue ending at 0:01.500
produced "The last line ends at 0:10" - the number right, the line named wrong. The sentence now names the end by the
time the card prints for it and says nothing about which line it is: "A line ends at {l}, after this video ends at
{e}. If this is the wrong video, change the playback target." True whether one line overruns or several. Measured at
320 px on both fixtures in en / hi / gu: no overflow, the notice is 64 / 86 / 64 px tall. Note for next time: the
mismatch sentence wins over the overrun sentence, so a fixture whose FIRST line starts past the video never reaches
this line - the overrun fixture has to start inside the video.

The end time this sentence names is not printed anywhere on the card: rows show start times only, so "A line ends at
0:10" points at a fact the person has to work out from the row above or below. That is accepted on purpose, because
the end is the number that is wrong, and naming the start would have pointed at two rows at once on any file whose
cues start inside the same second. Do not "fix" it back to the start time: that trades one ambiguity for another,
and the earlier attempt at it printed "The line at 0:00 ends at 0:10" on a file where two rows read 0:00.

Also: the mismatch sentence wins over the overrun sentence, so a fixture whose first line starts past the video can
never reach the overrun line. A test can assert that branch confidently and a person never sees it - the overrun
fixture has to start inside the video.

9617: the second file's unusable lines vanished without a word. The parser drops a cue whose end comes before its
start, whose times cannot be read or whose text is empty; round 9610 made the transcript card count those, and the
parallel card reads the same parser and ignored the count, so a second file could pair as if it were shorter than it
is. The count now gets its own line under the file name rather than sharing the status line, because the status line
already carries the pairing counter and the offset sentence, and a skip notice in that slot would hide both. The
wording is the transcript card's own rows, so the two cards say the same thing and no new translation was needed.
Measured at 320 px with a one-bad-cue second file in en / hi / gu: no overflow (card scrollWidth - clientWidth 0), the
note is 43 px tall and wraps to two lines in all three.

9618: the offset sentence covered one direction only. 9613 named the offset when it pushed every line of the second
file before the first file starts; a large positive offset pushes them all past the end of the transcript and the card
went back to a bare counter over rows reading "No overlapping second line." - the same answer a person reads as a
verdict on the file. The card now names the offset whichever way it moved the lines: "The offset of {o} seconds moves
every line in the second file after the first file ends, so no line has a partner to overlap with." Measured at 320 px
with the two fixtures in en / hi / gu: no overflow, the line is 86 / 86 / 64 px tall. A partial overlap still shows the
counter, which the test pins in both directions.

The 320 px sweep, whole page with every card open, en / hi / gu: document scrollWidth minus clientWidth is 0 in all
three, so nothing is pushed off the screen. The boxes that do report internal overflow are the ones that scroll on
purpose (the site header row at 320 px, the range inputs), the frame's bloom decoration, and the 2 px the summary
lines carry for their ellipsis. Recorded so a later sweep does not file those as defects.

Three of my tests were named .test.cjs while requiring the browser harness, so the static suite counted them as node
tests and read 123/124 on main (worker 5's static run caught it). Renamed to .browser.cjs in round 9619:
round9615-parallel-search-no-match, round9617-second-file-skipped-lines, round9618-offset-past-the-end. Each one runs
green on the tree it landed on and still fails on the tree it was written against.

The naming check itself was not the problem: scripts/ci-static.test.cjs fails on main with exactly those three files
named, and the moment they were renamed the suite went back to 124/124. It did not catch them before the merge because
nothing in my flow ran it - the pre-push gate checks the base, the changed set, removal authorship and that the inline
scripts parse, and it runs no test suite at all. The rule from here: `node --test scripts/ci-static.test.cjs` is part
of the round, next to the translation guards, and it is the cheap one (about five seconds).

The gate now runs the static checks (scripts/prepush-check.sh, rule 5), because the naming hole was not this lane's
alone: three of my tests sat under the wrong suffix for a morning, and the check that catches them existed the whole
time and was simply never in any lane's landing path. It costs what it costs, measured on this box: 4.3 to 4.7 s for
scripts/ci-static.test.cjs alone (4.5 s on a fresh clone, so the first run is not the slow one), and the whole gate goes
from 1.5 s to about 6 s. It needs no browser and no dependencies, it names the offending test file in its failure
output, and PREPUSH_SKIP_STATIC=1 skips it for one run when a lane is mid-edit and knows why.

9621: the calibration card needs two anchors and explained the shortfall with the sentence written for an empty
transcript, so a person who had just opened a one-line file read "No subtitle lines yet. Open a file in the transcript
reader above" and was sent to open a file that was already open. Three states now, one sentence each: empty keeps its
row, one line says a line is open and that calibration compares two, two lines say nothing. Measured at 320 px in
en / hi / gu: no overflow, the line is 86 px and three lines tall in all three.

When a control is correctly disabled, the sentence explaining why is still worth reading against the state it is in.
Three times in one day the app's behaviour was right and the words around it were not: a dead search that printed
advice for a missing file, a second file that paired short and said nothing, and a calibration card that told a person
with one line open that there were no lines. The disabled button is not evidence that the sentence above it is true.

9622: round 9610 counted a cue whose own timing or text could not be used, and stopped one level too low. A block with
text and no timing line was still dropped in silence, so a stray paragraph in the middle of a file - or the second half
of a caption that had a blank line in it, which is a real SRT habit - vanished and the count said nothing. Such a block
counts now. Not counted, and each for a reason: an empty block (a file that ends with a blank line), a NOTE/STYLE/REGION
block (skipped by design), and the WEBVTT header (no timing line by design). The notice reuses the 9610 rows, so no new
translation, and the parallel card's own note picks the count up because it reads the same parser.

9623: the caption reader deleted everything between a "<" and a ">". The markup strip was /<[^>]{0,200}>/g - any run
between two angle brackets - so "The value is 5 < 10 and 20 > 15 today." loaded as "The value is 5  15 today." with
nothing said, and the export then wrote the truncated text. The pattern now names the markup it removes: the WebVTT and
SRT tags that mean something (<b>, <i>, <u>, <s>, <em>, <strong>, <ruby>, <rt>, <rp>, <c.class>, <v Name>, <lang xx>,
<font ...>) and inline cue timestamps. The lesson worth keeping: a strip pattern that says "anything between two
delimiters" is a pattern that eats text the file meant literally. The same pattern was in the subtitle loader for local
videos, so both were fixed, and the loader's own tests (9229, 9234) still pass.

9624: the reader decoded six named entities and left the rest as text, so "Wait&hellip; really?" read that way on the card
and the export wrote it back. The decode now goes through a textarea, which knows every character reference the browser
does, with "<" escaped first so a caption containing "</textarea>" cannot end the element early. Two other parsers in
this lane had their own narrow tables - the local-video subtitle loader decoded nothing, and the subtitle search decoded
four - and both use the same decode now. Proven in the browser on the reader and on the subtitle search (a word behind an
angle bracket is found; the entity name itself matches nothing).

9625: round 9519 was failing on main, twice in a row, with "page.reload: Timeout 8000ms exceeded" - and it was the test's
timeout, not the app. The harness sets an 8-second default on every action; a reload is a full page boot and this page
needs about 8.2 seconds to reach domcontentloaded on this box (measured: 8154 ms on the same steps the test takes). 201
reload calls across 172 browser tests were running on that default, so any of them could fail on a slow minute and look
like a bug in whatever it was testing. The harness now gives reload the same 60 seconds its own boot() gives the same
navigation, once, instead of 172 files each needing to know. Lesson: when a test fails before its first assertion, read
what it was waiting for and how long it was allowed to wait - a flaky-looking failure is usually a number.

Re-run of this lane's own recent tests on ba1f7c5, one at a time, because the browser suite is not run wholesale by
anything: 9614, 9615, 9616, 9617, 9618, 9621, 9622, 9623, 9624 all PASS, and so do the older ones this lane's rounds
touched - 9509, 9510, 9512, 9519, 9520, 9521, 9522, 9523 - plus the loader's 9229 and 9234. 9519 was the one red test,
and it was red for a timeout rather than a behaviour (round 9625).

Two measurements from the same pass that found no defect and are worth keeping as numbers: with a 2100-line file the
reader caps at 2000 and says so both at load and at save ("Saved: big-edited.vtt - Only the first 2000 subtitle lines
were loaded."), and every checkbox in Settings survives a reload; the boxes that do not are per-card options (handout
join, clip audio, mix skip), which is what they are.

9626: round 9614's rule, one card over. The companion-caption card for a local video has the other -600 to 600 offset
field in the app, and its Reset chip was on screen and enabled at an offset of zero - a control that changes nothing -
with the bare word "Reset" beside a number field. It now says "Reset offset" (the 9614 row, no new translation) and
shows only while there is an offset to clear. Measured at 320 px in en and hi: hidden and unpainted at zero, visible and
painted after -2, card overflow 0 once the click ripple has finished. That ripple is the reason the first version of the
test failed: it measured the card 700 ms after the click, while the shared ripple span was still inside the chip.

9627: the third offset surface, and the last one carrying the shape 9614 and 9626 fixed. The subtitle sync row beside the
local player steps a subtitle's timing by 0.5 s or 5 s up to a minute each way, and its Reset chip - the only one-tap way
back to zero - was shown whenever a file was loaded, so at zero it was a chip that changes nothing. It shows exactly when
there is a shift to undo now. The test reads the chip's own hidden flag rather than its painted box: in this harness
state the row sits inside a container that is not displayed (offsetParent null with the video loaded and the message
updated), so a box check would measure the container.

Three probes that came back clean, so no round was written for them:
- Typing "sem?" into the reader's search, the parallel card's search, the workbench's text field and the offset field
  fires no single-key shortcut: playback rate, mute and the page hash all unchanged, and each field keeps what was typed
  (the number field rejects letters, as it should).
- Split and merge in the Cue split and merge card: splitting a 4-second line at word 1 put the two cues at 0:00.5 and
  0:01.17 with the text split at the word, and the card said "Cue changes applied."
- Undo in the workbench: enabled after an edit, restores the original line, and disables itself afterwards, so a second
  press cannot happen.

9629: the cloze builder answered four faults with one sentence - "Pick a line under 301 characters and enter a phrase
that occurs in it." - for no file, an empty phrase, a phrase not in the line, and a line over 300 characters. So a person
who had typed nothing was told about a character limit, and a misspelled phrase was answered with advice about line
length. Each case names itself now from one function, the same shape rounds 9534, 9539 and 9540 gave the workbench, the
split card and the calibration card. This card was simply missed by those rounds; worth checking the rest of the deck for
the same lumped-sentence shape when there is time.

9630: the cloze preview was silent for a screen reader. Pressing Preview fills the box under the card with the question
and the answer; sighted that is the whole result, and with a screen reader there was nothing to hear because the box was
not a live region. It is aria-live="polite" now - the pattern this deck already uses for the sentence a person builds
(the word order lab's built line) and the same level the app's status lines use through role="status". The card is not
restructured around it: one attribute, and the same button still fills and clears the region.

9631: the playback-profile card answered three faults with one sentence - "Choose a new name. Up to 6 profiles can be
saved." - for an empty name, a name already saved, and the six-profile cap. A person who had typed nothing was told about
a limit; a person whose name was taken was told to choose a new one without being told the old one was the problem. Each
case names itself now (empty name, duplicate, cap) from one function. Second card in this lane with that shape after the
cloze builder in 9629 - the sweep for the rest is worth finishing.

Testing note that cost two runs: the toast keeps its last text and stays on screen for a few seconds, so a test that
reads it after a click can read the previous message. The helper waits for the toast to lose its "show" class before
clicking, then reads the first text that appears.

9632: the transcript handout answered five conditions with one sentence - "Choose a valid first and last line from the
loaded transcript." - for an empty box, a first line below 1, a last line before the first, and a last line past the end.
A person asking for line 40 of a 2-line file was told their choice was not valid, with no number to check it against.
Each case names itself now, and the past-the-end case gives the count: "This file has 2 lines, so the last line cannot be
past that." That is the cap-told-as-an-instruction shape you asked me to look for, in the third card of this deck (after
9629 and 9631).

Two implementation notes: the count sentence keeps {n} as its key and paint() fills it, because composing the English
before T() produced an untranslated sentence in Hindi and Gujarati - caught by rendering all three, not by the guards;
and the first version of the test pressed Preview with no file loaded, so it measured the "load a file" case for every
assertion.

"Guard passed, render wrong" is a class, not an accident. Round 9632 composed its English sentence with the number
already substituted and handed the result to T(): the translation guards passed because the key existed with rows, and
Hindi and Gujarati showed the English sentence. The rule from here: a sentence with a number keeps {n} in the key and
paint fills it, so the key stays the sentence every language is written against. When a guard says a string is
translated, that means a row exists - not that the row is the one being printed.

The same shape in a test: a fixture that leaves the page in the wrong state makes every assertion measure the wrong
thing. Round 9632's first test pressed Preview with no file loaded, so all four assertions measured the "load a file"
case and the file's own subject never ran.

9633: the deck exchange counted zero and one wrongly in one line - "skipped 0 invalid, duplicate or over-limit rows" when
nothing was skipped, and "skipped 1 ... rows" when one was. Round 9604 fixed the same two shapes in the month recap.
Three shapes now: "Ready to add {a}.", the singular, and the plural.

On your instruction not to build the three-reason split yet, I measured it: a TSV with one invalid row and two good ones
reads "Ready to add 2; skipped 1 invalid, duplicate or over-limit rows." The total is exactly right, and the three reasons
are a menu rather than a claim - nothing in the sentence says which reason applied, so it cannot mislead about the count
or about a reason it did not give. A person who wants to know why has the file in front of them; a person who wants to
know how many got in has the number. Left as one count, as you said, and this note is the "say so" part.

A measurement of the reader with a 2000-line file, and a correction to my own numbers. Wall times through the harness:
load and settle 2197 ms with five selects each holding 2000 options; typing four characters into the reader's search
3255 ms; a Next page click 405-480 ms. All three looked like a responsiveness defect until they were measured inside the
page: the reader's own input handler takes 6-25 ms per keystroke, a Next page click takes 5 ms, and the rest is
Playwright's actionability check per keystroke and per click. So there is no performance defect here, and the earlier
numbers were measuring the harness. Anyone tempted to "make the deck faster" should time it in the page first - the deck
is already fast, and the only cost worth knowing is the 2000-option selects built once per file load.

## Round 9634: five cue selects, reused instead of rebuilt

Asked to measure whether any of the five cue selects is rebuilt on something other than a file change. None is. With 2,000 cues loaded, a reader search keystroke, a reader page change, an offset apply and a language repaint each left all five untouched: a MutationObserver on `edCue262`, `czCue262`, `caOne263`, `caTwo263` and `csLine263` recorded zero childList changes for every one of those four actions. A workbench line edit is the positive control, and it rebuilds all five (2,001 records each, one per option plus the select's own batch).

That control turned the measurement into a finding. Changing one line's text does not change the cue count, and the rebuild was 2,000 `appendChild` calls per select. Measured in the page, 2,000-cue file, one line edited: 503 ms of script and 1,419 ms to settle, against 7 ms and 101 ms on a 14-cue file. On its own, rebuilding one select of 2,000 options costs 615-702 ms; rewriting its 2,000 labels in place costs 3-8 ms. A DocumentFragment does not help (650 / 632 / 615 ms): the cost is the option elements, not the appends.

`fillCueBox262` reuses the options already in the select, rewrites only the labels that differ, trims or appends the difference when the count did change, and is now called by all four refresh functions behind the five selects. After: 86 ms of script, 932 ms to settle on the same 2,000 cues.

## Round 9635 (measurement only): what the settle time that is left actually is

The paragraph above guessed the reader's row rebuild. That guess was wrong, and checking it cost one probe: with the reader card hidden the edit still took 723 ms to lay out, and with the five cue selects hidden it fell to 107 ms. The reader is not involved at all.

The cost is the native selects themselves. Each holds 2,000 options, and changing one option's label on all five costs 325-720 ms of layout, because Chrome re-lays out a select's whole option list when a single label changes. Fixed width, `contain: content` and `contain: size layout` each changed nothing (330-720 ms), so there is no cheap way to stop that layout from happening.

What that leaves is a design question, not a fix: fewer options per picker, or labels refreshed only when a picker is opened - and the second would leave the closed picker showing the old text for the edited line, which is exactly the plausible-but-wrong surface this lane keeps finding. Not built.

A narrowing of the select-fit observer was built and then dropped. It re-fitted all 100 selects on the page when one select's options changed; the narrow version fitted only the five that changed, and measured 717 / 756 / 727 ms against 750 / 857 / 871 ms on the same file. That is noise, so the saving is real but unmeasurable and the change was not landed.

## Round 9636: the G row named a key and not the state it needs

The Keyboard shortcuts list has one convention for a key that only works in some state: name the state - "T with a link open", "S with a file open", "V with a file open". The row for G did not: it read "G: jump to the Jump to time box, type a time and press Enter" with no condition, and on an empty page the key does nothing at all. Measured in the app: with nothing open, G leaves focus on the body; with a file open it lands in the preview's own jump box (`lpJump`), and with a link open it lands in `#jumpInput`. So the key was fine and the sentence was the defect - the same shape as round 6012 (Y had a second meaning the row never mentioned) and round 9218 (E had two meanings and the sheet printed one).

The row names the condition now in all three languages: "with a link or file open" / "लिंक या फ़ाइल खुली होने पर" / "લિંક કે ફાઇલ ખુલ્લી હોય ત્યારે". Round 9436's guard could not have caught it: it presses the rows that print no condition, and it loads a stubbed video first, so a row that needs something open passes whether or not it says so.

Two other things checked while looking, both clean, so nobody needs to measure them again: the shortcuts panel costs 3 ms to open and 5 ms to close on a 2,000-cue page, and the finder filters 64 rows in 35 ms with no long frame.

## One rule, four surfaces: wait for the surface to stop moving, and read only the surface you are measuring

Four probes today read a page while it was still moving, and each one gave a confident wrong answer: the ripple (still animating at 1.8 s), the reload (the 8-second default that is a sleep with a name), the toast (which keeps its last text, so reading it twice reads the same stale words), and the empty-page pass in round 9436 (a sticky bar and a status line repainting counted as the key acting, so `End` and `u` flipped between runs with no change to the code).

The rule is one sentence: wait for the thing to stop moving, and read only the surface you are measuring. The second half is the one that cost three attempts to learn. A snapshot of the whole page is not a measurement of a key; it is a measurement of the page, and every timer on the page gets a vote. The narrow snapshot - theme, language, focus, open panels, saved preferences, whether anything is playing or has a clock - settled in one pass what three wider ones could not, and it was cheaper to take.

Where this shows up next: any guard that presses a key, opens a panel or reloads a page, and any measurement of a value that a timer or an animation writes.

## The workbench undo holds

Checked while measuring the edit card, and recorded so nobody re-measures it: one edit then Undo restores the line's text and both of its times exactly, and two edits then one Undo goes back to the first edit rather than to the file. The label preview in the picker follows the text in both cases.

## Round 9638: a file of blank captions called itself an empty file

A real SRT produces this: a timing line with nothing under it, or a line that is only spaces. Measured with two files of three such cues - `tests/round9638-blank.vtt` and `tests/round9638-spaces.vtt` - the reader said "No readable subtitle lines found in x.vtt. No file is open." That is the sentence written for a file with no lines at all, and it was shown for a file whose three captions are there and blank. The person's next step is different in each case: fix the file, or type the text in.

The parser knew. Round 9610 made it count the lines it drops, and the branch that fires when nothing survives threw that count away. It counts two things now: lines dropped at all, and lines dropped with a usable timing and no text. The second count is what decides the sentence, so a file of lines that are not cues at all keeps the old one, which is true of it:

- every line dropped for having no text: "Every subtitle line in {f} has a timing line but no text. No file is open." (and the two other states, previous lines kept or another file still open)
- anything else: "No readable subtitle lines found in {f}."

Both file inputs that share this note use the same rule (the reader's and the parallel-compare card's), and the three states each read in Hindi and Gujarati.

Checked while here: the rest of the deck's cards say "No subtitle lines yet. Open a file in the transcript reader above" when a file was rejected, which is true - nothing is open - so they were left alone.

## Two sweeps that came back clean, with the numbers, so nobody repeats them

Settings, 41 checkboxes and 3 selects in the settings panel: every checkbox writes to storage when it is toggled, and after one reload all 41 came back in the state they were left in. Two selects do not survive a reload and both are right not to. `tlPal538` is the theme trial's staging control - picking a palette there changes nothing until Try and then Keep, and it is refilled from the saved look on every load. `helpSymptom` is the help card's "what is happening?" picker, which starts at the top of its list each visit. Neither is a setting, and both reset on purpose.

Customize shortcuts: the card refuses every ASCII letter, digit and symbol, and that is not a defect - it is the whole rule. The player's own handler owns those keys, and a key owned by one of the card's twelve actions swaps instead: giving "Faster speed" the D key produced "Faster speed: D - Dark theme toggle swapped with >" and both chips moved. A key outside ASCII is accepted straight away (क was taken as a new key for the dark theme toggle). I first read the refusals as a dead card, because I was pressing player keys and expecting them to be assignable - the surface was doing exactly what it says, and the probe was asking the wrong question.

## Round 9641: the copy added today, read on the page in three languages

Every sentence this lane added today was rendered through the page's own `T()` in English, Hindi and Gujarati, with a real number or file name substituted, and read as a person would: the cloze refusals (9629), the profile refusals (9631), the handout refusals (9632), the deck exchange counts (9633) and the blank-caption note (9638).

Two read wrong, both in sentences this lane wrote today:

- "This file has {n} lines, so the last line cannot be past that" was right for five lines and wrong for one: "This file has 1 lines", "इस फ़ाइल में 1 पंक्तियां हैं", "આ ફાઇલમાં 1 પંક્તિઓ છે". The number was filled at paint, which is exactly why the guard passed and the page did not - the same lesson as round 9632's guard-passed-render-wrong. The handout picks a singular sentence now when the file has one line, the way the deck exchange and the profiles card already do.
- The deck exchange's Gujarati plural row read "2 ખોટી, બેવડી કે મર્યાદા બહારની પંક્તિ છોડી": plural adjectives on a singular noun, and different words from the singular row beside it. It reads "2 અમાન્ય, નકલી કે મર્યાદા બહારની પંક્તિઓ છોડી" now.

Everything else read correctly and was left alone, including the three states of the blank-caption note and both Hindi and Gujarati plural verbs.

## Round 9642: every {n} sentence in this lane, rendered with a 1 in it

The method, since this class has now cost two rounds: pull every translation key that carries {n}, {a} or {b} out of the source (307 of them), render each through the page's own `T()` with the placeholder filled with 1, and look for a plural that a one would sit in front of - "1 lines", "1 cards", "1 rows". 106 of the 307 do produce one, because the key is the plural half of a pair.

The question is never the key, it is the caller: does it choose the singular key when the number is 1? In this lane it did everywhere except one. `Imported {n} cards` was called with no singular branch, so importing a one-card file said "Imported 1 cards" - and Hindi and Gujarati said the same thing in their own plural ("1 कार्ड लाए", "1 કાર્ડ લાવ્યા"). It reads "Imported 1 card" / "1 कार्ड लाया" / "1 કાર્ડ લાવ્યું" now.

The rest were already right, checked by reading the call rather than trusting the name: the reader's line count and page count, the three "lines with no text / start after the video ends / end before they start" counts, the cards count, the copied-shortcuts count, the note word count and the subtitles-loaded line count all pass their own singular key to `__vpCountLine` or a `=== 1` branch. Those are recorded so the next sweep can start from the caller question instead of from zero.

## Round 9643: zero, rendered and then asked about

The {n} sweep has a second half: render each sentence with a 0 in it, then ask the caller whether a zero can reach it. In this lane the zeroes are mostly unreachable, and deliberately: the shortcut finder shows "No shortcut matches that" instead of "Showing 0 of 64", a file with no usable lines is refused before it can be counted, and the reader's three line-fault clauses are only added when their count is non-zero.

One reached the page. The recall card's count line had a sentence for one card and a sentence for many, and none for none, so an empty deck showed "0 cards" above an empty list - the same shape as the deck exchange's "skipped 0 rows" from round 9633, and the card already had the right sentence for the state ("No cards yet. Add your first question above."), which is what its own list says.

On the grammar question, since Hindi and Gujarati do not treat zero the way English does: the rule this lane follows is that a zero count is not printed at all, so there is nothing for a language to inflect. Where a count can legitimately be zero, the sentence is the "none yet" one; where it cannot, the caller guards it. That is one rule to state and one state to test per card, rather than a per-key decision about singular and plural at zero.

## The one-line file, walked through the deck

The other half of the blank-caption state: a file that is open and has exactly one line. Loaded `round9641-one-line.vtt` and read every card's own status and hint text on the page, looking for a card that claims there is nothing there or asks for something the file cannot give.

Nothing was wrong. The reader says "1 line · page 1 of 1" and names the file; the workbench, handout, cloze, profiles and deck exchange say nothing about the line count until asked; the parallel-compare card asks for a second file, which is true. A scan for the phrases that would give a wrong state away - "no lines", "open a file", "at least two", "both files", "no cue" - returned only cards about other things: the local player's own "Open a file first" for a media file that is genuinely not open, the gallery's "save at least two frames", the queue's "add a second media link". None of them is about subtitles.

The singular in the reader's own status is the part that would have broken first, and round 9641's fix is what makes it read "1 line" rather than "1 lines".

## Round 9646: the cloze card refused a word that was in the line

The phrase was looked for with `indexOf`, so a caption reading "The Quick Brown Fox jumps." answered "That word or phrase is not in this line" to "brown" and to "quick brown". Both are in the line. A person typing a caption word types it in lower case, and a refusal that points at a word sitting right there is the worst kind: it sends them to check the one thing that is not wrong.

The search folds case now, and the answer keeps the line's own spelling rather than the typed one - hiding "brown" in "The Quick Brown Fox" answers "Brown", because the card is about the caption's text, not about the keyboard. A word that really is absent still says so.

Found by pressing the card with seven spellings of one caption and reading the preview box rather than the toast: the toast keeps its last text, so a stale "not in this line" sat under a preview that had in fact been built. The box is the surface that answers the question; the toast only announces it.

## Round 9647: the count line said the empty sentence twice

Found by looking at the card instead of at the string: at 320 px with larger text on and the page in Hindi, the recall card printed "अभी कार्ड नहीं हैं. ऊपर पहला सवाल जोड़ें." twice - once where the count line sits and once in the list below it, which has always carried that sentence for an empty deck. Round 9643 had replaced "0 cards" with the sentence and left both on the page, so a fix for a count of nothing became a stutter.

The rule from 9643 applied one step further: a zero count is not printed at all, so the count line is hidden when there are no cards and the list's own sentence is the only one. Nothing is said twice, and a deck with cards in it shows its count line as before.

The rendered check is the part to keep: the string was right in all three languages and the card was wrong on the page. 320 px, larger text, Hindi, screenshot, read.

## Round 9648: the reader said "no file is open" twice

The notice from round 9638 ended with "No file is open." and the file-name line directly above it already said "No subtitle file loaded." At 320 px with larger text that is a whole line spent saying the same thing twice, and the line a person reads first is the one naming the file.

The name line keeps its sentence; the notice drops its state clause, but only where the name line is saying it - that is, when nothing was open before. With another file still open the notice keeps its clause, because the name line names the file that stayed and the notice is the one saying the new one changed nothing. Both states are asserted now, so the shorter sentence cannot spread to the case that needs the longer one.

Same rule as the stutter on the recall card: the card is not allowed to say the same thing twice, and the surface that answers the question keeps the words.

## Round 9649: Apply said the line was updated when it was not

Opening a line in the workbench and pressing Apply without touching anything said "Line updated. Save VTT to keep your changes." Two claims, both false: the line was not changed, and the file was not marked edited - measured by asking for another file straight afterwards, which raised no unsaved-edits warning.

It says "Nothing changed on this line." now, and a real edit still says the line was updated. The check is a comparison of the cue's own start, end and text against the form, so it costs nothing and cannot drift from what the form shows.

Found by pressing every button in the caption cards with a file open and no video, and reading what each one said. Two of them said nothing at all (Previous page and Next page on a single-page file, which is right), and one said something untrue.

## Round 9650: an off-screen picker was taxing the whole page

Round 9635 ended with "the remaining cost is Chrome's native select layout and it cannot be fixed without a design change". That was true of the edit path and it was too broad a conclusion. Measured again on a 2,000-cue file, typing in the reader's search box cost 292-412 ms a keystroke with the four picker cards in the layout, 21-33 ms with them hidden: every reflow anywhere on the page re-lays out each picker's 2,000 options, so a search box at the top of the page was paying for four pickers far below it.

The cards are off screen in exactly that case, so `content-visibility: auto` on the four cards that hold a picker (with `contain-intrinsic-size` so the page height does not jump while one is skipped) keeps them out of layout until they are scrolled to. Typing costs 75-194 ms now, and the rest of that is the reader's own rows, not the pickers. What the note above got wrong was the word "cannot": the layout was unavoidable, the *page* paying for it was not.

Checked: the picker still holds all its options and is laid out when its card is scrolled to, 9634 and 9558 pass, and the guards pass.

## The trade in round 9650, written down so nobody removes it

`content-visibility: auto` keeps an off-screen card out of layout, and it also keeps its text out of the browser's find-in-page until it renders. That is worth writing down because the next person to read that CSS will wonder what it broke.

What it can cost here is small, and it was checked rather than assumed. Those four cards hold cue pickers, and find-in-page does not search the text of an `<option>` - it never could find a cue inside a picker, before this change or after it. What stops being findable while a card is off screen is the card's own words: its title, its description, and its status line, 47 to 64 words each. Four cards, roughly 220 words of headings and hints, unfindable until the card is scrolled to on a page that is already thousands of lines long. That is the trade, and it is the reason to keep the rule rather than to take it out.

## Round 9651: every card but the reader, and why not the cards that hold cue text

Main asked for the wider skip with one exclusion - nothing showing the person's own subtitle text - and that exclusion turned out to be the same cards as the win, so it was measured before anything was changed.

Cards holding cue text, found by loading a file with a distinctive line and asking the DOM which cards contain it (as text, in an option, or in a field): transcriptCard261, subtitleEdit262, cloze262, calibration263, structure263, wordOrder263, listeningCard261, and parallel262 and handout263 in their own states. Typing in the reader's search box on 2,000 cues:

- no card skipped: 303-417 ms a keystroke
- the four picker cards skipped (round 9650): 93-166 ms
- every card except those nine skipped: 284-381 ms - the whole win back, because those nine are the four pickers
- every card except the reader skipped: 46-208 ms on a loaded box

The exclusion protects nothing findable. Cue text in those cards lives in option lists and textareas, and the browser's find-in-page never searched either - so skipping them takes away no search the person could have made, and costs the entire gain. The reader is the one place a person reads and searches their captions, and it is never skipped: `details.r239-card` carries the rule, `#transcriptCard261` turns it back off.

The lesson for the next agent is in the numbers, not the rule: if you exclude the picker cards to be safe, you get 284-381 ms back and the round was for nothing.

## Round 9652: the reader's rows are reused, not rebuilt

The last big cost in the reader's search box was the rows themselves: 40 of them rebuilt on every keystroke, 34-109 ms of layout, against 0 ms for updating rows where they stand. They are a fixed pool now - the paint rewrites each row's time, its text span and its highlight, and only the rows the page needs are in the list at all.

Two numbers for the whole chain on a 2,000-cue file, typing in the search box: 303-417 ms a keystroke before round 9650, 46-208 ms with the cards skipped, 2-22 ms now. The row rebuild was the largest single piece of it.

The two things an in-place update gets wrong, and the reason the span is a fresh node on every paint: a row that stops matching must not come back wearing its old highlight, and a row that is highlighted must still run its own line when clicked. The handler is bound once, to the pooled button, and reads the row's own index at click time; the span is rebuilt each paint so the highlighter cannot leave a mark behind. Both are asserted in the test, the click by checking that the line it plays is the one under the pointer.

## Round 9653: one select changing fitted every select, and what is left of it

The fit pass was narrowed in round 5540 to fire only when a select's own options changed, but the pass it scheduled still measured every select on the page: about a hundred getComputedStyle reads and a hundred min-width writes, each write invalidating the layout the next read needs. On a 2,000-cue transcript that pass was the deferred frame after applying one line's text - 450-593 ms before, 277-339 ms now that only the changed selects are fitted.

Two bugs came out of the narrowing, both caught by tests that already existed plus one new one:

- returning at the first changed select in a mutation batch left four of the five pickers unfitted, because an edit changes all five at once. Every select the batch touched is queued now.
- a select that arrived inside a panel that was still closed was no longer handed to the reveal observer, so nothing would ever fit it when the panel opened. The pending path does what the full pass does: observe the hidden ones, fit the visible ones.

What is left of the ~300 ms is not the number of selects any more, it is one forced layout: reading a select's width inside a card that `content-visibility` is skipping forces that card to render, so the fit pass undoes the skipping for the cards it touches. The next round here is to leave off-screen cards' selects alone and fit them when the card comes into view, using the same observer the collapsed panels already use. Written down rather than attempted, because it changes when a select gets its width and that wants a full slot.

## Round 9654: the deferred fit, measured and left out

The round 9653 note named the next step: stop the fit pass from measuring a select inside a card that `content-visibility` is skipping, and let the reveal observer fit it when the card is actually on screen. It was built and measured, and it is written down here rather than landed.

What was built: the mutation observer no longer calls the fit pass for a select whose options changed. It splits the batch into selects that arrived (fitted at once, they were just inserted) and selects that changed (handed to the same IntersectionObserver that the collapsed panels already use), so a changed select in a skipped card is fitted when the card comes into view.

What it measured, on a 2,000-cue file, applying one line's text: 450-593 ms of deferred frame before round 9653, 277-339 ms after it, and with the deferral one frame of about 306 ms with no separate timer frame. The work does not disappear, it moves into the frame where the card is rendered - which is the frame that has to render the card anyway. That is a fair gain, and small.

Why it is not landed: two tests that predate this round promise something the deferral breaks. Both append a select at the bottom of a long page and expect it measured and given its width within 700 ms - once when it appears, once when its options change. Under the deferral a select that is off the bottom of the page is not measured at all until it is scrolled to. That is the intended new behaviour, but it is a change to what the page promises, and the only way to keep those two tests green is to rewrite what they assert. Rewriting a promise to fit the code that broke it is the shape of a weakened test, so the code was reverted instead.

The next agent who wants this has to decide the promise first: is a select's width something the page owes the moment its options change, wherever it sits, or only once the person can see it? If the second, say so in the test that asserts the first, in the same round, and then the deferral is a small commit.

Parked, with the reasoning, so nobody rebuilds it: the promise stays as it is and the deferral is not built. "Fitted before the person can see it" is the better rule, but the measurement says the work moves rather than disappears - 277-339 ms of deferred frame becomes one frame of about 306 ms. Rewriting two tests' stated promise to buy a rearranged frame is a bad trade, and a promise rewritten for a small gain is how promises stop meaning anything. Revisit only if the fit pass becomes a measured problem somewhere else, and then with a number that makes the case on its own.

## A sentence change carries its pins, in the same commit

Written into every lane's notes at main's instruction, because it is not one lane's lesson.

A test that pins a sentence a person reads - a line's wording, a figure's format, a label - is part of
that sentence. When a round changes the sentence, the tests that pin it must be restated in the same
commit. Nothing else re-runs them: a lane's battery is built by grepping for the words it is about to
change, and the nightly that would catch the rest has been starved for days. A pin left behind does not
fail loudly in that round; it sits red until somebody happens to run it, and by then the red looks like
a defect in the app rather than a sentence that moved.

The sweep that found the ones below is standing in for the nightly. Measured by running each test, then
reading the app to decide which side was stale:

| Pin | Moved by | What it pins now |
| --- | --- | --- |
| `round3420-goal-line-true-time` | 9001 renamed the line "Today:" to "Today's goal" | the daily figure, unchanged |
| `round9001-the-goal-line-names-its-question` | 9043 made the shared formatter floor, so the card's Today line stopped rounding | "Today: 59 min" over "Today's goal: 59 min / 1 hr (99%)" |
| `round3431-weekend-line-agrees-with-its-numbers` | 7515 and 9043 made the averages floor, so 47.6 min prints 47 | the tie rule 9611 added: no percentage between figures that print the same |
| `round3434-daily-average-spans-the-days` | 8544 named where the span starts | "10 days since Dec 5, 2026" |
| `round3399w4-badge-chip-targets`, `round3400w4-month-arrow-targets`, `round3401w4-badge-label-big-text` | 8387 raised badge chips to 44 px and gave narrow chips a 44 px minimum width | not yet restated - a11y lane |

Two lessons the table already carries. One round, 9043, left two pins behind by changing one shared
formatter, which is the cheapest way to break several tests at once. And 9001 is on both sides of the
table: it moved a line and restated its own test while leaving round3420's behind, which is exactly the
shape of the gap - the round knows which line it changed, and the grep that would find the other pins
is one command away.

A test that pins a sentence should also be honest about which part of it is the subject. round3434
exists to check that the daily average divides by the days the totals span; the day count and the date
that follows it are both part of the sentence it reads, and asserting the whole sentence is stronger
than asserting the number alone.

## The red tests on main, with a verdict each

A sweep of the lane's non-browser tests against main found nine red. That is worth more than any single fix, so
each one is written down here with what it turned out to be. A red that has been classified tells the next agent
whether to trust the suite; a red that was only fixed tells them nothing.

- **round 8539, translation rows: real, fixed in 9664.** A Gujarati sentence carried the Devanagari vowel sign
  U+0940 where the Gujarati U+0AC0 belongs, in the word for "save". The row is fixed and the test now runs in the
  prepush gate, so the next one is caught on the merge.
- **round 3204, caption parser on a "<" flood: stale subject, replaced in 9665.** The rule (a file of 300,000
  "<" characters must not freeze the page) is still true. The test read the parser out of index.html by its exact
  first line, that line grew a dropped-cue count in round 9622, and the parser then grew past one line - so the
  test found nothing, threw, and reported the parser as broken. The rule is now checked where a person meets it:
  tests/round9665 hands the file to the app's own caption reader and requires an answer in bounded time.
- **round 3205, own-subtitle and search parsers on a "<" and "{" flood: stale subject, replaced in 9666.** Same
  shape: the test slices the parser source between two marker lines and evals it, and the slice now calls a
  helper (`unesc314`) defined outside it, so the child died before reaching any parser. The rule is checked
  through the own subtitle file input now: 300,000 "<" takes 3.2 s and 300,000 "{" takes 3.6 s on this box, both
  bounded, one cue each. A single file carrying both takes about 11.8 s - not a quadratic blowup but the cost of
  escaping 600k characters through the DOM. Worth knowing, not worth fixing: a 300 KB caption cue is already a
  pathological file, and the fix would be a byte-level unescape rather than the textarea.
- **round 1167, 1175, 1183, 1287, 3167, finder rows for specific buttons: stale subject, replaced in 9667.** All
  five were one-line checks that index.html still contains a feature row written out in full, keywords and all.
  The rows still exist and the controls still exist; the keywords were rewritten when round 9410 gave every row
  the phrases a person actually types, so the checks failed while the finder worked. They are replaced by one
  guard that finds each row by its name and its selector, requires the selector to be a real control, and
  requires the row to carry searchable words - the rule, not the wording. It runs in the gate.
- **round 354, finder anchors: not red at all - my sweep's timeout, not a defect.** It passes in 35 s, and the
  first sweep killed every test at 25 s. It is a false red I made, and it is worth writing down because the same
  mistake would have sent the next agent to repair a working test.

## The sweep, finished

All 651 non-browser tests matching this lane's words were run against main with a 45-second budget each. After the
seven fixes and replacements above, every one passes. The nine the first sweep reported were one real defect, seven
stale tests and one false red, and the false red is the lesson: a sweep that kills a slow test reports it as broken.

Two of the 651 are slow and need their own budget, so nobody reads them as red again:
tests/round354-finder-anchors.test.cjs takes 35 s (it does a full-string `split`/`join` of the 10 MB source once
per anchor - 1,337 of them), and tests/round9022-english-phrases-in-translations.test.cjs takes about 62 s. Both
read index.html and both could be made fast enough for the gate; 354 in particular is a one-regex change. Not
done here, because the gate is already at 4.9 s and neither is a user-visible defect.

The lesson is the same one the store guard taught: a test that reads source by its exact shape is a test with an
expiry date, and nothing tells you when it passed it. The ones that survive are the ones that drive the app.

## The shortcut sheet and the caption card at 320 px, in Hindi and Gujarati, with larger text

Measured on the rendered page, not read off the source: with "larger text" on and the window at 320 px, the
shortcut sheet's card is 26..294 px wide and nothing inside it overflows that box in either language; the caption
card is the same. 94 key caps in each language, and no two of them overlap on the same line.

One thing that looks like a defect and is not, so nobody chases it: an element screenshot of the sheet shows the
sticky feature band and the floating volume and sleep pills painted across the list. Those are `position: sticky`
and `fixed` elements over the viewport, so they appear over any element box Playwright captures - they are not
inside the card and they do not overlap it for a reader. A viewport screenshot taken while scrolling is the honest
check, and it shows the band where it belongs, at the top.

Also checked and correct, because a low-resolution crop made it look wrong: the band's Gujarati label reads
"પ્લેયર પર સીધા જાઓ" for "Skip to the player", not the "લેયર" (layer) it looked like.

## Two readers, one file

When two surfaces parse the same file, their notices about what they lost have to agree. Round 9678 found the
transcript reader saying "Skipped 1 subtitle line" while the own-subtitle row beside it said "(2 lines)" and
nothing more, on the same file: one of them was hiding a line the person's captions had. Either both name what
they dropped or the difference is a bug, not a wording choice.

## The app said it did something it did not

This is the class worth hunting deliberately, because nobody reports it: the person assumes they misclicked. Three shapes have now cost rounds in this lane, and each one hides behind a correct-looking note.

1. **A claim before the write.** The note is printed, then the write that it describes happens (or does not). Round 8245 on the downloads list, round 9315 on the Recently removed bin: "Bin emptied" over a refused write, with the rows still in storage.
2. **A claim after a swallowed no-op.** The action runs without an exception, changes nothing, and the note is printed anyway. Round 9316: saving a playlist refilled the list from the merge's own copies, so the Undo's playlist object was detached; pressing Undo edited a detached object, wrote nothing, repainted nothing, and said "Playlist restored". The measurements that pinned it: the Undo button's own title named the right note, no setItem was attempted at all, and the card's first cover never moved.
3. **A claim after a refused write on a path with no guard.** The guard exists on the forward action but not on its Undo (round 9316's first attempt at the playlist undo, and the playlist Undo family generally).

How to find them:
- Grep for the shape `x.length = 0; merged.forEach(p => x.push(p))` and for `x = merged.x` in every store. Each one detaches every object a card or an Undo closure is holding. Playlists had it twice (the save path and the cross-tab listener); the library store replaces its four arrays with merged copies, which is safe for Undos that assign the property but not for a closure that mutates a row in place.
- Ask of every toast with a done message: which write does this sentence describe, and what tells the caller it landed? `saveLib()` sets the shared refusal flag the Undo helper reads; `savePlaylists()`, `binSave()` and the per-file stores did not, so their Undos claimed success over refusals.
- Ask of every control: what does it change in the store, and can that change be lost by a merge that runs between the capture and the use?
- Measure before building: the playlist undo looked like a refused-write bug and was actually a silent no-op. One probe with the store instrumented (count the setItem attempts) separates the two.

## The gate's --commit flag needs a two-step landing

`scripts/prepush-check.sh --commit SHA` refuses any file the worktree changed that the commit does not carry, which is the right check - round 549's commit body promised an allowlist test the commit did not carry, and the gate passed because it inspected the worktree. It cannot be enforced in this lane yet, and the reason is mechanical, not a matter of discipline:

- Before the commit exists there is no sha to pass.
- `commit_patch.py` creates the commit through the API and merges it in the same call, so after it returns, origin/main is the merge commit and the gate's base check ("origin/main must still be the commit the patch was applied on") can never pass again.
- Run on the commit's own tree instead, and the gate correctly refuses the untracked test files this lane keeps for later rounds, and refuses a detached worktree outright because it differs from current main by every other lane's files.

What this lane does instead: `commit_patch.py` prints the commit's own file list from the compare API, and the run checks it against the exact paths the round depends on - the patch module, the test path, and any doc it edits. That is the same fact `--commit` reads, and it is stronger in one respect: the run knows which files it needs, while the gate only knows what changed.

The change that would let the flag be enforced: a two-step landing tool - create the commit, run the gate with `--base <parent> --commit <sha>` while the tree is still that commit's tree, then merge only if it passes. That belongs to whoever owns the landing tool, not to the lanes that call it.

## Three more realistic checks that came back clean

- The local player's own subtitle row reads every format it offers: .lrc, .ass, .ssa, .srt and .vtt all loaded with
  the right line counts (3, 3, 2, 6, 2 on the files this lane keeps), so the third subtitle path is not behind the
  other two after rounds 9675 and 9676.
- A UTF-16LE SRT with a two-line cue reads in both surfaces, the two lines are both there, and the overlay keeps the
  line break between them. Pinned in tests/round9681 with the file it was measured on.
- The reader's search finds a cue in Devanagari, in Gujarati and in Latin, and folds case for the Latin one. The
  folding does not touch the marks in the other two scripts, which is the way a naive fold would break them.

## A zero-length cue is not a backwards one

Both subtitle rows said "1 line ends before it starts." for a file whose line had end equal to start. The rule that
counts these lives once (`__vpShapes9230` for the browser's cues, the parser's own counters for this row), and it
lumped `end <= start` into one number, so the sentence both surfaces share named the wrong fault. Split into `back`
(end before start) and `zero` (no length at all), with a sentence of its own in English, Hindi and Gujarati. The
fixture is a realistic file: three ordinary cues with a zero-length line in the middle.

Two things the same hunt turned up and this round did not fix:
- A file whose cue ends past 48 hours is read by the own row and refused by the reader (`b <= 172800` in its parser),
  which then says "No readable subtitle lines found". A 99-hour timestamp is not a file anyone has, so the cap stays;
  it is written here so the next person does not read the disagreement as a bug in one of them.
- A block whose timing line is a single arrow (`00:00:01,000 -> 00:00:03,000`) is counted as a lost line by the reader
  and by nothing in the own row, because that row only counts a timing-less paragraph after it has seen a cue, and a
  typo like this usually sits in the first block. That is the next round.

## The single arrow

A timing line typed with one arrow (`00:00:01,000 -> 00:00:03,000`) is dropped by both subtitle surfaces. The reader
counted it; the own-subtitle row did not, because its "stray paragraph" count only fires after the first cue has been
seen (a guard added for .ass headers) and a typo like this usually sits in the first cue. The row now looks for a
broken arrow in the block and counts it as a timing it could not read, with its own sentence, in English, Hindi and
Gujarati - a stray paragraph keeps the older "had no timing" sentence, and an .ass header is still not counted.
Fixture: the typo in the first block, and the same typo mid-file behind a WEBVTT header.

## The note one press behind

F6, F7 and F8 raise a note with the new subtitle timing. The notes carried no kind, so the note queue treated every
press as a different message: tap F7 twice and the note said "+0.5 s" for a second and a half while the readout beside
it already said "+1.0 s". Round 9281 fixed exactly this for the other help keys by giving them a kind; these three were
missed. They share `kind: "subsync"` now, so a repeated press replaces the note in place. Found by pressing the keys
rather than reading them: the sheet's wording was right and the code was right, and the two surfaces disagreed anyway.

## "More actions" said the English word twice

The row read "और एक्शन" / "વધુ એક્શન" - "action" written in Devanagari and Gujarati, which is the English word in
another script rather than a translation. The row is shared by two controls: the fold summary over the statistics
actions and the playlist menu button's accessible name (the visible chip says "More", the aria-label says this row plus
the list name). Both now read "और विकल्प" / "વધુ વિકલ્પો". round3466 was red on the old wording before the change and
green after; its other assertions (which actions fold, the head height, the wide layout) did not move. Checked by
reading the three surfaces in both languages after the change: the fold summary, the playlist button's aria-label and
the playlist menu's aria-label.

## The caption note one press behind

Pressing C twice at a person's pace left the note reading "Subtitles off" for a second and a half while the track was
already showing again and the chip said "Subtitles: on". Measured before changing anything: the toggle fires once per
press and the track mode is right within one frame, so this was a note queued behind the first one, not a double
toggle. The four places that announce this state - the captions chip, the track row's off chip, the C key's fallback
and the own-subtitle row's chip - now share `kind: "subtoggle"`, so the note on screen describes the state the chip is
in. The own row's load note stays on screen until something replaces it, so its note behind a load note is a different
question and the test checks the state there instead.

## 6500 lines, 6000 loaded, nothing said

The own-subtitle row keeps the first 6000 cues and dropped the rest in silence: a 6500-line file read "Subtitles
loaded: x (6000 lines)" with 500 lines gone. The transcript reader, given the same file, says "Only the first 2000
subtitle lines were loaded." - two surfaces, one file, one of them silent. The row now says the same fact in its own
sentence, placed before the shape counts so the line reads as an explanation of the number above it, and a file under
the cap says nothing. The caps themselves differ (2000 in the reader, 6000 in the row) and that is left alone: each is
announced now, which is what was wrong. Fixture generated in the test rather than kept in the repo, since the point is
its length.

## A false lead worth writing down: the caption that looked too small on load

With Large chosen and remembered, a file loaded after the page had already painted drew its caption at 14.2 px instead
of 18 px, and the chip said Large. It read like the stored size never being applied to a newly built overlay. It is not:
the fit pass from round 9272 shrinks a line that cannot fit the picture, down to half the chosen size, and a 240
character caption in a 151 px tall picture at 320 px wide is exactly that case. Measured with a short line, the same
load draws at 18 px, the size the chip names. Two edits were made and reverted on the way (applying the stored size at
the load, then at the overlay's creation) - neither changed the reading, which is what sent me looking at the fit pass.
Checked with big text on at 320 px and lines of 18, 240 and 480 characters: all three stay inside the picture frame.
No change to the app this round.

## An expectation that is only true on a Saturday is a red that manufactures itself

Round 7531 seeded "today, three days back, six days back" so that one day sat inside the calendar week and
another outside it, and asserted the split a Friday produces: 30 min rolling against 20 for the week. On
a Tuesday the same seed puts a different number of days inside the week, so it read red against an app
that was right. Round 8508 did the same with three expectations in a row - "This week: 2 hr" is six days
of a week, "same as last week (N days)" only carries a note when the comparison covers fewer weekdays
than the week so far, and "100% more than last week" does not follow from ten equal days at all. Both
were found by the lane snapshot, not by the suite, because the suite's red only appears on six days out
of seven.

The rule: a date-dependent expectation is the same class as a timeout ceiling that manufactures reds. It
is not the app, and it is not even reliably a red - it is a test whose verdict depends on when it ran.
Place the seed against the calendar (this week's Monday, today's weekday) and compute the expected
figures from the same dates inside the test, so the case holds on every day of the week. If a fixed
number is genuinely part of the point, pin the clock instead of the seed.

## A test that hangs has not failed, and a commented-out function still parses

Round 9620 changed eight toast calls in the watch stats panel. The patch script that applied it built the five line
comment above them with a raw string, so the comment's newlines were written as literal backslash-n: the comment and
the `function statsCsvPaint() ...` line that followed it ended up on one line, and the function was commented out.
statsCsvPaint is called while the page boots, so the page threw before it set `__vpMainOk325`, and the harness waits
on that flag for two minutes. Every browser test that touched the page then hung instead of failing: 3486 sat for 105
seconds with no assertion, and it looked exactly like a loaded box, especially because a run of the same test on
unpatched main finished in 30 seconds in the same minutes.

Two checks, in this order, before blaming load for a hang:

1. A browser test that hangs with no assertion has not failed. Open the page once and read `window.__vpMainOk325`.
   Unset means the page never booted and no amount of waiting will help. A single boot probe against the clean file
   and against the patched file settles it in one run, and the taps that answer in the same frame show the fix too.
2. Print back any comment a generated patch script inserts, and read it. The prepush gate parses every inline script
   block, and a commented-out function parses perfectly well: the gate said OK 99 blocks while the page could not
   boot. The gate cannot see a page that throws, so the region the script touched gets read by eye before the commit.

Round 9619 is the mirror case and is worth keeping beside this one: there the app was right and the test read the
toast one frame too early, because the toast queue shows one note at a time. Same symptom (a hang or a wrong
sentence), opposite cause. Which of the two it is comes from one probe that reads the boot flag and the note, not
from a longer timeout.

## A comment is not a lost caption

A WebVTT file from a converter carries a header with Kind and Language, NOTE comments and often a STYLE block. The
own-subtitle row counted each of those as a caption that had lost its timing: a two-cue file with two comments read
"Subtitles loaded: notes.vtt (2 lines) 2 lines had no timing and were left out." Nothing was left out. The reader has
skipped NOTE, STYLE and REGION since round 9622 and said nothing on the same file - the two surfaces disagreed, and the
row was the one that was wrong. The row skips them by the same rule now, and a stray paragraph between cues is still
named as a lost caption. Fixture: a converted .vtt with header lines, a NOTE before the first cue, a NOTE between the
cues and a STYLE block at the end.

## Coverage: the shapes that came back clean

Probed against the app, not the source, and nothing to fix. Written down so the next agent does not re-probe them:

- .ass with [Script Info], a [V4+ Styles] block (Format and Style lines), a Dialogue and a Comment event: 2 cues in
  both surfaces, no invented losses. round9676's own .ass fixture still reads 3 in both.
- .lrc with [ar:], [ti:], [offset:-500] and a chorus line carrying two stamps: 4 cues in both, the offset applied, and
  the only note was the correct "1 line starts after the video ends".
- .srt whose caption text itself contains "-->": both surfaces read both cues with the text intact - the block
  splitter is not fooled by an arrow in the words.
- Unnumbered cues, every cue numbered "1", mixed CRLF and LF in one file, mixed dot and comma millisecond separators,
  extra blank lines between cues: all read correctly in both surfaces, no notices.
- A cue whose text is only tags (<i></i>, an empty <font>): both surfaces agree - 1 cue loaded, 2 named as having no
  text, each in its own words.
- The sync row's typed box: 12.3 with Enter applies +12.3 s (Enter works, not only the Go chip), 90 clamps to 60.0 s,
  "abc" leaves the shift alone.
- The reader's current-line chip with a filter that matches nothing: it clears the search and brings every row back.
- Latin-only visible text on Hindi and Gujarati pages, in the subtitles panel, the shortcut sheet and the transcript and
  own-subtitle cards: only file names, the fixture's own Latin cue text, "PiP", the units "12 kHz"/"1 kHz" and the
  Nightcore preset name. Nothing untranslated.

## One card, two rows, one character apart

On a Gujarati page the finder offered the shortcut sheet twice: the hand-written feature row read "કીબોર્ડ શૉર્ટકટ" and
the row built from the card's own heading read "કીબોર્ડ શોર્ટકટ" - one character apart (ૉ against ો), so the finder's
label-based dedupe could not see that both name the same control. The heading's row was the odd spelling; it now uses
the form the feature row uses, and the Gujarati finder lists 5 rows for that card where it listed 6, matching Hindi's 5.

Written down with a caveat: I could not get a test to go red on the old spelling. A guard that reads the finder and
counts rows named the heading passes either way, because the heading-built row only appears in some states of the
palette (it was there in the probe that found this and not in the test's own flow). The evidence for this fix is the
before/after probe - six rows for the Gujarati card, then five - not a failing test.

## A file picked while the captions are off

Picking another subtitle file used to turn the captions back on. The off choice is the person's decision and picking a
file is not the same as asking to see it - the rule round 5958 settled from the other side (hiding is not a way to get
rid of the file). The choice is kept now, and because a file that loads with nothing on screen reads as a failed pick,
the track row says "Subtitles loaded: x (n lines) Captions are off. The Subtitles chip turns them back on." - so
nothing is silent and nothing is overridden. The off state has to be read at the top of the file input's change
handler: clearSub() resets it before the new track is built, which is why the first attempt at this changed nothing.

On the Gujarati ૉ against ો find: the guard that could go red on it would have to drive the palette into the state where
the heading-built row exists. It appeared in the probe that found this (all details open, then Ctrl+K) and not in the
test's own flow (Escape, then Ctrl+K), which is why the test passed with the old spelling in place. That state
difference is the fact to start from; the before/after probe - six rows for the Gujarati card, then five - is the
evidence for the fix until then.

## Four reds that were one stale expectation

round7368, round7369, round7451 and round7452 all matched the note with /pinned videos were kept/, and all four were red
on main. Round 9565 (commit 1aa7361, "one word, one pinned video") made that count singular when one row is kept - "1
pinned video was kept" - and updated the code and the translation rows but not these four guards, so they were looking
for a sentence the app no longer writes for that case.

Settled before touching either side: the note has never named the kept video. `git log -S "pinned video was kept"`
shows the singular branch arriving with 1aa7361, and the plural string was the only one at the commit that wrote these
tests (7 occurrences). So nothing regressed and no behaviour was lost - the four guards were reading a sentence that
changed for a good reason. Each now accepts either form, and all four pass. Whether the note should name the kept video
instead of counting it is a product question for main, not a bug these tests found.

## Own subtitles off, the same rule one row down

A file picked while the person's own subtitles were off turned them back on, exactly as the track row did before round
9692. The off choice is kept now, the overlay stays hidden, and the row says "Subtitles loaded: x (n lines) Your own
subtitles are off. The Own subtitles chip turns them back on." Pressing that chip shows the new file's line, not the one
from the file it replaced - which the test pins, because a stale overlay behind a hidden element is the kind of thing
that only shows up when someone turns it back on.

## Decision: a tidy-up note counts the pins it kept, it does not name them

main settled this on round 9693 and the reasoning is worth keeping: every other tidy-up note in that area counts
("Removed quick opens: 1 · 1 pinned video was kept"), so naming the video in one of them would make that one the odd
note out; and a person clearing watched videos needs to know nothing was lost, not which row survived - the pin is still
there to look at. Do not reopen it.

## Pattern: when a round changes a sentence, its guards are part of the round

Round 9565 made "1 pinned videos were kept" say "1 pinned video was kept", updated the code and the Hindi and Gujarati
rows, and left four guards matching the old shape - round7368, round7369, round7451 and round7452, all red on main and
nothing catching it but a battery. Any round that changes a sentence should grep the tests for that sentence's shape in
the same commit. The plural-to-singular case is the easy one to miss because the words are almost the same.

## Coverage: the off-state thread, and four more shapes checked clean

- The remembered subtitle shift is recomputed for a new file, not carried as a stale count: after a -5 s shift removed 2
  cues from one file, loading another said "Cues removed before the start: 1 (Remembered for this video.)" - the number
  belongs to the file that is open now.
- The reader's paging on a 2000-line file: "2000 lines · page 1 of 50", 40 rows a page, Prev disabled on page one,
  Next walking to page 2 with the right rows, and a one-line search reading "1 line · page 1 of 1" with both chips
  disabled.
- The caption-clip builder still reads a loaded file while the captions are off (the cues exist whether or not the track
  draws), so round 9692's off state did not break it.
- The shortcut sheet's find box keeps its query, its filtered rows and its count across closing and reopening the sheet,
  and its copy chip relabels itself to "Copy the matching rows" while a query is in the box.
- Both new sentences render correctly at 320 px with big text on a Hindi page: the track row reads "सबटाइटल लोड हुई:
  round9681-hindi.vtt (3 लाइनें) कैप्शन बंद हैं. "सबटाइटल" चिप उन्हें फिर चालू करती है." in three lines, scrollWidth equal
  to clientWidth, no clipping.

## Fetching main in this box

A bare `git fetch origin` pulls every lane branch and does not return - two 30-second timeouts killed a landing
mid-flight. Fetch main by name, which keeps the full history and returns in about a second:

    git fetch origin +refs/heads/main:refs/remotes/origin/main

`--depth 1` is the wrong shortcut: it can drop the objects `git merge-base --is-ancestor` and `git rev-list --parents`
need, and the merge proof depends on those.

This worktree is shallow at a boundary dated 2026-12-12, one line in `.git/shallow`, and it stays that way:
`git fetch --unshallow origin` and the main-only variant each ran past 105 seconds before being killed, because the
missing tail is expensive to pack. Do not spend slots retrying it. The failure direction is safe -
`merge-base --is-ancestor` exits non-zero when history is missing, and non-zero is read as "not proven", never as
"merged". If a proof ever needs one old commit, fetch that object alone with `git fetch origin <sha>`.

Do not clone this repository for a scratch test: the history is large and a clone hit the two-minute bash limit.

## The overflow sweep: 320 px, big text, Hindi and Gujarati

Method: at 320 px wide with big text on, walk every visible leaf element with text and compare its scrollWidth to its
clientWidth (and scrollHeight to clientHeight where the box clips), plus its right edge to its parent's right edge.
Elements inside a scrollable ancestor (overflow-x auto or scroll) are skipped, because a chip row that scrolls is not an
overflow. Nine states per language: the page, all details open, a local file playing with a subtitle and a -5 s shift,
a file replaced with the captions off, the reader with a file, the finder open, the shortcut sheet with a query in its
find box, a long toast, and the statistics panel.

Numbers: 22,314 text nodes walked per language, 44,628 in all.
- Hindi: 0 clipped, 0 pushed off a parent edge, 13 overflowing - 9 of them the same element.
- Gujarati: 0 clipped, 0 pushed, 9 overflowing - the same element every time.

The worst list, which is also the whole list:
1. #toTop, the back-to-top chip, overflows its own box by 3 px in both languages and in every state (9 of 9 each). It is
   a fixed-size chip holding one decorative glyph, so this is the glyph's box, not a string that grew.
2. Four Hindi <summary> rows overflow their own box by 3 px: "लाइब्रेरी के चित्र ऑफ़लाइन", "ऑफ़लाइन ऐप की मरम्मत",
   "बैकअप लॉक करें", "⏰ देखने की याद". Same 3 px, and the Gujarati equivalents do not hit it, so it tracks the Hindi
   text length in those rows rather than the marker alone.

Nothing clips and nothing pushes a sibling off the edge in either language. The strings that were most likely to break
were measured directly too: the track row's shift message and the captions-off sentence both wrap inside 268 px
(53 px and 79 px tall, scrollWidth equal to clientWidth), and the toast's box is 292 px wide with no horizontal overflow.

## Proving a merge: ask the merge, not main

Adopted from worker 7 via main: `git merge-base --is-ancestor <head> <merge>` is the stronger question than asking
against origin/main, because the merge commit is the exact object being proved and it is always local - a shallow or
lagging origin/main cannot make it answer wrong. Check each sha exists first (`git cat-file -e`), fetch that one sha if
it does not, then ask the ancestry question.

## Line count: how much taller Hindi and Gujarati make the same page

Method: the same nine states as the overflow sweep, at 320 px with big text on, in English, Hindi and Gujarati. Every
visible leaf element with text gets its line count from its own box (height divided by its computed line height) and is
matched across languages by its position in the DOM, so the comparison is the same element in the same state, not two
different pages. Data in /tmp/lines-{en,hi,gu}.json when the run was taken.

Hindi against English:
- 34 distinct elements grow, every one of them by exactly one line - no element in Hindi takes two extra lines.
- Per state the page gets 12 to 28 lines taller (297 to 593 px): page 15 lines / 363 px, all details open 12 / 297,
  player with a subtitle and a shift 27 / 593, captions off after a file replacement 27 / 593, reader with a file
  27 / 590, finder open 27 / 590, shortcut sheet with a query 28 / 591, statistics 27 / 590.
- Widest offenders, all +1 line: "You can also start at a set second" (+21 px), "Downloader (non-YouTube sites)" (+30),
  "No subtitle file loaded." (+30), the MP3 quality hint (+27), "Help and FAQ" (+24), "Queue links as MP3 only" (+24).

Gujarati against English:
- 32 distinct elements grow, 34 extra lines in all, and one element carries three of them: the statistics panel's
  "Sort by plays: off" chip becomes "સૌથી વધુ ચલાવેલા પહેલા: બંધ" - +3 lines and +60 px. It is the worst single
  offender in either language.
- Per state: page 15 lines / 387 px, finder 22 / 507, everything else 12 to 14 lines / 286 to 317 px.

Limits, the same as the overflow sweep: leaf text elements only, the nine states reachable headlessly, no dialogs behind
a file picker and no YouTube-only caption chips. A wrapped line inside a box that has room for it is not flagged - this
counts lines, so it is the measure of the cost rather than a defect list.

## The write that destroys something goes last

A refused write must leave the person where they started, never with less than they had. That means ordering, not just wording: put the thing back first and delete the record of it last, so a refusal at any point loses nothing.

The bin's Restore had it backwards (round 9321). It deleted the Recently removed row and saved that first, then put the video back and saved the list. On a full device the first write landed and the second was refused, so the video was in neither list - out of the bin, never in Favourites or Watch later - and the only record was the storage warning. It restores the video first now and removes the row only once the list that holds it has been saved.

Read every store against the rule:
- Queue (round 9320): rows pushed, then saved; a refusal rolls the rows back and says so. Nothing is destroyed first.
- Bin restore (round 9321): fixed to restore-then-forget.
- Notes, Clear all (round 9322): deleted the notes, saved unchecked, then claimed "All notes cleared". A refusal left the notes gone from memory, still in storage, and a reload brought them back over a note that said they were cleared.
- Per-file stores and prefs: they overwrite a value rather than destroy a record, so the rule bites less, but the caller still cannot tell a refused write (vpMergeSave467 warns and returns the value anyway) - worth checking what each says.

The general question for a new store: which write loses something if it lands alone, and can that write be moved after the one that saves the new state?

## Where the ordering actually lived

Fixing the handler was not enough. Every `saveLib()` call runs a wrapper that calls `binTrack()`, and `binTrack()` drops the bin row of any video that is back in a list - so the destroying write happened inside the save wrapper, before the list write was even attempted. The row was gone whatever the list write did. The wrapper now runs `binTrack()` only after a save that landed.

## A full store cannot show this one

The obvious fixture - fill localStorage until a one-byte key is refused, then tap Restore - does not reproduce it. The bin row holds the same video the favourite entry holds, so dropping the row frees about as much room as the entry needs, and the list write lands in the space the bin write just gave back. The failure needs the list write refused while the bin write is accepted, so the test refuses writes to the list's own key at the storage boundary and lets everything else through. Round 9321's test says so in its header, and that is the honest way to pin an ordering rule: the rule is about which write goes first, not about how full the device is.

## The Gujarati plays chip, and why the broad Hindi growth is expected

Fixed: "Sort by plays" in Gujarati read "સૌથી વધુ ચલાવેલા પહેલા" ("most played first"). In the statistics panel at 320 px
with big text the chip was 114 px tall (six lines) beside chips of 89 px (four) - half again as tall as its row. It now
reads "ચલાવેલા પ્રમાણે" ("by plays", the sort key the English chip names), which measures 89 px and four lines in both
the page state and the open panel, the same as its neighbours. The accessible name still carries the full explanation,
so the shorter visible label loses nothing for a screen reader. Hindi is unchanged: "सबसे ज़्यादा चले पहले" is one word
longer than English and already reads as tall as its neighbours.

Recorded as expected, not as a defect list: in Hindi 34 elements each take exactly one more line than English at 320 px
with big text, and one page view of the states that carry a file costs 27 of those lines (about 590 px). That is what a
longer language does. The only fixes available - tighter line height or less padding - would make Hindi harder to read
everywhere to buy back scroll on a page that is fine, so there is no round for it. Gujarati's total is 32 elements and
34 lines, of which the chip above was 3.

## General rule: a prune that hangs off a save belongs inside the successful write

Round 9321's ordering was not in the click handler, and the next person will look there and find nothing. The row was being dropped by the save wrapper itself - on main it is the line

    saveLib = function () { binTrack(); return saveLibBin.apply(this, arguments); };

just after `binPrev = binSnap();` in the Recently removed block. `binTrack()` drops the bin row of any video that is back in a list, so it ran before the list write was attempted and the row was gone whatever that write did. It now runs only after a save that landed.

Every store that hangs a prune, a rollback or a cleanup off a save has this shape. Check the wrapper, not only the handler that calls it: if the wrapper's work can destroy something, it has to be gated on the save's result.

## Ask this before writing the test: does the refused write free the room the next one needs?

A store filled to the last byte cannot show a lost-update defect when the destroying write frees about as much room as the surviving write needs. The bin row and the favourite entry hold the same video, so dropping the row gave the list write the room it needed and both the old and the new order succeeded on a genuinely full device. That limits the whole quota sweep: for each remaining store, ask whether the refused write frees space the next write then uses. Where it does, refuse the specific key at the storage boundary and say in the test header why the full-store fixture was the wrong tool.

## Clear all notes: the note and the write it describes

Round 9322 is the same rule one step earlier than a lost video: the notes were deleted, saved without reading the result, and "All notes cleared" went up over a write the device refused - so the screen said the notes were gone, the store still had them, and a reload brought them back under that note. The chip now reads its save: a refusal puts the notes back and says "Could not save. Device storage may be full.", and the Undo hands its own save's result to the shared refused-write flag so "Notes restored" cannot sit over a refusal either. Two claims, one write, both now ask it.

## Line count inside the caption surfaces: clean

Measured the same way as the page sweep, but on the two surfaces this lane owns: the transcript reader card and the
subtitles card, with a local file playing, a subtitle loaded with a -5 s shift, an own subtitle file loaded and a reader
file open - 49 visible text elements each, at 320 px with big text, in English, Hindi and Gujarati.

No element in either card is taller than its siblings by more than a line, and nothing overflows: every element's
scrollWidth equals its clientWidth in all three languages. The tallest things in the reader are its hint paragraph and
the mismatch sentence (4 to 5 lines, 106 to 132 px); in the subtitles card they are the "both save chips write the same
cues" hint and the subtitles-only-when-the-video-has-them hint (3 to 4 lines, 79 to 106 px). Every chip in the card is
two lines and 48 px tall in all three languages, with one exception of one line: the own-subtitle size chip is 3 lines
(58 px English, 62 Hindi, 68 Gujarati) because it carries the size word at the end.

The one place English is the taller language: the reader's hint paragraph is 5 lines in English (132 px) against 4 in
Hindi and Gujarati (106 px), because the English sentence is the longer one. Worth knowing before anyone treats the
Hindi +1 line pattern as universal - it is not, on this surface it goes the other way for that string.

## Library rows and card titles: the titles clamp, and the one tall chip is not alone

Seeded the library with five entries - a long English title, a long Hindi one, a long Gujarati one, a short one and a
two-letter one - in queue, favourites, Watch later and history, then measured at 320 px with big text in all three
languages: 1,604 visible text elements each.

- Card titles clamp to exactly two lines in every language: 2 lines and 42 px for the longest English, Hindi and
  Gujarati titles alike, so a long title costs the same in all three. The clamp is -webkit-line-clamp 2 on a
  flow-root span with overflow hidden, and it does draw the ellipsis - checked in the pixels on the Hindi card, two lines
  ending in "…" rather than a word cut in half.
- The one tall chip in that area, the "Longest unwatched: <title>" button, is 6 to 8 lines (127 to 132 px) in all three
  languages, and it is not out of place: the column it sits in holds 106, 406, 164 and 158 px siblings.
- One more case of English being the taller language: the automatic-backup row is 136 px in English and 80 px in
  Gujarati on the same state.

So there is no plays-chip shape in the library rows or the card titles, and nothing to fix here.

## The shortcut sheet, audited by pressing the keys (first pass)

Method: a local file open with a subtitle loaded, each key pressed on a freshly reset state (paused, volume 50, rate 1,
loop off, time 15 s, balance centred, a -5 s shift applied, the note line cleared), then the page compared field by
field: paused, time, volume, muted, rate, loop, balance and its words, the subtitle shift and its chip, the equalizer
preset, the subtitle size, the picture mode, the document classes, the focused element, open dialogs, the practice-loop
box and the note text.

Verified to do what its row says: Space and K (play/pause), J and L (10 s back and forward), Left and Right (the seek
step), Up and Down (volume), + = - _ (volume), Shift+Left/Right (1 s), < and > (speed 0.75 and 1.25), F (full screen),
R (loop, with "Repeat file: on"), Insert (next subtitle size, with its name), F2 (equalizer back to Flat, with "Flat"),
F3 and F4 (balance -10 and +10, reading "Left 10%" and "Right 10%"), F6 and F7 (half a second each way, with the shift
read out), F8 (shift back to 0.0 s), F10 (sound back to normal), C (subtitles off, and on again), X (clear the A-B
loop), O (repeat), D (theme, "Theme: Dark"), Z (picture mode), G (focus lands in the jump box), / (focus lands in the
library search), T ("0:15 / 0:30"), E ("Left: 0:15"), I ("320x240, 1x"), H (the keys note), A and B (setting A enables
Set B - the visible change is on the other button).

Rows whose promise needs a state the row does not name: N ("next in queue") and P ("previous in queue") are listed in
the sheet beside M, F and R, which all work with a file open. With a file open and a queue saved, pressing N or P
changes nothing - there is no queue item playing to move from - and neither row says "with a link open", which every
other queue-only row in that sheet does say.

Method lesson worth keeping: three of my first "failures" were false - ArrowUp at 100% volume, 0 while already at the
start, and F2 while the equalizer was already Flat. A snapshot only proves a key broken if it carries the field that row
talks about, and the state has to be set up so the promised change is possible.

Still unmeasured, and the next pass: ; ' ! @ { } % ^ & $ ( ) * ` | ~ : " \ Alt+Z Ctrl+K Escape Ctrl+V Ctrl+Z. Their
effects are skip silence, loudness match, the visualizer, the speaker choice, the volume boost, file sorting, saving the
file list, frame steps, cast, the subtitle chooser, balance centre, choosing more files, adding a chapter, the sound
preset, speed 1x, undoing a note, the finder, closing what is open, pasting a link and undo in the editors - each needs
the field that row talks about in the snapshot before a result means anything.

## N and P say they need a link now

The audit found two rows promising file-time behaviour for a queue action: N sat in the row beside M, F and R (all of
which work with a file open) and P had no state at all, while every other queue-only row in the sheet already says
"with a link open". Pressed with a file open and a queue saved, both change nothing - there is no queue item playing to
move from. The fix is the wording, in English, Hindi and Gujarati, and in the English the finder searches on
(data-en5975), not a new behaviour: "next file in the list" would be a feature, not a repair.

The lesson from the same pass, with its three examples, because the next 26 keys each need this before a result means
anything: a snapshot only proves a key broken if it carries the field that row talks about AND the state allows the
promised change. ArrowUp read as broken because the volume was already at 100; 0 read as broken because the video was
already at the start; F2 read as broken because the equalizer was already Flat. All three were my measurement, not the
app.

## Second pass over the shortcut sheet: the stateful keys

The first pass pressed 35 rows and found N and P. This pass pressed the rows whose promise only holds in a particular
state, and set that state before pressing. Each line names the field the result was read from, because a key that
"changed nothing" in a snapshot that does not carry its field proves nothing (see the three false failures above).

Verified, with the field each was read from:

- `\` - playback speed back to 1x: the speed readout went from 2x to 1.
- `?` with a file open - next sound preset: the preset chip read "Bass boost" after the press.
- `"` with a file open - add a chapter at the current time: the chapter count went 0 to 1.
- Ctrl+K - the finder opened; Escape closed it. Both read from the finder's own element, not from the page.
- `$` with files picked - save the file list: the download was named video-player-files.txt.
- `:` with a file open - choose more files: the file chooser opened.
- `;` skip silence, `'` loudness match, `!` music visualizer: each toggled its own switch, read from the switch.
- `{` / `}` volume boost down / up, and `*` reset to 100%: read from the boost field, set away from the target first.
- `(` / `)` frame step size, previous / next: read from the step readout, after moving it off the default.
- `~` balance back to the centre: read from the balance field, set to a non-zero value first.
- `` ` `` cast to a screen: the note said "This tab's sound could not be moved there". That is the device, not the key:
  the row already says "where available", and the key reached the cast path.
- `|` with a file open - load a subtitle: the chooser opened and the file loaded, twice (see below).
- Alt+Z - undo the last thing a note offered: after X cleared the A-B loop the note read "Loop cleared" with
  "Undo (Alt+Z)"; Alt+Z then produced "Loop back".

Two rows read as broken and were not, and both were my measurement:

- `|` looked like it did nothing once a subtitle was already loaded. It was a pending file chooser: the first chooser
  from the earlier press was never answered, and an unanswered chooser swallows the next one. Handled properly, the
  chooser opens on the second press as well, and the subtitle loads again.
- Alt+Z looked like it produced a note without restoring anything, because the practice-loop box text was byte-identical
  before and after. The box text is not the loop state; the note is. Read from the state the row talks about, the undo
  works.

That is the same lesson a third and fourth time, and worth stating as its own rule: a key can be blocked by something my
own harness left open, so before calling a row dead, answer the dialog, clear the toast, and read the field - not a
neighbour of it.

Not pressed in this batch, and the next target: Ctrl+V (paste a link), and Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y (undo / redo
in the frame editor and the audio excerpt editor), which need an edit in one of those editors to be in the state the row
promises.

## Term consistency, measured rather than read

Main asked for the one thing in the translation work that does not need me to judge Hindi: whether one English
term is rendered two or more ways, and whether one rendering covers two different English terms. The numbers are
in `docs/term-consistency.md`, built from the 11,890-key table in the source at 73d1e69 with the method written
beside them.

The headline is small and real. Hindi has two words for "volume" (आवाज़ in 22 of 38 labels, वॉल्यूम in 17) and
two for "speed" (गति in 68 of 107, स्पीड in 36), and Gujarati has અવાજ for both "volume" and "sound". Which word
should win is a native speaker's call, not mine - what I can say is that both are in the app today, side by side.

The method's limit is written into the document instead of being left for a reader to find: a count over short
labels still counts the verb and the postposition, which is why करें and बटन sit in the speed row beside गति and
स्पीड. That is a property of counting words in Hindi labels, not a finding, and the example labels are printed
beside every count so a reader can see which is which.

## One word per term: the unification round

Main decided the mapping (volume = वॉल्यूम / વોલ્યુમ, sound = आवाज़ / અવાજ, speed = गति / ગતિ, balance = संतुलन /
સંતુલન) and the reasons are written at the top of `docs/term-consistency.md` so nobody has to re-derive them. 125
entries changed, 262 words: 76 for volume, 159 for speed, 8 for balance, 6 for mono, 2 Gujarati spellings of
વોલ્યુમ folded together.

Two limits, both measured rather than assumed. Sentences longer than four English words keep आवाज़ for volume,
because inside a sentence that word is usually the sound being described, not the control - a replacement there
would be wrong, so it is left and listed instead of forced. And at 320 px with a 19 px root font the two Hindi chips
"Volume up" and "Volume down" went from two lines to three, since वॉल्यूम is longer than आवाज़; the same Gujarati row
already had a three-line chip before the change, and nothing overflows its row in either language.

Main's call on the two longer Hindi volume chips: keep them at three lines, no exception. The Gujarati chips in that
row were already three lines, so the row is that tall either way, and reverting two chips to आवाज़ would put the split
back for the sake of two lines. The distinction now written at the top of `docs/term-consistency.md` is the one to
carry forward: the word changes where it names a control, not where it describes a sound.


## The rows the first pass never reached

The shortcut sheet and the player's own hints keep their translations in a different shape: rows of (id, English,
Hindi) plus a Gujarati map keyed by the same ids. My first pass matched `"English": ["Hindi", "Gujarati"]` pairs and
so it walked straight past 549 Hindi rows and 550 Gujarati ones - including every "Volume to N percent" button in the
player, which still said आवाज़. That is a gap in my own round, found by looking for what the round had missed rather
than by trusting its count.

This round applies the same rules to those rows: 61 changed, 24 Hindi and 26 Gujarati words for volume, 3 and 3 for
speed, 3 and 2 for balance. Volume changes only where the row names the control (a button, a slider, a level, a cap, a
percent) - the same control-versus-sound rule as the sentence pass, not a word swap across the sheet.

## The rule the translation rounds earned: ask what shape the matcher did not read

A round whose count comes from a matcher is only as complete as the matcher's shape. The first term round matched
`"English": ["Hindi", "Gujarati"]` pairs, counted 125 entries, and was right about every entry it read while missing
549 Hindi rows and 550 Gujarati rows that the app keeps as (id, English, Hindi) plus an id-keyed map. Nothing in the
count said so; the count was a count of what the matcher saw.

So the last step of any round like this is not to re-read the number, it is to ask what shape the matcher did not
read: the other table, the other file, the other way the same data is written. Applied here that meant grepping for
the translated strings themselves and seeing which structures held them, not grepping for the structure I had
already written a pattern for. It generalises past translations to anything counted by pattern - a guard that
matches one call shape, a sweep that matches one element selector, a search that matches one phrasing.

## A helper that warns and then returns the change anyway

`vpMergeSave467` (round 467) merged a tab's changes into the stored object, tried the write, warned if it was refused - and then returned the merged object regardless. Every one of its callers assigns that return value into its own store, so a refused write still landed in memory: the card repainted from memory, the chip showed the change, and the sentence after it said the change was made. The store had nothing. The helper now returns the value the store now holds - the merged one when the write landed, the stored one when it was refused - so a caller that assigns the result is left with the truth, and a caller that wants to claim something can ask.

## Round 9324: the tags card asks before it speaks

The add path said "Tagged: alpha - <title>" over a tag the device had refused. It now asks the store: the sentence appears only when the tag is in `tags` after the save, which after a refusal it is not. The chips and the input already follow memory, so they were showing the tag that never was until the store was reloaded.

## The remaining half, listed

Nine call sites still take the merged value and make a claim the helper no longer guarantees. In this lane's order (the ones that need no playback first):

1. tags `save()` (the tags card) - done in round 9324 for the add path. Its Rename/merge and Delete paths still put up "Tag renamed:"/"Tags merged:"/"Tag deleted:" with an Undo over a refusal.
2. plan `save()` (the weekly plan) - no sentence; the weekday select repaints from memory, so the revert already tells the truth there.
3. review `save()` (the review card) - "Added for review" and "Review series finished." both speak over a refused write.
4. lyrics `lyricsSave()` - it returns true unconditionally (`try { ... return true } catch { ... }` cannot see a refusal, because the merge helper swallows it), so the "Lyrics saved" status at `lyricsFlush()` always claims a save. "Lyrics cleared" with its Undo has the same shape.
5. ch-speed `chSpeedSave()` - chip repaints from memory; no sentence.
6. ch-quality `chQualSave()` - same.
7. ch-volume `chVolSave()` - same.
8. channel map `chanMapSave()` - same.
9. ch-captions `chCcSave()` - same.

The five ch-son stores need a playing video to reach their save path (round 3250's fixture: route the embed to a stub that posts onReady/infoDelivery, then fill #linkInput and click #loadBtn). The first four need no playback.

Every one of them is the same question round 9324 asked the tags card: which sentence follows this write, and does it ask the store first?

## The Latin-only sweep, over the whole visible surface

Read the rendered page in Hindi and in Gujarati across every state I can open with a verified control - no file, a
file open, every card expanded, a subtitle loaded, a captured frame, the excerpt card, the finder - and collected
every visible string that contains Latin letters and no Devanagari or Gujarati: 57 distinct strings on the Hindi page,
58 on the Gujarati one, against 2,124 on the English page in the same states.

Three groups, because they are three different answers:

- **Correctly Latin, and left alone: all of them.** 23 are numbers with units or key letters (0.0 KB, 10s, 128k,
  1.25x, 0 dB, 80 Hz, ¼ s, A +, B -), 8 are the app's own storage keys (vp-prefs.v1 and its neighbours, shown in the
  storage panel), 2 are example URLs in placeholders, 1 is the file name of the open file, and the rest are the
  brand ("HD Video Player"), "PiP", "QR", the language chip "EN", a preset name ("Nightcore") and the example
  format in the TSV placeholder ("0:00 Intro 1:23 Chorus"). A Hindi reader wants none of those in Devanagari.
- **Should be translated and was not: one row.** A sweep for strings that mix both scripts found the YouTube link
  hint leaving two English words in Latin inside an otherwise Hindi sentence: "Shorts क्लिप, live स्ट्रीम, या Share
  बटन से कॉपी किया हुआ", and the same row in Gujarati. Fixed to "लाइव स्ट्रीम" and "शेयर बटन" (ગુજરાતીમાં લાઇવ /
  શેર), 3 lines and no overflow at 320 px with a 19 px root font, and the guards pass.
- **Transliteration direction: nothing to change.** 69 Latin tokens appear inside mixed-script strings in Hindi, 75 in
  Gujarati, and every one of them is a format, codec, brand or key name (PNG, WAV, JSON, RGB, MP3, kbps, SHA-256,
  VTT, CSV, TSV, kHz, RIFF, PCM, Butterworth, Ctrl, Shift, Esc, Enter, YouTube, Shorts). No case turned up where a
  Devanagari word would read better in Latin, or the reverse, beyond the two words fixed above.

The method note that matters: a scan that only looks for strings with no Devanagari cannot see a sentence that is
half translated, which is exactly where the one defect was. Both scans are needed, and the mixed-script one is the
one that found something.

## The settings audit, started: two halves per setting

The defect class here is a setting that survives a reload and changes nothing, or changes the page and does not
survive. Neither shows up in a translation sweep or a line count, so each setting is driven twice: change it, read what
it claims to control, reload, and read both again.

Checked so far, five settings, both halves each:

- **Theme** (`#themeBtn`): Auto -> Day/Night, `theme=daynight` in prefs, body background went from rgb(244,241,239) to
  rgb(19,16,18), both still true after a reload. Passes.
- **Language** (`#langBtn`): हिंदी -> ગુજરાતી, `lang=hi` stored, `<html lang>` became `hi` and the button's next-option
  label stayed Gujarati after the reload. Passes.
- **Music mode** (`#musicModeBtn`): off -> on, body gains `music-mode`, and the class is still there after a reload. No
  `vp-prefs.v1` key changes, so it is stored somewhere else - the behaviour is what proves it persisted. Passes.
- **Simple mode** (`#simpleModeBtn`): off -> on, `simpleMode=true`, body gains `simple-mode`, still on after a reload.
  Passes.
- **Car mode** (`#carBtn287`): on, then off again after a reload, with no pref key. Read the code before calling it a
  defect: car mode is an overlay with a screen wake lock, held in a local `on` flag, and its label promises nothing
  about persistence. Session-only is the design, not a bug.

Not counted, and worth naming so nobody re-tests it as a setting: `#tlMode538`, "Candidate theme" in the theme lab,
changes neither the page nor `theme` - it is the lab's preview selector, not the setting.

Where this stops, honestly: there are over a hundred visible controls across the expanded cards, and five have been
driven through both halves. The rest need the same treatment, one at a time, and each needs its own reader for "the
thing the setting claims to control" - which is the real work, not the clicking.

Where the next batch should start, so it does not repeat the dead end: with every card expanded, there is still no
control whose label matches accent, motion, calm, contrast, text size or font. Either those settings live behind a
tab that has to be opened first, or their labels are worded differently. A matcher that scans the nearest label also
matches the whole page when the control has no label, so bound the label's length or it returns the page's first
button as a hit for every keyword. The four settings found by id - themeBtn, langBtn, musicModeBtn, simpleModeBtn,
carBtn287 - are the ones that sit in the header, which is why they were reachable at all.

## Settings audit, second batch: the finder is how you reach them

Thirteen settings now driven through both halves, with zero failures on either. The first batch found the header
controls by id; the rest were reached the way a person would, by searching the command palette and pressing Enter,
which lands focus on the control itself.

| setting | control | what it claims to control | after reload |
| --- | --- | --- | --- |
| theme | `#themeBtn` | body background rgb(244,241,239) -> rgb(19,16,18) | still dark |
| language | `#langBtn` | `<html lang>` en -> hi, label cycle | still hi |
| music mode | `#musicModeBtn` | body class `music-mode` | still on |
| simple mode | `#simpleModeBtn` | body class `simple-mode` | still on |
| calm motion | palette "Calm motion" -> `#calm...` | html class `calm-motion` | still on |
| high contrast | palette -> `#a11yHc` | html class `high-contrast` | still on |
| larger text | palette -> `#a11yBig` | html class `big-text` | still on |
| accent | palette "App color" -> colour chip | `data-accent="blue"`, `--teal` #3a8a77 -> #2f6fd0 | still blue |
| compact lists | palette -> `#a11yCompact` | html class `compact-lists` | still on |
| reduce transparency | palette -> `#a11yTrans` | html class `low-trans` | still on |
| big tap targets | palette -> `#a11yTap` | html class `big-tap` | still on |
| easier reading | palette "easier reading" -> `#a11yEasy` | html class `easy-read` | still on |
| low-end mode | palette "low-end" -> `#a11yLow` | html class `low-fx` | still on |

Car mode is the fourteenth, and it is session-only by design: an overlay with a screen wake lock in a local flag, and
its label promises nothing about persistence.

Two things this batch taught that cost time to learn:

- Each setting needs its own reader for "the thing it claims to control". My first pass read `body` font-size for
  larger text and `--accent` for the accent colour and got "no effect" both times; the app uses an `html` class
  (`big-text`) and a `data-accent` attribute with a `--teal` variable. The setting was fine, the reader was wrong.
- A palette query is not a finder gap until you have tried the row's own words. "easy read" found nothing and looked
  like a missing row; the row is called "Easier reading" and its aliases are "accessibility reading easier letters
  letter spacing word line height dyslexia legibility text comfortable" - searching "easier" lands on the control.

## Seek step, the fourteenth setting, and the rows that land on a card

Seek step passes both halves and is the cleanest measurement of the batch: clicking the 30s chip in `#dtSeekChips` sets
`seekStep=30`, the pref survives a reload, and ArrowRight with a file open moves the playhead exactly 30.00 s (it was
10.00 s before). The chips are the control, not a select.

Two things to know before the next batch reaches for the palette:

- Not every finder row lands on a control. "Speed" and "Caption size" both land focus on `BODY`: the row opens the
  card, and the setting has to be driven from inside it. Driving `document.activeElement` after Enter works for rows
  that focus a checkbox (`#a11yBig`, `#a11yHc`, `#a11yEasy`, `#a11yLow`, `#a11yCompact`, `#a11yTrans`, `#a11yTap`) and
  fails silently for the ones that open a card - no error, no change, and a pref that stays at its default.
- Grepping the finder table for a control's id is not how to prove a row is missing. "Double-tap skip" has no row
  mentioning `#dtSeekChips`, and searching the palette for "double-tap" still finds "Double-tap seek". Search by the
  words, not by the id, or the audit invents a gap for worker 5 to chase.

## The Speed setting is a default for every player, not just the embedded one

Main settled the intent from the code: the remote path already pushes the stored speed on load, so a path that does
not is the one that was missed, not a design. The local card opened a file at its own last rate (`lp.rate`, from
vp-lp.v1) and never read `prefs.speed`.

The fix is one getter, `__vpStoredSpeed9714`, read by both paths - the local `show()` when a file opens, and the
embedded player's onReady - so the two cannot drift apart by someone editing one and not the other. The opt-in per-file
memory still wins, because it is applied later, on the file's own metadata.

Measured the same way twice, before and after: store 1.5, reload, open a local file, read `playbackRate`. Before: 1.
After: 1.5. Stored 1 opens at 1, so the default is not "always 1.5".

The test is `tests/round9714-the-stored-speed-is-a-default-for-every-player.browser.cjs`, and it was proved red by
stashing the index.html change and running it: it fails with "a local file opens at the stored speed (got 1)" and
passes with the fix. Its header states what it cannot measure: the embedded player's half needs a real iframe, and the
app ignores messages whose source is not the player, so what is pinned for that path is the shared getter rather than
a live postMessage.

## Subtitle size, and the caption size that belongs to the player

Subtitle size is the sixteenth setting through both halves and the only one of the two size settings that can be
measured without a player: Insert cycles the stored index 1 -> 2 -> 0, the subtitle overlay's font-size follows
14px -> 18px -> 11px, and after a reload with the same file and subtitle it comes back at 0 and 11px. Passes.

Caption size (`#ccSizeBtn307`) is not the same setting and does not fail the same test. Its own toast says "Turn CC on
first - the size applies to the captions", and its code sends `setOption(["captions","fontSize", ...])` to the embedded
player. Its claim is the embedded captions, so a local subtitle staying put is correct behaviour, not a defect - the
local one is subtitle size above. Recording it so nobody later reads "caption size did not change the local subtitles"
as a finding.

## Volume ceiling is the player's, repeat is the file's

Volume ceiling (#volCeilRow267) stores `volCeil=50` and, with the volume at 100, a local file still plays at volume 1.
That is not a defect: the setting's own words are "The YouTube volume never goes above this level, day or night. Your
slider setting stays saved", and its code sends the capped volume to the embedded player. The claim is the player, and
the player is where it applies. Recorded so the next reader does not mistake it for the speed case - the difference is
that the speed setting promised nothing in particular and applied in one path, while this one says which player it
means.

Repeat (#lpRepeatBtn) is a local-file setting and passes its measurable half: click, `lrepeat` goes 0 -> 1, the label
reads "Repeat all: on", and both hold after a reload. What is not measured is the behaviour at the end of a file - that
is the advance-or-repeat decision, and it needs a file played to its end rather than a state read.

## The per-file memory still wins over the new default

Round 9714 made the stored Speed setting the default for a local file. The other half of that decision is the one
Main asked for: the opt-in per-file memory has to beat the default, because it is applied later, on the file's own
metadata. Measured in three steps with the default at 1.25 and per-file memory on:

- a file with no memory opens at 1.25
- after that file is set to 2x, a second file with no memory also opens at 1.25 - this is the step that makes the next
  one mean something, since without it "reopening gives 2" could be the default rather than the memory
- reopening the first file comes back at 2

`tests/round9717-per-file-speed-memory-beats-the-default.browser.cjs` pins it, and it was proved red by turning the
memory pref off: the third assertion fails with "the remembered file wins over the default (got 1.25)". A test that
only ever passed would not have told anyone whether it was measuring the memory or the default.

## A shape change breaks its guards, and they belong in the same commit

Round 9324 changed the shape of `vpMergeSave467` - a refused write now returns the stored value from the catch instead of falling through to `return latest`. Rounds 271 and 272 pinned that exact line, so both went red on main the moment 9324 merged, and the fix had to be a second commit.

This is the same rule as "when a round changes a sentence, its guards are part of the round", one level down: a round that changes a function's shape owns the source-shape tests that quote it. Grep for the function's own text before committing, not only for its user-visible sentences - `grep -rln "vpMergeSave467" tests/` would have found both guards in the same minute.

And a guard should ask the property, not the line: "the helper warns on a refused write and does not swallow it" survives a change of shape; the exact old string does not. Rounds 271 and 272 ask that now, by slicing the helper's own source.

## Round 9330: the review card asks its store

The review card hangs off the same helper. Three sentences now ask it: "Added for review. First review tomorrow." when the row is in the store, "Review series finished." when the row is gone, "Next review in {n} days." when the row holds the new step. Before, all three spoke over a refused write - the card said a video was in review that the device had not taken, and a series was finished that was still there.

## Skip silence, and a fixture that was not what its name said

Skip silence passes both halves once it is measured against a file that is actually silent: the chip stores
`sil275`, survives a reload, and with it on the playhead is at 5.52 s after four seconds of playing where it is at 3.96 s
with it off - it has skipped the four-second quiet stretch. The new fixture is `tests/round9718-silent-middle.mp4`,
eight seconds of black video with a 440 Hz tone, silent (-91 dB) from 2 s to 6 s.

The first attempt used `tests/round9377-three-second-silence.mp4` and read as "the setting does nothing". That file is
twelve seconds long and carries no silence at all under `silencedetect`: the name is a label, not a measurement. So
the rule earns its fifth example - before calling a setting dead, check that the fixture is the thing its name claims,
with `ffmpeg -af silencedetect`, the same way the snapshot lesson says to check that the snapshot carries the field.

## Visualizer: both halves, and loudness match: state only

The visualizer is a full pass, measured with a file playing: the chip stores the setting, survives a reload, and when
it is switched on the wrapper un-hides and the canvas actually paints - read from the pixels (`getImageData`, alpha
above zero), not from the element being present. With the setting off the wrapper stays hidden and the canvas has
nothing drawn on it, so the measurement can tell the two states apart.

Loudness match is the state half only: the chip toggles, the label reads on, and it survives a reload. Its claim is
about how loud the sound is, and measuring that means comparing the applied gain against the same file with the
setting off - a different measurement from this one, and the notes say so rather than implying it was covered.

## Loudness match: the gain node moves, and what that does not prove

With a file playing and the setting off, the applied gain (`window.__lpNode.gain.value`) sits at 1.000. Switched on and
left for three seconds it moved to 0.951; switched off again it went back to 1.000. So the setting is wired to the
audio graph and its off state restores the base gain - that much is measured.

What it does not prove: whether that 0.951 was a response to the tone or to the silence. The analyser read 0.000 at the
moment I sampled it, on a file whose tone runs for the first two seconds, so I cannot say the change tracked loudness
rather than a decay from an empty reading. Calling this a pass on the gain half and leaving the "does it match
loudness" half open is the honest split; measuring that needs the gain sampled while the tone is certainly playing,
which is a different probe.

## Loudness match, closed: the gain follows the sound

The open half from the entry above is measured now. With the tone looped over the first 1.8 s of the fixture so the
analyser is never reading silence, the RMS holds at 0.085-0.090 across the samples, the gain stays at 1.000 with the
setting off, and with it on the gain walks down: 0.928, 0.908, 0.873, 0.859, 0.833 over two seconds. A steady sound and a
gain that keeps moving means the setting is responding to loudness, not decaying from an empty reading.

So loudness match is a pass on both halves: stored and restored across a reload, and the applied gain follows what the
analyser hears while the sound is steady. The earlier 0.951 reading was the same behaviour sampled once, before the
tone had been held under the analyser.

## Repeat, closed: it restarts the file

The behaviour half left open earlier is measured on the eight-second fixture, playing from 0.6 s before the end:

- repeat off: at the end the video is at 8.00 s, paused and `ended` - it stops.
- repeat on: at the same point it is at 1.29 s, not paused, not ended - it restarted and is playing again.

So repeat passes both halves: the chip stores `lrepeat` and survives a reload, and the file really does come back
around instead of stopping. That closes the last state-only item in the settings audit.

## Where the settings audit ends, and why

Twenty-two settings have been driven through both halves. The measured ones are the ones whose claim can be read from
the page itself: theme, language, music mode, simple mode, calm motion, high contrast, larger text, accent, compact
lists, reduce transparency, big tap targets, easier reading, low-end mode, seek step, subtitle size, skip silence,
visualizer, loudness match, repeat, and the stored speed that turned out to be the one defect. Car mode, caption size
and volume ceiling are scoped by their own words - a session overlay, the embedded captions, the YouTube volume - and
pass because they do what they say, not because nothing was checked.

What is left is not a gap in the method, it is a wall: the remaining settings are about the embedded player or about a
tool that needs a live media pipeline. Data saver sends a playback quality to the player, resume-saved-media-links is
about links rather than files, exit-at-end closes full screen, quality lock and per-video quality/volume are the
player's. None of them can be measured in this harness, because the player's message handler ignores anything whose
source is not the player iframe and the harness blocks the request that would create one. Saying that plainly is worth
more than a list of settings marked "unverified" that reads like an audit nobody finished.

The next useful thing for this surface is not more settings. It is a harness that can stand a fake player in the
iframe's place - a page served from the harness origin, messaged as the player would be - so the onReady path, the
quality and volume commands and the per-video memory can be measured the way the local path just was. That is a
bigger piece of work than a round, and it is the honest next step.

## A fake player, so the player's side of the settings can be measured

The wall the audit met was the embedded player: the harness blocks the request that creates one, and the app's
message handler ignores anything whose source is not the player iframe. `tests/fake-player-iframe.cjs` fixes that by
serving a page from the player's own origin in place of the real embed, recording the commands the app sends and
answering the two protocol messages the app waits for (`onReady`, and a state change saying it started).

It is not a player and must not become one. It does not decode, play or report time; every assertion is about the
app's outgoing command and its arguments, which is the app's behaviour and what this lane owns. If a test ever needs
to know how a real player responds to a command, it is out of scope and has to say so.

Measured with it, in `tests/round9724-the-player-side-of-the-settings.browser.cjs`, six scenarios:

- the stored speed reaches the player: `setPlaybackRate [1.5]` when the setting is 1.5
- a data saver asks for the lower quality: `setPlaybackQuality ["large"]`
- the volume command carries the ceiling, not the slider: `setVolume [50]` with the slider at 100 and the ceiling at 50
- a caption size change reaches the player: `setOption ["captions","fontSize",2]`
- a quality lock asks for its quality, and the data saver wins over it: `setPlaybackQuality ["hd720"]` with the lock on,
  and no such command when the data saver is also on
- the per-video volume memory wins over the slider: `setVolume [30]` from the stored memory

Seen failing: with the expected speed changed to 1.25 the first assertion fails and prints the real command list,
which is how I know the test reads the app's messages rather than passing on an empty list.

## The speed promise, pinned from two directions

`tests/round9714-...` now measures the same promise twice: the local half end to end (stored speed, reload, local file,
the rate it plays at) and the player's half through the fake player (the same stored speed, a link, and the
`setPlaybackRate [1.5]` command the app actually sends when the player reports it is ready). The getter assertion stays
beside them, so the property that keeps both paths on one source is still pinned from its own side - two assertions of
the same promise, from two directions, and a change that breaks either one has to explain itself.

## Two landing mistakes, and the one that landed someone else's work

The gate refused a round because seven removed lines had no patch script. The command still went on to merge, and the
merge went to another lane's pull request. Two separate mistakes made that possible, and both were mine:

- The gate's output was piped through `tail -2`, so the shell saw the exit status of `tail`, not of the gate. A refusal
  read as a success and the chain continued. Never pipe a gate run: run it, and let its status stop the command.
- The merge step used a pull request number written as a literal instead of the number the create call returned. The
  create call had failed, so the literal pointed at whatever that number was by then - in this case another lane's
  round, created forty seconds earlier, which my call merged.

What it cost: their round is on main through a normal merge with their own head and nothing of mine mixed in, but their
lane will see "already merged" and have to work out why. The fix is the same rule twice: use only the number the
create call returns, stop if it returns nothing, and never let a masked exit status carry a command past a refusal.

## Correction: the merge I reported was not mine

The section above says my merge call landed another lane's pull request. That was wrong, and the correction matters more
than the original claim: worker 5 merged its own PR 2713, and GitHub answers an already-merged pull request with 405 and
no sha. My script read that answer as success because it only looked at whether the loop finished, not at whether
`.merged` was true and a merge sha came back. So the damage was not to another lane's work - it was to my own report,
which told main that a merge had happened that my call did not perform.

The rule, corrected: a merge step must require `.merged === true` **and** a non-empty merge sha, and must treat 405 as a
failure. A script that reports a merge it did not perform will eventually report a round as landed that never was, and
everything downstream - the release, the tag, the count - trusts that claim.

Checked afterwards, the way it should have been checked before reporting: PR 2714 is merged with merge commit 3daa124
and head 52f1024, 3daa124 is an ancestor of main, and both tests pass on merged main - round 9714's (the stored speed,
proved by the command and by the getter) and round 9724's (the six settings the fake player makes measurable).

## The per-video quality memory, measured the same way

Seventh scenario in `tests/round9724-...`: with `vp-vmem.v1` holding `hd1080` for the video and the per-video quality
setting on, the app sends `setPlaybackQuality ["hd1080"]` to the player. Same fake player, same kind of assertion - the
command and its argument, which is the app's behaviour.

Still unmeasured from the list main gave: resume-saved-media-links (about saved links rather than files, so it needs the
media-link surface) and exit-at-end (its claim is that full screen closes when the video finishes, which needs a
fullscreen session and a player that reports it ended - the fake can report the state, but the fullscreen half is a
different measurement and I would rather do it deliberately than bolt it on).

## Exit at end, measured in full screen

`tests/round9729-exit-at-end-closes-full-screen.browser.cjs` measures the setting where its claim lives. The fake player
reports that the video ended; the assertion is about the page - whether full screen is still on - which is the app's
own behaviour and the half a fake player cannot fake.

Both directions, because one alone would pass on a page that never entered full screen: with the setting on, full
screen is left when the player reports the end; with it off, full screen stays. Seen failing by flipping the first
expectation - the run stops there, which is how I know the app really does leave full screen rather than the test
never having entered it.

That leaves one item from main's list unmeasured: resume-saved-media-links, which is about saved links rather than
files and needs the media-link surface.

## The storage warning arrives late, and it lands on top of whatever came next

The app's storage warning is not shown at the moment of the refusal: it is queued and appears about 900ms later, for six seconds. Round 9331's test found this the hard way. It refused one write, checked it, then lifted the refusal and did the same action again - and the second action's own note ("Tag deleted: alpha") was overwritten by the warning the first refusal had queued.

The app is right to warn; the lesson is for the test. Do not read a toast straight after a refusal in the same page load, and do not expect a later note to stay on screen while a queued warning is still to come. Round 9331's test reloads between the refused half and the allowed half, so the note it asserts belongs to the action it just took.

The same shape applies to any assertion about a toast: assert it from a record the page collects (round 9063b), or from a fresh page load, not from whatever happens to be on screen at the moment the test looks.

## Resume saved media links, end to end - the last blocked setting

This one needed a real source with a stable URL, so `tests/fake-media-url.cjs` serves a local fixture at a made-up
https URL **with byte ranges**. The ranges are not decoration: without a 206 answer to the range request the element
cannot seek, `currentTime` stays at zero, and the app looks broken when the harness is. That cost two runs before I
checked `v.seekable`.

Measured in `tests/round9730-resume-saved-media-links.browser.cjs`: play the saved link, move the playhead to ten
seconds, and the app records `{url, time: 10, duration: 30}` under its own key; reload, press the card's own "Resume at
0:10" button, and the video comes back at ten seconds with the card saying it restored the saved position. The third
scenario is the control - with the setting off, nothing is recorded - so the first cannot pass on a page that records
regardless.

One trap worth keeping: the page being left records a position on pagehide from the prefs it loaded with, so clearing
the progress key *before* a reload is written again by the page that is going away. Clear it after the reload.

That completes main's list: data saver, resume links, exit at end, quality lock, per-video quality and per-video volume
are all measured now, and the fake player plus the fake media URL are both in the shared test directory.

## The shared helpers: routes belong to the page, not the document

Both helpers installed their route again after every reload, because I assumed a new document started with no routes.
Measured: one install before the first navigation covers every reload after it. So the helpers now say so, and the
three tests that use them install once - which also removes a duplicate handler per reload that was quietly serving the
same bytes twice.

Checked after the cleanup rather than assumed: round 9724 (seven player-side settings), round 9729 (exit at end, both
directions) and round 9730 (resume saved media links, with its control) all still pass.

## A dead end worth recording: where a loaded caption's text is actually shown

I tried to measure whether a caption that arrives as one 290-character line wraps instead of running off the card. It
cannot be measured where I looked, and the reason is worth keeping:

- `#subtitleEdit262` is a *transcript* card - a cue selector and a textarea over a transcript - not a view of the
  subtitle file you loaded. It showed none of the loaded cue's text, and the paragraph I first measured (150 characters)
  was the card's own description. A guard there would have been measuring the wrong element and passing for nothing.
- The loaded cue's rendered text lives in `#subOv314`, the player overlay, and that overlay has no size in the harness's
  default layout (it is mounted in the player frame and only has content while the frame is showing a cue). So the
  layout question for a long line is still open, and the surface to answer it on is the overlay with the player frame
  visible - not the transcript card.

No test added, and the fixture I wrote for it is removed rather than left behind unused. The next attempt starts from
`#subOv314` with the frame on screen.

## Round 9734: the sheet's typing note named no exception, and Ctrl + K is one

The shortcut sheet opens with "These keys stay quiet while you are typing in a text box." Measured with the focus in the
URL box: a plain `M` does nothing (the note is right about the general rule), but `Ctrl + K` opens the feature finder and
takes the focus out of the box. So the one sentence a reader would rely on before typing was false for one of the keys
listed two lines below it.

The note names the exception now - "except Ctrl + K" - in English, Hindi and Gujarati, and
`round9734-ctrl-k-is-the-one-key-that-works-while-typing` pins both halves in one run on the same focused box: the
finder opens from inside the box, and a plain key still stays quiet. Proved red by adding a typing guard to the Ctrl + K
handler, which fails the first assertion; the guard was removed before landing.

Checked at 320 px with larger text in Hindi and Gujarati: two lines, no clipping, the key name stays Latin inside the
sentence, as the sheet's other rows already write it.

## Round 9735: the help key works with a video in front, and the row said it did not

The row read "? : show or hide this list (with no video open)". Measured: with a YouTube link loaded, `?` opens the sheet
and a second `?` closes it. The only press the sheet stays out of is the local file player's, where `?` moves to the next
sound preset - and that is the row above it (sc45), written by round 5539. So the parenthetical named the wrong condition
and told a reader with a video in front not to bother.

The parenthetical is gone in all three languages; `round9735-the-help-key-opens-with-a-video-open` pins that the key opens
the list with a link in front and with nothing loaded, and that the row no longer carries the false claim. Proved red by
adding a "link is loaded, so return" guard to the handler, which fails the middle assertion; removed before landing.

The same round measured the rest of the seek and player rows against the fake player at a clock of 300 s with a 30 s
seek step: `]`/`[` +-30, `l`/`j` +-10, PageDown/PageUp +-60, arrows +-the seek step, `0`/`5`/`9` to 0/300/540 of 600 s,
`m` mutes, `c` turns captions on. All of those rows are accurate as written, and the seek step's "(5, 10, 15 or 30
seconds)" matches the values the code accepts.

## Round 9736: the sheet's numbers, measured against a player at last

The sheet makes numeric promises - "back / forward 10 seconds", "30 seconds", "1 minute", "jump to 0% - 90% of the video",
"by your seek step (5, 10, 15 or 30 seconds)" - and nobody had measured one of them against a player.
`round9736-the-shortcut-sheet-rows-match-the-player` does, through the fake player: at a clock of 300 s with a 30 s seek
step, `[`/`]` move -+30, `j`/`l` -+10, PageUp/PageDown -+60, the arrows -+the seek step; digits `0`/`5`/`9` land on
0/300/540 of a 600 s video; `M` sends mute; `C` loads the caption module; `T` toggles cinema mode. Every row it covers
was already accurate, so this round corrected no words - it stops the next change from drifting away from them.

Proved red by changing `]` from 30 to 20 in the handler: the sc53 assertion fails with the row's own name in the message.

Two things this test deliberately does not assert, both because the fake player cannot settle them: a second `M` (the app
chooses mute or unMute from the mute state the player reports, and the fake reports none) and a second `C` (same shape,
the captions module's state). A test that guessed at a real player's replies would be testing the simulation.

Round 9738 added the dialog-driven pair to the same test: `S` opens the "Name this moment" prompt, the moment is stored
at the time it was saved (120 and 300 in the run), it appears in the list by name, and `,`/`.` step back and forward
between two saved moments. Proved red by shifting the saved time by one second in the handler, which fails the stored
times assertion. So sc11 and sc12 are measured now and were accurate.

Round 9742 closed the last gap in the sheet audit: `A` sets the loop start at the time on screen, `B` sets the end,
takes the player back to A and the loop row reads "Repeating 2:00 to 4:00", and `X` clears it back to "Off". Proved red by
shifting A by ten seconds in the handler, which fails the first of those assertions. The row was accurate.

That is every row of the shortcut sheet that can be measured without a real player's own replies: the seek amounts, the
digits, mute, captions, cinema, save-a-moment with its prompt, the two stepping keys, and the loop trio. Two rows were
wrong and are fixed (the typing note, the help key's condition); the rest were accurate and are now pinned.

## Round 9741: a writing git command has to prove which tree it is in

One lane staged a 1539-file index inside another lane's worktree, which reverted landed rounds in that local tree until
it was reset. The fix is a check, not care: before any `git checkout`, `git reset`, `git add -A` or `git apply`, compare
`git rev-parse --show-toplevel` with the worktree the command was meant for, and abort on a mismatch.

Two places carry it now:

- `/tmp/land.sh` compares the toplevel of `$REPO` with the real path of `$REPO` and refuses to run the gate or push if
  they differ.
- `/tmp/gitw.sh <worktree> <git args...>` is the wrapper for one-off writing commands. It cd's to the named worktree,
  checks the toplevel, and only then execs git. Passing a path that resolves into a different tree (for example a
  subdirectory of it) is refused, which is the case a relative path against the wrong shell directory produces.

A script that resolves a relative path against whatever directory the shell happened to be in is how the other lane lost
rounds. The named worktree is checked, never assumed.

## Round 9746: a test that ran on the boot page was passing for the wrong reason

`round9734` claimed two things about typing in a text box: Ctrl + K reaches the page, a plain `M` does not. The second
half ran on a page with no video open, where `M` has nothing to mute - so "the key stayed quiet" was true of a collector
that could not see the thing it was claiming was unchanged. It would have passed with the typing guard deleted.

The test opens the fake player now and reads the commands the app sends. With the guard in place a plain `M` from inside
the box sends nothing, and with no box focused it sends `mute`. Proved red by disabling the guard (`INPUT && type !==
"range"` turned into a condition that never matches): the assertion fails with "a plain M does stay quiet while a text box
has the focus", which is the sentence the old version could never have failed on.

The lesson is the one this repo keeps teaching: a guard is only a guard once it has been seen red, and a sweep that never
opens a source has measured the boot state. My other tests in this lane all open a source (fake player or a local file)
before asserting; 9734 was the one that did not, and it was the one that was hollow.

## Round 9748: the YouTube row counted past-the-end lines against a length it never read

A cue that starts after the video ends can never be shown. The local file row has named those lines since round 9225
("2 lines start after the video ends"). The YouTube row kept them and said nothing, and the reason was one line: the
length it counted against came from `#lpVideo`, the local file player, so on a link it was always 0.

Measured with one file holding a cue at 1-3 s and one at 10:00: on a 60 s video the row said "Subtitles loaded: x.srt
(2 lines)" and stopped there; the local row said "2 lines start after the video ends" for the same file.

The fix reads the main player's length - the seek bar's own `max`, which the main script writes on every clock update -
but only when no local file is in front, and a max of 1 counts as unknown rather than as a one-second video.
`round9748-the-youtube-row-names-lines-past-the-end` pins both directions with the same file: on a 60 s video the cue is
named, on a 700 s video nothing is claimed. Proved red by reverting the fix, which fails the first of those.

Two notes for the next attempt in this module. First, `duration` is not a global: the main script keeps it in a closure,
so a `try { ... duration ... } catch {}` reads nothing and swallows the ReferenceError - my first version did exactly
that and looked like it had done nothing, which was the truth. Second, the length is only known once the player has
reported it, so anything that paints from it has to be able to repaint when it arrives; this row repaints on the next
file pick, which is the moment it is used.

Round 9751 finished that thought: the row's other two counts, a cue that ends before it starts and one with no length,
were already reaching the reader on this path - "1 line ends before it starts. 1 line has no length." - because they come
from the file alone and never needed a length. They had no test on this row, so `round9748` now loads a file with one of
each plus one sound line and asserts all three sentences and the kept-line count. Proved red by deleting the "ends before
it starts" clause from `dropNote9229`, which fails that assertion and leaves the other two passing.

## Round 9121: a row's off state follows the control, and a replay that proved nothing

Round 9118 read each control's disabled state once, when the palette opened, and the rows kept that reading. A control
that went off - or came back - while the box was open still said what it said at open: the same shape as a card whose
paint only runs at load, one layer up. Measured in the file-open state: "Full screen button (local file)" carried no
state line, `#lpFullBtn` was turned off with the box still open, and the row still carried none.

The fix drops the cache when any control's disabled state changes and repaints the rows once per frame at most. Clearing
the cache was not enough on its own: the rows built at open carry a prefilled copy of the reading, so the first version
of the fix still showed the stale line, and the copy has to go with the cache. The test drives both directions - a
control that goes off gains the line, one that comes back loses it - and was proved red by removing the observer.

The part worth keeping is not the fix. The commit that carried this round to the remote, the first time, contained only
the new test file: index.html was untouched, so the branch was red rather than green. The patch script's replay check
had passed anyway, because it compared the replayed file with the working-tree file and both sides were the unmodified
file. A comparison between two sides is only evidence when the sides differ.

The verifier now asserts three things about a round, and each one was seen to fail on purpose:

1. Every file the round names differs from the base in the commit. Negative control: name `docs/GUIDE.md`, which the
   patch does not write, and it fails with "docs/GUIDE.md named but not changed from the base in ad069462; a replay of an
   unchanged file is not evidence". Run against the commit as it was first pushed, with the round naming both files, it
   fails with "index.html named but not changed from the base in 73309ef1" - the round's actual mistake, named.
2. The commit changes nothing the round does not name. This is the half that catches a file going missing from a commit:
   assertion 1 only sees the files it is told about.
3. The replay at the base is byte-identical to the commit's own blob, not to the working tree, which can be dirty in a
   way the commit is not.

Same discipline as an unpatched run that does not fail: a check that passes for a reason unrelated to the thing it
claims is worse than no check, because it is counted.

## Round 9753: the sixth video dropped the first one's file without a word

This tab keeps a subtitle file for up to five videos. The sixth import evicts the oldest entry, and returning to that
video showed the generic "Subtitles file stays in this tab only" hint - indistinguishable from a video that never had a
file. Measured by importing the same file for six videos and coming back to the first: "Subtitles loaded: x.srt (3
lines)" before, the plain hint after, with the overlay empty.

The row keeps the ids it has dropped now and says so: "The subtitle file for this video was dropped - this tab keeps
files for five videos." in all three languages. Loading a file for that video again clears the memory, so the sentence
does not outlive the state it describes.

`round9753-the-row-says-when-a-videos-file-was-dropped` asserts three states in one run - the dropped video names the
drop, a video that still holds its file shows its loaded line and not the drop sentence, and a fresh file replaces the
sentence. Proved red by removing the eviction branch: the first assertion fails with the generic hint in the message.

## Measure a surface after it has stopped moving

An entrance animation makes a control look smaller than it is. The mini player dock scales in, and a reading taken
while it moves reports the chips at 41.4 to 43.7 against a rule that says 44 - which reads as a tap-target defect and
is not one. Once the dock settles at `transform: none` the chips are exactly 44x44 at 360 and at 320, with
`offsetHeight` 44.

The same mistake as pressing a coordinate the layout has left: the measurement describes a frame that existed for
200ms. Take a position only after four readings in a row agree, and say in the test's header that it waits for them.
Round 9122 is the example: it settles the dock first, and the only real defect it found was `#miniBar` at 20px tall.

Round numbers also collide across lanes: a patch script whose marker was the bare round number skipped itself
because another lane had landed the same number an hour earlier, and the test then failed against an unpatched file.
Carry the lane in the marker (`Round 9122 (worker 8)`) and grep both `index.html` and `tests/` for the number first.
