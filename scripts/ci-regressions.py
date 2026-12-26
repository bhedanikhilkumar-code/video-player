#!/usr/bin/env python3
"""Run every regression script in deterministic shards, preserving all failures."""
import argparse
import json
import os
import re
import signal
from pathlib import Path
import subprocess
import sys
import time

# Round 13279 (w4), from main: three numbers govern how long a guard may take, and two of them mean different things.
#   CALL_WALL      land.py's REQUIRED_WALL, 120 s - the wall a LANDING CALL must leave for its finish.
#   GUARD_BUDGET   land.py's per-guard default, 30 s - what ONE GUARD may take before a landing calls it a BUDGET FAILURE.
#   SCRIPT_CEILING the 120 s below - the point at which CI kills ONE SCRIPT and records it as timed out. It is a kill
#                  limit, not a budget: nothing is measured against it, and a script that finishes in 119 s has proved
#                  nothing about what it costs a landing.
# They are named here so nobody has to work out which 120 is which, and none of them is changed by this round.
SCRIPT_CEILING = 120

# Round 13279 (w4), from main: ONE documented way to skip a script that cannot run on a runner, and a skip is never counted
# as a pass. round12654 reads a vault token that only a lane's box has, so on a runner it died as a red that said nothing
# about the code. The decision is read out of the script's own source, so this list cannot drift from the scripts it names.
SKIP_ON_RUNNER = [
    (re.compile(r'/home/sandbox/\.vault'), 'reads the vault token that only a lane box has'),
]

# Round 13332 (w9): a script that got far enough to ask for something a runner cannot supply is a skip with a reason, not a
# red. The list above is decided from the script's source before it runs; this one is decided from what it printed, because
# the token is read by land.py and the playwright check is made at run time - neither is visible in the guard's own text.
ENVIRONMENT_SKIPS = [
    (re.compile(r'no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset'),
     "no GitHub token on a runner, and the vault is a lane box's"),
    (re.compile(r'playwright is not loadable'), 'playwright is not installed on a runner'),
    # Round 14126 (w4): a guard that drives the python server needs flask, which a runner does not have. It says so
    # in these words and stops; that is the environment, not the code.
    (re.compile(r'flask is not loadable'), 'flask is not installed on a runner'),
    # Round 13476 (w3-storage): land.py stops with this sentence when the API cannot be reached, which on a runner is
    # the environment rather than the guard. Counted as a skip with its reason, never folded into passed.
    (re.compile(r'the GitHub API could not be reached'),
     'the GitHub API could not be reached from this runner'),
]


def environment_skip(text):
    """Why this script stopped for the environment rather than for the code, or None."""
    for pattern, reason in ENVIRONMENT_SKIPS:
        if pattern.search(text or ''):
            return reason
    return None


def skip_reason(path):
    """Why this script cannot run on a runner, or None when it can."""
    try:
        src = path.read_text(errors='replace')
    except OSError:
        return None
    for pattern, reason in SKIP_ON_RUNNER:
        if pattern.search(src):
            return reason
    return None


# Round 13515 (w2), from main: a guard that needs a landing context says so in itself, and the suite honours the
# declaration. The rule is the one land.py already uses for GUARD-BUDGET (round 13465): the declaration lives in the
# guard's leading comment block, and a marker inside a string literal is not a declaration - otherwise a guard that
# writes ABOUT this marker would declare itself, which is how a guard comes to be skipped by quoting the thing that
# skips it.
LANDING_MARKER = re.compile(r'GUARD-NEEDS-LANDING:\s*(\S.*?)\s*$')


def unquoted(line):
    """The line with every quoted span removed, so a declaration a guard only writes ABOUT is not read as its own."""
    out, quote = [], None
    for ch in line:
        if quote:
            if ch == quote:
                quote = None
            continue
        if ch in ('"', "'", '`'):
            quote = ch
            continue
        out.append(ch)
    return ''.join(out)


def leading_comment(src):
    """The comment block at the top of a guard, and nothing after the first line of code."""
    out = []
    for line in (src or '').splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if (stripped.startswith('#!') or stripped.startswith('//') or stripped.startswith('/*')
                or stripped.startswith('*') or stripped.endswith('*/')):
            out.append(line)
            continue
        break
    return '\n'.join(out)


def landing_declaration(path):
    """The reason this guard needs a landing context, or None when it does not declare one."""
    try:
        src = path.read_text(errors='replace')
    except OSError:
        return None
    for line in leading_comment(src).splitlines():
        m = LANDING_MARKER.search(unquoted(line))
        if m:
            return m.group(1)
    return None


p = argparse.ArgumentParser()
p.add_argument('kind', choices=['node', 'browser'])
p.add_argument('--shard', type=int, default=0)
p.add_argument('--shards', type=int, default=1)
p.add_argument('--stride', type=int, default=1, help='run every Nth script of the sorted list, for a smaller PR sample')
p.add_argument('--cover-families', action='store_true',
               help='with --stride, add one script per topic family the sample misses, the lowest round in it')
p.add_argument('--list', action='store_true', help='print the scripts this shard would run and exit')
p.add_argument('--landing', action='store_true',
               help='run only the guards that declare they need a landing context')
a = p.parse_args()
if not 0 <= a.shard < a.shards:
    p.error('shard must be between zero and shards - 1')
if a.stride < 1:
    p.error('stride must be 1 or more')


def family(path):
    """The topic a script is about: its name after the round number, first hyphen-token."""
    name = re.sub(r'^round\d+-?', '', path.name)
    name = re.sub(r'\.browser\.cjs$', '', name)
    tokens = [t for t in re.split(r'-+', name) if t]
    return tokens[0].lower() if tokens else '(none)'


