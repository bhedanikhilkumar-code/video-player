const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const daysAgo = (n) => dk(new Date(Date.now() - n * 86400000));
  // A store with every line the card can show: today, yesterday, a week of days, last month complete,
  // per-video records (so per play and Most watched have figures), hours spread over three hours, and a
  // goal met today so both goal lines are visible.
  const days = {};
  for (let i = 0; i < 40; i++) days[daysAgo(i)] = 600 + (i % 7) * 300;
  const videos = {
    dQw4w9WgXcQ: { secs: 7200, plays: 4, title: 'Test video one' },
    aaaaaaaaaaa: { secs: 5400, plays: 3, title: 'Test video two' },
    bbbbbbbbbbb: { secs: 3600, plays: 2, title: 'Test video three' },
  };
  const hours = { 9: 1800, 14: 3600, 21: 5400 };

  const run = async () => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 15, weekGoalMin: 120, badgesSeed: true, badges: {} }));
    }, { total: 40000, plays: 9, firstDay: daysAgo(60), videos, days, hours });
    await p.setViewportSize({ width: 390, height: 1400 });
    await boot();
    return p.evaluate(async () => {
      // Open the Watch stats panel the way a person does.
      const box = document.getElementById('statsBox');
      if (box && box.hidden) { const b = document.getElementById('statsBtn'); if (b) b.click(); }
      await new Promise((r) => setTimeout(r, 600));
      window.__copied = null;
      try { navigator.clipboard.writeText = function (t) { window.__copied = String(t); return Promise.resolve(); }; } catch (e) {}
      const btn = document.getElementById('statsCopyBtn'); if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 900));
      // Every line the card is showing right now, read off the DOM rather than from the copy's own list:
      // a paragraph inside the card with an id, not hidden, with text.
      // The card's stat lines are the paragraphs with an id that is not a label or a note: the labels
      // (statsCalLab, statsHoursLab, statsWdayLab, badgesLab) name a chart, and the notes
      // (statsTimeNote) explain the card. Both are read off the DOM, so a line added to the card later
      // is covered without extending a list here.
      const skip = /(Lab|Note|badgesLab)$/;
      const flat = (t) => String(t).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      const visible = [];
      document.querySelectorAll('#statsBox p[id]').forEach((el) => {
        if (el.hidden || skip.test(el.id)) return;
        const t = flat(el.textContent);
        if (t) visible.push({ id: el.id, text: t });
      });
      // The paste is plain text (8512/8545), so a line the card shows with a non-breaking space is
      // compared with ordinary spaces - the same normalisation on both sides.
      return { copied: window.__copied ? flat(window.__copied) : null, visible };
    });
  };

  // Round 9004: the copy chip has been fixed twice for lines it left behind (3408 took five of the
  // card's lines, 3454 added the insights and weekly goal lines), and both times the fix was a longer
  // list rather than a rule. Every line the card shows has to be in the paste, so the check reads the
  // visible lines off the DOM and asks whether each one is in the copied text - a line added to the
  // card later is covered without anyone remembering to extend a list.
  const out = await run();
  assert.ok(out.copied && out.copied.length, 'the copy chip wrote nothing, got ' + JSON.stringify(out.copied));
  assert.ok(out.visible.length >= 6, 'the fixture should light up at least six card lines, got ' + JSON.stringify(out.visible.map((v) => v.id)));
  const missing = out.visible.filter((v) => out.copied.indexOf(v.text) === -1);
  assert.deepEqual(missing.map((v) => v.id), [], 'lines the card shows but the paste leaves out: ' + JSON.stringify(missing));
  console.log('PASS 9004: all ' + out.visible.length + ' card lines are in the paste, ids ' + JSON.stringify(out.visible.map((v) => v.id)));
});
