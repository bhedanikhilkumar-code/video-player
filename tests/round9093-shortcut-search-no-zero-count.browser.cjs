// Round 9093: a search that matches nothing printed a count of zero - "Showing 0 of 59 shortcuts." in the
// settings panel and in the ? sheet - beside the line that already said nothing matched. Zero is a state
// to name with the next step in it, so the no-match line carries it and the count stays quiet; the count
// still speaks for what is left when a word does match. Both surfaces take the same sentence, and both
// keep it in the page's language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const deva = /[\u0900-\u097F]/;
  const NOWORD = 'zzzxxy-no-such-shortcut';
  const EN = 'No shortcut matches that. Try another key or word.';

  async function panel(q) {
    return p.evaluate((v) => {
      const i = document.getElementById('scFind');
      i.value = v; i.dispatchEvent(new Event('input', { bubbles: true }));
      const c = document.getElementById('scFindCount'), e = document.getElementById('scFindEmpty');
      return { count: c.hidden ? '' : c.textContent, hint: e.hidden ? '' : e.textContent };
    }, q);
  }
  async function sheet(q) {
    return p.evaluate((v) => {
      const i = document.getElementById('scSheetFind');
      i.value = v; i.dispatchEvent(new Event('input', { bubbles: true }));
      const c = document.getElementById('scSheetFindCount'), e = document.getElementById('scSheetFindNone');
      return { count: c.hidden ? '' : c.textContent, hint: e.hidden ? '' : e.textContent };
    }, q);
  }
  async function openSheet() {
    await p.keyboard.press('Shift+Slash');
    await p.waitForFunction(() => {
      const o = document.getElementById('scHelpOverlay');
      const r = o ? o.getBoundingClientRect() : null;
      return !!r && r.width > 0 && r.height > 0;
    }, null, { timeout: 10000 });
  }

  await p.evaluate(() => {
    document.getElementById('controls').hidden = false;
    document.getElementById('scBox').open = true;
  });
  await p.waitForTimeout(300);

  // English, panel: no match names the state and the next step, with no zero count over it.
  const none = await panel(NOWORD);
  assert.equal(none.count, '', 'the panel prints no count when nothing matches');
  assert.equal(none.hint, EN, 'the panel hint says what to try instead (' + none.hint + ')');
  const some = await panel('volume');
  assert.equal(some.hint, '', 'a word that matches hides the no-match line');
  assert.match(some.count, /^Showing [1-9]|^Showing one/, 'and the count comes back for what is left (' + some.count + ')');
  const cleared = await panel('');
  assert.equal(cleared.count, '', 'an empty box shows no count');
  assert.equal(cleared.hint, '', 'and no no-match line either');

  // English, ? sheet: the same answer, because the same question is being asked.
  await openSheet();
  const sheetNone = await sheet(NOWORD);
  assert.equal(sheetNone.count, '', 'the sheet prints no count when nothing matches');
  assert.equal(sheetNone.hint, EN, 'the sheet hint says what to try instead (' + sheetNone.hint + ')');
  const sheetSome = await sheet('volume');
  assert.equal(sheetSome.hint, '', 'a word that matches hides the sheet no-match line');
  assert.match(sheetSome.count, /^Showing [1-9]|^Showing one/, 'and the sheet count comes back (' + sheetSome.count + ')');
  const sheetCleared = await sheet('');
  assert.equal(sheetCleared.count, '', 'an empty sheet box shows no count');

  // Hindi: both hints are the page's language, not the English sentence left behind.
  await p.evaluate(() => { document.getElementById('scSheetFind').value = ''; });
  await p.keyboard.press('Escape');
  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null,{timeout:30000});
  await p.waitForTimeout(900);
  const hiNone = await panel(NOWORD);
  assert.equal(hiNone.count, '', 'the panel still prints no count in Hindi');
  assert.ok(deva.test(hiNone.hint), 'the panel hint is translated (' + hiNone.hint + ')');
  assert.ok(!/Try another key/.test(hiNone.hint), 'and not the English sentence (' + hiNone.hint + ')');
  const hiSome = await panel('volume');
  assert.ok(deva.test(hiSome.count) && /\d/.test(hiSome.count), 'the count comes back translated and numbered (' + hiSome.count + ')');
  await openSheet();
  const hiSheet = await sheet(NOWORD);
  assert.equal(hiSheet.count, '', 'the sheet still prints no count in Hindi');
  assert.ok(deva.test(hiSheet.hint), 'the sheet hint is translated (' + hiSheet.hint + ')');
  assert.ok(!/Try another key/.test(hiSheet.hint), 'and not the English sentence (' + hiSheet.hint + ')');

  assert.deepEqual(errors, []);
  console.log('PASS both shortcut search surfaces name the empty state instead of printing a zero count');
}).catch((e) => { console.error(e); process.exitCode = 1; });
