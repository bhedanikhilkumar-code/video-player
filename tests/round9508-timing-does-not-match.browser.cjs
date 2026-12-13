// Round 9508 (w2): a subtitle file whose lines all start after the video ends got the same answer as any other
// moment without a line - "No subtitle at the current time."
//
// A person in that state is trying to work out which of three things went wrong: the file is broken, the timing is
// off, or the app failed. The app listed both lines perfectly well, so it was not the file, and nothing had crashed,
// so it was not the app: the file's first line started eight seconds after this video stopped. The card now says
// that, with the two numbers a person can check against the file they opened, and says it without a press as well.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const pick = async (f) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, f));
    await p.waitForTimeout(900);
    await p.evaluate(() => { const s = document.getElementById('trTarget261'); s.value = s.options[1].value; s.dispatchEvent(new Event('change')); });
    await p.waitForTimeout(400);
  };
  const line = () => p.evaluate(() => {
    const el = document.getElementById('trMismatch261');
    return el ? { hidden: el.hidden, text: (el.textContent || '').replace(/\s+/g, ' ').trim() } : null;
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
    await p.evaluate(() => { const d = document.getElementById('transcriptCard261'); if (d && !d.open) d.open = true; });
    await pick('round9508-late.vtt');

    // The disagreement this round is about: the answer to "Current line" did not name the timing.
    await p.evaluate(() => document.getElementById('trCurrent261').click());
    await p.waitForTimeout(700);
    const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
    assert.ok(/0:10/.test(toast), lang + ': the answer names where the first line starts (' + toast + ')');
    assert.ok(/0:02/.test(toast), lang + ': and where this video ends (' + toast + ')');
    assert.notEqual(toast, await p.evaluate(() => window.T('No subtitle at the current time.')), lang + ': it is not the sentence that fits all three cases');

    // And it is on the card, so it is read without pressing a button.
    const shown = await line();
    assert.ok(shown && !shown.hidden, lang + ': the card states the mismatch above the list');
    assert.ok(/0:10/.test(shown.text) && /0:02/.test(shown.text), lang + ': with both times in it (' + shown.text + ')');

    // A file that starts inside the video is not a mismatch: the card keeps quiet and the old sentence still stands.
    await pick('round9508-inside.vtt');
    const quiet = await line();
    assert.ok(quiet && quiet.hidden, lang + ': a file that starts inside the video gets no mismatch line');
    assert.equal(quiet.text, '', lang + ': and no leftover text behind the hidden line');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a file that starts past the end says so, with the first line and the end of the video');
}).catch((e) => { console.error(e); process.exitCode = 1; });
