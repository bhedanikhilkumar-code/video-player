/* Round 8184 (w2): two lines told the reader to tap "Sync lines" and, in Hindi and Gujarati, glued the chip's
   own words onto the instruction to press it - "फिर लाइनें सिंक करें दबाएं." and "પછી લાઇન સિંક કરો દબાવો." - so
   the chip name reads as a second verb ("sync the lines press"). English reads cleanly because "tap" comes
   before the name. Both lines quote the chip's own words now, taken off #lyricsSyncBtn with its icon stripped,
   so a line cannot name the chip differently from the chip.
   Scope: neither line is driven. The refusal is behind a chip that stays disabled until lyrics exist, and the
   other line is the even-scroll hint, which only shows in a state this harness does not reach - so both are read
   through the app's own T(), and the chip's label off the chip. This proves the words, not where they appear.
   Not covered: the sync itself, which needs real lyrics, and the chip's other two states. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const read = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    await new Promise((r) => setTimeout(r, 300));
    const label = document.getElementById('lyricsSyncBtn').textContent.replace(/^[^\p{L}]+/u, '').trim();
    return {
      lang: document.documentElement.lang,
      label,
      refusal: window.T('Add lyrics first, then tap Sync lines.'),
      hint: window.T('Even scroll - tap Sync lines for exact timing.'),
    };
  }, lg);

  for (const [lg, name] of [['hi', 'Hindi'], ['gu', 'Gujarati']]) {
    const s = await read(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.ok(s.refusal.includes('"' + s.label + '"'), name + ' refusal quotes the chip\'s own words ' + JSON.stringify(s.label) + ': ' + JSON.stringify(s.refusal));
    assert.ok(s.hint.includes('"' + s.label + '"'), name + ' hint quotes the chip\'s own words: ' + JSON.stringify(s.hint));
  }
  console.log('Round 8184: both Sync lines quote their own chip in Hindi and Gujarati');
});
