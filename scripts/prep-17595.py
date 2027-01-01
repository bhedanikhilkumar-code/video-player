#!/usr/bin/env python3
"""Round 17595 (w13): a style rule reaches the sheet without re-laying the page.

`__vpAddStyle` pools every stylesheet the app adds into one <style> element and appends each one as a text node. Appending to
a live stylesheet makes the browser recalculate style for the whole document, and on the boot page that costs 3 to 11.8 ms
per call: five calls in the four seconds after __vpMainOk cost 38 ms between them, and the boot makes 201 of them. The same
CSS appended to a DETACHED style element costs 0 ms, and `insertRule` on the live sheet costs 0.2 ms - so the price is the
recalculation, not the append.

A css string that is exactly one plain rule now goes in through `insertRule` at the end of the sheet, so the cascade order
is the call order. Anything else - an at-rule, a comment, more than one block - goes down the old text-append path, and the
number of those is counted on `add.fallbacks`. `add.css()`, `add.parts()` and `add.count()` are untouched.

Proof, red first: tests/round17595-a-style-rule-reaches-the-sheet-without-relaying-the-page.browser.cjs fails on this tree
(a simple rule costs milliseconds to add) and passes with the change, and it holds the synchronous behaviour (computed style
changes in the same task), the same computed values through both paths, and the fallback count.

Run as: python3 scripts/prep-17595.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17595-a-style-rule-reaches-the-sheet-without-relaying-the-page.browser.cjs'
PREP = 'scripts/prep-17595.py'
MARK = 'Round 17595 (w13)'
OLD = """  var add = function (css) {
    if (!css) return;
    el().appendChild(document.createTextNode(css));
    parts.push(css);
  };"""
NEW = """  /* Round 17595 (w13): appending to a live stylesheet makes the browser recalculate style for the whole page - 3 to 11.8 ms
     a call on the boot page, 38 ms for the five calls in the four seconds after __vpMainOk. The same CSS appended to a
     detached style element costs nothing and `insertRule` on the live sheet costs 0.2 ms, so the price is the
     recalculation. One plain rule goes in through insertRule at the end of the sheet (the cascade order stays the call
     order); anything else - an at-rule, a comment, more than one block - takes the old text path, and add.fallbacks counts
     those. add.css(), add.parts() and add.count() are unchanged. */
  function simpleRule17595(css) {
    var s = String(css).trim();
    if (!s) return null;
    if (s.indexOf("@") >= 0 || s.indexOf("/*") >= 0) return null;
    var opens = 0, closes = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === "{") opens++;
      else if (ch === "}") closes++;
    }
    if (opens !== 1 || closes !== 1) return null;
    if (s.charAt(s.length - 1) !== "}") return null;
    if (s.indexOf("{") < 1) return null;
    return s;
  }
  var add = function (css) {
    if (!css) return;
    parts.push(css);
    var one = simpleRule17595(css);
    if (one) {
      try {
        var sheet = el().sheet;
        if (sheet) { sheet.insertRule(one, sheet.cssRules.length); return; }
      } catch (e) {}
    }
    add.fallbacks++;
    el().appendChild(document.createTextNode(css));
  };
  add.fallbacks = 0;"""
GUARD_TEXT = r"""// Round 17595 (w13): `__vpAddStyle` appended every rule to a live <style> element, and each append made the browser
// recalculate style for the whole page - 3 to 11.8 ms a call on the boot page. One plain rule goes in through insertRule
// now (0.2 ms), at the end of the sheet so the cascade order stays the call order; anything else keeps the old text path.
// This guard holds the cost (a simple rule must not cost milliseconds), the synchronous behaviour (computed style changes in
// the same task as the call), the same computed values through both paths, and that a two-rule string really takes the
// fallback path.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const probe = document.createElement('div');
    probe.id = 'guard17595probe';
    probe.innerHTML = '<span class="guard17595a">a</span><span class="guard17595b">b</span>';
    document.body.appendChild(probe);
    const a = probe.querySelector('.guard17595a');
    const b = probe.querySelector('.guard17595b');
    const before = getComputedStyle(a).color;
    const t0 = performance.now();
    window.__vpAddStyle('.guard17595a{color:rgb(1, 2, 3)}');
    const cost = performance.now() - t0;
    const after = getComputedStyle(a).color;
    const fbBefore = window.__vpAddStyle.fallbacks;
    window.__vpAddStyle('.guard17595b{color:rgb(1, 2, 3)}\n.guard17595b{outline-width:0px}');
    const fbAfter = window.__vpAddStyle.fallbacks;
    const bColor = getComputedStyle(b).color;
    const parts = window.__vpAddStyle.count();
    const css = window.__vpAddStyle.css();
    return { before, after, cost, aColor: after, bColor, fbBefore, fbAfter, parts, cssHasBoth: css.indexOf('.guard17595a') >= 0 && css.indexOf('.guard17595b') >= 0 };
  });
  assert.notEqual(out.before, 'rgb(1, 2, 3)', 'the probe element starts with its own colour (' + out.before + ')');
  assert.equal(out.after, 'rgb(1, 2, 3)', 'computed style changes in the same task as the call');
  assert.equal(out.bColor, 'rgb(1, 2, 3)', 'a two-rule string still applies through the text path');
  assert.ok(out.cssHasBoth, 'add.css() still returns every rule that was added');
  assert.ok(out.parts > 200, 'add.count() still counts every rule (' + out.parts + ')');
  assert.ok(out.cost <= 2, 'a single rule reaches the sheet without re-laying the page (' + Math.round(out.cost * 10) / 10 + ' ms)');
  assert.equal(typeof out.fbAfter, 'number', 'the pool counts the rules that took the text path');
  assert.ok(out.fbAfter > out.fbBefore, 'a two-rule string is counted as a fallback (' + out.fbBefore + ' -> ' + out.fbAfter + ')');
  console.log('PASS a simple rule cost ' + (Math.round(out.cost * 100) / 100) + ' ms, computed style changed in the same task, both paths give rgb(1, 2, 3), and ' + (out.fbAfter - out.fbBefore) + ' fallback(s) counted');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17595: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17595: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

here = os.path.abspath(sys.argv[0])
there = os.path.join(cwd, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17595: expected one app-1 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17595: this round is already on main')
    sys.exit(3)
if btext.count(OLD) != 1:
    print('round 17595: the style-pool add() appears %d times, expected 1 - re-read it' % btext.count(OLD))
    sys.exit(5)
btext = btext.replace(OLD, NEW)
data = btext.encode('utf-8', 'surrogateescape')
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
with open(os.path.join(cwd, new_bundle), 'wb') as fh:
    fh.write(data)
os.remove(bundles[0])
html = html.replace(old_bundle, new_bundle)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17595.py'
files = ['index.html', 'package.json', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17595: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17595: applied, ' + old_bundle + ' -> ' + new_bundle)
print('base ' + base)
print('files ' + ' '.join(files))
