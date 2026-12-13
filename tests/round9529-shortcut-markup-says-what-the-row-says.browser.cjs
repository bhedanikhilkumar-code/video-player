// Round 9529 (w2): the words written in the page and the words the row ends up showing have to be the same words.
//
// Round 9528 removed three static copies of the Left / Right sentence. The same shape was still one row over: the
// markup for Home / End said "jump to the start / end of the video" while the row on the page - and the selector
// table with it - said "jump to the start, or a second before the end", which is the accurate one, since End stops a
// second short of the end. A reader sees the painted words, so the markup is the copy that drifts and never gets
// noticed.
//
// This compares every shortcut row's markup with what the page paints from it. One row is exempt by name: the
// Left / Right row is painted from the seek step, so its markup deliberately carries no number.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Painted from a setting, not from the markup: round 9528.
const FROM_A_SETTING = { sc2: 'the seek step, painted on load and on every language change' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const written = {};
  for (const m of src.matchAll(/<li id="(sc\d+)">([\s\S]*?)<\/li>/g)) {
    written[m[1]] = dec(m[2].replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
  }
  const painted = await p.evaluate(() => {
    const out = {};
    document.querySelectorAll('#scBox li[id]').forEach((li) => { out[li.id] = (li.textContent || '').replace(/\s+/g, ' ').trim(); });
    return out;
  });

  const rows = Object.keys(written).filter((id) => painted[id] && !FROM_A_SETTING[id]);
  assert.ok(rows.length > 55, 'the shortcut rows are there (' + rows.length + ' compared)');
  const drift = rows.filter((id) => written[id] !== painted[id]).map((id) => id + ': written "' + written[id] + '" / shown "' + painted[id] + '"');
  assert.deepEqual(drift, [], 'every row shows the words written for it: ' + drift.join(' | '));

  assert.deepEqual(errors, []);
  console.log('PASS all ' + rows.length + ' shortcut rows show the words written in the page');
}).catch((e) => { console.error(e); process.exitCode = 1; });
