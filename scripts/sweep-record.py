#!/usr/bin/env python3
"""Write what a guard sweep actually ran, as one file per day: docs/sweeps/YYYY-MM-DD.json.

Round ROUNDNUM (w22), from main. ci-regressions.py already records every script it ran - name, exit code, status and seconds -
in test-results/<kind>-<shard>/results.json, but that lives on the box that ran it and dies with the box. A lane that needs the
red-on-main list then has to run thousands of guards again.

    {"date": "2026-12-27",
     "guards": [{"file": "tests/x.cjs", "kind": "node", "status": "pass", "seconds": 1.23}, ...],
     "totals": {"pass": 21, "fail": 1, "skip": 0}}

A guard that appears in two shards keeps the worse result, because a pass beside a fail is a fail until it is explained. The
record is a measurement, not a verdict: it says what ran and what it said, and nothing about the guards that did not run.
"""
import argparse
import datetime
import json
import os
import sys

ORDER = {'fail': 0, 'skip': 1, 'pass': 2}


def shard_files(root):
    out = []
    for name in sorted(os.listdir(root)):
        path = os.path.join(root, name, 'results.json')
        if os.path.isfile(path):
            out.append((name, path))
    return out


def collect(root, day=None):
    guards = {}
    for shard, path in shard_files(root):
        try:
            with open(path, encoding='utf-8') as fh:
                rows = json.load(fh)
        except (OSError, ValueError):
            continue
        for row in rows if isinstance(rows, list) else []:
            name = str(row.get('file') or '').strip()
            if not name:
                continue
            status = str(row.get('status') or 'fail')
            entry = {'file': name, 'kind': shard.rsplit('-', 1)[0], 'status': status,
                     'seconds': row.get('seconds')}
            old = guards.get(name)
            if old is None or ORDER.get(status, 0) < ORDER.get(old['status'], 0):
                guards[name] = entry
    rows = sorted(guards.values(), key=lambda g: g['file'])
    totals = {'pass': 0, 'fail': 0, 'skip': 0}
    for row in rows:
        totals[row['status']] = totals.get(row['status'], 0) + 1
    return {'date': day or datetime.date.today().isoformat(), 'guards': rows, 'totals': totals}


def main(argv=None):
    ap = argparse.ArgumentParser(description='record a guard sweep into docs/sweeps/')
    ap.add_argument('--results', default='test-results', help='the directory ci-regressions.py wrote its shards into')
    ap.add_argument('--out', default=os.path.join('docs', 'sweeps'), help='where the day file goes')
    ap.add_argument('--date', default=None, help='YYYY-MM-DD, default today')
    a = ap.parse_args(argv)
    if not os.path.isdir(a.results):
        print('sweep-record: no %s here, so there is no sweep to record' % a.results, file=sys.stderr)
        return 2
    record = collect(a.results, a.date)
    if not record['guards']:
        print('sweep-record: %s holds no results.json, so there is nothing to record' % a.results, file=sys.stderr)
        return 2
    os.makedirs(a.out, exist_ok=True)
    path = os.path.join(a.out, record['date'] + '.json')
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(record, fh, indent=2, sort_keys=False)
        fh.write('\n')
    t = record['totals']
    print('sweep-record: %s carries %d guard(s) - %d pass, %d fail, %d skip'
          % (path, len(record['guards']), t.get('pass', 0), t.get('fail', 0), t.get('skip', 0)))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
