// Round 9689 (w2): a WebVTT file written by a converter carries a header with Kind and Language, one or more NOTE
// comments and often a STYLE block. The own-subtitle row counted every one of those as a caption that had lost its
// timing: a two-cue file with two comments read "Subtitles loaded: notes.vtt (2 lines) 2 lines had no timing and were
// left out." Nothing was left out - the file has exactly its two cues. The transcript reader has skipped NOTE, STYLE
// and REGION blocks since round 9622 for this same reason, and said nothing at all on this file.
//
// The fixture is such a file: header lines, a NOTE before the first cue, a NOTE between the cues, and a STYLE block
// at the end - the shape a subtitle tool writes when it converts an SRT.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  const file = path.join(__dirname, 'round9689-notes.vtt');
  await p.locator('#subFile314').setInputFiles(file);
  await p.waitForTimeout(1200);
  const own = await p.evaluate(() => ((document.getElementById('subMsg314') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(own, /\(2 lines\)/, 'the file loads its two cues (' + own + ')');
  assert.ok(!/had no timing|were left out|had a timing that could not be read/.test(own), 'and no comment or style block is reported as a lost caption (' + own + ')');

  // The reader said nothing on this file before and still does: the two surfaces agree.
  await p.locator('#trFile261').setInputFiles(file);
  await p.waitForTimeout(900);
  const reader = await p.evaluate(() => ({
    rows: [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()),
    notice: ((document.getElementById('trNotice261') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));
  assert.equal(reader.rows.length, 2, 'the reader reads the same two cues (' + JSON.stringify(reader.rows) + ')');
  assert.equal(reader.notice, '', 'and reports nothing lost (' + reader.notice + ')');

  // A stray paragraph between cues is still a lost caption - the comment rule did not silence a real loss.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9677-blankline.vtt'));
  await p.waitForTimeout(1000);
  const stray = await p.evaluate(() => ((document.getElementById('subMsg314') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(stray, /1 line had no timing and was left out\./, 'a stray paragraph is still named (' + stray + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a NOTE or STYLE block is not counted as a lost caption, and a stray paragraph still is');
}).catch((e) => { console.error(e); process.exitCode = 1; });
