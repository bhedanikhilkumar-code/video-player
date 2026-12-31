// GUARD-BUDGET: 120 s - one boot at a phone width, two clears and one reload; measured ~35 s per pass (the harness runs it
// twice: fine pointer, then coarse)
// Run: node tests/round16753-a-cleared-entry-that-comes-back-says-so.browser.cjs
// Round 16753 (w30): the storage card's clear toast said "Cleared - reloading..." for every entry, including the three the
// app writes back at the next boot. Measured at 390x844: Clear Settings (vp-prefs.v1), confirm, toast "Cleared -
// reloading...", the store 3912 -> 0, and after the reload it is back at 3913. The row says "frees nothing" and the card
// hint explains it before the tap, but the sentence at the moment of the clear claimed only the clear.
//
// The guard holds the claim: an entry the app writes back says so when it is cleared and is shown to come back after the
// reload; an entry it does not write back keeps the plain sentence.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  const SEED = 'vp-w30seed16753.v1';

  const toast = () => p.evaluate(() => {
    const t = [...document.querySelectorAll('[role=status]')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(x => /^Cleared/i.test(x));
    return t[t.length - 1] || '';
  });
  const openCard = async () => {
    await p.waitForFunction(() => !!document.getElementById('storageSum298'), null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.locator('#storageSum298').click();
    await p.waitForTimeout(500);
  };
  const clearEntry = async (name) => {
    const first = await p.evaluate((nm) => {
      const b = [...document.querySelectorAll('#storageRows298 button')].find(x => new RegExp('^Clear ' + nm, 'i').test(x.getAttribute('aria-label') || ''));
      if (!b) return false; b.setAttribute('data-w30c', '1'); return true;
    }, name);
    assert.ok(first, 'the card offers "Clear ' + name + '"');
    await p.locator('[data-w30c="1"]').scrollIntoViewIfNeeded().catch(() => {});
    await p.locator('[data-w30c="1"]').click({ timeout: 8000 }).catch(async () => { await p.locator('[data-w30c="1"]').focus(); await p.keyboard.press('Enter'); });
    await p.waitForTimeout(700);
    const armed = await p.evaluate((nm) => {
      const b = [...document.querySelectorAll('#storageRows298 button')].find(x => new RegExp('^Tap again to clear ' + nm, 'i').test(x.getAttribute('aria-label') || ''));
      if (!b) return false; b.setAttribute('data-w30c2', '1'); return true;
    }, name);
    assert.ok(armed, 'the chip arms on the first press (' + name + ')');
    await p.locator('[data-w30c2="1"]').scrollIntoViewIfNeeded().catch(() => {});
    await p.locator('[data-w30c2="1"]').click({ timeout: 8000 }).catch(async () => { await p.locator('[data-w30c2="1"]').focus(); await p.keyboard.press('Enter'); });
    await p.waitForTimeout(500);
    return toast();
  };

  await p.evaluate((k) => { localStorage.setItem(k, 'x'.repeat(240)); }, SEED);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await openCard();

  // 1. the entry the app writes back
  const said = await clearEntry('Settings');
  assert.match(said, /written back when the app reloads/i, 'clearing an entry the app writes back says so; the toast read ' + JSON.stringify(said));
  await p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => !!document.getElementById('storageSum298'), null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const back = await p.evaluate(() => { try { return (localStorage.getItem('vp-prefs.v1') || '').length; } catch (e) { return -1; } });
  assert.ok(back > 0, 'and the entry is really back after the reload, which is what the sentence claims; the store holds ' + back + ' characters');

  // 2. an entry the app does not write back keeps the plain sentence
  await openCard();
  const plain = await clearEntry('vp-w30seed16753.v1');
  assert.match(plain, /^Cleared - reloading/i, 'an entry that stays gone keeps the plain sentence; the toast read ' + JSON.stringify(plain));
  assert.ok(!/written back/i.test(plain), 'and it does not claim to be written back; the toast read ' + JSON.stringify(plain));

  console.log('PASS round16753: the written-back entry says so (' + JSON.stringify(said) + ') and comes back; the plain entry says ' + JSON.stringify(plain));
});
