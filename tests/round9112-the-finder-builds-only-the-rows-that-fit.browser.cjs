// Round 9112: the finder built a row for every match, so the single letter "s" built 1809 rows and 5492 elements and
// took 1.8 seconds to paint on a quarter-speed CPU at 320 px. A person at that width sees about twelve rows.
//
// It now builds the first forty and says how many matched underneath, so nothing is hidden quietly. The order is
// untouched - this is a slice of the same ranked list - and this test is what says so: the first row, the ranked keys
// and the count all have to agree. The empty box is left whole, because that list is the catalogue a person browses
// and there is no query to narrow it with.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const type = (v) => p.evaluate((v) => {
    const i = document.getElementById('vpPalIn');
    let created = 0; const orig = document.createElement.bind(document);
    document.createElement = function (t) { created++; return orig(t); };
    i.value = v; i.dispatchEvent(new Event('input', { bubbles: true }));
    document.createElement = orig;
    const rows = [...document.querySelectorAll('.vp-pal-item')];
    const more = document.querySelector('.vp-pal-more9112');
    return {
      created,
      rows: rows.length,
      first: rows.length ? (rows[0].getAttribute('aria-label') || rows[0].textContent.trim()) : null,
      firstKey: rows.length ? rows[0].getAttribute('data-key') : null,
      rankedFirst: window.__vpPalRank9112 ? window.__vpPalRank9112()[0] : null,
      rankedTotal: window.__vpPalRank9112 ? window.__vpPalRank9112().length : null,
      more: more ? more.textContent.trim() : null,
    };
  }, v);

  const wide = await type('s');
  assert.equal(wide.rows, 40, 'a single letter builds forty rows, not every match (' + wide.rows + ')');
  assert.ok(wide.created < 200, 'and the element count follows the rows, not the matches (' + wide.created + ' created)');
  assert.ok(wide.rankedTotal > 1000, 'while the ranking still holds every match (' + wide.rankedTotal + ')');
  assert.equal(wide.rankedFirst, wide.firstKey, 'the first row on screen is the first row of the ranking (' + wide.firstKey + ' vs ' + wide.rankedFirst + ')');
  assert.ok(wide.more && wide.more.indexOf('40') === 0, 'and the line under the list starts with how many are shown (' + JSON.stringify(wide.more) + ')');
  assert.ok(wide.more.indexOf(String(wide.rankedTotal)) > 0, 'and names how many matched in total (' + JSON.stringify(wide.more) + ')');

  const narrow = await type('slow down');
  assert.equal(narrow.rows, 1, 'a query with one match still shows it (' + narrow.rows + ')');
  assert.equal(narrow.more, null, 'and no line about hidden rows, because none are hidden (' + JSON.stringify(narrow.more) + ')');

  const empty = await type('');
  // Round 9114 capped the browse list per category, so the empty box no longer builds the whole catalogue; what this
  // round pins is that the cap applies to a query only, and that the browse list is not the forty-row slice a search gets.
  assert.ok(empty.rows > 41 && empty.rows < 400, 'the empty box still lists the catalogue to browse, category by category (' + empty.rows + ')');
  assert.equal(empty.more, null, 'with no count line, because nothing is held back (' + JSON.stringify(empty.more) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the finder builds only the rows that fit and says how many matched (' + JSON.stringify({ shown: wide.rows, ranked: wide.rankedTotal, created: wide.created }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
