#!/usr/bin/env python3
"""Round NUM (w14): the storage line names the bytes the app can count, and says when the browser will not report the rest.

Measured on origin/main `1dc5ce782`, 390 wide, probe /downloads/w14-probe-storeestimate.cjs. Normal: "App data on this
device: 4.1 KB · offline app and pictures: 27.2 MB · saved files and frames: 2.0 MB · other browser storage for this site:
216 KB" (the browser's own usage 30,886,469 bytes - true). With navigator.storage.estimate refusing to answer, the same
device reads "App data on this device: 4.1 KB" while the shelf card beside it reads "Offline files: 1 · 2.0 MB of 250 MB".

The shelf and the gallery publish their own totals (window.__vpShelfBytes432, window.__vpFramesBytes285) and need nothing
from the browser, so those bytes are named either way; when the estimate cannot be had, the line says so instead of
reading as the whole total. One new sentence, with its Hindi and Gujarati rows.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-storage-line-names-what-the-app-can-count.browser.cjs' % NUM
TEMPLATE = 'scripts/w14-storeline-guard.tpl.cjs'

A = '''    el.textContent = T("App data on this device: {size}").replace("{size}", size);
    el.setAttribute("aria-label", T("How much storage this app uses on this device"));'''
N = '''    el.textContent = T("App data on this device: {size}").replace("{size}", size);
    el.setAttribute("aria-label", T("How much storage this app uses on this device"));
    // Round %s (w14): the shelf and the gallery publish their own byte totals and need nothing from the browser, so the
    // line can name them whether or not the estimate answers. Measured with estimate() refusing: this line read "App data
    // on this device: 4.1 KB" while the shelf card beside it read "Offline files: 1 \\u00b7 2.0 MB of 250 MB" - the one
    // number a person checks before clearing something, seven thousand times low, with nothing to say why. A browser that
    // will not report the rest now says so instead of the line reading as the whole total.
    function dataSizeOwn16000() {
      var own16000 = (Number(window.__vpShelfBytes432) || 0) + (Number(window.__vpFramesBytes285) || 0);
      if (own16000 > 0) el.textContent = T("App data on this device: {size}").replace("{size}", size) + " \\u00b7 " + T("saved files and frames: {size}").replace("{size}", fmt8127(own16000));
      el.textContent += " \\u00b7 " + T("The browser would not report the rest of its storage.");
    }
    if (window.vpTrAdd) window.vpTrAdd({ "The browser would not report the rest of its storage.": ["\\u092c\\u094d\\u0930\\u093e\\u0909\\u091c\\u093c\\u0930 \\u0928\\u0947 \\u092c\\u093e\\u0915\\u0940 \\u0938\\u094d\\u091f\\u094b\\u0930\\u0947\\u091c \\u0915\\u0940 \\u091c\\u093e\\u0928\\u0915\\u093e\\u0930\\u0940 \\u0928\\u0939\\u0940\\u0902 \\u0926\\u0940.", "\\u0aac\\u0acd\\u0ab0\\u0abe\\u0a89\\u0a9d\\u0ab0\\u0ac7 \\u0aac\\u0abe\\u0a95\\u0ac0\\u0aa8\\u0ac0 \\u0ab8\\u0acd\\u0a9f\\u0acb\\u0ab0\\u0ac7\\u0a9c\\u0aa8\\u0ac0 \\u0aae\\u0abe\\u0ab9\\u0abf\\u0aa4\\u0ac0 \\u0a86\\u0aaa\\u0ac0 \\u0aa8\\u0aa5\\u0ac0."] });
    // One extra read, only to answer the case where the browser refuses: the main read below is a long callback and does
    // not need to be restructured for this, and estimate() is a cheap read.
    if (navigator.storage && navigator.storage.estimate) {
      try { navigator.storage.estimate().then(function () {}, function () { dataSizeOwn16000(); }); } catch (e) { dataSizeOwn16000(); }
    } else { dataSizeOwn16000(); }''' % NUM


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
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    if s.count(A) != 1:
        raise SystemExit('round %s: the storage-line anchor appears %d times' % (NUM, s.count(A)))
    s = s.replace(A, N, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
