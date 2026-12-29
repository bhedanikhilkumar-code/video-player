// Run: node tests/round9826-the-queue-count-at-one-in-every-language.browser.cjs
// Round 9826 (playlists lane, from worker 9's count sweep): the paste-links box says "Added {n} to the queue." and that
// sentence is reachable at one. English reads right at one because it carries no noun, so nobody would ever have seen
// it there - but Hindi printed "कतार में 1 जोड़े." with the plural verb where the app's singular is जोड़ा, and Gujarati
// printed "કતારમાં 1 ઉમેર્યા." where the singular is ઉમેર્યો. Measured with one pasted link, in all three languages.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const paste = async (links) => {
    await p.evaluate(async (text) => {
      const chip = document.getElementById('plPasteBtn');
      const panel = document.getElementById('plPastePanel');
      if (panel && panel.hidden) chip.click();
      document.getElementById('plPasteBox').value = text;
      document.getElementById('plPasteAdd').click();
      await new Promise((r) => setTimeout(r, 400));
    }, links.join('\n'));
    return p.evaluate(() => ({
      line: (document.getElementById('plPasteMsg') || {}).textContent || '',
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      lang: document.documentElement.lang
    }));
  };
  const toLang = async (want) => {
    for (let i = 0; i < 3; i++) {
      if (await p.evaluate(() => document.documentElement.lang) === want) return;
      await p.locator('#langBtn').click();
      await p.waitForFunction(() => langBtn.getAttribute('aria-busy') === 'false', null, { timeout: 30000 });
      await p.waitForTimeout(250);
    }
    assert.equal(await p.evaluate(() => document.documentElement.lang), want, 'the app is in ' + want);
  };

  // one link, English: the sentence carries no noun, so it reads right and this is the pin that keeps it so
  const en1 = await paste(['aaaaaaaaaa1']);
  assert.equal(en1.lang, 'en', 'starts in English');
  assert.match(en1.line, /^Added 1 to the queue\./, 'English at one: ' + JSON.stringify(en1.line));

  // one link, Hindi: singular verb जोड़ा, not the plural जोड़े
  await toLang('hi');
  const hi1 = await paste(['bbbbbbbbb01']);
  assert.equal(hi1.lang, 'hi', 'switched to Hindi');
  assert.match(hi1.line, /\u091C\u094B\u0921\u093C\u093E/, 'Hindi at one says the singular जोड़ा: ' + JSON.stringify(hi1.line));
  assert.ok(!/\u091C\u094B\u0921\u093C\u0947/.test(hi1.line), 'and not the plural जोड़े: ' + JSON.stringify(hi1.line));

  // one link, Gujarati: singular ઉમેર્યો, not the plural ઉમેર્યા
  await toLang('gu');
  const gu1 = await paste(['cccccccccc3']);
  assert.equal(gu1.lang, 'gu', 'switched to Gujarati');
  assert.match(gu1.line, /\u0A89\u0AAE\u0AC7\u0AB0\u0ACD\u0AAF\u0ACB/, 'Gujarati at one says the singular ઉમેર્યો: ' + JSON.stringify(gu1.line));
  assert.ok(!/\u0A89\u0AAE\u0AC7\u0AB0\u0ACD\u0AAF\u0ABE/.test(gu1.line), 'and not the plural ઉમેર્યા: ' + JSON.stringify(gu1.line));

  // two links still read as the plural in both languages, so the new branch did not take the count away
  const gu2 = await paste(['ddddddddd04', 'eeeeeeeee05']);
  assert.match(gu2.line, /2\b/, 'Gujarati at two still counts: ' + JSON.stringify(gu2.line));
  assert.match(gu2.line, /\u0A89\u0AAE\u0AC7\u0AB0\u0ACD\u0AAF\u0ABE/, 'and keeps the plural verb at two: ' + JSON.stringify(gu2.line));
  await toLang('hi');
  const hi2 = await paste(['fffffffff06', 'ggggggggg07']);
  assert.match(hi2.line, /2\b/, 'Hindi at two still counts: ' + JSON.stringify(hi2.line));
  assert.match(hi2.line, /\u091C\u094B\u0921\u093C\u0947/, 'and keeps the plural verb at two: ' + JSON.stringify(hi2.line));
  console.log('PASS the queue count at one in every language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
