// Round 9692 (w2): picking another subtitle file while the captions were off turned them back on. An explicit off is
// the person's decision, and picking a new file is not the same as asking to see it - round 5958 already settled that
// hiding is not a way to get rid of the file, and this is the same rule from the other side.
//
// The other half matters just as much: with the captions kept off, a file that loads looks like nothing happened. So
// the row says the file arrived and the captions are off, and names the chip that turns them back on. Both halves are
// pinned here - the chip stays off, and the line appears.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  const st = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return {
      modes: v ? [...v.textTracks].map((t) => t.mode).join(',') : '',
      chip: ((document.getElementById('lpSubOff') || {}).textContent || '').trim(),
      row: ((document.getElementById('lpSubMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim()
    };
  });

  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1400);
  assert.equal((await st()).chip, 'Subtitles: on', 'the first file loads with the captions on');

  await p.evaluate(() => { const b = document.getElementById('lpSubOff'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const off = await st();
  assert.equal(off.modes, 'hidden', 'turning the captions off hides the track (' + JSON.stringify(off) + ')');
  assert.equal(off.chip, 'Subtitles: off', 'and the chip says off (' + JSON.stringify(off) + ')');

  // The file is replaced while the captions are off.
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9681-hindi.vtt'));
  await p.waitForTimeout(1500);
  const after = await st();
  assert.equal(after.modes, 'hidden', 'the new file arrives with the captions still off (' + JSON.stringify(after) + ')');
  assert.equal(after.chip, 'Subtitles: off', 'and the chip still says off, so nothing was overridden (' + JSON.stringify(after) + ')');
  assert.match(after.row, /Subtitles loaded: round9681-hindi\.vtt \(3 lines\)/, 'the row says the file arrived (' + after.row + ')');
  assert.match(after.row, /Captions are off\. The Subtitles chip turns them back on\./, 'and that the captions are off, naming the chip (' + after.row + ')');

  // The chip it names does turn them back on, and the row stops claiming they are off.
  await p.evaluate(() => { const b = document.getElementById('lpSubOff'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const on = await st();
  assert.equal(on.modes, 'showing', 'the chip turns the captions back on (' + JSON.stringify(on) + ')');
  assert.equal(on.chip, 'Subtitles: on', 'and says so (' + JSON.stringify(on) + ')');
  assert.ok(!/Captions are off/.test(on.row), 'and the row no longer says they are off (' + on.row + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a file picked while the captions are off keeps them off, and the row says so and names the chip');
}).catch((e) => { console.error(e); process.exitCode = 1; });
