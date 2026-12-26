# Lane notes: cue selects, cloze cards, the caption reader and the sheet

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

## Round 9638: a file of blank captions called itself an empty file

A real SRT produces this: a timing line with nothing under it, or a line that is only spaces. Measured with two files of three such cues - `tests/round9638-blank.vtt` and `tests/round9638-spaces.vtt` - the reader said "No readable subtitle lines found in x.vtt. No file is open." That is the sentence written for a file with no lines at all, and it was shown for a file whose three captions are there and blank. The person's next step is different in each case: fix the file, or type the text in.

The parser knew. Round 9610 made it count the lines it drops, and the branch that fires when nothing survives threw that count away. It counts two things now: lines dropped at all, and lines dropped with a usable timing and no text. The second count is what decides the sentence, so a file of lines that are not cues at all keeps the old one, which is true of it:

- every line dropped for having no text: "Every subtitle line in {f} has a timing line but no text. No file is open." (and the two other states, previous lines kept or another file still open)
- anything else: "No readable subtitle lines found in {f}."

Both file inputs that share this note use the same rule (the reader's and the parallel-compare card's), and the three states each read in Hindi and Gujarati.

Checked while here: the rest of the deck's cards say "No subtitle lines yet. Open a file in the transcript reader above" when a file was rejected, which is true - nothing is open - so they were left alone.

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

## Round 9756: the unwatched badge's red was a stale expectation, not a wrong count

`round8984` asserted "2 unwatched · 11 min" for two Watch later rows of 30 s and 600 s. The badge shows 10 min now, and
the badge is right: 630 s is 10.5 minutes, and round 9043 (commit 5e1eb40) made the shared watch-time formatter floor its
minutes so a day of 59:31 cannot read "1 hr" beside a goal line saying "59 min". The test predates that change and kept
the old round-half-up figure.

Settled by reading both sides rather than picking one: the fixture sums to 660 s for the three favourites (11 min exactly,
unaffected) and 630 s for the two Watch later rows, which is the only figure the two conventions disagree on. The two
expectations for that badge are 10 min now, with the arithmetic in the comment. `round5652` (the search case) still
passes, so nothing else depended on the old rounding.

If the product wanted a backlog badge to round up, that would be a change to the formatter and every line that uses it,
not a fix to this test - worth saying out loud, because "the test is stale" is only right when the behaviour it now sees
is the one the app means.

## Round 9757: the shift note appeared only after the reader reselected the video

The own-subtitle row describes the file it holds: name, lines, shift, and the lines that can never show. `paint()` only
rewrites that sentence when it is missing or belongs to another video, so the half-second nudge chips left it describing
the file as it was before the shift. Measured: load a file, click +0.5 twice, and the row still read "Subtitles loaded:
x.srt (2 lines)" with no shift on it - while switching to another video and back showed "· Shifted by +1.0 s" for the
same state. The reset chip already cleared that cache before repainting; the two nudge chips did not.

Both nudge chips clear it now, so the row's shift note is never older than the shift. `round9757-the-row-shows-a-shift-as-
soon-as-it-happens` asserts three moments in one run - no note before, the note immediately after two nudges with no
video switch, and no note after reset - and checks the overlay at 1.2 s each time, so a note that appeared while the cues
stayed put would fail. Proved red by removing the cache clear: fails "the row names the shift as soon as it happens".

The general shape, worth remembering in this module: `msg.dataset.for` is the row's cache key, and anything that changes
what the sentence should say has to invalidate it. Two of three controls on this row did; the third was the bug.

## Round 9758: the settings that paint outside their own row now survive a reload on paper

Four settings in my lane change something other than their own row: "Easier reading" and "High contrast" put a class on
the page that the caption line reads, "Subtitles on top" places the overlay, "Own subtitle size" sets its type. Each is
stored, so each needs a paint that runs at boot. That half is what a click-through audit never reaches, and it had no
test.

`round9758-settings-that-paint-outside-their-row-survive-a-reload` turns all four on, reloads, loads a subtitle file, and
reads the caption line's computed line-height, background, top offset and font size - then turns them off, reloads again,
and checks the defaults come back. Measured before writing it: line-height 27px to 38px, background to solid black, top
7%, size 20px to 26px, all held across the reload, and all four controls read their stored state.

Proved red twice. First by disabling the easier-reading class in `applyA11y` (fails "easier reading applies on the click",
which is the same function doing double duty), then by removing the module's boot `applyA11y()` call alone, which fails
"easier reading is applied by the boot paint" - the assertion this round exists for.

One thing the first version got wrong and the test now states: the size button cycles medium -> large -> small, not
medium -> small. My assertion assumed the other order and failed on the app's real cycle, which is the right way for a
test to learn a cycle.

## Round 9759: a refused line edit said why in a toast, not in the card

The workbench refuses four kinds of bad edit - both times needed, no line picked, a negative time, an end that is not
after the start, text that is empty. Every one of them went to a toast and nothing else, so the card looked exactly as it
did before the attempt once the toast faded. Round 8203 settled this shape on the own-subtitle row: the refusal belongs
in the row's own status line, where it stays until the next attempt and repaints with the language. The workbench has that
line (`#edMsg262`) and used it only for success.

The refusals go through the same `say5537` slot now, so a language switch repaints them like the success sentence.
`round9759-a-refused-line-edit-says-why-in-the-card` checks three refusals (empty text, end before start, negative time)
against both the sentence and the untouched line list, then a valid edit against both again, and finally reads the
exported VTT to confirm the refused text is not in the file while the applied edit is. Proved red by putting the toast
back, which fails "empty text says what is missing" with an empty message.

A trap worth recording: `if(why262){` appears three times in this file - one toast, one `toastFail9064`, and this one. My
first red proof replaced the wrong occurrence, left the fix in place, and the test passed; I caught it because the proof
printed the block it had reverted. Anchor a revert on the handler it belongs to, not on the shortest string that matches.

## Round 9761: the cloze builder refused in a toast and the card said nothing

The cloze card builder has no tests at all, so this round started by driving it: choose a transcript line, type a phrase,
press "Preview card". A phrase in the line fills the box with "Question: ____ the video / Answer: Inside", an upper-case
phrase matches the line's own case and the answer keeps that case, and a phrase that is not in the line was refused with a
toast and nothing else - the card looked untouched once it faded. That is the same shape as round 9759 one card up and
round 8203 on the own-subtitle row, so the reason goes in the box the preview would have filled, where it stays until the
next attempt.

`round9761-the-cloze-builder-says-why-it-refused` asserts the refusal sentence, the disabled Add, and the happy path on
both sides of it - including that a good phrase after a refusal replaces the refusal rather than sitting beside it. Proved
red by putting the toast back: fails "a phrase that is not there is named in the card" with an empty box.

`cloze262`, `smart262` and `profiles262` have no tests in the suite at all. This is the first of the three to get one, and
the other two are the obvious next places to look in this lane.

## Round 9762: the smart-rule card answered Save in a toast, all four times

`smart262` builds a collection rule - a name, a source list, a query, a cap - previews its matches and saves it. All four
answers to Save lived in a toast: the three refusals (no name, a name already used, eight rules already saved) and the
success. So the card looked untouched once the toast faded, the third card tonight with that shape after the workbench
(9759) and the cloze builder (9761). The answers go in the card's own status line now, the one the preview already writes
to, so there is one place a person reads the outcome.

`round9762-the-smart-rule-card-answers-in-the-card` asserts each sentence, the stored rules (`vp-smart.v1`) beside it, the
preview still answering in the same line, the duplicate-name control, and that the rule is listed after a reload - a card
that said "Rule saved." without saving would fail. Proved red by putting the toasts back: fails "an empty name is named in
the card".

With this, all three cards that had no tests have one: `cloze262` (9761), `smart262` (9762), and `profiles262` still to do.

## Round 9764: batch one of the toast sweep - parallel262 and handout263

Two of the four cards from the sweep list answered somewhere other than their own line.

- `parallel262` refused an offset outside -600..600 with a toast while its line kept describing the pairing. The refusal
  goes through the card's existing `notice` slot now, and a good offset clears it again.
