// Round 9366: a .srt file this app wrote is recognised when it comes back, by its content.
//
// .srt has no comment syntax, so a shifted .srt cannot carry the NOTE line the .vtt file uses (round 9364) and a person
// who moves it to another device or player gets cue times that are already shifted with nothing saying why. The app
// records the content hash of what it wrote, with the shift, on this device. A file whose hash matches comes in at the
// timing it was saved with instead of being shifted a second time, and the chip says in its own words that the timing
// is baked into the cue times.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);

  const label = await p.evaluate(() => (document.getElementById('subSaveBtn316') || {}).getAttribute ? document.getElementById('subSaveBtn316').getAttribute('aria-label') : '');
  assert.match(label, /baked into the cue times/i, 'the chip says the timing is baked into the file: ' + label);
  assert.match(label, /no place to write the shift down/i, 'and says why: ' + label);

  for (let i = 0; i < 3; i++) { await p.click('#lpSubPlus05'); await p.waitForTimeout(150); }
  // The chip sits in a panel that is collapsed until a local file is open, so it is clicked through the DOM.
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.evaluate(() => document.getElementById('subSaveBtn316').click())]);
  const srt = fs.readFileSync(await dl.path(), 'utf8');
  assert.match(srt, /00:00:02,000 --> 00:00:03,000/, 'the saved .srt carries the shifted cue times: ' + JSON.stringify(srt.slice(0, 70)));
  // The hash is written when the digest resolves, which is a promise after the click.
  await p.waitForTimeout(900);

  await p.setInputFiles('#subFile314', { name: dl.suggestedFilename(), mimeType: 'application/x-subrip', buffer: Buffer.from(srt, 'utf8') });
  await p.waitForTimeout(1800);
  const back = await p.evaluate(() => ({
    vtt: window.__vpSubVtt314 ? window.__vpSubVtt314() : '',
    note: (document.getElementById('subMsg314') || {}).textContent || '',
  }));
  const cue = (back.vtt.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1];
  assert.equal(cue, '00:00:02.000', 'the file comes back at the timing it was saved with, not shifted again (' + cue + ')');
  assert.match(back.note, /already carries the timing saved in it/i, 'and the row says why the shift is at zero: ' + back.note);
  assert.match(back.note, /\+1\.5 s/, 'naming the correction the file carries: ' + back.note);

  console.log('Round 9366: the saved .srt came back at ' + cue + '. Row: "' + back.note.trim() + '"');
  process.exit(0);
});
