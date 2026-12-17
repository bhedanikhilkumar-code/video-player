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

p = argparse.ArgumentParser()
p.add_argument('kind', choices=['node', 'browser'])
p.add_argument('--shard', type=int, default=0)
p.add_argument('--shards', type=int, default=1)
p.add_argument('--stride', type=int, default=1, help='run every Nth script of the sorted list, for a smaller PR sample')
p.add_argument('--cover-families', action='store_true',
               help='with --stride, add one script per topic family the sample misses, the lowest round in it')
p.add_argument('--list', action='store_true', help='print the scripts this shard would run and exit')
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
    start = time.monotonic()
    try:
        r = subprocess.Popen(['node', str(file)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, start_new_session=True)
        text, _ = r.communicate(timeout=120)
        code = r.returncode
    except subprocess.TimeoutExpired as e:
        # Kill Chrome children too; do not retain processes or ports after a timeout.
        os.killpg(r.pid, signal.SIGKILL)
        text, _ = r.communicate()
        code, text = 124, 'Test exceeded 120 seconds.\n' + text
    print(text, flush=True)
    (out / (file.name + '.log')).write_text(text)
    results.append({'file': str(file), 'exit_code': code, 'seconds': round(time.monotonic() - start, 2)})
    print('::endgroup::', flush=True)
    if code:
        print(f'::error file={file}::Regression failed (exit {code}); see log artifact', flush=True)
(out / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
passed = sum(r['exit_code'] == 0 for r in results)
summary = f'{a.kind} shard {a.shard}: {passed}/{len(results)} scripts passed; {len(results)-passed} failed.\n'
print(summary)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
        f.write('## ' + summary + '\n| Script | Result |\n|---|---|\n')
        for r in results:
            f.write(f"| `{r['file']}` | {'PASS' if not r['exit_code'] else 'FAIL'} |\n")
sys.exit(0 if passed == len(results) else 1)
