// GUARD-BUDGET: 200 s - it opens a queue-share link with a queue already on the device, reads what the page says, then adds.
// Run: node tests/round16576-a-queue-link-that-replaced-nothing-says-nothing.browser.cjs
// Round 16576 (w2): the handoff notice under the queue spoke on every ?q= link - "This link's queue replaced yours - 1 videos.
// Alt+Z brings the old one back." - while nothing had been replaced: measured at 390x844 with [vid05] on the device and a link
// carrying two videos, the queue still held vid05 and the share banner was waiting for a tap. The notice now speaks only when
// the queue really was emptied on the way in, and the share banner's own Add still works.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid05abcdef', title: 'Mine', ts: 1 }], hist: [], later: [], favs: [] }));
      }
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(900);
  const origin = await p.evaluate(() => location.origin);
  const payload = await p.evaluate(() => {
    const share = { v: [['vid00abcdef', 'V0'], ['vid01abcdef', 'V1']] };
    return btoa(unescape(encodeURIComponent(JSON.stringify(share)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  });
  await p.goto(origin + '/?q=' + payload, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(700);

  const said = await p.evaluate(() => {
    const m = document.getElementById('queueModeMsg');
    const t = document.getElementById('vpToast');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { modeMsg: m ? m.textContent.trim() : '', toast: t ? t.textContent.trim() : '', queue: (lib.queue || []).map((x) => x.id).join(',') };
  });
  assert.equal(said.queue, 'vid05abcdef', 'the queue on the device is untouched by the link, got ' + JSON.stringify(said.queue));
  assert.doesNotMatch(said.modeMsg + ' ' + said.toast, /replaced yours/i, 'nothing was replaced, so nothing says it was, got ' + JSON.stringify(said));

  const added = await p.evaluate(() => {
    const b = [...document.querySelectorAll('.plshare-banner button')].find((e) => /^Add/i.test((e.textContent || '').trim()));
    if (!b) return 'no button';
    b.click();
    return 'clicked';
  });
  assert.equal(added, 'clicked', 'the share banner still offers Add to my queue');
  await p.waitForTimeout(1200);
  const after = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.queue || []).map((x) => x.id).join(',');
  });
  assert.equal(after, 'vid05abcdef,vid00abcdef,vid01abcdef', 'Add to my queue still appends the link\'s videos, got ' + JSON.stringify(after));
  console.log('PASS a queue link that replaced nothing says nothing, and the share banner still adds');
});
