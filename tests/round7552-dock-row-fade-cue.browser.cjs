// Round 7552: the dock's control row fades the edge that has more chips, so a phone user can see it scrolls.
// The row is a 104px-tall scroll area on a phone, with a thin scrollbar that iOS hides until it is touched,
// so nothing on screen said 13 of the 24 chips were below the fold. The header actions and the feature band
// already fade their clipped edge; the dock row now does the same, and drops the fade when everything fits.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cue = () => p.evaluate(() => {
    const row = document.getElementById('miniTools');
    const cs = getComputedStyle(row);
    return { more: row.scrollHeight - row.clientHeight, top: Math.round(row.scrollTop),
      cls: ['mt-more-t', 'mt-more-b', 'mt-more-tb'].filter((k) => row.classList.contains(k)),
      mask: cs.maskImage || cs.webkitMaskImage || 'none' };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => localStorage.setItem('vp-mini-size.v1', 'std'));
  await p.reload();
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(700);
  const start = await cue();
  assert.ok(start.more > 4, `the dock row really has more chips than fit (${start.more}px more)`);
  assert.ok(start.cls.includes('mt-more-b'), `at the top the row fades its bottom edge so the extra chips are visible (${start.cls.join(',') || 'no cue'})`);
  assert.ok(!start.cls.includes('mt-more-t'), 'the top edge is not faded at the top');
  assert.notEqual(start.mask, 'none', 'the fade is actually painted (a mask is set)');

  // Scrolled to the bottom: the top edge fades instead.
  await p.evaluate(() => { const row = document.getElementById('miniTools'); row.scrollTop = row.scrollHeight; });
  await p.waitForTimeout(400);
  const bottom = await cue();
  assert.ok(bottom.cls.includes('mt-more-t'), `at the bottom the row fades its top edge (${bottom.cls.join(',') || 'no cue'})`);
  assert.ok(!bottom.cls.includes('mt-more-b'), 'the bottom edge is not faded at the bottom');

  // Half way: both edges fade.
  await p.evaluate(() => { const row = document.getElementById('miniTools'); row.scrollTop = Math.round((row.scrollHeight - row.clientHeight) / 2); });
  await p.waitForTimeout(400);
  const mid = await cue();
  assert.ok(mid.cls.includes('mt-more-tb'), `half way down both edges fade (${mid.cls.join(',') || 'no cue'})`);

  // A wide window has no scroll area at all: no fade.
  await p.setViewportSize({ width: 1200, height: 900 });
  await p.waitForTimeout(600);
  const wide = await cue();
  assert.ok(wide.more <= 4, `a wide window fits the row without scrolling (${wide.more}px)`);
  assert.deepEqual(wide.cls, [], `no fade is painted when everything fits (${wide.cls.join(',') || 'none'})`);
  assert.equal(wide.mask, 'none', 'and no mask is left behind');
  console.log('PASS the dock control row fades the edge with more chips, and drops the fade when everything fits');
});
