// Round 14380 (w6): a refused queue-mode write puts the chip and the panel's own summary back.
//
// Measured on 928825455 with the write refused for vp-queue-modes.v1 only (the quota-full shape - getItem still works):
// clicking Shuffle left the chip on ("Shuffle: on", aria-pressed true) and the queue's status line saying "Shuffle on.
// Repeat queue off. ..." while the store held nothing, so a reload showed the mode off. The "Could not save" note was
// raised too, so the page said both things at once. Round 13871 settled the shape for a settings chip: the write decides,
// the control goes back where it was, and the store says why.
//
// What this guard holds, after a refused click on each of the three chips:
//   the chip's own state is back where it was (aria-pressed and its words)
//   the queue's status line still describes the mode the store holds
//   the store still holds nothing for that key
//   a note says the save was refused
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const CHIPS = [
  { id: 'shuffleQueueBtn', key: 'shuffle', words: 'Shuffle' },
  { id: 'repeatQueueBtn', key: 'repeat', words: 'Repeat queue' },
  { id: 'autoNextBtn', key: 'auto', words: 'Auto-next' },
];

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      const c = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
      const q = [];
      for (let i = 0; i < 6; i++) { let id = 'q'; for (let k = 0; k < 10; k++) id += c[(i * 7 + k * 3) % 62]; q.push({ id: id, title: 'Video ' + i }); }
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { window.vpConfirm = async () => true; document.getElementById('queueBtn').click(); });
    await p.waitForTimeout(400);

    for (const chip of CHIPS) {
      const before = await p.evaluate((chip) => {
        const b = document.getElementById(chip.id);
        const m = document.getElementById('queueModeMsg');
        return { pressed: b.getAttribute('aria-pressed'), words: b.textContent.trim(), status: m ? m.textContent.trim() : '' };
      }, chip);

      const after = await p.evaluate(async (chip) => {
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) { if (k === 'vp-queue-modes.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
        const b = document.getElementById(chip.id);
        b.click();
        await new Promise((r) => setTimeout(r, 1200));
        const m = document.getElementById('queueModeMsg'), t = document.getElementById('vpToast');
        let store = null;
        try { store = localStorage.getItem('vp-queue-modes.v1'); } catch (e) { store = 'unreadable'; }
        const out = { pressed: b.getAttribute('aria-pressed'), words: b.textContent.trim(), status: m ? m.textContent.trim() : '',
                      store: store, toast: t ? t.textContent.trim() : '' };
        Storage.prototype.setItem = orig;
        return out;
      }, chip);

      assert.equal(after.pressed, before.pressed, chip.words + ': the chip goes back to its own state after a refused write: ' + JSON.stringify(after));
      assert.equal(after.words, before.words, chip.words + ': the chip says what it said before the refused write');
      assert.equal(after.status, before.status, chip.words + ': the queue status line still describes the stored mode: ' + JSON.stringify(after));
      assert.ok(!after.store || !new RegExp('"' + chip.key + '":true').test(after.store), chip.words + ': the store kept no such mode');
      assert.ok(/could not save|storage/i.test(after.toast), chip.words + ': the page says the save was refused, not just that the mode changed: ' + JSON.stringify(after.toast));
    }

    console.log('round14380 ok: a refused queue-mode write leaves the chip, the status line and the store agreeing, and says why');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('round14380 FAIL: ' + (e && e.message)); process.exit(1); });
