// Round 17515 (w13): the MP3 bitrate chips show "128k", "192k" and "320k" and named themselves "MP3 quality 128 kbps",
// so the word a person reads - and would say to a voice control - was not in the accessible name (WCAG 2.5.3, Label in
// Name). The Label-in-Name pass cannot repair this one: the chip's text is 128 + <span>k</span>, and the pass joins child
// nodes with a space (round 353's fix for run-together words), so it reads "128 k", finds that inside "128 kbps" and
// leaves the name alone. The visible token is put first in the name now, in the form the chip shows it.
// This guard holds two things in both languages: the name carries the visible token, and it still explains the choice.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const chips = () => p.evaluate(() => [].slice.call(document.querySelectorAll('button.chip'))
    .filter((b) => /^\d+k$/.test((b.textContent || '').trim()))
    .map((b) => ({ text: (b.textContent || '').trim(), label: b.getAttribute('aria-label') || '' })));

  await boot();
  await p.waitForTimeout(2000);
  const check = async (lang) => {
    // Press a chip first: that runs the app's own painter over all three, which is the write that sets the name. Without
    // it the chips can still be carrying an earlier render's label and the guard would be measuring the wrong write.
    await p.evaluate(() => {
      const b = [].slice.call(document.querySelectorAll('button.chip')).filter((x) => /^\d+k$/.test((x.textContent || '').trim()))[1];
      if (b) b.click();
    });
    await p.waitForTimeout(500);
    const list = await chips();
    assert.equal(list.length, 3, lang + ': the three bitrate chips are on the page (' + JSON.stringify(list) + ')');
    for (const c of list) {
      assert.ok(c.label.indexOf(c.text) >= 0, lang + ': the chip showing "' + c.text + '" names it (' + JSON.stringify(c) + ')');
      assert.ok(/kbps/.test(c.label), lang + ': and still says what the number means (' + JSON.stringify(c) + ')');
    }
    return list;
  };
  const en = await check('en');
  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  const hi = await check('hi');
  console.log('PASS the bitrate chips name the words they show, in en (' + en[0].label + ') and hi (' + hi[0].label + ')');
});
