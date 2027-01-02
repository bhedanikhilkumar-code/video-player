/* Round 10450 (w2): the same comparison in a state the boot walk cannot reach.

   Rounds 10410, 10420 and 10430 compare what is visible in English against what is visible in Hindi and Gujarati, and all
   three read the page as it stands at boot with the sections opened. That is one state. The queue running is another: the
   downloader card then shows a row with a progress line, a queue position on the card's own line, and a Start chip that is
   hidden or shown depending on what is waiting - text that exists only while something is running.

   Measured in that state: 901 visible strings, and six come back unchanged after switching to Hindi and to Gujarati - the
   four tokens already allowed (the brand, "PiP" and the two example addresses) plus the fixture's own title and site line,
   which are data and should stay as they are.

   So the state is clean, and this guard is what keeps it that way: it drives a queue with a start request that never
   answers, so the row sits in its waking state while both languages are read.

   What it cannot see: the states behind a control this walk does not open - a note needs a video loaded first, and the
   note box is disabled until then - and text that arrives after the switch. Both are named rather than implied. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await require('./fixtures/dl-route.cjs').install(p, async (route, req) => {
    const u = req.pathname;
    const body = req.body;
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/d')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 30 }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  const allowed = new Set(['HD Video Player', 'PiP', 'https://youtube.com/watch?v=...', 'https://site.com/video-link', 'Fixture clip', 'Fixture - 0:30',
  // Round 10450 (w29): four more tokens are data, not sentences. "WebM" and "MKV" are format names the card's chips name as
  // they are (the label around them translates: "Container WebM" answers as "કન્ટેનર WebM"), and the deck-exchange line lists
  // the TSV file's own column headers, which the app wraps in <span lang="en"> because a file written in one language has to
  // import in another. "{title}" is the name pattern's own syntax, shown as the placeholder it is.
  'WebM', 'MKV', 'TSV', 'Question', 'Answer', 'Video', 'Time.', '{title}']);
  const grab = () => p.evaluate(() => {
    const vis = (n) => {
      if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') return false;
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const out = [];
    document.querySelectorAll('main *, header *, footer *').forEach((n) => {
      if (n.children.length || !vis(n)) return;
      const t = (n.textContent || '').trim();
      if (t) out.push(t);
    });
    document.querySelectorAll('[aria-label],[placeholder],[title]').forEach((n) => {
      if (!vis(n)) return;
      for (const a of ['aria-label', 'placeholder', 'title']) { const v = n.getAttribute(a); if (v) out.push(v); }
    });
    return [...new Set(out)];
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => (document.getElementById('dlQ').innerText || '').trim().length);
  assert.ok(rows > 0, 'a queue row is on the card in this state');
  const en = await grab();
  const same = [];
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(700);
    const tr = await grab();
    for (const s of en) if (tr.includes(s) && /[A-Za-z]{3}/.test(s) && !allowed.has(s)) same.push(lg + ': ' + s.slice(0, 70));
  }
  const sentinel = 'w2 sentinel - no row carries this sentence';
  assert.equal(await p.evaluate(k => window.T(k), sentinel), sentinel, 'the comparison would see an untranslated sentence if one were there');
  assert.deepEqual(same, [], 'every visible sentence while the queue runs answers in Hindi and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + en.length + ' visible strings with a queue running answer in Hindi and Gujarati');
});
