// GUARD-BUDGET: 180 s - it boots the page twice (English, then Hindi) and reads the two buttons' accessible names.
// Run: node tests/round16434-the-pick-bars-two-bare-buttons-say-what-they-act-on.browser.cjs
// Round 16434 (w16): every button in the pick bar is named for what it acts on - "Pick watched", "Invert picks", "Keep only
// picked", "Copy picked" - except the two that fill and clear the picks. Measured at 390x844 on the base: their accessible
// names were "All" and "None", so a screen reader read "All, button" and "None, button" with no object at all, on the two
// buttons that change every pick in the queue. They now say the object, composed from the app's own translated words.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const names = () => p.evaluate(() => {
    const one = (id) => {
      const b = document.getElementById(id);
      if (!b) return null;
      return (b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ');
    };
    return { all: one('qPickAllBtn'), none: one('qPickNoneBtn') };
  });
  const openBar = async () => {
    await p.evaluate(() => {
      localStorage.setItem('vp-tour.v1', '1');
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.langPick360 = true; prefs.lowFxHinted = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      const mk = (t, id) => ({ id, title: t, ts: Date.now() });
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [mk('Alpha', 'aaaaaaaaaa1'), mk('Bravo', 'aaaaaaaaaa2'), mk('Charlie', 'aaaaaaaaaa3')], favs: [], later: [], hist: [],
      }));
    });
    await boot();
    await p.waitForTimeout(1400);
    await p.locator('#qPickBtn').click();
    await p.waitForFunction(() => {
      const bar = document.getElementById('qPickBar');
      const r = bar ? bar.getBoundingClientRect() : null;
      return !!(r && r.width > 0 && r.height > 0);
    }, null, { timeout: 8000 });
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await openBar();

  const en = await names();
  assert.ok(en.all, 'the bar has its fill button');
  assert.ok(en.none, 'the bar has its clear button');
  assert.match(en.all, /video/i, 'the fill button says it acts on videos, got ' + JSON.stringify(en.all));
  assert.match(en.none, /pick/i, 'the clear button says it acts on the picks, got ' + JSON.stringify(en.none));
  assert.notEqual(en.all, 'All', 'the fill button is not named "All" alone');
  assert.notEqual(en.none, 'None', 'the clear button is not named "None" alone');

  // and the names are the app's own translated words, not English left in place
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi' }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.locator('#qPickBtn').click();
  await p.waitForFunction(() => {
    const bar = document.getElementById('qPickBar');
    const r = bar ? bar.getBoundingClientRect() : null;
    return !!(r && r.width > 0 && r.height > 0);
  }, null, { timeout: 8000 });
  const hi = await names();
  assert.match(hi.all || '', /[\u0900-\u097F]/, 'the fill button is named in Hindi, got ' + JSON.stringify(hi.all));
  assert.match(hi.none || '', /[\u0900-\u097F]/, 'the clear button is named in Hindi, got ' + JSON.stringify(hi.none));

  console.log('PASS round16434: the pick bar\'s fill and clear buttons are named for what they act on, in the app\'s own words');
});
