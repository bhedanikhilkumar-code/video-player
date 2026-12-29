// Round 9758 (w2): four settings in my lane paint something other than their own row - "Easier reading" and "High
// contrast" put a class on the page that the caption line reads, "Subtitles on top" places the overlay, "Own subtitle
// size" sets its type. Each one is stored, so each one has to be applied by a paint that runs at boot, before any
// control is touched. That is the half a click-through audit never reaches: it is easy to make a setting work on the
// click and have the page come back to its default on the next load.
//
// Measured on the caption line itself, because a class on <html> is a promise and the line is the delivery: the overlay's
// line-height, background, top offset and font size are read from computed style. Both directions, on and off, each
// across a reload - a page that ignored the setting entirely would pass the "off" half.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  const ready = () => p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await ready();

  const loadFile = async () => {
    await p.evaluate(() => {
      const i = document.getElementById('linkInput');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('loadBtn').click();
    });
    await p.waitForTimeout(2400);
    await p.locator('#subFile314').setInputFiles(fixture);
    await p.waitForTimeout(1000);
  };
  const state = () => p.evaluate(() => {
    const o = document.getElementById('subOv314');
    const cs = o ? getComputedStyle(o) : null;
    const box = (id) => { const e = document.getElementById(id); return e ? e.checked : null; };
    return {
      easy: document.documentElement.classList.contains('easy-read'),
      hc: document.documentElement.classList.contains('high-contrast'),
      cbEasy: box('a11yEasy'), cbHc: box('a11yHc'),
      lh: cs ? parseFloat(cs.lineHeight) : null,
      bg: cs ? cs.backgroundColor : null,
      top: o ? o.style.top : null,
      fs: cs ? parseFloat(cs.fontSize) : null
    };
  });
  const setBox = async (id, on) => {
    await p.evaluate(([i, o]) => { const e = document.getElementById(i); e.checked = o; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, on]);
    await p.waitForTimeout(400);
  };
  const click = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(400); };

  await loadFile();
  const plain = await state();
  assert.equal(plain.easy, false, 'easier reading starts off');
  assert.equal(plain.hc, false, 'high contrast starts off');

  // Turn all four on, then reload: nothing is clicked after the reload.
  await setBox('a11yEasy', true);
  await setBox('a11yHc', true);
  await click('subTopBtn329');
  await click('subSizeBtn329'); // the cycle runs medium -> large -> small, so one step is Large
  const onNow = await state();
  assert.equal(onNow.easy, true, 'easier reading applies on the click');
  assert.equal(onNow.top, '7%', 'the line moves to the top on the click');

  await p.reload();
  await ready();
  await p.waitForTimeout(600);
  await loadFile();
  const onBoot = await state();
  assert.equal(onBoot.easy, true, 'easier reading is applied by the boot paint');
  assert.equal(onBoot.hc, true, 'high contrast is applied by the boot paint');
  assert.equal(onBoot.cbEasy, true, 'the easier-reading switch reads on after the reload');
  assert.equal(onBoot.cbHc, true, 'the high-contrast switch reads on after the reload');
  assert.ok(onBoot.lh > plain.lh, 'the caption line keeps its wider line height (' + plain.lh + ' -> ' + onBoot.lh + ')');
  assert.equal(onBoot.bg, 'rgb(0, 0, 0)', 'the caption line keeps its solid black under high contrast');
  assert.equal(onBoot.top, '7%', 'the caption line stays at the top');
  assert.ok(onBoot.fs > plain.fs, 'the caption line keeps the larger size (' + plain.fs + ' -> ' + onBoot.fs + ')');

  // Back off again, reload: the defaults come back, so nothing here is "always on".
  await setBox('a11yEasy', false);
  await setBox('a11yHc', false);
  await click('subTopBtn329');
  await click('subSizeBtn329'); // large -> small
  await click('subSizeBtn329'); // small -> medium, back to where it started
  await p.reload();
  await ready();
  await p.waitForTimeout(600);
  await loadFile();
  const offBoot = await state();
  assert.equal(offBoot.easy, false, 'easier reading stays off after a reload');
  assert.equal(offBoot.hc, false, 'high contrast stays off after a reload');
  assert.equal(offBoot.top, '', 'the caption line is back at the bottom');
  assert.equal(offBoot.fs, plain.fs, 'and back at the medium size (' + offBoot.fs + ' vs ' + plain.fs + ')');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
