#!/usr/bin/env python3
# 14506 (w11): the bin's load path counts the rows its 20 cap drops, and package.json moves one version step in the patch.
#
# The bin holds 20. The add path caps on every insert and counts what falls off (rounds 8240, 14496), but the LOAD path
# sliced a stored list to BIN_CAP without counting: a store holding more than 20 rows lost its oldest at load and rewrote
# itself with no count and no sentence, while the panel speaks for the rows that aged out and the rows it could not read.
# The load counts its cap drop in the same counter the panel already reads, so the loss is said in the words that exist.
#
# The version line moves here, in the patch, one step above whatever the base carries: the lander refuses a version round
# whose changed set has no user-visible file, and it refuses a version that is not one step above its base - so the number
# is read from the tree rather than written down, and the app change above is what lets the round carry it.
import glob, hashlib, io, os, re, subprocess, sys

OLD = ('    binItems = bin0.filter(function (b) { return b && validItem(b.item) && (b.list === "favs" || b.list === "later")'
       ' && typeof b.at === "number" && Date.now() - b.at < BIN_KEEP_DAYS * 86400000; }).slice(0, BIN_CAP);'
       ' if (binItems.length !== bin0.length) { try { localStorage.setItem(BIN_KEY, JSON.stringify(binItems)); } catch (e1) {} }')
NEW = ('    var binKept14506 = bin0.filter(function (b) { return b && validItem(b.item) && (b.list === "favs" || b.list === "later")'
       ' && typeof b.at === "number" && Date.now() - b.at < BIN_KEEP_DAYS * 86400000; });\n'
       '    /* Round 14506 (w11): the add path counts what its cap drops (8240, 14496) and the load did not, so a store with more\n'
       '       than 20 rows lost the oldest at load and rewrote itself with no word while the panel spoke for aged and unreadable\n'
       '       rows. The same counter carries it now, so the loss is said in the words the panel already has. */\n'
       '    if (binKept14506.length > BIN_CAP) { binDropped8240 += binKept14506.length - BIN_CAP; binKept14506 = binKept14506.slice(0, BIN_CAP); }\n'
       '    binItems = binKept14506; if (binItems.length !== bin0.length) { try { localStorage.setItem(BIN_KEY, JSON.stringify(binItems)); } catch (e1) {} }')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the bin load line is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the bin load line in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'binKept14506' in b:
        print('apply: the load already counts its cap drop')
    else:
        io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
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
    io.open('package.json', 'w', encoding='utf8', newline='\n').write(t.replace('"version": "%s"' % cur, '"version": "%s"' % nxt, 1))
    print('apply: package.json version ' + cur + ' -> ' + nxt)
    print('apply: the bins load counts what its cap drops')
    return 0


if __name__ == '__main__':
    sys.exit(main())
