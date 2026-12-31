#!/usr/bin/env python3
# 14693 (w11): the queue's copy path asks the rows the card draws, and names the filter when a filter emptied it.
#
# The copy handler narrowed with libSearchNarrow5638 - which follows the library search only - and, when nothing was
# left, said "Queue is empty. Add links with Add to queue." over a queue that still held rows. The two exporters beside it
# (rounds 9457) read libVisibleRows9457, which follows the search AND the queue's own filter box, and choose between the
# two sentences. This one does the same now.
import glob, hashlib, io, os, re, subprocess, sys

OLD = ('    var qRows5649 = libSearchNarrow5638(lib.queue, queueList);\n'
       '    if (!qRows5649.length) { showLibErr(T("Queue is empty. Add links with Add to queue.")); return; }')
NEW = ('    /* Round 14693 (w11): this path followed the library search only, and called the queue empty whenever nothing was\n'
       '       left - over a queue that still held rows a filter had hidden. It reads the rows the card draws, like the two\n'
       '       exporters beside it (rounds 9457), and says which of the two it is. */\n'
       '    var qShown5649 = libVisibleRows9457(queueList);\n'
       '    var qRows5649 = qShown5649 ? lib.queue.filter(function (x) { return x && qShown5649[x.id]; }) : lib.queue.slice();\n'
       '    if (!qRows5649.length) { showLibErr(T(lib.queue.length ? "The filters hide every video - nothing to save." : "Queue is empty. Add links with Add to queue.")); return; }')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the copy queue path is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the copy queue path in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'qShown5649' in b:
        print('apply: the copy path already reads the rows the card draws')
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

    def bump(v):
        a, bb, c = [int(x) for x in v.split('.')]
        return '%d.0.0' % (a + 1) if bb >= 9 else '%d.%d.0' % (a, bb + 1)
    nxt = bump(cur)
    try:
        out = subprocess.run(['git', 'ls-remote', '--tags', 'origin'], capture_output=True, text=True, timeout=60).stdout
        tags = re.findall(r'refs/tags/(v\d+\.\d+\.\d+)$', out, re.M)
        if tags:
            live = max(tuple(int(x) for x in t[1:].split('.')) for t in tags)
            if tuple(int(x) for x in nxt.split('.')) <= live:
                nxt = bump('%d.%d.%d' % live)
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
        curln = io.open(ln, encoding='utf8').read()
    except IOError:
        curln = ''
    if 'Round 14693' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14693 (w11): a copy the filter emptied stopped calling the queue empty.\n\n"
            "The queue's copy path narrowed with libSearchNarrow5638, which follows the library search only, and said\n"
            "\"Queue is empty. Add links with Add to queue.\" whenever nothing was left - over a queue that still held rows\n"
            "a filter had hidden. The two exporters beside it (rounds 9457) read libVisibleRows9457 and choose between the\n"
            "two sentences; this path does the same now, so a queue filter hides rows from the copy as well.\n"
            "Red first: the guard seeded a three-row queue, searched for zzz, pressed Copy list, and the base answered\n"
            "\"Queue is empty. Add links with Add to queue.\"; it names the filter on the fixed tree.\n")
        print('apply: lane note written')
    print('apply: the copy path names the filter that emptied it')
    return 0


if __name__ == '__main__':
    sys.exit(main())
