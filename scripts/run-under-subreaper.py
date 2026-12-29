#!/usr/bin/env python3
"""Run a command under a subreaper so the processes it orphans are collected instead of piling up on PID 1.

Round 13517 (w4), from main: a clean browser run on this box adds 6 to 8 zombies every time. Measured, and it is not a
guard forgetting to close its browser - chromium's own tree orphans at close and reparents to PID 1, which never reaps them,
so the pile only grows, and a box that fills its PID table stops every lane at once. PR_SET_CHILD_SUBREAPER makes those
orphans reparent to THIS process instead, and this process reaps them, so they never reach PID 1. Measured on the same smoke
run before this was written: 0 added, 8 reaped here, the box unchanged at 549.

What it must not do, because a wrapper that did any of these would make every guard green:
  - swallow the exit code: the command's code is this process's code;
  - turn a killed command into a clean exit: a child that died by signal S is re-raised on this process, so its parent sees
    the same signal;
  - touch the output: stdout and stderr are inherited, not piped, and nothing of ours is printed on a normal run, so every
    byte a guard prints arrives exactly as it did before. Set VP_SUBREAPER_REPORT=1 for one line about what was reaped.

The harness re-execs itself through this at load, so a lane gets it by running the guard the way it already does. VP_SUBREAPER=0
turns it off for one run and says so; a box without python3 falls back to running the guard directly and says why, so a zombie
count that does not go down has its explanation beside it.
"""
import ctypes
import os
import signal
import subprocess
import sys
import time

PR_SET_CHILD_SUBREAPER = 36
PR_SET_PDEATHSIG = 1
DRAIN_SECONDS = 10.0


def zombie_count():
    n = 0
    for name in os.listdir('/proc'):
        if not name.isdigit():
            continue
        try:
            with open('/proc/%s/stat' % name, 'rb') as fh:
                st = fh.read().decode('utf8', 'replace')
            if st[st.rfind(')') + 2] == 'Z':
                n += 1
        except OSError:
            pass
    return n


def become_subreaper():
    """Return (ok, reason). A platform without prctl is not an error: the command still runs."""
    try:
        libc = ctypes.CDLL('libc.so.6', use_errno=True)
    except OSError as exc:
        return False, 'no libc.so.6 (%s)' % exc
    try:
        rc = libc.prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0)
    except AttributeError:
        return False, 'this libc has no prctl'
    if rc != 0:
        return False, 'prctl(PR_SET_CHILD_SUBREAPER) refused, errno %d' % ctypes.get_errno()
    return True, ''


def drain(reaped):
    """Collect every child that has exited: ours, or an orphan that reparented to us."""
    while True:
        try:
            pid, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return reaped
        if pid == 0:
            return reaped
        reaped += 1


def exit_from_status(status):
    if hasattr(os, 'waitstatus_to_exitcode'):
        return os.waitstatus_to_exitcode(status)
    return -(status & 0x7f) if (status & 0x7f) else ((status >> 8) & 0xff)


def main(argv):
    if not argv:
        sys.stderr.write('run-under-subreaper: nothing to run\n')
        return 2
    ok, reason = become_subreaper()
    if not ok:
        # Fail open on the reaper only: the command still runs, and the line says the pile keeps growing.
        sys.stderr.write('run-under-subreaper: %s - running the command directly, so what it orphans stays on the box\n' % reason)
        code = subprocess.call(argv)
        return 128 - code if code < 0 else code
    before = zombie_count()
    child = subprocess.Popen(argv)          # inherits stdin, stdout and stderr: the bytes are untouched
    # Round 15530 (w12): a sweep that kills a run with SIGKILL kills the node process it started, and this wrapper used to
    # carry on: measured on this box, `kill -9` on the run left 20 chrome processes, 4 crashpad handlers and this wrapper alive
    # for the next 72 seconds and longer, still driving a browser nobody was reading - the run did not stop, it only stopped
    # being watched, and when it finally exits its children land on PID 1 as zombies. The kernel tells this process when its
    # parent dies, and the SIGTERM handler above already knows what to do with it: forward it to the run, which closes its
    # browser and exits.
    try:
        _libc = ctypes.CDLL('libc.so.6', use_errno=True)
        _libc.prctl(PR_SET_PDEATHSIG, signal.SIGTERM, 0, 0, 0)
    except (OSError, AttributeError):
        pass
    # Round 15453 (w12): a sweep's timeout signals the process it started, and this wrapper sat between that signal and the
    # run that owns the browser. Measured on this box: `timeout -s TERM 18` on a booting guard added 8 zombies and printed no
    # last line, because the default action killed the wrapper and left its child under PID 1. The signal is forwarded now, so
    # the harness closes its browser and exits 143/130, and this process still passes that code on.
    forwarded = {'sig': None}
    def _forward(signum, frame):
        forwarded['sig'] = signum
        try:
            child.send_signal(signum)
        except OSError:
            pass
    for _s in (signal.SIGTERM, signal.SIGINT):
        try:
            signal.signal(_s, _forward)
        except (OSError, ValueError):
            pass
    status = None
    reaped = 0
    while status is None:
        try:
            pid, st = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            status = 0
            break
        if pid == 0:
            time.sleep(0.02)
            continue
        if pid == child.pid:
            status = st
        else:
            reaped += 1
    # Drain what the browser tree left behind before saying the run is done. Waiting for the zombie count to stop rising is
    # not the same as waiting for the children to be gone: an orphan that is still alive has not died yet, so a count taken
    # now reads 0 while it is about to become a zombie at PID 1. Wait for "no children left" - waitpid answering ECHILD -
    # which happens only once every orphan has exited and been reaped here.
    deadline = time.time() + DRAIN_SECONDS
    while time.time() < deadline:
        try:
            pid, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            break
        if pid == 0:
            time.sleep(0.02)
            continue
        reaped += 1
    code = exit_from_status(status)
    if os.environ.get('VP_SUBREAPER_REPORT'):
        sys.stderr.write('run-under-subreaper: %d reaped here, box %d zombie(s) before and %d after\n'
                         % (reaped, before, zombie_count()))
    if code < 0:
        sig = -code
        # SIGKILL and SIGSTOP cannot have a handler, so setting one raises rather than doing nothing: the re-raise is the
        # part that matters, and it needs no handler at all.
        try:
            signal.signal(sig, signal.SIG_DFL)
        except (OSError, ValueError):
            pass
        os.kill(os.getpid(), sig)
        time.sleep(0.5)
        return 128 + sig
    return code


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
