# Lane notes: index

Every lane used to append to this one file, so a landing that touched it collided with every other lane landing at
the same moment - a rebase and a force-push each time, for a file nobody reads in order. The notes now live one
file per lane under `docs/lane-notes/`, and this page is the index. It holds no notes of its own.

Append to the file for your lane. If your lane has no file here yet, add one named after its branch prefix and a
row to this table; do not append to another lane's file, and do not rewrite what is in it.

Before writing a guard, read [guard-discipline.md](guard-discipline.md). Six rules, each one paid for by the round that
got it wrong first, with that round named beside it so the sentence can be checked rather than trusted.

| file | sections | what it holds |
| --- | --- | --- |
| [offline.md](lane-notes/offline.md) | 0 | The offline guard family: the fixed cost every offline case pays (its own https origin, a full app boot, an offline re-open), why a guard in it declares its own GUARD-BUDGET rather than taking the 60 s default, and what a bundle rename costs it. Written as prose, so it has no `## ` sections. |
| [coverage.md](lane-notes/coverage.md) | 25 | Hindi and Gujarati coverage: what is translated, how it was measured, the mechanism that kept five labels English, and the way to measure it again. |
| [downloader.md](lane-notes/downloader.md) | 88 | The downloader lane: what the free server answers for a link that holds several items, and which item a download fetches. |
| [core.md](lane-notes/core.md) | 2 | The core playback lane: the player, the speed and quality controls, loop and A-B, seeking, and the per-video memories those controls write. |
| [library.md](lane-notes/library.md) | 178 | The library and search lane: the automatic backup's three-video gate, what the card's own line promises, and the reminder that still speaks for a device holding only notes. |
| [w5.md](lane-notes/w5.md) | 1 | The single-switch scan and the dock's rest: how the scan steps, what it steps over, and where the mini dock stops after a drag. |
| [w19.md](lane-notes/w19.md) | 76 | Multi-tab and data integrity: what a store the app could not read is kept as and what clearing it costs, the backup that names what it leaves out, the rollbacks that put both stores back, and the traps this lane paid for. |
| [ci.md](lane-notes/ci.md) | 6 | The Actions queue and its API: why cancel accepts and does nothing, force-cancel, and why a concurrency group keyed on the ref was one group for every run. |
| [w2.md](lane-notes/w2.md) | 207 | The captions, settings, shortcut-help and i18n lane. Everything whose branch names w2. |
| [w7.md](lane-notes/w7.md) | 1 | The downloader, the download queue and its status line, and which note holds the line. |
| [round-96xx-97xx.md](lane-notes/round-96xx-97xx.md) | 97 | The same captions lane, from before its branches were named w2/ - cue selects, cloze cards, the caption reader, the sheet. Frozen: append to w2.md. |
| [w3.md](lane-notes/w3.md) | 524 | The storage lane: saves, the write order, what a refused write frees, and the clears the app undoes by itself. |
| [round-94xx-95xx.md](lane-notes/round-94xx-95xx.md) | 7 | Rounds whose branches named no lane: dead keys, formatters, an offer on the wrong surface. Frozen unless a round lands under that branch prefix again. |
| [history.md](lane-notes/history.md) | 7 | Sections from branches that predate the per-lane naming, and one-rule / clean-sweep notes. Frozen. |
| [round-90xx-91xx.md](lane-notes/round-90xx-91xx.md) | 200 | The finder lane: the Search-everything box, its filter, sorting, match highlighting and rows. |
| [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
| [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
| [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
| [w4.md](lane-notes/w4.md) | 79 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
| [w17.md](lane-notes/w17.md) | 200 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
| [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
| [w11.md](lane-notes/w11.md) | 264 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
| [w13.md](lane-notes/w13.md) | 188 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
| [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
| [w15.md](lane-notes/w15.md) | 153 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
| [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
| [queue.md](lane-notes/queue.md) | 52 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 159 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |

| [launching.md](lane-notes/launching.md) | 38 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
| [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
| [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
| [w16.md](lane-notes/w16.md) | 127 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
| [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
| [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
| [w22.md](lane-notes/w22.md) | 34 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
| [w30.md](lane-notes/w30.md) | 16 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
| [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
| [w29.md](lane-notes/w29.md) | 8 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
| [w28.md](lane-notes/w28.md) | 1 | Playback settings truth: whether the Speed card reaches the file that is playing, what the local speed setter owns, and the four card controls that wrote the preference themselves. |
| [slow-guards.md](lane-notes/slow-guards.md) | 4 | Guards that need 120-150 s and are slow, not red: what a killed run prints and why it is not a verdict, the two reasons these runs are long, the measured wall times, and the two shapes that are not slow guards at all (a harness teardown artefact, and a guard reading a /tmp path it never wrote). |
| [message-hosts.md](lane-notes/message-hosts.md) | 3 | Every element the app writes a sentence into: the announcing elements in index.html and the hosts the bundle writes, so a guard can ask the right one. |
| [wait-for-the-signal.md](lane-notes/wait-for-the-signal.md) | 3 | The rule this lane paid for five times in one day: no fixed sleep before a read - wait for the reload, the settling line, the debounced store or the panel's own flag - the five measurements that decided those rounds (16083, 16132, 16135, w11's 12955/12963/12964, 16068), and how to settle the next red guard with a 400 ms poll and a written timeline. |
| [translation-gaps.md](lane-notes/translation-gaps.md) | 2 | sentences passed to T() with no Hindi/Gujarati row, recomputed by round16143 |
The rows above sum to 3420 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
`awk -F'|' '/^\| \[/{gsub(/ /,"",$3); s+=$3} END {print s}' docs/lane-notes.md`. A row's number is meant to be the
number of `## ` headings in its file, `grep -c '^## ' docs/lane-notes/<file>`, and a lane that appends a section
raises its row and this total with it. Whether each row still matches its file is a separate check, and this line
does not claim it: the number above is only ever the sum of the rows as they are written.

## A merge's version is not its round's version

A merge's `package.json` does not say that its round published a version. Only the merge that CHANGES `package.json`
against its own first parent owns one:

    git diff <first-parent> <merge> -- package.json

A round that declares no version - a docs round, a guards round, a tooling round - carries its base's version into the
merge, so two or three merges in a row can all say `196.7.0` and only one of them is the round that published it. Reading
a version off a merge and calling it a collision is how a clean history looks broken: on 2026-12-29 the merges for 16018,
16114 and 16112 all said 196.7.0, and only 16112 had bumped it and owned the tag (v196.7, object e7800d155, dereferencing
to de7c777b9). Check the diff against the first parent, not the file.

The same rule decides which merge a tag belongs to when the allocator is asked, and it is the reason `rounds/needs-tag.md`
records a version at all: a row there is a version that a real publisher declared and nothing tagged. See the method note in
that file before adding a row - a row is only a row if the tag is really absent.

## Measuring a row that is hidden

The library's search hides rows instead of removing them: a filtered-out row keeps its node, its place in the DOM and its
classes, and only stops being laid out. A probe that counts `.lib-item` nodes therefore reads "nothing changed" for every
query - which is how round 13015's note came to record the search as unmeasured when it was working all along.

Count what is laid out, never what exists: `el.offsetParent !== null`, or `getBoundingClientRect()` with a non-zero width
and height. The rule is not about the search: it applies to every surface that filters, folds or hides - the folded Watch
later rows, the rows behind a closed section, the panel a toggle has hidden.

And when a probe shows nothing changing, suspect the instrument before the app. The shape that works: one query matching
exactly one seeded row in one list, with the other lists expected to reach zero visible rows, so a blind probe fails loudly
instead of reading as a clean result.

The same blindness has a second form, and it outlives the probe: a guard that seeds a store by hand keeps passing after the
app changes the shape it writes. Round 12867 covers "a forgotten file takes its positions with it" and is green against a
seed of `{"file-1.mp4|v1": ...}`, a key shape the app stopped writing when round 7548 keyed per-file memory by
`"file:<name>|<size>|<modified>"` - against the real shape the comparison never matches and the file's saved place is left
behind. So seed through the app's own path, or read the shape from the code that writes it, and never by hand.

## Driving two tabs

The multi-tab behaviour of a store is not proved by dispatching a storage event: that proves the listener fires, not that
the app ends up right. Open a second real page from the same browser context (`page.context().newPage()`), load the app in
it, act in one page and read the other. The four cases in w19's note were driven that way - a favourite removed, a bin row
restored with the panel open, an archived row unarchived, a queue reorder - and each read the second tab's own DOM and the
store afterwards.

## The prep gets the lander's base: build on VP_BASE, never on HEAD

A landing that has to re-apply a round hands its prep the base the commit will be built on, in `VP_BASE` (and `BASE` for a
prep that reads the plain name). That base is the tip the lock holds - it is not whatever HEAD the worktree happens to
carry, and it is not a base the prep fetches for itself.

So a prep starts like this:

```sh
set -e
BASE="${VP_BASE:-$(git rev-parse origin/main)}"
git reset --hard "$VP_BASE"
TREE="$VP_BASE"
```

and everything it builds is built from `$TREE`: the module, the file list, the declarations. A prep that resets to `HEAD`
or to its own fetch describes a tree nobody is committing, and the landing then re-applies a module that does not match the
commit - w6's 14890 is exactly that, and the module said so only after the gate refused it.

Two more things a prep owes, for the same reason:

- idempotence: it runs more than once, and a second run must leave no orphan bundle and no stale module;
- the plan on stdout, in the lines the landing reads: `base <40-hex>`, `files <paths>`, `delete <paths>`, and `patch <paths>`
  when it regenerated the module.

A prep that hands a module `package.json` owes it one more thing: `--declarations-only package.json`. The landing writes the
version line into that file inside the lock, so a module that carries a COPY of it is built before that write, and the copy puts
the old version back - the gate refuses it as a dropped line, and a landing that refuses its own module is the hardest kind to
read. `--declarations-only` writes the base hash and no copy, and the landing writes the version itself.

The same holds for a fixture guard that builds a module: if it puts `package.json` in the mkpatch file list, it has to pass
`--declarations-only package.json` too, or it is staging a shape no round may use (round 12708's stack was red on main for
exactly that).

## A mutation lands in the file the sentence comes from, or it measures nothing

Round 16138, w12. A guard that pins a user-facing sentence can be fed that sentence from three places: the page's own inline
script in `index.html`, an app bundle's translation table, or the service worker. Mutating the wrong one leaves the guard
green and the green says nothing about the guard. Two verdicts were drawn wrong this way in one sitting before the
instrumented run settled it.

So: grep the sentence across `index.html`, `sw.js` and `app-*.js` and mutate the copy the app actually reads (for English
the document's inline script wins over the bundle's table), print the mutation's occurrence count, and - when the colour
is surprising - print what the page fetched for its own script src after boot (`hasMut` true, `hasOrig` false) plus
`navigator.serviceWorker.controller` and `caches.keys()`. A green with the mutation in the right file is the finding; a
green with the mutation anywhere else is a measurement of nothing.

Break the sentence the guard reads; do not tag it. Measured twice in one sitting on round10102, on the offline banner's
promise: mutating "saved offline copies can play without internet" to "MUTBAN saved offline copies can play without
internet" leaves the guard's own `/saved offline copies can play without internet/` matching, so the guard came back green
and read as blind - twice, once against `index.html` and once against `app-1`. Replacing the phrase itself with "copies can
play without internet" turned the same guard red on its next run, and it was the app's table in `app-1` that painted the
banner, not the markup in `index.html`.

So a mutation has to remove the words the assertion looks for: rewrite the sentence, or cut the fragment a regex matches,
rather than putting a tag in front of it. A guard whose regex only matches part of a sentence needs that part changed, and
a mutation that leaves the matched text intact measures nothing at all - the same nothing as mutating the wrong file.

## Guard and tooling rounds go in a batch (from main, through w13's 16442)

A guard or tooling round costs the same pull request, gate and merge as an app round, and that fixed part is most of a
landing's API calls. 16442 landed two guard rounds as one pull request with two commits for 34 calls - 17 per commit, against
34-43 for a single landing the same night. The plan format, the one-`--files` rule and the shared-version rule are in
[w13.md](lane-notes/w13.md), under "One pull request, several commits".

## The post-merge bundle check has to run on every file it reads (from w13's 16497)

.github/workflows/bundle-names.yml runs scripts/check-bundles.sh on a merge to main, and its paths list was missing
scripts/bundles.manifest - the file the check reads to compare each bundle's name against its bytes. A merge that only rewrote the
manifest ran no check at all. The list is a guard's job now: tests/round16497 reads the check's inputs and the workflow's paths and
asserts every one of them is there.

## A tag is not a Release (from w13's 16522)

A cut tag whose Release never arrived used to be invisible: the sweep only asked whether the tag existed. It asks every recent merge
about its Release now, names the ones missing and dispatches the workflow for them. In its first hour it found three. When you read a
landing as finished, read the Release and not only the tag.
| [at-risk-sentence-pins.md](lane-notes/at-risk-sentence-pins.md) | 275 | The guards whose pinned sentence carries a number or advice: the 275 files that will break when the app rewords a sentence (150 counts, 78 refusals, 61 advice), the 2,589 assertions that already pin a shape, and the rule that came out of 8974/8978/9003/9002 tonight - fix on failure, never convert blind. |
| [landing-subject-corrections.md](lane-notes/landing-subject-corrections.md) | 0 | Landing subjects that need a correction: the ones that described a shape the round did not ship, with what actually landed |
