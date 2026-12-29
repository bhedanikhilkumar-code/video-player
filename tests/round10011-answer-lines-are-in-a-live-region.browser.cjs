// Round 10011: the reverse question - a line that carries an answer but is not in a live region.
//
// 9918 found an answer silenced by an aria-live="off" on the line that carries it. The worse shape is an answer that is
// not in a live region at all: it appears on screen and never reaches the reader who needs it. The app has grown a lot of
// refusal and confirmation lines tonight - save failures, storage warnings, "the queue is full", "Lists restored." - so
// this drives the question over the ones a static sweep could resolve to an element.
//
// The list is the sweep's: every element that a refusal or a confirmation sentence is written into, resolved through
// $("id") and through a variable assigned from it. Each one must be inside a live region - itself or an ancestor - and
// must be readable when its card is open. A round that puts a refusal into a plain div fails here.
const assert = require('node:assert/strict');

const LINES = ["shareMsg", "plStatus", "plMsg", "libBackupMsg", "markPasteMsg", "plPasteMsg", "storKeepInfo", "hxSum", "practiceFeedback", "rpMsg", "mxMsg", "rdMsg", "lwMsg", "wvMsg", "ytInfo", "dpInfo", "duMsg", "arMsg", "whMsg", "tdMsg", "ssMsg", "mfMsg", "mpMsg", "dueMsg", "pkMsg", "hdMsg", "bmMsg", "bmExpMsg", "bmkMsg"];

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1500);
  const rows = await p.evaluate((ids) => ids.map((id) => {
    const el = document.getElementById(id);
    if (!el) return { id, exists: false };
    const host = el.closest('[aria-live], [role="status"], [role="alert"]');
    const live = host ? (host.getAttribute('aria-live') || host.getAttribute('role') || '') : '';
    return { id, exists: true, host: host ? (host.id || host.tagName.toLowerCase()) : null, live, self: host === el };
  }), LINES);

  const missing = rows.filter((r) => r.exists && !r.host);
  assert.deepEqual(missing.map((r) => r.id), [], 'every line that carries an answer is inside a live region (' + JSON.stringify(missing) + ')');

  const off = rows.filter((r) => r.exists && r.host && r.live === 'off');
  assert.deepEqual(off.map((r) => r.id), [], 'no answer line is marked silent (' + JSON.stringify(off) + ')');

  const seen = rows.filter((r) => r.exists);
  assert.ok(seen.length >= 27, 'the sweep still resolves its lines (' + seen.length + ' of ' + LINES.length + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + seen.length + ' answer-carrying lines, all in a live region, none marked silent');
}).catch((e) => { console.error(e); process.exitCode = 1; });
