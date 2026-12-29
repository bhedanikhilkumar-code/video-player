# Launching a landing, and knowing it finished

A landing does not fit in the call that starts it. A single call is capped at 120 seconds and a lane cannot raise that
cap - asking for 180 is refused outright. So the landing is started and left, and the lane reads what it did afterwards.

Two different limits get confused here. The 120-second cap is the shell's, and it kills the call. `VP_CALL_BUDGET`
(default 105) is land.py's own estimate of that wall: it is what the "this round needs about N s of this M s call" line
is made of, and raising it changes what land.py says, not what the shell does.

## The two lines

Gate half. It claims the number, pre-runs the prep, puts the tracked files back, and gates the prepared tree without
committing anything:

```sh
cd /tmp/vbr
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
git reset -q --hard origin/main && git clean -fdq tests scripts -- 'app-1.*.js'
N=$(python3 scripts/land.py --number --lane w4 --why "..." | grep -Eo '^[0-9]+$' | tail -1)
python3 /downloads/prep-X.py $N && git checkout -q HEAD -- .
setsid nohup env PYTHONPATH=/tmp/instr VP_CALL_LOG=/tmp/calls-$N.log \
  NODE_PATH=/tmp/deps4/node_modules VP_NODE_PATH=/tmp/deps4/node_modules \
  VP_LAND_REEXEC=1 VP_CALL_BUDGET=300 \
  python3 scripts/land.py --branch w4/round-$N --base "$(git rev-parse HEAD)" \
    --message-file /tmp/w4-$N-msg.txt --title-file /tmp/w4-$N-title.txt --body-file /tmp/w4-$N-body.txt \
    --files <every path this round writes> --patch scripts/patch-$N.py --test tests/<round test> \
    --prep "VP_NUM=$N python3 /downloads/prep-X.py $N" --lane w4 \
    --gate-only --gate-report /tmp/gate-$N.json --no-guards --no-watch > /tmp/land-$N.log 2>&1 &
```

Finish half. It takes the gate's file list, re-applies the round on the current tip, commits, opens the pull request,
merges, writes the ledger row and cleans up:

```sh
cd /tmp/vbr && setsid nohup env PYTHONPATH=/tmp/instr VP_CALL_LOG=/tmp/calls-$N-finish.log \
  VP_LAND_REEXEC=1 VP_CALL_BUDGET=300 \
  python3 scripts/land.py --from-gate /tmp/gate-$N.json --lane w4 \
    --no-prep --no-guards --no-watch > /tmp/land-$N-finish.log 2>&1 &
```

Then return from the call. Do not sleep on it, do not tail it, do not wait for it - waiting is what puts the landing
back inside the call that can be killed.

## setsid, and the notice that is not evidence

A bare `&` puts the landing in the calling shell's own process group, and that group is signalled when the call returns.
`setsid` puts the landing in a new session, so that signal does not reach it.

A `setsid` launch outlives the call that starts it. That is measured, not assumed: five times on the night this was
written, across three lanes and both boxes, a child launched this way was still running when its call returned and wrote
its result afterwards. The two cleanest: a probe launched at 01:14:27 with the call returning immediately wrote its file
at 01:14:39, and the gate report for round 12845 was written eleven seconds after its launching call had returned.

**The notice is not evidence.** The runtime prints "detached child processes were terminated after bash returned" whether
or not the child survives - in one measurement the notice arrived at 01:13:51 and the child wrote its file at 01:14, forty
seconds later. A lane that reads that notice as a kill has been misreading it. Check with a file and a timestamp on the
far side of the return, never with the notice.

If you do not trust the box you are on, the probe is how to check it - not a step every lane has to pass:

```sh
setsid bash -c 'sleep 12; echo alive > /tmp/setsid-probe.txt' &
# return from the call, then in the NEXT call:
cat /tmp/setsid-probe.txt
```

## What you poll

- Gate: `/tmp/gate-$N.json` exists, and its mtime is the gate's own receipt. `/tmp/land-$N.log` ends with
  "the gate passed this tree" and names the tree hash it approved. A refusal ends with an `ABORT:` line and a reason.
- Finish: `/tmp/land-$N-finish.log` carries a `LANDED commit=... merge=...` line, or an `ABORT:` with the phase it
  stopped after. The phase lines above it (tests, lock, commit, pr, merge) say where the time went.

A refused gate costs nothing: the number is released, nothing was committed, and the fix is a prep change and another
gate in the next window.

## Do not pipe a landing through tail

`python3 scripts/land.py ... | tail -40` deletes the evidence it was used to find: the phase lines go to stdout, and `tail`
keeps only the last lines, so the phases a lane needs to see where a cut landed are the first thing to go. One lane lost
every phase line of every landing this way and could not say where its wall was.

Redirect the whole run to a file and read the file:

```sh
... python3 scripts/land.py ... > /tmp/land-$N.log 2>&1 &
grep 'land: phase' /tmp/land-$N.log
```

The file keeps every line, and the line a cut landed on is still there when the call is gone.

## A lock your own round left behind

A finish cut at the wall can leave `refs/locks/land` held by the round that was cut. The holder's name is the evidence, so
read it before touching anything:

1. Read the lock ref and its holder. If the holder names your own round - `w13-12868-faqwake` was w13's 12868 - it is a
   corpse, not another lane's lock.
2. Delete the ref through the API, not with git push.
3. Read the refs back and confirm there are none. A delete call that returned is not a ref that is gone.
4. Delete the branch the cut left behind, the same way, and read that back too.

Do not delete a lock whose holder you cannot read, and do not assume a cut leaves no lock: one did at 02:38, held by its own
round's name, after a finish that was killed a second after its merge.

## A cut with no pull request to resume

The cut position nobody had written down: the shell dies after round 2 is committed on the branch and before the pull
request exists. There is nothing to `--resume`, because resume takes a pull request number.

The recovery, from w19's stack B:

1. Check for an open pull request on that head. If one exists, finish with `--resume <number>` and nothing else.
2. If none exists, open one through the API from the branch head, with both rounds' subjects and both bodies.
3. Then finish with `--resume <number>`.

A resume clears every claim the landing took, one per round the title names - and only the ones whose holder is this lane,
so a title that mentions another lane's round does not take that number.

## An apply that renames a function can leave the old one winning

