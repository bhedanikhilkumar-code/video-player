// Round 9219: the sheet's voice key says so on a browser that cannot listen.
//
// The mic button hides itself where the browser has no speech recognition (some iPhones - the code says so),
// which is right: the feature never shows up broken. But V is printed in the shortcut sheet as "search your
// videos with your voice" with no condition, so on those browsers the key was silently dead - pressed, nothing
// happened, nothing said. It says so now.
//
// The test drives both halves. Where the button is there (this browser has speech recognition), V must still do
// its real job and explain a refused microphone in the search card. Where the button is hidden - the state a
// browser without speech recognition puts it in - V must say it cannot listen, in the page's language.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const loadLink = async () => {
    await p.evaluate(() => {
      const i = document.getElementById('linkInput') || document.querySelector('#link input');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      (document.getElementById('loadBtn') || document.querySelector('#link button')).click();
    });
    await p.waitForTimeout(1400);
  };

  await loadLink();
  const sr = await p.evaluate(() => !!(window.SpeechRecognition || window.webkitSpeechRecognition));
  const micShown = await p.evaluate(() => { const b = document.getElementById('vsMic'); return !!(b && !b.hidden); });
  assert.equal(micShown, sr, 'the mic button is shown exactly where the browser can listen (' + sr + ')');

  if (micShown) {
    await p.evaluate(() => { const m = document.getElementById('libSearchMsg'); if (m) m.textContent = ''; });
    await p.keyboard.press('v');
    await p.waitForTimeout(2200);
    const msg = await p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
    assert.ok(/microphone|voice search/i.test(msg), 'with the button there, V still starts the search and explains a refused microphone (' + JSON.stringify(msg) + ')');
  }

  // The state a browser without speech recognition leaves: the button is hidden, the key is still printed.
  await p.evaluate(() => {
    const b = document.getElementById('vsMic');
    if (b) { b.hidden = true; b.style.display = 'none'; }
    const t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.keyboard.press('v');
  await p.waitForTimeout(500);
  const said = (await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')).trim();
  assert.ok(/voice search/i.test(said), 'V says it cannot listen where the mic is hidden (' + JSON.stringify(said) + ')');
  assert.ok(/type/i.test(said), 'and what to do instead (' + JSON.stringify(said) + ')');

  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await loadLink();
  await p.evaluate(() => {
    const b = document.getElementById('vsMic');
    if (b) { b.hidden = true; b.style.display = 'none'; }
    const t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.keyboard.press('v');
  await p.waitForTimeout(500);
  const hi = (await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')).trim();
  assert.ok(/[\u0900-\u097F]/.test(hi), 'the line is drawn in the page language (' + JSON.stringify(hi) + ')');
  assert.ok(!/voice search/i.test(hi), 'and not left in English (' + JSON.stringify(hi) + ')');
  console.log('PASS V still starts the search where it can listen, and says why it cannot where the mic is hidden, in English and in Hindi');
});
