// Round 14404 (w11): a paste the browser refuses says why, and the link box stays empty.
//
// "Paste link" reads the clipboard, and a browser can refuse that read outright (no permission, an unfocused page, a
// private window). The refusal has its own sentence - "Allow clipboard access, or long-press the field to paste." - and
// the guard is that the refusal reaches it: no silent button, no half-filled box, no claim that anything was pasted.
// The read is refused here the way a browser refuses it, with a rejected promise rather than a throw.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    const refused = {
      readText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
      writeText: () => Promise.resolve()
    };
    try {
      Object.defineProperty(navigator, 'clipboard', { get: () => refused, configurable: true });
    } catch (e) {
      navigator.clipboard = refused;
    }
  });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(500);
  const btn = await p.$('#pasteLinkBtn');
  assert.ok(btn, 'the paste chip is offered while the browser exposes a clipboard');
  assert.equal(await btn.isVisible(), true, 'the paste chip is on screen');
  await p.evaluate(() => {
    window.__said = [];
    const el = document.querySelector('#vpToast');
    let last = '';
    setInterval(() => {
      const now = el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      if (now && now !== last) window.__said.push(now);
      last = now;
    }, 40);
  });
  await btn.click();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => ({
    input: (document.querySelector('#linkInput') || {}).value || '',
    said: window.__said,
    box: (document.querySelector('#linkMsg') || {}).textContent || ''
  }));
  assert.equal(out.input, '', 'a refused read leaves the link box empty');
  const spoken = out.said.concat([out.box]).join(' | ');
  assert.ok(/clipboard/i.test(spoken),
    'the refusal names the clipboard instead of doing nothing, got: ' + JSON.stringify(spoken));
  assert.ok(!/loaded|playing/i.test(out.said.join(' ')),
    'nothing claims a video was loaded from a clipboard that refused, got: ' + JSON.stringify(out.said));
});
