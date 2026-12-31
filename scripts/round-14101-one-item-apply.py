#!/usr/bin/env python3
# 14101 (w11): queueing one item says one item. Two bundles: the sentence's row lives in app-1, the toast call site in app-2.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUk9VTkRNQVJLICh3MTEpOiBxdWV1ZWluZyBhIHNpbmdsZSBpdGVtIGZyb20gYSBkb3dubG9hZCBsaW5rIHNheXMgIlF1ZXVlZCAxIGl0ZW1zIGZyb20gdGhpcyBsaW5rLiIKICAgVGhlIGRvd25sb2FkIGxpbmsncyAiYWRkIGV2ZXJ5IGl0ZW0iIGJ1dHRvbiBjb3VudHMgd2hhdCBpdCBxdWV1ZWQgYW5kIHByaW50cyBUKCJRdWV1ZWQge259IGl0ZW1zIGZyb20gdGhpcyBsaW5rLiIpIHdpdGgge259CiAgIHJlcGxhY2VkLCBhbmQgaXQgaGFzIG5vIHNpbmd1bGFyIGZvcm06IG9uZSBpdGVtIGdpdmVzICJRdWV1ZWQgMSBpdGVtcyBmcm9tIHRoaXMgbGluay4iIEl0cyBzaWJsaW5nIGxpbmVzIGFscmVhZHkgYnJhbmNoICh0aGUKICAgcXVldWUgYWRkIGRvZXMsIGFuZCB0aGUgY2xpcC1yYW5nZSBib3ggZ290IGl0cyBicmFuY2ggaW4gMTQwNzMpLCBzbyB3aGF0IGlzIG1pc3NpbmcgaGVyZSBpcyB0aGUgb25lLWl0ZW0gYnJhbmNoLgogICBUaGUgZ3VhcmQgYXNrcyB0aGUgY2FsbCBzaXRlIGFuZCB0aGUgcm93cyB0b2dldGhlcjogdGhlIGJyYW5jaCBtdXN0IGV4aXN0LCBhbmQgdGhlIHNlbnRlbmNlIGl0IHByaW50cyBtdXN0IGhhdmUgaXRzIEhpbmRpIGFuZAogICBHdWphcmF0aSByb3dzLCBzbyBpdCBjYW5ub3QgcGFzcyBvbiBhIGJyYW5jaCB0aGF0IHByaW50cyBhIGtleSB3aXRoIG5vIHJvdy4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCnByb2Nlc3MuY2hkaXIocGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3Qgc3JjID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKSgpOwpjb25zdCBTSU5HVUxBUiA9ICdRdWV1ZWQgMSBpdGVtIGZyb20gdGhpcyBsaW5rLic7CmNvbnN0IFBMVVJBTCA9ICdRdWV1ZWQge259IGl0ZW1zIGZyb20gdGhpcyBsaW5rLic7Cgpjb25zdCBCUkFOQ0ggPSAnYWRkZWQ9PT0xP1QoIlF1ZXVlZCAxIGl0ZW0gZnJvbSB0aGlzIGxpbmsuIiknOwoKLy8gdGhlIGNhbGwgc2l0ZSBsaXZlcyBpbiBhIGRpZmZlcmVudCBidW5kbGUgZnJvbSB0aGUgc2VudGVuY2UncyByb3csIHNvIHRoZSBndWFyZCBhc2tzIHRoZSBhc3NlbWJsZWQgcGFnZSBmb3IgdGhlIGJyYW5jaAovLyBpdHNlbGYgcmF0aGVyIHRoYW4gYSB3aW5kb3cgYXJvdW5kIHRoZSByb3cgLSBhIHdpbmRvdyBmb3VuZCB0aGUgcm93IGFuZCBub3RoaW5nIGVsc2UsIHdoaWNoIGlzIGhvdyBhIGd1YXJkIGxpZXMuCmNvbnN0IE9MRF9QQUdFID0gJ3RvYXN0KFQoIlF1ZXVlZCB7bn0gaXRlbXMgZnJvbSB0aGlzIGxpbmsuIikucmVwbGFjZSgie259IiwgU3RyaW5nKGFkZGVkKSkpJzsKYXNzZXJ0LmVxdWFsKE9MRF9QQUdFLmluZGV4T2YoQlJBTkNIKSA+PSAwLCBmYWxzZSwgJ3RoZSBmaXh0dXJlOiBhIHBhZ2Ugd2l0aG91dCB0aGUgb25lLWl0ZW0gYnJhbmNoIGlzIHJlcG9ydGVkJyk7CmNvbnN0IE5FV19QQUdFID0gJ3RvYXN0KGFkZGVkPT09MT9UKCJRdWV1ZWQgMSBpdGVtIGZyb20gdGhpcyBsaW5rLiIpOlQoIlF1ZXVlZCB7bn0gaXRlbXMgZnJvbSB0aGlzIGxpbmsuIikucmVwbGFjZSgie259IiwgU3RyaW5nKGFkZGVkKSkpJzsKYXNzZXJ0LmVxdWFsKE5FV19QQUdFLmluZGV4T2YoQlJBTkNIKSA+PSAwLCB0cnVlLCAnYW5kIHRoZSBmaXhlZCBjYWxsIHNpdGUgcGFzc2VzJyk7Cgpjb25zdCByb3cgPSBuZXcgUmVnRXhwKCciJyArIFNJTkdVTEFSLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXVxcXS9nLCAnXFwkJicpICsgJyI6XFxzKlxcWyIoW14iXSspIixcXHMqIihbXiJdKykiXFxdJyk7CmNvbnN0IG0gPSBzcmMubWF0Y2gocm93KTsKYXNzZXJ0Lm9rKG0sICd0aGUgb25lLWl0ZW0gc2VudGVuY2UgaGFzIGl0cyBIaW5kaSBhbmQgR3VqYXJhdGkgcm93cycpOwphc3NlcnQubWF0Y2gobVsxXSwgL1tcdTA5MDAtXHUwOTdGXS8sICd0aGUgSGluZGkgcm93IGlzIEhpbmRpOiAnICsgbVsxXSk7CmFzc2VydC5tYXRjaChtWzJdLCAvW1x1MEE4MC1cdTBBRkZdLywgJ3RoZSBHdWphcmF0aSByb3cgaXMgR3VqYXJhdGk6ICcgKyBtWzJdKTsKY29uc29sZS5sb2coJ1JPVU5ETUFSSzogb25lIHF1ZXVlZCBpdGVtIHJlYWRzICJRdWV1ZWQgMSBpdGVtIGZyb20gdGhpcyBsaW5rLiIgYW5kIHR3byBvciBtb3JlIGtlZXAgdGhlIGNvdW50ZWQgbGluZScpOwo="
GUARD = 'tests/round14101-one-item.test.cjs'
ANCHOR = '"Queued {n} items from this link.": ['
NEWROW_HI = '\u0907\u0938 \u0932\u093f\u0902\u0915 \u0938\u0947 1 \u0906\u0907\u091f\u092e \u0915\u0924\u093e\u0930 \u092e\u0947\u0902 \u091c\u094b\u0921\u093c\u093e.'
NEWROW_GU = '\u0a86 \u0ab2\u0abf\u0a82\u0a95\u0aae\u0abe\u0a82\u0aa5\u0ac0 1 \u0a86\u0a87\u0a9f\u0aae \u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82 \u0a89\u0aae\u0ac7\u0ab0\u0abe\u0aaf\u0ac1\u0a82.'
NEWROW_KEY = 'Queued 1 item from this link.'
OLD_CALL = 'toast(T("Queued {n} items from this link.").replace("{n}", String(added)))'
NEW_CALL = 'toast(added===1?T("Queued 1 item from this link."):T("Queued {n} items from this link.").replace("{n}", String(added)))'


