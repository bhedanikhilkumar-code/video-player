# Sweeps that compare two things which must agree

Some defects are not visible in one place. They are a control that says one
thing and does another, or a label and a state that drift apart. Reading the
paint functions one by one finds them slowly, and only if you already suspect
the file. Comparing the two things against each other, on the live page,
finds them in one pass.

Each sweep below runs inside a browser test with the usual harness
(`tests/round538-harness.cjs` or `tests/round445-harness.cjs`), so it sees the
page as it really is after all the script has run - which matters, because
most of these rows are built in script and are not in the HTML.

## 1. A chip's pressed state against its own words

Every chip whose text ends in "on" or "off" is a toggle, and a toggle says so
with `aria-pressed`. Compare the text with the attribute:

```js
const norm = (s) => String(s || '').trim();
document.querySelectorAll('button').forEach((b) => {
  const t = norm(b.textContent);
  if (!/:\s*(on|off)$/i.test(t)) return;
  const pressed = b.getAttribute('aria-pressed');
  const saysOn = /:\s*on$/i.test(t);
  if (pressed === null || (pressed === 'true') !== saysOn) report(b);
});
```

Round 8208 found exactly one mismatch this way - the queue's "Feed limit"
chip, which cycled off, 3, 5 and 10, lit up, and never told a screen reader
whether it was on. The sweep has been clean since.

## 2. A control's accessible name against the words on it

Voice control says what it sees. When a control has an `aria-label`, that
label has to contain the visible text. Two exclusions keep this from filling
up with noise: a visible glyph (a bare ✕, ½, 2×) is not a word, and the
"What's new" `New` badge plus the trailing arrow are decoration on a link,
not part of its name.

```js
const norm = (s) => String(s || '').toLowerCase()
  .replace(/new/g, ' ').replace(/[→·×½]/g, ' ')
  .replace(/[\s\u00a0]+/g, ' ').replace(/[^\p{L}\p{N} ]+/gu, ' ')
  .replace(/\s+/g, ' ').trim();
// then: every button, a[href] and [role=button] with both a label and
// visible text must have label.includes(visible), for visible.length >= 4
```

Result at round 8209: no mismatches.

## 3. A field with no name, and a picture with no alt

A control a person can reach has to have a name. Hidden `input type=file`
pickers do not: the visible chip beside them is the control.

```js
// input:not([type=hidden]):not([type=file]), select, textarea
//   -> needs aria-label, aria-labelledby, label[for=id], or a wrapping label
// img -> needs an alt attribute (empty is fine for decoration)
```

Result at round 8209: no unnamed fields, no images without alt.

## 4. Focus against the thing that has it

An action that can remove, hide or move the row a person is standing on has to
answer one question before it runs: where does focus go when the thing it was on
is gone? Four rounds answered it the same way, and each was a separate red found
by driving the page rather than reading it:

- round 9008 - a row's Remove button dropped focus to the page body. Focus goes
  to the row that took the removed row's place, or the list's empty line when the
  list runs out.
- round 9009 - Undo put the row back and left focus on the body. It goes to the
  restored row, looked up by its id: a restore can reorder the list, so the index
  it had before is not where it comes back.
- round 9010 - a sort, a filter chip or Mix order rebuilt the list and dropped
  focus, though the same row was still on screen. Focus follows the row by id and
  the control by its own words, and only when the person was in a row - following
  someone and grabbing them are different acts.
- round 9011 - "Mark watched up to here" hides the row it sits on. The button
  vanished with the row and the next Tab started at the top of the page.

The shape to measure: focus the control, drive it, then read `document.activeElement`
and press Tab once. A body element, or a row two rows away, is the defect.

A sweep over every row chip in the queue, Watch later, favourites and history
found nothing further after those four: chips that only change a label keep
focus, and chips that open an editor hand focus to the field, which is right.

## 5. A sentence for a state the page cannot reach

