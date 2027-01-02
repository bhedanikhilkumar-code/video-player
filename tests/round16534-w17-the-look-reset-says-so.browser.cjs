// Round 16534 (lane w17): the look reset says so after the reload it does.
// "Reset look and feel" asks first, clears the look keys and reloads the page. Measured on the base with theme dark, accent
// pink and Larger text on: after the OK the page reloaded - window state gone, focus on the body, scroll back at the top - and
// nothing said what had happened, so the person sees colours change and the page jump with no word about it.
//
// The pin carries the fix's own promise and the neighbours it must not break: the question still names what goes back to
// default, Cancel still leaves the look alone, the reset still lands (theme, accent and text size back to default after the
// reload), and the boot that follows says it once - and only once.
// GUARD-BUDGET: 150 s - measured 52 s on this box: one boot pair from the harness, one seed and reload, one cancelled
// press, one confirmed press with its reload, one second reload to prove the note does not repeat.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const look = () => p.evaluate(() => {
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
    const t = document.getElementById('vpToast');
    return {
      theme: document.documentElement.getAttribute('data-theme'),
      bigText: document.documentElement.classList.contains('big-text'),
      prefTheme: prefs.theme || null,
      prefAccent: prefs.accent || null,
      prefBigText: prefs.bigText === true,
      toast: t ? (t.textContent || '').trim() : ''
    };
  });
  const openHelp = () => p.evaluate(() => {
    const b = document.getElementById('resetLookBtn');
    const s = b && b.closest('section');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    if (b) b.scrollIntoView({ block: 'center' });
    return !!b;
  });
  const ask = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return null;
    const m = document.getElementById('vpAskMessage');
    return { msg: m ? m.textContent : '', buttons: [...bg.querySelectorAll('button')].map((b) => b.textContent) };
  });
  const press = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const bs = [...bg.querySelectorAll('button')];
    (bs[bs.length - 1] || bg).click();
    return true;
  });

  // the look a person could have chosen
  await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    v.theme = 'dark'; v.accent = 'pink'; v.bigText = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(2000);

  // premise: the chosen look is on
  const before = await look();
  assert.equal(before.prefTheme, 'dark', 'premise: the stored theme is dark, it is ' + before.prefTheme);
  assert.equal(before.bigText, true, 'premise: Larger text is on before the reset');

  assert.equal(await openHelp(), true, 'premise: the reset chip is on the page');
  await p.waitForTimeout(300);

  // Cancel leaves the look alone
  await p.click('#resetLookBtn');
  await p.waitForTimeout(500);
  const q = await ask();
  assert.equal(!!q, true, 'the chip asked first');
  assert.equal(/Theme, accent, card style/.test(q.msg), true, 'the question names what goes back to default, it said "' + q.msg.slice(0, 60) + '"');
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const bs = [...bg.querySelectorAll('button')]; bs[0].click(); });
  await p.waitForTimeout(600);
  const cancelled = await look();
  assert.equal(cancelled.prefTheme, 'dark', 'Cancel left the theme alone, it is ' + cancelled.prefTheme);
  assert.equal(cancelled.bigText, true, 'Cancel left Larger text on');

  // the real reset: it reloads, the look is back to default, and the boot says it once
  await p.click('#resetLookBtn');
  await p.waitForTimeout(500);
  assert.equal(!!await ask(), true, 'the second press asked too');
  await Promise.all([
    p.waitForNavigation({ waitUntil: 'load', timeout: 60000 }),
    press()
  ]);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  // the note is up for a couple of seconds and then goes, so it is caught as it appears rather than after the wait
  const saidIt = await p.waitForFunction(() => /Look reset to default/.test((document.getElementById('vpToast') || {}).textContent || ''),
    null, { timeout: 20000 }).then(() => true).catch(() => false);
  const after = await look();
  assert.equal(after.prefTheme, null, 'the reset cleared the stored theme, it holds ' + after.prefTheme);
  assert.equal(after.prefAccent, null, 'the reset cleared the stored accent, it holds ' + after.prefAccent);
  assert.equal(after.bigText, false, 'the reset took Larger text off');
  assert.equal(saidIt, true, 'the boot after the reset said what happened, the note read "' + after.toast + '"');

  // and only once: the next visit is quiet
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const again = await look();
  assert.equal(/Look reset to default/.test(again.toast), false,
    'the next visit does not say it again, the note read "' + again.toast + '"');
});
