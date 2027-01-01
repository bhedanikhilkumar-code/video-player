// Round 9636 (w2): the row for G printed a key with no condition on it, and the key does nothing without
// something open.
//
// The row read "G: jump to the Jump to time box, type a time and press Enter". Press G with nothing open and
// nothing happens: the handler only moves focus when a video is open (curId), and the local-file path only
// when a file is open (the preview's own jump box). Every other row that needs something open says so - "T
// with a link open", "S with a file open" - and this one did not, so the key read as broken to anyone who
// tried it on an empty page.
//
// Driven in the app: the row's words, the key on an empty page, and the key with a file open.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const row = () => p.evaluate(() => {
    const el = document.getElementById('sc18');
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  const pressG = async () => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press('g');
    await p.waitForTimeout(300);
    return p.evaluate(() => (document.activeElement && (document.activeElement.id || document.activeElement.tagName)) || '');
  };

  const english = await row();
  assert.match(english, /with a link or file open/, 'the row names the state it needs: ' + JSON.stringify(english));
  assert.match(english, /Enter/, 'and still tells the reader to press Enter');

  const onEmptyPage = await pressG();
  assert.notEqual(onEmptyPage, 'jumpInput', 'with nothing open G does not reach the jump box: ' + onEmptyPage);
  assert.notEqual(onEmptyPage, 'lpJump', 'and not the preview one either: ' + onEmptyPage);

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  assert.equal(await pressG(), 'lpJump', 'with a file open G lands in the Jump to time box');

  // The condition has to read in the other two languages as well.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 10000 });
  await p.waitForTimeout(500);
  const hindi = await row();
  assert.match(hindi, /खुली होने पर/, 'the Hindi row names the condition: ' + JSON.stringify(hindi));
  assert.match(hindi, /बॉक्स/, 'and still names the box');

  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 10000 });
  await p.waitForTimeout(500);
  const gujarati = await row();
  assert.match(gujarati, /ખુલ્લી હોય ત્યારે/, 'the Gujarati row names the condition: ' + JSON.stringify(gujarati));

  assert.deepEqual(errors, []);
  console.log('PASS the G row names the state it needs and the key works with a file open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
