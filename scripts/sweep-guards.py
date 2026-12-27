#!/usr/bin/env python3
"""Run the node guards and say which of them are red, slow, or fine.

Round 8519 (worker 4). `land.py` has told lanes to run this script since the guard gate landed, and the script was not
in the tree - the message pointed at a file nobody could run. This is that file.

Why it exists: the gate only runs the guards that NAME a file a landing touches. A guard that rots stays green as far as
any landing can see, so red guards accumulate on `main` and each one is somebody else's to fix. A sweep names them all at
once, with the time each one costs, so a lane can go and fix the rot where it belongs instead of discovering it one
landing at a time.

Two budgets. Five seconds is the default, and a guard that declares `GUARD-BUDGET: <n> s` in its own source gets that
instead - the same declaration `land.py` reads, so the sweep and the gate never disagree about what is slow.

Browser guards (`tests/*.browser.cjs`) need a browser launch and about twenty seconds each, and there are thousands of them, so
the sweep runs a deterministic sample instead of all of them (round 8567, from main). Before that they were only counted, and a
browser guard was therefore enforced on the rounds that happened to name it - the toast pixels, the stall ladder, the keyboard
reservation and the dock cap all came out of that hole in one night. The sample is ordered by the sha1 of each guard's path, so
the same tree brings the same guards every night and two nights are comparable; the output prints how many exist, how many ran,
how the sample was chosen, how many were left and which failed.

usage: python3 scripts/sweep-guards.py [--only SUBSTR] [--budget SECONDS] [--limit N] [--root DIR] [--json] [--quiet]
exit: 0 every guard that ran passed inside its budget; 1 one or more are red; 2 nothing is red but at least one guard did
not finish in its budget, so the run is an incomplete measurement rather than a green one.
"""
import argparse
import concurrent.futures
import glob
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import time

DEFAULT_BUDGET = 5.0


def default_budget(path):
    """The default for this KIND of guard, which is the rule a landing already uses.

    Round 13459 (w9), from w6's census: 6205 of the 6318 browser guards declare no GUARD-BUDGET, and a single browser guard
    costs 25 s to 69 s on this box - the number is in the comment below this constant. Five seconds therefore killed nearly
    every browser guard a sweep touched rather than measuring it, and a killed guard records as nothing, which reads as
    unmeasured rather than red. land.py has defaulted by kind since 13381 (60 s for a .browser.cjs, 30 s otherwise); a sweep
    that measures the same guard with a twelfth of the time is measuring a different thing.
    """
    return 60.0 if str(path).endswith('.browser.cjs') else 30.0
# Round 8569: the sample is the newest guards first, so the size is a count of the code still in flux rather than a share of
# 5,284 files. Measured on this box (2026-12-17): a single browser guard costs 25 s to 69 s, and four of the newest at four at a
# time did not finish inside 110 s - so forty newest would be ten minutes or more, and twenty is the size that fits a nightly.
# VP_BROWSER_SAMPLE sets a different size, and the sweep prints what the sample cost so the size can be argued with.
DEFAULT_BROWSER_SAMPLE = int(os.environ.get('VP_BROWSER_SAMPLE', '20'))
# Round 8535: the declaration only counts at the start of a line, as a comment of its own. Without the anchor a guard
# that QUOTES a declaration - round8519's fixture writes one inside a string - was measured against the fixture's
# 0.1 s and reported as slow, which is the sweep lying about the file it is reading.
GUARD_BUDGET = re.compile(r'^//\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s', re.M)

# Round 12893 (w4): a guard that needs the refs to itself declares it, beside its budget.
GUARD_TREE = re.compile(r'^\s*//\s*GUARD-TREE:\s*(\w+)', re.M)
# What a guard reaches for when it does not declare: the refs a landing shares with every other landing.
SHARED_REFS = ('refs/locks/', 'refs/heads/main', 'refs/claims/')


def box_state():
    """What else the box was doing when a guard's time was measured.

    Round 8538. Twice in one hour my sweep reported timeouts that were the machine rather than the guards: at ten to twenty
    node processes on a box fifteen other lanes share, a one-second guard took thirty. A timing that does not say what else
    was running is a measurement of the machine, so every record carries the load average and the number of node processes
    that were alive when it finished.
    """
    try:
        load = round(os.getloadavg()[0], 2)
    except OSError:
        load = None
    nodes = 0
    try:
        for name in os.listdir('/proc'):
            if not name.isdigit():
                continue
            try:
                with open('/proc/%s/cmdline' % name, 'rb') as fh:
                    if b'node' in fh.read(200):
                        nodes += 1
            except OSError:
                continue
    except OSError:
        nodes = None
    return {'load': load, 'node_procs': nodes}


MAX_JOBS = 6


def box_width():
    """How many jobs this box can run honestly: one per CPU, never more than MAX_JOBS.

    Round 8577, from main. The defaults were a fixed 4, and the nightly call passed 6, on a box with one CPU - where this
    harness's own header records four browsers at once taking boot from about 2.9 s to 31-32 s. A guard that passes alone in
    3.4 s then hit a 30 s wall and was recorded as red at 3b44de0f, and lanes spent hours routing around a gate that had not
    failed. One job per CPU makes the sweep slower and its reds mean something, which is the trade main asked for.
    """
    try:
        cpus = os.cpu_count() or 1
    except NotImplementedError:
        cpus = 1
    return max(1, min(MAX_JOBS, cpus))


