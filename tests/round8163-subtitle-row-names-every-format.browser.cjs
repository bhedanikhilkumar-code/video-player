/* Round 8163 (w2): the chip that loads a subtitle file, and the sheet row that points at it, both said
   ".srt / .vtt / .ass / .lrc" - while the file input behind that chip accepts .ssa as well, and the parser has
   read SSA's Dialogue lines all along (the same reader as .ass). So a person holding a .ssa file was told, by
   the chip and by the sheet, that it was not one of the formats this player takes.
   The invariant this test holds is the one that keeps the two from drifting again: the chip's own words name
   every extension the input it opens accepts.
   Driven in the app: the chip's text and the input's accept list are read from the page, and the sheet row's
   words are read from the sheet itself. Then the page is switched to Hindi and the chip is read again, so a
   list that only exists in English cannot pass.
   Not covered here: the translations of the sheet row, which name the formats in prose rather than a list. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => {
    const chip = document.getElementById('lpSubBtn');
    const input = document.getElementById('lpSubFile');
    const row = document.getElementById('sc41');
    const exts = (input.getAttribute('accept') || '').split(',').map((x) => x.trim()).filter((x) => x.startsWith('.'));
    return { chip: chip ? chip.textContent.trim() : null, exts, row: row ? row.textContent : null };
  });
  let r = await read();
  assert.ok(r.chip, 'the load chip is on the page');
  assert.ok(r.exts.length >= 4, 'the input lists its formats: ' + JSON.stringify(r.exts));
  const missing = r.exts.filter((e) => r.chip.indexOf(e) < 0);
  assert.deepEqual(missing, [], 'the chip names every format its own input accepts: ' + JSON.stringify(r));
  const missingRow = r.exts.filter((e) => r.row.indexOf(e) < 0);
  assert.deepEqual(missingRow, [], 'and so does the sheet row that points at it: ' + JSON.stringify(r));

  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  r = await read();
  const missingHi = r.exts.filter((e) => r.chip.indexOf(e) < 0);
  assert.deepEqual(missingHi, [], 'and the chip names them in Hindi too: ' + JSON.stringify(r));
});
