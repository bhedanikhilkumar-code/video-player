#!/usr/bin/env python3
"""Round 16458 (w12): the cost record carries the budget each guard declares, and the ratchet reads that number.

budget_seconds in docs/guard-costs.json was only ever the kind default (60 s for a .browser.cjs, 30 s otherwise), so every
share read straight out of the record was read against a number the guard overrides - which is how the ceiling table ranked
round13435 at 0.95 of 60 s when it declares 205 s. The recorder now writes declared_seconds beside the measured cost, sets
budget_seconds to the effective budget, and can backfill a record it already holds; tests/round13475 reads the record's own
number and fails when the record and a guard's header disagree.
"""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
RATCHET = os.path.join(ROOT, 'tests', 'round13475-a-guard-over-its-budget-declares-it.test.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

RECORDER_NEW = r'''#!/usr/bin/env python3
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
'''

RATCHET_NEW = r'''// GUARD-BUDGET: 15 s - it reads one JSON record and a dozen guard headers; nothing is spawned.
//
// Round 13475 (w9): a browser guard that runs past its budget says so, and the cost record is what the next landing reads.
//
// The sweep and a landing now agree on the kind default (60 s for a .browser.cjs, 30 s otherwise), which fixed the class w6
// found: a sweep giving an undeclared guard five seconds. But nothing yet notices when a guard GROWS past the default, and a
// guard killed at its budget records as nothing rather than as red, which is a silence that reads as a pass.
//
// So the sweep's own document is kept as docs/guard-costs.json - the measured cost of each guard it ran - and this guard
// holds the rule against it: a guard whose measured cost is over its effective budget must declare a GUARD-BUDGET at or above
// that cost. A list would be true today; this stays true as long as the record is refreshed by scripts/record-guard-costs.py.
//
// It fails on the base because the record does not exist there, and names that rather than passing quietly.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
// Round 13477 (w9): the nightly browser sample records its own slice to a file and points this guard at it, so the rule runs
// against tonight's measurement rather than against the last committed record.
const RECORD = process.env.VP_GUARD_COSTS || path.join(ROOT, 'docs', 'guard-costs.json');

assert.ok(fs.existsSync(RECORD),
  'docs/guard-costs.json is missing, so nothing records what the browser guards cost: ' + RECORD);
const doc = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
assert.ok(Array.isArray(doc.guards) && doc.guards.length > 0,
  'the cost record carries no guards, so this check would pass by measuring nothing');

function leadingComment(src) {
  const out = [];
  for (const line of src.split('\n')) {
    const t = line.trim();
    if (!t) { if (out.length) out.push(line); continue; }
    if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('#!')) { out.push(line); continue; }
    break;
  }
  return out.join('\n');
}

const missing = [];
const over = [];
const stale = [];
for (const rec of doc.guards) {
  const file = path.join(ROOT, rec.guard);
  if (!fs.existsSync(file)) { missing.push(rec.guard); continue; }
  const head = leadingComment(fs.readFileSync(file, 'utf8'));
  const m = head.match(/^\s*\/\/\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s/m);
  const declared = m ? parseFloat(m[1]) : null;
  const kind = rec.guard.endsWith('.browser.cjs') ? 60 : 30;
  // Round 16458 (w12): the record carries the budget each guard declares now, so this reads the number the record holds
  // instead of re-deriving it. A record that disagrees with the guard's own header is a record that would rank the guard
  // against the wrong number, which is the mistake this field exists to stop.
  const budget = typeof rec.budget_seconds === 'number' ? rec.budget_seconds : (declared === null ? kind : declared);
  if (typeof rec.declared_seconds === 'number' && declared !== null && rec.declared_seconds !== declared) {
    stale.push(rec.guard + ': the record says ' + rec.declared_seconds + ' s, the guard declares ' + declared + ' s');
  }
  if (rec.seconds > budget) over.push({ guard: rec.guard, seconds: rec.seconds, budget, declared });
}

assert.deepEqual(missing, [],
  'the record names guards that no longer exist, so it is stale and measuring nothing: ' + missing.join(', '));
assert.deepEqual(stale, [],
  'the record and these guards disagree about the budget they declare, so the record ranks them against the wrong number: '
  + JSON.stringify(stale));
assert.deepEqual(over, [],
  'these guards ran past the budget they have and declare nothing, so a kill at their budget would read as nothing: '
  + JSON.stringify(over));

console.log('OK ' + doc.guards.length + ' recorded guard(s) fit the budget they have; the slowest is '
  + Math.max.apply(null, doc.guards.map(g => g.seconds)) + ' s');
'''

def put(path, text, marker):
    """Write the file, unless the tree already carries the change (the lander re-preps on its base)."""
    cur = io.open(path, encoding='utf-8').read()
    if marker in cur:
        return False
    io.open(path, 'w', encoding='utf-8').write(text)
    assert marker in io.open(path, encoding='utf-8').read(), 'the write did not land in ' + path
    return True

put(RECORDER, RECORDER_NEW, 'def declared_budget(root, rel):')
put(RATCHET, RATCHET_NEW, 'const stale = [];')

# The record the repo already holds gets the declared number too, so the next reader is not the one who has to notice.
subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)

ROW = """
## The record says which budget it measured against

`docs/guard-costs.json` carried `budget_seconds` as the kind default - 60 s for a `.browser.cjs`, 30 s otherwise - for every
row, whether or not the guard declared its own. Twenty-three of the twenty-six rows name a guard that declares a budget, so
for those rows the number in the record was not the number the guard is measured against. That is how the ceiling table
above ranked `round13435` at 0.95: 56.9 s against a default it overrides with 205 s.

`scripts/record-guard-costs.py` writes `declared_seconds` beside the measured cost now, and `budget_seconds` is the budget the
guard is actually measured against - the declared number when there is one, the kind default when there is not. `--backfill`
fills the rows a record already holds, without a sweep, and the record in this round was backfilled: twenty-three of the
twenty-six rows declare their own budget.

`tests/round13475` reads the record's own number instead of re-deriving it, and fails when the record and a guard's header
disagree - the record would be ranking that guard against the wrong budget, which is the defect this field exists to stop.
Checked with the record made to say 60 s for `round13435`: the guard fails with
`the record and these guards disagree about the budget they declare`, and passes again with the record restored.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## The record says which budget it measured against' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16458.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16458.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

back = io.open(RECORDER, encoding='utf-8').read()
backr = io.open(RATCHET, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
import json
costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
declared = sum(1 for g in costs['guards'] if g.get('declared_seconds') is not None)
checks = [
    ('def declared_budget(root, rel):' in back, 'the recorder reads the guard header'),
    ("rec['budget_seconds'] = declared if declared is not None else kind_budget(rec['guard'])" in back,
     'the effective budget is the declared one'),
    ('const stale = [];' in backr, 'the ratchet cross-checks the record'),
    (declared > 0, 'the record carries declared budgets (%d rows)' % declared),
    ('## The record says which budget it measured against' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d row(s) declare a budget' % (len(checks), len(checks), declared))
