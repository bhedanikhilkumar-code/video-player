// Round 9516 (w2): two shortcut cards named a fixed ten seconds while the app lets the person choose the step.
//
// "Back 10 seconds" and "Forward 10 seconds" are the labels in Customize shortcuts and in Keyboard practice. The seek
// step is a setting - 5, 10, 15 or 30 seconds - and the shortcut sheet already states the live step ("Left / Right:
// 30 seconds back / forward"). These two cards did not: a person who chose 30 read that J goes back ten, and the
// practice question asked about ten. Both now read the setting the person actually has.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const [lang, back, fwd] of [['en', 'Back 30 seconds', 'Forward 30 seconds'], ['hi', '30 सेकंड पीछे', '30 सेकंड आगे']]) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      s.lang = l; s.langPick360 = true; s.seekStep = 30;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const el = [].filter.call(document.querySelectorAll('button, a, [role=tab]'), (b) => /^(Help|मदद)$/.test((b.textContent || '').trim()))[0]; if (el) el.click(); });
    await p.waitForTimeout(600);

    // Answer the first question and move on, so the question on screen is the one about going back.
    await p.evaluate(() => {
      const pad = document.getElementById('practicePad');
      pad.focus();
      pad.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', bubbles: true }));
    });
    await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('practiceNext').click());
    await p.waitForTimeout(400);
    const got = await p.evaluate(() => {
      const keymap = document.getElementById('keymapCard');
      keymap.open = true;
      keymap.dispatchEvent(new Event('toggle'));
      const names = [].map.call(keymap.querySelectorAll('.km-name'), (n) => (n.textContent || '').trim());
      const practice = document.getElementById('keyboardPractice');
      practice.open = true;
      practice.dispatchEvent(new Event('toggle'));
      return { names, question: (document.getElementById('practiceQuestion').textContent || '').trim() };
    });
    // The disagreement this round is about: the cards said ten while the setting said thirty.
    assert.ok(got.names.indexOf(back) >= 0, lang + ': the list names the step the person chose (' + JSON.stringify(got.names) + ')');
    assert.ok(got.names.indexOf(fwd) >= 0, lang + ': and the forward one too');
    assert.ok(got.names.indexOf('Back 10 seconds') < 0, lang + ': and no longer says ten');
    assert.ok(got.question.indexOf(back) >= 0 || got.question.indexOf(fwd) >= 0, lang + ': the practice question uses the same step (' + got.question + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the shortcut labels follow the seek step the person chose');
}).catch((e) => { console.error(e); process.exitCode = 1; });
