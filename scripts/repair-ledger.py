#!/usr/bin/env python3
"""Write a row for every round that landed and has none.

Round TBD (worker 4), from main and w13. The loss is not a deletion inside a round commit: a round commit whose ledger copy
lacks rows another lane had already added shows +0/-0 against its own parent, and the rows disappear in the merge. So the
record that cannot go stale is the merge subjects on main, and this reads those.

    python3 scripts/repair-ledger.py            # print the rows it would add
    python3 scripts/repair-ledger.py --write    # add them

Number, lane and title come from the subject; the date is the day the commit landed, in IST, the clock the ledger and the
count both use. A row that exists is never rewritten and a number is never renumbered.
"""
import datetime
import re
import subprocess
import sys

LEDGER = 'rounds/NUMBERS.md'
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
SUBJECT = re.compile(r'Round (\d{4,6})(?:\s*\(([^)]+)\))?:\s*(.*)')


def landed_rounds(limit=3000):
    """{number: (lane, title, ist_date)} for every round subject on main."""
    out = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %s', '-n', str(limit)],
                         capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit('repair-ledger: cannot read origin/main: ' + out.stderr.strip()[:200])
    seen = {}
    for line in out.stdout.splitlines():
        parts = line.split(' ', 1)
        if len(parts) < 2:
            continue
        ts, subject = parts
        m = SUBJECT.search(subject)
        if not m or m.group(1) in seen:
            continue
        lane = (m.group(2) or '?').strip()
        title = m.group(3).strip().replace('|', '/')
        day = datetime.datetime.fromtimestamp(int(ts), IST).strftime('%Y-%m-%d')
        seen[m.group(1)] = (lane, 'Round %s (%s): %s' % (m.group(1), lane, title), day)
    return seen


def regime_start(text):
    """The first day the ledger covers: its own earliest dated row. Rounds before it landed before the file existed."""
    days = sorted(m.group(1) for m in (re.search(r'\|\s*(\d{4}-\d{2}-\d{2})\s*\|', l) for l in text.splitlines()) if m)
    return days[0] if days else None


def rows_in(text):
    return {l.split('|')[1].strip() for l in text.splitlines()
            if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit()}


def main(argv):
    write = '--write' in argv
    try:
        body = open(LEDGER, encoding='utf-8').read()
    except OSError:
        body = ''
    have = rows_in(body)
    started = regime_start(body)
    landed = {n: v for n, v in landed_rounds().items() if started and v[2] >= started}
    if not landed:
        raise SystemExit('repair-ledger: no round landed on or after the ledger first day (%s)' % started)
    missing = [n for n in sorted(landed, key=int) if n not in have]
    if not missing:
        print('repair-ledger: every round that landed on or after %s has a row (%d checked)' % (started, len(landed)))
        return 0
    lines = ['| %s | %s | %s | %s |' % (n, landed[n][0], landed[n][2], landed[n][1]) for n in missing]
    print('repair-ledger: %d round(s) landed on or after %s have no row: %s%s'
          % (len(missing), started, ', '.join(missing[:12]), ' ...' if len(missing) > 12 else ''))
    if not write:
        print('\n'.join(lines[:6]))
        print('... %d more; run with --write to add them' % max(0, len(lines) - 6))
        return 0
    if body and not body.endswith('\n'):
        body += '\n'
    with open(LEDGER, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(body + '\n'.join(lines) + '\n')
    print('repair-ledger: wrote %d row(s)' % len(lines))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
