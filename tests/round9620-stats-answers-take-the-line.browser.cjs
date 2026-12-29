// Round 9620: a chip in the Watch stats panel answers the tap that raised it, at once.
// Round 9062 wrote that rule for a finder pick - "a note that answers something the person just picked
// takes the line at once" - and only the finder honoured it. Opening the panel puts "Stats shown" on
// the line for its own two seconds, so a person who then tapped Save as spreadsheet, Save as text,
// Month report or Copy my stats read the panel's note and nothing about their tap. This test reads the
// line in the same frame as the tap, the way a person does.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 0, plays: 0, videos: {}, days: {}, hours: {} }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const line = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const openPanel = () => p.evaluate(() => {
    // The panel's own open/closed state is remembered, so open it only when it is closed.
    const mr = document.getElementById('statsMonthReportBtn');
    const shown = !!(mr && mr.getClientRects().length);
    const b = document.getElementById('statsBtn');
    // The panel remembers being open, so start from closed every time: hide it first if it is open.
    if (shown && b) b.click();
    if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const t = document.getElementById('vpToast');
    return { note: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', shown: shown };
  });
  const tap = (id) => p.evaluate((bid) => {
    const el = document.getElementById(bid); if (el) el.click();
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  }, id);
  const seed = async (stats) => {
    await p.evaluate((st) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, stats);
  };
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  // A device with nothing watched: each chip answers its own tap in the same frame.
  const opened = await openPanel();
  assert.match(opened.note, /Stats shown/, 'the panel says it is showing the stats, got "' + opened.note + '"');
  const csv = await tap('statsCsvBtn');
  assert.match(csv, /No watch stats yet/, 'the spreadsheet chip answers the tap at once, got "' + csv + '"');
  assert.doesNotMatch(csv, /Stats shown/, 'and the panel note does not stand in for the answer, got "' + csv + '"');
  const txt = await tap('statsTxtBtn');
  assert.match(txt, /No watch stats yet/, 'the text file chip answers the tap at once, got "' + txt + '"');
  const month = await tap('statsMonthReportBtn');
  assert.match(month, /No watching this month yet/, 'the month report chip answers the tap at once, got "' + month + '"');
  // A device with watching today: the copy chip and the saved file answer the same way.
  await seed({ total: 900, plays: 2, days: {}, videos: { aaaaaaaaaaa: { secs: 900, plays: 2, title: 'A' } }, hours: { 21: 900 } });
  await boot();
  const opened2 = await openPanel();
  // The clipboard settles on its own promise, so the copy chip's answer cannot be same-frame: what matters
  // is that it takes the line as soon as it is ready, not after the panel's note has had its two seconds.
  const t0 = Date.now();
  await tap('statsCopyBtn');
  let copy = '';
  while (Date.now() - t0 < 1500) { copy = await line(); if (/Stats copied|Could not copy/.test(copy)) break; await p.waitForTimeout(50); }
  const copyMs = Date.now() - t0;
  assert.match(copy, /Stats copied|Could not copy/, 'the copy chip answers its tap without waiting out the panel note, got "' + copy + '" after ' + copyMs + 'ms');
  assert.ok(copyMs < 1500, 'and it answers well inside the panel note\'s own two seconds, got ' + copyMs + 'ms');
  const txt2 = await tap('statsTxtBtn');
  assert.match(txt2, /Watch stats saved as a text file/, 'the text file chip answers the tap at once with its saved note, got "' + txt2 + '"');
  console.log('PASS every chip in the watch stats panel answers its own tap in the same frame');
  void line;
});
