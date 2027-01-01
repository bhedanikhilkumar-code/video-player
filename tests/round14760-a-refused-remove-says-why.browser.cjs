// Round 14760 (w2): a refused Remove says why, and a removal keeps the keyboard where it was.
//
// Measured on the base: the arm (round 14450) refuses a second press inside 900 ms with the pointer unmoved and returns
// without a word - the chip keeps its words, its aria-label and its class, the card says nothing, and the only line on
// screen is the previous removal's note, so a person reads the chip as broken. And every removal repaints the list: the
// queue's repaint has no focus restore, so a keyboard user's focus fell to the body after one press and their next Enter
// went nowhere.
//
// This guard presses Remove from the keyboard, twice inside the arm and once after it, and reads the card's status line,
// the undo note, the store and where the focus is; then empties a one-row list and asks that the focus stay in the list.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const STUB = (id) => `<!doctype html><html><body><script>
  setTimeout(function(){ parent.postMessage(JSON.stringify({event:"onReady"}),"*");
    parent.postMessage(JSON.stringify({event:"initialDelivery", info:{duration:600, videoData:{video_id:${JSON.stringify(id)}, title:"Video "+${JSON.stringify(id)}}}}),"*"); }, 200);
</script>stub</body></html>`;
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';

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

async function page(browser, origin, queue) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((queue) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed would rewrite the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: queue, favs: [], later: [],
      hist: [{ id: 'AAAAAAAAAAA', dur: 600, ts: 1 }, { id: 'BBBBBBBBBBB', dur: 600, ts: 2 }, { id: 'CCCCCCCCCCC', dur: 600, ts: 3 }],
    }));
  } catch (e) {} }, queue);
  const handler = (r) => {
    const m = /\/embed\/([A-Za-z0-9_-]{11})/.exec(r.request().url());
    if (m) return r.fulfill({ status: 200, contentType: 'text/html', body: STUB(m[1]) });
    return r.abort('failed');
  };
  await ctx.route('**youtube.com/**', handler);
  await ctx.route('**youtube-nocookie.com/**', handler);
  await ctx.route('**googlevideo.com/**', handler);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  return { ctx, p };
}

const line = (p) => p.evaluate(() => {
  const el = document.getElementById("libListMsg");
  return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "(no line)";
});
const notes = (p) => p.evaluate(() => {
  const out = [];
  document.querySelectorAll("[class*=toast],[id*=toast]").forEach((x) => {
    const t = (x.textContent || "").replace(/\s+/g, " ").trim();
    // no visibility filter: the note fades by class, and this asks what it says, not how bright it is
    if (t && t.length < 200 && !/^\/\*/.test(t)) out.push(t.slice(0, 160));
  });
  return Array.from(new Set(out));
});
const store = (p) => p.evaluate(() => (JSON.parse(localStorage.getItem("vp-library.v1") || "{}").queue || []).map((r) => r.id));
const focusRow = (p) => p.evaluate(() => {
  const list = document.getElementById("queueList");
  if (!list || !list.children.length) return "(no row)";
  const b = Array.from(list.children[0].querySelectorAll("button")).find((x) => /Remove/i.test(x.getAttribute("aria-label") || x.textContent || ""));
  if (!b) return "(no remove chip)";
  b.focus();
  return b.getAttribute("aria-label");
});
const where = (p) => p.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return "BODY";
  const list = document.getElementById("queueList");
  return {
    label: a.getAttribute("aria-label") || (a.textContent || "").trim().slice(0, 30) || a.tagName,
    inList: !!(list && list.contains(a)),
    isList: !!(list && a === list),
    tag: a.tagName,
  };
});

(async () => {
  const srv = await serve();
  const origin = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });

  // 1. one keyboard removal: the row leaves, the focus stays in the list, and the card says nothing extra
  let { ctx, p } = await page(browser, origin, [{ id: A, title: "A" }, { id: B, title: "B" }, { id: C, title: "C" }]);
  assert.equal(await focusRow(p), "Remove: A", "the first row's Remove is focusable");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  assert.deepEqual(await store(p), [B, C], "the focused chip removed its row: " + JSON.stringify(await store(p)));
  const f1 = await where(p);
  assert.notEqual(f1, "BODY", "the focus stays in the list after a removal, not on the body: " + JSON.stringify(f1));
  assert.equal(f1.label, "Remove: B", "and it lands on the row that took the removed row's place: " + JSON.stringify(f1));
  assert.equal(await line(p), "", "a removal that went through leaves no refusal line: " + JSON.stringify(await line(p)));

  // 2. a second press inside the arm: refused, and the card says why - the undo note survives.
  // The arm is set to now first: the assertions above are several round trips and the arm is a 900 ms clock, so this
  // case would otherwise measure how slow the harness was rather than what a second press does inside the arm.
  await p.evaluate(() => { window.__vpRemoveArm14416 = Date.now(); window.__vpRemoveMoved14416 = false; });
  await p.keyboard.press("Enter");
  await p.waitForTimeout(200);
  assert.deepEqual(await store(p), [B, C], "the press inside the arm removed nothing: " + JSON.stringify(await store(p)));
  const said = await line(p);
  assert.match(said, /press again/i, "the card says why the press did nothing: " + JSON.stringify(said));
  assert.ok(!/^Removed from queue$/.test(said), "and it is not the removal's own sentence: " + JSON.stringify(said));
  // the refusal is the card's own status line, not the toast: the toast keeps the removal and its Undo chip
  const note = (await notes(p)).join(" | ");
  assert.ok(said !== note, "the refusal is not written into the toast: " + JSON.stringify({ said, note }));

  // 3. past the arm the same press works, and the refusal line goes with it
  await p.waitForTimeout(1000);
  // the card repaints on its own clock; the chip is taken again the way a person would reach for it
  assert.match(String(await focusRow(p)), /Remove: B/, "the next row's Remove is there to press again");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(350);
  assert.deepEqual(await store(p), [C], "the press past the arm removes the row: " + JSON.stringify(await store(p)));
  assert.equal(await line(p), "", "and the refusal line is cleared by the press that worked: " + JSON.stringify(await line(p)));
  await ctx.close();

  // 4. a list emptied by the keyboard keeps the focus in the list
  ({ ctx, p } = await page(browser, origin, [{ id: A, title: "A" }]));
  assert.equal(await focusRow(p), "Remove: A", "the only row's Remove is focusable");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(350);
  assert.deepEqual(await store(p), [], "the only row is gone: " + JSON.stringify(await store(p)));
  const f4 = await where(p);
  assert.notEqual(f4, "BODY", "the focus stays in the list when it empties: " + JSON.stringify(f4));
  assert.ok(f4.isList || f4.inList, "and it is on the list or inside it: " + JSON.stringify(f4));
  await ctx.close();

  await browser.close();
  srv.close();
  console.log("round14760: a refused Remove says why and a removal keeps the keyboard in the list - " + JSON.stringify({ focusAfter: f1, said, note, emptied: f4 }));
})().catch((e) => { console.log(String(e && e.stack || e).slice(0, 900)); process.exit(1); });
