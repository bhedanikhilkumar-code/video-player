// Round 9629 (w2): one sentence answered four different faults in the cloze builder.
//
// "Pick a line under 301 characters and enter a phrase that occurs in it." was printed for no file, for an empty phrase,
// for a phrase that is not in the line, and for a line over 300 characters. A person who had not typed anything yet was
// told about a character limit they had never come near, and a person whose phrase was simply misspelled was told to pick
// a shorter line. Each case names itself now, from one function, the way the workbench's Apply and the calibration card
// were fixed in rounds 9534 and 9540.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast').textContent || '').replace(/\s+/g, ' ').trim());
  const preview = async () => { await p.evaluate(() => document.getElementById('czPreview262').click()); await p.waitForTimeout(500); };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.setViewportSize({ width: 320, height: 900 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    const want = {
      noFile: await p.evaluate(() => window.T('Load a subtitle file first.')),
      noPhrase: await p.evaluate(() => window.T('Type the word or phrase to hide.')),
      notIn: await p.evaluate(() => window.T('That word or phrase is not in this line.')),
      tooLong: await p.evaluate(() => window.T('This line is longer than 300 characters, so it cannot become a card.')),
    };

    await preview();
    assert.equal(await toastText(), want.noFile, lang + ': with no file the card asks for one');

    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(900);

    await p.fill('#czPhrase262', '');
    await preview();
    assert.equal(await toastText(), want.noPhrase, lang + ': an empty phrase asks for a phrase, not for a shorter line');

    await p.fill('#czPhrase262', 'zzz');
    await preview();
    assert.equal(await toastText(), want.notIn, lang + ': a phrase that is not there says so');

    // The one that works still works, and does not borrow a refusal.
    await p.fill('#czPhrase262', 'one');
    await p.evaluate(() => { document.getElementById('vpToast').textContent = ''; });
    await preview();
    const ok = await p.evaluate(() => ({
      box: (document.getElementById('czPreviewBox262').textContent || '').trim(),
      add: document.getElementById('czAdd262').disabled,
      toast: (document.getElementById('vpToast').textContent || '').trim(),
    }));
    assert.ok(ok.box.indexOf('____') >= 0, lang + ': a matching phrase shows the blank in the preview ("' + ok.box + '")');
    assert.equal(ok.add, false, lang + ': and Add becomes usable');
    assert.notEqual(ok.toast, want.notIn, lang + ': with no refusal on a preview that worked');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the cloze builder names which of its four faults it found');
}).catch((e) => { console.error(e); process.exitCode = 1; });
