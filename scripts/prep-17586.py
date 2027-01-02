import io, re, sys
N = sys.argv[1]
p = 'scripts/smoke-deployed.cjs'
s = io.open(p).read()
if 'pack blocked' in s:
    print('already patched'); sys.exit(0)
anchor = "  // 4. nothing threw while all of that ran"
assert anchor in s, 'anchor missing'
case = '''  // 4. a blocked language pack leaves a whole English page and a line that retries
  try {
    // A fresh context: the pack is fetched once per browser cache, so a context that already has it would pass for free.
    const packCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
    });
    // A returning visitor whose stored language is Hindi, written before the app boots.
    await packCtx.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
      } catch (e) {}
    });
    let blocked = 0;
    await packCtx.route(/\\/lang-[a-z]{2}\\.[0-9a-f]+\\.js$/, (route) => { blocked++; route.abort(); });
    const packPage = await packCtx.newPage();
    await packPage.goto(BASE, { waitUntil: 'domcontentloaded', timeout: T.boot });
    try {
      await packPage.waitForFunction(() => document.querySelector('[id^="langPackFail"]') !== null, null, { timeout: T.step });
    } catch (e) {
      throw new Error('the page never said the language pack did not load - a visitor whose pack is blocked is left to work it out');
    }
    const pack = await packPage.evaluate(() => {
      const dev = /[\\u0900-\\u097F]/;
      const line = document.querySelector('[id^="langPackFail"]');
      const retry = document.querySelector('[id^="langPackRetry"]');
      let hindi = 0, mixed = 0;
      const samples = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('pre, code, script, style')) continue;
        if (line && (el === line || line.contains(el))) continue;
        // The chips that offer Hindi name the language in Hindi, whatever language the page is in.
        if (el.closest('#langBtn, #langOfferHi, .lang-offer-btns')) continue;
        const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' ').trim();
        if (!own) continue;
        const hasDev = dev.test(own), hasLat = /[A-Za-z]{2,}/.test(own);
        if (hasDev) hindi++;
        if (hasDev && hasLat) mixed++;
        if (hasDev && samples.length < 3) samples.push(own.slice(0, 40));
      }
      return { lang: document.documentElement.lang, line: !!line, retry: !!retry, hindi, mixed, samples };
    });
    if (!blocked) throw new Error('the page never asked for a language pack, so nothing was blocked - the deploy does not split languages any more');
    if (pack.lang !== 'en') throw new Error('the document says ' + pack.lang + ' when the pack did not load');
    if (!pack.line) throw new Error('the page never said the language pack did not load');
    if (!pack.retry) throw new Error('the line that says the pack did not load offers no retry');
    if (pack.hindi) throw new Error(pack.hindi + ' Hindi element(s) outside the language chip on an English page: ' + pack.samples.join(' | '));
    if (pack.mixed) throw new Error(pack.mixed + ' mixed element(s) on an English page: ' + pack.samples.join(' | '));
    pass('a blocked language pack leaves an English page', 'pack blocked ' + blocked + ', lang ' + pack.lang + ', line with a retry, 0 Hindi and 0 mixed elements');
    await packCtx.close();
  } catch (e) {
    fail('a blocked language pack leaves an English page', ((e && e.message) || e).split('\\n')[0]);
  }

'''
s = s.replace(anchor, case + "  // 5. nothing threw while all of that ran")
io.open(p, 'w').write(s)
print('patched', p, 'with the pack-blocked case for', N)
