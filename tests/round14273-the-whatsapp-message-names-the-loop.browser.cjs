// Round 14273 (w29): the WhatsApp message said the clock's moment over a link that carries the loop.
//
// Measured on the base (14223) at 390x780 with the YouTube stub and window.open stubbed to answer a window: with an A-B
// loop set (#abLabel "Repeating 0:02 to 0:05") the chip wrote "Opening WhatsApp with this video at 0:03." and the message
// it handed over read "Watch from 0:03: ...&from=2&to=5" - a friend who opens it lands at 0:02 and is looped to 0:05,
// which neither line mentions. This is the same lie round 14185 fixed on the share card, in the path it did not touch.
//
// Two phases, read where a person reads them - the status line and the message text the tab would carry:
//   loop set     both name the link's own start, and the message names the loop
//   loop cleared both are what they always were, and the link carries no range
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const status = () => p.evaluate(() => (document.getElementById('shareMsg') || {}).textContent || '');
  const abLabel = () => p.evaluate(() => (document.getElementById('abLabel') || {}).textContent || '');
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const send = async () => {
    await p.evaluate(() => { window.__opened = []; window.open = function (u) { window.__opened.push(String(u)); return {}; }; });
    await p.locator('#waBtn').click();
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const u = window.__opened[0] || '';
      return { url: u, text: decodeURIComponent(u.replace('https://wa.me/?text=', '')) };
    });
  };

  await boot();
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(2500);

  // ---- 1. A loop is set: both lines take the link's own start, and the message names the loop.
  await p.locator('#aBtn').click();
  await p.waitForTimeout(2100);
  await p.locator('#bBtn').click();
  await p.waitForTimeout(500);
  const label = await abLabel();
  console.log('loop ' + JSON.stringify(label));
  assert.ok(/^Repeating /.test(label), 'the premise: an A-B loop is set, got ' + JSON.stringify(label));
  const sent = await send();
  const said = await status();
  console.log('said ' + JSON.stringify(said) + ' text ' + JSON.stringify(sent.text));
  // the message text is the decoded one, so the link inside it is where the range is read
  const from = Number((/[?&]from=(\d+)/.exec(sent.text) || [])[1]);
  const to = Number((/[?&]to=(\d+)/.exec(sent.text) || [])[1]);
  assert.ok(Number.isFinite(from) && Number.isFinite(to) && to > from, 'the premise: the link carries a range, got ' + JSON.stringify(sent.text));
  assert.ok(said.indexOf('at ' + mmss(from) + '.') >= 0, 'the status line names the link\'s own start ' + mmss(from) + ', got ' + JSON.stringify(said));
  assert.ok(sent.text.indexOf('Watch from ' + mmss(from) + ':') >= 0, 'the message says the link\'s own start ' + mmss(from) + ', got ' + JSON.stringify(sent.text));
  assert.ok(sent.text.indexOf('It loops ' + mmss(from) + ' to ' + mmss(to) + '.') >= 0, 'the message names the loop the link carries, got ' + JSON.stringify(sent.text));

  // ---- 2. No loop: the message is the one it always was, and the link carries no range.
  await p.locator('#abClearBtn').click();
  await p.waitForTimeout(500);
  const cleared = await abLabel();
  console.log('cleared ' + JSON.stringify(cleared));
  assert.ok(!/^Repeating /.test(cleared), 'the premise: the loop is off, got ' + JSON.stringify(cleared));
  const sent2 = await send();
  const said2 = await status();
  console.log('said2 ' + JSON.stringify(said2) + ' text2 ' + JSON.stringify(sent2.text));
  assert.equal(/[?&]to=/.test(sent2.text), false, 'with no loop the link carries no range, got ' + JSON.stringify(sent2.text));
  assert.equal(sent2.text.indexOf('It loops '), -1, 'with no loop the message carries no loop line, got ' + JSON.stringify(sent2.text));
  const from2 = Number((/[?&]from=(\d+)/.exec(sent2.text) || [])[1]);
  assert.ok(said2.indexOf('at ' + mmss(from2) + '.') >= 0, 'with no loop the status line still names the link\'s start ' + mmss(from2) + ', got ' + JSON.stringify(said2));
  assert.ok(sent2.text.indexOf('Watch from ' + mmss(from2) + ':') >= 0, 'with no loop the message still names the link\'s start, got ' + JSON.stringify(sent2.text));

  console.log('PASS the WhatsApp message and status line take their time from the link, and name the loop it carries');
});