def live_and_zombie_browsers():
    """How many chrome processes are alive and how many are dead and uncollected, from one pass over /proc.

    Round 8577, from w14. A killed run leaves its browser behind: measured on this box, 970 chrome processes, every one of them
    a zombie waiting for a parent that never collected it, 1,457 processes in total on one CPU. A reaper would reap nothing -
    they are already dead - so what a lane needs is to see the number before it trusts a time it measures.
    """
    live = zombie = 0
    try:
        for name in os.listdir('/proc'):
            if not name.isdigit():
                continue
            try:
                with open('/proc/%s/comm' % name, 'rb') as fh:
                    if b'chrome' not in fh.read(40):
                        continue
                with open('/proc/%s/stat' % name, 'rb') as fh:
                    stat = fh.read(400).decode('ascii', 'replace').rsplit(')', 1)[-1].split()
                if stat and stat[0] == 'Z':
                    zombie += 1
                else:
                    live += 1
            except OSError:
                continue
    except OSError:
        return None, None
    return live, zombie


def pressure_state():
    """What this container is actually starved of, from its own cgroup, not from the host's load average.

    Round 11142, from main, after I blamed the machine for a number I had made myself. os.getloadavg() inside a container is
    the host's load average: this box reported 3.1 to 6.4 while /proc/loadavg showed 1 runnable process and 0 in
    uninterruptible wait, and 986 of its 1,061 processes were zombies holding no CPU at all. Every timing line that quoted
    that number was describing someone else's box, in both directions - it made lanes discount real measurements and trust
    false ones.

    /sys/fs/cgroup/cpu.pressure is this container's own stall time: the share of the window in which work was runnable and
    waiting for a CPU. That is the number a lane needs, with the runnable count and the zombie count beside it - the zombies
    are pid pressure, not load, and nobody had looked at them in a week.
    """
    out = {'cpu_pressure_avg10': None, 'cpu_pressure_avg60': None, 'runnable': None, 'zombies': None}
    try:
        with open('/sys/fs/cgroup/cpu.pressure', encoding='utf-8') as fh:
            for token in fh.read().split():
                if token.startswith('avg10='):
                    out['cpu_pressure_avg10'] = float(token.split('=', 1)[1])
                elif token.startswith('avg60='):
                    out['cpu_pressure_avg60'] = float(token.split('=', 1)[1])
    except (OSError, ValueError):
        pass
    runnable = zombies = 0
    try:
        for name in os.listdir('/proc'):
            if not name.isdigit():
                continue
            try:
                with open('/proc/%s/stat' % name, encoding='utf-8', errors='replace') as fh:
                    stat = fh.read()
                state = stat[stat.rfind(')') + 2:][:1]
            except OSError:
                continue
            if state == 'R':
                runnable += 1
            elif state == 'Z':
                zombies += 1
        out['runnable'] = runnable
        out['zombies'] = zombies
    except OSError:
        pass
    return out


def pressure_line(prefix):
    """One line naming what this container is short of, for a lane deciding whether to trust a time."""
    p = pressure_state()
    if p['cpu_pressure_avg10'] is None:
        return ('%s cpu pressure unreadable (no /sys/fs/cgroup/cpu.pressure here), %s runnable, %s zombie process(es) - a '
                'time from this run cannot be read as the guard\'s'
                % (prefix, p['runnable'] if p['runnable'] is not None else '?',
                   p['zombies'] if p['zombies'] is not None else '?'))
    return ('%s cpu pressure some avg10=%.1f%% avg60=%.1f%% (this container\'s own stall time), %s runnable, %s zombie '
            'process(es) (pid pressure, not load - they hold no CPU). A time from this run is the box, not the guard.'
            % (prefix, p['cpu_pressure_avg10'], p['cpu_pressure_avg60'] or 0.0,
               p['runnable'] if p['runnable'] is not None else '?',
               p['zombies'] if p['zombies'] is not None else '?'))


def box_line(jobs):
    """One line naming the box a run is measuring, so no time from it is read as the guard's."""
    try:
        cpus = os.cpu_count() or 1
    except NotImplementedError:
        cpus = 1
    live, zombie = live_and_zombie_browsers()
    return pressure_line('sweep: box - %d CPU(s), %d job(s) at once; ' % (cpus, jobs)) + \
        ' (%s live and %s zombie chrome process(es))' % ('?' if live is None else live, '?' if zombie is None else zombie)


SWEEP_NODE_PATH = None
_LANE_BY_ROUND = None


def resolve_node_path(root):
    """The node_modules directory the guards have to run against, resolved the way land.py resolves it.

    Round 11132, from main, through my own full sweep: the sweep ran guards without NODE_PATH and reported three of them
    red - round10041, round10042 and round11108 - that all pass when run with the directory the landing exports. They need
    acorn. A sweep that does not run a guard in the environment the landing runs it in sends a false red to a lane that
    owns nothing, which is the wrong-person hazard in the one tool that is supposed to catch rot. So the search order is
    land.py's, and the line naming the directory is printed with every run.
    """
    want = [os.path.join(root, 'node_modules')]
    if os.environ.get('VP_NODE_PATH'):
        want.insert(0, os.environ['VP_NODE_PATH'])
    for extra in (os.path.expanduser('~/node_modules'), '/tmp/pw/node_modules', '/downloads/pw/node_modules'):
        want.append(extra)
    want += sorted(glob.glob('/tmp/*/node_modules'))
    want += [d for d in os.environ.get('NODE_PATH', '').split(':') if d]
    found = []
    for name in ('acorn', 'playwright'):
        for cand in want:
            if not os.path.isdir(os.path.join(cand, name)):
                continue
            probe = subprocess.run(['node', '-e', "require.resolve('%s')" % name], cwd=root,
                                   capture_output=True, text=True, env=dict(os.environ, NODE_PATH=cand))
            if probe.returncode == 0:
                found.append(cand)
                break
    return ':'.join(dict.fromkeys(found)) or None


