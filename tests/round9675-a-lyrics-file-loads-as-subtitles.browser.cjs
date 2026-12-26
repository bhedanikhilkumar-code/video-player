// Round 9675 (w2): both subtitle pickers offer ".lrc" in their accept list and in their own label, and neither
// subtitle parser could read one - a person who picked their lyrics file was told "No readable subtitle lines
// found in ...". The app already had an LRC parser for the lyrics card, so the fix is to use it rather than to
// grow a second one. An LRC line carries a start and no end: each line runs until the next one starts, and the
// last gets five seconds, which is how the lyrics card plays the same file.
//
// The entities and the arrow-in-text cases come from the same realistic file and are checked here too, because
// they are the other two things a real file carries that a synthetic fixture does not.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  const rows = async (file) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1100);
    return {
      rows: await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())),
      notice: await p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim())
    };
  };

  // An .lrc file reads as three cues, and its [ti:] / [ar:] metadata lines are not cues.
  const lrc = await rows('round9675-song.lrc');
  assert.equal(lrc.rows.length, 3, 'the lyrics file reads as three cues (' + JSON.stringify(lrc.rows) + ')');
  assert.ok(/0:01\s+First lyric line/.test(lrc.rows[0]), 'the first line starts at its own time (' + JSON.stringify(lrc.rows[0]) + ')');
  assert.ok(!lrc.rows.some((r) => /Test song|Someone/.test(r)), 'the metadata lines are not cues (' + JSON.stringify(lrc.rows) + ')');
  assert.ok(!/No readable subtitle lines/.test(lrc.notice), 'and the reader does not call the file empty (' + JSON.stringify(lrc.notice) + ')');

  // The same file on the video: each line at its own time, and nothing after the last one has run out.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9675-song.lrc'));
  await p.waitForTimeout(900);
  assert.match(await p.evaluate(() => (document.getElementById('subMsg314').textContent || '').trim()), /3 lines/, 'the overlay takes the same three lines');
  const at = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); v.currentTime = tt; v.play().catch(() => {}); }, t);
    await p.waitForTimeout(700);
    return p.evaluate(() => (document.getElementById('subOv314').textContent || '').replace(/\s+/g, ' ').trim());
  };
  assert.equal(await at(6), 'Second lyric line', 'the overlay shows the line whose time it is');
  assert.equal(await at(20), '', 'and nothing once the last line has run out');

  // The other two shapes from a real file: character references decode, and an arrow inside a caption is text.
  const ent = await rows('round9675-entities.srt');
  assert.equal(ent.rows.length, 3, 'three cues (' + JSON.stringify(ent.rows) + ')');
  assert.ok(ent.rows[0].includes("Tom & Jerry 'quote' <not a tag>"), 'character references decode to the characters they stand for (' + JSON.stringify(ent.rows[0]) + ')');
  assert.ok(ent.rows[1].includes('5 --> 6 people came in'), 'and a caption containing an arrow is text, not a timing line (' + JSON.stringify(ent.rows[1]) + ')');
  assert.ok(/1:00:05/.test(ent.rows[2]), 'a cue an hour into the file keeps its hours (' + JSON.stringify(ent.rows[2]) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a lyrics file loads as subtitles, and a real file decodes and keeps its arrows');
}).catch((e) => { console.error(e); process.exitCode = 1; });
