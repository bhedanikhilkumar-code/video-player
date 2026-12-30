// Round 9079: answering an empty match action must not wait behind a theme note.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    favs: [{ id: 'favfavfav01', title: 'Alpha clip', dur: 60 }, { id: 'favfavfav02', title: 'Beta clip', dur: 90 }], queue: [], later: [], hist: [],
  })));
  const answers = [];
  for (const [chip, query, filter] of [
    ['#libCopyMatchBtn', 'missing from every list', false],
    ['#libPlMatchBtn', 'alpha', true],
  ]) {
    await boot();
    const library = p.locator('#library');
    if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) {
      await library.locator('.sec-toggle').click();
    }
    if (filter) {
      const length = p.locator('#favLenBtn304');
      for (let i = 0; i < 3; i++) await length.click();
      assert.match(await length.textContent(), /over 30 min/);
    }
    await p.locator('#libSearch').fill(query);
    const action = p.locator(chip);
    await action.focus();
    const shown = p.locator('#vpToast.show .vp-toast-text3391');
    await p.keyboard.press('d');
    assert.match(await shown.textContent(), /^Theme:/);
    await p.keyboard.press('Enter');
    answers.push(await shown.textContent());
  }
  assert.deepEqual(answers, ['Nothing matches to copy.', 'These filters are hiding every match.']);
  console.log('PASS empty search actions answer before an unrelated note');
}).catch(e => { console.error(e); process.exitCode = 1; });
