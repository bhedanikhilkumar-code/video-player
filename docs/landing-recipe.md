# The landing recipe: five minutes before a lane's first landing

Last true: 2026-12-24. Every line below is a refusal or a wrong number seen on a real call in the week to that date, and each
one names the round or the rule that paid for it. Nothing here is advice nobody has needed. If a line stops being true it is
because a script changed, not because a lane outgrew it.

Whoever lands a change to scripts/land.py updates this page in the same round. In one night land.py changed shape
five times, and a page that says when it was true without saying who keeps it true is honest rather than durable.

What a guard has to prove before it counts is a different page: docs/guard-discipline.md, and how two rounds ride in one
landing is a third: docs/lane-notes/stacks.md. This one is only the landing.

## Prefer `index.html`; rename a bundle only when the change cannot live there

Paid for on round 13844 on 2026-12-24, after four aborted launches on four different bases. Every one failed the same way:
the base moved while the landing waited for the lock, the move renamed `app-1`, and the `--delete` still named the bundle of
the base the round had been prepped against. Lock waits that morning ran from 3 to 265 seconds, and the fleet renames a
bundle most times somebody lands, so a static `--delete` cannot keep up. A CSS rule and a small observer moved into an
inline `<script>` block in `index.html` turned the same round into a single-file change, and it merged on its first launch.

So: a change that can live in `index.html` - CSS, an inline script block, markup - goes there, and the round touches
`index.html`, its guard and its notes, with no bundle, no manifest and no service worker in the file list. Rename a bundle
only when the change is inside one and cannot be expressed outside it, and expect to lose attempts when you do: budget for
re-prepping against the base the lock actually holds, not the one you started with.

This rule sits above the four bundle steps below rather than beside them, because following it makes them unnecessary.

## A test that reads the page reads it through `page-source`

Paid for on round 13982 on 2026-12-24: four test files read `index.html` through their own `path.join(root, 'index.html')`,
`round9351` refused main naming them, and by the time the round landed the list had grown twice - three more files appeared
from rounds that landed while it waited for its slot. Every fix was two lines and the guard was right every time; the cost was
that the round could not land until the moving list stood still, and it took two attempts because another lane touched the
same guard mid-flight.

So: a round whose test reads the page, or wants the name of a bundle the page loads, takes it from `tests/page-source.cjs` -
`require('./page-source.cjs')(root)` for the page as a browser assembles it, with the external scripts inlined, and
`require('./page-source.cjs').namedScripts(root)` for the names of those scripts. A hard-coded path to `index.html` makes the
test a source reader that `round9351` will name; the documented exceptions are the packaged copy under `dist/`, a page the test
writes itself, and a test whose subject is the raw markup or a count of what the page itself carries - each named in that
guard's `ALLOWED` list with its reason, rather than left to be discovered.

This is the test-side rule. The bundle-side rule - assert the target is in the file you read, and print the file and
the line it was found at - is its own section below; a round that edits a bundle follows both.

## An edited bundle is not an edit: the name is the cache key

Paid for on round 13831 on 2026-12-24, and it is worse than a false red because nobody investigates a pass. An app
bundle's name carries the first ten hex of its own sha1, `index.html` names it, and the worker serves `app-*.js`
cache-first under that name. Edit the file and keep its name and every page afterwards loads the bytes the name was
cached with, so a guard run against the edit measures the old code and passes. It measured the old bytes twice before
the trap was found.

The four steps, in this order, and the prep does all of them:

1. Edit the bundle the base's `scripts/bundles.manifest` names.
2. Copy it to a new name built from `sha1sum FILE | cut -c1-10` and delete the old file. A copy and a delete, never
   `git mv`: land.py reads `git status --porcelain -z`, and a rename's second path arrives as a bare record whose first
   two characters are taken as its status, so a renamed bundle reads as `-<hash>.js`.
3. Repoint `index.html` and `scripts/bundles.manifest` at the new name, and declare all three in `--files` along with the
   old name so the deletion is carried.
4. Run `sh scripts/check-bundles.sh` before the gate. It refuses a bundle whose name is not its own content hash and an
   `index.html` that points at a name the manifest does not carry.

`dist/video-player/` keeps its own copy of each bundle and its own `index.html`, and the harness does not serve it - it
serves the directory it was launched from. A stale `dist/` copy is therefore not a reason to edit two trees, and editing
only `dist/` measures nothing at all.

## Three refusals a round that touches a bundle will meet

Paid for on round 13831 on 2026-12-24, in one landing, in this order. The sentences are quoted so a lane recognises
them; each one is the desk refusing something that would otherwise have merged.

**1. A deleted file is not carried by `--files`.** A renamed bundle's old name has to be in `--delete` as well as
declared in the patch module:

> `app-1.bbb7a9ba9e.js is declared absent, but the commit does not carry its deletion (it is in neither --files nor
> --delete) and it exists at 788f5f3b. A declaration is not a change: either name it in --delete so the deletion
> travels in this commit, or drop the declaration if the base never had it. Note that --files alone will not do it:
> land.py drops a path that is not on disk from the file list, so a deleted file named only there is never carried.`

**2. `package.json` cannot be declared and patched at once.** The landing writes the version into `package.json`
under the lock. Declare its base hash in the module and the two collide:

