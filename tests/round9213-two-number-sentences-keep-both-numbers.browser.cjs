// Run with: node tests/round9213-two-number-sentences-keep-both-numbers.browser.cjs
//
// Round 9211's scan found 136 translation keys carrying two or more placeholders and could only say which ones reorder -
// it cannot judge grammar. What it can be turned into is a guard against the failure that actually breaks a sentence: a
// translated row that drops a placeholder or repeats one, which renders a number in the wrong slot or the same number
// twice. This drives a bounded set of those keys through the app's own T() in all three languages and checks the
// placeholders survive with their units.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8566;
// Bounded on purpose: the qualifier family and the count family, where a wrong order still reads as words.
const KEYS = [
  ['Speed {s}x for {c}.', ['s', 'c']],
  ['Speed {s}x remembered for {c}.', ['s', 'c']],
  ['Quality {q} for {c}.', ['q', 'c']],
  ['Quality {q} remembered for {c}.', ['q', 'c']],
  ['Volume {v}% remembered for {c}.', ['v', 'c']],
  ['{n} of {total} videos', ['n', 'total']],
  ['{a} of {n} matches', ['a', 'n']],
  ['{shown} of {total} match. Keep typing to narrow it.', ['shown', 'total']],
  ['{n} of {total} earned', ['n', 'total']],
  ['Show the other {n} in {group}', ['n', 'group']],
  ['{n} days since {date}', ['n', 'date']],
  ['Total: {size} across {n} files', ['size', 'n']]
];
const MARK = { s: 'SPEEDMARK', c: 'CHANNELMARK', q: 'QUALMARK', v: 'VOLMARK', n: 'COUNTMARK', total: 'TOTALMARK', a: 'PARTMARK', shown: 'SHOWNMARK', group: 'GROUPMARK', date: 'DATEMARK', size: 'SIZEMARK' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => typeof window.T), 'function', 'the app exposes its translator');

    const rendered = {};
    for (const lang of ['en', 'hi', 'gu']) {
      if (lang !== 'en') { await p.click('#langBtn'); await p.waitForTimeout(1100); }
      // Premise: the switch really happened. Without this the assertions below read the English template and pass
      // against it, which is how a guard against a broken translation can prove nothing at all.
      const now = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').lang; } catch (e) { return null; } });
      assert.equal(now, lang, 'the header control switched the app to ' + lang + ' (saw ' + now + ')');
      const got = await p.evaluate((keys) => keys.map((k) => window.T(k)), KEYS.map(([k]) => k));
      if (lang !== 'en') assert.ok(got.some((t, i) => t !== KEYS[i][0]), lang + ': at least one row is actually translated, so the check is not reading English');
      rendered[lang] = got;
    }
    for (const lang of ['hi', 'gu']) {
      KEYS.forEach(([key, slots], i) => {
        const text = rendered[lang][i];
        // Every slot the English row carries is still there, once, and with its unit where the English has one.
        for (const slot of slots) {
          const uses = text.split('{' + slot + '}').length - 1;
          assert.equal(uses, 1, lang + ': "' + key + '" carries {' + slot + '} exactly once (saw ' + uses + ' in "' + text + '")');
        }
        // No slot the English row does not carry.
        const extra = (text.match(/\{[a-z]+\}/g) || []).filter((t) => !slots.includes(t.slice(1, -1)));
        assert.deepEqual(extra, [], lang + ': "' + key + '" invents no placeholder (saw ' + extra.join(',') + ' in "' + text + '")');
        // The unit stays welded to its number: x for speed, % for volume.
        if (key.startsWith('Speed')) assert.ok(/\{s\}x/.test(text), lang + ': speed keeps "x" on its number ("' + text + '")');
        if (key.startsWith('Volume')) assert.ok(/\{v\}%/.test(text), lang + ': volume keeps "%" on its number ("' + text + '")');
        // And substituting markers gives back every marker exactly once, in that language's own order.
        let filled = text;
        for (const slot of slots) filled = filled.split('{' + slot + '}').join(MARK[slot]);
        for (const slot of slots) {
          const n = filled.split(MARK[slot]).length - 1;
          assert.equal(n, 1, lang + ': the rendered sentence shows ' + MARK[slot] + ' once ("' + filled + '")');
        }
      });
    }
    await context.close();
    console.log('PASS two-number sentences keep both numbers: ' + KEYS.length + ' keys x 2 languages, every placeholder present once with its unit, and no invented slot.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