def round_number(path):
    m = re.match(r'round(\d+)', path.name)
    return int(m.group(1)) if m else 10 ** 9


def cover_families(sample, inventory):
    """Add the lowest-round script of every topic family the strided sample would miss.

    A stride over the whole sorted list is spread across the timeline but can step over a
    family that holds only a few scripts, so the sample would carry no test at all for that
    topic. One deterministic pick per missing family closes that without a maintained list.
    """
    have = {family(f) for f in sample}
    pick = {}
    for f in inventory:
        fam = family(f)
        if fam in have:
            continue
        if fam not in pick or (round_number(f), f.name) < (round_number(pick[fam]), pick[fam].name):
            pick[fam] = f
    return sorted(set(sample) | set(pick.values()), key=lambda f: f.name)


inventory = sorted(Path('tests').glob('*.test.cjs' if a.kind == 'node' else '*.browser.cjs'))
# A stride below the whole inventory takes a deterministic sample in sorted order, then shards
# that sample, so a pull request can run a fixed fraction of the suite across fewer jobs and
# still touch the whole timeline rather than only the newest scripts. --cover-families keeps
# every topic represented, so a small area is not missed just because it sits between strides.
if a.stride > 1:
    inventory = inventory[::a.stride]
    if a.cover_families:
        inventory = cover_families(inventory, sorted(Path('tests').glob('*.test.cjs' if a.kind == 'node' else '*.browser.cjs')))
# Round 13515 (w2): the landing job asks for the declared guards and nothing else; the main suite keeps them in its
# inventory and reports them as skips with their reasons, so the count says how many left and why.
if a.landing:
    files = [f for f in inventory if landing_declaration(f)]
else:
    files = inventory[a.shard::a.shards]
if a.list:
    for f in files:
        print(f)
    raise SystemExit(0)
if not files:
    sys.exit('No tests selected')
out = Path('test-results') / f'{a.kind}-{a.shard}'
out.mkdir(parents=True, exist_ok=True)
results = []
for file in files:
    print(f'::group::{file}', flush=True)
    reason = skip_reason(file)
    if not reason:
        # Round 13515 (w2): a guard that declares it needs a landing context is a skip with its own reason in the main
        # suite, never a pass and never a red - and the landing job runs it with VP_LANDING_CONTEXT set.
        needs = landing_declaration(file)
        if needs and not os.environ.get('VP_LANDING_CONTEXT'):
            reason = 'needs a landing context: ' + needs
    if reason:
        # A skip is a third outcome, not a quiet pass: it carries its reason into the log, the results and the summary, and
        # it fails nothing.
        print(f'SKIP {file}: {reason}', flush=True)
        (out / (file.name + '.log')).write_text(f'SKIP: {reason}\n')
        results.append({'file': str(file), 'exit_code': None, 'status': 'skip', 'reason': reason, 'seconds': 0})
        print('::endgroup::', flush=True)
        continue
    start = time.monotonic()
    try:
        r = subprocess.Popen(['node', str(file)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, start_new_session=True)
        text, _ = r.communicate(timeout=SCRIPT_CEILING)
        code = r.returncode
    except subprocess.TimeoutExpired as e:
        # Kill Chrome children too; do not retain processes or ports after a timeout.
        os.killpg(r.pid, signal.SIGKILL)
        text, _ = r.communicate()
        code, text = 124, f'Test exceeded {SCRIPT_CEILING} seconds.\n' + text
    print(text, flush=True)
    (out / (file.name + '.log')).write_text(text)
    stopped_for = environment_skip(text) if code else None
    if stopped_for:
        # Round 13332 (w9): the environment, not the code. It is counted as a skip and printed with the others, so the
        # summary says how many and why without anyone opening a log.
        print(f'SKIP {file}: {stopped_for}', flush=True)
        results.append({'file': str(file), 'exit_code': code, 'status': 'skip', 'reason': stopped_for,
                        'seconds': round(time.monotonic() - start, 2)})
        print('::endgroup::', flush=True)
        continue
    results.append({'file': str(file), 'exit_code': code, 'status': 'pass' if code == 0 else 'fail',
                    'seconds': round(time.monotonic() - start, 2)})
    print('::endgroup::', flush=True)
    if code:
        print(f'::error file={file}::Regression failed (exit {code}); see log artifact', flush=True)
(out / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
passed = sum(1 for r in results if r.get('status') == 'pass')
skipped = [r for r in results if r.get('status') == 'skip']
failed = len(results) - passed - len(skipped)
summary = (f'{a.kind} shard {a.shard}: {passed}/{len(results) - len(skipped)} scripts passed; {failed} failed; '
           f'{len(skipped)} skipped.\n')
print(summary)
for r in skipped:
    print(f'SKIP {r["file"]}: {r.get("reason") or "no reason recorded"}', flush=True)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
        f.write('## ' + summary + '\n| Script | Result |\n|---|---|\n')
        for r in results:
            status = r.get('status') or ('pass' if not r['exit_code'] else 'fail')
            mark = {'pass': 'PASS', 'fail': 'FAIL', 'skip': 'SKIP'}.get(status, 'FAIL')
            note = (' - ' + r['reason']) if status == 'skip' and r.get('reason') else ''
            f.write(f"| `{r['file']}` | {mark}{note} |\n")
# A skip fails nothing, and it is not a pass either: the count above says how many were skipped and why.
sys.exit(0 if failed == 0 else 1)
