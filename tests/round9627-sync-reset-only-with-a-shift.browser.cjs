// Round 9627 (w2): the subtitle sync row's Reset chip was on screen with nothing to reset.
//
// The assertions read the chip's own hidden flag rather than its painted box: the row sits inside a container this
// harness state does not display (offsetParent is null with the video loaded and the message updated), so a painted-box
// check would be measuring the container, not the rule.
//
// The row shifts a loaded subtitle's timing by half a second or five at a time, up to a minute either way, and its
// Reset chip is the only way back to zero in one tap. It was shown whenever a file was loaded, so at zero it was a chip
// that changes nothing - and the third offset surface in the app to carry that shape after round 9614 fixed the
// parallel card and round 9626 the companion captions. It shows exactly when there is a shift to undo now.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const r = document.getElementById('subReset314'), b = r.getBoundingClientRect();
    return {
      hidden: r.hidden,
      painted: b.width > 0 && b.height > 0,
      label: r.getAttribute('aria-label') || '',
      msg: (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim(),
    };
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.setViewportSize({ width: 320, height: 900 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
    await p.evaluate(() => { const r = document.getElementById('subReset314'); const d = r && r.closest('details'); if (d && !d.open) d.open = true; });
    await p.waitForTimeout(300);
    await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(1400);

    const zero = await read();
    assert.equal(zero.hidden, true, lang + ': no Reset chip before anything has been shifted');
    assert.ok(zero.label.length > 0, lang + ': the chip keeps a name for when it does appear ("' + zero.label + '")');

    await p.evaluate(() => document.getElementById('subFwd314').click());
    await p.waitForTimeout(900);
    const shifted = await read();
    assert.equal(shifted.hidden, false, lang + ': the chip appears once the timing has moved');

    await p.evaluate(() => document.getElementById('subReset314').click());
    await p.waitForTimeout(900);
    const reset = await read();
    assert.equal(reset.hidden, true, lang + ': Reset takes the chip away again');
    assert.equal(reset.hidden, true, lang + ': and the chip stays away while the timing is zero');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the sync row shows Reset only while there is a shift to undo');
}).catch((e) => { console.error(e); process.exitCode = 1; });
