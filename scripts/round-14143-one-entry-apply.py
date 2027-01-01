#!/usr/bin/env python3
# 14143 (w11): clearing a history of one entry asks "1 entries will be removed". Row and call site are both in one bundle.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUk9VTkRNQVJLICh3MTEpOiBjbGVhcmluZyBhIGhpc3Rvcnkgb2Ygb25lIGVudHJ5IGFza3MgIkNsZWFyIHRoZSBoaXN0b3J5PyAxIGVudHJpZXMgd2lsbCBiZSByZW1vdmVkLiIKICAgVGhlIGNsZWFyLWhpc3RvcnkgY29uZmlybSBidWlsZHMgaXRzIHF1ZXN0aW9uIGZyb20gVCgiQ2xlYXIgdGhlIGhpc3Rvcnk/IHtufSBlbnRyaWVzIHdpbGwgYmUgcmVtb3ZlZC4iKSB3aXRoIHtufSByZXBsYWNlZCBieQogICBsaWIuaGlzdC5sZW5ndGgsIGFuZCBpdCBoYXMgbm8gc2luZ3VsYXIgZm9ybSwgc28gb25lIGVudHJ5IHJlYWRzICIxIGVudHJpZXMiLiBUaGUgY29uZmlybSBpdHNlbGYgYmVsb25ncyB0byB3MTkncyBkaWFsb2cgZnJvbQogICAxNDAzNyAtIHRoaXMgcm91bmQgb25seSBnaXZlcyBpdHMgcXVlc3Rpb24gdGhlIG9uZS1lbnRyeSBmb3JtLCBhbmQgZG9lcyBub3QgdG91Y2ggdGhlIGRpYWxvZyBvciBpdHMgd29yZGluZy4KICAgVGhlIGd1YXJkIGFza3MgdGhlIGNhbGwgc2l0ZSBhbmQgdGhlIHJvd3MgdG9nZXRoZXI6IHRoZSBicmFuY2ggbXVzdCBleGlzdCBhbmQgdGhlIHNlbnRlbmNlIGl0IHByaW50cyBtdXN0IGhhdmUgaXRzIEhpbmRpIGFuZAogICBHdWphcmF0aSByb3dzLCBzbyBpdCBjYW5ub3QgcGFzcyBvbiBhIGJyYW5jaCB0aGF0IHByaW50cyBhIGtleSB3aXRoIG5vIHJvdy4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCnByb2Nlc3MuY2hkaXIocGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3Qgc3JjID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKSgpOwpjb25zdCBTSU5HVUxBUiA9ICdDbGVhciB0aGUgaGlzdG9yeT8gMSBlbnRyeSB3aWxsIGJlIHJlbW92ZWQuJzsKY29uc3QgUExVUkFMID0gJ0NsZWFyIHRoZSBoaXN0b3J5PyB7bn0gZW50cmllcyB3aWxsIGJlIHJlbW92ZWQuJzsKY29uc3QgQlJBTkNIID0gJ2xpYi5oaXN0Lmxlbmd0aD09PTE/VCgiQ2xlYXIgdGhlIGhpc3Rvcnk/IDEgZW50cnkgd2lsbCBiZSByZW1vdmVkLiIpJzsKCmNvbnN0IE9MRCA9ICd2cENvbmZpcm0oVCgiQ2xlYXIgdGhlIGhpc3Rvcnk/IHtufSBlbnRyaWVzIHdpbGwgYmUgcmVtb3ZlZC4iKS5yZXBsYWNlKCJ7bn0iLCBsaWIuaGlzdC5sZW5ndGgpLCBUKCJDbGVhciIpKSc7CmFzc2VydC5lcXVhbChPTEQuaW5kZXhPZihCUkFOQ0gpID49IDAsIGZhbHNlLCAndGhlIGZpeHR1cmU6IGEgY29uZmlybSB3aXRob3V0IHRoZSBvbmUtZW50cnkgYnJhbmNoIGlzIHJlcG9ydGVkJyk7CmNvbnN0IE5FVyA9ICd2cENvbmZpcm0obGliLmhpc3QubGVuZ3RoPT09MT9UKCJDbGVhciB0aGUgaGlzdG9yeT8gMSBlbnRyeSB3aWxsIGJlIHJlbW92ZWQuIik6VCgiQ2xlYXIgdGhlIGhpc3Rvcnk/IHtufSBlbnRyaWVzIHdpbGwgYmUgcmVtb3ZlZC4iKS5yZXBsYWNlKCJ7bn0iLCBsaWIuaGlzdC5sZW5ndGgpLCBUKCJDbGVhciIpKSc7CmFzc2VydC5lcXVhbChORVcuaW5kZXhPZihCUkFOQ0gpID49IDAsIHRydWUsICdhbmQgdGhlIGZpeGVkIGNvbmZpcm0gcGFzc2VzJyk7Cgphc3NlcnQub2soc3JjLmluZGV4T2YoQlJBTkNIKSA+PSAwLCAnY2xlYXJpbmcgb25lIGVudHJ5IHNheXMgIjEgZW50cmllcyB3aWxsIGJlIHJlbW92ZWQiIC0gdGhlIGNvbmZpcm0gbmVlZHMgYSBvbmUtZW50cnkgcXVlc3Rpb24nKTsKYXNzZXJ0Lm9rKHNyYy5pbmRleE9mKCd2cENvbmZpcm0oJykgPiAwLCAndGhlIGNvbmZpcm0gZGlhbG9nIGlzIHN0aWxsIHRoZSBvbmUgdzE5IHNoaXBwZWQsIG5vdCBhIHNlY29uZCBvbmUnKTsKCmNvbnN0IHJvdyA9IG5ldyBSZWdFeHAoJyInICsgU0lOR1VMQVIucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xdXFxdL2csICdcXCQmJykgKyAnIjpcXHMqXFxbIihbXiJdKykiLFxccyoiKFteIl0rKSJcXF0nKTsKY29uc3QgbSA9IHNyYy5tYXRjaChyb3cpOwphc3NlcnQub2sobSwgJ3RoZSBvbmUtZW50cnkgcXVlc3Rpb24gaGFzIGl0cyBIaW5kaSBhbmQgR3VqYXJhdGkgcm93cycpOwphc3NlcnQubWF0Y2gobVsxXSwgL1tcdTA5MDAtXHUwOTdGXS8sICd0aGUgSGluZGkgcm93IGlzIEhpbmRpOiAnICsgbVsxXSk7CmFzc2VydC5tYXRjaChtWzJdLCAvW1x1MEE4MC1cdTBBRkZdLywgJ3RoZSBHdWphcmF0aSByb3cgaXMgR3VqYXJhdGk6ICcgKyBtWzJdKTsKYXNzZXJ0Lm9rKHNyYy5pbmRleE9mKCciJyArIFBMVVJBTCArICciJykgPiAwLCAndGhlIGNvdW50ZWQgcXVlc3Rpb24gaXMgc3RpbGwgdGhlcmUgZm9yIHR3byBvciBtb3JlJyk7CmNvbnNvbGUubG9nKCdST1VORE1BUks6IG9uZSBlbnRyeSByZWFkcyAiQ2xlYXIgdGhlIGhpc3Rvcnk/IDEgZW50cnkgd2lsbCBiZSByZW1vdmVkLiIgYW5kIHR3byBvciBtb3JlIGtlZXAgdGhlIGNvdW50ZWQgcXVlc3Rpb24nKTsK"
GUARD = 'tests/round14143-one-entry.test.cjs'
ANCHOR = '"Clear the history? {n} entries will be removed.": ['
NEWROW_KEY = 'Clear the history? 1 entry will be removed.'
NEWROW_HI = '\u0907\u0924\u093f\u0939\u093e\u0938 \u0938\u093e\u092b\u093c \u0915\u0930\u0947\u0902? 1 \u090f\u0902\u091f\u094d\u0930\u0940 \u0939\u091f \u091c\u093e\u090f\u0917\u0940.'
NEWROW_GU = '\u0a87\u0aa4\u0abf\u0ab9\u0abe\u0ab8 \u0ab8\u0abe\u0aab \u0a95\u0ab0\u0ab5\u0acb? 1 \u0a8f\u0aa8\u0acd\u0a9f\u0acd\u0ab0\u0ac0 \u0aa6\u0ac2\u0ab0 \u0aa5\u0ab6\u0ac7.'
OLD_CALL = 'vpConfirm(T("Clear the history? {n} entries will be removed.").replace("{n}", lib.hist.length), T("Clear"))'
NEW_CALL = 'vpConfirm(lib.hist.length===1?T("Clear the history? 1 entry will be removed."):T("Clear the history? {n} entries will be removed.").replace("{n}", lib.hist.length), T("Clear"))'


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if NEWROW_KEY not in guard:
        print('apply: the guard payload does not carry the question this round is about')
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
    print('apply: the question row is in ' + str(rowb) + ', the confirm call site is in ' + str(callb))
    if not rowb or not callb:
        print('apply: REFUSED - the row and the call site are not each in exactly one bundle')
        return 3

    b = open(rowb, encoding='utf8').read()
    i = b.index(ANCHOR)
    j = b.index(']', i)
    row = ',\n    "' + NEWROW_KEY + '": ["' + NEWROW_HI + '", "' + NEWROW_GU + '"]'
    open(rowb, 'w', encoding='utf8').write(b[:j + 1] + row + b[j + 1:])

    c = open(callb, encoding='utf8').read()
    open(callb, 'w', encoding='utf8').write(c.replace(OLD_CALL, NEW_CALL))

    for path in {rowb, callb}:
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
    print('apply: clearing one entry now asks "Clear the history? 1 entry will be removed."')
    return 0


if __name__ == '__main__':
    sys.exit(main())
