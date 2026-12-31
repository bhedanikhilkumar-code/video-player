// GUARD-BUDGET: 60 s - it boots the page, loads a file and reads every [hidden] element's box; a 5 s default is too short.
// Run: node tests/round15523-a-hidden-panel-is-not-on-screen.browser.cjs
// Round 15523 (w16): the quality card and the bin panel carried the hidden attribute and were still on screen - the author
// display rule beat the browser's own [hidden] rule - so a sighted person saw, and could Tab into, a panel the app called
// hidden, while a screen reader treated it as absent. Nothing carrying hidden is visible now, and the bin still opens.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const onScreen = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('[hidden]').forEach((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if (!(r.width > 0 && r.height > 0)) return;
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      out.push({ id: e.id || '', cls: (e.className || '').toString().slice(0, 22), w: Math.round(r.width), h: Math.round(r.height),
        focusables: e.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])').length });
    });
    return out;
  });

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4'), mk('b.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const bad = await onScreen();
  assert.deepEqual(bad, [], 'nothing carrying the hidden attribute is on screen, got ' + JSON.stringify(bad));

  // and the panel that must open still opens: the bin is hidden until its button is pressed
  const opened = await p.evaluate(() => {
    const b = document.getElementById('binBtn');
    const panel = document.getElementById('binPanel');
    if (!b || !panel) return { found: false };
    b.focus();
    b.click();
    return { found: true, hidden: panel.hasAttribute('hidden') };
  });
  assert.ok(opened.found, 'the bin has a button and a panel');
  await p.waitForFunction(() => {
    const panel = document.getElementById('binPanel');
    if (!panel) return false;
    const r = panel.getBoundingClientRect();
    return !panel.hasAttribute('hidden') && r.width > 0 && r.height > 0;
  }, null, { timeout: 8000 });
  const after = await onScreen();
  assert.deepEqual(after, [], 'and nothing else that is hidden comes on screen with it, got ' + JSON.stringify(after));

  console.log('PASS round15523: no element carrying the hidden attribute is on screen, and the bin panel still opens');
});
