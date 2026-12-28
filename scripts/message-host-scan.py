#!/usr/bin/env python3
"""Which guards read the whole page, and which host the sentence they look for lives in.

    python3 scripts/message-host-scan.py [tests-dir]

For every guard that reads document.body.innerText or document.body.textContent, this prints the sentences the guard
compares against that read and, for each one, the message host the app writes it into. The mapping is a read of the
code, not a run: it finds the sentence in the bundle and looks back for the nearest element assignment. A sentence the
bundle does not carry is reported as such rather than guessed at.
"""
import glob
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = re.compile(r'(?:\$\("([A-Za-z0-9_-]+)"\)|getElementById\(\'([A-Za-z0-9_-]+)\'\)|getElementById\("([A-Za-z0-9_-]+)"\))')


def app_text():
    body = ''
    for p in glob.glob(os.path.join(ROOT, 'app-1.*.js')):
        body += io.open(p, encoding='utf-8', errors='surrogateescape').read()
    return body


def host_for(sentence, body):
    at = body.find(sentence)
    if at < 0:
        return None
    best = None
    for m in HOST.finditer(body, max(0, at - 4000), at + 400):
        best = m.group(1) or m.group(2) or m.group(3)
    return best


def sentences(src):
    out = []
    for m in re.finditer(r'/((?:[^/\\\n]|\\.){6,})/', src):
        out.append(m.group(1).replace('\\', ''))
    for m in re.finditer(r"'([^'\n]{8,})'", src):
        out.append(m.group(1))
    return [l for l in out if len(l.split()) >= 3]


def main():
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tests')
    body = app_text()
    files = []
    for p in sorted(glob.glob(os.path.join(d, '*.cjs'))):
        src = io.open(p, encoding='utf-8', errors='surrogateescape').read()
        code = '\n'.join(l for l in src.split('\n') if not l.lstrip().startswith('//'))
        if 'document.body.innerText' in code or 'document.body.textContent' in code:
            files.append((os.path.basename(p), src))
    print('guards that read the whole page: %d' % len(files))
    for name, src in files:
        print('')
        print(name)
        seen = set()
        for s in sentences(src):
            if s in seen:
                continue
            seen.add(s)
            host = host_for(s, body)
            print(('  %-58s -> #%s' % (s[:58], host)) if host else ('  %-58s -> (not in the app bundle)' % s[:58]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
