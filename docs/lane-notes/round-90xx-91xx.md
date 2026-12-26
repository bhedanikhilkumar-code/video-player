# Lane notes: the Search-everything finder, its filter, sorting and rows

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

## Round 9133: the toast ratchet's caps had decayed into comments

A ratchet over `saveLib()` sites caps how many toasts still speak without waiting for the write's result. Each round
that fixed a batch lowered the cap by the number it fixed: 156, then 148, 137, 120, 108, 94, 83, 71, 54, 34, 26, 17,
12. Every one of those numbers was true the day it was written, and not one was re-measured afterwards. Measured on
the page tonight, with both guard forms counted (an inline `if (x !== false) toast(...)`, and an early return above
the toast, which round 9321 introduced for the bin's restore and which the check did not know):

- 379 `saveLib()` sites
- 165 guarded
- 7 unguarded

So the file still allowed 156 where the page does 7, and a round that added a hundred unguarded toasts would have
passed. A cap with headroom is not a ratchet; it is a comment that reads like a check.

All thirteen caps are 7 now, the number the page does today, and there is a floor under the other half: `guarded >=
165`. Without the floor a guarded site can lose its toast entirely, taking its own guard with it, and no cap moves -
the ratchet would count the disappearance as an improvement.

Both halves were seen failing on purpose. Dropping one guard from a site no claim names fails the cap ("new unguarded
library toast(s): 7457: toast(T(\"Will play next\")); ..."). Deleting a guarded site outright fails the floor ("a
guarded library toast disappeared: 164 guarded, 165 when the caps were set").

The rule this leaves: when a cap is written from a measurement, the next round that touches it re-measures, and the
number goes to what the page does, not to what the round hopes the next round will do. Headroom is how 156 happened.

## Round 9134: the toast ratchet counts claims, not neighbours

The ratchet found candidates by looking within two lines of a `saveLib()` call. That is a way to find candidates, not a
definition of what it is counting: a toast that reports a limit, a refusal or a state change is not claiming the write
happened - it is the reason the person needs exactly when the write did not happen, so guarding it would hide the only
explanation they get. Sitting near a save is a heuristic; the claim is the thing.

So the seven sites the old scan called unguarded were classified by reading each toast and the save beside it:

| site | text | verdict |
| --- | --- | --- |
| 17655 | "1 video added to queue" / "videos added to queue" | a claim, and already guarded - `if (okDay7454 === false) return;` is a one-line early return, which the check did not know |
| 17993 | "Picked videos play next." / "Nothing playing from the queue - picked videos moved to the top." | a claim, genuinely unguarded - now waits for the write |
| 18022 | `toast(msgPL7409)` | a reason: the branch is `else if (!added)`, so what reaches it is "Already in Watch later." or "Watch later is full (50 videos). Remove one first." |
| 56875 | "Queue loop: starting again from the first video." | a state change: the loop restarted in memory, nothing was saved |
| 57949, 58547, 58699 | "The queue is full at 50 videos." / "Already in the queue, or the queue is full at 50." | a limit and a refusal, shown when nothing was added |

Two changes follow. The guard test knows the one-line early return (`if (x === false) return;`) as well as the braced
form, which is why 17655 was on the list at all. And the scan now counts claims: the five reasons are named in a list
with their quotes and the reason each is one, the cap is 0 unguarded claims, and the count of reasons is asserted at 5
so the exclusion list cannot grow quietly. The floor stays, at the measured 167 guarded.

Three halves were seen failing on purpose: dropping a guard from a claim fails the cap with the site named ("7457:
toast(T(\"Will play next\"))"), adding a new unguarded claim beside a save fails it the same way ("57947:
toast(T(\"Saved the picked order.\"))"), and deleting a guarded site fails the floor ("166 guarded, 167 when the caps
were set").

The rule this leaves: a detector that finds candidates by proximity is a search, not a definition. Name the ones you
have read, quote them, and make the list's length an assertion.

## Round 9138: the Save-link warning follows the check that disproves it

The row warns "Save link may have expired. Check Save to try it." fifteen minutes after its task was created. Driving
the boundary from both sides, with the fake API answering 200 for the file, the countdown itself was honest:

| point | the row said |
| --- | --- |
| TTL-2s | `Save` |
| TTL-1ms, TTL exactly, TTL+1ms | `Save Save link may have expired. Check Save to try it.` |
| armed at TTL-2s, then 2.6 s of real time with no focus or visibility event | the warning appeared by itself |
| TTL+60s, Save tapped, HEAD 200, `test.mp4` downloaded | still `Save Save link may have expired. Check Save to try it.` |

So the easy half - the expired state - was already right, and the defect was on the other side of the same edge: the
row kept a claim the check it asked for had just disproved, permanently. Nothing cleared it, because a successful check
set `saveState8878` back to `""` and the paint only ever asked whether the countdown had run out. Any clock running
early reaches it: the local start is stamped just before the POST, and a phone a minute ahead is enough for a person to
get a Save that works and a warning that stays.

The countdown now runs from the last moment the file was known to be there (`saveOk8878`, set on an ok check) and falls
back to the task's creation time, so a check that found the file ends the warning and another full fifteen minutes of
silence brings it back. Re-based, not muted: muting it would leave a row that was saved once silent about a file ageing
out later, and a second tap would fail with nothing having warned. A new task for the row (Retry, Download again)
clears the proof of life with the start time it replaces.

The test drives four moments: silent two seconds before the boundary, warned by the armed countdown alone, warned a
minute past it, then the Save that works and the warning gone, then the warning back a full TTL after that confirmation.
Proved red first on the third: "a check that found the file ends the warning it disproved", the row reading `Save Save
link may have expired. Check Save to try it.` after a HEAD 200 and a real download.

The rule this leaves: a warning a row earns from the clock is still a claim about the file, so the evidence the row
gathers later has to be able to retire it. Measure the boundary in both directions - the expired state alone cannot
show a claim that outlives its own check.

## Round 9144: one task by keyboard alone, and a finding I had to withdraw

The measurement that stands: 77 Tab stops from the top of the page to the end of an ordinary task (choose a file,
change the speed, save a setting), none of them on an invisible element. Enter on the speed chip the person chose sets
that speed (1 -> 1.5), Enter on the theme control saves it to the store (auto -> daynight), and Enter on the picker
reaches the file input's click.

The finding I withdrew, and how it went wrong, because the retraction is the useful half. I measured that opening a
file needed the mouse: Tab to the "Choose files" chip, press Enter, no file chooser. It reproduced twice. What ruled
everything else out was careful - the chip was visible and focused, Enter worked on other buttons on the same page, and
the same button worked when focus was set programmatically. Then the instrumented run showed the app was doing its job
the whole time: Enter fires a trusted click on the chip (isTrusted true, detail 0), the handler runs, and a click lands
on #lpFile. What was not reliable was whether the headless browser delivers a file chooser for a keyboard-synthesised
click: in one run the first Enter opened it and attempts 2 and 3 did not; in an earlier run the first Enter did not.

So the claim was about the harness, not the app, and it was one sentence away from sending someone to fix a button that
works. The lesson is the one that keeps recurring on this lane: a measurement of the operating system's response is not
a measurement of the app's. The test now asserts the app's own chain - the click reaching the file input - and takes
the file through setInputFiles, so it never depends on a picker arriving.

Two smaller things worth keeping:
- The note box stays disabled for a file from the device even after it loads, because a note is keyed to a video id and
  a device file has none. True with a mouse as well, so it is a limitation rather than a keyboard defect, and it is why
  the task's third step saves a setting instead of writing a note.
- Round 9140 built the note region during the parse and cost 1.9 s of boot (worker 3 measured it and moved the build to
  DOMContentLoaded). The property survived the move - 9140 and 9142 both still pass on the deferral. Anything that has
  to exist before the page is ready goes on DOMContentLoaded, never on the parse.

Three halves were seen failing on purpose: removing the picker's click handler fails "Enter on the picker reaches the
file input"; a focus stop with no size fails "no stop on the keyboard path was invisible" ([{"id":"mutation9144",
"tag":"span","visible":false}]); and the speed assertion is live, failing against 2 instead of 1.5 ("1 -> 1.5").

## Round 9145: a finished batch says so when its card is shut

The downloader's result sentence lives inside the downloader card. Two downloads completing behind a collapsed card:
the line read "2 downloads finished." with the card still shut, the line out of the accessibility tree and off screen,
no toast, and nothing else on the page saying a word. That is the third of the three outcomes - not "the card opens",
not "a region announces it", but "a line nobody can see changed", and it is the one a person cannot recover from
without opening the card and noticing.

The queue now says the same sentence as a note when the card is shut, using the text the line already holds so the two
cannot drift, and stays quiet when the card is open so one result is not announced twice. It also stays quiet while the
page is hidden, where the existing background alert already covers it.

The test lesson is worth more than the fix. My first version of the test passed on the broken app: the fake server
answered "done" immediately, so the batch finished before the card could be shut, and the assertion "the note is empty
when the card is open" was satisfied by a batch that had never run behind a shut card. The premise assertion caught it
only after I made the server slow enough that the batch was still running when the card closed - the first poll reports
progress and only the second finishes the task. A test whose scenario can complete before the condition under test
begins is a test that passes for the wrong reason, and the only defence is asserting the premise, not just the result.

## Measured baseline: the app over a throttled network

Measured at the owner's request, before anyone splits the file. Nothing was changed to produce these numbers, and no fix
is proposed here: the shape of a fix is a product decision.

### The document

- 13,076,927 bytes raw (12.47 MiB). Inline `<script>` 12,581,519 bytes = **96.2%** of the file. Inline `<style>`
  345,525 = 2.6%.
- `<body>` starts at byte 248,299 = **1.9%**, which is why the shell paints early.
- The app's own usable signal (`window.__vpMainOk325`, the flag the harness and the boot self-check both read) is set at
  byte 11,519,763 = **88.1%**. So 88% of the document must arrive before the app responds to anything, and that 88% is
  inline script.

### What the live host actually sends

`curl` to `https://vp-player.pages.dev/`, today:

| Accept-Encoding | bytes over the wire |
| --- | --- |
| br | 3,064,361 (2.92 MiB) - `content-encoding: br`, `server: cloudflare` |
| gzip | 2,905,223 |
| identity | 13,076,927 |

A real person downloads about 2.9 MiB, not 13 MB. A measurement of the raw file is an upper bound; both were run so the
difference is visible rather than assumed.

### Time to usable, real transfer at a stated rate

A local server streams the exact brotli body Cloudflare sent, twenty writes a second, so the transfer genuinely takes
that long - this is a transfer, not a model. Lighthouse's documented mobile profiles are the rates (4G = 1.6 Mbps down /
750 Kbps up / 150 ms RTT; slow 3G = 400 Kbps / 400 Kbps / 400 ms).

| profile | rate | first contentful paint | usable |
| --- | --- | --- | --- |
| 4G (Lighthouse mobile) | 200,000 B/s | 0.67 s | **14.7 s** |
| 3G (Lighthouse slow 3G) | 50,000 B/s | 1.77 s | **54.4 s** |

The same two profiles with the document served uncompressed, for comparison:

| 4G | 200,000 B/s | 1.53 s | 59.8 s |
| 3G | 50,000 B/s | 5.47 s | not usable within 95 s (arithmetic from the measured byte counts: 230 s to the usable flag, 262 s for the whole file) |

### What the numbers say, and where they stop

- The shell paints almost at once (0.67 s on 4G, 1.77 s on 3G) because the body starts at 1.9%, and then the app does
  nothing for 14.7 s / 54.4 s. "It looks ready and is not" is a separate defect from the wait.
- The transfer dominates. At 4G the usable flag sits 88% of the way through a 3.06 MB stream, about 13.5 s of the 14.7 s;
  parse and execute are roughly a second on top. This is a payload problem on a real connection, not a slow-parse one.
- The number that suggests a fix rather than a number: 2.7 MB of inline script must arrive before the app responds, and
  96% of the payload is inline script.
- Checked negative: the "Part of the app did not start" self-check (`#vpBootWarn325`) is wired to the `load` event, so it
  cannot fire early on a slow connection and accuse a slow phone of a broken app.

### Caveats

The streaming server applies the byte rate but not the round-trip time or the upload, so these are download-bound
numbers and a real connection adds latency on top. The 3.3 s figure from worker 3 is the local harness with no network
at all and is not comparable. The compressed body is Cloudflare's own bytes, captured the same hour, so it reflects the
host's compression level rather than a best-case brotli setting (a local brotli -q 11 run of the same file is 2,003,387
bytes, which would be faster still).

## Round 9156: the offline shell follows the document

The service worker stopped installing, and the app had no offline shell for the afternoon. Round 9353 moved the app's
script out of the page into content-hashed `app-*.js` files; `verifiedShellEntry("/")` recognised the app by
`window.__vpMainOk325 = true` inside the page's own text, so install threw `not-app` on every load. No worker means no
saved shell, and the offline reload, the README-poisoning guard and the captive-portal fallback all ride on that one
install check.

Three proofs, none of them a reading of the code: the probe shows `register()` resolve, the worker reach `installing`,
and six seconds later no installing, no waiting and no active worker with `controller` false; `round490-sw.browser.cjs`
passed at 65f0ff58 (the extraction commit's parent) and timed out at its first `waitForFunction` on main; the same probe
at 65f0ff58 has a controller.

The shell now follows the document. The page is recognised by the app script it names, not by a literal inside it, and
every `app-*.js` the page names is saved with the shell, the page still written last so a failed download keeps the old
usable app. A content-hashed name always holds the same bytes, so a saved copy is served first and a name the cache has
not seen is fetched once and saved - the worker only reinstalls when `sw.js` changes, so a new build has to save its own
scripts as it loads. The cache version moves to v16 so a v15 cache with a page and no scripts is not reused. Repair and
status count the scripts too: a page without the script it names is not an offline app.

Two facts about why nothing caught it, both worth keeping:

- The stub that cannot fail. Three unit tests stubbed `fetch` so that `/` returned the exact string the worker was
  looking for, then asserted the worker accepted it. `round490-install.test.cjs` returns `window.__vpMainOk325 = true`
  as the body of `/`. A fixture that returns what the code searches for cannot fail, whatever the app actually ships.
- The gate that never looked. `scripts/prepush-check.sh` had no mention of `sw.js`, `serviceWorker` or `round490`, so on
  a night when CI was starved nothing on the merge path exercised the offline path at all. The gate now runs the offline
  shell guard under `--with-load`.

The new guard, `tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs`, reads the script names out of
`index.html` and serves the bytes off disk - no stub, nothing written down twice. Red on the unfixed worker at "the
worker must install against the document this repo serves" (false !== true), green after: it installs, the cache holds
`/` and all five `app-*.js` the page names, and with the network down the app reaches `__vpMainOk325`. `round490-sw`
is green again on the same fix.

Found alongside, same family: `scripts/package-static.mjs` shipped `index.html` and `sw.js` and none of the `app-*.js`
files, so the published package was a page that could not run. The allowlist now reads the scripts out of `index.html`
and refuses to build if the page names none, and `package.json` lists `app-*.js`. `dist/video-player/sw.js` is generated
from the source by that same script, so the built copy follows whatever `sw.js` says and needs no separate edit.

Kept separate, not folded in: `round419` line 69 (`#ivWork419` should be re-enabled after the invalid-input error) and
`round432-dwell` (0.5 !== 0.55) are both red at 65f0ff58, before the extraction. They need their own diagnosis.

## Round 9157: the gate refuses a step that proves nothing

Adding the offline shell step to `--with-load` exposed a hole one level up. The gate ran the guard with `node`, looked
at the exit status, and grepped `^PASS` only to quote it in its own OK line. So an empty stub exited 0 and the gate said
"OK - the offline shell: " with nothing after the colon. It would not have skipped; it would have reported that it ran
something that proved nothing, which is worse than a skip because it reads as a pass. The page-load step had the same
hole with a fallback message of its own ("ready flag set, no page errors") that covered the silence.

Both steps now have to print a `^PASS` line. A step that exits 0 and prints none fails the gate, in words that name what
it saw: "the offline shell guard exited 0 but printed no PASS line, so it proved nothing" and "printed no proven line".
The fallback message is gone.

The gate's own test carries both directions: an emptied guard (authored removal, tracked file) and a page-load guard
that prints nothing. 31 rows, exit 0. Worker 6's fixture fix (PR 2876) is what made the first of those possible: the
fixture is a stand-in repository, so a step the gate now asks for has to be a tracked file in it, and reset() removes
untracked files between cases.

Two things worth keeping from this pair of rounds: a fixture that returns what the code looks for cannot fail, and a
gate that trusts an exit status cannot tell a proof from a stub. Both were green while the offline shell was gone.

## Round 9158: a patch module that quotes a file can corrupt it

Recorded here because the refusal rule above is this lane's, and this is the same rule one layer down: what the gate
should have refused.

round3444 landed on main with a syntax error (daf730c9, merge 75407495) and was repaired at 6c2a32bc (merge d6fcb9ba).
The patch module carried the whole test file inside a Python string, so the one literal `\n` in `text.split('\n')`
became a real newline and the test stopped parsing. Nothing on the merge path looked at the file that changed: the gate
parses `index.html`, and the re-runs picked 3445 and 3450, not 3444.

Three rules from it, all of them the same shape as the refusal rule:

- Never embed a file's contents in a patch string. This lane's patch tool writes every changed file whole and
  base64-encoded, so a `\n` inside a test cannot become a newline on the way through. A hand-written patch module that
  quotes the file inline has no such protection, and the corruption is silent.
- Run the file you edited last before committing, not its neighbours. The round re-ran the tests around 3444 and the
  one that broke was the one nobody ran.
- The gate parses the page, not the file being changed. Worker 6 is adding a `node --check` pass over every
  `tests/*.cjs` and `tests/*.mjs` to the static gate, with a both-ways proof: plant a syntax error and the gate refuses
  and names the file; remove it and the gate is green.

And one about CI itself, since it changes what a green badge means: the Actions queue was collapsing every `ci.yml` run
into one concurrency group, so no run had concluded success in seven days - cancelled runs with zero jobs, the pending
slot replaced every few minutes (fixed at 64803382). Until a gate run concludes success in CI, a green badge is not
evidence for anything landed; the local gate run and the guard are the evidence, and a report says so.

## Round 9159: the gate now parses the file being changed

The seventh rule, recorded here because this note carries the gate's refusals. `scripts/check-test-syntax.cjs` compiles
every `tests/*.cjs` with `vm.Script` without running it, and hands `tests/*.mjs` to `node --check`. Measured on this
repository at 3c18aeb2: 6,784 files in 0.38 s, printing `check-test-syntax: all 6784 test files parse`. Half a second is
cheap enough to run on every landing, which is the point - the round3444 corruption cost a merge and a repair because
nothing on the merge path looked at the file that changed.

It refuses in its own words: "a test file does not parse; the file and its error are named above", with the file and the
parse error printed above it. Proved both ways through the gate itself: the gate's own test plants `const a = ;` in
`tests/zz-broken.test.cjs`, the gate exits 1 naming that file and quoting `Unexpected token`, and exits 0 with
"OK - all N test files parse" once it parses again. The gate's own test prints 32 rows at this commit.

Two couplings, both worth knowing before touching the gate again:

- Adding a step to the gate means updating `tests/prepush-check.test.cjs`, because that test is a stand-in repository and
  the gate refuses when a step's file is absent. This is the coupling that kept the suite red after 9156: the gate grew a
  step and the fixture did not grow the file it needs.
- The new case copies the real `scripts/check-test-syntax.cjs` into the fixture rather than stubbing it, so the case
  exercises the shipped checker and cannot pass against a stub that agrees with itself.

## Round 9160: the order changes - edit, do not commit, let land.py commit

`scripts/land.py` is the enforced landing path now, and it changes the order this note described. One call runs the gate
against a named base and refuses with the gate's own last lines if it says NO; it then creates the commit itself through
`createCommitOnBranch` with `expectedHeadOid` set to the base, so a moved base fails instead of landing on the wrong
tree; it refuses an unverified commit rather than calling it landed; it reuses an open PR when creation answers 5xx; and
it prints `LANDED` with both shas only after proving the commit is on GitHub and a parent of the merge.

So: edit the tree, do not commit, run land.py. It requires `HEAD` to equal `--base` and aborts otherwise ("the tree is at
X, not at the base this landing was written against"), which is why a local commit before landing is now a mistake. The
gate's `--commit` check still matters for a hand-made commit; the enforced path ties the commit by construction, because
the commit is made from the files the gate just read.

Page load is decided rather than remembered: `--with-load` is on when the changed set touches `index.html`, `sw.js` or
`app-*`, and `--with-load` still forces it for a round that knows something the changed set does not say. That gap was
worth a round of its own: land.py first passed no `--with-load` at all, so every `index.html` round was refused at the
gate ("index.html is on the boot path"), and a `sw.js` round would have landed with the offline shell guard unexercised -
the guard added in 9156 sits behind the same flag. Measured on a scratch branch at 4377ec3e with one comment line in
index.html, not read: land.py aborted at the gate with that refusal, and nothing was pushed.

A value cannot become a flag. argparse accepts `--patch=--with-load`, and the patch values were appended to the gate's
command line verbatim, so a landing could have smuggled a flag past the gate's own rules (worker 8's find). land.py now
rejects any `--patch` value beginning with `-`.

`--gate-only` runs the gate and prints its OK lines without committing anything: the way to get the evidence when the
question is only whether the tree would pass.

## Round 9165: the throttled baseline, re-measured on a quiet box

The 9146 numbers went to the owner, so they were re-measured rather than trusted. Same payload, same method, box
verified quiet first: load average 0.10-0.63 recorded before and after every run, the byte-rate server and the sampler
the only processes, and `ps` showing no live chrome or node orphans (only defunct zombies from earlier runs, which use
no CPU). Body: brotli q2, 3,003,287 B, served at a fixed byte rate with the service worker blocked.

| payload | rate | first paint | usable flag |
| --- | --- | --- | --- |
| old single document (65f0ff58) | 200,000 B/s | 0.65 s | 14.30 s |
| old single document | 50,000 B/s | 1.77 s | 52.28 s |
| today's app: index.html + five app-*.js, 3,015,099 B | 200,000 B/s | 0.63 s | 14.73 s |
| today's app | 50,000 B/s | 1.82 s | 55.52 s |

The 9146 figures were 0.67 s / 14.7 s at 4G and 1.77 s / 54.4 s at 3G. They stand: within 0.4 s and 2.1 s, both slightly
faster on a quiet box, which is the direction a quiet box should move them. And the extraction did not change the wait -
the same 3.0 MB still costs a real user about 15 s at 4G and 55 s at 3G. It changed how the bytes arrive, not how many.

Caveats to quote with the numbers: the captured Cloudflare body was 3,064,361 B and this reproduction is 2% smaller, so
every time here is about 2% optimistic against it; it is download-bound only, with no round-trip latency, upload, TLS
handshake or CPU contention; and the current-app runs share one byte rate across six files, which models a single
constrained link.

### Four instrument errors from tonight, kept because they are the same family

- `document.documentElement.className` read for a theme change: the theme is on the `data-theme` attribute, so a working
  key looked broken. Measure the property the code writes.
- A toast node read for its text after the toast had faded: the node keeps its last sentence, so a correct action looked
  like it said the wrong thing. Read the node's visibility with its text, and wait for the queue rather than 400 ms.
- `/tmp/net` wiped by a sandbox restart between calls: the server 404'd every request, the page never loaded, and a
  115 s hang looked like an app that never becomes usable. Measurement inputs belong in `/downloads`, which survives.
- A per-response throttle on a six-file payload: each file pulled the full rate, so the split looked faster than the
  single document. Two numbers were thrown away rather than quoted. One shared pipe is the honest model.

### The documented keys, checked rather than read

Ctrl+K opens the command palette with focus in its input; `/` focuses the library search without typing a slash; `?`
opens the shortcut overlay and closes it again; `D` flips `data-theme` light to dark and back, saves the preference and
toasts the new theme. All four do what the sheet says, measured on a fresh page each time.

### And the orphan rule

After a browser call killed at its time limit, check `ps` for chrome and node before trusting the next measurement, and
kill by exact pid: `pkill -f chrome` matches the command line of the shell running it and takes the lane's own shell with
it. Zombies (`<defunct>`) are harmless; a live chrome pinning a core is not.

## Round 9166: the artifact loses the comments, the repository keeps them

The 9165 map said 672 KB of the 3.0 MB payload is comments and indentation that no browser uses and no feature depends
on. This round stops shipping it: `scripts/strip-script.mjs` strips the shipped copy inside the existing build
(`scripts/package-static.mjs`), and the repository keeps every comment it had.

A parser, not a regular expression. This app's own source contains the words a regex would be matched against: a `//`
inside a string, a `/*` inside a regex, an indentation inside a template literal that a person sees on screen. The strip
parses each file with acorn (a devDependency), deletes exactly the comment ranges the parser reports, removes leading
indentation only outside strings and templates, and throws rather than shipping a file it could not parse. CSS comments
go through a quote-aware scanner; an unterminated one throws. Inline script and style blocks in index.html are stripped
in place, so the page keeps its line numbers and needs no map; a standalone script loses its comment newlines and ships
a source map beside it, so a stack trace from a user's browser still lands on the line a person would open here.

Measured, brotli q2, on main at dd8e44c8:

| | before | after | |
| --- | --- | --- | --- |
| index.html | 288,953 | 186,422 | -35.5% |
| app-1 | 2,447,918 | 1,965,411 | -19.7% |
| app-2 | 18,934 | 11,128 | -41.2% |
| app-3 | 127,319 | 76,009 | -40.3% |
| app-4 | 110,811 | 94,686 | -14.6% |
| app-5 | 21,941 | 10,164 | -53.7% |
| **payload** | **3,015,876** | **2,343,940** | **-22.3%** |

And the number that matters, on the same harness and a box whose load average was 1.1-1.3 before and after each run:
4G 200 KB/s first paint 628 -> 396 ms, usable 14.73 -> 11.81 s; 3G 50 KB/s first paint 1,816 -> 1,000 ms, usable
55.52 -> 43.74 s. About a fifth of the wait, gone, and nothing a person can see has changed.

Note the correction to 9165: comments (807 KB) and indentation (55 KB) measured separately sum to 862 KB, but measured
together on the built artifact they are 672 KB. Two removals measured against the same original double-count the context
they share, and the honest number is the combined one.

Verification, on the built artifact rather than the tree:

- `tests/round9166-the-strip-keeps-every-token.test.cjs`: 14 checks, the cases a regex gets wrong - comment markers in
  strings, regexes and template literals, indentation inside a template, division versus regex, a comment at EOF with no
  newline, Hindi and Gujarati strings, a hashbang - each proved by running the original and the stripped source in a VM
  and comparing the result, plus an unparseable file throwing, a two-line comment shifting the source map, and CSS
  strings keeping their markers.
- `tests/round9166-the-stripped-build-boots.browser.cjs`: builds the artifact, serves it, and drives what a person
  would notice - boots, a local file plays, the library and the frame-stats panel open, a language switch repaints a
  label ("📊 Stats" -> "📊 आंकड़े"), the share card renders with 19 controls.
- The boot guard and the offline shell guard both pass against a tree whose page and app files are stripped.
- 1,835 unit tests run against the stripped tree: 1,703 pass, and the 132 that fail all read the page's source by
  comment markers (`page-source.cjs`, `// ... START`), which the strip removes by design. All 132 pass in the repository,
  where the markers are, because they test the source and not the artifact.
- `scripts/ci-static.test.cjs` learned the new contract: the shipped page and scripts are no longer byte-for-byte copies,
  so it now asserts every allowlisted file is present, every non-code asset is byte-identical, every shipped script
  parses, each carries a v3 source map naming the original, and the shipped copies carry fewer than a tenth of the
  source's round comments.

Two things to know before touching this. The strip needs acorn, so it is a devDependency and the build fails loudly if
`npm install` has not run - it does not fall back to a regex. And adding acorn with `npm install --no-save` pruned the
box's playwright, because neither was in package.json; both are devDependencies now, which is why `npm install` keeps
them both.

### The site is not wired to the strip yet, and how to tell

The strip is in the build (`npm run build:package` -> `dist/video-player`), and Cloudflare Pages serves the repository
root instead. Measured at 19:24 on 2026-12-15, after the strip had landed: the live `index.html` is 1,004,366 bytes with
512 round comments, and the live `app-1.d99ccf3a51.js` is 11,090,408 bytes with 2,610 - both exactly the repository
files, both unstripped. So the 22% is in the npm tarball and the site still ships 3.0 MB until the Pages project is
pointed at the artifact.

`scripts/check-live-strip.mjs` answers the question in one command: `node scripts/check-live-strip.mjs` fetches the live
page and every app script it names, counts the round comments a stripped copy cannot carry, and exits 1 with
"NOT STRIPPED - the site is serving the repository files" until the deploy is wired. Bytes it prints are decoded; the
wire carries about a fifth of that with brotli on.

What has to change is in the Cloudflare dashboard, not in this repository: build command `npm run build:package`, build
output directory `dist/video-player`. The repository has no wrangler.toml and no deploy workflow, so there is nothing
here to edit - and adding a `pages_build_output_dir` to wrangler.toml while the dashboard's build command may be empty
would risk deploying an empty directory, which is why it was not done blind.

### One reading of the test sweep that is not a regression

Of 1,835 unit tests run against a stripped tree, 1,703 pass and 132 fail. Every one of the 132 reads the page's source by
comment markers (`page-source.cjs`, `// ... START`) and every one passes in the repository, where the markers are. They
test the source, not the artifact: the browser suite guards the shipped bytes. Read the two numbers that way, or the
sweep looks like a regression it is not.

### The artifact now carries every file it advertises

Switching the deploy to `dist/` would have 404'd the shared-link preview image: index.html's `og:image` points at
`/assets/4-screenshot-desktop.png` and the allowlist had never carried `assets/`. The page would still have booted and
played, so no boot test would have said anything - the same shape as a fixture that cannot fail, one layer out.

`assets/4-screenshot-desktop.png` is a required file now, copied into its own directory, and it stays out of a visitor's
path because only a crawler reads a meta tag (there is no preload for it). `tests/round9170-the-artifact-carries-every-
reference.test.cjs` makes the class impossible: it reads the references out of the shipped files - attributes and
`url()` in index.html, every path in the manifest, the worker's own SHELL list, and asset-shaped literals in the app
scripts - and fails naming any reference with no file behind it. Proved both ways: with the image in the allowlist it
passes over 12 paths; with the image removed it fails with
`/assets/4-screenshot-desktop.png (attribute in index.html)`.

### Any lane landing an app-file change needs `npm install` in its worktree

The build strips comments with acorn, so `npm install` is now part of a landing rather than an optional setup step: the
static check runs the build, the build needs acorn, and `--with-load` needs playwright. A worktree with no
`node_modules` fails with a sentence that says so - the module, that it is a devDependency, and the command - and the
build checks for the parser before it removes or writes anything, so a missing parser costs a message rather than a
half-written `dist`. The gate prints the same sentence when it sees that failure.

## Round 9173 - the other two languages leave the critical path

The strip took comments and indentation out. The largest remaining block was never code: 11,852 of the app's 11,855
translation rows are a literal key and a two-string array, Hindi then Gujarati. They are needed by a visitor who reads
Hindi or Gujarati, and dead weight for the one who reads English, which is what the app paints first.

`scripts/split-languages.mjs` reads each app file with acorn, finds every `Object.assign(TR_MSG, {...})` and
`window.vpTrAdd({...})` block, and moves each two-string array out to a pack, leaving `null` in its place. Rows it will
not touch are returned and printed rather than guessed at: three of them are `[memberCall("ਘ","घ"), "literal"]`, where
the Hindi side is not a string literal but a call that resolves one. Eleven thousand seven hundred and eighty-three
rows moved, three stayed, and the build prints both counts.

The packs are `lang-hi.<sha1>.js` and `lang-gu.<sha1>.js`, named in the page as `<meta name="vp-lang-hi">` and
`-gu`. Meta tags rather than a manifest, for the reason round 9156 already learned: the app reads its own script names
out of the document instead of guessing them, and a manifest is a second request on the exact path this round exists to
shorten.

What that costs and saves, measured on the built artifact (brotli q2, the level the deploy serves):

- first visit, stripped but before this round: 2,343,964 B
- first visit now, English only: 1,629,389 B (-714,575, -30.5%)
- one switch to Hindi: 504,171 B, once, then cached
- one switch to Gujarati: 506,072 B, once, then cached

Offline is unchanged in shape and proved in both directions. The worker knows the pack names from the page, but install
does not download them: a visitor who never switches should not pay a megabyte for two languages they will not read.
The first fetch is written through to the cache, which is what makes a language used once work with the network down.
`tests/round9173-the-other-languages-arrive-when-asked.browser.cjs` drives the built artifact and proves four things:
a first visit asks for no pack at all; one switch asks once and repaints in Devanagari; with the network down the page
boots in a saved Hindi preference and switches Hindi -> Gujarati -> Hindi with zero requests; and a pack that does not
arrive says so in a toast, leaves the page in English and leaves the saved preference alone.

Two things the round's own guards caught, which is why they are worth having:

- `round373-trcoverage` refuses a literal `T()` key with no Hindi and no Gujarati row. The new failure message needed
  both rows, so it has them, and they ride in the packs like every other row.
- `ci-static` compared every shipped file byte for byte against a source file in the repo. The packs have no source in
  the repo - they are generated - so the check now says so and requires them to parse instead.

The document still carries the English strings, so the saving is bounded by what is left: the inline script was 96.2% of
13 MB, the strip took it to 2.34 MB, and the language split takes the first visit to 1.63 MB. A further split would have
to move the English rows too, and English is what every visitor reads.

## Round 9174 - a source page still switches language

Round 9173 shipped a loader that refused to switch when the page named no pack: `if (!src) return cb(false)`. Every
source page names none, because the split runs in the build. So on the repo's own `index.html` - the page every static
test and every lane's probe runs against - the language button did nothing at all. Measured before the fix, booting the
repo files over localhost: after a click `documentElement.lang` still `en`, `aria-busy` still `false`, zero `lang-*`
requests, and the toast overwritten by the older "Language: English" one. Worker 3 caught it on main and reported it as a
regression between `ac5b89f` and `cb953f85`; it was inside `cb953f85` all right, but it was mine and not round 8723's.

The built page was never broken, which is why my round's test passed on merged main: that test builds `dist/` and drives
it. The trap is the one this lane keeps meeting from a new side - a test that builds its own artifact proves the shipped
page, and the shipped page is only one of the two pages this repo runs.

The fix keeps both behaviours honest. The build now writes `<meta name="vp-lang-split" content="1">`, and the loader
reads it:

    if (!src) return cb(!document.querySelector('meta[name="vp-lang-split"]'));

A page that was never split has every row inline, so there is nothing to fetch and the switch continues into the normal
repaint. A split page that names no pack is still an error and still says so, rather than quietly showing English.

`tests/round9174-a-source-page-still-switches.browser.cjs` proves both sides and was shown red first: with the fix
reverted the source-page half times out waiting for `documentElement.lang` to become `hi`; with it in, the source page
goes en -> hi -> gu with zero `lang-*` requests, and the built page - which must carry the marker - fetches exactly one
pack and repaints.

Swept for the same shape, as asked, and nothing else assumes the built artifact: the app reads two meta tags at runtime
(`theme-color` and the pack names, the second now guarded), nothing reads `BUILD-INFO.json` or `dist/` at runtime, and
the worker's shell list comes from the document in both cases - on a source page it finds no pack names and treats
`lang-*.js` as an ordinary script. The og:image the page advertises is in the repo as well as the artifact, so the
source page is complete.

What this does not settle, and should be said plainly: on a source page the pack path cannot be exercised at all, because
there are no packs. The source page is inline-only by construction, and this round makes that a stated property with a
test rather than an accident.

## Map: every place the app repaints on a language change

One function repaints the page when the language changes: `applyLang(deferred439)` in app-1 (line 23236 at 9174). It
sets `documentElement.lang` and the header button's text, aria-label and aria-busy, then builds a single job list from
five sources, in this order:

1. `I18N` (app-1:21966) - a selector and three strings, written with `textContent`;
2. `I18N_PH` (22504) - a selector and three strings, written as `placeholder`;
3. `I18N_HTML` (23095) - a selector and three strings, written with `innerHTML`;
4. `I18N_ARIA` (22521) - a selector and four strings, written as `aria-label`;
5. every function in `window.__relang`, in registration order, each wrapped in its own try/catch.

The five sources are run either synchronously (`deferred439 !== true`: startup, and the import path) or, for an
interactive switch, in groups of at most 400 jobs and 200 ms with a `setTimeout(step439, 0)` between groups, because
each yield costs a full re-layout on a page this size. When the list is done it sets `aria-busy` to false and dispatches
`vp-lang-done441`; a newer switch bumps `langPass439` and the older pass stops at its next check.

`window.__relang` is a plain array of paint functions, 872 of them at 9174: app-1 736, index.html 57, app-3 67, app-2 7,
app-5 3, app-4 2. By area, the ones a reader would notice:

- queue: `updateQueueTime`, the length and A-Z sort paints, copy list, clear watched, reverse/mix/dedupe, "+ Play next";
- Watch later: the picker and its auto/unwatched renders, the length/A-Z/oldest sorts, wake all, snooze all, surprise;
- favourites: the rated/unwatched renders, the four sorts, clear rated, clear with confirm, queue unwatched/top rated;
- history: unwatched, shorts, finished, surprise;
- playlists: `plTotalRender` and the per-playlist totals;
- the player card: the steps list, speed, fit mode, quick paint, the YouTube button, the embed-error card, the ended card;
- library: `renderListTools`, stop-after, the compare cards, the share card;
- stats, VMem note, tips, intro and outro cards, the practice card;
- lyrics and captions (index.html): the lyric line labels, the summary, the rotation suggestions, the cue scan;
- downloader, the offline cards, the media cards, help search and the section links, the theme.

Callers of `applyLang`: the header button's click handler and `__vpSetLangOnce`, both through `__vpNeedLang`; startup;
the backup-import path when the imported preferences change the language; and `window.__vpApplyLang` for scripts outside
the closure.

What this means for the language packs: nothing in that list needs to know a pack exists. The merge into `TR_MSG` happens
inside `__vpNeedLang` before it calls back, and the callback is what calls `applyLang`, so every one of the 872
registrations and all four I18N tables read the merged rows when they run. `T()` looks a row up at call time, which is
why a row the pack has not delivered yet reads as English rather than as nothing.
## The wall clock on the split build, and the check that catches this class

Measured on the built artifact the deploy serves (brotli q2, the level Cloudflare sends), through the same harness as
the earlier numbers: one shared byte pipe, seven runs per case, load average recorded beside each run.

| case | first paint | usable | runs |
| --- | --- | --- | --- |
| 4G, 200 KB/s | 396 ms | 8.13 s | 424/380/400/396/396/384/368 ms; 8.129/8.145/8.132/8.065/8.124/8.160/8.176 s |
| 3G, 50 KB/s | 1.01 s | 29.26 s | 1016/1004/1044/1020/1000/984/1012 ms; 29.274/29.238/29.234/29.213/29.281/29.287/29.261 s |

Load average ran 0.32 to 1.47 across the 4G set and 1.06 to 1.29 across the 3G set, on a box with nothing else of ours
running. Against the pre-strip baseline (4G 0.65 s / 14.30 s, 3G 1.77 s / 52.28 s) the first visit is 43% faster to usable
at 4G and 44% faster at 3G; against the stripped-but-unsplit build (4G 0.40 s / 11.81 s, 3G 1.00 s / 43.74 s) this round
takes another 3.7 s and 14.5 s off. At 4G the page is now download-bound: 1.61 MB at 200 KB/s is 8.05 s of pipe, and
usable lands at 8.13 s, so almost all that is left is the bytes.

One language pack is 510,445 B (Hindi) or 510,986 B (Gujarati) on the wire, fetched once when the language is chosen and
then served by the worker from cache: about 2.6 s at 4G and 10.2 s at 3G the first time, nothing after. The shelf estimate
said 216 KB per pack; it was low because it priced two-thirds of the rows as if the split moved less than it does. The
first-visit win is unchanged by that correction, and splitting a pack by section is the obvious next lever if the switch
cost ever matters - priced, not built.

The check that catches this class, from worker 3, worth repeating because it is three numbers and takes one click: read
`documentElement.lang`, one string the interface translates (its probe used the library search placeholder), and the
header button's own label, before and after clicking the button. On the broken page all three failed at once; on the
fixed page all three move. A regression in either the loader or the repaint shows up in those three readings.

## What the lane's search, chips and toasts actually do (probed, 9177)

A probe on the source page with a seeded library (`vp-library.v1` takes `{hist, favs, queue, later}`; an item needs an
11-character `id` matching `/^[a-zA-Z0-9_-]{11}$/` and a `title`, and anything else is filtered out at load - a seed with
`name` and a 12-character id loads as an empty library and every reading after it is meaningless).

Working, measured:

- searching "beta" in three queue rows says "Showing 1 of 3 matching rows. · Queue 1" and filters the list;
- a note on a row, with Include notes off, gives "Nothing matches. Include notes is off, so your notes were not searched.";
  clicking the chip (aria-pressed false -> true, "Include notes: off" -> "on") makes the same query match, the row shows
  its note preview, and the line returns to "Showing 1 of 3";
- a query that matches nothing says "Nothing matches. Try another word.", and on an empty device the same box says
  "Nothing saved yet to search. Play or save a video first." rather than pretending nothing matched;
- toasts are first in, first out with no drops: two calls 200 ms apart read "first message" then "second message" then the
  queued tip of the day, one node at a time.

One gap found, and it is a feature-sized round rather than a fix: **nothing in the library list highlights the matched
word**. The line says "Showing 1 of 3 matching rows" but the row shows its title unchanged, so a search that matched a
note rather than a title gives no clue which word matched. There is no highlight helper in the app at all (the only
`<mark>`-shaped thing is the player's cue highlighting). Doing it properly means the four list renderers (queue, Watch
later, favourites, history) and the note preview, with the query escaped into markup rather than pasted as HTML, and a
test that searches a word that appears only in a note and reads the markup. That is the next round in this lane, not a
five-minute change.

## Correction: the match highlighting exists, and my probe was the reason I said it did not

The section above ("What the lane's search, chips and toasts actually do") says nothing in the library list highlights
the matched word and that there is no highlight helper in the app. That is wrong, and the error is in the instrument, not
in the app.

The app marks the matched run with a span, `<span class="lshl5558">`, painted by `libHlPaint5558` (round 5558) which
builds the marked run with `createTextNode` and `textContent` only - no HTML string is ever built from the query. A note
that is the reason a row matched gets its own line, `.lib-notehit5559` ("Note: ..."), with the matched run marked inside
it, and the line is only added for the words the title does not already hold (round 5617); tags, channels and playlists
have the same shape (`.lib-taghit5560`, `.lib-plhit5562`, the channel line). So the parent's requirement - a title match
marks in the title, a note-only match marks in the note line and not the title - is what the app already does.

My probe looked for `<mark>` and `<b>` and found neither, and I read that as "no highlighting anywhere" without checking
what element the app uses. Measured properly, with a seeded queue (Alpha clip / Beta song / Gamma film, a note "zebra
crossing" on Alpha):

- searching "beta": one visible row, `Beta song`, with a marked run `["Beta"]` in its title;
- searching "zebra" with Include notes off: no visible row; with the chip on: `Alpha clip` visible, note line
  "Note: zebra crossing" present, marked run `["zebra"]` inside that line;
- searching "Alpha": the title run is marked and no note line appears, because the title already explains the row;
- a query of `<img src=x onerror=alert(1)>`: no row, no element created inside any row, no script run.

The lesson is the one this lane keeps relearning from a new side: a probe that looks for one spelling of a feature and
finds nothing has not shown the feature is absent. Before recording a gap, read what the app actually emits - here, the
class name in the renderer - rather than what the word for it suggests.
## Round 9179 - a guard for the search's marking, and the rule the last two mistakes earned

The marking exists (rounds 5558/5559); what did not exist was anything that would notice if it stopped being safe. So
`tests/round9179-the-search-marks-the-word-that-matched.browser.cjs` seeds a library and drives the real search box:

- a title match marks the run inside the title and adds no note line;
- a note-only match (Include notes on) adds the "Note: ..." line, marks the run inside that line, and leaves the title
  unmarked - the mark has to be in the field that matched, not everywhere;
- a query of `<img` and then `onerror` is marked as the literal text it is, creates no image or script inside the title
  or the note line, and runs nothing (`window.__ran` stays undefined).

It was shown red against a swapped painter rather than only green against the real one: replacing `sp.textContent =
text.slice(...)` with `sp.innerHTML = text.slice(...)` in `libHlPaint5558` turns the markup query into an element and the
test fails on "the query is marked as the literal text it is". A guard that only checked the happy path would have
survived that swap, which is the whole point of the exercise.

The rule, written down because the same lesson has now cost two probes in one evening:

**Before reporting a feature absent, read what the renderer actually emits and search for that.** "I looked for one
spelling of it and found nothing" is no evidence at all. The two mistakes: a probe that looked for `<mark>` and `<b>`
while the app paints `<span class="lshl5558">`, and a seed that used `name` and a 12-character id where the loader wants
`title` and an 11-character id - both reported a feature missing when the measurement, not the app, was broken.

## Round 9180 - the offline shell already carries the language packs

Asked whether a person who is offline with Hindi stored can ever get the pack, since the packs are not in the shell's
saved list but are fetched by name at runtime. The answer is yes, and it was already true: `sw.js` has treated
`lang-<lang>.<hash>.js` like an app script since round 9173 - a cache-first branch that saves what it fetches
(`if (hit) return hit; ... cache.put(...)`) - so a pack used once is served with the network down.
`tests/round9180-the-offline-shell-serves-the-language-pack.browser.cjs` proves it on the built artifact: install, one
switch online (the pack lands in the cache), then the network goes down, the page reloads, and the same switch comes back
with 11,767 rows in memory and "Daily average" reading "दैनिक औसत", every pack byte at `transferSize: 0`.

What that leaves, stated so it is not confused with this: the app never asks for a pack at boot, so a stored Hindi still
paints English rows on the built artifact until the language is cycled. That is the app's boot path (worker 6), not the
shell - and once it asks, the shell will serve the pack offline, because the request is cache-first with a write-through.

Two harness traps worth keeping, both of which look like an app defect and are not:

- the worker's install refuses a shell entry whose content type is not the page, a manifest or an image, so a test server
  that answers `.png` as `application/octet-stream` makes the install fail silently - the worker registers, reports
  `installing`, and is gone. Serve the real type per file or the whole test is measuring the harness;
- a page-initiated request for the pack is still a request event even when the worker answers it from the cache, so "no
  request" is the wrong assertion for offline. The right one is where the bytes came from: a resource entry with
  `transferSize: 0` is the cache.

## Pinned rows and the sorts, measured (9181)

A seeded favourites list of three rows (Zeta clip 300 s, Alpha song 100 s, Mike film 200 s, Zeta pinned) driven through
the card's own chips, all clean:

- the pin floats the row to the top under every sort, not just the default: A to Z gives Zeta, Alpha, Mike; A to Z again
  gives Zeta, Mike, Alpha; length gives Zeta, Alpha, Mike;
- each chip's label matches what it did - "Sort: A to Z", then "Sort: Z to A", and "Sort: shortest first" beside a
  length order of 100 s then 200 s;
- the chosen sort survives a reload with its label ("Sort: shortest first" and the same order after the reload);
- the pin itself survives a reload and stays first, once the harness stops re-seeding.

That last clause is the finding of the round and it is about the harness: my first run reported the pin lost on reload,
and the cause was the seed. An `addInitScript` seed runs on every navigation, so the reload that the test is about
re-seeded the library and wiped the pin the app had kept - the third time tonight a seed has measured itself instead of
the app. The guard is one line: write the seed only when a sessionStorage flag is absent, and let the reload see what the
app left behind.

So: no defect in the pin or the sorts, and nothing changed in the app.

## Round 9182 - a copy says what it wrote, and the limit of the guard

The queue's Copy list chip, measured with the clipboard API refused on purpose (no permission, so
`navigator.clipboard.writeText` throws) and the clipboard read back from a SECOND browser context that does have read
permission: the toast says "Queue copied as a list" and the clipboard really holds both rows, numbered, each with its
link. The app's own fallback (`document.execCommand("copy")` inside `vpCopySafe`, with a 1500 ms timer in case the API
promise never settles) is what does the work when the API is refused, and it earns the message rather than assuming it.

The test writes a unique marker to the clipboard before the click and asserts it is gone afterwards. Without that the
guard passes for a copy that never happened: the first version of this test was green against a mutated helper, because
the clipboard still held the previous run's identical rows.

Shown red, and the honest limit: disabling every clipboard write in the app (all 18 `document.execCommand("copy")` calls
replaced by `false`) makes the test fail, because the app stops saying "copied" at all - the wait for that message times
out, which is the app behaving correctly. A helper that says "copied" while writing nothing on THIS path has not been
demonstrated: the queue's chip reaches the clipboard through one of the app's other copy helpers, not through
`vpCopySafe`, so mutating `vpCopySafe`'s fallback left the test green. The marker assertion is the part that would catch
it; the mutation that proves it has not been found.

## The copy guard, proved against the mutation that matters, and the seed rule as a rule

Round 9182's test was green and its red was the wrong red: disabling every clipboard write made the app stop saying
"copied" at all, so the test failed on the message, not on the lie. The mutation that proves it is one level down - the
queue chip has its own copy handler (its own `text` build, its own `done`, its own fallback), not `vpCopySafe`, so
`ta.remove(); done(true)` in place of its `document.execCommand("copy")` call and result makes it report success while
writing nothing, and the test then fails exactly where it should: "the copy replaced the marker, so the bytes are this
click's: PRE-...-marker". Lesson worth keeping beside the others: find the code path the control actually takes before
choosing the mutation, or the green tells you nothing about the defect you are guarding.

**Seed rule, for the whole repo.** A seed that runs on navigation measures itself. An `addInitScript` seed re-runs on
every navigation, so the reload a test is about re-seeds the state the app had just changed - measured three times in one
night (a library re-seeded over a saved pin, a seed that re-created the data an import was meant to restore, a seed whose
rows made an empty state look full). Every test seeds once behind a `sessionStorage` flag, and after any reload it
asserts the state it set up is the state it is reading - otherwise a probe is reporting on its own fixture.

## The Search palette, reached and measured (9184)

How to reach it, since it is built at runtime and not in the markup: Ctrl+K opens it (the `#palBtn` chip does too), the
input is `#vpPalIn` ("Type to filter. Enter opens, E..."), the list is `#vpPalList` and its rows are `#vpPalItem0..N`.
The pin star is a `<span>` inside the row, not a button - `row.querySelectorAll('button')` finds none, which cost a probe -
and the pins are stored in `vp-pal-pins.v1` as keys like `act:themeBtn`, capped at 8.

Measured on a mounted page (`?v=dQw4w9WgXcQ`, which needs no playback):

- typing "download" ranks "Downloader" first, then "Download saved device copy", "Downloads finished alert",
  "Downloader (non-YouTube sites)", "Save the download queue as text", "Copy the download queue", "Clear finished
  downloads", "Copy recent downloads", "Recent downloads as a text file" - the exact card first, then the actions on it;
- pinning "Change theme" writes `["act:themeBtn"]`, and the empty-query list then opens with a "Pinned 1" group holding
  "Change theme" above Sections, Actions, Player, Features and Cards;
- clicking that pinned row acts: the root theme went light -> dark and the palette closed behind it. A pinned row
  resolves and does what it says.

No defect in the finder's ranking, its pinned group or the pinned row's action.

## The keyboard shortcuts, first sweep (9185), and three instruments that lied

Driven on a mounted page (`?v=<11-char id>`, no playback), focus on the body unless said otherwise:

- `d` toggles the theme and toggles it back - correct both ways, and the root's `data-theme` is the reading;
- `?` opens the shortcut sheet (`#scHelpOverlay`, focus lands on `sc-help-card`) and a second `?` closes it;
- with the caret in `#libSearch`, letters typed there stay there: "mfjl" landed in the box and the video did not
  mute, go fullscreen or seek, even though the player's own handler has `j`/`l`/`m`/`f` branches - an earlier guard
  stops them;
- with the caret in `#libSearch`, the arrow keys do not scroll the page.

Three instruments of mine lied before those readings, and each looked like a defect:

1. `?` looked dead because I looked for a `role="dialog"` or a `#scBox` inside an open `<details>`. The sheet is
   `#scHelpOverlay`, a plain div. The test that works compares the visible top-level layers before and after.
2. The arrow keys looked like they scrolled the page 22,000 px. They did not: the page has `scroll-behavior: smooth`, and
   my own `window.scrollTo(0, 20000)` a moment earlier was still animating, so every reading in the loop was the tail of
   my scroll, not the key. Instrumenting `scrollTo`, `scrollBy` and `scrollIntoView` recorded no calls at all, which is
   what finally said the key was innocent.
3. `row.querySelectorAll('button')` finds no pin in the palette rows because the star is a span (round 9184).

Still to drive, and each needs a surface rather than a keypress: Space and `k` (play/pause needs a playing video),
Ctrl+V (paste a link), Ctrl+Z / Ctrl+Shift+Z (the frame editor), Alt+Z (undo), Esc (close what is open), Insert
(overwrite), Home/End and Page Up/Down inside a list.

## The keyboard shortcuts, second sweep (9186): a local file is a surface

A local file plays in this box, so the player's keys are reachable without YouTube: `#lpFile` takes a clip through
`setInputFiles` and the app opens its own player. With a 20 s clip open, every key the help panel documents for the
player did what it says:

| key | state before -> after |
| --- | --- |
| Space | paused at 0 -> playing, paused again on the second press |
| k | playing -> paused |
| m | muted false -> true |
| ArrowRight / ArrowLeft | 1.8 s -> 12.2 s -> 2.6 s (the 10 s seek step) |
| l / j | 2.6 s -> 13 s -> 3.5 s |
| > / < | speed 1 -> 1.25 -> 1 |
| End / Home | 4.8 s -> 19.5 s (duration - 0.5) -> 0.5 s |
| 5 | 0.5 s -> 10.4 s (half of 20 s) |

And without a file open: `?` toggles the shortcut sheet, Esc closes it, and Alt+Z undoes the last removal - the row the
Remove chip took out came back, which is what the toast's "Undo (Alt+Z)" advertises.

**The instrument set, as asked.** Three of these cost me a wrong reading before they were right, and two are new:

1. a sheet that is a plain div, not a dialog: `#scHelpOverlay` has no `role="dialog"` and no `<details>`, so searching
   for those says "the shortcut does nothing";
2. smooth scrolling making my own earlier `scrollTo` look like a key press: the page has `scroll-behavior: smooth`, so
   readings taken 250-400 ms after a key were the tail of a scroll I had started myself. Instrumenting `scrollTo`,
   `scrollBy` and `scrollIntoView` recorded no calls at all, which is what cleared the key;
3. `offsetParent === null` on a `position: fixed` overlay: the sheet was open and my visibility check said closed - the
   focus told the truth (`sc-help-card` when open, body when closed). Worker 4 hit the same filter on fixed controls
   tonight, so this one now has two lanes' worth of evidence.
## Round 9187 - offsetParent, the filter that cannot see a fixed overlay

Asked whether the repo's own tests rely on `offsetParent`, since two lanes hit it in one night. They do: 91 uses across
`tests/`. Checked the ones that mean "is it on screen": the note (`#vpToast`) and the shortcut sheet (`#scHelpOverlay`)
are both `position: fixed`, both report `offsetParent === null` while plainly on screen (174x66 and 900x900 boxes,
`checkVisibility()` true for both), and the two guards that assert `visible === true` from `offsetParent` - round 3449 and
round 3520 - happen to check controls in normal flow, so nothing is broken today. The hazard is real and unguarded: any
future guard on a fixed overlay would read "not on screen" and pass for the wrong reason.

`tests/round9187-fixed-overlays-are-visible-to-the-right-check.browser.cjs` is the definition next to the trap: both
overlays are on screen by box plus `checkVisibility()` while `offsetParent` is null for both, and the same reading says
the sheet is gone once it closes (whether it is hidden or removed). A guard written with `offsetParent` cannot pass it.

The reading to use, in one line:
`(r.width > 0 && r.height > 0) && (el.checkVisibility ? el.checkVisibility() : true)`.

## The frame editor's undo: where its surface is, and where it is not (9188)

The documented Ctrl+Z / Ctrl+Shift+Z belong to the frame editor, and its handler is easy to read: a keydown on the editor
card that ignores INPUT/TEXTAREA/SELECT and contenteditable, maps `z` to `undo` (or `redo` with Shift) and `y` to redo,
and clicks `#exUndo830` / `#exRedo831` when they are enabled. So the shortcut is implemented correctly; the work is
reaching the card.

What a capture does and does not open: `#lpShotBtn` is the "Save this frame" button, and one click on it with a local clip
open captures a frame and makes `#frameBox` visible - but the editor card is not that. Its `ex*` controls do not exist in
the document until the card is open, and the `ex*` ids that do exist after a capture (exStart549, exEnd549,
exTimestamp839...) are the excerpt/timestamp fields, not the frame editor. Clicking the four unlabelled buttons inside
`#frameBox` opened none of it.

So the next attempt starts from the saved-frame gallery rather than from the capture button: open a saved frame for
editing, confirm `#exUndo830` and `#exRedo831` exist, change something, then drive Ctrl+Z and Ctrl+Shift+Z and read the
picture back. That is the state this box has not produced yet, and the reading is unmeasured rather than clean.

## Round 9189 - the excerpt editor's surface, reached

The documented "Ctrl + Z / Ctrl + Shift + Z ... in the frame editor and the audio excerpt editor" lives on the excerpt
editor's card, and that card is reached by clicking the **Audio excerpt exporter** summary. Once open, `#exUndo830`
("Undo excerpt range edit") and `#exRedo831` exist and are on screen, the range fields read `#exStart549` 0 and
`#exEnd549` 5, and the undo button is disabled until the editor's own history records a change. The handler is a
document-level keydown that ignores INPUT/TEXTAREA/SELECT and contenteditable, maps `z` to undo (redo with Shift) and `y`
to redo, and clicks the button only when it is enabled - so with the caret inside a field Ctrl+Z belongs to the field,
which is the behaviour measured here.

Not driven yet, and said plainly rather than faked: the positive half. The history records through
`history830.record(start, end, duration)`, and a synthetic input+change on `#exEnd549` does not call it, so the undo stays
disabled and Ctrl+Z has nothing to undo. The next attempt should find the action that calls `record` (most likely the
player's own range selection or an apply control) and drive that, then read the range back after Ctrl+Z and
Ctrl+Shift+Z. A visible card with a disabled undo button is exactly the "unmeasured surface that reads clean" trap this
lane has hit before, so the test asserts the button exists and is on screen and leaves the undo itself out until it can be
driven.

## 9190. The excerpt editor's Ctrl+Z works; its Ctrl+Shift+Z did not, because the undo moved the focus out of the card

Measured state: the workbench `<details id="audioExcerpt549">` open, a 20 s local clip loaded, the range at 0-5 s, then an
`input` event on `#exEnd549` to move it to 0-8 s. `#exUndo830` enabled, `#exRedo831` disabled.

What the keys do, key by key, with the focus where the card's own hint puts it:

- `Ctrl+Z` with the caret in `#exEnd549`: nothing. Correct - the card's handler refuses `INPUT` targets, so the field
  keeps its own undo.
- `Ctrl+Z` with the focus inside the card: undoes 0-8 s back to 0-5 s, `#exRedo831` enables. The handler is
  `box.addEventListener('keydown', ...)` on the workbench `<details>`, guarded by `!box.open`, so it only fires while the
  card is open and only for a key pressed inside it. Both are right.
- `Ctrl+Shift+Z` straight after: **did nothing.** The undo handler ends with `paint()`, which disables `#exUndo830`
  (nothing left to undo) - and a disabled button cannot hold focus, so the browser dropped it to `BODY`. The listener is
  on the card, so the next key never reached it. The hint tells the reader to press Ctrl+Z and then Ctrl+Shift+Z; the
  second press was dead unless they clicked back into the card first.

Fixed in the same round, one line each: the undo click handler focuses `#exRedo831` when it is enabled, the redo handler
focuses `#exUndo830`. The keyboard chain now runs undo -> redo -> undo without touching the mouse, and a mouse click on
either button leaves the focus inside the card for the same reason. Test:
`tests/round9190-the-excerpt-editor-undoes-on-ctrl-z.browser.cjs` - red on the old bundle at the redo assertion (read
0-5 s, expected 0-8 s), green after.

Not measured, and said as such: `Ctrl+Y` for redo (the same handler maps it, the same focus rule now applies, but the
test drives Ctrl+Shift+Z only); the frame editor's own Ctrl+Z, which this round did not touch.

## 9191. Both spellings of redo, driven on the same fix

The help panel says "Ctrl + Z / Ctrl + Shift + Z: undo / redo ... (Ctrl + Y also redoes there)". Round 9190 fixed the focus
hand-off that made the redo dead after an undo; this round drives the second spelling on the same surface rather than
assuming the one line covers it.

State: the excerpt card open on a 20 s clip, the range edited 0-5 -> 0-8 s, then the chain run from the keyboard alone -
`Ctrl+Z` (0-5), `Ctrl+Shift+Z` (0-8), `Ctrl+Z` (0-5), `Ctrl+Y` (0-8). Every step moves the range and every step leaves
the focus inside the card, because the handler focuses the opposite button after each action. No app change this round:
the same focus rule covers `Ctrl+Y`, and the test now asserts it.

Test: `tests/round9190-the-excerpt-editor-undoes-on-ctrl-z.browser.cjs`, extended with the `Ctrl+Y` leg. Green on merged
main. What is still not measured: the frame editor's own Ctrl+Z, which is the next round.

## 9192. The frame editor is reachable, and its own Ctrl+Z works - unlike the excerpt card's, its chain survives the undo

The surface, named so the next reader does not hunt: the frame editor is its own `<details id="frameMarkup490">`, summary
"Frame markup studio", a sibling of `#lpPrecise`. It is NOT "Save this frame" (`#lpShotBtn`), which makes `#frameBox`
visible and is a different thing. `#fmCapture490` ("Capture this frame") is what turns a saved frame into an editable one:
it sets `hasFrame`, copies the current frame into `#fmCanvas490` and unhides the editor.

History is recorded by `commitMarks(...)`, not by typing: placing a label with `#fmCentre490` after typing in `#fmText490`
pushes one step, and a fresh capture has nothing to undo (`#fmUndo490` disabled). Measured on a 20 s local clip:

- `Ctrl+Z` with the caret in `#fmText490`: nothing. Correct - the card's handler refuses `INPUT` targets.
- `Ctrl+Z` with the focus in the card: the label placement is undone, `#fmUndo490` disables, `#fmRedo492` enables.
- `Ctrl+Shift+Z` straight after: redoes it, `#fmRedo492` disables and `#fmUndo490` enables again.

Why this card's chain survives where the excerpt card's did not (round 9190): after its undo the focus sits on
`#fmCanvas490`, not on `BODY`, because the card's `settled()`/`render()` path leaves the focus on the canvas - so the
next key still lands inside the card. That is the measurement; the excerpt card had no such landing place, which is why
it needed the explicit hand-off.

Test: `tests/round9192-the-frame-editor-undoes-on-ctrl-z.browser.cjs`. Pins the fresh-capture state, the field negative,
the undo, and the redo. No app change this round. Not measured: `Ctrl+Y` in this card (the same handler maps it, and
round 9191 proved the excerpt card's spelling; this card's is left unmeasured and said so).

## 9193. Four documented keys driven on a local file, and the frame editor's Ctrl+Y

The panel promises four things this round drove, each in the state it names, on a 150 s local clip:

- `#sc26` Home / End: Home from 40 s -> 0.00 s; End -> 149.00 s of 150.00 s, which is "a second before the end" as
  written.
- `#sc54` Page Up / Page Down: from 30 s, Page Down -> 90.00 s and Page Up -> 30.00 s, a whole minute each way, clamped
  by the player.
- `#sc46` Insert "with a file open: next subtitle size": implemented (round 77 in the source, `k === "Insert"` clicking
  the next `#lpSubSizes .chip`), and it walks the chips 1 -> 2 -> 0 with a subtitle file loaded. Worth naming for the next
  reader: Insert is the subtitle size key, not an overwrite-mode key, and the panel says so.
- The frame editor's `Ctrl+Y`, left unmeasured by round 9192: after a label placement and a `Ctrl+Z`, `Ctrl+Y` redoes it,
  so both redo spellings hold in both editors.

Test: `tests/round9193-the-documented-keys-do-what-they-say.browser.cjs`. Not measured: Insert with no file open (the
"with a file open" half of the promise), and End's exact offset on a file whose duration is not a whole number of seconds.

## 9194. The empty state, End on a fractional duration, and the digit / J / L / bracket jumps

The two gaps round 9193 named, then three more documented keys, each with its premise asserted before the reading:

- Insert with nothing loaded: the size row is on the page anyway (three chips, Medium active), and `Insert` leaves the
  active chip where it was - the "with a file open" half of the promise holds. Home, End, Page Up/Down, J, L, both
  brackets and a digit are inert too, and none of them throws or logs an error (a pageerror/console-error listener over
  the whole sequence).
- End on a fractional duration: a 12.40 s file, End from 2 s -> 11.40 s, which is exactly the second before the end the
  panel promises. The earlier round only had a whole-second file, so this is the case that could have been off by a
  fraction and is not.
- `#sc6` 0-9 = 0%-90%: on a 150 s file, `5` -> 75.00 s and `9` -> 135.00 s, so 9 is 90% and not the end.
- `#sc3` J / L: 40 -> 50 -> 40 s.
- `#sc53` [ / ]: 40 -> 70 -> 40 s.

Test: `tests/round9194-the-documented-jumps-and-the-empty-state.browser.cjs`. Not measured: the loop box's own buttons
(`#sc9` A / B / X and `#sc7616` Next end), which are the next round; and the number keys above 9's range on a file
shorter than ten seconds.

## 9195. The loop box: A / B / X and the Next end button

`#sc9` and `#sc7616` driven on a 150 s local clip. The keys are bound in the file player's own handler (`a` -> `#lpSetA`,
`b` -> `#lpSetB`, `x` -> `#lpLoopClear`), and the button is `#lpNextEnd7616`, refused (`disabled`) until both ends exist,
with `#lpJumpWhy7615` saying why.

Measured: a fresh file refuses Next end; A at 20 s and B at 50 s through the keys arm it; pressed from 35 s while
playing, the button lands on 19.92 s and pauses, then on 49.97 s and pauses - the other end, and paused both times, as
"jumps between the loop's two ends, pausing on each" says; `x` clears the loop, the button goes back to refused, and the
box shows "Set both ends to jump between them." Nothing threw.

Test: `tests/round9195-the-loop-box-buttons-do-what-the-panel-says.browser.cjs`. Not measured: the loop box's other
documented controls (double / halve, the ladder), and whether Next end wraps in a particular order after the second press.

## 9196. Every What's new entry points at something

What's new is the app's second promise surface, and it registers through `window.__vpWnew283(title, selector)`. The test
wraps that setter before the page's own scripts run, records every registration on a cold boot with nothing loaded, and
resolves each selector.

Measured twice: 484 and 504 entries registered (the count varies because entries register from load handlers on timers up
to about 13 s, so the test asserts a floor of 400 rather than a number), of which all but four resolve to an element at
boot. The four are built only in a condition the boot does not reach, and each is named in the test with its condition:

- `#vpBootWarn325` - built by index.html only when the boot self-check fails.
- `#laterFoldBtn324` - built when Watch later holds more than 30 videos; the app's own `__vpWhyMissing9467` says exactly
  that for this selector.
- `#vpSubWhy9416` and `#vpSizeWhy9424` - not elements at all: the jump path calls `__vpSubWhy9416()` / `__vpSizeWhy9424()`
  to toast the reason. Both are functions and run without throwing; the toast's own text is not asserted here, because the
  app's toast element is styled out of the flow and reading it is its own measurement.

So the sweep's answer is a negative: no entry points at an id the app never builds, and the four that do not resolve are
honest about it. The test fails if a future entry adds a fifth unresolved target, which is the failure mode worth
guarding: a row that says "This one shows up only when it can be used." about something that never shows up at all.

Test: `tests/round9196-every-whats-new-entry-points-at-something.browser.cjs`. Not measured: whether each entry's row
actually performs its jump when tapped, and the toast text behind the two function-only ids.

## 9197. Three of the first six What's new rows do nothing at all

A bounded pass over the What's new card's own rows, as asked: open the card, click each row, and read what the jump does.
The probe recorded, per row, the scroll position before and after, whether the target became visible, what took focus, and
the text that arrived in `#vpToast` (the live note element - `#ux-toast` is a dead element that holds a stylesheet comment).

Six rows, on a cold boot with nothing loaded:

| row | target | what the jump did |
| --- | --- | --- |
| Auto-save moments | `#autoMomBtn291` | nothing: scroll 0 -> 0, target still invisible, no note |
| Daily play alarm | `#alarmRow290` | nothing: scroll 0 -> 0, target still invisible, no note |
| Queue QR code | `#qrQueueBtn291` | scrolled to 19300 and said "Load a video first - this one works on the playing video." |
| Skip poorly rated videos | `#rydSkipChk291` | scrolled 18408 -> 12895 and the target became visible |
| Speed up to catch live | `#liveCatchChk291` | scrolled 12895 -> 12637, target already visible |
| Tidy the player row | `#tidyCard290` | nothing: scroll unchanged, target still invisible, no note |

Three of six are silent. That is the "a finder row cannot act" shape: the tap moves nothing, focuses nothing, and says
nothing. The jump code itself (`favCtlJump`) does open ancestor `<details>` and, when a target is not visible, toasts a
reason - so the failure is upstream of that, in what the row's click runs or in whether the toast is suppressed for these
three, and that is the first thing the next round reads rather than assumes.

What this note does not claim: that the three targets are unreachable by other means (they are ordinary controls in cards),
or that every row behaves this way (only the first six were driven).

## 9198. The silent What's new rows are not dead - their explanation waits behind a note that holds the screen

Round 9197 measured three rows that did nothing: `#autoMomBtn291` (Auto-save moments), `#alarmRow290` (Daily play alarm),
`#tidyCard290` (Tidy the player row). This round diagnosed it, and the answer is neither a missing listener nor a failing
jump.

What was checked, in the order the report asked for:

1. The listener is bound. `wnewRow5546` creates each row with `b.addEventListener("click", function () { favCtlJump(w[1]); })`,
   and an independent capturing listener on the row saw the click fire. No page error.
2. The jump runs and picks the right branch. `#autoMomBtn291` sits inside `#controls`, which is hidden on a cold boot, so
   `favCtlJump` takes its `el.closest("#controls")` branch and raises "Load a video first - this one works on the playing
   video." - a named, actionable reason, exactly the shape the round asked for.
3. The note is raised and then not shown. `#vpToast` was already showing the low-end-mode suggestion ("This phone may run
   smoother in Low-end mode (lighter effects). Turn on") with class `show`. The jump's note queued behind it.

Measured timeline, cold boot, clicking the same row at four points: at 4 s and at 10 s the sticky note is still up and the
click changes nothing; by 25 s `#vpToast` reads "Load a video first - this one works on the playing video." - the queued
note did arrive, roughly 10-20 s after the tap. And when the sticky note is dismissed first (its close control), the same
click shows the explanation immediately.

So the defect is ordering, not reachability: a direct answer to a tap waits behind a passive suggestion that holds the
screen until it is dismissed or times out. For the person tapping, the row is silent for as long as that takes, which is
the same experience as a dead row - and the three rows in 9197 were the ones whose reason happened to be a note, while the
three that "worked" moved the page instead.

Not fixed here: the fix belongs in the shared note queue (a note raised by a direct action preempting a passive one), which
is another lane's surface, so this round lands the measurement and the mechanism. The two candidate fixes and their costs
are with the coordinator.

## 9199. A tap answer takes the line at once, and the note it displaces comes back

Fix for 9197/9198. Round 9062 had already built the path - `toast()` checks `window.__vpPickAnswer9062` and, when it is
set, paints the answer at once, sets the showing note aside with its own nodes intact, and puts it back after the answer's
time - but nothing in the app ever raised the flag, so every What's new and finder answer still queued behind whatever was
on the line. Measured before the fix: the answer arrived 10-20 s after the tap while the Low-end offer was showing, and at
once with the offer dismissed.

The fix is one helper and two call sites, all inside `favCtlJump` (the function both the What's new card and the feature
finder jump through): `toastAnswer9062(msg)` sets the flag, raises the note, and restores the previous value, so the flag
cannot leak onto a call site that is not an answer. The two explanation toasts in that function use it; the demo toasts
(`#vpToast`, the dialog, the rest card) are left alone.

Test `tests/round9199-a-tap-answer-takes-the-line.browser.cjs`, three states plus the control the round asked for:
the passive offer is on the line first (premise, asserted), the Auto-save moments answer shows within 2 s of the tap, the
offer comes back afterwards, and a passive note raised while a passive note is showing still waits its turn (raised through
`window.toast`, which the app exposes). Red on unpatched main - a TimeoutError waiting 2 s for the answer - green after.

## 9200. The bundle name was stale, and the live cache made that a real defect

Round 9199 edited app-1 in place, so the file kept the name `app-1.e374357364.js` while its content changed. The live
site answers that exact file with:

    cache-control: public, max-age=31536000, immutable

so any visitor who had already fetched that URL keeps the old bytes for a year and never receives the round-9199 fix - the
URL is the cache key and it did not change. index.html itself is `max-age=0, must-revalidate`, which is what makes the
stale bundle name the only thing standing between a returning visitor and the fix.

Fixed by relinking rather than by renaming by hand: `node scripts/vp-relink.cjs app-1.e374357364.js` renamed the file to
`app-1.476be4ce3b.js` (the hash of its new content), repointed index.html at it, and printed the WHOLEFILE_ lines the gate
needs for the rename and the deletion. The old file is deleted in the same commit, so nothing can still serve it.

Rule for this lane from here: after editing an `app-*.js`, run vp-relink before landing. A stale name is not cosmetic on
this site - it is a fix that does not reach anyone who has been here before.

## 9201. The feature finder's rows act - all four paths, including the pinned group

The third promise surface after the help panel and What's new: the finder says "Takes you to the control." It is a
`<dialog id="vpPal">` built at runtime, opened by Ctrl+K with the caret in `#vpPalIn`; its rows are `div.vp-pal-item`
elements inside `#vpPalList`, grouped by captions (`Pinned`, `Recently used`, `Sections`, `Actions`, `Player`, `Features`,
`Cards`). Rows are not buttons and carry no tabindex - keyboard goes through the list's own arrow handling and Enter on the
`.is-act` row.

Measured on a cold boot with nothing loaded:

- Ctrl+K opens it with the caret in the box; typing "subtitle" lists 40 rows.
- Enter on the active row closes the finder - the dialog leaves the page rather than closing in place, which is what made
  the first version of this test fail for the wrong reason - and answers "Load a video first - this one works on the
  playing video.", because those targets are hidden until a file is loaded.
- A mouse click on the second row does the same.
- Pinning the first row (`Subtitle file key`) and reopening with an empty box shows `Pinned` as the first group with that
  row in it, and using it answers the same sentence.
- A row whose target is on screen (the language rows) moves the page or the focus, which is the control that keeps the
  note-answering rows from passing as working jumps.

So the finder's rows resolve and act in all four paths. Nothing was fixed here; this round is the measurement.

Test: `tests/round9201-the-finder-rows-act.browser.cjs`. Not measured: the ranking of the result list, the recently-used
group's ordering, and whether a pinned row survives a language switch.

## 9202. A pinned finder row survives a language switch - measured, because round 371 is the reason to check

The finder's pins are stored in `vp-pal-pins.v1`, and the source says they use the same language-proof stable keys as the
Recently used group - which round 371 had to fix after it stored a *translated label* and every pick vanished on the next
switch. A comment is not a measurement, so this drives it: pin a row in English, switch the header control twice, and read
the pinned group each time.

Measured: the pin is stored as `feat:#sc41` (a stable key, not the label), the English row reads "Subtitle file key", and
after `#langBtn` the same group holds one row reading "सबटाइटल फ़ाइल कुंजी" in Hindi and "સબટાઇટલ ફાઇલ કી" in Gujarati, with
the stored key unchanged both times. So the pin outlives the switch and is re-rendered in the new language, which is the
promise.

Test: `tests/round9202-a-pinned-row-survives-a-language-switch.browser.cjs`. It asserts the stored value is a key rather
than the English label, the group holds exactly one row at each step, the label changes language, and the key does not
change - so it would fail on the round-371 fault as well as on a lost pin.

Not measured: the same question for the Recently used group (fixed in 371, not re-driven here), and pins surviving a
reload rather than a switch.

## 9203. A pinned finder row survives a reload - and a language switch plus a reload

Round 9202 proved the pin survives a language switch. The store is "remembered on this device only", so the other half of
the promise is the page reloading.

Measured: pinning "Subtitle file key" stores `feat:#sc41`; after a reload the pinned group still holds one row, the same
one, and the stored key is unchanged. Then the case that would catch a key only resolvable in the language it was pinned
in: switch to Hindi, reload again, and the group still holds one row reading "सबटाइटल फ़ाइल कुंजी", key unchanged. So the
pin is remembered across both.

Test: `tests/round9203-a-pinned-row-survives-a-reload.browser.cjs`. Not measured: what happens when a pinned feature's
target is removed from the app (an entry that no longer exists), and whether the eight-pin cap behaves when the ninth is
pinned after a reload.

## 9204. The library search summary called every row a match

Hunting the library search: seeded four rows (three history, one favourite), then typed. The no-match sentence is right
("Nothing matches. Try another word.") and the scoped one is right ("Nothing in this list. Use Search all lists to find the
matches."). The summary line was not:

    Showing 2 of 4 matching rows. · Favourites 1 · History 1

Two of the four rows matched; the "of 4" is the rows considered, so the sentence said four rows matched and two were
somehow shown. The same card's queue filter already says the true thing - `Showing {hits} of {total}` with no noun after
it - so the fix drops the misleading fragment and leaves the breakdown to say where the matches came from:

    Showing 2 of 4 · Favourites 1 · History 1

No translation work: the fragment `" matching rows."` simply stops being used, and its Hindi and Gujarati rows stay in the
table unused (a later round can delete them; deleting a key is its own small round because the coverage scan counts them).

Test `tests/round9204-the-search-count-says-what-it-counts.browser.cjs`: red on the previous bundle ("it does not call all
four rows matches" with the old sentence), green after, and it also pins that the breakdown and the no-match sentence are
still there.

Instrument note: my first attempt patched `app-1.476be4ce3b.js`, which was an untracked leftover in the worktree - the page
serves `app-1.4d60f3fce0.js` now. The test failed and that is what caught it. Untracked `app-*` copies get removed before
any measurement here from now on.

## 9205. Round 9201's finder test picked its row by position, and round 8991 caught it

My own red, found by the guard rather than by me: `tests/round9201-the-finder-rows-act.browser.cjs` clicked "the second row"
with `rows[1].click()`. Round 8991 exists because three pins in this lane went red in one day for exactly that - a finder
list is reordered and filtered by design, so a position is a claim the next added row breaks. The row is now found by its
own name (`/Subtitle size key/i`), which is stable across a reordering and readable in the failure message.

Both sides run: round8991 reports "no pin finds a finder group or a finder row by where it sits (6862 files read)" and
round9201 still passes. No app change.

## 9206. The 9204 test reaches main, which the 9204 landing left behind

Round 9204 landed the fix and the note but not its test: the landing's file list named the bundle, index.html and the lane
note, and the test was only passed to `--test`, so the gate ran it and the commit never carried it. The fix is on main
without the pin that proves it.

Landed here as its own commit so the history says what happened. Rule for this lane: a round's test goes in `--files` as
well as in `--test` - `--test` names the file the gate runs, it does not add it to the commit.

## 9207. mkpatch stops inlining a bundle, which is what made the gate look slow

The gate was never slow; the patch module was. Each stage of it runs fast by hand on this tree (prepush-parse 0 s,
ci-static 14 s, check-test-syntax 1 s, check-card-toasts 0 s, page-load guard 7 s, offline-shell test 20 s - about 45 s in
all), but a landing whose module inlined an 11 MB bundle as base64 (a 16 MB module) sat past 105 s twice without a verdict.
The same landing with a module that declared only the file's two hashes finished in about 75 s and reported
"gate OK - 10 OK lines, no NO line". The gate's line audit was reading an inline copy of a file it had already been told
the hash of.

`scripts/mkpatch.py` now writes that module for every lane: a bundle (or any file over 2 MB) gets `BASEFILE_n` and
`WHOLEFILE_n` declarations and no body; small files keep the inline body and the removed-line record, because the line
audit is where an unauthored deletion is caught and it is cheap at that size. Test
`tests/mkpatch-a-bundle-goes-into-the-patch-as-a-declaration.test.cjs` builds a module for a bundle plus a small file and
asserts the bundle is declared by hash, its body is absent, the small file still carries its body, and the removed-line
record holds the small file's line and nothing from the bundle.

Measured, not assumed: the two landing times above are from this lane's own 9204 landing, same tree, same gate, same
command - the only difference was whether the module carried the bundle's bytes.

## 9208. The queue filter's count read backwards in Hindi and Gujarati

Hunting the library search and the queue filter after 9204's count fix. The library search itself came back clean on every
path I drove (seed three history, one favourite, two queue, one Watch later): "Showing 4 of 7 · Queue 1 · Watch later 1 ·
Favourites 1 · History 1", the scope chips narrow it truthfully ("Showing 1 of 2 · Queue 1"), a query that matches nothing
in the narrowed list says "Nothing in this list. Use Search all lists to find the matches.", and clearing it restores.

The queue filter's own count does not: it is written as `T("{v} of {t} shown")` with `{v}` the rows shown and `{t}` the
queue's rows, and the Hindi and Gujarati rows put `{v}` first as well. So a queue of five with two matching read, in Hindi,
"2 में से 5 दिख रहे" - "5 of 2 shown" - and in Gujarati "2 માંથી 5 દેખાયેલ". English reads "2 of 5 shown".

Fixed by swapping the two placeholders in those two rows and nothing else: the words are unchanged, only their order, which
is what "{t} में से {v}" and "{t} માંથી {v}" require. That is a reorder, not a translation - I did not choose any new
wording.

Test `tests/round9199b-the-queue-filter-count-reads-in-every-language.browser.cjs`: five queue rows, "alpha" matches two,
and the line must read "2 of 5 shown" in English, start with 5 in Hindi and Gujarati, and carry 2 second. Red on the
previous bundle at the Hindi assertion, green after.

Not measured: the other counted lines that put two numbers in a translated sentence (the import/restore summaries), which
have the same shape and would need the same check.

## 9209. The 9208 test reaches main, which the 9208 landing left behind again

The same omission as 9206, one round later: the 9208 landing passed its test to `--test` and did not put it in `--files`,
so the fix reached main without its pin. I had written the rule down in 9206 and then broke it in the next landing, which
is worth recording as it happened rather than tidied away - the file list is the commit, `--test` only names what the gate
runs.

Landed here on its own. From now on this lane checks the commit itself before reporting: `git show --stat` on the merge must
list the test file, not just the note.

## 9210. Two rules this lane keeps, written where the next round reads them

Both come from tonight's own slips rather than from a plan:

1. A round's test is in `--files`, and the landing is not reported until `git show --stat` on the merge lists that file.
   `--test` names what the gate runs; the file list is what the commit carries. I broke this twice (9206 and 9208), which
   is what turned a sentence into a check.

2. A translated string whose placeholders carry different meanings needs a test that reads the rendered sentence in every
   language, not only in English. The queue filter's count read "2 of 5 shown" in English and "5 of 2" in Hindi and
   Gujarati for as long as it existed, because the English side was right and nothing looked at the other two. The test in
   round 9208 now reads the line in all three, with the number order asserted per language.

The second rule generalises the first: an assertion that only ever runs in one language is an assertion about one language.

## 9211. A scan of every two-placeholder string, to see whether the queue filter was one of a family

Round 9208 fixed one translated count line whose placeholders were in the wrong order. The obvious next question is whether
it was alone, so this scanned the bundles for every translation row whose English key carries two or more distinct
placeholders, and compared the placeholder order in the Hindi and Gujarati rows.

Numbers: 136 such keys, and 63 of them reorder the placeholders relative to English. That number is not a defect count -
Hindi and Gujarati put a qualifier before the thing it qualifies, so "Speed {s}x for {c}" reads "{c} के लिए गति {s}x" and
the reorder is correct grammar. A static order comparison cannot tell grammar from an error, so it can only produce
candidates.

What the candidates look like when read: every `of` row - the family the queue filter belonged to - puts the total first and
the part second in both languages, which is right: "{total} में से {shown} मिले", "{n} में से {a}", "{total} માંથી {n}
વિડિયો". The qualifier-first family (speed, quality, volume, "days since {date}") is also right. So the queue filter's
row was an outlier rather than one of a family, and no second instance turned up in this scan.

The limit, said plainly: this is a scan of the source rows, not a reading of rendered sentences. The one line that was
wrong was caught by rendering it in three languages (round 9208's test); the scan is what says there is no other row of
that exact shape, and it cannot say that about a sentence whose grammar legitimately reorders.

## 9213. A guard over two-number sentences, and what it can and cannot catch

The bounded rendered check the coordinator asked for after 9211: twelve keys from the qualifier and count families, read
through the app's own `T()` in English, Hindi and Gujarati, with the language switch asserted first (the store says `hi` /
`gu`) and at least one row asserted to be genuinely translated - without those two, the check reads the English template and
passes against it, which is exactly what a guard against a broken translation must not do.

What it asserts per language: every placeholder the English row carries is still there exactly once, no placeholder is
invented, the unit stays welded to its number (`{s}x` for speed, `{v}%` for volume), and substituting distinct markers
gives back each marker once.

What it cannot catch, measured rather than assumed: I broke the Hindi row on purpose - dropped its `{c}` - and the test
still passed, because the app's translator falls back to the English row when a translated row's placeholders do not match
(it returned "Speed {s}x for {c}." in Hindi). So a dropped placeholder does not reach a person as a sentence with a number
missing; it reaches them as English. The guard therefore protects the rendering, not the translation table, and the table's
own integrity is a different instrument's job - the scan in 9211, plus the fallback that this round measured.

Test: `tests/round9213-two-number-sentences-keep-both-numbers.browser.cjs`. Not measured: whether the fallback is silent
anywhere a person would notice (a translated screen with one English sentence in it), and the same guard for keys with
three placeholders.

## 9214. There is no sort on the queue, so "sort plus filter" is not a state that exists

9212 named one gap: the queue filter and the library search with a sort chip applied. Measured, and the gap is not a gap.

The only chip matching "Sort" near the library work is labelled "Sort A to Z" and lives in the card `lp-cc-m` - not the
queue. Clicking it on a deliberately out-of-order queue (Gamma one, Alpha one, Beta two, Alpha two, Beta one) left the rows
in exactly that order, which is right: a queue's order is the order the person set, and re-sorting it would silently change
what plays next. So there is no sort state to combine with the two filters, and 9212's four measured states are the whole
of that interaction.

Test: none - there is nothing to pin that 9212 does not already pin. What would need its own round is the card `lp-cc-m`'s
own sort chip, which is a different list and a different promise.

## 9215. The offline promise, measured on the live site rather than on the repo's http server

The app registers its worker only when `location.protocol === "https:"` (index.html), so a local `http://localhost` run
never has one - the 9156 guard works around that by registering the worker itself. That means the honest place to test the
promise a person actually gets is the deployed site, so this measured it there.

Measured against https://vp-player.pages.dev, cold load, six seconds for the worker to take control:

- `navigator.serviceWorker.controller` is true.
- `vp-shell-v16` holds `/`, the manifest, the four icons and **all five** `app-*.js` the page names (1.83e63cebd6, 2, 3,
  4, 5); `vp-thumbs-v1` is empty, which is its own store and not part of the shell.
- With the network off, a reload reaches `__vpMainOk325` and the whole UI is on screen (header, workspace, link player,
  music mode, gestures, sound, speed).
- With the network off, submitting a YouTube link answers "Saved while offline - it will wait here for internet." - the
  right sentence: it says what happened and what will happen next, rather than blaming the link.

So the offline promise holds on the shipped site: the shell follows the document (9156's fix), a reload with no network
runs the app, and a network-only action queues instead of failing.

Not measured, and named here so the next round starts from it: the install path itself (the "Install app" chip and what an
installed copy does differently - `beforeinstallprompt`, the standalone display, iOS Safari where install is a share-sheet
action), playing a queued video once the network returns, and the language pack offline (9180 covers the pack in the shell
guard, not in a live offline session).

## 9216. A link queued offline is stored, and shown again when the network returns

The second half of 9215's promise: "Saved while offline - it will wait here for internet" is only true if it is still
there afterwards. Measured on the live site (https), cold load, worker in control:

- Offline, submitting a YouTube link writes `vp-offline-links.v1` with the video id (`[{"id":"dQw4w9WgXcQ","at":...}]`) and
  answers "Saved while offline - it will wait here for internet."; nothing goes into the queue, which is right - a queue
  row would be a row that cannot play.
- With the network back, the notice reads "Back online - saved links are waiting." and the id is on screen inside the
  offline card (`ol470-t` under `offlineShelf432`). So the sentence is true twice: it is saved, and it comes back.

Not measured, and this is the gap the next round should close: whether tapping that saved row actually starts playback.
My probe found the id's text node but not a clickable ancestor inside the collapsed card, so it returned `clicked: false` -
that is my instrument failing, not the app, and I am not reporting it as either.

Also unmeasured here: the "Install app" chip and what an installed copy does differently (the install path is the other
half of this promise), and iOS Safari, where install is a share-sheet action rather than a prompt.

## 9217. The saved link plays when the network returns - the gap 9216 left is closed

9216 proved a link queued offline is stored and shown again; it did not prove it plays, because my probe looked in the
wrong card. The card is `#offLinks470` ("Waiting for internet (n)"), not the offline file shelf (`offlineShelf432`, which
is device files), and each `.ol470-row` carries Play, Queue and a remove chip.

Measured on the live site: offline, a YouTube link is saved; the card is visible with one row and reads
"Waiting for internet (1) dQw4w9WgXcQ Play Queue ✕"; with the network back the same row is still there; pressing **Play**
loads the player iframe for that video (`youtube-nocookie.com/embed/dQw4w9WgXcQ?...&autoplay=1`) and the app raises its
first-watch badge. So the whole promise holds: saved, shown, and playable once there is a connection.

Instrument note worth keeping: my first two attempts reported `clicked: false` because I looked inside the wrong card and
then for the wrong clickable ancestor. The app was fine both times; the probe was not. Saying "not measured" was right, and
the reason it was not measured was mine.

Not measured: the Queue button on that row (which should put the waiting link into the play queue), the remove chip, and
what happens if the network is still down when Play is pressed.

## 9218. The install path names the right route on an iPhone, and the chip is not a dead end

The install chip is where an "Install app" promise most often points at something the browser cannot do - iOS Safari never
fires `beforeinstallprompt`, so a chip that only opens the native prompt is a dead end on the device most of this app's
people use. Measured on the live site with an iPhone user agent (390x780, touch) and with desktop Chrome:

- Both: the chip reads "Install app" and is visible.
- iPhone: tapping it opens the help card with the iOS paragraph visible and the generic one hidden -
  "On this iPhone: tap the Share button in Safari, then choose \"Add to Home Screen\"."
- Desktop Chrome: the same tap opens the same card with the generic paragraph visible and the iOS one hidden -
  "On this device: open the browser menu (⋮) and tap \"Install app\" or \"Add to Home screen\"."

So the chip is not a dead end on either, and the iOS route is the one Safari actually offers. The source also catches a
refused `prompt()` (a used-up or not-allowed install event) by dropping the stale event and falling through to the help
card, which is what keeps the chip from doing nothing when the browser says no.

Not measured: a real install and the standalone display mode afterwards (the chip hides on `appinstalled`, which needs a
real install), and the chip on Firefox Android or Samsung Internet, which have their own menus.

## 9219. WebKit, in a real engine: the page booted part-way and died on an unguarded MediaRecorder

9218 read the install card through an iPhone user agent on Chromium, which cannot tell a WebKit difference from a
Chromium one. This round ran the same surfaces in Playwright's WebKit build instead (webkit-2405, which is WebKitGTK/WPE,
not Apple's Safari - same engine family, not the same binary). It needed four Ubuntu libraries the box did not have
(libgtk-4, libevent-2.1, gstcodecparsers, libavif) plus libgav1 and libyuv for the WPE minibrowser; they came out of
archive.ubuntu.com's jammy debs into a local prefix, and the WPE bundle wants them in its own `sys/lib` because its
launcher rewrites `LD_LIBRARY_PATH` rather than appending to it.

The first reading was not about the install card. In WebKit the page never reaches `__vpMainOk325`. The page errors, in
order: `ReferenceError: Can't find variable: MediaRecorder`, then `TypeError: undefined is not an object (evaluating
'window.VPChannelRouter543.valid')`, then two `window.__vpWnew283 is not a function`. The bundle runs this at module top
level with no guard -

    (function(){var f=$('clipFmt586');if(f&&!MediaRecorder.isTypeSupported('video/mp4')&&...){...}})();

- so the throw aborts the rest of app-1: the channel router and the What's new registration are simply never defined. The
header, the install chip and its card still work, because they live in index.html, which is what makes this the dangerous
shape: the page looks alive and half of it is missing. The app guards the same API elsewhere (`typeof MediaRecorder ===
'undefined'` appears twice in the recording paths), so the intent was there and this one line missed it.

Fixed with that guard in the one condition. app-1 was relinked rather than renamed by hand (`app-1.fa6034aef8.js` ->
`app-1.0831710d2c.js`) and the old file deleted in the same commit. The round's test is
`tests/round9219-the-app-boots-without-mediarecorder.browser.cjs`: it deletes the global before the page runs, asserts
the premise (the global is really gone), and requires `__vpMainOk325`, no MediaRecorder page error, the finder opening on
Ctrl+K, and the clip format select still offering a format. Failing first on main with `ReferenceError: MediaRecorder is
not defined`; passing after, with the finder at 106 rows and formats ["webm","mp4"]. After the fix the WebKit run boots
with zero page errors.

The install card in WebKit at 390x780 (iPhone 13 descriptor): the chip reads "Install app" and is visible; tapping it
opens the help card with the iOS paragraph shown and the generic one hidden, in the same words 9218 recorded. So 9218's
reading holds in a real engine, not only under a user-agent string.

Pure-Latin labels, the same scan in both engines - visible elements of a fixed selector set (button, a, label, h1-h4,
[role=button], summary, .chip, .pill, .btn), text 2-80 chars, pure ASCII with at least two letters:

- English: WebKit 794, Chromium 796
- Hindi: WebKit 2, Chromium 3
- Gujarati: WebKit 3, Chromium 4

The whole difference is capability gates, not text: "PiP" (WebKitGTK has no `document.pictureInPictureEnabled`), "Clip
formatWebMMP4" against "Clip formatWebM" (Chromium keeps the mp4 option because its MediaRecorder claims mp4 support), and
"Pick and remember files" in Chromium only. The Latin labels left in Hindi are "HD Video Player" and "QR", and in
Gujarati "EN", "HD Video Player", "QR" - the same in both engines.

What this instrument cannot see: it counts elements of that selector set, so Latin text inside a translated sentence, a
`title`, an `aria-label`, or anything drawn on a canvas is invisible to it, and it says nothing about grammar. Not
measured: Apple's Safari itself, and a real install with the standalone display mode.

## 9220. The crash bar sat on the add-to-home buttons, and the welcome tour sits on them too

9219's screenshot showed three surfaces piled on the same 390x780 screen. Measured on the tree as it was before that
fix (773aa3fc, served from a `git archive` copy so the old bundle could still be fetched), in WebKit:

- `#tourOverlay`, full screen [0,0,390,780], z 9999 - the welcome tour.
- `#a2hs`, [12,557,366,211], z 90 - the add-to-home sheet, 8s after load.
- `#vpBootWarn325`, [98,635,195,127], z 99999 - the boot check's bar, overlapping the sheet by 24765px^2.

That is not specific to the MediaRecorder fault. Blocking `app-1` on the fixed tree reproduces it exactly - same three
rects, same overlap - because the bar appears whenever `__vpMainOk325` is unset, and app-1 is what sets it. A bundle
that fails to fetch on a bad network is the same picture without any missing API.

Two hit-test readings at the centre of the sheet's own buttons, the same in WebKit and Chromium:

- "Not now" -> `#vpBootWarn325`. The crash bar covered the sheet's dismiss button, so a person told "part of the app did
  not start" could not even dismiss the card underneath it.
- "Got it" -> `#tourOverlay`. The welcome tour is full screen above the sheet, so that button was unreachable too.

The cause is one rule the bar never joined: `index.html` already lifts every other bottom card above the sheet by its
measured height (`body:has(#a2hs.show) #vpToast`, `#remDue517`, `.guestbar339` all use `var(--vp-a2hs-h,240px)`), but the
boot bar is appended by its own script with an inline `bottom:18px`. Fixed by adding the same calc for `#vpBootWarn325`,
with `!important` because the bar's bottom is inline. After it, in both engines, the bar reads [98,424,195,127]: clear of
the sheet, and neither sheet button hit-tests to it any more. The round's test forces both surfaces (`?a2hs=1` for the
sheet, `app-1` blocked for the bar) and fails on main at the overlap assertion (24765px^2), passes after.

Not changed, and named as a decision rather than a fix: the welcome tour still covers the sheet's buttons, and that is
true on a normal first visit too, not only on a partial start. Fixing it means choosing which first-visit surface wins -
the tour, or the add-to-home card that then needs re-showing when the tour closes - and that is the owner's call, not a
lane's.

Also measured, not fixed: blocking `app-2` does not stop `__vpMainOk325`, so the self-check cannot see a bundle that
fails after app-1. It watches exactly one flag, set at the end of app-1. Worth a round of its own if the owner wants the
promise "part of the app did not start" to cover every part.

What the test cannot see: it forces both surfaces on purpose, so it does not prove the ordinary sequence (tour first,
sheet after) - the tour layer is recorded in its output, not asserted, because pinning today's tour behaviour would make
the test fail the day someone fixes it.

## 9221. The add-to-home sheet waits for the tour, then shows

The owner's call after 9220, quoted: the welcome tour wins on a first visit, the sheet waits, and it "must not be lost,
just deferred" - one surface at a time, in the order that helps a first-time visitor.

The measured defect: at 390x780 on a first visit, `#tourOverlay` (full screen, z 9999) covered `#a2hs` (z 90), and
`elementFromPoint` at the centre of "Not now" and of "Got it" both returned `#tourOverlay`. A card behind a modal, with
both buttons untappable, on every first visit - not only on a partial start.

The sheet's 8s timer now calls `revealWhenTourClear`, which holds while the tour is up and also while the tour has not
appeared yet and has never been seen (`vp-tour.v1` absent) - without that second condition the forced `?a2hs=1` path
reveals at 800ms, before the tour is even in the DOM, which is exactly how the first attempt at this failed. The wait is
capped at 60 polls (~72s) so a tour that never appears cannot bury the card. Once the tour closes, the sheet comes up
with its measured height set, as before.

The test (`tests/round9221-the-add-to-home-sheet-waits-for-the-tour-and-then-shows.browser.cjs`) loads a real first
visit (language pre-set so the picker stays away, tour key removed), waits for the tour, requires the sheet to be down,
clicks `#tourSkip`, then requires the sheet to be up with both buttons hit-testing to themselves. Failing first on main
(the sheet is up under the tour), passing after: "Not now->BUTTON, Got it->BUTTON".

One thing the change surfaced: the guard `tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs` had never seen `vp-tour.v1`, because the tour reads it through a variable and the guard only reads literal keys. Asking for it here made it a store the code touches, so the guard refused the landing until it was decided. Decided: kept, as a record of an action already taken (the tour was seen), the same class as `vp-backup-last.v1` - and the entry is in the guard's KEPT list with that reason.

Not measured: this change in WebKit. The mechanism is a timer and a class toggle, and the hit-test defect it fixes was
measured in both engines; the Chromium run is the evidence here.

## 9222. The boot check watches every bundle, not one flag at the end of app-1

`#boot-check-325` says "Part of the app did not start" and watched exactly one flag, `__vpMainOk325`, set at the end of
app-1. The page names five bundles. Blocking app-2 - a bundle that fails after app-1, which is what a phone on a bad
network does - left that flag set and the page silent: measured at 390x780, no `#vpBootWarn325`, no other sign, and a
whole feature area missing. The promise was narrower than its words.

Every bundle now sets a flag at its own end (`window.__vpBundlesOk9022["app-N"] = true`), and the check reads the
`script[src]` tags the page actually names, matches `app-N` out of each, and shows the banner if any of them has no flag -
or if the main flag is still unset. The bundle edits are one appended line each, and all five were relinked rather than
renamed by hand, because the site serves those URLs `immutable` for a year: `app-1.0831710d2c.js` -> `600cf74287`,
`app-2.43c96a50a9.js` -> `16aab57e20`, `app-3.3f0f13c2ac.js` -> `2b3d111717`, `app-4.8c2e3b4279.js` -> `af2e972d2a`,
`app-5.f0dfb142d6.js` -> `a8e9fcafc7`, with the old files deleted in the same commit.

The test (`tests/round9222-the-boot-check-watches-every-bundle.browser.cjs`) blocks one bundle at a time and requires
the banner, then boots normally and requires it to stay away. Failing first on main at "blocking app-2 is reported by the
boot check", passing after. The premise is asserted each time: app-1 still finishes and sets the main flag, so the old
check would have called that boot fine.

What it still cannot see: a bundle that loads and throws part-way *before* its last line. The flag is set at the end of
each file, so a file that dies in the middle has no flag and is reported - but a file that dies after its flag is set
would not be. No bundle sets anything after its flag today.

## 9223. Reset to default clears the tour store, so the walkthrough can be seen again

The owner's decision after 9221, quoted: Reset to default is "the one control that says 'put this app back the way it
was', and a first-visit tour is part of that state" - so the tour store belongs in the reset list, not in the kept list.

- `vp-tour.v1` added to the reset's own `KEYS` list in `index.html`, which the reset walks with
  `KEYS.forEach(function (k) { localStorage.removeItem(k); })`.
- The KEPT entry 9221 added to `tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs` is removed in the
  same change, and the guard now asserts the store is in the reset list - the same shape as its `vp-review.v1`
  assertion, so a later round that moves it back out fails here instead of quietly.

The guard passes: "every store the code touches is cleared by the reset or kept with a reason".

Not measured, and named rather than glossed: I could not drive the confirmation card. `#resetAllBtn` opens a
`.vp-ask-card` reading "Reset all settings to their defaults? ..." with Cancel and OK, but clicking OK programmatically
left every store in place - including `vp-prefs.v1`, which was in the list before this round, so the click is what
failed, not the list. Two attempts, same result. The behaviour claim therefore rests on the guard's reading of `KEYS`
plus the reset's own `removeItem` loop in the source, not on a click-through; a person pressing OK by hand is the check
still owed, and it belongs to whoever can run the app in a real browser session.

## 9224. The tour store is not carried by the backup, and the guard that said so

9223 put `vp-tour.v1` in the reset list. That made it a store the app touches by literal name, and round 8130's guard
went red on main: every literal store must be carried by the backup or listed as deliberately not carried, and this one
was neither. The red landed with 9223 because my landing named only the round's own test - the store guard in
`tests/round9203-...` - and not the second guard that reads the same list of stores. A store decision has two guards;
that is the rule this round adds to this lane.

The owner's decision: NOT_CARRIED. A walkthrough already seen on another device should not be assumed seen on this one -
restoring your data onto a new phone is exactly when the tour is useful again - and it is the same reasoning as the reset
decision, since both say the tour is about this device's state, not about the person's data.

`tests/round8130-backup-lists-agree.test.cjs` now passes: 63 stores in both lists, 46 raw keys, 66 literal stores
accounted for, 9 deliberately not carried. `tests/round9203-...` still passes too, so the two guards agree on this store
from both sides: cleared by the reset, not carried by the backup.

## 9225. Reset to default does clear its 91 keys - and the instrument that made it look like it did not

This round started as a bug report and ended as a guard, because the bug was in my instrument.

The first reading: seed three stores that are in the reset's `KEYS` list, open Help through its own toggle, click
`#resetAllBtn` with a trusted pointer, accept the app's own `.vp-ask-card` with a trusted pointer, read storage - and all
three sentinels were still there, with no reload. That reads as "the button that says it resets list sort orders and
queue modes clears none of them".

It was wrong, and the flaw was the seeding. `addInitScript` runs before every navigation, and the reset body ends in
`location.reload()` - so a working reset removes the stores, reloads, and the seed is written straight back. The reader
then sees the sentinel values and concludes nothing was cleared. Only the reload count tells the two apart, and I was not
counting it.

The corrected instrument, which is also what the new test uses:

- seed once per tab behind a `sessionStorage` flag, so a reload cannot re-seed;
- wrap `Storage.prototype.removeItem` and record every key removed into `sessionStorage`, so the evidence is a list of
  removed keys rather than an absence;
- count navigations, because the body ends in `location.reload()` - no reload means the body never ran;
- seed one store that is NOT in `KEYS` as a control, so a reset that clears too much fails as well.

Measured with it, Chromium at 1200x900: navigations 1 -> 2, 93 removals recorded (including `vp-tour.v1`,
`vp-keymap.v1`, `vp-queue-modes.v1`), all three seeded settings null afterwards, and `vp-library.v1` - seeded as
`SEED-LIBRARY` and not in `KEYS` - still there. Reset to default clears what it names and keeps what is not a setting.

`tests/round9225-reset-to-default-clears-the-settings-and-keeps-what-is-not-a-setting.browser.cjs` is that measurement as
a test. It passes on main today: this is a promise that had two source guards reading its key list and no test that ever
ran the control.

The lane rule this adds: a store's absence after a reload is not evidence unless the seed cannot survive the reload.

## 9226. Six capabilities the app has to do without - all six degrade, and the two that looked broken were my probes

The boot sweep deleted thirty capabilities before the page ran and found one boot-blocker (the MediaRecorder line 9219
fixed). This round took the slower class the owner asked for: a capability the page survives without, but whose feature
must not throw in front of the person. Six features a phone actually uses, each driven with its capability gone.

Result, all six pass:

- full screen: `#lpFullBtn` is created hidden and only revealed after `requestFullscreen || webkitRequestFullscreen ||
  webkitEnterFullscreen` on the video - so a browser with none of them never shows the chip;
- picture-in-picture: `#lpPip` stays hidden when `document.pictureInPictureEnabled` is false, which is the state a
  browser without PiP presents;
- share, copy, keep screen awake, recording: their handlers test the API before using it (`navigator.share`,
  `navigator.clipboard && ClipboardItem`, `"wakeLock" in navigator`, `typeof MediaRecorder`). The auto-PiP path in app-1
  is wrapped in try/catch on top of its own `supported` flag.

Two of these looked broken on the way, and both were my instrument:

- Forcing a click on a hidden chip (`#lpPip` with `requestPictureInPicture` deleted) produced
  `TypeError: vid.requestPictureInPicture is not a function`. That is a state no person can reach - the chip is hidden in
  exactly that state - so it is not a defect and the test now asserts the hiding instead of pressing an invisible button.
- Deleting only the method while leaving `document.pictureInPictureEnabled` true made the chip visible with a handler
  that throws. No browser ships that combination: a capability usually arrives as several facts at once, and a probe that
  removes one of them is testing a browser that does not exist. The case now removes both.

The test is `tests/round9226-six-capabilities-the-app-must-do-without.browser.cjs`. It carries its own one-second webm
(base64 in the file) because the full-screen, PiP, wake-lock and recording paths need real media before they do
anything, and a test that reads a file from `/tmp` is a test that passes only on the machine that made it.

This round adds a guard and changes no product code: there was nothing red once the impossible states were removed.

## 9227. The queue's pin, its drag order and Keep next 10 all survive a reload

Three queue controls that write state: the per-row pin (`li.lib-item .pin-chip`, `aria-pressed`), the drag order
(`li.lib-item[draggable]`, reordered with a real drag) and Keep next 10 (`#qKeepBtn`). All three write into
`vp-library.v1` (`lib.queue` rows are `{id, title, pin?, why?}` - `qRow7382` carries `pin` deliberately), and the promise
is that the queue a person arranged is the queue they get back.

Measured in Chromium at 1200x900 on the local page, with the library seeded once per tab so a reload cannot re-seed:

- A: three favourites queued in order (Alpha, Beta, Gamma, none pinned); the pin chip on Beta sets `pin: true`; a drag
  of Gamma onto Alpha gives Gamma, Alpha, Beta with Beta still pinned. After the reload: the same order, the same pin in
  storage, and the same order in the rows the person sees.
- B: twelve queued rows; `#qKeepBtn` ("Keep next 10") leaves ten; after the reload it is still those same ten rows.
- No page errors in either scenario.

`tests/round9227-the-queue-rows-pin-order-and-keep-survive-a-reload.browser.cjs` is that measurement, with the premises
asserted before each step (three rows really queued and none pinned, twelve rows really there) and the DOM read as well
as storage, because a queue that is right in storage and wrong on screen is not right.

Not covered, and named rather than implied: whether a pinned row plays first (the pin's effect on Next), touch dragging
(the drag here is Playwright's mouse-based `dragTo` in Chromium), and Keep next 10 with the playhead mid-queue - this run
had nothing playing, so the trim was measured from the top.

## 9228. The queue's pin protects a row from the clean-up chips - it does not reorder playback

A control called pin has to mean something about what happens next, and in the queue it does not mean priority. The
chip's own words say what it means: `aria-label` "Pin in the queue", and the toast after a tap reads "Pinned in the
queue - clean-up chips keep it." This round measured both halves of that claim instead of trusting the sentence.

- Playback: three rows queued, the THIRD pinned, nothing playing. Next plays Alpha, then Beta - the pinned third row
  does not jump forward. Pinning the third row rather than the second is what makes this a reading: with row 2 pinned
  both meanings agree, so it proves nothing.
- Protection: twelve rows queued, row 11 pinned (past the ten a trim keeps). "Keep next 10" leaves eleven rows - the ten
  it keeps plus the pinned one - and after a reload the same eleven are there with the pin intact.

So the behaviour matches the label, and the label is honest where it is read: the aria-label and the toast. The thing
worth an owner's eye is not the behaviour but the surface: the chip shows only 📌, so a sighted person who never taps it
learns nothing about what it protects, and in the same app the identical emoji on a favourite or a Watch later row means
"floats to the top" (round 94). One emoji, two meanings, and only one of them is written down anywhere a sighted person
reads it. That is a label question for the owner, not a behaviour to invent.

Test: `tests/round9228-the-queue-pin-protects-a-row-and-does-not-reorder-playback.browser.cjs`, premises asserted first
(rows queued, nothing playing, the pinned row really past the cut) and both halves read from storage and from the rows.

Not covered: the other clean-up chips (Drop watched, Drop Shorts, the 50-cap trim) - only Keep next 10 was driven here,
and they share the same `x.pin` guard in the source; and touch, since the drag-free part of this round needed none.

## 9229. The queue's protection gets its own glyph, and the pin stays for "floats to the top"

9228 measured that the queue's 📌 protects a row from the clean-up chips, while the same 📌 on a favourite or a Watch
later row floats it to the top. One emoji, two meanings, and only one of them written where a sighted person reads it.
The owner's call: the queue keeps its own glyph - a lock - and the pin stays for priority.

- The queue row's action label goes from `\uD83D\uDCCC` to `\uD83D\uDD12` (🔒). The app already draws 🔒 and 🔓 in
  several places, so this uses the lock it already has rather than inventing a visual language.
- The words move with it, in all three languages: "Pin in the queue" -> "Lock in the queue", "Pinned - clean-up chips
  keep it" -> "Locked - clean-up chips keep it", and the toast "Pinned in the queue - clean-up chips keep it." ->
  "Locked in the queue - clean-up chips keep it.", "Unpinned." -> "Unlocked.". The Hindi and Gujarati entries are
  rewritten in place, not left as the old sentences behind a new English key.
- The bundle is relinked (`app-1.e211f136cb.js` -> `app-1.4d2a376884.js`) and the old file deleted in the same commit,
  because those URLs are immutable for a year.

`tests/round9229-the-queue-lock-and-the-favourite-pin-do-not-share-a-glyph.browser.cjs` is the part a later round could
quietly undo: the queue chip and the favourite chip must not render the same icon again. It reads both glyphs off the
rows (🔒 with "Lock in the queue: Alpha" against 📌 with "Pin: Alpha"), requires them to differ, requires the tap to set
`pin: true` and `aria-pressed="true"`, and reads the locked sentence out of the bundle in English, Hindi and Gujarati -
decoding the two escaped values and checking each is really in its own script.

Not covered, and named: the queue's own filter wording still says "Only pinned videos upcoming - pinned rows stay." That
is the same meaning under the old word, and it is a string to move in a later round if the owner wants the queue to stop
saying "pin" altogether.

## 9230. A copy says "copied" only when something was copied - read back, not assumed

The lane's trigger list carries "a copy action reports success when it did not write". Round 8419 rewrote thirty copy
chips to go through one helper: `copyLibList` (and the queue's own copy) waits on `navigator.clipboard.writeText`, and on
a rejection falls back to `document.execCommand("copy")` on a hidden textarea - and only then chooses between the success
sentence and "Could not copy. Try again."

Measured through the real chips (`#favCopyBtn`, `#copyQueueBtn`) with clipboard permissions granted, reading the
clipboard back after every click:

- writeText rejects AND `document.execCommand` returns false: "Could not copy. Try again.", and the clipboard still holds
  the sentinel the probe wrote before the click.
- writeText rejects, execCommand works: "copied", and the clipboard really holds the list - the fallback is not a lie.
- no clipboard API at all: the same, the fallback carries it.
- the real API: "copied", list present.

So the copy surface is honest in every state I could construct, and the round is a guard rather than a fix.

The instrument lesson is the one worth keeping: the first probe counted `writeText` calls and read the toast, which made
the fallback look like a false claim - "it says copied and my mock never wrote". Reading the clipboard back is what
settles whether a copy happened; a mock only says whether one particular route was tried.

`tests/round9230-a-copy-says-copied-only-when-something-was-copied.browser.cjs` pins both ends: broken routes must say
"Could not copy" with the clipboard untouched, a working clipboard must say "copied" with the list really in it.

## 9231. Every visible chip in the workspace and the player answers - 110 of them, none dead

The trigger list's last item is "a disabled control looks enabled", and this is the widest net the lane has cast: with an
empty library and nothing playing - the state a first visit is in - every visible chip in the workspace and the player is
clicked once, and each must answer. An answer is storage changed, the toast changed (a sentence for the person), a dialog
opened, or the click threw. A chip that only repaints itself and says nothing is a control that presents as usable and
does nothing.

Measured: 110 visible chips clicked, 0 dead. Every one of them either wrote storage, said something, or opened something.

Two things about the instrument, because both would have produced a wrong answer:

- The first version ran one click per round trip and timed out at the harness's 118s with 110 chips. The sweep runs
  inside the page now - one `evaluate`, a MutationObserver per click, 160ms between clicks - and takes about 25s.
- The sweep clicks the language picker too, so from the third or fourth chip onward the page is in Hindi and every later
  toast reads in Hindi. That is the sweep's own doing, not a defect: the first run's "the app is in Hindi with an English
  preference seeded" looked like a finding for a minute and was the sweep pressing हिंदी.

What the instrument cannot see, said plainly: a control that repaints the page without telling the person anything passes
as long as it also changed the toast from the previous message, so the toast is compared per click rather than once; and
a control whose whole effect is a visual state answers through storage, which is why storage is accepted rather than a
stronger signal. The chips inside `#help` and `#lib` were excluded on purpose - this round is the workspace and the
player, as asked.

`tests/round9231-every-visible-workspace-chip-answers.browser.cjs` keeps it true: premise first (the sweep found at least
40 chips), then every one must answer, and no page error is allowed during the sweep.

## 9232. The #help and library chips answer too - 69 of them, and the instrument had to grow to see it

9231 swept the workspace and player. This is the higher-risk half: `#help`, which is a collapsed section - the reset
control that mattered tonight was behind exactly that disclosure - and `#library`, which is always open.

Measured: 69 chips clicked, every one answered - 39 by a DOM change, 18 by storage, 7 by a sentence, 4 by a dialog, 8
named as blind, 3 unmeasurable. No dead control.

The first pass of this sweep reported 27 dead and almost all of them were the instrument:

- Most of these chips answer by revealing a panel somewhere else on the page - "Set a PIN" unhides `#lockPanel288`, "Use
  current look" reveals the theme-lab panel - so the answer signals had to include any substantial DOM change in the
  document, not just a change on the clicked chip. Watching the clicked element's own class found none of that.
- `select.chip` and `input.chip` were being swept as buttons. Opening an OS menu changes nothing in the DOM and read as
  dead; the sweep is buttons and `[role=button]` only now.
- Three controls open an OS dialog and cannot be measured here at all: `#wallpaperBtn303` and `#tlImport538` (file
  picker) and `#reportMail` (mail client). They are named in the test rather than filtered out silently.
- Two answer by scrolling, which is feedback of a kind but not feedback about what the chip did: `#Top` (this sweep runs
  with the page already at the top) and the help jump. Named, per the owner's rule that a scroll is answered-but-worth-
  naming.

`tests/round9232-the-help-and-library-chips-answer-too.browser.cjs` keeps it true: it opens `#help` through its own
disclosure and asserts the body really opened before touching anything inside it, asserts the library is on the page,
requires a useful number of chips, then requires every one to answer.

## 9233. The sweep's blind bucket was a verdict about the instrument, and "Top" was not a scroll control

The owner's correction to 9232, and it was right on both counts.

- The bucket is renamed. It said "blind", which reads as a verdict about the app; it now says "no answer inside the
  600ms window", and the window is in the name of the counter and in the test's log line. What it claims is that nothing
  observable happened within 600ms, not that the control does nothing.
- The window is 600ms rather than 170ms, and a change to the control's own class or `aria-pressed` now counts as an
  answer, so a control that repaints itself to show its new state is not counted as silent.
- `#Top` was a misidentification. It is not a scroll-to-top control: it is the start-view chip in `#startViewChips318`
  whose label happens to be "Top", and it was already the selected option, so clicking it is a no-op by design. The test
  names it with that reason instead of asserting a scroll it never promised. (The assertion the owner asked for - scroll
  away, click, require the page to come back - was written, run, and failed with the page further down the page than
  before, which is what sent me to look at what the button actually was.)
- The seven accent-colour dots stay in the bucket, with the measured reason: they are colour swatches with no text, the
  paint is immediate and the person sees the whole app change colour, but the accent is written to `vp-prefs.v1` later
  than the window - measured in isolation at 900ms it lands, inside a sweep that clicks seven dots a second apart it does
  not. So the honest reading is "the answer is outside the window", not "the control is dead".

Result with the new instrument: 54 chips in #help and the library, every one answered - 20 by a DOM change, 18 by
storage, 14 by a sentence, 2 by a dialog, and 7 recorded as no answer inside 600ms (the accent dots).

## Round 9791 - the shortcut list keeps its promises, and the one row that has a rule

The documented-shortcut check: the sheet (57 rows in `#scBox`, shown as a modal by `?`) had never been driven
against the app. Every row it could answer was driven, and each one holds.

Driven and correct, with the state named:

- No file open: `?` opens the sheet and a second `?` closes it; `/` puts focus in `#libSearch`; `Ctrl+K` opens the
  finder; `D` moves `data-theme` light -> dark and writes `prefs.theme` auto -> dark.
- On a 200-second source (a generated 200 s WAV, so +30 and +60 can be told apart from the ends): `]` +30, `[` -30,
  PageDown +60, PageUp -60, `L` +10, `J` -10, Left/Right by the seek step (10 with the default step, and Left mirrors
  Right), Shift+Left/Right 1 s, digits 0/2/5/9 -> 0/20/50/90%, Home -> 0, End -> a second before the end, Space and `K`
  play/pause, Up/Down and `=`/`-` volume by 0.05, `M` mute.

Two instrument lessons, both mine, both worth passing on:

- `D` first read as a dead key. It was not: the probe had pressed `/` earlier, which leaves focus in the library
  search box, and the app correctly ignores letter keys while you are typing in a field. Blur before every key press,
  and never read "nothing happened" as a verdict without checking where focus was.
- A 30-second clip cannot check "+30 seconds": at 15 s, "add 30" and "jump to the end" both land on the duration. The
  +30 and +60 rows need a source longer than 120 s, which is why the test builds a 200 s one rather than using a
  fixture.

The `?` row has a priority rule, and the list states it in its own neighbouring row (sc45: "? with a file open: next
sound preset"). Measured: with a file open and paused, `?` moves the preset (Bass boost -> Vocal) and the sheet stays
shut; with no file it opens the sheet. The test pins both, so a future change to that guard has to answer for the row
that documents it.

Not explained, and worth a round of its own: editing the Page Up row's sentence in `index.html` did not change what
the sheet displays - the page still showed the old words after the file on disk said otherwise. Either that row's
markup differs from the plain string I replaced, or the displayed list is built somewhere other than `#scBox`. A
documentation edit that never reaches the page is the same class of defect as a fix nobody receives, so it should be
pinned down rather than left as a shrug.

Test: `tests/round9791-documented-shortcut-rows-do-what-they-say.browser.cjs`. The round number is taken from the
current tip (9424) rather than my lane's 92xx, because the repo has moved past that range; the note stays in this
file so the lane's history still reads in one place.

## Round 9792 - the shortcut rows live twice, and the copy nobody edits is the one that ships

Chasing the loose end from 9791 (a row edited in `index.html` that never changed on the page). It was not the
service worker: every probe ran with `serviceWorkers` blocked. The mechanism is in the code. `app-1.<hash>.js`
carries its own translation table for the shortcut rows - `["#sc8", "<b>?</b>: show or hide this list", "<hindi>",
"<gujarati>"]` and 62 more - and writes them into `#scBox` and `#scHelpOverlay` on boot. So the English sentence a
person reads is the bundle's copy, and an edit to `index.html` is overwritten as designed.

Comparing the two copies row by row: 62 of 63 agreed, and the one that did not was the row 9791 had measured by hand.
`index.html` already said "?: show or hide this list (with no video open)" - the qualification that makes the row
true when a file is open, which is the very case where `?` moves the sound preset instead - and the page had been
showing the unqualified sentence, because the bundle rewrote it. A documentation fix had been sitting on disk,
unshipped, for as long as it took nobody to notice.

The fix and the guard, in one commit:

- the bundle's English entry for `#sc8` now matches `index.html`, and `scripts/vp-relink.cjs` renamed the bundle
  (`app-1.eb560e85b7.js` -> `app-1.1f949eb6b6.js`), repointed `index.html` and deleted the old file, because the
  bundle URLs are immutable and a returning visitor would otherwise keep the old copy for ever.
- `tests/round9792-the-two-copies-of-the-shortcut-rows-agree.test.cjs` compares the two copies row by row. It fails
  in either direction - a row only `index.html` carries, a row only the bundle carries - and on a differing sentence
  it names the row and prints both sentences, so the next person does not have to work out which copy wins.

Run failing first: against the unrepaired bundle it failed on `#sc8` and printed both sentences; after the fix it
passes on all 63 rows. The 9791 sheet test still passes against the relinked bundle, which is the check that the
rename did not leave the page pointing at a bundle that no longer exists.

## Round 9793 - a disabled control that looks enabled

A sweep of every disabled and aria-disabled control on a booted page: 112 of them. 105 are dimmed to opacity .45 by
the app's own rules, and the rest are native checkboxes and range sliders, which the browser itself draws faded - the
`#lcFollow445` checkbox is one, and it is measurably lighter with a grey fill than the same box enabled.

One was neither. `#folderSearch276`, the search box inside the "Browse media folder" card, is disabled until a folder
is picked, and its disabled render is pixel-identical to its enabled render: same white box, same border, same size
(the two screenshots were the same bytes). A person opens the card, reads "Search folders" over a box that looks
ready, clicks it and types, and nothing happens - no caret, no text, no word about why.

The cause is a rule that already exists and says the right thing: `#lp button:disabled{opacity:.45;cursor:not-allowed}`
from an earlier round whose comment reads "A disabled control in the card now reads as disabled". It covers buttons,
and this control is an input, so it escaped. The text-entry controls in the card take the same .45 now; checkboxes and
range sliders are left alone because the browser already fades them, and over-dimming a control that is already faded
would be the same mistake in the other direction.

Test: `tests/round9793-a-disabled-search-box-looks-disabled.browser.cjs`, failing first on the unpatched page ("a
disabled search box must not look ready ... this one is at opacity 1"), passing after the rule. It asserts the premise
first (the box exists, it is disabled, it has a box on screen), then that the disabled and enabled states differ, so a
later change cannot quietly make it look ready again.

## Round 9794 - the red finder test: the app was right, the expectation was stale

`tests/round9656-finder-rows-are-in-the-page-language.browser.cjs` was red on main before any lane's change, on
"the finder is really populated on the hi page (105 rows)". Decided by measurement, and it is the second of the two
possibilities: the finder is populated on the hi page, and the expected count drifted.

The drift is deliberate and has a name. Measuring the same page at points across two days: 1,889 rows at 53340bb8
(2026-12-14 19:28, the commit the test was written against), 1,870 at d3030f2a (2026-12-15 00:00), 106 from
b93ec205 - "Round 9114: the browse list shows each category's first forty, says how many are behind it, and reveals
them on a tap" (2026-12-15 02:37). Round 9114 capped every group at forty rows and put the remainder behind a row
that names it, so the DOM holds ~105 rows until that row is pressed. The catalogue itself is untouched: pressing
"Show the other 1762 in Features" and then "Show the other 5 in Cards" takes the list to 1,870 rows.

So the fix is not the number. The test now presses the reveal rows the way a reader does, asserts each press really
reveals more, and only then makes the claim it always meant to make - that the whole catalogue is populated and that
none of it is left in English. That is stronger than what it checked before: the 1,762 rows behind the reveal had
never been read by this test, and they are the ones most likely to be missing a translation. Measured after the
reveal on the hi page: 1,870 rows, zero English rows.

One wrong turn, worth recording because it is the third time this shape has caught me. My first probe seeded
`vp-prefs.v1` from an `addInitScript`, which runs on every navigation - so my "reload" put the language back to
English itself, and the app looked like it forgot the choice on every load. With the seed behind a `sessionStorage`
flag, so it runs once, the page boots in Hindi and stays in Hindi across a reload, and `savePrefs` writes the same
`lang` back. The app was never at fault. An instrument that re-arms itself proves nothing.

## Round 9794 - collision, test fix, filed after worker 2's 9794; no user-visible change

My 9794 (the finder test's stale count) shares its number with worker 2's 9794, landed at 1:11pm for the shortcut-key
guard. Two rounds cannot share a number: the ledger is how anyone knows what shipped and when. Main is not rewritten
to fix it - the collision is recorded here instead. My 9794 changed a test's expectation and one lane note, nothing a
person using the app can see.

From here the number comes from the shared list, not from my own last-used one: I check `tests/` and every lane note
for the number before I commit, the way I checked it for 9796 below.

## Round 9796 - the reveal row's number, measured in the states that could make it wrong

Round 9114's "Show the other N in Group" row is the one place a person decides whether to spend a tap on a promise,
so the number was measured against what the press actually delivers, group by group (the group's own count, not the
list total, because pressing a reveal row also removes itself):

- plain English page: "Show the other 1763 in Features" -> Features grew by exactly 1763; "Show the other 3 in Cards"
  -> Cards grew by exactly 3.
- with a feature row pinned: the pin leaves the group it came from, so the promise read 1762 and the press delivered
  1762. The count follows the rows, not a stale total.
- on the Hindi page: the promise read 1762 and pressing both rows took the list from 105 rows to 1,870, the whole
  catalogue, with no English row among them.

So the number is honest in each state I could put the page in. One thing to know when reading it: the list total
grows by one less than the promise, because the reveal row itself disappears in the same press. That is the row
counting the group, which is the useful reading, but a person comparing the two numbers will see the difference.

One observation I did not chase: after revealing everything, the catalogue totals the same 1,870 rows in English and
in Hindi, but the rows sit in different groups (English: sec 16, head 15, feat 1803, cardtitle 28; Hindi: sec 15,
head 16, feat 1802, cardtitle 29). Same total, so nothing is lost; it is worth knowing before anyone compares group
counts across languages and calls the difference a missing row.

## Round 9799 - the mutation rule, in both halves, with the measurements that taught it

A guard is only worth what its red state proves, and a green guard under a mutation is evidence of nothing until two
questions are answered in order.

1. Did the mutation land? Three of my first attempts did not, and each produced a PASS that looked exactly like a blind
   guard. The queue chip's lock glyph is written in the bundle as the escape `\uD83D\uDD12`, so replacing the literal
   character changed nothing; a `"vp-tour.v1",` string I removed matched the tour's own read rather than the reset
   list; and a sentence I tried to drift in index.html no longer matched the markup. The rule now: grep the file and
   print the count, or print the slice around the edit, before reading the guard's verdict.
2. Does the test drive that line? A mutation can land and still be answered elsewhere - worker 2 swapped the speed sign
   in the YouTube key handler and the guard stayed green because, with a local file open, the file player's own chips
   answer those keys and the line never runs. When a proven mutation leaves a guard green, the question is not "is the
   guard blind" but "does this test ever reach this line", and the answer is another mutation on the path the test
   actually drives.

Measured on my own guards this hour: round9791 broke when "]" was made to seek 20s instead of 30; round9792 broke on a
drifted sentence and again on a deleted row, naming the row and both sentences; round9793 broke when the dimming rule
was removed; round9656 broke when one Hindi translation was made English, which also proves the reveal path reads the
rows behind it; round9225 broke when "vp-tour.v1" left the reset list; round9229 broke when the escaped lock glyph
became the pin glyph; round9227 broke when `saveLib()` inside `togglePinQueue297` was replaced with `true`, so the pin
no longer survived the reload the test performs.

The other half of the same lesson, from worker 2: a fixture that is too small makes the test wrong rather than the app -
a two-second source means End correctly stays put, and an assertion written against "moved" then reads as a failure of
the app. My own seek rows use a 200-second source for exactly this reason.

## Round 9802 - 9220 settled: the sheet waits for the tour, and the core chunk is a different question

9220 went red on a tip where every lane had merged, on its second premise: `#a2hs.show` never appeared. Measured at
390x780 on an iPhone UA with `?a2hs=1`, in a clean browser:

- With nothing blocked the sheet does not appear at all while the welcome tour is up. Mark the tour seen and it appears
  at [12,557,366,211]. The sheet's gate is the tour, which round 9221 made it wait for - my own change, and the reason
  the guard broke without any lane touching the bar.
- With app-1 blocked and the tour seen, the sheet still appears, the bar sits at [98,424,195,127] (bottom 551), and the
  two do not touch. The guard's own question is answerable in exactly the state it was written for, so the premise was
  wrong, not the app.

One line fixes it: the test marks the tour seen before it loads. It passes on the current tip with the original
assertions intact - no overlap, no sheet button hit-tested to the bar, and the bar's Reload tappable.

Two things the measurement turned up that are not this round's to fix, both recorded rather than touched:

- With app-1 blocked, app-3 does not register either (`__vpBundlesOk9022` lists app-2, app-4, app-5), and three page
  errors say why: "T is not defined", "window.vpTrAdd is not a function", "Cannot read properties of undefined (reading
  'valid')". app-3 needs globals app-1 defines, so a phone that loses the core chunk also loses the local player card.
  That is a resilience question for whoever owns the bundle split.
- With app-2 blocked instead - the core ran, a chunk did not - the bar is up and the sheet is up, but the bar's Reload
  is not tappable: `document.elementFromPoint` at its centre returns `BUTTON.lp360-x`, the local player card's close
  button. The card is a popover, and the top layer paints above every z-index, so the bar's `z-index:99999` loses to it.
  A tap on the bar's only action closes a card instead. That is the same family as the original 9220 and needs its own
  round; the guard now prints a note when it sees it rather than asserting it.

## Round 9803 - the crash bar's only action was not tappable

Found while settling 9220: in the state where the core ran and a chunk did not (app-2 blocked), the crash bar was up and
its Reload was not tappable. `document.elementsFromPoint` at the centre of the Reload returned `BUTTON.lp360-x`,
`DIV.lp360-card`, `DIV#lp360`, and only then the bar: the local player card (`#lp360`, fixed, z-index 10010) painted
above the bar's 99999 there. A tap on the only thing the bar offers closed a card instead. The card is present from
load, and it covers the bar from about 3s on - the bar is tappable for its first second and not after.

The tempting fix, and why it is not the fix: put the bar in the top layer with `showPopover()`, which is the pattern the
shortcut sheet uses. Measured: the bar becomes a manual popover and reports `:popover-open`, and the Reload is still
covered, because the card is shown after the bar and the last surface shown wins. Any ordering trick breaks again the
moment a card opens later.

So the bar does not fight for the top. While it is up, the local player card is out of the way:
`body:has(#vpBootWarn325) #lp360{display:none}`. Of the two surfaces the card is the one a person can reopen and the bar
is the one that recovers a broken start, so in that moment the bar is the more urgent. Nothing is lost that a person
cannot get back with one tap.

`tests/round9803-the-crash-bars-reload-is-tappable.browser.cjs` drives the state that produced the mis-hit - app-2
blocked, `?a2hs=1`, the tour marked seen, four seconds after the bar appears so every card has finished arriving - and
asserts the hit test itself rather than a z-index: the card is not shown, and `elementFromPoint` at the Reload's centre
lands inside the bar. Failing first with the rule removed: "while the bar is up the local player card is out of the way".

## Round 9804 - a finder row takes you to the control it names

The finder's feature rows are finders: pressing one scrolls to the control and focuses it. Measured at 390x900 from the
top of the page, pressing "Volume full button" (`feat:#lpVol100Btn`) left the control 4,482px above the viewport, focused,
with nothing on screen. Two more rows did the same: "Restore one list from a restore point" (`feat:#restoreCard`) and
"Library search builder" (`feat:#searchBuilder487`). One defect, three rows.

What is actually happening, measured frame by frame after the pick: the document is 11,296px tall before it, 23,564px at
250ms, 18,580px from 750ms on - `#lp` grows by 12,267px (the local player's cards open) and `#study261` collapses by
4,984px - while the smooth scroll the jump starts runs until about 1,750ms. The scroll is chasing a target that is moving
under it, and it ends up where the control used to be.

Three failed attempts before the one that works, all worth recording:

1. A correction at 450ms and 1,200ms inside `focusTarget9103`. It never ran: I had put it inside the branch that handles
   disabled controls, so it only fired for controls that cannot take focus. A marker counter proved the code ran only
   after I moved it to the end of the function. Prove the code you added is on the path before reading its effect - the
   same rule as proving a mutation landed.
2. Correcting during the smooth scroll loses to the animation, which keeps going toward the position it was given.
3. Correcting once after the scroll stopped still left the control off screen, because the document height was still
   changing after the scroll had stopped.

The fix: wait until the page has genuinely stopped moving - the scroll position and the document height both unchanged
for 300ms - and only then scroll the control into view, once, with `block: "center"` so the result does not depend on
where the control's top edge happens to land. It also stands down if the person scrolls, taps or presses a key
themselves, because at that point the page is theirs.

The guard is `tests/round9804-a-finder-row-takes-you-to-its-control.browser.cjs`: it presses the measured row from the
state it was measured in at 390x900 and 1280x800, then presses every deep feature row at both viewports, and requires the
named control to be in view afterwards, naming the row and the measured position when it is not. Failing first on the
unpatched tree: "the row that names the Volume full button takes you to it at 390x900 (its top measured -3770 of 900)".
With the fix: 13 rows across two viewports, every named control in view.

## Round 9805 - what a finder pick opens, measured (no code change)

The round before this one made a pick land on its control by waiting for the page to stop moving. The question left
open was why the page moved 12,000px: whether a row for one volume button was opening every card in the player.

Measured at 390x900, from the top of the page, pressing the "Volume full button" row (`feat:#lpVol100Btn`):

- exactly one section grows: `#lp`, the section the control lives in, 526px -> 5,774px. Its body was already 5,582px
  and is unchanged; the section reveals its own content, it does not build new content.
- two sections shrink as another one opens: `#study261` 6,518px -> 2,102px and `#help` 526px -> 98px.
- no other section grows, no `<details>` opens (0 open before and after), and the control's ancestor chain contains no
  `<details>` at all. The 74 details on the page are untouched.

So the amount that opens is the section the control lives in, which is the amount it needs. The movement was that
section's own 5,582px of content plus the two sections closing, not a shotgun of every card. There is no behaviour
change to make here, and I did not invent one: the wait-for-quiet fix from 9804 is the whole fix.

What the measurement is worth is a guard, so a later change cannot quietly turn a pick into "open everything":
`tests/round9805-a-pick-opens-only-the-section-it-needs.browser.cjs` presses the measured row and requires that the
sections that grew are exactly the sections the control lives in, and that the control is in view afterwards. It fails
naming the sections that grew if a pick ever opens more than it needs.

One thing to know before trusting a height here: the same boot state does not always produce the same numbers. A first
probe booted with `#lp` collapsed at 518px and saw it reach 12,785px; the harness boot has `#lp` at 526px and it reaches
5,774px. Both agree on the shape - one section opens, its own content, nothing else - but a guard should assert the
shape (which sections grew), not an absolute pixel height, or it will be red on a boot state it never saw.

## Round 9806 - what a pick leaves behind for the keyboard

The half of the jump nobody had measured: after a pick lands, where does focus go, where does the next Tab land, and does
Escape or a second pick put the page back.

Measured at 390x900:

- picking a feature row ("Volume full button", `feat:#lpVol100Btn`) leaves focus on that control, in view at 412 of 720,
  and Tab goes to the next chip in the same card, also in view. Shift+Tab goes back. That half already worked.
- Escape after the pick changes nothing: same focus, same scrollY. Correct, there is no overlay left open.
- picking a *section* row (the Sections group, `sec:#ctl-speed`, "Speed") did not take focus at all. The page scrolled to
  the section and focus stayed on whatever the previous pick left focused - measured 4,519px above the viewport - so the
  next Tab started from an element the person could not see.

Two causes, and the second one only showed up after the first was fixed:

1. `targetOf9103` resolved `feat:`, `head:` and `cardtitle:` keys and returned null for everything else, so a section row
   had no target and `focusTarget9103` returned before doing anything. It resolves `sec:` keys now, taking the part after
   `#` so an absolute href and a bare hash both work.
2. Handing focus over at pick time was too early: a pick that is opening the section holding the target leaves the target
   without a layout box for a moment, and the old code returned on exactly that condition - which also skipped the
   round-9804 waiter, so nothing ever took focus. The boxless case now falls through to the waiter, which focuses the
   target once the page has stopped moving.

A third trap worth writing down: the target itself may be unable to hold focus even when it exists and is visible.
`#ctl-speed` is a `div` with `display:flex`, `visibility:visible`, `tabindex="-1"` and a height of 0, and calling
`focus()` on it leaves `activeElement` on the body - measured, with a focusin/focusout log showing no event at all. So
when the target cannot take focus, the nearest ancestor with an id and a real box takes it, which is the same handover the
disabled controls got in round 9117 (`#ctl-speed` -> `#controls`).

The guard is `tests/round9806-a-pick-leaves-focus-on-what-it-opened.browser.cjs`. It presses a feature row and requires
focus on that control, in view, then Tabs and requires the next stop to be visible; then presses a section row and requires
focus to be on that section or on the container that holds it, in view. Failing first on the unpatched tree: "picking a
section row leaves focus on that section (focus is on lpSpeed2Btn, not inside #ctl-speed)".

Bundle: app-4.ee0e66c70c.js -> app-4.cd34c2a822.js, relinked.

## Round 9807 - the second search in a row, and a landing rule

The last unmeasured thing in the jump seam. Measured at 390x900 on the tip after 9806:

- pick "Volume full button" (`feat:#lpVol100Btn`): focus on it, in view at 412, scrollY 6,260.
- pick "Downloader" (`sec:#dl`): focus on the section, in view at 164, scrollY 1,658, and `#study261` shrinks
  2,838px -> 1,366px as the page makes room.
- pick "Volume full button" again: focus on it, in view at 412, scrollY 4,788, and no section changes height - `#lp`
  stayed open across the detour.

So a pick leaves the section it opened open, the next pick lands and takes focus with it, and coming back does not rebuild
the page. Nothing to fix; `tests/round9807-two-picks-in-a-row.browser.cjs` holds it: three picks in a row, each leaving
focus on what it picked and in view. It prints `lpVol100Btn@411, dl@164, lpVol100Btn@412`.

Landing rule, from this round's collision: never land your copy of a shared file, land your change onto theirs. `index.html`
was relinked by two other lanes between my staging and my landing. Each time I reset it to `origin/main`, re-applied only my
one-line bundle rename, rebuilt the patch module against the new base, and landed. Keeping my copy would have reverted
`app-1.eec914159a.js` to a bundle those lanes had already replaced. `land.py` also refuses a tree that is not exactly at
the base, so the sequence is: reset the touched files to `origin/main`, pull, re-apply the change, rebuild the module, land.

## Round 9808 - a dropped note is counted out loud

The toast queue holds three waiting notes (`TOAST_CAP9263 = 3`) and drops the oldest waiting note that is not pinned when
a fourth arrives. Measured at 390x900 before this round, six notes a breath apart: the person saw "A first", "D fourth",
"E fifth", "F sixth" - "B second" and "C third" were never shown and nothing was said about them. The newest note winning
is right, feedback for the most recent action is the priority; losing the older ones in silence is not.

So the drop is counted and the next note that does show carries the count, in the app's own shape (the queue's existing
" - 2 were already in the queue, skipped" idiom): "D fourth - 2 earlier updates skipped". The clause is cleared as soon as
it is said, so it rides one note and not the rest of the burst.

Which shape: the clause on the next note, not a separate follow-up note after the burst. A follow-up note is a note, so it
can itself be dropped by the same cap, and it arrives after the person has stopped reading. The clause travels with a note
that is definitely being shown, and it is one line shorter.

Three languages, measured: English "D fourth - 2 earlier updates skipped", Hindi "C third - 1 पहले का अपडेट छूट गया",
Gujarati "C - 1 પહેલાનો અપડેટ છૂટી ગયો". The count is prepended and the phrase carries the singular/plural, which is the
shape the queue's existing skipped note already uses, so the number stays first in all three.

Guard: `tests/round9808-a-dropped-note-is-counted-out-loud.browser.cjs`. It fails on the unpatched tree with
"exactly one note says how many were skipped ([\"A first\",\"D fourth\",\"E fifth\",\"F sixth\"])", and passes with the fix,
asserting the count is the number dropped, that it rides the next note that shows, that it is said once, and that it is
said in Hindi when the page is in Hindi rather than falling back to English.

Bundle: app-1.5d7fcf6533.js -> app-1.404d6d44a0.js, relinked.

## Round 9809 - a copy chip with nothing to copy says so

Measured at 390x900 with no file open: pressed every copy control on the page, wrote a sentinel to the clipboard before
each one, and read the clipboard back after. 41 controls were reachable; 22 wrote nothing and raised no note at all - the
clipboard kept the sentinel and the press looked like nothing happened. The card already had the right answer twice over:
"Copy error state" says "There is no error to copy.", and the list copy paths already use "Nothing to copy yet.".

Fixed for the fifteen player-card copy chips that were silent - name, length, time left, size, type, percent, base name,
time and length, percent left, video size, aspect ratio, quality, position, file number, time left in seconds. They call
one helper that says the existing sentence, so no new vocabulary and no new translations. Measured after: all 30 player
copy chips either copy or say why, 14 copied and 16 said "Nothing to copy yet.".

Still silent, and reported rather than fixed: the seven list copy buttons that do nothing on an empty list - contCopyBtn,
plAllCopyBtn, copyQueueBtn, laterCopyBtn, favCopyBtn, favCopyRatedBtn, histCopyBtn. They are the same defect in another
cluster and each needs its own sentence about which list is empty.

Guard: tests/round9809-a-copy-chip-with-nothing-to-copy-says-so.browser.cjs. It presses all 30 player copy chips with
nothing loaded and requires each to copy or to say why, naming any that did neither. Red on the unpatched tree with the
fifteen listed by id.

A trap worth keeping: the harness page has no clipboard permission, so readText throws NotAllowedError and the test proves
nothing. p.context().grantPermissions(['clipboard-read','clipboard-write']) at the top of the test is what makes the
clipboard readable evidence rather than a mock.

Bundle: app-3.2b3d111717.js -> app-3.6d84c1f2e2.js, relinked.

## Round 9810 - the list copy buttons already say which list is empty

A correction to my own measurement in round 9809. I called seven list copy buttons silent because they wrote nothing to the
clipboard and raised no note. They do answer - in the card, not in a note, which is the better place for it - and my
instrument only watched `#vpToast`. Measured again at 390x900 with every list empty, each one writes its own sentence into
the library card's error line (`libError`) or the playlists card's line (`plMsg`), leaves the clipboard untouched and
claims nothing:

| button | says |
| --- | --- |
| contCopyBtn | Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here. |
| laterCopyBtn | Nothing saved for later yet. Load a video and tap Watch later. |
| favCopyBtn | No favourites yet. Load a video and tap Add to favourites. |
| histCopyBtn | Videos you play will show up here. |
| favCopyRatedBtn | No rated favourites to copy yet. Rate a video with the stars first. |
| copyQueueBtn | Queue is empty. Add links with Add to queue. |
| plAllCopyBtn | No saved playlists yet. (into the playlists card's own line) |

So nothing to fix here, and the guard is the point: `tests/round9810-an-empty-list-copy-says-which-list.browser.cjs`
requires each of the seven to name its own empty list in the card, to show that line rather than setting it while hidden,
to leave the clipboard alone, and not to claim it copied anything.

The instrument lesson, and it is the seventh tonight: a copy control answers on more than one channel. Watching the toast
alone finds silence where the app answered in the card next to the list, which is exactly where a person would look. Watch
the clipboard, the note and the card line together before calling a control silent.

## Round 9811 - 9098's numbers earn their reasons, and the PiP row says which reason it is

Three changes, all in the same seam: the stale exemptions in the 9098 guard, the counts that moved with them, and the one
row whose control went missing from the file-open pass.

What moved and why, measured rather than guessed:

- Four `feat:#vpToast` exemptions were stale. Round 9140 builds the note region at load, empty, so `#vpToast` is on the
  page from the start; the finder still lists all four rows ("Toast spring", "Toast timer line", "Glass toasts", "Tap a
  note to dismiss it") and they are containers now, not missing. Removed, with the reason written where they stood.
- `withFile.container` 590 -> 594, the same four rows arriving in that bucket.
- `withFile.checked` 319 -> 318 and `withFile.hidden` 567 -> 568. The control that moved is `feat:#lpPip`, found by
  walking the same file-open pass at the commit that set 319 (9b9fe6ea, round 9106) and at main, then diffing the checked
  keys: old 305, new 304, the only one gone being `feat:#lpPip`, with the two counts agreeing exactly. It moved because
  the chip is hidden when the open file has no picture to float (round 9805, lane 13) and that pass opens an audio file.

And the row itself: picking `feat:#lpPip` with an audio file open said "This one shows up only when it can be used." - the
generic line, which sends a person looking for a video they already opened. It now names the reason it can see, and the
two reasons are different, so it says which: "Picture in picture needs a picture - this file is audio only." when the
browser offers PiP and the file has no picture, "This browser does not offer picture in picture." when it does not. Both
sentences are translated (hi/gu) in the same table as the rest.

Guard: `tests/round9811-the-pip-row-says-which-reason-it-is.browser.cjs` opens an audio file, asserts the chip has no box
(the premise), picks the row and requires the note to name the picture and to not be the generic line.

Bundles: app-1.d0c910ab1b.js -> app-1.e6a2298064.js and app-4.cd34c2a822.js -> app-4.ae9daba7d2.js, both relinked.

## Round 9812 - the last row that did not answer to its control's words

9098 ended with one row still unfixed: `feat:#lpCopyBtn`, the player card's "Copy list" chip. Measured at 390x900 with a
file open: typing the chip's own words ranked six other rows and never this one -
copyQueueBtn, sc32, archCopyBtn394, contCopyBtn, laterCopyBtn, infoCopyBtn.

The cause was the row's words, not the control's: the row was labelled "Copy your picked local files" with keywords
"copy selected local files list names sizes clipboard share note whatsapp music folder". A person reading the chip types
"Copy list", and that phrase was nowhere in the row. The row carries the chip's own words now (label unchanged, keywords
start with "copy list") and ranks fifth for them.

`STILL_UNFOUND` in the 9098 guard is empty, and the guard still asserts it in both directions, so a row that stops
answering fails there rather than slipping in behind a count. Measured after: "195 checked at boot, 318 with a file open
and 89 select options, 0 still to fix".

Bundle: app-4.ae9daba7d2.js -> app-4.09fb9b0c41.js, relinked.

## Round 9940 - pressing every key the sheet lists

The shortcuts sheet lists 64 rows and 90 individual keys, and nothing checked that pressing one does what the row says.
Measured at 390x900 with an audio file open: every key pressed in turn, watching the video's paused state and time, the
volume, the mute flag, the playback rate, the loop flag, fullscreen, the scroll position, the note and the DOM. Every key
did something except one.

`C`, which the sheet describes as "subtitles on / off", changed nothing and said nothing. The handler tries the own-subtitle
chip, then the track toggle, then falls through to "not handled" when the file has no text tracks - which is exactly the
state a local audio file is in. It says the app's existing sentence now: "No subtitle file is loaded for this file. Load
one, and its lines appear over the video."

Two things this sweep cannot judge, and they are the next round rather than a fix:

- Keys whose effect needs a state this sweep does not create: `N` (next in queue) needs a link open, and `A` / `B`
  (loop points) read as silent with the file paused. Each needs either a state in the sweep or a sentence saying when it
  applies.
- The other direction, not measured at all yet: handlers the sheet does not list. A key that works and is undocumented is
  the same seam from the other side.

A parsing trap for whoever picks this up: the sheet's `<b>` elements hold more than one key ("Left / Right", "0 - 9"),
so a sweep must split on "/" and on " or " and skip ranges like "0 - 9", which are not keys.

Guard: `tests/round9940-the-subtitle-key-says-why.browser.cjs` opens an audio file, asserts there are no tracks and no own
subtitle file, presses C and requires a note that names the subtitles.

Bundle: app-1.cba36d34dc.js -> app-1.b0e5cea77d.js, relinked.

## Round 9941 - the other direction: which keys the sheet does not list, and what a press sweep cannot see

Reading the handler's own key table instead of pressing keys: the keydown chain compares against 76 distinct keys and
every one of them is in the sheet. The only key it mentions that the sheet does not is Enter, and that mention is a guard
clause - "if the focus is on a button and the key is Enter, leave it to the button" - not a shortcut. The sheet's odd row,
"Next end", already says in its own words that it is a button in the loop box with no key of its own. So the reverse
direction is clean: no undocumented shortcut and no documented key without a handler.

Two corrections to round 9940's sweep, both the same lesson one panel further along:

- A and B are not silent. Pressing A sets the loop point and the loop box says "A 0:01"; X clears it with "Loop cleared".
  The sweep watched the video, the note and the DOM but not the loop box's own line.
- S is not silent. With three files loaded, pressing it flips the chip from "Shuffle: off" to "Shuffle: on" and back. The
  sweep had one file, where the chip is disabled and the key correctly falls through, and it never watched the chip's own
  label.

What a press sweep cannot settle on this page, named with the state each needs rather than called silent:

| key | state it needs |
| --- | --- |
| pipe | a subtitle file, and it opens a file picker this harness cannot drive |
| colon | the same subtitle row |
| Y | an own-subtitle file loaded, to have something to turn on |
| Home / End | a position away from the start; the harness fixture is three seconds long |
| comma / full stop | a frame step larger than the player's readout step, which a three-second file cannot show |

A guard over the whole sheet is therefore not worth building in a lane: its exemption list would be longer than its
assertions, and a guard that mostly exempts has stopped being a guard. The narrow guard that is on main - the C sentence
from round 9940 - is the part that was worth pinning.
## Round 9942 - the keys the sweep called unmeasurable, given their states

Round 9941 named five keys as unmeasured with the state each needed. Four of them are measured now, and all four work:

- `Y`, own subtitles: loaded a subtitle file through the app's own `#lpSubFile`, then pressed Y twice. The visible chip
  `#lpSubOff` goes "Subtitles: on" -> "Subtitles: off" -> "Subtitles: on" and its aria-pressed flips with it. The hidden
  `#subOff314` does not move, which is why a sweep watching that one chip saw nothing.
- `|`: the pipe key clicks the subtitle file input. Counted a click on `#lpSubFile` itself: one per press.
- `:`: the colon key clicks the file picker. Counted a click on `#lpFile`: one per press.
- `R`, "loop on / off": with a local file open it toggles the file's own loop - `#lpLoopFileBtn` goes aria-pressed false ->
  true -> false and `lpVideo.loop` follows. It does not touch `#lpRepeatBtn` (the queue's repeat-all) or a link's loop, and
  neither of those exists with a local file open, so that is the right surface for the key.

Two instrument notes worth keeping, both the same shape as the earlier ones:

- A note lasts 1200ms. Reading the note 350ms after the second press shows the first press's words, so R looked like it
  said "Repeat file: on" while turning the loop off. Measured again with 1600ms between presses, the state is the proof
  and the words are gone by then. Watch the state, not the note, when two presses follow each other.
- A chip can be present, labelled and hidden at the same time: `#subOff314` reads "Own subtitles: on" while hidden, and
  the chip a person actually sees for that state is `#lpSubOff`. Watching the first one made Y look dead.

Still named and not measured: `Home` / `End` and the frame-step keys, which need a fixture longer than three seconds.

## Round 9943 - the last five sheet keys, with the states they need

Round 9941 named these as unmeasured because a three-second audio fixture cannot show them. With a 120-second video and a
subtitle file, every one works:

| key | state | measured |
| --- | --- | --- |
| Home | 120-second video, playhead at 60s | 60 -> 0 |
| End | the same | 60 -> 119, a second before the end, as the sheet says |
| full stop | the same | 60 -> 60.033, one frame at 30fps |
| comma | the same | 60 -> 59.967 |
| Y | a subtitle file loaded through the app's own input | the visible chip #lpSubOff flips "Subtitles: on" -> "Subtitles: off" -> "Subtitles: on" |
| pipe | the same | one click on #lpSubFile per press |
| colon | a file open | one click on #lpFile per press |

That closes the sheet: every key the shortcuts list documents has now been pressed in a state where it can act, and the
only one that needed a fix was C (round 9940), which said nothing when it had nothing to switch.

The fixture is the point: `ffmpeg` testsrc2, 120 seconds, the same recipe the seekbar test uses. The frame step is 0.033s
and the harness's own fixture is three seconds long, so a shorter file cannot show either the frame keys or a position for
Home and End to move from - which is why they were named rather than called silent.

Guard: `tests/round9943-the-last-sheet-keys-with-the-states-they-need.browser.cjs` builds the 120-second video, walks the
four navigation keys from 60s, then loads a subtitle file for Y and counts the two chooser clicks.

## Round 9944 - a regression of mine, found by reading the clipboard, and the guard that missed it

Round 9809 made fifteen file-dependent copy chips say "Nothing to copy yet." when there was nothing to copy. It said that
sentence **always**: the patch replaced each chip's guard instead of adding to it, so the line became

    if (!f || !f.name) { lpNothing9809(); return; }   // what it should be
    { lpNothing9809(); return; }                      // what landed

Measured on the tree before that round (29bcb8e6^, served explicitly from a worktree) against main: the old tree copies -
"Copied: Owned steps.wav", "31.3 KB", "audio/wav" - and main said "Nothing to copy yet." to all three with a file open and
"Selected files (1)" on screen. So this was mine, not an old defect.

Two things made it survive a round and a half:

- The guard I wrote for 9809 checked one direction only: with nothing loaded, every chip must copy or say why. A chip that
  says why in both states passes that guard. It now checks the other direction too - with a file open, the five file chips
  must copy the name, the size, the type, the base name and the file number, and must not say there is nothing to copy.
- The old-tree comparison I first ran through `round538-harness` proved nothing, because the harness serves the repo it
  lives in rather than the worktree it is launched from. The check only became evidence when it used its own static server
  pinned to the worktree path. Any "before" measurement in this lane has to name the server it used.

The repair restores each chip's own guard from the pre-9809 text: `!f || !f.name` for the name and base name, `!L` for the
five length-dependent ones, `!v.videoWidth` and friends for the video-size ones, `!f || typeof f.size !== "number"` for the
size, and the local-file-index check for the file number.

Bundle: app-3.288624af21.js -> app-3.343e8a5443.js, relinked.

## Round 9945 - what the clipboard holds, read back

Four promises a copy chip makes in three words, measured at 390x900 by reading the clipboard after each press:

| case | result |
| --- | --- |
| a name with an emoji, Arabic and Chinese | copied exactly, character for character |
| copy twice in a row | the second press copies the same fresh text, not the first press's |
| a list with no filter | every row, numbered, with its link: 20 lines for 10 rows |
| a list with the filter "Video 3" | 2 lines - the filtered row only, agreeing with the card's own "Showing 1 of 10" |

Two things that made the filter case measurable at all:

- The list keeps every row in the DOM and hides the ones the filter drops, so counting rows in the DOM says 10 either
  way. The card's own count line ("Showing 1 of 10 · Queue 1") is the sentence a person reads before pressing Copy list,
  so the clipboard is compared with that, not with the DOM.
- The queue cannot hold 10,000 rows - it caps at 50 - so the "10,000 rows" case cannot arise there. Ten rows seeded
  through `vp-library.v1` in the shape the app stores (`{hist, favs, later, queue: [{id, title}]}`) is what the copy has
  to agree with.

Guard: `tests/round9945-the-clipboard-holds-what-the-chip-promised.browser.cjs`.

## Round 9946 - the queue at its cap

A cap is where an off-by-one lives, so it is measured through the app's own paste panel rather than by seeding a store.
At 390x900, pasting 51 links:

- the toast says "Added 50 to the queue."
- the panel line says "Added 50 to the queue. 1 skipped (not a YouTube link, already queued, or queue full). 1 link kept
  in the box - make room..." - so the person is told what did not go in, and the link is kept.
- the store holds 50.
- Copy list holds 100 lines for those 50 rows, "1. vid00000000" through "vid00000049" - every row, nothing truncated.

Nothing is dropped silently at the boundary.

Also measured, and not reachable through the app: a store that already holds more than 50 rows. Seeded with 55, the card
renders 50 and Copy list copies those 50, so the copy agrees with the card; the five extra rows are invisible and
unmentioned, but no path in the app creates that store. Recorded rather than fixed, because a fix would mean either
rendering more than the cap or telling the person about rows the app itself will not show.

Guard: `tests/round9946-the-queue-cap-and-what-the-copy-holds-at-it.browser.cjs`.

## Round 9947 - the smallest phone

Three checks on every visible, tappable control at 320x568 and at 568x320, on the page as it boots:

| check | 320x568 | 568x320 |
| --- | --- | --- |
| page scrolls sideways | no (scrollWidth 320 in a 320 viewport) | no (568 in 568) |
| controls painted over at their centre | none of 1,021 | none of 1,020 |
| controls smaller than 24x24 | none | none |
| controls 24 to 43 | 111 | 205 |
| controls 44 or more | 910 | 815 |

So the page passes all three at the smallest size: nothing is unreachable, nothing is covered, and no target is under the
WCAG 2.5.8 floor of 24 by 24. The 24-to-43 band is the app's own choice of density - it is counted and bounded in the
guard rather than asserted to zero, because the app's 44px rule applies to some controls (the sleep pill's own buttons)
and not to the compact rows.

Two instrument notes, both of which changed the answer:

- The first run reported three covered controls - the sleep pill's buttons - and a 16x8 one among them. They are not
  defects: `#sleepPill` is `opacity:0; pointer-events:none` until it is showing, so they are neither visible nor
  tappable. A coverage walk has to drop anything an ancestor has made untouchable, or every hidden overlay reads as a
  collision.
- Pairwise rectangle overlap is not a usable measure here: it reported 690 "overlaps" at 320, almost all of them
  containers that share a band with their own children or with an unrelated absolutely positioned row. Hit-testing the
  centre of each control - "does the thing I would tap actually receive the tap" - gave 3, and then 0 once the
  untouchable ones were excluded.

Guard: `tests/round9947-the-smallest-phone-reaches-every-control.browser.cjs`.

## Round 9948 - the smallest phone with data on it

The boot-page sweep of round 9947 measured 1,021 controls. With a file open, a seeded library (queue, favourites, watch
later, history), every section expanded and every details opened, the same three checks at the same two sizes:

| | 320x568 | 568x320 |
| --- | --- | --- |
| controls | 1,980 | 1,979 |
| page scrolls sideways | no | no |
| painted over at the centre | 1 | 0 |
| under 24x24 | 4 | 5 |
| 24 to 43 | 245 | 388 |
| 44 or more | 1,731 | 1,586 |

What the four and five small ones are, measured rather than assumed:

- two inline links in a paragraph ("Read YouTube's official help", "Listening help card"), 191x16 and 118x16. Inline links
  inside a sentence are the explicit exception in WCAG 2.5.8, so they are not targets in that sense.
- `#ctTargets513` (13x24) and `#ccJoin501` (22x24) are checkboxes whose tappable surface is the label that wraps them, not
  the box.
- `#lpZoom` in landscape is 268x44 in portrait but 502x16 at 568x320 - the zoom slider is the one control that comes out
  under the floor at a real size, and it is worth its own round rather than a footnote.

The single covered control is `#loadBtn` under `#vpToastClose` while a note is showing. That is the note floating above
the page by design, and it is transient; recorded, not treated as a defect.

## Round 9949 - the small phone on a touch screen, and a correction to 9947 and 9948

Both earlier sweeps ran with Playwright's default fine pointer, which is not the pointer a phone has. With
`hasTouch: true, isMobile: true`, `@media (pointer:coarse)` matches and the app's own padding rules apply - and the
control I was about to fix was never broken:

    #lpZoom, desktop pointer, 568x320   502x16     <- what I reported
    #lpZoom, touch, 568x320             502x44     <- what a phone gets
    #lpZoom, touch, 320x568             268x44

The app pads every slider by 14px a side under `@media (pointer:coarse),(max-width:520px)`, which is the rule that makes
a 10px track grabbable. A fine-pointer emulation never sees it. That is the third time this seam has been about the
instrument rather than the app, and it is now written down as the first thing to check before calling a touch target
small.

Re-measured on a touch screen, with a file open, a seeded library and every card expanded:

| | 320x568 | 568x320 |
| --- | --- | --- |
| controls | 1,980 | 1,977 |
| sideways scroll | none | none |
| covered at the centre | #loadBtn under the note's close button while a note shows | none |
| under 24x24 outside the exceptions | none | none |
| 24 to 43 | 224 | 191 |
| 44 or more | 1,752 | 1,782 |

The exceptions are named in the guard rather than filtered quietly: an `<a>` inside a paragraph (the WCAG 2.5.8 inline
exception) and an `<input>` inside a `<label>` (the label is the tappable surface).

Guard: `tests/round9949-the-smallest-phone-on-a-touch-screen.browser.cjs`, which asserts the coarse pointer first, so a
run that emulates the wrong pointer fails instead of passing quietly.

## Round 9950 - the app's media queries, each in its own state

The page carries 56 media queries over eleven feature families (comments stripped; one apparent query was prose inside a
comment and is not a query at all). Ten emulable states were measured, and every one of them both matched and moved the
app:

| state | measured |
| --- | --- |
| prefers-reduced-motion: reduce | a chip's transition-duration is 0s (no-preference: 0.16s, 0.2s, 0.2s) |
| prefers-color-scheme: dark | page background rgb(19, 16, 18) (light: rgb(244, 241, 239)) |
| forced-colors: active | chip border becomes the system colour, rgb(0, 0, 0) |
| prefers-contrast: more | chip border darkens to rgb(63, 57, 60) |
| pointer: coarse / fine | both match when emulated with and without a touch screen |
| hover: none | matches on a touch screen |
| orientation: landscape | matches in a 568x320 viewport |

The rule that matters from tonight is inside the guard: it asserts the emulation matched before it measures anything, so a
run that emulates the wrong pointer or the wrong scheme fails instead of quietly reporting the app healthy.

States the page has no rule for, recorded rather than fixed:

- `prefers-reduced-transparency: reduce` - two rules are written for it and Chromium reports the feature unsupported, so
  they never apply here. They are Safari-only code, which is fine as long as nobody counts them as coverage on Chrome.
- `print` - one rule. The page prints as it is drawn, which for a player with a fixed bottom dock and floating pills is
  worth a look before anyone prints it.
- `prefers-color-scheme` has two rules and the dark theme is driven by the app's own setting, not by the system scheme -
  measured: the dark scheme reaches the page background, so the two rules are the parts CSS owns.

Guard: `tests/round9950-every-media-query-applies-in-its-state.browser.cjs`.

## Round 9970 - viewport units and text scaling

The page is built on rem: 468 rem lengths against a handful of px ones, and it never overrides the root font size. So a
reader who sets their browser font to 20px gets a page 25% larger, and 24px gives 50%. That state had never been
measured. It is now, on the home screen and in the finder, at 16, 20 and 24px, and on a 320px-wide phone at 20px:

- the root font size really is the one that was set (asserted first, so a run that fails to change the browser font fails
  instead of quietly measuring 16px)
- no visible text is clipped by a box that did not grow, and none is truncated
- the page never scrolls sideways
- chips grow with their text (44px at 16px root, 51px and 83px for the two that carry more words at 24px root)
- the finder list shortens but never strands rows: the last row is reachable by the list's own scroll at every root

Viewport units are the part a headless browser cannot measure: with no browser chrome, vh, svh and dvh all resolve to the
same height, so the difference between them is invisible here and the choice between them has to be asserted from the
source. The page has 33 dvh declarations against 17 vh ones, so dvh is the convention and the vh ones are leftovers. Three
of them are in this lane's surfaces and are now dvh:

- `.vp-pal-list{max-height:46dvh}` - the finder's list cap
- `#vpPal[open]{padding:12dvh 16px 16px}` - the finder's top offset
- `.sc-help-card{max-height:80dvh}` - the shortcut sheet's card cap

On a phone the URL bar makes vh the large viewport, so a sheet capped in vh is taller than the area a person can see, and
its bottom sits under the bar. Left alone and reported instead, because they belong to other lanes: `.pl-pop` 70vh,
`.pl-more-menu` min(70vh,480px), `.lp-video` 60vh and its gallery siblings at 48 and 70vh, the car mode's 30vh and
clamp(96px,30vh,140px), and one `body{height:100vh}` in a stage stylesheet. The two `100vh` fullscreen rules in landscape
are correct as they are: a fullscreen element should fill the layout viewport.

Guard: `tests/round9970-text-scaling-holds-at-20-and-24px.browser.cjs`. It sets the browser's own font size through the
protocol rather than overriding a stylesheet, so it measures the setting a person actually changes.

## Round 9981 - who owns the vh left in the other lanes

Round 9970 left the other lanes' vh alone and listed it. This is the ownership, so the list has one home:

- `.pl-pop` (70vh) and `.pl-more-menu` (min(70vh,480px)) - worker 10
- `.lp-video` (60vh) with the gallery's 48vh and 70vh, and the car mode's 30vh and `clamp(96px,30vh,140px)` - worker 13
- the two `100vh` landscape fullscreen rules (`html.vp-land-lp #lp` and `html.vp-land-on.vp-land-yt #playerSlot`) - nobody,
  because they are correct: a fullscreen element should fill the layout viewport
- `body{...height:100vh...}` in app-1's `openPip()` - nobody, and it is not the large-viewport problem either. That
  stylesheet is written into the Document Picture-in-Picture window's own document, not into the app's page: the window is
  created by `documentPictureInPicture.requestWindow({width:380,height:170})` and its body should fill that window
  exactly. There is no URL bar inside a picture-in-picture window for vh to be larger than, so vh and dvh are the same
  height there and the declaration is the right one.

## Round 9982 - a disabled control that looks enabled

The script disables 290 controls by id. 262 of them are buttons or chips, and the stylesheet dims those (`.btn:disabled`,
`.chip:disabled`, `#lp button:disabled`, and the per-card rules for the car mode, the speed chips and the calendar). The
other 28 are inputs, selects and fieldsets, and eleven of those had no rule at all.

Measured, one control at a time, read twice - once enabled, once disabled - for opacity and cursor:

- identical in both states, so they look editable and do nothing: `acMix448`, `ctAnchors513` (a fieldset), `dualTiming499`
  (a fieldset), `emThreshold564`, `fdThreshold446`, `slRow566`, `wsBin576`, `wsBit588`, `wsClassPick593`, `wsFrame590`,
  `wsWindowPick591`
- already dimmed, so they were left alone: `ctShift513`, `exTimestampDuration860`, `exTimestampOffset859`,
  `galReviewNext494`, `mediaResumeClear347`, `wsGainMatchMode783`, `wsHeadroomTarget782`
- the selects dim through their own rule (`select:disabled` at .6, and two cards at .7), so they were not touched either

Every one of those eleven is a real state, not a forced one: the waveform controls are disabled until an analysis has run,
the effect and silence thresholds until there is a capture, the alignment anchors and the bilingual timing fieldset until
the card has something to work on.

The fix is one rule, next to the local-file card's own:
`input:disabled,textarea:disabled,fieldset:disabled{opacity:.45;cursor:not-allowed}`
A fieldset dims its whole group at once, which is the state those two cards mean. `.45` is the app's existing disabled
value for chips and for the local-file card, so nothing looks out of place next to it.

Guard: `tests/round9982-disabled-controls-look-disabled.browser.cjs`. It reads each control twice and fails when the two
readings are identical - the direction that matters, because a check that only looks for a dimming style passes on a
control that never dims.

## Round 9983 - the disabled inventory from the other side

Round 9982 counted what the script disables. This is the other direction, and it has two answers.

Measured first: nothing on the page looks dead and still takes a tap. Walking every interactive control on the home screen
and in the finder, multiplying the opacity of the control and all its ancestors, and hit-testing the centre of each one
below .6 effective opacity, the same four come up both times - `#toTop` and the three sleep-pill buttons. All four are
`pointer-events:none`, all four hit-test to something else, and none of them is on screen: they look dead because they are
dead, which is the correct state, not a defect.

The second question - which controls the stylesheet dims but the script never disables - cannot be answered by the
instrument that did the first inventory, and saying so is the useful half. The id scan sees 290 controls, all disabled
through `$("id").disabled` or `getElementById("id").disabled`. Seven dimming rules cover cards whose controls are never
disabled that way: `#vpCar287 .car-btn:disabled`, `#actCalCard .ac-nav .chip:disabled`, `#speedChips .chip:disabled`,
`#rushSpeedChips .chip:disabled`, `#dwellCard432 .dwell-action432:disabled`, `.dl-chk input[type="checkbox"]:disabled` and
`.pl-addcur select:disabled`. Reading that as "seven dead rules" would be wrong: the script also disables whole collections,
and app-1 alone carries 491 `.disabled =` assignments, including `forEach(function (b) { b.disabled = ... })` and
`forEach.call($('mxAct').children, function (b) { b.disabled = ... })`. A control turned off by a collection has no id in
the scan, so the rule that dims it looks unused.

The limit, written down so nobody deletes live CSS on the strength of an id scan: to prove a dimming rule dead, the walk
has to run on the live DOM - every element matching the selector, asked whether it is ever disabled - not on the list of
ids the script names.

## Round 9984 - which of the seven dimming rules actually fire

Round 9983 said the seven per-card dimming rules could not be judged from an id scan. This reads the live DOM at boot
instead: how many elements each selector matches, and how many of those the app has already disabled.

Live, and now asserted so a later sweep cannot delete them:

- `#actCalCard .ac-nav .chip` - 2 chips, 1 disabled at boot (`acNext`, the next-day chip before a day is chosen)
- `#dwellCard432 .dwell-action432` - 8 actions, all 8 disabled at boot (the card disables its actions until a target is
  picked), and all 8 dim through the rule
- `.pl-addcur select` - 1 select (`plPick`), disabled at boot, because there are no saved playlists yet

Measured and left open, with the state each one needs:

- `#vpCar287 .car-btn` - 0 elements at boot. The car card is built later (the id appears 54 times in app-1), so the rule
  cannot apply until that card exists; the state to hold it in is car mode entered.
- `#speedChips .chip` - 8 chips, none disabled at boot, and no write in the source names them; the only writes that could
  reach them are collection loops, which the source cannot exclude. The state is a speed change while media is loading.
- `#rushSpeedChips .chip` - 3 chips, none disabled at boot, same shape. The state is rush mode on with nothing to rush.
- `.dl-chk input[type="checkbox"]` - 57 checkboxes, none disabled at boot, and no write in the source names them. The state
  is a download card with a transfer running.

So three of the seven are live and four are unresolved rather than dead: none of them can be called dead on the evidence
this round produced, which is the point - the earlier id scan would have said all seven were unused.

Guard: `tests/round9984-dimming-rules-that-actually-fire.browser.cjs`. It asserts the three live rules still match a
control the app disables and that the control is actually dimmed, and it prints the four unresolved counts so a later round
can see them move.

## Round 9985 - the finder's empty state, measured

An empty state is a state a reader meets, so it has to say what happened, say it once, say it to a screen reader too, and
not pretend something happened. The finder's three states, each asserted:

- open, nothing typed: 106 rows and no empty state
- a query that matches nothing: no rows, exactly one visible `.vp-pal-empty` carrying "No matches.", and the polite status
  region `#vpPalLive` carrying the same words - so the message is announced, and the copy a reader sees is one copy, not
  the same sentence printed twice
- Enter on that empty list: the finder stays open and nothing claims to have opened anything; the announcement still reads
  "No matches."
- a query of spaces: falls back to the whole list instead of claiming there are no matches
- a query that matches: the counter reads "40 of 102 match. Keep typing to narrow it."

Two numbers worth writing down, because they look like a contradiction and are not: the unfiltered list is 106 rows, and a
one-letter query reported "40 of 1841 match". The default list is the sections a reader can jump to, while search runs over
the whole index behind them - every control, not just the sections - so the total in the counter is the number of matching
entries in that larger index, and the leading 40 is the number of rows the list will show.

Guard: `tests/round9985-finder-empty-state-says-what-it-is.browser.cjs`.

## Round 9986 - the library's empty states, and the one that says nothing

Measured on a fresh device, so the library is genuinely empty:

- the search box: typing anything shows one visible message, "Nothing saved yet to search. Play or save a video first."
  That is true for this state and it names a next step, which is what an empty state should do. `#libSearchMsg` carries
  `role="status"`, so it is announced as well as shown.
- the scope chips: tapping Queue, Playlists, Favourites, Watch later, Archived or History on the empty library produces no
  message at all. `#libSearchMsg` stays empty and hidden, `#libListMsg` stays empty, and no rows appear. A reader taps
  "Favourites" and the page says nothing - it does not say the list is empty, and it does not say what would fill it.

That is the defect class this lane looks for, in its quietest form: not a wrong sentence, a missing one. The search box
already has the right sentence for the same underlying state ("Nothing saved yet to search. Play or save a video first."),
so the fix is not new copy, it is making the scope chips say the same kind of thing about their own scope - "Nothing in
Favourites yet" rather than silence.

Left unfixed in this round on purpose: the copy lives in the library card's script (app-1), and bundle landings are going
through a guard that is red for reasons outside this lane. The measurement and the shape of the fix are recorded here so the
next round starts from the evidence rather than repeating the walk.

## Round 9987 - an empty scope now says which scope is empty

Round 9986 found the gap: on an empty library the search box says "Nothing saved yet to search. Play or save a video
first.", but tapping Queue, Playlists, Favourites, Watch later, Archived or History produced no line at all. The message
line was set only when there was a query - `libSearchMsg.textContent = q ? ... : ""` - so the no-query case was silence.

The fix uses the sentence the app already had rather than new copy: when no query is typed and the chosen scope holds
nothing, the line reads "Nothing in <scope> yet." for the scope the reader just pressed, in the same `role="status"` region,
so it is announced as well as shown. Measured after the change, one chip at a time on a device that has never saved
anything: Queue, Playlists, Favourites, Watch later, Archived, History each produce their own line, one visible copy, and
the chip that was pressed is the one that is `aria-pressed`.

The scope name comes from the pressed chip's own text rather than a second list of names, so it is the words the reader is
looking at, in their language, and it cannot drift from the buttons. The existing `libScopeEmpty8443()` decides emptiness,
which is the same test the query case already used - so an empty scope and an empty search result now agree about what is
empty, instead of one speaking and the other staying silent.

Guard: `tests/round9987-empty-scope-says-its-scope.browser.cjs`. It fails on the old build at the first chip ("the library
says something after the tap, instead of nothing") and passes on this one.

Two things the gate taught this round, both worth keeping:

- A new literal `T()` key fails `tests/round373-trcoverage.test.cjs` unless it has a Hindi and a Gujarati row. The first
  version of this fix built the sentence from two fragments, `T("Nothing in ")` and `T(" yet.")`, and the gate refused it
  for exactly that reason. The app's own convention is one key with a `{n}`-style placeholder and `.replace(...)`, the way
  "Showing " and " of " are *not* used elsewhere for a sentence with a noun in the middle - so the fix is one key,
  "Nothing in {list} yet.", with both translation rows.
- Fragments are also wrong for Hindi word order: "Nothing in " + "Queue" + " yet." reads as the English order, while the
  Hindi sentence puts the list name first. One key with a placeholder lets each language put the name where it belongs.

## Round 9988 - read the bundle name from index.html, never glob the directory

Round 9987 lost ten minutes to its own prep script. The script picked the app-1 file with a glob over the worktree, and a
stray bundle from an earlier manual relink was still sitting there untracked, so the prep named that file as the round's new
bundle while index.html pointed at a different one. The patch would have committed a bundle nobody loads and left the real
one behind.

The rule: the bundle a round carries is the one index.html's own `src="app-1..."` names, both before the edit and after the
relink - read it out of index.html, do not glob the directory. A directory listing contains every bundle any earlier attempt
left behind, and a glob's order is the filesystem's, not the page's. After the relink, assert the new name differs from the
old one before building the module; if it does not, the relink did not run and the round is not ready.

## Round 9989 - car mode: the buttons look live, take a tap, and say nothing

The first of the four dimming obligations, driven rather than guessed. `#carBtn287` opens `#vpCar287` as a dialog with six
`.car-btn` controls - previous, minus ten, play, plus ten, next, and exit car mode - and with nothing loaded not one of them
is disabled, so `#vpCar287 .car-btn:disabled` never applies in that state.

Measured with an empty queue: pressing next, previous and plus ten each produced no message at all. The toast element still
held the unrelated low-end-mode notice, so the taps changed nothing and said nothing, while the three controls looked fully
live. That is the same defect as the library's silent scope chips, one screen further in: not a wrong sentence, a missing
one, attached to a control that invites the tap.

Two facts, one fix: the stylesheet already has the disabled style for these buttons, and nothing sets the attribute. So the
fix is not new CSS - it is marking the transport controls disabled when there is nothing to act on, which both dims them and
stops the tap that says nothing. Recorded rather than fixed because it is a bundle round and the run ended before it could
be driven, tested, relinked and landed properly; the state, the measurement and the shape of the fix are here so the next
round starts from evidence.

## Round 9990 - correction: the car stage's refusal is shown and announced, and 9989 was wrong

Round 9989 reported that the car stage's transport controls "look live, take a tap and say nothing". The first half stands
and the second half is false. The refusal is there, in two places, and the instrument that missed it was mine.

Measured, one button at a time with nothing loaded, in the stage itself:

- the visible hint line under the buttons - `.car-hint`, the one that normally reads "Big controls for the road. Escape or
  the button below closes." - changes to "Nothing is playing yet - start a video first." for about 2.6 s, then goes back
- `#carNow287`, a screen-reader-only `role="status" aria-live="polite"` line, carries the same words, so it is announced
- that happens on next, previous, forward and play - all four, not just the ones that seek

Why 9989 got it wrong: it read `#vpToast`, the page's own toast, and the car stage does not use the toast. `sayIdle8702()`
writes into the stage's hint element through `say553()` and into its own status line, so the page toast never changes and a
probe watching only the toast sees silence. That is the instrument lesson from 9949 in a new dress: the question was "did
the app say anything", and the instrument answered a narrower one - "did the page toast change" - then reported the
narrower answer as the wider one.

What 9989 got right, and what is left open: with nothing loaded, none of the six car buttons is disabled, so the disabled
style added for the one-file case never applies in that state. Whether the transport controls should be disabled rather than
refusing is a design question, and this round does not decide it - the refusal works, and a driver who taps gets a sentence
that tells them what to do.

Guard: `tests/round9990-car-mode-refusal-is-shown-and-announced.browser.cjs`, which reads the visible hint, the polite status
and the hint's return to its own sentence, so a later round cannot call this silence again.

## Round 9991 - the toast queue keeps order, and says what it dropped

Three measurements on surfaces the lane had not opened, all clean, all now guarded.

Toasts. The box is one line, not a stack, and it holds at most three queued updates. Five fired in a row: Alpha, Charlie,
Delta and Echo appeared in the order they were fired, and Bravo - the one the cap dropped - was disclosed in the next line
the reader saw, "Charlie three - 1 earlier update skipped", rather than vanishing. That is the honest shape this lane looks
for: a message nobody is told about is the same defect as a copy that claims to have written and did not.

Finder ranking. Twelve real labels typed exactly - Sound, Speed, Quality, Saver, Loop A-B, Listening help, Share & save,
Moments, Notes, Downloader, Local file, Library - each put that row first. Ranking does what a reader expects of it.

Match highlighting. The finder does not highlight the matched substring: a row is one plain `span`, and there is no `mark`,
no highlight class and no bolded fragment anywhere in the dialog, for a query as short as "cop" or as long as "Copy time".
Recorded as a fact rather than a defect - ranking already tells a reader why a row matched, and adding highlighting is a
feature, not a repair.

Guard: `tests/round9991-toast-queue-says-what-it-dropped.browser.cjs`. It drives the page's own toast function, samples the
box until the queue drains, and asserts three things together: the disclosure line appears, it names the right number, and
the messages that did appear came in the order they were fired.

## Round 9992 - the speed-chip dimming rules style a state the app never enters

Two of the four dimming obligations from 9984 are now settled, and not by finding the state: by proving there is none.

`#speedChips .chip:disabled` and `#rushSpeedChips .chip:disabled` both set opacity and pointer-events, so the design expected
a disabled speed chip. Measured: eight speed chips and three rush chips, none disabled at boot, and none disabled at any
point while a local file loads (sampled every 400 ms through the load, which is the state a chip would plausibly be disabled
in). Read from the source: no code writes `.disabled` on a speed chip, and no collection loop that touches chips sets it
either - the only reference in the bundle is a reader, `if (chip && !chip.disabled)`, which is what is left of a path that no
longer exists.

So the two rules are unused. That is not a defect a reader meets - a rule for a state that cannot occur costs nothing - but it
is worth recording twice over: a future sweep must not read the rule as evidence that the chips are meant to be disabled and
"repair" the missing writer, and a future round that does want a disabled speed chip has to add the writer deliberately.

Guard: `tests/round9992-speed-chips-are-never-disabled.browser.cjs`. It records the fact rather than requiring it: the chips
exist, and the state the rules style is absent at boot and through a load. If a later round gives them a real disabled state,
that guard fails and the note above it is where the reason goes. The load half needs a local fixture and says so in its own
output when the fixture is not there, rather than passing quietly.

## Round 9993 - every finder row either resolves to a control or expands the list

The finder carries 106 rows on a fresh device, each with a `data-key` of the form `kind:payload` - `act:`, `sec:`, `head:`,
`cardtitle:`, `feat:`. A row whose payload no longer resolves is a row that cannot act: the reader picks it, the finder closes,
and nothing happens. That is the pinned-row-that-points-at-nothing defect one step earlier, and it is worth holding for all
106 rather than for the one row a round happens to touch.

Measured: 104 keyed rows resolve to a real element - the payload as a selector, as `#id`, as `[id=...]`, as `[data-key=...]`,
or as a plain id. The other 2 carry no key at all: they are the "Show the other 1763 in Features" and "Show the other 3 in
Cards" rows, which are actions rather than targets, and clicking one really does add rows - 106 to 1868.

Two things this instrument had to get right, both learned the hard way in the same run:

- the payload is not always a selector. `sec:#ctl-sound` carries a `#`, `act:themeBtn` does not, so a sweep that treats every
  payload as a selector reports 50 dead rows that are all fine. The first pass of this round did exactly that, and the number
  it produced was wrong in the direction that looks like a big find.
- a row with no key is not a broken row. The expanders have no target by design, so the guard asserts their class instead -
  a keyless row has to be a `vp-pal-more` row, or the row is genuinely dead.

Guard: `tests/round9993-every-finder-row-resolves.browser.cjs`.

## Round 9994 - the ratchet's window was counting a comment as a missing guard

The desk's sweep found `tests/round7433-library-toast-ratchet.test.cjs` red: 165 guarded library toasts against a floor of
167. Read as "two more claims lost their guard". It was not that.

Two sites had dropped out of the ratchet's window, and neither had lost anything:

- the channel feed's claim (round 10024 inserted three comment lines between its save and its toast) kept its
  `if (okLib7437_1 !== false)` guard, but the toast is now four lines below the save, and the window was the save plus the
  next two lines. A comment between a save and the claim it guards is not a missing guard, and the window now skips
  comment-only lines while still stopping after the next two real ones.
- the playlist sort's claim moved from `saveLib()` to `savePlaylists()` with its guard intact (`if (okPl9824 !== false)`),
  which is a correction - playlists are their own store - and not a library site any more.

Widening the window then exposed the two sites that really were unguarded, which is the part worth having:

- the history-file import (line 38176) wrote `saveLib(); renderLib(); refresh();`, threw the result away, and then claimed
  "Imported from history file N" - so a refused write still announced the import, describing rows the device never stored.
  It now reads the result, puts the rows back out of the list, and names the refusal with the sentence the other write
  paths already use.
- the bookmarks import (line 44009) set `msg.textContent = "Bookmarks added: N"` whether or not the write landed. It now
  reads the result, removes the ids this import added, repaints, and names the refusal.

After the change: 379 save sites, 172 guarded, 0 unguarded, 5 classified reasons. The floor stays 167 and is now met with
headroom, so the number did not move - the two claims did.

## Round 9995 - the sentence guard read the sentence by its whole wording

`tests/round9536-the-sentence-quotes-the-label-you-see` was red on "the sentence row is in the translation table". The label
had not moved: both `#lpSubBtn` rows still read "Load .srt / .vtt / .ass / .ssa / .lrc file" and its Hindi and Gujarati
counterparts, and the sentence still quoted each of them. What moved was the sentence's tail - round 8826 reworded "row above
takes it up to 2 MB" to "row takes it up to 2 MB", because the line is not always drawn above the row - and this guard found
its sentence by its whole wording, so a rewording that left the invariant intact read as a failure.

The guard now reads the sentence by what it is about: a row that opens with the button's own quoted words and mentions the 2 MB
limit. Its tail may be reworded freely; the quoted label inside it may not drift from the button. That is the property the
round was written for, and it is now the property it tests.

Checked that the guard still bites: with the Gujarati sentence's quoted label altered in memory, it fails with "the Gujarati
sentence quotes the Gujarati button", naming the drifted sentence. A guard for this class that cannot fail would be worse than
no guard at all.

## Round 9996 - pinned finder rows keep their order, and a pin acts on its own target

The lane's open question was "a pinned or recent finder row no longer resolves". Measured on a device with nothing saved:

- three rows pinned in order - Sound, Speed, Quality - are stored in that order (`["sec:#ctl-sound","sec:#ctl-speed",
  "sec:#ctl-quality"]`), listed under a Pinned heading in that order, and still in that order after a reload
- every pinned row keeps its `kind:payload` key, so it is the same row it was pinned from rather than a copy that lost its
  target
- picking the Speed pin closes the finder and marks the target's section with the app's own `pulse` class, the same
  treatment a searched row gets. The control inside that section stays collapsed either way, which is why the pin path is
  not a second behaviour to fix
- a pin whose key no longer resolves is dropped from the list rather than drawn as a row that does nothing

One instrument lesson: my first reader for the Pinned group returned an empty list while a plain dump of the same dialog
showed the three rows, because it tracked the heading by a loose text match and then lost the flag on the next node. The
guard now walks the dialog once, in document order, and takes what follows the heading that starts with "Pinned" - the same
walk the dump used, so a change in the heading's extra text cannot silently empty the list.

Guard: `tests/round9996-pinned-rows-keep-order-and-act.browser.cjs`.

## Round 9997 - the toast guard knew only the singular

Running the lane's own tests against main caught this one, not a code change: `round9991-toast-queue-says-what-it-dropped`
failed with "a dropped update is disclosed rather than vanishing", and the line it could not see was

    Charlie three - 2 earlier updates skipped

The app's sentence is singular for one and plural for more - "1 earlier update skipped", "2 earlier updates skipped" - and the
guard's regex only knew `earlier update skipped`. It passed every run where the box was empty at the start and exactly one
message was dropped; it failed the first time an ambient notice was already in the box, because then the cap dropped two and
the disclosure used the plural.

The regex now takes both forms. Verified twice: once with the box empty (1 skipped, singular) and once with the ambient
low-end notice in the box (2 skipped, plural), both green.

The lesson is the round: a guard that has only ever run under one condition is not known to hold under the other, and the
cheapest way to find that out is to run the lane's tests on main rather than only the test the round touches.

## Round 9998 - which pointer state each of this lane's guards asserts

The desk's 8572 found that the stylesheet hides sizing behind `(pointer: coarse)`, so a mouse-driven harness measures the
mouse branch. The coarse-only rules that actually change size are two: `.q-mv` and `.q-grip` at 40-44px under
`(hover:none) and (pointer:coarse)`, and `#actCalCard .ac-d` at `min-height:44px` under `(pointer:coarse)`. Three more
coarse rules also carry a `(max-width:520px)` or `(max-width:700px)` branch - `details>summary`, the sliders' padding and
`#secAllBtn` - so a 390-wide run already enters those through the width.

Audited this lane's eleven guards for size, tap-target, hover, drag and long-press assertions:

- `round9970-text-scaling-holds-at-20-and-24px` is the only one that asserts layout. It now runs six cases - four with a
  mouse pointer (16, 20 and 24px root at 390 wide, and 20px at 320) and two with a touch pointer (20 and 24px at 390) - and
  each case asserts the pointer emulation matched before it measures anything, so a run that fails to emulate fails instead
  of quietly measuring the mouse branch again.
- the other ten assert presence, state, opacity, counts or text: `round9982` reads opacity and cursor, `round9984` counts
  disabled elements, `round9985`, `round9987` and `round9990` use `height > 1` only as a visibility test, and `round9991`,
  `round9992`, `round9993` and `round9996` assert text, order and keys. None of them depends on the pointer state.
- `round9950` was already pointer-aware by design: it emulates coarse and fine and asserts both matched.

Measured across the two pointer states at 390 wide, the chips are the same size - 44/46/44/44/44/44/44/73 at 20px root and
44/51/44/44/44/44/44/83 at 24px - because the coarse-only rules land on the queue's move buttons and the activity calendar
rather than on chips. That is worth knowing before anyone reads a chip measurement in this harness as a phone measurement.

## Round 9999 - the elements behind round 9998's "chips are the same in both states"

Round 9998 said the chips measured the same in both pointer states. That sentence is only true of the elements it measured,
so here they are by id, at 390 wide with a 20px root, mouse pointer and touch pointer side by side:

| id | label | fine | coarse |
| --- | --- | --- | --- |
| `palBtn` | Search | 44 | 44 |
| `installBtn` | Install app | 46 | 46 |
| `simpleModeBtn` | Simple mode: off | 44 | 44 |
| `carBtn287` | Car mode: off | 44 | 44 |
| `langBtn` | हिंदी | 44 | 44 |
| `themeBtn` | Theme: Auto | 44 | 44 |
| `secAllBtn` | Collapse all | 44 | 44 |
| `queueBtn` | + Add to queue | 73 | 73 |
| `queueNextBtn` | + Play next | 73 | 73 |
| `pasteBtn` | Paste | 44 | 44 |

The coarse block does change sizes elsewhere, and those elements were not in this sweep: `.q-mv` and `.q-grip` (the queue's
move and grip buttons, 40-44px under `(hover:none) and (pointer:coarse)`) and `#actCalCard .ac-d` (`min-height:44px` under
`(pointer:coarse)`). So both readings stand and they are about different elements - "chips are the same in both states" must
not be read as "the coarse block changes nothing".

Open for a later round, not done here: when w3's file-import pattern lands in the shared harness note, the one-line reason
this lane's guards are pointer-aware belongs beside it - an assertion that cannot fail when the state is wrong is not an
assertion about that state.

## Round 10000 - sorting: what this harness can and cannot measure

Sorting is the last item on this lane's list that has no guard, and this round records why rather than pretending otherwise.

What the harness can produce: rows added from the link box while offline. They carry an id and nothing else -
`{"id":"aaaaaaaaaaa","title":""}` - because the title comes from the network, which the harness does not have.

Measured with three such rows added out of alphabetical order (ccc, aaa, bbb):

- the A-Z chip leaves the order exactly as it was and says nothing
- the length chip leaves the order exactly as it was and says nothing

Both are silent no-ops, and both are honest about it in the only sense that matters here: the app never claims it sorted.
But the state is not a real one - a person adding a link offline gets a row that is named by its id until a title arrives -
so this is a boundary of the instrument, not a defect to fix. A guard that asserted "A-Z sorts untitled rows" would be
pinning behaviour nobody wants.

What a real sorting guard needs is a seeded library: rows with titles and durations, which means a backup import with a
known schema. That is a round of its own, and it should start by reading the import path rather than by inventing a store
shape - the same rule as round 9988's bundle name, one layer down.

Until then this lane's sorting item stays open and named, and the rest of the lane's guards are green on main.

## Round 10001 (w5): sorting, measured on a queue that has titles

Round 10000 recorded a boundary rather than a defect: rows added offline carry `{id, title: ""}`, both sort chips are
silent no-ops on them, and the toast never appears. That is the instrument, not the app - a queue of untitled rows has
nothing to order by.

The way past it is the app's own backup import. A file with three titled rows (`{queue:[{id,title}...], favourites:[]}`)
goes through `#libImportFile` -> `parseBackupSecurity` -> preview -> `window.vpConfirm`. Two things a harness has to do:

* set `window.vpConfirm = async () => true` **before** `setInputFiles`; without it the confirm never resolves and nothing
  merges
* `setInputFiles` navigates (`location.reload`), so the test awaits `p.waitForNavigation` and then `__vpMainOk325`
  again. Seed once, behind a flag - an init script that re-seeds every navigation makes a working import look broken.

Measured on that seeded queue (390x844, English):

| step | queue (`vp-library.v1`) | what it said |
| --- | --- | --- |
| after import | `Zebra, Apple, Mango` | - |
| A-Z chip | `Apple, Mango, Zebra` | toast "Queue sorted: A to Z" + Undo (Alt+Z); chip relabels "Sort: A to Z" |
| length chip | unchanged | `#libError`: "Lengths are learned once a video plays here - at least 2 known lengths are needed to sort." |

So the sort works on rows that carry titles, and the length chip refuses for the true reason when the file carried no
durations. The guard asserts the order, the toast, the relabel, and - the negative side - that the refusal leaves no
claim of a sort behind it.

Open, handed to the desk (same path, not fixed here): an import that merges rows can still end on "That file could not
be read. Use a backup file made by this app." The rows are in the store; the sentence says the file was unreadable.
The import handler is one `try` around the whole merge, and its `catch` sets that sentence, so a throw in any later
section (settings restore, ledger, practice loops) reports the file unreadable after the queue already landed. A file
with no rows imports cleanly, so the throw only happens when rows are merged.

## Round 10002 (w5): the length chip, on lengths a backup really carried

Round 10001 found that a queue row's own `dur` is dropped by the import - the merge rebuilds `{id, title, pin, why}` - so
a seed with durations in the queue imports as rows with no length and the chip correctly refuses. The field question is
answered: `queueRowDur` reads `infoCache[id].dur`, then `lib.hist[].dur`, then the row's own `dur` on queue/favs/later,
and the import keeps only the last of those three from a file.

Where a backup does carry a length is its history. The export writes `history: lib.hist.map(...)` with `dur` floored onto
each row, and the import rebuilds it (`lib.hist.push(o)` with the same fields). So a file with three queue rows plus a
history row for each is the state a phone is in after those videos were played here, and it is the state the length sort
is for.

Measured (390x844, English), seed `Zebra 300 / Apple 120 / Mango 600`:

| click | queue | said |
| --- | --- | --- |
| shortest first | `Apple, Zebra, Mango` | toast "Queue sorted: shortest first" + Undo; chip "Sort: shortest first · after current"; no refusal line |
| longest first | `Mango, Zebra, Apple` | toast "Queue sorted: longest first"; chip "Sort: longest first · after current" |

The guard also pins the provenance: after the import the queue rows themselves carry no `dur` (`[null, null, null]`), so
nothing in the test rests on a field the import would have to keep.

Answer to the desk's question about `notIncluded`: it names offline shelf copies and nothing else, and that is honest -
learned lengths do travel, inside the history rows the export already writes and the import already rebuilds. Nothing in
the export sentence needed changing.

## Round 10003 (w5): what a sort's Undo leaves behind

Both sort chips offer an undo in the toast ("Queue sorted: A to Z" + "Undo (Alt+Z)") and both relabel themselves to the
sort they applied. The length chip's mode is remembered in `vp-qsort5648.v1`, so the chip's claim outlives the page. The
place those two meet is the undo: after Alt+Z the order is back, and a chip still claiming a sort - now, or after the
next reload - would be a label with no effect behind it.

Measured (390x844, English), queue seeded through the backup import with history lengths:

| step | queue | chips | said |
| --- | --- | --- | --- |
| seed | `Zebra, Apple, Mango` | "Sort A to Z" / "Sort by length" | - |
| A-Z | `Apple, Mango, Zebra` | "Sort: A to Z · after current" | "Queue sorted: A to Z" + Undo |
| Alt+Z | `Zebra, Apple, Mango` | back to "Sort A to Z" | "Queue restored" |
| length | `Apple, Zebra, Mango` | "Sort: shortest first · after current" | "Queue sorted: shortest first" |
| Alt+Z | `Zebra, Apple, Mango` | back to "Sort by length" | "Queue restored"; `vp-qsort5648.v1` back to `{}` |
| reload | unchanged | still "Sort by length" | - |

So the undo withdraws the claim as well as the order, and the remembered mode is cleared rather than left to be repainted
after the next reload. No defect found on this path; the guard is here so a future chip that forgets to withdraw its label
fails instead of shipping.

## Round 10004 (w5): what each sort chip says when there is nothing to sort

A one-row queue cannot be sorted by either chip, and each refuses for its own reason: the A-Z chip needs rows with
titles, the length chip needs rows with lengths. Two failures a sort test cannot catch - a chip that refuses with the
other chip's sentence, and a chip that refuses while relabelling itself or leaving a "sorted" toast behind, which reads
as a sort that happened.

Measured (390x844, English), one titled row seeded through the backup import:

| click | `#libError` | order | chips | toast |
| --- | --- | --- | --- | --- |
| A-Z | "Need at least 2 videos with known titles after the current one to sort." | unchanged | unchanged | unchanged |
| length | "Need at least 2 more videos after the current one to sort." | unchanged | unchanged | unchanged |

Both sentences are true for their own chip, and neither refusal moves anything. The guard asserts the absence of the
other chip's word ("titles") in the length refusal, so the two sentences cannot quietly merge into one.

## Round 10005 (w5): the queue progress bar follows the queue

The queue carries a slim bar above the list with a count ("0 / 3") and a fill that advances as the queue does; its own
comment says it is hidden while the queue is empty. Three ways that claim can be false, none of them caught by a sort or
filter test: an empty queue that still shows the bar, a bar claiming progress nobody made, and a denominator that stops
following the queue.

Measured (390x844, English), seeded through the backup import and then emptied through the rows' own Remove chips:

| state | `#qProg` | `#qProgTxt` | fill |
| --- | --- | --- | --- |
| empty | hidden | - | - |
| three rows, nothing played | shown | "0 / 3" | 0px |
| one row removed | shown | "0 / 2" | 0px |
| all rows removed | hidden | - | - |

The interesting one is the last: emptying the queue hides the bar again instead of leaving "0 / 0" on screen, and the
count at three rows reads "0 / 3" rather than "1 / 3" while nothing is playing. No defect found; the guard pins both.

## Round 10250 (w5): Q, in the state it is documented for

The keyboard list says "Q to find it in the queue", and the feature's own note says an empty queue answers that and a
video that is not in the queue answers "Not playing from the queue - here it is." But Q was wired only inside the player's
key handler, which returns early when no video is loaded:

    if (e.ctrlKey || e.metaKey || e.altKey || (!lpActive319 && (!iframe || controls.hidden))) return;

So with a queue and nothing playing - the state a person is in while looking through their queue - the documented key did
nothing at all. Measured before the fix: pressing Q on a three-row queue produced no toast, no scroll and no ring.

Fixed by a document-level handler beside the existing S and D ones, with the same rule about typing in a box, and it
stands aside when a local file or a link video is open so the player's handler keeps the key there.

| state | before | after |
| --- | --- | --- |
| three rows, nothing playing | nothing | "Not playing from the queue - here it is." |
| typing in the library search box | q typed, nothing | q typed, nothing (unchanged) |
| empty queue (fresh page) | nothing | "The queue is empty." |

## Round 10260 (w5, queue progress component): the bar is the target for what Q does

The queue's progress strip was read-only: `role="img"`, a count ("0 / 3"), a fill, and nothing to press. The one thing a
person wants from it - where the playing video sits in a long queue - was reachable only by knowing the Q shortcut that
round 10250 fixed. It is a button now.

What changed:

* `#qProg` is `role="button" tabindex="0"` in the page, not `role="img"`
* `.qprog` carries `min-height:44px`, a pointer cursor, a hover background and a `:focus-visible` outline
* click, Enter and Space call `qFindPlaying()` - the same code path as Q, so the queue is scrolled and the row rung, and
  the queue itself is still never changed
* the accessible name is `T("Find the playing video in the queue") + " (" + txt + ")"`, with Hindi and Gujarati rows, and
  it is repainted on a language change through `__relang`

Measured (390x844), three titled rows:

| state | measured |
| --- | --- |
| rest | `role=button`, `tabindex=0`, height 44px, `cursor:pointer`, no hover background |
| hover | background `rgba(127,127,127,.12)` |
| keyboard | takes focus, one `:focus-visible` rule with an outline defined |
| press | click and Enter both answer "Not playing from the queue - here it is." |
| languages | en "Find the playing video in the queue (0 / 3)", hi "\u0915\u0924\u093e\u0930 ... (0 / 3)", gu "\u0a95\u0aa4\u0abe\u0ab0 ... (0 / 3)" |

The test fails on the tree before this round (`role="img"`), which is what makes it a round rather than a note.

## Round 10262 (w5, bulk-pick component): the first pick lands, the count is announced, the chip is a target

Three measured defects in the bulk-pick panel, all on the tree before this round.

**The first pick was lost.** With pick mode on and a fresh panel, the first click on a pick chip did nothing: capture
listeners showed the click reaching the right chip, the chip's box unchanged at top 442 / height 30 through pointerdown,
mousedown, pointerup, mouseup and click, `aria-pressed` still false and the count still "Tap videos to pick them.". The
row's own open chip behaved the same, and every pick after the first worked. `qPicked` matched rows by object identity
(`lib.queue.indexOf(it) >= 0`) while a render replaces those objects, so the first pick was pruned away by the repaint its
own click caused. The membership test is by id now (`qPickHas`), in the toggle, in the prune and in the decorate pass.

**The count was silent.** `#qPickCount` carried no role and no aria-live, so the one piece of feedback the panel exists to
give changed silently for anyone not looking at it. It is `role="status" aria-live="polite" aria-atomic="true"` now, and
its sentence was already translated.

**The chip was 30x30.** Every other control in this queue holds the app's 44px. `.q-pick-box{width:44px;min-width:44px;
min-height:44px}` - min-height alone left it at 30x44, so the width has to be stated.

Measured (390x844), three titled rows, English then Hindi:

| step | result |
| --- | --- |
| panel opens | role=status, aria-live=polite, aria-atomic=true, "Tap videos to pick them." |
| chip | 44x44 |
| first click | "1 picked", and the clicked row is the row that shows the tick |
| second click | "2 picked", picked rows [true, true, false] |
| Hindi | "2 \u091a\u0941\u0928\u0947" and the region is still a status region |

The test fails on the tree before this round at `the count is a status region: null`, and would fail at the first-pick
assertion and the 44px assertion behind it.

## Round 10263 (w5, queue progress component): the count is announced when it changes

Round 10260 made the bar a button whose accessible name carries the count ("Find the playing video in the queue (0 / 3)").
That helps when someone reaches the bar, and it does nothing when the number changes: a button's name is not announced just
because it changed, so the queue advancing - the one moment the count matters - was silent to a screen-reader user.

A quiet status region inside the bar carries the same count now: `#qProgSr`, `sr-only`, `role="status"`, `aria-live="polite"`,
`aria-atomic="true"`, written from the same `txt` that paints the visible count.

Measured (390x844), three titled rows then one removed:

| step | region | visible |
| --- | --- | --- |
| three rows | "0 / 3", 1px wide | "0 / 3" |
| one removed | "0 / 2" | "0 / 2" |

The region is 1px wide, so nothing new appears on screen, and the test asserts it matches the visible count at both steps
so the two cannot drift apart.

## Round 10264 (w5, toast component): the toast announces the whole sentence

`#vpToast` was `role="status"` with `aria-live="polite"`, so a note is announced - but with no `aria-atomic` a reader is
allowed to announce only the part of the region that changed, and a note that replaces another can be read as a fragment.
The app's own sr-only regions already set `aria-atomic="true"` (the queue progress region from 10263, `switchLive431`), so
the toast was the odd one out. One attribute, on the element the toast code creates.

Measured (390x844, English): at boot and after a real toast - which recreates the element - `role=status`,
`aria-live=polite`, `aria-atomic=true`, and the region holds the whole sentence. The test fails on the tree before this
round at `the whole sentence is announced, not a changed fragment: null`.

## Round 10265 (w5, queue row component): no pair of row chips is tighter than its neighbours

Measured on the tree before this round (390x844, three rows), every chip's box read from the live DOM:

| line | chips | gaps |
| --- | --- | --- |
| 1 | open 324x60, then Remove 70x44, Lock 44x44, Play next 76x44, Favourite 44x44, Rename 44x44 | 8px between each pair |
| 2 | Drag 44x44, Move up 44x44, Move down 44x44 | **4px** between each pair |

So all nine targets held 44px, and the destructive one - Remove - was not the crowded one: it has 8px on its right and
starts its line. The thin pairs were the reorder trio, where a slip moves a video to the wrong place rather than deleting
it. Polish, not a defect, but a row whose spacing changes halfway is a row with no rule.

`.q-move{gap:8px}` gives the whole row one spacing. After it, every adjacent pair on both lines measures 8px (min gap 8px
across three rows), which the guard asserts along with the 44px floor. The screenshot of a row was inspected before the
round was called done: five chips on the first line, three on the second, even spacing on both.

## Landing two rounds as a stack (round 8934)

`land.py` can land two rounds as two commits on one branch, with one gate, one pull request and one merge. It is opt-in, so a
fault in it cannot reach a single-round landing:

```
python3 scripts/land.py --stack --branch w4/two-rounds --base <sha> \
  --round /tmp/round-a.json --round /tmp/round-b.json --no-prep --no-watch
```

Each `--round` file names its own round - `message_file`, `title_file`, `body_file`, `files`, `patch`, `delete`, `test`. What to
know before using it: it is **capped at two rounds**, because one red guard refuses every round in the stack where a single
landing loses one; the rounds must **touch different files**, because each commit is built from the working tree, which holds the
final content; every module is **regenerated against the final tree**, because the gate reads whole-file hashes against the tree
that gets committed; and the proof **names every commit**, so `git merge-base --is-ancestor` has to pass for each of them. If the
stack path fails at any point, land the rounds one at a time and say so - do not retry the stack.

**Until the sequential build lands, the same-file rule has an interim form.** Every lane appends its own section to its own
lane-note file, so in any lane two rounds share a file and a stack cannot be used as it stands. A lane whose two rounds both
belong in one lane-note file puts the whole lane-note section in the second commit and says so in both messages, so the pair
still leaves one record.

## A stack's rounds each carry their own prep (round 8939)

A stack no longer builds every commit from the working tree. Each round carries its own `prep`, which produces that
round's tree, and the landing reads the bytes of the files that prep produced right there. That is what lets two
rounds share a file - both halves of one lane note, say - because the first commit is built from the bytes as they
were after round one, not from the final tree. Without the snapshot the first commit would carry the second round's
work, with both commits verified and both tests green.

## A stack's gate reads the last round's module (round 8939)

The gate runs once, on the final tree, so the module it reads is the one generated after the last prep. A round-one
module declares round one's tree and would fail preflight against the final tree by construction. Each round's own
module exists for replaying that round alone, and the two are never interchangeable.

**What a stack costs.** A stack's marginal cost is whatever its preps have to do - about a second when they append a section to
one note, about twenty when they regenerate a patch module over three files - while the saving is fixed at one gate and one
merge. Measured on two landings: 29 s for a two-round stack whose preps append a section, against 28 s for the single-round
landings either side of it, and 47 s for a pair whose preps regenerate a module over three files.

**Status of the shared-file case: unproved.** The landing that claimed it (8939/8940) had round one's commit carrying round
two's section, because a refused first attempt left both rounds in the tree and the idempotent preps then did nothing. Round
8941 adds the two refusals that make that impossible to repeat: a stack refuses unless the working tree is clean against the
base before the first prep runs, and a round whose prep leaves a named file byte-identical to the previous snapshot is
refused, because its commit would carry the other round's work. The case is proved once a stack lands from a genuinely clean
start and the first commit's blob is read back without the second round's text.

## Two of the stack test's checks read the source rather than run it (round 8942)

The clean-tree precondition fires on the landing's own dirty tree, so two of the stack test's checks assert what the
source says rather than what a run does: the byte-identical refusal, and that the commits are built from the snapshots.
That limit is worth more on the page than another green check, because a lane reading a green suite should know which
of its checks are reading code and which are running it. The refusal itself is proved by the clean-tree landing the
next section records the procedure for.

## What a shared-file proof has to read back (round 8943)

A stack that claims two rounds share one file is proved by reading the FIRST commit back, not by the landing printing two
shas: `git show <round-one>:<path>` must carry round one's section and must not carry round two's. Both commits
verified and every test green is exactly what the silent failure looked like on 8939/8940, so the proof is the blob
and nothing else.

## Round 10270 (w5, search box): what the search box says at each of its three states

The library search filters the queue as you type and the line beside it reports what it found. Measured (390x844, English),
three titled rows:

| state | `#libSearchMsg` | visible rows | queue |
| --- | --- | --- | --- |
| no query | "" | 3 of 3 | 3 |
| match "Zeb" | "Showing 1 of 3 \u00b7 Queue 1" | 1 | 3 |
| no match "zzz" | "Nothing matches. Try another word." | 0 | 3 |
| cleared | "" | 3 | 3 |

No defect found. The empty state is the one that matters - a filter that finds nothing says so rather than leaving a blank
list that looks like lost data - and clearing the query brings every row back. The line is `role="status"`, so the change is
announced; that was measured rather than assumed, and it is why this is a guard rather than a fix.

**A round's keys, including `prep`.** A `--round` file may carry `message_file`, `title_file`, `body_file`, `files`, `patch`,
`delete`, `test` and `prep`. `prep` is a shell command that produces that round's tree; without it the round is built from the
working tree, which is why a stack refuses a dirty tree and why two rounds that share a file need a `prep` each. The dirty-tree
refusal names the files it means, untracked ones included - a probe file left in the tree counts, and that is what costs a lane its
first two attempts if it reads the refusal as being about tracked changes only.

## A restart takes /tmp and leaves /home/sandbox (round 8948)

A sandbox restart wipes /tmp and leaves /home/sandbox. A worktree built in /tmp is gone and has to be rebuilt; one built in
/home/sandbox/vp is still there with its git config, and the vault token under /home/sandbox/.vault survives with it. The
same restart takes any background process and any shell variable, which is why a held-lock probe has to sit in the same
call as the landing it contends with rather than being started for a later one.

## The desk setup script is parameterised, so run it rather than rebuilding by hand (round 8949)

A fresh worktree needs three things that a restart takes: the git identity and signing key, acorn for the gate, and
playwright for a browser test. The setup script restores all three and hardcodes nothing - VP_WORKTREE, VP_TOOLS,
VP_TOKEN and VP_REPO are environment variables with defaults - so run it instead of rebuilding by hand:

```
VP_WORKTREE=/home/sandbox/vp VP_TOOLS=/home/sandbox/vp-test-tools sh setup-vp.sh
```

It reads the token from the vault file rather than carrying one, and stops with a sentence when the token is gone. Run it
once from a clean start to prove it, then run tests with NODE_PATH pointing at VP_TOOLS/node_modules.

## Three rounds share one file the same way two do (round 8952)

Nothing about the mechanism changes when a stack grows: each round carries its own prep, the landing reads the bytes that prep
produced, and the commits are built from those snapshots in order. A third round is a third snapshot, not a third rule.

## The blob proof scales by reading every commit, not the last one (round 8953)

A stack of N rounds is proved by reading all N commits back: each one must carry its own section and none of the sections that
come after it. Reading only the last commit proves nothing, because the last commit is the final tree by construction - it is
the first commit that would carry everything if the snapshots were wrong.

## What to watch when a stack grows past two (round 8954)

Two things get worse as a stack grows: one red guard refuses every round in it, and the landing holds the lock for the length
of every prep plus one gate and one merge. So a longer stack is worth it when the rounds are small and independent, and is not
worth it when a single prep is slow - the arrival rate is what the stack buys, and the lock hold is what it spends.

## Round 10271 (w5, filter chips): the length operators at their edges

`is:short` and `is:long` have thresholds that are easy to move by accident and invisible when they do: the code says a Short
is a minute or less (round 5621 folded the strict "under a minute" onto the rule Hide shorts uses) and that long is ten
minutes or more, counted only when the length is known. Measured (390x844, English) with five rows seeded either side of
both edges, lengths riding the history rows:

| row | is:short | is:long |
| --- | --- | --- |
| 0:45 | yes | no |
| 1:00 | yes | no |
| 9:59 | no | no |
| 10:00 | no | yes |
| 10:01 | no | yes |

Both edges are inclusive, `is:short is:long` matches nothing, and the line reports "Showing 2 of 5 \u00b7 Queue 2 \u00b7
History 2" for each. No defect found; the guard exists because a filter whose edge moves silently leaves a person with an
empty list that looks like lost data.

Worth recording for the next person: my first run of this probe used rows of 2, 5 and 10 minutes and `is:short` matched
nothing, which looked like a defect for a minute - 2:00 is simply not a Short. The seed was the wrong instrument, not the
app.

**What a stack needs from a prep.** A stack's rounds are **cumulative**: round one's prep applies to the base, round two's prep
applies to the tree round one left, and so on. A prep that starts by resetting to main wipes the round before it, and the stack then
lands one round and silently loses the other. Write each prep to apply its own change onto whatever tree it is handed - no
`git reset --hard`, no `git checkout -- .` - and the stack refuses a round-two prep that contains either, by name, rather than
letting the loss be discovered later.

## Round 10272 (w5, pointer rest): every queue chip a pointer can reach answers it

The queue's chips lift on hover - `translateY(-2px)` and a deeper shadow - which is the only feedback a mouse gets before it
commits to a press. Measured (390x844, library open, three rows seeded), and each reading taken only where
`elementFromPoint` at the control's centre returned the control itself:

| control | size | on hover |
| --- | --- | --- |
| `#sortLenQueueBtn` | 112x44 | translateY(-2px), shadow deepens |
| `#qPickBtn` | 130x44 | translateY(-2px), shadow deepens |
| row `Remove` chip | 70x44 | translateY(-2px), shadow deepens |

No defect found. The precondition is the point of this round: three earlier probes in this lane measured empty space and
reported it as a missing hover state, once because the library section was collapsed (its content laid out but clipped, so
the chips sat at document y 28210 in a 11358px document) and once because a sticky `featBand` covered the chip's centre at
that scroll offset. The test opens the library the way a person does, lands each control in the middle of the viewport, and
refuses to speak about a control it could not touch.

## Round 10273 (w5, toast ordering): five notes at once, and the queue that holds them

The toast is one element and one queue. Five notes fired in one task (Probe Alpha, Bravo, Charlie, Delta, Echo, 1.2s each),
reading the element every 400ms:

| order seen | line |
| --- | --- |
| 1 | "Probe Alpha" |
| 2 | "Probe Charlie - 1 earlier update skipped" |
| 3 | "Probe Delta" |
| 4 | "Probe Echo" |

So one note is dropped rather than queued behind the others, the following line counts it, and the notes after it keep the
order they were raised in. Bravo never appears on its own. That is the rule this round pins: a queue that showed all five
would make a person wait, and one that showed only Alpha and Echo would lose three without a word.

No defect found. Worth noting the app's own Low-end-mode note arrived after the five, and a test that reads the element
without filtering for its own prefix would call that a failure - the guard filters to `Probe ` lines for exactly that
reason.

## Round 10274 (w5, filter chips): is:pinned, and the two empty-state sentences

Three queue rows seeded through the backup import with the first one pinned in the file (the pin rides the row in the
store, so it is the same shape a person's queue has). Measured (390x844, English):

| query | visible rows | line |
| --- | --- | --- |
| `is:pinned` | Zebra | "Showing 1 of 3 \u00b7 Queue 1 \u00b7 History 1" |
| `is:queued` | all three | "Showing 3 of 3 ..." |
| `is:new` | all three (nothing played here) | "Showing 3 of 3 ..." |
| `is:pinned zzz` | none | "Nothing matches. Try another word." |

The last line is worth writing down: the app has two empty-state sentences, "Nothing matches these rules." for a query made
only of operators and "Nothing matches. Try another word." when a plain word is what failed. My first run asserted the
first sentence for the mixed query and failed - the app was right and the assertion was wrong. The sentence it does say is
the more useful one, because the word is the part a person can change.

No defect found; the guard pins the operator, the plain-word operator, and which of the two sentences a mixed query gets.

## Round 10275 (w5, labels vs effects): the queue's total admits what it does not know

The line under the queue sums the lengths the app has learned. The claim worth testing is the one that fails quietly: a
total that adds up only the lengths it knows and presents the result as the queue's length. Measured (390x844, English),
three rows, seeding one length and then all three through the backup import:

| lengths known | line |
| --- | --- |
| 1 of 3 | "3 videos in queue \u00b7 about 5 min \u00b7 1/3 lengths known" |
| 3 of 3 | "3 videos in queue \u00b7 about 17 min \u00b7 ends ~1:22 PM" |

With one length known the line names the fraction and claims no finish clock; with all three it drops the qualifier and adds
the clock. A third state was measured separately and is not in the guard because it needs its own page load: with no
lengths at all the line reads only "3 videos in queue" - no time, no clock, nothing false.

No defect found. The guard exists because "about 5 min" for a 17-minute queue would be the wrong number in the one place a
person looks for the right one.

## Round 10276 (w5, finder): the shortcut finder shows the row it found

The shortcut list has a finder: type a word and it hides every row that does not match, reports how many are left, and says
so when nothing matches. Its rows are `#sc1`..`#sc64`, its count line is `#scFindCount` (role=status, aria-live=polite) and
its empty sentence is `#scFindEmpty`.

**State set, not reached.** The list lives in `<details id="scBox">` inside `#controls`, and the bundle unhides `#controls`
in exactly one place - the line that appends the YouTube iframe - so this harness (no network) cannot arrive at the state by
loading a video. The test unhides `#controls` and opens the details directly. That is honest rather than convenient: the
rows are static markup that render as soon as the panel is shown, and the state is one a person reaches by loading a link
video and opening the list. Only the arrival is stubbed, and the test says so in its own name, its header and its message.

Measured (390x844, English):

| query | rows on screen | line |
| --- | --- | --- |
| none | 60 | count line hidden |
| `sort` | 1, "\u2026 with files picked: sort by name, size, date" | "Showing one of 64 shortcuts." |
| `pick` | 3, each mentioning pick | "Showing 3 of 64 shortcuts." |
| `zzz` | 0 | "No shortcut matches that. Try another key or word.", count hidden |
| cleared | 60 | count line hidden |

60 of the 64 rows carry a rect in this state - the other four are hidden by the list itself - so the guard works from what is
on screen and never from the total. The row assertions are the point: a finder that reported "one of 64" while showing the
wrong row would pass every count-based test.

## Round 10278 (w5, search box): the search hides the favourite rows it did not match

The box filters every list as you type and the line beside it counts what it found. The favourites list is the one list
whose painter draws only the matching rows (round 9882, for speed at 10,000 favourites), and that painter runs only when
something re-renders the library - typing in the box does not. So the box's own pass met the full list while it held the
matches alone, paired row i with match i, and returned early on every row whose index ran past the matches, leaving those
rows untouched and on screen.

Measured (390x844, English, three queue rows and two favourites, library panel opened with window.vpExpandSection):

| query | line | favourite rows on screen |
| --- | --- | --- |
| "kite" | "Showing 1 of 5 \u00b7 Favourites 1" | both, Kite and Lamp |
| "zzz" | "Nothing matches. Try another word." | both |
| cleared | "" | both |

Fixed by matching that list by the row's own video (data-vid) instead of by position: a row is shown when its video is
one of the matches and hidden when it is not, whatever the painter last drew. The queue, Watch later, History and the
playlists pass the list they drew and keep the positional pairing.

Re-measured after the fix: "kite" leaves only Kite; "zzz" hides both rows and the favourites heading with them; clearing
brings both rows and all three queue rows back. With 35 favourites and the fold closed, "clip 12" shows one row while the
line still counts 36 videos, and "zzz" leaves no favourite row on screen.

**A stale row under the second query.** The painter does not re-run per keystroke, so the DOM can still hold the previous
query's matches. The identity match covers that too: the one row left over from "clip 12" hides under "zzz".

## Round 10280 (w5, filter chips): a length filter dead end offers the chip that clears it

Favourites with three rows whose lengths are known, and the length chip cycled to "over 30 min": every row goes, the card
says "No favourite is in this length range - turn the length filter off to see the full list", and the chip that turns it
off never appeared. Its condition began with `!!q`, so it only ever fired with text in the search box:

    var deadEnd5556 = !!q && !shown && (libLenFilterOn5556() || ...) && (libWouldMatchScope8432(q) || ...)

So the app told the person to turn a filter off and gave them no control to do it with. The row filter chips ("Hide
shorts", "Only unwatched", "Only rated") hide rows the same way and were in the same hole.

Measured (390x844, English, three favourites at 30 s, 5 min and 20 min, seeded straight into `vp-library.v1` because the
backup import writes favourites as {id, title, pin} and drops the rest):

| state | rows on screen | way-out chip |
| --- | --- | --- |
| "Length: All" | 3 | hidden |
| "Length: over 30 min" | 0 | hidden, label already read "Turn off length filters" |

Fixed by giving the no-query dead end its own condition: no word in the box, nothing on screen, a length or row filter on,
and at least one list in the scope holding rows in the store. The last part is asked of the store rather than of `total`,
because a list whose filter hid everything is drawn with no rows for this pass to walk - the first attempt used `total >
0` and still showed nothing, which the guard caught.

Re-measured after the fix: "over 30 min" hides all three and offers "Turn off length filters"; the tap brings back three
rows and the length chip reads "Length: All"; the chip goes away again once there is nothing to escape. The search-box
case is untouched: the old condition is still the second half of the same test.

The guard is `tests/round@N@-a-length-filter-dead-end-offers-the-chip-to-clear-it.browser.cjs`. The library panel is
collapsed at boot and the harness has no network, so it opens the panel with the app's own `window.vpExpandSection`, and
it proves the length chip is the hit target before it taps.

## Round 10281 (w5, filter chips): the count beside a heading follows a length filter

Round 5651 made the count beside each list heading follow the search box: "Favourites (3)" became "(1)" when a word narrowed
the list. A length or row filter narrows the same list the same way, and the count kept counting the store.

Measured (390x844, English, three favourites at 30 s, 5 min and 20 min, seeded straight into `vp-library.v1` because the
backup import writes favourites as {id, title, pin} and drops the rest):

| length chip | rows on screen | count beside the heading |
| --- | --- | --- |
| "Length: All" | 3 | "(3)" |
| "Length: over 30 min" | 0 | "(3)" |

So the heading claimed three videos over a list the card below said had none in that range.

Fixed where the count is written: the same expression that already asked `q` now asks whatever narrowed the list - the
search box, a length filter, or one of the row filters - and reads the count the pass computed for the rows on screen.
Nothing else changed: the store count is still what the heading shows when nothing is narrowing it.

**The badge beside it was already right.** `#unwFav280` ("1 unwatched · 20 min") hides itself for this state, because
round 8984 made it count the rows on screen. Reading `textContent` of the heading showed that sentence still in the text
and made it look like a second defect; it is `hidden`, with no rects, and only a textContent read can see it. That is the
reason to read a rendered box and not a node's text: `textContent` includes the children that are hidden, so a badge
doing exactly the right thing reads as a badge that is wrong. `getClientRects().length` plus the `hidden` flag is what
says whether a person can see it, and a finding about what is on screen has to be built on that.

Re-measured after the fix: "(3)" with three rows, no count with none under "over 30 min", "(3)" again once the chip is back
on All.

The guard is `tests/round@N@-the-count-follows-a-length-filter.browser.cjs`. The library panel is collapsed at boot and the
harness has no network, so it opens the panel with the app's own `window.vpExpandSection`, and it proves the length chip is
the hit target before it taps.

## Round 10277 (w5, smallest phone): the queue keeps every chip inside 320px

The narrowest phone this app is used on is 320px wide. A row of chips that fits at 390 can push its last chip off the edge at
320, and that failure is quiet - the page still scrolls vertically, the chip is simply unreachable sideways. Measured
(320x568, English), three rows seeded through the backup import:

| reading | value |
| --- | --- |
| document scrollWidth / clientWidth | 320 / 320 - no sideways scroll |
| widest queue chip right edge | 294 of 320 |
| chips rendered | 27 across three rows |

The feature band's chips do extend past 320, but they live in a strip that scrolls sideways on purpose, so the guard reads
the queue's own chips rather than every element on the page. No defect found.

## Round 10282 (w5, finder): the count line steps aside when nothing matches

The finder beside the shortcut list hides every row that does not match, reports what is left on `#scFindCount`, and has a
separate sentence for a word that matches nothing in `#scFindEmpty`. The two are mutually exclusive, because the count
describes rows on screen.

Measured (390x844, English, the panel opened with `#controls` unhidden and `#scBox` open - the state is set, not reached:
the bundle unhides `#controls` only on the YouTube iframe path and this harness has no network):

| query | rows on screen | count line | nothing-matches sentence |
| --- | --- | --- | --- |
| "queue" | 5 | shown, "Showing 5 of 64 shortcuts." | hidden |
| "zzz" | 0 | hidden | shown, "No shortcut matches that. Try another key or word." |
| cleared | 63 | hidden | hidden |

No defect found. The count's words were still the last query's in the hidden element, which is exactly the reading that
looks like a defect and is not: `textContent` keeps the text of a hidden line, so the guard reads whether the line is shown
(rects plus display) and not what its node says.

The guard is `tests/round@N@-the-finder-count-steps-aside-when-nothing-matches.browser.cjs`. It asserts the row count, the
count line's visibility and its words against the rows on screen, and the sentence in both directions, so a finder that
reported "Showing 5 of 64" over no rows would fail it.

## Round 10283 (w5, single-switch): every control the keyboard reaches shows a ring

This app is used with one switch as well as with a mouse, and a control that takes focus without any visible change leaves a
keyboard user guessing where they are. The walk starts in the library search box and presses Tab through the library cards,
reading the computed outline and shadow of whatever holds focus.

Measured (390x844, English, three seeded rows, the library panel opened with `window.vpExpandSection` because it is
collapsed at boot and this harness has no network):

| reading | value |
| --- | --- |
| Tabs | 22 |
| distinct controls reached | 15 |
| controls with no ring | 0 |

The walk reads `vsMic > libNotesBtn > dimWatchedBtn481 > ssSave > ... > contManyBtn333 > contSortBtn > contQueueBtn >
contShufBtn > contCopyBtn > contTxtBtn > contClearBtn > plSurpriseBtn > playMusicBtn`, so it crosses the search row, the
storage cards and the Continue watching row.

No defect found. The guard is `tests/round@N@-every-chip-the-keyboard-reaches-shows-a-ring.browser.cjs`: it asserts the walk
reached every Tab, that it covered at least ten distinct controls, and that each one shows an outline of at least a pixel or
a coloured shadow. A chip that took focus with nothing to show for it would fail it, and so would a walk that stalled.

## Round 10284 (w5, pointer rest): every chip answers the pointer

A chip that looks the same under the pointer as beside it is a chip a person has to press to find out about. The app's chips
lift and tint on hover; this walks a spread of them across the library cards.

Measured (390x844, English, one row in each of queue, favourites, Watch later and history, the library panel opened with
`window.vpExpandSection` because it is collapsed at boot and this harness has no network):

| reading | value |
| --- | --- |
| chips hovered | 15 |
| chips that changed under the pointer | 15 |
| chips the probe could not reach | 0 |

The chips were `libExport`, `libCopyBackup`, `spoilerBtn`, `libNotesBtn`, `dimWatchedBtn481`, `sortLenQueueBtn`,
`sortAzQueueBtn`, `mixQueueBtn`, `reverseQueueBtn`, `qDropLongBtn`, `queueToFavBtn`, `laterQueueBtn`, `histTrimBtn`,
`favShufBtn`, `clearQueueBtn` - the tools row, the search row, and the queue, Watch later, history and favourites head rows.
Each changed border, shadow, transform or colour.

No defect found, and the two readings that look like defects and are not: a chip the probe cannot reach is a probe that is
measuring empty space, so the guard scrolls each chip into view and proves it is the element under its own centre before it
hovers, and it fails if fewer than twelve chips were reachable. Three earlier "missing hover" findings tonight were probes
measuring space.

The guard is `tests/round@N@-every-chip-answers-the-pointer.browser.cjs`.

## Round 10285 (w5): round 10277's guard says which round it is

Round 10277 landed with its own name still a placeholder: the guard's header reads "Round @N@ (worker 5, smallest phone)"
on main, because that round's prep substituted the literal 10277 while its template carried `@N@`, so the substitution
matched nothing and the file went in unchanged. The guard passes and measures what it says; what is wrong is the record -
a reader of main cannot tell which round the file belongs to.

Fixed by writing 10277 into the header, and by teaching that prep to substitute `@N@` like every other prep in the lane.

**The check that would have caught it.** The round's own test asserts on behaviour, and the header is a comment, so nothing
in the guard reads it. A prep that writes a test file can assert the placeholder is gone before it prints the plan: the
prep here refuses if the header does not change, which is what the next one of these will do.

## Round 10286 (w5, empty states): every empty list says why it is empty

A list that draws nothing and says nothing reads as a list that failed to load. Each card in this app has its own empty
sentence, and a card with nothing to show should show exactly one of them rather than an empty box.

Measured (390x844, English, an empty store written straight into `vp-library.v1`, the library panel opened with
`window.vpExpandSection` because it is collapsed at boot and this harness has no network):

| list | rows | sentence |
| --- | --- | --- |
| `#queueList` | 0 | "Queue is empty. Add links with Add to queue." |
| `#favList` | 0 | "No favourites yet. Load a video and tap Add to favourites." |
| `#laterList` | 0 | "Nothing saved for later yet. Load a video and tap Watch later." |
| `#histList` | 0 | "Videos you play will show up here." |
| `#plList` | 0 | "No saved playlists yet. Fill the queue, type a name above and tap Save..." |

And the two shelves that have nothing to show are not drawn at all: `#archList388` and `#continueList` are both hidden
rather than standing there empty.

No defect found. The guard asserts, for each of the five lists, that the list is shown, that it holds no rows, that it
shows exactly one non-stub sentence, and that the two empty shelves stay hidden - so a card that went blank would fail it
rather than passing as "nothing to see".

The guard is `tests/round@N@-every-empty-list-says-why.browser.cjs`.

## Round 10287 (w5, filter chips): the queue's own filter says what it left

The queue has a Filter box of its own above the list, with a line beside it. Measured (390x844, English, two queue rows, the
library panel opened with `window.vpExpandSection` because it is collapsed at boot and this harness has no network):

| the box holds | rows on screen | the line |
| --- | --- | --- |
| nothing | 2, in order | empty |
| "apple" | 1, and it is the Apple row | "1 of 2 shown" |
| "zzz" | 0 | "No queue rows match." |
| cleared | 2, back in order | empty again |

The queue's total line keeps saying "2 videos in queue" while one row is shown, which is right rather than wrong: it names
the queue, and the line beside the filter says "1 of 2 shown", so the two together describe both the queue and the view.

No defect found. The guard is `tests/round@N@-the-queue-filter-says-what-it-left.browser.cjs`: it asserts which row survives,
the words of the line in all three states, and that clearing the box brings the rows back in their own order - a filter that
hid everything and said nothing would fail it.

## Round 10288 (w5, search box): a scope with no match points at the way out

The library search can be narrowed to one list. A word that matches nothing in that list but matches something elsewhere has
a way out, and the person should not have to find it. Measured (390x844, English, one queue row and one favourite, the
library panel opened with `window.vpExpandSection` because it is collapsed at boot and this harness has no network):

| state | line | way-out chip | rows |
| --- | --- | --- | --- |
| scope Queue, no word | empty | hidden | 1 queue row |
| scope Queue, "kite" | "Nothing in this list. Use Search all lists to find the matches." | shown, "Search all lists" | 0 queue rows |
| after the tap | "Showing 1 of 2 \u00b7 Favourites 1" | hidden again | 1 favourite row |

No defect found: the line names the chip, the chip widens the scope to All, the match it promised is on screen, and the chip
goes away once there is nothing to escape. The guard is
`tests/round@N@-a-scope-with-no-match-points-at-the-way-out.browser.cjs`, and it asserts the scope each chip reports, the
line's words, the chip's visibility and which row appears - a chip that led to another empty screen would fail it.

## Round 10290 (w5, finder ranking): the finder keeps the list's order

The finder hides rows and reports what is left. What it must not do is rearrange them: a person who has learned that the
shortcut they want sits a few rows above another finds it by position as much as by name.

Measured (390x844, English, the panel opened by unhiding `#controls` and opening `#scBox` - the state is set, not reached):

| query | rows it leaves |
| --- | --- |
| none | 63 |
| "queue" | 5, 15, 22, 24, 25 |
| "play" | 1, 14, 16, 19, 22, 24, 25, 27, 56 |

Every match set is a subsequence of the list's own order, and clearing the box restores all 63 rows in that order. Note the
list's order is not ascending row numbers - rows added by later modules sit where they were inserted (1, 2, 3, 53, 54, 4,
55, 5...) - so the guard asserts that filtering preserves the order the list has, not that the numbers climb.

**Proved live by mutation, not only by a planted DOM move.** The finder's handler is not in a bundle - `#scFind` appears
there only in the translation tables - it is the inline block at the end of `index.html` (round 5925, `paint()`), so the app's
own code could be mutated and this guard measured against it. Two mutations, each applied alone and reverted straight after:

| mutation | what the guard said |
| --- | --- |
| score the matches and move the best first, while a word is in the box | `the rows "queue" leaves keep the list's own order, not a scored one: [15,22,25,24,5]` |
| stop repainting once the box is empty | `clearing the box restores the whole list in its own order` |

The test also plants a reorder itself - it moves the first matched row to the end of its list, asserts the check notices, then
puts the row back - so a broken assertion cannot pass quietly.

One mutation is invisible to this guard and to any guard that takes its baseline from the live list: scoring on *every* paint,
the empty box included. The baseline moves with the mutation, so the list is self-consistently sorted and the reader never
sees the order they had. That is a different defect - the list itself reordered before anyone typed - and it needs its own
round, not this guard.

The second word is "play" rather than "sort" for a measured reason: "sort" leaves one row, and one row cannot show a reorder
at all. "queue" leaves five and "play" nine, and a scored ordering disturbs both.

The guard is `tests/round@N@-the-finder-keeps-the-list-order.browser.cjs`.

## Round 11609 (w5, refusals): a refusal lands beside the chip that caused it

The library's refusals were all written to `#libError` at the top of the panel, and the controls that write them sit in
cards thousands of pixels below it. Measured before this round (390x844, English, an empty queue, the library opened with
`window.vpExpandSection`, each chip scrolled into view and proved to be the element under its own centre before the tap):

| chip | sentence | distance to it |
| --- | --- | --- |
| `queueToFavBtn` | "Queue is empty. Add links with Add to queue." | 7,343 px above, off screen |
| `queueToLaterBtn` | same | 7,287 px |
| `copyQueueBtn` | same | 6,963 px |
| `dedupeQueueBtn` | "No duplicates in the queue." | 7,341 px |
| `clearPlayedBtn` | "No watched videos before the current one." | 7,395 px |

Nothing else happened on those taps - no toast, no scroll, no change to the list - so a refusal read as a chip that does
nothing. Across the whole page, 31 of the 34 controls that write to `#libError` sit more than one screen from it, the
farthest 32,340 px, about 38 screens.

Fixed once, at the one place every one of them writes through: `showLibErr` is wrapped, and the sentence is inserted right
after the button that was pressed, tracked by a capture listener on the document. `#libError` keeps its own copy, so a
screen reader still hears the alert; the line beside the chip is `role="presentation"` because the alert already carries it,
and the next tap anywhere takes it away.

Re-measured after the fix: the same five refusals land 64, 66, 66, 70 and 64 px from their chips, all on screen.

The guard is `tests/round@N@-a-refusal-lands-beside-the-chip-that-caused-it.browser.cjs`. It asserts the sentence each chip
owns, that it is shown, that it is within 120 px of the chip and inside the viewport - and it would fail on the tree before
this round at the first of those distances.

## Round 11611 (w5, sorting): the queue card keeps its refusal beside the chip

This round adds no fix. Round 11609 landed the shared wrapper that puts every refusal beside the control that caused it, and
the queue card's "Sort by length" refusal was one of the 34 sites that fix covers. Landing a second fix for the same defect
would have been padding; what is worth keeping is a guard on the queue card specifically, because 11609's own guard names the
five buttons in the library panel and not this one.

Measured on aa61dc73 (the merge that carries 11609), 390x844, English, queue card in view:

| | on the tree before 11609 | on 11609 |
| --- | --- | --- |
| the sentence in the queue card | none - the guard found no sentence there at all | present, 66 px below the chip |
| where the reader met it | #libError at the top of the library panel, 7,203 px above the chip's row | beside the chip they tapped |
| the queue itself | unchanged, which is right: the tap refused | unchanged |

The same guard run on the base tree failed before 11609 and passes after it, so it is measuring the fix rather than the
harness. It proves the tap reaches the chip - `elementFromPoint` at the chip's centre is the chip - before it reads anything,
and it asserts the queue did not change.

The guard is `tests/round@N@-the-queue-card-keeps-its-refusal-beside-the-chip.browser.cjs`.

## Round 11617 (w5, toast ordering): the boot note does not sit on Load video

On a 320x568 phone the app shows a note at boot - "This phone may run smoother in Low-end mode..." with a Turn on chip - and
that note sat on top of the primary action. Measured on the tip, fresh profile, four runs:

| | 320x568 | 360x640 | 390x844 |
| --- | --- | --- | --- |
| the note | 430-550 | 502-622 | 706-826 |
| Load video | 511-559 | 507-555 | 487-535 |
| overlap | 39 px | 48 px | none |
| a tap on the button's centre reaches | the Turn on chip | Load video | Load video |

At 320 the chip covered the button's centre, and a real click there flipped the app into Low-end mode: `vp-prefs.v1` changed.
A person who meant to load a video changed a setting. At 360 the boxes overlap but the chip is elsewhere, so the tap landed
right - which is why this needed the shortest phone and why a rectangle check alone would have called 360 broken.

**The fix reuses the app's own answer to this shape.** Round 9273 added `--vp-cap-h`, "the room the bar takes from the bottom
of the screen", computed in app-5 by `subCapVar9226()` from the subtitle caption bar, with `--vp-note-room` as the ceiling; every
note bottom rule already adds it. The primary action is measured the same way and the larger lift wins, so the caption-bar
case is untouched and one variable still owns the note's bottom. The second half is a re-run: `subCapVar9226()` is called when
a note is composed, and the boot offer is shown after that - measured, the note was on screen with `--vp-cap-h` still `0` - so
the function now runs again when the note's own show class changes.

With the fix, measured the same way: 320 the note is 365-485 and clear of the button by 26 px, 360 it is 361-481, and 390 it is
706-826 - unchanged, the control showing the change does not move a note that was already clear. The note's top stays on
screen (365, not negative), which the guard asserts, because a lift that pushed the note off the top edge would pass a bare
overlap check and be worse than the defect.

The guard is `tests/round@N@-the-note-does-not-sit-on-load-video.browser.cjs`. It holds all three widths, asserts the note is
still on screen, and clicks the button's centre at 320 to prove no saved preference changes.

## Round 12202 (w5, sorting): an empty queue says it is empty, not "after the current one"

The queue's "Sort by length" chip refuses when there is nothing to sort. On an empty queue it refused with "Need at least 2
more videos after the current one to sort." - a sentence that names a current video when the queue holds none, and one that
leaves the reader with nothing to do. Measured on the tip: an empty queue, one tap, that sentence beside the chip.

The branch was `if (lib.queue.length - start < 2)`, with `start = qPos + 1` and `qPos` at -1 on an empty queue, so the
empty case fell into the "after the current one" refusal. The empty state's own sentence is used for it now - "Queue is
empty. Add links with Add to queue." - which is already translated, so no language row changed, and it tells the reader what
to do next. The neighbouring chips already behaved: "Mix the rest" says "Need at least 2 upcoming videos to mix." and "Park
the rest" says "No upcoming videos to park." The length sort was the one that named a video that was not there.

| state | before | now |
| --- | --- | --- |
| empty queue, tap the sort chip | "Need at least 2 more videos after the current one to sort." | "Queue is empty. Add links with Add to queue." |
| three videos with known lengths | sorts: aaa,bbb,ccc -> bbb,ccc,aaa | unchanged, still sorts |

The guard is `tests/round@N@-an-empty-queue-says-it-is-empty.browser.cjs`. It fails on the tree before this round with the
sentence above, and it keeps the three-length sort as its control, so a fix that made the chip refuse everything would not
pass.

## Round 12308 (w5, sorting): the title sort says the queue is empty

Round 12202 fixed the length sort's refusal on an empty queue. The alphabetical sort beside it had the same defect, measured
the same way: an empty queue, one tap on "Sort A to Z", and the sentence was "Need at least 2 videos with known titles after
the current one to sort." - naming a current video when the queue holds none, and leaving the reader with nothing to do.

It is the same branch shape: `start = qPos + 1` with `qPos` at -1 on an empty queue, then `if (named.length < 2)`. The empty
state's own sentence is used for it now - "Queue is empty. Add links with Add to queue." - already translated, so no language
row changed.

| state | before | now |
| --- | --- | --- |
| empty queue, tap "Sort A to Z" | "Need at least 2 videos with known titles after the current one to sort." | "Queue is empty. Add links with Add to queue." |
| three named videos | sorts A to Z | unchanged, still sorts |

Worth recording for the lane: the two queue sorts were one family and 12202 fixed one of them. This round is the other, and
the guard for each names its own chip so neither can regress silently.

**Recorded for the lane, not a defect.** The queue's one-line message area (`#queueModeMsg`) has at least eight writers - the
mode summary, "Queue finished. Tap a video to play again.", "Paused here. Tap a video when you're back.", "Stopped after this
track, as you asked.", and both "No previous video..." sentences. Each replaces the summary until something repaints it:
measured, "No previous video in queue order." was still there at 0.8 s, 4.8 s, 11 s and 17 s, and tapping Shuffle brought the
summary back. That is the design, not a bug in one chip. The shuffle, repeat and auto-next state is carried by the chips
themselves - "Shuffle: off", "Repeat queue: off", "Auto-next: on" - so a refusal borrowing the line costs the reader nothing.
Do not "fix" one writer of eight into behaving differently. If the queue's refusals should sit beside their chip the way round
11609 moved the library's, that is a consistency round covering all of them, not a patch to this one.

The guard is `tests/round@N@-the-title-sort-says-the-queue-is-empty.browser.cjs`. It fails on the tree before this round with
the sentence above and keeps the three-video sort as its control.

## Round 12417 (w5, tap floor): the queue filter keeps the 44px floor on a touch screen

The app's own tap floor is 44px on a coarse pointer: the stylesheet lifts `.lib-item .chip`, `.q-mv` and `.q-grip` to 44 under
`(hover:none) and (pointer:coarse)`, and round 3358 fixed the storage head chips the same way. The queue's own Filter box
declared `min-height: 40px` and measured 316x40 on a 390x844 touch screen - 4px under the floor the controls beside it already
keep. The floor is the app's, not a preference.

| state | before | now |
| --- | --- | --- |
| 390x844, coarse pointer | 316x40 | 316x44 |
| 390x844, mouse | 316x40 | 316x40, unchanged |

The guard is `tests/round@N@-the-queue-filter-keeps-the-44px-floor.browser.cjs`. It fails on the tree before this round with
"the Filter box is at least 44 px tall on a touch screen, it is 40", and it holds both halves: after the fix the box is 44 tall
and still filters (two queue rows to one, "1 of 2 shown"), so a box stretched to pass the measurement but no longer wired would
fail; and a fine pointer keeps the compact 40px, so the fix is scoped to the pointer that needs it.

Two other controls from the same lead were not measured here. The sleep pill's chips (16x8, 69x30, 30x26) were measured on a
pill that is hidden at boot - `#sleepPill` has opacity 0 and pointer-events none until a timer runs - so those are boxes, not tap
areas; they need a state where the pill is shown. A download row's remove button was not reproduced at all: seeding
`vp-dl-req.v1` produced no row. Neither number should be quoted until it is measured tappable.

## Round 12432 (w5, tap floor): on a finger every text box and select meets the 44

The app's chip floor is 44px on a finger; its input floor was 40 (round 336 fix 2). Measured on a 390x844 touch screen with the
sections open: 132 visible text boxes and selects, 131 of them 40 tall. Round 12417 had raised one of them - the queue filter -
by id, which made it the odd one out. The floor rule itself is lifted here, under the same `(hover:none) and (pointer:coarse)`
query the chips use, and the last control is fixed at its source. A mouse keeps 40.

**Two things this cost, written down so the next lane does not pay them again.**

1. *The `:not()` guards belong to the input branch only.* The floor rule is
   `input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]):not([type=hidden]),select`.
   Six attribute guards give the INPUT branch (0,6,1) of specificity; the `select` branch is a bare `select` at (0,0,1). A coarse
   rule with the same selector therefore wins for every input and loses for every select - which is exactly what was measured:
   31 short controls, 30 of them selects. It is not visible from reading the rule unless you count the branches separately.

2. *A runtime-injected rule is in no file anybody can grep.* What beat it was
   `:root .r239-card input[type="number"], :root .r239-card input[type="text"], :root .r239-card select{min-height:40px}`, injected
   by the round 239 cards when they build themselves, so `grep` over index.html and the bundles finds nothing. It was named by
   `CSS.getMatchedStylesForNode` over CDP, which lists the rules that actually matched a node with their selectors. Anyone
   measuring a computed style in this app should reach for that before reading files. The three forms are named in the coarse
   rule so the floor reaches the cards too.

The last control, `#wordIn271`, wrote `min-height:40px` into its own inline style at build time, and an inline style beats any
stylesheet rule short of `!important` - which this app does not use for height. The inline height is gone, so the floor governs
the pill like every other text box: 40 with a mouse, 44 on a finger.

| state | before | now |
| --- | --- | --- |
| 390x844, coarse pointer, 132 controls | 131 at 40 | all at 44 or more |
| 390x844, mouse | 40 | 40, unchanged |

The guard is `tests/round@N@-every-input-meets-the-floor-on-a-finger.browser.cjs`. It surveys every visible text box and select
and prints any that is short rather than naming one control, presses three of them afterwards so a stretched box that stopped
working fails, and checks a mouse keeps the compact 40 - including the word-in pill, which is the one this round changed at its
source.

## Round 12464 (w5, toast ordering): one guard for the boot note

Round 11617 found the defect - on a 320x568 phone the boot note's Turn on chip covered the middle of the primary button - and its
guard waited a flat 1500 ms before asserting the note was up. Round 12101 fixed that fragility by writing the wait into a NEW
test file and left the original in place, so main carried two guards measuring the same three widths: one that waits for the
note's show class, and one that does not. Measured on the tip, alone: 12101 passes, 11617 fails at 360x640 with the note's box
already on screen at [610,638] - the note simply arrived after the sleep. A red test for timing is worse than no test, because
every lane running the suite pays for it.

This round retires 11617's copy and keeps 12101's, whose header now names both rounds so the history survives the file: 11617
found the defect, 12101 wrote the guard that catches it. The ceiling stays proved rather than assumed - with the offer suppressed
through `prefs.lowFxHinted`, the guard fails with its own sentence instead of passing quietly.

**The rule, written down because it is general.** Fixing a copy instead of the original leaves the defect on main wearing a
passing neighbour: the suite looks greener, the broken guard is still there, and the next lane to see it red has to work out
which of the two is the real one. When a guard is wrong, the fix belongs on that file. The same shape appeared elsewhere tonight
as an orphan translation row - the fix went in beside the problem rather than on it.

## Round 12604 (w5, tap floor): a chip is 44 wide on a finger, not only 44 tall

The app's own chip standard is 44x44 and it declares that twice: `html.big-tap .chip{min-width:44px}` for the bigger-target
setting, and `min-width:44px` for the queue's move chips (`.q-mv`, `.q-grip`) under `(hover:none) and (pointer:coarse)`. Round
336 fix 2 set `min-height:44px` for `.chip` under that same query. Every other chip got the height and its width was left to its
text. Measured on a 390x844 touch screen with the sections
open: 23 chips under 44 wide - the rotation chips at 36 and 41, the grid chip at 41, `#metroDn331` at 39, the speed and BPM
steps at 42. A thumb that misses a 42-wide chip by 2px lands on its neighbour, and on the BPM steps the neighbour is a different
value.

One rule, not 23 edits: `.chip{min-width:44px}` inside the same coarse-pointer query. It is the rule the app already applies to
its own move chips, widened from two ids to the class that every chip shares. A mouse keeps the compact chip, because that
pointer does not need the floor and the desktop row is tight.

| state | before | now |
| --- | --- | --- |
| 390x844, coarse pointer, 1321 controls surveyed, chips | 23 under 44 wide (36 to 43) | 0 |
| 390x844, mouse, first chip | 36 wide | 36, unchanged |
| 320x568, coarse pointer, chips | 23 under 44 wide | 0, and no sideways scroll |
| 320x568, coarse pointer, `html.big-tap` | 0 under 44 | 0, unchanged |
| mini dock, 390 and 320 | every chip already 44 wide | same widths, row does not overflow |

The guard is `tests/round12604-a-chip-is-44-wide-on-a-finger.browser.cjs`. It surveys every visible control in the app - 1321 of
them with the sections open - and prints the short ones by family rather than naming one, so the count is the proof: the chips
go 23 to 0 and the guard fails on any chip left short. It presses three chips afterwards (the length sort, the share copy, the
dedupe) so a chip that got wider and stopped working fails, checks a mouse keeps 36, and checks the bigger-target setting and
the mini dock are unchanged: the mini dock already sets min-width 44 on its own chips, so this rule is invisible there, and the
guard proves that rather than assuming it.

**The finding this round does not fix, written down so the next lane does not have to re-measure it.** 32 short controls remain
that are not chips: 31 calendar day cells (30 `ac-d` at 39x44 plus the `ac-d.today` cell - the month grid, where the cell width
is set by the seven-column layout and a 44 floor would need the grid to change) and the time readout (`#timeLabel`, 124x25, which
reports a tap target it does not honour). Both are different families with different fixes, so they are reported here as a finding rather than folded
into a rule that would silently do nothing for them. The guard prints their count on every run, so the number is visible
without a second measurement.

**The landing shape, measured, because it cost this round two slots.** A round's gate half is 74 s - it carries fetch, reset,
prep, the claim check, the gate itself (34.3 s), the smoke load and the report - and the finish half is 60 s (a 35 s guard, the
commit, the push, the pull request and the merge). That is 134 s against a 120 s shell, so the two halves cannot share one bash
call however the budget is split inside it. Gate in one turn, finish in the next, always; the only exposure then is the lane's own
turn latency, and a finish that refuses a moved base is the correct refusal rather than a lost round.

Local gate green. Cloudflare was not waited for: the rest of the matrix was queued when this was merged, which is the standing
rule while CI is starved. The evidence for this round is the local gate run and the guard, not a CI badge.

## Round 12653 (w5, tap floor): the time readout is a button, and it is 44 tall on a finger

The time readout is a real control: app-1 gives `#timeLabel` `role="button"`, `tabindex="0"` and a click handler that switches
elapsed time and time left, and round 8531 gave it a hover wash, a press and a focus ring so it answers the pointer. Round 8457
then sized it to `min-height:24px` - the mouse standard - with the reasoning written in the file: "the row keeps its height
because the seek bar beside it is taller". On a finger it measured 124x25 while every other control in the transport panel
clears 44. That is the same class as tonight's other findings: the app reporting a tap target it does not honour.

One coarse rule, no layout change: `#timeLabel[role="button"]{min-height:44px}` under `(hover:none) and (pointer:coarse)`.

| state | before | now |
| --- | --- | --- |
| 390x844, coarse pointer | 124x25 | 124x44, and the transport row keeps its height |
| 320x568, coarse pointer | 234x25 | 234x44, the row grows 19px, nothing overlaps |
| 390x844, mouse | 25 | 25, unchanged |

The guard is `tests/round12653-the-time-readout-is-44-tall-on-a-finger.browser.cjs`. It proves the control is reachable before it
measures it - scrolls it into view, then `elementFromPoint` at its centre must return the label itself - holds it at 44 tall at
390 and 320, taps it and checks `aria-pressed` actually flips so a taller readout that stopped switching fails, checks no sibling
in its row overlaps it after the growth and that the page does not scroll sideways, and checks a mouse keeps 25.

**The finding, carried forward.** The guard prints the short controls that remain app-wide on every run. Before this round and
before the chip width round it was 55: 23 chips, 30 calendar day cells and the readout. The chip width round takes the 23, this
round takes the readout, and the 31 calendar day cells (30 `ac-d` at 39x44 plus `ac-d.today`) stay by the desk's instruction - a 44 floor there means
changing the seven-column month grid, which is a layout round with real fallout. The guard prints them so the number stays
visible without anyone pretending they are fixed.

Local gate green. Cloudflare was not waited for: the rest of the matrix was queued when this was merged, which is the standing
rule while CI is starved.

## Round 12840 (w5, large text): a control stays inside its container at 200% text

With the browser's default font size at 32px - the setting a person actually changes - the app's text doubles (body 15px to
30px) and four controls grow past the right edge of a phone screen with no sideways scroll to reach them: `#alarmSrcSel292`
by 34px at 390 and 81px at 320, `#tnoteFindIn383` and `#findAllIn388` by 88 and 151, `#xkAct280` by 48 and 95. The right part
of each is unreachable, not scrollable.

**The measurement trap, written down because I fell into it first.** The app writes its large-text rules in em inside media
queries, and em in a media query resolves against the browser's default font size, not against the root element's computed
size. Setting `html{font-size:32px}` doubles the text and leaves the app's own `@media (max-width:19em)` evaluating to 304px,
so the text grows and the layout rule does not fire. That produced a fifth "broken" control, the gesture pad's `#gpRight`,
which is not broken at all: under the real mechanism its own 19em query matches and it wraps, measuring 121 wide ending at
321 of 390 and 93 ending at 258 of 320. A fix there would have changed a control that already works, at every text size, for
every user. The honest instrument is the browser's default font size itself - CDP `Page.setFontSizes` with standard 32 - and
the guard proves it took by asserting the em query now matches.

**The general shape, worth copying.** A guard for a responsive or text-size property should assert that the condition it is
testing actually holds in the environment, not only that the app behaves under it - otherwise it is testing the environment.
This round's guard asserts the body text is 30px, the root is 32px, and `matchMedia('(max-width:19em)')` matches, before it
measures anything. Under the wrong mechanism the third assertion fails, so the guard refuses to run on an environment that
does not reproduce the state it is about.

The rule is one line for every control: `max-width:100%;box-sizing:border-box` on button, select, input, textarea and
role=button. It is global, so the guard holds two things at once: the four controls come back inside at 32px on 390 and 320,
and at the default 16px every sampled control keeps exactly the width and height it had on the base - alarm source 210x44,
the two find boxes 215x44, actions 218x44, the gesture hint 60x62, play 290x52, the length sort 112x44, the copy chip 111x48,
and the first six chips 60, 44, 112, 107, 44, 58. A rule that rescues the large-text case by flattening a deliberately wide
control would be a worse trade than the bug.

Not in this round, and measured so nobody has to re-measure: 320 portrait at the default text size is clean (no sideways
scroll, nothing clipped, the dock 268 wide inside 320), and a 163-character title wraps in the queue row and truncates to two
lines in the strip. The strip's truncation is text-overflow:clip, so it ends mid-word with no ellipsis - cosmetic, and left
alone.

Local gate green. Cloudflare was not waited for while the matrix is starved.

## Round 12859 (w5, layout): the Continue card keeps its buttons on screen

The Continue card is a flex row of three things: the text, a `span.row` holding the Continue / Start / Queue / x chips, and the
"Always" checkbox. That span carried an inline `flex:none`, so it sized itself to its content - a 356px line of four chips -
inside a card that is 268px wide on a 320 phone and 324px on a 390. Nothing could shrink, so the chips ran past the card and
past the screen. Seeded with a resume point written the way the app writes one (`vp-resume.v1` plus a history row):

| state | Queue chip | dismiss x |
| --- | --- | --- |
| 390, default text | inside | 12px past the viewport |
| 320, default text | 23px past | 75px past |
| 390, 32px default | 147px past | 203px past |
| 320, 32px default | 210px past | 266px past |

No sideways scroll in any of them, so the right part of each button was unreachable - including the dismiss button, at the
default text size, on a phone that is still in use.

The fix is in the markup rather than a stylesheet, because the rule that stops it shrinking is an inline style: `flex:none`
becomes `flex:0 1 auto;min-width:0` on the Continue card's row. The row can then shrink and its own `flex-wrap` puts the chips
on a second line when they do not fit.

The later nudge carries the same inline style, so it was measured too rather than assumed to have the defect: seeded with an
item that has waited three days, it shows at 390 and 320 with the default text and with a 32px default, and its two chips end
at 273 and 266 - inside both the card and the screen in all four. It is left exactly as it is; the same one-line change would
cover it if a longer label ever pushes it over.

**The cost, stated because it is a change to the normal case.** The card is taller at every width, because it is showing
buttons that used to be off the screen: 165 to 221 tall at 390 with the default text, 186 to 242 at 320. That is the honest
trade - a card that fits is worth more than a card that is short and hides its own dismiss button - but it is a visible
change at default text, not only at large text, and it belongs in the round message rather than in a footnote.

The guard seeds the resume the way the app writes it and proves the card is actually up before it measures anything, then
holds every button inside both the card and the viewport at 390 and 320 with the default text and with a 32px default (where
it also asserts body 30px and that the app's own 19em query matches, so a wrong text-size mechanism fails the guard).

Local gate green. Cloudflare was not waited for while the matrix is starved.

## Round 12876 (w5, toast ordering): the history note names the dropped video by its own name

History is the one list whose size the person chooses, so a drop is certain there, and the note that says which row went is
the only record of it. It built the name as `droppedH9409.title || titleFor(...)`, so it read the stored title and never the
name the person gave the video.

Seeded with history at its default cap of 20, the oldest row carrying the custom name "Holiday clip" over the stored title
"Old Title", and a favourites row for the same video, then any video loaded:

- the note read "History is full at 20 videos - forgot Old Title."
- the favourites row on the same page read "Holiday clip"

Both names visible at once, about one video. The note sent a person looking for something the app does not call that.

The fix is one term at the front of the fallback chain: `customName480(droppedH9409.id) ||` before the stored title. Every
other place that names a video already asks it first - the info card, the queue strip, the Continue card, and the
announcements fixed in 12856 - so this was the last one that read the stored title instead.

The guard seeds that state, loads a video through the app's own Load video button, waits for the note to actually show, and
then holds both ends of the disagreement: the note carries the custom name and not the stored one, and the favourites row
carries the custom name. Red on the base: the note reads "forgot Old Title".

**The shape, for whoever hunts this next:** `x.title || titleFor(x.id)` reads the stored title first and beats the rename;
`titleFor(x.id)` alone is correct, because the lookup asks customName480 itself. Any other place with that precedence is the
same bug wearing different code.

**Correction, recorded here because it was reported wrong first:** the per-video-memory notice (`titleFor(gone7643[0])`) is
NOT one of these - titleFor asks customName480 first, so it already names a renamed video correctly.


Bundle round: app-1 carries `addHistory`, so the tree is relinked and `scripts/bundles.manifest` is in the file list.

## Round 12877 (w5, library cards): five cards name a renamed video by its own name

One video, renamed "Holiday clip" over the stored title "Old Title", in the queue, favourites, Watch later and history. The
main rows read "Holiday clip". Five cards on the same screen read "Old Title":

| card | what read the stored title |
| --- | --- |
| `#mixCard` | the mix builder's own list, a `<bdi>` per row |
| `#arList` | each row's `.ar-n`, and the row's Play chip label |
| `#sessCard` | each row's `.ss-t` |
| `#dueCard` | each row's `.due-t` |
| `#tagsCard` | the tag picker's `<option>`s |

Each built the name as `x.title || titleFor(x.id) || x.id`, which reads the stored title first, so the rename lost. `titleFor`
already asks `customName480` itself - the lookup was there the whole time and the stored title simply won the race. Every main
row names a video the other way round, which is why one screen showed both names at once, and why a screen reader said the old
name on the Play chips while the page showed the new one.

The fix is display-only, at seven places across those five cards: the custom name goes in front of the stored title. The same
expression also fills `lib.queue` and playlist rows with a title, and those are deliberately left alone - a stored row keeps the
stored title, so clearing a rename cannot leave a stale name frozen into a list.

The guard seeds that one video into all four lists, expands the library, and holds all five cards to the custom name, including
the two Play chips' aria-labels. Red on the base: every one of the five reads "Old Title".

**The same shape, left alone and unproven here:** `t.textContent` and the `lg-` rows at 40920/40921, the line at 41149, and the
`li` at 44494 still read `x.title || titleFor(x.id)`. Same one-line change, each needs its own proof before it is claimed.

Bundle round: app-1 carries these cards, so the tree is relinked and `scripts/bundles.manifest` is in the file list.

## Round 12881 (w5, precedence sweep): four places name a renamed video by its own name

Four places read a stored title ahead of the lookup that knows the person's rename, so one video could be called "Holiday clip"
in the rows and "Old Title" in four other places on the same page. Each built the name as `x.title || titleFor(x.id)`;
`titleFor` asks `customName480` itself, so the lookup was always there and the stored title won the race.

| # | place | field | red on the base |
| --- | --- | --- | --- |
| 1 | Smart collections preview | `li.textContent` | preview read "Old Title" |
| 2 | Smart collections search | `matches()` filter | typing "Holiday" answered "0 matches" |
| 3 | favourites let-go list | checkbox `aria-label` | label read "Old Title" |
| 4 | history-by-date card | `.hd-t` time line | row read "Old Title" |

The let-go card's own row text belongs to the five-cards round; if that round has not landed, this one carries its two
`t.textContent` lines too, so the row and its checkbox label cannot disagree on the tree that lands here.

Each site has its own guard file and a runner runs all four, so one site cannot pass on its neighbour's green. A shared cause is
exactly the trap: four places with one expression invite one assertion and four claims, and the site that reads a different field
- an accessible name, a filter, a time line - then passes without ever being checked.

The change is display only. The same expression also fills `lib.queue` and playlist rows with a title; those are left as they
are, because writing a custom name into a stored row would freeze a rename into the list and outlive the fix.

**Count, for the next hunter:** four places with this precedence were found in one lane *after* it had already been reported
converged. The rows all agreed with each other, so nothing looked wrong until one video was given two names and the page was read
for both. A seam is not converged because its features work; it is converged when the same fact is read in every place that shows
it. Survey with the browser before closing.

Bundle round: app-1 carries all four places, so the tree is relinked and `scripts/bundles.manifest` is in the file list.

## Round 12892 (w5, guard): the search-feed guard answers the name lookup its branch now calls

`round11009-the-search-feed-branch-rolls-back` was red on main with `ReferenceError: customName480 is not defined`. It lifts the
search-feed wrapper out of index.html and runs it in a `vm` sandbox with a hand-written list of the app's globals. Round 12856
made that branch announce the video by the name the person gave it, so the wrapper calls `customName480` - which the sandbox
never provided.

Measured before changing anything, because the two answers are different rounds:

- in a real page `typeof customName480` is `"function"`, `typeof window.customName480` is `"function"`, and they are the same
  object, so a bare reference resolves at runtime
- round 12856's own guard, which drives the announcements in a page, passes on main
- the stack names `evalmachine.<anonymous>`, the sandboxed copy, not the page

So the app is fine and the guard was wrong. The sandbox now answers the call, and the guard also asserts the announcement uses
the name the app shows - so it covers the branch's naming as well as its rollback, rather than only silencing the error.

Test-only round: one guard file, no bundle, no index.html change.

## Round 12896 (w5, vm sandboxes): no guard may call a name its sandbox does not provide

`round11009-the-search-feed-branch-rolls-back` was red on main because the search-feed branch had started calling
`customName480` (round 12856) and its hand-written sandbox never listed it. The app was fine; the guard reported a broken app on
a path that works.

That is one instance of a shape. A census of every guard that lifts app source into a `vm` sandbox found 88 files calling
`vm.createContext`; 19 of them lift a named app function whose body calls a name their context does not provide. Exactly one of
those was red - the one that had been hit - and the other 18 were green because their assertions never reach the call that would
throw. Not safety: luck of the path.

**Two numbers, deliberately different.** The census counted 19 guards calling *any* name their context lacks; the survey that
ships here counts 7, because it only counts names the app itself defines - the set worth answering. 7 is not a correction of 19;
it is the subset this round can fix.

This round makes the shape safe rather than fixing the instance:

1. `scripts/vm-context-survey.py` reads index.html and every bundle it names, finds each guard's lifted function, and reports
   names the body calls that the context does not provide and the app does define. `--check` exits 1 when there are any.
2. The seven guards that trip it today now answer the names they call - `storageWarn` in all seven, `vpReadObj467` in one - as
   stubs that answer and do nothing, which is what those paths need from them.
3. A guard runs the survey and fails if any guard calls a name its sandbox does not provide, so the next round that adds a
   global cannot quietly leave an old sandbox behind. The eighteen edits are cleanup; this is the part that keeps them right.

A guard that lifts by concatenation (`indexOf('  function ' + n + '(')`) cannot be read statically. The survey lists those
files as skipped rather than guessing - 14 of them today - so the check claims only what it can prove, and says so in its own
output rather than passing silently. A check that reports "7 fixed, 14 I could not look at" is a measurement; a check that says
"all clear" over a tree it half-read is the thing this round exists to prevent.

## Round 12905 (w5, title block): the info card's headline stops ending in a stub

The info card's title is the line a person reads to know what is playing, and it was set with default wrapping, so each line
filled to the last word that fit and the block ended wherever the text ran out.

| viewport | before: lines | before: last / longest | after: lines | after: last / longest |
| --- | --- | --- | --- | --- |
| 390 | 3 (291, 270, 228) | 0.78 | 3 (254, 250, 277) | 1.00 |
| 320 | 4 (202, 213, 230, 140) | 0.61 | 4 (200, 181, 206, 191) | 0.93 |

Same line count, same title height (59 / 78), same card height (472 / 492). The space did not change; the breaking did.

`letter-spacing: -0.005em` goes with it - at 700 weight and 15px the default tracking reads loose for a headline.

**Measured and rejected:** 17px evened the block further (last/longest 0.92 at both widths) but cost a fourth line at 390 and
30px of card height. A bigger headline that pushes the card's actions down the page is a worse trade than a stub last line.

The guard seeds a 108-character title, loads it, and holds both readings at 390 and 320 plus the unchanged parts - line count,
card height, and a short title still on one line with no overflow.

## Round 13164 (downloader): a video can be taken with no audio track

The downloader could trim, convert to MP3, or hand back the site's own audio track. It could not hand back the video with the
sound taken out - the shape a person wants for a background loop, a silent clip, or a video they will lay their own sound over.

Server (`server/app.py`): a new kind, `muted`. It asks for the best video-only stream where the site has one
(`bv*/bv*+ba/b`), and where every format carries sound it strips the audio after the download with
`-map 0:v:0 -c copy -an` - the video stream is copied, not re-encoded, and the saved file carries no audio track at all.

Panel: `Video, no sound` beside the other download buttons, `+ Queue no sound` in the queue row, a `No sound - ` queue label,
and `Fetching the video without sound...` while it runs. Both button names and both sentences are in Hindi and Gujarati.

Guards, because the two halves fail differently:

- `muted-download-no-audio_test.py` drives `do_download` with a fake downloader that writes a real file with both streams and
  reads the result back with ffprobe: video present, audio absent. A second case holds that the ordinary video download still
  has both, so the fix cannot quiet the normal case to make the new one work.
- `the-muted-download-has-no-audio.browser.cjs` drives the panel against a stubbed downloader: the button asks for
  `kind: "muted"` with no format forced, and the queue row reads `No sound - `.

CI discovers every `*_test.py` under tests/ and this round touches `server/**`, so the behavioural proof runs there without a
workflow change.

**Measured while building it, and worth knowing for the next downloader round:** when the stub answered the file request
without `Content-Disposition: attachment`, the app's save link navigated the page to the file and the whole panel disappeared -
the buttons were gone from the DOM, not hidden. That is the stub's fault, not the app's, and the guard now answers the file
request the way the server does.

## Round 13189 (downloader): the audio can be taken in five formats, and only the ones the server can make

The converted-audio download was MP3 and nothing else. The free server's own ffmpeg can make more than that, so a person who
needed m4a for a phone, wav for an editor, or ogg/opus for a game had no way to ask.

Server (`server/app.py`): an `AUDIO_CODECS` table maps each offered format to the ffmpeg encoder that makes it, and
`audio_codecs()` asks this ffmpeg once per process (`ffmpeg -hide_banner -encoders`) which of those it can actually encode.
`/health` reports the result as `audio`, and the same table decides whether a request is allowed - the codec is checked with
the other request checks, before a work directory exists, so a format this server cannot make is refused at the door rather
than offered and then failing at the last step. The converted-audio branch takes the codec, `mp3` stays the default, and
`ogg` asks yt-dlp for `vorbis`, which is its own name for it.

Panel: an audio format row beside the MP3 quality row, filled from what `/health` reports - so a format is offered only where
this server can really encode it, and a codec the panel has no name for is left out rather than shown as a bare token. With
nothing beyond MP3 the row stays hidden. The download and queue buttons name the format (`Download M4A`, `+ Queue M4A`), the
queue row reads `M4A - `, and the format is part of the re-download key and of the recent-downloads row, so two formats of the
same link are two downloads rather than one replacing the other. The sentences are in Hindi and Gujarati.

Guards, because the two halves fail differently:

- `audio-formats_test.py` holds that the download asks yt-dlp for the codec that was picked, that a format this server cannot
  make is refused before anything is downloaded, that an unknown format is refused, and - measured, not assumed - that every
  format the server offers really encodes here: ffmpeg makes one with the encoder the table names and ffprobe reads it back as
  itself (mp3, aac, pcm_s16le, vorbis, opus).
- `the-audio-format-reaches-the-request.browser.cjs` drives the panel against a stubbed server: the chips are exactly what
  `/health` reported, the picked format reaches the request body on both the single download and the queue row, and a second
  load reporting `flac` (real on this ffmpeg, not offered) leaves the row hidden with MP3 as the only format.

CI discovers every `*_test.py` under tests/ and this round touches `server/**`, so the behavioural proof runs there without a
workflow change.

**Two rules the tree enforced while this was built, worth the next lane's time.** A new store needs a home: round 9203 holds
every localStorage key the code touches to one of two - cleared by Reset to default, or kept with a reason - and the gate
refused this round until `vp-dl-codec` was in the reset list, riding the backup as a validated one-word value and named in the
storage list. And the tree has to be at the base the landing was written against before the gate starts, so the prep runs
first and the gate second; a gate that carries the prep itself refuses with "the tree is at X, not at the base" and costs an
attempt rather than the landing.

## Round ' + n + ' (downloader): the name a download is saved under is decided where the browser obeys it

Every download kept whatever name the site gave it, so a folder of clips from one site sorted by nothing in particular. The
card now takes a filename pattern - `{title}`, `{site}` and `{date}` are filled in - but the round's real finding is where the
name has to be applied.

**The page cannot rename a download.** Chrome gives the server's `Content-Disposition` filename precedence over the anchor's
`download` attribute. Measured while building this, against a stub that sends the same header the free server sends:

    download attr "Fixture - Fixture clip.m4a"  ->  saved as "Fixture clip.m4a"
    download attr ""                            ->  saved as "Fixture clip.m4a"

So every save link this app has drawn - the single download and the queue row's Save - has been suggesting a name the browser
ignored. Anyone touching those links again should start from that fact rather than from the attribute.

Server (`server/app.py`): the pattern arrives with the request and is resolved where the header is made, against the real
extension of the file this task produced. A name that would break the file is refused rather than used - empty, carrying a path
separator, or ending in an extension that is not the file's own - and the file's own name is the floor. The device sends the
names it has already saved, so a name that differs only by case from one of them gets a number: on a phone's own filesystem
those are one file.

Panel: a **Filename pattern** field, the pattern saved on the device, sent with both download paths, and the name the server
served recorded so the next request can carry it. The sentences are in Hindi and Gujarati. `vp-dl-name` is cleared by Reset to
default; `vp-dl-names` is kept with its reason in round 9203's list, because it is a record of what was saved, not a choice.

**A version can be claimed before main moves past it.** 13189 was handed v38.3 and wrote it into package.json, while another
round's merge had already carried main to 38.6, so the file walked backwards and a tag cut from main would have been behind.
land.py's downgrade refusal does not fire when the prep writes the file itself, so the prep checks it: the claim must be ahead
of the base's version BEFORE the file is written, and the written value must equal the claim after. The order matters - a check
that refuses after writing leaves the bad number in the tree, which is how 13189 left 38.3.0 behind. 13204 holds v39.8, which
repairs the file.

Guards, because the two halves fail differently:

- `the-filename-is-decided-where-the-browser-obeys_test.py` drives the download with a fake extractor and holds the server's
  six cases: the placeholders fill in, `clip.mp4` saves as `clip.m4a` (a typed suffix is a word, not an extension), a pattern
  that empties out falls back to the file's own name, a path separator never reaches the header, a name differing only by case
  from one already saved gets a number, and no pattern keeps the file's own name.
- `the-saved-name-is-the-patterns.browser.cjs` drives the card against a stubbed server and holds the page's half: the pattern
  goes with the single download and with the queue path, the served name is the one saved, and the name already saved travels
  with the next request.

**Two rules the tree enforced while this was built, worth the next lane's time.** Round 9203 holds every localStorage key the
code touches to one of two - cleared by Reset to default, or kept with a reason - so `vp-dl-name` is in the reset list and
`vp-dl-names` is in the kept list with its reason. And the tree has to be at the base the landing was written against before
the gate starts, so the prep runs first and the gate second.

## Round 13234 (downloader): a download can carry its title and artist

A converted download arrived with no title and no artist, so a folder of saved audio read in a player as a list of file names.
The tags were in the answer the server already held; nothing asked for them.

Server (`server/app.py`): a `tags` flag on the request. When it is true, yt-dlp's `FFmpegMetadata` step is appended - and the
order is the feature, not a detail: a postprocessor list is a pipeline, so tags written before `FFmpegExtractAudio` are tags the
conversion throws away. Appended after it, the tags land in the file that is actually saved. When the flag is absent nothing is
added, so a file from an older app is byte for byte what it was.

Panel: a **Write title and artist tags** checkbox, off until it is ticked, kept on the device, sent with both download paths.
The sentence is in Hindi and Gujarati, and `vp-dl-tags` is cleared by Reset to default and validated in the backup, as round 9203
requires of every store the code touches.

Guards: `tags-are-written-when-asked_test.py` holds the pipeline order, that every unasked shape adds nothing (mp3 without the
flag, tags:false, audio, video), and that a tagged file really reads back with its title and artist through this box's ffmpeg.
`the-tags-travel-with-the-download.browser.cjs` holds the page's half: off by default, unticked asks for nothing, ticked asks on
both paths, unticking stops, and the choice survives a reload.

## Round ' + n + ' (downloader): when a format is gone, the next one the site offers is tried

A download asked for the format a person picked. Sites retire formats, serve them to some clients and not others, or refuse the
one the card listed a minute ago - and the whole download then failed at the last step, even though the same video was still
there in another format. That is the shape that makes a downloader feel broken: the person did nothing wrong and has nothing to
show for it.

Server (`server/app.py`): one retry with the next format the site offers - the best audio where an audio file was wanted, the
best video-and-audio otherwise. The partial `out.*` file is cleared between attempts, so a half-written file is never picked up
as the result, and when every attempt fails the original error stands rather than a success with no file. When the file that
comes back is not the one that was asked for, the answer carries `used: "fallback"`.

Panel: the card says so, naming the extension the file actually arrived as, so nobody wonders why an MP3 request saved an m4a.
The sentence is in Hindi and Gujarati.

Guards: `the-next-format-is-tried_test.py` holds the retry, the marker, the no-retry case and the all-fail case.
`the-card-says-which-file-came-back.browser.cjs` holds that the sentence appears with the marker (naming M4A for a .m4a) and
appears nowhere without it.

## Round 13260 (downloader): a queued row says when the server substituted a format

Round 13235 made the server retry with the next format a site offers and mark the answer, and made the single download say so. The
queue never read the mark: its success path took `s.file` and `s.name` and nothing else, so a batch - the case a substitution is
most likely to hit, twenty rows at a time - arrived in formats nobody asked for with nothing said. A fix that covers the
one-at-a-time path and not the batch path is the shape this seam keeps producing: the promise kept where it was tested and not
where it is used.

The row keeps the mark (`it.usedFallback13260`) so a repaint does not lose it, and says the same sentence the card says, naming
the extension the file actually arrived as. No new sentence, no new store, one bundle.

Guard: `a-queued-row-says-which-file-came-back.browser.cjs` drives the queue twice against a stubbed server - a row whose
download carries the mark must name the file that came back (M4A for a .m4a), and a row without it must say nothing. Red on the
base, green with the change.

## Round ' + n + ' (downloader): a pasted batch carries the filename pattern and the tags

The card's settings were "set once" for two of the three paths that start a download. The bulk loop - the one a person uses with
twenty links - built its items from url, kind, quality and codec only, so the filename pattern and the tags flag never travelled:
twenty files with the site's own names and no tags, after the person had set both. Same shape as 13260: the promise kept where it
was tested, and not where it is used.

The bulk loop now asks for the same two things the single download and "+ Queue" ask for - two calls, no new sentence, no new
store, one bundle.

Guard: `a-pasted-batch-carries-the-settings.browser.cjs` sets a pattern and ticks tags, pastes two links, and holds that every
queued request carries both; then clears both and holds that nothing is sent that was not set. Red on the base, green with the
change.

## Round ' + n + ' (downloader): the bulk queue asks what the pasted links should become

The bulk path's only control was a checkbox, "Queue links as MP3 only" - one special case of the choice a person with twenty
links makes once. Twenty links is the case where a person most wants the settings, and it was the case where the fewest of them
were available.

It is a "Queue links as" select now, offering the four kinds the card already has - Video, MP3, Audio file (no conversion),
Video, no sound - and the checkbox is gone rather than sitting beside a select that says the same thing. Two controls for one
decision is how the card got here.

The migration is the risk, so it is proved rather than assumed: `vp-dl-mp3` "1" comes back as MP3, "0" as Video, and a device
that never chose gets Video. The new choice lives in `vp-dl-bulkkind`, cleared by Reset to default and validated in the backup,
and queued requests already built keep the kind they were built with, so a paste in flight is not dropped.

Guard: `the-bulk-queue-asks-what-the-links-become.browser.cjs` holds the select, the four kinds reaching the request's kind, all
three migration cases, and the choice surviving a reload. Red on the base, green with the change.

## Round  (downloader): /health names the code it is running

A merge is not a deploy. This morning the only way to answer "is the deployed backend current" was to run one download per
function and look at the bytes, because /health named the media-guard revision, the yt-dlp version and the codecs and nothing
about the commit this process was built from. That answer took ten minutes and a burst of downloads; it should take one request.

The host gives every service the commit it built from and the branch it came from, and /health now reports both, shortened to
the length people quote a commit at. Where they are not set - a laptop, a test - nothing is reported, so an absent field means
unknown and never current.

The host exposes no build time. Rather than invent one, /health reports when this process started serving, under a name that says
so. It is not the build time and it is not labelled as one.

Guard: `health-names-the-code-it-runs_test.py` holds the commit and branch when the host sets them, their absence when it does
not, the process start being a real recent time and not a build time, and every key /health carried before still there unchanged.
Red on the base, green with the change.

## Round 13272 (downloader): the server makes room instead of turning people away

The server keeps the last eight downloads so the row's "Download again from this row" still works, and it caps the list because
the free host is small. When the cap was reached, every new request was refused with "Server storage is busy, try again later."
That sentence is true and useless: it says nothing about whether the wait is a minute or an hour, and on the free host it is
fifteen minutes. A person on their fourth download of the morning meets a wall that reads like the app is broken.

The files cannot be deleted as soon as they are served, because the control the row shows is a second click. So the oldest
finished task gives up its place and its files when the list is full, and only a list with nothing finished - every one of the
eight still queued or running - refuses. That refusal now carries the real numbers: how many downloads are kept, for how many
minutes, and how long the oldest one still has to go.

Guard: `the-server-makes-room-and-says-how-long_test.py` holds that a full list drops its oldest finished task and its files, that
a running task is never the one dropped however old it is, that a list with nothing finished refuses, and that the sentence
carries the number of files, the minutes they are kept for and the minutes left. Red on the base, green with the change.

## Round  (downloader): a link that is the file itself downloads

The server runs only named extractors: base_opts() switches the generic one off, and that is the one yt-dlp uses for a bare
file URL. So a pasted .mp4 had no extractor at all and failed with "The media request failed. Try another supported link." -
the sentence that makes a working link look dead. Proved on this repo's own server code rather than guessed: yt-dlp reports
"No suitable extractor found for URL <the file>" for the same link it resolves, "direct": true, when the generic extractor is
allowed. The host was never the problem.

Turning it on widens what this server will fetch, so the price of it is in the guard: a loopback, a private, a link-local and a
non-http link are still refused, in the same words, and YouTube is still refused. What keeps the server safe is not the
extractor list - every connection is pinned to validated public addresses, schemes are http/https only, and ffmpeg runs under
the file,crypto,data whitelist - and none of that moved.

What the server says when it still cannot read a link is the next round's work, on this base, so this round stays one surface:
what the server will fetch.

One thing this round does not touch, recorded so the next reader knows it: the exclusion list is "-youtube.*", and there is an
extractor called youtubewebarchive that the pattern does not match, so it is in the list on the base and still is. It cannot be
reached from a YouTube link - the host check refuses those before any extractor runs - and tightening the pattern would change
what the server will fetch, which is a change that deserves its own guard rather than riding along in this one.

Guard: `the-file-itself-downloads_test.py` holds that the generic extractor is available, that the loopback/private/link-local
and non-http refusals keep their exact sentences, that YouTube stays blocked, and that the unreadable-link sentence replaced the
generic one. Red on the base, green with the change.

## Round  (downloader): a failure says which kind it was

Every failure ended in one sentence: "The media request failed. Try another supported link." That is the sentence that made a
working link look dead this morning, and it was covering two different failures - a link no extractor could read at all, and a
page an extractor did match but could not parse, where the video is there and the site is what changed. Telling a person there
is no video on a page that has one sends them hunting for a different link.

Each now names its own cause and what to do about it: a page with no video says so and points at the page's own download button;
a page whose video could not be read says the page loaded and the server could not read it, and suggests trying again later.

This lands on the base that already downloads a bare file URL, so its guard is red on that base and green on its own tree - the
correct red for a round that depends on the one before it.

Guard: `a-failure-says-which-kind-it-was_test.py` holds both sentences, holds that the unreadable case never borrows the no-video
wording, and holds that neither failure still hands a person the generic sentence.

## Round  (tooling): the toast guard waits its turn instead of racing the app's own note

`round10264-the-toast-announces-the-whole-sentence.browser.cjs` was flaky on main: ten consecutive runs at 7c4ca4bff gave three
passes and seven failures, and the failure read "the whole sentence is in the region: 'This phone may run smoother in Low-end mode
(lighter effects).Turn on'".

The product was right. The toast line queues notes - that is what this lane built - and the guard fired its own note twelve times
300 ms apart assuming the line was free, so a run where the app's low-end-mode prompt still held it read the prompt's words. Twelve
short tries is not a budget, and each raise queued another note behind the one already there.

The guard raises one note now and gives it twenty seconds to arrive: same assertion, same contract, no race. Its failure message
also names what the region carried, so a red line says whether the contract broke or the line was busy with the app's own note.

Proof: ten runs on the base, 3 pass and 7 fail; twelve runs with the change, 12 pass and 0 fail. The old guard still fails for the
same reason, which is the point - going green by being more forgiving would be worse than the flake.

## Round  (worker 5): a filter word with nothing after the colon says so, before the list is blamed

The library search line picks one sentence for the reason nothing is showing, and the order it picked in checked the list's own
state before it checked whether the search could be read at all. In Watch later - empty, as a new list is - typing "channel:"
answered "Nothing in this list yet. Clear the search to see how to fill it." The search was the thing that could not run: there is
no word after the colon, and a person who follows that sentence clears the search and never learns what went wrong. The same order
hid the hint behind a filter card and behind the notes sentence.

A broken filter word is the person's own input and no list state can explain it, so it is answered first - after the one case where
nothing is saved at all, where "Nothing saved yet to search" is the whole truth. Everything else keeps its order: an empty list with
no query still says the list is empty, and a word that simply finds nothing is still not called a broken one.

Guard: `a-broken-filter-word-says-so.browser.cjs` measures five states in one run - the empty list with "channel:" gets the colon
hint and not the empty-list sentence, the same list with no query still says it is empty, the same list with "zzz" still gets the
empty-list sentence and not the hint, and All lists and the full Queue keep the hint they already gave. Red on the base, green with
the change.

## Round  (worker 5): where the search's match highlighting actually lives

The library search already highlights the stretch of a title it matched, and a probe that looks for `<mark>` will find nothing and
conclude the feature is missing - which is exactly the wrong conclusion I reached tonight before dumping a row and seeing the
highlight sitting in it.

It is `span.lshl5558`, inside the row's title span. Measured on main with three titled rows seeded and the query typed into
`#libSearch`: "ebra" marks "ebra" in the row titled "Zebra" and nothing in the others; "ZEB" marks "Zeb", so the match is
case-insensitive and the mark carries the title's own casing; "a" marks the letter in every row that has one; "zzz" marks nothing.
The row's visible text is unchanged by the mark.

Recorded so the next highlighting question starts from `lshl5558` and these four cases rather than from a `<mark>` that is not
there. A second highlight added under a different element name would double-mark every title and teach the next reader that both
are load-bearing.

## Round  (worker 5): what the toast line does with a note it drops, and how to read an empty probe

Six notes fired at once, with the line watched for thirty seconds: it showed "note A", then "note D - 2 earlier updates skipped",
then "note E", then "note F". B and C never appeared at all - they are dropped from the queue, not skipped on the display - and the
next note that does show carries the count of what was dropped. The cap is three, the oldest mechanical confirmation goes first,
and a note that names a consequence is never the one dropped. Nothing vanishes silently: the person is told a count on the next
sentence they read.

The second fact is about the instruments. Twice tonight a probe reported nothing where something was, and both times the app was
right: the search's match highlighting is `span.lshl5558` and not a `<mark>`, and the finder's pinned group heading is translated,
so a walk that matches the heading by the English word "Pinned" reports an empty list in Hindi. When a probe reports nothing where
something should be, read the store and the raw list before believing it - `vp-pal-pins.v1` still held both pins while that walk
returned nothing.

## Round  (worker 5): one refused save says so once, and the queue keeps its other two places

A refused library write raised the same sentence twice: saveLibInner's catch calls storageWarn, and saveLib said the same sentence
again on its own path. One failure put two identical notes into a queue that holds three, so a note somebody else needed was
dropped.

Measured with every write refused and window.toastFail9064 wrapped: two warnings per failure, six for three failures. The stacks
named both callers, and the throttle that exists to keep the warning to once a minute did not hold - a pointer-down resets it, and
the person's own tap is the pointer.

The second call carried nothing the first did not, so it is deleted rather than throttled. The sentence is said once, from the
write that refused. The instrument lesson is in the round body too: a six-second toast outlives the next failure, so reading the
line can show the first refusal's note after the second, and the count of warnings raised is the only honest reading.

Guard: `one-refused-save-says-so-once.browser.cjs` holds three refusals raising exactly three warnings - one per failure, not six
and not zero - the sentence still naming the consequence and the remedy, and one failure plus two other notes still showing all
three on the line. Red on the base (six warnings, and the third note pushed out), green with the change.

## Round  (worker 5): the version rule is two halves, and the third instrument lesson

A prep must not write package.json's version - the landing writes it at commit time, under the lock - but the round's file list
must still carry package.json, or the gate has no declaration to authorise the version the landing wrote.

Measured on 13773, which did the first half and not the second: the log says "put 63.1.0 into package.json after the prep", then
"WARNING this landing does not declare package.json, so the merge carries its base version (62.7.0) and that version cannot be
released", and finally "this round declares no version, so nothing is tagged and no release is cut". No refs/versions entry names
13773 and no tag peels to its merge. Two halves of one rule, and reading it as one thing is how a good fix lands untagged.

The instrument lesson, third of the night: a probe that counts clicks measures clicks. The first Remove on a library row attempts
no write - the row's confirm step takes it - so "three clicks, two warnings" read like a swallowed warning and was really two
refusals. Counting setItem attempts alongside the warnings settled it in one run: 3 refusals and 3 warnings with the fix, 3
refusals and 6 warnings without it. Count the thing that matters, not the thing that is easy to count - and the guard that came
out of it asserts warnings equal refusals, so a click that writes nothing cannot fool it.