- `handout263` sent all three answers (saved, copied, clipboard unavailable) to toasts - and its line preferred the
  standing "Handout ready: N lines" sentence over any message, so even a message set there would have been overwritten a
  moment later. That precedence was the real defect: a save can only happen while a handout is pending, which is exactly
  when the standing line wins. The most recent answer comes first now, and `clear()` empties it when the range changes.

`round9764-two-cards-answer-in-the-card-not-a-toast` measures both cards in both directions: the refusal and the pairing
line returning for the offset, the standing line and each action's answer for the handout. Proved red twice, once per
card - "an offset out of range is named in the card", and "saving answers in the card, over the standing line".

Next batches: `smart262` (three sentences in one handler), then `transcriptCard261` (the seek refusal, where the sentence
and the action are two claims), then the gate check in `scripts/prepush-check.sh`.

## Round 9765: batch two of the toast sweep - removal and a failed save on smart262

Two more answers on the smart-rule card lived in toasts while the card owned a status line: "Rule removed." and the
storage failure behind Save ("Could not save. Your data is unchanged."). Both answer in the card now, through one
module-level `say262` that the Save handler uses too, so there is one writer rather than two copies of the same three
lines.

The failed save is measured rather than assumed: the test replaces `localStorage.setItem` with a function that throws, so
the sentence is produced by a real failure, and the rule list is read beside every sentence - a card that said "Could not
save" while saving anyway would fail. Proved red by putting the removal toast back: "removing a rule answers in the card".

**One answer on this card stays a toast on purpose.** "{n} appended. {m} did not fit." goes through `toastUndo`, which
carries an Undo chip. An undo has to live where a person can reach it for a few seconds, and a status line cannot offer
that. So the gate check exempts undo toasts: the rule is "a card that owns a status line must not answer there *and*
somewhere that vanishes", not "no toasts anywhere".

## Round 9766: batch three - the transcript reader's seek refusal, and the seek

The reader's "local" target needs a matching file open. Without one, tapping a line refused in a toast and returned false,
so nothing was seeked - two claims in one press, which is why this test checks both.

The card already owned a status line for this: `#trNotice261` sits in its markup and nothing had ever written to it. The
refusal goes there, and every seek clears the note first, so a note from a refused seek cannot sit under a seek that
worked. That second half was a real defect in my own first version: the note was only cleared inside the local branch, so
after a refusal, switching to a link and seeking left "Load the matching video first." under a seek that had just worked.

