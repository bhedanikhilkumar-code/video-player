// Round 9426: the What's new rows for the two help answers do what they say.
//
// "Subtitles not showing" and "Captions too small" answer with a sentence rather than jumping to a control, so their
// finder targets are special selectors. The feature finder learned both when they were added; the What's new card taps
// a second copy of the same jump, which did not - so both rows found no element and said "This one shows up only when
// it can be used." instead of answering.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(19000);   // every staggered announcement has fired
  await p.evaluate(() => {
    const ul = document.getElementById('whatsNewList');
    const sec = ul && ul.closest('section');
    const tog = sec && sec.querySelector('.sec-toggle');
    if (tog && sec.classList.contains('sec-collapsed')) tog.click();
  });
  await p.waitForTimeout(900);

  const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  const tapRow = async (name) => {
    const hit = await p.evaluate((n) => {
      const rows = Array.from(document.querySelectorAll('#whatsNewList .wnew-item'));
      const row = rows.find((r) => (r.querySelector('.wnew-name') || {}).textContent === n);
      if (!row) return false;
      row.click();
      return true;
    }, name);
    assert.ok(hit, 'the card carries a row for "' + name + '"');
    await p.waitForTimeout(600);
    return note();
  };

  const a = await tapRow('Subtitles not showing');
  assert.ok(!/This one shows up only when it can be used/.test(a), 'the not-showing row does not say it cannot be used: ' + a);
  assert.match(a, /Load a video first, then add its subtitles\.|No subtitle file is loaded/, 'and it answers with the state: ' + a);
  await p.waitForTimeout(4800);

  const b = await tapRow('Captions too small');
  assert.ok(!/This one shows up only when it can be used/.test(b), 'the too-small row does not say it cannot be used: ' + b);
  assert.match(b, /Nothing is on screen to size yet\./, 'and it answers with the state: ' + b);

  console.log('Round 9426: the What\'s new rows for the two help answers answer');
  process.exit(0);
});
