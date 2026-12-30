#!/usr/bin/env python3
# 14159 (w11): one site is one site in the downloader's site count.
# The count line reads the length of the list the server sends and has one sentence for every number, so a list of one asked
# "1 sites. Type to narrow the list." This round gives that case its own sentence, with its hi/gu rows in the same change.
# Prep rule (main): assert each target before changing it, and refuse if it is missing.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "Ly8gUk9VTkRNQVJLICh3MTEpOiBhIGxpc3Qgb2Ygb25lIHNpdGUgc2F5cyAiMSBzaXRlIiwgbm90ICIxIHNpdGVzIi4KLy8KLy8gVGhlIGRvd25sb2FkZXIncyBzaXRlIGNvdW50IGlzIHRoZSBsZW5ndGggb2YgdGhlIGxpc3QgdGhlIHNlcnZlciBzZW5kcywgYW5kIHRoZSBsaW5lIGhhZCBvbmUgc2VudGVuY2UgZm9yIGV2ZXJ5IG51bWJlcjoKLy8gIjEgc2l0ZXMuIFR5cGUgdG8gbmFycm93IHRoZSBsaXN0LiIgVGhlIGFwcCBhbHJlYWR5IGtlZXBzIGEgc2VwYXJhdGUgc2VudGVuY2UgZm9yIHRoZSBvbmUgY2FzZSBlbHNld2hlcmUgKCJUaGlzIGxpbmsgaG9sZHMKLy8gb25lIGl0ZW0uIiksIHNvIHRoZSBjb3VudCBkb2VzIHRoZSBzYW1lIGhlcmUsIHdpdGggaXRzIEhpbmRpIGFuZCBHdWphcmF0aSByb3dzIGluIHRoZSBzYW1lIGNoYW5nZS4KLy8KLy8gTXV0YXRpb24gY2hlY2s6IHB1dCB0aGUgY291bnRlZCBzZW50ZW5jZSBiYWNrIG9uIHRoZSBvbmUgY2FzZSBhbmQgdGhlIGZpcnN0IGFzc2VydGlvbiBnb2VzIHJlZC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHZtID0gcmVxdWlyZSgnbm9kZTp2bScpOwpjb25zdCBodG1sID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKSgpOwoKY29uc3QgbGluZSA9ICdzaXRlc0NvdW50LnRleHRDb250ZW50ID0gKG4gPT09IDEgPyBUKCIxIHNpdGUuIFR5cGUgdG8gbmFycm93IHRoZSBsaXN0LiIpIDogVCgie259IHNpdGVzLiBUeXBlIHRvIG5hcnJvdyB0aGUgbGlzdC4iKS5yZXBsYWNlKCJ7bn0iLCBTdHJpbmcobikpKTsnOwphc3NlcnQub2soaHRtbC5pbmRleE9mKGxpbmUpID49IDAsICd0aGUgc2l0ZSBjb3VudCBwaWNrcyBpdHMgc2VudGVuY2UgZnJvbSB0aGUgY291bnQnKTsKCmZ1bmN0aW9uIHNob3duKG4pIHsKICBjb25zdCBib3ggPSB7fTsKICB2bS5ydW5JbkNvbnRleHQobGluZSwgdm0uY3JlYXRlQ29udGV4dCh7IHNpdGVzQ291bnQ6IGJveCwgVDogKHgpID0+IHgsIG46IG4gfSkpOwogIHJldHVybiBib3gudGV4dENvbnRlbnQ7Cn0KCmFzc2VydC5lcXVhbChzaG93bigxKSwgJzEgc2l0ZS4gVHlwZSB0byBuYXJyb3cgdGhlIGxpc3QuJywgJ2EgbGlzdCBvZiBvbmUgcmVhZHMgYXMgb25lIHNpdGUnKTsKYXNzZXJ0LmVxdWFsKHNob3duKDIpLCAnMiBzaXRlcy4gVHlwZSB0byBuYXJyb3cgdGhlIGxpc3QuJywgJ2EgbGlzdCBvZiB0d28ga2VlcHMgdGhlIGNvdW50ZWQgc2VudGVuY2UnKTsKYXNzZXJ0LmVxdWFsKHNob3duKDQwKSwgJzQwIHNpdGVzLiBUeXBlIHRvIG5hcnJvdyB0aGUgbGlzdC4nLCAnYW5kIHNvIGRvZXMgdGhlIHJlYWwgbGlzdCcpOwoKY29uc3Qgc2luZ3VsYXIgPSAnICAgIjEgc2l0ZS4gVHlwZSB0byBuYXJyb3cgdGhlIGxpc3QuIjogWyIxIOCkuOCkvuCkh+Ckny4g4KS44KWC4KSa4KWAIOCkm+Cli+Ckn+ClgCDgpJXgpLDgpKjgpYcg4KSV4KWHIOCksuCkv+CkjyDgpJ/gpL7gpIfgpKog4KSV4KSw4KWH4KSCLiIsICIxIOCquOCqvuCqh+Cqny4g4Kqv4Kq+4Kqm4KuAIOCqqOCqvuCqqOCrgCDgqpXgqrDgqrXgqr4g4Kqf4Kq+4KqH4KqqIOCqleCqsOCriy4iXSwnOwphc3NlcnQub2soaHRtbC5pbmRleE9mKHNpbmd1bGFyKSA+PSAwLCAndGhlIHNpbmd1bGFyIGhhcyBpdHMgb3duIEhpbmRpIGFuZCBHdWphcmF0aSByb3dzJyk7CmFzc2VydC5vayhodG1sLmluZGV4T2YoJyAgICJ7bn0gc2l0ZXMuIFR5cGUgdG8gbmFycm93IHRoZSBsaXN0LiI6IFsnKSA+PSAwLCAnYW5kIHRoZSBjb3VudGVkIHJvdyBpcyBzdGlsbCB0aGVyZSBmb3IgZXZlcnkgb3RoZXIgbnVtYmVyJyk7Cgpjb25zb2xlLmxvZygnUEFTUyB0aGUgc2l0ZSBjb3VudCBzYXlzICIxIHNpdGUiIGZvciBvbmUgYW5kIGtlZXBzIHRoZSBjb3VudGVkIHNlbnRlbmNlIGZvciB0aGUgcmVzdCcpOwo="
GUARD = 'tests/round14159-one-site.test.cjs'
ANCHOR = '"{n} sites. Type to narrow the list.": ['
NEWROW_KEY = '1 site. Type to narrow the list.'
NEWROW_HI = '\u090f\u0915 \u0938\u093e\u0907\u091f'  # placeholder, replaced below
NEWROW_HI = '1 \u0938\u093e\u0907\u091f. \u0938\u0942\u091a\u0940 \u091b\u094b\u091f\u0940 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u091f\u093e\u0907\u092a \u0915\u0930\u0947\u0902.'
NEWROW_GU = '1 \u0ab8\u0abe\u0a87\u0a9f. \u0aaf\u0abe\u0aa6\u0ac0 \u0aa8\u0abe\u0aa8\u0ac0 \u0a95\u0ab0\u0ab5\u0abe \u0a9f\u0abe\u0a87\u0aaa \u0a95\u0ab0\u0acb.'
OLD_LINE = '    if (!q.trim()) sitesCount.textContent = T("{n} sites. Type to narrow the list.").replace("{n}", String(n));'
NEW_LINE = ('    if (!q.trim()) sitesCount.textContent = (n === 1 ? T("1 site. Type to narrow the list.") '
            ': T("{n} sites. Type to narrow the list.").replace("{n}", String(n)));')


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if NEWROW_KEY not in guard:
        print('apply: the guard payload does not carry the sentence this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    # main: the placeholder number the one-entry round shipped in its own guard goes in with this round, not a slot of its own
    fix = 'tests/round14143-one-entry.test.cjs'
    if os.path.exists(fix):
        t = open(fix, encoding='utf8').read()
        if 'ROUNDMARK' in t:
            open(fix, 'w', encoding='utf8').write(t.replace('ROUNDMARK', '14143'))
            print('apply: rewrote the placeholder in ' + fix)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    rowb = callb = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        if b.count(ANCHOR) == 1:
            rowb = name
        if b.count(OLD_LINE) == 1:
            callb = name
    print('apply: the count row is in ' + str(rowb) + ', the count line is in ' + str(callb))
    if not rowb or not callb:
        print('apply: REFUSED - the row and the count line are not each in exactly one bundle')
        return 3

    b = open(rowb, encoding='utf8').read()
    i = b.index(ANCHOR)
    j = b.index(']', i)
    row = ',\n   "' + NEWROW_KEY + '": ["' + NEWROW_HI + '", "' + NEWROW_GU + '"]'
    open(rowb, 'w', encoding='utf8').write(b[:j + 1] + row + b[j + 1:])

    c = open(callb, encoding='utf8').read()
    open(callb, 'w', encoding='utf8').write(c.replace(OLD_LINE, NEW_LINE))

    for path in sorted({rowb, callb}):
        data = open(path, 'rb').read()
        num = path.split('.')[0].split('-')[1]
        newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
        if newname == path:
            continue
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
        return 6
    r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
        return 7
    print('apply: a list of one site now says "1 site. Type to narrow the list."')
    return 0


if __name__ == '__main__':
    sys.exit(main())
