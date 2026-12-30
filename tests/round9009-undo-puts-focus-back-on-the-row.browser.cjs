// Round 9009: Undo restored the removed row but left focus on the page body - the toast that held the
// button was gone, so the person who undid a removal was looking at a list that had changed under them,
// with nothing to say where they were. Focus now goes to the row that came back, in the queue, Watch later
// and favourites, and stays there when the toast times out.
const assert = require("node:assert/strict");
require("./round538-harness.cjs")(async ({ p, boot }) => {
  const row = (id, t) => ({ id, title: t, dur: 900, ts: 1 });
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem("vp-tour.v1", "1");
    localStorage.setItem("vp-prefs.v1", JSON.stringify({ lang: "en" }));
    localStorage.setItem("vp-library.v1", JSON.stringify(rows));
  }, { favs: [row("dQw4w9WgXcQ", "alpha one"), row("dQw4w9WgXc2", "bravo two")], later: [], hist: [], queue: [] });
  await boot();

  const focus = () => p.evaluate(() => {
    const a = document.activeElement;
    const inList = !!(a && a.closest && a.closest("#favList"));
    const row = a && a.closest ? a.closest(".lib-item") : null;
    return { tag: a ? a.tagName : "", inList, title: row ? row.textContent.replace(/\s+/g, " ").trim().slice(0, 12) : "" };
  });

  // Remove the first favourite from the keyboard, then undo it from the keyboard.
  await p.evaluate(() => {
    const rows = [...document.querySelectorAll("#favList .lib-item")];
    const btn = [...rows[0].querySelectorAll("button")].find((b) => /Remove/.test(b.textContent));
    btn.focus(); btn.click();
  });
  await p.waitForTimeout(600);
  const undo = await p.evaluate(() => {
    const b = document.querySelector(".vp-undo");
    if (!b) return false;
    b.focus(); b.click(); return true;
  });
  assert.equal(undo, true, "the removal offered an Undo");
  await p.waitForTimeout(700);
  let f = await focus();
  assert.equal(f.inList, true, "after Undo focus is back inside the list (" + JSON.stringify(f) + ")");
  assert.match(f.title, /alpha/, "on the row that came back (" + JSON.stringify(f) + ")");

  // The toast timing out must not move it again.
  await p.waitForTimeout(6000);
  f = await focus();
  assert.equal(f.inList, true, "and the toast timing out leaves focus where it was (" + JSON.stringify(f) + ")");
  console.log("PASS Undo puts focus back on the row that came back, and the toast timing out does not move it");
}).catch((e) => { console.error(e); process.exitCode = 1; });
