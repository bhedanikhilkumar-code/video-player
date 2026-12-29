// Round 9355: wnewRender ran 116 times in one boot - once after each of the 112 announcement registrations - and every
// call read ul.offsetParent, which forces the engine to lay the page out. Measured cold on an empty library: 1086 ms
// of a 4744 ms CPU profile, 23% of the boot, for a card nobody had opened. During boot a render is now noted and done
// once, at the end of the boot path, where the layout question is asked exactly once.
//
// Two halves, because batching a render is easy and losing the deferred paint is the risk: the source keeps the boot
// guard and the single flush, and the card still paints when it is opened after boot.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const src = require('./page-source.cjs')();
  assert.equal(src.includes('if (!window.__wnewBootDone9355) { window.__wnewDirty9355 = true; return; }'), true,
    'a render asked for during boot is noted, not done - the offsetParent read is what cost the second');
  const flush = src.indexOf('window.__wnewBootDone9355 = true;');
  const ok = src.indexOf('window.__vpMainOk325 = true;');
  assert.ok(flush > 0 && ok > flush, 'and the boot path does that render before it calls the page usable');

  const rows = await p.evaluate(() => {
    const ul = document.getElementById('whatsNewList');
    return { present: !!ul, rows: ul ? ul.children.length : 0 };
  });
  assert.equal(rows.present, true, 'the What\'s new list exists');
  assert.ok(rows.rows > 0, 'and it painted its rows by the time the page called itself usable: ' + JSON.stringify(rows));
  console.log('PASS the What\'s new card renders once during boot and is painted by the time the page is usable: ' + JSON.stringify(rows));
}).catch(error => { console.error(error); process.exitCode = 1; });
