#!/usr/bin/env python3
# 14042 (w11): a saved moment is पल in Hindi - four feature rows say क्षण while 97 rows say पल.
# Prep rule (main, 23:14): assert the target in the file before changing it, and refuse if it is not there.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUm91bmQgMTQwNDIgKHcxMSk6IGEgc2F2ZWQgbW9tZW50IGlzIOCkquCksiBpbiBIaW5kaSwgYW5kIGZvdXIgcm93cyBjYWxsIGl0IOCkleCljeCkt+Ckoy4KICAgVGhlIGFwcCBzYXlzIOCkquCksiBpbiA5NyByb3dzIGFuZCDgpJXgpY3gpLfgpKMgaW4gZml2ZTogZm91ciBhcmUgdGhlIGZlYXR1cmUgaXRzZWxmICgiTG9vcCBzYXZlZCBhcyBhIG1vbWVudDoiLCAiQSBtb21lbnQgYXQgdGhpcyB0aW1lCiAgIGFscmVhZHkgZXhpc3RzLiIsICJUaGlzIHZpZGVvIGFscmVhZHkgaGFzIDMwIG1vbWVudHMuIiwgIlNldCBBIGFuZCBCIGZpcnN0LCB0aGVuIHNhdmUgdGhlIGxvb3AgYXMgYSBtb21lbnQuIikgYW5kIG9uZSBpcyBhCiAgIHN0YXRpc3RpY3Mgc2VudGVuY2Ugd2hlcmUg4KSV4KWN4KS34KSjIGlzIHRoZSBtYXRoZW1hdGljYWwgbW9tZW50IGFuZCBpcyBjb3JyZWN0LgogICBUaGUgZ3VhcmQgYXNrcyB0aGUgbWVhbmluZzogYSByb3cgd2hvc2UgRW5nbGlzaCBrZXkgc2F5cyBtb21lbnQsIGFuZCBpcyBub3QgYSBzdGF0aXN0aWNzIHNlbnRlbmNlLCBtdXN0IG5vdCB1c2Ug4KSV4KWN4KS34KSjIGluCiAgIEhpbmRpLiBHdWphcmF0aSBhbHJlYWR5IHNheXMg4KqV4KuN4Kq34KqjIGluIGFsbCBvZiB0aGVtLCB3aGljaCBpcyBpdHMgd29yZCBmb3IgdGhlIHNhbWUgdGhpbmcuICovCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpwcm9jZXNzLmNoZGlyKHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKCmNvbnN0IFNUQVRTID0gL3NxcnR8c2tld3xoaXN0b2dyYW18ZGV2aWF0aW9ufHZhcmlhbmNlfGt1cnRvc2lzL2k7CgpmdW5jdGlvbiByb3dzU2F5aW5nS3NoYW4oc3JjKSB7CiAgY29uc3QgYmFkID0gW107CiAgZm9yIChjb25zdCBtIG9mIHNyYy5tYXRjaEFsbCgvIigoPzpbXiJcXF18XFwuKSopIjpccypcWyIoKD86W14iXFxdfFxcLikqKSIsXHMqIigoPzpbXiJcXF18XFwuKSopIlxdL2cpKSB7CiAgICBjb25zdCBrZXkgPSBtWzFdLCBoaSA9IFN0cmluZyhtWzJdIHx8ICcnKTsKICAgIGlmICghL21vbWVudC9pLnRlc3Qoa2V5KSkgY29udGludWU7CiAgICBpZiAoU1RBVFMudGVzdChrZXkpKSBjb250aW51ZTsKICAgIGlmIChoaS5pbmRleE9mKCfgpJXgpY3gpLfgpKMnKSA+PSAwKSBiYWQucHVzaChrZXkuc2xpY2UoMCwgNjApICsgJyAtPiAnICsgaGkuc2xpY2UoMCwgNjApKTsKICB9CiAgcmV0dXJuIGJhZDsKfQoKLy8gZml4dHVyZTogYSBmZWF0dXJlIHJvdyB0aGF0IHNheXMg4KSV4KWN4KS34KSjIG11c3QgYmUgcmVwb3J0ZWQsIHRoZSBmaXhlZCByb3cgbXVzdCBub3QgYmUsIGFuZCB0aGUgc3RhdGlzdGljcyByb3cgaXMgbGVmdCBhbG9uZQpjb25zdCBGSVhUVVJFID0gJyJMb29wIHNhdmVkIGFzIGEgbW9tZW50OiI6IFsi4KSy4KWC4KSqIOCkleCljeCkt+CkoyDgpK7gpYfgpIIg4KS44KWH4KS1IOCkueClgeCkhjoiLCAi4Kqy4KuC4KqqIOCqleCrjeCqt+Cqo+CqruCqvuCqgiDgqrjgqprgqrXgqr7gqq/gq4s6Il0sJzsKYXNzZXJ0LmVxdWFsKHJvd3NTYXlpbmdLc2hhbihGSVhUVVJFKS5sZW5ndGgsIDEsICdhIGZlYXR1cmUgcm93IHRoYXQgc2F5cyDgpJXgpY3gpLfgpKMgaXMgcmVwb3J0ZWQnKTsKY29uc3QgRklYRUQgPSAnIkxvb3Agc2F2ZWQgYXMgYSBtb21lbnQ6IjogWyLgpLLgpYLgpKog4KSq4KSyIOCkruClh+CkgiDgpLjgpYfgpLUg4KS54KWB4KSGOiIsICLgqrLgq4Lgqqog4KqV4KuN4Kq34Kqj4Kqu4Kq+4KqCIOCquOCqmuCqteCqvuCqr+CrizoiXSwnOwphc3NlcnQuZGVlcEVxdWFsKHJvd3NTYXlpbmdLc2hhbihGSVhFRCksIFtdLCAndGhlIHNhbWUgcm93IHdpdGgg4KSq4KSyIHBhc3NlcycpOwpjb25zdCBTVEFUU19ST1cgPSAnIkRldmlhdGlvbiBpcyBzcXJ0KG0yKS4gU2tld25lc3MgaXMgbTMgLyBtMl4oMy8yKS4iOiBbIuCkteCkv+CkmuCksuCkqCBzcXJ0KG0yKSDgpLngpYguIOCkteCkv+Ckt+CkruCkpOCkviBtMyAvIG0yXigzLzIpIOCkueCliC4g4KSV4KWN4KS34KSjLiIsICLgqrXgqr/gqprgqrLgqqggc3FydChtMikg4Kqb4KuHLiJdLCc7CmFzc2VydC5kZWVwRXF1YWwocm93c1NheWluZ0tzaGFuKFNUQVRTX1JPVyksIFtdLCAndGhlIHN0YXRpc3RpY3Mgc2VudGVuY2Uga2VlcHMgaXRzIG1hdGhlbWF0aWNhbCDgpJXgpY3gpLfgpKMnKTsKCmNvbnN0IHNyYyA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykoKTsKY29uc3QgYmFkID0gcm93c1NheWluZ0tzaGFuKHNyYyk7CmFzc2VydC5kZWVwRXF1YWwoYmFkLCBbXSwgJ2Egcm93IGFib3V0IGEgc2F2ZWQgbW9tZW50IHNheXMg4KSV4KWN4KS34KSjIC0gdGhlIGFwcCBjYWxscyBpdCDgpKrgpLIgaW4gOTcgcm93cywgc28gdXNlIOCkquCksicpOwpjb25zb2xlLmxvZygncm91bmQxNDA0MjogZXZlcnkgcm93IGFib3V0IGEgc2F2ZWQgbW9tZW50IHNheXMg4KSq4KSyIGluIEhpbmRpIC0gMCByb3dzIHNheSDgpJXgpY3gpLfgpKMnKTsK"
GUARD = 'tests/round14042-moment-one-word.test.cjs'
PAIRS = [
    ('\u092a\u0939\u0932\u0947 A \u0914\u0930 B \u0938\u0947\u091f \u0915\u0930\u0947\u0902, \u092b\u093f\u0930 \u0932\u0942\u092a \u0915\u094b \u0915\u094d\u0937\u0923 \u092e\u0947\u0902 \u0938\u0947\u0935 \u0915\u0930\u0947\u0902.',
     '\u092a\u0939\u0932\u0947 A \u0914\u0930 B \u0938\u0947\u091f \u0915\u0930\u0947\u0902, \u092b\u093f\u0930 \u0932\u0942\u092a \u0915\u094b \u092a\u0932 \u092e\u0947\u0902 \u0938\u0947\u0935 \u0915\u0930\u0947\u0902.'),
    ('\u0932\u0942\u092a \u0915\u094d\u0937\u0923 \u092e\u0947\u0902 \u0938\u0947\u0935 \u0939\u0941\u0906:',
     '\u0932\u0942\u092a \u092a\u0932 \u092e\u0947\u0902 \u0938\u0947\u0935 \u0939\u0941\u0906:'),
    ('\u0907\u0938 \u0938\u092e\u092f \u092a\u0930 \u092a\u0939\u0932\u0947 \u0938\u0947 \u090f\u0915 \u0915\u094d\u0937\u0923 \u0939\u0948.',
     '\u0907\u0938 \u0938\u092e\u092f \u092a\u0930 \u092a\u0939\u0932\u0947 \u0938\u0947 \u090f\u0915 \u092a\u0932 \u0939\u0948.'),
    ('\u0907\u0938 \u0935\u0940\u0921\u093f\u092f\u094b \u092e\u0947\u0902 \u092a\u0939\u0932\u0947 \u0938\u0947 30 \u0915\u094d\u0937\u0923 \u0939\u0948\u0902.',
     '\u0907\u0938 \u0935\u0940\u0921\u093f\u092f\u094b \u092e\u0947\u0902 \u092a\u0939\u0932\u0947 \u0938\u0947 30 \u092a\u0932 \u0939\u0948\u0902.'),
]


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if '\u0915\u094d\u0937\u0923' not in guard and 'क्षण' not in guard:
        print('apply: the guard payload does not carry the word this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        n = sum(b.count(old) for old, _ in PAIRS)
        print('apply: ' + name + ' holds ' + str(n) + ' of the 4 rows this round rewrites')
        if n:
            if hit:
                print('apply: REFUSED - the rows are split across bundles')
                return 3
            hit = name
    if not hit:
        print('apply: REFUSED - none of the bundles named by index.html holds the rows')
        return 3
    b = open(hit, encoding='utf8').read()
    for old, new in PAIRS:
        c = b.count(old)
        print('apply: ' + old[:44] + ' -> ' + str(c) + ' occurrence(s)')
        if c != 1:
            print('apply: REFUSED - expected exactly one occurrence of ' + old[:44])
            return 5
        b = b.replace(old, new)
    open(hit, 'w', encoding='utf8').write(b)
    data = open(hit, 'rb').read()
    newname = 'app-' + hit.split('.')[0].split('-')[1] + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != hit:
        os.rename(hit, newname)
        html = open('index.html', encoding='utf8').read()
        if hit not in html:
            print('apply: index.html does not name ' + hit)
            return 6
        open('index.html', 'w', encoding='utf8').write(html.replace(hit, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 7
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 8
        print('apply: relinked ' + hit + ' -> ' + newname)
    print('apply: four rows about a saved moment now say \u092a\u0932')
    return 0


if __name__ == '__main__':
    sys.exit(main())
