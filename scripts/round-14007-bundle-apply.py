#!/usr/bin/env python3
# Round 14007 (w11): the commit names a bundle it does not carry - add the file, and guard that every named bundle exists.
# The prep resets the tree, so the guard is written here. The bundle bytes are rebuilt deterministically from the parent
# commit's bundle plus the same two-word rewrite, so nothing depends on a scratch file surviving.
import base64, hashlib, subprocess, sys

GUARD_B64 = "LyogUm91bmQgMTQwMDcgKHcxMSk6IGluZGV4Lmh0bWwgbXVzdCBuZXZlciBuYW1lIGEgYnVuZGxlIHRoZSB0cmVlIGRvZXMgbm90IGNhcnJ5LgogICBSb3VuZCAxMzk5MydzIG1lcmdlIGxlZnQgaW5kZXguaHRtbCBwb2ludGluZyBhdCBhcHAtMS45YmQ0N2MzOTFjLmpzIGFuZCBkZWxldGVkIGFwcC0xLjJiYmNhYTM4MWMuanMgd2l0aG91dCBhZGRpbmcgdGhlIG5ldwogICBmaWxlLCBzbyBtYWluIGRpZCBub3QgYm9vdCBmb3IgYW55IGxhbmUuIFRoZSBnYXRlIGhhZCBwYXNzZWQgYmVjYXVzZSBpdCByZWFkcyB0aGUgd29ya3RyZWUsIHdoZXJlIHRoZSByZWxpbmtlZCBmaWxlIHdhcwogICBzdGlsbCBzaXR0aW5nIHVudHJhY2tlZCAtIGEgZ2F0ZWQgdHJlZSBpcyBub3QgYSBjb21taXR0ZWQgdHJlZS4KICAgVGhpcyBndWFyZCBpcyB0aGUgY2hlYXAgY2hlY2sgdGhhdCB3b3VsZCBoYXZlIGNhdWdodCBpdDogZXZlcnkgYXBwLU4gYnVuZGxlIGluZGV4Lmh0bWwgbmFtZXMgbXVzdCBiZSBhIGZpbGUgb24gZGlzay4gVGhlCiAgIGZpeHR1cmUgaXMgYSBwYWdlIHRoYXQgbmFtZXMgYSBidW5kbGUgd2hpY2ggaXMgbm90IHRoZXJlLCBhbmQgaXQgbXVzdCBiZSByZXBvcnRlZC4gKi8KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJyk7CgpmdW5jdGlvbiBuYW1lZChodG1sKSB7CiAgcmV0dXJuIFsuLi5uZXcgU2V0KFsuLi5odG1sLm1hdGNoQWxsKC9hcHAtWzAtOV1cLlswLTlhLWZdezEwfVwuanMvZyldLm1hcCgobSkgPT4gbVswXSkpXTsKfQoKZnVuY3Rpb24gbWlzc2luZyhodG1sLCBleGlzdHMpIHsKICByZXR1cm4gbmFtZWQoaHRtbCkuZmlsdGVyKChuKSA9PiAhZXhpc3RzKG4pKTsKfQoKLy8gZml4dHVyZTogYSBwYWdlIHRoYXQgbmFtZXMgYSBidW5kbGUgd2hpY2ggaXMgbm90IG9uIGRpc2sgbXVzdCBiZSByZXBvcnRlZApjb25zdCBGSVhUVVJFID0gJzxzY3JpcHQgc3JjPSJhcHAtOS5kZWFkYmVlZjAwLmpzIj48L3NjcmlwdD4nOwphc3NlcnQuZGVlcEVxdWFsKG1pc3NpbmcoRklYVFVSRSwgKCkgPT4gZmFsc2UpLCBbJ2FwcC05LmRlYWRiZWVmMDAuanMnXSwgJ2EgbmFtZWQgYnVuZGxlIHRoYXQgaXMgbm90IHRoZXJlIGlzIHJlcG9ydGVkJyk7CmFzc2VydC5kZWVwRXF1YWwobWlzc2luZyhGSVhUVVJFLCAobikgPT4gbiA9PT0gJ2FwcC05LmRlYWRiZWVmMDAuanMnKSwgW10sICdhbmQgdGhlIHNhbWUgcGFnZSBwYXNzZXMgb25jZSB0aGUgZmlsZSBleGlzdHMnKTsKCmNvbnN0IGh0bWwgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdpbmRleC5odG1sJyksICd1dGY4Jyk7CmNvbnN0IG5hbWVzID0gbmFtZWQoaHRtbCk7CmFzc2VydC5vayhuYW1lcy5sZW5ndGggPj0gMSwgJ2luZGV4Lmh0bWwgbmFtZXMgYXQgbGVhc3Qgb25lIGJ1bmRsZTogZm91bmQgJyArIG5hbWVzLmxlbmd0aCk7CmNvbnN0IGdvbmUgPSBtaXNzaW5nKGh0bWwsIChuKSA9PiBmcy5leGlzdHNTeW5jKHBhdGguam9pbihyb290LCBuKSkpOwphc3NlcnQuZGVlcEVxdWFsKGdvbmUsIFtdLCAnaW5kZXguaHRtbCBuYW1lcyBhIGJ1bmRsZSB0aGUgdHJlZSBkb2VzIG5vdCBjYXJyeSwgc28gdGhlIHBhZ2UgY2Fubm90IGxvYWQgLSBjb21taXQgdGhlIGZpbGUgb3IgcG9pbnQgaW5kZXguaHRtbCBhdCBvbmUgdGhhdCBpcyB0aGVyZScpOwpjb25zb2xlLmxvZygncm91bmQxNDAwNzogYWxsICcgKyBuYW1lcy5sZW5ndGggKyAnIGJ1bmRsZXMgaW5kZXguaHRtbCBuYW1lcyBhcmUgaW4gdGhlIHRyZWU6ICcgKyBuYW1lcy5qb2luKCcsICcpKTsK"
GUARD = 'tests/round14007-every-named-bundle-exists.test.cjs'
WANT = 'app-1.9bd47c391c.js'
SRC_COMMIT = '9ad21d366b50bff4bd3438c23429e1e4a3deb18d'
SRC_BUNDLE = 'app-1.2bbcaa381c.js'


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if 'app-[0-9]' not in guard:
        print('apply: the guard payload does not look like the guard')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    if WANT not in html:
        print('apply: REFUSED - index.html does not name ' + WANT + ', so this is not the tree this round describes')
        return 3
    print('apply: index.html names ' + WANT + ', which is the file this round adds')

    r = subprocess.run(['git', 'show', SRC_COMMIT + ':' + SRC_BUNDLE], capture_output=True)
    if r.returncode != 0:
        print('apply: cannot read ' + SRC_BUNDLE + ' from ' + SRC_COMMIT[:8])
        return 4
    data = r.stdout.decode('utf8').replace('\u0909\u092a\u0936\u0940\u0930\u094d\u0937\u0915', '\u0938\u092c\u091f\u093e\u0907\u091f\u0932')
    data = data.replace('\u0a89\u0aaa\u0ab6\u0ac0\u0ab0\u0acd\u0ab7\u0a95', '\u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2').encode('utf8')
    got = hashlib.sha1(data).hexdigest()[:10]
    print('apply: rebuilt ' + str(len(data)) + ' bytes, sha1 ' + got)
    if 'app-1.' + got + '.js' != WANT:
        print('apply: REFUSED - the rebuilt bytes are app-1.' + got + '.js, not ' + WANT)
        return 5
    open(WANT, 'wb').write(data)
    h = subprocess.run(['git', 'hash-object', WANT], capture_output=True, text=True).stdout.strip()
    print('apply: wrote ' + WANT + ', git hash-object ' + h)
    return 0


if __name__ == '__main__':
    sys.exit(main())
