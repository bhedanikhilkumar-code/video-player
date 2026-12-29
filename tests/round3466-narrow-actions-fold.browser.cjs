const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 20; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const read = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 24000, plays: 12, firstDay: s.first, videos: { a: { secs: 24000, plays: 12, title: 'A' } }, days: s.days, hours: { 21: 24000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 19 * 86400000)) });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const head = document.getElementById('lhStats').parentElement;
      const more = document.getElementById('statsMoreActs');
      const ids = ['weekCardBtn', 'monthCardBtn294', 'statsPlaysBtn', 'statsTxtBtn', 'statsCsvBtn', 'statsMonthReportBtn', 'statsPngBtn', 'statsClear'];
      const inside = ids.filter((i) => { const b = document.getElementById(i); return b && more.contains(b); });
      const vis = (el) => !!(el && typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getBoundingClientRect().height > 0);
      return {
        moreExists: !!more, hidden: more && more.hidden, label: more && more.querySelector('summary').textContent,
        inside: inside.length, idsPresent: ids.filter((i) => !!document.getElementById(i)).length,
        copyOutside: !!document.getElementById('statsCopyBtn') && !more.contains(document.getElementById('statsCopyBtn')),
        compactOutside: !!document.getElementById('statsCompactBtn') && !more.contains(document.getElementById('statsCompactBtn')),
        copyVisible: vis(document.getElementById('statsCopyBtn')),
        headH: Math.round(head.getBoundingClientRect().height)
      };
    });
  };
  await p.setViewportSize({ width: 320, height: 1000 });
  const narrow = await read('en');
  assert.ok(narrow.moreExists && narrow.hidden === false, 'the narrow head folds the actions, got ' + JSON.stringify(narrow));
  assert.equal(narrow.inside, 8, 'every secondary action is folded, got ' + narrow.inside);
  assert.equal(narrow.idsPresent, 8, 'none of them is dropped');
  assert.ok(narrow.copyOutside && narrow.compactOutside, 'copy and compact stay in reach');
  assert.ok(narrow.copyVisible, 'copy my stats is visible');
  assert.ok(narrow.headH < 200, 'the head is short now, got ' + narrow.headH);
  assert.equal(narrow.label, 'More actions');
  await p.evaluate(() => { document.getElementById('statsMoreActs').open = true; });
  await p.waitForTimeout(200);
  const opened = await p.evaluate(() => {
    const b = document.getElementById('statsTxtBtn');
    return { visible: typeof b.checkVisibility === 'function' ? b.checkVisibility() : b.getBoundingClientRect().height > 0, text: b.textContent.length };
  });
  assert.ok(opened.visible && opened.text > 3, 'the folded buttons come back when it is opened');
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.waitForTimeout(400);
  const wide = await read('en');
  assert.ok(wide.hidden === true, 'wide screens keep the full row, got ' + JSON.stringify(wide));
  assert.equal(wide.inside, 0, 'the actions are back in the head on a wide screen');
  const hi = await read('hi');
  assert.equal(hi.label, 'और विकल्प', 'Hindi label, got ' + hi.label);
  const gu = await read('gu');
  assert.equal(gu.label, 'વધુ વિકલ્પો', 'Gujarati label, got ' + gu.label);
});
