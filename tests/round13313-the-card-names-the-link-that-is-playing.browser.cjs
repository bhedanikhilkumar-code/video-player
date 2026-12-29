// GUARD-BUDGET: 90 s - measured against a 5 s default; it plays a real file, then opens a link over it and waits on the
// card's own name by state.
// Run: node tests/round13313-the-card-names-the-link-that-is-playing.browser.cjs
// Round 13313 (lane 13): the local dock repaints the card's title from the file it holds, and its only test for "a link has
// the dock now" was the seek range being wider than one second - a proxy that lags, because the range is painted after the
// card is. Measured on the tip with a file playing and a link opened over it, the card ends up naming the file while the
// session names the link. The app already keeps the fact: __vpSourceLocal12980 is set by a file claiming the player and
// cleared by a link before it paints.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await fake.install(p);
  await boot();

  const card = () => p.evaluate(() => { const e = document.getElementById('infoTitle'); return e ? (e.textContent || '').trim() : null; });
  const session = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });

  const NAME = 'Holiday clip.mp4';
  const vid = fs.readFileSync('./tests/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: NAME, mimeType: 'video/mp4', buffer: vid });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1500);
  assert.equal(await card(), NAME, 'premise: the card names the file that is playing, saw ' + JSON.stringify(await card()));

  // The link takes the dock: the card must name the link, the same way the session does.
  await p.click('#plPasteBtn').catch(() => {});
  await p.evaluate(() => {
    const box = document.getElementById('plPasteBox');
    box.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plPasteAdd').click();
  });
  await p.waitForFunction(() => document.querySelectorAll('#queueList > li').length >= 1, null, { timeout: 20000 });
  await p.locator('#queueList > li').first().locator('.lib-open').click({ timeout: 20000 });
  await p.waitForFunction((want) => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === want;
  }, fake.OEMBED_TITLE, { timeout: 20000 });
  assert.equal(await session(), fake.OEMBED_TITLE, 'premise: the session names the link that is playing');

  try {
    await p.waitForFunction((want) => {
      const e = document.getElementById('infoTitle');
      return !!e && (e.textContent || '').trim() === want;
    }, fake.OEMBED_TITLE, { timeout: 20000 });
  } catch (e) {
    assert.equal(await card(), fake.OEMBED_TITLE, 'the card names the link that is playing, saw ' + JSON.stringify(await card()));
    throw e;
  }

  console.log('PASS 13313: the card names the link that is playing, not the file that played before it');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13313: ' + e.message); process.exit(1); });
