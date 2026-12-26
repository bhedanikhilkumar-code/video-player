// Round 9010: a sort chip, a filter chip or Mix order rebuilds every list. The row a person was on was
// replaced under them and focus fell to the page body, even though the same row was still on screen - just
// moved. Focus now follows the row by its id, wherever the new order put it, and only when the person was
// actually in a row: a reorder does not grab focus from someone who was somewhere else.
const assert = require("node:assert/strict");
require("./round538-harness.cjs")(async ({ p, boot }) => {
  const row = (id, t, ts) => ({ id, title: t, dur: 900, ts });
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem("vp-tour.v1", "1");
    localStorage.setItem("vp-prefs.v1", JSON.stringify({ lang: "en" }));
    localStorage.setItem("vp-library.v1", JSON.stringify(rows));
  }, { queue: [], later: [], hist: [], favs: [row("dQw4w9WgXcQ", "charlie one", 3), row("dQw4w9WgXc2", "alpha two", 2), row("dQw4w9WgXc3", "bravo three", 1)] });
  await boot();

  const where = () => p.evaluate(() => {
    const a = document.activeElement;
    const r = a && a.closest ? a.closest(".lib-item") : null;
    return { tag: a ? a.tagName : "", vid: r ? r.getAttribute("data-vid") : "", label: (a && a.textContent || "").trim().slice(0, 12), inList: !!(a && a.closest && a.closest("#favList")) };
  });

  // Focus the middle row's Remove, then reorder: the row moves, focus follows it.
  await p.evaluate(() => {
    const rows = [...document.querySelectorAll("#favList .lib-item")];
    const btn = [...rows[1].querySelectorAll("button")].find((b) => /Remove/.test(b.textContent));
    btn.focus();
  });
  const before = await where();
  assert.equal(before.inList, true, "focus starts in a row (" + JSON.stringify(before) + ")");
  await p.evaluate(() => document.getElementById("favSortAzBtn").click());
  await p.waitForTimeout(700);
  let after = await where();
  assert.equal(after.inList, true, "after the sort focus is still in the list (" + JSON.stringify(after) + ")");
  assert.equal(after.vid, before.vid, "and on the same row, wherever it moved to (" + JSON.stringify({ before, after }) + ")");
  assert.equal(after.label, before.label, "on the same control of that row (" + JSON.stringify({ before, after }) + ")");

  // Mix order shuffles the same way.
  await p.evaluate(() => document.getElementById("favMixBtn317").click());
  await p.waitForTimeout(700);
  after = await where();
  assert.equal(after.vid, before.vid, "Mix order keeps focus on the same row (" + JSON.stringify(after) + ")");

  // A reorder does not grab focus from somewhere else on the page.
  await p.evaluate(() => document.activeElement.blur());
  await p.evaluate(() => document.getElementById("favSortAzBtn").click());
  await p.waitForTimeout(700);
  const idle = await where();
  assert.equal(idle.inList, false, "and it does not pull focus into the list when the person was not there (" + JSON.stringify(idle) + ")");
  console.log("PASS a reorder keeps focus on the same row, and never grabs it from elsewhere");
}).catch((e) => { console.error(e); process.exitCode = 1; });
