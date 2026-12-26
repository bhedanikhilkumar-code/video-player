// Round 9111: three of the 96 plain queries returned nothing at all, because no row carried the words a person types -
// not because the feature was missing. Each now lands on the row that does the thing, and nothing else moved: the same
// 96 re-run changed exactly these three and no other result.
//
// The rest of the eight the round was written for were not misses. "screenshot", "delete", "autoplay" and "bigger text"
// already return rows that carry the word; they are ranking questions, not alias questions, and adding a second copy of
// a word that is already there would be the pile of synonyms this lane is trying not to build. "translate" has no
// honest home: the app reads captions and never translates them, so that one stays a miss on purpose.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const top = (q) => p.evaluate((q) => {
    const i = document.getElementById('vpPalIn');
    i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')];
    return { n: rows.length, first: rows.length ? (rows[0].getAttribute('aria-label') || rows[0].textContent.trim()) : null };
  }, q);

  const night = await top('night mode');
  assert.equal(night.first, 'Change theme', '"night mode" reaches the theme switch (' + JSON.stringify(night) + ')');
  const back = await top('go back');
  assert.equal(back.first, 'Back 10s button', '"go back" reaches the button that goes back through the video (' + JSON.stringify(back) + ')');
  const laggy = await top('laggy');
  assert.ok(/^Low-end mode/.test(laggy.first || ''), '"laggy" reaches the row written for a slow phone (' + JSON.stringify(laggy) + ')');

  // The words they were added beside still answer as they did, so the alias did not take a place from another row.
  const dark = await top('dark');
  assert.equal(dark.first, 'D for dark or light theme', '"dark" still opens the dark/light row (' + JSON.stringify(dark) + ')');
  const cut = await top('cut');
  assert.equal(cut.first, 'Listening cut list', 'and round 9109\'s boundary fix still holds (' + JSON.stringify(cut) + ')');
  const slow = await top('slow');
  assert.equal(slow.first, 'Slow down button', '"slow" still opens the speed row (' + JSON.stringify(slow) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS three words that found nothing now find the row that does the thing (' + JSON.stringify({ night: night.first, back: back.first, laggy: laggy.first }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
