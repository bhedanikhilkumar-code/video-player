"""Round <N> (w31): one file is one row on the Recommended shelf, whatever shape an older build keyed it under.

Measured on the tip: a place an older build wrote ("<name>|<size>|<modified>", no "file:" prefix) plus the bare-name history
row for the same file, and the shelf drew that file twice - "Lecture part 2.mp4 / Continue from 1:34" and
"Lecture part 2.mp4 / Opened 2 times · 5:00".

Cause: round 12992 gave the two stores one identity ("<name>|<size>|<modified>" against "file:<name>|<size>|<modified>") and
both passes mark that pair, so the Continue row and the Opened row see each other. A place keyed before that identity has no
"file:" prefix, so the pair it marks is "name|size|modified" and "file:name|size|modified" - neither is the bare name the
older history row is keyed by, and the same file is listed twice.

The bare name is the only thing the two stores share for a row that predates the identity key, so the Continue pass marks it
too. A legacy history store holds one row per name (round 13391: "a name cannot be attributed to a file"), so nothing else is
folded, and nothing is deleted from either store.
"""
import io
import os
import re

ALREADY_MARKER = 'legacyPlaceOneRowTODAY'

A_TWO = '''var d = (hist[hk505c] && hist[hk505c].d) || (hist[k] && hist[k].d), sub = T("Continue from ") + fmt(secs);'''

N_TWO = '''/* Round <N> (w31): the length the Continue row needs was looked up under the place key and its identity form, and a row an
           older build wrote is under the bare name - so the row said "Continue from 1:34" with no percentage, the same gap
           round 12992 closed for the identity key. The bare name is read too. */
        var d = (hist[hk505c] && hist[hk505c].d) || (hist[k] && hist[k].d) || (hist[name] && hist[name].d), sub = T("Continue from ") + fmt(secs);'''

A_ONE = '''seen[k] = 1; seen[hk505c] = 1;'''

N_ONE = '''seen[k] = 1; seen[hk505c] = 1;
        /* legacyPlaceOneRowTODAY */
        /* Round <N> (w31): a place an older build wrote is keyed "<name>|<size>|<modified>" and the history row it belongs to
           is keyed by the bare name, so neither mark above matched it and the same file was drawn twice - once as Continue,
           once as Opened. The bare name is the only thing the two stores share for a row that predates the identity key, so
           it is marked too; a legacy history store holds one row per name, so nothing else is folded. */
        if (String(k).indexOf("file:") !== 0) seen[name] = 1;'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def main():
    html_now = read('index.html')
    named = re.search(r'src="(app-1(\.[a-f0-9]{10})?\.js)"', html_now)
    if not named:
        raise SystemExit('round: index.html names no app-1 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round: index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round: ' + old + ' already carries this round - nothing to do')
        return
    for name, anchor in (('seen-mark', A_ONE), ('length lookup', A_TWO)):
        if s.count(anchor) != 1:
            raise SystemExit('round: the ' + name + ' anchor appears ' + str(s.count(anchor)) + ' times')
    s = s.replace(A_ONE, N_ONE, 1).replace(A_TWO, N_TWO, 1)
    io.open(old, 'w', encoding='utf-8', newline='\n').write(s)
    print('round: patched ' + old + ' in place - the prep relinks it')


if __name__ == '__main__':
    main()
