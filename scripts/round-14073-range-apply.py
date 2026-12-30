#!/usr/bin/env python3
# 14073 (w11): adding a single clip range says "Added 1 ranges to the batch".
# Prep rule (main): assert the target in the file before changing it, and refuse if it is not there.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUm91bmQgMTQwNzMgKHcxMSk6IGFkZGluZyBhIHNpbmdsZSBjbGlwIHJhbmdlIHNheXMgIkFkZGVkIDEgcmFuZ2VzIHRvIHRoZSBiYXRjaCIuCiAgIFRoZSBjbGlwLXJhbmdlIGJveCBjb3VudHMgd2hhdCBpdCBhZGRlZCBhbmQgcHJpbnRzIFQoJ0FkZGVkIHtufSByYW5nZXMgdG8gdGhlIGJhdGNoLicpIHdpdGgge259IHJlcGxhY2VkLCBhbmQgaXQgaGFzIG5vCiAgIHNpbmd1bGFyIGZvcm06IG9uZSByYW5nZSBnaXZlcyAiQWRkZWQgMSByYW5nZXMgdG8gdGhlIGJhdGNoLiIgVGhlIHNhbWUgY2FsbCBzaXRlIGFscmVhZHkgZGlzdGluZ3Vpc2hlcyB0aGUgZW1wdHkgY2FzZQogICAoIk5vIHVzYWJsZSByYW5nZXMgaW4gdGhlIGxpc3QuIiksIHNvIHRoZSBtaXNzaW5nIGJyYW5jaCBpcyB0aGUgb25lLXJhbmdlIGNhc2UsIG5vdCBhIG1pc3Npbmcgc2VudGVuY2UuCiAgIFRoZSBndWFyZCBhc2tzIHRoZSBjYWxsIHNpdGUgYW5kIHRoZSByb3dzIHRvZ2V0aGVyOiB0aGUgb25lLXJhbmdlIGJyYW5jaCBtdXN0IGV4aXN0LCBhbmQgdGhlIHNlbnRlbmNlIGl0IHByaW50cyBtdXN0IGhhdmUKICAgaXRzIEhpbmRpIGFuZCBHdWphcmF0aSByb3dzIGxpa2UgZXZlcnkgb3RoZXIgc2VudGVuY2UgaW4gdGhlIGFwcC4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCnByb2Nlc3MuY2hkaXIocGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3Qgc3JjID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKSgpOwpjb25zdCBTSU5HVUxBUiA9ICdBZGRlZCAxIHJhbmdlIHRvIHRoZSBiYXRjaC4nOwpjb25zdCBQTFVSQUwgPSAnQWRkZWQge259IHJhbmdlcyB0byB0aGUgYmF0Y2guJzsKCi8vIGZpeHR1cmU6IGEgY2FsbCBzaXRlIHdpdGhvdXQgdGhlIGJyYW5jaCBtdXN0IGJlIHJlcG9ydGVkLCBhbmQgdGhlIGJyYW5jaCBtdXN0IGJlIGEgcmVhbCBvbmUKZnVuY3Rpb24gYnJhbmNoZXMoc3JjLCBjYWxsU2l0ZSkgewogIHJldHVybiAvYWRkZWRccyo9PT1ccyoxXHMqXD8vLnRlc3QoY2FsbFNpdGUpICYmIGNhbGxTaXRlLmluZGV4T2YoU0lOR1VMQVIpID49IDA7Cn0KY29uc3QgT0xEID0gInN0YXRlLnRleHRDb250ZW50PWFkZGVkP1QoJ0FkZGVkIHtufSByYW5nZXMgdG8gdGhlIGJhdGNoLicpIjsKYXNzZXJ0LmVxdWFsKGJyYW5jaGVzKHNyYywgT0xEKSwgZmFsc2UsICd0aGUgZml4dHVyZTogYSBjYWxsIHNpdGUgd2l0aG91dCB0aGUgb25lLXJhbmdlIGJyYW5jaCBpcyByZXBvcnRlZCcpOwpjb25zdCBORVcgPSAic3RhdGUudGV4dENvbnRlbnQ9YWRkZWQ/KGFkZGVkPT09MT9UKCdBZGRlZCAxIHJhbmdlIHRvIHRoZSBiYXRjaC4nKTpUKCdBZGRlZCB7bn0gcmFuZ2VzIHRvIHRoZSBiYXRjaC4nKSkiOwphc3NlcnQuZXF1YWwoYnJhbmNoZXMoc3JjLCBORVcpLCB0cnVlLCAnYW5kIHRoZSBmaXhlZCBjYWxsIHNpdGUgcGFzc2VzJyk7Cgpjb25zdCBhdCA9IHNyYy5pbmRleE9mKCJzdGF0ZS50ZXh0Q29udGVudD1hZGRlZD8iKTsKYXNzZXJ0Lm9rKGF0ID4gMCwgJ3RoZSBjbGlwLXJhbmdlIHN0YXR1cyBsaW5lIGlzIGluIHRoZSBwYWdlJyk7CmNvbnN0IGNhbGxTaXRlID0gc3JjLnNsaWNlKGF0LCBhdCArIDIyMCk7CmFzc2VydC5lcXVhbChicmFuY2hlcyhzcmMsIGNhbGxTaXRlKSwgdHJ1ZSwgJ2FkZGluZyBvbmUgcmFuZ2Ugc2F5cyAiQWRkZWQgMSByYW5nZXMgdG8gdGhlIGJhdGNoIiAtIHRoZSBjYWxsIHNpdGUgbmVlZHMgYSBvbmUtcmFuZ2UgYnJhbmNoJyk7Cgpjb25zdCByb3cgPSBuZXcgUmVnRXhwKCciJyArIFNJTkdVTEFSLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXVxcXS9nLCAnXFwkJicpICsgJyI6XFxzKlxcWyIoW14iXSspIixcXHMqIihbXiJdKykiXFxdJyk7CmNvbnN0IG0gPSBzcmMubWF0Y2gocm93KTsKYXNzZXJ0Lm9rKG0sICd0aGUgb25lLXJhbmdlIHNlbnRlbmNlIGhhcyBpdHMgSGluZGkgYW5kIEd1amFyYXRpIHJvd3MnKTsKYXNzZXJ0Lm1hdGNoKG1bMV0sIC9bXHUwOTAwLVx1MDk3Rl0vLCAndGhlIEhpbmRpIHJvdyBpcyBIaW5kaTogJyArIG1bMV0pOwphc3NlcnQubWF0Y2gobVsyXSwgL1tcdTBBODAtXHUwQUZGXS8sICd0aGUgR3VqYXJhdGkgcm93IGlzIEd1amFyYXRpOiAnICsgbVsyXSk7CmFzc2VydC5vayhzcmMuaW5kZXhPZignIicgKyBQTFVSQUwgKyAnIicpID4gMCwgJ3RoZSBwbHVyYWwgc2VudGVuY2UgaXMgc3RpbGwgdGhlcmUgZm9yIHR3byBvciBtb3JlJyk7CmNvbnNvbGUubG9nKCdyb3VuZDE0MDczOiBvbmUgcmFuZ2UgcmVhZHMgIkFkZGVkIDEgcmFuZ2UgdG8gdGhlIGJhdGNoLiIgYW5kIHR3byBvciBtb3JlIGtlZXAgIkFkZGVkIHtufSByYW5nZXMgdG8gdGhlIGJhdGNoLiInKTsK"
GUARD = 'tests/round14073-one-range-is-one.test.cjs'
ANCHOR = '"Added {n} ranges to the batch.": ["\u092c\u0948\u091a \u092e\u0947\u0902 {n} \u0930\u0947\u0902\u091c \u091c\u0941\u0921\u093c\u0940\u0902.", "\u0aac\u0ac5\u0a9a\u0aae\u0abe\u0a82 {n} \u0ab0\u0ac7\u0aa8\u0acd\u0a9c \u0a89\u0aae\u0ac7\u0ab0\u0abe\u0a88."],'
NEWROW = ANCHOR + '\n    "Added 1 range to the batch.": ["\u092c\u0948\u091a \u092e\u0947\u0902 1 \u0930\u0947\u0902\u091c \u091c\u0941\u0921\u093c\u0940.", "\u0aac\u0ac5\u0a9a\u0aae\u0abe\u0a82 1 \u0ab0\u0ac7\u0aa8\u0acd\u0a9c \u0a89\u0aae\u0ac7\u0ab0\u0abe\u0a88."],'
OLD_CALL = "added?T('Added {n} ranges to the batch.').replace('{n}',added)"
NEW_CALL = "added?(added===1?T('Added 1 range to the batch.'):T('Added {n} ranges to the batch.').replace('{n}',added))"


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if 'Added 1 range to the batch.' not in guard:
        print('apply: the guard payload does not carry the sentence this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    app1 = next((c for c in sorted(glob.glob('app-1.*.js')) if c in html), None)
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 4
    b = open(app1, encoding='utf8').read()
    for label, needle, want in (('the plural row', ANCHOR, 1), ('the call site', OLD_CALL, 1)):
        c = b.count(needle)
        print('apply: ' + label + ' appears ' + str(c) + ' time(s)')
        if c != want:
            print('apply: REFUSED - expected ' + str(want) + ' occurrence of ' + label)
            return 3
    b = b.replace(ANCHOR, NEWROW).replace(OLD_CALL, NEW_CALL)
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
    print('apply: adding one range now reads "Added 1 range to the batch."')
    return 0


if __name__ == '__main__':
    sys.exit(main())