A message written for an empty case is only worth its bytes if the empty case can
happen. Copy as chapters (`#markChapBtn`) carries "No moments to copy yet." for a
video with no moments, and the button is disabled whenever the moment count is
zero, so the sentence can never be shown: the person meets a dead button instead
of the explanation. It stays in the source rather than being deleted, because
deleting it would be a guess about a state nobody here has measured.

Measured at round 9016 with a picked file loaded: the whole moment row sits in
`#ctl-marks` inside `#controls`, which is `hidden` with `display: none` in that
state, and `#markAddBtn` measures 0x0. Moments hang off `curId`, which only the
link loader sets, so a picked file has no moment list at all. The row is
link-only, and the harness blocks every non-origin request, so no iframe player
ever loads. Until something can measure a link video, that sentence is unmeasured
dead copy, not a defect either way.

Its neighbours in the same row are reachable, which is why this is one line and
not a class: the two shift buttons refuse with their own sentence when a moment
would cross the start or the end of the video, and both are enabled as soon as
one moment exists.

The sweep this asks for: for each sentence written for an empty, blocked or
refused case, name the state that would show it, then check that some reachable
action leads there. One instance so far; the sweep is not finished.

## 6. A red pin you did not write

A test that fails on its first assertion is a test whose other assertions you have not read.
Round 9069 was one: a pin went red on main and its first line looked like someone else's
problem, because it said the announce box was off by default while round 9183 had shipped it
ticked. That part was true and not mine. Its later assertion said scanning "still writes the
highlighted action into the live region", which was exactly what my previous round had removed.
Stopping at the first red would have left a pin on main describing a page that no longer exists,
with my change as the cause and another round's number in the header.

The rule: when a pin you did not write goes red, read every assertion in it before deciding it
is not yours. Run it, read the whole file, and check each sentence against the change you just
landed. The first red is only the first thing the pin disagreed with.

The proof that a pin was already red is cheap and worth doing first: run it against a clean
checkout of main with `VP_TEST_HTML` pointing at main's own `index.html`. That separates "the app
broke" from "the pin's premise broke", and it also tells you which assertions the app still
satisfies.

## 7. A pin that states a property instead of a count

Round 9428 pinned the shortcut copy with the numbers of its day: "shift" matched two
rows and the sheet held 62. The sheet grew to 64, "shift" matched three, and the pin
went red reading a correct copy as a lie - it expected "Copied 2 matching shortcuts."
against a note saying 3. Nothing in the app had changed: the box showed three rows, the
note said 3, and the copied text was the heading plus those same three rows. A number
written into a pin records one moment, and the page moves on without it.

The repair states the relationship the number stood for, and takes both sides from the
page:

- the note's number equals the number of rows the search leaves on screen,
- that number equals the one the count line shows,
- every copied line is one of those rows, in order.

That last clause is what makes it a guard rather than a snapshot. A copy that reaches
for a row the search hid can still agree with its own note and pass a check of numbers
alone; compared against the rows on screen, it fails.

The rule: when a pin asserts a count, ask what relationship the count stands for, and
assert that instead. Derive both sides from the page, never from the list's length on
the day it was written.

## 8. Proving a guard can fail

A guard nobody has seen fail is a claim. Round 9094's pin passed the moment it was
written, which proves only that the page was already right.

Break the behavior on purpose, run the pin, and watch it name the disagreement. For the
copy, one line made the selection append a row it never showed:

```js
if (list.length) list = list.concat([list[0]]);
```

The pin failed with "Copied 4 matching shortcuts. over 3 rows", which is the sentence a
reader of the failure needs. Then restore the line; the proof belongs in the commit
message, not in the tree.

Two ways a guard passes without guarding anything, both worth checking for while the
break is in place:

- it asserts something that is true by construction, so no break can reach it;
- it over-matches, because a substring or a loose pattern is satisfied by half the page.

