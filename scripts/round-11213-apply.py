#!/usr/bin/env python3
"""Round 11213 (worker 19): make an Undo whose own work threw stop claiming it worked.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent: a tree that already carries the fix is
relinked and left alone. Run by scripts/round-11213-prep.sh.
"""
import hashlib, glob, os, sys

OLD = '''      libWriteRefused8851 = false;
      try { undoFn(); } catch (e) {}
      if (doneMsg && !libWriteRefused8851) toast(doneMsg);'''

NEW = '''      libWriteRefused8851 = false;
      // Round 11213 (worker 19): this catch swallowed the undo's own failure and the line below still printed its done
      // message, so "Queue restored" - and every sibling sentence - could be said over a restore that threw and never
      // happened. That is the rule round 8851 built for a refused write, one case out: a throw withholds the sentence.
      // The app says nothing rather than something false; a path that wants to explain a failure sets the 8851 flag or
      // speaks for itself, as the queue's cap refusal does.
      var threw11213 = false;
      try { undoFn(); } catch (e) { threw11213 = true; }
      if (doneMsg && !libWriteRefused8851 && !threw11213) toast(doneMsg);'''

NOTE = """

## Round 11213 - an Undo whose work threw said it had worked

Every undo in the app runs inside `attachUndo9075`'s `try { undoFn(); } catch (e) {}`, and the line after it printed the
done message whether or not the work survived. Measured on main: `window.vpToastUndo('Pretend action', function () {
throw new Error(...) }, 'Pretend restored')`, Undo pressed, and the note read "Pretend restored" over a restore that
never happened. Round 8851 built the rule for a refused write - the sentence waits for the write's own answer - and a
throw is the same claim with no check.

The fix withholds the done sentence when the undo threw: the app says nothing rather than something false. A path that
wants to explain a failure still can, by setting round 8851's flag or speaking for itself, which is what the queue's cap
refusal does.

The guard carries the control in the same test: the same offer whose work does not throw still says so, so a fix that
silences every undo cannot pass. Failing first at `an undo whose work threw does not claim it worked: "Pretend
restored"`, passing with the fix.

Why this is not only a wording defect: every lane's undo callback sits inside that catch, so any restore that dies -
a missing helper, a store that refuses, a repaint that throws - reports success. It cost this lane a probe: round
11212's Clear upcoming guard called round 11210's helper, which was not on main yet, so the callback threw, and the app
said "Queue restored" while the store was untouched. The measurement read as "the fix did nothing" until the catch was
read.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11213: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if OLD in s:
        s = s.replace(OLD, NEW)
    elif 'threw11213' not in s:
        print('apply-11213: neither the old undo path nor the fix is in %s' % src, file=sys.stderr)
        return 3
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11213' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11213: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11213-an-undo-that-threw-does-not-say-it-worked.browser.cjs scripts/round-11213-apply.py scripts/round-11213-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())
