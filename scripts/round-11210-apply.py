#!/usr/bin/env python3
"""Round 11210 (worker 19): apply the Clear watched undo fix to whatever app-1 bundle the base carries, and relink it.

Run by scripts/round-11210-prep.sh, which land.py runs with --prep (and again with --reapply inside the lock), so the
round re-applies itself onto a base that moved while the lane waited. Idempotent: a tree that already carries the fix
is relinked and left alone.
"""
import hashlib, glob, os, sys

OLD_HANDLER = '''    var snap = lib.queue.slice(), sp = qPos;
    // Round 297 new 3: pinned queue rows survive clean-up chips.
    var keptPin = lib.queue.slice(0, qPos).filter(function (x) { return x.pin; });
    var n = qPos - keptPin.length;
    if (n <= 0) { showLibErr(T("No watched videos before the current one.")); return; }
    lib.queue = keptPin.concat(lib.queue.slice(qPos)); qPos = keptPin.length; var okLib7438_4 = saveLib(); renderLib(); showLibErr("");
    if (okLib7438_4 !== false) toastUndo(n === 1 ? T("1 watched video removed") : n + " " + T("watched videos removed"), function () { lib.queue = snap; qPos = sp; saveLib(); renderLib(); }, T("Queue restored"));
'''

NEW_HANDLER = '''    // Round 11210 (worker 19): the Undo wrote the queue snapshot back (lib.queue = snap; qPos = sp), so a row another
    // tab removed between the clear and the undo came back with it while the note said "Queue restored". This is the
    // removal-shaped member of the family 9910-9980/11105 fixed for the add-shaped undos, and a removal's take-back
    // cannot filter - it has to re-insert. So the chip records the rows it takes with the places they held, and the
    // undo puts exactly those back, on top of the queue as the store has it when Undo is pressed.
    var sp = qPos, playing11210 = lib.queue[qPos];
    // Round 297 new 3: pinned queue rows survive clean-up chips.
    var keptPin = lib.queue.slice(0, qPos).filter(function (x) { return x.pin; });
    var gone11210 = [];
    for (var g11210 = 0; g11210 < qPos; g11210++) if (!lib.queue[g11210].pin) gone11210.push({ at: g11210, row: lib.queue[g11210] });
    var n = gone11210.length;
    if (n <= 0) { showLibErr(T("No watched videos before the current one.")); return; }
    lib.queue = keptPin.concat(lib.queue.slice(qPos)); qPos = keptPin.length; var okLib7438_4 = saveLib(); renderLib(); showLibErr("");
    if (okLib7438_4 !== false) toastUndo(n === 1 ? T("1 watched video removed") : n + " " + T("watched videos removed"), function () {
      var back11210 = vpRemovedUndo11210(gone11210, playing11210, sp);
      lib.queue = back11210.list; qPos = back11210.pos; if (back11210.pos < 0) qAfter = back11210.after;
      saveLib(); renderLib();
      // Round 9913's rule at this site: an undo that could not put every row back says so with the queue's own cap row,
      // and round 8851's gate is told not to print "Queue restored" over it.
      if (back11210.refused) { if (window.__vpUndoWriteRefused8851) window.__vpUndoWriteRefused8851(true); try { window.toastFail9064(T("The queue is full (50 videos).")); } catch (e11210) {} }
    }, T("Queue restored"));
'''

ANCHOR = '''    var out9912 = cur.slice();
    out9912.splice(Math.min(pos, out9912.length), 0, item);
    return out9912;
  }
'''

HELPER = ANCHOR + '''  // Round 11210 (worker 19): "Clear watched" takes every queue row before the playing one in one tap, and its Undo wrote
  // the whole snapshot back - so a row another tab removed between the clear and the undo came back with it. 9912's
  // answer for one row does not carry to a removal that takes several: each row goes back at the place it held, on top of
  // the queue the store holds now, and a row that is already there is not added twice. A queue stops at 50, so a row with
  // no room is not forced in (9913: an undo that cannot happen says so rather than evicting the newest row).
  // Returns the list, how many rows went back, whether any was refused for room, and where the playing row now sits
  // (-1 with the place it held, for the caller's qAfter, when another tab removed it).
  function vpRemovedUndo11210(removed, playingRow, afterPlace) {
    var cur = vpLibList9912("queue");
    if (!cur) cur = lib.queue.slice();
    var out = cur.slice(), put = 0, refused = false;
    for (var i = 0; i < (removed || []).length; i++) {
      var r = removed[i];
      if (!r || !r.row || !r.row.id) continue;
      if (findIn(out, r.row.id) >= 0) continue;
      if (out.length >= 50) { refused = true; continue; }
      out.splice(Math.min(r.at, out.length), 0, r.row);
      put++;
    }
    var pos = playingRow && playingRow.id ? findIn(out, playingRow.id) : -1;
    return { list: out, put: put, refused: refused, pos: pos, after: pos < 0 ? Math.min(afterPlace || 0, out.length) : -1 };
  }
'''

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11210: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if OLD_HANDLER in s:
        s = s.replace(OLD_HANDLER, NEW_HANDLER)
    elif 'vpRemovedUndo11210' not in s:
        print('apply-11210: neither the old handler nor the fix is in %s' % src, file=sys.stderr)
        return 3
    if 'function vpRemovedUndo11210(' not in s:
        if s.count(ANCHOR) != 1:
            print('apply-11210: the 9912 helper anchor is not unique in %s' % src, file=sys.stderr)
            return 4
        s = s.replace(ANCHOR, HELPER)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    note = open('/tmp/note11210.txt', encoding='utf-8').read() if os.path.exists('/tmp/note11210.txt') else ''
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read()
    if note and '## Round 11210' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + '\n' + note)
    html = open('index.html', encoding='utf-8').read()
    # The page has to name the new bytes: the worker serves app-*.js cache-first under that name, so a bundle renamed
    # without the page's line following it ships the old bytes to every returning visitor.
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11210: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11210-the-clear-watched-undo-keeps-a-row-another-tab-removed.browser.cjs scripts/round-11210-apply.py scripts/round-11210-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())
