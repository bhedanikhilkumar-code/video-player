#!/usr/bin/env python3
"""Write docs/lane-notes/message-hosts.md from the code, and keep its row in docs/lane-notes.md in step.

A guard that asks a person's question has to ask it of the element the app answers in. This writes the list of those
elements: everything in index.html that announces itself, and everything the bundle writes a sentence into.
"""
import glob
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, 'docs/lane-notes/message-hosts.md')
INDEX = os.path.join(ROOT, 'docs/lane-notes.md')
ROW = '| [message-hosts.md](lane-notes/message-hosts.md) | %d | Every element the app writes a sentence into: the announcing elements in index.html and the hosts the bundle writes, so a guard can ask the right one. |'


def announcing():
    html = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8', errors='surrogateescape').read()
    out = []
    for m in re.finditer(r'<([a-zA-Z0-9]+)\b([^>]*)>', html):
        a = m.group(2)
        if 'aria-live' in a or 'role="status"' in a or 'role="alert"' in a:
            idm = re.search(r'id="([^"]+)"', a)
            livem = re.search(r'aria-live="([^"]+)"', a)
            rolem = re.search(r'role="([^"]+)"', a)
            out.append((idm.group(1) if idm else '(no id)', livem.group(1) if livem else '-', rolem.group(1) if rolem else '-'))
    return out


def written():
    body = ''
    for p in glob.glob(os.path.join(ROOT, 'app-1.*.js')):
        body += io.open(p, encoding='utf-8', errors='surrogateescape').read()
    ids = set(re.findall(r'\$\("([A-Za-z0-9_-]+)"\)\.(?:textContent|innerText|innerHTML)\s*=', body))
    ids |= set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)\.(?:textContent|innerText|innerHTML)\s*=", body))
    return ids


def render():
    ann = announcing()
    js = written()
    annids = set(a[0] for a in ann)
    L = ['# Message hosts: every element the app writes a sentence into', '',
         "A guard that asks a person's question has to ask it of the element the app answers in. Reading",
         '`document.body.innerText` carries every inline script with it, so a guard written that way can pass on a',
         'sentence that only lives in code, and it cannot tell one host from another.', '',
         'This list is generated from the code, not written by hand: every element in `index.html` that announces',
         'itself (`aria-live`, `role="status"`, `role="alert"`) and every element the bundle writes with',
         '`$("id").textContent =`, `.innerText =` or `.innerHTML =`. Regenerate with:', '', '```',
         'python3 scripts/message-hosts.py            # rewrites this file and its row in docs/lane-notes.md',
         'python3 scripts/message-host-scan.py tests  # which guards still read the whole page, and for which host',
         '```', '', '## Announcing elements (%d)' % len(ann), '', '| id | aria-live | role |', '| --- | --- | --- |']
    for i, l, r in sorted(ann):
        L.append('| `%s` | %s | %s |' % (i, l, r))
    L += ['', '## Written by the bundle (%d, %d of them also announce)' % (len(js), len(js & annids)), '']
    cols = sorted(js)
    for k in range(0, len(cols), 4):
        L.append('- ' + ' '.join('`%s`' % c for c in cols[k:k + 4]))
    L += ['', '## The hosts the guards were reading through the whole page', '',
          'Each of these is where the sentence a guard looks for actually lives; a guard that reads the page',
          'instead can pass without it.', '', '| host | what it says |', '| --- | --- |',
          "| `#vpToast` | the app's toast: notices, refusals, one-line answers |",
          '| `#queueModeMsg` | what auto-next is doing, including "Auto-next stopped. Tap Next when you are ready." |',
          '| `#libSearchMsg` | the library search result line |',
          "| `#deadChkMsg328` / `#deadChkList328` | the saved-video check's summary and its detail |",
          '| `#linkHeading` | the translated heading that shows which language the app is in |',
          '| `#plStatus` / `#plMsg` | playlist status and its own message line |',
          "| `#lpFileErr` / `#lpSubMsg` | the local file's error line and its subtitle |",
          "| `#offlineBanner` / `#offlineCheckMsg` | offline state and the offline check's answer |",
          '| `#libError` | a library store that could not be read |', '']
    return '\n'.join(L)


def main():
    body = render()
    io.open(DOC, 'w', encoding='utf-8').write(body)
    lines = len([l for l in body.split('\n') if l.startswith('## ')])
    idx = io.open(INDEX, encoding='utf-8').read().split('\n')
    row = ROW % lines
    hit = [k for k, l in enumerate(idx) if 'lane-notes/message-hosts.md' in l]
    if hit:
        idx[hit[0]] = row
    else:
        last = max(k for k, l in enumerate(idx) if l.startswith('| [') and 'lane-notes/' in l)
        idx.insert(last + 1, row)
    io.open(INDEX, 'w', encoding='utf-8').write('\n'.join(idx))
    print('docs/lane-notes/message-hosts.md: %d section(s), row %s in docs/lane-notes.md' % (lines, 'updated' if hit else 'added'))


if __name__ == '__main__':
    main()
