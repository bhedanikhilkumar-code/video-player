#!/usr/bin/env python3
"""Kill the chrome processes nobody owns, and say how many.

Round NUMBER (worker 4), from main and w13's count of 66: a landing box carries chrome and chrome-headless-shell processes whose
parent is 1 - left behind by a run whose shell died - and every lane's timing is read through them. w15's timing noise and a
harness read failure both trace to that pressure.

The rule is the whole safety of this script, so it is the only rule: a chrome is an orphan when its parent is 1 (or its parent is
already gone) AND nothing live is waiting on it. A chrome with a live parent is another lane mid-run; killing it would look exactly
like a corpse lock in a different costume, so it is never touched - not with a signal, not with a retry.

Usage: python3 scripts/clean-orphan-chrome.py [--dry-run]
Prints: "orphan chrome: killed N, remaining M" (and on --dry-run, "would kill N").
"""

import os
import signal
import sys
import time

NAMES = ('chrome', 'chrome-headless-shell', 'chromium', 'chromium-browser')


def processes():
    """(pid, ppid, comm) for every process this user can see, from /proc."""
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
            ppid = int(rest[1])
        except (ValueError, IndexError):
            continue
        out.append((int(entry), ppid, comm))
    return out


def orphans(procs):
    """Chrome pids whose parent is 1 or gone, and which no live process is waiting on."""
    alive = {pid for pid, _, _ in procs}
    found = []
    for pid, ppid, comm in procs:
        if comm not in NAMES:
            continue
        if ppid not in (0, 1) and ppid in alive:
            continue  # a live parent owns it: another lane mid-run
        found.append(pid)
    return found


def main(argv):
    dry = '--dry-run' in argv
    procs = processes()
    targets = orphans(procs)
    killed = 0
    for pid in targets:
        if dry:
            continue
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            continue
    if targets and not dry:
        deadline = time.time() + 2.0
        while time.time() < deadline:
            left = [p for p in targets if os.path.exists('/proc/%d' % p)]
            if not left:
                break
            time.sleep(0.05)
        for pid in targets:
            if os.path.exists('/proc/%d' % pid):
                try:
                    os.kill(pid, signal.SIGKILL)
                except OSError:
                    pass
        killed = len(targets)
    remaining = len(orphans(processes()))
    if dry:
        print('orphan chrome: would kill %d, remaining %d' % (len(targets), remaining))
    else:
        print('orphan chrome: killed %d, remaining %d' % (killed, remaining))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
