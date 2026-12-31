// Round 9420: the words a person uses for caption colour and outline find the appearance rows.
//
// The finder matches a phrase by substring, and "Own subtitle look" carried "subtitle caption colour color" - so
// "caption colour" was found while "subtitle color" and "subtitle colour", the obvious phrasings in both spellings,
// returned nothing at all. The outline option had the same fault: "Subtitle background style" listed "box" and
// "outline" apart, so "subtitle outline" found nothing while "Outline only" is one of its three chips.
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

  const colour = ['subtitle color', 'subtitle colour', 'subtitle colors', 'change subtitle colour', 'change subtitle color',
                  'caption color', 'caption colour', 'yellow subtitles', 'colored subtitles', 'coloured subtitles',
                  'subtitle text color'];
  for (const q of colour) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Own subtitle look/, 'and the own-subtitle look row is first for "' + q + '": ' + r.top);
  }

  const outline = ['subtitle outline', 'outline subtitles', 'outline only', 'subtitle box', 'box behind subtitles'];
  for (const q of outline) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Subtitle background style/, 'and the background row is first for "' + q + '": ' + r.top);
  }

  console.log('Round 9420: sixteen colour and outline phrases return their appearance row first');
  process.exit(0);
});