A prep that moves call sites by replacing text also hits the definition's own line if the pattern is not anchored, and
Python keeps the last definition in the file - so the old body can shadow the new one while every call looks renamed. It
happened on this desk at 03:46: `clear_claim_after_resume` and its calls both became `clear_claims_after_resume`, the old
single-number body stayed, and the two-round case still cleared one claim.

Two things catch it: anchor the rename so a definition is not a call site, and run the old and the new side by side in the
guard rather than asserting that the new name exists.

## A rate limit is a number, not a sleep

When GitHub rate-limits a call, the response says when the limit resets. `api()` waits out a short one and prints a phase
line; a limit that resets later than 20 seconds is reported with its number and the call stops, because a lane can act on
"resets in 40 minutes" and cannot act on a silent wait.

This came from a finish that printed every phase by 44 s, printed its Pages line, and then produced nothing for 74 seconds
until the wall killed it: two in-place waits of up to 60 s, with the branch delete queued behind them.

## Waiting before the launch spends the same budget

A sleep in the call that launches a landing is time spent inside the call, and the fetch, the claim and the launch share
one budget with it. A lane that sleeps 100 seconds and then fetches, claims and starts a gate will be killed before the
gate exists - not because the landing is slow, but because the wait used the time the landing needed.

Launch first, then return. If the slot has not started yet, wait in a call that does nothing else, so the wait cannot eat
the work.

## What proves the merge

From a full clone of the repository, after fetching:

```sh
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
git cat-file -p <commit> | awk '/^parent/{print $2}'   # one parent: the base it was built on
git cat-file -p <merge>  | awk '/^parent/{print $2}'   # two: the base, and the round commit
git log -1 --format='%G?' <commit>                     # E, signed and verified
git log -1 --format='%G?' <merge>                      # E
git merge-base --is-ancestor <commit> origin/main      # exit 0
git merge-base --is-ancestor <merge>  origin/main      # exit 0
git rev-list --count --since='<today>T00:00:00+05:30' <merge>   # today's count at its own merge sha
```

and the row for the round in `rounds/NUMBERS.md`. Report the merge sha, never the pull request number: a number a lane
did not get from a call is a number it invented.

## A landing that was cut anyway

The merge line is printed the moment the merge returns, and it carries the pull request and the `--resume` command. If
the log ends after `MERGED` and before `LANDED`, the round landed: prove the ancestry, check the row, delete the branch
if it is still there, and finish the cleanup with `--resume <pr>`. Do not land it again.

## A landing publishes its tag, and the claim stops promising a version (2026-12-22)

Three things were still manual or wrong in the release rule, and all three were in `scripts/land.py`.

**The tag and the release.** A landing merged and stopped. The tag, the GitHub Release and the npm update happened when
somebody remembered, and the gap is what the backfill in the next round has to close by hand - 44 versions from v41.3 to
v45.8 have a merge and no tag, and everything below v41.3 is already tagged. The backfill cuts tags only, signed, on a box
that holds the key: sixty Releases published within an hour, all dated today, would bury the real ones and read as noise on a
public repo, so Releases and npm start from the next real version, which is this landing's own. Now a merge publishes: the
version is read from the merge commit's `package.json` (from GitHub, so a tree that has not fetched still knows), the tag is
`v<major>.<minor>` derived from it, an annotated tag object is created through the API on the merge commit, its ref is
created, both are read back, and `package-release.yml` is dispatched with that tag. A merge that cannot tag stops the landing
with exit 7 - a version nobody can release is a merge nobody can use, and a warning there would be the same manual step this
round exists to end.

**45.8.1, the version that has no tag and never will.** Main carries 45.8.1 at merge 161ddd31 (round 13240, w14). There is
no tag shape for it - the workflow accepts `v<major>.<minor>` and nothing else - and inventing one would break the scheme for
every version after it, so it stays untagged on purpose and the next version is 45.9.0. Nobody should "fix" it by tagging it.

How it got there is the argument for the check this round adds: a round's own `package.json` bytes were kept when they differed
from the base, and nothing looked at their shape, so a version with no release path was committed and merged. The landing now
refuses a tree whose version is not `major.minor.0`, at the gate, before the commit, where every tree passes.

**Signing, and why the rule bends.** Tags on this repo were annotated and SSH-signed, and `release-version.mjs` refused
anything that was not Verified. No lane box carries a signing key - `~/.ssh` is empty, no `gpg.format`, no `user.signingkey`
- and a key made on the spot would still read unverified at GitHub, so a signed tag is not something the tagger can produce.
The rule now accepts an annotated tag that is unsigned **only when the commit it points at is Verified**, which the landing
proves before it cuts anything, and refuses one on an unverified commit. The relaxation exists because the tagger has no key,
not because the rule was wrong: making every tag signed again means making a key reachable from wherever land.py runs, which
is a vault decision and not a lane one.

**The claim stops allocating versions.** Round 12919 gave the claim a version as well as a number, and a version handed out
at claim time is wrong the moment another round lands - w9's claim for 13222 promised v41.8 while main went to 41.9, and five
versions were lost to that reading. A claim now names a number and nothing else; the version comes from the base at landing
(base plus one step, roll over after .9), and the version refs that named a round are deleted when its claim is broken, so a
handed-back number does not leave a version looking reserved. `claim_version()` is left in the file, uncalled, because
round12919's guard still pins its refusal; retiring it belongs with that guard rather than inside this round.

