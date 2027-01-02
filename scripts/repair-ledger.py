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
import os
import re
import subprocess
import sys

LEDGER = 'rounds/NUMBERS.md'
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
# Round 12960 (w4): the parser is land.py's, not a second opinion about the same text. This file used to carry its own
# regex that required the word "Round", while land.py - which writes the rows - treats the word as optional. Five rows on
# main looked like rounds that never landed because of it. Two regexes that agree today agree until one is edited, and the
# one that gets edited is the writer, so the auditor would go wrong silently. Import the reader the writer uses.
def _round_parts():
    import importlib.util
    here = os.path.dirname(os.path.abspath(__file__))
    spec = importlib.util.spec_from_file_location('land_for_repair', os.path.join(here, 'land.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.round_parts


ROUND_PARTS = _round_parts()

# Round 12960 (w4): the writer's parser searches, which is right for a subject the landing wrote itself and wrong for
# every commit subject on main. A commit that quotes an error message - "9017: 1 toast(s) not guarded by plOk7430d" - is
# not a round, and reading it as one invents a round that never landed. So the auditor keeps its own rule for whether a
# subject is a round subject at all, and only then uses the writer's parser to read the parts.
ROUND_SUBJECT = re.compile(r'^(?:Merge pull request:\s*)?(?:Round\s+)?\d{3,6}(?=[\s:(])')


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
        if not ROUND_SUBJECT.match(subject or ''):
            continue
        got = ROUND_PARTS(subject)
        if not got or got[0] in seen:
            continue
        number, lane_in, title_in = got
        lane = (lane_in or '?').strip()
        title = (title_in or '').strip().replace('|', '/')
        day = datetime.datetime.fromtimestamp(int(ts), IST).strftime('%Y-%m-%d')
        text = ('Round %s (%s): %s' % (number, lane, title)) if lane_in else ('Round %s: %s' % (number, title))
        seen[number] = (lane, text, day)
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
