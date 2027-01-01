// Round 16284 (w15): a history match the cap set aside is counted in both orderings, and the count reads right.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const seed = (p, extra) => p.evaluate((extra) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  const hist = [];
  for (let i = 0; i < 45; i++) hist.push({ id: 'h' + String(i).padStart(10, '0'), title: 'Row ' + i + (i >= 45 - extra ? ' Needle' : ''), done: true, ts: Date.now() - i * 60000 });
  localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
}, extra);
const read = (p) => p.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Show them$/.test((x.textContent || '').trim()));
  return { msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    show: b ? b.getBoundingClientRect().width > 0 : false,
    drawn: [...document.querySelectorAll('#histList .lib-item')].filter(r => /Needle/.test(r.textContent || '') && r.offsetParent !== null).length };
});
const type = (p, v) => p.evaluate((v) => { const s = document.getElementById('libSearch'); s.focus(); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const scope = (p, v) => p.evaluate((v) => { const b = document.querySelector('#libScope button[data-scope="' + v + '"]'); if (b) b.click(); }, v);
const boot = async (p) => {
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
  await p.waitForTimeout(700);
};
const show = async (p) => { await p.locator('button', { hasText: /^Show them$/ }).first().click({ timeout: 8000 }); await p.waitForTimeout(900); };
(async () => {
  await harness(async ({ p }) => {
    // 1. scope first, then the word: one older match reads "1 older entry", not "1 older entries".
    await seed(p, 1); await boot(p);
    await scope(p, 'hist'); await type(p, 'Needle'); await p.waitForTimeout(900);
    const a = await read(p);
    assert.equal(a.msg, '1 older entry matches this word', 'one older match reads: ' + JSON.stringify(a.msg));
    assert.equal(a.show, true, 'the way to the older match is missing');
    await show(p);
    const a2 = await read(p);
    assert.equal(a2.drawn, 1, 'Show them drew ' + a2.drawn + ' of the 1 older match');
    assert.match(a2.msg, /^Showing 1 of 21 videos/, 'after showing them the line reads ' + JSON.stringify(a2.msg));

    // 2. the word first, then the scope chip: the line must not deny a match the chip beside it offers.
    await seed(p, 1); await boot(p);
    await type(p, 'Needle'); await p.waitForTimeout(700);
    await scope(p, 'hist'); await p.waitForTimeout(900);
    const b = await read(p);
    assert.doesNotMatch(b.msg, /^Nothing matches/, 'the line denies a match the Show them chip offers: ' + JSON.stringify(b));
    assert.equal(b.msg, '1 older entry matches this word', 'the word-first ordering reads: ' + JSON.stringify(b.msg));
    assert.equal(b.show, true, 'the way to the older match is missing in the word-first ordering');
    await show(p);
    const b2 = await read(p);
    assert.equal(b2.drawn, 1, 'Show them drew ' + b2.drawn + ' of the 1 older match in the word-first ordering');

    // 3. two older matches keep the plural, in both orderings.
    await seed(p, 2); await boot(p);
    await scope(p, 'hist'); await type(p, 'Needle'); await p.waitForTimeout(900);
    assert.equal((await read(p)).msg, '2 older entries match this word', 'two older matches read wrong (scope first)');
    await seed(p, 2); await boot(p);
    await type(p, 'Needle'); await p.waitForTimeout(700);
    await scope(p, 'hist'); await p.waitForTimeout(900);
    const c = await read(p);
    assert.doesNotMatch(c.msg, /^Nothing matches/, 'the line denies the two older matches in the word-first ordering: ' + JSON.stringify(c));
    assert.equal(c.msg, '2 older entries match this word', 'two older matches read wrong (word first): ' + JSON.stringify(c.msg));
    console.log('PASS round16284: a history match the cap set aside is named in both orderings, one older match reads "1 older entry", two keep the plural, and Show them draws the rows it counts');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
