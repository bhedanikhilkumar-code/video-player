// GUARD-BUDGET: 120 s - it boots the page once and reads the two workbench sections' names.
// Run: node tests/round16525-the-two-workbench-sections-say-their-names.browser.cjs
// Round 16525 (w16): nine of the page's eleven sections are named by their heading, so a reader moving by region hears
// "Paired viewing stage, region". The two workbenches - the paired stage and the live wipe - carried a visible heading
// and no name at all: measured on the base, both sections had no aria-label and no aria-labelledby, so the two tools
// about two files at once were announced as unnamed regions.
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
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(() => {
    const one = (id) => {
      const s = document.getElementById(id);
      if (!s) return { id, missing: true };
      const by = s.getAttribute('aria-labelledby');
      const el = by ? document.getElementById(by) : null;
      return {
        id,
        label: s.getAttribute('aria-label'),
        labelledby: by,
        name: el ? (el.textContent || '').trim().replace(/\s+/g, ' ') : null,
        heading: (() => { const h = s.querySelector('h1,h2,h3,h4,h5,h6'); return h ? (h.textContent || '').trim().replace(/\s+/g, ' ') : null; })(),
      };
    };
    return [one('pairStage446'), one('liveWipe448')];
  });

  const sections = await read();
  for (const s of sections) {
    assert.ok(!s.missing, s.id + ' is on the page');
    assert.ok(s.labelledby || s.label, s.id + ' has a name, got ' + JSON.stringify(s));
    assert.ok(s.name && s.name.length > 3, s.id + ' name resolves to its heading, got ' + JSON.stringify(s));
    assert.equal(s.name, s.heading, s.id + ' is named by the heading it shows, got ' + JSON.stringify([s.name, s.heading]));
  }

  console.log('PASS round16525: the paired stage and the live wipe are named by their own headings');
});
