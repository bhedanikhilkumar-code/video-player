// Round 9809 (worker 5): a copy chip with nothing to copy must not read as a dead control.
//
// Measured at 390x900 with no file open, pressing every copy control on the page and reading the clipboard back: 22 of 41
// wrote nothing and raised no note at all. The clipboard kept whatever was on it and the press looked like nothing
// happened. One chip already had the right answer - "Copy error state" says "There is no error to copy." - and the list
// copy paths already had the sentence "Nothing to copy yet.", so the fifteen player-card copy chips say that now.
//
// This holds it for those fifteen: with nothing loaded, every one of them either copies something or says why it could
// not, and never does both nothing and silent.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const IDS = ['lpCopyTimeBtn', 'lpCopyNameBtn', 'lpCopyLenBtn', 'lpCopySpeedBtn', 'lpCopyLeftBtn', 'lpCopyBytesBtn',
    'lpCopyTypeBtn', 'lpCopyVolBtn', 'lpCopyPctBtn', 'lpCopyBaseBtn', 'lpCopyEndBtn', 'lpCopyLeftPctBtn', 'lpCopyResBtn',
    'lpCopyAspectBtn', 'lpCopyBufBtn', 'lpCopyFrameBtn', 'lpCopyMuteBtn', 'lpCopyQualBtn', 'lpCopyPosBtn', 'lpCopyNumBtn',
    'lpCopySecBtn', 'lpCopyLeftSecBtn', 'lpCopyLoopBtn', 'lpCopyPlayStateBtn', 'lpCopyReadyBtn', 'lpCopyNetBtn',
    'lpCopyErrBtn', 'lpCopyPreloadBtn', 'lpCopyLoopFlagBtn', 'lpCopySeekBtn'];
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => {
    if (window.vpExpandSection) document.querySelectorAll('section[id]').forEach((s) => { try { window.vpExpandSection(s.id); } catch (e) {} });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(700);

  const results = [];
  for (const id of IDS) {
    const present = await p.evaluate((x) => !!document.getElementById(x), id);
    assert.ok(present, 'premise: ' + id + ' is on the page');
    await p.evaluate(() => navigator.clipboard.writeText('<<SENTINEL9809>>'));
    await p.evaluate(() => { const el = document.getElementById('vpToast'); if (el) el.classList.remove('show'); });
    await p.evaluate((x) => { const b = document.getElementById(x); b.scrollIntoView({ block: 'center' }); b.click(); }, id);
    await p.waitForTimeout(260);
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    const note = await p.evaluate(() => { const el = document.getElementById('vpToast'); return el && el.classList.contains('show') ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    results.push({ id, wrote: clip !== '<<SENTINEL9809>>', note });
  }

  const silent = results.filter((r) => !r.wrote && !r.note).map((r) => r.id);
  assert.deepEqual(silent, [], 'every copy chip either copies or says why it did not; these did neither: ' + JSON.stringify(silent));
  const explained = results.filter((r) => !r.wrote).map((r) => r.note);
  for (const note of explained) assert.match(note, /Nothing to copy yet|There is no error to copy/, 'a chip with nothing to copy says the app\'s own sentence (said: ' + note + ')');
  console.log('ok: ' + results.length + ' player copy chips, ' + results.filter((r) => r.wrote).length + ' copied, ' + explained.length + ' said "Nothing to copy yet." and none was silent');
});