def guard_owner(root, rel):
    """The lane a guard says owns it, read from the guard's own first lines, or '' when it names none.

    Round 11130, from main: a red on main is nobody's until it is somebody's, and the sweep printed reds to whichever lane
    happened to run it. Guards here open with a header that names the round and the lane - "Round 8556 (worker 4, from
    main)" - so the owner is in the file and does not need a second list to keep in step. No owner is a real answer and
    prints as "unowned" rather than being guessed.
    """
    try:
        with open(os.path.join(root, rel), encoding='utf-8', errors='replace') as fh:
            head = ''.join(fh.readline() for _ in range(40))
    except OSError:
        return ''
    m = re.search(r'\((?:worker|w)\s*(\d+)\b', head)
    if m:
        return 'w%s' % m.group(1)
    # Round 11132, from main: a guard whose header predates that convention still has its round in its filename, and the
    # lane notes record which lane took which round - so the fallback is the notes, not a guess. A round the notes do not
    # name stays unowned, which is an answer a person can act on.
    r = re.search(r'round(\d+)', os.path.basename(rel), re.I)
    if not r:
        return ''
    return lane_for_round(root, r.group(1))


def lane_for_round(root, number):
    """The lane the notes say took this round number, or '' when no note names it."""
    global _LANE_BY_ROUND
    if _LANE_BY_ROUND is None:
        _LANE_BY_ROUND = {}
        notes = os.path.join(root, 'docs', 'lane-notes')
        try:
            names = sorted(os.listdir(notes))
        except OSError:
            names = []
        for name in names:
            lane = re.match(r'(w\d+)\.md$', name)
            if not lane:
                continue
            try:
                with open(os.path.join(notes, name), encoding='utf-8', errors='replace') as fh:
                    text = fh.read()
            except OSError:
                continue
            for num in re.findall(r'[Rr]ound\s+(\d{3,6})\b', text):
                _LANE_BY_ROUND.setdefault(num, lane.group(1))
    return _LANE_BY_ROUND.get(number, '')


def by_owner(root, rows):
    """{lane: [(guard, why)]} for a list of red or timed-out results, in a stable order."""
    out = {}
    for r in rows:
        lane = guard_owner(root, r['guard']) or 'unowned'
        why = ('timed out at %ss' % r['seconds']) if r.get('timed_out') else 'exit %s: %s' % (r.get('code'), r.get('last_line'))
        out.setdefault(lane, []).append((r['guard'], why))
    return {k: sorted(out[k]) for k in sorted(out)}


def owner_lines(root, rows, kind='RED'):
    """The sweep's reds grouped by the lane that owns them, one block per lane (round 11130).

    A lane cannot message another lane, so the grouping is what a lane reports to main, and main hands each red to its
    owner. A red printed with no owner is a red that stays on main until somebody trips over it, which is the night this
    line exists for.
    """
    grouped = by_owner(root, rows)
    if not grouped:
        return []
    lines = []
    for lane, items in grouped.items():
        lines.append('sweep: %s %s - %d guard(s), tell %s: %s'
                     % (kind, lane, len(items), lane, ', '.join(g for g, _ in items)))
        for guard, why in items:
            lines.append('sweep:     %s  %s' % (guard, why))
    return lines


def declared_budget(path):
    """The budget a guard declares for itself, or the default."""
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            head = fh.read(4000)
    except OSError:
        return DEFAULT_BUDGET
    m = GUARD_BUDGET.search(head)
    return float(m.group(1)) if m else default_budget(path)



def tree_needed(path):
    """'exclusive' when this guard needs the refs to itself, 'shared' when it does not.

    Round 12893 (w4), from the quiet-box sweep at 05:14: twenty of twenty-one reds were guards that could not run in the tree
    they were pointed at - two moving refs/heads/main, seventeen driving a landing or taking the lock. A guard knows this
    about itself, so it declares it; the ones that cannot are classified by what they reach for, and the classification
    improves as guards are touched rather than living only in the runner.
    """
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            head = fh.read(4000)
    except OSError:
        return 'shared'
    m = GUARD_TREE.search(head)
    if m:
        return 'exclusive' if m.group(1).strip().lower() == 'exclusive' else 'shared'
    return 'exclusive' if any(tok in head for tok in SHARED_REFS) else 'shared'


def split_by_tree(root, names):
    """(the guards this sweep can run here, the ones that need the tree to themselves), in the order given."""
    runnable, exclusive = [], []
    for name in names:
        (exclusive if tree_needed(os.path.join(root, 'tests', name)) == 'exclusive' else runnable).append(name)
    return runnable, exclusive

def guards(root, only=None, limit=None, after=0):
    """Every node guard in the tree, in a stable order, filtered by --only."""
    tdir = os.path.join(root, 'tests')
    if not os.path.isdir(tdir):
        return []
    names = sorted(n for n in os.listdir(tdir) if n.endswith('.test.cjs'))
    if only:
        names = [n for n in names if only in n]
    if after:
        names = names[after:]
    if limit:
        names = names[:limit]
    return names


def browser_guards(root):
    """Every browser guard in the tree, in a stable order."""
    tdir = os.path.join(root, 'tests')
    if not os.path.isdir(tdir):
        return []
    return sorted(n for n in os.listdir(tdir) if n.endswith('.browser.cjs'))


def added_times(root):
    """When each file under tests/ was added, from one pass over the log. Empty when git cannot answer.

    Round 8569, from main. Recency is the point of the selection: a browser guard belongs to a round, and a round's guard covers
    behaviour that was changing when it was written - the code still in flux. A uniform sample of 5,284 guards runs any one of
    them about once every two years, which is a smoke test rather than coverage. One `git log` pass costs about eight seconds here
    and gives the commit that added each guard; a file the log does not know falls back to the hash rotation.
    """
    try:
        r = subprocess.run(['git', 'log', '--diff-filter=A', '--name-only', '--format=@@%ct', '--', 'tests'],
                           cwd=root, capture_output=True, text=True, timeout=180)
    except Exception:
        return {}
    if r.returncode != 0:
        return {}
    ts, seen = None, {}
    for line in r.stdout.splitlines():
        if line.startswith('@@'):
            try:
                ts = int(line[2:])
            except ValueError:
                ts = None
            continue
        p = line.strip()
        if p and ts and p not in seen:
            seen[p] = ts
    return seen


