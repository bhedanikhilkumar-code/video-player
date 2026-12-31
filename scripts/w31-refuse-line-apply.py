"""Round <N> (w31): a refused file keeps its own sentence on the player line.

Measured on the tip at 390x844: a batch of [good, empty, good] with the empty file picked in the middle of the batch
(the "previous only" state) sometimes showed two different explanations for the same file - the recovery card said
"This file is empty (0 bytes). Choose another file or Previous file." while the player line said "This file could not
be played. Try a format your browser supports or choose Previous file." Seen once in two runs, and again on a lander's
re-apply, so it is a race and not a fixed state.

Cause: the pick path paints the refusal sentence on both surfaces, and the local player's play() rejection writes the
generic could-not-play sentence over the player line when it lands afterwards (app-3, localPlay()'s catch). The
rejection has nothing to add: the refusal already said what is wrong with the file and which way the person can step.

Two changes, both in the local-player bundle:
 1. the refusal paint remembers, on the player element, which source it refused;
 2. the play() rejection leaves the player line alone when it is that same refused source.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'refusedLineKeepsTODAY'
NUM = os.environ.get('VP_ROUND_NUMBER') or os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-a-refused-file-keeps-its-own-sentence.browser.cjs'
TEMPLATE = 'scripts/w31-refuse-line-guard.tpl.cjs'

A_ONE = '''    setFailMsg5553(empty5548?window.__vpEmptyFileLine8660():notMedia5548?window.__vpNotMediaLine8660():stopped5562?window.__vpStoppedFileLine8661():window.__vpCouldNotPlayFile8669());'''

N_ONE = A_ONE + '''
    /* Round {N} (w31): the play() rejection used to write the generic could-not-play sentence over this one, so the
       same file was explained two ways - the card said it is empty, the player line said its format is unsupported.
       The refused source is remembered here and the rejection below leaves the line alone for it.
       refusedLineKeepsTODAY */
    try {{ vid.dataset.refuse5548 = (empty5548 || notMedia5548) ? src5551 : ""; }} catch (eRefuse{N}) {{}}'''.replace('{N}', NUM)

A_TWO = '''      if(request!==localPlayRequest445||source!==curUrl||vid.getAttribute("src")!==source||vid.hidden||!vid.paused||(error&&error.name==="AbortError"))return;'''

N_TWO = A_TWO + '''
      /* Round {N} (w31): the file on screen was refused a moment ago and both surfaces already say why - a rejection
         that arrives after that must not replace the sentence with the generic one. refusedLineKeepsTODAY */
      if(vid.dataset.refuse5548&&vid.dataset.refuse5548===source){{delete vid.dataset.refuse5548;return;}}'''.replace('{N}', NUM)


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-3\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round ' + str(NUM) + ': index.html names no app-3 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round ' + str(NUM) + ': index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round ' + str(NUM) + ': ' + old + ' already carries this round - nothing to do')
        return old, old
    for label, a, r in (('the refusal paint', A_ONE, N_ONE), ('the play() rejection', A_TWO, N_TWO)):
        if s.count(a) != 1:
            raise SystemExit('round ' + str(NUM) + ': ' + label + ' anchor appears ' + str(s.count(a)) + ' times')
        s = s.replace(a, r, 1)
    data = s.encode('utf-8')
    name = 'app-3.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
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
        raise SystemExit('round ' + str(NUM) + ': set VP_ROUND_NUMBER to the claimed number')
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', str(NUM)))
    print('round ' + str(NUM) + ': ' + old + ' -> ' + new + ', guard ' + GUARD)
