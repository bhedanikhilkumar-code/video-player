#!/usr/bin/env python3
# 14036 (w11): "Watch later" is one name in Gujarati - five rows that name the feature say પછી માટે instead of પછી જુઓ.
# Prep rule (main, 23:14): assert the target in the file before changing it, and refuse if it is not there.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUk9VTkRNQVJLICh3MTEpOiAiV2F0Y2ggbGF0ZXIiIGlzIG9uZSBuYW1lIGluIEd1amFyYXRpLCBhbmQgdGhlIGFwcCBnaXZlcyBpdCBhIHNlY29uZCBvbmUuCiAgIFRoZSBmZWF0dXJlIGlzIOCqquCqm+CrgCDgqpzgq4HgqpMgLSAxOTcgRW5nbGlzaCBrZXlzIG5hbWUgaXQgYW5kIG1vc3QgR3VqYXJhdGkgcm93cyBzYXkgc28uIEZpdmUgcm93cyB0aGF0IG5hbWUgdGhlIGZlYXR1cmUgaW4gRW5nbGlzaAogICBzYXkg4Kqq4Kqb4KuAIOCqruCqvuCqn+CrhyBpbnN0ZWFkICgiZm9yIGxhdGVyIiksIHNvIHRoZSBzYW1lIHBhbmVsIGNhbGxzIHRoZSBzYW1lIGxpc3QgdHdvIHRoaW5nczogIlNhdmUgYWxsIHRvIFdhdGNoIGxhdGVyIiByZWFkCiAgIOCqrOCqp+CrgeCqgiDgqqrgqpvgq4Ag4Kqu4Kq+4Kqf4KuHIOCquOCrh+CqtSDgqpXgqrDgq4sgd2hpbGUgdGhlIHJvdyB1bmRlciBpdCByZWFkIOCqquCqm+CrgCDgqpzgq4HgqpPgqq7gqr7gqoIg4Kq44KuH4Kq1IOCqpeCqr+CrgeCqgi4KICAgT25lIHJvdyBrZWVwcyDgqqrgqpvgq4Ag4Kqu4Kq+4Kqf4KuHIG9uIHB1cnBvc2U6ICJOb3RoaW5nIHNhdmVkIGZvciBsYXRlciB5ZXQiIHNheXMgImZvciBsYXRlciIgaW4gRW5nbGlzaCwgbm90IHRoZSBmZWF0dXJlIG5hbWUuCiAgIFRoZSBndWFyZCBjb3VudHMgdGhlIHBocmFzZSBhY3Jvc3MgdGhlIGFzc2VtYmxlZCBwYWdlLCB3aGljaCBpcyB3aGF0IHRoZSBjYXJkIHJlbmRlcnMsIGFuZCBpdHMgZml4dHVyZSBwcm92ZXMgaXQgY2FuIGZhaWwuICovCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpwcm9jZXNzLmNoZGlyKHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKCmNvbnN0IFdST05HID0gJ+CqquCqm+CrgCDgqq7gqr7gqp/gq4cg4Kq44KuH4Kq1JzsKCmZ1bmN0aW9uIHJvd3NXaXRoV3JvbmdQaHJhc2Uoc3JjKSB7CiAgLy8gdGhlIHJ1bGUgaXMgYWJvdXQgcm93cyB0aGF0IE5BTUUgdGhlIGZlYXR1cmU6IGFuIEVuZ2xpc2gga2V5IHRoYXQgc2F5cyAiZm9yIGxhdGVyIiBtYXkgc2F5IOCqquCqm+CrgCDgqq7gqr7gqp/gq4csIGEga2V5IHRoYXQgc2F5cwogIC8vICJXYXRjaCBsYXRlciIgbWF5IG5vdC4gQ291bnRpbmcgdGhlIGJhcmUgcGhyYXNlIHdvdWxkIGZsYWcgdGhlIGhvbmVzdCAiZm9yIGxhdGVyIiByb3cgYXMgd2VsbC4KICBjb25zdCBiYWQgPSBbXTsKICBmb3IgKGNvbnN0IG0gb2Ygc3JjLm1hdGNoQWxsKC8iKCg/OlteIlxcXXxcXC4pKikiOlxzKlxbIigoPzpbXiJcXF18XFwuKSopIixccyoiKCg/OlteIlxcXXxcXC4pKikiXF0vZykpIHsKICAgIGlmICghL3dhdGNoIGxhdGVyL2kudGVzdChtWzFdKSkgY29udGludWU7CiAgICBpZiAoL2ZvciBsYXRlci9pLnRlc3QobVsxXSkpIGNvbnRpbnVlOyAgLy8gdGhlIGtleSBpdHNlbGYgc2F5cyAiZm9yIGxhdGVyIiwgc28g4Kqq4Kqb4KuAIOCqruCqvuCqn+CrhyBpcyB0aGUgaG9uZXN0IHRyYW5zbGF0aW9uCiAgICBpZiAobVszXS5pbmRleE9mKCfgqqrgqpvgq4Ag4Kqu4Kq+4Kqf4KuHJykgPj0gMCkgYmFkLnB1c2gobVsxXS5zbGljZSgwLCA2MCkgKyAnIC0+ICcgKyBtWzNdLnNsaWNlKDAsIDYwKSk7CiAgfQogIHJldHVybiBiYWQ7Cn0KCi8vIGZpeHR1cmU6IGEgcm93IHRoYXQgbmFtZXMgdGhlIGZlYXR1cmUgd2l0aCDgqqrgqpvgq4Ag4Kqu4Kq+4Kqf4KuHIG11c3QgYmUgcmVwb3J0ZWQsIGFuZCB0aGUgZml4ZWQgcm93IG11c3Qgbm90IGJlCmNvbnN0IEZJWFRVUkUgPSAnIlNhdmUgYWxsIHRvIFdhdGNoIGxhdGVyIjogWyLgpLjgpKwg4KSs4KS+4KSmIOCkleClhyDgpLLgpL/gpI8g4KS44KWH4KS1IOCkleCksOClh+CkgiIsICLgqqzgqqfgq4HgqoIg4Kqq4Kqb4KuAIOCqruCqvuCqn+CrhyDgqrjgq4fgqrUg4KqV4Kqw4KuLIl0sJzsKYXNzZXJ0LmVxdWFsKHJvd3NXaXRoV3JvbmdQaHJhc2UoRklYVFVSRSkubGVuZ3RoLCAxLCAnYSByb3cgdGhhdCBjYWxscyB0aGUgbGlzdCDgqqrgqpvgq4Ag4Kqu4Kq+4Kqf4KuHIGlzIHJlcG9ydGVkJyk7CmNvbnN0IEZJWEVEID0gJyJTYXZlIGFsbCB0byBXYXRjaCBsYXRlciI6IFsi4KS44KSsIOCkrOCkvuCkpiDgpJXgpYcg4KSy4KS/4KSPIOCkuOClh+CktSDgpJXgpLDgpYfgpIIiLCAi4Kqs4Kqn4KuB4KqCIOCqquCqm+CrgCDgqpzgq4HgqpPgqq7gqr7gqoIg4Kq44KuH4Kq1IOCqleCqsOCriyJdLCc7CmNvbnN0IEhPTkVTVCA9ICciTm90aGluZyBzYXZlZCBmb3IgbGF0ZXIgeWV0LiI6IFsi4KSF4KSt4KWAIOCkrOCkvuCkpiDgpJXgpYcg4KSy4KS/4KSPIOCkleClgeCkmyDgpLjgpYfgpLUg4KSo4KS54KWA4KSCIOCkueCliC4iLCAi4Kqq4Kqb4KuAIOCqruCqvuCqn+CrhyDgqpXgqoLgqogg4Kq44KuH4Kq1IOCqqOCqpeCrgC4iXSwnOwphc3NlcnQuZGVlcEVxdWFsKHJvd3NXaXRoV3JvbmdQaHJhc2UoSE9ORVNUKSwgW10sICdhIGtleSB0aGF0IHNheXMgZm9yIGxhdGVyIG1heSBzYXkg4Kqq4Kqb4KuAIOCqruCqvuCqn+CrhycpOwphc3NlcnQuZGVlcEVxdWFsKHJvd3NXaXRoV3JvbmdQaHJhc2UoRklYRUQpLCBbXSwgJ3RoZSBzYW1lIHJvdyB3aXRoIOCqquCqm+CrgCDgqpzgq4HgqpPgqq7gqr7gqoIgcGFzc2VzJyk7Cgpjb25zdCBzcmMgPSByZXF1aXJlKCcuL3BhZ2Utc291cmNlLmNqcycpKCk7CmNvbnN0IGJhZCA9IHJvd3NXaXRoV3JvbmdQaHJhc2Uoc3JjKTsKYXNzZXJ0LmRlZXBFcXVhbChiYWQsIFtdLCAnYSByb3cgdGhhdCBuYW1lcyBXYXRjaCBsYXRlciBzYXlzIOCqquCqm+CrgCDgqq7gqr7gqp/gq4cgLSB0aGUgZmVhdHVyZSBpcyDgqqrgqpvgq4Ag4Kqc4KuB4KqTLCBzbyBzYXkg4Kqq4Kqb4KuAIOCqnOCrgeCqk+CqruCqvuCqgicpOwpjb25zb2xlLmxvZygnUk9VTkRNQVJLOiBldmVyeSByb3cgdGhhdCBuYW1lcyBXYXRjaCBsYXRlciBzYXlzIOCqquCqm+CrgCDgqpzgq4HgqpMgLSAwIHJvd3Mgc2F5IOCqquCqm+CrgCDgqq7gqr7gqp/gq4cg4Kq44KuH4Kq1Jyk7Cg=="
GUARD = 'tests/round14036-watchlater-one-word.test.cjs'
PAIRS = [
    ('Save all to Watch later', '\u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0ac7\u0ab5 \u0a95\u0ab0\u0acb',
     '\u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0ab8\u0ac7\u0ab5 \u0a95\u0ab0\u0acb'),
    ('Everything in the queue is already in Watch later.', '\u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82 \u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0ac7\u0ab5 \u0a9b\u0ac7.',
     '\u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82 \u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0ab8\u0ac7\u0ab5 \u0a9b\u0ac7.'),
    ('1 video saved to Watch later', '1 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0ac7\u0ab5 \u0aa5\u0aaf\u0acb',
     '1 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0ab8\u0ac7\u0ab5 \u0aa5\u0aaf\u0acb'),
    ('Everything in this playlist is already in Watch later.', '\u0a86 \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f\u0aae\u0abe\u0a82 \u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0ac7\u0ab5 \u0a9b\u0ac7.',
     '\u0a86 \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f\u0aae\u0abe\u0a82 \u0aac\u0aa7\u0ac1\u0a82 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0ab8\u0ac7\u0ab5 \u0a9b\u0ac7.'),
    ('{a} already in Watch later, {b} left out - Watch later is full at 50.', '{a} \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0ac7\u0ab5',
     '{a} \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0ab8\u0ac7\u0ab5'),
]


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if '\u0aaa\u0a9b\u0ac0 \u0aae\u0abe\u0a9f\u0ac7' not in guard and 'પછી માટે' not in guard:
        print('apply: the guard payload does not carry the phrase this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    if not bundles:
        print('apply: no bundle named by index.html is in the tree')
        return 4
    hit = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        n = sum(b.count(old) for _, old, _ in PAIRS)
        print('apply: ' + name + ' holds ' + str(n) + ' of the 5 rows this round rewrites')
        if n:
            if hit:
                print('apply: REFUSED - the rows are split across bundles, which this round does not handle')
                return 3
            hit = name
    if not hit:
        print('apply: REFUSED - none of the bundles named by index.html holds the rows')
        return 3
    b = open(hit, encoding='utf8').read()
    for key, old, new in PAIRS:
        c = b.count(old)
        print('apply: ' + key[:40] + ' -> ' + str(c) + ' occurrence(s)')
        if c != 1:
            print('apply: REFUSED - expected exactly one occurrence of the row for ' + key[:40])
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
    print('apply: five Watch later rows now say ' + '\u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93')
    return 0


if __name__ == '__main__':
    sys.exit(main())
