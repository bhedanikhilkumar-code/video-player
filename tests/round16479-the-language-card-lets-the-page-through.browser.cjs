// GUARD-BUDGET: 60 s - measured 8 s in this box's own pool on 2026-12-30 (one page load and one hit test), plus margin.
// Round 16479 (w13), from main and tests/round16361: the first-run language card stops taking the whole page's clicks.
//
// #lp360 is a fixed overlay covering the viewport with pointer-events:auto. The card inside it already takes the mouse itself, so
// while the card is open every control under the overlay is unclickable - a guard pressing a button on a fresh visit retries until
// it times out, and a person on a first visit presses and nothing happens. This asks what a person asks: with the card open, does
// a control under it get the click?
const assert = require('node:assert');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const root = path.join(__dirname, '..');
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 1400 } })).newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForSelector('#lp360', { timeout: 20000 });
  await page.waitForTimeout(600);

  const probe = await page.evaluate(() => {
    const ov = document.getElementById('lp360');
    if (!ov) return { card: false };
    const card = ov.querySelector('.lp360-card') || ov.firstElementChild;
    const under = document.elementFromPoint(40, 40);
    const overCard = card ? document.elementFromPoint(
      card.getBoundingClientRect().left + card.getBoundingClientRect().width / 2,
      card.getBoundingClientRect().top + card.getBoundingClientRect().height / 2) : null;
    return {
      card: true,
      under: under ? (under.id || under.className || under.tagName) : null,
      underInsideOverlay: !!(under && under.closest && under.closest('#lp360')),
      overCardInsideCard: !!(overCard && card && card.contains(overCard)),
    };
  });
  assert(probe.card, 'the first-run language card should be on the page for this guard to drive');
  assert.equal(probe.underInsideOverlay, false,
    'with the card open, the page under it should take the click - the overlay is still covering it (under: ' + probe.under + ')');
  assert.equal(probe.overCardInsideCard, true, 'the card itself should still take the mouse over its own face');

  console.log('round 16479: the first-run language card takes the mouse over its own face and lets the page under it work');
  await browser.close();
})().catch((e) => { console.error(e && e.message); process.exit(1); });
