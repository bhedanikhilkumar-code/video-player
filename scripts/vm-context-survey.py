#!/usr/bin/env python3
"""Every guard that lifts app source into a vm sandbox must answer the names that source calls.

A guard of that shape copies a function out of index.html (or a bundle) and runs it in `vm.createContext({...})` with a
hand-written list of the app's globals. When a later round makes that function call a name the list does not have, the guard
throws ReferenceError and reports the app broken - round 11009 was exactly that, red on main for a global (customName480) that
the page defines and the sandbox did not.

This reads index.html plus every bundle it names, finds each guard's lifted function, and reports the names the body calls that
the guard's context does not provide and the app does define. `--check` exits 1 when there is any, so a guard can run it.

A guard that builds its anchor by concatenation (`indexOf('  function ' + n + '(')`) lifts names this cannot see statically. Those
files are listed as dynamic and skipped rather than guessed at - the survey only claims what it can prove.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILTINS = set('''function return if for while switch catch typeof new delete void instanceof in of do else try finally throw case
break continue var let const class extends super this null true false undefined NaN Infinity Object Object Array String Number
Boolean Math JSON Date RegExp Error Map Set Promise Symbol BigInt parseInt parseFloat isNaN isFinite encodeURIComponent
decodeURIComponent setTimeout clearTimeout setInterval clearInterval console require module exports process document window
localStorage navigator location alert'''.split())


def close_of(s, i):
    o = s.find('{', i)
    if o < 0:
        return -1
    depth = 0
    quote = None
    j = o
    while j < len(s):
        c = s[j]
        if quote:
            if c == '\\':
                j += 2
                continue
            if c == quote:
                quote = None
            j += 1
            continue
        if c == '/' and s[j:j + 2] == '//':
            nl = s.find('\n', j)
            j = len(s) if nl < 0 else nl
            continue
        if c in '"\'`':
            quote = c
            j += 1
            continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1
    return -1


def app_source():
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read()
    bundles = re.findall(r'src="(app-\d+\.[0-9a-f]+\.js)"', src)
    parts = [src]
    for b in bundles:
        p = os.path.join(ROOT, b)
        if os.path.exists(p):
            parts.append(open(p, encoding='utf8').read())
    return src, "\n".join(parts)


def survey():
    _, app = app_source()
    files, dynamic = {}, []
    for name in sorted(os.listdir(os.path.join(ROOT, 'tests'))):
        if not name.endswith('.cjs'):
            continue
        path = os.path.join(ROOT, 'tests', name)
        t = open(path, encoding='utf8').read()
        if 'vm.createContext' not in t:
            continue
        if re.search(r"indexOf\(\s*['\"][^'\"]*function[^'\"]*['\"]\s*\+", t):
            dynamic.append('tests/' + name)
            continue
        keys = set(re.findall(r'([A-Za-z_$][\w$]*)\s*:', t))
        keys |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{', t))
        anchors = re.findall(r"indexOf\(\s*['\"]([^'\"]{4,200})['\"]\s*\)", t)
        for a in anchors:
            m = re.search(r'function\s+([A-Za-z_$][\w$]*)\s*\(', a)
            if m:
                keys.add(m.group(1))
        missing = {}
        for a in anchors:
            if not re.search(r'(function\s+[A-Za-z_$][\w$]*\s*\(|[A-Za-z_$][\w$]*\s*=\s*function)', a):
                continue
            i = app.find(a)
            if i < 0:
                continue
            body = app[i:close_of(app, i)]
            if len(body) < 10:
                continue
            called = set(re.findall(r'(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(', body))
            declared = set(re.findall(r'\b(?:var|let|const|function)\s+([A-Za-z_$][\w$]*)', body))
            params = set()
            for p in re.findall(r'function\s*[A-Za-z_$\w]*\s*\(([^)]*)\)', body):
                for x in p.split(','):
                    x = x.strip().split('=')[0].strip()
                    if re.fullmatch(r'[A-Za-z_$][\w$]*', x or ''):
                        params.add(x)
            cand = called - keys - BUILTINS - declared - params
            real = sorted({c for c in cand if re.search(r'(function\s+%s\s*\(|window\.%s\s*=)' % (c, c), app)})
            if real:
                missing[a[:60]] = real
        if missing:
            files['tests/' + name] = missing
    return files, dynamic


def main():
    files, dynamic = survey()
    if '--json' in sys.argv:
        print(json.dumps({'missing': files, 'dynamic': dynamic}, indent=1))
        return 0
    if '--check' in sys.argv:
        for f, m in sorted(files.items()):
            names = sorted({n for v in m.values() for n in v})
            print('UNANSWERED %s: %s' % (f, ', '.join(names)))
        for f in dynamic:
            print('SKIPPED (lifts by concatenation) %s' % f)
        if files:
            print('FAIL %d guard(s) call a name their sandbox does not provide' % len(files))
            return 1
        print('ok: every vm guard answers the names its lifted source calls')
        return 0
    for f, m in sorted(files.items()):
        names = sorted({n for v in m.values() for n in v})
        print('%-70s %s' % (f, ', '.join(names)))
    print('%d file(s), %d dynamic, %d name(s)' % (len(files), len(dynamic), sum(len({n for v in m.values() for n in v}) for m in files.values())))
    return 1 if files else 0


if __name__ == '__main__':
    sys.exit(main())