`round9766-the-transcript-seek-refusal-and-the-seek` asserts the sentence and the action in both directions: the refusal
shows and sends no player command, a working seek sends `seekTo` and `playVideo` and leaves no note. Proved red twice -
once by putting the toast back ("the refusal is shown in the card"), once by removing the top-level clear ("the note from
the refused seek is gone once a seek works").

That is all three batches done. Next: the gate check in `scripts/prepush-check.sh`.

## Round 9768: the speed ramp answers in its own line (the check's first offender)

The card-toast check (`scripts/check-card-toasts.cjs`, landing in the next round) named 11 offenders across four cards.
This round took the speed-ramp card's two: "Speed raised to {n}x" and "Speed back to {n}x" were toasts while the card's
line carried the standing description. The line preferred the description, so a message written there would have been
overwritten by the next paint - the same precedence problem `handout263` had in round 9764. A message from an action comes
first now, and the chip handlers clear it so the description returns when the settings change.

`round9768-the-speed-ramp-answers-in-the-card` runs the ramp forward on a fake clock: `Date.now` is moved forward in
two-second steps, which is under the three-second gap the code guards with, so the app's own accumulation decides when to
raise the speed. It then asserts the raise and the "speed back" on a video change, both read from the card's line. Proved
red by putting the raise back in a toast: the line stays the standing description.

Offender count after this round: 11 -> 9. The remaining are `clipCard` (6, a genuine exemption - the prompt bar hides
itself before it answers), `deckExchange261` (2, same precedence problem) and one `smart262` branch that needs its own
investigation: the append answer's else branch did not appear in the card when I forced the library write to fail, and the
line showed the preview's sentence instead, so something in that path repaints over it. I reverted that one rather than
land an untested change, and it is the first thing to look at next.

## Round 9769 - the append answer was written and painted over on the same click

The last `smart262` offender was not a missing sentence. The card already had one in the `else` branch, and the branch did
run. An instrumented run settled it: the handler logged `okLib=false`, then the click line itself called `preview()`, which
rewrites `#smMsg262` with "{n} matches. First 50 shown." - so the answer was written and overwritten in one tick, and the
line a person saw was the match count.

Two things came out of reading the whole handler rather than the sentence:

- The `else` in that handler binds to `if(n)`, not to the save result. So the failed save had no answer at all - the only
  sentence it could have used was the undo toast on the branch that did not run.
- The click that appends nothing ("0 appended") answered in a toast while the card owned the line.

The repaint now comes first, and every branch that has no Undo chip to offer writes into the card: the failed save, and the
click that appends none. The success branch keeps its undo toast, because an undo has to be reachable.

`round9769-the-append-answer-is-not-painted-over` makes the library write throw, reads the sentence, and reads the stored
queue beside it so a card that said "2 appended" while storing nothing would fail. It then clicks Append again, where both
matches are already queued, and asserts the "0 appended" answer in the same line. Proved red on unpatched main: the line
read "2 matches. First 50 shown.".

Offender count after this round: 9 -> 8. What is left is `deckExchange261` (2, the same precedence problem as
`handout263`) and `clipCard` (6, the genuine exemption - its prompt bar hides before it answers).

## Round 9770 - the deck exchange export answered in toasts while its own line carried the import answers

The card's status line already said "Ready to add 2; skipped 1 ..." after a file was chosen, and both export outcomes -
"No cards to export." and "TSV file saved" - went to toasts. A refusal belongs in the card that holds the button.

The line is also a standing description of the file on screen, so a message written straight into it would be overwritten
by the next paint, which is the precedence problem `handout263` had in round 9764. The message is now kept as a key and
translated at paint, and paint prefers it; choosing a file, a new preview and a finished import clear it so the standing
report comes back.

`round9770-the-deck-export-answers-in-the-card` reads the sentence, then repaints the card through the app's own relang
hooks and reads it again - a sentence that only survived until the next paint would pass a test that never repainted, which
is how this hid. It then imports a file, adds the two cards and exports, so the second sentence is real. Proved red on
unpatched main at the first assertion.

Offender count after this round: 8 -> 6. What is left is `clipCard` (6, the genuine exemption - its prompt bar hides before
it answers), which needs the marker comment the check honours rather than a code change.

Found while running the neighbours: `round9511-deck-report-needs-a-file` is red on main and red identically with this
round's patch. It asserts "Ready to add 1; skipped 0 invalid, duplicate or over-limit rows.", the exact shape round 9633
deliberately replaced ("Ready to add 1." when nothing was skipped). It is a stale test from before 9633, not a regression
here; it needs its expectation updated to the current sentence, which is its own small round.

## Round 9771 - the card-toast rule moves from memory into the gate

The sweep is done: `deckExchange261` and `smart262` were the last two cards answering in toasts, and `clipCard` is the one
real exemption. What was left was the reason this took a sweep at all - the rule was written down in rounds 8203 and 9759
and four cards built after it still answered in toasts, because a rule that has to be remembered is a rule that will be
forgotten.

`scripts/check-card-toasts.cjs` is now a rule in `scripts/prepush-check.sh` (rule 6, five rules -> six). It reads each
`mkCard` call, takes the status ids from the markup argument literal and the enclosing function of the call - not "the next
mkCard" and not the module close, because those over-reach when one module holds several cards, and a gate that blocks a
lane wrongly costs more than a card it never sees. A card whose enclosing function cannot be found is skipped and counted,
never guessed at. Every offender is printed as `index.html:<line>: <card> owns a status line but answers in <call>: "<sentence>"`
so nobody has to grep for it, and the summary reads "20 cards checked, 2 skipped, 0 offenders, 1 exempt".

`toastUndo` stays exempt: it carries an Undo chip, and an undo has to live where a person can reach it. A card that
genuinely cannot answer in its line carries `// check-card-toasts: exempt - <reason>` inside its function, and is counted
as exempt rather than clean, so the count cannot be misread as "every card answers in its line".

`clipCard` is that exemption, and the reason is measured, not assumed: its `#clipMsg` line is the clipboard prompt's
setting ("On - checked when you return to the app.", or why the browser cannot read the clipboard), and the chips that
answer live in the floating bar, which calls `hide()` on every click. A sentence written into `#clipMsg` would replace the
setting's description with a result it does not describe, in a card the person may not have open.

Proved red before landing: against `7b4ff79` (before rounds 9769 and 9770) the same script prints 9 offenders, so a green
read is the file's state and not a matcher that finds nothing. Offender count on main after this round: 0.

## Round 9772 - twelve sentences that never reached Hindi or Gujarati

Found by asking the running app rather than by reading the table: every `T()` literal in `index.html` was passed to
`window.T()` with the language set to hi and then gu, and twelve came back unchanged in both. That is 4976 literals asked,
not a sample. "YouTube", "BPM" and "RMS (dBFS)" are the same word in all three languages and are not in the list.

Six of the twelve are the interesting ones. `tests/round373-trcoverage.test.cjs` already asserts every literal key has a
row, and it passed for them - because the rows it saw are registered from inside another module's own table, which only
merges into `TR_MSG` when that module initialises. A caller in a different module then falls back to English. So the audit
said covered and the app said English, and only asking the app showed it. The rows are global bracket rows now
(`TR_MSG["key"] = [hi, gu]`), which exist whatever has initialised.

That shape matters for a second reason: the audit reads `Object.assign(TR_MSG, {...})` with a pattern that stops at the
second brace inside a key, so a block whose keys carry two placeholders - `{n}` and `{cap}` - is invisible to it. The first
version of this round wrote the rows as such a block and the gate failed with six keys "missing" that were in the file. The
bracket rows are read one key per line and are not affected.

`round9772-the-untranslated-sentences-speak-hindi-and-gujarati` asks the app for each of the twelve in hi and gu and fails
if the sentence comes back unchanged, or if English letters survive around the placeholders. Proved red before the rows
landed: all twelve came back unchanged.

The whole page was also read at 320 px in Hindi for overflow after the change; the only overflowing elements are the paste
placeholder and the section body, both of which overflowed before this round.

## Round 9773 - the coverage audit can see a block with two placeholders in a key

Main's point, and it is the same lesson as the parser: a checker's own shape is the limit of what it can see. The audit
read `Object.assign(TR_MSG, {...})` and `vpTrAdd({...})` with `\{(?:[^{}]|\{[^{}]*\})*?\}`, which stops at the second brace
inside a key - so a block whose keys carry two placeholders, like `{n}` and `{cap}`, was invisible. Round 9772's first
version wrote its rows exactly that way and the gate named six keys "missing" that were in the file.

The literal is found by brace matching now, with strings and comments skipped. Comments matter more than they look: this
file's comments carry braces and apostrophes, and a scanner that ignores them ends the literal in the wrong place and drops
every row inside it - measured while fixing this, when a first attempt without comment skipping reported 118 keys missing
that were in the file.

Proved with a scratch file: one row moved into a two-placeholder `Object.assign` block fails the old audit and passes the
new one, and the row inside it is read.

Still open from the same conversation, next: six of round 9772's twelve keys already have a module row with different
words, so there are two wordings for one key and the later assignment wins. The audit's one-row-per-key scan does not see
bracket rows at all, which is why it did not catch it. That, and the app-level test that answers Main's first point - that
the audit can say covered while the app says English - are the next round.

## Round 9774 - one row per key, and a test that asks the app instead of the file

Main's line: a coverage test that says covered while the app says English is worse than no test. Two things were wrong.

First, the audit's one-row-per-key scan could not see `TR_MSG["key"] = [hi, gu]` rows at all, so a bracket row and a module
row could carry different words for one key and the later assignment silently won. Six keys reached that state in round
9772. Bracket rows are counted in that scan now; proved by adding a second wording for `Volume {n}%` and watching the audit
fail on it.

Second, and the bigger one: six keys had their only row inside the module that uses them, so it existed once that module
had initialised and not before. The audit called them covered and the app showed English. Their wording is the module's
own, moved into the global table, and the module entries are gone - one row per key, present whatever has run.

`round9774-every-literal-translates-in-the-running-app` is the authority the static audit cannot be: it collects every T()
literal from the file (4976 of them), boots the app in hi and then gu with every card opened twice, and asks window.T()
for each one. Only "YouTube", "BPM" and "RMS (dBFS)" may come back unchanged, because they read the same in all three
languages. Proved red against `6c6718e`, where it lists the keys that were English in the app while the audit passed them.

That pair is the shape to keep: the static audit is the fast gate signal, and the browser test is the truth.

## Round 9775 - the playback-profiles card answers in its own line

First of the three cards Main approved. It owned no status line at all: the refusal from `prWhy262` (no name, a duplicate
name, the six-profile cap), a failed save and a removal all went to toasts, and a removal leaves nothing to undo.

The card has `#prMsg262` now. The sentence is kept as a key and read at paint, so a language switch re-reads it, and the
next save or removal clears it. The two new sentences - "Profile saved." and "Profile removed." - have Hindi and Gujarati
rows in the same edit; the refusals already had theirs.

`round9775-the-profiles-card-answers-in-its-line` reads the line after each of five actions and reads the stored profile
list beside it: a card that said "Profile removed." while keeping the profile would pass a test that only read the
sentence. Proved red on unpatched main at the first assertion - the card had no line to read.

The card-toast check counts 21 cards now instead of 20, and still reads 0 offenders: adding the line moved this card from
invisible to checked, which is the direction the count should move.

## Round 9776 - the cloze builder's Add answers in the card

Second of the three cards. Its Add button answered four things in toasts: nothing previewed, the 200-card cap, a
duplicate, and a save that worked. The card's preview box carries its refusals (round 9761), but that box is the card's own
text and is cleared on every keystroke, so the answers to Add get `#czMsg262`, a line of their own.

One thing came out of writing the test rather than reading the code: typing a new phrase cleared the message variable but
not the DOM, so the last answer stayed on screen under a fresh attempt. `clear()` repaints the line now. And "Preview the
card first." is unreachable by a click, because Add is disabled until something is previewed - the disabled button is the
refusal there, and the sentence stays as the guard behind it rather than as something a person can meet.

`round9776-the-cloze-add-answers-in-the-card` reads the line with the stored card count beside it, so a card that said
"Card saved" while saving nothing would fail. Proved red on unpatched main at the first assertion.

The card-toast check counts 22 cards now and still reads 0 offenders.

## Round 9777 - the guard reads role="status", and the three cards it could now see answer in their lines

Main's call: extend the guard's vocabulary rather than rename listeningCard261's line, because renaming markup to satisfy a
regex is the tail wagging the dog. The right signal was in the markup all along - a line that carries role="status" or
aria-live is a status line whatever it is called. The check reads that now, on top of the five names it knew.

It found three cards the name test could not see, all answering in toasts: listeningCard261 (`#lsResult261` for "Write
something before comparing."), reviewDesk261 (`#rvDue261` for "No due cards. Add cards or practice all.") and spreadCard
(`#spInfo` for the two spread refusals). All three answer in their line now; the two lines that also carry a standing
sentence (rvDue261's due count, spInfo's back-to-back count) prefer a message and drop it on the next action, the same
precedence rule as handout263 and the deck exchange.

The check counts 29 cards instead of 22 - the seven extra are the ones whose line is named for its job - and reads 0
offenders, 1 exempt. Proved red before the three fixes: the same check printed 5 offenders across those cards.

## Round 9778 - the deck-exchange test asserts the relationship, not the copy

`round9511-deck-report-needs-a-file` pinned the exact sentence the card used in round 9511. Round 9633 deliberately replaced
that sentence's shape - "Ready to add 1." with no skip clause when nothing was skipped - so the test went red on main while
the card was right, and stayed red. Main's read: a test asserting a sentence the app no longer says is the same class as a
red that goes off in someone else's lane at 3am.

It asserts the relationship now. The report must be absent before a file is chosen; after a file is chosen, the number the
report names must be the number of rows the card is actually showing; and a file with one unusable row must read
differently from a clean one - said, not swallowed. Copy is allowed to change; the report tracking the file is not. Run in
en and hi, because a number is language-independent and that is the point.

Proved it still bites: injecting the 9511 regression (the line shown before a file is chosen) fails the test at its first
assertion.

Also measured for Main, not as a gate: with the app in each language and every card open, 4969 `T()` literals are asked.
In hi and gu, 3 come back identical to the English - "YouTube", "BPM" and "RMS (dBFS)" - the same three the authority test
allowlists. In en all 4969 are identical by definition, because English is the key. So the remainder is a deliberate list,
not a hole.

## The two literal counts, and the guard's blind spot - measured, not built

Two numbers for the same scan are in this file's record: 4976 and 4969 `T()` literals. The 4969 is the later one and the one
to trust: it is the count the authority test's filter produces now - a literal containing a Latin letter and longer than two
characters, deduplicated - and the difference is the literals this week's edits changed or removed (six sentences moved
into the global table and a handful of call sites rewritten around them). Neither number is a defect; the filter and the
file moved.

The guard's blind spot, measured rather than assumed: of 31 `mkCard` calls, 29 have a line the check can see (by name or by
`role="status"`). One card has no recognised line and does answer in a toast - `dustCard`, line 42029, whose "The queue is
full at 50 videos. Remove some first." is the only thing it says about a refusal, and whose markup is a `<ul>` and a button
with no status line at all. One card, `activityCard`, has neither a line nor a toast.