> `the patch module /tmp/module-13831.py declares package.json as a whole file, and the copy it carries drops a line
> no patch script accounts for: '  "version": "65.0.0",'. A whole-file copy is a claim that nobody else changed the
> file; when that claim is false this landing reverts the other lane's change and merges green, which is how 13091
> took 13088's change out of tests/fake-player-iframe.cjs. Either carry the removed line in the module (mkpatch writes
> them into REMOVED when it is handed the file), or patch the file's lines instead of replacing it.`

The way through, measured: name `package.json` in `--files`, do not declare a base hash for it, and pass
`--fix-version`. The desk then writes the version itself and says so.

**3. "Already matches the base" is not a failure.** After an aborted attempt or a re-apply, a file the round expects to
change can read:

> `package.json already matches the base you gave (85b0c110), so it commits as no change. That is not your patch
> failing: if an earlier attempt of this round merged before the call died, this file is already in. Check the merge
> before re-running - git merge-base --is-ancestor <your sha> origin/main - and if it is in, land only the files that
> still differ.`

Read it as the desk telling you what the commit will carry. Check `git log origin/main --grep=<round>` before deciding
the round failed, and never re-run it blind on that line alone.

## The offline shell keeps its own copy of the name

Paid for on round 13844 on 2026-12-24, at the gate rather than at preflight. `sw.js` precaches the shell under one cache
name - `var CACHE = "vp-shell-v16"`. A device online through a rename gets the new document and the new bundle,
because the document is network-first and its install plan is built from what the document names; what a stale `CACHE`
leaves is the old bundle in the cache as dead weight, about 11 MB per deploy, which `activate()` drops when the name moves.
The shape that does break a page is the reverse - a `CACHE` bump whose new document names a script the install has not
cached. The offline guard refuses the landing with:

> `the shell must save the script the page asks for: /app-1.<new>.js (saved: /app-1.<old>.js, ...)`

`scripts/check-bundles.sh` does not catch this: it compares names, `index.html` and the manifest, and all three can agree
while the shell is stale. So a bundle round bumps `sw.js`'s `CACHE` in the same commit, and `sw.js` is declared in
`--files` with the rest.

## 1. Claim the number, then write it down

Run `python3 scripts/land.py --number --lane w8` at the moment the prep starts, and write the number to a file before any
other step. A claim is not reservable: if the call that took the number dies before it records it, the number is spent and
the lane is holding a prep that names a different one. w19 lost a window to this and w8 lost one of its own.
Two more ways the claim refuses a round that is otherwise ready, both measured on round 13402 on 2026-12-22: a claim ref pushed by hand carries no lane, and the landing stops with "number 13402 is claimed by a lane that did not name itself, so this round is not using it"; the claim has to be written by `--claim 13402 --lane w8`, and `--lane w8` has to be on the landing call too, or claim_check refuses the lane's own claim with "number 13402 is claimed by w8 0 h ago, so this round is not using it".

## 2. The flags, including the two a landing will never read for you

- `--branch` and `--base` on every landing. Only `--from-gate` reads them from a report: a gate call that names `--base` and
  not `--branch` aborts with "`--branch` is required. `--branch` and `--base` are named on every landing, and only
  `--from-gate` reads them from the report" (round 12852).
- `--prep <command>` or `--no-prep` on both calls, even when the edit is already sitting in the tree: "a landing must pass
  `--prep <command>` so this script can re-apply it onto a moved base, or `--no-prep` to say you will re-apply by hand". The
  `--from-gate` finish stops on that same question after the gate has passed, so a lane that re-prepped by hand still has to
  say `--no-prep` twice (round 12852).
- `--test <path>` whenever the round changes a `tests/` path or a boot file: "this landing changes %s, so it needs `--test`
  naming the test that proves the round". Repeat the flag for more than one test, because a second `--test` used to replace
  the first.
- A patch module for every round, a note-only round included: without one the gate refuses with "the patch module %r does not
  exist". `python3 scripts/mkpatch.py OUT.py BASE_SHA FILE...` writes the declarations.
- A file whose patch removes a line needs the `BASEFILE_n` and `WHOLEFILE_n` pair, not the base hash alone: without the pair
  the gate audits the file line by line and refuses with "a removed line is not authored by any patch script". Round 12833's
  one-word wording fix is the case, a comment in a test file going from "seek bar" to "volume control", one line out and one
  line in, and it is the case most lanes meet first.
- `rounds/NUMBERS.md` is in every round's file list and takes its own declaration in the module.
- A prep removes only its own module, or resets hard afterwards - never a glob over `scripts/patch-*.py`. The repo tracks its
  old patch modules, so a tidy-up glob over that directory deletes tracked files that no round declared, and the commit carries
  a large deletion nobody authored (round 13797, from w3: a prep that tidied the patch directory would have landed as an
  unauthored deletion of every module in it).
