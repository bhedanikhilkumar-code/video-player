#!/usr/bin/env python3
"""Round w30, fifth round: a removed queue row keeps the caret in the queue.

Run from the tree root on a base that already carries the third w30 round. It edits app-2 in place; the prep then
relinks it (scripts/vp-relink.cjs).

Three edits to the download queue's render (qRender):
  1. the focused row's index is remembered, so a row that is taken away can hand the caret to the row that took its place;
  2. a queue-head chip is remembered too (Clear, Clear finished, Retry failed, Start are hidden by the same render);
  3. after the swap, a caret that fell to BODY is put back inside the card.
"""
import glob
import sys

files = [f for f in glob.glob('app-2.*.js') if 'w30' not in f] or glob.glob('app-2.*.js')
if len(files) != 1:
    sys.exit('w30-caret-apply: expected one app-2 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

E1_OLD = '      if (qLiN && qLiN.__qid != null) qFocusN = { id: qLiN.__qid, kind: qActN.getAttribute("data-qkind") || "" };'
E1_NEW = ('      if (qLiN && qLiN.__qid != null) qFocusN = { id: qLiN.__qid, kind: qActN.getAttribute("data-qkind") || "",\n'
          '        ix: Array.prototype.indexOf.call(qEl.children, qLiN) };')

E2_OLD = '''      if (qLiN && qLiN.__qid != null) qFocusN = { id: qLiN.__qid, kind: qActN.getAttribute("data-qkind") || "",
        ix: Array.prototype.indexOf.call(qEl.children, qLiN) };
    }
    var qKeptN = {};'''
E2_NEW = '''      if (qLiN && qLiN.__qid != null) qFocusN = { id: qLiN.__qid, kind: qActN.getAttribute("data-qkind") || "",
        ix: Array.prototype.indexOf.call(qEl.children, qLiN) };
    }
    /* Round w30: a queue-head chip can go as well. Clear, Clear finished, Retry failed and Start are hidden by the same
       render that changes the list, and a control that becomes hidden does not keep the caret - it fell to BODY, the top
       of the document. The head is remembered here so the caret can be put back inside this card afterwards. */
    var qHeadActW30 = (qActN && qActN !== document.body && !qFocusN && qWrap && qWrap.contains(qActN)) ? qActN : null;
    var qKeptN = {};'''

E3_OLD = """    if (typeof qTxtRender === "function") qTxtRender();
    qSave922();
  }"""
E3_NEW = """    if (typeof qTxtRender === "function") qTxtRender();
    /* Round w30: two ways the caret was left with nowhere to go - the row it was on was taken away (Remove, Clear,
       Clear finished, the batch drain), or the head chip it was on was hidden by this render. Either way it fell to
       BODY, so a person reading the queue with a keyboard was back at the top of the page and had to tab through the
       whole document to find the queue again. The caret now stays in the card: the row that took the removed row's
       place, else the queue's own heading, else the card's heading. Nothing here adds a tab stop. This runs after the
       head's own render, because that is what hides the chip the caret may be standing on. */
    var qLostW30 = !!(qActN && qActN !== document.body && (document.activeElement === document.body || !document.activeElement));
    if (qLostW30) {
      var qBackW30 = null;
      if (qFocusN && qEl.children.length) qBackW30 = qEl.children[Math.min(qFocusN.ix || 0, qEl.children.length - 1)];
      if (!qBackW30 && !qWrap.hidden) {
        var qHeadElW30 = document.getElementById("lhDlQ");
        if (qHeadElW30) { if (!qHeadElW30.hasAttribute("tabindex")) qHeadElW30.setAttribute("tabindex", "-1"); qBackW30 = qHeadElW30; }
      }
      if (!qBackW30) {
        var qCardW30 = document.getElementById("dlHeading");
        if (qCardW30) { if (!qCardW30.hasAttribute("tabindex")) qCardW30.setAttribute("tabindex", "-1"); qBackW30 = qCardW30; }
      }
      if (qBackW30) qBackW30.focus();
    }
    qSave922();
  }"""

for old, new, tag in ((E1_OLD, E1_NEW, 'E1'), (E2_OLD, E2_NEW, 'E2'), (E3_OLD, E3_NEW, 'E3')):
    if old not in s:
        sys.exit('w30-caret-apply: %s did not match - the bundle moved' % tag)
    s = s.replace(old, new, 1)

open(path, 'w', encoding='utf-8').write(s)
print('w30-caret-apply: edited %s' % path)
