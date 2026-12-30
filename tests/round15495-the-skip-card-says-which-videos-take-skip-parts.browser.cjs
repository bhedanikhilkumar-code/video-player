/* 15495 (w11): with a file from this device open, the Skip parts card must say skip parts are for YouTube videos
   instead of offering to mark parts on the file. Measured before the fix: the list read "No skip parts for this video
   yet.", the description promised the parts would be skipped every time it plays, and the Start chip refused with
   "Play a YouTube video first, then mark a part to skip." */
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const read = () => p.evaluate(() => {
    const list = document.getElementById('spList'), start = document.getElementById('spStart'), total = document.getElementById('spTotal');
    const rows = list ? Array.from(list.querySelectorAll('li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim()) : [];
    return { rows, startHidden: start ? start.hidden : null, total: total ? (total.textContent || '').trim() : '' };
  });
  const before = await read();
  assert(before.rows.length > 0, 'the card lists something with a file open, got ' + JSON.stringify(before.rows));
  assert(!/No skip parts for this video yet/.test(before.rows.join(' | ')), 'the list no longer claims this video could have skip parts, got: ' + before.rows.join(' | '));
  assert(/Skip parts are for YouTube videos/.test(before.rows.join(' | ')), 'the list names YouTube videos as the ones that take skip parts, got: ' + before.rows.join(' | '));
  assert(before.startHidden === true, 'the Start chip is out of the way for a file, got hidden=' + before.startHidden);
  assert(before.total === '', 'and no total is claimed for a file, got: ' + before.total);
  const afterClick = await p.evaluate(async () => {
    const start = document.getElementById('spStart');
    if (start) start.click();
    await new Promise((r) => setTimeout(r, 400));
    const msg = document.getElementById('spMsg');
    const list = document.getElementById('spList');
    return { msg: msg ? (msg.textContent || '').trim() : '', rows: list ? Array.from(list.querySelectorAll('li')).map((l) => (l.textContent || '').trim()) : [] };
  });
  assert(!/Skip starts at/.test(afterClick.msg), 'a press cannot start a skip part on a file, got: ' + afterClick.msg);
  assert(/Skip parts are for YouTube videos/.test(afterClick.rows.join(' | ')), 'the sentence stands after a press, got: ' + afterClick.rows.join(' | '));
});
