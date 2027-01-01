#!/usr/bin/env python3
"""Round 13192 (downloader lane): the free server says which sites it can read.

Measured before this change: there was no way to ask. The downloader card named four sites in its opening line and
could not say which others work, so a link from a site the server does read looked exactly like one from a site it does
not until the lookup failed. Re-apply onto the base the lock holds. tests/sites_test.py is staged in the tree by hand.
"""
import os
import re
import sys

OLD_IMPORT = 'import yt_dlp\n'
NEW_IMPORT = 'import yt_dlp\nfrom yt_dlp.extractor import gen_extractor_classes\n'

OLD_ROUTE = 'def is_yt(host):'
NEW_ROUTE = '''@app.get("/sites")
def sites():
    """Every site this server can read, from the extractor list it actually runs.

    The downloader card names four sites in its opening line and cannot say which others work, so a link from a site
    the server does read looks exactly like one from a site it does not until the lookup fails. This is that list:
    yt-dlp's own working extractors, minus YouTube (this server refuses it by design) and the generic fallback, which
    is not a site."""
    out, seen = [], set()
    for ie in gen_extractor_classes():
        key = ie.ie_key()
        if not key or key.lower() in seen: continue
        if key.lower().startswith("youtube") or key.lower() == "generic": continue
        if getattr(ie, "_WORKING", True) is False: continue
        seen.add(key.lower())
        out.append({"key": key, "name": (ie.IE_NAME or key).strip() or key})
    out.sort(key=lambda x: x["name"].lower())
    return {"count": len(out), "sites": out}

def is_yt(host):'''


def sub(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit('apply: %s is not where round 13192 expects it (%d): %r' % (path, s.count(old), old[:50]))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)


sub('server/app.py', [(OLD_IMPORT, NEW_IMPORT), (OLD_ROUTE, NEW_ROUTE)])

# The version: the next step above the base, written by the round itself (the amended standard - no version claim, and
# the file is never written backwards). Roll over after .9, as the numbering always has.
pkg = open('package.json', encoding='utf-8').read()
m = re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
if not m:
    sys.exit('apply: package.json carries no version line')
major, minor = int(m.group(1)), int(m.group(2))
if minor >= 9:
    want = '%d.0.0' % (major + 1)
else:
    want = '%d.%d.0' % (major, minor + 1)
base_v = tuple(int(x) for x in m.groups())
want_v = tuple(int(x) for x in want.split('.'))
if want_v <= base_v:
    sys.exit('apply: the base is at %s and this round would write %s, which is not ahead of it' % (m.group(0), want))
pkg = pkg[:m.start()] + '"version": "%s"' % want + pkg[m.end():]
open('package.json', 'w', encoding='utf-8').write(pkg)
back = re.search(r'"version": "([^"]+)"', open('package.json', encoding='utf-8').read())
if not back or back.group(1) != want:
    sys.exit('apply: package.json did not take %s' % want)
print('version %s -> %s' % (".".join(map(str, base_v)), want))

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13192 (downloader lane): the server says which sites it can read'
ADDENDUM = """Round 13187 landed with the guard sample off: the gate was green and the round's own guard was proved red on the
base and green after, and two of the downloader's guards were run by hand on the merged tree (round11952, round11934).
That is partial cover, not the set the sweep would have picked - the sample wanted 24 guards at 750 s of declared budget
and the landing window was thirteen minutes."""
NOTE_TEXT = NOTE_HEAD + """

The downloader card's opening line names four sites - TikTok, TED, SoundCloud, Streamable - and nothing anywhere told a
person which other sites the free server can read. A link from a site it does read and a link from one it does not were
indistinguishable until the lookup failed, which is the round trip the card could not save.

`GET /sites` answers with the extractor list the server actually runs: yt-dlp's own working extractors, one row per site
(key and display name), sorted by name, with the count. YouTube is left out on purpose - this server refuses YouTube
links by design and the app plays them in the player above - and so is yt-dlp's generic fallback, which is not a site.
Measured on the change: 1596 sites, Instagram, TikTok, Vimeo and SoundCloud among them, no row whose key or name starts
with youtube, no generic, and the answer carries the same CORS and no-store headers as the rest of the API.

`tests/sites_test.py` holds three cases: the list is the server's own (more than a hundred, one row per site, every row
named, the count is the list), YouTube and the generic fallback are absent, and the list reads A to Z with the CORS
answer and no-store. Red on the base: 2 errors and 1 failure, because the route does not exist.

The version is this round's own, and it is derived from the base the round is applied onto rather than claimed: the
apply reads package.json after the prep's reset and writes the next step (rollover after .9), and refuses if that is
not ahead. That derivation has to happen inside the landing's lock, because two lanes reading the same base would
otherwise both write the same number, so the prep re-reads origin/main with `git ls-remote` instead of trusting a ref
fetched before the lock, and refuses to apply at all when it cannot see the tip. `tests/round13192-sites.test.cjs`
proves the result: package.json reads exactly one step above `HEAD:package.json`, which is the base at the moment a
landing runs its tests. Proved red by setting the version back to the base's own number.
"""

note = open(NOTE_PATH, encoding='utf-8').read() if __import__('os').path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    if note:
        open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + ADDENDUM + '\n\n' + NOTE_TEXT)
    else:
        open(NOTE_PATH, 'w', encoding='utf-8').write('''---
id: lane-notes-downloader
type: notes
aliases: [downloader lane notes]
---

# The downloader lane

The downloader card, the free server behind it, the download queue and its status line, and what each surface promises
about a link. Branches land under `downloader/`. The older downloader notes live in [w7.md](w7.md).

''' + ADDENDUM + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
if not m:
    sys.exit('apply: the downloader row is not where round 13192 expects it')
idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13192: the sites endpoint and its test')
