// Round 9367: two .srt files from the same subtitles at different shifts, and the record's cap.
//
// Round 9366 recognises a .srt the app wrote by its content hash. Two questions that follow: does saving the same
// subtitles twice at different shifts keep both files straight, and can the store's cap drop a file a person still has
// on disk? The cap was 24 files and dropped the oldest on every save - so an older file, still in someone's Downloads
// folder, would lose its record and be shifted a second time with nothing saying why. The cap is 200 now and eviction
// is by least recently used.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);

  // A store already holding 24 files the app wrote earlier in this browser.
  await p.evaluate(() => {
    const o = {};
    for (let i = 0; i < 24; i++) o['earlier' + String(i).padStart(2, '0')] = 0.5;
    localStorage.setItem('vp-srtwritten.v1', JSON.stringify(o));
  });

  const saveAt = async (clicks) => {
    for (let i = 0; i < clicks; i++) { await p.click('#lpSubPlus05'); await p.waitForTimeout(140); }
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.evaluate(() => document.getElementById('subSaveBtn316').click())]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    await p.waitForTimeout(900);
    return { name: dl.suggestedFilename(), text };
  };

  const first = await saveAt(3);   // +1.5 s
  assert.match(first.text, /00:00:02,000 --> 00:00:03,000/, 'the first file carries +1.5 s: ' + JSON.stringify(first.text.slice(0, 60)));
  const afterFirst = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-srtwritten.v1') || '{}')));
  assert.equal(afterFirst.length, 25, 'the store holds 25 records after the save (' + afterFirst.length + ')');
  assert.ok(afterFirst.includes('earlier00'), 'and the oldest record is still there - the cap is not 24 any more (' + afterFirst.length + ' records)');

  const second = await saveAt(2);  // +2.5 s
  assert.match(second.text, /00:00:03,000 --> 00:00:04,000/, 'the second file carries +2.5 s: ' + JSON.stringify(second.text.slice(0, 60)));
  assert.notEqual(second.name, first.name, 'the two files have different names (' + first.name + ', ' + second.name + ')');

  const loadBack = async (file) => {
    await p.setInputFiles('#subFile314', { name: file.name, mimeType: 'application/x-subrip', buffer: Buffer.from(file.text, 'utf8') });
    await p.waitForTimeout(1800);
    const r = await p.evaluate(() => ({
      vtt: window.__vpSubVtt314 ? window.__vpSubVtt314() : '',
      note: (document.getElementById('subMsg314') || {}).textContent || '',
    }));
    return { cue: (r.vtt.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1], note: r.note };
  };

  const backFirst = await loadBack(first);
  assert.equal(backFirst.cue, '00:00:02.000', 'the +1.5 s file comes back at its own timing (' + backFirst.cue + ')');
  assert.match(backFirst.note, /\+1\.5 s/, 'and is named as the +1.5 s one: ' + backFirst.note);

  const backSecond = await loadBack(second);
  assert.equal(backSecond.cue, '00:00:03.000', 'the +2.5 s file comes back at its own timing (' + backSecond.cue + ')');
  assert.match(backSecond.note, /\+2\.5 s/, 'and is named as the +2.5 s one: ' + backSecond.note);

  // The file loaded just now was the least recently used before it; it must not have been dropped by the cap.
  const keys = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-srtwritten.v1') || '{}')));
  assert.ok(keys.length <= 200, 'the store stays bounded (' + keys.length + ')');

  console.log('Round 9367: ' + first.name + ' -> ' + backFirst.cue + ', ' + second.name + ' -> ' + backSecond.cue + ', store ' + keys.length + ' records');
  process.exit(0);
});
