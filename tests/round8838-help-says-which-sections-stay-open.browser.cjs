// Round 8838 (w6): the help answer "The page is very long. Can I hide parts of it?" said "Tap a section's title or the
// round arrow next to it to fold that section away" and "The Collapse all button at the top folds everything in one tap".
// Measured on main: the link box and the player have no toggle, their titles do nothing when tapped, and they stay open
// through Collapse all - the page fell from 9951px to 3522px and those two were still there. Two of the first things a
// person sees are the two that do not fold, and the answer did not say so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const text = await p.evaluate(() => document.getElementById('faq8a').textContent);
  assert.match(text, /link box and the player stay open/, 'the answer names the sections that stay open: ' + text.slice(0, 200));
  assert.match(text, /folds everything else in one tap/, 'and the Collapse all sentence no longer claims everything: ' + text.slice(0, 200));

  const behaviour = await p.evaluate(async () => {
    const link = document.getElementById('link');
    const player = document.getElementById('player');
    const linkH0 = link.getBoundingClientRect().height;
    document.querySelector('#link h2').click();
    await new Promise((r) => setTimeout(r, 200));
    const linkH1 = link.getBoundingClientRect().height;
    const btn = [...document.querySelectorAll('button')].find((b) => /collapse all/i.test(b.textContent || ''));
    const pageH0 = document.documentElement.scrollHeight;
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 500));
    return { linkH0: Math.round(linkH0), linkH1: Math.round(linkH1), pageH0, pageH1: document.documentElement.scrollHeight,
      linkStillOpen: !/collapsed/.test(link.className), playerStillOpen: !/collapsed/.test(player.className) };
  });
  assert.equal(behaviour.linkH0, behaviour.linkH1, 'tapping the link box title folds nothing, which is what the answer now says');
  assert.ok(behaviour.linkStillOpen && behaviour.playerStillOpen, 'both stay open through Collapse all: ' + JSON.stringify(behaviour));
  assert.ok(behaviour.pageH1 < behaviour.pageH0 / 2, 'and Collapse all still folds the rest of the page: ' + JSON.stringify(behaviour));
  console.log('Round 8838: the help answer names the link box and the player as the sections that stay open, and they do');
});
