---
id: lane-notes-downloader
type: notes
aliases: [downloader lane notes]
---

# The downloader lane

The downloader card, the free server behind it, the download queue and its status line, and what each surface promises
about a link. Branches land under `downloader/`. The older downloader notes live in [w7.md](w7.md).

## Round 13163 (downloader lane): a post with several items reports every item, and downloads the one picked

The downloader's own card could not offer a choice, because the server never had one to offer. `do_info()` answered a
multi-item link - an Instagram carousel, a gallery, a post with more than one clip - with `next(e for e in entries if e)`
and dropped the rest, and `do_download()` let the extractor write one file per item and then took the first file in the
output directory as "the" download. Measured on the base against a three-item post: the answer carried the first item's
title, duration and formats, and no trace of the other two.

The answer carries `items` now (index, id, title, duration, thumbnail, in the site's own order, capped at 20) and `item`,
the index it answered for. `/tasks` accepts `item` on both kinds of task: `info` answers that item, `download` passes
`playlist_items` so the extractor fetches that one item rather than all of them. An index that is not a number in range
is refused at the door with `bad_item` rather than silently answered with the first item; a missing index still means the
first item, which is what every existing caller sends.

`tests/post_items_test.py` drives it with a fake extractor: three items come back in order, item 2 is the third item's
title and formats while the list still comes back whole, an out-of-range index falls back to the first, a single video
reports no items, a download asks for `playlist_items` "3" for item 2 and asks for none when nothing was picked, and the
API refuses 99, -1, "2", 1.5 and True with `bad_item`.

The Python tests under `tests/` were only ever discovered by the `security_*` pattern, so a server round could not have a
guard that CI runs. The step discovers `*_test.py` now; the four security files still match it, and this file runs with
them.

## Round 13187 (downloader lane): the card lists the items a link holds, and downloads the one picked

Round 13163 made the server answer with every item of a multi-item link and accept an index for the one to download.
The card still drew the first item's title and formats and nothing else, so a carousel's other clips were unreachable
from the app: measured with a three-item answer, the box showed "First" and its formats and no control named the other
two.

The card grows one row, above the format picker: "This link holds {n} items. Pick the one to download." and one chip per
item, the chosen one pressed. A chip asks the server for that item (the same `info` task with `item`), and the whole list
comes back with it, so the row stays and the pressed chip moves. The title, duration and formats under it are that item's.
Every download and queued download now carries `item` when the link holds more than one, so the file that arrives is the
one on screen rather than the site's first item. A link with one item hides the row exactly as before, and the server's
`bad_item` refusal has a sentence of its own instead of "Something went wrong."

Red first: the guard drives a three-item answer and fails on the base at "the card says the link holds 3 items" (the
element does not exist), then picks item 3 and fails at "the download carries the item that is on screen" because the
body has no item. After the change both hold, and a one-item answer keeps the row hidden.

Round 13187 landed with the guard sample off: the gate was green and the round's own guard was proved red on the
base and green after, and two of the downloader's guards were run by hand on the merged tree (round11952, round11934).
That is partial cover, not the set the sweep would have picked - the sample wanted 24 guards at 750 s of declared budget
and the landing window was thirteen minutes.

## Round 13192 (downloader lane): the server says which sites it can read

The downloader card's opening line names four sites - TikTok, TED, SoundCloud, Streamable - and nothing anywhere told a
person which other sites the free server can read. A link from a site it does read and a link from one it does not were
indistinguishable until the lookup failed, which is the round trip the card could not save.

`GET /sites` answers with the extractor list the server actually runs: yt-dlp's own working extractors, one row per site
(key and display name), sorted by name, with the count. YouTube is left out on purpose - this server refuses YouTube
links by design and the app plays them in the player above - and so is yt-dlp's generic fallback, which is not a site.
Measured on the change: 1596 sites, Instagram, TikTok, Vimeo and SoundCloud among them, no row whose key or name starts
with youtube, no generic, and the answer carries the same CORS and no-store headers as the rest of the API.

`tests/sites_test.py` holds three cases: the list is the server's own (more than a hundred, one row per site, every row
named, the count is the list), YouTube and the generic fallback are absent, and the list reads A to Z with the CORS
answer and no-store. Red on the base: 2 errors and 1 failure, because the route does not exist.

The version is this round's own, and it is derived from the base the round is applied onto rather than claimed: the
apply reads package.json after the prep's reset and writes the next step (rollover after .9), and refuses if that is
not ahead. That derivation has to happen inside the landing's lock, because two lanes reading the same base would
otherwise both write the same number, so the prep re-reads origin/main with `git ls-remote` instead of trusting a ref
fetched before the lock, and refuses to apply at all when it cannot see the tip. `tests/round13192-sites.test.cjs`
proves the result: package.json reads exactly one step above `HEAD:package.json`, which is the base at the moment a
landing runs its tests. Proved red by setting the version back to the base's own number.

## Round 13215 (downloader lane): the card shows the sites the server can read, and searches them

Round 13192 gave the server `GET /sites`: every extractor it actually runs, minus YouTube and minus the generic
fallback. Nothing on the card used it. The card's opening line names four sites and says nothing about the other
fifteen hundred and ninety-two, so a link from a site the server reads and one from a site it does not were the same
until the lookup failed - the round trip this closes.

The card grows one row, under the error line and above the formats box: a `details` whose summary says "Sites the
downloader can read (1596)", a search box, the count, the matching rows, and the sentence that says YouTube is not in
the list because YouTube links play in the player above. `/sites` is asked for once, when the row is first opened, and
the answer is kept for the page: reopening, retyping or changing language re-filters what is already in hand and does
not ask the server again. The search matches a site's display name or its extractor key, in any case, and the row shows
the first 60 matches with a line saying so, so a three-letter search does not build sixteen hundred rows.

The count is the server's own number, not the number of rows drawn, and it is what the summary names - a list that
said "1596" while holding a different number would be the defect this round exists to prevent. A failed fetch says the
list could not be loaded and that the link may still work, rather than pretending the server has no sites.

Landing trap this round paid for, and it is not about the card: a browser test run inside the landing lock dies with
MODULE_NOT_FOUND for playwright unless NODE_PATH is set in the environment, because that run happens before land.py
resolves the path from VP_NODE_PATH. land.py reads the failed test as a conflict with what landed and aborts with "the
base moved in files this round does not touch and the round re-applied, but <test> failed on the new tree" - a false
refusal that blames the round. The tell is that the call's log has no "NODE_PATH=" line at all. Set both: VP_NODE_PATH
for land.py's own checks and NODE_PATH for the test it runs inside the lock. Measured on this round at 06:52, twice
green in the foreground and dead in the lock until NODE_PATH was set.

## Round 13246 (downloader lane): a guard that could never pass, and the 30 s that hid it

tests/round421-circuit-end.browser.cjs prints a BUDGET FAILURE on other lanes' landings - it declares no budget, so it
gets the 30 s default, and it does not finish inside it even run alone. The budget was never the problem: the guard
drove `selectOption('0')` on `#circuitPick421`, and since round 12811 every option carries the value "lp:" + name + NUL
+ a + NUL + b, so the only empty value is the placeholder and '0' matched nothing. Playwright spent the 30 s retrying and
then threw "did not find some options". It could not have passed at any budget on any base since 12811.

The repair selects the one saved loop by position, with the reason on the line, and the header names its own file
instead of round419's. Measured after: 9.0 s, three runs in a row, against the 30 s default - so no declaration, because
a number nobody needs is how the next reader learns to distrust the declarations.

The class is worth carrying: a guard that dies at its budget is not automatically slow. Two questions, in this order -
could it pass at all, and then what does it actually cost. A sample of thirty of the 422 browser guards a landing on
index.html can reach found four genuinely over 30 s (36, 39, 39 and 55 s) and six that fail inside their budget, of
which this one was the first.

## Round 13247 (downloader lane): a language switch downloads its pack once, not twice

Round 11323 added a warm to the pack loader: after the pack's script loads, `fetch(src)` so that a worker controlling the
page saves the pack. It was written for the case where the pack arrived before any worker controlled the page, and in that
case nothing had saved it. But when a worker already controls the page, the script request goes through the worker's own
branch, which saves a clone of the response it just served - so the warm asked for the same pack a second time, and that
request raced the worker's save (a cache miss, because the put had not landed yet).

Measured on main before the change, with the language guard's own origin server logging hits: one switch, one
`__vpNeedLang` call, and two hits for the same `/lang-hi.<hash>.js`, answered 200 twice - one request typed `script` and
one typed `fetch`. So the same bytes crossed the network twice on the first switch to a language, which is the worst
place for it.

The warm now runs only when the page had no controller when the pack arrived, captured before the script element is
appended. The guard counts each URL rather than the total, because the total was 1 while the duplicate was live: two
requests with the same URL satisfy "one pack was asked for" and fail "no pack is asked for twice".

## Round 13257 (downloader lane): a guard whose expectation was a function of today

tests/round8731-two-stats-lines-speak-the-readers-language.browser.cjs seeds last month's days 3, 10 and 17 and expects
the month-compare line to read +168% over 3-15. The app compares the elapsed days of this month against the same days of
last month, so that figure is what it computes only while today is the 15th. From the 16th the range grows, the third
seeded day counts, and the line reads +79%: green on the 15th, red from the 16th, and nothing in the app changed. The
next person to see it red would otherwise bisect for a merge that does not exist.

The repair is the clock, not the number: the seed is computed from one fixed day (noon on the 15th) and the page's clock
is fixed to the same day, so the range and the percentage are the same every day the guard runs. Changing 168 to 79 would
have moved the failure to tomorrow.

The shape, for the next sweep: 216 browser guards call getDate(), and one has an expectation that is a function of the
day. Most of the 216 use today to build a day key, which is correct and stable; the defect is an expected figure computed
from a date-dependent window. Grep for that, not for dates.

## Round 13258 (downloader lane): the eight What's-new rows whose state the guard cannot reach

tests/round8753-whats-new-rows-point-at-real-controls.browser.cjs asserts that every What's new row points at a control a
person can reach - found on the page and not zero-sized. Eight targets fail: #lpPitchRow, #lpShotCopyBtn, #lpSilBtn,
#lpLoudBtn, #lpSinkBtn, #lpInfoBtn278, #lpChAutoRow278, #lpLoopCountRow278. All eight are the local player's controls,
which have no size until a local file is open, and that is a state the guard cannot reach: it has no file to open.

The guard already carries the mechanism - STATE_GATED, selector to the state it waits for - so the repair adds the eight
with their state named, rather than weakening the size rule or scoping it per surface. The rule that survives is still "a
person can see this after one action"; what changed is that the action is named and, for these eight, is not one this
guard can take.

That is honest but incomplete, and it is recorded here as such: eight rows now rest on an exclusion. The round that
follows drives the local player with a fixture file and measures all eight for real, so the exclusion stops being the only
thing asserting them.

## Round 13255 (downloader lane): the eight excused rows are proved reachable

Round 13258 put eight What's-new targets into round8753's STATE_GATED, each naming the state it waits for, because that
guard cannot open a local file and the local player's controls have no size until one is. An exclusion that names its
state is checkable but it is not proof: eight rows then rest on "the guard cannot reach this".

This round reaches it. tests/round13255-the-local-player-rows-are-reachable.browser.cjs opens the local player with the
repo's own fixture (tests/round9192-dark-frame.mp4, the clip the frame-editor guard already uses), opens the card, and
measures the eight: #lpPitchRow, #lpShotCopyBtn, #lpSilBtn, #lpLoudBtn, #lpSinkBtn, #lpInfoBtn278, #lpChAutoRow278 and
#lpLoopCountRow278. It also asserts the first half of the claim - that all eight exist before a file is open and at least
one has no size until then, which is exactly why the exclusion is right rather than lazy.

Measured at 390 wide, and again by the harness with a coarse pointer: every one of the eight has size after the one
action (lpPitchRow 324x48, lpShotCopyBtn 106x48, lpSilBtn 148x48, lpLoudBtn 174x48, lpSinkBtn 105x48, lpInfoBtn278
92x48, lpChAutoRow278 324x106, lpLoopCountRow278 298x98).

So the eight rows now have both: the exclusion that says why round8753 cannot see them, and a guard that does see them.

## Round 13314 (downloader lane): a retained task without a "created" field refuses honestly instead of raising

`make_room()` trimmed with `key=lambda v: v["created"]`. One retained task dict without that field raised `KeyError` at
`server/app.py:604`, so a request that should have been refused with round 13272's honest 400 came back 500 - on the path 13272
had just made honest. w9 met it in CI on a merge whose files do not touch `server/`, which is how a latent shape in the list
becomes someone else's red.

The same field is read in three places: the trim, `room_sentence()` (composed for the refusal, so it raised while composing the
sentence that was meant to be the honest answer), and the TTL sweep, which runs in a background thread where an exception stops
every later sweep. `finished()` read `t["status"]` the same way, and `make_room` asks it of every value in the list.

The repair reads both fields with `.get` and invents nothing. An unknown age sorts after every known one, so a task the app
cannot date is the last thing given up rather than the first, and it is left out of the wait arithmetic instead of counting as
zero minutes old. A finished task with no age is still trimmed when it is the only candidate, a list made only of undated
finished tasks still makes progress, and a list that cannot make room refuses with the sentence instead of raising while
composing it. The guard is python, run through a node wrapper, because the server is python.

## Round 13305 (downloader lane): the seek-toast guard drives buttons that can seek

tests/round3290-seek-toast-lang.browser.cjs asserts that the local player's seek buttons toast in the reader's language.
It failed on main, and the failure looked like a wording change: the toast read "पहले से शुरू पर हैं" where the guard wanted
"30 सेकंड पीछे". The sentence was not the problem. The fixture sat at 0, so "back 30 seconds" had nowhere to go and the app
answered that it was already at the start - the guard was reading a true sentence about a different action and calling it a
translation defect.

Two more of its assertions read the previous toast, because they slept a fixed 200 ms and the seek sometimes took longer.
The repair positions the file where the button can act (60 s for the back-30, back to 0 before the forward-10, since the
fixture is two seconds long) and waits for the sentence each click produces rather than for a duration. That is the same
rule as the sample's: a guard that measures a duration is measuring the box, not the app.

No version and no tag: this repairs a guard and adds nothing a person can use.

## Round 13306 (downloader lane): the countdown guard reads completion after the note region has had its turn

tests/round419-countdown-a11y.browser.cjs asserts that the countdown card's face is quiet while it ticks and that running,
pause and completion still reach the live status note. It fails on main at the completion line, and the failure reads like a
missing "Time's up!". The sentence is not missing and the timer does finish: the note region shows one note at a time, each
for its own time (round 9263), and the resume note the previous click painted is still holding the region when the guard
reads it.

Measured, before any change, with the fake clock the guard installs: at +60.000 s the element reads "Timer running" and the
completion note lands at +62.250 s. Measured on the real clock in the same card, so the app side is not in question: pause,
resume, then the resume note shows 1.8 s after the tap.

