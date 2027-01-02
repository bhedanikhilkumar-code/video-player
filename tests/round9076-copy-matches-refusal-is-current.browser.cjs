// Round 9076: a failed Copy matches click must replace an unrelated theme note.
// Exercise the real copy helper with both clipboard paths refused, then allow a
// write and check that the same button reports success only after that write.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    favs: [{ id: 'favfavfav01', title: 'Alpha clip', dur: 60 }], queue: [], later: [], hist: [],
  })));
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) {
    await library.locator('.sec-toggle').click();
  }
  await p.locator('#libSearch').fill('alpha');
  const copy = p.locator('#libCopyMatchBtn');
  await copy.scrollIntoViewIfNeeded();
  await p.evaluate(() => {
    window.copy9076 = { attempted: 0, fallback: 0, written: '', allow: false };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      async writeText(text) {
        window.copy9076.attempted++;
        if (!window.copy9076.allow) throw new Error('Clipboard denied');
        window.copy9076.written = text;
      },
    } });
    document.execCommand = () => { window.copy9076.fallback++; return false; };
  });
  const shown = p.locator('#vpToast.show .vp-toast-text3391');
  await copy.focus();
  await p.keyboard.press('d');
  assert.match(await shown.textContent(), /^Theme:/);
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.copy9076.fallback === 1);
  assert.deepEqual(await p.evaluate(() => window.copy9076), {
    attempted: 1, fallback: 1, written: '', allow: false,
  });
  assert.equal(await shown.textContent(), 'Could not copy. Try again.');
  // Let both the refusal and the temporarily displaced theme note finish.
  await p.waitForFunction(() => /^Theme:/.test(document.querySelector('#vpToast.show .vp-toast-text3391')?.textContent || ''));
  await p.locator('#vpToast.show').evaluate(el => el.click());
  await p.evaluate(() => { window.copy9076.allow = true; });
  await copy.click();
  await p.waitForFunction(() => window.copy9076.written !== '');
  assert.equal(await p.evaluate(() => window.copy9076.written), '1. Alpha clip - https://youtu.be/favfavfav01');
  assert.equal(await shown.textContent(), '1 matches copied');
  console.log('PASS Copy matches reports a refused write at once');
}).catch(e => { console.error(e); process.exitCode = 1; });
