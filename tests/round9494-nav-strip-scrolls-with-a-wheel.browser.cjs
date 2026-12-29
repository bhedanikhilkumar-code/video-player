// Round 9494 (w2): at desktop width the feature strip hid 737px of links behind a scrollbar nobody can see.
//
// The strip is 1869px of section links in a 1132px box at a 1280px window, its scrollbar is hidden by CSS, and a
// plain wheel over it scrolled the page instead of the strip. So the last links - Downloader, Local file, Info,
// Help - could not be reached with a mouse at all; only a touch screen or shift+wheel got there. The caption
// under the strip said "Swipe to explore", which is a phone gesture on a laptop.
//
// The strip now takes a vertical wheel while it has somewhere to go, and hands the page back once it is at
// either end. The caption says scroll, which is true of a wheel and of a swipe.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.waitForTimeout(500);

  const geo = await p.evaluate(() => {
    const n = document.getElementById('featNav');
    return { sw: n.scrollWidth, cw: n.clientWidth, pageY: Math.round(window.scrollY) };
  });
  assert.ok(geo.sw > geo.cw + 100, 'the strip really does overflow at desktop width (' + geo.sw + ' in ' + geo.cw + ')');

  const centre = await p.evaluate(() => { const r = document.getElementById('featNav').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.evaluate(() => { document.getElementById('featNav').scrollLeft = 0; window.scrollTo(0, 0); });
  await p.mouse.move(centre.x, centre.y);
  await p.mouse.wheel(0, 400);
  await p.waitForTimeout(400);
  const moved = await p.evaluate(() => ({ sl: Math.round(document.getElementById('featNav').scrollLeft), pageY: Math.round(window.scrollY) }));
  // The disagreement this round is about: the wheel did nothing to the strip and scrolled the page instead.
  assert.ok(moved.sl > 100, 'a wheel over the strip moves the strip (' + moved.sl + 'px)');
  assert.equal(moved.pageY, 0, 'and the page does not scroll underneath it (' + moved.pageY + ')');

  // At the far end the strip gives the wheel back, so a person is never stuck at the end of the row.
  await p.evaluate(() => { const n = document.getElementById('featNav'); n.scrollLeft = n.scrollWidth; window.scrollTo(0, 0); });
  await p.waitForTimeout(200);
  await p.mouse.move(centre.x, centre.y);
  await p.mouse.wheel(0, 400);
  await p.waitForTimeout(400);
  const atEnd = await p.evaluate(() => Math.round(window.scrollY));
  assert.ok(atEnd > 100, 'at the end of the strip the wheel scrolls the page again (' + atEnd + ')');

  // The caption describes what a laptop can do.
  const caption = await p.evaluate(() => document.querySelector('.nav-caption span:last-child').textContent.replace(/\s+/g, ' ').trim());
  assert.ok(!/swipe/i.test(caption), 'the caption no longer tells a laptop to swipe (' + caption + ')');
  assert.ok(/scroll/i.test(caption), 'the caption says what to do instead (' + caption + ')');

  for (const [lang, word] of [['hi', 'स्क्रॉल'], ['gu', 'સ્ક્રોલ']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    const c = await p.evaluate(() => document.querySelector('.nav-caption span:last-child').textContent.replace(/\s+/g, ' ').trim());
    assert.ok(c.indexOf(word) >= 0, lang + ': the caption says scroll (' + c + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a wheel over the feature strip moves the strip, and the caption says scroll in all three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
