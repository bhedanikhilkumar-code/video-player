// Round 9504 (w2): splitting the card left two hints describing chips that had moved below them.
//
// Round 9503 put Find dead videos, Spoiler-free and Gallery view under their own "List tools" heading, but the
// spoiler hint - the paragraph that explains what Spoiler-free does - stayed where it was, right after the backup
// row. On screen the card then read: backup chips, a paragraph about blurring titles, "List tools", the chips. The
// explanation was above the thing it explained, and it cut the backup group in two.
//
// The hints follow their own chips now: heading, list tools, then the hints that describe them.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => {
      const after = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) > 0);
      const backupRow = document.getElementById('libExport').closest('.lib-tools');
      const head = document.getElementById('listToolsLead9503');
      const tools = document.getElementById('listToolsRow9503');
      const spoilHint = document.getElementById('spoilerHint285');
      return {
        hasAll: !!(backupRow && head && tools && spoilHint),
        hintAfterHeading: after(head, spoilHint),
        hintAfterTools: after(tools, spoilHint),
        // true while the hint still sat between the backup chips and the heading
        hintBetweenBackupAndHead: after(backupRow, spoilHint) && after(spoilHint, head),
        text: spoilHint ? spoilHint.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) : '',
      };
    });
    assert.ok(st.hasAll, lang + ': the card, the heading, the tools row and the spoiler hint are all there');
    // The disagreement this round is about: the hint sat between the backup chips and the heading.
    assert.ok(!st.hintBetweenBackupAndHead, lang + ': the spoiler hint no longer sits between the backup chips and the heading (' + st.text + ')');
    assert.ok(st.hintAfterHeading && st.hintAfterTools, lang + ': it follows the list tools it describes');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the spoiler hint follows its own chip instead of cutting the backup group in two');
}).catch((e) => { console.error(e); process.exitCode = 1; });
