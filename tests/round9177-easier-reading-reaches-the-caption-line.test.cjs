// Round 9177: "Easier reading" reaches the caption line on its own.
//
// The setting widens letter spacing and line height on the page's paragraphs. The caption line got the
// spacing only because it is inherited from the wrapper, and never got the line height - so a two-line
// caption stayed tight while the rest of the page opened up. Measured on the commit before this one:
// line-height 27px with the setting off and 27px with it on.
//
// The rule names the overlay itself now, so the line follows the setting whether or not it sits inside
// the wrapper whose spacing it used to borrow.
const assert = require('node:assert/strict');
const path = require('node:path');

async function loadOwn(p) {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(300);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await loadOwn(p);
  const read = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const cs = getComputedStyle(ov);
    const px = parseFloat(cs.fontSize) || 0;
    return {
      lineHeight: Math.round(parseFloat(cs.lineHeight) || 0),
      ratio: px ? +(parseFloat(cs.lineHeight) / px).toFixed(2) : 0,
      letter: cs.letterSpacing,
      easy: document.documentElement.classList.contains('easy-read'),
    };
  });

  const off = await read();
  assert.ok(!off.easy, 'the setting starts off');
  await p.evaluate(() => document.getElementById('a11yEasy').click());
  await p.waitForTimeout(500);
  const on = await read();
  assert.ok(on.easy, 'the setting turned on');
  assert.ok(on.ratio > off.ratio + 0.2, 'the caption line opens up (' + off.ratio + ' -> ' + on.ratio + ' of the font size)');
  assert.ok(parseFloat(on.letter) > 0, 'and keeps the wider letter spacing (' + on.letter + ')');

  await p.evaluate(() => document.getElementById('a11yEasy').click());
  await p.waitForTimeout(400);
  const back = await read();
  assert.ok(Math.abs(back.ratio - off.ratio) < 0.05, 'turning it off closes the line back up (' + back.ratio + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Easier reading opens the caption line, and turning it off puts it back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
