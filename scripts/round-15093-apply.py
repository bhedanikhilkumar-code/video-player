#!/usr/bin/env python3
# 15093 (w11): the favourites text-file export says the list was saved while the search narrowed it.
#
# Favourites' "Save as text file" builds its file from the rows on screen (rounds 5643 and 7367) and then says "Favourites
# saved as a text file" whatever it saved. Its siblings say what they left out: Watch later's text file and all three .m3u
# chips append "1 of 3 videos - your search and filters narrow the file." The sentence is composed before dl() sees it, and
# dl() translates only what it recognises, so a Hindi or Gujarati page gets its own two sentences joined the same way.
import glob, hashlib, io, os, subprocess, sys

OLD = '"video-player-favourites.txt", "Favourites saved as a text file");'
NEW = ('"video-player-favourites.txt", T("Favourites saved as a text file") + (lib.favs.length > fv7367.length ? " " + '
       'T("{n} of {m} videos - your search and filters narrow the file.").replace("{n}", fv7367.length).replace("{m}", '
       'lib.favs.length) : ""));')
MARK = 'lib.favs.length > fv7367.length'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the favourites text export is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the favourites text export in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the export already says what it left out')
    else:
        if b.count(OLD) != 1:
            print('apply: REFUSED - the export call is in %d places' % b.count(OLD))
            return 4
        b = b.replace(OLD, NEW)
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
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round 15093' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15093 (w11): the favourites text-file export says the list was saved while the search narrowed it.\n\n"
            "Favourites' \"Save as text file\" builds its file from the rows on screen (rounds 5643 and 7367) and then said\n"
            "\"Favourites saved as a text file\" whatever it saved. Its siblings say what they left out: Watch later's text\n"
            "file and all three .m3u chips append \"1 of 3 videos - your search and filters narrow the file.\" So a search that\n"
            "matched one of three favourites downloaded a one-video file described as the list.\n"
            "The sentence is composed before dl() sees it and dl() translates only what it recognises, so a Hindi or Gujarati\n"
            "page gets its own two sentences joined the same way.\n"
            "Red first: the guard seeds three favourites, searches for one of them, presses the chip and finds a one-entry file\n"
            "described as the list. It also holds the other side: with no search the file holds three and the sentence is the\n"
            "plain one.\n")
        print('apply: lane note written')
    print('apply: the export says what it left out')
    return 0


if __name__ == '__main__':
    sys.exit(main())
