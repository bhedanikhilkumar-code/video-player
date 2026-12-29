#!/usr/bin/env python3
# 14616 (w11): the Blocked channels add path asks the store before it says the channel is blocked.
#
# put() called savePrefs() and threw its answer away, and the click handler said "{name} blocked." straight after it.
# savePrefs() rolls prefs back to the stored copy when the write is refused and speaks the storage warning itself, so the
# card was right a moment later and the note was wrong first. put() returns the answer now and the note waits for it.
import glob, hashlib, io, os, re, subprocess, sys

OLD_PUT = ('function put(arr) { var o = cleanR271(prefs.r271); o.block = cleanR271({ block: arr }).block;'
           ' prefs.r271 = o; savePrefs(); }')
NEW_PUT = ('function put(arr) { var o = cleanR271(prefs.r271); o.block = cleanR271({ block: arr }).block;'
           ' prefs.r271 = o; return savePrefs(); }')

OLD_SAY = ('      b.push(c); put(b); toast(T("{name} blocked.").replace("{name}", c)); paint();')
NEW_SAY = ('      b.push(c);\n'
           '      /* Round 14616 (w11): savePrefs() rolls prefs back when the device refuses the write and says so itself, so a\n'
           '         note claiming the block ran first over a list that never took it. The note waits for the answer. */\n'
           '      if (put(b) === false) { paint(); return; }\n'
           '      toast(T("{name} blocked.").replace("{name}", c)); paint();')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD_PUT) == 1
           and io.open(n, encoding='utf8').read().count(OLD_SAY) == 1]
    print('apply: the block add path is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the block add path in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'return savePrefs(); }' in b and 'if (put(b) === false) { paint(); return; }' in b:
        print('apply: the block add path already asks the store')
    else:
        b = b.replace(OLD_PUT, NEW_PUT).replace(OLD_SAY, NEW_SAY)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = io.open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        io.open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    t = io.open('package.json', encoding='utf8').read()
    m = re.search(r'"version":\s*"(\d+)\.(\d+)\.(\d+)"', t)
    if not m:
        print('apply: REFUSED - no readable version line in package.json')
        return 7
    maj, mnr, pat = int(m.group(1)), int(m.group(2)), int(m.group(3))
    cur = '%d.%d.%d' % (maj, mnr, pat)
    nxt = '%d.0.0' % (maj + 1) if mnr >= 9 else '%d.%d.0' % (maj, mnr + 1)
    # Round 14616: another lane can tag a version between this prep and the lock, so the number is taken from the
    # live tags, not from the base alone - a version the base has not seen yet is still taken if its tag exists.
    def bump(v):
        a, b, c = [int(x) for x in v.split('.')]
        return '%d.0.0' % (a + 1) if b >= 9 else '%d.%d.0' % (a, b + 1)
    try:
        out = subprocess.run(['git', 'ls-remote', '--tags', 'origin'], capture_output=True, text=True, timeout=60).stdout
        tags = [t[2:] for t in re.findall(r'refs/tags/(v\d+\.\d+\.\d+)$', out, re.M)]
        tags = re.findall(r'refs/tags/(v\d+\.\d+\.\d+)$', out, re.M)
        if tags:
            live = max((tuple(int(x) for x in t[1:].split('.')) for t in tags))
            livev = '%d.%d.%d' % live
            if tuple(int(x) for x in nxt.split('.')) <= live:
                nxt = bump(livev)
            for _ in range(5):
                if ('v' + nxt) in tags:
                    nxt = bump(nxt)
                else:
                    break
    except Exception as e:
        print('apply: the live tags could not be read (' + str(e) + '), using the base step alone')
    io.open('package.json', 'w', encoding='utf8', newline='\n').write(t.replace('"version": "%s"' % cur, '"version": "%s"' % nxt, 1))
    print('apply: package.json version ' + cur + ' -> ' + nxt)
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round 14616' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14616 (w11): the Blocked channels add path asked the store before it spoke.\n\n"
            "put() threw savePrefs()'s answer away and the handler said \"{name} blocked.\" right after it, so a refused\n"
            "write was announced as a block first and corrected a note later. put() returns the answer now and the note\n"
            "waits for it; the card's removal path has done the same since round 7443. Measured with a fixture embed that\n"
            "reports the channel and a setItem that throws for vp-prefs.v1 only: the notes were [\"Chan A blocked.\",\n"
            "\"Could not save: ...\"], and now no note claims the block.\n")
        print('apply: lane note written')
    print('apply: the block add path asks the store before it speaks')
    return 0


if __name__ == '__main__':
    sys.exit(main())
