// On a Hindi or Gujarati page, loading a video from the device leaves one English sentence on screen: the quality card
// steps aside for the file and #qlLocalNote takes its place, and that note's sentence was the literal markup in index.html -
// "Quality choices are only for YouTube videos." - because paintLocalCards13997() only unhid it and never wrote its text.
// The translation table has had both languages for that sentence all along; nothing ever asked it. This guard loads a real
// file in each language, requires the note to be visible, and requires it to carry no English sentence.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const note = () => p.evaluate(() => {
    const n = document.getElementById('qlLocalNote');
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { text: (n.textContent || '').replace(/\s+/g, ' ').trim(), hidden: n.hidden, shown: !!n.getClientRects().length,
      w: Math.round(r.width), h: Math.round(r.height), role: n.getAttribute('role') };
  });
  // An English sentence is a run of two or more ASCII words. A single borrowed word ("YouTube") is not what this is about.
  const englishWords = (t) => (t.match(/[A-Za-z]{2,}/g) || []).length;

  for (const lang of ['hi', 'gu']) {
    await boot();
    await p.evaluate((l) => { const k = 'vp-prefs.v1'; const prefs = JSON.parse(localStorage.getItem(k) || '{}'); prefs.lang = l; localStorage.setItem(k, JSON.stringify(prefs)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    await p.setInputFiles('#lpFile', '/tmp/probe.mp4');
    await p.waitForFunction(() => { const n = document.getElementById('qlLocalNote'); return !!(n && !n.hidden); }, null, { timeout: 20000 });
    await p.waitForTimeout(800);
    const s = await note();
    assert.ok(s, 'the local-file note is on the page (' + lang + ')');
    assert.equal(s.hidden, false, 'the note is shown once a device file is playing (' + lang + ')');
    assert.ok(s.shown && s.h > 0, 'the note is visible on screen (' + lang + ')');
    assert.ok(s.text.length > 0, 'the note has a sentence (' + lang + ')');
    assert.ok(englishWords(s.text) <= 1,
      'the note is in the page language, not English (' + lang + ') - got ' + JSON.stringify(s.text));
    console.log(lang + ' note=' + JSON.stringify(s.text));
  }
  console.log('PASS the local-file quality note speaks the page language, in Hindi and Gujarati');
});