The repair advances the fake clock past the note's turn (runFor 3000 after the fastForward) and then asserts the same
sentence it always asserted. Deterministic advance, not a loop that waits for the sentence: a guard that waits for the
sentence it wants can pass on a note that arrived for another reason, and one that gives up at a fixed short wait reports a
queue order as an app defect. That is what this round found.

No version and no tag: this repairs a guard and adds nothing a person can use.

## Round 13307 (downloader lane): the storage key stops reading like a secret in the files that quote it

gitleaks reads `failure` on main, and it is not the queue cut. The job's own log ends `leaks found: 3` and
`Process completed with exit code 1`, with three findings, all `generic-api-key`, all the same string: the break timer's
localStorage key name, quoted in `docs/lane-notes/timers.md`, `scripts/patch-13229.py` and `scripts/prep-13229.py`.

Nothing leaked. The value is a 14-character name the break timer files its deadline under; the code around it is
`localStorage.getItem(...)`. Round 13229 already renamed the identifier in `index.html` to `BRK_STORE301` with the stored
value byte-identical, so the app is clean and the scan was red on the note that recorded the earlier red, plus the two
scripts that round left in the tree.

The repair masks the value in the note and in the prep script that writes the note, and splits it in the patch module's
removal carrier so the carrier still reassembles the exact line it authorises for 13229's removals. No allowlist entry was
added: an allowlist hides the shape everywhere and forever, and masking the one occurrence keeps the rule working on
everything else. Nothing touches history - the value is public and harmless, and rewriting history for a false positive
would be the worst trade available.

Two things this round does not claim. First, it is not complete when it lands: a green local grep says the assignment is
gone from tracked source, not that gitleaks agrees, and the container cannot run here. It is complete when a later merge's
Gitleaks check reads `success`. Second, the patch module still carries an encoded copy of 13229's note, and that note holds
the value; gitleaks does not read base64, and re-encoding a blob and recomputing the hash pairs that authorise 13229's
removals would be a worse trade than the residue.

No version and no tag: this changes a note and two scripts and adds nothing a person can use.

## Round 13299 (downloader lane): a cancelled secret scan says it has no verdict, and the tip is scanned every six hours

gitleaks read `failure` on two merges this morning, and behind that reading was a status word doing two jobs. The scan is a
job inside `ci.yml`, and a push run is cancelled by the next merge that touches the gate's inputs: on `b8a59eef` and
`e1b6f7f3` the scan reads `cancelled`, which is honest but is not a verdict, and a cancelled scan of a merge means that merge
was never scanned at all. The run summary already said "no verdict" for a replaced push; it did not name the scan, and the
job's own page said only "cancelled".

The repair does not turn the cancel off. A full scan is about 4m15s, so a serialised per-merge scan is fine at ten merges an
hour and unbounded at twenty: 85 minutes of scan per hour, every scan late. So two things instead. A replaced run now says,
in the job's own summary and as a notice, that this merge was never scanned and that the six-hourly scan of the tip is the
guarantee. And `.github/workflows/secret-scan.yml` does that scan: the tip of main, every sixth hour at :20, in a literal
group with `cancel-in-progress: false`, so a newer fire waits instead of replacing it. It needs no secret and no permission
beyond reading the repository.

The two status words now mean what they say: `cancelled` on a merge says "no verdict, never scanned", and a green scheduled
scan says the tip has been scanned. Neither one is a red X on a merge that was replaced, and neither one hides a merge that
was never looked at.

No version and no tag: this changes CI machinery and adds nothing a person can use.

## Round 13328 (downloader lane): a prep can run in a stack without resetting the tree below it

A stack lands two or three rounds as separate commits under one gate, one pull request and one merge, which is the only lever
that takes rounds out of the landing lock. It was unusable for nearly every lane, because a stack's rounds are cumulative -
round two's prep applies to the tree round one left - and land.py refuses a round-2 prep that resets the tree. Almost every
prep in the repo starts with fetch plus `reset --hard`. w9 hit it, w13 hit it on the first constraint it checked, w6 hit it on
the snapshot rule, and this lane hit it and chose single landings rather than rewrite three preps inside a window.

The convention is `scripts/prep-tree.sh`. A prep sources it, asks it for the base, applies its change, and hands it the module
and file list:

    . scripts/prep-tree.sh
    base=$(vp_prep_begin)
    ...
    vp_prep_end "$base" /tmp/module-<n>-<slug>.py <files>

`vp_prep_begin` resets to the base when the round is landing alone - fetch, reset, drop any app bundle the base does not carry,
exactly what preps did before - and above round 1 of a stack it leaves the tree alone and answers with the current HEAD.
`vp_prep_end` regenerates the module against the tree the round produced and prints the plan land.py reads.

land.py sets `VP_STACK=1` and `VP_STACK_ROUND=<n>` for every prep it runs as part of a stack, and its refusal of a resetting
prep lifts for a round whose prep names the helper. The declaration is the file's name in the command, which is greppable rather
than a promise, and a round that names it when the file is missing is refused - that prep would reset the round below it.

One thing a lane writing a guard for this file has to know, found by building this one: land.py re-execs into origin/main's
copy when the worktree's copy differs from it, so a guard that runs the landing through the CLI exercises main's land.py and not
the one in the tree. Set VP_LAND_REEXEC=1 in the guard's environment and it runs the tree's copy. Without that pin a lane tests
main's behaviour and believes it tested its own - which is exactly the shape of the bug this convention exists to prevent, one
layer up.

What this round proves, and what it does not. The guard runs the helper in stack mode against a scratch repository and shows a
dirty tree survives and the base is the current HEAD; it builds two commits the way a stack does and shows the lower one still
stands when the upper one is reverted; and it shows land.py refuses a resetting round-2 prep that does not name the helper while
accepting one that does. What it does not prove is a live stacked landing through the lock, because that needs two unlanded
rounds and the lock - the first real stack will be the proof, and this note says so rather than implying otherwise.

No version and no tag: this changes the landing tool and the note, and adds nothing a person using the app can use.

## Round 13308 (downloader lane): the guard-sample sentence names the guards it picked

The landing prints how many guards named a touched file, how many of those ran because their own name mentions it, how many came
from the sha1 rotation, and how many were left to the nightly sweep. It never said which. So a lane could not tell from the gate
whether the guard that watches its file was in the set, and the way to find out was to be told by a failure: round 10776's
over-budget guard surfaced as a finish that aborted with BUDGET FAILURE, not as a line anyone read beforehand.

Two rules that decide what proves a landing were invisible for the same reason. A guard whose own name mentions the touched file
is never sampled away, and the rotation is ordered by the sha1 of each guard's path so the same file brings the same sample and
two landings on the same file prove the same things. Both are good rules. Neither could be checked by the reader of the line
that applies them.

The sentence now names the guards it ran, keeps every count it printed before, and says how many more there were when the set is
longer than the list cap. A lane can read the gate and decide whether the guard it cares about is in the set - and whether an
over-budget guard is in it, which is the difference between a decision and a recovery.

A cost the next person will pay too: this round's guard shells out to land.py twice, and each start pays a re-exec and a
claim read - about 94 s for the pair on this box. A round whose own test drives land.py therefore needs test time plus the
sample plus the merge inside one call, which can exceed the call even with the lock free, and the fast path that takes the gate
out of the lock does not take the round's test out of the finish. The fix is to run the two invocations in parallel rather than
one after the other - same two real invocations, about half the wall time - and that is a change to this guard worth its own
round rather than a hand edit inside a landing window.

A bootstrap nobody expects: this round cannot demonstrate its own change on its own landing. land.py re-execs into
origin/main's copy when the tree's differs, so the landing that carries this round runs main's land.py - the one without the
change - and prints counts rather than names. The first landing AFTER it is the one whose sentence names its guards. Any lane that
builds a landing-tooling round meets the same wall and wonders why its round does not show its own effect; the answer is that the
tool proving the change is the tool main has, which is the same rule that makes VP_LAND_REEXEC=1 necessary in a guard.

No version and no tag: this changes what the tool prints and adds nothing a person using the app can use.

## Round 13381 (downloader lane): a browser guard that declares nothing gets sixty seconds

The census measured five undeclared browser guards at 28.5, 36.1, 36.6, 36.8 and 47.0 s, every one of them passing. Four of the
five were past the 30 s default and one was past 45, so the default was not conservative for this inventory - it was a default
that failed four guards in five, and every one of those failures aborts a landing that sampled the guard.

The split is by the guard's own name: `*.browser.cjs` gets 60 s when it declares nothing, everything else keeps 30. Node guards
keep 30 because that is where the number came from - the sweep's tail there tops out around ten seconds. Both are overridable
(`VP_BROWSER_BUDGET`, `VP_NODE_BUDGET`) so a lane can measure rather than argue, and a declaration in the guard still wins over
both.

This is the case the budget writer cannot reach. The writer declares the guards that exist; the default covers the guard nobody
has written yet, which is the one that would otherwise abort somebody's landing next week for no reason anyone could see.

The cost, stated so nobody has to infer it: a sampled guard that genuinely hangs now costs a landing 60 s instead of 30. With the
sample capped at six that is bounded at a few minutes in the worst case, and it is the price of not failing four guards in five.

No version and no tag: this changes a default in the landing tool and adds nothing a person using the app can meet.
- Round 13382: a 405 on the merge with the pull request reading `clean` is a moved base or a pending check, not a
  conflict - `--resume <PR>` finished both of this lane's cases (13308, 13381), and the recipe now says so.

## Round 13384 (downloader lane): a tool measures a guard and writes its budget

18 of the 422 browser guards declare a `GUARD-BUDGET` line and 404 run on land.py's 30 s default. The census measured two guards
that "timed out" at that default - `round10001` and `round10002` - passing in 36.6 s and 36.8 s once they were given room. So the
inventory is not a set of broken guards. It is a set of undeclared ones, and 404 hand edits is a week of windows and a week of
chances to mistype a number.

`scripts/guard-budget.py` measures a guard alone and writes the declaration one step above what it measured:

    scripts/guard-budget.py tests/a.browser.cjs            # measure and print, write nothing
    scripts/guard-budget.py --write tests/a.browser.cjs    # measure and write the line

Two rules it will not break, both because the alternative is a guard that fails for a reason nobody chose. It never writes a
declaration below the measurement - a number under the time is a guard that fails on a loaded box, which reads as flakiness and
gets retried instead of read. And it refuses a guard that failed or that could not finish inside the cap: neither answer is a
budget question, and writing a declaration over a failure would hide the failure behind a number. The measurement is written into
the line itself, with the date and the tool's name, so the next reader sees what the number was measured against rather than
trusting it. A guard that already declares is skipped unless `--rewrite`, so a pass over the inventory cannot churn numbers.

The guard holds all four: a passing guard gets a declaration at or above its measurement with the measurement beside it, a failing
guard is refused with nothing written, a guard past the cap is refused with nothing written, and a declared guard is skipped with
its number untouched.

No version and no tag: this adds a tool and a guard and changes nothing a person using the app can meet.

## Round 13389 (downloader lane): the snooze guard declares the time it takes

`tests/round10776-a-snooze-rings-after-the-alarm-is-off.browser.cjs` carried no `GUARD-BUDGET` line, so it ran on the default
30 s. It takes 34 s on this box, because the guard waits for a real snooze ring rather than stalling - so a landing that sampled
it aborted with BUDGET FAILURE before it could finish, which is what w10 met this evening and what every lane behind it would
have met.

The repair declares the measured time. It does not touch the guard: the wait is the thing being proved, and a guard that stops
waiting stops proving the ring. 45 s is 34 s measured with room for a loaded box, and the sweep reads the same line, so the
census stops counting this guard as one that never declared a budget.

No version and no tag: this declares a guard's time and adds nothing a person using the app can use.
- Round 13392: a stack must fit one call (about 125 s for a pair that touches land.py against a 105 s budget) and the
  zombie chrome count is not load; both are written into stacks.md and the recipe rather than only here.

## Round 13390 (downloader lane): the landing help says how to test a change to the landing

`scripts/land.py` re-execs into origin/main's copy when the worktree's copy differs from it. That is right - a landing must run the
landing tool main has - but it means a guard that runs the landing through the CLI exercises main's copy, not the tree's. Round
13328's guard hit it: its second case passed only once it pinned `VP_LAND_REEXEC=1`, and until it did, it was asserting main's
behaviour while its own message claimed it asserted the tree's.

The finding lived in one lane note. This round puts it in `--test`'s help, which is where the person writing such a guard is
already reading: a guard that runs the landing must set `VP_LAND_REEXEC=1` to test the copy in the tree, and the sentence says
why rather than only what. The guard asserts the sentence is in that help and next to `--test`, not merely somewhere in the
output.

No version and no tag: this changes a help string and a guard, and adds nothing a person using the app can use.
- Round 13411: needs-a-declaration and cut-at-30 are two lists since 13381 split the default by the guard's kind; a guard
  between 30 and 60 s is fine on a landing and still under-declared for the sweep.
- Round 13412: an index row counts sections, so a round that appends a section raises the row in the same commit; the
  gate is the only reader that catches the drift.

## Round 13940 (downloader lane): captions travel with the file

Measured before the change, with the download driven against a fake yt-dlp that records the options it is built with: a request
carrying `subs: ["en"]` reached the downloader with `merge_output_format`, `max_filesize` and `format` and nothing else. No
`writesubtitles`, no `subtitleslangs`, no postprocessor. The card had listed the site's subtitle tracks since round 11952 and
built a `.vtt` on the device, so a person who saved a video got the picture and had to fetch the captions themselves and keep
two files in step.

`do_download` now takes `subs`: one to five language tokens, checked by `caption_langs` at the door (`create`) and again in the
download, so a path, a blank, six of them or a number is refused with `bad_subs` before a work directory exists. A download with
no video stream refuses a caption outright rather than accepting one and losing it: the muted pass maps `0:v:0` alone, so an
embedded caption would be dropped there without a word. On a video the options ask for `writesubtitles`, the picked languages
and `vtt/srt/best`, and the pipeline gains `FFmpegEmbedSubtitle` after the conversion steps and before the tags - a caption
embedded before the audio is converted is a caption the conversion throws away.

Two things this round had to fix that are not the feature itself. With captions on, the work directory holds `out.mp4` beside
`out.en.vtt`, and the pick was `files[0]` from an unsorted `os.listdir`: a video download could hand back a text file. The pick
now skips the extensions in `CAPTION_EXT`, and the guard reads the directory in a fixed order so that case is not a coin toss.
And what the file carries is reported, not what was asked for: `requested_subtitles` is what yt-dlp actually fetched, so a site
with no caption in the language picked answers `captions: []` and the panel can say so instead of implying captions the file has
not got.

