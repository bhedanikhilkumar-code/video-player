// Round 8378 (worker 4): chapter ticks on the seek bar stay visible in forced-colours mode.
//
// `.ch-tick` is a 3px teal bar drawn with `background: var(--teal)` and nothing else - no border, no outline. Forced
// colours is the operating system's high-contrast mode and it forces `background-color` to Canvas, so the tick and the
// track behind it both become the same colour: measured, the tick's computed background went from rgb(58,138,119) to
// rgb(255,255,255) with the mode on, against a track that is Canvas too. The chapter marks a person placed on a long
// lecture disappear in the mode where they are most needed.
//
// Same family as 8370-8373: the indicator's only visual is a property the mode removes. The fix draws the tick in the
// system Highlight colour in that mode, which is what the palette row, the volume fill and the recent-switcher selection
// already do.
//
// Measured here in pixels, on the seek bar itself with the local player's card open, because a computed background is a
// claim about what should paint and the question is what does.
const assert = require('node:assert');
const { decodePNG } = require('./w4-measure.cjs');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');

  async function tickAgainstTrack(forced) {
    await p.emulateMedia({ forcedColors: forced ? 'active' : 'none' });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
    });
    await p.goto(origin + '?cb=r8378' + (forced ? 'f' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(400);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    for (let i = 0; i < 25; i += 1) {
      const ready = await p.evaluate(() => { const b = document.getElementById('lpChAdd'); return !!(b && !b.disabled); });
      if (ready) break;
      await p.waitForTimeout(200);
    }
    const add = await p.$('#lpChAdd');
    if (add) await add.click().catch(() => {});
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('lpSeekBar'); if (b) b.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(350);
    const box = await p.evaluate(() => {
      const t = document.querySelector('.ch-tick');
      const bar = document.getElementById('lpSeekBar');
      if (!t || !bar) return { ticks: document.querySelectorAll('.ch-tick').length };
      const a = t.getBoundingClientRect(), c = bar.getBoundingClientRect();
      return {
        ticks: document.querySelectorAll('.ch-tick').length,
        tick: [a.left, a.top, a.width, a.height],
        bar: [c.left, c.top, c.width, c.height],
        computed: getComputedStyle(t).backgroundColor
      };
    });
    if (!box.tick) return { ticks: box.ticks };
    assert.ok(box.tick[1] > 0 && box.tick[1] < 844, 'the seek bar did not come into view, so the sample would read the wrong place');
    const img = decodePNG(await p.screenshot());
    const sc = img.w / 390;
    const at = (x, y) => img.px(Math.round(x * sc), Math.round(y * sc));
    const tickPx = at(box.tick[0] + box.tick[2] / 2, box.tick[1] + box.tick[3] / 2);
    const trackPx = at(box.bar[0] + box.bar[2] - 8, box.bar[1] + box.bar[3] / 2);
    const dist = Math.abs(tickPx[0] - trackPx[0]) + Math.abs(tickPx[1] - trackPx[1]) + Math.abs(tickPx[2] - trackPx[2]);
    return { ticks: box.ticks, tickPx: tickPx.join(','), trackPx: trackPx.join(','), dist, computed: box.computed };
  }

  const normal = await tickAgainstTrack(false);
  console.log('  normal: ' + JSON.stringify(normal));
  assert.equal(normal.ticks, 1, 'the chapter tick did not render, so there is nothing to measure');
  assert.ok(normal.dist > 40, 'in the normal mode the tick must stand out from the track; if it does not, the sample is wrong');

  const forced = await tickAgainstTrack(true);
  console.log('  forced colours: ' + JSON.stringify(forced));
  assert.equal(forced.ticks, 1, 'the chapter tick did not render with forced colours on');
  assert.ok(forced.dist > 40,
    'the chapter tick must still stand out from the track in forced-colours mode: that mode forces background-color, ' +
    'so a tick drawn only as a background becomes the same colour as the bar it sits on');

  await p.emulateMedia({ forcedColors: 'none' });
  console.log('PASS: a chapter tick on the seek bar stands out from the track in both the normal mode and forced colours');
});
