// Round 9498 (w2): the tips block taught the harder case before the easier one.
//
// Read as someone about to paste their first link - which is what nearly everyone does first - the block under the
// link box opened with "To queue several videos, paste their links separated by spaces and tap Add to queue." The
// ordinary case, one link and the button right beside it, was never said at all, and the summary ("Tips: queue and
// time links") named only the two harder topics.
//
// It now opens with the one-link case, then the queue, then the start-second, and the summary names all three in
// that order. Each line names the button it means by the label that button actually shows in that language, so a
// later rename cannot leave a tip pointing at a dead name.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (d.querySelector('#tipsP0')) d.open = true; }); });
    await p.waitForTimeout(150);

    const read = await p.evaluate(() => {
      const any = document.getElementById('tipsP1');
      if (!any) return { lines: [], summary: '' };
      const box = any.closest('details');
      return {
        summary: box.querySelector('summary').textContent.replace(/\s+/g, ' ').trim(),
        lines: [...box.querySelectorAll('p')].map((e) => ({ id: e.id, text: e.textContent.replace(/\s+/g, ' ').trim() })),
        labels: {
          load: (document.getElementById('loadBtn') || {}).textContent.replace(/\s+/g, ' ').trim(),
          queue: (document.getElementById('queueBtn') || {}).textContent.replace(/^\+\s*/, '').replace(/\s+/g, ' ').trim(),
          share: (document.getElementById('shareBtn') || {}).textContent.replace(/^[^A-Za-z\u0900-\u097F\u0A80-\u0AFF]+/, '').replace(/\s+/g, ' ').trim(),
        },
      };
    });

    // The disagreement this round is about: the block used to open with the several-videos case.
    assert.equal(read.lines[0] && read.lines[0].id, 'tipsP0', lang + ': the block opens with the one-link case, not the several-videos one (' + (read.lines[0] || {}).id + ')');
    assert.ok(read.lines.length >= 3, lang + ': the block has three tips (' + read.lines.length + ')');
    const first = read.lines[0].text;
    const oneLink = { en: /one link/i, hi: /एक लिंक/, gu: /એક લિંક/ }[lang];
    assert.ok(oneLink.test(first), lang + ': the first tip is about one link (' + first + ')');
    assert.ok(first.indexOf(read.labels.load) >= 0, lang + ': and it names the Load button as "' + read.labels.load + '" (' + first + ')');

    // Then the queue, then the start second - each naming its own button.
    const queueLine = read.lines.find((l) => l.id === 'tipsP1');
    const timeLine = read.lines.find((l) => l.id === 'tipsP2');
    assert.ok(queueLine && queueLine.text.indexOf(read.labels.queue) >= 0, lang + ': the queue tip names its button (' + (queueLine || {}).text + ')');
    assert.ok(timeLine && timeLine.text.indexOf(read.labels.share) >= 0, lang + ': the start-second tip names its button (' + (timeLine || {}).text + ')');
    assert.ok(read.lines.indexOf(queueLine) < read.lines.indexOf(timeLine), lang + ': the queue comes before the start second');

    // The summary names the three in the order they appear.
    const sum = read.summary;
    const words = { en: [/one link/i, /queue/i, /start time/i], hi: [/एक लिंक/, /कतार/, /समय/], gu: [/એક લિંક/, /કતાર/, /સમય/] }[lang];
    const at = words.map((w) => { const m = sum.match(w); return m ? sum.indexOf(m[0]) : -1; });
    assert.ok(at.every((i) => i >= 0), lang + ': the summary names all three (' + sum + ')');
    assert.ok(at[0] < at[1] && at[1] < at[2], lang + ': and in the order the tips appear (' + sum + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the tips block teaches the one-link case first, and every tip names its own button');
}).catch((e) => { console.error(e); process.exitCode = 1; });