# Round 13269 (w4), from main: the newest-first rule filled the whole cap every night, so the rotation never ran and the
# same three guards came up forever - 6,219 browser guards, 6,216 of them never sampled by any sweep. The slice advances now:
# a counter in a file, so it survives a restart, and every run prints which slice of how many it took.
DEFAULT_BROWSER_OFFSET_FILE = (os.environ.get('VP_BROWSER_OFFSET_FILE')
                               or os.path.join(os.path.expanduser('~'), '.cache', 'vp-browser-sweep-offset.json'))


def browser_order(root, names, times=None):
    """Every browser guard in one stable order: newest first, then the sha1 of the path.

    This is the order the offset walks, so it has to be the same for the same tree. The add time comes from one git pass; a
    guard the log does not know falls to the end in sha1 order.
    """
    times = added_times(root) if times is None else times

    def key(n):
        t = times.get('tests/' + n)
        return (0, -t, n) if t else (1, 0, hashlib.sha1(n.encode()).hexdigest())

    return sorted(names, key=key)


def read_browser_offset(path):
    """The slice the last run took, from a file - a shell variable does not survive a restart, and this has to."""
    try:
        with open(path, encoding='utf-8') as fh:
            return max(0, int(json.load(fh).get('offset') or 0))
    except Exception:
        return 0


def write_browser_offset(path, offset):
    """Move the counter on. Atomic, so a run killed mid-write leaves the old slice rather than a half number."""
    try:
        folder = os.path.dirname(path)
        if folder:
            os.makedirs(folder, exist_ok=True)
        tmp = path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump({'offset': int(offset)}, fh)
        os.replace(tmp, path)
        return True
    except Exception:
        return False


def slice_browser(ordered, size, offset):
    """The next slice of the browser order, wrapping at the end: (chosen, start, next_offset)."""
    total = len(ordered)
    if size <= 0 or total == 0:
        return [], 0, offset
    start = offset % total
    chosen = [ordered[(start + i) % total] for i in range(min(size, total))]
    return chosen, start, (start + len(chosen)) % total


# Round 13269: sample_browser() was the newest-first rule this round replaced - it filled the cap with the newest guards and
# left the rotation nothing to do, which is how 6,216 of 6,219 guards went unsampled. The slice above is the selection now, so
# the old rule is removed rather than left here for a caller that no longer exists.


def run_one(root, name, timeout, wall=None):
    """Run one guard and report what it cost and whether it passed.

    Round 13591 (w9-notes): `timeout` is how long this guard may run; `wall` is the sweep's own wall, which may be longer
    (a guard that declares more than the wall gets its declaration). When the kill happened at a wall shorter than the
    guard's own declaration, the wall decided the result and the record says so - see wall_bound below.
    """
    path = os.path.join(root, 'tests', name)
    env = dict(os.environ)
    if SWEEP_NODE_PATH:
        env['NODE_PATH'] = SWEEP_NODE_PATH
    started = time.time()
    before = box_state()          # sampled at launch: after the guard exits there is nothing left to count
    proc = subprocess.Popen(['node', path], cwd=root, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                            env=env, start_new_session=True)
    try:
        stdout, stderr = proc.communicate(timeout=timeout)
        code, out = proc.returncode, (stdout or '') + (stderr or '')
    except subprocess.TimeoutExpired:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            proc.kill()
        try:
            proc.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        code, out = 124, 'timed out after %d s' % timeout
        # Round 8528: a guard still running when the sweep's clock runs out is slow, not red - it never reported a
        # verdict. Counting it as red puts a guard that needs a browser in the same list as one whose assertion fails.
    seconds = time.time() - started
    tail = [l for l in out.strip().splitlines() if l.strip()][-1:] or ['']
    # Round 8688, from w18's worktree and my own nightly red: the last line of a guard that dies in node's module loader is
    # "Node.js v22.23.5", which names neither the module nor the path - so a sweep that dies "with no cause" was reporting the wrong
    # line rather than hiding one. The cause is the most specific error line in the output, kept beside the last line rather than
    # replacing it, because for an assertion failure the last line is often the useful one.
    # The most specific line wins, not the last one that matches: node prints "Error: Cannot find module 'x'" and then, further down,
    # "code: 'MODULE_NOT_FOUND'," - and the second names no module. Priority order, first hit for each pattern.
    cause = cause_of(code, out)
    record = {'guard': 'tests/' + name, 'ok': code == 0, 'code': code, 'seconds': round(seconds, 2),
              'timed_out': code == 124, 'killed': code is not None and code < 0, 'budget': declared_budget(path), 'last_line': tail[0][:200],
              'cause': cause, 'wall': timeout if wall is None else wall}
    record.update(before)
    # Round 13551 (w6): a guard killed after its own declared budget has OVERRUN that budget. Until now a kill was never a
    # verdict, so a guard that declares 90 s and needs 150 was reported as "did not finish" - which the ratchet that reads
    # the cost record cannot see, and which reads to a lane as nothing at all. Round 13162 is the case that named it: it
    # declares 90 s and was still running at 100 s, and nothing anywhere recorded that.
    if record['timed_out'] and timeout > record['budget']:
        record['over_budget'] = True
        record['overran'] = {'declared': record['budget'], 'reached': record['seconds']}
    # Round 13591 (w9-notes): the same hole one layer down, and the one round 13543 could not see. round13358 declares
    # 180 s and legitimately takes 111 s; a sweep whose wall is 100 s kills it at 100 s - inside its own declaration, so
    # over_budget is false, and it is reported as a timeout, which reads as the guard being slow or broken. The wall
    # decided that result, not the guard, and the record says which wall and what the guard asked for.
    if record['timed_out'] and not record.get('over_budget') and record['budget'] > record['wall']:
        record['wall_bound'] = True
        record['unmeasured'] = ('the %g s wall killed it at %.0f s while it declares %g s - the wall decided this, not the '
                                'guard, so it says nothing about whether the guard passes'
                                % (record['wall'], record['seconds'], record['budget']))
    return record