- `--files` is required, and the prep's own `files` line does not satisfy it: round 13402's first call stopped with "`--files` is required. `--branch` and `--base` are named on every landing, and only `--from-gate` reads them from the report; `--round` exempts the message files and the file list, not these".
- A prep that writes the round's own row in `rounds/NUMBERS.md` makes the landing refuse the number it has just claimed: "round 13402 is already recorded in rounds/NUMBERS.md against w8, so that number is taken". land.py writes that row itself before the commit, so the prep resets the tree and leaves the file alone, while `--files` still names it (round 13402).
- A row can only leave the ledger by declaration. `merge_ledger_with_tip` writes the ledger as the tip has it plus this
  round's row, never as the work tree has it - a stale snapshot once deleted 62 landed rows in one commit - so a round that
  deletes a row and does not name it in `DELETED_ROWS` in its patch module commits the row back. The prep's tree will have
  the row gone and the gate will pass on that tree, and the merge stat is the tell: `rounds/NUMBERS.md | 1 +` means only
  the new row went in. Round 13408 removed five rows that way and round 13409 removed them again with the declaration.

- A round that changes a test file must name it with `--test`, or the landing stops before the commit: "this landing changes
  tests/<file>, so it needs --test naming the test that proves the round (nothing was committed)". Nothing is lost when it
  fires - the claim stays the lane's, the branch is not pushed, and the same number can be used again - and it is the refusal
  that keeps a landing from carrying a test nobody ran.

## 3. The words

- The message file's first line is the commit subject and the line the round number is read from. It must open
  "Round N: ...", and "N: ..." is refused as "this landing names no round number".
- The title file and the message must name the same round, or the landing would take a number its own message does not start
  with.
- The number is written into the words, never left to a variable. A title or body still carrying a placeholder is refused
  before anything is committed, and a commit subject is permanent once the merge is on main.
- A one-paragraph message file makes its own prose the subject, so an earlier round mentioned inside it reads as the round
  being taken. Put "Round N: ..." on line 1 and mention other rounds in the body.

## 4. The tree

