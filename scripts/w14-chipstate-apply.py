#!/usr/bin/env python3
"""Round NUM (w14): the update-check chip's name follows its state, and in the ready state it offers the reload.

Measured on origin/main with the chip pressed three ways (390 wide, probe /downloads/w14-probe-chipstates.cjs):

    checking    chip "Check for updates"  disabled, aria-busy=true   "Checking for an update..."
    ready       chip "Check for updates"  enabled                   "A new version is ready - reload the page to use it."
    failed      chip "Check for updates"  enabled                   "Could not check. Try again."

Every sentence is true. The chip's own name never moves: it says "Check for updates" while it is checking, and it still
says it when the sentence beside it asks for a reload - so the one control on that row offers a check while the words ask
for something else. The label now follows the state, in the app's own words and with no new string: "Checking for an
update..." while the check runs, "Reload now" when a new build is ready (and pressing it does the reload, writing the same
record the note's own chip writes), and "Check for updates" whenever pressing it would check again.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-update-chip-says-what-it-is-doing.browser.cjs' % NUM
TEMPLATE = 'scripts/w14-chipstate-guard.tpl.cjs'

A_PAINT = '''    function uPaint() { uBtn.textContent = T("Check for updates"); }'''
N_PAINT = '''    // Round %s (w14): the chip's own name never moved - it said "Check for updates" while it was checking, and it still
    // said it when the sentence beside it asked for a reload, so the one control on the row offered a check while the
    // words asked for something else. The label follows the state now, in the app's own words: "Checking for an update..."
    // while the check runs, "Reload now" when a new build is ready (and pressing it reloads), and "Check for updates"
    // whenever pressing it would check again. No new string.
    var uState = "idle";
    function uPaint() {
      uBtn.textContent = T(uState === "checking" ? "Checking for an update..." : (uState === "ready" ? "Reload now" : "Check for updates"));
    }''' % NUM

A_PRESS = '''    uBtn.addEventListener("click", function () {
      if (!("serviceWorker" in navigator) || location.protocol !== "https:") {'''
N_PRESS = '''    uBtn.addEventListener("click", function () {
      // Round %s (w14): the label says what the press does, so the press does it. The record is the one the note's own
      // "Reload now" chip writes, so a reload that comes back on the same build is still answered honestly.
      if (uState === "ready") {
        try { sessionStorage.setItem("vp-update-reload.v1", JSON.stringify({ scripts: (window.__vpAppScripts13147 ? window.__vpAppScripts13147() : []), at: Date.now() })); } catch (e) {}
        location.reload();
        return;
      }
      if (!("serviceWorker" in navigator) || location.protocol !== "https:") {''' % NUM

A_BUSY = '''      uBtn.disabled = true; uBtn.setAttribute("aria-busy", "true");'''
N_BUSY = '''      uBtn.disabled = true; uBtn.setAttribute("aria-busy", "true");
      uState = "checking"; uPaint();'''

A_DONE = '''      clearTimeout(abortTimer); uBtn.disabled = false; uBtn.removeAttribute("aria-busy");'''
N_DONE = '''      clearTimeout(abortTimer); uBtn.disabled = false; uBtn.removeAttribute("aria-busy");
      // Round %s (w14): the label follows the answer - "Reload now" when the sentence asks for a reload, the chip's own
      // name whenever pressing it would check again.
      uState = (t === T("A new version is ready - reload the page to use it.")) ? "ready" : "idle";
      uPaint();''' % NUM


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
    for name, anchor, new in (('uPaint', A_PAINT, N_PAINT), ('press start', A_PRESS, N_PRESS),
                              ('busy line', A_BUSY, N_BUSY), ('uDone', A_DONE, N_DONE)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, name, s.count(anchor)))
    s = (s.replace(A_PAINT, N_PAINT, 1).replace(A_PRESS, N_PRESS, 1)
          .replace(A_BUSY, N_BUSY, 1).replace(A_DONE, N_DONE, 1))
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