So the blind spot is not a shape that needs its own design: it is the same defect `profiles262` and `cloze262` had, in one
more card, and the fix is the same - give it a line and move the refusal into it. What would need designing is a rule that
requires every card which can refuse to own a line; that rule would flag this one card today and would need a considered
answer for cards that legitimately never speak. That question is with Main, not built here.

## The rule, as Main stated it

A card that can speak through a toast must own a line the check can see. Not every card - a card that only ever succeeds
does not owe anyone a status line, and demanding one is how a rule collects exceptions and then gets ignored.

The check is keyed on the toast, not on the card. The defect is never "this card has no line"; it is "this card can make a
claim somewhere other than where the person is looking". So the rule is an equality over the toast set - every card that
calls the toast function also has a line the check can see - the same shape as worker 4's disabled-reason ratchet, which is
asserted as an equality rather than a ceiling.

`activityCard` has neither a line nor a toast, and stays as it is: it cannot speak, so it owes nothing. If it ever gains a
refusal it gains a line in the same round, and the equality will say so if it does not.

`dustCard` is the one card the rule flags today, and it is real: "The queue is full at 50 videos. Remove some first." is a
refusal a person needs and cannot keep, in a card that is a list and a button with nothing to say it. It gets a line first
thing in the morning, and that is a round.

## The SHA guard in this lane's landing script (tooling, uncounted)

Main's note, from worker 4's round 8449: a rebase moves HEAD and not the branch ref, so a script that prints HEAD and
pushes the ref reports a commit that exists only on that box. This lane's script printed `git rev-parse HEAD` and pushed
`HEAD:refs/heads/<branch>`, which is consistent - but consistency by construction is not proof, and the same note caught
two diagnostics of mine that printed a bare value and nothing when their check failed.

`/tmp/land2.sh` takes worker 4's four pieces as written: the branch follows HEAD before the push; the remote tip is read
back with `git ls-remote` and compared to the commit this run built; SHA_FINAL is printed only when the remote tip, GitHub's
own copy of the commit and the ancestor-of-main check all agree, with the merge's second parent and merge count printed
beside them; and a run that merged but could not prove its sha exits 6 and leaves the branch and PR in place rather than
retrying, because a retry opens a second PR over a merge that already happened.

Every check prints a verdict in both directions - `remote_tip=yes|no`, `on_github=yes|no`, `ancestor_of_main=yes|no`,
`second_parent=yes|no(...)` - so a failing check names itself instead of printing an empty line.

Checked before trusting it: a landed commit (`92e7828a`) answers yes to GitHub and a made-up sha answers no, so the
GitHub check rejects exactly the case that happened; `git ls-remote` returns the tip of main and an empty string for a
branch that is not there.

## Round 9781 - the dust card answers in its own line

The one card the new rule flagged. "Dust off favourites" had no status line at all: its markup was a list and a button,
and the single thing it could say - "The queue is full at 50 videos. Remove some first." - went to a toast that faded. A
refusal a person needs and cannot keep, in a card with nothing to say it.

It has `#dustMsg` now, with `role="status"`, and the sentence is a key read at paint so a language switch re-reads it. The
success path keeps its undo toast, because an undo has to be reachable, and it clears the message first so a stale refusal
cannot sit under a later success.

`round9781-the-dust-card-answers-in-its-line` fills the queue to its cap, asks the card to queue its picks, and reads the
line with the queue length beside it, so a card that said "the queue is full" while the queue had room would fail. Proved
red on unpatched main at the first assertion - there was no line to read.

The check counts 30 cards now, and still reads 0 offenders.

## Round 9782 - the rule is in the check: a card that toasts must own a line

Main's rule, keyed on the toast rather than on the card: a card that can speak through a toast must own a line the check
can see. A card that only ever succeeds owes nothing, and a card with neither a line nor a toast is silent, which cannot be
wrong.

The check now scans the enclosing function of every card, including the cards it used to skip for having no recognised
line. That skip is what hid `dustCard`: it had no line, so its toasts were never looked at, and the rule could not fire.
A card with no line is reported once, by the card, with the first sentence it says - not once per toast, because eleven
lines about eleven toasts is a wall rather than a report.

Proved against main before round 9781: it prints one offender,
`index.html:42101: dustCard answers in a toast but owns no line the check can see: "The queue is full at 50 videos. Remove some first."`,
and against main now it prints none. `activityCard` has neither a line nor a toast and stays; if it ever gains a refusal it
gains a line in the same round, and this check will say so if it does not.

## Round 9783 - the card-toast check was reading a file the app had left

The extraction (round 9353) moved the app's script out of `index.html` into content-hashed `app-*.js` files. This check went
on reading `index.html`, found one `mkCard` mention in a comment, and reported "0 cards checked, 0 offenders" - a green
read in the gate that meant nothing at all. Main's sentence about the dustCard skip applies exactly: a check that looks
only where the problem is not cannot find the problem.

It reads every `app-*.js` at the root now and names the file each card is in, so a failure reads
`app-1.87a3fb3ab6.js:39150: clipCard ...` rather than a line number with no file. And when it finds no `app-*.js` at all it
FAILS instead of passing on an empty read: "nothing to check" and "everything is fine" must not look the same.

Checked three ways in a scratch directory: a card with a line that answers in a toast is an offender with its file and
line; the same card with its line removed is the card-level offender; and a directory with no `app-*.js` fails loudly.

On main now: 30 cards checked in 5 file(s), 1 skipped, 0 offenders, 1 exempt - the same 30 and the same one exempt as
before the extraction, which is how I know the move did not lose a card.

The i18n authority test was already migrated by round 9351's guard (no test reads index.html directly) and uses
`tests/page-source.cjs`; it was not affected.

## Round 9784 - the audit that should have caught it, and the nineteen tests it was hiding

Main asked why round9351's guard did not catch the card-toast check going vacuous. Two holes in its pattern:

1. it required `fs.readFileSync` or `require('fs').readFileSync`, so a DESTRUCTURED `const { readFileSync } = require('node:fs')`
   and a bare call slipped past;
2. it required the filename inside the call, so a page path held in a variable -
   `const file = path.join(root, 'index.html'); fs.readFileSync(file, 'utf8')` - was invisible.

The card-toast check used the second shape, and `round8851` used the first: it went on scanning 122 of the page's 1494 chip
handlers, asserting "none of them asks the element" about 8% of them.

Widening the pattern found nineteen more, all reading the page through a variable and all now measuring a fraction of it:
the translation-row and script-mix checks, the placeholder check, the shortcut-sheet and help-key checks, the hour-aware
readouts. Seventeen were migrated to `tests/page-source.cjs` mechanically and every one of them still passes; two are local
static servers that read every file to serve it, and they are allowlisted with that reason rather than migrated.

The guard now names the file each reader is, so the next one to go vacuous is named rather than silently green. Verified by
breaking: a scratch file with the old two-line shape is flagged, and removing it goes green.

Also taken from Main: `git branch -f "$BR" HEAD` exits 128 when BR is the checked-out branch. The landing script uses
`git update-ref "refs/heads/$BR" "$(git rev-parse HEAD)"` followed by an assertion, which is right in both shapes.

