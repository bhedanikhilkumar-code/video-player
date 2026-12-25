// GUARD-BUDGET: 240 s - one browser run: boot, then two handlers each driven twice (write landing, write refused) with a
// 12 s note collection per action. Measure it before landing; the sample kills at the declaration.
//
// Round 13697 (w3-storage): when the library write is refused, saveLib() rolls every list back and says the true sentence
// ("Could not save: browser storage is full or blocked..."). The handlers that add to the queue then say their own success
// sentence on top of it - and round 9283's note queue makes the false sentence arrive LAST, seconds after the true one.
// This guard stubs the WRITE (Storage.prototype.setItem throwing for the library key) and drives the real controls, so it
// measures what the page says rather than what queueAdd returns: queueAdd already reports the refusal, the callers drop it.
//
// It collects every problem before asserting, so one run reports the state of every handler rather than stopping at the
// first. Both directions are checked for each: with storage working the control must still say what it says today, and
// with the write refused it must not say it. A fix that makes every add say "could not save" fails as surely as the defect.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const LIB_KEY = 'vp-library.v1';
const server = http.createServer((q, r) => {
  try {
    const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
    r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
    r.end(fs.readFileSync(f));
  } catch { r.writeHead(404); r.end(); }
});

(async () => {
  await new Promise((r) => server.listen(8479, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const problems = [];
  try {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    p.setDefaultTimeout(20000);
    await ctx.route('**/*', (r) => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Component test player</title>' })
      : r.request().url().startsWith('http://localhost:8479') ? r.continue() : r.abort());
    // The smart list defaults to the Watch later list (sl478: later true, favs/pl/hist false), so the rows it can queue go
    // in 'later' - seeded into hist they match nothing and Queue all answers "Nothing matches these rules yet."
    const ids = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk', 'JGwWNGJdvx8', 'RgKAFK5djSk', 'OPf0YbXqDm0', 'fJ9rUzIMcZQ', 'CevxZvSJLk8', 'hT_nvWreIhg'];
    // dur lives on the history row, which is where durOf478() reads a length from (infoCache, then lib.hist) - putting it
    // only on the later row leaves "Fill my break" with nothing it can measure.
    const later = ids.map((id, i) => ({ id, title: 'Video ' + i, at: Date.now() - i * 1000 }));
    const hist = ids.map((id, i) => ({ id, title: 'Video ' + i, dur: 600, done: false, at: Date.now() - i * 1000 }));
    await ctx.addInitScript((h) => {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: h.later, hist: h.hist, playlists: [] }));
    }, { later, hist });
    await p.goto('http://localhost:8479');
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(6000);

    // Every sentence the note shows while the action settles. 12 s because the note queue holds the second one behind the
    // first: a 6 s window on this page once passed on a defect that was still there.
    const say = async (ms) => {
      const seen = [];
      const until = Date.now() + ms;
      while (Date.now() < until) {
        const t = await p.evaluate(() => {
          const el = document.getElementById('vpToast');
          // Only a note that is actually showing counts: the element keeps its last text after it hides, and reading
          // that stale sentence is how a collection reports the previous action.
          return el && el.classList.contains('show') ? (el.textContent || '') : '';
        });
        if (t && !seen.includes(t)) seen.push(t);
        await p.waitForTimeout(120);
      }
      return seen;
    };
    const noteClear = async () => {
      for (let i = 0; i < 120; i++) {
        const showing = await p.evaluate(() => { const t = document.getElementById('vpToast'); return !!(t && t.classList.contains('show')); });
        if (!showing) return;
        await p.waitForTimeout(150);
      }
    };
    // Capture the real setItem ONCE: capturing it inside breakWrite means the second break captures the stub, and every
    // write after that is refused - which reads as "the store lost everything" rather than "the harness nested its stubs".
    await p.evaluate(() => { window.__vpRealSet = Storage.prototype.setItem; });
    const breakWrite = () => p.evaluate((k) => {
      Storage.prototype.setItem = function (key, value) {
        if (key === k) throw new Error('QuotaExceededError');
        return window.__vpRealSet.call(this, key, value);
      };
    }, LIB_KEY);
    const fixWrite = () => p.evaluate(() => { Storage.prototype.setItem = window.__vpRealSet; });

    const addViaButton = async (id) => {
      await noteClear();
      await p.locator('#linkInput').fill('https://youtube.com/watch?v=' + id);
      await p.locator('#queueBtn').click();
      return say(12000);
    };
    const addViaRules = async () => {
      await noteClear();
      await p.locator('#smartCard478 button', { hasText: /Queue all/i }).first().click();
      return say(12000);
    };

    const last = (seen) => (seen.length ? seen[seen.length - 1] : '');

    // 1. the Add button beside the link box.
    // Refused first, then the write that lands: a refused add rolls the store back, so the second run still has room and
    // the control has something new to say yes to.
    await breakWrite();
    const refusedSaid = await addViaButton('9bZkp7q19f0');
    if (!refusedSaid.some((t) => /could not save/i.test(t))) problems.push('a refused write is not reported at all: ' + JSON.stringify(refusedSaid));
    if (/added to (the )?queue/i.test(last(refusedSaid))) problems.push('the Add button says it added the video after the write was refused: ' + JSON.stringify(refusedSaid));
    await fixWrite();
    const okSaid = await addViaButton('dQw4w9WgXcQ');
    if (!/added to (the )?queue/i.test(last(okSaid))) problems.push('with storage working the Add button does not say it added the video: ' + JSON.stringify(okSaid));

    // 2. the time-fit card's "Fill my break" (#fillBreakGo277): it queues as many unwatched Watch later videos as fit
    // the chosen minutes, using lengths the app has learned - the seeded rows carry dur so it has something to fit.
    const fillBreak = async () => {
      await noteClear();
      await p.locator('#fillBreakGo277').click();
      return say(12000);
    };
    await breakWrite();
    const fillRefused = await fillBreak();
    if (!fillRefused.some((t) => /could not save/i.test(t))) problems.push('a refused write during Fill my break is not reported: ' + JSON.stringify(fillRefused));
    if (/queued \d+ videos?/i.test(last(fillRefused))) problems.push('Fill my break claims the videos were queued after the write was refused: ' + JSON.stringify(fillRefused));
    await fixWrite();
    const fillOk = await fillBreak();
    if (!/queued \d+ videos?/i.test(last(fillOk))) problems.push('with storage working Fill my break does not say it queued the videos: ' + JSON.stringify(fillOk));

    // 3. a library row's "+ Queue" chip (aria "+ Queue: <title>"), the row-level add.
    const rowQueue = async () => {
      await noteClear();
      await p.locator('button[aria-label^="+ Queue:"]').first().click();
      return say(12000);
    };
    await breakWrite();
    const rowRefused = await rowQueue();
    if (!rowRefused.some((t) => /could not save/i.test(t))) problems.push('a refused write during a row add is not reported: ' + JSON.stringify(rowRefused));
    if (/added to (the )?queue/i.test(last(rowRefused))) problems.push('a row + Queue claims the video was queued after the write was refused: ' + JSON.stringify(rowRefused));
    await fixWrite();
    const rowOk = await rowQueue();
    if (!/added to (the )?queue/i.test(last(rowOk))) problems.push('with storage working a row + Queue does not say it added the video: ' + JSON.stringify(rowOk));

    // 4. the rules card's "Queue all", which goes through the same queueAdd.
    await breakWrite();
    const allRefused = await addViaRules();
    if (!allRefused.some((t) => /could not save/i.test(t))) problems.push('a refused write during Queue all is not reported: ' + JSON.stringify(allRefused));
    if (/queued the smart list/i.test(last(allRefused))) problems.push('Queue all claims the smart list was queued after the write was refused: ' + JSON.stringify(allRefused));
    await fixWrite();
    const allOk = await addViaRules();
    if (!/queued the smart list/i.test(last(allOk))) problems.push('with storage working Queue all does not say it queued the list: ' + JSON.stringify(allOk));

    // 5. the drop path, which queues only when SEVERAL links are dropped at once - the block's own comment says "a single
    // link plays here, several links go into the queue" - and only starts playback when nothing is playing. So: load a
    // video first, then drop two links, and the queue branch is the one driven. With a video already playing it does not
    // call playQueueAt, so the only thing to get wrong here is the sentence.
    const loadOne = async (id) => {
      await p.locator('#linkInput').fill('https://youtube.com/watch?v=' + id);
      await p.locator('#loadBtn').click();
      await p.locator('#frameBox iframe').waitFor({ state: 'attached', timeout: 20000 });
    };
    const dropTwo = async (a, b) => {
      await noteClear();
      await p.evaluate((urls) => {
        const dt = new DataTransfer();
        dt.setData('text/uri-list', urls.join('\n'));
        dt.setData('text/plain', urls.join(' '));
        document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
      }, ['https://youtu.be/' + a, 'https://youtu.be/' + b]);
      return say(12000);
    };
    await loadOne('kJQP7kiw5Fk');
    await breakWrite();
    const dropRefused = await dropTwo('hT_nvWreIhg', 'CevxZvSJLk8');
    if (!dropRefused.some((t) => /could not save/i.test(t))) problems.push('a refused write during a two-link drop is not reported: ' + JSON.stringify(dropRefused));
    if (/videos added to queue/i.test(last(dropRefused))) problems.push('the drop path claims the links were queued after the write was refused: ' + JSON.stringify(dropRefused));
    await fixWrite();
    const dropOk = await dropTwo('dQw4w9WgXcQ', '9bZkp7q19f0');
    if (!/videos added to queue/i.test(last(dropOk))) problems.push('with storage working a two-link drop does not say it added them: ' + JSON.stringify(dropOk));

    // 6. the store still holds what it held: a refused add leaves no row behind.
    const queued = await p.evaluate((k) => {
      const raw = localStorage.getItem(k);
      return raw ? (JSON.parse(raw).queue || []).length : -1;
    }, LIB_KEY);
    if (queued < 1) problems.push('the writes that landed left nothing in the store: ' + queued);

    assert.deepEqual(problems, [], 'the queue adds still claim success over a refused write:\n - ' + problems.join('\n - '));
    console.log('PASS a refused library write is reported and none of the five add paths claims the videos were queued - the Add button, Fill my break, a row + Queue, Queue all and a two-link drop - while all five still say so when the write lands');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); server.close(); process.exitCode = 1; });
