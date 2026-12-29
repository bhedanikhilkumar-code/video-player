// Round 9011: "Mark watched up to here" hides the row it sits on - and the ones above it - when Only
// unwatched is on. The focused button vanished with the row and focus fell to the page body, so the next
// Tab started at the top of the page and the person had lost the list, not just the button. Focus now goes
// to the row that holds that position afterwards, or the last row, or the list's empty line. Undo brings
// the rows back and puts focus on the restored row.
const assert = require("node:assert/strict");
require("./round538-harness.cjs")(async ({ p, boot }) => {
  const row = (id, t, ts) => ({ id, title: t, dur: 900, ts, done: false });
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem("vp-tour.v1", "1");
    localStorage.setItem("vp-prefs.v1", JSON.stringify({ lang: "en", histUnwatched: true }));
    localStorage.setItem("vp-library.v1", JSON.stringify(rows));
  }, { queue: [], later: [], favs: [], hist: [row("dQw4w9WgXcQ", "alpha one", 3), row("dQw4w9WgXc2", "bravo two", 2), row("dQw4w9WgXc3", "charlie three", 1)] });
  await boot();

  const where = () => p.evaluate(() => {
    const a = document.activeElement;
    const r = a && a.closest ? a.closest(".lib-item") : null;
    return { tag: a ? a.tagName : "", vid: r ? r.getAttribute("data-vid") : "", label: (a && a.textContent || "").trim().slice(0, 10), inHist: !!(a && a.closest && a.closest("#histList")) };
  });

  // The chip on the second row marks both it and the row above watched, so both leave this filtered list.
  const clicked = await p.evaluate(() => {
    const rows = [...document.querySelectorAll("#histList .lib-item")];
    const btn = [...rows[1].querySelectorAll("button")].find((b) => /✔/.test(b.textContent));
    if (!btn) return false;
    btn.focus(); btn.click(); return true;
  });
  assert.equal(clicked, true, "the watched chip is on the row");
  await p.waitForTimeout(700);
  let w = await where();
  assert.equal(w.inHist, true, "after the rows vanish focus is still in the list (" + JSON.stringify(w) + ")");
  assert.equal(w.vid, "dQw4w9WgXc3", "on the row that now holds that position (" + JSON.stringify(w) + ")");

  await p.keyboard.press("Tab");
  const tabbed = await where();
  assert.equal(tabbed.inHist, true, "and Tab keeps walking inside the list (" + JSON.stringify(tabbed) + ")");

  // Undo brings the rows back and puts focus on the restored row.
  const undone = await p.evaluate(() => { const b = document.querySelector(".vp-undo"); if (!b) return false; b.focus(); b.click(); return true; });
  assert.equal(undone, true, "the chip offered an Undo");
  await p.waitForTimeout(700);
  w = await where();
  assert.equal(w.inHist, true, "after Undo focus is in the list (" + JSON.stringify(w) + ")");
  assert.equal(w.vid, "dQw4w9WgXc2", "on the row that came back (" + JSON.stringify(w) + ")");
  console.log("PASS mark-watched keeps the keyboard on the row that takes its place, and Undo puts it back on the restored row");
}).catch((e) => { console.error(e); process.exitCode = 1; });
