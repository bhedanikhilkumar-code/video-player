#!/usr/bin/env python3
"""Find counts that say one as many: a number followed by a plural noun with no one-pick beside it.

Round 9570 (w2) found two real defects with this in one pass, and 9571 closed the last two. The shape it looks for is
`someCount + " " + T("videos found")` where the nearest 160 characters before the T() call hold no `=== 1`, so a
library with one video reads "1 videos found".

usage: python3 scripts/plural-sweep.py [index.html]

It prints one line per distinct string, with the line numbers it appears on, and the count of candidates at the end.
Every candidate still needs a person to ask two questions: can this count be one, and is the string a sentence rather
than a label ("Chapters", "Cues removed before the start:" and "Duration (seconds)" are labels). Two of the four found
in 9570 were reachable only through a state the fixture had to build - one already-queued link, one bookmarked video -
so reachability is the half that costs time, not the search.
"""
import os
import re
import sys

PLURAL_NOUNS = (
    'videos|lines|cues|marks|notes|chapters|words|steps|items|copies|times|days|seconds|minutes'
    '|files|links|rows|tracks|entries|picks|points|titles|photos|clips|songs|results|matches'
)

CALL = re.compile(r'T\((["\'])(.*?)\1\)')
WORDS = re.compile(r'^[A-Za-z][A-Za-z0-9 \-\'.,:%()!?]*$')
NOUN = re.compile(r'\b(' + PLURAL_NOUNS + r')\b', re.I)


PAGE_FILE = re.compile(r'^app-[0-9]+\.[0-9a-f]+\.js$')


def page_files():
    """Every file the page loads: the script moved into content-hashed app-*.js files in round 9353, and this sweep
    went on reading index.html alone - 3 candidates there against 49 in the script, so most of the code was unswept."""
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    names = sorted(n for n in os.listdir(here) if PAGE_FILE.match(n))
    if os.path.exists(os.path.join(here, 'index.html')):
        names.append('index.html')
    return [os.path.join(here, n) for n in names]


PLACEHOLDER = re.compile(r'\{(?:n|count)\}')


def sweep_placeholders(path):
    """Round 9800 (w2): the sweep above reads a count joined to a string with "+". Most of this app's counts are written
    the other way - T("Marked {n} videos as watched up to this row").replace("{n}", n) - and that shape was never swept,
    so 94 distinct rows carrying a plural noun and a count placeholder were outside it. The question this pass asks is the
    one round 9799 taught: how many ways can a plural row be written, and which of them does the pattern match.

    A placeholder row is a candidate unless the nearest 160 characters before it pick a singular branch (the app's own
    habit is `n === 1 ? T("1 video ...") : T("{n} videos ...")`). Like the pass above, every candidate still needs a
    person: some are labels, and some are only ever reached with a count above one."""
    src = open(path, encoding='utf-8').read()
    found = {}
    for m in CALL.finditer(src):
        value = m.group(2)
        if not PLACEHOLDER.search(value) or not NOUN.search(value):
            continue
        before = src[max(0, m.start() - 160):m.start()]
        if re.search(r'=== ?1', before):
            continue
        found.setdefault(value, []).append(src.count('\n', 0, m.start()) + 1)
    for value, lines in sorted(found.items()):
        print('%s %-58r lines %s  [placeholder]' % (os.path.basename(path), value, lines[:6]))
    return len(found)


def main(*paths):
    if not paths:
        paths = page_files()
    total = 0
    for path in paths:
        total += sweep(path)
    print('candidates:', total)
    placeholders = 0
    for path in paths:
        placeholders += sweep_placeholders(path)
    print('placeholder candidates (never swept before round 9800):', placeholders)


def sweep(path):
    src = open(path, encoding='utf-8').read()
    found = {}
    for m in CALL.finditer(src):
        value = m.group(2)
        if not WORDS.match(value) or not NOUN.search(value):
            continue
        before = src[max(0, m.start() - 160):m.start()]
        if not re.search(r'\+\s*$', before.strip()):
            continue
        if '===1' in before.replace(' ', '') or '=== 1' in before:
            continue
        found.setdefault(value, []).append(src.count('\n', 0, m.start()) + 1)
    for value, lines in sorted(found.items()):
        print('%s %-58r lines %s' % (os.path.basename(path), value, lines[:6]))
    return len(found)


if __name__ == '__main__':
    main(*sys.argv[1:])
