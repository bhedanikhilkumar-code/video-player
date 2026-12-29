// Round 9626 (w2): the companion-caption offset had a Reset chip that was always on screen.
//
// Round 9614 gave the parallel card's offset field a Reset chip that appears only while an offset is in force, so at
// zero it is not a control that changes nothing. This card - the other offset field in the app, for the companion
// caption track on a local video - had the same -600 to 600 field and a Reset chip that sat there enabled at zero, with
// the bare word "Reset" beside a number. It follows the same rule now and names what it resets.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const r = document.getElementById('dualReset499'), b = r.getBoundingClientRect();
    return {
      hidden: r.hidden,
      painted: b.width > 0 && b.height > 0,
      text: (r.textContent || '').trim(),
      offset: document.getElementById('dualOffset499').value,
      over: (() => { const c = document.getElementById('dualSub499'); return c.scrollWidth - c.clientWidth; })(),
    };
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.setViewportSize({ width: 320, height: 900 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
    await p.evaluate(() => { const c = document.getElementById('dualSub499'); if (c && !c.open) c.open = true; });
    await p.locator('#dualFile499').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(1200);
    const wantLabel = await p.evaluate(() => window.T('Reset offset'));

    const zero = await read();
    assert.equal(zero.hidden, true, lang + ': no Reset chip at an offset of zero');
    assert.equal(zero.painted, false, lang + ': and it takes no space on the card');
    assert.equal(zero.text, wantLabel, lang + ': it is named for what it resets ("' + zero.text + '")');

    await p.fill('#dualOffset499', '-2');
    await p.click('#dualApply499');
    await p.waitForTimeout(1800);
    const applied = await read();
    assert.equal(applied.hidden, false, lang + ': the chip appears once an offset is in force');
    assert.equal(applied.painted, true, lang + ': and it is painted');
    assert.equal(applied.over, 0, lang + ': the card does not overflow at 320 px');

    await p.click('#dualReset499');
    await p.waitForTimeout(1800);
    const reset = await read();
    assert.equal(reset.offset, '0', lang + ': Reset puts the field back to zero');
    assert.equal(reset.hidden, true, lang + ': and the chip goes away again');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the companion offset Reset chip only shows while there is an offset');
}).catch((e) => { console.error(e); process.exitCode = 1; });
