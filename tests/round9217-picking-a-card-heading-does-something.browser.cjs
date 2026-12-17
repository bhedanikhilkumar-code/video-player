// Round 9217: picking a card heading moves the page, or says why it cannot.
//
// Round 9215 added a row per card heading, and round 9216 gave its group a caption. Neither noticed that
// picking one did nothing at all: the row called the finder's jump instead of taking the function it
// returns, so the finder closed, the page stayed where it was, and no word was said - the silent dead pick
// this lane has fixed twice before (rounds 320 and 354). A row that is offered and then does nothing is
// worse than a row that is not offered.
//
// The test picks real rows: a card that is on screen must flash and be in view, a card that is not must say
// why in the toast. Both halves are required, so a jump that silently returns fails and so does a jump that
// only ever toasts.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const openPalette = async () => {
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForTimeout(350);
  };
  const typeAndPick = (q) => p.evaluate((q) => {
    const box = document.getElementById('vpPalIn');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    const row = rows.find((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim() === q);
    if (!row) return { picked: false };
    row.click();
    return { picked: true };
  }, q);
  const outcome = () => p.evaluate(() => ({
    flash: [...document.querySelectorAll('.vp-find-flash')].map((e) => e.tagName + '#' + e.id),
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  const headings = () => p.evaluate(() => [...new Set([...document.querySelectorAll('h2, h3, h4')]
    .map((h) => h.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim())
    .filter((t) => t && t.length >= 3 && t.length <= 60))]);

  const list = await headings();
  assert.ok(list.length > 200, 'the page draws its headings: ' + list.length);

  let flashed = 0, toasted = 0;
  const silent = [];
  for (const h of list.slice(0, 40)) {
    await openPalette();
    const got = await typeAndPick(h);
    if (!got.picked) continue;
    await p.waitForTimeout(260);
    const o = await outcome();
    if (o.flash.length) flashed++;
    else if (o.toast.trim()) toasted++;
    else silent.push(h);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(120);
  }
  assert.deepEqual(silent, [], 'picking a card heading never ends in silence: ' + silent.slice(0, 6).join(' | '));
  assert.ok(flashed > 0, 'a card heading that is on screen moves the page and flashes its card (' + flashed + ' flashed, ' + toasted + ' explained)');
  console.log('PASS picking a card heading never ends in silence (' + flashed + ' flashed, ' + toasted + ' explained why not)');
});
