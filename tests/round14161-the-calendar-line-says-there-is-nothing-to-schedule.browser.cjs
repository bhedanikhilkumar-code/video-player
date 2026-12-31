// Round 14161 (w9-notes): the calendar plan line says there is nothing to schedule, in the words the Save button already uses.
//
// With the queue empty the card read "0 videos - Blocks out 1 hr 0 min - length not known, one hour is used" - a promise of an
// hour's block for a list the Save button then refuses with "Nothing in that list to schedule." The line and the refusal now
// say the same thing, and the guard drives both: the line on an empty queue, the line on an empty Watch later, and the
// button's own refusal on its own page (the app keeps a toast queue, so a pick's toast can be the previous one).
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const SENTENCE = 'Nothing in that list to schedule.';
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8491, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const problems = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:8491/?cb=r14161' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.waitForTimeout(1200);
    await page.click('#calBtn');
    await page.waitForTimeout(400);
    const line = (await page.locator('#calInfo').textContent() || '').trim();
    console.log('empty queue line: ' + JSON.stringify(line));
    if (line !== SENTENCE) problems.push('empty queue: the plan line reads ' + JSON.stringify(line) + ' instead of the sentence the Save button uses');
    if (/0 videos?\b/.test(line)) problems.push('empty queue: the plan line still counts "0 videos"');
    if (/Blocks out/.test(line)) problems.push('empty queue: the plan line still promises a block for a list with nothing in it');
    await page.selectOption('#calSrc', 'later');
    await page.waitForTimeout(400);
    const lineLater = (await page.locator('#calInfo').textContent() || '').trim();
    console.log('empty Watch later line: ' + JSON.stringify(lineLater));
    if (lineLater !== SENTENCE) problems.push('empty Watch later: the plan line reads ' + JSON.stringify(lineLater) + ' instead of the sentence the Save button uses');
    if (errors.length) problems.push('page errors ' + JSON.stringify(errors.slice(0, 3)));
    await context.close();

    // the button's own refusal, on its own page
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    await p2.goto('http://localhost:8491/?cb=r14161b' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325 === true);
    await p2.waitForTimeout(1200);
    await p2.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p2.click('#calBtn');
    await p2.waitForTimeout(400);
    await p2.click('#calGo');
    // The refusal, waited for rather than slept on: 700 ms was a guess about this box, and a read taken while the
    // toast is not showing is not this answer.
    await p2.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!t && t.classList.contains('show') && (t.textContent || '').trim().length > 0;
    }, null, { timeout: 15000 });
    const refusal = await p2.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    console.log('save refusal: ' + JSON.stringify(refusal));
    // Read as the app's own sentence, not pinned to its last character: an appended clause is not a changed refusal.
    if (refusal.indexOf(SENTENCE) !== 0) problems.push('the Save button refused with ' + JSON.stringify(refusal) + ', which is not the sentence the line now shows');
    await c2.close();

    // and a list that does hold something still gets the counted line - the repair is the zero case, not the sentence everywhere
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await c3.addInitScript(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'Seeded one', dur: 120 }], later: [] })); });
    const p3 = await c3.newPage();
    await p3.goto('http://localhost:8491/?cb=r14161c' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await p3.waitForFunction(() => window.__vpMainOk325 === true);
    await p3.waitForTimeout(1200);
    await p3.click('#calBtn');
    await p3.waitForTimeout(400);
    const lineOne = (await p3.locator('#calInfo').textContent() || '').trim();
    console.log('one video line: ' + JSON.stringify(lineOne));
    if (lineOne === SENTENCE) problems.push('one video: the line says there is nothing to schedule while the queue holds one');
    if (!/^1 video - Blocks out /.test(lineOne)) problems.push('one video: the counted line reads ' + JSON.stringify(lineOne) + ' instead of "1 video - Blocks out ..."');
    await c3.close();
  } finally { await browser.close(); await new Promise(r => server.close(r)); }
  if (problems.length) {
    console.error('Round 14161: FAIL - the calendar plan line on an empty list:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the calendar plan line says there is nothing to schedule, in the same words the Save button refuses with');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
