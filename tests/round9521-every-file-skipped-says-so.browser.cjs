// Round 9521 (w2): choosing files where every one was skipped read as if nothing had been chosen.
//
// Pick a .txt and a 5 MB .vtt: the card keeps "No subtitle batch selected." and adds "Some files were skipped (SRT/VTT,
// up to 2 MB each, 200 files maximum)." Two sentences, both about a different thing, and together they say the person
// never chose anything and that something was kept. They chose files and nothing was kept.
//
// When nothing survives the filter the card now says nothing was added and what is accepted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const txt = path.join(os.tmpdir(), 'round9521-notes.txt');
  fs.writeFileSync(txt, 'hello\n', 'utf8');
  const big = path.join(os.tmpdir(), 'round9521-big.vtt');
  const body = ['WEBVTT', ''];
  for (let i = 0; i < 60000; i++) body.push('00:00:' + String(i % 60).padStart(2, '0') + '.000 --> 00:00:' + String(i % 60).padStart(2, '0') + '.500', 'line ' + i, '');
  fs.writeFileSync(big, body.join('\n'), 'utf8');
  assert.ok(fs.statSync(big).size > 2 * 1024 * 1024, 'the fixture is over the 2 MB limit');

  const read = () => p.evaluate(() => ({
    count: document.getElementById('batchCount276').textContent,
    warning: document.getElementById('batchWarning276').hidden ? '(hidden)' : document.getElementById('batchWarning276').textContent,
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('subtitleBatch276'); if (c) c.open = true; });

    // The disagreement: every file rejected, and the card does not say nothing was added.
    await p.locator('#batchFiles276').setInputFiles([txt, big]);
    await p.waitForTimeout(900);
    const none = await read();
    const wanted = await p.evaluate(() => window.T('Nothing was added: only SRT/VTT files under 2 MB are used, up to 200 files.'));
    assert.equal(none.warning, wanted, lang + ': with every file skipped the card says nothing was added (' + none.warning + ')');

    // One good file among them still gets the "some were skipped" note.
    await p.locator('#batchFiles276').setInputFiles([path.join(__dirname, 'round9508-late.vtt'), txt]);
    await p.waitForTimeout(900);
    const some = await read();
    const wantedSome = await p.evaluate(() => window.T('Some files were skipped (SRT/VTT, up to 2 MB each, 200 files maximum).'));
    assert.equal(some.warning, wantedSome, lang + ': with one file kept the note stays as it was (' + some.warning + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a batch where every file was skipped says nothing was added');
}).catch((e) => { console.error(e); process.exitCode = 1; });
