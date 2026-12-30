// S with a local file open toggles Shuffle, and that was nowhere in the shortcut sheet: an undocumented key
// doing something real is the same truthfulness surface as a documented key doing nothing. The sheet has
// the row now, in all three languages, and this test reads the row's words against the behaviour.
// Round 8418.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const rowText = () => p.evaluate(() => { const li = document.getElementById('sc60'); return li ? li.textContent.replace(/\s+/g, ' ').trim() : null; });

  // 1. The row exists in English and says what the key does.
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  const en = await rowText();
  assert.ok(en, 'the sheet has a row for this key');
  assert.match(en, /\bS\b/, 'it names the key (' + en + ')');
  assert.match(en, /with a file open/i, 'it names the state the key works in (' + en + ')');
  assert.match(en, /shuffle/i, 'and what the key does there (' + en + ')');

  // 2. It is translated, not English in the other two languages.
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })), lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    const t = await rowText();
    assert.ok(t && t.length > 0, lang + ': the row is there (' + t + ')');
    assert.notEqual(t, en, lang + ': and it is not the English words (' + t + ')');
    assert.ok(t.indexOf('S') >= 0, lang + ': it still names the key (' + t + ')');
  }

  // 3. The words are true: with two picked files, S really does toggle Shuffle.
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(500);
  await p.locator('#lpFile').setInputFiles([{ name: 'a.wav', mimeType: 'audio/wav', buffer: wav(20) }, { name: 'b.wav', mimeType: 'audio/wav', buffer: wav(10) }]);
  await p.waitForFunction(() => document.getElementById('lpVideo').duration > 5, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); document.body.click(); });
  const pressed = () => p.evaluate(() => document.getElementById('lpShuffleBtn').getAttribute('aria-pressed'));
  const before = await pressed();
  await p.keyboard.press('s');
  await p.waitForTimeout(450);
  const after = await pressed();
  assert.notEqual(after, before, 'the row\'s words match the key: S toggles Shuffle with a file open (' + before + ' -> ' + after + ')');
  assert.equal(await p.evaluate(() => (document.getElementById('lpShuffleBtn') || {}).textContent || ''), 'Shuffle: ' + (after === 'true' ? 'on' : 'off'),
    'and the chip says the same state the key left it in');

  assert.deepEqual(errors, []);
  console.log('PASS the sheet lists S with a file open, in three languages, and the row\'s words are true');
}).catch((e) => { console.error(e); process.exitCode = 1; });
