# Lane notes: the shared history

## One rule, four surfaces: wait for the surface to stop moving, and read only the surface you are measuring

Four probes today read a page while it was still moving, and each one gave a confident wrong answer: the ripple (still animating at 1.8 s), the reload (the 8-second default that is a sleep with a name), the toast (which keeps its last text, so reading it twice reads the same stale words), and the empty-page pass in round 9436 (a sticky bar and a status line repainting counted as the key acting, so `End` and `u` flipped between runs with no change to the code).

The rule is one sentence: wait for the thing to stop moving, and read only the surface you are measuring. The second half is the one that cost three attempts to learn. A snapshot of the whole page is not a measurement of a key; it is a measurement of the page, and every timer on the page gets a vote. The narrow snapshot - theme, language, focus, open panels, saved preferences, whether anything is playing or has a clock - settled in one pass what three wider ones could not, and it was cheaper to take.

Where this shows up next: any guard that presses a key, opens a panel or reloads a page, and any measurement of a value that a timer or an animation writes.

## The workbench undo holds

Checked while measuring the edit card, and recorded so nobody re-measures it: one edit then Undo restores the line's text and both of its times exactly, and two edits then one Undo goes back to the first edit rather than to the file. The label preview in the picker follows the text in both cases.

## Two sweeps that came back clean, with the numbers, so nobody repeats them

Settings, 41 checkboxes and 3 selects in the settings panel: every checkbox writes to storage when it is toggled, and after one reload all 41 came back in the state they were left in. Two selects do not survive a reload and both are right not to. `tlPal538` is the theme trial's staging control - picking a palette there changes nothing until Try and then Keep, and it is refilled from the saved look on every load. `helpSymptom` is the help card's "what is happening?" picker, which starts at the top of its list each visit. Neither is a setting, and both reset on purpose.

Customize shortcuts: the card refuses every ASCII letter, digit and symbol, and that is not a defect - it is the whole rule. The player's own handler owns those keys, and a key owned by one of the card's twelve actions swaps instead: giving "Faster speed" the D key produced "Faster speed: D - Dark theme toggle swapped with >" and both chips moved. A key outside ASCII is accepted straight away (क was taken as a new key for the dark theme toggle). I first read the refusals as a dead card, because I was pressing player keys and expecting them to be assignable - the surface was doing exactly what it says, and the probe was asking the wrong question.

## The one-line file, walked through the deck

The other half of the blank-caption state: a file that is open and has exactly one line. Loaded `round9641-one-line.vtt` and read every card's own status and hint text on the page, looking for a card that claims there is nothing there or asks for something the file cannot give.

Nothing was wrong. The reader says "1 line · page 1 of 1" and names the file; the workbench, handout, cloze, profiles and deck exchange say nothing about the line count until asked; the parallel-compare card asks for a second file, which is true. A scan for the phrases that would give a wrong state away - "no lines", "open a file", "at least two", "both files", "no cue" - returned only cards about other things: the local player's own "Open a file first" for a media file that is genuinely not open, the gallery's "save at least two frames", the queue's "add a second media link". None of them is about subtitles.

The singular in the reader's own status is the part that would have broken first, and round 9641's fix is what makes it read "1 line" rather than "1 lines".

## The trade in round 9650, written down so nobody removes it

`content-visibility: auto` keeps an off-screen card out of layout, and it also keeps its text out of the browser's find-in-page until it renders. That is worth writing down because the next person to read that CSS will wonder what it broke.

What it can cost here is small, and it was checked rather than assumed. Those four cards hold cue pickers, and find-in-page does not search the text of an `<option>` - it never could find a cue inside a picker, before this change or after it. What stops being findable while a card is off screen is the card's own words: its title, its description, and its status line, 47 to 64 words each. Four cards, roughly 220 words of headings and hints, unfindable until the card is scrolled to on a page that is already thousands of lines long. That is the trade, and it is the reason to keep the rule rather than to take it out.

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
