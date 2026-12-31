// Round 12435 (w16): the queue's refusal sentences are written into #queueModeMsg, a role="status" line inside the
// library card. With the card open that is announced; with the card closed the line is display:none, so the write goes
// into a hidden subtree and is silence. The same handler is reachable with the card closed - the mini player's previous
// button clicks #prevQueueBtn directly, and the "p" key does the same - so a person can press it, hear nothing, and see
// nothing, because the sentence went somewhere they are not looking.
//
// The test collapses the library with the app's own section control, then clicks #prevQueueBtn, and requires the refusal
// to be spoken somewhere a person can hear it: either the line is on screen, or the app's note carries the sentence.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const q = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'].map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);

  const shuffleOn = await p.evaluate(() => {
    if (window.vpExpandSection) window.vpExpandSection('library');
    const sh = document.getElementById('shuffleQueueBtn');
    if (sh && sh.getAttribute('aria-pressed') !== 'true') sh.click();
    return sh ? sh.getAttribute('aria-pressed') : null;
  });
  assert.equal(shuffleOn, 'true', 'shuffle is on, so Previous has no history to walk: ' + shuffleOn);

  await p.evaluate(() => {
    const sec = document.getElementById('library');
    const t = sec.querySelector('.sec-toggle');
    if (t && t.getAttribute('aria-expanded') === 'true') t.click();
  });
  await p.waitForTimeout(700);
  const closed = await p.evaluate(() => {
    const m = document.getElementById('queueModeMsg');
    return { rects: m.getClientRects().length, hidden: !m.getClientRects().length };
  });
  assert.equal(closed.hidden, true, 'the library card is closed, so its status line is off screen: ' + JSON.stringify(closed));

  await p.evaluate(() => { window.__spoken = []; document.querySelectorAll('[role="status"],[role="alert"],[aria-live]').forEach((el) => { new MutationObserver(() => window.__spoken.push({ id: el.id || null, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 110), rects: el.getClientRects().length })).observe(el, { childList: true, characterData: true, subtree: true }); }); });
  await p.evaluate(() => { const b = document.getElementById('prevQueueBtn'); b.click(); });
  await p.waitForTimeout(700);

  const out = await p.evaluate(() => {
    const m = document.getElementById('queueModeMsg');
    const lineText = (m.textContent || '').trim();
    const spoken = (window.__spoken || []).filter((w) => /no previous video/i.test(w.text));
    return { lineText, lineRects: m.getClientRects().length, spoken, toast: (document.getElementById('vpToast') || {}).textContent || '' };
  });
  const heard = out.lineRects > 0 ? out.lineText : (out.spoken.some((w) => w.rects > 0) ? out.spoken.map((w) => w.text).join(' ') : out.toast);
  assert.match(String(heard || ''), /no previous video/i, 'the refusal is spoken somewhere on screen: ' + JSON.stringify(out));
  console.log('PASS the refusal reaches the person with the card closed: ' + JSON.stringify(heard));
});
