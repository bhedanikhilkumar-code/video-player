// Round 9064 (w7): a note that reports a failure has to take the line at once, ahead of a startup
// hint. Measured before the fix: with the Low-end offer showing, the app lock refused to save the PIN
// and the sentence "Could not update app lock. Device storage is unavailable." arrived eight seconds
// after the tap - the person had already walked away from the panel, and eight seconds late reads as a
// different event. A failure outranks a hint; the hint goes back to the queue and still gets its turn,
// and the failure is never shown twice. Round 3287 stays true: an offer fired on a timer still waits.
// Round 9064.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const expandHelp = async page => {
    // The page keeps re-laying out while its sections fill in (the document height moves by thousands of px), so
    // scrolling a toggle to a point and clicking there is a moving target. Expand it through the element itself,
    // which is what the tap ends up doing, and wait for the section to report itself open.
    const toggle = page.locator('#help .sec-toggle');
    if (await toggle.getAttribute('aria-expanded') === 'true') return;
    await toggle.evaluate(el => el.click());
    await page.waitForFunction(() => document.querySelector('#help .sec-toggle').getAttribute('aria-expanded') === 'true');
    await page.waitForTimeout(200);
};
const openLockSetup = async page => {
    // This used to click at coordinates taken before the help section expanded; expanding grows the document by
    // thousands of px (and it keeps growing as the sections fill in), so those coordinates landed on the sticky
    // nav instead of the button. Re-query the button every time and reach it through focus plus Enter, which
    // scrolls it into view without depending on a point that the floating feature band may be covering.
    const btn = page.locator('#lockSetBtn288');
    await btn.focus();
    assert.ok(await btn.isVisible(), 'the Set a PIN button is visible after expanding help');
    await btn.press('Enter');
    await page.locator('#lockIn1').waitFor({ state: 'visible' });
};
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8521, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext(); const page = await context.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8521') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-practice-loops.v1', JSON.stringify({ dQw4w9WgXcQ: [{name:'Warmup',a:5,b:10},{name:'Chorus',a:20,b:30}] })); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await page.goto('http://localhost:8521'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#linkInput').fill('dQw4w9WgXcQ');await page.locator('#loadBtn').click();await expandHelp(page);
    await openLockSetup(page);await page.locator('#lockIn1').fill('432198');await page.locator('#lockIn2').fill('432198');
    await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='vp-lock288.v1')throw new DOMException('full','QuotaExceededError');return original.call(this,k,v);};});
    await page.locator('#lockOkBtn288').click();
    // The sentence is on the line right away, while the offer was up.
    await page.waitForTimeout(900);
    const said = await page.evaluate(() => { const t = document.getElementById('vpToast'); const x = t && t.querySelector('.vp-toast-text3391'); return x ? x.textContent : ''; });
    assert.match(said, /Could not update app lock/, 'the refusal is on the line at once, not eight seconds later (' + said + ')');
    assert.equal(await page.locator('#lockPanel288').evaluate(e => e.hidden), false, 'the failed PIN save still keeps the setup open');

    // The hint comes back, and the failure does not come back with it.
    await page.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      const x = t && t.querySelector('.vp-toast-text3391');
      return !!(x && /Low-end mode/.test(x.textContent));
    }, null, { timeout: 15000 });
    const back = await page.evaluate(() => { const t = document.getElementById('vpToast'); const x = t && t.querySelector('.vp-toast-text3391'); return x ? x.textContent : ''; });
    assert.match(back, /Low-end mode/, 'the hint the failure cut still gets its turn (' + back + ')');
    await page.waitForTimeout(3000);
    const later = await page.evaluate(() => { const t = document.getElementById('vpToast'); const x = t && t.querySelector('.vp-toast-text3391'); return x ? x.textContent : ''; });
    assert.doesNotMatch(later, /Could not update app lock/, 'the failure is not shown a second time (' + later + ')');

    assert.deepEqual(errors, []);
    console.log('PASS a storage failure takes the line from a startup hint, and the hint still gets its turn');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
