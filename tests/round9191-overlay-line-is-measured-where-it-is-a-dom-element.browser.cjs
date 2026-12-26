// Round 9191: the caption chips are measured on the line that is a DOM element.
//
// The local row's subtitle file is drawn by the browser from a real <track>, and that paint cannot be
// measured here at all: the caption never appears in the DOM, getComputedStyle(video, '::cue') returns
// the same values for every cue class, and a screenshot of a minimal page with an active cue and
// mode "showing" shows no caption text in headless Chrome. Round 9190 therefore left three of the four
// chips covered by rule checks only.
//
// The line IS a DOM element on the other path these chips write to: a subtitle loaded through the
// YouTube row's picker while a local file plays is drawn in #subOv314. There the painted size, place,
// font and background can be read off a visible element, so the chips are measured there, for real.
//
// This pins behaviour that already works: it is a pin, not a fix, and it is the measurement round 9190
// could not make on the track path.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9152-three-lines.vtt'));
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(500);

  const line = () => p.evaluate(() => {
    const o = document.getElementById('subOv314'), cs = getComputedStyle(o);
    return { text: o.textContent.trim(), hidden: o.hidden, fs: parseFloat(cs.fontSize), bottom: parseFloat(cs.bottom),
      family: cs.fontFamily, bg: cs.backgroundColor };
  });
  const chip = async (sel, value) => {
    await p.evaluate(([s, v]) => {
      const b = Array.from(document.querySelectorAll(s + ' .chip')).find((c) => c.dataset.value === v);
      if (b) b.click();
    }, [sel, value]);
    await p.waitForTimeout(450);
  };

  const shown = await line();
  assert.equal(shown.hidden, false, 'the line is on screen');
  assert.ok(shown.text.length > 0, 'and carries the cue (' + shown.text + ')');

  await chip('#lpSubSizes', 'l');
  const large = await line();
  await chip('#lpSubSizes', 's');
  const small = await line();
  assert.ok(large.fs > small.fs + 2, 'Large paints bigger than Small (' + small.fs + ' -> ' + large.fs + 'px)');
  await chip('#lpSubSizes', 'm');

  await chip('#lpSubPos356', 'up');
  const raised = await line();
  await chip('#lpSubPos356', '');
  const bottom = await line();
  assert.ok(raised.bottom > bottom.bottom + 10, 'Raised paints higher up (' + bottom.bottom + ' -> ' + raised.bottom + 'px)');

  await chip('#lpSubBgs', 'solid');
  const solid = await line();
  await chip('#lpSubBgs', 'none');
  const outline = await line();
  assert.notEqual(solid.bg, outline.bg, 'Solid black and Outline only paint different backgrounds (' + outline.bg + ' vs ' + solid.bg + ')');

  await chip('#lpSubFont356', 'mono');
  const mono = await line();
  assert.ok(/mono|Menlo|Consolas/i.test(mono.family), 'Monospace paints a monospace family (' + mono.family.slice(0, 30) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the caption chips change the painted line where the line is a DOM element');
}).catch((e) => { console.error(e); process.exitCode = 1; });
