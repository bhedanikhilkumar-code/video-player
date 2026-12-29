// Round 9174: one owner for where the app's own subtitle line sits.
//
// Two controls wrote the overlay's place: "Subtitles on top" (top 7%, bottom auto) and the position
// chips (bottom 15% / 24%). Whichever painted last won, and the on-top button repainted on every load,
// so a reader who chose "High" got the bottom of the frame back after a reload. Measured on the commit
// before this one: High set the line to bottom 107px, and after a reload the same choice read 31px.
//
// One function owns the place now and both controls ask it: top wins while "Subtitles on top" is on,
// and the chips' offset is what applies when it is off.
const assert = require('node:assert/strict');
const path = require('node:path');

async function loadOwnFile(p) {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(400);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await loadOwnFile(p);
  const place = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const cs = getComputedStyle(ov);
    return { bottom: Math.round(parseFloat(cs.bottom) || 0), top: cs.top };
  });

  const base = await place();
  await p.evaluate(() => document.querySelectorAll('#lpSubPos356 button')[2].click());
  await p.waitForTimeout(300);
  const high = await place();
  assert.ok(high.bottom > base.bottom + 10, 'High moves the line up (' + base.bottom + ' -> ' + high.bottom + ')');

  // The reload is the assertion: the choice has to survive the on-top button repainting on load.
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(700);
  await loadOwnFile(p);
  const afterReload = await place();
  assert.ok(afterReload.bottom > base.bottom + 10, 'the choice survives a reload (' + base.bottom + ' -> ' + afterReload.bottom + ')');

  // And the other control still wins while it is on, without either of them clobbering the other.
  await p.evaluate(() => document.getElementById('subTopBtn329').click());
  await p.waitForTimeout(300);
  const onTop = await place();
  assert.ok(onTop.top !== 'auto' && onTop.top !== '', 'Subtitles on top puts the line at the top (' + JSON.stringify(onTop) + ')');
  await p.evaluate(() => document.getElementById('subTopBtn329').click());
  await p.waitForTimeout(300);
  const offTop = await place();
  assert.ok(offTop.bottom > base.bottom + 10, 'turning it off brings the chosen place back (' + offTop.bottom + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one owner for where the own line sits, and the choice survives a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