NO_OUTPUT = 'failed with no output'


def cause_of(code, out):
    """Why this guard is red, in one line: the most specific line it printed, or that it printed nothing.

    Round 12891 (w4), from the quiet-box sweep at 05:14: seventeen of twenty-one reds had an empty cause. The search below only
    knew module-loader and thrown-Error shapes, and a node assertion failure prints "AssertionError [ERR_ASSERTION]: ...",
    which is none of them - so the guards whose reason is a failed assertion were exactly the ones that arrived with no
    reason. A red nobody can act on is a permanent entry on a list that teaches everyone to skim it.
    """
    if code == 0:
        return ''
    text = (out or '').strip()
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    if not lines:
        return NO_OUTPUT
    for pattern in (r'Cannot find module', r'Cannot find package', r'SyntaxError', r'TypeError:', r'ReferenceError:',
                    r'AssertionError', r'Error:', r'MODULE_NOT_FOUND'):
        hit = next((l for l in lines if re.search(pattern, l)), '')
        if hit:
            return hit[:200]
    # nothing names a kind of failure, so take the guard's own last useful line: not the runtime banner and not a stack frame,
    # because "Node.js v22.23.5" is what a sweep reported for a guard that died in the module loader before round 8688.
    useful = [l for l in lines if not re.match(r'^Node\.js v', l) and not l.startswith('at ')]
    if useful:
        return useful[-1][:200]
    # it printed, but only the runtime banner or stack frames - that names no reason either, and reporting the
    # banner is what round 8688 was written to stop.
    return NO_OUTPUT

