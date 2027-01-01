#!/usr/bin/env python3
"""Round 17578 (w13): the hidden-host pass sweeps when something changed, not once a second.

The pass that stops a hidden host from hiding drawn, focusable controls sweeps the whole document once a second, forever:
`[aria-hidden="true"]`, then a querySelectorAll for the focusable controls inside every host, then a bounding-rect read for
each until one is drawn. Measured on the boot page, four idle seconds cost 4 sweeps and 8 rect reads, and every one of those
rect reads forces layout - the profile put 65 ms in `getBoundingClientRect` from `drawn`.

A host can only become drawn when something changed: a class or style attribute, a node arriving or leaving, a `<style>`
rule's text, or the viewport. The observer now also sees `hidden` and character data, and a changed `<style>` text runs one
sweep; a resize or a visibility change runs one; the one-second interval becomes a thirty-second backstop for what none of
those can see (a font or image arriving and re-laying the page).

Proof, red first: tests/round17578-the-hidden-host-sweep-runs-when-something-changed.browser.cjs fails on this tree (four
idle sweeps in four seconds) and passes with the change, and it holds each trigger separately - a class/style change, a
`<style>` text change, and a resize all repair the host that became drawn.

Run as: python3 scripts/prep-17578.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17578-the-hidden-host-sweep-runs-when-something-changed.browser.cjs'
PREP = 'scripts/prep-17578.py'
MARK = 'Round 17578 (w13)'
OLD = """    if (window.MutationObserver) new MutationObserver(function (records) { var hosts17463 = touched17385(records); if (hosts17463) soon17385(hosts17463); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'class', 'style'] });"""
NEW = """    if (window.MutationObserver) new MutationObserver(function (records) { var hosts17463 = touched17385(records); if (hosts17463) { soon17385(hosts17463); return; } if (styleText17578(records)) soon17385(null); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'class', 'style', 'hidden'], characterData: true });"""
OLD2 = """  window.addEventListener("load", function () { later16902b(fix); });
  setInterval(fix, 1000);"""
NEW2 = """  window.addEventListener("load", function () { later16902b(fix); });
  /* Round 17578 (w13): the sweep ran once a second forever - four idle seconds cost 4 sweeps and 8 bounding-rect reads, and
     every rect read forces layout (65 ms of `drawn` in the profile). A host only becomes drawn when something changed, so
     the triggers now do the work: the observer (which also sees `hidden` and character data), a changed `<style>` text, a
     resize, a visibility change. The interval stays as a thirty-second backstop for what none of those can see - a font or
     an image arriving and re-laying the page. */
  function styleText17578(records) {
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      var t = r.target;
      if (r.type === 'childList' && t && t.nodeName === 'STYLE') return true;
      if (r.type !== 'characterData') continue;
      var p = t && t.parentNode;
      if (p && p.nodeName === 'STYLE') return true;
    }
    return false;
  }
  window.addEventListener("resize", function () { soon17385(null); });
  document.addEventListener("visibilitychange", function () { soon17385(null); });
  setInterval(fix, 30000);"""
GUARD_TEXT = r"""// Round 17578 (w13): the hidden-host pass swept the whole document once a second, forever, and every control it measured
// cost a bounding-rect read - four idle seconds on the boot page cost 4 sweeps and 8 rect reads, and each read forces
// layout. A host only becomes drawn when something changed, so the triggers do the work now and the interval is a
// thirty-second backstop.
// This guard counts the sweeps an idle page costs, then holds each trigger separately: a style-attribute change, a
// `<style>` text change, and a resize must each repair the host that became drawn.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2000);
  const idle = await p.evaluate(async () => {
    window.__ahScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '[aria-hidden="true"]') window.__ahScans++;
      return r;
    };
    await new Promise((r) => setTimeout(r, 4000));
    return window.__ahScans;
  });
  assert.ok(idle <= 1, 'an idle page does not sweep its hidden hosts once a second (' + idle + ' sweeps in 4 s)');

  const byStyle = await p.evaluate(async () => {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.textContent = 'hidden control';
    btn.style.display = 'none';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 400));
    const before = host.getAttribute('aria-hidden');
    btn.style.display = '';
    await new Promise((r) => setTimeout(r, 600));
    return { before, after: host.getAttribute('aria-hidden') };
  });
  assert.equal(byStyle.before, 'true', 'a host with no drawn control stays hidden');
  assert.equal(byStyle.after, null, 'a style change that makes its control drawn repairs the host');

  const byStyleText = await p.evaluate(async () => {
    const st = document.createElement('style');
    st.textContent = '.guard17578a{display:none}';
    document.head.appendChild(st);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.className = 'guard17578a';
    btn.textContent = 'hidden by a style rule';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 400));
    const before = host.getAttribute('aria-hidden');
    st.textContent = '.guard17578a{display:block}';
    await new Promise((r) => setTimeout(r, 900));
    return { before, after: host.getAttribute('aria-hidden') };
  });
  assert.equal(byStyleText.before, 'true', 'a control hidden by a style rule leaves its host hidden');
  assert.equal(byStyleText.after, null, 'a <style> text change that makes it drawn repairs the host');

  const startWidth = await p.evaluate(() => window.innerWidth);
  const byResize = await p.evaluate(async () => {
    const st = document.createElement('style');
    // Hidden at the width the page is at now, drawn once the viewport grows past it - so the trigger really is the resize.
    st.textContent = '@media (max-width:' + (window.innerWidth + 50) + 'px){.guard17578b{display:none}}';
    document.head.appendChild(st);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.className = 'guard17578b';
    btn.textContent = 'drawn only on a wide viewport';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 600));
    return host.getAttribute('aria-hidden');
  });
  assert.equal(byResize, 'true', 'on a narrow viewport the control is not drawn, so the host stays hidden');
  await p.setViewportSize({ width: startWidth + 200, height: 844 });
  // Wait for the repair itself, bounded: a loaded box can take longer than a fixed sleep, and a fixed sleep then reads the
  // sweep as missing. The assertion is unchanged - the host must end repaired, or afterResize is 1 and this fails.
  await p.waitForFunction(() => [].slice.call(document.querySelectorAll('div[aria-hidden="true"]'))
    .filter((h) => (h.textContent || '').indexOf('drawn only on a wide viewport') >= 0).length === 0, null, { timeout: 5000 }).catch(() => {});
  const afterResize = await p.evaluate(() => {
    const hosts = [].slice.call(document.querySelectorAll('div[aria-hidden="true"]'))
      .filter((h) => (h.textContent || '').indexOf('drawn only on a wide viewport') >= 0);
    return hosts.length;
  });
  assert.equal(afterResize, 0, 'a resize that makes the control drawn repairs the host');
  await p.setViewportSize({ width: startWidth, height: 844 });
  console.log('PASS an idle page costs ' + idle + ' sweeps in 4 s, and a style change, a <style> text change and a resize each repair the host');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17578: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17578: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17578: this round is already on main')
    sys.exit(3)
for name, old in (('the observer line', OLD), ('the load-and-interval block', OLD2)):
    if html.count(old) != 1:
        print('round 17578: ' + name + ' appears %d times, expected 1 - re-read it' % html.count(old))
        sys.exit(5)
html = html.replace(OLD, NEW).replace(OLD2, NEW2)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17578.py'
files = ['index.html', 'package.json', GUARD, PREP]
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
    print('round 17578: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17578: applied, the hidden-host sweep runs on its triggers')
print('base ' + base)
print('files ' + ' '.join(files))
