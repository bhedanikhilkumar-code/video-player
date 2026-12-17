// Round 9415: "turn off subtitles" finds the switch that turns them off.
//
// The finder matches a phrase by substring, and the subtitles switch carried the words separately ("subtitles",
// "turn", "on off" in different places), so the phrase a person actually types returned nothing - measured on main:
// "turn on subtitles", "turn off subtitles", "hide subtitles", "show subtitles", "turn captions off" and
// "hide captions" all came back with no rows while the control has been in the app all along.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.getElementById('palBtn').click());
  await p.waitForTimeout(600);
  const opened = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!d && d.open; });
  assert.ok(opened, 'the Search chip opens the palette');

  const search = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return { n: rows.length, top: rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '' };
    });
  };

  for (const q of ['turn off subtitles', 'turn on subtitles', 'hide subtitles', 'show subtitles',
                   'turn captions off', 'turn captions on', 'hide captions', 'show captions']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Subtitles on or off/, 'and the subtitles switch is the first result for "' + q + '": ' + r.top);
  }

  console.log('Round 9415: eight on/off phrases return the subtitles switch first');
  process.exit(0);
});
