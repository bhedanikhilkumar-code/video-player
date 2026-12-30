#!/usr/bin/env python3
"""Round w30, fourth round: the download line counts up, the announcement does not.

Run from the tree root on a base that already carries the third w30 round (the batch counts what arrived). It edits
app-2 in place; the prep then relinks it (scripts/vp-relink.cjs).

Two edits:
  1. the poll handler's statusEl write becomes a call to w30Progress(...);
  2. w30Progress is defined next to runTask: the visible line keeps the fine percentage, inside a span the accessibility
     tree does not carry, so the live region's sentence changes once instead of once per poll.
"""
import glob
import sys

START = 'statusEl.textContent = (kind === "mp3" ?'
END = '+ p + "%";'

HELPER = '''function w30Progress(el, prefix, p) {
    /* Round w30: the visible line counts up on every poll; the announcement does not. The percentage rides in a span
       the accessibility tree does not carry, so a screen reader hears the sentence once when the work starts - before
       this, every poll wrote a new percentage into the live line (measured: 20%, 40%, 60%, 80% for a five-poll
       download), which is the noise the queue's own region already refuses to make. */
    var pct = Math.max(0, Math.min(100, Math.round(p || 0))) + "%";
    var span = el.querySelector("#dlPctW30");
    if (!span || el.getAttribute("data-w30p") !== prefix) {
      el.setAttribute("data-w30p", prefix);
      el.innerHTML = String(prefix).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        + '<span id="dlPctW30" aria-hidden="true">' + pct + "</span>";
      return;
    }
    if (span.textContent !== pct) span.textContent = pct;
  }
  function runTask(body, onProg, onWake, onPost, onWait, onStart) {'''


def main():
    files = [f for f in glob.glob('app-2.*.js') if 'w30Progress' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w30-progress-apply: expected one app-2 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    i = text.find(START)
    if i < 0 or text.count(START) != 1:
        sys.exit('w30-progress-apply: the poll write is not where this round expects it (%d)' % text.count(START))
    j = text.find(END, i)
    if j < 0:
        sys.exit('w30-progress-apply: the poll write does not end with %r' % END)
    expr = text[i + len('statusEl.textContent = '):j]
    text = text[:i] + 'w30Progress(statusEl, ' + expr + ', p);' + text[j + len(END):]
    anchor = 'function runTask(body, onProg, onWake, onPost, onWait, onStart) {'
    if text.count(anchor) != 1:
        sys.exit('w30-progress-apply: runTask is not where this round expects it')
    text = text.replace(anchor, HELPER, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w30-progress-apply: patched ' + path)


if __name__ == '__main__':
    main()
