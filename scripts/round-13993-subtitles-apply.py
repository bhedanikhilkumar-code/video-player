#!/usr/bin/env python3
# Round 13993 (w11): subtitles are one word in Hindi and in Gujarati - the app says सबटाइटल / સબટાઇટલ, and six rows say it
# another way. The prep resets the tree, so the guard is written here too, from this script.
# Before it changes a byte it asserts its targets in the file it is about to change (main's prep rule, 23:14): the bundle
# named in index.html must hold exactly the six Hindi strings and the one Gujarati string this round rewrites. If it does
# not, the prep refuses rather than editing a bundle silently.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUm91bmQgMTM5OTMgKHcxMSk6IHN1YnRpdGxlcyBhcmUgb25lIHdvcmQgaW4gSGluZGkgYW5kIGluIEd1amFyYXRpLCBhbmQgdGhlIGFwcCBzYXlzIGl0IHR3byB3YXlzLgogICBGaXZlIHJvd3MgYW5kIG9uZSBsb25nIHNlbnRlbmNlIHVzZSDgpIngpKrgpLbgpYDgpLDgpY3gpLfgpJUgaW4gSGluZGkgYW5kIG9uZSB1c2VzIOCqieCqquCqtuCrgOCqsOCrjeCqt+CqlSBpbiBHdWphcmF0aSwgd2hpbGUgdGhlIHJlc3Qgb2YgdGhlIGFwcCBzYXlzCiAgIOCkuOCkrOCkn+CkvuCkh+Ckn+CksiAoMjIwIG9jY3VycmVuY2VzKSBhbmQg4Kq44Kqs4Kqf4Kq+4KqH4Kqf4KqyICgyMjMpLiBPbmUgY29uY2VwdCwgdHdvIHdvcmRzLCBvbiByb3dzIGEgcGVyc29uIHJlYWRzIHNpZGUgYnkgc2lkZSBpbiB0aGUgc3VidGl0bGUKICAgcGFuZWw6ICJTdWJ0aXRsZXMgMC41IHNlY29uZHMgZWFybGllciIgc2F5cyDgpIngpKrgpLbgpYDgpLDgpY3gpLfgpJUgYW5kIHRoZSByb3cgbmV4dCB0byBpdCBzYXlzIOCkuOCkrOCkn+CkvuCkh+Ckn+Cksi4KICAgVGhpcyBndWFyZCBhc2tzIHRoZSBjYXJkJ3Mgb3duIFQoKSBmb3IgdGhlIGtleXMgdGhhdCBjYXJyeSB0aGUgY29uY2VwdCwgaW4gaGkgYW5kIGluIGd1LCBhbmQgcmVxdWlyZXMgdGhlIGFwcCdzIHdvcmQgYW5kCiAgIG9ubHkgdGhlIGFwcCdzIHdvcmQuIFRoZSBmaXh0dXJlIGlzIGEga2V5IHdpdGggbm8gcm93LCB3aGljaCBjb21lcyBiYWNrIGFzIGl0c2VsZiwgc28gdGhlIGNoZWNrIGNhbiBmYWlsLiAqLwpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBoYXJuZXNzID0gcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpOwoKcHJvY2Vzcy5jaGRpcihwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7Cgpjb25zdCBLRVlTID0gWwogICdTdWJ0aXRsZXMgMC41IHNlY29uZHMgZWFybGllcicsCiAgJ1Jlc2V0IHN1YnRpdGxlIHRpbWluZycsCiAgJ1N1YnRpdGxlcyAwLjUgc2Vjb25kcyBsYXRlcicsCiAgJ1N1YnRpdGxlcyA1IHNlY29uZHMgZWFybGllcicsCiAgJ1N1YnRpdGxlcyA1IHNlY29uZHMgbGF0ZXInLAogICdQYXVzZSBhbmQgY2FwdHVyZSBib3RoIGN1cnJlbnQgZnJhbWVzIGluIG9uZSBsYWJlbGxlZCBQTkcuIFRoZSBpbWFnZSB1c2VzIG9yaWdpbmFsIHZpZGVvIHBpeGVscywgbm90IHBpY3R1cmUgZmlsdGVycyBvciBzdWJ0aXRsZXMuIE9ubHkgbG9jYWwgZmlsZXM7IG5vdGhpbmcgaXMgdXBsb2FkZWQuJywKXTsKY29uc3QgV09SRCA9IHsgaGk6IFsn4KS44KSs4KSf4KS+4KSH4KSf4KSyJywgJ+CkieCkquCktuClgOCksOCljeCkt+CklSddLCBndTogWyfgqrjgqqzgqp/gqr7gqofgqp/gqrInLCAn4KqJ4Kqq4Kq24KuA4Kqw4KuN4Kq34KqVJ10gfTsKY29uc3QgTk9UX0FfS0VZID0gJ1NvbWUgYnJhbmQgbmV3IHNlbnRlbmNlIHRoYXQgaGFzIG5vIHJvdyc7CgpmdW5jdGlvbiBjaGVjayh7IGtleXMsIHdvcmQsIGxhbmcgfSkgewogIGNvbnN0IGJhZCA9IFtdOwogIGZvciAoY29uc3QgayBvZiBrZXlzKSB7CiAgICBjb25zdCB2ID0gU3RyaW5nKFQoaykgPT0gbnVsbCA/ICcnIDogVChrKSkudHJpbSgpOwogICAgaWYgKHYgPT09IGspIGJhZC5wdXNoKGsuc2xpY2UoMCwgNDApICsgJyAobm8gcm93KScpOwogICAgZWxzZSBpZiAodi5pbmRleE9mKHdvcmRbMV0pID49IDApIGJhZC5wdXNoKGsuc2xpY2UoMCwgNDApICsgJyAtPiAnICsgdi5zbGljZSgwLCA2MCkpOwogICAgZWxzZSBpZiAodi5pbmRleE9mKHdvcmRbMF0pIDwgMCkgYmFkLnB1c2goay5zbGljZSgwLCA0MCkgKyAnIChuZWl0aGVyIHdvcmQpIC0+ICcgKyB2LnNsaWNlKDAsIDYwKSk7CiAgfQogIHJldHVybiBiYWQ7Cn0KCihhc3luYyAoKSA9PiB7CiAgYXdhaXQgaGFybmVzcyhhc3luYyAoeyBwLCBib290IH0pID0+IHsKICAgIGZvciAoY29uc3QgbGFuZyBvZiBbJ2hpJywgJ2d1J10pIHsKICAgICAgYXdhaXQgYm9vdCgpOwogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgICAgIGF3YWl0IHAuZXZhbHVhdGUoKGwpID0+IHsgbG9jYWxTdG9yYWdlLmNsZWFyKCk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogbCB9KSk7IH0sIGxhbmcpOwogICAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE4MDApOwoKICAgICAgY29uc3QgZnggPSBhd2FpdCBwLmV2YWx1YXRlKChuKSA9PiBTdHJpbmcoVChuKSkudHJpbSgpID09PSBuLCBOT1RfQV9LRVkpOwogICAgICBhc3NlcnQuZXF1YWwoZngsIHRydWUsICd0aGUgZml4dHVyZTogYSBzZW50ZW5jZSB3aXRoIG5vIHJvdyByZWFkcyBhcyBpdHNlbGYgaW4gJyArIGxhbmcpOwoKICAgICAgY29uc3QgYmFkID0gYXdhaXQgcC5ldmFsdWF0ZShjaGVjaywgeyBrZXlzOiBLRVlTLCB3b3JkOiBXT1JEW2xhbmddLCBsYW5nOiBsYW5nIH0pOwogICAgICBhc3NlcnQuZGVlcEVxdWFsKGJhZCwgW10sICd1bmRlciAnICsgbGFuZyArICcgYSBzdWJ0aXRsZSByb3cgc2F5cyB0aGUgY29uY2VwdCBpbiBhIHNlY29uZCB3b3JkIC0gdXNlICcgKyBXT1JEW2xhbmddWzBdICsgJywgbmV2ZXIgJyArIFdPUkRbbGFuZ11bMV0pOwogICAgICBjb25zb2xlLmxvZygncm91bmQxMzk5MzogJyArIGxhbmcgKyAnIC0gYWxsICcgKyBLRVlTLmxlbmd0aCArICcgc3VidGl0bGUgcm93cyBzYXkgJyArIFdPUkRbbGFuZ11bMF0gKyAnIGFuZCBub25lIHNheXMgJyArIFdPUkRbbGFuZ11bMV0pOwogICAgfQogIH0pOwogIGNvbnNvbGUubG9nKCdyb3VuZDEzOTkzOiBzdWJ0aXRsZXMgYXJlIG9uZSB3b3JkIGluIEhpbmRpIGFuZCBpbiBHdWphcmF0aScpOwp9KSgpLmNhdGNoKChlKSA9PiB7IGNvbnNvbGUuZXJyb3IoJ3JvdW5kMTM5OTMgRkFJTDogJyArIChlICYmIGUubWVzc2FnZSkpOyBwcm9jZXNzLmV4aXQoMSk7IH0pOwo="
GUARD = 'tests/round13993-subtitles-one-word.browser.cjs'
HI_OLD, HI_NEW = 'उपशीर्षक', 'सबटाइटल'
GU_OLD, GU_NEW = 'ઉપશીર્ષક', 'સબટાઇટલ'
EXPECT_HI, EXPECT_GU = 6, 1


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if 'उपशीर्षक' not in guard:
        print('apply: the guard payload does not carry the words this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    app1 = next((c for c in sorted(glob.glob('app-1.*.js')) if c in html), None)
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 4
    b = open(app1, encoding='utf8').read()
    n_hi, n_gu = b.count(HI_OLD), b.count(GU_OLD)
    print('apply: target bundle %s holds %d %s and %d %s' % (app1, n_hi, HI_OLD, n_gu, GU_OLD))
    if (n_hi, n_gu) != (EXPECT_HI, EXPECT_GU):
        print('apply: REFUSED - expected %d and %d, so this file is not the one this round describes' % (EXPECT_HI, EXPECT_GU))
        return 3
    for m in b.split(HI_OLD)[1:]:
        print('apply: hi  ' + (HI_OLD + m[:70].split('"')[0]).strip())
    for m in b.split(GU_OLD)[1:]:
        print('apply: gu  ' + (GU_OLD + m[:70].split('"')[0]).strip())

    b = b.replace(HI_OLD, HI_NEW).replace(GU_OLD, GU_NEW)
    open(app1, 'w', encoding='utf8').write(b)
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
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
        print('apply: relinked %s -> %s' % (app1, newname))
    left = open(newname, encoding='utf8').read().count(HI_OLD) + open(newname, encoding='utf8').read().count(GU_OLD)
    if left:
        print('apply: %d of the old word(s) are still in %s' % (left, newname))
        return 8
    print('apply: subtitles now read %s in Hindi and %s in Gujarati in every row' % (HI_NEW, GU_NEW))
    return 0


if __name__ == '__main__':
    sys.exit(main())
