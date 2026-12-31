#!/usr/bin/env python3
"""Round ROUNDNNN (lane w17): the quality chips say the quality they set.

The quality row's chips change the quality the app asks the player for, and the press says nothing at all: measured on the
base with a YouTube link loaded, pressing 1080p HD, 720p HD and Large left every live region untouched and no note on screen.
The app says the same kind of thing everywhere else it makes a one-press change - the grid row toasts "Grid: Thirds", the
speed chips flash the new speed, the A-B chips say their line - and the quality chips were the row that stayed quiet. Their
two note hooks (window.__vpChQualNote, window.__vpQualNote299) are called but never defined anywhere in the tree, so there is
no other path that could have spoken.

The chip says "Quality: 1080p HD" now, in the shape the grid row already uses, with Hindi and Gujarati beside it.
"""
import sys
import pathlib
import glob
import hashlib

CHIP_OLD = ('b.addEventListener("click", function () { send("setPlaybackQuality", [q.value]); markActive(qualityChips, q.value); prefs.quality = q.value; savePrefs(); if (window.__vpChQualNote) window.__vpChQualNote(q.value); if (window.__vpQualNote299) window.__vpQualNote299(q.value); });')
CHIP_NEW = ('b.addEventListener("click", function () { send("setPlaybackQuality", [q.value]); markActive(qualityChips, q.value); prefs.quality = q.value; savePrefs(); if (window.__vpChQualNote) window.__vpChQualNote(q.value); if (window.__vpQualNote299) window.__vpQualNote299(q.value); '
            '/* Round ROUNDNNN (lane w17): the press changed the quality in silence - the two note hooks it calls are never defined\n'
            '   anywhere in the tree - while the grid row, the speed chips and the A-B chips all say their change. It says it in the\n'
            '   same shape the grid row uses. */\n'
            'toast(T("Quality: {q}").replace("{q}", q.label)); });')
TR_OLD = '"Quality lock": ["क्वालिटी लॉक", "ક્વોલિટી લૉક"],'
TR_NEW = ('"Quality lock": ["क्वालिटी लॉक", "ક્વોલિટી લૉક"],\n'
          '    "Quality: {q}": ["क्वालिटी: {q}", "ક્વૉલિટી: {q}"],')


def main():
    plan = '--plan' in sys.argv
    if plan:
        print('files: app-1.<old sha1-10>.js -> app-1.<new sha1-10>.js, index.html, scripts/bundles.manifest')
        print('delete: the app-1 bundle the tree carries now (its bytes are replaced; the new name carries the new content)')
        print('  app-1 bundle - the quality chips say "Quality: 1080p HD" (en/hi/gu) instead of changing in silence')
        return 0
    b = glob.glob('app-1.*.js')
    if len(b) != 1:
        sys.stderr.write('expected exactly one app-1 bundle, found %d\n' % len(b))
        return 2
    old = b[0]
    s = pathlib.Path(old).read_text(encoding='utf-8')
    for a in (CHIP_OLD, TR_OLD):
        if s.count(a) != 1:
            sys.stderr.write('%s: anchor appears %d times: %r\n' % (old, s.count(a), a[:70]))
            return 2
    s = s.replace(CHIP_OLD, CHIP_NEW, 1).replace(TR_OLD, TR_NEW, 1)
    new_sha = hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    new = 'app-1.%s.js' % new_sha
    pathlib.Path(new).write_text(s, encoding='utf-8')
    h = pathlib.Path('index.html')
    hs = h.read_text(encoding='utf-8')
    if old not in hs:
        sys.stderr.write('index.html does not name %s\n' % old)
        return 2
    h.write_text(hs.replace(old, new), encoding='utf-8')
    m = pathlib.Path('scripts/bundles.manifest')
    ms = m.read_text(encoding='utf-8')
    ms = ms.replace('%s %s' % (old, old.split('.')[1]), '%s %s' % (new, new_sha))
    m.write_text(ms, encoding='utf-8')
    pathlib.Path(old).unlink()
    print('bundle %s -> %s, index.html and scripts/bundles.manifest follow, old bundle deleted' % (old, new))
    return 0


if __name__ == '__main__':
    sys.exit(main())
