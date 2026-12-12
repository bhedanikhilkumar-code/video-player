// Round 9204: the subtitle sync readout announces its value in the page's language.
//
// The readout is a live region, so a screen reader speaks it every time a chip moves the timing. It said
// "-0.5 s" and "0.0 s": a Latin unit on a page where every chip beside it speaks the language, and the one
// part of the row a blind reader hears without being able to see the number. The visible text keeps the
// compact unit - the row has to fit on a phone - and the announced form is the spoken one.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const setLang = (lg) => p.evaluate((lg) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = lg; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  }, lg);

  await setLang('hi');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpSubSyncVal');
    return { aria: v.getAttribute('aria-label'), text: v.textContent.trim(), live: v.getAttribute('aria-live') };
  });

  const start = await read();
  assert.equal(start.live, 'polite', 'the readout is still a live region');
  assert.ok(start.aria && /सेकंड/.test(start.aria), 'the announced value is Hindi (' + start.aria + ')');
  assert.ok(/s$/.test(start.text), 'the visible text keeps its compact unit (' + start.text + ')');

  // The chip row needs a subtitle file loaded before it moves the timing, so the check here is that the
  // announced value carries the number the row shows, whichever number that is.
  await p.evaluate(() => document.getElementById('lpSubPlus05').click());
  await p.waitForTimeout(200);
  const moved = await read();
  const number = moved.text.replace(/\s*s$/, '');
  assert.ok(moved.aria.indexOf(number) >= 0, 'the announced value carries the number the row shows (' + moved.aria + ' / ' + moved.text + ')');
  assert.equal(moved.text.indexOf(' s'), moved.text.length - 2, 'and the row still shows the compact form (' + moved.text + ')');

  await setLang('gu');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const gu = await read();
  assert.ok(gu.aria && /સેકંડ/.test(gu.aria), 'Gujarati announces its own word (' + gu.aria + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle sync readout announces its value in the page language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