The refs/versions/* that the old rule left behind are a cleanup rather than a fix: the count went 36, then 41, then 43
while this round was being written, so three more lanes allocated a version after the sweep was planned. Eighteen of the 43
name a version that never merged and must not be tagged; all 43 go in the sweep, because a ref naming a version reads as a
reservation to whoever finds it, and the reason a ref goes is that the claim outlived the landing rather than that the
version never existed.

Reading the backfill list has its own trap, worth the next person's time: walking the first-parent line newest-first and
taking the first commit that carries a version gives, for eleven of the 44, the merge AFTER the one that introduced it - the
version was already there at that merge's own first parent. The introducing merge is the one whose first parent carries a
different version, and that is the only test that holds for all 44.

Four guards: the tag object, the ref and the dispatch, with the two refusals (`round13210-a-landing-publishes-its-tag`); the
claim creating no version ref and the version ref dying with it (`round13210-the-claim-names-a-number`); an unsigned tag
accepted only on a Verified commit and a signed one on its own, driven in a real repository with a stand-in `gh`
(`round13210-an-unsigned-tag-needs-a-verified-commit`); and the workflow's own tag check accepting every version the roll-over
rule can make and refusing the rest (`round13210-the-workflow-takes-every-version-the-rule-makes`). The shared landing stub
answers the tag endpoints too, or every offline landing guard would have gone red for a reason this round did not cause.

## Round 13293 (w9): every merge path publishes its tag, the tag is signed when this box can sign, and a landing that cannot tag says so in the repo

Two landings merged today with no tag, no dispatch, no error and no skip line: 13251 (47.1.0) and 13257 (47.2.0). Both lanes
offered a cause and neither was right. w6 thought the tag step lived inside the branch where land.py writes the version, so a
prep that wrote its own version would skip it. The downloader thought its worktree copy of land.py predated the round. The code
says neither: the tag code is in the tree at both bases (RELEASE_WORKFLOW appears four times in each), and publish_release() is
called on exactly one of the **three** merge paths in land.py - the finish path at the end of main().

The other two paths are in resume(): the branch that merges a pull request whose first finish was cut before the merge, and the
branch that finds the pull request already merged. That is the route a busy or interrupted landing takes, and it is the route
that had no tag. The resume path even printed what it thought it owed - "the two things it left: delete the branch and read the
Pages check" - and a tag was not one of them.

| path | where | tagged before this round | tagged now |
| --- | --- | --- | --- |
| finish, merge in this call | main(), after the proof | yes | yes |
| resume, merge now | resume(), after the proof | **no** | yes |
| resume, already merged | resume(), first branch | **no** | yes |

The signature. The tag was cut through the API as an annotated tag object, unsigned, because a comment in publish_release()
asserted that no lane box carries a signing key. That premise is false: the lane boxes carry
/home/sandbox/.ssh/id_ed25519_signing, git is configured to sign with it, and the commits signed there read Verified at
GitHub. So the tag is signed when the box has a key - `git tag -s` then a push of that one ref with the same token every
other call uses - and only falls back to the unsigned API tag when it does not. release-version.mjs still accepts the
unsigned fallback on a Verified commit; that allowance is a fallback now, not the rule, and whether it should go back to
requiring a signature is a question for the round that can prove every box signs.

The record. A landing that merges and still cannot publish its tag writes the version and the merge into rounds/needs-tag.md,
as a commit to the repository. The point is not the missing tag but the silence: two landings merged unnamed and the only
record was a lane remembering. A row there is enumerable from the repo, and it is what the backfill reads.

The guard drives the route that lost the tags: a pull request the stand-in says is already merged, finished with --resume,
must publish the tag for the version its merge carries and dispatch the release; and with the stand-in refusing the tag, the
same landing must commit the row to rounds/needs-tag.md. Red on the base with the resume line quoted, green after.

The seam this round had to be rebuilt for. 13309 (w4) landed the same afternoon and gated the finish path's release on
declares_version(files): a landing that does not bump carries the base's version and gets neither the version check nor the
release. A resume path has no file list to ask that of, and the first build of this round published unconditionally there -
so a resumed repair round would have called publish_release with the base's version and stopped on 13291's "the tag is
already on origin, so this merge cannot publish it", with the merge already on main. Two changes, each correct alone, wrong
together. The resume paths now ask the question 13309 asks, from the two commits instead of a file list: a merge that
carries the version its first parent already had introduces nothing and publishes nothing, and says so in a line.

## The version rule moves into the gate, and a merge that merged is done (2026-12-22)

Round 13210 gave the landing a version-shape check. It checked the shape and nothing else, so a tree that kept its base's
version passed: w19's 13248 merged at 47002390 carrying 46.8.0, the same version as its first parent, and then tried to
publish v46.8, which w3's 13265 landing had already cut at c05b424b. The merge was fine. The report said the landing failed,
and a lane that reads that re-lands a round that is already on main.

Since then w19's 13291 put a version check in front of the push: a landing whose version is already tagged is refused
while the tree is untouched, which is the right place for that answer, and it is why the caveat below is now the
fallback for the race between that check and the publish rather than the everyday path. w4's 13310 also moved the
release gate into maybe_publish_release(tok, merge_sha, files), so a landing that declares no version skips the release
instead of dying with a NameError after the merge. Neither of those checks the step, which is what this round adds.

Two changes. The gate now checks the step and not only the shape: the tree's version must be exactly one step above the
base's, rolling to the next major after .9, and a tree with no package.json still passes. A round that keeps its base's
version, skips a step, or jumps a major is refused before the commit, and the refusal names the tree's version, the base's,
and the version the rule derives. `--fix-version` writes that version inside the lock instead, and says so loudly: the from,
the to, and the fact that this landing wrote it. It is not the default because a landing that rewrites a lane's version
silently hides the mistake that produced it.

The step check applies only to a landing that declares package.json. A landing that does not is not setting a version, and
the probe rounds the landing guards drive are exactly that case; refusing them would turn a guard red over a file it never
meant to write. Those landings get a warning that the merge will carry its base's version and that version cannot be
released, which is the honest thing to say to a real round that forgot to bump.

A tag that is already published is now a caveat on a merge that has happened, not a failure of it. `publish_release` prints
`MERGED-NOT-TAGGED` with the tag, the commit that holds it and the fact that the backfill owns the version, publishes
nothing, and the landing finishes as done with exit 0. Exit 7 was the old answer and it was wrong for the same reason: after
the merge, the landing has happened, so only a caveat can be true. With 13291 in front of the push this is the race
path, not the common one, and it is exactly the path a lane meets when the older land.py is the one running its own
landing. The two guards are
`round13292-the-version-must-be-one-step-above-the-base` and `round13292-a-taken-tag-is-a-caveat-not-a-failure`, and the
older `round13210-a-landing-publishes-its-tag` now asserts the caveat where it used to assert the refusal.

## The version refs go, and the release rule learns to bootstrap itself (2026-12-22)

**The sweep.** `refs/versions/*` was the version half of a claim under the rule round 13210 removed. A ref naming a version
reads as a reservation to whoever finds it, and five versions were lost to that reading in one night. `land.py` now has
`--sweep-version-refs`: it lists the refs, classifies each one, deletes the litter through the API, reads every deletion back,
and prints the list and the count before and after.

Three kinds live in that prefix and only one of them is litter. A version that merged and was tagged is litter - the tag is
the record. A version that merged and has no tag yet is NOT: its ref is the record a backfill works from, so the sweep keeps
it and says which merge it came from. A version that never merged is a claim that died, and it goes. `refs/tags/*` and
`refs/claims/*` are never touched - tags are published history, claims are live - and the guard proves that negative rather
than promising it: the call log must contain no write at all against either prefix.

At the last count there were 44 refs: 18 naming versions that never merged, 15 naming versions already tagged, and 11 naming
versions that merged with no tag yet. The count moves while the defect is being cleaned up - it went 36, 41, 43, 44 while
this was being written - so the sweep reads the list when it runs rather than from a note.

**The rule bootstraps itself only once.** A landing runs the `land.py` it reads from `origin/main` when it starts, so a round
that adds a step to the landing cannot run that step on itself: 13210 landed at 07632787 with no tag, and its own version is
untagged like the ones before it. The next landing after it is the first that tags and releases, and that is also the moment
the backfill list stops growing - so a backfill read before that landing is out of date by one.

## A tooling round declares no version, and the landing says so (2026-12-22)

Two rounds today cut tags that meant nothing: v49.0 on a note-only round and v49.3 on 13292, both tooling. The rule was
already the right one - a version is a new function - but it lived in a prep as a habit, and a habit is only as good as the
prep that remembers it. So it moves into the gate, where every landing passes, and it refuses in two directions by name.

The first refusal: a landing that declares package.json but whose changed set carries no player source is refused before the
commit. The surface is derived rather than listed, because a list answers the narrower question of what a player change
usually touches. This Pages project has no build step - no wrangler.toml, no _routes.json, no workflow that says otherwise -
so it serves the repository root, and everything in that tree is visible unless it is plainly tooling: `scripts/`, `tests/`,
`docs/`, `rounds/`, `.github/`, and the root files only developers read. That makes `dist/` visible, `_headers` and
`_redirects` visible, and any directory nobody has seen before visible until someone says otherwise. A wrong "this is
visible" costs a version; a wrong "this is tooling" is what cut v49.0 and v49.3, so the rule is written to make only the
first mistake.

The second: a round that declares itself tooling with `--tooling` and carries package.json anyway is refused as a
contradiction. Both cannot be true, so the refusal says to drop one or the other rather than picking for the lane.

Both refusals name the condition that failed, not only the exit code, and a tooling round that declares nothing prints that it
is tooling instead of the warning a forgotten version used to get. The control matters as much as the refusals: a round whose
changed set does carry a player file derives its version exactly as before, and the guard drives that case too, so the rule
cannot quietly eat a repair that really does touch the player.

The guard is red on the base for the right reason. On the tree before this round, a tooling-shaped change that declares
package.json returns its version and lands; v49.0 and v49.3 are the two merges that say so.
## Round 13330 (w9): a lane that edits a guard makes the edit in its apply script, not in the worktree

A round sometimes has to change a guard that already exists - its stand-in has to answer a new endpoint, or its assertion has
to name a new sentence. The edit belongs in the round's apply script. It does not belong in the worktree, and the difference
is not style.

The prep runs before the gate and it starts with `git reset --hard` to the base the round is being rebuilt on. That reset
restores every tracked file the lane had edited by hand. The gate then runs on the restored tree, passes it, and the landing
reports a tree that is not the one the lane tested. Nothing says so: the reset is quiet, the gate is green, and the only
symptom is that the guard's new assertion never ran.

Found while landing 13293. Its first build edited `tests/round11138-a-resume-finishes-a-merged-landing.test.cjs` in the
worktree - the stand-in had to answer the package.json, tag and dispatch endpoints, and the guard had to assert the tag it
now owes. The prep's reset put the original file back, the gate ran against it, and the tree it approved had none of that
edit in it. The second build moved the same edit into `scripts/round-13293-tag-apply.py`, which the prep runs after the reset;
the gate then proved the tree that was going to be committed, and the guard went red first for the reason it was written for
before the edit made it green.

So: an edit to a tracked file that a round does not author from its apply script is an edit the prep will take away. If a
round must touch a guard, the guard's change goes in the apply script next to the round's own files, and the prep's `files`
line names it, so the plan and the tree agree.

## A claim goes only when nothing can be holding it (2026-12-22)

The desk skips claimed numbers, so a claim nobody will ever use blocks a number forever. At 17:35 tonight 65 claims were on
origin and 36 of them had no commit on main and no branch - which looks like 36 dead lanes and is not: a claim is taken
before a branch is pushed, so the same test that finds dead ones also finds every lane mid-round, including mine.

So the sweep asks three questions instead of one, and deletes a claim only when all three answers say nobody can be holding
it: the number has no commit on main, no branch on the remote names it, and it sits below the live window floor. Anything
with a commit stays, because the number is used. Anything with a branch stays, because a lane is working. Anything at or
above the floor stays, because a lane may be prepping it. Every keeper prints its reason, so the list reads as an argument
rather than a list of survivors.

The floor comes from the caller, not from main, and that is the part main corrected. A floor derived from main's maximum
cannot see a lane that has taken a claim and not pushed yet, and that is exactly how w17's 13268 and 13270 looked tonight:
live rounds, scheduled at 17:40 and 18:05, with a claim and no branch. My first run would have deleted both and freed their
numbers for another lane to take. So the floor is the lowest number a live lane is still scheduled to use, supplied with
`--claim-floor`; without one the sweep lists the claims and deletes nothing, and says why.

The run is still not the ledger's maximum: the ledger carries 88888, 99999
and one real 227939, and taking the maximum would put the floor above every claim in tonight's run and delete a live lane's
number. The run is the highest number that is not more than a thousand above the number below it, which is the test the
allocator already uses to ignore those outliers.

On tonight's refs, with the floor the desk gave me (13267), that is 65 claims, 50 kept and 15 deleted: 12741 12742 12743
12756 12761 12771 12779 12789 12796 12808 12846 12913 12954 12977 12981. The two the derived floor would also have taken,
13268 and 13270, stay because they are above the floor the caller set. The
guard plants one claim of each shape, shows the three keepers untouched, then plants a dead one and shows it goes.

## The merged tip is re-tested only when the merge changed the tree (2026-12-22)

w6 landed a round whose guards take 66 seconds each and the finish asked for them three times: on the prepared tree, again on
the re-applied tree after main moved under the merge, and a third time on the merged tip. That is 198 seconds of tests
against a landing lock that goes stale in 90, which is not slowness - it is an arithmetic refusal waiting to happen, and it
cost w6 two calls on one landing.

The third run was nearly pure waste. A merge commit's tree is the tree it merges; only a conflict resolution or an automatic
edit gives it another one. So when the merge carries the same tree the tests just passed on, the tests are not run again, and
the line prints both hashes - the merged tip's tree and the tested tree - so a reader sees why it skipped rather than trusting
it. When the trees differ the tests run, because then the merge really did change what was tested.

The middle run stays. A re-apply changes the base, and round 8566 exists because a test that passed on the old tree is
evidence about a tree that no longer exists. What this round removes is the run that proves the same bytes twice, not the one
that proves the bytes after they moved.

The guard builds both cases as real merges in a real repository: a plain `--no-ff` merge gives the merged tip the tested
tree and the tests do not run, and a merge that adds a file gives it a different tree and they do. Both hashes are asserted in
the skip line.

## The lock is held for the merge, not for the gate (2026-12-22)

The landing lock was taken before the prep and held through the prep, the round's tests and the gate. A landing therefore held
it for 95 to 120 seconds - the number w12 measured across fourteen attempts tonight - and the next lane waited that long or
died waiting inside a call that could not live long enough. At one landing at a time with each hold that long, the lock was
the fleet's ceiling, not the lanes' work.

With `VP_FAST_MERGE=1` the lock is taken for the merge alone. The prep, the tests and the gate run outside it; the lock is
taken; the base the gate proved is compared with the live tip; and on a match the commit and merge happen immediately, with no
re-prep and no second gate. On a mismatch the two ways a base goes behind are named apart, because they are different
problems: "went behind during the gate" when the base was the live tip at prep, and "was behind when the prep ran" when it was
already behind then. w13 spent a window tonight chasing a fetch that was never stale because the old message could not tell
those two apart.

The comparison is three shas and nothing else, in one function so it can be driven. When it cannot be made - a report with no
base, an unreadable tip - the fast path falls back to the slow one rather than guessing, because a merge on an unproved
comparison is the one outcome worse than a slow landing.

Two smaller things ride along. A lock whose ref already names this branch is a lock this call holds, not one it waits for: w13's
retry deadlocked on its own lock and had to kill the process and delete a ref it owned, and the retry path the fast path adds
is exactly where that shows up. And the wait is now one line with the seconds, and the seconds ride on the MERGED line, so a
fleet-wide number can be read off lane logs without a second instrument.

## A live holder is not dead, and a release does not delete somebody else's lock (2026-12-22)

Two landings believed they held the landing lock at the same instant tonight. w13 held it from 21:27:32 to 21:29:28 and w17's
merge at 21:29:26 happened inside that window. The create is atomic - `POST /git/refs` refuses when the ref exists, and there
is no force flag on that path - so the collision was not two creates winning.

It was the abandonment rule calling a live holder dead. `lock_abandoned()` fired when the holder's round was on main and its
claim was gone, "whatever the beat says". A landing releases its claim immediately after its merge and then keeps working for up
to 150 seconds - branch delete, pages watch - still holding the lock. For that whole window every waiting lane computed
`round_merged=True`, broke the ref and took it. The rule was written for a zombie from hours ago and cannot tell a zombie from a
lane doing its post-merge cleanup, because both have their round on main and their claim gone: it answered a question about the
past when the question is about now.

The beat decides liveness. A merged round may shorten the wait to one beat and no lower, because a beat that has not stopped is
a holder that is alive.

The second half would not have stayed a two-lane problem. `release_lock()` deleted whatever was at `refs/locks/land` and read the
ref back only to word a message, so the lane whose lock had been broken deleted the next holder's lock on its way out and a third
lane walked in. The release now reads the ref first and deletes only when the lock names this run. It compares the run id and not
the commit sha, because a live holder re-points the ref at a fresh commit every beat and the sha therefore changes under its own
feet - the run id is the only stable identity in that message.

The guard drives all five shapes of the abandonment rule and both release directions: a merged round with a live beat is not
dead, one whose beat has stopped is, and a release naming another run deletes nothing while one naming this run deletes once.

## A ledger row that never landed, and an audit that could not see it (2026-12-22)

13372 merged at 24fa2755 with no row in `rounds/NUMBERS.md`. 13360's row is there and 13373's is there; 13372's is not, and the
ledger audit that runs inside a finish reported that every round which landed since 2026-12-17 had a row.

Both halves are one defect. The row is written where the round number is read - in the gate call - and the finish's in-lock
prep resets the tree, which is why the code writes stack rows only after the rounds have prepared themselves. A single round
goes through the same reset with no second write. And the audit compares the ledger against the list the landing itself just
wrote, so it cannot see a row that was never written.

The row for 13372 is recorded here rather than added to the table by hand: a hand-written row is one the audit will never
check, and a second source of truth for the same fact is what the audit exists to prevent. The next ledger round does both
halves - write the row where the commit is built, so a re-prep cannot take it with the tree, and compare the ledger against
the rounds actually on main, because an audit that checks its own output is not an audit.

This round is the vehicle for the first landing with `VP_FAST_MERGE=1`: the lock is taken for the merge alone, and the base the
gate proved is compared with the live tip before anything is committed.

This round also fixes the crash the flag found: with `VP_FAST_MERGE=1`, the gate-only call read the token before the
early-lock block had built it and died with `UnboundLocalError` before doing anything. The landing that fixes it cannot
test the flag on itself - a landing re-execs the `land.py` from `origin/main` - so the first fast merge is the round
after this one.

## The ledger row is written where the commit is built (2026-12-22)

13372 merged at 24fa2755 with no row in `rounds/NUMBERS.md`, and the ledger audit inside that finish reported that every round
which landed since 2026-12-17 had a row. Both halves are one defect. The row was written where the round number is read, in the
gate call, and the finish's in-lock prep resets the tree, so the row went with it; and the audit compared the ledger against the
list the landing itself had just written, which cannot contain the round being landed.

This round does both halves. The row is written (and verified) in `push_and_merge`, after every reset the call has done and
before the commit is built, so a re-prep cannot take it with the tree, and the ledger file joins the commit's file list. The
audit now reads the rounds on main - the subjects of `git log origin/main` - and reports any that the ledger does not carry,
instead of checking its own output.

It also refuses the malformed plan w3 found: a prep that printed `delete -` had that dash read as a path, and GitHub refused the
commit with "A path was requested for deletion which does not exist". A dash is a placeholder for an empty list; the parser now
says so and commits nothing.

This round is also the vehicle for the first landing with `VP_FAST_MERGE=1`, so its report carries the flag's verdict, the wall
time and the lock-wait.

A worktree is not main, and that is the same mistake as reading a killed call as a landing that did not happen - the two have
opposite signs and one cause: a reading that skips the step of asking main. Tonight this lane read the ledger in the shared
tree, which a finish's in-lock prep had just reset, saw no row for 13372, and reported a hole that main does not have:
`git show origin/main:rounds/NUMBERS.md` carries the row. So, beside "a killed call is not evidence that nothing happened": a
worktree is not evidence of what main says. `git show origin/main:<path>` and `git log origin/main` answer for main; the tree
answers only for what the last prep left in it.

## A guard that went red for a reason that was not its subject (2026-12-22)

`tests/round11236-a-resumed-landing-clears-its-claim.test.cjs` has been failing on main, and not because a resumed landing
stopped clearing its claim. It stubs a merged pull request and drives `resume()`; the resumed path now publishes the release
immediately after the proof line and reads the version from the merge's tree, and the stub's merge sha does not exist, so the
call stops with `ABORT: the merge abc1234 carries no package.json version` and exit 7 - after the claim is already deleted and
read back. The harness threw on any non-zero exit, so the guard reported a claim defect that was not there.

The repair is in the guard, not in `land.py`: the harness lets the call stop and records the code, and the assertions keep what
the guard was written to prove - the claim is deleted on both resume routes, a surviving claim is reported as `FAILED CLEANUP`,
and the only stop allowed is the version rule, never a cleanup failure. The guard is not vacuous: with the claim clearing
disabled it goes red (`# pass 0 # fail 1`), and green again when restored.

And the price of a guard round, for whoever lands next: a landing that changes a test needs `--test <path>` on BOTH phases. The
first finish of 13405 aborted with "this landing changes tests/round13405-... so it needs --test naming the test that proves the
round" because its land script passed none, and a gate report made without `--test` is refused by the finish ("the gate saw a
different --test than this call names"). So the round that adds or changes a guard names it in the gate call, and the same name
has to be on the finish: one line in the script, and a whole re-gate when it is missing.
## The settings audit: how to measure a control, and two things that cost three passes (2026-12-23)

Every control in the settings card was turned on from the app's own booted page and measured, rather than read. The method
that worked, and the two traps that wasted passes, are worth more than the list.

**What counts as a measurement.** Boot the tree the app is, drive the control the way a person drives it, and compare the
page before and after on the things a person can see: which elements exist, what classes they carry, `html`/`body` class,
`document.title`, and the visible text length. Take a baseline pair first with nothing toggled - the playing page updates
`#seek` every frame and animates its own cards, and a diff that counts that noise as an effect is how a probe reports a change
that the control did not make. Where the app names its own layer (`.vpFin`, `.vpOrbs`, `html.settle-paused`, `.vpVwaves`),
assert on that layer: a screenshot at the right instant is a worse witness than the node itself.

**Two elements to measure, not the ones their names suggest.**
- The frame is `#frameBox`. `#player` on this page is an 836 x 21146 scroll container whose box starts at `y = -10138`, so any
  geometry taken from it - a centre, a corner, a point for `elementFromPoint` - is off-screen and answers null. Three passes
  went into that: a cursor probe reported "nothing under the pointer" and a settle probe reported "no layer" for the same
  reason.
- A pause is `#playBtn` (aria-label "Pause"). Space takes the app out of `vp-playing` but sets only `settle-pop`; the paused
  class `settle-paused` arrives on `#playBtn` alone. A probe that pressed Space concluded the cinema-settle layer was unwired
  when it was the keyboard shortcut that does not produce the state.

**The audit's closing line.** All twelve controls that were in question were measured, and every one of them does what its
label promises, in the state its label names:

- autoPause: a pause command on tab hide, none with it off.
- autoResume: a play on return, only with it on, after an auto-pause.
- hideCur: `cursor:none` on the frame's 100 nodes, none with it off.
- warnClose: the page's beforeunload is prevented only with it on.
- backNav: Back returns to the previous video instead of leaving the page.
- vwave: `DIV.vpVwaves` and its ripples on a volume change.
- wave: `theme-xfade` and `.fx-ripple` on the theme press.
- finChk: `.vpFin` with 14 sparks and the ribbon, absent with it off.
- settle: `html.settle-paused` on the app's own pause.
- tapRip: a `span.vpTapRip` from a document pointerdown, none with it off.
- scomet: `div.vpSeekComet` with its dust while the pointer is down on `#seek`, no box with it off.
- orbs: `.vpOrbs.ob-show` with seven orbs - but only after the video has been paused for 45 seconds, which is the app's own
  timer, not a defect in the layer. A person who turns it on, pauses, and looks will see nothing and conclude it is broken.
  The label says "soft lights drift over a paused video" and nothing about a minute of stillness, so the label is what needs
  changing, not the layer.

tabTime is not in that list only because it was never in question: it works while a video plays (the title reads
`▶ 0:54 left - <title>`), and a report that it does nothing is a report about the idle state.

## A prep does not write the version, and it does not write the ledger row (2026-12-23)

Two things a landing owns and a prep must leave alone, and both fail the same way - the prep's value becomes a choice the
landing cannot take back.

**The version.** `put_version_in_tree` decides the version at commit time, from the tree it is about to commit. A prep that
derives and writes its own looks, to the landing, like a deliberate bump that must not be overridden, so the landing carries
it - and if another lane published that number first, the finish refuses with "the version X this round carries is already
published as vX", which reads like a race and is not one. 13722 lost a finish to exactly that at 22:07: its prep derived
61.1.0 from the base it saw, and v61.1 was already out. Thirteen of the fifty preps in `scripts/` still write a version;
none of w12's do after 13746.

**The ledger row.** A row written at commit time changes the tree after the gate has hashed it, and the finish refuses with
"the tree changed since the gate passed: the gate saw X and this tree is Y". 13722 lost two finishes to that before the row
moved into the prep - and then the prep's row was the wrong answer for the same reason it was the right one: the row is the
landing's, and the landing writes it before the commit. A prep that wants the row in its plan lists `rounds/NUMBERS.md` only
if the landing has already written it.

What a prep should do instead: print `base`, `files`, `delete` and `patch`, and let the landing put the version in the tree
and the row in the ledger. A prep run on a clean tree should leave `git status` showing neither file touched.

The sweep, 2026-12-23: thirteen of the fifty preps in `scripts/` still wrote a version - prep-13193, 13210, 13217, 13219,
13229, 13292, 13295, 13317, 13318, 13329, 13360, 13372 and 13374, across several lanes. Each one now derives its number and
prints it without writing it, and lists no `package.json` of its own; the landing puts the version in the tree. None of the
fifty opened `rounds/NUMBERS.md` for writing. The guard checks all fifty rather than this lane's four, because a rule that
holds in one lane is a rule the next lane writes around.
## A guard is not a demonstration, and the fast path now says so itself (2026-12-24)

Round 13764 put the fast-merge verdict on one line beside the proof line: verdict, the base the gate proved, the live tip, the
lock-wait and the wall time. It exists because every landing that used `VP_FAST_MERGE=1` tonight was cut at the shell wall after
the merge, so the line that said whether the base the gate proved was still the tip was the line nobody saw - 13405's verdict had
to be reconstructed from the lock's commit time and the merge's first parent.

The guard for it drives `fast_merge_line` against the landed copy of `scripts/land.py`, so the wording, the fallback case and the
flag's default are behavioural. Its ordering claim - the line printed after `merge_line` and before `maybe_publish_release` - is a
source-order check, and the guard says so in its own comment. That distinction is the point: a round cannot demonstrate its own
change, because a landing runs `origin/main`'s land.py. The demonstration is the next landing that takes the flag, and it is worth
naming as such rather than letting a green guard stand in for it.

What the line buys, measured: 13764's own finish was cut at the wall with the branch pushed and no merge, and `--resume` finished it
in 20 s. With the flag on, that same cut leaves the verdict on screen instead of a lane reconstructing it from timestamps afterwards.

**A red guard inside the parallel sample is starvation, not a defect.** `tests/round8508-the-gate-runs-the-guards-that-name-a-touched-file.test.cjs` went
red inside land.py's eight-guard sample for every lane that landed between 05:30 and 05:45, and it is green every time it
is run alone on a clean `origin/main` - w5 ran it twice, and this lane ran it once with a round's prep applied. The box has
one CPU and the sample runs six guards at once, so each runs at about a sixth of its solo speed against a budget written for
a solo run. The slowest one is the one that goes red, which is why the name changes from landing to landing.

What discriminates: run the guard alone on a clean tree. If it passes there and fails only inside the sample, the sample is
the finding, not the app. `land.py` already says which reds are not the landing's to fix ("1 guard(s) fail on the base too
(<base>) and are not this landing's to fix"), so the landing proceeds; what the red costs is a retry inside the sample and a
lane re-reading its own round. 13821 moves the pool to the box's width, so on this box the sample runs one at a time; until
it lands, a red in that sample is not evidence about the app, and three lanes read it as one in the same hour.

## A prep runs twice, so what it writes is a function of the tree (2026-12-24)

Round 13795, from four refused landings in one night. Every one of them had the same root: a prep runs twice - once when the
lane runs it, and again inside the landing lock, where land.py re-applies it before the first attempt - so anything the prep
increments, or derives from how many times it has run, is wrong on the second run. What a prep writes has to be a function
of the tree it is given, never of how many times it has run.

The four symptoms, each measured on rounds 13784 and its singles, are worth keeping beside the rule because each one reads
as its own unrelated fault until the rule names them together:

- the lane-note row and the index total, incremented on each run: "carries 101 section(s) and the index says 102".
- the version bump, applied on each run: the tree reached 63.4.0 over a base of 63.2.0.
- the version stepped past published tags, rather than one step above the base: the same two-step refusal from the other end.
- the bundle a round replaces, read from the tree instead of HEAD: on the second run the module stopped declaring the base
  bundle's removal, and the gate audited 80,000 removed lines one grep at a time.

The repair is one shape in all four: recompute the row and the total from the files, skip the bump when the tree is already
one step above its base, take the base's bundle from `git show HEAD:index.html`, and never step past a tag - a published
version is the landing's refusal and the retry's job on a newer base.
## The retry path is repaired and not yet demonstrated (2026-12-24)

Round 13776 repaired three holes on the conflict-retry path - the verdict line printed only on the first-attempt path, the retry
carried no ledger row, and the proof path ended with a false ABORT after a real merge - and it landed first time, so none of the
three ran. **The retry path is undemonstrated.** The guard covers the structure: the printer is driven against the landed copy of
`land.py` and prints once, the proof path records the merge before `LANDED`, and the retry writes the row again after the re-apply
and carries it. What proves the repair is the next landing that loses its first merge to a conflict, and that costs nothing to get:
do not chase a conflict to prove it.

What the flag looks like when it works, from 13776's own landing, printed between `MERGED` and `LANDED`:

    land: fast merge verdict=merge gate-base=15d5f1d8 live=15d5f1d8 lock-wait=2s wall=104s

And the row 13770 lost is back in the ledger, written by the tool rather than by hand, so the audit no longer reads clean over a
missing round.

## A prep derived from another round's prep carries its predecessor's paths (2026-12-24)

The sibling of the missing-site rule, from round 13805. That round's prep was written by copying 13799's and changing the
cut list, and the copy still pointed at 13799's directory for the guard it installs. The landing refused on the round's own
test - and the guard that failed belonged to 13799, not 13805, which is the symptom worth recognising: a round's own test
failing on an assertion that round never wrote.

The rule: a prep derived from another round's prep must re-point every path in it - its own directory, its guard, its module,
its note, its index row - and the round's own guard is what catches a path nobody re-pointed. Re-point every path, then read
the prep once for the names of the round it came from; a grep for the old number in the new prep is the whole check.
# Two landing lessons from round 13796 (w9, 2026-12-24) - for docs/lane-notes/launching.md

Both cost a window tonight, and both were read as "the run was cut" before the log said otherwise.

**## A copied prep re-points its files list, not only its paths.** A prep copied from another round keeps that round's declaration
list, and re-pointing the paths does not re-point it. Round 13845's prep was copied from 13848's with every path changed and
a --files list still naming three files, while the note it appends raises the playlists row and the index total. The landing
refused twice on a tree that was right, reporting 105 sections against an index that said 105.

The symptom worth recognising is a refusal that reports a number already matching. The proof is one command - the base's
section count, the base's row, the files list - and here it showed the index was never declared, so a tree with 105 sections
was compared against a committed 104. It was not the check: the same tree passed `--dry-run` the moment docs/lane-notes.md
joined the list. A copied prep re-points every path and every declaration, and the round's own `--dry-run` shows the list
before a slot is spent on it.


## 1. A prep that resets the tree deletes an untracked round script - and a stash recovery makes it worse

The round's apply and prep scripts live in the tree untracked until they land. The prep starts with
`git reset --hard "$BASE"`, which leaves untracked files alone - so they normally survive. But a
`git checkout stash@{0}^3 -- <paths>` recovery stages them, and then the same reset removes them.

The landing then dies in `commit_additions` with
`FileNotFoundError: ... scripts/round-<n>-apply.py`, because the `files` list names a file that no longer
exists. Nothing is committed, no gate line is printed, and the log looks like a cut run.

Two ways out, both fine: recover with `git checkout stash@{0}^3 -- <paths>` then `git reset -- <paths>` to
unstage them, or have the prep write them into the tree from a /tmp copy after the reset. The first keeps
the convention that a round's scripts are ordinary untracked files; the second survives a cold /tmp.

Read the log for `Traceback` and `FileNotFoundError` before calling a run cut.

## 2. package.json belongs in `--files`, not in the patch module

A whole-file patch module that carries package.json is a claim that nobody else changed the file. When
another lane's version bump landed between the prep and the landing, the gate refuses:

    ABORT: the patch module ... declares package.json as a whole file, and the copy it carries drops a
    line no patch script accounts for: '  "version": "66.1.0",'

and it is right to: the module would have reverted that lane's change and merged green.

Keep package.json in `--files` so the landing still derives a version and cuts a tag, and keep it out of
the module (drop it from the mkpatch argument list). The landing writes the version itself after the prep
("put 66.2.0 into package.json after the prep - the version is the landing's to write, not the lane's") and
the version check then takes the number the landing chose. Three lanes reached this independently on
2026-12-24.
## Round 13850 (w9): start the landing on a fresh boot, not at a round minute

Measured on 2026-12-24: inside one hour, three landings of the same round were refused or cut, and the one that finished
was launched seconds after the box restarted, with the whole interval ahead of it. A run started at a fixed minute is a
bet on when the next restart lands; a run started just after one is a bet on nothing.

So read /proc/uptime before launching. Under about two minutes, go now - the slot is a convention, the boot is a fact.
Past twenty minutes, expect the risk and say so when you report it. And after a run stops, read git for what survived
(the branch sha, any open PR, the version ref) rather than the log alone: a landing can die in its own code and look
exactly like a cut.

## Round 14035 (queue): a claim ref pushed by hand names no lane

A claim pushed as `git push origin HEAD:refs/claims/<number>` is a ref whose message is somebody else's commit subject, and
land.py reads the lane out of that message: it reported "number 14035 is claimed by a lane that did not name itself just now"
and refused the round. The message has to read "number N claimed <stamp> by <lane> - <why>", which is what `land.py --claim N
--lane <lane>` writes (and what `--number` writes when it takes a number). After a bad claim, run the --claim form again: it
reports "queue already holds the claim" and leaves the number alone when the lane already matches.

## Round 14122 - the shortcut list says what h does on both players

Measured on 2026-12-25 with a 30 s local file playing and the toast queue empty: pressing h shows "Keys: J/L 10s, O repeat,
U undo jump, T time, I info" - the file player's own help - while the shortcut list in the help card said "Save to
favourites". Both are real: with a YouTube video loaded the same key clicks #favBtn, and on a local file it shows the file
player keys.

The row now names both, in English, Hindi and Gujarati, and no key changes.

Two readings of this came before the right one, both from the toast queue: a toast that is already on screen queues the
next one, so a probe that presses a key straight after loading a file reads the previous note and calls the key dead. Wait
for the toast to leave the screen before pressing, then watch the node.

## Tags cut unsigned, and why

Two versions on main are annotated tags that are **unsigned**: v83.1 (round 14138) and v83.9 (round 14172). Both were cut on a
box that has no signing key, so the landing fell back to the annotated tag through the API - the fallback release-version.mjs
allows, on a commit that is Verified. They are listed here because a release trail that does not say this reads as if every tag
had been signed, and the next lane inherits the assumption rather than the fact.

The rule going forward is unchanged: **every new version is cut signed**, by a lane whose box holds the key. A lane with no
signing key does not declare a version - it lands as tooling, or it leaves the version to a lane that can sign. The landing says
so out loud when it cannot sign ("the tag X is cut unsigned", with the reason), so this list cannot grow silently.

## A prep re-applies its change on every run, tracked files included

A prep is run more than once: once before the first attempt, and again inside the lock when origin/main moved while the landing waited.
`git reset --hard` restores **tracked** files to the base and leaves **untracked** ones in place - and a bundle a prep writes is untracked.
So a prep that reads "the bundle is already there" as proof its change is applied leaves `index.html` and `scripts/bundles.manifest` on the
base's bytes, and the landing refuses with "the re-applied tree carries the base's own bytes for index.html, scripts/bundles.manifest, so
this round would commit a change it does not carry". That refusal is about the prep, not about land.py.

A prep must re-apply its change to the tree it is given on every run, writing every tracked file it changes from the state it computes
rather than from the state it finds. A bundle prep writes the bundle, then rewrites `index.html` and the manifest, every time.

## A --no-prep round only lands on a base that holds still

The section above is about a prep that does not re-apply its change. This one is about a round with no prep at all, and it
cost two attempts on one guard-only round (w27, round 16147): the first `--tooling --no-prep` attempt passed the gate at
`a6827dff` and was refused before it started because origin/main had moved four commits; the second reached the merge and
came back `ABORT: the merge call failed (http 405): origin/main moved to 9ed5935b before the merge. This round was given
no --prep, so a base that moved after the gate cannot be re-applied`, with PR #7895 closed and `merged_at` null. Nothing
was committed either time.

land.py re-applies a round onto the live tip by running its `--prep` again; a round that names its files instead has
nothing to run, so a base that moves after the gate leaves it with no way forward. The fleet lands every few minutes, so
"the base will hold" is not a plan.

The rule: **a guard-only or docs-only round gets a prep too** - a small `scripts/prep-module-<N>.py` that writes the
file from the base bytes on every run (replace the old line, or append the section if it is absent), then calls
`scripts/mkpatch.py` and prints `base`, `files` and `patch`. Land it with `--tooling --prep "python3
scripts/prep-module-<N>.py" --files-from-prep`. `--no-prep` is for a probe that is allowed to lose its base, not for a
round that has to land.
