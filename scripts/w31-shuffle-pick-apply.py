"""Round <N> (w31): Shuffle play keeps its pick in the note even when the row has a resume point.

Measured on the tip at 390x844 with three queue rows, Math.random stubbed to 0:
 - rows with no resume point (t=0): the click said "Shuffle play: queue video 0" - the pick is announced.
 - rows with a resume point (t=600): the same click showed only "Started 10 seconds early to jog your memory -
   press Alt+Z to undo" and the pick never reached the screen (a MutationObserver on #vpToast saw that one text only).
The chip's own comment says it "toasts what it picked", so with a resume point the announcement is lost: the queue row's
load path raises its own toastUndo for the resume and it replaces the pick's toast in the same slot.

Two changes, both in the main bundle:
 1. the shuffle handler remembers which row it picked and under what name, on window, right before playQueueAt;
 2. the resume toast, when the row it is loading is that picked row, speaks the pick first ("Shuffle play: <name> ·")
   and keeps its own Undo; the remembered pick is cleared as that load finishes, so no later resume can borrow it.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'shufflePickNoticeTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-shuffle-play-keeps-its-pick-in-the-note.browser.cjs'
TEMPLATE = 'scripts/w31-shuffle-pick-guard.tpl.cjs'

A_ONE = '''    /* Round 12856 (playlists lane): the announcements printed the stored title, so a renamed video was announced by its old name. */ toast(T("Shuffle play: ") + (customName480(lib.queue[idx].id) || lib.queue[idx].title || lib.queue[idx].id));
    playQueueAt(idx);'''

N_ONE = '''    /* Round {N} (w31): the pick's note was replaced in the same toast slot whenever the picked row carried a resume
       point, because the row's own load raises "Started 10 seconds early to jog your memory" - measured at 390x844 with
       t=600: the click never showed which video the dice chose. The pick is remembered here and spoken by that note.
       shufflePickNoticeTODAY */
    var pickNameSH{N} = customName480(lib.queue[idx].id) || lib.queue[idx].title || lib.queue[idx].id;
    window.__vpShufflePick{N} = { id: lib.queue[idx].id, name: pickNameSH{N} };
    toast(T("Shuffle play: ") + pickNameSH{N});
    playQueueAt(idx);'''.replace('{N}', NUM)

A_TWO = '''      var exactSpot = rwExact;
      toastUndo(T("Started 10 seconds early to jog your memory"), function () { manualSeek(exactSpot); });
    }
    rwExact = 0;'''

N_TWO = '''      var exactSpot = rwExact;
      /* Round {N} (w31): a shuffled row that carries a resume point raised this note over the pick's own, so the person
         never learned which video the dice chose. The pick speaks first and the Undo stays the resume's own.
         shufflePickNoticeTODAY */
      var pickLineSH{N} = "";
      var pkSH{N} = window.__vpShufflePick{N};
      if (pkSH{N} && queueId8965 && pkSH{N}.id === queueId8965) { pickLineSH{N} = T("Shuffle play: ") + pkSH{N}.name + " \\u00b7 "; }
      toastUndo(pickLineSH{N} + T("Started 10 seconds early to jog your memory"), function () { manualSeek(exactSpot); });
    }
    window.__vpShufflePick{N} = null;
    rwExact = 0;'''.replace('{N}', NUM)


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round ' + str(NUM) + ': index.html names no app-1 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round ' + str(NUM) + ': index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round ' + str(NUM) + ': ' + old + ' already carries this round - nothing to do')
        return old, old
    for label, a, r in (('the shuffle pick', A_ONE, N_ONE), ('the resume note', A_TWO, N_TWO)):
        if s.count(a) != 1:
            raise SystemExit('round ' + str(NUM) + ': ' + label + ' anchor appears ' + str(s.count(a)) + ' times')
        s = s.replace(a, r, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="' + old + '"', 'src="' + name + '"'))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append((name + ' ' + name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', str(NUM)):
        raise SystemExit('round ' + str(NUM) + ': set VP_NUM to the claimed number')
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', str(NUM)))
    print('round ' + str(NUM) + ': ' + old + ' -> ' + new + ', guard ' + GUARD)
