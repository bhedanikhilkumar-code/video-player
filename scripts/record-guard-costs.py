#!/usr/bin/env python3
"""Turn a sweep document into docs/guard-costs.json, the record the ratchet guard reads.

Round 13475 (w9). sweep-guards.py --json writes what each guard it ran cost. That document lives on one box and is gone with
it, so the costs are kept in the repo where the next landing can read them, and tests/round13475 holds the rule against it: a
guard over its effective budget declares a GUARD-BUDGET at or above its measured cost.

usage: python3 scripts/record-guard-costs.py <sweep.json> [--out docs/guard-costs.json] [--root DIR]
       python3 scripts/record-guard-costs.py --backfill [--out docs/guard-costs.json] [--root DIR]
       the document is merged, not replaced, so a night's browser slice adds to what the last night measured.

Round 16461 (w12): every row also carries the budget its guard DECLARES, because budget_seconds was only ever the kind
default and a share read straight out of the record was read against a number the guard overrides. --backfill fills the
declared number into the rows a record already holds, without a sweep.
"""
import argparse
import json
import os
import re
import sys

KIND = {'.browser.cjs': 60.0}
DEFAULT_KIND = 30.0


def kind_budget(rel):
    for ext, seconds in KIND.items():
        if rel.endswith(ext):
            return seconds
    return DEFAULT_KIND


DECLARED = re.compile(r'^\s*//\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s', re.M)


def declared_budget(root, rel):
    """The number the guard writes in its own first line, or None when it declares nothing.

    Only the leading comment block counts, the same rule tests/round13475 reads - a GUARD-BUDGET mentioned further down a
    guard is prose, not a declaration.
    """
    path = os.path.join(root, rel)
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            src = fh.read(4000)
    except OSError:
        return None
    head = []
    for line in src.split('\n'):
        t = line.strip()
        if not t:
            if head:
                head.append(line)
            continue
        if t.startswith('//') or t.startswith('/*') or t.startswith('*') or t.startswith('#!'):
            head.append(line)
            continue
        break
    m = DECLARED.search('\n'.join(head))
    return float(m.group(1)) if m else None


def with_budget(root, rec):
    """One row: the measured cost, the budget the guard declares, and the budget it is actually measured against."""
    declared = declared_budget(root, rec['guard'])
    rec['declared_seconds'] = declared
    rec['declared'] = declared is not None
    rec['budget_seconds'] = declared if declared is not None else kind_budget(rec['guard'])
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sweep', nargs='?')
    ap.add_argument('--out', default='docs/guard-costs.json')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--backfill', action='store_true',
                    help='no sweep: fill each row the record already holds with the budget its guard declares')
    args = ap.parse_args()
    if args.backfill:
        if not os.path.exists(args.out):
            sys.exit('record-guard-costs: --backfill needs a record to fill: ' + args.out)
        out = json.load(open(args.out, encoding='utf-8'))
        rows = [with_budget(args.root, g) for g in (out.get('guards') or []) if 'guard' in g]
        declared = sum(1 for g in rows if g['declared_seconds'] is not None)
        out['guards'] = rows
        with open(args.out, 'w', encoding='utf-8') as fh:
            json.dump(out, fh, indent=2)
            fh.write('\n')
        print('record-guard-costs: %d row(s) in %s, %d of them declare their own budget'
              % (len(rows), args.out, declared))
        return
    if not args.sweep:
        sys.exit('record-guard-costs: name a sweep document, or pass --backfill to fill a record that already exists')
    doc = json.load(open(args.sweep, encoding='utf-8'))
    measured = {}
    for key in ('guards', 'browser'):
        for rec in (doc.get(key) or []):
            if not isinstance(rec, dict) or 'guard' not in rec:
                continue
            measured[rec['guard']] = {
                'guard': rec['guard'],
                'seconds': round(float(rec.get('seconds') or 0), 1),
                'ok': rec.get('ok'),
                'budget_seconds': kind_budget(rec['guard']),
            }
    if not measured:
        sys.exit('record-guard-costs: the sweep document names no guard, so there is nothing to record')
    out = {'recorded_at': doc.get('recorded_at') or '', 'source': args.sweep, 'guards': []}
    if os.path.exists(args.out):
        try:
            out = json.load(open(args.out, encoding='utf-8'))
        except ValueError:
            out = {'recorded_at': '', 'source': args.sweep, 'guards': []}
    kept = {g['guard']: g for g in (out.get('guards') or []) if 'guard' in g}
    kept.update(measured)
    out['guards'] = [kept[k] for k in sorted(kept)]
    out['source'] = args.sweep
    with open(args.out, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, indent=2)
        fh.write('\n')
    declared = sum(1 for g in out['guards'] if g.get('declared_seconds') is not None)
    print('record-guard-costs: %d guard(s) in %s, %d measured here, %d declare their own budget'
          % (len(out['guards']), args.out, len(measured), declared))


if __name__ == '__main__':
    main()