If the deliberate break does not turn the pin red, the pin is the thing to fix.

## 9. A sweep that came back clean: finder ranking

Worth writing down so the next agent does not run it again. For each of the 195 controls the
finder guard checks, type the words printed on the control and read the first row. Fifty-four of
195 do not put that control's own row first. Both causes are naming, not ordering:

- **Rows share a target.** Four rows land on the Choose files button ("Cancelled file picks keep
  your queue", "Local playlist keys", "Open with", "Glass file picker"), because their subject is a
  behaviour with no control of its own and that button is where you go to see it. Typing "Choose
  files" cannot pick one of four rows out of a set that all reach the same button.
- **Feature rows are named after the feature.** The row for the play/pause button is "Play pause
  button", for Cast it is "Cast to TV", for the queue's top-rated chip it is "Queue top rated from
  Watch later". The chip's words find them; they just do not rank them first.

Not one of the 54 has a row whose label equals the control's printed words, so an
exact-label-first rule changes nothing. The lever would be renaming visible palette labels, which
costs more than the ranking it buys. Left alone, measured.

## 10. The exports, round-tripped

Every "save as" in the app writes a file, and the question worth asking is not whether the file is
written but whether it opens correctly somewhere else. All five were measured and all five are
clean, so this is a record rather than a fix.

- **Backup.** Exported from a seeded profile, wiped every `vp-` key, reloaded so nothing was held
  in memory, imported the file back: queue, Watch later, favourites, notes and stats all returned
  identical. The file is JSON with 24 top-level keys.
- **Spreadsheet.** Parsed back with a strict RFC4180 reader: six columns in every row, a title
  holding a comma, a quote and a newline returns exactly as written, and a title starting `=` is
  written with a leading apostrophe, which is the formula-injection guard, not corruption.
- **m3u.** `#EXTM3U` header, one `#EXTINF` per row with the title flattened, and absolute
  `https://www.youtube.com/watch?v=` URLs, so it is portable. A device file cannot reach a saved
  list, so the file can never carry a local path.
- **Chart PNG.** 960 by 480, 458 distinct colours, so not blank; delivered as a `data:` URL from
  the canvas, not through `createObjectURL`.
- **Text file.** Plain text, LF only, 30 lines, quotes in a title preserved.

Three harness facts that each cost a probe:
- the backup import asks through `vpConfirm` before it adds anything, so a test that only sets the
  file sees nothing happen and an empty message; stub `vpConfirm` to resolve true;
- the exports that build a Blob arrive through `URL.createObjectURL`, so overriding it is how you
  read one without a download;
- the chart PNG does not, it uses `canvas.toDataURL`, so the same trick needs
  `HTMLCanvasElement.prototype.toDataURL` instead.
- and one about editing a bundle rather than reading it, which cost round 9707 (w2) a landing: find the app file by the
  name `index.html` loads, never by globbing `app-1.*.js`. After a hard reset the previous run's untracked bundle is
  still on disk, the glob picks it, and the edit lands in a file the page does not load - so the tree looks patched,
  the test passes against the file the page really loads (unpatched), and the landing carries an edit nobody can see.
  `python3 -c "import re;print(re.search(r'\"(app-1\.[0-9a-f]{10}\.js)\"',open('index.html').read()).group(1))"` is the
  whole fix, and it is worth applying to app-2 and every other bundle a lane touches.
- and the one that follows from it, which cost round 9708 (w2) its first landing attempt: a blocked round leaves the tree
  dirty, so reset onto origin/main *before* starting the next round, not after it fails. Round 9707 lost its land three
  times in one run; the docs round written straight after it was committed on top of the blocked commit, so the landing
  would have carried that round's two bundles and index.html inside a docs change. The gate refused it with "changed on
  the boot path", which is what a lane sees when it inherits a blocked round's tree - and it reads like a mystery until
  the reset-before-you-start habit is written down.

## 11. What a person types, round 9108

Every row answers to the words printed on its control, so a person who knows the control's name can
find it. This asked the other question: 96 plain words and phrases a person might type, with a file
open and every section expanded, reading the top five rows for each. Nothing was changed - the
numbers are the point, because the fix for a miss and the fix for a wrong first place are different.

68 of 96 put the right row first. 25 put a wrong row first. 3 returned nothing.

The three misses: "night mode" (the row is Change theme and the word never reaches it), "go back"
(Back 10s and Back 30s exist, the phrase matches neither), "laggy" (no row uses the word).

The 25 wrong first places have three causes, and only one of them is an alias problem:

- **Deep analysis outranks playback, six times.** The editor and WAV inspector rows are named after
  the word, so a label-prefix match beats the row the person means: "fast" lands on Fast replay
  button with Speed up button 4th, "faster" on Faster exact WAV analysis, "normalize" on Normalize
  one timestamp draft, "mirror" on Mirror timestamp drafts, "gap" on two WAV histogram rows,
  "reverse" on Reverse draft offset direction.
- **A substring accident, once.** "cut" lands on "Your own shortcut keys", because shortcut contains
  cut. Listening cut list is 2nd.
- **A lookalike wins, eighteen times.** Either the right row is in the top five but under a
  lookalike (dim, rewind, keyboard, theme, quiet, subtitles, captions, bookmark, save, timer, sleep,
  streak, loud), or no row says the word at all (translate, autoplay, next video, screenshot,
  delete, bigger text).

So 25 wrong to 3 missing: the wrong first place is the bigger problem, and it is the worse one to
have, because the person gets an answer that looks right. Aliases would close the 3 misses and the
6 no-row cases and would leave the 19 ranking cases untouched.

## 12. Aliases, and a rule that lost, round 9109 to 9111

**The word boundary, 9109.** The matcher compared substrings, so "cut" opened "Your own shortcut keys" because
shortcut contains cut. One plain fix, in the matcher and not in the catalogue: the four ranking tiers still decide
first, and inside a tier a match that starts a word comes before one that starts inside a word. Re-run of all 96
queries: exactly two changed, both better, the other 94 identical, wrong first places 25 to 24. The second one was
found only because the first was fixed - "print" ranked "File integrity" second on the fingerprint in its search
text. Nothing is dropped: the row that only carries the letters still appears, lower. That is the shape to reach for
before any list of synonyms.

**The playback-beats-analysis rule, rejected.** The proposal was one rule: when a word matches a row in the player and
a row in the analysis cards, the player's row ranks first. It was measured three ways on the same 96, and it lost
every time:

- demote every row outside the player card: 39 of 96 moved, several worse ("subtitles" opened "Subtitles file",
  "export" opened "Export swapped stereo", "fade" opened "Fade between songs", "restore", "download" and "search" all
  moved to a less right answer);
- demote the WAV inspector, the excerpt editor and the quiet map: 22 moved, still worse ("silence" opened "Choose
  single-side excerpt silence" instead of "Skip silence", "copy" opened "Copy WAV sample summary");
- demote only the WAV inspector: 12 moved, made "fast" worse and re-broke the "cut" fix above.

The reason is the finding, and it is worth keeping: **the analysis card contains the playback controls a person
means** - "Fast replay button" and "Listening cut list" both resolve inside the WAV inspector - so the surfaces are
not separable by container, and demoting analysis demotes the right answer. Of the six words the rule was for, only
"faster" would have improved. Do not retry this without a way to tell the two kinds of row apart that is not "which
card is it in".

**The aliases, 9111.** Three of the 96 returned nothing at all, and only three: "night mode", "go back", "laggy". Each
got the words on the row that already does the thing - the theme switch, Back 10s, Low-end mode - and the re-run moved
exactly those three, no other result changed.

The other five of the eight were not misses at all. "screenshot" (7 rows), "delete" (25), "autoplay" (4) and "bigger
text" (1) already return rows carrying the word, so they are ranking questions and an alias would be a second copy of
a word that is already there. "translate" stays a miss on purpose: the app reads captions and never translates them,
so there is no honest row to point at.

**Known lookalikes, left alone.** These put a plausible row first and are recorded rather than fixed, so the next agent
starts from the numbers instead of re-running the 96: fast, faster, quiet, loud, dim, subtitles, captions, rewind,
next video, autoplay, save, screenshot, bookmark, timer, sleep, delete, bigger text, streak, mirror, gap, theme,
keyboard, reverse, normalize. Of the original 25 wrong first places, 24 remain after 9109 and 9111.

## 13. Profile before optimising, and the three states a walk can be in

**The rule.** A keystroke that rebuilds a list does not need to scroll a row that is already on screen, and a forced
layout on the typing path costs more than every filter in the app. Measured on the finder at 320 px with the CPU at a
quarter speed: scrollIntoView was 46% of each keystroke, the filter and the ranking together were 3%, and the browser's
own paint was most of what was left. The round that was planned - a word index over 1873 rows - would have optimised
the 3%. Measuring the box and the row instead of calling scrollIntoView only moved the cost to getBoundingClientRect,
which forces the same layout: 49%. Both are gone now; scrolling happens only when the keyboard moves the highlight,
which is the only time the active row can be off screen.

Cumulative on that surface, same 18 keystrokes: median 260 ms to 186 ms, worst 1800 ms to 310 ms, elements per
keystroke 5492 to 134, the browse list 5640 nodes to 105.

**Known, not fixed.** The What's-new card was 57% of the CPU in the first seconds after load, from the staggered
announcements calling its render. It is a load-time cost, not a per-keystroke one, and it inflates any latency
measurement taken soon after boot - separate an idle window from a keystroke window before trusting either.

**The three states.** The finder walk in tests/round9098 measures a page in one state, and the page has at least three:
- boot, no video: 1020 controls on screen, 195 rows checked, the only unreached controls are the three section toggles;
- a local file open (#lpFile, the library player): 1514 controls, 319 rows checked, the same three toggles;
- the transport up: a saved video picked from the finder loads the YouTube iframe and brings the player section up -
  1716 controls, and again nothing unreached but the same three toggles.

The limit worth recording: the iframe cannot answer without a network, so the transport state is reachable headlessly
as a DOM state - the player, its dock and its controls all exist and are walked - but anything that appears only after
a real playback handshake from YouTube is not covered by that walk, and Play stays disabled.

Each of these asks a question whose answer is yes or no and whose two halves
are already on the page. That is what makes it a sweep rather than a review:
it does not need to know what any single control is for, so it covers every
control at once, including the ones added last week.

## Two landing rules this lane learned the hard way (w2, rounds 9707-9999)

**A WHOLEFILE pair must be written on the base the lock holds.** index.html moves every time another lane relinks a
bundle, so a pair written before the lock is stale by the time the gate reads it. The gate then falls back to the line
check and refuses with "a removed line is not authored by any patch script", naming the old `<script src="app-2...">`
tag - a message about a line, when the real fault is a hash taken from the wrong base. The fix is to have the re-apply
script write the patch module itself, inside the lock, from the base it reset to and the tree it produced. Round 9998
refused three times on this before the module was moved inside the hook.

**A rewritten guard needs a WHOLEFILE pair of its own.** The line audit wants every removed line carried by a patch
script. A guard rewrite is mostly removed lines - comments, a loop, its console line - and pasting eleven of them into a
patch module to say "I replaced the loop" is worse evidence than the two hashes that say exactly which file went from
what to what. Round 9999 needed this for an eighty-line test file, and the gate accepted it without complaint once the
base and result hashes were declared.

Neither rule weakens the audit: both hashes are checked against the base and the working tree, and a wrong one falls
back to the line check and fails there.
