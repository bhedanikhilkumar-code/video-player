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