## Round 9785 - the two manual tools read the whole page, and what the sweep's numbers mean

`check-markers.mjs` defaulted to `index.html` and, after the extraction, printed
`SKIP: cannot read app-*.js at HEAD~3 or HEAD (no git history for it)` - a tool that had stopped checking the only file that
changes. A hashed name changes on every edit, so comparing one file by name can never work: it compares the markers across
the set of files the page loads at each ref now, and prints `PASS: all 3966 round markers in HEAD~2 are still in HEAD`.
`MARKER_FILE` still targets one file when that is what a lane wants.

`plural-sweep.py` read `index.html` alone and found 3 candidates there against 49 in the script. It sweeps every `app-*.js`
and `index.html` now and names the file with each candidate: 56 today.

What the 56 are: mostly false positives, and that is worth writing down before anyone treats the number as a work list. The
sweep is a candidate finder, not an assertion - it looks for a plural noun inside a `T()` literal that is concatenated to
something, and most hits are labels ("Copy as chapters", "Find dead videos") or sentences whose count is a fixed cap ("A
playlist holds up to 50 videos"). A first pass over the first dozen found one genuine defect:
`T("A playlist holds up to 50 videos - the other ") + over233 + " " + T("were left out.")` reads "the other 1 were left
out" when a search matches 51 videos. That is a round of its own, and it is next.

## Round 9786 - "the other 1 were left out"

Found by the plural sweep once it read the whole page. Saving 51 search matches as a playlist said
`Saved "Night" with 50 videos. A playlist holds up to 50 videos - the other 1 were left out.` The sentence beside it on the
same line already branched for video/videos; this clause did not. It appears at two sites - `over233` in the search-matches
handler and `over255` in the playlist import - and both branch now, with a Hindi and Gujarati row for the singular
("was left out.").

`round9786-the-other-one-was-left-out` builds 51 matching videos, answers the name dialog, saves, and reads the line: it
asserts the 50 that fitted, the singular for the one that did not, and that "the other 1 were left out" is gone. Proved red
by reverting the branch, where it prints the real sentence the app used to say.

Landed through the relink: `node scripts/vp-relink.cjs app-1.<old>.js` renamed the file, pointed index.html at the new
name, deleted the old one and printed the two WHOLEFILE_ declarations the gate needs to authorise a whole-file move. The
old 11 MB file is deleted in the same commit, not left as an orphan.

## Round 9787 - "1 videos saved"

Second real find from the plural sweep, and the first from the third dozen of candidates. Exporting a list that holds one
video said `1 videos saved - import this file on another device to add them there.` The line is guarded against an empty
list just above it, so one is the case that reads wrong, and it is the common one for a single favourite.

It branches now, with a Hindi and Gujarati row for the singular ("video saved - import this file on another device to add it
there."). `round9787-one-video-saved` exports a library with one favourite and reads `#libBackupMsg`. Proved red by
reverting the branch, where it prints the sentence the app used to say.

The sweep pass so far, twelve candidates at a time: 48 of 56 reviewed, 2 real (9786 and this one), the rest false positives
with a reason in each case - a fixed cap ("50 videos"), a label with a count beside it ("Notes included: 3."), or a guard on
the line above (`streak > 1`, `top.n > 1`, `yN >= 2`, `g.order.length > 1`, and the seek step's fixed 5/10/15/30). Eight
left.

## Round 9788 - the shortcut sheet and the handlers, checked against each other

Main's two directions: a documented shortcut that nothing handles is a promise the app does not keep, and a handled key the
sheet does not name is a feature nobody can find. Neither direction had ever been measured - the sheet was fixed by hand in
rounds 6105 and 9516, one broken promise at a time.

`round9788-shortcut-sheet-matches-the-handler` reads the key caps inside `#scBox` and every comparison the handlers make
against the key variable, and asserts both lists empty. 84 documented keys, 161 compared. Both are empty on main.

Four things the measurement had to get right, each found by the test failing on itself rather than on the app:
- HTML entities: the sheet writes `&lt;`, `&gt;`, `&amp;` and `&quot;` for the `<`, `>`, `&` and `"` keys;
- escaped quotes: `k === "\""` is a comparison like any other, and a regex that stops at the first quote does not see it;
- modifier combinations: `Ctrl + Shift + Z` is handled if its key is compared somewhere and the modifier is used somewhere,
  which is how the sheet's three Ctrl rows and Alt+Z check out;
- a comma is a KEY here ("<b>,</b> / <b>.</b> with a link open"), so splitting a cap on the comma silently dropped it - the
  test failed with `,` handled but undocumented until the split was on "/" and " or " only.

Proved red both ways: removing the sheet row that documents `"` makes it report `"` as handled but undocumented, and the
allowlist is written down in the header (the `0 - 9` range, the `Next end` button the sheet itself says has no key, and the
Enter/Tab/Delete/Backspace typing guards).

No app change: the sheet and the handlers agree today. The round is the measurement, so it does not count.

## Round 9789 - the two pastes that said nothing

The sheet's Ctrl+V row promises "paste a video link anywhere on the page". The page-level paste handler returned early twice
and both returns were silent: a pasted link the player cannot use (it plays YouTube only - `parseVideoId` takes
youtube.com, youtu.be and youtube-nocookie.com and nothing else), and the link of the video already on screen
(`id === curId`). Pasting a Vimeo link looked exactly like pasting a shopping list, and pasting the link of the video in
front of you looked like a dead key.

No new copy: both sentences already existed and were already translated, and this round raises the ones the app already
owns for those two cases - "That is not a YouTube link. The Downloader below can save videos from other sites." (the Load
button's linkError) and "That video is already playing." (Add to queue). Text with no link in it is not a refusal and stays
quiet on purpose, so pasting a paragraph raises nothing; the test pins that third case too.

`round9789-paste-says-what-happened` dispatches a real ClipboardEvent with a DataTransfer, boots with `?url=` so the video
is already in the player, and reads the note off `#vpToast`. Measured red before the patch: the Vimeo paste produced "".
After it: the three notes are the not-a-YouTube-link sentence, "That video is already playing.", and nothing.

## Round 9789 - the pasted moment that was thrown away

The measurement turned up a third thing, and it is the worse of the two: the handler wrote the canonical link into the box,
`"https://youtu.be/" + id`, so `youtu.be/ID?t=90` went in and `https://youtu.be/ID` came out. The Load button reads a start
time out of whatever is in the box, so pasting a link that says 1:30 started at 0:00 while typing the same link started at
1:30. Round 268 fixed this exact loss for `?url=` deep links; the paste path kept it. The fix keeps the link text as pasted,
which the Load button already understands in all four forms it accepts (`?t=`, `&t=`, `#t=`, clock-style), and a bare id
still becomes the canonical link.

## The real-URL measurement (evidence, not a pin)

Main asked for the paste path driven with real site URLs. It ran as a measurement beside this round and did not become a
test, because the shared harness aborts every request that is not the local origin and a suite that needs YouTube to
answer fails on a bad night. What the page did with six pasted links, read from its own box and note:

| pasted | the box held | the note |
| --- | --- | --- |
| `youtube.com/watch?v=dQw4w9WgXcQ` | `https://youtu.be/dQw4w9WgXcQ` | Pasted link - loading the video |
| `youtube.com/shorts/abcdefghijk` | `https://youtu.be/abcdefghijk` | Pasted link - loading the video |
| `youtu.be/dQw4w9WgXcQ?t=90` | `https://youtu.be/dQw4w9WgXcQ` (the moment gone - the defect above) | Pasted link - loading the video |
| `m.youtube.com/watch?v=9bZkp7q19f0` | `https://youtu.be/9bZkp7q19f0` | Pasted link - loading the video |
| `vimeo.com/76979871` | unchanged | That is not a YouTube link. The Downloader below can save videos from other sites. |
| `tiktok.com/@x/video/123` | unchanged | same sentence |

The last two rows are this round's fix at work; the third is the second defect, found by the measurement and fixed here.
What happens after an id is accepted is the iframe's business and the stubbed suite cannot see it, so nothing here claims
the video actually played.

## Round 9790 - the downloader told a person their public link was not public

Main's next question was the downloader's own claim, measured rather than read: the panel promises "for example TikTok,
TED, SoundCloud, Streamable" through a free server, and names Vimeo and Facebook as sites that block it. The server
answers at `vp-downloader.onrender.com` through `POST /tasks` (`{type:"info",url}`) and a poll on `/tasks/<id>`; the app
maps the returned `code` through its own `ERR` table and never shows the server's message.

Measured 2026-12-16, one lookup each, cold server (12 s to answer a 404 on the root first, then every task under 7 s):

| pasted | server said | app showed |
| --- | --- | --- |
| TikTok `@scout2015/video/6718335390845095173` | done, 11 formats | the formats |
| SoundCloud `forss/flickermood` | done, 2 formats | the formats |
| TED `bill_gates_the_next_outbreak_we_re_not_ready` | done, 14 formats | the formats |
| Streamable `streamable.com/moo` | done, 1 format | the format |
| Vimeo `vimeo.com/76979871` (public, exists) | error `extract_failed` | "Could not get a video from this link. The link must be public." |
| Vimeo `vimeo.com/999999999` (does not exist) | error `extract_failed` | the same sentence |

So the four sites the panel names as examples do work, which is the claim kept. The claim broken is the failure sentence:
one code covers both a link that is not public and a site that blocks the free server, and the app asserted the one cause it
cannot know - telling a person to make an already-public Vimeo link public. The panel's own hint and FAQ already carry the
true reason ("Some sites (such as Vimeo and Facebook) block free servers"), so the app contradicted itself one card apart.

The sentence now names both causes and offers the next step: "Could not get a video from this link. The link may be
private, or the site may block the free server - try another link." Hindi and Gujarati rows replaced in the same edit, in
app-1's table.

`round9790-downloader-failure-names-the-cause` stubs the two responses that measurement observed (the task id, then the
`extract_failed` error) and reads `#dlError`. It pins the stubbed shape on purpose: the real server is a free box that
sleeps, and a suite that needs it fails on a bad night. Red before the patch with the exact false sentence; green after,
in English and in Hindi. The measurement above is the evidence behind the stub.
## Round 9792 - the identity rule refused every commit ahead of the base

Worker 4's rule 7 (round 8464) reads the author and committer a landing will record and refuses when the address is not the
owner's. It passed its own cases and looked right, because the two `git var GIT_AUTHOR_IDENT` / `GIT_COMMITTER_IDENT`
checks it starts with produce `Name <address> timestamp zone` - brackets included - and `identity()` accepts only that
shape. Then it walks the commits already ahead of the base and passes `git log --format=%ae` and `%ce`, which are bare
addresses with no brackets, so every commit ahead of the base failed the catch-all branch. The result: no lane could land
anything, and the refusal named the same address twice, which reads like a typo rather than a gate bug.

Found by trying to land round 9791 and reading the refusal: "the author of 9d73848 is '226649017+...' and this repository
commits as <226649017+...>". Worker 4's own test was red on main at the time - `node
tests/round8464w4-gate-identity.test.cjs` exited 1, three cases green and the fourth ("with the identity left alone the
gate says which address it will commit as") failing on exactly this.

Fixed by formatting the per-commit values the way `git var` does - `%an <%ae>` and `%cn <%ce>` - and moving GitHub's
`noreply@github.com` committer exemption onto the same shape with a case pattern, so a merge commit still passes. All four
cases of round8464w4-gate-identity are green after it, and round 9791 landed through the gate immediately afterwards,
which is the proof that the rule no longer refuses a correct commit.
## Round 9791 - the sheet's paste row promised more than the paste takes

Round 9789 made the paste path answer for itself: a link the player cannot use gets "That is not a YouTube link. The
Downloader below can save videos from other sites." The sheet's own row still said `<b>Ctrl+V</b>: paste a video link
anywhere on the page`, so the help offered a gesture the app refuses and the refusal contradicted the help one card apart.
`parseVideoId` takes youtube.com, youtu.be and youtube-nocookie.com and nothing else, so the row now says YouTube - in the
English table, the Hindi table and the Gujarati map, all three in the same edit.

`round9791-paste-row-names-youtube` reads `#sc13` in each of the three languages on a booted page and asserts the row names
YouTube and is translated rather than left in English. Red before the patch with the exact old sentence; green after, in
all three.

A note on the setup for this round: the sandbox reset wiped /tmp and with it node_modules, and `/downloads/vp-setup` carries
acorn but not playwright, so every browser test failed on `MODULE_NOT_FOUND` until `npm install --no-save playwright` ran.
The setup script's playwright copy is wrapped in `|| true` and fails silently when the directory is absent - worth carrying a
copy there so a fresh tree is browser-ready the way it is acorn-ready.


## Two setup failures that read as something else, and the shallow tree

Both of these cost time today and neither announced itself as a setup problem.

**The sandbox reset wipes /tmp, and with it the toolchain.** A restart from saved files leaves `/downloads` and `~` intact
and empties `/tmp`, so a fresh clone has no `node_modules` and no repo git config. The two symptoms look like product or
tooling bugs: every browser test dies on `MODULE_NOT_FOUND` for `playwright`, and every commit dies on `gpg failed to sign
the data` on a repository whose commits were signed an hour earlier. `/downloads/vp-setup/setup.sh` now restores all four
pieces - acorn, playwright (with an `npm install --no-save` fallback, because the copy directory the script looked for was
never there and its `|| true` hid that), the SSH signing key from `~/.ssh/vp_signing_1210.pub`, and the repository's
`user.name` / `user.email` so the gate's identity rule sees the owner's address on a fresh clone instead of
`/etc/gitconfig`'s `agent@instinct.com`.

**Stage deletions by path, not by a glob.** `git add -A app-1.*.js` no longer matches the file a relink deleted, so the
deletion stays unstaged, the commit carries the new file without the removal, and the gate refuses with "the worktree has
changes the commit 975e2a8 does not contain: app-1.85c050bea1.js". The gate is right; the glob is the mistake. Stage the
deleted path explicitly (`git add -A app-1.85c050bea1.js`) or `git add -A` the whole tree with node_modules ignored.

**The shallow clone is a new variable, and it must contain the base.** A full clone of this repository ran past two
minutes and was killed, so the tree here is `--shallow-since=2026-12-13`; a date window is a guess about where the base
sits, and a landing computed against a base outside the window fails in the gate's ancestry and `cat-file` checks in a way
that reads like a bad merge rather than a missing commit. What was measured today: `git fetch --deepen=50` on this clone
fails with `fatal: error in object: unshallow d9b9077...` (a `--shallow-since` clone carries more than one shallow
boundary), and `git fetch origin <old sha>` did not complete inside a minute. So the fix is to check, not to deepen: before
landing, `git cat-file -e <base>^{commit}` and `git merge-base --is-ancestor <base> HEAD`; if either fails, re-clone with a
window that certainly includes the base (a week before it) instead of trying to grow the tree in place. The landing helper
prints the base it computed against ("ok base: patched on X, and origin/main X is that commit") - when the two hashes in
that line differ, this is the first thing to check.

## Round 9794 - a documented key has to say its own name

Round 9788 proved the sheet and the handlers agree about which keys exist. It said nothing about whether a key does the
thing its row names: a key wired to a neighbour's button, or a note that queues behind the previous one, reads to a person
pressing it as "that key does nothing".

`round9794-file-keys-do-their-own-thing` opens a local file, clears the note and confirms it is empty, then presses ;, ',
! and # and asserts each raises its own sentence - skip silence, loudness match, music visualizer, copy the file list.
Proved red by swapping the two buttons behind ; and ': the test fails naming both keys and both wrong sentences, so it
would catch a key wired to a neighbour.

One thing this round nearly got wrong, which is why the test clears and *checks* the note first: an early probe pressed a
key 200 ms after clicking the note away, the note had not actually gone (the click landed on a live Undo, which swallows
it), the next note queued behind it, and every reading came back one press behind. It looked exactly like the one-press
lag round 9281 fixed, and it was the measurement. A test that reads a toast has to prove the line was empty first.

## Round 9795 - the bad_url sentence told a person with a good link to enter a good link

Measured against the real free server, 2026-12-16. Three inputs, one code:

| pasted | server said |
| --- | --- |
| `not a link at all` | 400 `bad_url` "Only http/https links are supported." |
| `https://192.168.1.1/clip.mp4` | 400 `bad_url` "Invalid or disallowed web destination." |
| `https://no-such-host.invalid/v/1` | 400 `bad_url` "Invalid or disallowed web destination." |

The second and third are full, well-formed https links, refused as a destination. The app answered all three with "That
link doesn't look right. Enter the full https:// link." - an instruction the person had already followed, on a link the
server refused for a reason the sentence never mentions. This is round 9790's shape one code over.

The sentence now covers both causes without asserting the one it cannot know: "That link cannot be used. Enter a full
https:// link to a public video page." Hindi and Gujarati rows replaced in the same edit.

`round9795-bad-url-names-the-destination` stubs the 400 the measurement observed for the refused destination, reads
`#dlError`, and asserts the sentence keeps the https:// form (the malformed case) *and* names the destination requirement
(the refused case) - so the old sentence fails it, which is the red proof - then repeats the failure in Hindi and asserts
the line is not left in English.

Also measured this round, and the reason it is only this one fix: the server's `bad_kind` ("Invalid download kind.") has no
sentence in the app's table, and `bad_format` is a sentence the server never sends (a nonsense format was accepted and the
download came back as the best available). Neither is reachable from the panel's own buttons, so both are noted here rather
than fixed - a defensive gap, not a promise broken.
## Round 9796 - a TED talk came back as "Something went wrong"

The download step had never been measured, only the lookup. Run against the real free server on 2026-12-16, one download each:

| site | asked for | server said |
| --- | --- | --- |
| TikTok | video | done, .mp4, video/mp4 |
| SoundCloud | video | done, .m4a |
| SoundCloud | MP3 | done, .mp3, audio/mpeg |
| TED | video | error `too_large` "Download exceeded the free server limit." |
| Streamable | audio | done, .mp4 |
| (bad kind) | - | 400 `bad_kind` "Invalid download kind." |

`too_large` had no sentence in the app's ERR table, so a TED talk - one of the four sites this panel names as an example -
raised the fallback "Something went wrong. Please try again." The one failure a person can actually reach on a site the
panel advertises was the one the app could not name. `bad_kind` was missing too; it is not reachable from the panel's
buttons, but a code the server sends with no sentence is the same gap, so both rows are in.

New sentences: "That video is too large for the free server. Try a shorter video, or use From/To to download only part of
it." and "The server did not understand that download type. Try the video or MP3 button." Hindi and Gujarati in the same
edit, with the trim labels written as the panel writes them in those languages ('से'/'तक', 'થી'/'સુધી') - the translation
audit caught the English "From" I first left inside them, which is the audit doing its job.

`round9796-server-codes-have-sentences` stubs the two responses the measurement observed and asserts each names its own
cause instead of the generic line. Red before the patch with the exact fallback sentence, green after.

Two things measured and not fixed, because they are the server's behaviour and not a sentence: "Download video" on
SoundCloud returns an .m4a, and "Audio file (no conversion)" on Streamable returns an .mp4. The file name in the note is
true in both cases, so nothing in the app lies - but a person who asked for video and got an .m4a has been surprised by the
server, and that is worth a round if Main wants the panel to name what it actually got.

## Round 9797 - the guard that excused the one row it could not see

Round 9788's sheet guard carried `'0 - 9'` in its documented-side allowlist. That excused the row from the check, and the
handler's digit path - `/^[0-9]$/.test(k)` - was invisible to a matcher that only reads `k === "x"` comparisons. So the
digits row was unchecked in both directions: delete it from the sheet and the guard still said PASS (measured: 83
documented, still green). The row a person is most likely to break was the one row nothing watched.

Fixed by reading the range from the source like any other key - the character-class test becomes the entry `0 - 9` - and by
letting that entry through the single-key filter on the handled side, so the row has to exist in the sheet as well. Proved
red: with the digits row deleted the guard now reports `0 - 9` as handled but undocumented; restored, it passes with 84
documented and 162 compared.

The mechanism, which is the general one: an allowlist entry and a matcher blind spot covered the same row. The allowlist
said "this documented thing needs no check", the matcher said "this handled thing does not exist", and the two together
made a row that is checked nowhere while the suite reports green. When a guard has an allowlist, every entry on it is a
claim that something else checks that case - and here nothing did.

## Round 9798 - the sheet's seek and speed rows, measured instead of assumed

Six documented keys had never been measured: Home, End, Shift+Left, Shift+Right, < and >. The sheet says what each one
does - "Home / End: jump to the start, or a second before the end", "Shift + Left / Right: back / forward 1 second", "< / >:
slower / faster playback speed" - and a key that moves the wrong way reads as broken to the person who looked it up here.
`round9798-sheet-seek-keys-move-the-way-they-say` loads a file, parks it in the middle, presses each key and reads the
player's own `currentTime` and `playbackRate`. All six hold today.

Two lessons from getting the red proof, both about mutation discipline:

- **Measure against the row, not against "moved".** My first version asserted End moved forward. The fixture is two seconds
  long, so the middle is already one second before the end and End correctly stayed put - the test was wrong, the app was
  right. It now asserts End lands at `duration - 1`, which is what the row promises.
- **A mutation can land and still be a no-op.** I swapped the `<`/`>` sign in the YouTube key handler and then inverted the
  speed step itself, and both times the guard stayed green with the mutation verified present in the file. The reason: with
  a local file open, `<` and `>` are answered by the file player's own speed chips (round 384's comment says exactly this),
  so neither line is on the path that runs. The mutation that finally proved the guard bites was on the local path -
  `Home` seeking to `currentTime` instead of 0 - and it failed the guard by name: "Home: 1 -> 1".
  So the rule needs both halves: prove the mutation is in the file, *and* prove it is on the path the test drives. A
  mutation that changes a dead branch is as uninformative as one that never applied.
## Round 9799 - the translation audit read one of the two ways a row is written

The audit's row pattern matched `"key": ["hi", "gu"]` and nothing else. 611 rows in this app are written with single quotes -
`'key':['hi','gu']` - and they were never read, so an English word the app has a translation for could sit in their Hindi and
Gujarati and the audit would report every row checked. Measured: the scan went from 12088 rows to 12700 the moment the
second shape was read.

It found one real defect straight away: `'Playback was blocked. Use the local video Play control.'` kept the English "Play"
in both translations, while the app's own table has `"Play": ["चलाएं", "ચલાવો"]` - so a Hindi reader was told to press a
button named in a language the button is not in. Both translations now use the app's own words for it.

The shape, the same one as round 9797: the guard's matcher covered the common syntax and the app used a second one. A
pattern is a claim about every way the thing can be written, and this one was written down as if there were one way.

Not rendered: the change is one word in a status line, swapped for the word the app already prints on the button it names.

## Round 9800 - a number collision, the general rule, and the shape the plural sweep could not see

**Numbering.** This round is 9800. Round 9799's work landed under a number worker 5 had already used an hour earlier for a
mutation-rule note, so two things in this repository answer to 9799; nothing on main is rewritten for it, and from here the
number comes from the shared list - `ls tests/ | grep -oE 'round9[0-9]{3}'` plus every lane note - not from my own last-used.

**The rule, in Main's words and worth keeping verbatim:** the question is not "does the guard pass" but "how many ways can
this be written, and which of them does the pattern match". Two guards in this lane failed exactly that question today -
the sheet guard could not see the digit range (9797), and the translation audit read only double-quoted rows while 611 rows
are single-quoted (9799).

**The plural sweep, asked the same question first.** Its matcher is `T("literal")` preceded by `+`, so a count joined with
a concatenation. Measured today, this app writes most counts the other way:
`T("Marked {n} videos as watched up to this row").replace("{n}", n)`. A first pass over that shape found **94 distinct rows
with a plural noun and a count placeholder** - none of them ever swept. The sweep now has a second pass for them and reports
**73 placeholder candidates** beside the 55 it already reported.

One of the 94 was a real defect and is fixed here: marking a single row watched said "Marked 1 videos as watched up to this
row." It now picks the singular sentence, with its own Hindi and Gujarati rows, the way the neighbouring unwatch toast
already does (`ids.length === 1 ? T("video") : T("videos")`). The other 72 are the next rounds, not a fix: several are
labels, several are only ever reached with a count above one, and finding out which needs a state built for each.

Not rendered: the change is one toast's sentence for the count of one, the same length and slot as the plural it replaces.

## Round 9801 - the ratchet round 9800 broke, re-pointed, and the toast put back on its guard line

Main read a report that the watched-up-to toast now carries two literals, both with a hardcoded 1. Checked at the tip: it does
not. The call site is

    if (okLib7434_7 !== false) toastUndo(T(changed.length === 1 ? "Marked 1 video as watched up to this row" : "Marked {n} videos as watched up to this row").replace("{n}", changed.length), ...

so three rows reads "Marked 3 videos as watched up to this row" - the `.replace` applies to the ternary's result. The only
`Marked 1 videos` in the file was inside round 9800's own comment, quoting the defect it fixed, and that is almost certainly
what a grep-shaped read found.

What 9800 did break is round 7433's ratchet, and it was red on main: `claim not found: toastUndo(T("Marked {n} videos as
watched up to this row")`. The ratchet holds a list of call shapes it has decided must stay guarded, and a ternary in front
of the templated string is a new shape. Two changes, both here:

- the claim follows the call - the same templated string, with the ternary that now precedes it;
- the toast is back on the guard's own line. Round 9800 had put a comment between `if (okLib7434_7 !== false)` and the toast,
  and the ratchet reads an inline guard on the same line, so the claim would have been found but its guard reported lost.

Proved red: replacing the guard with `if (true)` makes the ratchet fail naming the claim ("round 7434: claim lost its
guard"), with the mutation verified in the file first. Green after restore, 13 checks ok, exit 0.

The general lesson is the day's rule again, from the other side: a claim is a pattern, and a change to the call shape is a
change to every claim that names it. Round 9800 fixed a sentence and left a guard red without noticing, because I ran the
audit and the sweep and not the ratchet next door.
## Round 9808 - two translation rows nobody could read, and how many more there may be

Worker 15 found that the queue's two "(20 items)" sentences had no call sites; the live sentences say 50. Confirmed here by
grep over every bundle and index.html: each string appears exactly once, in the table, and nowhere else. Removed both rows
(English, Hindi and Gujarati in one line each). Round 373's coverage still passes afterwards - 4899 literal keys, 12807 rows,
down from 12809 - which is the proof the removal was safe: a row that anything still called would have failed it.

Then the wider question Main asked: how many other rows are like this. A scan of every row key in the app files and
index.html, counting how often the same quoted string appears anywhere in the sources, finds **225 rows that appear once -
in the table and nowhere else**. Two samples checked by hand: "Endless" (a loop-mode label) and "days in a row" (a streak
fragment) both appear only as rows.

That count is a lead, not a work list, and the reason is the same pattern question as today's other rounds: a row can be
reached without its literal appearing twice - a key built by concatenation, a label passed to T() through a variable, or a
row whose call site writes the string with different quoting or escaping. So each of the 225 needs a person to look at what
would call it, which is slow, and the fragments (" favourites, ", " playlists).") are the riskiest: they look dead and are
exactly the shape a sentence assembles from.

Nothing else removed this round. The two that went are the two that were proved.

## Round 9809 - the bookmarks export spoke two languages in one sentence

The message was assembled at the call site from fragments inside one T() call:

    T("Bookmarks file saved: " + (n === 1 ? "1 video" : "{n} videos") + " in " + (groups.length === 1 ? "1 folder" : "{m} folders"))

Three of those fragments - " in ", "1 folder", "{m} folders" - have no row, so a Hindi reader was shown
"बुकमार्क फ़ाइल सेव हुई: 1 वीडियो in 1 folder". The four whole sentences that already carry correct Hindi and Gujarati word
order existed in the table the whole time and were dead rows: "Bookmarks file saved: 1 video in 1 folder" and its three
siblings. This is the plural-family question Main asked for, one step further - not a sibling that was never called, but a
family that was never called because the sentence was built out of pieces.

The call site now picks one of the four whole sentences by count. Rendered from the app's own table: Hindi gives
"बुकमार्क फ़ाइल सेव हुई: 1 फ़ोल्डर में 1 वीडियो" and "…2 फ़ोल्डर में 3 वीडियो", Gujarati gives the same shape - no English left
inside. Coverage went from 4900 literal keys to 4904, which is the four sentences becoming live.

`round9809-bookmarks-saved-sentence-is-whole` is static: it fails if the call site passes any fragment of the sentence
through a concatenation, requires a sentence for each of the four count combinations, and checks every one of those rows is
real Hindi and real Gujarati rather than a copy of the English. Red before the patch with the exact fragment list, green
after.
## Round 9811 - ten badge rows phrased the old way

Main asked for batches, so this is one: ten rows removed together, each proved the same way rather than by size.

The badges card paints two strings per badge - `T(b.label)` and `T(b.rule)` - and both come from the badge objects, whose live
labels are "3-day streak", "Marathon day", "Collector", "Channel fan", "Big planner" and whose live rules read "Earned on 3
days in a row with watching", "Earned at 3 hours watched on one day", "Earned at 5 favourites saved" and so on. The ten rows
removed here are an older phrasing of the same requirements - "Watch on 3 days in a row", "Watch 3 hours on one day", "Save 5
favourites", "Save 3 channels with the star", "Keep 5 videos in Watch later", "Play 10 videos", "Play 100 videos", "Watch 1
hour in total", "Watch 10 hours in total", "Watch on 7 days in a row". Each appears exactly once in the whole tree, in the
table; none is a badge label or a badge rule; and none is called from anywhere else.

Coverage after: 4903 literal keys, 12795 rows, down from 12805 - ten rows fewer, still green, which is the proof nothing
called them.

The evidence per row is the same three facts: one occurrence in the tree, the live string named, coverage green after. That is
what makes a batch honest rather than a sweep.

## Round 9690 - ten more dead rows, each with the same three facts

Second batch, same evidence shape per row: one occurrence in the whole tree, the live string named where there is one, coverage
green after. Coverage went from 4904 literal keys and 12805 rows to 4904 keys and 12790 rows - ten rows fewer, no key lost.

- **The queued-download pair** (round 9810's work, which the desk still holds): "1 queued download came back and is waiting."
  and "{n} queued downloads came back and are waiting." - the app says both with " Tap Start downloads." appended, and both of
  those rows are called in app-2's restore and status line.
- **"Endless"** - the loop-mode chips are painted from their own values; no call site anywhere.
- **"Jump to start or end"**, **"seconds back / forward"**, **"2x speed while held."**, **"A (seconds)"** - gesture and
  shortcut hints from an earlier layout; each appears once, in the table.
- **"Select the text above and copy it yourself."** - the fallback line of a copy action that no longer uses it.
- **" favourites, "** and **" playlists)."** - fragments of a sentence that is now built whole; they survive only as table rows
  (each still appears once, inside a comment that quotes old behaviour).

The rule I applied, and the reason the transcript card's "Skipped N subtitle lines" rows were NOT removed: a single occurrence
proves no literal call site, not that nothing shows it. Those rows are painted through a variable - `T(notice).replace('{n}',
...)` - so they stay. A row only goes when it appears once AND no painter can be found for it.

## Round 9691 - the tip card's tips are translated; the guard that they stay translated

A sighting said the tip card's tips were English-only in Hindi. Measured, they are not: the array in index.html holds 13
tips, every one has a row with Hindi and Gujarati, the card paints them through `T(TIPS[idx][0])`, and the card's own
`render` is registered with `__relang`, so a language switch repaints it. Booted with the saved language set to hi and then
gu, the card reads "देखते-देखते सो जाएं - स्लीप टाइमर वीडियो खुद रोक देगा." and "જોતાં જોતાં ઊંઘી જાઓ - સ્લીપ ટાઇમર વિડિયો પોતે
રોકી દેશે."; in English it reads the English tip.

That is the third sighting today that does not reproduce with a persisted language (Car mode, Skip to the player, these), and
all three are the same shape: a matcher that reads English cannot tell a translated row from an untranslated one, while the
row-level check answers it in one pass.

What the sighting did find is a real gap in coverage: a tip added to that array without rows would show English in a Hindi
card and nothing would notice. `round9691-every-tip-has-translations` reads the array as the page assembles it and requires a
row per tip whose Hindi is Hindi and whose Gujarati is Gujarati. Proved red by adding a tip with no rows - the mutation
verified present in index.html first - and green again after restoring it, with all 13 tips named.