- A bundle is discovered by the anchor the prep edits and is never named. Editing it renames it, and so does another lane
  landing a bundle round while the lane prepares. Run `scripts/vp-relink.cjs`, take the new name from its output, and
  declare the old name absent in the module (rule 68; round 9987's glob over the worktree picked up a leftover).
- A fresh worktree has no identity, and the refusal arrives after the lock. A worktree of a bare clone commits as
  "Instinct Agent <agent@instinct.com>", land.py refuses a commit that is not under the owner's address, and it refuses it
  after taking the landing lock. Set `user.email` and `user.name` in the worktree first (rule 67; round 12848 paid four
  refusals for this, three of them not about the change).
- A gate proves the base it names, so check the report's base against `git rev-parse origin/main` before the finish. When
  main has moved, re-prep on the new tip and gate again rather than landing against a stale base. Round 12852 re-prepped
  because main went from 54cd55a4 to c366fc0a between its prep and its slot, and the gate then proved the tree that landed.
- **Pass `--prep`, and do not land on a base named at prep time.** A base named when the prep runs is stale by the time the
  lock is taken: main moved every two to four minutes through the night of 23-24 December, and a lane that named its base
  once paid for it with aborts, a re-prep and a regenerated module, three times in one round (w11, round 13824). A landing
  given `--prep <command>` re-applies the round onto whatever tip exists at lock time, so the base it gates is the base it
  merges into, and the lane stops racing the fleet.
  The prep that makes this work prints three lines - `base <sha>`, `patch <path>` and `files <paths>` - and it writes its
  own module with `scripts/mkpatch.py`, appends a `BASEFILE` line for `rounds/NUMBERS.md`, and declares a deleted bundle's
  old name as absent. It must not reset the tree when land.py has already written the round's ledger row: guard the reset
  on the row being absent, or the reset wipes the row and the version and the landing reports "`rounds/NUMBERS.md` already
  matches the base you gave", which reads like a stale ledger rather than a wiped one. `--files` is still required even
  with `--prep`, and it is the one flag the prep's own `files` line does not satisfy.

## 5. Two calls, not one

A landing that does not fit one call is `--gate-only` in the first call and `--from-gate <report>` in the second, and the
second reads the first's report. The gate takes the landing lock even when nobody holds it, so the gate phase needs about
55 s of budget and the finish about 56 s.

The wall is 120 seconds and it is fixed: a lane's shell refuses anything longer, 180 was refused outright at 22:43, which is
why land.py's CALL_BUDGET is 105. The shape to use is the split, because it needs no background process at all: gate-only in
one call, from-gate in the next, each inside the wall. A detached launch with `setsid` does survive the return, which w3's
probe showed by writing its file forty seconds after the call had returned, but the runtime prints its terminated-children
notice whether or not the child survived, so a lane that reads that notice as a failure is misreading it, and that is what
happened to a landing tonight that had already completed. Check a detached launch with a file on the far side of the return
and never with the notice. The exact command lines, including the detached form and the notice caveat, are in docs/lane-notes/launching.md.

If the call dies anyway, read what the repo says happened before treating it as a failure. A merge that landed and a call
that died after it look identical from the outside, and the difference decides whether the next move is `--resume <pr>` or
a rebuild: check the branch and the round's row in `rounds/NUMBERS.md`, not the lock, because the dying call has already
released the lock itself and its state tells you nothing. Round 12854 died two lines past a merge that was fine, with only
the branch deletion left, and `--resume` finished it.

A merge refused while the call is still alive is the same question with a different symptom. Round 13308 and round 13381
were each refused at the merge with `http 405` and a body saying the base branch was modified, while the pull request's own
state read `clean`; the first was read as a conflict before anyone tried the resume, and the second was round 13377 landing
while its gate ran. A 405 there is a base that moved or a check that is still pending, not a conflict and not a reason to
re-prep: the round is committed, verified and pushed, and `python3 scripts/land.py --resume <PR>` waits out the pending
check, merges, proves the merge, releases the claim and deletes the branch. Two of this lane's three landings paid that one
command and nothing else, so try it before reading anything else into the number.

## 5b. The orphan chrome line is not load

`land: orphan chrome: killed N, remaining N` is a bookkeeping count, not a reading of what the box is doing. On
2026-12-22 the downloader lane found 157 chrome processes behind that line, every one of them a zombie whose parent is
pid 1: already dead, costing no CPU, and unkillable, so the number stays where it is however often it is killed. When a
landing feels slow, read the guard times, not this line; the browser guards are 34 to 47 s of real Chrome launch each,
which is where the seconds actually go.

## 6. The count

Two figures at the same sha, from a bare clone: `git clone --bare --filter=tree:0 --single-branch --branch main`, then
`git rev-parse --is-shallow-repository` false, then `git rev-list --count --since=...` for 12-19 and for 12-20, and the
difference is the closed day. A since-midnight figure that spans the boundary is wrong by the new day's commits: the count
reported after round 12852 read 404 since 2026-12-19 where 16 of those were today's, so the closed day was 388 rather than
the 396 that had been quoted from a figure taken at another sha (round 12853).

## 6b. What a sampled guard is allowed to spend

A guard that declares no budget of its own gets 60 s when its own name ends `.browser.cjs` and 30 s otherwise (round 13381),
because the census measured five undeclared browser guards at 28.5 to 47.0 s, all passing, and a 30 s default failed four
of them. `VP_BROWSER_BUDGET` and `VP_NODE_BUDGET` override both, and a declaration in the guard still wins over every
default, so a lane that has measured its guard writes the number down rather than relying on the split. The sample line
names the guards it ran (round 13308), so the cost of a call can be read off the log instead of guessed at.

## 6c. A fake landing, driven through the chain

`scripts/fake-landing.py` drives a fake landing through `land.py`'s own pre-flight chain with every API read and write
answered locally: nothing is pushed, nothing merges, and the pull-request call is refused so no case can leave the
machine. Run it from a checkout that is at `origin/main` - `python3 scripts/fake-landing.py clean|stale|undeclared|added`
- and each case exits 0 when the chain refuses in the sentence it names, prints SKIP when the tip has moved under it, and
exits 1 when the refusal is not the one it was written to show. The four cases are a clean round that stops at the
version check, a stale base, an undeclared file that loses a line, and one that gains a line (round 13385). A change to
`land.py`'s pre-flight or to the gate's changed-set rule keeps all four passing.

## 6d. An index row counts sections, and the gate is the only thing that reads it

`docs/lane-notes.md` carries one row per lane note, and the row carries a count of that note's sections. A docs round that
appends a section to a lane note changes the count and leaves the row alone - and since no landing touches the index
otherwise, nothing in the path would notice. The gate does: it reads the row and refuses with "`<note>` now carries N
section(s) and the index says M, so the round that appended the section did not raise the row".

Round 13392 is the case. `stacks.md` went from six sections to seven and the landing was stopped until the row went to 7 in
the same commit. Three shapes of this trap have now been paid for: a path listed in the prep and not written (refused at the
commit), a path written and not listed (lands an index that disagrees with the page), and this one - the row describing a
count. The third is the one that would have landed silently, because the file it should change is not one the round is
thinking about.

## 7. Two rounds in one landing

A measured sample, for spacing the windows: round 13402's landing sampled 27 guards (26 passed, 1 failed on the base too, 3 passed only when re-run alone) and took 402.1 s against a floor of 151 s for its shape - the gate's 33.8 s in the earlier call plus 368.4 s in the finishing one, over the floor by 251.1 s. The floor's guard allowance is a fixed 30 s, so the other 251 s is the sample, and that is the number to size a window against when the round touches index.html.

One gate, one pull request, one merge, and one commit per round: docs/lane-notes/stacks.md, written from the first stack
that landed and the three gates that stopped the fleet's first lane stack. This page does not repeat it.

## 8. How to find a hang, because reading the source does not

Eight guards died at the harness wall in one night, each with a log that said nothing but "Test exceeded 120 seconds". Reading the
guard's source and guessing which call could block was wrong every time - seven times, in seven different files. Following the
process tree to the call that was actually waiting found it every time, and each of the six causes was a different call: the API
socket, land.py's fetch, a refusal truncated out of the message a guard reports, the git helper a timeout leaves behind, the
guards' own untimed `git` questions, land.py's untimed `ls-remote`, and a partial-clone fetch that `git log -S` triggers on its own.

The procedure, in the order that works:

- Reproduce it under a blackholed network: `https_proxy=http://10.255.255.1:9 http_proxy=http://10.255.255.1:9`. A hang that
  needs the real network to appear will not appear otherwise, and a fast-refusing proxy is not the same test - it fails where a
  silent firewall waits.
- At ten seconds, take the tree: `ps -o %cpu=,stat= -p PID` twice, two seconds apart, then `pgrep -P` for children and
  grandchildren with their cmdlines.
- A stuck node process with no child of its own is blocked inside node - a promise, a timer, or node's own socket. Zero CPU and
  no socket (`ls -l /proc/PID/fd | grep socket`) means something will never answer.
- `/proc/PID/io` settles it: rchar around 32 KB with wchar 0 is a process that has read its start-up and written nothing - waiting,
  not working.
- Follow the tree all the way down. `node -> node -> python3 -> git ls-remote` is four processes deep, and in the last of the eight
  the wait was in the fourth one. Stopping at "the guard spawns land.py" would have named the wrong process every time.

The fix each time was one line of thinking rather than one line of code: a call that can talk to the network gets a clock, and the
clock that fires prints a sentence the runner can turn into a skip with a reason. Six rounds, one per call - which is the other
lesson: "we fixed the socket" was true four times and incomplete four times.

## The sparse clone: a reset in a second instead of a hang

Measured on 2026-12-23 by w11, landing round 13481. A box that had lost four windows to a reset that never returned now lands
from a checkout a ninth of the size.

The full clone is 818 MB and 92% of it is the history of patch modules: `scripts/` alone is 751.9 MB across 1,265 files, while
`tests/` is 43.8 MB and the app bundles the page loads are 14 MB together. Every round commits a patch module that embeds
whole files, and every checkout materialises all of them. A blobless clone still fetches those blobs one stalled request at a
time, which is why `git reset --hard origin/main` hung past eight minutes with rchar 32 KB and wchar 0 in `/proc/<pid>/io`.

    git clone --filter=blob:none --no-checkout https://github.com/bhedanikhilkumar-code/video-player <dir>
    cd <dir>
    git sparse-checkout set --no-cone '/tests/' '/scripts/' '!/scripts/patch-*.py' '/docs/' '/rounds/' \
        '/.github/' '/assets/' '/server/' '/*'
    git checkout

Measured on the same box, same tips: clone and checkout 16 s, 144 MB on disk against 818 MB; resets 42 ms to 1,550 ms across
gaps of up to 30 commits, none of them hung; and a full landing from that tree - gate OK in 29.4 s, the full default guard
sample, PR #5685 - in 499 s of wall, most of it the sample, the push, the merge and the Pages watch rather than the tree.

### These paths must be in the set, and the gate line that says so

- Root files, whole. `scripts/ci-static.test.cjs` reads `manifest.webmanifest` at the repo root: without it the check dies at
  line 38 with `ENOENT: no such file or directory, open '<dir>/manifest.webmanifest'`, and the landing reports only "the static
  checks failed".
- `.github/`. The CI shard check reads `.github/workflows/ci.yml`: `ENOENT ... open '<dir>/.github/workflows/ci.yml'`.
- `assets/` and `server/`, plus `acorn` on `NODE_PATH`. The check "package build includes only allowlisted distribution files,
  byte-for-byte" runs `npm run build:package`, which needs those paths and a parser the repo does not install for itself. The
  box keeps acorn in `/workspace/vp-test-tools/node_modules`; pass it on `NODE_PATH` with the playwright path.
- `tests/` whole, `scripts/` minus the historical `patch-*.py`, `docs/`, `rounds/`.

With those in place all 135 static checks pass and the gate goes green.

### What the sparse set does not protect you from

It is a landing-path change only. A guard that reads a historical patch module it cannot see will fail rather than pass
silently, and the failure will look like the round rather than the tree - so when a guard fails in a sparse tree, check whether
the file it reads is in the set before believing it about the change. If a guard turns out to need one, it needs the module it
reads or a skip with a reason; neither is a reason to widen the set back to 818 MB.

## The instruments: what a green gate does not tell you

### Prove the instrument before you believe it

Three lanes lost time to this on 2026-12-23, and all three findings were withdrawn. A probe reports what the element it read
said, not what a person would see, and the two differ the moment a dialog is open or the control lives off screen.

- Click and read only inside an element you have proved visible: an offsetParent that is not null, a computed display that is
  not none, a bounding box with width and height. A document-wide search for a button by its text finds the hidden copy first,
  and a click on that one changes nothing while the visible dialog stays open.
- Prove the probe on the passing case before reporting a red. A probe that has never seen a success cannot tell silence from a
  refusal, and an empty string reads exactly like a defect.
- Look for the app's own dialog before concluding that nothing happened. The backup import opens a confirmation before it
  applies; a probe that reads only the card behind it reports the app's question as nothing at all.

The three findings that paid for this line: the pad's double-tap (a cold injection path, not the app), a link error line
(hidden, not repainted), and an import card that seemed to keep a verdict through a cancel (a Cancel click outside the visible
dialog). Each one read exactly like a defect until the instrument was checked.

Three rules from 2026-12-23, each paid for by a round that reported success it did not have. They are one paragraph because
they are one mistake: an instrument that reports a single number for many things cannot say what happened.

- A gate OK is a statement about the prepared tree, never about the commit. After a merge, run `git show --name-only` on the
  landed commit and check the file list against what the round intended - every file present, nothing missing. Round 13515
  landed with two files where its patch module declared thirteen bodies: the guard went to main without the runner patch, the
  ci.yml job or its markers, and main carried a red guard while the gate had said OK.
- A loop over guards must not report one status for all of them. `for f in $(ls tests/*.cjs); do node "$f"; done` returns the
  status of the last command, so a guard can fail and the lane still sees exit 0 - which is what happened to round 13293: it
  printed its assertion, failed, and the lane reported PASS. Collect every failure, exit non-zero, name each one.
- A guard must not assert an exact sentence. Round 8739 is red on main with four of its five cases passing, because the one
  failing case asserts the refusal says "the file moved" while the message now names the hash the tree holds and quotes the
  commit it came from - which is better. Assert the behaviour and the facts that must appear (a wrong declared hash is
  refused, the file is named, the hash the tree holds appears), never the phrasing. A guard keyed to wording goes red every
  time somebody improves the wording, and a red that means "this got better" costs a window and teaches a lane to distrust
  its own guard.

- A red guard about the tool itself is the one red everybody assumes is the box. Round 13656 added 43 lines after
  main() in scripts/land.py, which broke a 40-line bound in reexec_target_ok() and made every lane print "origin/main's land.py
  does not run to the end of its own file" and run a local copy instead of the landed tool. tests/round8545-a-resumed-landing-
  also-runs-mains-tooling.test.cjs went red at that moment and said so in that exact sentence; it stayed red for about fifty
  minutes and every lane that saw it read it as the box rather than as a report about main's tool. A red that names the tool
  is the one red worth reading first, because it is the only one that can be wrong about every landing at once.

### Three more things the sparse set needs, and one number to read first

- A patch must not change a function's return shape. Round 13683's box-record patch prefixed a string to what
  about_to_run_sentence() returns, which is a tuple - the landing died with "can only concatenate str (not tuple) to str" at
  the point where it was about to run guards, while the round's own guard passed, because the guard drives box_state_line and
  the landing drives the wiring. A guard proves the function it drives; only the landing proves the wiring.
- `npm ci --ignore-scripts` in the clone. The static check runs `npm run build:package`, which needs the devDependency acorn;
  without it the check dies with "the stripper needs the acorn parser, and this worktree does not have it installed". Three
  seconds, three packages - cheap enough that nobody should decide otherwise.
- `mkpatch --declarations-only rounds/NUMBERS.md`, so the module declares the ledger row instead of writing the file back,
  and the module declares that file's base hash. A module that writes rounds/NUMBERS.md whole trips the base-content check
  whenever a merge lands in between, so the round needs a quiet tip to land at all.
- The version is computed under the lock, not before it. A prep that computes the version, then queues eight minutes for
  `refs/locks/land`, is computing against a tip that has moved: the round gets refused once per version somebody else
  published while it waited. Keep the older rule - take the version from the tip at prep - with its caveat: it only holds
  when the prep and the lock are the same moment. Make the prep fast (apply, relink, bump the version, append the note,
  write the patch module, about a second and a half, no guard runs) and pass it to the landing, so the version is derived
  from the tip land.py is holding the lock on. The red and green runs are recorded once in the prep's full form, and the
  landing still runs the round's own guard on the tree it commits.
- Before a landing, read 64 bytes of every `tests/*.cjs` in the tree and count the failures. Six seconds on a good volume;
  on a bad one it never finishes, and either result tells you which volume you are on before you spend a window. Measured on
  this box: /tmp (dev/root) 8,715 files, 0 unreadable, 6.1 s; /workspace (the s3 agent volume) did not finish the same walk
  in 120 s. Never keep a landing tree on /workspace - it is also the tree that hung eight minutes in `git reset` and threw
  the EIO inside scripts/ci-static.test.cjs.

### The cost follows the guards, not the directory

### Naming a file in `--files` is what selects the guards, so a stub is not free

Measured on 2026-12-24 by worker 5, and it is the trap that turns a five-minute landing into a fifteen-minute one.

A round's sample is chosen by the files the round declares: every guard whose text names one of them is selected. So a
stubbed `scripts/prepush-check.sh` written into a fixture - a gate that prints `prepush-check: OK stub gate` and exits 0 -
saves the gate's 20.8 s per call only if it is NOT in `--files`. Declared, it is a touched file, and every guard that names
the gate joins the sample: 18 guards, 830 s at their declared budgets, and 5 of them dropped because they would not fit the
call. The dropped ones are the quiet part: the sample says how many it left out, but a lane reading only the result sees a
green landing that measured less than it claims.

The same rule cuts the other way for anyone planning a real gate change: a round touching `scripts/prepush-check.sh` samples
all 18 of those guards. Budget the window for it, or the call dies at the wall with the commit unwritten.

And both ways of stubbing the gate are closed, measured the same night. Left as a working-tree change, the stub is a change
the sampled guards can see, and a guard that drives a landing refuses a tree with an undeclared change - correctly, and in a
way that reads as the guard under test failing rather than the fixture being wrong. Committed on top of origin/main instead,
the base is no longer origin/main and land.py refuses before the gate runs: "this landing is written against 53cd9821 and
origin/main is at <tip>, 0 commit(s) further on - fetch, reset the tree to origin/main and re-apply the change".

So a fixture cannot stub the gate it is not testing, and a guard whose fixture drives real landings keeps paying for them:
round13162 keeps its ~132 s and its 180 s declaration. The avenue that would actually pay is a way for land.py to take the
gate command from its environment, so a fixture can point it at a stub without touching the tree the landing commits - that
does not exist yet, and it is its own round. Naming a closed avenue with the refusal that closed it is worth more than a rule
that sounds neat, because the next lane follows a rule and then concludes its own round is broken.

What a landing costs is set by the number of guards that name the files it touches, not by where those files live. A docs
round that names 106 guards costs what a scripts/land.py round costs, because both put the heavy tier in the sample: an app
round samples about 24 guards and costs roughly four minutes end to end, while a round whose sample runs whole landings
in-process can cost ten minutes before it even reaches the queue. So do not split tooling work into several small rounds -
each one pays the sample again. Batch it into one, and keep the app rounds coming.


### A fixture that names the paths it touches samples the guard that is running it

Measured on 2026-12-24/25 by worker 5, on round 13162's guard: it cost 210 s and almost none of it was the guard's own work.
The guard drives two whole landings inside a fixture, and the fixture touched `docs/probe-marker.js` and
`rounds/NUMBERS.md`. The landing's sample selects every guard that NAMES a file the landing touches - and that guard's own
source spelled both of those paths. So each fixture landing sampled the guard that was running it: 200 of the 210 seconds
were 13162 inside 13162, cut at its own budget, and raising the fixture's call cap "fixed" it by giving the recursion more
room.

Asked land.py directly, inside a fixture built exactly as that guard builds it:

```
RAN=["./tests/round13162-a-finish-cannot-land-unsampled.test.cjs", "./tests/round99-probe-marker.test.cjs"]
```

The fix is to build the paths rather than spell them - `path.join('docs', 'probe-' + process.pid + ...)` and
`path.join('rounds', 'NUMBERS' + '.md')` - so the sample finds only the guard the fixture writes on purpose. 73.6 s after,
against 210 s before.

Two rules follow. A guard that drives a landing should ask what its own text names, not only what it touches. And when a
fixture-driven guard is slow, read the sample line before raising a budget: a declaration raised to cover a recursion is a
declaration that hides one.

### A declaration is for the worst box, and the wall must be named

Two rules from 2026-12-23, the same lesson as the loop status and the starved box: the number you measure under ideal
conditions is not the number the tool holds you to.

- A guard's declared budget is a budget for the worst box, not the best one. Measure it with one other browser guard
  running, because a landing's sample kills at the declaration. w6 measured all 294 guards: the only two close to their
  declarations, 8476 at 85 per cent and 13343 at 83, were fine alone and became 118 and 85 per cent the moment one
  concurrent guard shared the one-core box. 13343 now declares 150 against 68.4 s alone and 96.9 s under load.
- A sweep whose wall is shorter than a guard's declaration turns a legitimate guard into a TIME reading. w6 measured
  round13358 at 111 s against its 180 s declaration, and the sweep's 100 s wall made it look killed - and the overrun rule
  cannot catch it, because the kill happens inside the declaration. So the wall has to sit above the largest declaration,
  or a wall-kill has to be reported as unmeasured with that reason rather than as a result. Either way the number a lane
  reads depends on the wall, so the wall must be named in the output.

## 9. How a lane turns four proved rounds into one stack

Round 13815 (w4), written the night the stack path was read line by line and found already built: 8939 lifted the same-file
refusal for rounds that carry their own prep, 12708 resolves a bundle name per round, 12815 reads a row per round, 13280 hands the
gate the union of the rounds' modules, and 13328 added the helper. What was missing was not machinery, it was the paragraph a lane
needs before it can use any of it.

Each round carries five things of its own: a number claimed from the desk, its row in `rounds/NUMBERS.md`, its patch module, its
test named with `--test`, and a guard shown red on the base and green on the tree. The landing carries one `--stack` with `--round N`
once per round, up to four.

A round's prep:

- sources `scripts/prep-tree.sh` and calls `vp_prep_begin` / `vp_prep_end`. The helper resets the tree when the round lands alone
  and leaves it alone when it is round 2 or later, which is what makes cumulative preps safe.
- does not reset the tree above round 1. `land.py` refuses a round-2+ prep that resets, by name, because a reset wipes the round
  below it and the stack lands one round and loses the other.
- names the bundle as `app-N.*.js` in both `files` and `delete`. The delete glob is resolved against the tree before that round's
  prep - the bundle it renames away - and the files glob against the tree the prep produced. Neither name has to be known in
  advance, which is the only way a second app round can be written at all.

Two rounds may share a file, and app rounds always do, because every one of them renames the bundle. That is allowed when both
rounds carry their own prep: the landing snapshots each round's bytes right after its prep and builds the commits from the
snapshots. A shared file where one round carries no prep is refused, and it should be - the working tree holds the final content,
so the first commit would carry the second round's work with both commits verified.

The lane must not: let two rounds write one ledger row; stack a round that changes a sentence another round's guard pins (tonight's
cap round aborted on exactly that); or stack a land.py round with page rounds in a four-minute window, because a land.py round runs
54 guards in the sampler and does not fit beside them.