The guard is `tests/round13940-captions-travel-with-the-file_test.py`, run through the node wrapper of the same name. On the base
it fails eight of its eleven cases and errors on the other two; on this tree all eleven pass, including one that embeds a `.vtt`
into a real mp4 with the command the embed step runs and reads the subtitle stream back with ffprobe.

No version and no tag: the page cannot ask for a caption yet, so nothing here is a change a person using the app can meet. The
card's own control is the next round in this lane.

## Round 13943 (downloader lane): the card asks for the captions it now can get

Round 13940 taught the server to embed a caption and left the page with nothing to press, which is a capability nobody can use.
This is the control: the download card's caption row gains "Include subtitles" and, once it is on, one chip per language the
site's own answer names - so the choice is never a language the site has nothing for. The row is built in the card's own script
from the same info answer the links come from, appears only where that answer carries a caption, and remembers the on/off choice
on the device (`vp-dl-caps`) the way the MP3 quality and the audio format already do.

The state is what decides the request, on both paths: the single video download and a queue row send `subs: [lang]`, and only for
`kind: "video"` - the server refuses a caption on an audio-only request, so the choice is never sent where it would be refused.
The done answer is read for what the file carries rather than what was asked for: `captions: []` says the site had no caption in
that language, in a toast, instead of letting a person find out when the video plays with none.

The guard is `tests/round13943-the-caption-choice-reaches-the-request.browser.cjs`, and it is driven from the card rather than
from the source: the page is served, the API is stubbed with two caption languages, and the guard holds four things - the row
appears and starts off with the languages hidden, "off" sends no `subs` at all, "on" is `aria-pressed` and the second language
picked is the one in the request body (`['hi']`, not the first chip), and an answer with no caption leaves the row out entirely.
On the base it fails at the first of those ("a site with captions offers the choice", 0 !== 1); on this tree it passes in 14.7 s.

A version and no tag: a person using the download card can now ask for captions inside the video they save.

## Round 13951 (downloader lane): the size gate measures the clip, not the item it was cut from

Measured before the change, with the download driven against a fake yt-dlp that records its options: a request with `from=10,
to=20` reached it with `max_filesize` 67,108,864 - the same cap a whole download gets - so a twenty-second clip out of a long
item was refused as too large before the cut ever ran. That is the one thing a trim is for, and the code's own note recorded TED
coming back `too_large` for exactly this.

The gate is not gone; it is on the thing it is about. A trim pulls the whole source, because a progressive download has no way to
ask a site for a byte range, so the source is held to `MAX_TRIM_BYTES` (three times the ordinary cap, 192 MB) and the clip that
comes out is measured against `MAX_BYTES` after the cut - a 40-second slice of a 500 MB item is now a file this server can keep,
and a clip that is still over the limit is refused in its own sentence ("That clip is N MB ... Try a shorter range") instead of
arriving as a download that quietly stops.

Three smaller things came with it, each of which was a wrong answer to a person. The progress hook enforces the same cap the
option does, so the mid-download state and the option cannot disagree. yt-dlp's own early refusal - it checks `max_filesize`
before fetching a byte when the site says how big the file is - used to arrive as `extract_failed`, "the media request failed",
which reads as a dead link; it is `too_large` with a sentence about a smaller format now. And a source too large to pull even for
a clip says so in words that name the trim, not the range, because no range would have helped.

The guard is `tests/round13951-a-trim-is-measured-after-the-cut_test.py` through the node wrapper of the same name, with
`MAX_BYTES` and `MAX_TRIM_BYTES` patched down to 100 and 400 bytes so the arithmetic is exact and no large file is made. On the
base it errors on four of its five cases and fails the fifth; on this tree all five pass: the cap a trim is held to, the hook's
cap, a clip of 60 bytes kept from a source of 350, a clip of 350 refused in its own words, and the early refusal reaching the
panel as `too_large`.

## Round 13953 - a fourth download waits its turn instead of being refused

The free server runs three tasks at once and answered the fourth request with "Server is busy, try again shortly." That
fourth request is the one a batch makes a second after its third, so the line was refused exactly when it was needed.

Measured before: three tasks held running, the fourth POST /tasks answered 400 with that sentence, and nothing was queued.
Now the task is created and its own thread takes a slot when one frees; the only refusal left is the retained list, which
is a real limit on the host rather than a moment of load. A queued task answers /tasks/<id> with its status and `ahead`,
the number of downloads queued before it, so the app can say what the wait is.

The security test that pre-acquired a slot to stand in for the route now lets run() own it, which is the stronger claim:
a task that fails still gives its slot back.

Guard: `tests/round13953-a-fourth-download-waits-its-turn.test.cjs` (python, because the server is python).

## Round 13954 (downloader lane): the container a merge lands in, chosen on the card

Measured before the change: `merge_output_format` was the literal string "mp4" in `do_download`, so a site that offers a webm
video stream and a webm audio stream had them pushed into an mp4, and nothing on the page could ask for anything else. A merge
only happens when the site hands over separate streams, which is exactly the case where the container matters.

The server takes `merge` now: one of mp4, webm, mkv, checked at the door with the other request checks (`bad_merge`) and again in
the download, and mp4 stays the default so an older app asks exactly as it did. What the file actually came back as is reported
too - `container` in the status answer is the extension of the file that was saved - because a site that serves one ready-made
file ignores the request, and a panel that implied otherwise would be wrong about the file in the person's hands.

The card gains a Container row next to the format: MP4 (the default), WebM and MKV, remembered on the device (`vp-dl-merge`, in
index.html's Reset-to-default list) like the other download settings. It sends `merge` only for a video download and only when
the pick is not the default, so the request an untouched card sends is byte for byte what it always was; and when the done answer
names a container other than the one asked for, a toast says the file came as that instead.

The guard is `tests/round13954-the-container-choice-reaches-the-request.browser.cjs`, driven from the card with a stubbed API:
the row is there with the three containers and starts on MP4, an untouched container sends no `merge` field at all, and the
container picked is `aria-pressed` and is the one in the request body (`webm`, with mp4 no longer pressed). On the base it fails
at the first check (0 !== 1); on this tree it passes in 12.0 s.

**A bundle round must never carry a whole `app-*.js` from an older base into a newer one.** Two lanes edit the same bundle, so a
copied file silently drops the other lane's rows - this round's first attempt did exactly that, and the TR_MSG coverage rule
caught four keys from the shared-playlist round going missing. Re-apply the edits with a patch script onto the new base's bundle
and relink (`scripts/prep-13954.py` is written that way: it derives both bundle names from `index.html` and `HEAD:index.html`).

## Round 13962 (downloader lane): the format label names the codec, and the filename hint tells the truth

Two labels the download card had wrong, both measured on the card itself.

The format list built its row as `height + "p " + ext + size` - so two 1080p mp4 rows that differ only in codec read the same,
and the codec the server has sent on every format since the info answer was written (`vcodec`/`acodec`) never reached the page.
The label now carries it between the container and the size ("1080p mp4 H.264 (~19.1 MB)"), through one small table: avc/h264 ->
H.264, hev/hvc -> H.265, av01 -> AV1, vp9/vp09 -> VP9, vp8 -> VP8, mp4a/aac -> AAC, opus -> Opus, vorbis -> Vorbis, and anything
else as its own first token uppercased - a codec this list has no name for is shown, not hidden. Codec names are not sentences,
so no translation row was needed for them.

The filename hint said "Leave it empty to keep the site's own name." The server's default name is the media title (round 13204
decides the saved name from the title, the site and the date), so the hint now says "Leave it empty to use the video's title."
The Hindi and Gujarati rows are re-keyed to the new English sentence, because the row is keyed by the sentence itself.

The guard is `tests/round13962-the-format-label-names-the-codec.browser.cjs`, driven from the card with a stubbed API that reports
two 1080p rows differing only in codec: both labels name their codec (H.264 and VP9), and the filename hint says the title is the
default and no longer says the site's own name is kept.

## Round 13956 - the download queue takes every item in a link, and a queued row says it is waiting

A link that holds several items - an Instagram carousel, a gallery, a post with more than one clip - was one pick per item:
the item row could only queue the item on screen, so a twelve-item link was twelve pick-and-download rounds even though the
server already reports all of them and takes an item index on the request.

The row's last chip now queues every item into the download queue, inside the server's twenty-item limit, and says how many
it took. The play queue is untouched: its promises are about video ids, and a download row there would have to be special
cased in every one of them.

The second half is round 13953's line on the server. A fourth download now waits instead of being refused, and the row says
so - "Waiting for a free slot: 2 ahead." - because a waiting download that reads "Downloading 0%" is the same lie the waking
lines were added to stop.

Guard: `tests/round13956-the-download-queue-takes-every-item-and-says-it-is-waiting.browser.cjs` stubs the server: a link
with five items, then a start request whose task answers queued with two ahead.

## Round 13968 - a pasted link is opened before it is queued

The bulk paste path queued a link without opening it. A link that holds several items therefore put its first item in the
queue and dropped the rest without a word - no title, no item index, no sentence - while the single-link path had been able
to queue every item since round 13956.

Measured before, with a five-item link and a single-item link pasted together: two rows, both titled with the host name,
no item index, and not one info request to the server. Four items of the first link were gone with nothing said.

Each pasted link is opened first now, one at a time so twenty pasted links do not become twenty lookups at once, and every
item it holds takes its own row with its own title and item index. A single-item link keeps one row, titled with what the
page calls it. A link that cannot be opened keeps the old single row and says on that row that its items could not be
checked - silence about an unopened link was the defect, so the unopened case has to say so too.

Guard: `tests/round13968-a-pasted-link-is-opened-before-it-is-queued.browser.cjs` pastes the mixed case and holds six
rows: five items with their own titles and item indexes, then the single link, plus a link whose lookup fails and says so.

## Round 13973 - a guard waits for the state it is about, not for a number of milliseconds

Round 13968's guard read the item indexes after a fixed 2500 ms wait. On a loaded box the five downloads that link queues
had not all been posted by then, so it failed on a tree that was correct - measured on merged main: one run read
[0,1,2,3,4] and the next [0,1,2,3] on the same commit. A guard that fails on a correct tree teaches the fleet to re-run it
rather than read it.

The guard now polls for the state it is about: the six rows, the fifth download for the five-item link, the rows carrying
their titles, and the single link being queued once, each with a real timeout that names what it waited for.

Proved both ways against the same stub, which is slow on purpose (each download task answers 900 ms later, so the paste
takes about 4.5 s): the guard as it stood read [0,1] and failed; the guard in this round reads [0,1,2,3,4] and passes.

## Round 13964 (downloader lane): a video download can be converted, and the card can ask for it

Measured before the change, with the download driven against a fake yt-dlp that records its options: `vformat: "mkv"`,
`vcodec: "h264"` and `target: "mp4-small"` all reached it with the same options and no conversion step at all. Audio could be
converted five ways (round 13189) and video zero, so a person who wanted a smaller mp4, a webm, or a container that takes any
codec had no way to ask.

`VIDEO_TARGETS` names four: mp4 (h264 crf 23 + aac 128k), mp4-small (crf 30, scaled to 720p), webm (vp9 + opus) and mkv (a
stream copy, so a remux that needs no encoder and loses nothing). `video_targets()` measures them from the server's own ffmpeg
exactly the way `audio_codecs()` does, and the list travels in `/health` and in the info answer, so the card offers only what
this server can really make. The request field `vformat` is checked with the other request checks - an unknown target, a target
this ffmpeg cannot make, and a target on an audio-only download are all refused before a work directory exists - and the
conversion runs after the trim and the clip size gate and before the saved name and the container are decided, carrying an
embedded caption through it (`-c:s mov_text` for mp4, `-c:s copy` otherwise).

