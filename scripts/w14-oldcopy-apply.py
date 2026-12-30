#!/usr/bin/env python3
"""Round NUM (w14): the old-copy signal sits where a person can see it, not only inside the collapsed Help section.

Measured on origin/main: with a newer build deployed and the page running the old one, the readiness check inside the
Help section paints "This copy is old. Check for updates." - and Help (#help) carries `sec-collapsed` by default, so a
person who never opens Help is never told their copy is old. The offline controls a person does reach (Check offline
readiness, Repair offline app) sit in the library section, on the page.

This round paints the same sentence, with the same words (no new string), into a row beside those controls, asked once
per load on the worker's own clock and silent when it cannot answer. The line inside Help keeps every other answer it
gives and does not repeat this one while the page row is on screen.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-old-copy-signal-is-on-the-page.browser.cjs' % NUM
TEMPLATE = 'scripts/w14-oldcopy-guard.tpl.cjs'

A_MARK = '      <details class="faq" id="storageCard298"><summary id="storageSum298">Manage app storage</summary><p class="hint" id="storageHint298"></p><div id="storageRows298"></div></details>\n'
N_MARK = A_MARK + (
    '      <p class="hint" id="vpOldCopyRow16097" role="status" hidden></p>\n'
    '      <div class="row" id="vpOldCopyChips16097" style="flex-wrap:wrap;gap:8px" hidden>'
    '<button class="chip" id="vpOldCopyCheck16097" type="button">Check for updates</button> '
    '<button class="chip" id="vpOldCopyDismiss16097" type="button">Dismiss</button></div>\n')

A_SAY = '''    function sayNewer13358(el, chip) {
      askNewer13358().then(function (newer) {
        if (newer !== true || !el) return;
        if (staleDismissed13266()) return;
        if ((el.textContent || "").trim()) return;   // the press found something else to say; that answer stands
        el.textContent = (window.T || function (x) { return x; })("This copy is old. Check for updates.");
        if (chip) chip.hidden = false;
      });
    }'''
N_SAY = '''    function sayNewer13358(el, chip) {
      askNewer13358().then(function (newer) {
        if (newer !== true) return;
        if (staleDismissed13266()) return;
        // Round %s (w14): the old-copy signal now also sits beside the offline controls, on the page and outside the
        // collapsed Help section - a person who never opens Help was never told their copy was old. When that row is
        // on screen the line inside Help does not repeat the same sentence.
        if (oldCopyRow16097(true)) return;
        if (!el) return;
        if ((el.textContent || "").trim()) return;   // the press found something else to say; that answer stands
        el.textContent = (window.T || function (x) { return x; })("This copy is old. Check for updates.");
        if (chip) chip.hidden = false;
      });
    }''' % NUM

A_AGE = '''      el.textContent = Tr("This copy is old. Check for updates.");
      if (chip) chip.hidden = false;'''
N_AGE = '''      if (oldCopyRow16097(true)) return;
      el.textContent = Tr("This copy is old. Check for updates.");
      if (chip) chip.hidden = false;'''

A_DISMISS = '''    var staleChip13266 = document.getElementById("offlineStaleDismiss13266");
    if (staleChip13266) staleChip13266.addEventListener("click", function () {
      try { var b = staleBuild13266(); if (b) localStorage.setItem(STALE_KEY13266, b); } catch (e) {}
      staleChip13266.hidden = true;
      var el = document.getElementById("offlineWhy13206");
      if (el) el.textContent = "";
    });'''
N_DISMISS = A_DISMISS + '''

    // Round %s (w14): the old-copy signal was only ever painted into #offlineWhy13206, which lives in the Help section,
    // and Help is collapsed by default - so the one place that knew the copy was old was the one place a person does
    // not look. The same sentence now also paints beside the offline controls on the page (the row this round adds),
    // asked once per load through the same bounded question the Help line asks, and silent when it cannot answer.
    // No new words: the sentence and both chips already carry their Hindi and Gujarati rows.
    function oldCopyRow16097(show) {
      var row = document.getElementById("vpOldCopyRow16097"), chips = document.getElementById("vpOldCopyChips16097");
      if (!row || !chips) return false;
      if (!show) { row.hidden = true; chips.hidden = true; return false; }
      if (staleDismissed13266()) return false;
      var Tr = window.T || function (x) { return x; };
      row.textContent = Tr("This copy is old. Check for updates.");
      var c1 = document.getElementById("vpOldCopyCheck16097"), c2 = document.getElementById("vpOldCopyDismiss16097");
      if (c1) c1.textContent = Tr("Check for updates");
      if (c2) c2.textContent = Tr("Dismiss");
      row.hidden = false; chips.hidden = false;
      return true;
    }
    window.__vpOldCopyRow16097 = oldCopyRow16097;
    var oldCopyCheck16097 = document.getElementById("vpOldCopyCheck16097");
    if (oldCopyCheck16097) oldCopyCheck16097.addEventListener("click", function () {
      // The app keeps the check in one place; this row opens that place and presses the control there, so the answer
      // is on screen beside the control that asked rather than in a sentence with no check behind it.
      try { if (window.vpExpandSection) window.vpExpandSection("help"); } catch (e) {}
      var b = document.getElementById("updateCheckBtn");
      if (!b) return;
      try { b.scrollIntoView({ block: "center" }); } catch (e) {}
      b.click();
    });
    var oldCopyDismiss16097 = document.getElementById("vpOldCopyDismiss16097");
    if (oldCopyDismiss16097) oldCopyDismiss16097.addEventListener("click", function () {
      try { var b = staleBuild13266(); if (b) localStorage.setItem(STALE_KEY13266, b); } catch (e) {}
      oldCopyRow16097(false);
      var el = document.getElementById("offlineWhy13206");
      if (el) el.textContent = "";
    });
    oldCopyRow16097(false);
    function askOldCopyWhenReady16097() {
      var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!sw) {
        if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
          navigator.serviceWorker.addEventListener("controllerchange", function () {
            setTimeout(function () { sayNewer13358(null, null); }, 800);
          }, { once: true });
        }
        return;
      }
      setTimeout(function () { sayNewer13358(null, null); }, 1500);
    }
    askOldCopyWhenReady16097();''' % NUM


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_index():
    s = read('index.html')
    for name, anchor in (('storage card', A_MARK), ('sayNewer13358', A_SAY), ('age branch', A_AGE), ('dismiss listener', A_DISMISS)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, name, s.count(anchor)))
    s = (s.replace(A_MARK, N_MARK, 1).replace(A_SAY, N_SAY, 1)
          .replace(A_AGE, N_AGE, 1).replace(A_DISMISS, N_DISMISS, 1))
    write('index.html', s)
    return 'index.html'


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    g = read(TEMPLATE).replace('%NUM%', NUM)
    write(GUARD, g)
    patch_index()
    print('round %s: index.html patched, guard written' % NUM)