### The round file, and the numbers that decide how many fit

Round 13907 (w4). Section 9 says what a round owes a stack; this is the file it hands `--round`, and the four numbers that decide
how many rounds fit in one call. A lane should be able to copy this and change the names.

```json
{
  "message_file": "/tmp/msg13886", "title_file": "/tmp/title13886", "body_file": "/tmp/body13886",
  "files": ["scripts/land.py", "tests/round13886-lock-422.test.cjs", "rounds/NUMBERS.md"],
  "delete": [],
  "patch": ["scripts/patch-13886.py"],
  "test": ["tests/round13886-lock-422.test.cjs"],
  "prep": "VP_NUM=13886 node /downloads/prep-lock422.cjs $PWD"
}
```

Then one call: `--stack --round /tmp/round-13886.json --round /tmp/round-13885.json --lane w4 --branch w4/stack-<a>-<b> --base
$(git rev-parse HEAD)`. Each round is one commit, stacked on the previous one; the gate, the pull request and the merge are one each.

**The version belongs to the last round.** A stack that ships something carries `package.json` in exactly one round's `files` - the
last one - and the landing allocates the number under the lock. A tooling stack carries none: no version, no tag.

**Four numbers decide how many rounds fit one call**, and they are in `scripts/land.py`:

- `GUARD_SAMPLE` = 24 and `GUARDS_PER_ROUND` = 8: the sample is `max(24, 8 x rounds)`, so four rounds get 32 guards and no round is
  starved to pay for the others. This is why a stack is not paid for in proof.
