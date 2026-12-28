#!/usr/bin/env python3
# Round 14021 (w11): "frame" is one word in Hindi - the app spells it फ़्रेम in 293 rows and फ्रेम in 27.
# Prep rule (main, 23:14): assert the target in the file before changing it, and refuse if it is not there.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUm91bmQgMTQwMjEgKHcxMSk6ICJmcmFtZSIgaXMgb25lIHdvcmQgaW4gSGluZGksIGFuZCB0aGUgYXBwIHNwZWxscyBpdCB0d28gd2F5cy4KICAg4KSr4KS84KWN4KSw4KWH4KSuICh3aXRoIHRoZSBudWt0YSkgYXBwZWFycyAyOTMgdGltZXMgYW5kIOCkq+CljeCksOClh+CkriAod2l0aG91dCBpdCkgMjcgdGltZXMsIHNvIGEgcGVyc29uIHNlZXMgdGhlIHNhbWUgd29yZCBzcGVsbGVkIHR3bwogICB3YXlzIG9uIHJvd3MgdGhhdCBzaXQgbmV4dCB0byBlYWNoIG90aGVyOiAiQXQgQiwgZnJhbWUge259IiByZWFkcyDgpKvgpY3gpLDgpYfgpK4gd2hpbGUgIk9uZSBzdGVwIGlzIHRoaXMgZmlsZSdzIG93biBmcmFtZSIgcmVhZHMKICAg4KSr4KS84KWN4KSw4KWH4KSuLiBUaGUgYXBwJ3Mgb3duIG1ham9yaXR5IGFuZCB0aGUgcHJvamVjdCdzIHdvcmQgbGlzdCBib3RoIHNheSDgpKvgpLzgpY3gpLDgpYfgpK4uCiAgIFRoaXMgZ3VhcmQgcmVhZHMgZXZlcnkgSGluZGkgcm93IGluIHRoZSBhc3NlbWJsZWQgcGFnZSBhbmQgcmVxdWlyZXMgdGhlIG51a3RhIHNwZWxsaW5nLCB3aXRoIGEgZml4dHVyZSB0aGF0IHByb3ZlcyB0aGUKICAgY2hlY2sgY2FuIGZhaWwuIEl0IGlzIGEgc291cmNlIGNoZWNrIG9uIHB1cnBvc2U6IHRoZSByb3dzIGFyZSB3aGF0IHRoZSBjYXJkIHJlbmRlcnMsIGFuZCBhIHJvdyB0aGF0IGlzIG5vdCBvbiBzY3JlZW4geWV0CiAgIGlzIHN0aWxsIGEgcm93IGEgcGVyc29uIHdpbGwgcmVhZC4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCnByb2Nlc3MuY2hkaXIocGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3QgQkFSRSA9ICfgpKvgpY3gpLDgpYfgpK4nOwpjb25zdCBOVUtUQSA9ICfgpKvgpLzgpY3gpLDgpYfgpK4nOwoKZnVuY3Rpb24gcm93c1dpdGhCYXJlRnJhbWUoc3JjKSB7CiAgLy8gZXZlcnkgb2NjdXJyZW5jZSBvZiB0aGUgYmFyZSBzcGVsbGluZyBpcyBhIEhpbmRpIHJvdzog4KSr4KS84KWN4KSw4KWH4KSuIGNhcnJpZXMgdGhlIG51a3RhIGJldHdlZW4g4KSrIGFuZCDgpY0sIHNvIHRoZSBiYXJlIGZvcm0gY2Fubm90CiAgLy8gc2l0IGluc2lkZSBpdC4gQ291bnRpbmcgdGhlIHdob2xlIHBhZ2UgYWxzbyBjYXRjaGVzIHJvd3Mgd3JpdHRlbiBhcyBUUl9NU0dbImtleSJdID0gWy4uLl0sIHdoaWNoIGFuIG9iamVjdC1saXRlcmFsCiAgLy8gcGFyc2UgbWlzc2VzIC0gdGhlIG1pc3Rha2UgdGhhdCBwcm9kdWNlZCBhIGZhbHNlICIxMCBtaXNzaW5nIiBvbiB0aGUgV2hhdCdzIG5ldyBjYXJkLgogIGNvbnN0IGJhZCA9IFtdOwogIGxldCBhdCA9IHNyYy5pbmRleE9mKEJBUkUpOwogIHdoaWxlIChhdCA+PSAwKSB7CiAgICBiYWQucHVzaChKU09OLnN0cmluZ2lmeShzcmMuc2xpY2UoTWF0aC5tYXgoMCwgYXQgLSA0MCksIGF0ICsgNDApKSk7CiAgICBhdCA9IHNyYy5pbmRleE9mKEJBUkUsIGF0ICsgMSk7CiAgfQogIHJldHVybiBiYWQ7Cn0KCi8vIGZpeHR1cmU6IGEgcm93IHdpdGggdGhlIGJhcmUgc3BlbGxpbmcgbXVzdCBiZSByZXBvcnRlZCwgYW5kIHRoZSBudWt0YSBzcGVsbGluZyBtdXN0IG5vdCBiZQpjb25zdCBGSVhUVVJFID0gJ09iamVjdC5hc3NpZ24oVFJfTVNHLCB7IkF0IEIsIGZyYW1lIHtufSI6IFsiQiDgpKrgpLAsIOCkq+CljeCksOClh+CkriB7bn0iLCAiQiDgqqrgqrAsIOCqq+CrjeCqsOCrh+CqriB7bn0iXX0pOyc7CmFzc2VydC5lcXVhbChyb3dzV2l0aEJhcmVGcmFtZShGSVhUVVJFKS5sZW5ndGgsIDEsICdhIHJvdyB3aXRoIOCkq+CljeCksOClh+CkriBpcyByZXBvcnRlZDogJyArIEpTT04uc3RyaW5naWZ5KHJvd3NXaXRoQmFyZUZyYW1lKEZJWFRVUkUpKSk7CmNvbnN0IEZJWEVEID0gJ09iamVjdC5hc3NpZ24oVFJfTVNHLCB7IkF0IEIsIGZyYW1lIHtufSI6IFsiQiDgpKrgpLAsIOCkq+CkvOCljeCksOClh+CkriB7bn0iLCAiQiDgqqrgqrAsIOCqq+CrjeCqsOCrh+CqriB7bn0iXX0pOyc7CmFzc2VydC5kZWVwRXF1YWwocm93c1dpdGhCYXJlRnJhbWUoRklYRUQpLCBbXSwgJ3RoZSBzYW1lIHJvdyB3aXRoIOCkq+CkvOCljeCksOClh+CkriBwYXNzZXMnKTsKCmNvbnN0IHNyYyA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykoKTsKY29uc3QgYmFkID0gcm93c1dpdGhCYXJlRnJhbWUoc3JjKTsKYXNzZXJ0LmRlZXBFcXVhbChiYWQsIFtdLCAnYSBIaW5kaSByb3cgc3BlbGxzIGZyYW1lIHdpdGhvdXQgdGhlIG51a3RhIC0gdXNlIOCkq+CkvOCljeCksOClh+CkriwgYXMgdGhlIG90aGVyIDI5MyByb3dzIGRvJyk7CmNvbnN0IG51a3RhID0gKHNyYy5tYXRjaChuZXcgUmVnRXhwKE5VS1RBLCAnZycpKSB8fCBbXSkubGVuZ3RoOwphc3NlcnQub2sobnVrdGEgPiAyMDAsICd0aGUgYXBwIHNwZWxscyBmcmFtZSB3aXRoIHRoZSBudWt0YSBldmVyeXdoZXJlOiBmb3VuZCAnICsgbnVrdGEpOwpjb25zb2xlLmxvZygncm91bmQxNDAyMTogZXZlcnkgSGluZGkgcm93IHNwZWxscyBmcmFtZSBhcyDgpKvgpLzgpY3gpLDgpYfgpK4gLSAnICsgbnVrdGEgKyAnIHJvd3MsIDAgd2l0aCDgpKvgpY3gpLDgpYfgpK4nKTsK"
GUARD = 'tests/round14021-frame-one-spelling.test.cjs'
BARE = '\u092b\u094d\u0930\u0947\u092e'
NUKTA = '\u092b\u093c\u094d\u0930\u0947\u092e'
EXPECT = 27


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if BARE not in guard:
        print('apply: the guard payload does not carry the word this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    app1 = next((c for c in sorted(glob.glob('app-1.*.js')) if c in html), None)
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 4
    b = open(app1, encoding='utf8').read()
    n = b.count(BARE)
    print('apply: target bundle ' + app1 + ' holds ' + str(n) + ' rows that spell frame without the nukta')
    if n != EXPECT:
        print('apply: REFUSED - expected ' + str(EXPECT) + ', so this file is not the one this round describes')
        return 3
    for chunk in b.split(BARE)[1:]:
        print('apply: ' + (BARE + chunk[:50].split('"')[0]).strip())

    b = b.replace(BARE, NUKTA)
    open(app1, 'w', encoding='utf8').write(b)
    data = open(app1, 'rb').read()
    newname = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name ' + app1)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 6
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 7
        print('apply: relinked ' + app1 + ' -> ' + newname)
    left = open(newname, encoding='utf8').read().count(BARE)
    if left:
        print('apply: ' + str(left) + ' bare spellings are still in ' + newname)
        return 8
    print('apply: every Hindi row now spells frame as ' + NUKTA)
    return 0


if __name__ == '__main__':
    sys.exit(main())
