const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3527: the import card re-ticked every link on every preview. A reader who excluded a link and then
// previewed again - after fixing one line of the text, say - got their exclusion back and could add a link they
// had deliberately left out. The exclusions follow the link now, not the preview run: the same link stays
// unticked, a link that was not there before starts ticked, and Discard starts the card clean.

const TEXT = 'https://example.com/a.mp3\nhttps://example.com/b.mp3\nhttps://example.com/c.mp3\n';

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3527', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(900);
await p.evaluate(() => { const b = document.getElementById('mediaImport347'); const d = b.closest('details'); if (d && !d.open) d.querySelector('summary').click(); });
await p.waitForTimeout(500);
await p.evaluate(t => { const ta = document.getElementById('mediaImportText347'); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, TEXT);
await p.waitForTimeout(300);
await p.evaluate(() => document.getElementById('mediaImportPreview347').click());
await p.waitForTimeout(800);

const picked = () => p.evaluate(() => [...document.querySelectorAll('#mediaImportRows347 li')].map(li => ({
  url: (li.querySelector('small') || {}).textContent || '',
  on: !!(li.querySelector('input') && li.querySelector('input').checked),
})));

let rows = await picked();
assert.equal(rows.length, 3, 'the preview did not list three links');
assert.ok(rows.every(r => r.on), 'the first preview should tick every link');

// exclude the first link
await p.evaluate(() => { const li = document.querySelectorAll('#mediaImportRows347 li')[0]; const c = li.querySelector('input'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
await p.waitForTimeout(300);
rows = await picked();
assert.equal(rows.filter(r => r.on).length, 2, 'unticking a link did not take');

// preview the same text again: the exclusion has to survive
await p.evaluate(() => document.getElementById('mediaImportPreview347').click());
await p.waitForTimeout(800);
rows = await picked();
assert.equal(rows.filter(r => r.on).length, 2, 'a second preview re-ticked the link that was left out (' + JSON.stringify(rows) + ')');
assert.equal(rows.find(r => /a\.mp3/.test(r.url)).on, false, 'the excluded link came back ticked');

// a link that was not there before starts ticked, and the excluded one stays out
await p.evaluate(t => { const ta = document.getElementById('mediaImportText347'); ta.value = t + 'https://example.com/d.mp3\n'; ta.dispatchEvent(new Event('input', { bubbles: true })); }, TEXT);
await p.waitForTimeout(300);
await p.evaluate(() => document.getElementById('mediaImportPreview347').click());
await p.waitForTimeout(800);
rows = await picked();
assert.equal(rows.length, 4, 'the edited text did not produce four links');
assert.equal(rows.find(r => /a\.mp3/.test(r.url)).on, false, 'the excluded link came back when the text changed');
assert.equal(rows.find(r => /d\.mp3/.test(r.url)).on, true, 'a link that was never excluded did not start ticked');

// Discard clears the exclusions, so the next preview starts whole
await p.evaluate(() => document.getElementById('mediaImportDiscard347').click());
await p.waitForTimeout(500);
await p.evaluate(t => { const ta = document.getElementById('mediaImportText347'); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, TEXT);
await p.waitForTimeout(300);
await p.evaluate(() => document.getElementById('mediaImportPreview347').click());
await p.waitForTimeout(800);
rows = await picked();
assert.equal(rows.filter(r => r.on).length, 3, 'Discard did not clear the exclusions (' + JSON.stringify(rows) + ')');

assert.deepEqual(errors, []);
console.log('PASS: the import card keeps a link excluded across previews, starts new links ticked, and Discard clears the exclusions.');
});
