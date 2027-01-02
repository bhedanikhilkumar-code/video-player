// Round 9777 (w2): three cards own a line with role="status" and answered in toasts anyway - the card-toast guard could not
// see them because it recognised status lines by name (Msg, Note, Status, Hint, Notice) and these are named for their job:
// listeningCard261's #lsLine261 and #lsResult261, reviewDesk261's #rvDue261, spreadCard's #spInfo.
//
// The guard reads role="status" now, so it sees them; this test is what proves the three answers are in the lines rather
// than in a toast that fades.
const assert = require('node:assert/strict');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  const openAll = () => p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await openAll();
  const text = (id) => p.evaluate((x) => {
    const e = document.getElementById(x);
    return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null;
  }, id);

  // listeningCard261: Compare with nothing typed. The line that answers is the card's result line.
  await p.locator('#trFile261').setInputFiles(fixture);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.getElementById('lsInput261').value = ''; document.getElementById('lsCheck261').click(); });
  await p.waitForTimeout(400);
  assert.equal(await text('lsResult261'), 'Write something before comparing.', 'the listening card says why in its own line');

  // reviewDesk261: no cards saved, so a review session has nothing to do.
  await p.evaluate(() => { document.getElementById('rvStart261').click(); });
  await p.waitForTimeout(500);
  assert.equal(await text('rvDue261'), 'No due cards. Add cards or practice all.', 'the review desk says so in its due line');

  // spreadCard: an empty queue cannot be spread.
  await p.evaluate(() => { document.getElementById('spBtn').click(); });
  await p.waitForTimeout(500);
  assert.equal(await text('spInfo'), 'Need at least 3 upcoming videos with a known channel.', 'the spread card says so in its own line');

  assert.deepEqual(errors, []);
  console.log('PASS three cards answer in their own lines');
}).catch((e) => { console.error(e); process.exitCode = 1; });
