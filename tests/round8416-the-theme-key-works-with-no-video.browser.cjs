// The shortcut sheet names D with no condition - "switch between dark and light theme" - but the key only
// reached a handler while a link video was loaded. Driven with nothing open and again with a local file
// open: nothing happened in either state, and the keydown was taken by no one. It has its own listener now,
// outside every player's branch, and it flips to the opposite of the theme in effect so from Auto it always
// does what its words say.
// Round 8416.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const st = () => p.evaluate(() => ({
    theme: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').theme,
    data: document.documentElement.getAttribute('data-theme'),
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    focus: (document.activeElement && (document.activeElement.id || document.activeElement.tagName)) || '',
  }));
  const clearToast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });

  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => document.body.click());
  await p.waitForTimeout(150);

  // 1. Nothing open: D does what the sheet says.
  await clearToast();
  const start = await st();
  assert.equal(start.theme, 'auto', 'the theme starts on Auto (' + start.theme + ')');
  assert.equal(start.focus, 'BODY', 'and nothing has focus (' + start.focus + ')');
  await p.keyboard.press('d');
  await p.waitForTimeout(350);
  const first = await st();
  assert.notEqual(first.theme, 'auto', 'D leaves Auto rather than doing nothing (' + first.theme + ')');
  assert.equal(first.theme, start.data === 'dark' ? 'light' : 'dark',
    'it flips to the opposite of the theme that was in effect (' + start.data + ' -> ' + first.theme + ')');
  assert.match(first.toast, /Theme: (Dark|Light)/, 'and says which theme it switched to (' + first.toast + ')');

  // 2. Pressing again flips back, so it is a switch and not a one-way trip.
  await clearToast();
  await p.keyboard.press('d');
  await p.waitForTimeout(350);
  const second = await st();
  assert.notEqual(second.theme, first.theme, 'a second press flips it back (' + first.theme + ' -> ' + second.theme + ')');

  // 3. Quiet while typing, which the sheet's own note requires.
  await p.evaluate(() => { const s = document.getElementById('libSearch'); if (s) s.focus(); });
  const typingBefore = await st();
  await p.keyboard.press('d');
  await p.waitForTimeout(300);
  const typingAfter = await st();
  assert.equal(typingAfter.theme, typingBefore.theme, 'D does nothing while a text box has focus (' + typingBefore.theme + ' -> ' + typingAfter.theme + ')');
  assert.equal(typingAfter.focus, 'libSearch', 'and the text box keeps focus (' + typingAfter.focus + ')');

  // 4. With a file open it flips once per press, not twice.
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  // The file chooser keeps focus after picking, and an input is exactly where the sheet says keys stay
  // quiet - so put focus back on the page before pressing, and check it got there.
  await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); document.body.click(); });
  await p.waitForTimeout(200);
  const fileFocus = await st();
  assert.equal(fileFocus.focus, 'BODY', 'focus is back on the page before the key is pressed (' + fileFocus.focus + ')');
  await clearToast();
  const fileBefore = await st();
  await p.keyboard.press('d');
  await p.waitForTimeout(350);
  const fileAfter = await st();
  assert.notEqual(fileAfter.theme, fileBefore.theme, 'with a file open D still switches the theme (' + fileBefore.theme + ' -> ' + fileAfter.theme + ')');
  assert.match(fileAfter.toast, /Theme: (Dark|Light)/, 'and says so (' + fileAfter.toast + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the theme key works with no video open and with a file open, flips once, and stays quiet while typing');
}).catch((e) => { console.error(e); process.exitCode = 1; });