def main(argv=None):
    ap = argparse.ArgumentParser(description='Run the node guards and name the red, the slow and the fine.')
    ap.add_argument('--only', help='run only the guards whose filename contains this substring')
    ap.add_argument('--budget', type=float, default=None,
                    help='seconds a guard may take before it is called slow (default: the guard\'s own GUARD-BUDGET, '
                         'else 5)')
    ap.add_argument('--limit', type=int, help='run at most this many guards')
    ap.add_argument('--after', type=int, default=0, help='skip the first N guards of the filtered list')
    ap.add_argument('--jobs', type=int, default=None,
                    help='run this many guards at once (default: one per CPU, capped at %d - a wider sweep measures the box, '
                         'not the guards)' % MAX_JOBS)
    ap.add_argument('--force', action='store_true',
                    help='run wider than %d at once anyway; the times will measure the box, not the guards' % MAX_JOBS)
    ap.add_argument('--timeout', type=int, default=180, help='kill a guard after this many seconds (default 180)')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    help='the tree to sweep (default: the one this script is in)')
    ap.add_argument('--browser-sample', type=int, default=DEFAULT_BROWSER_SAMPLE,
                    help='run this many browser guards, newest first and then the sha1 rotation (default %d, or '
                         'VP_BROWSER_SAMPLE); 0 runs none' % DEFAULT_BROWSER_SAMPLE)
    ap.add_argument('--browser-jobs', type=int, default=None,
                    help='run this many browser guards at once (default: one per CPU, capped at %d; a browser launch is '
                         'heavy, so this is capped)' % MAX_JOBS)
    ap.add_argument('--browser-timeout', type=int, default=None,
                    help='kill a browser guard after this many seconds (default: the budget the guard declares in its own '
                         'GUARD-BUDGET line, else 60 for a .browser.cjs - the same rule a landing uses; pass a number only '
                         'to override it)')
    ap.add_argument('--browser-offset-file', default=None,
                    help='where the browser slice counter lives (default %s, or VP_BROWSER_OFFSET_FILE) - a file, so the '
                         'slice survives a restart' % DEFAULT_BROWSER_OFFSET_FILE)
    ap.add_argument('--browser-offset', type=int, default=None,
                    help='take the slice that starts at this offset instead of the counter, and do not advance it')
    ap.add_argument('--exclusive-tree', action='store_true',
                    help='this sweep owns the tree, so run the guards that need the refs to themselves')
    ap.add_argument('--no-browser', action='store_true', help='skip the browser sample entirely')
    ap.add_argument('--json', action='store_true', help='machine-readable result')
    ap.add_argument('--quiet', action='store_true', help='only the summary and the red list')
    ap.add_argument('--log', help='append one JSON line per finished guard to this file as it completes, so a call that '
                                  'is killed still leaves the guards it did run and the next call resumes with --after N '
                                  'where N is the number of lines already in the log')
    ap.add_argument('--resume', metavar='LOG',
                    help='continue a sweep from the log a killed one left: the same file as --log, with --after taken '
                         'from the lines already in it (round 11132, from main - most of the suite has never run, and a '
                         'sweep that completes over a day is worth more than one that stops at 1,339 of 2,006)')
    args = ap.parse_args(argv)

    # Round 11132: --resume is the same log with the offset read from it, so a lane continuing a killed sweep does not
    # count lines by hand and cannot get the count wrong.
    if args.resume:
        args.log = args.resume
        try:
            with open(args.resume, encoding='utf-8', errors='replace') as fh:
                args.after = sum(1 for line in fh if line.strip())
        except OSError:
            args.after = 0
        print('sweep: resuming from %s at guard %d' % (args.resume, args.after))

    # Round 11132: the same module directory the landing exports, so a red here is a red there. Named out loud, because a
    # sweep that silently ran without it reported three false reds in one night.
    global SWEEP_NODE_PATH
    SWEEP_NODE_PATH = resolve_node_path(args.root)
    if not args.json:
        print('sweep: NODE_PATH=%s (the same directory the landing exports; without it a guard that needs acorn reads as '
              'red)' % (SWEEP_NODE_PATH or 'none found - guards needing acorn will fail here and pass on a landing'))

    # Round 8577, from main: the width is the box's, not a constant. One CPU gets one job, and the run says so before it
    # starts rather than leaving a lane to infer it from a timeout.
    jobs = args.jobs if args.jobs is not None else box_width()
    browser_jobs = args.browser_jobs if args.browser_jobs is not None else box_width()
    if not args.json:
        print(box_line(jobs))

    # Round 8538: refuse to run wider than the box can honestly carry. Fifteen lanes share this machine, and at twenty
    # node processes a one-second guard took thirty - which the sweep then recorded as the guard's cost.
    if jobs > MAX_JOBS and not args.force:
        print('sweep: --jobs %d is wider than this box can measure honestly (max %d). At twenty node processes a one '
              'second guard took thirty, and the sweep reported that as the guard being slow. Use --force if you only '
              'want to know whether the guards pass, not what they cost.' % (jobs, MAX_JOBS))
        return 2
    names = guards(args.root, args.only, args.limit, args.after)
    tdir = os.path.join(args.root, 'tests')
    browser = len([n for n in os.listdir(tdir) if n.endswith('.browser.cjs')]) if os.path.isdir(tdir) else 0
    if not names:
        print('sweep: no guard matches %r under %s' % (args.only or 'every guard', args.root))
        return 0
    # Round 12893 (w4): a guard that needs the refs to itself is named rather than run here. Not skipped quietly and not run
    # and called red: the sweep says which ones did not run and why, because a green sweep that silently dropped a fifth of
    # the tree is worse than a red one.
    names, _exclusive = split_by_tree(args.root, names)
    # Round 13463 (w4): the note about the guards this sweep cannot run goes to stderr under --json, because the JSON branch
    # prints the document to stdout and a note in front of it makes the document unparseable - a clean run then reads as
    # "unreadable", which is the instrument reporting less than it measured. The names also travel in the payload now: a
    # document that does not say which guards it did not run says nothing about the 2 of 45 it never measured.
    _note = sys.stderr if args.json else sys.stdout
    not_run = []
    if _exclusive:
        if args.exclusive_tree:
            print('sweep: --exclusive-tree, so the %d guard(s) that need the refs to themselves run here too' % len(_exclusive),
                  file=_note)
            names = names + _exclusive
        else:
            not_run = _exclusive
            print('sweep: %d guard(s) did not run here: they need an exclusive tree, and this one shares refs/locks/claims '
                  'with the primary clone. --exclusive-tree says this sweep owns the tree.' % len(_exclusive), file=_note)
            for _name in _exclusive[:12]:
                print('sweep:   not run here - %s' % _name, file=_note)
            if len(_exclusive) > 12:
                print('sweep:   and %d more' % (len(_exclusive) - 12), file=_note)

    results = []
    done = 0
    log = open(args.log, 'a', encoding='utf8') if args.log else None
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, jobs)) as pool:
        futures = [pool.submit(run_one, args.root, name, args.timeout, args.timeout) for name in names]
        for name, fut in zip(names, futures):
            r = fut.result()
            done += 1
            if args.budget is not None:
                r['budget'] = args.budget
            results.append(r)
            if log is not None:
                log.write(json.dumps(r) + '\n')
                log.flush()
            if not args.quiet:
            # Round 8519: --json promises one JSON document on stdout, so the progress lines go to stderr when it is
            # set. A caller piping the result into a parser was getting "sweep: [1/1] ok ..." where the JSON should be.
                # Round 8577, from main: a guard killed at the wall printed RED here, and a lane reading the progress line
                # could not tell it from an assertion failure. It never reported a verdict, so it says TIME.
                print('sweep: [%d/%d] %s %s %.2fs' % (done, len(names),
                                                     'ok  ' if r['ok'] else ('RED ' if r.get('over_budget') else ('TIME' if r.get('timed_out') else 'RED ')),
                                                     r['guard'], r['seconds']),
                      file=sys.stderr if args.json else sys.stdout)

    # Round 8567: the browser sample runs after the node sweep, on its own small pool, because a browser launch is heavy and
    # twenty of them at once would measure the box rather than the guards.
    all_browser = browser_guards(args.root)
    bsample, bnewest, brotation = [], [], []
    bslice = {'start': 0, 'next': 0, 'total': len(all_browser), 'index': 0, 'of': 0, 'path': ''}
    if not args.no_browser and args.browser_sample > 0 and all_browser:
        btimes = added_times(args.root)
        border = browser_order(args.root, all_browser, times=btimes)
        bpath = args.browser_offset_file or DEFAULT_BROWSER_OFFSET_FILE
        bfrom = args.browser_offset if args.browser_offset is not None else read_browser_offset(bpath)
        bsample, bstart, bnext = slice_browser(border, args.browser_sample, bfrom)
        bnewest = [n for n in bsample if ('tests/' + n) in btimes]
        brotation = [n for n in bsample if n not in set(bnewest)]
        bslice = {'start': bstart, 'next': bnext, 'total': len(border),
                  'index': (bstart // args.browser_sample) + 1,
                  'of': (len(border) + args.browser_sample - 1) // args.browser_sample,
                  'path': bpath}
    browser_results = []
    if bsample:
        if not args.quiet:
            print('sweep: browser slice %d of %d - guards %d..%d of %d, next run starts at offset %d (counter %s)'
                  % (bslice['index'], bslice['of'], bslice['start'] + 1, bslice['start'] + len(bsample),
                     bslice['total'], bslice['next'], bslice['path']),
                  file=sys.stderr if args.json else sys.stdout)
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, browser_jobs)) as pool:
            # Round 15054 (w4): the sample used to run every browser guard against one wall, the caller's or a flat 120,
            # so a guard that declares its own GUARD-BUDGET was measured against somebody else's number - a 79 s guard
            # declared 110 and was cut at the 60 a caller passed, and recorded as unfinished rather than measured. The
            # landing already gives a guard the budget it declares; the sweep does the same now, and a number on the
            # command line is an override rather than the rule.
            def browser_wall(name):
                if args.browser_timeout is not None:
                    return float(args.browser_timeout)
                return declared_budget(os.path.join(args.root, 'tests', name))
            bfutures = [pool.submit(run_one, args.root, name, browser_wall(name), browser_wall(name)) for name in bsample]
            for name, fut in zip(bsample, bfutures):
                r = fut.result()
                browser_results.append(r)
                if not args.quiet:
                    print('sweep: browser %s %s %.1fs' % ('ok  ' if r['ok'] else 'RED ', r['guard'], r['seconds']),
                          file=sys.stderr if args.json else sys.stdout)
    # Round 13269: the counter moves only when the slice actually ran, so a run killed part-way repeats its slice rather
    # than skipping the guards it never reached.
    if bsample and args.browser_offset is None:
        if not write_browser_offset(bslice['path'], bslice['next']):
            print('sweep: the browser slice counter %s could not be written, so the next run takes this slice again'
                  % bslice['path'], file=sys.stderr if args.json else sys.stdout)
    b_over = [r for r in browser_results if r.get('over_budget')]
    b_red = [r for r in browser_results if (not r['ok'] and not r.get('timed_out')) or r.get('over_budget')]
    b_timeout = [r for r in browser_results if r.get('timed_out') and not r.get('over_budget')]
    browser_numbers = {'browser_exist': len(all_browser), 'browser_ran': len(browser_results),
                       'browser_newest': bnewest, 'browser_rotation': brotation, 'browser_slice': bslice,
                       'browser_sample_rule': 'a slice of the stable browser order (newest first, then the sha1 of the path), '
                                              'advanced by a counter in %s on every run, so N runs cover every guard in N '
                                              'slices instead of sampling the same few forever' % (bslice['path'] or '(none)'),
                       'browser_left': max(0, bslice['total'] - (bslice['start'] + len(browser_results))),
                       'browser_red': b_red, 'browser_timed_out': b_timeout}

    timed_out = [r for r in results if r.get('timed_out') and not r.get('over_budget')]
    over_budget = [r for r in results if r.get('over_budget')]
    # Round 11134, from main, through the first long resume run: three guards came back code -9 with no output and were
    # reported RED - round647, round648, round656 - and all three pass when run alone. A negative exit code is a signal,
    # not a verdict: the kernel or the group kill took the process, so the guard never said anything. Counting that as a
    # red sends a lane to fix a guard that is fine, which is the same fault as the missing NODE_PATH one round earlier.
    killed = [r for r in results if r.get('killed')]
    red = [r for r in results if (not r['ok'] and not r.get('timed_out') and not r.get('killed')) or r.get('over_budget')]
    slow = [r for r in results if r['ok'] and r['seconds'] > r['budget']]
    ok = [r for r in results if r['ok'] and r['seconds'] <= r['budget']]

    if args.json:
        payload = {'ran': len(results), 'ok': len(ok), 'red': red, 'slow': slow, 'timed_out': timed_out,
                   'over_budget': over_budget,
                   'not_run_here': not_run, 'not_run_here_count': len(not_run),
                   'box': {'cpus': os.cpu_count() or 1, 'jobs': jobs, 'browser_jobs': browser_jobs},
                   'browser_guards_not_run': browser}
        # Round 8686, from main: the JSON carried the names of the reds, the slow and the timed-out, and no times at all - so a lane
        # reading a sweep could see that nothing was red and still not know which guard is the reason its gate does not fit inside the
        # wall. A slow guard is exactly what makes a gate too big, and the sweep is the only place that sees every guard, so every
        # guard's seconds travel with its name now. The red/slow/timed-out lists stay as they were for anything already reading them.
        payload['guards'] = [{'guard': r['guard'], 'ok': r['ok'], 'seconds': r['seconds'], 'budget': r['budget'],
                              'timed_out': bool(r.get('timed_out')), 'wall': r.get('wall'),
                              'wall_bound': bool(r.get('wall_bound'))} for r in results]
        # Round 13591 (w9-notes): the JSON is what a lane reads, so the wall-bound list travels in it too - a guard the
        # wall killed inside its own declaration is unmeasured, and a caller that only reads the payload must be able to
        # see that rather than inferring a verdict from a bare timed_out.
        payload['unmeasured_by_wall'] = [{'guard': r['guard'], 'declared': r['budget'], 'wall': r['wall'],
                                          'seconds': r['seconds'], 'why': r.get('unmeasured')}
                                         for r in results if r.get('wall_bound')]
        # Round 11130, from main: a red is nobody's until it is somebody's, so every red and every guard that did not
        # finish carries the lane its own header names, and the grouped form travels with it - the lane running the
        # sweep reports this to main, who hands each red to its owner.
        for r in red + timed_out:
            r['owner'] = guard_owner(args.root, r['guard']) or 'unowned'
        payload['by_owner'] = by_owner(args.root, red + timed_out)
        payload['browser'] = [{'guard': r['guard'], 'ok': r['ok'], 'seconds': r['seconds'],
                               'timed_out': bool(r.get('timed_out'))} for r in browser_results]
        payload.update(browser_numbers)
        # Round 13316 (w4): three outcomes, not two. A run whose guards did not finish measured less than it claims to have
        # measured, so it cannot exit 0 beside a run where everything passed - and it is not a red either, because no guard
        # gave a verdict. The payload carries the outcome by name so a caller does not have to infer it from the lists.
        unfinished = timed_out + b_timeout + killed
        payload['did_not_finish'] = len(unfinished)
        payload['outcome'] = 'red' if (red or b_red) else ('did_not_finish' if unfinished else 'passed')
        print(json.dumps(payload, indent=2))
        return 1 if (red or b_red) else (2 if unfinished else 0)

    loads = [r['load'] for r in results if r.get('load') is not None]
    nodes = [r['node_procs'] for r in results if r.get('node_procs') is not None]
    # Round 8577, from main: the count line has to separate a guard that failed from one that never finished, because a
    # lane that reads "already-red" for something that never ran will route around a guard that may be fine.
    wall_bound = [r for r in timed_out if r.get('wall_bound')]
    print('sweep: %d guard(s) ran - %d fine, %d over budget, %d RED, %d did not finish in %ds, %d killed by a signal'
          % (len(results), len(ok), len(slow), len(red), len(timed_out), args.timeout, len(killed)))
    if wall_bound:
        print('sweep: %d of the %d that did not finish were unmeasured by the wall - the wall was shorter than the guard\'s '
              'own declaration, so it decided the result' % (len(wall_bound), len(timed_out)))
    if loads:
        print('sweep: provenance - jobs %d, %s to %s node processes alive. A time measured while this container is '
              'stalled is the machine, not the guard.' % (jobs, min(nodes) if nodes else '?', max(nodes) if nodes else '?'))
        print(pressure_line('sweep: provenance -'))
    # Round 8567: the five numbers main asked for, so a browser guard that rots is visible on a night nobody named it.
    print('sweep: browser guards - %d exist, %d ran (slice %d of %d, guards %d..%d), %d left in this cycle, %d RED'
          % (len(all_browser), len(browser_results), bslice['index'], bslice['of'], bslice['start'] + 1,
             bslice['start'] + len(browser_results), browser_numbers['browser_left'], len(b_red)))
    for r in slow:
        print('sweep: slow  %s %.2fs over a %.1fs budget' % (r['guard'], r['seconds'], r['budget']))
    for r in timed_out:
        print('sweep: TIMEOUT %s was still running at %.0fs against the %ds wall, with %d job(s) on %d CPU(s) - it did not '
              'finish, so it is not red and it is not passing. Re-run it alone before believing anything about it.'
              % (r['guard'], r['seconds'], args.timeout, jobs, os.cpu_count() or 1))
    for r in [r for r in timed_out if r.get('wall_bound')]:
        print('sweep: UNMEASURED %s - %s' % (r['guard'], r['unmeasured']))
    for r in over_budget:
        print('sweep: RED   %s overran the %g s it declares and was killed at %.0fs - a declaration a guard can exceed '
              'without a verdict is a declaration that means nothing, so this is a red and not a timeout'
              % (r['guard'], r['budget'], r['seconds']))
    for r in red:
        if r.get('over_budget'):
            continue
        print('sweep: RED   %s exit %d: %s' % (r['guard'], r['code'], r['last_line']))
    for r in killed:
        print('sweep: KILLED %s after %.1fs with signal %d and no verdict - a signal is not a red, so re-run it alone '
              'before believing anything about it' % (r['guard'], r['seconds'], -r['code']))
    for r in b_over:
        print('sweep: BROWSER RED %s overran the %g s it declares and was killed at %.0fs - the same overrun as a node '
              'guard, and the same red' % (r['guard'], r['budget'], r['seconds']))
    for r in b_red:
        if r.get('over_budget'):
            continue
        print('sweep: BROWSER RED %s exit %d: %s' % (r['guard'], r['code'], r['last_line']))
    for r in b_timeout:
        print('sweep: BROWSER TIMEOUT %s was still running at %.0fs against the %ds wall, with %d job(s) on %d CPU(s) - it '
              'did not finish, so it is not red and it is not passing. Re-run it alone before believing anything about it.'
              % (r['guard'], r['seconds'], r.get('budget') or args.browser_timeout or 0, browser_jobs, os.cpu_count() or 1))
    if red:
        print('sweep: fix a red guard where it belongs - it is rot on main, not a landing\'s to route around')
    # Round 11130, from main: the grouping is the part that gets acted on. A red that is named but unowned is the shape
    # that kept five guards red on main for a day, so the block is printed whenever anything is red or unfinished, and
    # the reach line says why a sweep is the only place most of these ever run.
    for line in owner_lines(args.root, red, kind='RED'):
        print(line)
    # Round 13316 (w4): a guard that did not finish never gave a verdict. Listing it under "RED ... tell <lane>" is an
    # instruction to repair a guard nobody measured, and the count line two lines above already says it is not red.
    for line in owner_lines(args.root, timed_out + killed, kind='DID NOT FINISH'):
        print(line)
    if red or b_red or timed_out or b_timeout:
        print('sweep: reach - %d node guard(s) and %d browser guard(s) exist, and a landing runs only the guards whose own '
              'name mentions a file it touches plus a fixed sample, so the rest are run here and nowhere else'
              % (len(results), len(all_browser)))
    # Round 11132, from main: most of the suite has never run, and a number that climbs is the only way to see a sweep
    # finishing over a day instead of stopping at 1,339 of 2,006. This says what this run covered and what the log holds.
    done_before = 0
    if args.log:
        try:
            with open(args.log, encoding='utf-8', errors='replace') as fh:
                done_before = sum(1 for line in fh if line.strip())
        except OSError:
            done_before = 0
    covered = done_before if args.log else len(results)
    print('sweep: coverage - this run covered %d guard(s) of %d; the log at %s holds %d, so %d node guard(s) and %d of '
          'the %d browser guards are still to run'
          % (len(results), len(names), args.log or '(none)', covered, max(0, len(names) - covered),
             browser_numbers['browser_left'], len(all_browser)))
    unfinished = timed_out + b_timeout + killed
    if red or b_red:
        return 1
    if unfinished:
        print('sweep: OUTCOME - nothing is red, but %d guard(s) did not finish in their budget, so this run is an incomplete '
              'measurement rather than a green one (exit 2)' % len(unfinished))
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
