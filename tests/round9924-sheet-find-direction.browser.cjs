// Round 9924 (worker 17): the shortcut sheet's own find box.
//
// Round 9922 left this field out because the sheet's markup is built when the sheet opens, so it is not in the document
// at boot. Main's rule for this round is that the field is asserted to exist and the round fails if the sheet did not
// open - a conditional assertion would pass on a sheet that never appeared, which is the check that looks like a guard
// and is not one.
//
// The sheet opens on "?" (round 5539 kept that key for the sheet only while no device file is in front), so the test
// presses it the way a person would and then reads the field.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const HE = 'שיר ארוך בעברית';
  const AR = 'أغنية عربية طويلة';
  const LA = 'plain english query';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('?');
  await p.waitForFunction(() => !!document.getElementById('scHelpOverlay'), null, { timeout: 5000 });

  // The field must be there. This is not inside a conditional: if the sheet did not open, the round fails here.
  const present = await p.evaluate(() => !!document.getElementById('scSheetFind'));
  assert.equal(present, true, 'the sheet opened and its find box is in the document');

  const st = await p.evaluate(({ HE, AR, LA }) => {
    const el = document.getElementById('scSheetFind');
    const r = el.getBoundingClientRect();
    const rec = { visible: !!(r.width && r.height), dir: el.getAttribute('dir'), placeholder: el.getAttribute('placeholder') || '' };
    el.value = HE; rec.heb = getComputedStyle(el).direction;
    el.value = AR; rec.ar = getComputedStyle(el).direction;
    el.value = LA; rec.lat = getComputedStyle(el).direction;
    el.value = ''; rec.empty = getComputedStyle(el).direction;
    return rec;
  }, { HE, AR, LA });

  assert.equal(st.visible, true, 'the find box is visible in the open sheet');
  assert.equal(st.dir, 'auto', 'the find box carries dir="auto" (got ' + st.dir + ')');
  assert.equal(st.heb, 'rtl', 'a Hebrew query lays out right to left');
  assert.equal(st.ar, 'rtl', 'an Arabic query lays out right to left');
  assert.equal(st.lat, 'ltr', 'a Latin query still lays out left to right');
  assert.equal(st.empty, 'ltr', 'the box is left to right when it is empty, so its placeholder reads normally');

  assert.deepEqual(errors, []);
  console.log('PASS the shortcut sheet opens on ? and its find box follows the script of the query');
}).catch((e) => { console.error(e); process.exitCode = 1; });