def relink(path):
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname == path:
        return path
    os.rename(path, newname)
    html = open('index.html', encoding='utf8').read()
    if path not in html:
        raise SystemExit('apply: index.html does not name ' + path)
    open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
    print('apply: relinked ' + path + ' -> ' + newname)
    return newname


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if NEWROW_KEY not in guard:
        print('apply: the guard payload does not carry the sentence this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    rowb = callb = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        if b.count(ANCHOR) == 1:
            rowb = name
        if b.count(OLD_CALL) == 1:
            callb = name
    print('apply: the sentence row is in ' + str(rowb) + ', the toast call site is in ' + str(callb))
    if not rowb or not callb:
        print('apply: REFUSED - the row and the call site are not each in exactly one bundle')
        return 3

    b = open(rowb, encoding='utf8').read()
    i = b.index(ANCHOR)
    j = b.index(']', i)          # the plural row's own array ends here; the new row goes after it, never inside it
    row = ',\n    "' + NEWROW_KEY + '": ["' + NEWROW_HI + '", "' + NEWROW_GU + '"]'
    open(rowb, 'w', encoding='utf8').write(b[:j + 1] + row + b[j + 1:])

    c = open(callb, encoding='utf8').read()
    open(callb, 'w', encoding='utf8').write(c.replace(OLD_CALL, NEW_CALL))

    new_row = relink(rowb)
    new_call = relink(callb)
    r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
        return 6
    r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
        return 7
    print('apply: queueing one item now reads "Queued 1 item from this link."')
    print('apply: bundles now ' + new_row + ' and ' + new_call)
    return 0


if __name__ == '__main__':
    sys.exit(main())
