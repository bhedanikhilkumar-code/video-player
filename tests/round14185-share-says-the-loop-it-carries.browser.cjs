// Round 14185 (w29): the share sentence never names the A-B loop the link carries.
//
// Measured on the base (14172) with the YouTube stub at 390x780: with an A-B loop set - #abLabel "Repeating 0:02 to
// 0:05" - pressing "Share at this time" copied "?v=...&from=2&to=5" and said "Copied. The link opens this video at
// 0:02." The link hands the friend a three-second loop; the one sentence the sharer reads describes a timestamp, so the
// loop arrives unannounced. The link was always right - shareLink() carries from=A and to=B - so what is measured here is
// whether the sentence says what the link does.
//
// Two phases, each with its premise asserted, read on the status line (#shareMsg) and the clipboard:
//   loop set     the sentence names the loop, and its numbers are the link's own from and to
//   loop cleared the sentence is the one it always was, and the link carries no range
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const status = () => p.evaluate(() => (document.getElementById('shareMsg') || {}).textContent || '');
  const abLabel = () => p.evaluate(() => (document.getElementById('abLabel') || {}).textContent || '');
  const clip = () => p.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.name; } });
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  await boot();
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { navigator.share = undefined; });

  // ---- 1. A loop is set: the sentence has to name it, in the link's own numbers.
  await p.locator('#aBtn').click();
  await p.waitForTimeout(2100);
  await p.locator('#bBtn').click();
  await p.waitForTimeout(500);
  const label = await abLabel();
  console.log('loop ' + JSON.stringify(label));
  assert.ok(/^Repeating /.test(label), 'the premise: an A-B loop is set, got ' + JSON.stringify(label));
  await p.locator('#shareBtn').click();
  await p.waitForTimeout(800);
  const said = await status();
  const link = await clip();
  console.log('said ' + JSON.stringify(said) + ' link ' + JSON.stringify(link));
  const from = Number((/[?&]from=(\d+)/.exec(link) || [])[1]);
  const to = Number((/[?&]to=(\d+)/.exec(link) || [])[1]);
  assert.ok(Number.isFinite(from) && Number.isFinite(to) && to > from, 'the premise: the link carries a range, got ' + link);
  assert.ok(said.indexOf('It loops ') >= 0, 'the sentence names the loop the link carries, got ' + JSON.stringify(said));
  assert.ok(said.indexOf(mmss(from) + ' to ' + mmss(to)) >= 0, 'the sentence names the link\'s own range ' + mmss(from) + ' to ' + mmss(to) + ', got ' + JSON.stringify(said));

  // ---- 2. No loop: the sentence is unchanged, and the link carries no range.
  await p.locator('#abClearBtn').click();
  await p.waitForTimeout(500);
  const cleared = await abLabel();
  console.log('cleared ' + JSON.stringify(cleared));
  assert.ok(!/^Repeating /.test(cleared), 'the premise: the loop is off, got ' + JSON.stringify(cleared));
  await p.locator('#shareBtn').click();
  await p.waitForTimeout(800);
  const said2 = await status();
  const link2 = await clip();
  console.log('said2 ' + JSON.stringify(said2) + ' link2 ' + JSON.stringify(link2));
  assert.ok(/^Copied\. The link opens this video at \d+:\d\d\.$/.test(said2), 'with no loop the sentence is the one it always was, got ' + JSON.stringify(said2));
  assert.equal(/[?&]to=/.test(link2), false, 'with no loop the link carries no range, got ' + link2);

  console.log('PASS the share sentence names the loop the link carries, and says the old sentence when there is none');
});
