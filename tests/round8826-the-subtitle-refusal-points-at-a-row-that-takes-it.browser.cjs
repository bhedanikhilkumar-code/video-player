// Round 8826 (w6): the subtitle refusal points at the row that really takes a bigger file.
//
// One card refuses a subtitle file over 600 KB and tells the reader that the "Load .srt / .vtt / .ass / .ssa / .lrc
// file" row ABOVE takes it up to 2 MB. That row is the local player's own subtitle row, it carries exactly that label,
// and it accepts up to 2 MB - but it is not above this card in the page, and a direction in a sentence about where a
// control lives is the part that goes stale when the layout moves. Measured on 2026-12-16: a 1 MB file picked here is
// refused with the 600 KB sentence, a 2.1 MB file is refused with the same one, and the 2 MB guard belongs to
// #lpSubFile. The sentence names the row now and not a direction.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, openSource, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await openSource();

  const file = path.join(os.tmpdir(), 'vp-8826-one-meg.srt');
  const head = '1\n00:00:01,000 --> 00:00:04,000\nHello there\n\n';
  let text = head;
  while (Buffer.byteLength(text) < 1024 * 1024) text += head;
  fs.writeFileSync(file, text.slice(0, 1024 * 1024));

  await p.setInputFiles('#subFile314', file);
  await p.waitForTimeout(900);

  const said = await p.evaluate(() => {
    const m = document.getElementById('subMsg314');
    return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });
  fs.unlinkSync(file);

  assert.ok(said, 'the refusal is on screen: ' + said);
  assert.match(said, /600 KB/, 'it still says why this row refused the file: ' + said);
  assert.match(said, /takes it up to 2 MB/, 'and still points at the row that takes up to 2 MB: ' + said);
  assert.doesNotMatch(said, /row above/, 'without claiming a direction that the layout does not keep: ' + said);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