- `GUARD_JOBS_MAX` = 6: six guards run at once on one core, so a stack's sample costs about a sixth of its declared budgets.
- the call budget: `VP_CALL_BUDGET` is 2400 s, and the guard stage's ceiling is the sum of the sampled guards' declared budgets. A
  tooling stack of two has measured 380 s end to end where the same two rounds as singles took 429 s and 580 s.
- `--stack` takes up to 4 `--round` flags (`STACK_MAX`). Past that, the sample stops growing per round and the call budget, not the model, is
  what runs out.

The measured shape to size a window against: two tooling rounds, 380 s; one land.py round alone, 400-800 s depending on the lock.

## Before you edit a bundle: assert the target is in the file you read

The app ships five bundles, `app-1` to `app-5`, and the thing you are fixing can live in a different one than the page's
handler suggests. w13 lost three rounds to exactly that: the clear that ran was in `app-3`'s play-event handler, not in
`app-1`'s media-session sync, so the fix was right and landed in a module that never held it, and the guard stayed red
because the app was already fine. Three rounds, a red guard, and none of it was the app's fault.

So the prep asserts its target before it writes anything, and refuses when the target is not in the file it read:

- Take the file from git, not from a name you reasoned to: `git ls-files 'app-1.*.js'` and require exactly one.
- Read the target out of that file - the sentence, the key, the function, the selector - and fail the prep if it is not
  there. Never edit a bundle you have not confirmed holds the thing.
