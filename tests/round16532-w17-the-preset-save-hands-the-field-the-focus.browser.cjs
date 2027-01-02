// Round 16532 (lane w17): the preset save that needs a name hands the field the focus.
// "Save tuning preset" with the name box empty answers "Enter a preset name." in the presets card's live region and saves
// nothing - correctly. Measured on the base with a local video open: the notice was announced, and document.activeElement
// stayed on the Save chip, which sits after the name box in the page, so a keyboard user was told what was missing and then
// had to hunt backwards for it.
//
// The pin carries the fix's own promise and the neighbours it must not break: the notice still says what is missing, nothing
// is saved while the box is empty, and with a name typed the save still works and the box empties.
// GUARD-BUDGET: 150 s - measured 21 s on this box: one boot pair from the harness, one local clip loaded (the presets
// card only exists with a video open), one empty save, one named save.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const clip = '/tmp/w17-clip.webm';
  if (!fs.existsSync(clip)) {
    const src = require('./fixtures/clip-webm.b64.js');
    const b64 = typeof src === 'string' ? src : (src.b64 || src.data || '');
    fs.writeFileSync(clip, Buffer.from(String(b64), 'base64'));
  }
  const state = () => p.evaluate(() => {
    const a = document.activeElement;
    const n = document.getElementById('picName266');
    const m = document.getElementById('picPresetMsg266');
    let presets = [];
    try { presets = (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').picturePresets || []).map((x) => x.name); } catch (e) {}
    return {
      focus: a ? (a.id || a.tagName) : 'none',
      name: n ? n.value : null,
      notice: m ? (m.textContent || '').trim() : '',
      presets
    };
  });

  await openSource();
  // the presets card lives inside the picture card, which starts closed
  await p.evaluate(() => { const c = document.getElementById('picture266'); if (c) c.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  if (!await p.evaluate(() => !!(document.getElementById('picture266') || {}).open)) await p.click('#picture266 > summary');
  await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById('picPresets266'); if (s) s.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => { const s = document.getElementById('picPresets266'); return !!(s && s.offsetParent); }), true,
    'premise: the picture presets card is on the page with a video open');
  assert.equal(await p.evaluate(() => !!document.getElementById('picName266') && !!document.getElementById('picSave266')), true,
    'premise: the name box and the save chip are both there');

  // the empty save: the notice names what is missing and the box takes the focus
  await p.fill('#picName266', '');
  await p.click('#picSave266');
  await p.waitForTimeout(700);
  const empty = await state();
  assert.equal(/Enter a preset name/.test(empty.notice), true, 'the notice names what is missing, it read "' + empty.notice + '"');
  assert.deepEqual(empty.presets, [], 'nothing was saved while the box was empty, it holds ' + JSON.stringify(empty.presets));
  assert.equal(empty.focus, 'picName266',
    'the save handed the focus to the box it is asking about; it landed on ' + empty.focus);

  // and the save itself still works with a name in the box
  await p.fill('#picName266', 'Evening');
  await p.click('#picSave266');
  await p.waitForTimeout(700);
  const named = await state();
  assert.deepEqual(named.presets, ['Evening'], 'the named save reached the store, it holds ' + JSON.stringify(named.presets));
  assert.equal(named.name, '', 'the box emptied after the save, it holds "' + named.name + '"');
});
