#!/usr/bin/env python3
"""Kill the chrome processes nobody owns, and say what is left afterwards.

Round NUMBER (worker 4), from main and w13's count of 66: a landing box carries chrome and chrome-headless-shell processes whose
parent is 1 - left behind by a run whose shell died - and every lane's timing is read through them. w15's timing noise and a
harness read failure both trace to that pressure.

The rule is the whole safety of this script, so it is the only rule: a chrome is an orphan when its parent is 1 (or its parent is
already gone) AND nothing live is waiting on it. A chrome with a live parent is another lane mid-run; killing it would look exactly
like a corpse lock in a different costume, so it is never touched - not with a signal, not with a retry.

After a landing printed "killed 319, remaining 319": both numbers were the table, not the work. There were 319
chrome processes on the box and every one of them a zombie, so SIGTERM and SIGKILL did nothing at all - and the script set its
killed count to len(targets) whatever happened. A zombie cannot be removed by any signal; its parent is 1, which never reaps it.
So the count of live targets is now the count of what was attempted, a kill is counted only when the pid is gone, and the line
names the zombies this cannot touch rather than folding them into a number that reads like success.

Round 13517 (w4): the line says what is left.

Usage: python3 scripts/clean-orphan-chrome.py [--dry-run]
Prints: "orphan chrome: killed K of T live target(s), U left alive, Z zombie(s) no signal can remove"
        (and on --dry-run, "would kill T, remaining R live and Z zombie").
"""

import os
import signal
import sys
import time

NAMES = ('chrome', 'chrome-headless-shell', 'chromium', 'chromium-browser')


def processes():
    """(pid, ppid, comm, zombie) for every process this user can see, from /proc."""
    out = []
    for entry in os.listdir('/proc'):
        if not entry.isdigit():
            continue
        try:
            with open('/proc/%s/stat' % entry, 'rb') as fh:
                stat = fh.read().decode('utf8', 'replace')
        except OSError:
            continue
        # The comm field is parenthesised and may contain spaces, so split after the last ')'.
        try:
            close = stat.rindex(')')
            comm = stat[stat.index('(') + 1:close]
            rest = stat[close + 2:].split()
            state = rest[0]
            ppid = int(rest[1])
        except (ValueError, IndexError):
            continue
        out.append((int(entry), ppid, comm, state == 'Z'))
    return out


def orphans(procs):
    """(live, zombie) chrome pids whose parent is 1 or gone, and which no live process is waiting on."""
    alive = {pid for pid, _, _, _ in procs}
    live, zombie = [], []
    for pid, ppid, comm, dead in procs:
        if comm not in NAMES:
            continue
        if ppid not in (0, 1) and ppid in alive:
            continue  # a live parent owns it: another lane mid-run
        (zombie if dead else live).append(pid)
    return live, zombie


def main(argv):
    dry = '--dry-run' in argv
    targets, stuck = orphans(processes())
    gone = zombied = running = 0
    if not dry:
        for pid in targets:
            try:
                os.kill(pid, signal.SIGTERM)
            except OSError:
                continue
        if targets:
            deadline = time.time() + 2.0
            while time.time() < deadline:
                if not [p for p in targets if os.path.exists('/proc/%d' % p)]:
                    break
                time.sleep(0.05)
            for pid in targets:
                if os.path.exists('/proc/%d' % pid):
                    try:
                        os.kill(pid, signal.SIGKILL)
                    except OSError:
                        pass
        # Counted, not assumed, and in three parts because this box has three outcomes: a pid that left the table is gone, a
        # pid still in it in state Z was killed and is now a zombie its parent (PID 1) will never collect, and a pid still
        # running was not killed at all. Folding those into one number is what made "killed 319" readable as success.
        for pid in targets:
            try:
                st = open('/proc/%d/stat' % pid, 'rb').read().decode('utf8', 'replace')
                state = st[st.rindex(')') + 2]
            except OSError:
                gone += 1
                continue
            if state == 'Z':
                zombied += 1
            else:
                running += 1
    live_left, stuck_after = orphans(processes())
    if dry:
        print('orphan chrome: would kill %d live target(s); %d live and %d zombie on the box now'
              % (len(targets), len(live_left), len(stuck_after)))
    else:
        print('orphan chrome: killed %d of %d live target(s) - %d gone, %d now zombie(s) no signal can remove - '
              '%d left running, %d zombie(s) already on the box'
              % (gone + zombied, len(targets), gone, zombied, running, len(stuck_after)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
