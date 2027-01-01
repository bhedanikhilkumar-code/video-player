#!/usr/bin/env python3
# 14230 (w11): an empty playlist has no order to reverse, and says so in its own words.
# Reverse order refuses with "A playlist with one video has no order to reverse." whenever the list is under two, so a
# playlist with nothing in it was told about one video. The app already answers an empty playlist elsewhere with
# "No videos in this playlist yet." (plQueueNext202); Reverse gets the same answer before the one-video sentence.
# The round number is read from this file's own name, so a placeholder cannot leak into the guard it writes.
import glob, hashlib, os, subprocess, sys

NUM = os.path.basename(__file__).split('-')[1]
GUARD = 'tests/round' + NUM + '-reverse-empty.test.cjs'

OLD = '        if (pl.items.length < 2) { plSay(T("A playlist with one video has no order to reverse.")); return; }'
NEW = ('        if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }\n' + OLD)

GUARD_SRC = '''// Round %s (w11): an empty playlist is not told it has one video.
//
// Reverse order refuses whenever the list is under two, with the sentence "A playlist with one video has no order to
// reverse." - so a playlist holding nothing was told about one video. The app already answers an empty playlist with
// "No videos in this playlist yet." wherever it needs to (plQueueNext202), and Reverse now gives that answer first.
//
// Mutation check: take the empty check out and the first assertion goes red; move it below the one-video sentence and
// the second one does.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const ONE = 'if (pl.items.length < 2) { plSay(T("A playlist with one video has no order to reverse.")); return; }';
const EMPTY = 'if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }';

const at = html.indexOf(ONE);
assert.ok(at > 0, 'the one-video refusal is where this test expects it');
const head = html.lastIndexOf('btn(T("Reverse order")', at);
assert.ok(head > 0, 'and it still hangs off Reverse order');
const slice = html.slice(head, at + ONE.length);
assert.ok(slice.indexOf(EMPTY) >= 0, 'Reverse order answers an empty playlist before it counts to two');
assert.ok(slice.indexOf(EMPTY) < slice.indexOf(ONE), 'and that answer comes before the one-video sentence');

// the sentence it reuses is the app's own, with both languages
const row = html.indexOf('"No videos in this playlist yet.": [');
assert.ok(row > 0, 'the empty answer has its own row');
const quoted = html.slice(row, html.indexOf(']', row)).match(/"([^"]*)"/g).slice(1).map((q) => q.slice(1, -1));
assert.match(quoted[0], /[\\u0900-\\u097F]/, 'the Hindi row is Hindi: ' + quoted[0]);
assert.match(quoted[1], /[\\u0A80-\\u0AFF]/, 'the Gujarati row is Gujarati: ' + quoted[1]);

// the other surface that already answered this way is untouched
assert.ok(html.indexOf('function plQueueNext202(pl) { if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }') > 0,
  'queueing an empty playlist still answers the same way');

console.log('PASS an empty playlist is told it has no videos, not that it has one');
''' % NUM


def main():
    open(GUARD, 'w', encoding='utf8').write(GUARD_SRC)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the reverse handler is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the reverse handler in exactly one bundle')
        return 3
    b = open(hit[0], encoding='utf8').read()
    open(hit[0], 'w', encoding='utf8').write(b.replace(OLD, NEW))

    path = hit[0]
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    print('apply: an empty playlist answers instead of counting to two')
    return 0


if __name__ == '__main__':
    sys.exit(main())
