// Round 9444: the frame editor's card names the redo key in full.
//
// Its hint read "In this card use Ctrl/Cmd+Z to undo, Shift+Z or Ctrl+Y to redo", but the card's own handler only
// answers Z while Ctrl or Cmd is held - a bare Shift+Z does nothing. A person reading the hint presses the key it
// prints and nothing happens. The audio card's hint (round 9443) already said Ctrl/Cmd+Shift+Z, so the two cards
// named the same key two ways, one of them wrong.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const box = document.getElementById('frameMarkup490');
    if (box && box.tagName === 'DETAILS') box.open = true;
  });
  await p.waitForTimeout(400);

  const hint = () => p.evaluate(() => {
    const card = document.getElementById('frameMarkup490');
    const ps = card ? Array.from(card.querySelectorAll('p.hint')) : [];
    const line = ps.map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /Ctrl\/Cmd\+Z/.test(t))[0] || '';
    return line;
  });

  const en = await hint();
  assert.ok(en, 'the frame card carries its undo hint');
  assert.match(en, /Ctrl\/Cmd\+Shift\+Z/, 'the hint names the whole redo key: ' + JSON.stringify(en));
  assert.doesNotMatch(en.replace(/Ctrl\/Cmd\+Shift\+Z/g, ''), /Shift\+Z/, 'and no bare Shift+Z is left in it: ' + JSON.stringify(en));

  // The bare key really does nothing: Shift+Z alone leaves the editor as it was, Ctrl+Shift+Z redoes.
  await p.evaluate(() => {
    document.getElementById('fmCapture490').click();
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const t = document.getElementById('fmText490');
    t.value = 'Round 9444';
    t.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('fmCentre490').click();
  });
  await p.waitForTimeout(400);
  const focusCard = () => p.evaluate(() => {
    const t = document.getElementById('fmText490');
    if (t && t.blur) t.blur();
    const card = document.getElementById('frameMarkup490');
    if (card) { card.setAttribute('tabindex', '-1'); card.focus(); }
  });
  const redoOn = () => p.evaluate(() => !(document.getElementById('fmRedo492') || {}).disabled);

  await focusCard();
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(400);
  assert.equal(await redoOn(), true, 'Ctrl + Z undoes the mark, so redo is offered');
  await p.keyboard.press('Shift+z');
  await p.waitForTimeout(400);
  assert.equal(await redoOn(), true, 'a bare Shift + Z does nothing, so redo is still offered');
  await p.keyboard.press('Control+Shift+z');
  await p.waitForTimeout(400);
  assert.equal(await redoOn(), false, 'Ctrl + Shift + Z redoes, so redo is spent');

  // Both languages name the whole key too.
  for (const want of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', null,{timeout:30000});
    await p.waitForTimeout(500);
    const cur = await hint();
    assert.equal(await p.evaluate(() => document.documentElement.lang), want, 'switched to ' + want);
    assert.match(cur, /Ctrl\/Cmd\+Shift\+Z/, 'the ' + want + ' hint names the whole key: ' + JSON.stringify(cur));
    assert.doesNotMatch(cur.replace(/Ctrl\/Cmd\+Shift\+Z/g, ''), /Shift\+Z/, 'and no bare Shift+Z in ' + want + ': ' + JSON.stringify(cur));
  }

  console.log('Round 9444: the frame card names Ctrl/Cmd+Shift+Z, and a bare Shift+Z is shown to do nothing');
  process.exit(0);
});
