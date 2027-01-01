#!/usr/bin/env python3
"""Round 17603 (w29, kit): the translation-gap page counts what the tree measures."""
import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17603'
DOC = 'docs/lane-notes/translation-gaps.md'
PREP = 'scripts/prep-module-' + N + '.py'
MEASURE = r"""
const root = process.cwd();
const table = new Set(require(root + '/tests/translation-rows.cjs')(root));
const bundle = require(root + '/tests/page-source.cjs')(root);
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const used = new Set();
for (const m of bundle.matchAll(/\bT\(\s*"((?:[^"\\]|\\.){2,200})"/g)) used.add(unq(m[1]));
const missing = [...used].filter((s) => !table.has(s) && s.trim() && s.trim() !== '...').sort();
console.log(JSON.stringify({ rows: table.size, used: used.size, missing: missing }));
"""


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
doc = read(DOC)
if '| sentences in the table |' not in doc:
    sys.exit('prep: the gap page does not carry the count table - not the page this round repairs')

measured = json.loads(run(['node', '-e', MEASURE]).strip().splitlines()[-1])
rows, used = measured['rows'], measured['used']
missing_list = measured['missing']
missing = len(missing_list)


def one(pattern, repl, text, what):
    new, n = re.subn(pattern, repl, text, count=1)
    if n != 1:
        sys.exit('prep: the %s line is not on the page' % what)
    return new


doc = one(r'\| sentences in the table \| \d+ \|', '| sentences in the table | %d |' % rows, doc, 'table count')
doc = one(r'\| distinct sentences the app passes to T\(\) \| \d+ \|', '| distinct sentences the app passes to T() | %d |' % used, doc, 'distinct count')
doc = one(r'\| passed to T\(\) with no table row \(shown in English\) \| \d+ \|', '| passed to T() with no table row (shown in English) | %d |' % missing, doc, 'missing count')
doc = one(r'## The sentences shown in English \(\d+\)', '## The sentences shown in English (%d)' % missing, doc, 'section heading')
doc = one(r'<!-- recounted by [^:]*:[^>]*-->',
          '<!-- recounted by w29 (round ' + N + '): the table counted %d rows and the page measured %d distinct T() sentences - '
          'the counts drifted as rows were added without this page. -->' % (rows, used), doc, 'recount comment')

section = '## The sentences shown in English (%d)' % missing
head, sep, tail = doc.partition(section)
if missing:
    lines = ['- `' + s.replace('`', "'") + '`' for s in missing_list]
    tail = '\n' + '\n'.join(lines) + '\n' + tail
    doc = head + sep + tail
write(DOC, doc)

try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = [DOC, PREP]
module = '/tmp/patch-module-' + N + '.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)
print('counts rows=%d used=%d missing=%d' % (rows, used, missing))
