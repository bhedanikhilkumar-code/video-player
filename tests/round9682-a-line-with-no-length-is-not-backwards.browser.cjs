// Round 9682 (w2): a hand-edited subtitle file sometimes carries a line whose end equals its start - a cue that
// can never draw because it lasts no time at all. Both rows called that "1 line ends before it starts.", which is
// a different fault, and a person reading it went looking for a cue that runs backwards. It is the same file
// described wrongly by the one sentence both surfaces share.
//
// The file is a realistic one: three ordinary cues with a zero-length line in the middle (tests/round9682-zero.vtt),
// and a second file with a genuinely reversed line in the middle (tests/round9682-mixed-back.srt) so that the
// sentence that was already right keeps being tested.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });

  const openPlayer = async () => {
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  };
  const trackRow = async (file) => {
    await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1500);
    return p.evaluate(() => (document.getElementById('lpSubMsg').textContent || '').replace(/\s+/g, ' ').trim());
  };
  const ownRow = async (file) => {
    await p.locator('#subFile314').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1200);
    return p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());
  };

  await openPlayer();

  const zeroTrack = await trackRow('round9682-zero.vtt');
  assert.match(zeroTrack, /1 line has no length\./, 'the browser-track row says the zero-length line has no length (' + zeroTrack + ')');
  assert.ok(!/ends before it starts/.test(zeroTrack), 'and does not call it a backwards line (' + zeroTrack + ')');
  const zeroOwn = await ownRow('round9682-zero.vtt');
  assert.match(zeroOwn, /1 line has no length\./, 'the own-subtitle row says the same in its own words (' + zeroOwn + ')');
  assert.ok(!/ends before it starts/.test(zeroOwn), 'and does not call it a backwards line either (' + zeroOwn + ')');
  assert.match(zeroOwn, /\(2 lines\)/, 'the two lines that can draw are still counted (' + zeroOwn + ')');

  // The reversed line keeps the sentence that was already right, so the split did not swallow it.
  const backTrack = await trackRow('round9682-mixed-back.srt');
  assert.match(backTrack, /1 line ends before it starts\./, 'a genuinely reversed line still says it ends before it starts (' + backTrack + ')');
  assert.ok(!/no length/.test(backTrack), 'and is not described as having no length (' + backTrack + ')');
  const backOwn = await ownRow('round9682-mixed-back.srt');
  assert.match(backOwn, /1 line ends before it starts\./, 'the own-subtitle row agrees (' + backOwn + ')');
  assert.ok(!/no length/.test(backOwn), 'and does not call it zero-length (' + backOwn + ')');

  // Both sentences are translated: on a Hindi page the row reads the Hindi words, not the English ones.
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'), { lang: 'hi' })));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await openPlayer();
  const hi = await ownRow('round9682-zero.vtt');
  assert.match(hi, /कोई लंबाई नहीं है/, 'on a Hindi page the sentence is in Hindi (' + hi + ')');
  assert.ok(!/no length|ends before it starts/.test(hi), 'with no English left in it (' + hi + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a zero-length line says it has no length, a reversed line still says it ends before it starts, in both rows and in Hindi');
}).catch((e) => { console.error(e); process.exitCode = 1; });
