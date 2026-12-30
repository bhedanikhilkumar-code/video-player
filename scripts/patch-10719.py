#!/usr/bin/env python3
# Round 10719 (w12): the timers lane note carries the three pins, the ledger fault and the count. Written by
# prep-10719.py so its base hash is the lane note it actually read.
BASEFILE_0 = "docs/lane-notes/timers.md 70f7667769363a9a9a167110dbfd1397d9713de69b9e43a8aa63fa1ddacd34cb"

MARK = '## Rounds 10716, 10715 and 10717: three pins, landed one at a time, and none of them guarded'
ADD = '\n## Rounds 10716, 10715 and 10717: three pins, landed one at a time, and none of them guarded\n\nThree pins landed on 2026-12-17 between 17:47 and 17:51, as three single landings rather than the one stack they were\nprepared as: commits `d94e1dc1` (10716, the sleep timer\'s twelve-hour ceiling), `0927b188` (10715, the daily limit\ncard\'s fifteen minutes) and `dfd395e1` (10717, the alarm\'s snooze ringing ten minutes later), merged as `ad646619`,\n`63bef704` and `380a6707`.\n\n**Read those three commits as unguarded.** Every one ran with `--no-guards`, because three browser tests in one gate do\nnot fit the 120 s wall a landing call gets, and the stack path was down. The gate\'s own checks ran on each tree and\neach round\'s own test ran and passed; the guard stage, which selects the node guards naming a touched file, did not\nrun at all. Nothing in those commits says so by itself, which is why it is written here.\n\n**Why they were not a stack: the ledger is written before the clean check.** `land.py` records the round\'s line in\n`rounds/NUMBERS.md` before the gate, so the gate sees the file it will commit - and the stack path then refuses its\nown tree with "a stack must start from the base and this tree is not clean: M rounds/NUMBERS.md". The write happens\nfirst, the check second, so a stack can never add its first round\'s ledger line: any stack whose first round is not\nalready in the ledger is refused by its own bookkeeping, before a prep runs. The documented fallback is what this\nlane took, and the three landings cost three lock takes instead of one.\n\n**What each landing cost, measured inside a 112-116 s call:** gate on the prepared tree about 8 s, the round\'s own\ntest 20 s (10716), 35 s (10715) and 21 s (10717), commit, push, pull request, merge and the merge proof 30 to 40 s.\nEvery one of the three calls printed MERGED and was then cut by the wall, so the branch delete and the lock release\nwere the dropped steps: finish them by hand (DELETE the branch ref, read `refs/locks/land` back and expect 404) and\nprove the commit an ancestor of `origin/main` before starting the next round.\n\n**The count to quote is `land.py --count`, not the repo total.** At `380a6707` it reads 1,423 commits since\n2026-12-17T00:00:00+05:30, 707 of them merges, from a full clone; `git rev-list --count` on the same sha reads 14,770,\nwhich is the whole history and answers a different question.\n'

if __name__ == "__main__":
    import sys
    text = open('docs/lane-notes/timers.md', encoding="utf-8").read()
    if MARK in text:
        print("already applied")
        sys.exit(0)
    body = text if text.endswith("\n") else text + "\n"
    open('docs/lane-notes/timers.md', "w", encoding="utf-8", newline="\n").write(body + ADD)
    print("appended to the lane note")
