// Round 9946 (worker 5): the queue at its cap, and what Copy list holds there.
//
// The cap is 50 and a cap is where an off-by-one lives, so it is measured through the app's own paste panel rather than
// by seeding a store. Measured at 390x900: pasting 51 links adds 50, the toast says "Added 50 to the queue.", the panel
// line says one was skipped and one link is kept in the box, the store holds 50, and Copy list holds 100 lines - every
// row, numbered, with its link. Nothing is dropped silently at the boundary.
//
// Also measured, and not reachable through the app: a store that already holds more than 50 rows. Seeded with 55, the
// card renders 50 and Copy list copies those 50, so the copy agrees with the card - the five extra rows are invisible and
// unmentioned, but no path in the app creates that store, so it is recorded here rather than fixed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => { if (window.vpExpandSection) document.querySelectorAll('section[id]').forEach((s) => { try { window.vpExpandSection(s.id); } catch (e) {} }); });
  await p.waitForTimeout(400);

  const links = Array.from({ length: 51 }, (_, i) => 'https://www.youtube.com/watch?v=vid' + String(i).padStart(8, '0')).join('\n');
  await p.evaluate(() => document.getElementById('plPasteBtn').click());
  await p.waitForTimeout(200);
  await p.evaluate((t) => { const box = document.getElementById('plPasteBox'); box.value = t; box.dispatchEvent(new Event('input', { bubbles: true })); }, links);
  await p.evaluate(() => document.getElementById('plPasteAdd').click());
  /* Round 17331 (lane w27) repair: this read the toast once, 1500 ms after the paste was added, so a loaded box that wrote
     the count later made the guard red on an app that was right; and its panel pin had rotted (the panel says "1 did not
     fit" now, not "1 skipped"). It waits for the count, up to 4 s, and the pins read the panel the card prints today. */
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /Added 50 to the queue/.test(t.textContent || '');
  },null,  { timeout: 4000 }).catch(() => {});

  const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  assert.match(toast, /Added 50 to the queue/, 'the toast says how many were added (' + toast + ')');
  const panel = await p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent || '');
  assert.match(panel, /1 did not fit/, 'the panel says one did not fit (' + panel + ')');
  assert.match(panel, /kept in the box/, 'and that the link is kept so nothing is lost (' + panel + ')');
  const stored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length; } catch (e) { return -1; } });
  assert.equal(stored, 50, 'the store holds exactly the cap (' + stored + ')');

  await p.evaluate(() => navigator.clipboard.writeText('<<SENTINEL9946>>'));
  await p.evaluate(() => document.getElementById('copyQueueBtn').click());
  await p.waitForTimeout(900);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  const lines = clip.split('\n').filter(Boolean);
  assert.equal(lines.length, 100, 'Copy list holds every row at the cap, two lines each (' + lines.length + ' lines)');
  assert.match(lines[0], /^1\. vid00000000/, 'starting at the first row (' + lines[0] + ')');
  assert.match(lines[lines.length - 1], /vid00000049$/, 'and ending at the fiftieth (' + lines[lines.length - 1] + ')');

  console.log('ok: 51 links pasted, 50 added with one skipped and kept in the box, store at 50, Copy list 100 lines from row 1 to row 50');
});
