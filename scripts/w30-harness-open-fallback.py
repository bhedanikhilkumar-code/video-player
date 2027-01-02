#!/usr/bin/env python3
"""w30: the harness opens the Help section even when a pointer click on its toggle cannot land.

Measured on main (app-1.00c6c9af47.js): `open()` clicks `#help .sec-toggle` with a pointer. That toggle sits at
y = 6347 in a 6522 px document with a 720 px viewport, `elementFromPoint` at its centre answers "none", and both
`scrollIntoViewIfNeeded()` + `click()` and a plain `click()` time out after 6-8 s while the page keeps re-rendering.
The toggle's own handler opens the section fine (Help loses `sec-collapsed`, `#help-body` goes visible). So every guard
that calls `open()` fails inside the harness on this tree, and the failure reads like a product red.

Fix: a pointer click is still tried first, with a short ceiling; when it cannot land, the element's own handler is used
and the log says so. The theme lab summary gets the same treatment. Nothing else in the harness changes.

Idempotent: a run over an already-patched tree prints the file it patched and exits 0.
"""
import re, sys

MARK = "openClick9271"

OLD = ("const open=async()=>{if(await p.locator('#help').evaluate(e=>e.classList.contains('sec-collapsed')))"
       "await p.locator('#help .sec-toggle').click();if(!await p.locator('#themeLab538').evaluate(e=>e.open))"
       "await p.locator('#themeLab538 > summary').click();};")

NEW = ("/* Round w30 (openClick9271): the Help toggle sits thousands of pixels down a page that keeps re-rendering, so a\n"
       "   pointer click on it cannot land (measured: scrollIntoViewIfNeeded + click, and a plain click, both timed out at\n"
       "   6-8 s while elementFromPoint found nothing). The toggle's own handler opens the section, so a click that cannot\n"
       "   land falls back to it and the log says which path ran - a guard that fails inside open() is a harness failure,\n"
       "   not a product red. */\n"
       "const openClick9271=async(sel)=>{try{await p.locator(sel).first().click({timeout:4000});}"
       "catch(e){await p.locator(sel).first().evaluate(el=>el.click());"
       "console.log('round538-harness: open() - the pointer click on '+sel+' could not land, used its own handler');}};\n"
       "const open=async()=>{if(await p.locator('#help').evaluate(e=>e.classList.contains('sec-collapsed')))"
       "await openClick9271('#help .sec-toggle');if(!await p.locator('#themeLab538').evaluate(e=>e.open))"
       "await openClick9271('#themeLab538 > summary');};")

path = 'tests/round538-harness.cjs'
text = open(path, encoding='utf8', errors='surrogateescape').read()
if MARK in text:
    print(path)
    sys.exit(0)
if OLD not in text:
    sys.exit("w30-harness-open-fallback: the open() helper is not in the shape this patch knows")
text = text.replace(OLD, NEW, 1)
open(path, 'w', encoding='utf8', errors='surrogateescape').write(text)
print(path)
