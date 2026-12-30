// GUARD-BUDGET: 240 s - it boots the page twice, presses Install app once in English and once in Hindi, and reads the focus.
// Run: node tests/round16681-the-install-help-card-takes-the-focus-it-opened-for.browser.cjs
// Round 16681 (w16): pressing "Install app" where the browser has no prompt opens a help card, and the press left the focus on
// the chip - measured on the base: focus on #installBtn, the card's only control "Got it" 28 Tab presses away (index 29 of
// the page's 823 focusables), and the card a role="status" region holding a button. A person who cannot see the card was
// told nothing and had to walk the header to dismiss a panel that opened for them. The card is a named region now and takes
// the focus when a press opens it, so its heading and instructions are read from where the person is and one Tab reaches
// "Got it". This guard presses the chip and holds all of it, in both languages.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const card = document.getElementById('installHelp');
    const r = card.getBoundingClientRect();
    const labelledby = card.getAttribute('aria-labelledby') || '';
    const labelEl = labelledby ? document.getElementById(labelledby) : null;
    return {
      hidden: card.hidden,
      shown: r.width > 0 && r.height > 0,
      role: card.getAttribute('role'),
      labelledby,
      label: labelEl ? (labelEl.textContent || '').trim() : '',
      active: document.activeElement && (document.activeElement.id || document.activeElement.tagName),
      inside: card.contains(document.activeElement),
    };
  });

  // --- English: a press opens the card, and the card is where the person now is
  await p.click('#installBtn');
  await p.waitForTimeout(500);
  let s = await state();
  assert.equal(s.shown, true, 'pressing Install app opens the help card, got ' + JSON.stringify(s));
  assert.equal(s.active, 'installHelp', 'the card that opened for the press takes the focus, got ' + JSON.stringify(s));
  assert.equal(s.inside, true, 'the focus is inside the card, got ' + JSON.stringify(s));
  assert.equal(s.role, 'region', 'the card is a region, not a status region holding a button, got ' + JSON.stringify(s));
  assert.equal(s.labelledby, 'installHelpTitle', 'the region is named by its own heading, got ' + JSON.stringify(s));
  assert.ok(s.label.length > 3, 'the region has an accessible name, got ' + JSON.stringify(s));

  // one Tab from the card reaches its only control
  await p.keyboard.press('Tab');
  const afterTab = await p.evaluate(() => document.activeElement && document.activeElement.id);
  assert.equal(afterTab, 'installHelpClose', 'one Tab from the card reaches "Got it", got ' + afterTab);

  // and closing it still puts the focus back on the chip that opened it
  await p.click('#installHelpClose');
  await p.waitForTimeout(300);
  s = await state();
  assert.equal(s.hidden, true, 'Got it closes the card, got ' + JSON.stringify(s));
  assert.equal(s.active, 'installBtn', 'closing returns the focus to the install chip, got ' + JSON.stringify(s));

  // --- Hindi: the same press on a page in Hindi, and the region's name is the card's own Hindi heading
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.click('#installBtn');
  await p.waitForTimeout(500);
  const hi = await state();
  const docLang = await p.evaluate(() => (document.documentElement.getAttribute('lang') || '').toLowerCase().slice(0, 2));
  assert.equal(docLang, 'hi', 'the page is in Hindi before the second press, got ' + docLang);
  assert.equal(hi.shown, true, 'pressing Install app opens the help card in Hindi, got ' + JSON.stringify(hi));
  assert.equal(hi.active, 'installHelp', 'the card takes the focus in Hindi too, got ' + JSON.stringify(hi));
  assert.ok(/[\u0900-\u097F]/.test(hi.label), 'the region is named by the Hindi heading, got ' + JSON.stringify(hi));

  console.log('PASS round16681: the install help card takes the focus it opened for, and one Tab reaches Got it, in both languages');
});