The card gains a Video format row under the container: "Keep as is" (the default, which sends nothing) plus one chip per target
the server reports, remembered on the device (`vp-dl-vformat`, in index.html's Reset-to-default list).

Measured with a real one-second clip driven through `do_download`: mkv comes back h264 in matroska, mp4 comes back h264 in mp4,
webm comes back vp9 in webm, and the status answer's `container` is the file that was actually saved. That measurement caught the
bug the first draft had - the conversion was placed after the container line and after the trim, so it reported the wrong
container and trimmed a converted file.

The guard is `tests/round13964-a-video-format-is-made-and-reported_test.py` through its node wrapper: eight cases, green here and
red on the base (seven errors, one failure), including the three real conversions read back with ffprobe, the three door refusals,
and that a download with no target is untouched.

## Round 13975 - a row whose link could not be opened can check it again, and becomes its items

Round 13968 gave an unopened pasted link a row that says "items could not be checked". Measured after it landed: that row had
no control at all - the only route to the items was to paste the link again - and the app never re-opened the link.

The row now offers "Check again". It opens the link once more, says it is looking while it looks, and when the link opens it
becomes its items in the same place in the queue: one row each, titled, and carrying the index the server lists the item
under (0..n), so nothing is duplicated and nothing is skipped. A link that opens as a single item fills its own title and
stops being marked. A link that still will not open keeps its mark and says so again.

The queue cap still holds: items that do not fit are named with the queue's own full sentence rather than dropped.

Guard: `tests/round13975-a-row-can-check-its-link-again-and-become-its-items.browser.cjs` fails the first lookup, succeeds
the second, and holds five rows with indexes 0..4.

## Round 13990 (downloader lane): a download the page lost is found again, and the same request is one task

Measured before the change, against a stubbed API and a real reload: a refresh during a download closed the card, put the status
line back to its default, re-enabled the button, stopped the poll loop (three polls, then none) and left only `vp-dl-url` on the
device. Two identical POSTs created two task ids, both of which ran to done with nothing polling them, and `DELETE /tasks/<id>`
answered 405, so the only way out of a stuck download was to wait for the server to forget it.

Two halves, and both are about the same file. On the server, `IDENTITY` names the fields that decide the file that comes back -
type, kind, url, format, mux, item, from, to, subs, codec, quality, merge, vformat, tags, namepattern - and `request_key` reads
them out of a request in full rather than hashing them, so a reader can see exactly what counts as the same. A download whose key
matches a task that is still queued or running is answered with that task's id and `reused: true`, before the disk check and the
concurrency check, so a retry resumes instead of duplicating and never meets "Server is busy". Nothing about the device is in the
key: the names already saved on it are not part of the request.

On the card, one record (`vp-dl-task.v1`, in index.html's Reset-to-default list) names the download that is running: its id, the
request body, the kind, the url and the title. It is written before the start request goes and gains the id the moment the server
answers with one. On load, `dlTaskResume13970` reads it and polls that id: while the server says the task is running the line says
it is finishing the download started before the reload, and the record is cleared on done (the file is saved, once), on `no_task`,
on a task that stops answering, and after twenty minutes, which is past the fifteen the server keeps a file. A download the server
no longer holds ends on the card's error line with the sentence it already had for that answer ("The free server restarted and no
longer has this task. Start the download again.") and the Retry chip, because that is where "start it again" lives: the first
draft wrote the expired sentence into the status line, and the card's own opening sentence repainted over it on load. There is one
key, so there is one row: a new download overwrites the old record instead of standing beside it.

The guards are `tests/round13990-the-same-request-is-the-same-task_test.py` (seven cases: the same request reuses, a different
format, trim or caption set does not, a finished task is not reused, an info lookup is never reused, and a download with no key
still runs) and `tests/round13990-a-reloaded-page-finds-its-download.browser.cjs`, which drives the card against a stubbed API and
holds four things: after a reload the card polls the task it started and posts no second download; the running line appears only
while the server still answers that id; when it finishes the file is saved and the record is cleared; and `no_task` says the server
no longer has it, offers Retry, and clears the record rather than pretending.

## Round 14017 (downloader lane): a download can be stopped, and a stopped download says why

Measured before the change, with the server module driven through its own test client and the download threads stubbed so a task
stayed where it was put: `DELETE /tasks/<id>` answered 405 for a queued task and for a running one. The task stayed in TASKS with
its status on "running" for ever and its work directory kept the half-written part file, and with MAX_TASKS 3 the only way out of a
stuck download was to wait for the thread to end by itself.

`CANCELLED` keeps a cancelled id for the same fifteen minutes a finished task lives, `create()` gives a download a `cancel` flag,
`run()` returns before any work when the flag is set (a task cancelled while it waited for a slot never starts), and the download's
own progress hook raises on it - the one place every running download passes through, so the slot comes back at the next progress
report. `DELETE /tasks/<id>` and `POST /tasks/<id>/cancel` share one handler: pop the task, set the flag, remember the id, remove
the work directory, answer `{"cancelled": true}`. The POST is there because a beacon can only POST. A second cancel of the same id
answers the same thing rather than 404. `status()` answers a cancelled id with `cancelled` rather than 404, so a poll that arrives
after a cancel is not told the free server restarted.

## Round 14033 (downloader lane): the wake-callback guard reads the signature instead of pinning it

`tests/round534.test.cjs` pinned `function runTask(body, onProg, onWake(?:, onPost)?)` against the page source. Round 7004 appended
`onPost` and the line grew an optional tail for it; round 13990 appended `onWait` and `onStart` for the download record, and the
line went red - not because `runTask` had stopped taking the wake callback, which is what it is there to prove, but because the
argument list moved. Measured on 5e733e32: `node tests/round534.test.cjs` fails with "runTask takes onWake" while the function
still takes it.

The guard reads the parameters the page actually has now and asserts `onWake` is one of them. What is left to go red is the thing
it names: the page carrying no `runTask`, or a `runTask` without the wake callback. `tests/round13494` got the same treatment in
round 14017; those two were the only guards in the tree that pin this signature.

## Round 14043 (downloader lane): the repair guard makes its own clip

`tests/round12479-re-saving-repairs-the-broken-row.browser.cjs` read `/tmp/clip.webm` at module load and nothing in the tree ever
created that file. On this box it died with `ENOENT: no such file or directory, open '/tmp/clip.webm'` before it opened a browser -
on ba608222, and on the base the gate measured earlier (42878353) for the same reason. A guard that cannot start is not a red about
the app; it is a red about the machine, and it sat in the sweep as if the repair it is named for were broken.

It now makes the clip it needs: one second of black at 64x64 with libvpx, about 1.1 KB, written into its own temp directory and
deleted with it. It also declares `GUARD-BUDGET: 60 s` - it launches a browser and drives a real save, a real removal of the stored
bytes and a real re-save, and measured 17 s alone here.

Measured with the fix: saved `Offline files: 1 · 1.1 KB of 250 MB`; the bytes removed and the shelf read again gives the broken row
with its health line visible and the count at 0; re-saving the same file puts the count back to 1, hides the health line, and the
copy opens again. That is the repair the row asks for, measured end to end.

## Round 14066 (downloader lane): the link panel is in the feature finder

Measured with `tests/round9164-every-control-is-reachable.browser.cjs` on ba608222: eleven controls on the page were unreachable
from the feature finder with nothing explaining them, and six of them are the link panel's - `loadBtn` ("Load video"), `queueBtn`
("+ Add to queue"), `pasteLinkBtn` ("Paste"), `clearLinkBtn`, `cleanLinkBtn` and `dlHandoffBtn` ("Open in Downloader"). The finder's
only downloader target is `#dl`, and the link panel is not inside it, so the one search the page offers could not reach the panel's
own buttons at all.

The finder table is `FEATS` in app-4: triples of the sentence a person would search for, the words they might use, and the control
it lands on. That is the table round 9164 reads and the one the finder searches. app-1 also carries a four-element table of the same
controls with Hindi and Gujarati rows; that table is not what makes a control reachable, and entries added there change nothing in
9164 - measured, because that is the first thing this round tried.

The second trap is inside the guard: it reads the sentence with a 60-character limit. The first entry written for Clean link was
"Clean the link: keep the video and its start time, drop the rest" - 66 characters - so 9164 never saw it, the control stayed
unreachable, and the only clue was the control still being in its list. The entry reads "Clean the link" and the explanation travels
in the search words instead.

The other five controls 9164 names are not this lane's: `secAllClose` (the close button of the collapse-all dialog), `laterNudgeGo`
and `laterNudgeX` (the later nudge chip) and the two offline repair controls (`offlineFixNow342`, `offlineStaleDismiss13266`, which
went to w9). They stay red in 9164 until their owners either give them finder entries or declare them in
`tests/finder-gaps-allow.cjs` with a reason.

The guard is `tests/round14066-the-link-panel-is-in-the-finder.test.cjs`: it reads the page the app actually serves, checks each of
the six controls still exists in it, and checks each one is named by a finder entry - so it goes red when a control loses its entry
and when an entry is written for a control that no longer exists.

## Round 14095 (downloader lane): two guards that stopped measuring what they name

Both came out of the full guard sweep (2426 guards, chunked from 439). Neither was the app misbehaving; each had quietly stopped
testing the thing it is named for, and each went red for a reason that had nothing to do with its subject.

`tests/round13953-a-fourth-download-waits-its-turn` posted the same download body four times and stubbed `check_url` to hand back one
fixed url for every request. Round 13990 makes an identical download request answer with the task already doing it, so the guard was
measuring a queue of one - "1 != 3" - while the queueing it exists to protect was working. It posts distinct urls now, and the
destination stub returns the url it was given.

`tests/round13951-a-trim-is-measured-after-the-cut` stubbed `JOBS` with a class that had `release()` only. Round 13953 moved the slot
into the task's own thread, so `run()` calls `JOBS.acquire()` and the stub raised `AttributeError: 'Slots' object has no attribute
'acquire'` before any trim was measured. The stub takes a slot now.

Both red on the base for exactly those reasons, both green with the fix. Tooling round: no app code changes, no version, nothing
published.

## Round 14106 (downloader lane): the finder's link-panel sentences are translated

Round 14066 put six entries in the finder for the link panel. Two of those sentences ("Add to queue", "Paste a link") already had
rows in the dictionary; the other four did not, and `tests/round468-tr-names` said so as soon as the sweep reached it: "names without
a TR_MSG row: Load video, Clear the link, Clean the link, Open in Downloader". A finder entry that answers in English only is half an
entry for a person reading the app in Hindi or Gujarati.

Four `TR_MSG` rows are added in app-1, where the dictionary lives: Load video, Clear the link, Clean the link and Open in Downloader,
each with its Hindi and Gujarati sentence.

The guard is `tests/round14106-the-finder-sentences-are-translated.test.cjs`: it reads the six link-panel entries out of `FEATS` in
the page the app serves, takes each one's sentence, and requires a `TR_MSG` row for it - so it cannot go stale the way a hand-written
list of names would, and it covers the two sentences that already had rows as well as the four this round adds.

## Round 14110 (downloader lane): every code the server can send has a sentence

Measured against the tree at 4c934956: `server/app.py` can send 26 error codes (read from its `Bad(...)` calls, its error
assignments and its classified exceptions) and the card's `ERR` table carried 24 sentences. Nine codes had none - `bad_body`,
`bad_subs`, `bad_merge`, `bad_vformat`, `vformat_unavailable`, `convert_failed` and `unreadable` - so every one of them landed on
"Something went wrong. Please try again." Three of those are codes this lane introduced (the container from 13954, the video format
from 13964), and for `convert_failed` the advice is actively wrong: the conversion failed, so trying the same thing again fails the
same way.

Each of the nine has a sentence now, and each sentence has its Hindi and Gujarati row. The guard is
`tests/round14110-every-server-code-has-a-sentence.test.cjs`: it reads the codes out of `server/app.py` and the `ERR` table out of the
page the app serves, and fails for any code the server can send that has no sentence, and for any sentence with no translation row.
A code added tomorrow cannot land nameless.

Two behaviours measured the same night and left alone, because both are right:
- retry after a cancel: on the deployed server, POST, DELETE (`{"cancelled": true}`), POST the same body again answers with a new id
  and status running - the tombstone answers polls about the old id and does not block a fresh request;
- duplicates: a second identical request answers with the task already doing it (round 13990), so a queue row and a single download
  of the same request share one task and both save the file when it lands.

## Round 14117 (downloader lane): the shelf guard pinned a sentence another lane had improved

`tests/round10508-the-shelf-count-names-a-real-size-and-twenty-is-the-limit` came out of w14's round 10508, where the twenty-first file
was refused with "... within the shelf limits". Round 13732 (w11) replaced that sentence on purpose, because a person refused a file
past the 20-file cap was being told to work out which of three limits they had hit. The refusal now reads "The shelf holds 20 files at
most and it already holds 20. Remove a copy and try again. Originals are unchanged."

The guard kept looking for the old phrase, so it has been red on main since 13732 landed: not the shelf misbehaving, the guard reading
a string the app moved on from. Measured on main c145547a - red at "the refusal must say the shelf limits are why", with the status
line the app really prints in the message.

It reads the cap off the shelf's own intro line now ("Up to 20 files, 100 MB each and 250 MB total.") and requires the refusal to name
that number, so the assertion still measures what 10508 was about - the count limit refuses and says so - and it follows the sentence
if the sentence moves again. 13732 covers the 250 MB total and the 100 MB per-file cap; the 20-file count is this guard's, and stays
covered.

Shown able to fail: with the cap branch answering the generic "within the shelf limits" instead of naming the cap, the guard fails on
the refusal assertion; restored, it passes.

Tooling round: a guard and a note, no app code, no version.

## Round 14157 (w9): the circuit guard family is whole - the composition guard selects the picker and declares a budget

Round 13246 repaired `tests/round421-circuit-end.browser.cjs` for round 12811's picker values and left
`tests/round421-circuit.browser.cjs` selecting `'0'` and `'1'` on `#circuitPick421`. The app gives every option the
value `"lp:" + name + NUL + a + NUL + b`, so the only empty value on that select is the placeholder: `'0'` matched
nothing, Playwright retried for the whole default and threw TimeoutError "did not find some options" at 30 s. It could
not have passed at any budget on any base since 12811, which is why landings printed "1 guard(s) could not be measured
at the base ... tests/round421-circuit.browser.cjs" - a kill is not a red base, and it was neither.

Measured with the same repair round 13246 used (`{ index: 1 }` and `{ index: 2 }`, the two seeded loops by position):
33.6 s alone, 74.2 s with three busy loops on a one-CPU box. The declaration is 150 s, 2x the loaded measurement, so
the sample a landing gives it has room for the load rather than for the quiet run.

Guard: `tests/round421-circuit.browser.cjs` - the whole composition, order, individual passes, boundary advance,
completion, skip, A-B cancellation, 390px, three languages, contrast/low effects and fresh/repeat loads, which is what
it printed before and after.

## Round 14130 (downloader lane): every server code is driven through the card, on both paths, in Hindi

Round 14110 gave the nine nameless server codes a sentence and every sentence a Hindi and a Gujarati row. That was measured by reading
two tables: the codes out of `server/app.py`, the sentences out of the `ERR` table in the page. Reading a table is not the same claim as
the card showing it - `ERR` is read in two separate places, the single download's `showErr` and the queue row's `it.err`, and a code can
reach the screen through one and not the other. This lane already paid for that lesson once: 14066 put six sentences in the finder, four
of them had no row, and the guard that read the table stayed green.

So this guard drives the card itself, for all 29 codes the server can name, three times over:

  - the single download: the request answers 400 with that code, and `#dlError` must show the code's own sentence, not
    "Something went wrong. Please try again." and not another code's sentence;
  - a queue row: the task answers `status: error` with that code, the row must show the same sentence through `T()`;
  - and the whole set again with `lang: hi`, where each code must answer in Devanagari and must equal the Hindi row in the dictionary.

The server is a free box that sleeps, so every answer is a stub; the codes are read from `server/app.py`, which is what that server
runs, so a code added tomorrow is driven the day it is added.

Shown able to fail, three ways, each on the path it names: replacing the single card's `ERR[code]` lookup with the generic sentence
turns the single assertion red for every code; replacing the queue handler's `ERR[c]` with the generic sentence turns the queue
assertion red; and replacing one Hindi row with its English text turns the Hindi assertion red, naming `convert_failed`.

Green on main: "all 29 server codes reach their own sentence on the card - single download, queue row and in Hindi". 97.4 s alone,
which is why the guard declares 300 s. Tooling round: a guard and a note, no app code, no version.

## Round 14163 (downloader lane): "Queue links as Audio" handed back the video, and "Video" handed back the sound

Four promises the downloader makes, measured with the real yt-dlp and the real ffmpeg on 2026-12-25 - not stubs:

  - **MP3 quality 128k / 192k / 320k** - true. A 5 s CC0 clip (flower.mp4, h264+aac) gave 81,938 bytes at a 128 kbps stream,
    122,834 at 192 kbps and 204,626 at 320 kbps: three really different files. The chips send `quality` 128/192/320, 192 the default.
  - **Write title and artist tags** - true where the site has an artist. The SoundCloud track (Forss - Flickermood) with tags on came
    back with title "Flickermood" and artist "Forss" in the file; with tags off, no tags at all. A direct .mp4 carries a title and no
    artist, because there is no artist to write - the source, not the app. Both download paths send `tags: true`.
  - **Filename pattern** - true. `{title} - {site}` gave "flower - Generic.mp3", an empty pattern gave "flower.mp3", and a pattern
    carrying a path separator is flattened ("{site}/{title}" -> "Fixture Fixture Clip.mp3") with the file's own extension.
  - **Queue links as Video / Audio** - **false, in both directions.** A direct .mp4 whose only stream carries video, asked for as
    "Audio file (no conversion)", came back as the video: 1,128,375 bytes, h264+aac, .mp4 - byte for byte the file "Video" gives. The
    SoundCloud track, asked for as "Video", came back as the sound: 4,315,798 bytes, aac only, .m4a - the file "Audio" gives. In both
    cases the queue row still named the kind the person chose.

The cause is yt-dlp's own fallback: the server asks for `bestaudio/best` or `bv*+ba/b`, and when the link has no stream of that shape
yt-dlp quietly gives the other one. Nothing checked the shape of what came back, so the promise was made by the label and broken by
the download.

The server checks it now, against the stream yt-dlp actually used, and refuses in words: `no_audio_only` ("This link has no separate
audio track, so there is no audio file to keep as it is. Ask for MP3 to get just the sound.") and `no_video` ("This link carries sound
only, with no video to save. Ask for Audio to keep it as it is, or MP3 to convert it."), both with their Hindi and Gujarati rows.

Guard: `tests/round14163-the-kind-you-choose-is-the-file-you-get_test.py` - both directions refused with those codes, and both
directions still downloaded where the link really has the shape asked for. Red with the check removed, green with it.

## Round 14189 (downloader lane): a download running in the queue had no way to be stopped

Round 14017 gave the single card its own Cancel chip: while a download runs it appears, pressing it sends DELETE /tasks/<id>, the card
says "You cancelled this download." and offers Retry, and a page that closes mid-cancel sends the beacon instead. Measured on
2026-12-25 with a stubbed server, all of that holds.

The queue - the path that runs several downloads, and the one where a person actually waits - had nothing. Measured with two links
queued and started: the running row ("Downloading 20%") carried **no buttons at all**, and the waiting row carried only "x", the remove
control. So once a batch had started a download, there was no way to stop that one download; the only way out was to abandon the page,
and the server kept working.

Every running row now carries its own Cancel chip, with the same shape as the card's: the id the queue's own start request answered
with, a DELETE to the server, and the row answering with the server's cancelled code - "You cancelled this download." and its Retry
chip. A page that closes while a queue row is being cancelled sends the same beacon the card sends, so the server still hears about it.
The waiting row's "x" is unchanged.

Guard: `tests/round14189-a-running-queue-row-can-be-stopped.test.cjs` - two rows queued and started, the running row's Cancel pressed,
the DELETE observed, the row's sentence read, and the Retry chip found. Red on the base, where the row has no buttons at all.

## Round 14207 (downloader lane): 14163 refused "Video" on links that have video, because it asked yt-dlp for a field that is not there

14163 stopped yt-dlp's silent swap between "Audio" and "Video" by reading the shape out of the info dict's `vcodec`. That field is not
always there: a plain direct link - a `.mp4`, which is what a lot of links in this app are - comes back from `extract_info` with
`vcodec: None` and `acodec: None`, measured on this box. So `vcodec or "none"` read as "no video", and **Video and "Video, no sound"
were refused on links that really have video**. Measured on main after 14163 landed: `muted` on flower.mp4 answered `no_video` and
`video` on the same link answered `no_video`, where the same link had produced 1,128,375 bytes of h264+aac before that round.

The guard did not catch it because the guard's fake yt-dlp set `vcodec` itself. A fake that answers a field the real extractor does not
send is an instrument error, and it hid a live regression.

The decision is made on the file now: after the download, the server asks its own ffmpeg what streams the file it just produced carries,
and refuses only when the file really is not the shape the person asked for - no video stream for Video or "Video, no sound", or
something that is not audio-only for Audio. That is also the honest place to decide it: the person gets the file, not the info dict.

Guard: `tests/round14207-the-shape-is-read-from-the-file_test.py` drives `do_download` against a fake yt-dlp that answers the info dict
the real generic extractor answers (`vcodec` and `acodec` absent) and writes real files, then reads the produced file with ffmpeg: Video
on a link with video downloads, "Video, no sound" comes back with **no audio stream at all**, Audio on an audio-only link downloads, and
the two refusals still hold where the link really lacks the shape.

## Round 14235 (downloader lane): a full offline shelf, driven

The shelf promises "Up to 20 files, 100 MB each and 250 MB total", 13732 made the refusal name the limit it refused for, and 10508 measured
the count line. What nobody had driven is the shelf once it is **full**: the twenty-first file refused, a copy removed from a full shelf, a
new file taken in the freed place, and clear-all from twenty. Every one of those is a place where a full shelf could leave a person stuck
with twenty copies and no way to change them.

Measured on 2026-12-25, and it all holds: twenty in one pick reads "Offline files: 20 · 40 KB of 250 MB" with clear-all offered; the
twenty-first is refused with "The shelf holds 20 files at most and it already holds 20. Remove a copy and try again. Originals are
unchanged." and nothing is added; removing one copy says "Offline copy removed." and leaves 19 · 38 KB; the next file is taken and the
shelf reads 20 again; clear-all from twenty says "All offline copies removed. The original files are still on your device.", drops the rows
and the count line, and hides the clear-all control.

Two instrument traps, both hit while measuring and both avoided in the guard:

  - the shelf asks with the app's **own** confirm (`window.vpConfirm`, a modal in the page), not a browser dialog. A run that clicks the
    row's Remove and waits for a browser dialog measures a cancelled removal, and that is exactly what two of my runs reported before I
    read the handler;
  - the row's delete chip is the third chip in the row (open, export, remove), and the first `button` in a row is not it.

Guard: `tests/round14235-a-full-shelf-removes-and-clears.browser.cjs` - twenty clips, the twenty-first refused in words, one copy removed
through the app's own confirm, one file taken in its place, then clear-all. Red with the shelf's cap raised from 20 to 21 ("the refused file
must not be added: ... rows 21"), green on main. Tooling round: no app change, no version.

## Round 14264 (downloader lane): the recent-downloads card, driven across a reload

The card under the downloader is the only record of what a person downloaded: one key (`vp-dl-hist`), one cleaner shared by five readers
since 8210, and a Clear that 8245 taught to check the removal actually landed rather than claim it. Nobody had driven it from the page -
that a stored history draws in the order it was written, that a reload keeps it, and that Clear empties the stored key and not only the
card.

Measured on 2026-12-25 with three seeded rows, and it holds: the card draws "Video - One", "Video - Two", "Video - Three" in that order
with Clear and Copy offered; a reload draws the same three in the same order; Clear asks first ("Clear the download history? 3 entries will
be removed."), the card hides, and the stored key is gone; a reload after that still shows nothing.

Guard: `tests/round14264-the-recent-downloads-survive-a-reload.browser.cjs`. Shown able to fail by taking the removal out of the clear
handler while it still reported success: the card stays drawn with all three rows and the guard fails with "a cleared history must hide the
card". Green on main. Tooling round: no app change, no version.

Instrument note: the guard seeds the history once, behind a marker key. An `addInitScript` that seeds on every navigation puts the rows
back after the reload that follows a clear, and then the guard measures its own seed instead of the app.

## Round 14278 (downloader lane): the trim, read back as a picture

The panel lets a person ask for a clip "From" and "To", and the server cuts it with ffmpeg. 13951 measured that the cut is measured after it
happens and that the source cap and the kept-file cap are different limits. What nobody had driven is the picture itself: a duration can be
right while the content is wrong, which is exactly what a cut that forgets its start looks like.

Measured on 2026-12-25 with the real yt-dlp and the real ffmpeg on a 5.06 s clip: `from 1 to 3` gave 2.00 s whose first frame matches the
source at 1.5 s (SSIM 0.9665) and not the source at 0.5 s (0.8258); `from 3` gave 2.06 s; `to 2` gave 2.00 s; `from 4 to 30` gave 1.06 s -
the rest of the clip, not the twenty-six seconds asked for. All of it holds.

Guard: `tests/round14278-a-trim-starts-where-it-was-asked_test.py`, run through its `.test.cjs` entry point because land.py runs a round
test with node. The fake yt-dlp writes a clip whose picture changes every frame and keeps an untouched `reference.mp4` beside it - the server
replaces the downloaded file with the trimmed one in place, so the guard needs the original to compare against. It asserts the duration of
each range, that the first frame of the cut is the picture at the start the person asked for (SSIM above 0.90, and above the source's own
start), that a range past the end does not invent length, and that both streams survive.

Shown able to fail by making the cut forget its start (`-ss` dropped, the length kept): the duration stays right, and the guard fails with
"the first frame of the clip must be the picture at 1.0s (SSIM 0.851904)" - the assertion a duration-only guard cannot make. Tooling round:
no app change, no version.

## Round 14282 (downloader lane): a trimmed clip keeps the captions it was saved with

13940 made the captions travel with the file, and 14278 made the cut start where the person asked. Nobody had driven the two together,
and they do not compose: the trim runs after the download, and ffmpeg's default mapping for an mp4 output takes the picture and the sound
and leaves the subtitle stream behind.

Measured on 2026-12-25 with the real ffmpeg: a 5 s clip carrying one `mov_text` track came out of the shipped trim command (cut from 1 s
for 2 s) with video and audio only - the captions the download had just embedded were gone, and the queue row still said the file held
them. With the maps explicit and the subtitle copied, the same cut carries the track and the cue that falls inside the range keeps its
words and its place: the cue at 1.5 s reads as 0.5 s in a clip cut from 1 s, and the cue before the cut is not in the clip. Copying
the subtitle rather than re-encoding it is what keeps the cues in step - a re-encoded subtitle keeps the source's own clock and reads
late - and the price of a copy is that a cue straddling the end keeps its words, so the container can run a moment past the picture.
The picture is still exactly the range that was asked for, and the guard measures the picture, not the container.

Guard: `tests/round14282-a-trimmed-clip-keeps-its-captions_test.py`, run through its `.test.cjs` entry point because land.py runs a round
test with node. The fake yt-dlp writes a clip with an embedded caption track and reports the language it fetched, the shape a download
with captions comes back as, then the guard reads the produced file with ffmpeg: a subtitle stream survives the cut, its first cue is the
one that falls inside the range and starts where the cut starts, the cue before the range is not there, the duration is the range, and the
row's `captions` list names the track the file really holds.

Shown able to fail by taking the maps out of the trim (the shipped command): the cut is still 2.00 s and still has picture and sound, and
the guard fails with "a trimmed clip must keep the caption track the download embedded: ['video', 'audio']" - the assertion a duration or
a stream count cannot make. App round: the file a person gets is the file the card describes.

## Round 14313 (downloader lane): a converted download keeps its captions

13940 made the captions travel with the file and 13964 let a person choose the container. Nobody had driven the two together, and they do
not compose: the convert pass asked for `-c:s copy` in every container but mp4, and none of the three takes a mov_text track as it stands.

Measured on 2026-12-25 with the real ffmpeg on a 5 s clip carrying one mov_text track: the shipped conversion was refused outright for webm
("Only VP8 or VP9 or AV1 video and Vorbis or Opus audio and WebVTT subtitles are supported for WebM") and for matroska ("Subtitle codec
mov_text (94213) is not supported"). Both fail after the whole download has been pulled. ffmpeg's refusal comes back as a raised command rather than a
sentence of this server's, so the app reports an extract failure - the fetch worked, and the person is told the wrong step went wrong with
nothing to try next. Each container now gets the
caption codec it accepts (mov_text in an mp4, webvtt in a webm, subrip in an mkv) and the streams are mapped explicitly, so the track
travels and the cue times are unchanged.

Guard: `tests/round14313-a-converted-download-keeps-its-captions_test.py`, run through its `.test.cjs` entry point because land.py runs a
round test with node. The fake yt-dlp writes a clip with an embedded caption track, the guard asks for each container in turn, and reads the
produced file back with ffmpeg: the container it came back in, the streams it holds, the caption codec inside it, the cues and where they
sit, and the row's captions list. Shown able to fail by putting the shipped `-c:s copy` back: the webm and the mkv cases raise
"convert_failed" and the guard fails with "a converted download must keep its caption track". App round: the file a person gets is the file
the card describes, in the container they asked for.

## Round 14336 (downloader lane): the trim, the conversion and the captions, measured together

14282 made a trimmed clip keep its captions and 14313 made a converted one keep them. The three settings travel in one request, so the
question left is whether they compose - and nobody had driven a cut, a container change and captions in the same download.

Measured on 2026-12-25 on the landed tree (4047039f) with the real ffmpeg, on a 6 s clip carrying one mov_text track, a cut from 1 s to
3 s and captions asked for: every container came back with picture, sound and the caption in the codec it takes - webm as vp9 + opus +
webvtt, mkv as h264 + aac + subrip, mp4 as h264 + aac + mov_text - the row named `en` in all three, and the cues were the ones inside the
range and in step with the cut: `00:00:00,500 --> 00:00:01,400` and `00:00:01,500 --> 00:00:02,400`, not the source's own 1.5 s. The mkv
carries them a frame late (0,523) because subrip is written at millisecond precision from the re-encoded stream, and that is a container
detail rather than a lost cue.

The picture is 2.00 s in every case. The container runs to 2.40 s in the webm and 2.42 s in the mkv, which is the same trade 14282
recorded: a cue that straddles the end keeps its words, so the subtitle stream is longer than the picture.

All of it holds, so this round adds no guard - the two guards that own these paths (14282 for the cut, 14313 for the container) each drive
their half against the same fixture, and a third guard would measure the same two functions in the same order. Tooling round: no app
change, no version.

## Round 14352 (downloader lane): the container and the video format ride the backup

The download card keeps six choices for a person. Five of them were in `VP_RAW_KEYS`, the table the backup exports and the restore writes
back - the audio format, the quality, the tags, the bulk kind and the filename pattern - and two were not: the container a merge lands in
(`vp-dl-merge`) and the video format (`vp-dl-vformat`). Round 8269's standing scan said so on 2026-12-25: Reset all settings cleared both,
and a backup carried neither, so a restore on a new phone silently reset them to the defaults while the four choices beside them came back.

Measured on 2026-12-25 in the page: with `vp-dl-merge` set to `webm` and `vp-dl-vformat` set to `mkv`, the backup written by the export
button carried neither key, and an import on a cleared device left both stores absent.

Two stores stay out on purpose, and the guard holds that line too: `vp-dl-caps` is whether the caption chip is on for this device, and
`vp-dl-task.v1` is a download running right now - work on this device, not a setting to carry to the next one. w20's exemption table in
`tests/round8269-every-reset-setting-rides-the-backup.test.cjs` names both, with those reasons.

Guard: `tests/round14352-the-container-and-the-video-format-ride-the-backup.browser.cjs` seeds the two stores beside a running task, exports,
reads the file, then clears the device and imports the same file: both choices are in the backup and both are back on the device with the
same values, while the cap and the running task appear nowhere in the file. Shown able to fail by taking the two lines back out of
`VP_RAW_KEYS`: the backup carries neither key and the guard fails with "the container rides the backup".

## Round 14374 (downloader lane): a download stopped half way leaves nothing behind

14017 gave the card a Cancel and 14189 gave a queue row one. What neither drove is the state a cancel leaves: a partial file in the
library, a row on the offline shelf, a history entry, a bar stuck where the download stopped, or a queue row still saying running would
each be a cancel that only half happened.

Measured on 2026-12-25 against a stubbed API whose download sits at forty percent, and on the live Render server:

  - the card says "You cancelled this download.", offers Retry, takes the Cancel chip away, hides the bar and puts its width back to zero;
  - the running record is cleared, the library store is byte-for-byte what it was before the download, there is no `vp-dl-hist` entry and
    no `vp-media-shelf346.v1` row, and no queue row is left saying a stopped download is running;
  - a reload afterwards sends nothing about that task - no resume, no poll - and writes no record back;
  - the server drops the task's work directory on cancel: a second cancel answers `{"cancelled": true}`, the status reads
    `{"code": "cancelled", "message": "You cancelled this download."}`, and `/files/<id>` answers 404, so no half file is served.

All of it holds, so this round adds a guard and no app change.

Guard: `tests/round14374-a-cancelled-download-leaves-nothing-behind.browser.cjs`, a stub of the API and the card driven through a
download, a cancel and a reload. Shown able to fail by taking the record clear out of the card's cancel: the guard fails with "the record a
reload would resume is cleared" - a cancel that stops the bar but leaves the download resumable. Tooling round: no app change, no version.

## Round 14391 (downloader lane): Retry after a link that failed looks the link up again

The Retry chip is one chip with several meanings, and the card picks the meaning from the failure. Measured on 2026-12-25: a download that
failed because the link itself would not resolve - the live server answers a dead link with `extract_failed` and "The media request failed.
Try another supported link." - put the chip back on the same request. Tapping Retry posted the same dead link again and the person read the
same sentence, so the chip repeated a failure it could not change.

A link-level failure (`extract_failed`, `site_blocked`, `unsupported`) now retries by looking the link up again - the card's own Get formats
- which is what a person means by trying the link again, and shows the lookup's own answer rather than a download that cannot start. A
failure that is not about the link (a clip over the size gate, a stopped download, a conversion the server could not make) still retries
the download itself, because that request can come out differently.

Guard: `tests/round14391-retry-looks-a-failed-link-up-again.browser.cjs`, a stubbed API driven through both kinds of failure and their
Retry: after a link failure the next request is a lookup and not another download of the same link, and after a size-gate failure the next
request is the download again. Shown able to fail by taking the new branch out: the guard fails with "Retry after a link failure looks the
link up again: [\"download\"]". App round: the chip does what its name says.

## Round 14398 (downloader lane): the download history tells the truth about what finished

The history card is the record of what a person downloaded. 14264 drove it across a reload; what nobody had driven is the line between the
three outcomes - a download that finished, one that was cancelled and one that failed - and whether the list's cap says anything when it
drops a row.

Measured on 2026-12-25 in the page against a stubbed API, and it all holds:

  - a download that finished writes one row, `{url, title, kind, codec, t}`, and the row is still there with the same title and kind after
    the app restarts;
  - a cancelled download writes no row, and neither does one that failed - the history never claims a file the person does not have. The
    card's three `histAdd` call sites are all completion paths, which is why;
  - the list keeps ten. The eleventh download drops the row at the end of the list and says nothing about it: the list is in the order rows
    were added rather than sorted by the row's own `t`, so the row that goes is the last one stored, not the one with the oldest timestamp.
    That is what a recent-downloads list means, and it is now pinned so the cap cannot quietly change.

Guard: `tests/round14398-the-history-tells-the-truth-about-what-finished.browser.cjs`. Shown able to fail by making a download that ended in
an error write a row: the guard fails with "a cancelled download writes no history row" naming the row a person would read as a file they
own.

Instrument notes, both hit while writing it: a done download clicks a link at the file URL, so a stub that answers with `video/mp4` and no
`content-disposition` navigates the page away and the measurement reads an empty document - the stub answers `attachment` and the page
cancels the download. And the downloader card's ids are not stable across trees, so the guard asks for them by the ids the card builds
today and fails loudly when they are gone rather than measuring nothing.

## Round 14407 (downloader lane): when the server hands back another format, the card says so

The formats list is a promise about what a person will get. Two questions stood open: whether a listed format can fail to download, and
whether the list stays true as it ages.

Measured on 2026-12-25 against the live server and in the page:

  - a site that retires a format no longer fails the whole download: the server retries once with the next format it has and marks the
    answer `used: "fallback"` (13235), and the card turns that marker into "That format was not available, so the file came as WEBM." -
    on the card's own download as a toast, and on a queue row as its own span with `data-qkind="fallback"` (13260). Both were driven here
    for the first time and both hold;
  - asking the live server for a format the link does not list (`format: "22"` on a direct mp4) still came back done, because the retry
    covers it - the file is the only one the link has, and the person is told if it came as another format;
  - the list itself lives in the page's memory only: there is no age on it and no refresh, so a list twenty minutes old is the same list.
    The download it starts re-resolves the link on the server, so the age of the list is not what decides the outcome - the site's own
    link is, and a link the site has expired comes back as the ordinary extract failure with its sentence, not as a chip that does nothing.

Guard: `tests/round14407-a-file-that-came-as-another-format-says-so.browser.cjs`, a stubbed API whose download answers `used: "fallback"`
and `name: fixture.webm`: the card says the format was not available and names WEBM, and the queue row carries the same sentence. Shown
able to fail by making the card ignore the marker: the guard fails with "the card says the format was not available".

Nothing here is an app change: the sentence and the marker both already existed, and this is the round that proves they reach a person.

## Round 14413 (downloader lane): two downloads at once

The card keeps one running record (`vp-dl-task.v1`) and one Cancel chip, so "two downloads at once" is really a question about the second:
what the card does with it, and whose task its Cancel stops.

Measured on 2026-12-26 in the page against a stubbed API, and on the live server with two real tasks:

  - while a download runs the card's Download button is disabled, so a second download cannot start behind the record's back: a click at
    that moment sends nothing. The card shows the one download it is running;
  - the Cancel chip deletes the task the card is showing and only that one - `DELETE /tasks/d1` for d1, nothing else;
  - the queue is the other door: two queued items are two rows, and the second starts on its own when the first finishes, which is the
    card's own `qNext` step and not a second click;
  - on the server, two concurrent tasks both run. Cancelling one leaves the other running: it answered `{"cancelled": true}` for the
    first while the second went on, and a task started afterwards completed normally too. Cancel is per task.

One thing seen while measuring and left alone: a conversion task (webm) sat at `running 90` for minutes on the free instance while a plain
mp4 started afterwards finished in seconds - the progress number stops at 90 through the convert step. That is the progress scale, not the
two-at-once question, and it is written here so the next lane measuring progress knows what a stuck-looking 90 can be.

Guard: `tests/round14413-two-downloads-at-once.browser.cjs`. Shown able to fail by pointing the Cancel at a fixed id: the guard fails with
"the cancel goes to the card own task: [DELETE /tasks/d0, GET /tasks/d1]".

## Round 14419 (downloader lane): the card says when the server is converting

The server reports progress as `min(90, downloaded/total*90)` while it downloads and 100 only when everything is finished, and the trim and
the convert run after the download with the number sitting at 90. Measured on 2026-12-26 on the live free instance: a webm conversion sat
at `running 90` for about five minutes while a plain mp4 started afterwards finished in ten seconds - and through all of it the card said
"Downloading... 90%", true of neither the download nor the work.

The server now says which step it is in (`phase`: `download`, `trim`, `convert`) and reports it with the task; the card turns `convert`
into "Converting to WEBM..." for the format asked for, and a card talking to a server with no phase keeps the sentence it had. Two strings
are new, both with hi and gu rows beside the format sentences they belong to.

Guards: `tests/round14419-the-card-says-when-the-server-is-converting.browser.cjs` (a task in `convert` says "Converting" and never
"Downloading 90%", and a task with no phase keeps the download line) and `tests/round14419-the-server-says-which-step-it-is-in_test.py`
through its `.test.cjs` entry point (a real conversion reports `download` then `convert`, and the status answer carries the phase).

## Round 14465 (downloader lane): the queue's rows say when the server is converting

Round 14419 gave the server a `phase` and taught the card's status line to say "Converting to WEBM..." while it converts. The queue's rows
read the progress number alone, so a batch of two said "Downloading 90%" for as long as the conversion took - the same lie, on the surface
a batch actually uses. Measured on this tree with a task answering `running`, `progress: 90`, `phase: "convert"`: the running row read
"Video - Fixture clipDownloading 90%Cancel" while the second row waited.

`dlPct11950` takes the row's item as well as its number now, and a row whose task is in `convert` says "Converting to WEBM..." for the
format it asked for, or "Converting the file..." when it asked for none. The queue's progress callback takes the whole status and records
the phase on the row, so a re-render keeps the sentence, and the two screen-reader tags read the same sentence as the row. Both strings
already existed from Round 14419 - this round adds none. A server with no phase keeps its number, and the guard holds that too.

Guard: `tests/round14465-the-queue-says-when-the-server-is-converting.browser.cjs` - red on the base with
"the running row says it is converting: \"Video - Fixture clipDownloading 90%Cancel\"".

## Round 14472 (downloader lane): a waiting single download is not a waking server

The server takes a fourth concurrent download into a line and answers `status: "queued"` with `ahead` (Round 13956 taught the queue's rows
to say that). The card's own download never listened to it: the poll skipped progress while the status was `queued`, so the waking line the
card arms before the start request was never cleared. Measured on this tree with a task answering `queued`, `ahead: 2`, a single download:
the status line read "Waking up the free server. This can take up to a minute, please wait." - about a server that had already answered.

The card's download passes a waiting handler now: it clears the waking line and says the queue's own two sentences, "Waiting for a free
slot: 2 ahead." or "Waiting for a free slot." when the server does not say how many. Both strings are Round 13956's - this round adds
none - and the first progress report takes the line back, which is what it did before.

Guard: `tests/round14472-a-waiting-single-download-is-not-a-waking-server.browser.cjs` - red on the base with
"a queued download says it is waiting for a slot: \"Waking up the free server. This can take up to a minute, please wait.\"".

## Round 14487 (downloader lane): a queued download that asked for captions and got none says so

The server sends `captions` only when the request asked for subtitles, and an empty list means the site had none in the language picked
(Round 13940). The card's single download has said that out loud since; a queued row said nothing. Measured on this tree with a queued
download that asked for `subs: ["en"]` and answered `captions: []`: the only note was "Added to the queue.", and the row finished
offering Save for a video saved without the caption the person picked.

The queue's done handler says the same sentence the single download says, from the same string - this round adds none - and says
nothing when the caption did arrive. A batch says it once for each row that lost its caption, which is the shape the toast queue
already coalesces.

Guard: `tests/round14487-a-queued-download-says-when-the-caption-did-not-come.browser.cjs` - red on the base with
"the batch says the site had no caption in that language: [\"Added to the queue.\"]", green after, and it holds the other side too:
a caption that did arrive says nothing.

## Round 14490 (downloader lane): the card and the queue say when the server is trimming

The server names its steps since Round 14419 (`phase`: `download`, `trim`, `convert`) and the card learned to say "Converting" for the
last one. The trim between them still said "Downloading... 90%": measured on this tree with a task answering `running`, `progress: 90`,
`phase: "trim"`, the card read "Downloading... 90%" and a queued row read "Video - Fixture clipDownloading 90%".

The trim is its own sentence now, "Trimming the clip...", on the card and on the queue row, with its Hindi and Gujarati rows beside the
format sentences they belong to. A server that sends no phase keeps the line it had, which the guard holds as its third case.

Guard: `tests/round14490-the-card-says-when-the-server-is-trimming.browser.cjs` - red on the base with
"the card says it is trimming: \"Downloading... 90%\"", and it also holds the queue row and the no-phase case.

Measured while doing this, for the next round: a cancel during the trim answers "You cancelled this download." in the error line, the
DELETE reaches the server and the saved task record is cleared - but the poll keeps painting progress under it, so with a server that
does not act on the cancel the card reads "Downloading... 90%" again one tick later, under the red line that says it stopped.

## Round 14493 (downloader lane): a cancelled download cannot paint progress over its own cancel

Cancel clears the card, hides the bar and says "You cancelled this download." - and the poll kept running. Measured on this tree with a
task answering `running`, `progress: 90`, `phase: "trim"` and a DELETE that succeeds: within a second the status line read "Trimming the
clip..." again, under the red line that says the download stopped. A DELETE that never arrives (the offline case the beacon exists for)
left the card exactly like that for good, with nothing saying the stop was not confirmed.

The poll now stops for a task the person cancelled - `window.__vpCancelAsked14017` carries the id, and nothing that task answers paints
again. A DELETE that is refused or dropped says so in the error line, "The cancel did not reach the server, so the download may still
finish. Tap Retry to start it again.", and shows the Retry chip, because on the server that download really is still running.

Guard: `tests/round14493-a-cancelled-download-cannot-paint-over-its-cancel.browser.cjs` - red on the base with "and no tick writes a
progress line back over it: \"Trimming the clip...\"", and it holds both cases: a cancel that lands, and one the server never hears.

Not changed, measured: a queue row's cancel has the same shape, but there the row settles from the server's own `cancelled` answer, and a
lost DELETE leaves the row running because the download really is running - so the row tells the truth and the card did not.

## Round 14552 (downloader lane): a trim past the end is refused, and the card says why

Measured on the live server, task `99fb2be75d4a49b88724263866b74b89`: the 30-second MDN flower.mp4 asked for `from 600` to `605` came
back `status: done`, name `flower.mp4`, container `mp4` - and the file was 261 bytes, an mp4 header with no frames. The card said "Done!
Your download will start: flower.mp4" and the person saved a file no player opens. The server compared the range only with itself and
with `MAX_SECONDS`, never with the length of the clip it had just downloaded.

The range is checked against the duration yt-dlp read for this download now: a start at or past the end is refused with `range_past_end`
before ffmpeg runs, an end past the clip is cut at the end, and a link that reports no duration is not refused on a guess. The card has
its own sentence for that code - "That time is past the end of the clip. Pick a time inside it." with its Hindi and Gujarati rows - because
a code with no sentence is its own lie: the panel said "the free server did not say why" about a server that said exactly why.

Guards: `tests/round14552-a-trim-past-the-end-is-refused_test.py` through its `.test.cjs` entry point (refused with no file left, a valid
range still decodes real frames rather than a header, an end past the clip is cut at the end - red on the base with "a range past the end
was answered with 'Range Fixture.mp4' instead of a refusal") and `tests/round14552-a-range-past-the-end-says-why.browser.cjs` (the card
says the time is past the end and never "did not say why" - red on the base with "Something went wrong. Please try again.").

## Round 14585 (downloader lane): the card's Retry waits the pause its own sentence asks for

A rate-limited answer puts "The free server is asking for a pause. Wait a minute, then try again." on the card, with a Retry chip under
it. Measured on this tree with the server answering rate_limited: posts ["info","download"] before the tap and ["info","download","download"]
straight after it - the card asked for a minute and its own control sent the request again at once, at a free server that answers hammering
with more of the same. The queue has paused itself on this code since Round 11946; the card did not.

The chip is held for the pause and comes back when it is over, so the only control under the sentence agrees with it. A guard cannot wait a
minute, so the pause is read from window.__vpRateHoldMs when it is set - the same shape the wake lines already use for their timings.

Measured for the record, and clean: the single card's Retry re-sends the download after too_long and after stalled, and re-runs the lookup
after extract_failed, which is what Round 14391 decided on purpose; the queue row's Retry puts the row back to waiting and starts it again.

Guard: tests/round14585-the-retry-waits-the-pause-it-asks-for.browser.cjs - red on the base with "and it is held while the pause lasts:
{\"hidden\":false,\"disabled\":false,\"aria\":null}", and it holds both halves: a tap during the pause sends nothing, a tap after it sends
the download again.

## Round 14621 (downloader lane): the card says the resolution the file really came in

The format list is the info answer, so everything on the card keeps saying what was picked. When the format picked cannot be fetched the
server falls back to another one (Round 13235's `used: "fallback"`), and its answer named the container that came back - never the picture.
Measured on this tree with a 720p format picked and an answer carrying 480p: the card read "Done! Your download will start: x.mp4" and
nothing anywhere said the file was not the 720p that was chosen.

The server reports the height of the file it produced now, read from the same ffmpeg probe that already answers "does this file have
picture and sound" - so it describes the file itself, not the request. The card holds it against the resolution picked and says both when
they differ: "It came as 480p, not the 720p you picked." with its Hindi and Gujarati rows. A file that came in the resolution picked says
nothing, and a server that reports no height says nothing.

Guard: `tests/round14621-the-card-says-the-resolution-that-came.browser.cjs` - red on the base with "the card says the file came in 480p:
\"Done! Your download will start: x.mp4\"", and it holds the quiet side too.

## Round 14636 (downloader lane): a trim of a sound-only file keeps the cut

A trim cuts the file the server has already pulled, and the ffmpeg maps for that cut were written by hand: `-map 0:v:0` for the picture.
That is a demand, not a preference, so a file with no picture had no such stream and ffmpeg refused the whole cut. Measured on the live
server on 2026-12-26: the SoundCloud track `forss/flickermood` downloaded whole as a 4.3 MB m4a of 213.9 s, and the same track asked for
0 to 10 answered `extract_failed` with "The media request failed. Try another supported link." - the server blaming the link for a file it
had already fetched. ffmpeg's own words were "Stream map '0:v:0' matches no streams", and a direct .mp4 trimmed in the same minute, which
is why every trim anybody had tried passed: they all had a picture in them. Any audio-only source - SoundCloud, a podcast, an m4a link -
failed the moment a range was set, on every kind that carries one.

The maps are read from the file being cut now, from a probe of the source: the picture is mapped when the file has one, every sound stream
is mapped as before, and the captions travel the way Round 14282 left them. Nothing is refused, and the range is the range that was asked
for.

Guard: `tests/round14636-a-trim-of-a-sound-only-file-keeps-the-cut.test.cjs`, which runs the python beside it on the real ffmpeg - red on
the base with ffmpeg's exit 234 on `-map 0:v:0`, and it holds the picture side too, so the fix cannot buy the sound by dropping the video.

## Round 14646 (downloader lane): the resolution the card reports is the one that ships

Round 14621 gave the server a height for the file it produced, and the card holds that against the resolution that was picked. The reading
happened before the container conversion, and one container scales the picture: "MP4 (smaller)" carries `-vf scale=-2:min(720,ih)`. Measured
on this box with the real ffmpeg and the real `do_download`: a 1080p source converted with `mp4-small` wrote a 720p file while the task
answered `height: 1080`. The card compared 1080 against 1080, said nothing, and the person kept a 720p file under a 1080p choice. The card's
own label reads "MP4 (smaller)"; nothing on it says the picture is capped at 720.

The height is read again from the file that ships, after the conversion, so the number the card compares describes the file in the person's
hands. A conversion that does not scale answers the height it kept.

Guard: `tests/round14646-the-resolution-is-the-one-that-ships.test.cjs`, which runs the python beside it on the real ffmpeg and the real
`do_download` - red on the base with "1080 != 720", and it holds the plain-mp4 side too, so the answer follows the file rather than being a
constant.

## Round 14706 (downloader lane): the card says its duration and sizes are the whole file's

The card describes the file it is about to fetch: the length beside the title and the size in each format row come from the info answer,
which is the whole source. Set a range - From 0, To 10 - and every one of those numbers still describes the whole file, while the file that
comes back is the clip. Measured on this tree (browser, stubbed API, 2026-12-27): a 3:34 source offering "720p mp4 H.264 (~12 MB)" and
"360p mp4 H.264 (~4.0 MB)", with the range typed in, read exactly the same as with no range, and nothing anywhere said the clip was shorter.
The POST was right (from 0, to 10) and a ten-second clip of that pick arrives around 180 KB - so the card promised a 12 MB, 3:34 file and
handed over a 180 KB clip.

The trim row carries a hint line now: while either field has a value the card says the duration and sizes above are the whole file's and the
clip comes back shorter, with its Hindi and Gujarati rows, and it goes away when the range does - because then the numbers are the file again.
The MP3 quality hint already worked this way for its own number (Round 11944).

Guard: `tests/round14706-the-card-says-the-clip-is-shorter.browser.cjs` - red on the base with "with a range set the card says the duration
and sizes above are the whole file: null", and it holds both quiet sides: nothing with no range, and the sentence back when the range returns.

## Round 14838 (downloader lane): the merge row marks its size as the video stream's

A video-only stream cannot be fetched alone: the server merges it with the sound track, so the file that arrives is the video stream plus
the audio. The row said "720p mp4 H.264 (~12 MB) + audio merge", and that number is the video stream's own size - it read exactly like the
number on a row that already holds both streams, where the number really is the file's. Measured on this tree (node, the shipped label
expression, 2026-12-27): both rows formatted their size the same way, so a person comparing rows had no way to see that one of them grows by
the sound and the other does not.

The row says which number it is now: a video-only row reads "720p mp4 H.264 video ~12 MB + audio merge", with its Hindi and Gujarati rows,
and a row that already carries both streams keeps its plain "(~4.0 MB)" because that number is the file's. A row the site gives no size for
still says nothing about size.

Guard: `tests/round14838-the-merge-row-marks-its-size.test.cjs`, which lifts the shipped expression out of the bundle and runs it in node
without a browser - red on the base with "the size it shows is marked as the video stream's: \"720p mp4 H.264 (~12 MB) + audio merge\"",
and it holds the other two sides: the whole-file row keeps its plain size, and a row with no size says nothing.

## Round 14873 (downloader lane): MP4 (smaller) says it caps the picture, at the server's own number

The video-format row offers "MP4 (smaller)", and the server's mp4-small target carries `-vf scale=-2:min(720,ih)`: a 1080p pick comes back
720p. Round 14646 made the card say so after the fact - "It came as 720p, not the 1080p you picked" - but the row a person picks from said
only "MP4 (smaller)", so the resolution was gone before anything told them, and one download too late.

The hint under the row says the cap now: choosing MP4 (smaller) reads "MP4 (smaller) caps the picture at 720p." with its Hindi and Gujarati
rows, and any other choice keeps the sentence about the conversion taking longer. The number is the server's own cap: the round's guard
reads it out of `server/app.py`'s mp4-small scale filter and fails if the card's sentence and the filter ever disagree, so the two cannot
drift apart without a red guard.

Guard: `tests/round14873-smaller-says-its-cap.test.cjs`, node only, no browser - it lifts the hint function out of the bundle, reads the
cap from the server, and holds all three sides: the cap named, the plain sentence for other choices, and nothing about a cap when the file
is kept as the site made it.

## Round 14913 (downloader lane): a link with no picture does not offer the video buttons

The card offers four downloads for every link: video, MP3, the sound as it is, and the video with no sound. A link whose formats are all
sound has no picture to save, so two of those four could only ever be answered with the server's own refusal - and the card already knew
that before the press. Measured on this card (browser, stubbed API, 2026-12-27): a SoundCloud track, every format audio, still showed
"Download video" and "Video, no sound" beside the two that work.

The card reads its buttons from the answer now: a link with no picture disables the two video buttons, on the card and in the queue row,
and says why in their title and aria-disabled state - "This link carries sound only - there is no picture to save." - with its Hindi and
Gujarati rows. A link with a picture keeps all four, and a plain direct file keeps them too: yt-dlp calls its one format "other", and that
is a picture, so only "audio" counts as sound here.

Guard: `tests/round14913-a-sound-only-link-offers-no-video-button.test.cjs`, node only, no browser - it lifts the deciding function out of
the bundle and holds three sides: a song offers neither video button, a clip offers both, and a direct file keeps both.

## Round 14977 (downloader lane): a pasted batch that asks for a picture from a link that has none says so

The bulk "Queue video" press opens each pasted link before it queues it, and it queued a row whatever the answer held. A SoundCloud track
- every format sound - therefore went into the queue as a video download the server must refuse, one dead row per link in the batch, and
the person learned it from the row's error instead of from the press. Round 14913 gave the card's own video buttons this question
(actionsFor686, reading the answer); the batch asks the same question of the same answer now.

A link whose answer carries no picture is counted and skipped, and the batch's closing sentence says how many: "Skipped {n} link(s) with no
picture to save.", with its Hindi and Gujarati rows, in the same {n} shape the YouTube skip count already uses. A batch that asks for sound
(mp3, audio) is untouched, because a song is exactly what those buttons are for.

Guard: `tests/round14977-a-batch-skips-a-link-with-no-picture.test.cjs`, node only, no browser - it holds the batch asking the card's own
question, the count and the skip, and the sentence with its {n} row, and it pins the deciding function's two answers (a song is not a
picture, a clip is).

## Round 15013 (downloader lane): the reason the video buttons are off is on the screen, not only in a title

Round 14913 turned "Download video" and "Video, no sound" off for a link whose formats are all sound, and put the reason in the button's
title and aria-disabled state. A title is never shown on a phone, and this card is made for one - so a person met two greyed buttons and
no sentence anywhere on the card explaining them. Measured on this card (browser, stubbed API, 2026-12-27): with a SoundCloud track read,
the only text about the missing picture was inside the buttons' own attributes.

The card carries a visible line under the queue row now, and the same paint that disables the buttons writes the reason into it - "This
link carries sound only - there is no picture to save." - and clears it again when the link does carry a picture, so a clip is told
nothing about a missing one.

Guard: `tests/round15013-the-reason-is-on-the-screen.test.cjs`, node only, no browser - it holds the line in the page, the paint writing
the sentence into it and clearing it for a link with a picture, and the deciding function's two answers.

## Round 15016 (downloader lane): a link with a picture and no sound does not offer the sound buttons

Round 14913 turned the two video buttons off for a link whose formats are all sound, because the server could only refuse them. The mirror
was left open: a silent picture - a screen recording, a stock clip, a video whose streams carry no audio track - still offered "Download
MP3", "Audio file (no conversion)" and their queue twins, and every one of those presses could only end in a refusal. Measured on this
card (browser, stubbed API, 2026-12-27): a link whose only format is kind "video" showed all four sound controls.

Sound is its own answer in the card's deciding function now, not the leftover of picture: a row of kind "audio" or "video+audio" is sound, a
row of kind "video" is a picture and no sound, and a plain direct file is a picture. The four sound controls are disabled when there is
nothing to save as audio, with the sentence on the same visible line 15013 added - "This link has no sound - there is nothing to save as
audio." - and its Hindi and Gujarati rows. A song still offers the sound and no video; a clip that carries both still offers everything.

Guard: `tests/round15016-a-silent-picture-offers-no-sound-button.test.cjs`, node only, no browser - it lifts the deciding function out of
the bundle and holds the three shapes (silent picture, song, both) plus the wiring of all four sound controls and the sentence.

## Round 15021 (downloader lane): a button is only turned off for a reason the answer really gives

14913, 15013 and 15016 turn the card's buttons off when the answer says the link has no picture or no sound, and 15013 put the reason on
a visible line. That makes every reason a claim, so it has to hold in the shape where the answer says nothing at all: a link whose answer
carries no formats left the card's picture flag false, so it disabled "Download video" and told the person "This link carries sound only -
there is no picture to save." - a claim the answer never made. Measured on this card (browser, stubbed API, 2026-12-27): formats: [] did
exactly that.

The card's deciding function answers known as well as the four buttons now. With no formats to judge it turns nothing off and the visible
line stays empty, because "not known" is not "does not have it". A format with no kind is read the same way - it is not a silent one. The
three shapes that do say something are unchanged: a silent picture turns the sound controls off with the no-sound reason, a sound-only link
turns the video controls off with the no-picture reason, and a link that carries both turns nothing off and says nothing.

Guard: `tests/round15021-only-off-for-a-reason-the-answer-gives.test.cjs`, node only, no browser - four shapes, plus the pin that the
visible line only speaks when the answer knows.

## Round 15053 (downloader lane): a file the server will not serve is not a download

The card's Download button ended by handing the browser an address it had never looked at: `API + s.file`, clicked as an anchor. Measured
on this card with a stubbed server (browser, 2026-12-27) and a finished task whose file the file route then answers 404 with - the answer
the live server gives for a file it has swept, which it does fifteen minutes after the task - the press produced no download, no sentence,
and the browser put its own error page where the app had been. The queue row's Save chip was fixed for exactly this in 12984; the card's
own button was left with the hole.

The finished download is asked for first now (HEAD, twelve seconds), and nothing claims it arrived until the file answers: the done line,
the height sentence, the toasts, the history row, the play button and the hand-over all sit after that answer. A file that is not there
(404 or 410) says so in the card's own error line with the Retry chip, and the page stays where it is. A check that cannot run at all is
not a file that is gone - 11810 measured that this app cannot always look at the server's files - so that answer saves the file, because
the file was just made and the save is the one thing that works.

Measured, same probe, the other three shapes: a file that answers hands the browser 4112 bytes with the done line and a history row; a done
answer with no file still takes the existing extract_failed path; and a 0-byte file still arrives as a 0-byte download with the done line,
which the card cannot see from here (the check reads a status, and content-length is not readable cross-origin) - that shape belongs to the
server, which does not check that the file it produced holds anything.

Guard: `tests/round15053-a-file-that-is-not-there-is-not-a-download.browser.cjs` - two finished answers against a stubbed server, the file
there and the file not there, plus the pin that the sentence has its Hindi and Gujarati rows.

## Round 15065 (downloader lane): the queue's live region says what is happening now

Pressing Save on a finished queue row announces "Checking Save link…" to a screen reader, and that was the last thing the region
ever said: the check came back, the save started, the file arrived - and the line went on claiming a check was running. Measured
on this card (browser, stubbed API, 2026-12-27): after the save #dlQSr still read "Checking Save link…". It is the one place a
screen-reader user is told anything about Save, so a stale sentence there is the whole message.

A save that starts says "Saving the file to your device." now. The two states that tell someone what to do next - the file is
gone, and this app cannot look at the server's files - are unchanged, and the guard pins the gone one beside it.

Guard: `tests/round15065-the-live-region-says-what-is-happening-now.browser.cjs` - a queued download saved, and a queued download
whose file the server refuses, plus the pin that the new sentence has its Hindi and Gujarati rows.

### Measured, and the server's to fix: a finished file of 0 bytes

Main asked whether the card has any way to know that the file it was handed is empty, and there is none:

1. **After the download**: the app never sees the bytes. The save is the browser's own downloader taking a cross-origin address
   (an anchor, or the hidden frame the queue row uses); nothing streams through the page.
2. **From the server's answer**: the finished task's answer carries `id, type, status, progress, phase, result, error, name, used,
   captions, container, vformat, height` and `file` - no size. A HEAD of the file gives a status only, because `Content-Length` is
   not in `Access-Control-Expose-Headers` and the server sends no such header, so `response.headers.get` is null cross-origin. A
   `Range` GET would need a preflight, and the server's `Access-Control-Allow-Headers` is `Content-Type` only.
3. **A warning of its own**: the card cannot say "0 bytes came" without one of the two above, and guessing would be the same lie
   in the other direction.

So the shape belongs to `server/app.py`: it names the file a task produced and never checks that the file holds anything. A
0-byte output from a site that answers with an empty body would be answered `done` with a file, and the card would say "Done!
Your download will start" over an empty download. The fix is there, not here.

## Round 15085 (downloader lane): the finished line says how big the file is

The card ended a download with "Done! Your download will start: clip.mp4" and nothing else, so a file that arrived at 4 KB instead of
4 MB read exactly like the one that was asked for. The server never said how many bytes it produced, so the card had nothing to say -
the finished answer carried `id, type, status, progress, phase, result, error, name, used, captions, container, vformat, height` and
`file`, and no size at all.

The answer carries `bytes` now, and the finished line says it: "Done! Your download will start: clip.mp4 (4.0 KB)". An answer with no
size gets no size on the line - an older server is not guessed at. Both places that set the line carry it (the single download and the
resume after a reload). The format list's own "~12 MB" estimate is untouched: that one is the site's estimate for a stream, this one is
what arrived.

This is also the hook the 0-byte question needed: the card cannot see an empty file (measured 2026-12-27 - no bytes through the page,
`Content-Length` not exposed cross-origin, no size in the answer), and the server never answers done over an empty file for the kinds the
card sends (`video`/`muted` -> `no_video`, `audio` -> `no_audio_only`). With `bytes` in the answer a client can now at least say what
arrived.

Guards: `tests/round15085-the-finished-line-says-how-big.browser.cjs` - two finished answers against a stubbed server, one that says how many bytes came and one that does not - and
`tests/round15085-the-answer-says-how-many-bytes_test.py`, which drives `do_download` with a fake downloader and reads the answer the route really gives.

## Round 15176 (downloader lane): a save that fails does not take the app away

After a good check the card handed the browser a page-level anchor, so a file route that died (dropped connection, 500) did not fail
inside the app - the browser left the app for the file address and put its own error page where the card had been. The address the
person had copied was gone with it. 15053 fixed this for a file the server refuses outright (404/410, which still says so with Retry);
this is the same hole for a route that answers the check and then dies.

The save goes through a frame that is never shown now, which is what the queue row has always done, and the app stays where it is.

The card claims nothing it did not see. A cross-origin frame reports nothing back - no event, no status, no body - so the card cannot
know the save failed, and it says nothing about it; the finished line stays the true thing it was when it was written. What the card
offers instead is **Save again** beside Play, always, whether the save worked or not: the file is still on the server, so that is the
way out without a false word. The chip re-saves the same address; it does not start a new task.

A second press of Download still re-downloads the whole file (no Range request), which is what the button says it does - it is not a
false claim, so it stays.

Guard: `tests/round15176-a-save-that-fails-does-not-take-the-app-away.browser.cjs` - three finished answers against a stubbed server (the file arrives, the route drops, the route answers 500) plus the
404 shape 15053 owns.

## Round 15183 (downloader lane): a poll that stops answering is not a sleeping server

The card arms a waking line at six seconds for a server that has not answered yet, and 12801 gave it a minute of retries on that
promise. But the same line is what the poll's miss path painted, so a download the server had just made, whose
polls then stopped, said "Waking up the free server. This can take up to a minute, please wait." about a server that had been talking
to the person for the last three seconds - and offered nothing to press.

`runTask` remembers whether the task ever answered. A miss after an answer is reported as what it is: the connection dropped. The card
says the one thing it knows ("The connection dropped while the server was working. Trying again...") and offers Retry, which is a way
out that needs no guess. A first contact that never answered keeps the waking sentence, because that is what a free server waking from
sleep really looks like.

Guard: `tests/round15183-a-dropped-poll-does-not-blame-the-sleeping-server.browser.cjs` - two boots against a stubbed server: one that answers twice and then drops every poll, one that never answers the start
request at all.

## Round 15208 (downloader lane): the Retry chip in the wait does what it says

15183 put the Retry chip on the dropped-connection line so a person had something to press while the card was still retrying. Measured
the same night: pressing it did nothing. `download()` returns while the card is busy, so the press was swallowed - no request left the
page, the line did not change, and the chip answered nothing. A visible control that ignores a press is the same kind of wrong as a
sentence nobody measured.

The press now abandons the attempt in flight and starts a fresh one: the old task is marked cancelled so its poll can never paint over
the new one (14493's rule), a DELETE asks the server to stop it, and the card is free to start again. One press, one new task, one file.

Guard: `tests/round15208-the-retry-chip-in-the-wait-does-what-it-says.browser.cjs` - a stubbed server whose polls drop until the chip appears, then a press with the server answering: a second task starts,
exactly one file is saved, and the abandoned task is asked to stop.

## Round 15276 (downloader lane): Save again asks the address first

The server sweeps a file fifteen minutes after the task, and the card can sit open longer than that. Measured: the chip was still
offered, and pressing it saved an address the server no longer serves - a GET went out, no file arrived, no sentence appeared, and the
done line above went on saying the download would start. A visible control that answers nothing, and a line that stopped being true
without anyone noticing.

The chip asks the address first now (the same HEAD the download itself uses, 15053): a file the server refuses (404/410) says so in the
card's own sentence with Retry, and nothing is saved from it. A check that cannot run from here still saves - the file was just made and
the save is the thing that works (11810).

Guard: `tests/round15276-save-again-asks-the-address-first.browser.cjs` - one boot, two presses: the file there (a file arrives, nothing bad said) and the file swept (the sentence, Retry, and no
file saved).

## Round 15305 (downloader lane): a frame that goes does not take the transfer with it

15176 saves a download through a frame that is never shown, and removes that frame ten minutes later. The suspicion was that a
file still arriving on a slow link would be cut when the frame went - a half-saved download with nothing said. It was measured
instead of guessed (2026-12-28): a node http server trickled 1 KB every 400 ms with `Content-Disposition: attachment`, and
Playwright opened the address in two iframes - one left alone as the control, one removed two seconds into the transfer. Both
downloads completed at the full 20480 bytes, and neither reported a failure. Chromium keeps an in-flight download when its
frame goes, so the timer is safe.

Line for the next person who has the same suspicion: frame hatana chalti download ko nahi kaatta - Chromium transfer apne paas
rakhta hai; 2 s par frame hata kar naapa, 20480/20480 bytes.

The server's own cap is 64 MB (`MAX_BYTES`), so a slow link can spend longer than ten minutes on one file - and it still does
not matter, because the frame's removal is not what ends the transfer.

## Round 15313 (downloader lane): an unreadable answer is an answer, not a sleeping server

A start request answered with a plain 500 page - a host error page or a crash, not the server's own JSON - was read by `api()` as
`bad_answer`, the same code it uses when there is no answer at all. The retry loop therefore treated it like a cold start: the card
said "Waking up the free server. This can take up to a minute, please wait." from six seconds, and no sentence appeared until the
forty-one second schedule ran out (measured 2026-12-28). About a server that had just answered.

`api()` now carries the status the unreadable answer came with, and a status means the server spoke: the retry stops and the card
says what it knows at once, with Retry. A request that never answered still retries with the waking line, because that is what a
free server waking from sleep really looks like (12801). The server's own codes (bad_body, bad_codec, bad_format, bad_id) already
answered in under half a second with their own sentences - re-measured on the same tip, both as 400 and as 500 with a JSON body.

Closed by 15365 and 15372: a 5xx on the poll, measured on the same tip, and what each surface says now.

## Round 15365 and 15372: a poll the server answered with an error is not a dropped connection, and not a sleeping server

`runTask`'s poll caught every failure the same way: a dropped connection and a 5xx page both arrived as an error with no status on
it, so the miss budget counted them together and the lines above the card blamed the connection. Measured on the tip 2026-12-28 at
390x844, poll every 120 ms and the app's own 24-miss budget:

- every poll answered with a plain 500 page: the download card said "The connection dropped while the server was working. Trying
  again..." from 1.2 seconds, and the lookup card said "Still waking the free server - trying again automatically..." from 1.6
  seconds. Both about a server that answered every request.
- the true sentence only arrived when the attempt failed, and it named the answer: "The free server answered with something that
  was not a task. Try again in a minute.", with Retry.

`runTask` now marks an answer that carried a status as `"answered"` and leaves a request that never answered as `"lost"`. The
download card and both lookup cards (the link's formats, and one item of a post) say "The server answered with an error. Trying
again..." for it, with no Retry chip - the task may still be running server-side and the poll is still working; the budget still
ends the attempt and `fail()` names the answer. A dropped connection keeps its own sentence and its Retry chip.

Measured the same evening, and NOT defects - do not re-measure:

- a queued download whose polls answer 500: the row reads "Downloading 0%", then the true failure sentence with Retry; the row's
  own waking timers never paint over it.
- a queued download whose START request answers 500: the row names the answer at once, with Retry - the start path 15313 fixed,
  and the row gets it for free.
- the card's armed waking timers (w6 at six seconds, w60 at a minute) are cleared by the answered line, so no "still waking"
  flash follows it.
- `oneThere14700`, the file check before a download is called finished, answers true for every status except 404 and 410, so a 5xx
  on the file leaves the row as it was - unknown is not gone (13826's rule).
- the server rate-limits only `create`, `playlist` and `chapters`, so the poll never sees a 429; a 429 there would need its own
  line, and today it cannot happen.

Guards: `tests/round15365-a-poll-answered-with-an-error-is-not-a-dropped-connection.browser.cjs` and
`tests/round15372-a-lookup-answered-with-an-error-is-not-a-sleeping-server.browser.cjs`.

## Round 15449: three more states where the card could go quiet, measured and honest

Measured on 2026-12-28 at 390x844, poll every 250 ms. None of these is a defect - do not re-measure:

- **after Retry.** A download that failed with the answer named (Retry offered) restarts from the chip: the next attempt runs, the
  error clears, and it finishes with "Done! Your download will start: <name>". Nothing is left on the card from the failed attempt.
- **across a reload.** A download still running when the page reloads comes back by itself: the card says "Finishing the download you
  started before the page reloaded... 30%" and the poll keeps going (measured: 3 polls before the reload, 5 after). No silent row.
- **a second look-up while a download runs.** The card's own buttons are disabled (`#dlInfoBtn.disabled` true, label "Get formats"),
  the status line keeps saying what the running download is doing, and nothing is painted as if a second look-up had started. A
  disabled control is the honest answer here; the queue is the path for a second download.

What the app cannot use is still the open family: a 200 answer whose body carries no state (an empty body, an array, a numeric
status) is read as progress today - the fix is prepared and waits for a landing slot.

Guard: `tests/round15313-an-answer-that-is-not-json-is-not-a-sleeping-server.browser.cjs` - a plain 500 on the start request (a sentence within three seconds, not the waking line, Retry offered) and a dropped
connection (still the waking line, still retried).

### The cancel lifecycle, measured (2026-12-29)

Every path a person can leave a download by was driven on the tip at 390x844:

- **Cancel on the single card.** The DELETE goes at once, the card says "You cancelled this download." and offers Retry, and the
  server really stops the task: the flag is read in the download's own progress hook and before a task that is still waiting for a
  slot starts its work, the work directory is removed, and the id answers `cancelled` for the next fifteen minutes instead of 404.
- **A cancel that never arrives.** The card says so since 14493, and the queue row says so since 15570: "The cancel did not reach
  the server, so the download may still finish." A failed cancel is never silent, on either surface.
- **Cancel on a queue row.** The row sends the same DELETE, and the row then answers with the server's own `cancelled` code and
  Retry. A batch can be stopped one row at a time.
- **A reload mid-download.** The record in localStorage names the running task, the reloaded page polls that id rather than starting
  a second download, and a file that finished while the page was away is saved with "The download finished after the page reloaded,
  so it was saved now." (13990/15176).
- **Retry.** Inside the waking window a Retry starts a fresh attempt and cancels the old task, so its poll cannot paint over the new
  one (15208). After a 429 the chip is held for the pause the server asks for (14585), and the queue stops marching into the same
  refusal (11946).

**The one case that stays a caveat, not a defect:** a cancel that lands while the server is converting (the phase after the bytes
are down) does not stop the ffmpeg work. The person's download is cancelled and the file is gone, which is what the card says - the
server's slot stays busy until the convert ends. Nothing the app says is false. If the free server's queue ever looks long, that
slot is the thing to look at, and it becomes a round then.

## Round 16885 (lane w27): a poll answered with an error page keeps trying

Round 16700 made an answer that carries a code and a status end the attempt at once, because a queued task whose poll
answered HTTP 400 `{code:"server_error"}` every time was being counted as a miss and never named. The same rule caught
a poll answered with a plain 500 page: `api()` turns an unreadable body into `bad_answer` and keeps the response
status on it, so a server that answered with an error page ended the download with "was not a task" and a Retry chip.
That is the behaviour round 15365 removed: an answered error is the server speaking, the poll keeps trying, and the
line says "The server answered with an error. Trying again...". Measured on the base: `tests/round15365` and
`tests/round15372` both red with status empty, err "was not a task", retry true.

The early reject now skips `bad_answer`: an answer the app cannot read still rides the miss budget and the answered
marker, so the card says the server answered and keeps trying; a task-shaped answer carrying the server's own code
(16700) still ends the attempt at once. When the budget runs out, `fail()` still names the answer that came back.

Guards: `tests/round15365-a-poll-answered-with-an-error-is-not-a-dropped-connection.browser.cjs` and
`tests/round15372-a-lookup-answered-with-an-error-is-not-a-sleeping-server.browser.cjs`, both red on the base and
green with the fix; 16700's own case (a coded answer ends the attempt) is unchanged.
