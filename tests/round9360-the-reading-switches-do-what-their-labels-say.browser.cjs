// Round 9360: the three reading switches in Help > Accessibility, each read off the page.
//
// "Larger text" - a paragraph and a label go from 14px to 16px.
// "Easier reading (wider letter and line spacing)" - the same paragraph gains letter spacing and a taller line.
// "Calm motion (keep glass, stop animations)" - the app's landing animation stops, and the page keeps its glass class.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'vp-land';
    d.id = 'probe9360';
    document.body.appendChild(d);
  });
  const read = () => p.evaluate(() => {
    const para = document.getElementById('faq9a');
    const label = document.querySelector('.label');
    const cs = getComputedStyle(para);
    return {
      paraFont: cs.fontSize,
      labelFont: label ? getComputedStyle(label).fontSize : null,
      spacing: cs.letterSpacing,
      line: cs.lineHeight,
      anim: getComputedStyle(document.getElementById('probe9360')).animationName,
      cls: document.documentElement.className,
    };
  });
  const toggle = async (id, on) => {
    await p.evaluate(({ id, on }) => { const c = document.getElementById(id); c.checked = on; c.dispatchEvent(new Event('change', { bubbles: true })); }, { id, on });
    await p.waitForTimeout(400);
  };

  const base = await read();
  assert.equal(base.paraFont, '14px', 'a paragraph starts at 14px (' + base.paraFont + ')');
  assert.equal(base.spacing, 'normal', 'with normal letter spacing (' + base.spacing + ')');
  assert.notEqual(base.anim, 'none', 'and the landing animation runs (' + base.anim + ')');

  await toggle('a11yBig', true);
  const big = await read();
  assert.equal(big.paraFont, '16px', 'Larger text takes the paragraph to 16px (' + big.paraFont + ')');
  assert.equal(big.labelFont, '16px', 'and the labels with it (' + big.labelFont + ')');
  await toggle('a11yBig', false);

  await toggle('a11yEasy', true);
  const easy = await read();
  assert.notEqual(easy.spacing, 'normal', 'Easier reading widens the letters (' + easy.spacing + ')');
  assert.ok(parseFloat(easy.line) > parseFloat(base.line), 'and the lines (' + base.line + ' -> ' + easy.line + ')');
  await toggle('a11yEasy', false);

  await toggle('a11yCalm', true);
  const calm = await read();
  assert.equal(calm.anim, 'none', 'Calm motion stops the animation (' + calm.anim + ')');
  assert.match(calm.cls, /calm-motion/, 'and marks the page calm (' + calm.cls + ')');
  assert.match(calm.cls, /tipcap/, 'while the glass stays (' + calm.cls + ')');

  console.log('Round 9360: Larger text 14 -> 16px, Easier reading spacing ' + base.spacing + ' -> ' + easy.spacing + ' and line ' + base.line + ' -> ' + easy.line + ', Calm motion ' + base.anim + ' -> ' + calm.anim);
  process.exit(0);
});
