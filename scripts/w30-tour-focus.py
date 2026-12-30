#!/usr/bin/env python3
"""Round w30, eleventh round: the tour hands focus to the app, not to the page body.

Run from the tree root. It edits index.html in place; the prep then relinks the bundle.

The tour is the first thing a new person meets and it says it puts focus back where it was. On a first visit "where it was"
is the page body, because nothing had focus when the tour opened - so a keyboard user who dismisses it with Escape (or Skip,
or a tap on the card's backdrop) lands on the body and the next Tab starts again at the top of a page with 790 stops. The
app already has the shape for this elsewhere (the install banner focuses itself when it has no opener); the tour now hands
focus to the link box it just told the person to use.
"""
import sys

OLD = ('    document.removeEventListener("keydown", onKey, true);\n'
       '    if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }\n')
NEW = ('    document.removeEventListener("keydown", onKey, true);\n'
       '    /* Round w30 (tour focus): on a first visit there is no opener - prevFocus is the page body - so dismissing the tour\n'
       '       dropped focus on the floor and the next Tab started again at the top of the page. When there is no real opener the\n'
       '       tour hands focus to the link box it just pointed at, which is the first thing it asks the person to use. */\n'
       '    var backW30 = (prevFocus && prevFocus.focus && prevFocus !== document.body && prevFocus !== document.documentElement)\n'
       '      ? prevFocus : document.getElementById("linkInput");\n'
       '    if (backW30 && backW30.focus) { try { backW30.focus(); } catch (e) {} }\n')

s = open('index.html', encoding='utf-8').read()
if 'backW30' in s:
    print('w30-tour-focus: index.html already carries the repair')
    raise SystemExit(0)
if s.count(OLD) != 1:
    sys.exit('w30-tour-focus: the anchor matched %d times - the page moved' % s.count(OLD))
open('index.html', 'w', encoding='utf-8').write(s.replace(OLD, NEW, 1))
print('w30-tour-focus: index.html edited')
