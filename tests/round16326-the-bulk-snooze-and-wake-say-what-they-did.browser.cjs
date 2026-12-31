// Round 16326 (w3-storage): the Watch later bulk chips say what they did, and a refused write is named, not claimed.
//
// Measured on bb758f365 before the guard existed: four Watch later rows with one already snoozed, "Snooze all" snoozed
// the three due rows and said "Snoozed 3 videos for a day - press Alt+Z to undo." while the snoozed row kept its own
// deadline; "Wake all" then said "Snoozed videos woken: 4"; one Alt+Z said "Snoozes restored" and put back exactly the
// state the snooze-all found. With vp-library.v1 refusing every write, the note was the storage warning and no row
// gained a deadline. No test in the suite named "Snooze all" or "Snoozes undone" before this one.
//
// Shown able to fail, by name: change the snooze-all sentence's "for a day" in app-1 and the note assertion fails;
// make the bulk snooze touch a row that is already snoozed and the "kept its own deadline" assertion fails.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const DAY = 86400000;

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const ids = (n, p) => Array.from({ length: n }, (_, i) => (p + String(i + 1).padStart(3, '0')).padEnd(11, 'x'));
const L = ids(4, 'late');
const ms = Date.now();
const SNOOZED_UNTIL = ms + DAY;
const lib = {
  hist: [], favs: [], queue: [],
  later: [
    { id: L[0], title: 'later-due-one', ts: ms - 9000 },
    { id: L[1], title: 'later-due-two', ts: ms - 8000 },
    { id: L[2], title: 'later-already-snoozed', ts: ms - 7000, snoozeUntil: SNOOZED_UNTIL },
    { id: L[3], title: 'later-due-four', ts: ms - 6000 },
  ],
};

const snapshot = (p) => p.evaluate(() => {
  const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const t = document.querySelector('[class*=toast-text]');
  return {
    later: (l.later || []).map((r) => ({ title: r.title, snoozeUntil: r.snoozeUntil || null })),
    note: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null,
    snoozeAllShown: (() => { const b = document.getElementById('laterSnoozeAllBtn'); return b ? !b.hidden : null; })(),
    wakeShown: (() => { const b = document.getElementById('laterWakeBtn'); return b ? !b.hidden : null; })(),
  };
});

const clickChip = (p, id) => p.evaluate((i) => {
  const b = document.getElementById(i);
  if (!b) return 'missing';
  if (b.hidden || !(b.offsetParent || b.getClientRects().length)) return 'hidden';
  b.click();
  return 'clicked';
}, id);

async function open(br, origin, refuseWrites) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await ctx.addInitScript(({ lib, refuseWrites }) => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    if (refuseWrites) {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
    }
  }, { lib, refuseWrites });
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find((x) => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(1100);
  return { ctx, p };
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const { ctx, p } = await open(br, origin, false);
    const start = await snapshot(p);
    assert.equal(start.later.length, 4, 'four Watch later rows are seeded');
    assert.equal(start.later.filter((r) => r.snoozeUntil).length, 1, 'one of them is already snoozed');
    assert.equal(start.snoozeAllShown, true, 'Snooze all is offered while rows are due');

    assert.equal(await clickChip(p, 'laterSnoozeAllBtn'), 'clicked', 'Snooze all is clickable');
    await p.waitForTimeout(1300);
    const afterSnooze = await snapshot(p);
    assert.match(String(afterSnooze.note), /^Snoozed 3 videos for a day/, 'the note counts the three due rows and says for how long: ' + JSON.stringify(afterSnooze.note));
    assert.equal(afterSnooze.later.filter((r) => r.snoozeUntil).length, 4, 'every row carries a deadline now');
    const kept = afterSnooze.later.find((r) => r.title === 'later-already-snoozed');
    assert.ok(kept && Math.abs(kept.snoozeUntil - SNOOZED_UNTIL) < 2000, 'the row that was already snoozed keeps its own deadline: ' + JSON.stringify(kept));

    assert.equal(await clickChip(p, 'laterWakeBtn'), 'clicked', 'Wake all is clickable once rows are snoozed');
    await p.waitForTimeout(1300);
    const afterWake = await snapshot(p);
    assert.match(String(afterWake.note), /^Snoozed videos woken: 4/, 'Wake all counts the four deadlines it cleared: ' + JSON.stringify(afterWake.note));
    assert.equal(afterWake.later.filter((r) => r.snoozeUntil).length, 0, 'no row keeps a deadline after Wake all');

    await p.keyboard.press('Alt+KeyZ');
    await p.waitForTimeout(1400);
    const afterUndo = await snapshot(p);
    assert.match(String(afterUndo.note), /^Snoozes restored/, 'the undo says what it did: ' + JSON.stringify(afterUndo.note));
    assert.equal(afterUndo.later.filter((r) => r.snoozeUntil).length, 4, 'the undo puts every deadline back');
    const keptAfterUndo = afterUndo.later.find((r) => r.title === 'later-already-snoozed');
    assert.ok(keptAfterUndo && Math.abs(keptAfterUndo.snoozeUntil - SNOOZED_UNTIL) < 2000, 'and the row that was snoozed before the bulk action still has its own deadline');
    await ctx.close();

    const refused = await open(br, origin, true);
    assert.equal(await clickChip(refused.p, 'laterSnoozeAllBtn'), 'clicked', 'Snooze all is clickable with a full device too');
    await refused.p.waitForTimeout(1300);
    const afterRefusal = await snapshot(refused.p);
    assert.match(String(afterRefusal.note), /^Could not save/, 'a refused write is named, not claimed: ' + JSON.stringify(afterRefusal.note));
    assert.equal(afterRefusal.later.filter((r) => r.snoozeUntil).length, 1, 'and only the row that was snoozed before still carries a deadline');
    await refused.ctx.close();

    console.log('PASS the bulk snooze and wake count what they did, undo puts the state back, and a refused write is named');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
