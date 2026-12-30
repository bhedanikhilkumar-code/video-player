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


def claim(src):
    """Is the whole-page read asked a presence question, an absence question, or both?

    A presence claim ("the app says X") belongs to a host, and a whole-page read is the wrong instrument for it.
    An absence claim ("X is nowhere on the page") cannot be asked of a host at all, so the whole page is right.
    When a file does both with its whole-page read, it says so rather than picking one.
    """
    verdicts = set()
    for m in re.finditer(r'document\.body\.(?:innerText|textContent)', src):
        line_start = src.rfind('\n', 0, m.start()) + 1
        nl = src.find('\n', m.end())
        line = src[line_start:nl if nl > 0 else len(src)]
        before = line[:m.start() - line_start]
        tokens = re.findall(r'([A-Za-z_$][A-Za-z0-9_$]*)\s*[:=]', before)
        token = tokens[-1] if tokens else None
        if '!' in before.strip()[:3]:
            verdicts.add('absence')
            continue
        if not token:
            verdicts.add('unsure')
            continue
        names = {token}
        for _ in range(2):
            for l in src.split('\n'):
                if any(re.search(r'\b' + re.escape(n) + r'\b', l) for n in names):
                    names |= set(re.findall(r'([A-Za-z_$][A-Za-z0-9_$]*)\s*=', l))
        pat = '|'.join(re.escape(n) for n in sorted(names, key=len, reverse=True))
        used = [l for l in src.split('\n') if 'assert' in l and re.search(r'(?:' + pat + r')\b', l)]
        token_re = '(?:' + pat + ')'
        for l in used:
            if re.search(r'assert\.ok\(\s*!\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)*' + token_re + r'\b', l) or re.search(r'assert\.equal\(\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)*' + token_re + r'\s*,\s*false', l) or re.search(token_re + r'\s*===?\s*false', l):
                verdicts.add('absence')
            elif re.search(r'assert\.ok\(\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)*' + token_re + r'\b', l) or re.search(r'assert\.equal\(\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)*' + token_re + r'\s*,\s*true', l):
                verdicts.add('presence')
        if not used:
            verdicts.add('unsure')
    if len(verdicts) == 1:
        return verdicts.pop()
    return 'unsure'


def main():
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tests')
    body = app_text()
    files = []
    for p in sorted(glob.glob(os.path.join(d, '*.cjs'))):
        src = io.open(p, encoding='utf-8', errors='surrogateescape').read()
        code = '\n'.join(l for l in src.split('\n') if not l.lstrip().startswith('//'))
        # a read inside a quoted string is a fixture the guard writes for another test, not a read it makes
        real = []
        for l in code.split('\n'):
            m = re.search(r'document\.body\.(?:innerText|textContent)', l)
            if not m:
                continue
            before = l[:m.start()]
            if before.count("'") % 2 or before.count('"') % 2:
                continue  # inside a quoted string: a fixture the guard writes, not a read it makes
            real.append(l)
        if real:
            files.append((os.path.basename(p), src))
    print('guards that read the whole page: %d' % len(files))
    for name, src in files:
        print('')
        print('%s  [%s claim]' % (name, claim(src)))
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