- Print where it was found, with the file and the line, so the prep names the module itself:
  `prep: found at app-1.5a9d69d54e.js:8789` and then `prep: app-1.0e3ca0b5d8.js -> app-1.5a9d69d54e.js`. A prep that says
  which file and which line it is editing cannot quietly edit the other one.
- When a fix does not move the guard, find the call site from the stack rather than assuming another module. A guard's red
  can be the instrument's mistake, but the stack is where the call actually came from.

Round 13987's prep is the worked example: it took the one tracked `app-1.*.js`, asserted the Settings hint row was in that
file, wrote the page paragraph, the I18N row and the Gujarati map into the file it had just read, and rebuilt the bundle.
Had the row lived in `app-3`, the prep would have refused instead of landing a plausible change in a bundle that never held
the sentence.

## A docs round is a tooling round: three refusals, and the flag that answers all three

A round whose changed set holds no file a person using the player can see - a register section, a lane note, a sweep record -
lands with `--tooling` and no `package.json` in its file list. Round 15291 is the worked example. It took three aborts on
2026-12-28 to find that shape, and each abort named only the refusal that fired, never the one waiting behind it.

1. The patch module is `scripts/patch-module-<N>.py`. An untracked `scripts/patch-<N>.py` is refused with "the patch module
   scripts/patch-15279.py is inside the tree and is not gitignored, so it would be committed as source" (exit 2). Round 15256
   scoped that rule to `scripts/`, where the committed modules live. `.gitignore` covers `patch-module-*.py`, so that name is
   scratch, and the module stays out of `--files` - it is a tool, not a source file.
2. No `package.json` on a base whose version is already tagged is refused (round 15270): "the version its base carries
   (153.3.0) is already published as v153.3 - so the merge would carry a number another merge already owns, and no tag could
   be cut for it" (exit 6). On this repo a merge that declares a version tags it at once, so a docs round meets this almost
   every time.
3. `package.json` with nothing user-visible in the changed set is refused in the other direction: "this landing declares
   package.json, so it would derive a version and cut a tag, but nothing in its changed set is a file a person using the player
   can see ... A tooling change is not a new function" (exit 6).

So the two halves leave no third shape: declaring a version is refused for having no visible change, and not declaring one is
refused because the base number is spent. `--tooling` (round 13317, this lane) is the answer to both - it must not declare
`package.json`, the merge carries the base version, and nothing is published. Measured in order: 15279 exit 2 (module name),
15281 exit 6 (version declared for a docs-only set), 15291 green with `--tooling` on the first attempt.

Two things that do not change for a docs round: `rounds/NUMBERS.md` still takes its row from the landing, never from the prep,
and a round that touches a `tests/` path still needs `--test` naming it.
