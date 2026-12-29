// Round 9184: one fold for every finder.
//
// Hindi and Gujarati are written with or without the chandrabindu and the nukta - "फ़ाइल" and "फाइल" are
// the same word to a reader. The palette and the caption search each folded both sides of the comparison;
// the shortcut sheet's finder compared raw text. So the same word found 24 shortcuts in the palette's box
// and none in the sheet's, and a reader who writes it the plain way was told nothing matches.
//
// One fold now, used by all three finders, so the word finds the same rows wherever it is typed.
const assert = require('node:assert/strict');

// The line reads "61 में से 3 शॉर्टकट दिख रहे हैं." - total first, matches second.
const number = (s) => { const m = String(s).match(/\d+/g); return m ? Number(m[m.length - 1]) : -1; };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // The sheet's finder, with the plain spelling and with the nukta one.
  await p.keyboard.press('?');
  await p.waitForTimeout(700);
  const sheet = async (q) => p.evaluate((word) => {
    const box = document.getElementById('scSheetFind');
    box.value = word; box.dispatchEvent(new Event('input', { bubbles: true }));
    const list = document.querySelector('#scHelpOverlay .sc-help-list');
    const shown = [].slice.call(list.children).filter((li) => !li.hidden).length;
    return { count: document.getElementById('scSheetFindCount').textContent, shown };
  }, q);
  const plain = await sheet('फाइल');
  const nukta = await sheet('फ़ाइल');
  assert.ok(number(nukta.count) > 0, 'the nukta spelling finds shortcuts (' + nukta.count + ')');
  assert.ok(number(plain.count) > 0, 'the plain spelling finds them too (' + plain.count + ')');
  assert.equal(number(plain.count), number(nukta.count), 'both spellings find the same shortcuts');
  assert.equal(plain.shown, nukta.shown, 'and show the same rows');

  // The palette folds the same word, so the two finders agree about it.
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(500);
  const pal = await p.evaluate((word) => {
    const inp = document.getElementById('vpPalIn');
    inp.value = word; inp.dispatchEvent(new Event('input', { bubbles: true }));
    return document.querySelectorAll('.vp-pal-item').length;
  }, 'फाइल');
  assert.ok(pal > 0, 'the palette finds the plain spelling too (' + pal + ' rows)');

  assert.deepEqual(errors, []);
  console.log('PASS one fold for every finder');
}).catch((e) => { console.error(e); process.exitCode = 1; });
