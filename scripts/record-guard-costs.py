#!/usr/bin/env python3
"""Turn a sweep document into docs/guard-costs.json, the record the ratchet guard reads.

Round 13475 (w9). sweep-guards.py --json writes what each guard it ran cost. That document lives on one box and is gone with
it, so the costs are kept in the repo where the next landing can read them, and tests/round13475 holds the rule against it: a
guard over its effective budget declares a GUARD-BUDGET at or above its measured cost.

usage: python3 scripts/record-guard-costs.py <sweep.json> [--out docs/guard-costs.json]
       the document is merged, not replaced, so a night's browser slice adds to what the last night measured.
"""
import argparse
import json
import os
import sys

KIND = {'.browser.cjs': 60.0}
DEFAULT_KIND = 30.0


def kind_budget(rel):
    for ext, seconds in KIND.items():
        if rel.endswith(ext):
            return seconds
    return DEFAULT_KIND


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sweep')
    ap.add_argument('--out', default='docs/guard-costs.json')
    args = ap.parse_args()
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
    print('record-guard-costs: %d guard(s) in %s, %d measured here' % (len(out['guards']), args.out, len(measured)))


if __name__ == '__main__':
    main()
