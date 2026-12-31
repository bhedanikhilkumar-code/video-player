
/* Search everything box (round 22): press Ctrl+K or tap the Search chip to jump to
   any section or run a common action from one place. */
(function () {
  "use strict";
  var T = window.T || function (s) { return s; };
  var ov = null, input = null, list = null, items = [], shown = [], act = 0, prevFocus = null, oldOverflow = "";
  var offCache9118 = {};   // round 9118: one read of each row target's disabled state per open
  // Round 9118: a row whose control is off looked exactly like one that works - measured with a file open, 108 rows, and
  // the person only found out after picking one. The state is read once per row per open (the palette is rebuilt on every
  // open, and this is a snapshot like the row list itself), and the sentence is the control's own reason when it has one:
  // rounds 8429 and 8430 put those reasons on the control as a line with the "why" class, and this reads that line rather
  // than inventing a second wording for the same state.
  function offState9118(key) {
    if (!key) return null;
    if (offCache9118[key] !== undefined) return offCache9118[key];
    var sel = key.indexOf("feat:") === 0 ? key.slice(5) : (key.indexOf("act:") === 0 ? "#" + key.slice(4) : null);
    var res = null;
    if (sel) {
      // A plain "#id" goes through getElementById: it is a map lookup where querySelector parses a selector, and this runs
      // for every row on screen on the first keystroke that shows it.
      var el = null;
      try { el = /^#[A-Za-z0-9_-]+$/.test(sel) ? document.getElementById(sel.slice(1)) : document.querySelector(sel); } catch (e) {}
      if (el && ((el.disabled === true) || el.getAttribute("aria-disabled") === "true")) {
        var why = "";
        (el.getAttribute("aria-describedby") || "").split(/\s+/).forEach(function (id) {
          if (!id || !/^why-/.test(id)) return;
          var line = document.getElementById(id);
          if (line && line.classList.contains("why")) why = (line.textContent || "").replace(/\s+/g, " ").trim();
        });
        res = { why: why };
      }
    }
    offCache9118[key] = res || false;
    return res;
  }

  // Round 368 new 1: Recently used. An empty Search box used to open on the same long
  // A-Z list every time, so reaching the action you tap daily (theme, a section, a
  // player toggle) meant typing or scrolling again. Like every command palette, the box
  // now opens with your last five picks on top under their own group, remembered on this
  // device only. Typing any letter hides the group and filters as before. Checked first:
  // the finder had keyword aliases and translated labels, but nothing remembered picks.
  var RECKEY = "vp-pal-recent.v1";
  // Round 371 fix 1: round 368 stored the pick's TRANSLATED label, so every language
  // switch (this app cycles English-Hindi-Gujarati in the header) left a label that
  // matched nothing and the Recently used group silently lost the pick - seen live:
  // "स्लीप टाइमर सत्र सार" recorded in Hindi was gone after switching to Gujarati.
  // Picks now store the item's stable key (its anchor or button id, same in every
  // language); a stored label from before this fix still matches in its own language
  // once and is rewritten as a key on the next read.
  function readRecRaw() { try { var r = JSON.parse(localStorage.getItem(RECKEY) || "[]"); return Array.isArray(r) ? r.filter(function (x) { return typeof x === "string"; }).slice(0, 5) : []; } catch (e) { return []; } }
  // Round 8402: a row that stood down hands its stable key to the row that replaced it, so a pin or a
  // recent pick recorded against the old key still resolves to that name.
  function byKey8402(k) {
    return items.filter(function (it) { return it.key === k || (it.altKeys && it.altKeys.indexOf(k) >= 0); })[0];
  }
  function readRec() {
    var out = [], legacy = false, keys = [], dropped = false;
    readRecRaw().forEach(function (s) {
      var m = null;
      // Round 9224 (w2): the card rows added in 9215 carry "head:" keys, which this test did not know - so a pick
      // on a card heading fell through to the old label branch, matched nothing, and was dropped on the next read
      // and rewritten out of the store. Every card pick was thrown away as a stale label.
      // Round 9124: and the card rows added later carry "cardtitle:" keys, which this test still did not know - so
      // half the card picks were thrown away the same way, and the finder's own test could not see it because it
      // only ever picked a "head:" row. Every key shape a row can store belongs in this list.
      if (/^(sec|act|feat|head|cardtitle):/.test(s)) {
        m = byKey8402(s);
        // Round 8408: the same stored reference that only ever takes away, one group over. Five picks are
        // remembered, so a key that resolves to no row at all still held a slot and showed nothing - the
        // person got three recents instead of five and nothing said why. Such a key is dropped on read.
        // The test is the catalogue, never the current list: a pick on a row that is merely hidden right
        // now (Simple mode) is kept and comes back when the mode changes.
        if (!m) {
          if (catalogue8404[s] === 1) keys.push(s);
          else dropped = true;
          return;
        }
      } else { m = items.filter(function (it) { return it.label === s; })[0]; legacy = true; }
      if (!m) return;
      // Round 9082: inherited keys share one slot, not just one rendered row.
      if (out.indexOf(m) >= 0) { dropped = true; return; }
      if (m.key && m.key !== s) legacy = true;
      out.push(m); keys.push(m.key || s);
    });
    if (legacy || dropped) { try { localStorage.setItem(RECKEY, JSON.stringify(keys.slice(0, 5))); } catch (e) {} }
    return out;
  }
  function writeRec(it) {
    try {
      var k = it.key || it.label;
      var r = readRecRaw().map(function (s) {
        var mm = /^(sec|act|feat|head|cardtitle):/.test(s) ? byKey8402(s) : items.filter(function (it) { return it.label === s; })[0];
        return mm && mm.key ? mm.key : s;
      }).filter(function (x, i, a) { return x !== k && a.indexOf(x) === i; });
      r.unshift(k);
      localStorage.setItem(RECKEY, JSON.stringify(r.slice(0, 5)));
    } catch (e) {}
  }
  // Round 371 new 1: Pinned actions in Search. Recently used (round 368) guesses what
  // you want from habit, but the one toggle you reach for every single day (theme, a
  // practice tool, a section) still moved around as other picks pushed it down. Every
  // row now carries a small pin: tap it (or press Shift+Enter on the highlighted row)
  // and the action stays on top of the empty Search box under its own Pinned group, in
  // the order you pinned it, until you unpin it. Up to 8, remembered on this device
  // only (vp-pal-pins.v1) by the same language-proof stable keys as fix 1 above.
  // Checked first: pinning exists for playlists, queue rows and list rows, but nothing
  // let you choose what sits on top of Search - Recently used only mirrors habit.
  var PINKEY = "vp-pal-pins.v1";
  function readPins() { try { var p = JSON.parse(localStorage.getItem(PINKEY) || "[]"); return Array.isArray(p) ? p.filter(function (x) { return typeof x === "string"; }).slice(0, 8) : []; } catch (e) { return []; } }
  function isPinnedKey(k) { return !!k && readPins().indexOf(k) >= 0; }
  // Round 8402: one name can be one row carrying two keys (the row that acts, plus the key of the row it
  // replaced). Pinned means any of them, and unpinning clears every one of them so a name cannot be left
  // half pinned.
  function rowKeys8402(it) { return it ? [it.key].concat(it.altKeys || []).filter(Boolean) : []; }
  function rowPinned8402(it) {
    var p = readPins();
    return rowKeys8402(it).some(function (k) { return p.indexOf(k) >= 0; });
  }
  function togglePin(it) {
    // Round 8413: a row with no stable key - one of your own videos - cannot be pinned, and it carries no
    // pin glyph, but Shift+Enter is the documented pin shortcut and pressing it there did nothing at all: no
    // toast, no word in the live region, nothing. The refusal says so, in the same words in both places.
    if (!it || !it.key) {
      var noPin8413 = T("This row cannot be pinned.");
      // Round 9085: a pin refusal must not wait behind an unrelated note.
      if (window.toastFail9064) window.toastFail9064(noPin8413);
      var liveNoPin = document.getElementById("vpPalLive");
      if (liveNoPin) liveNoPin.textContent = noPin8413 + " " + (it && it.label ? it.label : "");
      return;
    }
    var keys8402 = rowKeys8402(it);
    var p = distinctPins9083(readPins());
    var pinned8402 = keys8402.filter(function (k) { return p.indexOf(k) >= 0; });
    var i = pinned8402.length ? p.indexOf(pinned8402[0]) : -1;
    if (pinned8402.length) { p = p.filter(function (k) { return keys8402.indexOf(k) < 0; }); }
    else {
      // Round 8410: the ninth pin was refused with "Up to 8 pinned actions." and nothing else - the toast
      // stated a limit without saying this pin had not happened or what to do about it, and the live region
      // was never written, so it still said "Pinned - <the last row that worked>" while the highlight was on
      // a different row. A refusal that does not say why is the same family as a pick that says nothing.
      if (p.length >= 8) {
        var full8410 = T("Pin not added - 8 is the most. Unpin one to make room.");
        if (window.toast) window.toastFail9064(full8410);
        var liveFull = document.getElementById("vpPalLive");
        if (liveFull) liveFull.textContent = full8410 + " " + it.label;
        return;
      }
      p.push(it.key);
    }
    // Round 9078: report a refused pin write before repainting or announcing success.
    try { localStorage.setItem(PINKEY, JSON.stringify(p)); }
    catch (e) {
      var failed9078 = T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.");
      if (window.toastFail9064) window.toastFail9064(failed9078);
      var liveFailed9078 = document.getElementById("vpPalLive");
      if (liveFailed9078) liveFailed9078.textContent = failed9078 + " - " + it.label;
      return;
    }
    render();
    // Round 8409: pinning lifts the row into the Pinned group at the top, and the highlight stayed on the
    // same index - so it landed on whichever row slid under it. A keyboard user pinning with Shift+Enter
    // then pinned a different command on the next press, and could not unpin the row they had just pinned
    // without hunting for it. The highlight now follows the row the person acted on, wherever the
    // re-render put it, and the live region and the highlight agree about which row that is.
    var follow8409 = rowKeys8402(it), fi8409 = -1;
    for (var j8409 = 0; j8409 < shown.length; j8409++) {
      if (shown[j8409].key && follow8409.indexOf(shown[j8409].key) >= 0) { fi8409 = j8409; break; }
    }
    if (fi8409 >= 0 && fi8409 !== act) { act = fi8409; paint(); }
    // The pin is a pointer affordance on the row and the row's own name carries the
    // state, but a keyboard user's focus stays in the filter box, so nothing told them
    // the pin changed. This status region says which row and which way.
    var live = document.getElementById("vpPalLive");
    if (live) live.textContent = (i >= 0 ? T("Pin removed") : T("Pinned")) + " - " + it.label;
  }

  // Round 17037 (w6): four chips were unfindable by the words on them.
  var moreFinderW6 = 1;
  // Round 17045 (w6): five more chips were unfindable by the words on them.
  var fiveFinderW6 = 1;
  // Round 17081 (w6): the last five chips were unfindable by the words on them.
  var lastFiveW6 = 1;
  // Round 17093 (w6): the own-key select was unfindable by the actions it offers.
  var keySelectW6 = 1;
  // Round 17103 (w6): a query with punctuation found nothing.
  var colonQ = 1;
  // Round 17106 (w6): the alarm select could not be found by the option it offers.
  var alarmSrcW6 = 1;
  // Round 17123 (w6): a query with punctuation was compared against row text that still carried it.
  var foldW6 = 1;
  function buildItems() {
    var out = [];
    hidden8405 = [];
    document.querySelectorAll(".feat-nav a.feat").forEach(function (a) {
      var label = (a.textContent || "").replace(/\s+/g, " ").trim();
      // Round 9179 (w2): the English name is part of the words that find a section, so a reader on a
      // Hindi phone who types "download" reaches the Downloader row they can see in English everywhere else.
      var words = (label + " " + (a.getAttribute("data-en5975") || "")).replace(/\s+/g, " ").trim();
      if (document.documentElement.classList.contains("simple-mode") && a.offsetParent === null) {
        if (label) { hidden8405.push({ label: label, name: (a.getAttribute("data-en5975") || ""), kw: words, key: "sec:" + (a.getAttribute("href") || label) }); catalogue8404["sec:" + (a.getAttribute("href") || label)] = 1; }
        return;
      }
      if (label) out.push({ label: label, kw: words, group: "Sections", key: "sec:" + (a.getAttribute("href") || label), run: function () { a.click(); } });
    });
    function click(id) { return function () { var b = document.getElementById(id); if (b) b.click(); }; }
    // Round 8407: a setting's state lives in its chip, in the person's language, already translated. The
    // row reads it there rather than keeping a second copy that could disagree with the chip.
    function chipState8407(id, fallback) {
      var b = document.getElementById(id);
      var t = b && b.textContent ? b.textContent.replace(/\s+/g, " ").trim() : "";
      return t || T(fallback);
    }
    out.push({ label: T("Change theme"), kw: "theme dark light \u0930\u0902\u0917 \u0ab0\u0a82\u0a97 theme rang andhera roshni night mode dark mode", group: "Actions", key: "act:themeBtn", run: click("themeBtn") });
    out.push({ label: T("Switch language"), kw: "language hindi gujarati english \u092d\u093e\u0937\u093e \u0aad\u0abe\u0ab7\u0abe bhasha", group: "Actions", key: "act:langBtn", run: click("langBtn") });
    out.push({ label: T("Cinema mode on / off"), group: "Actions", key: "act:cinemaBtn", run: click("cinemaBtn") });
    // Round 8407: these two rows name a setting but their pick toggles it, so with the setting already on
    // the same words promised the opposite of what the pick did. Each row now reads the words its own chip
    // is showing - the chip is the state - so the row and the chip agree and the pick reads as flipping a
    // known state. The row keeps its name for merging with the Features row that shares it, and the
    // descriptive words move to the keywords so "leave full screen" still finds it.
    // Round 9098: this row carried no searchable words at all, so the chip's own label - "Collapse all" -
    // found nothing while the row for the same control sat in the index under a longer name.
    out.push({ label: T("Collapse or expand all sections"), kw: "collapse all expand all sections fold open close every section tidy list shorten page", group: "Actions", key: "act:secAllBtn", run: click("secAllBtn") });
    var inst = document.getElementById("installBtn");
    if (inst && !inst.hidden) out.push({ label: T("Install app"), group: "Actions", key: "act:installBtn", run: click("installBtn") });
    out.push({ label: T("Back to top"), group: "Actions", key: "act:toTop", run: function () { window.scrollTo({ top: 0, behavior: window.vpReducedMotion() ? "auto" : "smooth" }); } });
    // Round 8411: the two Player rows that act were pushed between the Actions rows, so the list carried two
    // separate "Actions" captions with "Player" sitting between them. Each group is one run of rows now.
    out.push({ label: chipState8407("fsExitBtn", "Exit at end: off"), name: T("Leave full screen when the video ends"), kw: "leave full screen when the video ends exit at end fullscreen end of video finish", group: "Player", key: "act:fsExitBtn", run: click("fsExitBtn") });
    out.push({ label: chipState8407("pvVolBtn", "Per-video volume: off"), name: T("Per-video volume"), kw: "per video volume remember own loud quiet", group: "Player", key: "act:pvVolBtn", run: click("pvVolBtn") });
    window.vpTrAdd({
      });
    // Feature finder (round 52): jump straight to a control anywhere on this long page.
    // Picking one opens its folded section if needed, scrolls it into view and flashes it.
    function jump(sel) {
      return function () {
        // Round 145 (Toast spring): pop a real toast as the demo (see favCtlJump).
        if (sel === "#vpToast") { if (window.toast) window.toast(T("Toast spring") + " \u00b7 " + T("Toast timer line")); return; }
        if (sel === "#vpSubWhy9416") { if (window.__vpSubWhy9416) window.__vpSubWhy9416(); return; }
        if (sel === "#vpSizeWhy9424") { if (window.__vpSizeWhy9424) window.__vpSizeWhy9424(); return; }
        if (sel === "#vpAskBg") { if (window.vpConfirm) window.vpConfirm(T("Glass dialogs"), T("Got it")); return; }
    if (sel === "#vpBreak") { if (window.__vpRestCardDemo) window.__vpRestCardDemo(); return; }
    if (sel === "#tourReplayBtn") { var tb = document.getElementById("tourReplayBtn"); if (tb) tb.click(); return; }
        var el = document.querySelector(sel);
        // Round 354 fix 1: same silent dead jump as favCtlJump - a target missing from
        // the page entirely said nothing. Explain it with the same words.
        // Round 9459 (w2): the Watch later fold chip is the one finder result a person can press and learn
        // nothing from - it only exists once the list holds more than 30 videos, so the generic line left them
        // hunting for a control that was not on the page. Its two siblings (the undo-import chip and the
        // mini-player chips) already say why they are missing, so this one says when it appears and what it does.
        if (!el) {
          if (window.toast) window.toast(window.__vpWhyMissing9467(sel));
          return;
        }
        // Reveal all folded containers before testing reachability.
        var sec = el.closest ? el.closest("section.sec-collapsed") : null;
        if (sec && window.vpExpandSection) window.vpExpandSection(sec.id);
        var det = el.closest ? el.closest("details:not([open])") : null;
        var unfolded = !!sec || !!det;
        while (det) { det.open = true; det = det.parentElement && det.parentElement.closest ? det.parentElement.closest("details:not([open])") : null; }
        // Round 320 fix 1: the finder's own jump never got the round-209 hidden-element
        // feedback that What's new taps use, so picking a feature whose control is not on
        // screen right now (Similar saved videos before anything similar exists, Undo last
        // import before any import) scrolled to nothing and stayed silent - it looked
        // broken. Now the finder says plainly why nothing moved, same words as What's new.
        try {
          var elVis = el.offsetParent !== null || (el.getClientRects && el.getClientRects().length > 0);
          if (!elVis) {
            var whyHidden = T("This one shows up only when it can be used.");
            if (el.id === "libUndoImport") whyHidden = T("This chip appears after you import a backup - then it can undo that import.");
            else if (el.closest && el.closest("#miniTools")) whyHidden = T("This chip lives in the mini player - play a video and scroll down, and it shows in the floating bar.");
            // Round 9657 (w2): the greeting card's whole destination is the card itself, and the card is hidden
            // until there is something to come back to, so the pick had nothing to show and answered with the
            // generic line. It says when the card appears now, the way the Watch later fold chip does.
            // Round 9811 (worker 5): the picture-in-picture chip is hidden for two different reasons and the generic
            // line told the person neither. Measured with an audio file open: the chip has no box and picking its row
            // said "This one shows up only when it can be used." - which leaves them looking for a video they already
            // opened. The two reasons are the file and the browser, so it says which one it is.
            else if (el.id === "lpPip") whyHidden = document.pictureInPictureEnabled
              ? T("Picture in picture needs a picture - this file is audio only.")
              : T("This browser does not offer picture in picture.");
            else if (el.id === "greetCard296" || (el.closest && el.closest("#greetCard296"))) whyHidden = T("This card appears once you have something to come back to - a queue, or a half-watched video.");
            // Round 14100 (w9-notes): the two offline chips exist at load and are hidden until the card has something to say.
            else if (el.id === "offlineFixNow342") whyHidden = T("This chip appears when a check finds the saved copy incomplete - it opens the repair and starts it.");
            else if (el.id === "offlineStaleDismiss13266") whyHidden = T("This chip appears when the check says this copy is old - it silences that offer for this build.");
            else if (el.closest && (el.closest("#controls") || el.closest(".info-card") || el.closest("#frameBox"))) whyHidden = T("Load a video first - this one works on the playing video.");
            if (el.closest && el.closest("#lpCtl") && !el.closest("#lpCtl").offsetParent) {
              whyHidden = T("Load one of your own video or audio files first - this one works on device files.");
              var localSection543 = document.getElementById("lp");
              if (localSection543) {
                if (window.vpExpandSection) window.vpExpandSection("lp");
                setTimeout(function () { localSection543.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "start" }); }, 80);
              }
            }
            // Round 9658 (w2): a hidden target still has a place on the page, and the pick said why but left the person
            // where they were. When the reason is the generic one - 165 of the finder rows land on a control that is
            // hidden right now, most of them inside a card that is on screen - the pick lands on the nearest visible
            // card around the control, so the words and the page agree about where it lives. The named reasons above
            // already take the person somewhere themselves, so they are left alone.
            // Round 9659 (w2): the count lines are one group - a paragraph or span that is hidden and empty is a line
            // the page fills from a list, and it fills in once there is something to count. One sentence for the group
            // beats twenty sentences for the twenty rows, and it says the same thing each of those rows does.
            if (whyHidden === T("This one shows up only when it can be used.") && (el.tagName === "P" || el.tagName === "SPAN") && !(el.textContent || "").trim()) whyHidden = T("This line fills in once there is something to count.");
            if (whyHidden === T("This one shows up only when it can be used.") || whyHidden === T("This line fills in once there is something to count.")) {
              var host9658 = el.parentElement;
              while (host9658 && host9658 !== document.body && !(host9658.offsetParent !== null || (host9658.getClientRects && host9658.getClientRects().length))) host9658 = host9658.parentElement;
              if (host9658 && host9658 !== document.body && window.vpLandOn) window.vpLandOn(host9658, unfolded);
            }
            if (window.toast) window.toast(whyHidden);
            return;
          }
          // Round 8406: a target can be on screen and still refuse the pick - the playlist card's
          // "Add current video" is greyed until a playlist exists. The finder used to scroll to it and
          // say nothing, so the person who chose the command got a dead button and no reason. A walk of
          // all 1783 rows on a cold page found exactly one such row, so the reason is named here and the
          // guard in the tests keeps the next one from arriving in silence. The words come from the card
          // itself ("No saved playlists yet") - nothing new is introduced, the card's line is tied to the
          // pick. The fallback is the truth for a target nobody has written a reason for yet.
          if (el.disabled === true || (el.closest && el.closest("fieldset[disabled]"))) {
            var whyDisabled = el.id === "plAddCurBtn"
              ? T("This one needs a saved playlist. No saved playlists yet, so make one first.")
              : T("This one cannot be used yet.");
            if (window.toast) window.toast(whyDisabled);
            return;
          }
        } catch (e) {}
        setTimeout(function () {
          function inView() {
            var r = el.getBoundingClientRect();
            var h = window.innerHeight || 0;
            return r.height > 0 && r.top >= 0 && r.bottom <= h;
          }
          function scrollOnce(again) {
            try { el.scrollIntoView({ behavior: (again || window.vpReducedMotion()) ? "auto" : "smooth", block: "center" }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
          }
          if (window.vpLandOn) window.vpLandOn(el, unfolded);
          else scrollOnce(false);
          el.classList.remove("vp-find-flash"); void el.offsetWidth; el.classList.add("vp-find-flash");
          setTimeout(function () { el.classList.remove("vp-find-flash"); }, 2400);
        }, 80);
      };
    }
    var FEATS = [
      /* Round 14066 (downloader): the six controls on the link panel. Measured with tests/round9164: the finder's own table
         has no entry for any of them and the panel is not inside a target, so a person who searches the finder for "queue" or
         "load video" could not reach them at all. Each row is the sentence a reader would search for, the words they might use,
         and the control it lands on. */
      ["Load video", "load video play open a link fetch download start", "#loadBtn"],
      ["Add to queue", "queue add to queue batch list links", "#queueBtn"],
      ["Paste a link", "paste link clipboard from the clipboard", "#pasteLinkBtn"],
      ["Clear the link", "clear link empty the box start again", "#clearLinkBtn"],
      ["Clean the link", "clean link tidy shorten youtube tracking parameters keep the start time", "#cleanLinkBtn"],
      ["Open in Downloader", "open in downloader handoff send this link to the downloader", "#dlHandoffBtn"],
      ["Saved cues for this file", "save restore remember playback cue sheet device file after reload backup forget undo", "#pcSaved509"],
      ["Save or restore playback cues", "export import portable playback cue sheet JSON matching device video review speed volume pause", "#pcExchange509"],
      ["Playback cue sheet", "timestamp automation timed speed volume pause device local video cues cue sheet Hindi समय Gujarati સમય", "#playbackCues509"],
      ["Scenes to clip itinerary", "select scene cuts review sampled segments clip itinerary local video Hindi दृश्य Gujarati દૃશ્ય", "#sceneNav504"],
      ["Scene change navigator", "scene change shot detect scan picture cuts local device video visual navigation Hindi दृश्य Gujarati દૃશ્ય", "#sceneNav504"],
      ["Own subtitle look", "subtitle caption colour color yellow cyan green white background solid outline low vision readable style Hindi रंग Gujarati રંગ subtitle color subtitle colour subtitle colors subtitle colours change subtitle color change subtitle colour change the subtitle colour caption color caption colour colored subtitles coloured subtitles yellow subtitles subtitle text color subtitle text colour colour of the subtitles color of the subtitles subtitle colour choice", "#subLook503"],
      ["Colour-vision assist", "colour blind colorblind color vision protanopia deuteranopia tritanopia red green blue weak daltonism accessibility correction Hindi रंग Gujarati રંગ", "#cvdRow503"],
      ["Frame preview follows your selection", "frame preview wrong name alt accessibility late delete race closes another saved image", "#lpGal285"],
      ["Explain failed frame deletions", "gallery frame delete clear failed error retry storage translated feedback", "#lpGal285"],
      ["Gallery messages keep their language", "saved frame gallery empty saved deleted cleared status language Hindi Gujarati async announcement", "#lpGalMsg285"],
      ["No stale frames after a storage error", "gallery read storage failure stale comparison review clear selectors फ़्रेम ફ્રેમ", "#lpGalRetry494"],
      ["Recover after interrupted frame saves", "saved frame rename save interrupted aborted transaction retry error storage फ़्रेम ફ્રેમ", "#lpGal285"],
      ["Saved-frame archive restore", "gallery frames import restore backup preview PNG images names archive फ़ाइल ફાઇલ", "#frameArchive496"],
      ["Saved-frame archive export", "gallery frame backup export portable images names offline archive फ़ाइल ફાઇલ", "#frameArchive496"],
      ["Saved-frame magnifier", "saved frame inspect zoom magnifier fine detail scroll original pixels Hindi बड़ा Gujarati મોટો", "#galReview494"],
      ["Find a title by rough spelling", "fuzzy typo misspelled title spelling similar saved video discovery Hindi नाम Gujarati નામ", "#roughTitle490"],
      ["Keep a marked frame in Saved frames", "keep annotated marked frame gallery saved frames store in app without download", "#frameMarkup490"],
      ["Reliable saved-frame gallery", "concurrent save duplicate gallery thumbnails refresh", "#lpGal285"],
      ["Clean frame comparison letterboxes", "frame compare wipe portrait landscape aspect ratio letterbox", "#galCompare492"],
      ["Frame editor clear of mini player", "frame editor crop mobile mini player overlap controls", "#frameMarkup490"],
      ["Release-accurate frame drawing", "pointer release final endpoint crop privacy pen drawing", "#frameMarkup490"],
      ["Retry saved-frame storage", "gallery read failed storage blocked retry access", "#lpGalRetry494"],
      ["Frame history keeps keyboard focus", "frame undo redo keyboard focus lost disabled button Ctrl Z Shift Z accessibility", "#frameMarkup490"],
      ["Coordinate frame marking", "keyboard accessible drawing exact pixels arrow rectangle privacy cover text annotation without dragging Hindi निशान Gujarati નિશાન", "#fmPrecise494"],
      ["Saved-frame review", "saved frames slideshow review images auto play pause keyboard gallery Hindi समीक्षा Gujarati સમીક્ષા review saved frames", "#galReview494"],
      ["Compare saved frames", "saved still frame compare gallery wipe divider side by side image PNG Hindi तुलना फ़्रेम Gujarati સરખામણી ફ્રેમ", "#galCompare492"],
      ["Name saved frames", "rename label name gallery saved screenshot frames Hindi नाम फ़्रेम Gujarati નામ ફ્રેમ", "#lpGal285"],
      ["Frame edit history", "undo redo restore clear marks annotation keyboard Ctrl Z edit history Hindi वापस पूर्ववत Gujarati પાછું ફેરફાર", "#frameMarkup490"],
      ["Crop a captured frame", "crop frame region export selection coordinates image PNG local screenshot Hindi हिस्सा काटें Gujarati ભાગ કાપો", "#frameMarkup490"],
      ["Privacy cover for frames", "redact black cover privacy face private text screenshot PNG hide censor Hindi निजी ढकें Gujarati ખાનગી ઢાંકો", "#frameMarkup490"],
      ["Frame markup studio", "draw annotate annotation frame screenshot rectangle arrow pen text PNG local video mark Hindi फ़्रेम Gujarati ફ્રેમ", "#frameMarkup490"],
      ["Library search builder", "visual search builder combine filters exact phrase exclude words note moment progress length favourite queue Hindi खोज नियम Gujarati શોધ નિયમ", "#searchBuilder487"],
      ["Restore one list from a restore point", "restore only one list queue favourites watch later playlists selective partial from snapshot point swap back", "#restoreCard"],
      ["Peek inside a restore point", "restore point peek look inside titles snapshot before restore backup which videos list", "#restoreCard"],
      ["Pin a restore point", "pin restore point keep safe snapshot not pushed out trim six limit protect important", "#restoreCard"],
      ["Name a restore point", "name rename restore point label snapshot remember which backup why saved before cleanup", "#restoreCard"],
      ["Export a restore point", "export restore point save as file download json send friend other phone share one snapshot", "#restoreCard"],
      ["Import a restore point", "import restore point load file received friend other phone add snapshot json", "#restoreCard"],
      ["Export all restore points", "export all restore points save every snapshot one file download json move safety net other phone backup points", "#restoreCard"],
      ["Queue all saved offline links", "queue all saved offline links waiting for internet one tap add every link batch", "#offLinks470"],
      ["Pause while writing a note", "pause video while writing typing note auto pause resume lecture study notes card hands free", "#notePause485Row"],
      ["V for voice search", "v key voice search speak microphone find videos talk keyboard shortcut mic", "#sc31"],
      ["File player keys", "file player keys keyboard shortcut semicolon apostrophe exclamation hash skip silence loudness match visualizer copy file list mono night sound subtitles off local file", "#sc32"],
      ["Speaker key", "speaker key at sign shortcut choose speaker audio output bluetooth headset sound device local file", "#sc34"],
      ["Volume boost keys", "volume boost keys curly braces shortcut louder quieter ten percent gain amplify raise lower local file", "#sc35"],
      ["Sort keys", "sort keys percent caret ampersand shortcut order picked files name size date a to z local queue playlist", "#sc36"],
      ["Save list key", "save list key dollar shortcut picked files text file txt download keep names sizes local queue playlist", "#sc37"],
      ["Step size keys", "step size keys round brackets shortcut frame step fps precise previous next 24 25 30 60 frame by frame local file", "#sc38"],
      ["Boost reset key", "boost reset key star asterisk shortcut volume boost back to 100 percent normal loud quiet gain local file", "#sc39"],
      ["Cast key", "cast key backtick shortcut screen tv chromecast send video local file", "#sc40"],
      ["Subtitle file key", "subtitle file key pipe shortcut srt vtt captions load open local file", "#sc41"],
      ["Balance center key", "balance center key tilde shortcut left right stereo pan reset middle local file", "#sc42"],
      ["Choose files key", "choose files key colon shortcut add more pick open videos audio local file", "#sc43"],
      ["Add chapter key", "add chapter key double quote shortcut chapters mark bookmark time local file", "#sc44"],
      ["Sound preset key", "sound preset key question mark shortcut equalizer eq bass vocal treble flat cycle local file", "#sc45"],
      ["Subtitle size key", "subtitle size key insert shortcut captions small medium large text cycle local file", "#sc46"],
      ["Equalizer flat key", "equalizer flat key f2 shortcut eq reset default bass vocal treble sound local file", "#sc47"],
      ["Balance nudge keys", "balance nudge keys f3 f4 shortcut left right stereo pan speaker ear local file", "#sc48"],
      ["Subtitle sync keys", "subtitle sync keys f6 f7 shortcut captions earlier later delay timing srt vtt local file five seconds 5 s shift big jump", "#sc49"],
      ["Subtitle five-second step", "subtitle five second step 5 s big jump sync captions timing delay chips shift f6 f7 earlier later srt vtt local file", "#sc49"],
      ["Subtitle sync reset key", "subtitle sync reset key f8 shortcut captions timing zero back default delay srt vtt local file", "#sc50"],
      ["Save synced key", "save synced key f9 shortcut save new timing corrected srt vtt local file", "#sc51"],
      ["Sound reset key", "sound reset key f10 shortcut volume boost balance equalizer normal default back local file", "#sc52"],
      ["Reset sound button", "reset sound button volume boost balance equalizer normal default back local file", "#lpSoundResetBtn"],
      ["Restart file button", "restart file button start over beginning back to zero play again local file", "#lpRestartBtn"],
      // Round 9099: these five player chips print their own words on screen, and the rows for them did not carry
      // those words - typing "Copy current time" or "Mute or unmute" found nothing. Each row carries the words
      // printed on the chip now, in both the markup's shorter form and the longer form the language pass sets.
      ["Copy time button", "copy time button copy current time current time clipboard timestamp position share local file", "#lpCopyTimeBtn"],
      ["Mute button", "mute button mute or unmute unmute sound off on silent volume quiet local file", "#lpMuteBtn"],
      ["Loop file button", "loop file button loop this file repeat this file again and again replay local file", "#lpLoopFileBtn"],
      ["Copy name button", "copy file name button clipboard filename title local file", "#lpCopyNameBtn"],
      ["Back 10s button", "back 10 seconds button rewind skip backward local file go back go backwards", "#lpBack10Btn"],
      ["Forward 10s button", "forward 10 seconds button skip ahead fast forward local file", "#lpFwd10Btn"],
      ["Middle button", "jump to the middle button halfway center seek local file", "#lpMidBtn"],
      ["Near end button", "jump near the end button last second finish seek local file", "#lpEndBtn"],
      ["Copy length button", "copy video length button duration total time clipboard local file", "#lpCopyLenBtn"],
      ["Play start button", "play from the start button restart begin again watch local file", "#lpPlayStartBtn"],
      ["Play pause button", "play or pause button toggle stop resume local file", "#lpPlayPauseBtn"],
      ["Normal speed button", "normal speed button 1x reset playback rate default local file", "#lpSpeed1Btn"],
      ["Speed up button", "speed up a little button faster playback rate step local file", "#lpSpeedUpBtn"],
      ["Slow down button", "slow down a little button slower playback rate step local file", "#lpSpeedDownBtn"],
      ["Copy speed button", "copy playback speed button rate clipboard local file", "#lpCopySpeedBtn"],
      ["Copy time left button", "copy time left button copy time left copy time left in the video remaining clipboard local file", "#lpCopyLeftBtn"],
      ["Forward 30s button", "forward 30 seconds button skip ahead fast forward local file", "#lpFwd30Btn"],
      ["Back 30s button", "back 30 seconds button rewind skip backward local file", "#lpBack30Btn"],
      ["Quarter button", "jump to a quarter button 25 percent seek local file", "#lpQuarterBtn"],
      ["Three quarters button", "jump to three quarters button 75 percent seek local file", "#lpThreeQBtn"],
      ["Copy file size button", "copy file size button bytes kb mb clipboard local file", "#lpCopyBytesBtn"],
      ["Copy file type button", "copy file type button format mime extension clipboard local file", "#lpCopyTypeBtn"],
      ["Copy volume button", "copy volume level button percent loudness clipboard local file", "#lpCopyVolBtn"],
      ["Volume half button", "volume to half button 50 percent loudness local file", "#lpVol50Btn"],
      ["Volume full button", "volume to full button 100 percent maximum loudness local file", "#lpVol100Btn"],
      ["Speed double button", "speed to double button 2x fast playback rate local file", "#lpSpeed2Btn"],
      ["Speed half button", "speed to half button 0.5x slow playback rate local file", "#lpSpeedHalfBtn"],
      ["Copy percent button", "copy progress percent button how far position clipboard local file", "#lpCopyPctBtn"],
      ["Ten percent button", "jump to 10 percent button tenth seek local file", "#lpTenPctBtn"],
      ["Ninety percent button", "jump to 90 percent button nine tenths seek near end local file", "#lpNinetyPctBtn"],
      ["Stop button", "stop and go to start button pause rewind beginning local file", "#lpPauseStartBtn"],
      ["Volume up button", "volume up a little button louder 10 percent local file", "#lpVolUpBtn"],
      ["Volume down button", "volume down a little button quieter 10 percent local file", "#lpVolDownBtn"],
      ["Copy base name button", "copy name without extension button file name title clipboard local file", "#lpCopyBaseBtn"],
      ["Back 5s button", "back 5 seconds button rewind skip backward local file", "#lpBack5Btn"],
      ["Forward 5s button", "forward 5 seconds button skip ahead fast forward local file", "#lpFwd5Btn"],
      ["Mute and start button", "mute and go to start button silent rewind beginning local file", "#lpMuteStartBtn"],
      ["Copy end time button", "copy total length with time button position duration clipboard local file", "#lpCopyEndBtn"],
      ["Copy percent left button", "copy percent left button remaining progress clipboard local file", "#lpCopyLeftPctBtn"],
      ["Copy video size button", "copy video size button resolution width height pixels clipboard local file", "#lpCopyResBtn"],
      ["Copy aspect ratio button", "copy aspect ratio button 16:9 width height shape clipboard local file", "#lpCopyAspectBtn"],
      ["Copy buffered time button", "copy buffered time button loaded seconds download progress clipboard local file", "#lpCopyBufBtn"],
      ["Copy frame number button", "copy frame number button frame count fps current time clipboard local file", "#lpCopyFrameBtn"],
      ["Copy sound state button", "copy sound state button muted sound on volume clipboard local file", "#lpCopyMuteBtn"],
      ["Copy quality label button", "copy quality label button 720p 1080p resolution height clipboard local file", "#lpCopyQualBtn"],
      ["Copy time and length button", "copy time and length button position total duration clipboard local file", "#lpCopyPosBtn"],
      ["Copy file number button", "copy file number button position in list queue playing clipboard local file", "#lpCopyNumBtn"],
      ["Copy time in seconds button", "copy time in seconds button plain seconds decimal timestamp clipboard local file", "#lpCopySecBtn"],
      ["Copy time left in seconds button", "copy time left in seconds button copy time left in seconds copy time left in the video in seconds copy time left in the video, in seconds remaining plain seconds decimal clipboard local file", "#lpCopyLeftSecBtn"],
      ["Copy loop state button", "copy loop state button practice loop status text clipboard local file", "#lpCopyLoopBtn"],
      ["Copy play state button", "copy play state button playing paused ended one word clipboard local file", "#lpCopyPlayStateBtn"],
      ["Copy ready state button", "copy ready state button media ready metadata frame enough to play clipboard local file", "#lpCopyReadyBtn"],
      ["Copy network state button", "copy network state button browser media empty idle loading no source clipboard local file", "#lpCopyNetBtn"],
      ["Copy error state button", "copy error state button media error none aborted network decode unsupported clipboard local file", "#lpCopyErrBtn"],
      ["Copy preload setting button", "copy preload setting button player preload auto metadata none clipboard local file", "#lpCopyPreloadBtn"],
      ["Copy repeat flag button", "copy repeat flag button whole video repeat loop on off clipboard local file", "#lpCopyLoopFlagBtn"],
      ["Copy seeking state button", "copy seeking state button player jumping seeking not seeking clipboard local file", "#lpCopySeekBtn"],
      ["Slow replay button", "slow replay from start button 0.75x slower restart local file", "#lpSlowStartBtn"],
      ["Fast replay button", "fast replay from start button 1.5x faster restart local file", "#lpFastStartBtn"],
      ["Play from middle button", "play from the middle button halfway start local file", "#lpPlayMidBtn"],
      ["Play last seconds button", "play the last seconds button ending finish start local file", "#lpPlayLastBtn"],
      ["Play from quarter button", "play from a quarter button start 25 percent local file", "#lpPlayQuarterBtn"],
      ["Play from three quarters button", "play from three quarters button start 75 percent local file", "#lpPlayThreeQBtn"],
      ["Pause at middle button", "pause at the middle button halfway stop local file", "#lpPauseMidBtn"],
      ["Pause near end button", "pause near the end button stop last second local file", "#lpPauseEndBtn"],
      ["Unmute and play button", "unmute and play button sound on resume local file", "#lpUnmuteStartBtn"],
      ["Speed three quarters button", "speed to three quarters button 0.75x slower playback rate local file", "#lpSpeed34Btn"],
      ["Speed one and a half button", "speed to one and a half button 1.5x faster playback rate local file", "#lpSpeed15Btn"],
      ["Speed triple button", "speed to triple button 3x fast playback rate local file", "#lpSpeed3Btn"],
      ["Volume quarter button", "volume to a quarter button 25 percent quiet loudness local file", "#lpVol25Btn"],
      ["Volume three quarters button", "volume to three quarters button 75 percent loudness local file", "#lpVol75Btn"],
      ["Speed 1.25x button", "speed to 1.25x button playback rate faster local file", "#lpSpd125Btn"],
      ["Speed 4x button", "speed to 4x button playback rate fastest local file", "#lpSpd4Btn"],
      ["Speed 0.25x button", "speed to 0.25x button playback rate slowest local file", "#lpSpd025Btn"],
      ["Speed 3x button", "speed to 3x button playback rate fast local file", "#lpSpd3Btn"],
      ["Speed 0.75x button", "speed to 0.75x button playback rate slower local file", "#lpSpd075Btn"],
      ["Speed 1.75x button", "speed to 1.75x button playback rate faster local file", "#lpSpd175Btn"],
      ["Speed 2.5x button", "speed to 2.5x button playback rate faster local file", "#lpSpd25Btn"],
      ["Volume 90 percent button", "volume to 90 percent button loudness local file", "#lpVol90Btn"],
      ["Volume 60 percent button", "volume to 60 percent button loudness local file", "#lpVol60Btn"],
      ["Volume 40 percent button", "volume to 40 percent button loudness local file", "#lpVol40Btn"],
      ["Volume 20 percent button", "volume to 20 percent button loudness local file", "#lpVol20Btn"],
      ["Volume 10 percent button", "volume to 10 percent button loudness local file", "#lpVol10Btn"],
      ["Jump to middle button", "jump to the middle button half 50 percent seek local file", "#lpHalfBtn"],
      ["Jump to 20 percent button", "jump to 20 percent button seek local file", "#lpJump20Btn"],
      ["Jump to 40 percent button", "jump to 40 percent button seek local file", "#lpJump40Btn"],
      ["Jump to 60 percent button", "jump to 60 percent button seek local file", "#lpJump60Btn"],
      ["Jump to 80 percent button", "jump to 80 percent button seek local file", "#lpJump80Btn"],
      ["Jump to 30 percent button", "jump to 30 percent button seek local file", "#lpJump30Btn"],
      ["Jump to 70 percent button", "jump to 70 percent button seek local file", "#lpJump70Btn"],
      ["Jump to 95 percent button", "jump to 95 percent button seek local file", "#lpJump95Btn"],
      ["Jump to 15 percent button", "jump to 15 percent button seek local file", "#lpJump15Btn"],
      ["Jump to 35 percent button", "jump to 35 percent button seek local file", "#lpJump35Btn"],
      ["Jump to 45 percent button", "jump to 45 percent button seek local file", "#lpJump45Btn"],
      ["Jump to 55 percent button", "jump to 55 percent button seek local file", "#lpJump55Btn"],
      ["Jump to 65 percent button", "jump to 65 percent button seek local file", "#lpJump65Btn"],
      ["Jump to 85 percent button", "jump to 85 percent button seek local file", "#lpJump85Btn"],
      ["Jump to 5 percent button", "jump to 5 percent button seek local file", "#lpJump5Btn"],
      ["Back 15 seconds button", "back 15 seconds button rewind seek local file", "#lpBack15Btn"],
      ["Forward 15 seconds button", "forward 15 seconds button skip seek local file", "#lpFwd15Btn"],
      ["Back 20 seconds button", "back 20 seconds button rewind seek local file", "#lpBack20Btn"],
      ["Forward 20 seconds button", "forward 20 seconds button skip seek local file", "#lpFwd20Btn"],
      ["Back 60 seconds button", "back 60 seconds button rewind seek local file", "#lpBack60Btn"],
      ["Forward 60 seconds button", "forward 60 seconds button skip seek local file", "#lpFwd60Btn"],
      ["Back 3 seconds button", "back 3 seconds button rewind seek local file", "#lpBack3Btn"],
      ["Forward 3 seconds button", "forward 3 seconds button skip seek local file", "#lpFwd3Btn"],
      ["Forward 2 seconds button", "forward 2 seconds button skip seek local file", "#lpFwd2Btn"],
      ["Back 2 seconds button", "back 2 seconds button rewind seek local file", "#lpBack2Btn"],
      ["Volume 30 percent button", "volume to 30 percent button loudness local file", "#lpVol30Btn"],
      ["Volume 70 percent button", "volume to 70 percent button loudness local file", "#lpVol70Btn"],
      ["Volume 80 percent button", "volume to 80 percent button loudness local file", "#lpVol80Btn"],
      ["Volume 5 percent button", "volume to 5 percent button loudness local file", "#lpVol5Btn"],
      ["Volume 15 percent button", "volume to 15 percent button loudness local file", "#lpVol15Btn"],
      ["Volume 35 percent button", "volume to 35 percent button loudness local file", "#lpVol35Btn"],
      ["Volume 45 percent button", "volume to 45 percent button loudness local file", "#lpVol45Btn"],
      ["Volume 55 percent button", "volume to 55 percent button loudness local file", "#lpVol55Btn"],
      ["Volume 65 percent button", "volume to 65 percent button loudness local file", "#lpVol65Btn"],
      ["Volume 85 percent button", "volume to 85 percent button loudness local file", "#lpVol85Btn"],
      ["Volume 95 percent button", "volume to 95 percent button loudness local file", "#lpVol95Btn"],
      ["Speed 1.1x button", "speed to 1.1x button playback rate local file", "#lpSpd11Btn"],
      ["Speed 1.2x button", "speed to 1.2x button playback rate local file", "#lpSpd12Btn"],
      ["Speed 1.3x button", "speed to 1.3x button playback rate local file", "#lpSpd13Btn"],
      ["Speed 1.4x button", "speed to 1.4x button playback rate local file", "#lpSpd14Btn"],
      ["Speed 1.6x button", "speed to 1.6x button playback rate local file", "#lpSpd16Btn"],
      ["Speed 1.8x button", "speed to 1.8x button playback rate local file", "#lpSpd18Btn"],
      ["Speed 0.9x button", "speed to 0.9x button playback rate local file", "#lpSpd09Btn"],
      ["Speed 0.8x button", "speed to 0.8x button playback rate local file", "#lpSpd08Btn"],
      ["Speed 0.7x button", "speed to 0.7x button playback rate local file", "#lpSpd07Btn"],
      ["Speed 0.6x button", "speed to 0.6x button playback rate local file", "#lpSpd06Btn"],
      ["Speed 2.25x button", "speed to 2.25x button playback rate local file", "#lpSpd225Btn"],
      ["Speed 2.75x button", "speed to 2.75x button playback rate local file", "#lpSpd275Btn"],
      ["Speed 3.5x button", "speed to 3.5x button playback rate local file", "#lpSpd35Btn"],
      ["Speed 1.15x button", "speed to 1.15x button playback rate local file", "#lpSpd115Btn"],
      ["Speed 1.35x button", "speed to 1.35x button playback rate local file", "#lpSpd135Btn"],
      ["Speed 1.65x button", "speed to 1.65x button playback rate local file", "#lpSpd165Btn"],
      ["Speed 1.85x button", "speed to 1.85x button playback rate local file", "#lpSpd185Btn"],
      ["Speed 0.85x button", "speed to 0.85x button playback rate local file", "#lpSpd085Btn"],
      ["Speed 0.95x button", "speed to 0.95x button playback rate local file", "#lpSpd095Btn"],
      ["Speed 1.05x button", "speed to 1.05x button playback rate local file", "#lpSpd105Btn"],
      ["Speed 0.55x button", "speed to 0.55x button playback rate local file", "#lpSpd055Btn"],
      ["Speed 0.45x button", "speed to 0.45x button playback rate local file", "#lpSpd045Btn"],
      ["Speed 0.35x button", "speed to 0.35x button playback rate local file", "#lpSpd035Btn"],
      ["Speed 2.1x button", "speed to 2.1x button playback rate local file", "#lpSpd21Btn"],
      ["Speed 2.2x button", "speed to 2.2x button playback rate local file", "#lpSpd22Btn"],
      ["Speed 2.3x button", "speed to 2.3x button playback rate local file", "#lpSpd23Btn"],
      ["Speed 2.4x button", "speed to 2.4x button playback rate local file", "#lpSpd24Btn"],
      ["Speed 2.6x button", "speed to 2.6x button playback rate local file", "#lpSpd26Btn"],
      ["Speed 2.7x button", "speed to 2.7x button playback rate local file", "#lpSpd27Btn"],
      ["Speed 2.8x button", "speed to 2.8x button playback rate local file", "#lpSpd28Btn"],
      ["Speed 2.9x button", "speed to 2.9x button playback rate local file", "#lpSpd29Btn"],
      ["Speed 3.1x button", "speed to 3.1x button playback rate local file", "#lpSpd31Btn"],
      ["Speed 3.2x button", "speed to 3.2x button playback rate local file", "#lpSpd32Btn"],
      ["Speed 3.3x button", "speed to 3.3x button playback rate local file", "#lpSpd33Btn"],
      ["Speed 3.6x button", "speed to 3.6x button playback rate local file", "#lpSpd36Btn"],
      ["Speed 3.7x button", "speed to 3.7x button playback rate local file", "#lpSpd37Btn"],
      ["Speed 3.8x button", "speed to 3.8x button playback rate local file", "#lpSpd38Btn"],
      ["Speed 3.9x button", "speed to 3.9x button playback rate local file", "#lpSpd39Btn"],
      ["Speed 0.65x button", "speed to 0.65x button playback rate local file", "#lpSpd065Btn"],
      ["Speed 1.45x button", "speed to 1.45x button playback rate local file", "#lpSpd145Btn"],
      ["Speed 1.55x button", "speed to 1.55x button playback rate local file", "#lpSpd155Btn"],
      ["Speed 1.95x button", "speed to 1.95x button playback rate local file", "#lpSpd195Btn"],
      ["Speed 0.3x button", "speed to 0.3x button playback rate local file", "#lpSpd03Btn"],
      ["Speed 0.4x button", "speed to 0.4x button playback rate local file", "#lpSpd04Btn"],
      ["Speed 3.4x button", "speed to 3.4x button playback rate local file", "#lpSpd34Btn"],
      ["Speed 3.45x button", "speed to 3.45x button playback rate local file", "#lpSpd345Btn"],
      ["Speed 3.15x button", "speed to 3.15x button playback rate local file", "#lpSpd315Btn"],
      ["Speed 3.25x button", "speed to 3.25x button playback rate local file", "#lpSpd325Btn"],
      ["Speed 3.55x button", "speed to 3.55x button playback rate local file", "#lpSpd355Btn"],
      ["Speed 3.65x button", "speed to 3.65x button playback rate local file", "#lpSpd365Btn"],
      ["Speed 3.75x button", "speed to 3.75x button playback rate local file", "#lpSpd375Btn"],
      ["Speed 3.85x button", "speed to 3.85x button playback rate local file", "#lpSpd385Btn"],
      ["Speed 3.95x button", "speed to 3.95x button playback rate local file", "#lpSpd395Btn"],
      ["Back 25 seconds button", "back 25 seconds button rewind seek local file", "#lpBack25Btn"],
      ["Forward 25 seconds button", "forward 25 seconds button skip seek local file", "#lpFwd25Btn"],
      ["Back 45 seconds button", "back 45 seconds button rewind seek local file", "#lpBack45Btn"],
      ["Forward 45 seconds button", "forward 45 seconds button skip seek local file", "#lpFwd45Btn"],
      ["Back 90 seconds button", "back 90 seconds button rewind seek local file", "#lpBack90Btn"],
      ["Forward 90 seconds button", "forward 90 seconds button skip seek local file", "#lpFwd90Btn"],
      ["Back 120 seconds button", "back 120 seconds button rewind seek local file", "#lpBack120Btn"],
      ["Forward 120 seconds button", "forward 120 seconds button skip seek local file", "#lpFwd120Btn"],
      ["Back 40 seconds button", "back 40 seconds button rewind seek local file", "#lpBack40Btn"],
      ["Forward 40 seconds button", "forward 40 seconds button skip seek local file", "#lpFwd40Btn"],
      ["Back 35 seconds button", "back 35 seconds button rewind seek local file", "#lpBack35Btn"],
      ["Forward 35 seconds button", "forward 35 seconds button skip seek local file", "#lpFwd35Btn"],
      ["Back 50 seconds button", "back 50 seconds button rewind seek local file", "#lpBack50Btn"],
      ["Forward 50 seconds button", "forward 50 seconds button skip seek local file", "#lpFwd50Btn"],
      ["Back 75 seconds button", "back 75 seconds button rewind seek local file", "#lpBack75Btn"],
      ["Forward 75 seconds button", "forward 75 seconds button skip seek local file", "#lpFwd75Btn"],
      ["Back 8 seconds button", "back 8 seconds button rewind seek local file", "#lpBack8Btn"],
      ["Back 7 seconds button", "back 7 seconds button rewind seek local file", "#lpBack7Btn"],
      ["Back 12 seconds button", "back 12 seconds button rewind seek local file", "#lpBack12Btn"],
      ["Back 6 seconds button", "back 6 seconds button rewind seek local file", "#lpBack6Btn"],
      ["Back 4 seconds button", "back 4 seconds button rewind seek local file", "#lpBack4Btn"],
      ["Back 9 seconds button", "back 9 seconds button rewind seek local file", "#lpBack9Btn"],
      ["Back 11 seconds button", "back 11 seconds button rewind seek local file", "#lpBack11Btn"],
      ["Back 14 seconds button", "back 14 seconds button rewind seek local file", "#lpBack14Btn"],
      ["Back 13 seconds button", "back 13 seconds button rewind seek local file", "#lpBack13Btn"],
      ["Back 16 seconds button", "back 16 seconds button rewind seek local file", "#lpBack16Btn"],
      ["Back 18 seconds button", "back 18 seconds button rewind seek local file", "#lpBack18Btn"],
      ["Back 22 seconds button", "back 22 seconds button rewind seek local file", "#lpBack22Btn"],
      ["Back 28 seconds button", "back 28 seconds button rewind seek local file", "#lpBack28Btn"],
      ["Back 33 seconds button", "back 33 seconds button rewind seek local file", "#lpBack33Btn"],
      ["Back 38 seconds button", "back 38 seconds button rewind seek local file", "#lpBack38Btn"],
      ["Back 42 seconds button", "back 42 seconds button rewind seek local file", "#lpBack42Btn"],
      ["Back 48 seconds button", "back 48 seconds button rewind seek local file", "#lpBack48Btn"],
      ["Back 55 seconds button", "back 55 seconds button rewind seek local file", "#lpBack55Btn"],
      ["Back 65 seconds button", "back 65 seconds button rewind seek local file", "#lpBack65Btn"],
      ["Back 80 seconds button", "back 80 seconds button rewind seek local file", "#lpBack80Btn"],
      ["Back 100 seconds button", "back 100 seconds button rewind seek local file", "#lpBack100Btn"],
      ["Back 150 seconds button", "back 150 seconds button rewind seek local file", "#lpBack150Btn"],
      ["Back 180 seconds button", "back 180 seconds button rewind seek local file", "#lpBack180Btn"],
      ["Back 240 seconds button", "back 240 seconds button rewind seek local file", "#lpBack240Btn"],
      ["Back 300 seconds button", "back 300 seconds button rewind seek local file", "#lpBack300Btn"],
      ["Back 600 seconds button", "back 600 seconds button rewind seek local file", "#lpBack600Btn"],
      ["Forward 150 seconds button", "forward 150 seconds button skip seek local file", "#lpFwd150Btn"],
      ["Forward 180 seconds button", "forward 180 seconds button skip seek local file", "#lpFwd180Btn"],
      ["Forward 240 seconds button", "forward 240 seconds button skip seek local file", "#lpFwd240Btn"],
      ["Forward 300 seconds button", "forward 300 seconds button skip seek local file", "#lpFwd300Btn"],
      ["Forward 600 seconds button", "forward 600 seconds button skip seek local file", "#lpFwd600Btn"],
      ["Back 360 seconds button", "back 360 seconds button rewind seek local file", "#lpBack360Btn"],
      ["Forward 360 seconds button", "forward 360 seconds button skip seek local file", "#lpFwd360Btn"],
      ["Back 420 seconds button", "back 420 seconds button rewind seek local file", "#lpBack420Btn"],
      ["Forward 420 seconds button", "forward 420 seconds button skip seek local file", "#lpFwd420Btn"],
      ["Back 480 seconds button", "back 480 seconds button rewind seek local file", "#lpBack480Btn"],
      ["Forward 480 seconds button", "forward 480 seconds button skip seek local file", "#lpFwd480Btn"],
      ["Back 540 seconds button", "back 540 seconds button rewind seek local file", "#lpBack540Btn"],
      ["Forward 540 seconds button", "forward 540 seconds button skip seek local file", "#lpFwd540Btn"],
      ["Back 660 seconds button", "back 660 seconds button rewind seek local file", "#lpBack660Btn"],
      ["Forward 660 seconds button", "forward 660 seconds button skip seek local file", "#lpFwd660Btn"],
      ["Back 720 seconds button", "back 720 seconds button rewind seek local file", "#lpBack720Btn"],
      ["Forward 720 seconds button", "forward 720 seconds button skip seek local file", "#lpFwd720Btn"],
      ["Back 780 seconds button", "back 780 seconds button rewind seek local file", "#lpBack780Btn"],
      ["Forward 780 seconds button", "forward 780 seconds button skip seek local file", "#lpFwd780Btn"],
      ["Back 840 seconds button", "back 840 seconds button rewind seek local file", "#lpBack840Btn"],
      ["Forward 840 seconds button", "forward 840 seconds button skip seek local file", "#lpFwd840Btn"],
      ["Back 900 seconds button", "back 900 seconds button rewind seek local file", "#lpBack900Btn"],
      ["Forward 900 seconds button", "forward 900 seconds button skip seek local file", "#lpFwd900Btn"],
      ["Back 960 seconds button", "back 960 seconds button rewind seek local file", "#lpBack960Btn"],
      ["Forward 960 seconds button", "forward 960 seconds button skip seek local file", "#lpFwd960Btn"],
      ["Back 1200 seconds button", "back 1200 seconds button rewind seek local file", "#lpBack1200Btn"],
      ["Forward 1200 seconds button", "forward 1200 seconds button skip seek local file", "#lpFwd1200Btn"],
      ["Back 1500 seconds button", "back 1500 seconds button rewind seek local file", "#lpBack1500Btn"],
      ["Forward 1500 seconds button", "forward 1500 seconds button skip seek local file", "#lpFwd1500Btn"],
      ["Back 1800 seconds button", "back 1800 seconds button rewind seek local file", "#lpBack1800Btn"],
      ["Forward 1800 seconds button", "forward 1800 seconds button skip seek local file", "#lpFwd1800Btn"],
      ["Back 2400 seconds button", "back 2400 seconds button rewind seek local file", "#lpBack2400Btn"],
      ["Forward 2400 seconds button", "forward 2400 seconds button skip seek local file", "#lpFwd2400Btn"],
      ["Back 3000 seconds button", "back 3000 seconds button rewind seek local file", "#lpBack3000Btn"],
      ["Forward 3000 seconds button", "forward 3000 seconds button skip seek local file", "#lpFwd3000Btn"],
      ["Back 3600 seconds button", "back 3600 seconds button rewind seek local file", "#lpBack3600Btn"],
      ["Forward 3600 seconds button", "forward 3600 seconds button skip seek local file", "#lpFwd3600Btn"],
      ["Back 4200 seconds button", "back 4200 seconds button rewind seek local file", "#lpBack4200Btn"],
      ["Forward 4200 seconds button", "forward 4200 seconds button skip seek local file", "#lpFwd4200Btn"],
      ["Back 4800 seconds button", "back 4800 seconds button rewind seek local file", "#lpBack4800Btn"],
      ["Forward 4800 seconds button", "forward 4800 seconds button skip seek local file", "#lpFwd4800Btn"],
      ["Back 5400 seconds button", "back 5400 seconds button rewind seek local file", "#lpBack5400Btn"],
      ["Forward 5400 seconds button", "forward 5400 seconds button skip seek local file", "#lpFwd5400Btn"],
      ["Back 6000 seconds button", "back 6000 seconds button rewind seek local file", "#lpBack6000Btn"],
      ["Forward 6000 seconds button", "forward 6000 seconds button skip seek local file", "#lpFwd6000Btn"],
      ["Dim watched rows", "dim watched faded rows grey gray unwatched stand out library display opacity seen done", "#dimWatchedBtn481"],
      ["Rename from the info card", "rename video playing now watching info card own name pencil change title", "#infoRenameBtn481"],
      ["Rename a video", "rename video custom own name title change call untitled live stream video id pencil edit label", "#lhQueue"],
      ["Smart list", "smart list filtered view across lists rules unwatched length sources watch later favourites playlists history combined tonight", "#smartCard478"],
      ["Save a Smart list as a playlist", "smart list save as playlist keep filtered mix rules matches collect save playlist disk", "#slPlBtn479"],
      ["Play next or queue from a Smart list row", "smart list row actions play next add to queue match single one video", "#smartCard478"],
      ["Recently watched grouped by day", "recently watched history group by day date today yesterday sections diary calendar when did i watch evening night", "#histDayBtn478"],
      ["Copy summary from the mini player", "copy summary mini player docked floating title channel length time link share send friend clipboard", "#miniSum477"],
      ["Add to playlist from the mini player", "add to playlist mini player docked floating save collect organise picker playlists file song", "#miniPl477"],
      ["Mark watched up to here", "mark watched up to here row catch up binge bulk done seen history watch later tick all above", "#lhHist"],
      ["CC in the mini player", "captions cc subtitles mini player docked floating toggle on off mute read small", "#miniCcBtn473"],
      ["Cinema mode from your own key", "cinema mode theatre lights dim own key shortcut bind remap custom keyboard letter", "#xkAct280"],
      /* Round 17093 (w6): the select offers eighteen actions and none of them was
         searchable - measured at 390x844: "Mute", "Full screen", "Sleep timer: next step" and
         "Music mode on / off" reached no row. One row names the select and carries every action's words. */
      ["Choose what your own key does", "mute full screen loop on off loop on / off next in queue previous in queue subtitles on / off speed next step speed next step sleep timer next step sleep timer favourite on / off watch later on / off play or pause next saved moment previous saved moment copy link at this time save this moment cinema mode on / off music mode on / off", "#xkAct280"],
      ["Open on YouTube from your own key", "open on youtube own key shortcut bind custom keyboard like comment description new tab", "#xkAct280"],
      ["Cinema in the mini player", "cinema theatre lights dim mini player docked floating dark small corner watch", "#miniCine474"],
      ["Stop at end of video in the mini player", "stop at end of video sleep bedtime finish song mini player docked floating auto stop", "#miniEnd474"],
      ["Mark as watched in the mini player", "mark as watched seen done tick undo mini player docked floating binge", "#miniWatched476"],
      ["Open on YouTube from the mini player", "open on youtube mini player docked floating like comment subscribe description new tab", "#miniYt474"],
      ["Search feed", "search feed query results keep playing auto next unwatched match queue runs out library search words operators", "#qSearchFeedBtn471"],
      ["Chapter names in the seek tip", "seek bar hover scrub bubble shows community chapter name part title under cursor find section podcast", "#seekTip"],
      ["Compact mini player", "mini player compact smaller tiny shrink collapse short dock floating less space phone screen video keeps playing one row", "#miniSizeBtn304"],
      ["Start over or queue from the resume card", "resume continue where you left off start over beginning queue top banner card rewatch from zero line up", "#resumeBox"],
      ["Start over or queue from Continue watching", "start over queue continue watching row rewatch from beginning zero play again line up behind current add to queue without opening", "#continueWrap"],
      ["Open files with the app", "open with installed app pwa right click file video audio default player file handler launch device queue", "#lp"],
      ["One tab at a time", "one tab at a time another tab window pause two videos playing together second window pwa broadcast", "#oneTabCard450"],
      ["Reversible passport imports", "passport undo revert imported moments note settings lyrics receipt recent imports keep newer edits", "#passportReceipts453"],
      ["Review video passport", "passport preview review selective import choose moments note lyrics settings inspect cancel before save", "#passportRow449"],
      ["Video passport", "video passport export import one single video moments note remembered settings lyrics move another device backup share file", "#passportRow449"],
      ["Playing-only sleep timer works without YouTube", "sleep timer count down only while playing local file paused freeze reference error", "#sleepPlayOnly"],
      ["Cancelled locating keeps recipe matches", "local playlist exchange recipe locate files cancelled picker keep reviewed matches restore", "#localExchange276"],
      ["Selected files keep keyboard focus", "local selected files queue keyboard enter focus tab continue selection", "#lpQueue"],
      ["Local playback errors stay with their file", "local play errors stale rejection autoplay denied unsupported aborted source close", "#lpSessionMsg"],
      ["Local artwork respects the active player", "media session lock screen artwork stale local youtube source switch", "#lpVideo"],
      ["Match corresponding frames", "matching frames sync anchor align main reference exact offset two files", "#frameMatch446"],
      ["Paired viewing stage", "two local video comparison side by side paired stage split screen reference", "#pairStage446"],
      ["Two-point timing calibration", "two anchors drift correction clock speed reference recording alignment calibration", "#timingCalibration446"],
      ["Save a paired frame image", "paired frame snapshot export screenshot png reference comparison labelled image", "#pairedCapture446"],
      ["Frame difference inspector", "pixel difference heatmap compare compression edit changed frames threshold amplification local video", "#frameDiff446"],
      ["Reference waits for main buffering", "reference waits for main buffering", "#localCompare445"],
      ["Screen wake lock covers reference playback", "screen wake lock covers reference playback", "#wakeChk289"],
      ["Watching a reference is not idle", "watching a reference is not idle", "#lockIdle345"],
      ["Close warning includes reference playback", "close warning includes reference playback", "#warnCloseChk312"],
      ["Focus breaks pause the reference too", "focus breaks pause the reference too", "#ctl-focus"],
      ["Live wipe comparison", "live split wipe comparison divider before after reference main edits colour reveal side", "#liveWipe448"],
      ["Compare soundtracks", "audio audition ab sound compare reference main blend mix listen soundtrack", "#soundCompare448"],
      ["Compare two device videos", "local device video reference compare two files alignment offset follow main synced playback private", "#localCompare445"],
      ["Local shuffle journey", "local device file shuffle non repeating bag upcoming order previous history back forward heard next cycle music", "#localShuffleJourney445"],
      ["Cancelled file picks keep your queue", "cancel empty file picker keeps active session selected queue", "#lpPickBtn"],
      ["Restore offline file bundle", "import restore offline bundle preview checksums verify files repair portable transfer device local media", "#offlineBundle437"],
      ["Offline file bundle", "offline files bundle export backup originals media portable transfer another device archive checksum sha256", "#offlineBundle437"],
      ["Saved offline sessions: repair a session", "repair relink missing offline files copies replace session migrate restored backup choose review reconnect", "#offlineSaved435"],
      ["Offline file shelf: download a saved copy", "export recover download original offline shelf saved local device file bytes keep copy backup", "#offlineShelf432"],
      ["Saved offline sessions", "named offline sessions save playlists local copies reuse backup draft files device", "#offlineSaved435"],
      ["Add files without stopping", "append playing device files preview duplicate review batch local queue keep position", "#appendDeviceFiles443"],
      ["Save bilingual subtitles", "export download combined bilingual subtitles vtt paired timed overlap local captions", "#dualExport499"],
      ["Save or restore a clip itinerary", "clip JSON itinerary export import cut list restore ordered ranges preview review", "#ciExchange500"],
      ["Clip rehearsal settings", "clip sequence repeats passes per clip speed rehearsal routine training local itinerary", "#ciRehearse500"],
      ["Edit itinerary clip", "clip editor rename timing range pace passes cancel transactional keyboard local itinerary", "#ciForm500"],
      ["Clip context and joining", "caption clip context handles padding before after join merge overlap local cut ranges", "#ccContext501"],
      ["Find and collect caption moments", "caption phrase search select matching bulk collect moments local cuts clip itinerary Unicode read loaded primary captions", "#ccRead501"],
      ["Audition reviewed caption clips", "caption clip audition preview drafted range playback without adding normal speed end pause", "#ccRead501"],
      ["Reset itinerary with Undo", "clip itinerary clear all undo restore reversible local cut list", "#ciResetTools501"],
      ["Captions to clips", "caption subtitle local SRT VTT selected lines cut itinerary review append ranges Hindi सबटाइटल Gujarati સબટાઇટલ", "#captionClips501"],
      ["Local clip itinerary", "local clips sequence cut itinerary ordered ranges rehearsal preview no export video Hindi क्लिप Gujarati ક્લિપ", "#clipItinerary500"],
      ["Companion caption timing", "dual subtitles independent timing delay offset sync second language local captions", "#dualTiming499"],
      ["Dual subtitles for local files", "dual bilingual companion second language captions local video fullscreen", "#dualSub499"],
      ["Edit playing file queue", "edit playing device file queue reorder remove undo active local playlist without restart", "#localQueueEditor443"],
      ["Offline session builder", "offline session playlist arrange saved files choose order local queue music copies no internet", "#offlineSession435"],
      ["Offline file shelf", "offline local file save device copies audio music video storage shelf no internet", "#offlineShelf432"],
      ["Pointer rest player", "dwell gaze eye tracker head pointer hover click free motor accessibility mouse pen playback controls", "#dwellCard432"],
      ["Single-switch player", "single switch scan scanning motor accessibility one key space enter adaptive keyboard playback controls local files", "#switchCard431"],
      ["Stopwatch", "stopwatch timer lap laps split time workout practice measure seconds clock count up timing offscreen battery repaint", "#swCard417"],
      ["Countdown timer", "countdown timer count down minutes beep kitchen cook recipe workout rest break tea egg expiry pause alarm", "#tmCard418"],
      ["Circuit library", "circuit library routines all videos search open paused browse practice guitar workout", "#circuitLibrary422"],
      ["Circuit exchange", "circuit exchange import export portable routines file transfer merge preview", "#circuitExchange422"],
      ["Saved circuit presets", "saved circuit presets named routines reuse backup practice loops passes workout sessions", "#circuitPresets421"],
      ["Practice circuit", "practice circuit saved loops sequence passes repetitions workout guitar drills ordered training", "#circuit421"],
      ["Saved interval routines", "saved interval workout routines presets training work rest prepare rounds timer reusable backup", "#intervalRoutines440"],
      ["Interval trainer", "interval workout exercise recovery tabata hiit training seconds rounds rest timer skip catch up", "#intervalCard419"],
      ["Copy list with lengths", "copy list lengths durations total known length queue watch later favourites history clipboard share plan how long watch time", "#copyQueueBtn"],
      ["Archive Watch later rows", "archive watch later park away hide row shelf keep saved unarchive put back clean list tidy backlog archived show or hide the archived shelf", "#laterArchBtn388"],
      ["Search finds the Archived shelf", "archived shelf search find parked rows hidden library search box title auto open shelf visible again", "#archList388"],
      ["Archived in the search scope", "archived scope picker search in only shelf parked rows narrow filter chip", "#libScope"],,
      ["Find everywhere", "find everywhere search all saved moments timed notes typed notes lyrics one box every store global words all libraries", "#findAllCard388"],
      ["Language on the first open", "language first open pick choose hindi gujarati english welcome new visitor onboarding start fresh install", "#langBtn"],
      ["Recently used in Search", "recently used in search recent actions last picks again repeat ctrl k palette history top", "#palBtn"],
      ["Pinned actions in Search", "pinned actions in search pin favourite star keep on top always first ctrl k palette bookmark daily", "#palBtn"],
      ["App font choice", "app font typeface letters style serif rounded monospace reading accessibility text look change", "#uiFontRow359"],
      ["Downloads finished alert", "downloads finished alert notification batch done tell me away background tab queue bell", "#dlQAlertBtn355"],
      ["Alert at the end", "playback ended alert queue finished video ended notification tell me away background tab music bell", "#qEndAlertBtn355"],
      ["Tips: don't show again", "tips did you know turn off disable hide stop forever never show again settings dismiss card", "#tipCard"],
      ["Stats over local files", "local file stats resolution speed volume buffered time overlay playback mp4 own video numbers quality", "#statsBtn"],
      ["Repair offline app", "repair offline app saved copy missing icons page pwa cache refresh inspect files storage offline app repair", "#offlineRepair342"],
      ["Offline library pictures", "offline pictures prepare cache library covers thumbnails trip airplane images clear storage", "#offlinePics342"],
      ["Guest session", "guest session hand phone friend child borrow private history paused lists hidden protect library lend", "#guestBtn339"],
      ["Moments to note", "moments to note save moments list into note copy markers bookmarks write study revision lines", "#markNoteBtn339"],
      ["Loop count-in", "count in clicks beats before loop restarts a-b practice metronome get ready musician restart on beat drummer", "#abCountInRow338"],
      ["Auto-favourite after N plays", "auto favourite star automatically after plays replays loved often played mark repeated song", "#favAutoBtn338"],
      ["Add to many playlists", "add video to many several playlists at once keep picker open file song multiple lists batch", "#lhPlaylists"],
      ["Mini player time switch", "mini player time pill tap switch elapsed time left remaining dock small", "#playerDock"],
      ["Only rated in Recently watched", "only rated recently watched history filter stars rating starred liked best rated hide unrated find loved", "#histRatedBtn333"],
      ["Only rated in Watch later", "only rated watch later filter stars rating starred liked best rated hide unrated backlog", "#laterRatedBtn333"],
      ["Pick many in Continue watching", "continue watching pick many several bulk select queue remove drop unfinished started half watched tidy resume checkbox", "#contManyBtn333"],
      ["Pick many in a playlist", "playlist pick many several bulk select videos box queue remove move batch tidy course songs checkbox choose", "#plList"],
      ["Save lists as .m3u", "save favourites watch later recently watched m3u export download playlist file vlc kodi import other player music", "#favM3uBtn330"],
      ["Hide shorts in Watch later", "hide shorts watch later short clips minute filter clean backlog reel tiktok noise", "#laterShortsBtn330"],
      ["Pick many in favourites", "pick many favourites bulk select several choose queue remove playlist batch tidy starred list checkbox", "#favPickBtn328"],
      ["Subtitles on top", "subtitles on top own subtitle overlay position move top bottom burned in lyrics ticker covered strip", "#subTopBtn329"],
      ["Own subtitle size", "own subtitle size small medium large font bigger smaller overlay text readable subtitle size bigger make subtitles bigger bigger subtitles subtitle text bigger make the subtitles bigger", "#subSizeBtn329"],
      ["Find dead videos", "find dead removed deleted private unavailable videos library cleanup scan health check broken links gone favourites watch later playlists", "#deadChkBtn328"],
      ["Recently watched grouped by channel", "recently watched history group by channel creator folders sections tidy organise find channel everything from", "#histGroupBtn327"],
      ["Queue a playlist's unwatched", "queue unwatched playlist videos left unfinished course append after playing keep watching", "#lhPlaylists"],
      ["Queue top rated from a playlist", "queue top rated playlist 4 5 star stars best first course music evening rated", "#lhPlaylists"],
      ["Queue top rated from Watch later", "queue top rated watch later stars best rated backlog evening pick four five star", "#laterQueueTopBtn"],
      ["Unwatched time left on a playlist", "unwatched time left playlist length line hours minutes remaining course how much left to watch", "#lhPlaylists"],
      ["Sort Recently watched by rating", "sort history recently watched rating stars best rated order sort by rating", "#histSortRateBtn323"],
      ["Shuffle play unwatched", "shuffle play unwatched unseen fresh random favourites watch later backlog", "#favShufUnwBtn323"],
      ["Sort a playlist by most played", "sort playlist most played play count order arrange replays", "#lhPlaylists"],
      ["Mark a playlist as unwatched", "mark playlist unwatched reset watched fresh rewatch course again start over", "#lhPlaylists"],
      ["Sort favourites by rating", "sort favourites rating stars best rated first order arrange liked sort by rating", "#favSortRateBtn323"],
      ["Lock a backup with a passphrase", "lock backup passphrase encrypt protect private file unlock safe share", "#lockCard322"],
      ["Channel feed", "channel feed same channel creator auto next when queue runs out keep playing unwatched more from", "#qChanFeedBtn320"],
      ["Similar saved videos", "similar saved videos titles like this one related same topic words queue unwatched more like this", "#infoSimBtn320"],
      ["Keep a history row", "keep pin history row recently watched protect trim clear cap tidy stop removing keep forever", "#histList"],
      ["Save a moment from the mini player", "save moment mini player docked floating bookmark second chorus trick quote no typing quick mark", "#miniMark320"],
      ["A-B loop from the mini player", "a-b loop mini player docked floating repeat section chorus drill set a b clear", "#miniAb324"],
      ["Monthly data budget", "monthly data budget mobile plan limit gb alert warn crossed data saver estimate", "#dataBudRow320"],
      ["Forget the playing video", "forget this video completely wipe start fresh moments note resume position memories history clean", "#forgetVid281"],
      ["Split into even parts", "split video into even parts auto chapters moments part markers long lecture mix divide", "#splitRow281"],
      ["Rate right after finishing", "rate after finishing video ends quick stars favourite unrated prompt enjoyed", "#rateRow"],
      ["Watch later grouped by channel", "watch later group by channel creator folders sections tidy backlog organised", "#laterGroupBtn281"],
      ["Watch later fold", "watch later show all less fold long list 30 rows scroll heavy phone collapse expand", "#laterFoldBtn324"],
      ["Pick many in Watch later", "watch later pick many several bulk select queue playlist remove tidy backlog clean up", "#laterManyBtn332"],
      ["Archive picked in Watch later", "archive picked many bulk shelve park watch later tidy hide keep saved clean backlog move shelf", "#laterManyBtn332"],
      ["Pick many in the Archived shelf", "archive shelf pick many several bulk select restore bring back delete clean up tidy parked rows", "#archManyBtn392"],
      ["Copy the archived list", "archive shelf copy list parked videos clipboard titles links share export", "#archCopyBtn394"],
      ["Pick many in Recently watched", "recently watched history pick many several bulk select queue playlist remove tidy clean up", "#histManyBtn332"],
      ["Favourites grouped by channel", "favourites group by channel creator folders sections tidy organise songs lectures", "#favGroupBtn324"],
      ["Hold a row for quick actions", "hold press long press right click row quick actions play now play next add queue watch later favourite remove action sheet", "#library"],
      ["Channel intro skip", "channel intro skip theme song opening every episode podcast auto first seconds creator remember", "#chIntroRow280"],
      ["Unwatched badges", "unwatched badge count heading watch later favourites not seen left to watch how many backlog total time", "#unwLater280"],
      ["Remembered videos", "remembered videos per video memory speed volume rotation picture look ab loop intro outro forget clean manage list", "#vmemCard280"],
      ["Your own shortcut keys", "your own keys custom shortcut extra key rebind personal keyboard letter mute fullscreen loop next previous subtitles", "#xkRow280"],
      ["Your own speed key", "speed key shortcut cycle next step own custom keyboard your own keys faster slower wrap ceiling", "#xkRow280"],
      ["Your own sleep timer key", "sleep timer key shortcut custom keyboard your own keys minutes off step bed night", "#xkRow280"],
      ["Your own favourites key", "favourite key shortcut custom keyboard your own keys star save like current video heart", "#xkRow280"],
      ["Your own Watch later key", "watch later key shortcut custom keyboard your own keys save park current video backlog", "#xkRow280"],
      ["Your own play/pause key", "play pause key shortcut custom keyboard your own keys start stop resume video transport", "#xkRow280"],
      ["Enter jumps to the next subtitle match", "subtitle search next match enter keyboard jump lecture local file find word", "#lpSubSearchQ"],
      ["Remember the A-B loop", "remember ab loop per video save practice points restore pinned", "#abMemBtn278"],
      ["Remember the speed per video", "remember speed per video pin playback rate lecture music", "#speedMemBtn278"],
      ["Remember the rotation per video", "remember rotation per video sideways phone clip turned picture rotate memory", "#rotMemBtn279"],
      ["Remember the zoom per video", "remember zoom per video crop picture edges vertical clip phone memory", "#zoomMemBtn357"],
      ["Remember the picture look per video", "remember picture look per video brightness contrast colour tuning memory", "#picMemBtn279"],
      ["Rewind on resume choice", "rewind on resume choice seconds back half watched continue recap", "#rewBackRow279"],
      ["Sleep timer session recap", "sleep timer session recap summary minutes videos watched tonight good night", "#sleepVidsRow"],
      ["Stop when the queue finishes", "sleep timer stop when queue finishes bedtime queue left videos end", "#sleepQueueBtn279"],
      ["Practice loop repeat count", "practice loop repeat count local ab passes 2 3 5 10 stop itself", "#lpLoopCountRow278"],
      ["File info for local files", "file info local name size type length picture bitrate codec details", "#lpInfoBtn278"],
      ["Auto chapters for local files", "auto chapters local file split every 5 10 minutes even parts markers", "#lpChAutoRow278"],
      ["Save a clip", "cut save clip segment piece local video webm record capture download part between points", "#clipCut277"],
      ["Sleep timer stops ambient sound", "sleep timer stops ambient sound rain noise silence automatically night off", "#ambCard270"],
      ["Goodnight", "goodnight sleep timer ambient sound one tap bed night rain noise rest", "#goodnightBtn277"],
      ["Fill my break", "fill my break free minutes time budget queue unwatched watch later oldest first length fit batch break", "#fillBreak277"],
      ["Queue length filter", "skip long short videos queue length minutes filter auto next too long too short", "#lenCard268"],
      ["Check saved videos", "dead links removed private unavailable broken videos clean queue watch later favourites check", "#chkCard268"],
      ["Voice control", "voice commands speak say pause play next hands free microphone talk control hinglish ruko agla awaaz", "#voiceCard269"],
      ["Gujarati voice commands", "gujarati voice commands speak gu-IN roko chalavo aaglanu pachhalu avaj vadharo chup zadapi", "#voiceCard269"],
      ["Voice: sleep timer and full screen", "voice sleep timer minutes full screen hands free bed say speak command exit fullscreen", "#voiceCard269"],
      ["Privacy screen", "privacy hide screen boss key panic cover black blank shoulder surfing screen share public hide video quick", "#privCard269"],
      ["Shake to control", "shake phone next video play pause motion sensor accelerometer wet hands gesture skip", "#shakeCard269"],
      ["Queue snapshots", "save queue snapshot restore previous queue backup undo clear shuffle mood bring back list version", "#snapCard269"],
      ["Finish by", "finish by clock time deadline speed needed how fast watch before time left catch up end at", "#finishCard269"],
      ["Ambient sounds", "ambient sound white pink brown noise rain ocean sleep focus study relax background masking tinnitus calm", "#ambCard270"],
      ["Blocked channels", "block channel skip hide mute creator never play queue next unwanted", "#blockCard271"],
      ["Mouse wheel seek", "mouse wheel scroll seek bar scrub laptop desktop shift fine step", "#seek"],
      ["Cast to TV", "cast to tv chromecast android television big screen remote playback living room local file wifi", "#lpCastBtn"],
      ["Skip silence", "skip silence quiet pauses auto jump ahead lectures voice notes silent parts fast forward local file", "#lpSilBtn"],
      ["Loudness match", "loudness match auto volume leveling steady same loudness quiet loud files normalize playlist tracks local", "#lpLoudBtn"],
      ["Compare original channels", "compare original channels audio routing audition bypass original before after left right stereo sound hear original channels", "#crCompare543"],
      ["Compare sound effects", "compare sound effects original dry wet bypass all eq boost listen audition AB audio device file", "#soundCompare547"],
      ["Peak softener", "peak softener loud sudden peaks compressor final output clipping dynamics sound device file", "#peakSoftener547"],
      ["Stereo channel routing", "stereo channel routing swap left right both ears split language source broken ear headphones audio accessibility स्टीरियो સ્ટીરિયો", "#channelRoute543"],
      ["Auto PiP", "auto pip picture in picture floating window switch tab keep watching another app automatic local file mini window", "#lpAutoPipBtn539"],
      ["Skip a stuck queue video", "stuck slow loading not starting taking too long ready never starts skip next queue video dead frozen black screen watchdog bot sign in confirm", "#playerSkipBtn541"],
      ["Subtitle folder match", "subtitle batch folder match filenames local srt vtt languages", "#subtitleBatch276"],
      ["Audio sync delay", "audio sound sync delay milliseconds local lips early", "#audioSync276"],
      ["Local playlist exchange", "local playlist recipe export import restore relink json files order", "#localExchange276"],
      ["Browse media folder", "directory folder subfolders local media browser playlist recursive", "#folderBrowser276"],
      ["Listening cut list", "listening cut list remove quiet gaps silence nonquiet speech review clips itinerary review non-quiet clips", "#qmClips548"],
      ["Channel time offset", "channel time offset independent left right delay 1ms 5ms timing stereo audio अंतर અંતર", "#channelOffset567"],
      ["Right-channel polarity", "right-channel polarity invert sign reverse phase routed mono audio पोलैरिटी પોલારિટી", "#polarity559"],
      ["Mains-frequency notch", "mains-frequency notch mains hum 50Hz 60Hz notch narrow audio device recordings नॉच નૉચ", "#notch561"],
      ["Band-limited audition", "band-limited audition bandpass band pass 300 3400 hz narrow device audio listening बैंड બૅન્ડ", "#bandAudition570"],
      ["High-cut filter", "high-cut filter high cut lowpass low pass hiss treble 4kHz 8kHz 12kHz device audio हाई-कट હાઇ-કટ", "#highCut562"],
      ["Low-cut filter", "low-cut filter low cut low-cut highpass high pass rumble bass cutoff 20Hz 80Hz 120Hz local audio लो-कट લો-કટ", "#lowCut557"],
      ["Frozen RGB parade", "frozen rgb parade red green blue spatial channel waveform colour color परेड પરેડ", "#rgbParade569"],
      ["Frozen region statistics", "frozen region statistics rectangle rgb min mean max standard deviation spread colour color sampled क्षेत्र વિસ્તાર", "#regionStats568"],
      ["Frozen pixel probe", "frozen pixel probe rgb hex color colour sample coordinate X Y device video पिक्सेल પિક્સેલ", "#pixelProbe560"],
      ["Frozen scanline profile", "frozen scanline profile row rgb lines code value image horizontal sampled स्कैनलाइन સ્કૅનલાઇન", "#scanline566"],
      ["Frame pacing capture", "frame pacing capture expected display timing gap interval callback jitter video पेसिंग પેસિંગ", "#framePacing565"],
      ["Frame saturation map", "frame saturation map hsv chroma grayscale spatial colour color frozen video सैचुरेशन સૅચ્યુરેશન", "#saturation578"],
      ["RGB channel planes", "rgb channel planes grayscale red green blue spatial separate frozen video चैनल ચૅનલ", "#channelPlanes577"],
      ["Frame luma bands", "frame luma bands brightness code false colour color map spatial shadows highlights violet blue green yellow orange red frozen video लूमा લૂમા", "#lumaBands575"],
      ["Frozen edge map", "frozen edge map sobel gradient local brightness cutoff inspect video किनारा ધાર", "#edgeMap564"],
      ["Frame chroma scope", "frame chroma scope colour color distribution cb cr video vectorscope क्रोमा ક્રોમા", "#chromaScope563"],
      ["Frame luma waveform", "frame luma waveform spatial brightness monitor weighted rgb frozen video वेवफ़ॉर्म વેવફોર્મ", "#frameWaveform558"],
      ["Frame RGB histogram", "frame rgb histogram red green blue pixels distribution colour color levels sampled device video हिस्टोग्राम હિસ્ટોગ્રામ", "#frameHistogram556"],
      ["WAV reference gain match", "wav reference gain match gain-match preview reference gain rms match peak match common gain aggregate level prediction unverified गेन ગેઇન", "#wavSamples555"],
      ["WAV peak-headroom preview", "wav peak headroom preview wav peak-headroom preview sample peak normalize normalization common gain target prediction review हेडरूम હેડરૂમ", "#wavSamples555"],
      ["WAV comparison CSV", "wav comparison csv compare reference current delta difference export report spreadsheet unrounded precision peak rms dc तुलना સરખામણી", "#wavSamples555"],
      ["Portable WAV references", "portable wav references portable wav reference json save load import export numeric statistics baseline file संदर्भ फ़ाइलें સંદર્ભ ફાઇલો", "#wavSamples555"],
      ["WAV scan comparison", "wav scan comparison compare completed scans reference baseline snapshot summary statistics peak rms dc rate encoding संदर्भ तुलना સરખામણી સંદર્ભ", "#wavSamples555"],
      ["Save WAV sample CSV", "save wav sample csv spreadsheet excel export columns channels counts privacy original samples सीएसवी सार सेव करें સીએસવી સાર સેવ કરો", "#wavSamples555"],
      ["Copy WAV sample summary", "copy wav sample summary compact plain text clipboard original samples privacy counts peak rms dc सार कॉपी સાર કૉપી", "#wavSamples555"],
      ["Faster exact WAV analysis", "faster exact wav analysis sparse subset width performance antichain matching no skipped samples तेज जांच ઝડપી તપાસ", "#wavSamples555"],
      ["WAV paired stereo literal block-link geodesics", "wav paired stereo literal block-link geodesics shortest route multiplicity unique multiple ambiguous exact paths extra maximum diamond routes समूह मार्ग જૂથ માર્ગ", "#wavSamples555"],
      ["WAV paired stereo literal block-link medians", "wav paired stereo literal block-link medians antimedian transmission total finite distance component minimum maximum sum median centers समूह कुल दूरी જૂથ કુલ અંતર", "#wavSamples555"],
      ["WAV paired stereo literal block-link centers", "wav paired stereo literal block-link centers eccentricity finite component radius local central peripheral self centered isolated blocks समूह केंद्र જૂથ કેન્દ્ર", "#wavSamples555"],
      ["WAV paired stereo literal block-link distances", "wav paired stereo literal block-link distances shortest paths finite reachable disconnected pairs diameter diametral समूह दूरी જૂથ અંતર", "#wavSamples555"],
      ["WAV paired stereo literal simple block-link cycles", "wav paired stereo literal simple block-link cycles contracted graph components cycle rank cyclic regions isolated blocks समूह चक्र જૂથ ચક્ર", "#wavSamples555"],
      ["WAV paired stereo literal paired-cut block interfaces", "wav paired stereo literal paired-cut block interfaces single edge multi edge links multiplicity surplus crossing cover edges समूह जोड़ જૂથ જોડાણ", "#wavSamples555"],
      ["WAV paired stereo literal paired-cut block boundaries", "wav paired stereo literal paired-cut block boundaries internal edges crossing edges distinct block links isolated blocks neighbor count समूह सीमा જૂથ સીમા", "#wavSamples555"],
      ["WAV paired stereo literal paired-cut class blocks", "wav paired stereo literal paired-cut class blocks paired cut class blocks stable signatures singleton grouped classes components वर्ग समूह વર્ગ જૂથ", "#wavSamples555"],
      ["WAV paired stereo literal paired-edge cut exposure", "wav paired stereo literal paired-edge cut exposure paired edge cut exposure unique repeated stable always split multiplicity class pairs जोखिम જોખમ", "#wavSamples555"],
      ["WAV paired stereo literal paired-edge cut damage", "wav paired stereo literal paired-edge cut damage paired edge cut damage two-edge deletion connectivity fragment balanced class pairs कड़ी कट कડી કાપ", "#wavSamples555"],
      ["WAV paired stereo literal full-cycle edge locks", "wav paired stereo literal full-cycle edge locks full cycle space bridge signatures coordinates binary odd cycles कड़ी बंधन કડી બંધન", "#wavSamples555"],
      ["WAV paired stereo literal square-span edge locks", "wav paired stereo literal square-span edge locks square span edge locks cover edges signatures coordinates binary cycle cooccurrence कड़ी बंधन કડી બંધન", "#wavSamples555"],
      ["WAV paired stereo literal square dependency locks", "wav paired stereo literal square dependency locks signatures cooccurrence xor together series generators निर्भरता बंधन નિર્ભરતા બંધન", "#wavSamples555"],
      ["WAV paired stereo literal square dependency blocks", "wav paired stereo literal square dependency blocks xor minimal circuit essential exchangeable generators basis matroid निर्भरता खंड નિર્ભરતા ખંડ", "#wavSamples555"],
      ["WAV paired stereo literal nesting square span", "wav paired stereo literal nesting square span binary rank gf2 independent dependent cycles residual dimension basis चौकोर रैंक ચોરસ રૅન્ક", "#wavSamples555"],
      ["WAV paired stereo literal nesting square regions", "wav paired stereo literal nesting square regions clusters overlap shared edge class isolated connected four cycles चौकोर क्षेत्र ચોરસ વિસ્તાર", "#wavSamples555"],
      ["WAV paired stereo literal nesting square participation", "wav paired stereo literal nesting square participation exact four cycle count shared edge class maximum squares चौकोर चक्र ચોરસ ચક્ર", "#wavSamples555"],
      ["WAV paired stereo literal nesting shortest bypass bottlenecks", "wav paired stereo literal nesting shortest bypass bottlenecks mandatory unavoidable internal classes replacement paths shared shortest route bottleneck अनिवार्य अंदरूनी વર્ગ અવરોધ", "#wavSamples555"],
      ["WAV paired stereo literal nesting shortest bypass choices", "wav paired stereo literal nesting shortest bypass choices unique multiple equal shortest replacement paths alternate routes वैकल्पिक रास्ते વૈકલ્પિક રસ્તા", "#wavSamples555"],
      ["WAV paired stereo literal nesting edge cycles", "wav paired stereo literal nesting edge cycles edge girth through edge bridge alternate route square कड़ी चक्र કડી ચક્ર", "#wavSamples555"],
      ["WAV paired stereo literal nesting class cycles", "wav paired stereo literal nesting class cycles local girth through class on cycle off cycle square tails वर्ग चक्र વર્ગ ચક્ર", "#wavSamples555"],
      ["WAV paired stereo literal nesting girth", "wav paired stereo literal nesting girth shortest cycle cyclic acyclic even odd girth लघुतम चक्र લઘુતમ ચક્ર", "#wavSamples555"],
      ["WAV paired stereo literal nesting cores", "wav paired stereo literal nesting cores wav paired stereo literal nesting core threshold degeneracy peeling deepest k core कोर કોર", "#wavSamples555"],
      ["WAV paired stereo literal nesting parity", "wav paired stereo literal nesting parity bipartite odd cycle two color imbalance सम विषम સમ વિષમ", "#wavSamples555"],
      ["WAV paired stereo literal nesting block-cut forest", "wav paired stereo literal nesting block-cut forest wav paired stereo literal nesting block cut forest incidence leaves standalone fanout diameter वन વન", "#wavSamples555"],
      ["WAV paired stereo literal nesting separation impact", "wav paired stereo literal nesting separation impact pair loss bridge cut survivor fragments असर અસર", "#wavSamples555"],
      ["WAV paired stereo literal nesting vertex blocks", "wav paired stereo literal nesting vertex blocks biconnected dyads isolates memberships cut classes शीर्ष શિખર", "#wavSamples555"],
      ["WAV paired stereo literal nesting resilience", "wav paired stereo literal nesting resilience bridge cut articulation edge resilient blocks pairs मजबूती મજબૂતી", "#wavSamples555"],
      ["WAV paired stereo literal nesting distances", "wav paired stereo literal nesting distances diameter radius central peripheral hops center दूरी અંતર", "#wavSamples555"],
      ["WAV paired stereo literal window connectivity", "wav paired stereo literal window connectivity topology weak components isolates branching merging cycle rank जुड़ाव જોડાણ", "#wavSamples555"],
      ["WAV paired stereo literal window nesting", "wav paired stereo literal window nesting hierarchy classes covers branching outermost innermost पदानुक्रम પદાનુક્રમ", "#wavSamples555"],
      ["WAV paired stereo literal window containment", "wav paired stereo literal window containment equal nested crossing disjoint proper container contents समावेशन સમાવેશન", "#wavSamples555"],
      ["WAV paired stereo literal window intersections", "wav paired stereo literal window intersections overlap disjoint singleton rank span depth cluster साझा प्रतिच्छेद બારી છેદ", "#wavSamples555"],
      ["WAV paired stereo literal rank windows", "wav paired stereo literal rank windows earliest latest fixed flexible layer height occupancy slack शर्त स्तर खिड़की શરત સ્તર બારી", "#wavSamples555"],
      ["WAV paired stereo literal route redundancy", "wav paired stereo literal route redundancy unique multiple shortest alternative unavoidable intermediate bottleneck शर्त मार्ग विकल्प શરત માર્ગ વિકલ્પ", "#wavSamples555"],
      ["WAV paired stereo literal propagation routes", "wav paired stereo literal propagation routes shortest longest cover distance length slack multistep equal unequal शर्त मार्ग શરત માર્ગ", "#wavSamples555"],
      ["WAV paired stereo choice literal implications", "wav paired stereo choice literal implications selected omitted equivalence component condensation contrapositive closure sink chain विकल्प शर्त પસંદગી શરત", "#wavSamples555"],
      ["WAV paired stereo choice opposition", "wav paired stereo choice opposition exclusive collectively necessary exact-one component odd cycle nonbipartite conflict विकल्प विरोध પસંદગી વિરોધ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom optimum choice groups", "wav paired stereo atom-coatom optimum choice groups synchronized flexible conditional prerequisite cover chain topology विकल्प પસંદગી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom collective antichain triples", "wav paired stereo atom-coatom collective antichain triples three-way irreducible pair explained unavoidable exclusion width loss त्रय ત્રિપુટી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom antichain pair signatures", "wav paired stereo atom-coatom antichain pair signatures independent synchronized complementary flexible exclusive covering neither both स्वरूप સ્વરૂપ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom directional antichain choices", "wav paired stereo atom-coatom directional antichain choices ordered direction source target include exclude absent conditional implication width loss दिशा દિશા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom joint antichain avoidance", "wav paired stereo atom-coatom joint antichain avoidance exclusion omit unavoidable collective required union deletion width loss परिहार ટાળણી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom joint antichain pairs", "wav paired stereo atom-coatom joint antichain pairs compatible comparable incomparable optimum blocked constrained width loss penalty proof संयुक्त સંયુક્ત", "#wavSamples555"],
      ["WAV paired stereo atom-coatom maximum antichain membership", "wav paired stereo atom-coatom maximum antichain membership always sometimes never essential flexible excluded width deletion loss optional bundle सदस्यता સભ્યતા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom Hall choice width", "wav paired stereo atom-coatom hall choice width antichain incomparable minimum chain cover dilworth independent optional bundles चौड़ाई પહોળાઈ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom Hall bundle prerequisites", "wav paired stereo atom-coatom hall bundle prerequisites prerequisite direct transitive reduction hasse chain depth minimal maximal isolated proof पूर्वशर्त પૂર્વશરત", "#wavSamples555"],
      ["WAV paired stereo atom-coatom Hall proof dependencies", "wav paired stereo atom-coatom hall proof dependencies dependency implications optional coupled one-way independent bundle inseparable choices निर्भर નિર્ભર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom Hall witness flexibility", "wav paired stereo atom-coatom hall witness flexibility witnesses required optional excluded largest union intersection proof membership flexible जरूरी વૈકલ્પિક", "#wavSamples555"],
      ["WAV paired stereo atom-coatom Hall deficiency witnesses", "wav paired stereo atom-coatom hall deficiency witnesses witness canonical bottleneck neighborhood unmatched proof घाटा ખાધ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom triple exposure obstructions", "wav paired stereo atom-coatom triple exposure obstructions three pairwise compatible pair blocked higher order unmatched बाधा અવરોધ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom joint exposure compatibility", "wav paired stereo atom-coatom joint exposure compatibility compatible exclusive simultaneous unmatched candidates same role बेमेल બેજોડ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom matching copy saturation", "wav paired stereo atom-coatom matching copy saturation always sometimes never matched exposed essential vertex संतृप्ति સંતૃપ્તિ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom allowed matching regions", "wav paired stereo atom-coatom allowed matching regions balanced surplus deficiency unmatched independent factor components क्षेत्र પ્રદેશ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom matching edge membership", "wav paired stereo atom-coatom matching edge membership maximum required optional forbidden allowed alternating exchange किनारा ધાર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom cover membership", "wav paired stereo atom-coatom cover membership required optional excluded every some no minimum vertex cover सदस्यता સભ્યતા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom cover flexibility", "wav paired stereo atom-coatom cover flexibility minimum vertex cover independent role ranges matching optimal आवरण આવરણ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom edge resilience", "wav paired stereo atom-coatom edge resilience resilient blocks pair bridge deletion cycle connectivity सहनशीलતા सहनशीलता", "#wavSamples555"],
      ["WAV paired stereo atom-coatom edge disruption", "wav paired stereo atom-coatom edge disruption bridge impact endpoint squared cut किनारा ધાર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom pair disruption", "wav paired stereo atom-coatom pair disruption deletion articulation impact surviving connectivity विघटन વિઘટન", "#wavSamples555"],
      ["WAV paired stereo atom-coatom complement graph", "wav paired stereo atom-coatom complement graph missing adjacency clique triangle cycle rank पूरक પૂરક", "#wavSamples555"],
      ["WAV paired stereo atom-coatom line graph", "wav paired stereo atom-coatom line graph edge adjacency endpoint triangle rook लाइन લાઇન", "#wavSamples555"],
      ["WAV paired stereo atom-coatom distance moments", "wav paired stereo atom-coatom distance moments hyper Wiener squared degree eccentric transmission दूरी અંતર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom distance spectrum", "wav paired stereo atom-coatom distance spectrum shortest geodesic Wiener polarity unreachable दूरी અંતર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom degree moments", "wav paired stereo atom-coatom degree moments Zagreb forgotten hyper squared gap डिग्री ડિગ્રી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom eccentric indices", "wav paired stereo atom-coatom eccentric indices connectivity Zagreb eccentricity squared उत्केंद्रતા ઉત્કેન્દ્રતા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom distance balance", "wav paired stereo atom-coatom distance balance Szeged Mostar closer endpoints दूरी અંતર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom rooted forests", "wav paired stereo atom-coatom rooted forests matrix forest determinant exact roots रूटेड રૂટેડ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom spanning trees", "wav paired stereo atom-coatom spanning trees kirchhoff matrix tree determinant exact स्पैनिंग સ્પૅનિંગ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom binary rank", "wav paired stereo atom-coatom binary rank GF2 nullity independence xor बाइनरी બાઇનરી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom dominance", "wav paired stereo atom-coatom dominance proper neighborhood inclusion subset gap प्रभुत्व પ્રભુત્વ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom twins", "wav paired stereo atom-coatom twins false twins neighborhood classes isolated pairs जुड़वां જોડિયા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom induced paths", "wav paired stereo atom-coatom induced paths four copies P4 open chains chord closed प्रेरित પ્રેરિત", "#wavSamples555"],
      ["WAV paired stereo atom-coatom six-cycles", "wav paired stereo atom-coatom six-cycles length six simple cycles chords छह ચક્ર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom degeneracy", "wav paired stereo atom-coatom degeneracy shell deepest kcore forest डीजेनरेसी ડિજનરેસી", "#wavSamples555"],
      ["WAV paired stereo atom-coatom core", "wav paired stereo atom-coatom core two-core peel rounds retained degree two कोर કોર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom blocks", "wav paired stereo atom-coatom blocks biconnected bridge cyclic articulation membership ब्लॉक બ્લૉક", "#wavSamples555"],
      ["WAV paired stereo atom-coatom regularity", "wav paired stereo atom-coatom regularity biregular complete bipartite stars degree spread नियमितતા નિયમિતતા", "#wavSamples555"],
      ["WAV paired stereo atom-coatom rectangles", "wav paired stereo atom-coatom rectangles biclique four cycle common neighbors आयत લંબચોરસ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom distances", "wav paired stereo atom-coatom distances reachable pairs shortest path radius diameter दूरी અંતર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom girth", "wav paired stereo atom-coatom girth shortest cycle length forest four six चक्र ચક્ર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom articulation", "wav paired stereo atom-coatom articulation cut vertex copies deletion components कट કટ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom bridges", "wav paired stereo atom-coatom bridges support-order atom coatom critical edge nonbridge mixed components ब्रिज બ્રિજ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom cycles", "wav paired stereo atom-coatom cycles support-order atom coatom incidence cycle rank forest acyclic cyclic components चक्र ચક્ર", "#wavSamples555"],
      ["WAV paired stereo atom-coatom matching", "wav paired stereo atom-coatom matching support-order atom coatom pairing saturation deficit perfect shortfall मिलान મેળ", "#wavSamples555"],
      ["WAV paired stereo atom-coatom incidence", "wav paired stereo atom-coatom incidence support-order atom coatom incidence bipartite components isolated edges संबंध સંબંધ", "#wavSamples555"],
      ["WAV paired stereo support-order endpoint reconstruction", "wav paired stereo support-order endpoint reconstruction atom union coatom intersection missing extra पुनर्निर्माण પુનર્નિર્માણ", "#wavSamples555"],
      ["WAV paired stereo support-order interval size-parity balance", "wav paired stereo support-order interval size-parity balance even odd offsets imbalance सम विषम સમ વિષમ", "#wavSamples555"],
      ["WAV paired stereo support-order interval Sperner check", "wav paired stereo support-order interval sperner check antichain width largest size layer excess स्पेर्नर સ્પેર્નર", "#wavSamples555"],
      ["WAV paired stereo support-order layer matchings", "wav paired stereo support-order layer matchings adjacent subset links Hall saturation deficit मिलान મેળ", "#wavSamples555"],
      ["WAV paired stereo support-order layer log-concavity", "wav paired stereo support-order layer log-concavity gap-free adjacent squared counts deficit अवतलता અંતર્મુખતા", "#wavSamples555"],
      ["WAV paired stereo support-order interval layer shape", "wav paired stereo support-order interval layer shape mirrored symmetry unimodal counts आकार કદ", "#wavSamples555"],
      ["WAV paired stereo support-order subset completeness", "wav paired stereo support-order subset completeness exact missing interior subsets आकार કદ", "#wavSamples555"],
      ["WAV paired stereo support-order relative complements", "wav paired stereo support-order relative complements exact intersection union paired missing partners पूरक પૂરક", "#wavSamples555"],
      ["WAV paired stereo support-order cardinality coverage", "wav paired stereo support-order cardinality coverage size missing levels span skipping links आकार કદ", "#wavSamples555"],
      ["WAV paired stereo support-order interval checkpoints", "wav paired stereo support-order interval checkpoints mandatory bypassable interior forced पड़ाव પડાવ", "#wavSamples555"],
      ["WAV paired stereo support-order open-interval connectivity", "wav paired stereo support-order open-interval connectivity wav paired stereo support-order open interval connectivity interior connected disconnected components खुले જોડાણ", "#wavSamples555"],
      ["WAV paired stereo support-order interval grading", "wav paired stereo support-order interval grading equal mixed saturated route lengths spread श्रेणी શ્રેણી", "#wavSamples555"],
      ["WAV paired stereo support-order Mobius intervals", "wav paired stereo support-order mobius intervals incidence cancellation signed coefficients मोबियस મોબિયસ", "#wavSamples555"],
      ["WAV paired stereo support intersection and union closure", "wav paired stereo support intersection and union closure deficits missing distinct प्रतिच्छेद છેદ", "#wavSamples555"],
      ["WAV paired stereo support meet and join bounds", "wav paired stereo support meet and join bounds lattice greatest lower least upper competing missing सीमा સીમા", "#wavSamples555"],
      ["WAV paired stereo maximal support-chain routes", "wav paired stereo maximal support-chain routes maximal chains mandatory shortest longest paths शृंखला સાંકળ", "#wavSamples555"],
      ["WAV paired stereo immediate support-inclusion structure", "wav paired stereo immediate support-inclusion structure hasse cover relations branching merging transitive reduction प्रत्यक्ष સીધી", "#wavSamples555"],
      ["WAV paired stereo support-inclusion hierarchy", "wav paired stereo support-inclusion hierarchy poset chain antichain dilworth width height subset पदानुक्रम વંશક્રમ", "#wavSamples555"],
      ["WAV paired stereo conditional-profile support consensus", "wav paired stereo conditional-profile support consensus common union exclusive strict majority coverage सहमति સહમતિ", "#wavSamples555"],
      ["WAV paired stereo representative support profiles", "wav paired stereo representative support profiles medoid central jaccard exact rational ties प्रतिनिधि પ્રતિનિધિ", "#wavSamples555"],
      ["WAV paired stereo conditional-profile Jaccard support distance", "wav paired stereo conditional-profile jaccard support distance intersection union set overlap सपोर्ट સપોર્ટ", "#wavSamples555"],
      ["WAV paired stereo conditional-profile support relations", "wav paired stereo conditional-profile support relations subset containment proper nesting disjoint incomparable समान સપોર્ટ", "#wavSamples555"],
      ["WAV paired stereo conditional-profile equivalence classes", "wav paired stereo conditional-profile equivalence classes exact proportional gcd distinct shapes entropy effective समतुल्य સમકક્ષ", "#wavSamples555"],
      ["WAV paired stereo conditional-profile information divergence", "wav paired stereo conditional-profile information divergence jensen shannon entropy kl bits सूचना માહિતી", "#wavSamples555"],
      ["WAV paired stereo conditional-profile triangular discrimination", "wav paired stereo conditional-profile triangular discrimination normalized symmetric chi square probability relative त्रिकोणीय ત્રિકોણીય", "#wavSamples555"],
      ["WAV paired stereo conditional-profile squared Hellinger distance", "wav paired stereo conditional-profile squared hellinger distance bhattacharyya affinity probability square root हेलिंगर હેલિંગર", "#wavSamples555"],
      ["WAV paired stereo conditional-profile stochastic order", "wav paired stereo conditional-profile stochastic order dominance crossing cdf cumulative identical संभाव्य સંભાવ્ય", "#wavSamples555"],
      ["WAV paired stereo conditional-profile CDF gap", "wav paired stereo conditional-profile cdf gap kolmogorov maximum cumulative threshold witness अंतर તફાવત", "#wavSamples555"],
      ["WAV paired stereo conditional-profile transport", "wav paired stereo conditional-profile transport wasserstein earth mover cumulative ordered bin distance परिवहन પરિવહન", "#wavSamples555"],
      ["WAV paired stereo profile total variation", "wav paired stereo profile total variation conditional L1 distance disjoint कुल विविधता કુલ વિવિધતા", "#wavSamples555"],
      ["WAV paired stereo bin-profile cosine similarity", "wav paired stereo bin-profile cosine similarity shared neighbor count profiles कोसाइन કોસાઇન", "#wavSamples555"],
      ["WAV paired stereo two-step return probability", "wav paired stereo two-step return probability random walk weighted graph वापसी વાપસી", "#wavSamples555"],
      ["WAV paired stereo support effective neighbors", "wav paired stereo support effective neighbors inverse simpson concentration conditional diversity participation graph पड़ोसी પડોશી", "#wavSamples555"],
      ["WAV paired stereo support strength mixing", "wav paired stereo support strength mixing weighted marginal endpoint correlation assortativity mass graph भार વજન", "#wavSamples555"],
      ["WAV paired stereo support widest paths", "wav paired stereo support widest paths max-min bottleneck capacity floyd warshall graph बाधा અવરોધ", "#wavSamples555"],
      ["WAV paired stereo support connectivity cutoff", "wav paired stereo support connectivity cutoff maximum spanning forest kruskal threshold count bottleneck graph कटऑफ કટઓફ", "#wavSamples555"],
      ["WAV paired stereo support minimum sample-mass cut", "wav paired stereo support minimum sample-mass cut weighted capacity frequency partition witness graph भार વજન", "#wavSamples555"],
      ["WAV paired stereo support minimum edge cut", "wav paired stereo support minimum edge cut connectivity partition witness crossing cells graph न्यूनतम કટ", "#wavSamples555"],
      ["WAV paired stereo support degree mixing", "wav paired stereo support degree mixing assortativity endpoint correlation neighbors hub graph डिग्री ઘાત", "#wavSamples555"],
      ["WAV paired stereo support vertex cover", "wav paired stereo support vertex cover minimum bins independent set witness indices graph शीर्ष આવરણ", "#wavSamples555"],
      ["WAV paired stereo support edge trails", "wav paired stereo support edge trails euler circuit open closed odd degree minimum covering graph ट्रेल ટ્રેલ", "#wavSamples555"],
      ["WAV paired stereo support rectangles", "wav paired stereo support rectangles four cycles common neighbors density union mass squares graph आयत લંબચોરસ", "#wavSamples555"],
      ["WAV paired stereo support centers", "wav paired stereo support centers eccentricity radius peripheral component central graph केंद्र કેન્દ્ર", "#wavSamples555"],
      ["WAV paired stereo support path lengths", "wav paired stereo support path lengths shortest distance diameter reachable unreachable mean graph पथ માર્ગ", "#wavSamples555"],
      ["WAV paired stereo support matching", "wav paired stereo support matching maximum bipartite unmatched edge cover cardinality मिलान મેળવણી", "#wavSamples555"],
      ["WAV paired stereo support two-core", "wav paired stereo support two-core 2-core leaf peeling pruning survivors rounds कोर કોર", "#wavSamples555"],
      ["WAV paired stereo support cut vertices", "wav paired stereo support cut vertices articulation fragments removal topology कट કટ", "#wavSamples555"],
      ["WAV paired stereo support bridges", "wav paired stereo support bridges bridge bottleneck degree leaves neighbors alternate path ब्रिज બ્રિજ", "#wavSamples555"],
      ["WAV paired stereo support graph", "wav paired stereo support graph bipartite connected components cycles edges vertices mass सपोर्ट ગ્રાફ", "#wavSamples555"],
      ["WAV paired stereo interquartile intervals", "wav paired stereo interquartile intervals interval quartiles iqr conditional central fitted width coverage collapsed q25 q75 अंतराल અંતરાલ", "#wavSamples555"],
      ["WAV paired stereo median error reduction", "wav paired stereo median error reduction absolute mae loss baseline fitted lower median plateau direction माध्यिका મધ્યક", "#wavSamples555"],
      ["WAV paired stereo correlation ratio", "wav paired stereo correlation ratio eta squared conditional mean variance between within nonlinear explained direction अनुपात ગુણોત્તર", "#wavSamples555"],
      ["WAV paired stereo midrank correlation", "wav paired stereo midrank correlation spearman rho average ranks normalized covariance variance tied bins मध्य મધ્ય", "#wavSamples555"],
      ["WAV paired stereo rank concordance", "wav paired stereo rank concordance concordant discordant kendall tau-b ordinal bin ties comparison सहमति સહમતિ", "#wavSamples555"],
      ["WAV paired stereo independence residuals", "wav paired stereo independence residuals residual product marginal total variation observed expected cells स्वतंत्रता સ્વતંત્રતા", "#wavSamples555"],
      ["WAV paired stereo exchange symmetry", "wav paired stereo exchange symmetry transpose mirrored cells total variation channel swap सममिति સમમિતિ", "#wavSamples555"],
      ["WAV paired stereo modal mapping", "wav paired stereo modal mapping target source best match baseline asymmetric direction बहुलक બહુલક", "#wavSamples555"],
      ["WAV paired stereo density coverage", "wav paired stereo density coverage target percent mass cutoff tied minimal cells घनत्व ઘનતા", "#wavSamples555"],
      ["WAV paired stereo collision concentration", "wav paired stereo collision concentration renyi simpson effective occupied cells diversity replacement टक्कर અથડામણ", "#wavSamples555"],
      ["WAV paired stereo bin persistence", "wav paired stereo bin persistence runs plateau consecutive joint cell original निरंतरता સાતત્ય", "#wavSamples555"],
      ["WAV paired stereo bin inspector", "wav paired stereo bin inspector joint heatmap conditional probability cells rows columns original जोड़ी જોડાયેલી", "#wavSamples555"],
      ["WAV paired stereo information", "wav paired stereo information joint histogram mutual information conditional entropy simultaneous dependence original पारस्परिक પરસ્પર", "#wavSamples555"],
      ["WAV stereo histogram information", "wav stereo histogram information jensen shannon divergence entropy mixture probability distance original सूचना માહિતી", "#wavSamples555"],
      ["WAV stereo histogram transport", "wav stereo histogram transport wasserstein earth mover cumulative area amplitude distance mean shift distribution original परिवहन પરિવહન", "#wavSamples555"],
      ["WAV stereo cumulative histogram gap", "wav stereo cumulative histogram gap cdf cutoff signed amplitude distribution boundary original संचयी સંચિત", "#wavSamples555"],
      ["WAV stereo histogram overlap", "wav stereo histogram overlap total variation distance distribution signed amplitude original ओवरलैप ઓવરલૅપ", "#wavSamples555"],
      ["WAV percentile bin bounds", "wav percentile bin bounds nearest rank median quantile signed amplitude original पर्सेंटाइल પર્સેન્ટાઇલ", "#wavSamples555"],
      ["WAV byte-lane distribution", "wav byte-lane distribution channel position entropy original stored बाइट लेन બાઇટ લેન", "#wavSamples555"],
      ["WAV byte Hamming profile", "wav byte hamming profile xor population count bit differences adjacent encoded हैमिंग હૅમિંગ", "#wavSamples555"],
      ["WAV payload byte runs", "wav payload byte runs adjacent equal changed longest offset encoded original बाइट रन બાઇટ રન", "#wavSamples555"],
      ["WAV payload byte distribution", "wav payload byte distribution entropy shannon histogram frequency original एंट्रॉपी એન્ટ્રોપી", "#wavSamples555"],
      ["WAV data payload CRC-32", "wav data payload crc-32 checksum iso-hdlc bytes metadata original चेकसम ચેકસમ", "#wavSamples555"],
      ["WAV magnitude second differences", "wav magnitude second differences absolute triple curvature rms peak original दूसरा બીજો", "#wavSamples555"],
      ["WAV magnitude-weighted timing", "wav magnitude-weighted timing absolute centroid temporal center spread frame seconds original भारित ભારિત", "#wavSamples555"],
      ["WAV lag-one magnitude correlation", "wav lag-one magnitude correlation adjacent absolute pearson previous current pair finite original सहसंबंध સહસંબંધ", "#wavSamples555"],
      ["WAV stereo magnitude correlation", "wav stereo magnitude correlation absolute centered pearson mean deviation finite original सहसंबंध સહસંબંધ", "#wavSamples555"],
      ["WAV stereo dominance transitions", "wav stereo dominance transitions magnitude absolute left right equal adjacent ordered matrix original प्रधानता પ્રભુત્વ", "#wavSamples555"],
      ["WAV stereo dominance runs", "wav stereo dominance runs magnitude absolute left right equal consecutive longest original प्रधानता પ્રભુત્વ", "#wavSamples555"],
      ["WAV magnitude turning points", "wav magnitude turning points absolute local peak trough strict middle original परिमाण પરિમાણ", "#wavSamples555"],
      ["WAV magnitude trend runs", "wav magnitude trend runs absolute consecutive rise fall longest original परिमाण પરિમાણ", "#wavSamples555"],
      ["WAV magnitude steps", "wav magnitude steps absolute adjacent rise fall unchanged original परिमाण પરિમાણ", "#wavSamples555"],
      ["WAV stereo magnitude dominance", "wav stereo magnitude dominance absolute left right greater equal gap aligned original परिमाण પરિમાણ", "#wavSamples555"],
      ["WAV stereo sign coincidence", "wav stereo sign coincidence matrix aligned left right positive zero negative original मिलान મેળ", "#wavSamples555"],
      ["WAV polarity runs", "wav polarity runs positive negative sign streaks longest tied bounds original ध्रुवता ધ્રુવતા", "#wavSamples555"],
      ["WAV sample second differences", "wav sample second differences curvature consecutive finite triples original दूसरा બીજો", "#wavSamples555"],
      ["WAV sign-transition matrix", "wav sign-transition matrix wav sign transition matrix ordered positive zero negative adjacent pairs चिह्न ચિહ્ન", "#wavSamples555"],
      ["WAV non-finite sample runs", "wav non-finite sample runs invalid NaN infinity longest bounds leading trailing original गैर-सीमित અમર્યાદિત", "#wavSamples555"],
      ["WAV cue marker directory", "wav cue marker directory metadata RIFF sample offset reference raw records क्यू ક્યૂ", "#wavSamples555"],
      ["WAV polarity energy", "wav polarity energy positive negative squared sample share asymmetry original ध्रुवता ધ્રુવતા", "#wavSamples555"],
      ["WAV sample slope runs", "wav sample slope runs rising falling equal adjacent steps monotonic original ढलान ઢાળ", "#wavSamples555"],
      ["WAV sample turning points", "wav sample turning points strict local peaks troughs consecutive finite triples original मोड़ વળાંક", "#wavSamples555"],
      ["WAV stereo energy balance", "wav stereo energy balance left right share percent rms ratio db aligned pair original ऊर्जा ઊર્જા", "#wavSamples555"],
      ["WAV distribution shape", "wav distribution shape population standard deviation moment skewness excess kurtosis original samples वितरण વિતરણ", "#wavSamples555"],
      ["WAV rectified magnitude", "wav rectified magnitude mean absolute sample value form factor rms amplitude original परिमाण પરિમાણ", "#wavSamples555"],
      ["WAV lag-one correlation", "wav lag-one correlation wav lag one correlation adjacent sample correlation pearson centered original successive frame अंतर અંતર", "#wavSamples555"],
      ["WAV energy timing", "wav energy timing squared amplitude weighted center spread temporal centroid standard deviation original samples ऊर्जा ઊર્જા", "#wavSamples555"],
      ["WAV float representation classes", "wav float representation classes ieee 754 subnormal normal positive negative signed zero exponent fraction वर्ग વર્ગ", "#wavSamples555"],
      ["WAV centered stereo correlation", "wav centered stereo correlation pearson centered covariance mean removed dc original stereo केंद्रित કેન્દ્રિત", "#wavSamples555"],
      ["WAV time-window statistics", "wav time-window statistics wav time window statistics rms dc peak timeline chunks समय સમય", "#wavSamples555"],
      ["WAV opening sample probe", "wav opening sample probe first 16 frames bytes hex offset normalized sample शुरुआती શરૂઆત", "#wavSamples555"],
      ["WAV repeated-value runs", "wav repeated-value runs wav repeated value runs equal identical consecutive samples constant plateau दोहराए પુનરાવર્તિત", "#wavSamples555"],
      ["WAV PCM bit activity", "wav pcm bit activity stored bits integer ones zeros least significant sign precision बिट બિટ", "#wavSamples555"],
      ["WAV RIFF chunk map", "wav riff chunk map directory layout offsets payload header padding bytes structure मानचित्र નકશો", "#wavSamples555"],
      ["WAV non-finite sample locator", "wav non-finite sample locator nan infinity invalid first index original float positions अनंत અનંત", "#wavSamples555"],
      ["WAV stereo pair comparison", "wav stereo pair comparison equal opposite samples left right first difference identical exact तुलना સરખામણી", "#wavSamples555"],
      ["WAV signed sample range", "wav signed sample range minimum maximum extrema peak-to-peak span bounds original samples सीमा સીમા", "#wavSamples555"],
      ["WAV exact-zero runs", "wav exact-zero runs digital zeros consecutive leading trailing longest samples bounds शून्य શૂન્ય", "#wavSamples555"],
      ["WAV sample steps", "wav sample steps adjacent differences largest jump delta original finite pairs rms mean index time अंतर તફાવત", "#wavSamples555"],
      ["WAV peak locator", "wav peak locator first maximum magnitude sample position index time signed value ties original पीक પીક", "#wavSamples555"],
      ["WAV mono fold-down statistics", "wav mono fold-down statistics wav mono fold down statistics mid side original stereo sum difference rms peak mix मोनो મોનો", "#wavSamples555"],
      ["WAV polarity statistics", "wav polarity statistics positive negative exact zero strict sign changes crossings adjacent original samples ध्रुवता ધ્રુવતા", "#wavSamples555"],
      ["WAV sample histogram", "wav sample histogram amplitude value distribution bins signed PCM float original stereo samples हिस्टोग्राम હિસ્ટોગ્રામ", "#wavSamples555"],
      ["WAV limit-run map", "wav limit-run map wav limit run map consecutive samples digital clipping endpoints sustained PCM float original scan सीमा મર્યાદા", "#wavSamples555"],
      ["WAV sample inspector", "wav sample inspector statistics dc offset crest factor sample peak rms digital limit PCM float WAV सैंपल સૅમ્પલ", "#wavSamples555"],
      ["Headphone crossfeed", "headphone crossfeed cross feed blend hard panned stereo ears filter local audio हेडफ़ोन હેડફોન", "#crossfeed554"],
      ["Stereo scope", "stereo scope stereo phase correlation phase vectorscope goniometer left right channels rms peak mono cancellation स्टीरियो સ્ટીરિયો", "#stereoScope553"],
      ["Container map", "container map original media structure header WAV RIFF fmt chunks mp4 header wav header m4a mov ftyp boxes offsets truncated malformed bytes inspect कंटेनर કન્ટેનર", "#containerMap552"],
      ["File integrity", "file integrity fingerprint checksum SHA256 sha-256 expected digest compare files identical local original device hash फ़ाइल जांच ફાઇલ તપાસ", "#fileIntegrity551"],
      ["Sound spectrogram", "sound spectrogram spectrum frequencies frequency FFT waterfall inspect freeze PNG audio local device आवाज़ स्पेक्ट्रोग्राम અવાજ સ્પેક્ટ્રોગ્રામ", "#spectrogram550"],
      ["Choose excerpt attenuation", "choose excerpt attenuation reduce output final gain level minus6 minus12 audio wav घटाव ઘટાડો", "#exAttenuation790"],
      ["Choose cubed-gain excerpt fade", "choose cubed-gain excerpt fade cubic power curve wav घन घન", "#exFadeCurve788"],
      ["Choose square-root-gain excerpt fade", "choose square-root-gain excerpt fade sqrt root curve wav वर्गमूल વર્ગમૂળ", "#exFadeCurve788"],
      ["Reset excerpt processing", "reset excerpt processing defaults range wav रीसेट રીસેટ", "#exReset800"],
      ["Center excerpt at current time", "center excerpt playhead current time range बीच મધ્ય", "#exCenter801"],
      ["Move excerpt earlier", "move excerpt earlier previous range पहले પહેલાં", "#exEarlier802"],
      ["Move excerpt later", "move excerpt later next range आगे પછી", "#exLater802"],
      ["Choose 1-second excerpt", "choose 1 second excerpt duration range अवधि અવધિ", "#exDuration1_803"],
      ["Choose 5-second excerpt", "choose 5 second excerpt duration range अवधि અવધિ", "#exDuration5_803"],
      ["Choose 10-second excerpt", "choose 10 second excerpt duration range अवधि અવધિ", "#exDuration10_803"],
      ["Move excerpt to file start", "excerpt file start beginning align शुरुआत શરૂઆત", "#exAlignStart805"],
      ["Move excerpt to file end", "excerpt file end ending align अंत અંત", "#exAlignEnd805"],
      ["Trim 0.1 seconds from excerpt start", "excerpt trim start tenth shorten काटें કાપો", "#exTrimStart806"],
      ["Trim 0.1 seconds from excerpt end", "excerpt trim end tenth shorten काटें કાપો", "#exTrimEnd806"],
      ["Extend excerpt start by 0.1 seconds", "excerpt extend start tenth grow बढ़ाएँ વધારો", "#exExtendStart807"],
      ["Extend excerpt end by 0.1 seconds", "excerpt extend end tenth grow बढ़ाएँ વધારો", "#exExtendEnd807"],
      ["Selected duration", "excerpt duration measurement frame estimate range अवधि અવધિ", "#exMeasure808"],
      ["Seek to excerpt start", "excerpt seek start playhead शुरुआत શરૂઆત", "#exSeekStart809"],
      ["Seek to excerpt end", "excerpt seek end playhead अंत અંત", "#exSeekEnd809"],
      ["Remember excerpt range", "excerpt range remember save session याद યાદ", "#exRemember810"],
      ["Redo excerpt range edit", "excerpt redo next history range restore दोबारा ફરી", "#exRedo831"],
      ["Forget excerpt edit history", "excerpt clear forget undo redo history भूल ભૂલી", "#exForgetHistory832"],
      ["Restore last valid excerpt range", "excerpt recover invalid draft latest valid restore सीमा મર્યાદા", "#exRecover836"],
      ["Select entire short file", "excerpt whole full entire short file zero duration सीमा આખી", "#exWhole837"],
      ["Redo automatic timestamp draft change", "excerpt timestamp draft redo reapply automatic फिर ફરી", "#exTimestampRedo856"],
      ["Undo automatic timestamp draft change", "excerpt timestamp draft undo recover automatic fill mark reorder move वापस પાછું", "#exTimestampUndo855"],
      ["Explain playhead offset availability", "excerpt offset playhead boundary distance unavailable zero invalid reason feedback दूरी અંતર", "#exTimestampPlayheadDistanceIssues889"],
      ["Preview draft distances to playhead", "excerpt offset preview playhead draft boundary distances start end पूर्वावलोकन અંતર", "#exTimestampPlayheadDistances888"],
      ["Copy offset from draft end to playhead", "excerpt offset copy distance playhead draft end signed seconds अंत અંત", "#exTimestampEndPlayheadOffset887"],
      ["Copy offset from draft start to playhead", "excerpt offset copy distance playhead draft start signed seconds दूरी અંતર", "#exTimestampPlayheadOffset886"],
      ["Preview reversed draft offset", "excerpt offset reverse preview opposite edge candidate draft पूर्वावलोकन પૂર્વદર્શન", "#exTimestampReversePreview885"],
      ["Reverse draft offset direction", "excerpt offset reverse sign direction positive negative draft only उलटा દિશા", "#exTimestampReverseOffset884"],
      ["Shift timestamp drafts with Enter", "excerpt timestamp offset keyboard enter shift draft only not apply shortcut अवधि સમય", "#exTimestampOffset859"],
      ["Stage draft duration with Enter", "excerpt timestamp duration keyboard enter stage only not apply shortcut अवधि સમય", "#exTimestampDuration860"],
      ["Explain fixed midpoint duration limits", "excerpt selected remembered midpoint duration unavailable reason edge invalid feedback अवधि સીમા", "#exTimestampFixedIssue881"],
      ["Preview selection and memory centered drafts", "excerpt timestamp selected remembered midpoint duration candidate compare preview not staged अवधि સમય", "#exTimestampAnchoredPreview880"],
      ["Center draft duration on remembered range", "excerpt remembered range midpoint duration timestamp draft center memory anchor अवधि સમય", "#exTimestampRememberedMidpoint879"],
      ["Center draft duration on selected range", "excerpt selected range midpoint duration timestamp draft center anchor invalid drafts अवधि સમય", "#exTimestampSelectedMidpoint878"],
      ["Midpoint duration edge feedback", "excerpt timestamp midpoint duration unavailable error start end edges feedback reason अवधि સમય", "#exTimestampMidpointIssue877"],
      ["Preview midpoint-anchored draft duration", "excerpt timestamp draft midpoint duration resize preview before stage अवधि સમય", "#exTimestampMidpointPreview876"],
      ["Set duration around draft midpoint", "excerpt timestamp draft midpoint resize duration centered middle keep anchor अवधि સમય", "#exTimestampMidpointDuration875"],
      ["Preview reusable range durations", "excerpt selected remembered draft duration sources compare preview length reuse अवधि સમય", "#exTimestampDurationSources874"],
      ["Copy remembered range duration", "excerpt remembered saved range duration copy reuse invalid selection timestamp drafts अवधि સમય", "#exTimestampRememberedDuration873"],
      ["Copy selected range duration", "excerpt selected current range duration length copy reuse invalid timestamp drafts अवधि સમય", "#exTimestampSelectionDuration872"],
      ["Timestamp draft no-change protection", "excerpt timestamp same equal preserve formatting undo redo no change protection मसौदा બચાવો", "#exTimestampStatus839"],
      ["Preview playhead draft durations", "excerpt duration preview start end center playhead before stage अवधि પૂર્વાવલોકન", "#exTimestampDuration860"],
      ["End draft duration at playhead", "excerpt explicit duration end playhead timestamp drafts invalid ending अंत અંત", "#exTimestampDurationEndingAtPlayhead869"],
      ["Start draft duration at playhead", "excerpt explicit duration start playhead timestamp drafts invalid new शुरुआत શરૂઆત", "#exTimestampDurationAtPlayhead868"],
      ["Center draft duration at playhead", "excerpt explicit duration center playhead timestamp drafts invalid midpoint अवधि કેન્દ્ર", "#exTimestampCenteredDuration867"],
      ["Preview anchored draft durations", "excerpt duration preview proposed start end anchor before stage अवधि પૂર્વાવલોકન", "#exTimestampDuration860"],
      ["Preview timestamp draft offset", "excerpt offset preview proposed timestamp before stage duration बदलाव પૂર્વાવલોકન", "#exTimestampOffset859"],
      ["Draft offset input help", "excerpt timestamp offset invalid reason file edge earlier later help बदलाव મદદ", "#exTimestampOffset859"],
      ["Draft duration input help", "excerpt timestamp duration invalid reason format seconds help अवधि મદદ", "#exTimestampDuration860"],
      ["Copy timestamp draft duration", "excerpt timestamp draft duration copy reuse अवधि કૉપી", "#exTimestampCopyDuration862"],
      ["Set draft duration from end", "excerpt timestamp draft duration seconds start end backwards अंत અંત", "#exTimestampEndDuration861"],
      ["Set timestamp draft duration", "excerpt timestamp draft duration seconds end अवधि અવધિ", "#exTimestampSetDuration860"],
      ["Shift timestamp drafts", "excerpt timestamp drafts shift offset seconds earlier later समय ખસેડો", "#exTimestampShift859"],
      ["Center timestamp drafts at playhead", "excerpt timestamp drafts center middle playhead keep duration बीच મધ્ય", "#exTimestampCenterAtPlayhead858"],
      ["End timestamp drafts at playhead", "excerpt timestamp drafts end playhead keep duration समाप्त પૂરા", "#exTimestampEndAtPlayhead857"],
      ["Start timestamp drafts at playhead", "excerpt timestamp drafts move playhead start keep duration समय સમય", "#exTimestampAtPlayhead854"],
      ["Put timestamp drafts in order", "excerpt timestamp draft reversed order swap boundaries उल्टा ઊલટું", "#exTimestampOrder853"],
      ["Fill timestamp drafts from remembered range", "excerpt timestamp draft remembered range fill copy saved याद યાદ", "#exTimestampMemory852"],
      ["Seek to timestamp draft midpoint", "seek timestamp draft midpoint middle center unapplied मध्य મધ્ય", "#exTimestampSeekMiddle851"],
      ["Compare excerpt drafts with selection", "excerpt timestamp draft compare difference unapplied selected range समय સમય", "#exTimestampCompare850"],
      ["Copy playhead to excerpt timestamp drafts", "excerpt timestamp draft copy playhead mark boundary start end समय સમય copy playhead to draft start", "#exTimestampMarkStart848"],
      ["Audition last valid range midpoint", "excerpt undo redo history midpoint center audition seek मध्य મધ્ય seek to last valid range midpoint", "#exSeekRecoveryMid904"],
      ["Copy last valid range duration", "excerpt previous undo history duration copy seconds independent अवधि સમય", "#exTimestampRecoveryDuration903"],
      ["Seek to last valid excerpt boundaries", "excerpt previous undo history seek audition start end playback boundary आखिरी मान्य છેલ્લી માન્ય seek to last valid range start", "#exSeekRecoveryStart902"],
      ["Audition range history midpoints", "excerpt undo redo history midpoint center audition seek मध्य મધ્ય seek to previous range midpoint", "#exSeekUndoMid901"],
      ["Seek to next redo excerpt boundaries", "excerpt previous undo history seek audition start end playback boundary अगली रीडू આગલી રીડૂ seek to next redo range start", "#exSeekNextStart900"],
      ["Seek to previous excerpt boundaries", "excerpt previous undo history seek audition start end playback boundary पिछली પહેલાની seek to previous range start", "#exSeekPreviousStart899"],
      ["Copy next redo range duration", "excerpt next redo history duration copy seconds independent अवधि સમય", "#exTimestampNextDuration898"],
      ["Copy previous range duration", "excerpt previous undo history duration copy seconds independent अवधि સમય", "#exTimestampPreviousDuration897"],
      ["Preview the next redo range in timestamp drafts", "excerpt next redo range history timestamp draft preview inspect अगली આગલી", "#exTimestampNext896"],
      ["Preview the previous range in timestamp drafts", "excerpt previous range undo history timestamp draft preview inspect पिछली પહેલાની", "#exTimestampPrevious895"],
      ["Stage the entire short file in timestamp drafts", "excerpt whole entire short file timestamp draft undo full source पूरी આખી", "#exTimestampWhole894"],
      ["Snap drafts inward to whole seconds", "excerpt timestamp draft whole seconds round inward trim start end undo पूरे सेकंड પૂરા સેકન્ડ", "#exTimestampInnerSeconds939"],
      ["Snap drafts to nearest whole seconds", "excerpt timestamp draft whole seconds round nearest start end undo पूरे सेकंड પૂરા સેકન્ડ", "#exTimestampNearestSeconds940"],
      ["Snap drafts to nearest tenth of a second", "excerpt timestamp draft tenth second round nearest decimal start end undo पूरे सेकंड પૂરા સેકન્ડ", "#exTimestampTenthSecond941"],
      ["Snap drafts outward to whole seconds", "excerpt timestamp draft whole seconds round outward snap start end undo पूरे सेकंड પૂરા સેકન્ડ", "#exTimestampWholeSeconds938"],
      ["Step timestamp drafts by half their duration", "excerpt timestamp draft half step overlap scan earlier later undo आधा અડધું half-step draft earlier", "#exTimestampHalfPrevious937"],
      ["Preview previous and next draft segments", "excerpt timestamp draft adjacent previous next segment preview read only not staged पूर्वावलोकन પૂર્વાવલોકન", "#exTimestampPreviousRange936"],
      ["Explain why adjacent draft segments are unavailable", "excerpt timestamp draft adjacent previous next segment unavailable reason beginning ending limit बगल બાજુ", "#exTimestampAdjacentIssue935"],
      ["Move timestamp drafts by their own duration", "excerpt timestamp draft adjacent previous next segment duration step undo आगे પાછળ previous draft-length segment", "#exTimestampPrevious934"],
      ["Explain double-length draft limits", "excerpt timestamp double draft rejection reason start end middle beginning ending limit दुगुना બમણો", "#exTimestampAnchorDoublePreview932"],
      ["Preview anchored double-length drafts", "excerpt timestamp draft double start end anchor preview independent read only दुगुना બમણો", "#exTimestampAnchorDoublePreview932"],
      ["Double timestamp drafts from either anchor", "excerpt timestamp draft double duration start end anchor exact text undo दुगुना બમણો double from draft start", "#exTimestampDoubleStart931"],
      ["Preview double-length timestamp drafts", "excerpt timestamp draft double duration preview expanded middle bounds read only दुगुना બમણો", "#exTimestampDoublePreview930"],
      ["Double timestamp drafts around their middle", "excerpt timestamp draft double duration middle expand symmetric undo दुगुना બમણો double draft around middle", "#exTimestampDouble929"],
      ["Preview the middle timestamp draft half", "excerpt timestamp draft middle half preview symmetric trim microsecond read only बीच વચ્ચે", "#exTimestampMiddlePreview928"],
      ["Keep the middle half of timestamp drafts", "excerpt timestamp draft middle half symmetric trim microsecond undo बीच વચ્ચે keep middle draft half", "#exTimestampMiddleHalf927"],
      ["Preview both timestamp draft halves", "excerpt timestamp draft half first last preview split microsecond read only आधा અડધો", "#exTimestampHalfPreview926"],
      ["Keep either half of timestamp drafts", "excerpt timestamp draft first last half split duration anchor exact text undo आधा અડધો keep first draft half", "#exTimestampFirstHalf925"],
      ["Preview mirrored timestamp drafts", "excerpt timestamp draft mirror preview opposite edge duration no staging read only centered पूर्वावलोकन પૂર્વદર્શન", "#exTimestampMirrorPreview924"],
      ["Mirror timestamp drafts across the file", "excerpt timestamp draft mirror opposite file edge reverse distance preserve duration undo पलटें ફેરવો", "#exTimestampMirror923"],
      ["Stage file edges in timestamp drafts", "excerpt timestamp draft file beginning ending edge independent undo companion invalid start end आरंभ અંત draft start at file beginning", "#exTimestampFileStart922"],
      ["Preview timestamp draft file positions", "excerpt timestamp draft file position percentage boundary independent invalid reversed preview स्थिति સ્થાન", "#exTimestampPositionPreview921"],
      ["Recover one next timestamp draft text", "excerpt recover next redo timestamp draft boundary independent exact invalid empty companion text लौटाएं પાછું recover next draft start", "#exTimestampRecoverStart920"],
      ["Recover one previous timestamp draft text", "excerpt recover previous undo timestamp draft boundary independent exact invalid empty companion text लौटाएं પાછું recover previous draft start", "#exTimestampRecoverStart919"],
      ["Preview normalized timestamp draft formatting", "excerpt normalize formatting preview independent timestamp draft valid invalid boundary minutes seconds पूर्वावलोकन પૂર્વદર્શન", "#exTimestampNormalizePreview918"],
      ["Preview timestamp draft undo and redo", "excerpt inspect preview timestamp draft undo redo recovery exact text whitespace invalid पूर्वावलोकन પૂર્વદર્શન", "#exTimestampRecoveryPreview917"],
      ["Forget timestamp draft undo and redo", "excerpt forget discard timestamp draft undo redo temporary text recovery भूल ભૂલો", "#exTimestampForget916"],
      ["Swap timestamp draft texts with undo", "excerpt swap exchange timestamp draft texts invalid empty undo recover अदला અદલાબદલી", "#exTimestampSwap915"],
      ["Clear one timestamp draft with undo", "excerpt clear independent boundary start end empty timestamp draft undo recover invalid text खाली ખાલી clear draft start", "#exTimestampClearStart914"],
      ["Normalize one timestamp draft independently", "excerpt normalize independent boundary format start end invalid companion timestamp draft प्रारूप સ્વરૂપ normalize draft start", "#exTimestampNormalizeStart913"],
      ["Normalize timestamp draft formatting", "excerpt normalize format timestamp drafts minutes seconds undo text प्रारूप સ્વરૂપ", "#exTimestampNormalize912"],
      ["Clear timestamp drafts with undo", "excerpt clear empty timestamp drafts undo recover invalid text खाली ખાલી", "#exTimestampClear911"],
      ["Center draft duration on next redo history range", "excerpt next redo history midpoint center duration timestamp draft अगली रीडू આગલી રીડૂ", "#exTimestampNextMid910"],
      ["Center draft duration on previous history range", "excerpt previous undo history midpoint center duration timestamp draft पिछली પાછલી", "#exTimestampPreviousMid909"],
      ["Center draft duration on last valid range", "excerpt recovery last valid midpoint center duration timestamp draft undo अंतिम છેલ્લી", "#exTimestampRecoveryMid908"],
      ["Copy one next redo history boundary to a timestamp draft", "excerpt recovery next redo history boundary start end independent draft timestamp आखिरी છેલ્લી copy next redo history start to draft", "#exTimestampRecoveryStart907"],
      ["Copy one previous history boundary to a timestamp draft", "excerpt recovery previous history boundary start end independent draft timestamp आखिरी છેલ્લી copy previous history start to draft", "#exTimestampRecoveryStart906"],
      ["Copy one last valid boundary to a timestamp draft", "excerpt recovery last valid boundary start end independent draft timestamp आखिरी છેલ્લી copy last valid start to draft", "#exTimestampRecoveryStart905"],
      ["Fill timestamp drafts from last valid range", "excerpt last valid recovery range draft timestamp invalid selection undo अंतिम છેલ્લી", "#exTimestampRecovery893"],
      ["Copy one remembered boundary to a timestamp draft", "excerpt remembered boundary copy draft start end independent undo याद યાદ copy remembered start to draft", "#exTimestampRememberedStart892"],
      ["Copy one selected boundary to a timestamp draft", "excerpt selection boundary copy draft start end independent undo चयन પસંદગી copy selected start to draft", "#exTimestampSelectedStart891"],
      ["Seek to draft boundaries independently", "excerpt timestamp boundary independent invalid reversed seek start end सीमा સીમા", "#exTimestampSeekHelp845"],
      ["Seek to excerpt timestamp drafts", "excerpt timestamp draft seek preview boundary start end playhead समय સમય seek to timestamp draft start", "#exTimestampSeekStart845"],
      ["Excerpt timestamp validation", "excerpt timestamp draft error validation format limit seconds समय સમય", "#exTimestampIssue844"],
      ["Apply excerpt timestamps with Enter", "excerpt timestamp keyboard enter apply both drafts shortcut समय સમય", "#exTimestampKeysHelp842"],
      ["Preview excerpt timestamp drafts", "excerpt timestamp draft preview duration before apply સમય समय", "#exTimestampPreview841"],
      ["Fill timestamps from selection", "excerpt timestamp populate fill current selection minutes seconds समय સમય", "#exTimestampFill840"],
      ["Timestamp excerpt entry", "excerpt timestamp minutes seconds hours paste range समय સમય", "#exTimestamp839"],
      ["Excerpt file coverage", "excerpt percentage percent file position coverage span हिस्सा હિસ્સો", "#exCoverage838"],
      ["Excerpt range validation", "excerpt invalid range boundaries minimum maximum errors सीमा મર્યાદા", "#exRangeIssue835"],
      ["Excerpt history keyboard shortcuts", "excerpt undo redo keyboard shortcuts ctrl command इतिहास શોર્ટકટ", "#exHistoryKeys834"],
      ["Range edit history", "excerpt undo redo count preview next range इतिहास ઇતિહાસ", "#exHistory833"],
      ["Undo excerpt range edit", "excerpt undo previous history range restore वापस પાછું", "#exUndo830"],
      ["Restore remembered range", "excerpt range restore recall session वापस પાછી", "#exRecall810"],
      ["Exchange current and remembered ranges", "excerpt exchange swap toggle remembered range बदलें અદલબદલ", "#exExchange811"],
      ["Forget remembered range", "excerpt forget clear remembered range भूल ભૂલી", "#exForget812"],
      ["Seek to excerpt midpoint", "seek current excerpt midpoint middle center selection मध्य મધ્ય", "#exSeekMiddle824"],
      ["Seek to remembered midpoint", "seek remembered midpoint middle center saved excerpt मध्य મધ્ય", "#exSeekMiddle823"],
      ["Seek to remembered start", "excerpt saved boundary start seek याद શરૂઆત", "#exSeekRememberStart814"],
      ["Seek to remembered end", "excerpt saved boundary end seek याद અંત", "#exSeekRememberEnd814"],
      ["Cover current and remembered ranges", "excerpt enclosing union span gap saved सीमा આવરી", "#exCover815"],
      ["Keep overlap with remembered range", "excerpt intersection common shared saved सीमा સામાન્ય", "#exOverlap816"],
      ["Excerpt duration comparison", "excerpt saved remembered difference longer shorter duration अवधि તફાવત", "#exCompare817"],
      ["Match remembered duration", "excerpt equal same saved length duration अवधि સમયગાળો", "#exMatch818"],
      ["Select gap to remembered range", "excerpt between gap separate saved interval अंतराल ગાળો", "#exGap819"],
      ["Place excerpt before remembered range", "place excerpt before remembered range adjacent no gap boundary पहले પહેલાં", "#exBefore822"],
      ["Align excerpt to remembered start", "align excerpt remembered start duration anchor शुरुआत શરૂઆત", "#exAlignMemory828"],
      ["Align excerpt to remembered end", "align excerpt remembered end duration anchor अंत અંત", "#exAlignMemoryEnd829"],
      ["Keep excerpt after remembered end", "excerpt later portion after remembered end trim right बाद પછી", "#exRightRemainder827"],
      ["Keep excerpt before remembered start", "excerpt earlier portion before remembered start trim left पहले પહેલાં", "#exLeftRemainder826"],
      ["Center excerpt on remembered range", "center excerpt remembered midpoint duration placement मध्य મધ્ય", "#exCenterMemory825"],
      ["Place excerpt after remembered range", "place excerpt after remembered range adjacent no gap boundary बाद પછી", "#exAfter821"],
      ["Match remembered duration at end", "excerpt equal saved length ending end anchor अवधि અંત", "#exMatchEnd820"],
      ["Remembered range", "excerpt remembered range readout saved interval याद મર્યાદા", "#exRemembered813"],
      ["Halve excerpt duration", "halve excerpt duration midpoint half आधी અડધી", "#exHalf804"],
      ["Double excerpt duration", "double excerpt duration midpoint दोगुनी બમણી", "#exDouble804"],
      ["Choose quarter-sine excerpt fade", "choose quarter-sine excerpt fade sine rising gain curve wav चौथाई चોથાઈ", "#exFadeCurve788"],
      ["Choose smootherstep-gain excerpt fade", "choose smootherstep-gain excerpt fade smootherstep quintic curve wav स्मूथरस्टेप સ્મૂધરસ્ટેપ", "#exFadeCurve788"],
      ["Choose smoothstep-gain excerpt fade", "choose smoothstep-gain excerpt fade smoothstep cubic curve wav स्मूथस्टेप સ્મૂથસ્ટેપ", "#exFadeCurve788"],
      ["Choose squared-gain excerpt fade", "choose squared-gain excerpt fade squared gain quadratic curve wav वर्ग વર્ગ", "#exFadeCurve788"],
      ["Choose single-side excerpt silence", "choose single-side excerpt silence mute left right stereo output wav मौन મૌન", "#exBalance791"],
      ["Choose excerpt stereo balance", "choose excerpt stereo balance reduce left right output side 6db wav संतुलन સંતુલન", "#exBalance791"],
      ["Choose single-side excerpt polarity", "choose single-side excerpt polarity single side invert left right channel wav sign एक चैनल એક બાજુ", "#exPolarity789"],
      ["Choose excerpt polarity", "choose excerpt polarity invert all output sign negative positive audio wav पोलैरिटी પોલારિટી keep output polarity invert all output channels invert exported left only invert exported right only", "#exPolarity789"],
      // Round 9106: a select prints one option at a time, so the row that reaches it answers to every option on it,
      // not to the feature name alone. This row names the fade-curve field; the curve rows above name the curves.
      ["Choose excerpt fade curve", "choose excerpt fade curve half cosine linear envelope shape audio wav वक्र કોસાઇન વળાંક linear fade half-cosine fade squared-gain fade smoothstep-gain fade smootherstep-gain fade quarter-sine fade cubed-gain fade square-root-gain fade", "#exFadeCurve788"],
      ["Choose excerpt fade edges", "choose excerpt fade edges start only end only fade in fade out envelope audio wav शुरुआत अंत શરૂઆત અંત fade both excerpt edges fade excerpt start only fade excerpt end only", "#exFadeEdges787"],
      ["Export swapped stereo", "export swapped stereo swap left right channel order decoded stereo wav excerpt बदलें બદલો ચૅનલ", "#exChannels572"],
      ["Export stereo difference", "export stereo difference side signal left minus right l r decoded mono excerpt अंतर तફાવત સ્ટીરિયો", "#exChannels572"],
      ["Remove excerpt DC offset", "remove excerpt dc offset subtract channel mean bias zero center decoded audio export wav डीसी औसत ઘટાડો સરેરાશ keep decoded dc offset subtract each output channel mean", "#exDc784"],
      ["Normalize excerpt peak", "normalize excerpt peak normalization level sample gain dBFS export wav loudness loud quiet नॉर्मलाइज़ નોર્મલાઇઝ", "#exPeak573"],
      ["Choose excerpt channels", "choose excerpt channels export left right mono average split source wav audio चैनल ચૅનલ keep source channels left channel as mono right channel as mono average channels to mono stereo difference as mono swap left and right stereo swap left and right (stereo)", "#exChannels572"],
      ["Reverse audio excerpt", "reverse audio excerpt backwards wav export sample frames direction उल्टा ઊલટો forward excerpt reverse excerpt", "#exDirection571"],
      ["Audio excerpt exporter", "audio excerpt exporter WAV range trim ringtone local device file fade sound export ऑडियो अंश ઑડિયો અંશ", "#audioExcerpt549"],
      ["Quiet-section navigator", "quiet-section navigator quiet section navigator quiet map silence map gap pauses scan audio local device file find navigate before after shant bhag khamoshi शांत सन्नाटा શાંત", "#quietMap548"],
      ["Video contact sheet", "contact sheet storyboard thumbnail grid scenes local export png", "#contactSheet276"],
      ["Seek history", "seek history jump back recent positions spots rewind where was i before skip lecture lost place chips", "#seekHistRow"],
      ["Choose the speaker", "choose speaker audio output bluetooth headset sound device another speaker tab set sink local file", "#lpSinkBtn"],
      ["Local playlist keys", "local playlist keys n p next previous file home end start keyboard shortcut several files", "#lpPickBtn"],
      ["Loop and frame keys for files", "local file keyboard a b x practice loop set clear comma dot frame step precise keys shortcut", "#lpLoopBox"],
      ["Swipe to remove", "swipe remove queue row left phone touch delete drop gesture undo", "#queueList"],
      ["Copy frame", "copy frame screenshot clipboard image paste chat local video picture still capture", "#lpShotCopyBtn"],
      ["Game controller", "game controller gamepad joystick xbox playstation bluetooth usb tv remote couch play pause seek volume buttons", "#padCard274"],
      ["Open with", "open with default app file handler installed pwa double click video file mp4 mkv mp3 choose program desktop", "#lpPickBtn"],
      ["Night hours", "night hours day night theme dark from light from custom schedule evening morning", "#nightRow273"],
      ["Auto quality on slow networks", "auto quality slow network 2g 3g connection lower 240p restore mobile data", "#qAutoNetBtn273"],
      ["Now playing on the lock screen", "lock screen notification media session now playing title channel thumbnail phone", "#player"],
      ["Clear queue", "clear empty remove whole queue all videos at once start fresh wipe", "#qClearBtn273"],
      ["Feed limit", "feed limit stop feeds after videos autoplay endless watch later favourites cap count", "#qFeedLimitBtn272"],
      ["Favourites feed", "favourites feed queue ends keep playing endless autoplay radio next favourite never played longest unplayed", "#qFavFeedBtn272"],
      ["Skip by title words", "skip title words keyword filter live trailer reaction shorts unwanted queue next block", "#wordCard271"],
      ["Play range", "start end trim play only part of video skip intro outro cut limit section", "#rangeCard268"],
      ["Eye rest", "eye break rest 20-20-20 pause look away tired eyes health reminder", "#eyeCard268"],
      ["Voice announcements", "read title aloud speak announce now playing voice speech driving low vision chapter name", "#announceCard268"],
      ["Up next, said out loud", "up next said out loud countdown names next video before starts voice announce cancel unwanted pick auto-next", "#announceCard268"],
      ["Preview mode", "sample skim each video seconds then next queue preview trailer", "#previewRow267"],
      ["Brightness swipe", "gesture pad left side swipe up down brightness screen light", "#padBrightRow267"],
      ["Start at", "skip intro cold open first seconds every video start offset", "#startAtRow267"],
      ["Volume ceiling", "maximum volume cap limit loud headphone safety hearing quiet", "#volCeilRow267"],
      ["Horizontal swipe distance", "gesture pad horizontal swipe 15 30 60 90 seconds seek distance", "#swipeRow266"],
      ["Before and after colours", "compare original edited colours picture tuning bypass look warm", "#compare266"],
      ["Picture presets", "save named brightness contrast colour tuning presets apply undo", "#picPresets266"],
      ["Zoom framing", "pan crop position horizontal vertical focus move zoom edges", "#pan266"],
      ["Picture tuning", "brightness contrast saturation colours dark picture adjust", "#picture266"],
      ["Start sound", "start sound muted volume every new video loud intro always begin quiet", "#startSoundRow"],
      ["Back button between videos", "back button previous video browser history gesture swipe back phone leave app forward", "#backNavChk"],
      ["Start speed", "start speed every new video 1x normal speed lecture carry over remember fast", "#startSpeedRow"],
      ["Smart Previous", "smart previous restart video first back button p key music player twice go to previous", "#smartPrevChk"],
      ["Finished at 90 or 95 percent", "finished at percent credits count as watched done resume spot continue watching end 95 90", "#finishAtRow"],
      ["Rush speed choice", "rush speed hold 1.5x 2x 3x fast forward press and hold gesture speed", "#ctl-speed"],
      ["Auto-start continue", "auto start continue where left off resume automatically open app always", "#resumeBox"],
      ["Pinch to zoom", "pinch zoom two fingers gesture pad picture crop magnify", "#gesturePad"],
      ["Pause when another tab plays", "pause other tab playing two tabs sound overlap installed app", "#crossPauseChk"],
      ["Voice pitch for local files", "voice pitch chipmunk natural speed local file fast voice high", "#lpPitchRow"],
      ["Transcript handout", "transcript handout study subtitles learning workspace", "#handout263"],
      ["Recall choice quiz", "recall choice quiz study subtitles learning workspace", "#choiceQuiz263"],
      ["Word order lab", "word order lab study subtitles learning workspace", "#wordOrder263"],
      ["Cue split and merge", "cue split and merge study subtitles learning workspace", "#structure263"],
      ["Caption calibration", "caption calibration study subtitles learning workspace", "#calibration263"],
      ["Cloze card builder", "cloze blank fill recall cards transcript phrase hidden vocabulary learning", "#cloze262"],
      ["Parallel transcripts", "parallel bilingual subtitles compare two files translation time overlap offset", "#parallel262"],
      ["Subtitle workbench", "subtitle editor text timing repair edit cue VTT save", "#subtitleEdit262"],
      ["Playback profiles", "playback profiles named saved settings speed volume captions presets", "#profiles262"],
      ["Smart collections", "smart collections saved rules title rating length unfinished dynamic queue", "#smart262"],
      ["Listening practice", "listening practice language dictation listen type compare captions exercises transcription", "#listeningCard261"],
      ["Transcript reader", "transcript reader srt vtt captions search subtitle lines replay time text file", "#transcriptCard261"],
      ["Deck exchange", "deck import export tsv anki question answer flashcards portable transfer", "#deckExchange261"],
      ["Review desk", "review due cards study flashcard spaced repetition reveal practice recall", "#reviewDesk261"],
      ["Recall cards", "question answer flashcards study learn personal memory recall cards", "#recallCard261"],
      ["Queue today", "queue today videos watched today this morning again replay history back into queue", "#histTodayBtn"],
      ["Clear today", "clear today history remove only todays entries recently watched cleanup keep older", "#histClrTodayBtn"],
      ["Sort queue by rating", "sort queue by rating stars best rated first liked order stars queue order sort by rating", "#sortRateQueueBtn"],
      ["Sort favourites by most played", "sort favourites most played play count real score order popular replay sort by most played", "#favSortPlaysBtn"],
      ["Sort a playlist by rating", "sort playlist by rating stars best rated first liked order stars playlist order undo", "#lhPlaylists"],
      ["Sort queue by most played", "sort queue by most played play count replay popular order queue sort by most played", "#sortPlaysQueueBtn"],
      ["Sort Watch later by rating", "sort watch later by rating stars best rated first liked order stars watch later sort by rating", "#laterSortRateBtn"],
      ["Sort Watch later by most played", "sort watch later by most played play count replays watched times order backlog sort by most played", "#laterSortPlaysBtn"],
      ["Sort Recently watched by most played", "sort history recently watched by most played play count replays order find favourites sort by most played", "#histSortPlaysBtn"],
      ["Queue this week", "queue this week last 7 days watched history back into queue replay series evenings", "#histWeekBtn"],
      ["Break tracker", "break tracker gap days since last watched longest break away streak habit pause watch stats", "#breakCard"],
      ["Variety check", "variety check videos spread top video share focused balanced varied repeat one video watch stats", "#varietyCard"],
      ["Weekend vs weekdays", "weekend vs weekdays saturday sunday split share percent average day watch stats habit", "#weekendCard"],
      ["Dust off favourites", "dust off favourites not played lately forgotten queue bring back old favourites history", "#dustCard"],
      ["List overlap", "list overlap duplicates watch later already queued favourite remove tidy clean up", "#laterOverlapCard"],
      ["Import browser bookmarks", "import browser bookmarks bookmarks.html chrome safari firefox edge export youtube links watch later favourites move switch", "#bmCard"],
      ["Bookmark folders as playlists", "bookmark folders playlists import browser bookmarks make a playlist for each folder organise sorted", "#bmCard"],
      ["Export as browser bookmarks", "export browser bookmarks bookmarks.html chrome safari firefox edge save queue favourites watch later playlists folders backup", "#bmExpCard"],
      ["Skip parts", "skip parts segments ad read recap middle cut jump over sponsor boring stretch mark start end per video skip intro outro", "#skipPartsCard"],
      ["Search operators", "search operators filter exact phrase minus exclude is:fav is:later is:queued is:new is:played is:short is:long short long under a minute over ten minutes duration has:note has:moment moments is:rated rated stars is:snoozed snoozed sleeping is:pinned pinned pin has:reason reason why saved has:loop loops saved loop practice a-b channel:name by channel from one channel has:lyrics lyrics saved words song lines has:photo photo note attached picture snap has:voice voice note recorded memo audio has:timed timed notes timestamped tnote is:archived archived archive shelved shelf parked rows tag:name by tag labelled workout exam category has:tag any tag tagged labels labelled unlabelled is:finished finished watched to the end completed done is:unfinished unfinished stopped partway half watched not finished advanced library search narrow", "#sqTip259"],
      ["Activity log", "activity log history of changes what was added removed queue watch later favourites where did it go timeline recent changes", "#activityCard"],
      ["Speed ramp", "speed ramp ease up faster gradually raise playback speed every minutes lecture podcast step 1.25 1.5 2x training", "#rampCard"],
      ["Saved searches", "saved searches save search keep pin favourite query operators is:later chips repeat run again library", "#ssRow"],
      ["Getting started", "getting started checklist first steps beginner new user tour learn app tick progress show me onboarding", "#startCard"],
      ["Spread channels", "spread channels reorder queue same channel back to back variety interleave mix upcoming different creators", "#spreadCard"],
      ["Playlist resume", "playlist resume continue where you stopped course album halfway remember position video number play again", ".pl-item"],
      ["Copied link prompt", "copied link prompt clipboard youtube link paste offer play queue later come back app focus switch tab automatic", "#clipCard"],
      ["Open from any page", "open from any page bookmarklet bookmark bar drag youtube tab current time send video here browser", "#bmkCard"],
      ["Channels as OPML", "channels opml rss feed export feedly inoreader netnewswire subscriptions saved channels reader", "#chanOpmlBtn"],
      ["Weekly totals", "weekly totals weeks compare best week bars watch stats last 8 weeks trend heavier lighter", "#weeklyCard"],
      ["Share Watch later", "share watch later link send backlog list another device phone add replace", "#laterShareBtn"],
      ["Share favourites", "share favourites link send loved starred list another device phone add replace", "#favShareBtn282"],
      ["Share as QR code", "share qr code queue watch later favourites link another phone camera scan move list", "#favShareBtn282"],
      ["Volume slider in the mini player", "mini player volume slider sound level docked floating pip turn down up loud quiet", "#miniVol"],
      ["Copy backup to the clipboard", "copy backup clipboard paste whatsapp notes move new phone no file download export copy backup to clipboard", "#libCopyBackup"],
      ["Save a playlist as .m3u", "save playlist m3u extinf vlc kodi other players music importers export file", "#lhPlaylists"],
      ["Pop notes at their time", "note pop time reminder line shows itself watching remember marked part overlay", "#notePopBtn"],
      ["Moments tour", "moments tour play each saved moment automatically eight seconds revision recap hands free walk through", "#markTourBtn"],
      ["Chapter previous and next", "chapter previous next local file jump boundary section skip forward back buttons previous chapter next chapter", "#lpChPrev"],
      ["Chapters from a typed list", "chapters paste typed list local file import bulk add 0:00 lines lecture", "#lpChPasteBox"],
      ["Copy the chapter list", "copy chapters text list local file clipboard export description copy the chapter list copy chapter list", "#lpChCopy"],
      ["Import an .m3u playlist", "import m3u m3u8 playlist file vlc kodi youtube music links back other phone import playlist", "#plImportBtn"],
      ["Portrait video rotate suggestion", "portrait video rotate suggestion upright tall phone video sideways auto detect turn 90 head tilt", "#lpRotSuggest"],
      ["Reason on a favourite", "favourite reason why note remember what it was for saved purpose favourites row pencil", "#favList"],
      ["Mix a second ambient sound", "mix second ambient sound two blend rain brown noise ocean volume layer sleep focus", "#ambMixRow283"],
      ["Soft pause", "soft pause local files sound eases out fade resume click mid note gentle", "#lpSoftBtn"],
      ["Save top rated as a playlist", "save top rated playlist best videos four five stars keep list rated 4 5", "#rbSavePlBtn"],
      ["Rate backlog", "rate backlog unrated videos stars rating give stars favourites history without rating", "#rateBacklogCard"],
      ["Weekday rhythm", "weekday rhythm busiest day of the week monday sunday pattern when do i watch bars stats", "#weekdayCard"],
      ["Find a playlist", "find a playlist filter search saved playlists by name narrow list many playlists scroll", "#plFilterIn"],
      ["Make a copy of a playlist", "make a copy duplicate playlist clone variation season two gym version same videos new name", "#lhPlaylists"],
      ["Sort Continue watching", "sort continue watching order newest almost done just started a to z pick what to finish first resume list", "#contSortBtn"],
      ["Data estimate", "data estimate mobile data usage gb mb this month watching how much internet plan saver 480p rough guess", "#dataEstCard"],
      ["Reduce transparency", "reduce transparency solid cards no glass blur see through readability low vision iphone setting frosted off", "#a11yTrans"],
      ["Channel captions", "channel captions cc subtitles remember per channel lectures music auto on off subtitles memory", "#ccChanBtn"],
      ["Drop Shorts from the queue", "drop shorts queue remove short videos under a minute reels tidy upcoming clean list", "#qDropShortsBtn"],
      ["Play counts on list rows", "play count rows pill badge times played history favourites watch later queue most rewatched at a glance", "#lhHist"],
      ["Compact lists", "compact lists tighter rows density small phone more on screen tighter spacing accessibility option", "#a11yCompact"],
      ["Two-week trend", "two week trend 14 days bars average line this week vs last week compare watching more less graph chart", "#trendCard"],
      ["Mark a playlist as watched", "mark playlist watched all videos done finished course catch up progress tick whole list", "#lhPlaylists"],
      ["Battery guard", "battery guard pause video low charge 10 20 30 percent charger off phone dying", "#battGuardRow"],
      ["Hour chart as PNG", "hour chart png save image when you watch pattern share download picture stats save chart as png", "#statsPngBtn"],
      ["Skip Shorts in the queue", "skip shorts queue short videos under a minute auto-next hop over reels 60 seconds", "#qSkipShortsBtn"],
      ["Hold to rush at 2x", "hold to rush 2x speed press and hold finger quick scan slow part temporary boost let go", "#hold2xBtn"],
      ["Bigger tap targets", "bigger tap targets taller buttons rows accessibility motor shaky hands thumb easy press", "#a11yTap"],
      ["History by date", "history by date pick day what did i watch last tuesday calendar recently watched queue whole day", "#histDateCard"],
      ["Moment drill", "moment drill practice replay each saved moment span guitar solo trick loop through bookmarks one after another", "#drillCard"],
      ["Picks for now", "picks for now suggestions what to watch recommendations reasons parked favourite unfinished choose evening", "#picksCard"],
      ["Watch by dates", "watch by date due deadline overdue parked watch later day plan red badge schedule", "#dueCard"],
      ["Watch later triage", "watch later triage one at a time oldest first decide keep remove favourite play clean backlog", "#triageCard"],
      ["Around this time", "around this time of day morning afternoon evening night usually watch history suggestions hour", "#aroundCard"],
      ["Where is this video?", "where is this video find locate which list saved queue favourites watch later history playlist search by title link", "#whereCard"],
      ["Most played", "most played videos top ten play count minutes watched keep coming back replay stats ranking", "#mostPlayedCard"],
      ["Let go of favourites", "let go of favourites prune clean remove rated low 1 2 star never played unpinned tidy list undo", "#favLetGoCard"],
      ["Find a moment", "find a moment search saved moments name second jump play from here bookmark marked solo", "#momFindCard"],
      ["Watch sessions", "watch sessions sittings evening grouped history 3 hour gap queue again put back on span finished minutes", "#sessCard"],
      ["Today's list", "today's list daily plan up to 5 videos tick off done today checklist", "#todayCard"],
      ["Video of the day", "video of the day daily pick one video a day favourites watch later habit same all day unwatched first", "#dailyPickCard"],
      ["Review reminders", "review reminders spaced repetition learn remember study lesson revisit 1 3 7 14 30 days due again", "#reviewCard"],
      ["Title tidy", "title tidy clean titles official video hd lyrics tags brackets rename remove junk saved titles library", "#titleTidyCard"],
      ["Take it to YouTube", "take it to youtube open list temporary playlist watch_videos tv app friend send queue favourites watch later share", "#ytTakeCard"],
      ["Weave playlists", "weave playlists interleave mix two playlists take turns alternate combine queue shuffle between", "#weaveCard"],
      ["Import YouTube subscriptions", "import youtube subscriptions csv google takeout channels saved favourite star move from youtube app", "#chanImportRow"],
      ["Playlist last played and Recent sort", "playlist last played recent sort order played days ago stamp row when did i run this playlist newest a to z", "#plSortBtn"],
      ["Play at a clock time", "play at clock time alarm start playback morning wake up schedule video queue begins later sleep timer card", "#playAtRow"],
      ["Playlist groups", "playlist groups group folder organise study music filter chip row above list file playlist under word tidy many playlists", "#plList"],
      ["Playlist default speed", "playlist default speed own rate per playlist study faster lectures music normal remember apply on play more menu", "#plList"],
      ["Library words", "library words keyword title common words tags topics cloud find group lofi lecture songs tap word queue playlist", "#wordsCard"],
      ["Rediscover", "rediscover forgotten favourites not played old months ago stale oldest unplayed bring back resurface", "#rediscoverCard"],
      ["Weekly plan", "weekly plan schedule weekday playlist monday study routine habit today plan calendar assign", "#weekPlanCard"],
      ["Video tags", "video tags labels tag words group favourites queue watch later workout exam category organise filter play tag", "#tagsCard"],
      ["Rename a tag", "rename tag change tag name fix typo relabel merge two tags into one video tags", "#tagsCard"],
      ["Activity calendar", "activity calendar month heatmap streak days watched grid consistency habit calendar view", "#actCalCard"],
      ["Repeat titles", "repeat titles duplicate same title different link reupload copies saved twice keep one clean library", "#repeatCard"],
      ["Overlapping playlists", "overlapping playlists duplicate similar merge combine same videos tidy share half dedupe playlists", "#overlapCard"],
      ["Mix builder", "mix builder build queue minutes time budget favourites watch later playlists history fit evening plan shortest random save playlist", "#mixCard"],
      ["Unavailable video check", "unavailable video check dead deleted private blocked broken links removed saved lists thumbnail cleanup clean library", "#deadCard"],
      ["Restore points", "restore points snapshot backup undo recover lists queue favourites watch later playlists mistake automatic daily", "#restoreCard"],
      ["Import preview", "import preview backup confirm what will be added dry run check before restore cancel safe file", "#libImport"],
      ["Library check", "library check health capacity full limit 50 empty playlists missing titles tidy fix untitled cap", "#libCheckCard"],
      ["Print your lists", "print lists pdf paper save pdf favourites watch later queue playlists share offline sheet", "#printCard"],
      ["Customize shortcuts", "customize shortcuts rebind remap keyboard keys change letter swap hotkey accessibility screen reader layout", "#keymapCard"],
      ["Playlist QR code", "playlist qr code scan share link phone tv friend camera", "#plList"],
      ["Hide shorts in favourites", "favourites hide shorts short clips minute filter clean music list", "#favShortsBtn"],
      ["Continue on another device", "handoff continue another device tv laptop link current position queue transfer phone", "#handoffBtn"],
      ["Playlist note", "playlist note remark memo description purpose reason rename edit line", "#plList"],
      ["All-time recap", "all time recap total watched best day ever overall summary stats everything whole", "#arecapBtn"],
      ["History tidy-up", "history clean tidy older delete remove days keep old recently watched remove older", "#histKeepBtn"],
      ["Quick opens cleanup", "history clean quick opens accidental short glance seconds remove tapped by mistake", "#histQuickBtn"],
      ["History as CSV", "history csv spreadsheet excel export download sheet table", "#histCsvBtn"],
      ["Watch later overlap", "watch later favourites duplicate already saved overlap both lists clean remove", "#laterOverlapBtn"],
      ["Lists as CSV", "favourites watch later queue csv spreadsheet excel export download", "#listsCsvBtn"],
      ["Scratch pad", "scratch pad quick note notepad free text ideas links jot down notes", "#scratchH"],
      ["Wind-down reminder", "wind down bedtime evening reminder sleep timer night stop playback habit", "#windRow"],
      ["This month's recap", "month recap summary 30 days monthly journal share watched busiest day copy text log", "#mrecapBtn"],
      ["Pin a playlist", "pin playlist pinned top favourite list keep first sort order badge", "#plList"],
      ["Easier reading", "accessibility reading easier letters letter spacing word line height dyslexia legibility text comfortable", "#a11yEasy"],
      ["Keyboard practice", "keyboard shortcut trainer practice quiz learning safe pad key controls onboarding accessibility", "#keyboardPractice"],
      ["Session run sheet", "session run sheet timeline start times playlist schedule plan copy save text known length", "#sessionSheet"],
      ["Video task checklist", "checklist lesson tasks todo learning tick progress markdown private note backup", "#videoTasks"],
      ["Playback help", "troubleshoot diagnose no sound buffering unavailable offline local codec screen off help guided checks", "#playbackHelper"],
      ["Inspect a link", "inspect link check id start timestamp clean privacy preview without loading", "#linkInspector"],
      ["Clear ratings", "clear ratings remove all stars reset start over rated wipe undo", "#favClearRatedBtn"],
      ["Copy ratings", "copy ratings rated favourites stars list share top picks clipboard paste chat best first", "#favCopyRatedBtn"],
      ["Rating spread in Favourites", "rating spread distribution stars how many five star four star breakdown count favourites", "#favRateSpread"],
      ["Queue top rated favourites", "queue top rated favourites best stars four five rating evening build highest", "#favQueueTopBtn"],
      ["Only rated favourites", "only rated favourites filter stars rating starred liked best rated hide unrated", "#favRatedBtn"],
      ["Shuffle the rest of the queue", "shuffle mix rest queue random upcoming order one time half played mix the rest", "#qMixRestBtn"],
      ["Park the rest of the queue", "park queue watch later save for later move upcoming clear evening over keep not lose", "#qParkBtn"],
      ["Tidy Watch later", "tidy clean watch later already favourite watched old parked remove clutter", "#tidyBtn"],
      ["Follows the phone's Reduce transparency", "reduce transparency solid glass phone system setting accessibility follow os blur", "#a11yTrans"],
      ["Metronome", "metronome tempo bpm beat click tap tempo practice music rhythm drum timing", "#metroCard331"],
      ["Tuner", "tuner tune guitar instrument microphone pitch note cents string ukulele violin sharp flat", "#tunerCard331"],
      ["Storage check", "storage space full quota size memory used how much data backup trim 5 mb", "#storChkBtn"],
      ["Today's recap", "recap today summary journal share what i watched copy text day log", "#recapBtn"],
      ["This week's recap", "week recap summary 7 days weekly journal share what i watched copy text log", "#wrecapBtn"],
      ["On this day", "on this day history anniversary same date week ago month ago watched before memory rewind", "#histOtdWrap"],
      ["Watch time by weekday", "weekday chart monday tuesday which day watch most average bars week pattern", "#statsWdayWrap"],
      ["Up next in the mini player", "mini player next video title up next docked floating small what plays after", "#miniUpNext"],
      ["Notes at a glance", "notes count words total longest writing memory summary glance how much", "#notesGlance"],
      ["Select videos", "select multiple checkbox bulk favourites watch later remove move queue several tick batch", "#selBtn"],
      ["Recently removed", "recently removed bin trash undo restore deleted favourites watch later accident bring back", "#binBtn"],
      ["Add to calendar", "calendar ics event schedule evening plan reminder queue watch later block time session", "#calBtn"],
      ["Import a history file", "import google takeout watch history json youtube file bring old history favourites watch later migrate", "#hxBtn"],
      ["Drop long videos from the queue", "drop long videos queue remove over 30 minutes short evening length filter time tidy upcoming", "#qDropLongBtn"],
      ["Yesterday's videos to the queue", "yesterday videos queue history recently watched replay day before continue yesterday", "#histYestBtn"],
      ["Random 5 favourites to the queue", "random five favourites queue mix pick 5 shuffle add surprise evening playlist luck", "#favRand5Btn"],
      ["Queue the oldest parked", "oldest five parked watch later queue backlog rot forgotten stale first old", "#laterOldBtn"],
      ["Keep next 10 in the queue", "keep next ten trim queue shorten cut upcoming limit long queue tidy scissors", "#qKeepBtn"],
      ["Save search matches as playlist", "save search matches as playlist keep find results named collection library search", "#libPlMatchBtn"],
      ["Favourites done-by clock", "favourites done by clock time finish wall clock when done total length rewatch end", "#favTime"],
      ["Surprise me in the queue", "surprise me queue random pick upcoming jump play dice luck", "#qSurpriseBtn"],
      ["Watch later from the info card", "info card now playing save watch later chip park playing video", "#infoLaterBtn"],
      ["Watch later saved reason", "watch later reason note why saved row remember parked purpose", "#laterList"],
      ["Playlist to Watch later", "save playlist to watch later park whole playlist backlog batch", "#plList"],
      ["Loop to moment", "save loop as moment a-b repeat bookmark chapters seek bar dot section drill", "#abMarkBtn"],
      ["Surprise playlist", "surprise playlist random pick play any collection queue dice luck evening surprise me", "#plSurpriseBtn"],
      ["Playlists done-by clock", "playlists done by clock time finish wall clock when done whole collection total length end", "#plTotalLine"],
      ["Watch later done-by clock", "watch later done by clock time finish wall clock when done total length backlog end", "#laterTime"],
      ["Copy search matches", "copy search matches results numbered list clipboard share find hits videos links", "#libCopyMatchBtn"],
      ["Quick wins", "quick wins short videos 5 minutes less clear backlog watch later queue all shorts fast evening", "#laterQuickBtn"],
      ["Average watch per play", "average watch per play typical sitting length each play minutes short clips long videos stats", "#statsPerPlay"],
      ["Playlists at a glance", "playlists at a glance total videos length whole collection organised how much all combined", "#plTotalLine"],
      ["Average rating in Favourites", "average rating favourites stars mean score how good starred pile rated", "#favRateLine"],
      ["Oldest parked in Watch later", "oldest parked watch later longest waiting stale backlog saved date ago forgot", "#laterOldLine"],
      ["Finished count in history", "finished count history how many watched done seen through completed split list", "#histFinLine"],
      ["Sleep timer from the page link", "sleep timer link url sleep=45 bookmark shortcut start timer on open home screen", "#ctl-sleep"],
      ["Count down only while playing", "sleep timer pause hold only while playing paused video does not count down phone call", "#sleepPlayOnly"],
      ["Keep watching 10 more minutes", "sleep timer ended more minutes keep watching extend after pause snooze one more", "#sleepMore"],
      ["Repeat last sleep timer", "sleep timer repeat again last same duration one tap restart", "#sleepRepeat"],
      ["Shorter sleep timer", "sleep timer shorten minus 10 minutes less earlier reduce shorter", "#sleepShrink"],
      ["Forget every channel speed", "forget clear all channel speeds reset remembered per channel speed undo wipe", "#chSpeedClearBtn"],
      ["Save all playlists as a text file", "save all playlists one text file txt export backup titles links every playlist new phone", "#plAllTxtBtn"],
      ["Fit-time quick chips", "fit finish within minutes quick chips 15 30 45 60 one tap time budget speed lecture", "#fitQuickChips"],
      ["Speed step chips", "speed step up down one notch slower faster buttons phone no keyboard plus minus", "#speedStepUp"],
      ["One-tap volume", "one tap volume quick set half full loud 25 50 75 100 percent phone chips", "#volPreChips"],
      ["Revert note edits", "revert note edits undo mistake restore old text overwrite typed revert edits revert edit", "#noteRevertBtn"],
      ["Copy note with link", "copy note link title share paste chat youtu.be clipboard send", "#noteShareBtn"],
      ["Note times to moments", "note times moments save convert timestamps 1:23 bookmarks jump chorus study", "#noteToMarksBtn"],
      ["Import notes from a file", "import notes text file txt restore another phone load saved notes backup import notes from file", "#notesImportBtn"],
      ["Clear all written notes with Undo", "clear all written notes delete wipe every note undo study session reset", "#notesClearAllBtn"],
      ["Moments mark on lists", "moments mark pill count lists rows library favourites watch later history queue bookmark saved moments at a glance", "#favList .moment-badge"],
      ["Import moments from a file", "import moments text file txt load chapters timestamps bookmarks restore another device notes app youtu.be import from a text file import a text file", "#markFileBtn"],
      ["Random moment", "random moment jump any saved moment shuffle study chorus bookmark surprise next previous", "#markRandBtn"],
      ["Shift all moments by 5 seconds", "shift move all moments earlier later 5 seconds offset different upload intro ad cut drift bookmarks undo", "#markShiftBackBtn"],
      ["Clear all moments with Undo", "clear all moments delete every saved moment this video fresh start undo wipe reset bookmarks clear moments", "#markClearBtn"],
      ["This month in Watch stats", "this month watch stats monthly total data plan habit calendar month time watched", "#statsMonth"],
      ["This month vs last month in Watch stats", "this month vs last month compare watch stats monthly trend up down percent", "#statsMonthCmp"],
      ["Save the download queue as text", "save download queue waiting batch links text file txt download keep move another device status", "#dlQTxtBtn"],
      ["Copy link from the mini player", "copy link url mini player floating docked share playing video youtu.be send friend", "#miniCopy"],
      ["Clear favourites", "clear all favourites remove every starred saved video fresh start undo wipe reset", "#favClearBtn"],
      ["Shuffle play Recently watched", "shuffle play history recently watched random mix replay evening songs start play", "#histShufBtn"],
      ["Save continue watching as a text file", "save continue watching half watched rotation resume list text file txt download keep positions left at save as text file", "#contTxtBtn"],
      ["Best day in Watch stats", "best day most watched single biggest record peak watch stats date time watched", "#statsBest"],
      ["Watching since in Watch stats", "watching since first day tracked start date how long using days counted stats", "#statsSince"],
      ["Weekend vs weekday in Watch stats", "weekend vs weekday watch stats saturday sunday compare average habit shape days", "#statsWend"],
      ["Daily average in Watch stats", "daily average watch stats per day ordinary typical habit mean minutes", "#statsAvg"],
      // Round 9105: these six file-player chips print their own words, and their rows carried only the feature name -
      // "Save list as text file" against a row called "Save picked files as a text file". The words are read off the
      // page by the second pass of tests/round9098, which is what found them: the first pass boots with no file open
      // and counted these controls as off screen.
      ["Save picked files as a text file", "save picked selected local files list text file txt download keep note folder sizes names save list as text file", "#lpTxtBtn"],
      ["Clear all of Continue watching", "clear all continue watching remove every half watched stale rotation reset positions undo wipe", "#contClearBtn"],
      ["Shuffle play Continue watching", "shuffle play continue watching resume unfinished random mix evening half watched start play", "#contShufBtn"],
      ["Favourite from the mini player", "favourite star mini player floating docked save like keep playing video bookmark heart", "#miniFav"],
      ["Save a playlist as a text file", "save playlist text file download txt titles links readable export keep", "#lhPlaylists"],
      ["Add the playing video to a playlist", "add playing now current video to playlist save collect organise picker", "#infoPlBtn"],
      ["More from this channel", "more from this channel same channel queue unwatched suggestions creator author like this playing video", "#infoChanMoreBtn"],
      ["Longest unwatched favourite", "longest unwatched favourite stale oldest not watched for a while rediscover star forgotten play", "#favStaleBtn"],
      ["Yesterday in Watch stats", "yesterday watch stats time watched last night day before compare usual average day", "#statsYest"],
      ["Continue watching done-by clock", "continue watching done by clock time finish wall clock when done total left rotation", "#contTime"],
      ["Moments across videos", "moments across videos total saved moments count how many videos collection bookmarks", "#marksTotal"],
      ["Skip buttons in the mini player", "mini player skip back forward 10 seconds seek floating docked rewind hop", "#miniRew"],
      ["Find in lyrics", "find search lyrics words line song locate match jump next enter", "#lyrFindQ"],
      ["Snooze all in Watch later", "snooze all watch later park hide backlog every video one day wake undo", "#laterSnoozeAllBtn"],
      ["Copy all written notes", "copy all written notes clipboard share study text every saved note paste", "#notesCopyAllBtn"],
      ["Wake all snoozed videos", "wake all snoozed watch later sleeping hidden come back unsnooze every", "#laterWakeBtn"],
      ["Copy the continue watching list", "copy continue watching list share half watched in progress rotation numbered titles links copy list", "#contCopyBtn"],
      ["Hide shorts in history", "hide shorts short clips under minute history filter recent watched clean list", "#histShortsBtn"],
      ["Only unwatched in history", "only unwatched history filter hide finished watched resume pile recently watched", "#histUnwBtn"],
      ["Clear watched favourites", "favourites clear watched finished seen clean tidy remove done backlog starred", "#favClrWBtn"],
      ["Only unwatched favourites", "only unwatched favourites filter hide watched finished starred list picking evening", "#favUnwBtn"],
      ["Total size of picked local files", "total size sum picked local files storage space how big batch folder MB GB", "#lpTotalLine"],
      ["Reset look and feel", "reset look feel theme accent card style text size contrast motion visual effects default appearance only", "#resetLookBtn"],
      ["Sort picked files by date", "sort date newest oldest picked local files recent shot today camera roll order sort by date", "#lpDateBtn"],
      ["Sort picked files by size", "sort size largest smallest picked local files big heavy clip order size sort by size", "#lpSizeBtn"],
      ["Sort picked files A to Z", "sort picked selected local files alphabetically name order tidy folder track numbers sort a to z", "#lpSortBtn"],
      ["Copy the download queue", "copy download queue waiting batch links clipboard share move another device status", "#dlQCopyBtn"],
      ["Save a history day as a playlist", "save history day date heading as playlist keep themed evening replay named list", ".hist-day-p"],
      ["Shuffle play favourites", "shuffle play favourites random mix starred saved videos evening start play all", "#favShufBtn"],
      ["Shuffle play Watch later", "shuffle play watch later saved videos random mix evening start play all", "#laterShufBtn"],
      ["Clear finished downloads", "clear finished done completed failed download queue make room tidy remove", "#dlQClearFin"],
      ["Enter opens the first search match", "enter return open first search match result library keyboard play top hit", "#libSearch"],
      ["Tap a note to dismiss it", "tap toast note dismiss close early notification banner bottom controls hide", "#vpToast"],
      ["Shuffle play from the queue", "shuffle play random queue video pick any luck dice mix now playing", "#shufflePlayBtn"],
      ["Battery saver suggestion", "battery saver suggestion low battery 20 percent offer turn on calm animations power saving phone", "#saverBatt"],
      ["Search the help", "search the help faq questions find answer filter help card type keyword support how do i", "#faqSearch"],
      ["Copy all playlists", "copy all playlists clipboard every playlist titles links paste chat notes share collection", "#plAllCopyBtn"],
      ["Continue watching total time left", "continue watching total time left sum minutes remaining whole list evening plan finish", "#contTime"],
      ["Copy recent downloads", "copy recent downloads list clipboard links downloader history share paste titles mp3", "#dlHistCopy"],
      ["Recent downloads as a text file", "save recent downloads text file export record keep list links downloader history", "#dlHistTxtBtn"],
      // Round 9214 (w2): three card headings could not find their own card. "Precision controls" and "Subtitles
      // file" are headings in the local player card with no entry under them, and the Share card reads "Share and
      // save" while the section link beside it is indexed as "Share & save" - so typing either heading exactly
      // answered "No matches." over the card that says it. tests/round9214 asks every card heading this question.
      ["Precision controls", "precision controls fine tune frame step exact seek nudge local file buttons", "#lpPreciseH"],
      ["Subtitles file", "subtitles file load subtitle card own subtitles srt vtt captions text load subtitles add subtitles load a subtitle file add a subtitle file open subtitles attach subtitles import subtitles upload subtitles put subtitles on the video", "#lpSubH"],
      ["Share and save", "share and save favourites watch later park watched copy link card keep this video", "#ctl-share"],
      ["Watch later count on the app icon", "app icon badge watch later count number home screen installed pwa unwatched waiting saved videos", "#badgeLater"],
      ["Halve or double the loop", "halve double loop length scale a-b repeat window half twice longer shorter same middle practice", "#abNudgeRow"],
      ["Data Saver suggestion", "data saver suggestion phone system save data offer turn on less mobile data 480p thumbnails", "#saverData"],
      ["Shift+Arrow fine seek", "shift arrow fine seek one second precise keyboard arrow keys exact frame practice", "#sc28"],
      ["Shift the whole loop", "shift whole loop ab window move both ends together second slide practice section", "#abShiftMBtn"],
      ["Copy time", "copy time current second timestamp paste note chat chapter list clipboard jump to time", "#copyTimeBtn"],
      ["Weekly goal", "weekly goal hours week target watch time stats seven days total 3 5 7 10", "#wgoalRow"],
      ["Surprise me in Watch later", "surprise random unwatched watch later pick play dice saved list", "#laterSurpriseBtn"],
      ["Surprise me in Recently watched", "surprise random unwatched history recently watched pick play dice replay resume", "#histSurpriseBtn"],
      ["A-B fine-tune nudge chips", "ab loop nudge second fine tune adjust shift point repeat section", "#abNudgeRow"],
      ["Loop last 10s chip", "loop last 10 seconds replay again one tap ab repeat instant", "#abLast10Btn"],
      ["Clear this day chip in history", "clear this day history remove whole date delete undo binge", "#lhHist"],
      ["Copy this day in history", "copy this day history one day list titles links clipboard share chat whatsapp numbered", ".hist-day-c"],
      ["Queue this day from history", "queue this day history heading yesterday today videos continue carry on add all that day one tap", "#lhHist"],
      ["Star on queue and Watch later rows", "star favourite queue watch later rows toggle without playing fill heart like save", "#queueList"],
      ["Save all queue videos to favourites", "save all queue videos to favourites keep liked starred one tap undo duplicates skipped hearts save all to favourites", "#queueToFavBtn"],
      ["Day headings in history", "day headings history recently watched today yesterday date group days when watched last tuesday", "#lhHist"],
      ["Queue chip on every list row", "queue chip add row favourites watch later history without playing plus button append end", "#favList"],
      ["Tell a friend", "tell a friend share app link recommend invite send whatsapp pitch about", "#tellFriendBtn"],
      ["Copy my stats", "copy my stats watch time today week total top channel share paste chat summary", "#statsCopyBtn"],
      ["Fade out at the end", "fade out at the end sound sinks silence last seconds song gentle ending volume", "#fadeOutRow"],
      ["Search on YouTube", "search on youtube find video look for type words name results new tab discover", "#ytSearchBtn"],
      ["Repeat this video N times", "repeat this video n times play again 2 3 5 times then stop countdown not endless song drill practice", "#vidRepRow"],
      ["Undo last import", "undo last import backup restore wrong file put back merge revert", "#libUndoImport"],
      ["Check offline readiness", "check offline readiness works without internet app saved cache installed airplane mode service worker", "#offlineCheckBtn"],
      /* Round 14100 (w9-notes): round 9164 named these two controls as ones the finder cannot reach. Both are chips the
         offline card shows only when it has something to say, so each row is answered by its own whyHidden sentence. */
      ["Repair the offline copy", "repair offline copy fix the incomplete saved app missing files repair now chip", "#offlineFixNow342"],
      ["Dismiss the old-copy offer", "dismiss old copy offer stale notice update reminder hide silence chip", "#offlineStaleDismiss13266"],
      ["Protect my data", "protect my data persistent storage browser clear space low keep saved queue favourites notes backup safe", "#storKeepBtn"],
      ["Tap the record to play or pause", "vinyl record tap play pause music mode turntable spin click disc", "#vinylBtn"],
      ["Open thumbnail", "open thumbnail cover picture album art poster image full size save preview video info", "#infoThumbBtn"],
      ["Retry failed downloads", "retry failed downloads queue again error batch redownload server cold start", "#dl"],
      ["Favourites fold", "favourites fold show all show less long list first 30 library", "#favList"],
      ["Drop a YouTube link", "drop a youtube link anywhere on the page drag and drop play queue desktop drag link from another tab load video load a video open a video play a video paste a video link load a link play a link open a link put a video on load a youtube video", "#link"],
      ["Check for updates", "check for updates new version app update reload latest service worker", "#updateCheckBtn"],
      ["Save lyrics as .lrc", "save lyrics lrc file download synced karaoke lines timestamp music player save as .lrc save as lrc", "#lyricsLrcBtn"],
      ["Copy lyrics", "copy lyrics text clipboard song words paste chat note", "#lyricsCopyBtn"],
      ["Copy summary", "copy summary video info title channel length current time link share notes", "#infoSumBtn"],
      ["Watch stats as spreadsheet", "watch stats csv spreadsheet excel sheets export per day per video seconds plays download save as spreadsheet (.csv)", "#statsCsvBtn"],
      // Round 5996 new (w2): the Month report chip sits beside the spreadsheet export and was never
      // in the finder, so searching for it by name found nothing. Its name and both language rows
      // already exist from the feature itself, so this adds no new string.
      ["Month report", "month report stats summary text file this month weeks best day days watching totals calendar", "#statsMonthReportBtn"],
      // Round 6000 new (w2): the whole subtitle timing row - the chips that shift a subtitle earlier or
      // later, the readout, Reset and Save synced subtitles - was not in the finder. Searching "subtitle
      // timing" or "out of sync" found nothing at all, though F6 to F9 do the same work from the
      // keyboard. It reuses the row's own label, so no new string.
      // Round 9411 (w2): the finder matches a phrase by substring, and this entry held single words - so "subtitle timing"
      // found it and "subtitle shift", "sync subtitles", "subtitle offset", "subtitles earlier" and "subtitles later" found
      // nothing at all, which are the phrases a person with out-of-sync subtitles types. The phrases are here now.
      ["Subtitle sync (timing)", "subtitle timing subtitle shift shift subtitles sync subtitles subtitle offset subtitles earlier subtitles later subtitles out of sync out of sync timing offset align cues local video f6 f7 f8 f9 fix subtitle timing subtitle timing wrong subtitle delay adjust subtitle timing captions out of sync subtitle sync problem subtitles are late subtitles early subtitle lag make subtitles match the video subtitle timing off subtitles lag behind", "#lpSubSync"],
      // Round 9409 (w2): round 9391 added a box to type the exact shift, and nothing named it here - searching "type the
      // timing" or "12.3" found the row but never the thing that takes the number. The finder is how a person discovers a
      // control they have not used, so a new control that is not in it is one most people will not find.
      // Round 9410 (w2): the finder matches a phrase by substring, not by single words, so the keywords have to carry the
      // phrases a person types and not only the words they are made of. "exact shift" found nothing while "12.3" found the
      // row, because "exact" and "shift" were apart in the list. Both spellings of the phrase are here now.
      ["Type the subtitle timing", "type the subtitle timing type the timing type the shift exact shift exact timing exact seconds number tenths 12.3 offset box instead of tapping nudge", "#lpSubTypedIn"],
      ["Subtitle background style", "subtitle background style box outline solid black readable cue shade captions local video subtitle outline outline subtitles outline only subtitle box box behind subtitles no box behind subtitles", "#lpSubBgs"],
      ["Pause after an amount of video", "pause after plus minutes +5m timer stop video in minutes relative from now pause at", "#pauseAtInput"],
      ["Jump forward or back by an amount", "jump relative plus minus forward back skip amount +30 -1m from current time seek offset", "#jumpInput"],
      ["Save synced subtitles", "save synced subtitles download corrected timing shifted srt vtt file local video sync download subtitles save the subtitles file get subtitles out", "#lpSubSaveBtn"],
      ["Copy caption on screen", "copy caption on screen copy captions copy subtitles copy caption text clipboard the caption line on screen current cue subtitle line right now local file", "#lpSubCopy9412"],
      ["Volume and sound", "volume sound awaaz mute loud louder", "#ctl-sound"],
      ["Per-video volume", "per video volume remember own loud quiet", "#pvVolBtn"],
      ["Fade in", "fade in soft start volume rise gentle slowly night", "#fadeInRow"],
      ["Simple mode", "simple clean easy less clutter hide advanced long page", "#simpleModeBtn"],
      ["Simple mode (hide advanced cards)", "simple mode hide advanced cards setting turn on off clutter long page", "#simpleModeChk"],
      ["Rewind after a pause", "rewind pause back seconds break podcast", "#rwPauseRow"],
      ["Often used controls", "often used frequent quick bar controls top shortcuts", "#favCtlBar"],
      ["Playback speed", "speed tez slow fast 2x", "#ctl-speed"],
      ["Loop B to the video end", "loop b to the video end ab repeat outro tail last part finish end b = end b end", "#abBEndBtn"],
      ["Sort favourites A to Z", "sort favourites a to z z to a order title name arrange starred list alphabet sort a to z", "#favSortAzBtn"],
      ["Channel quality memory", "channel quality remember per channel 1080 720 4k auto applies by itself music movie", "#chQualBtn"],
      ["Sort Watch later A to Z", "sort watch later a to z z to a order title name arrange backlog list alphabet sort a to z", "#laterSortAzBtn"],
      ["Speed change pill", "speed pill popup confirm rate change 2x", "#ctl-speed"],
      ["Up next countdown with thumbnail", "up next countdown thumbnail preview auto next picture", "#lhQueue"],
      ["Finish within (minutes)", "finish fit budget minutes time speed lecture", "#fitTimeForm"],
      ["Video quality", "quality hd 1080 720 4k", "#ctl-quality"],
      ["Data and battery saver", "saver data battery low", "#ctl-saver"],
      ["Subtitles (CC)", "subtitle cc captions", "#ctl-subs"],
      ["Subtitle font", "subtitle font captions style serif rounded mono monospace letters local file look reading caption font captions font font for captions caption lettering", "#lpSubFont356"],
      // Round 9163 (w2): the size row that sizes a local file's own captions had no entry. Searching
      // "subtitle size" found the keyboard row, the app's own overlay size and the YouTube caption
      // size, and not the row in front of the reader.
      ["Subtitle size for a local file", "subtitle size local file srt vtt captions small medium large bigger text readable eyes font row", "#lpSubSizes"],
      ["Subtitle position", "subtitle position captions move raise higher lift place bottom screen local file", "#lpSubPos356"],
      ["Queue position on the mini player", "queue position mini player docked floating video 3 of 12 which number place line up", "#miniQPos356"],
      ["A-B repeat loop", "loop ab repeat practice", "#ctl-repeat"],
      ["Sleep timer", "sleep timer auto stop night", "#ctl-sleep"],
      ["Auto sleep timer", "auto sleep timer arm every night schedule bedtime forget automatic night", "#sleepArm318Btn"],
      ["Break reminder", "break rest eyes", "#ctl-sleep"],
      ["Focus sessions", "focus pomodoro study work rounds break timer", "#ctl-focus"],
      ["Gesture pad", "gesture swipe double tap seek", "#ctl-gestures"],
      ["Share, QR and save", "share qr copy link save", "#ctl-share"],
      ["Saved moments", "moment chapter bookmark", "#ctl-marks"],
      ["Notes for this video", "note notes write", "#ctl-notes"],
      ["Lyrics", "lyrics song words sing karaoke", "#ctl-lyrics"],
      ["Tap-to-sync lyrics", "lyrics sync karaoke exact line timing tap sync lines", "#lyricsSyncBtn"],
      ["Big sing-along line", "lyrics big line sing along karaoke large text", "#lyricsBigBtn"],
      ["Music mode", "music audio songs", "#musicModeBtn"],
      ["Cinema mode", "cinema dark theatre theater", "#cinemaBtn"],
      ["Skip intro", "skip intro opening start netflix", "#introBtn"],
      ["Skip outro", "skip outro ending credits end netflix", "#outroBtn"],
      ["Pause at each saved moment", "pause moment auto stop note study", "#ctl-marks"],
      ["Still watching? check", "still watching auto pause netflix ask", "#stillRow"],
      ["Sleep picture fade", "sleep fade picture dark dim last minute night screen", "#sleepPicFade"],
      ["Touch lock", "lock touch child freeze pocket tap", "#lockBtn"],
      ["Downloader (non-YouTube sites)", "download downloader mp3 trim save video", "#dl"],
      ["Play a local file, volume boost", "local file boost 300 play", "#lp"],
      ["Equalizer", "equalizer eq bass treble", "#lpEqH"],
      ["Local file subtitles", "srt sub file local", "#lpSubH"],
      // Round 5980 new (w2): the Subtitles row gained two controls that the finder never learned
      // about - the chip that hides and brings back the loaded captions (round 5957) and the chip
      // that throws the file away (round 5958). Neither could be searched for by name.
      ["Subtitles on or off", "subtitles captions turn on off hide show toggle mute local video cues turn on subtitles turn off subtitles turn captions on turn captions off hide subtitles show subtitles hide captions show captions switch subtitles off switch captions on", "#lpSubOff"],
      ["Remove subtitle file", "remove subtitle file captions clear delete unload discard local video cues", "#lpSubRm5958"],
      ["Search subtitles", "search find subtitle srt vtt word line jump text find in subtitles search in subtitles find a word in subtitles look for a word in subtitles", "#lpSubSearchQ"],
      ["Frame step and jump to time", "frame step precise jump", "#lpPrecise"],
      ["Local practice loop", "practice loop local ab", "#lpLoopBox"],
      ["Local file chapters", "chapters local", "#lpChH"],
      ["Current chapter marked on local files", "current chapter local file now playing which chapter highlight", "#lpChH"],
      ["Copy the community chapter list", "copy chapters youtube community chapter list text clipboard paste notes", "#chapBtn306"],
      ["Picture in picture (local file)", "pip picture floating", "#lpPip"],
      ["Full screen button (local file)", "full screen fullscreen button local file video iphone landscape", "#lpFullBtn"],
      ["Device mini player stays docked while scrolling", "local mini dock fixed popover scroll stability", "#lp"],
      ["Back returns to the device video", "device mini back scroll actual video return no redock", "#lp"],
      ["Device mini player respects Save and Cancel", "device mini dialog save cancel popover overlay", "#lp"],
      ["Mini player for device files", "mini player device files local file dock floating corner scroll keep watching small window", "#lp"],
      ["Add playlist to queue", "playlist youtube import", "#plBtn"],
      ["Paste a list of links", "paste many links bulk", "#plPasteBtn"],
      ["Saved playlists", "playlist saved study", "#lhPlaylists"],
      ["App data size", "app data size storage how much space device lists history notes settings kb mb", "#dataSize"],
      ["Backup reminder", "backup reminder last backup export safe storage", "#backupAge"],
      ["Add current video to a playlist", "add current video playlist now playing save", "#plAddCurBtn"],
      ["Play Music (saved music queue)", "play music saved", "#playMusicBtn"],
      ["Up next queue", "queue next upnext order", "#lhQueue"],
      ["Copy picked queue videos", "copy picked selected queue titles links clipboard subset share list selection", "#qPickBtn"],
      ["Invert queue picks", "invert picks selection opposite swap selected unselected bulk queue all except", "#qPickBtn"],
      ["Pick queue search matches", "pick search matches matching selected queue title id bulk move remove playlist filter", "#qPickBtn"],
      ["Picked running time", "picked selected duration time total length fit break budget normal speed known unknown selection", "#qPickBtn"],
      ["Pick many in queue", "pick many select multiple bulk queue organise tidy move top remove watch later", "#qPickBtn"],
      ["Remove played videos in queue", "remove played finished auto clear queue consume tidy shrink podcast clean automatic", "#qConsumeBtn"],
      ["Queue progress bar", "queue progress bar position how far through playing", "#qProg"],
      ["Queue total time", "queue total time how long length duration", "#queueTime"],
      ["Queue finish clock time", "queue finish ends clock time done when over", "#queueTime"],
      ["Share on WhatsApp", "whatsapp share send chat forward wa message", "#waBtn"],
      ["Played count on Now playing", "played times count watched before how many repeat", "#infoCard"],
      ["Up-next countdown length", "up next countdown seconds length off 3 5 10 auto next wait", "#upnextSecsRow"],
      ["Shuffle, repeat and auto-next", "shuffle repeat auto-next mix", "#shuffleQueueBtn"],
      ["Shuffle play everything", "shuffle play everything all saved videos mix favourites watch later playlists random unwatched", "#qAllShufBtn475"],
      ["Music mode from your own key", "music mode own key keyboard shortcut bind songs audio vinyl toggle", "#xkRow280"],
      ["Mark as watched", "watched mark done finished tick seen pill", "#watchedBtn"],
      ["Watch later", "later save", "#lhLater"],
      ["Watch later auto-remove", "later auto remove finished clean", "#laterAutoBtn"],
      ["Favourites and Surprise me", "favourite favorite surprise random", "#lhFavs"],
      ["Recently watched history", "history recent watched", "#lhHist"],
      ["Continue watching", "continue resume left off", "#lhContinue"],
      ["Watch stats and daily goal", "stats statistics goal time watched today", "#lhStats"],
      ["When you watch (hour chart)", "hours pattern time of day when watch morning night", "#lhStats"],
      ["Search your videos", "find library videos", "#libSearch"],
      ["Voice search", "voice speak mic microphone talk search", "#libSearch"],
      ["Export backup", "backup export json", "#libExport"],
      ["Import backup", "backup import restore json", "#libImport"],
      ["Accessibility: larger text, contrast, low-end mode", "accessibility big text contrast low end slow", "#a11yH"],
      // Round 9166 (w2): the settings inside the help panel had no row of their own - the section row
      // scrolled to the heading and left the reader to hunt for the switch they named. Each row below is
      // the control itself, and its title is the label already on screen, so the translated row is the
      // one the app already carries.
      ["Larger text", "larger text bigger font size readable eyes accessibility", "#a11yBig"],
      ["High contrast (solid colors, strong borders)", "high contrast solid colours borders accessibility vision", "#a11yHc"],
      ["Low-end mode (lighter effects for slow phones)", "low end mode lighter effects slow phone weak device performance laggy lag stutter choppy", "#a11yLow"],
      ["Calm motion (keep glass, stop animations)", "calm motion stop animations reduce motion glass accessibility", "#a11yCalm"],
      ["Resume when I come back", "resume when i come back return continue where i left off settings", "#autoResumeChk"],
      ["Moving background (slow drifting colours)", "moving background drifting colours animated backdrop settings", "#bgMotionChk"],
      ["Reset to default", "reset to default everything settings start over factory", "#resetAllBtn"],
      ["Clear the never-suggest list", "clear never suggest list forget blocked suggestions reset", "#neverClr316"],
      ["Problem report preview", "problem report preview text what is sent bug details", "#reportText"],
      ["Send by email", "send by email problem report bug mail", "#reportMail"],
      ["Copy report", "copy report problem bug clipboard", "#reportCopy"],
      ["Portable theme files", "portable theme files import export share colours appearance .vplook privacy review candidate", "#tlExchange538"],
      ["Theme fitting room", "theme fitting room preview audition compare colours candidate try revert keep safe twenty seconds background palette appearance", "#themeLab538"],
      ["Designer themes", "designer themes palette sunset ocean forest rose lavender amber mint graphite colour background look appearance", "#dtRow534"],
      ["App color", "color colour accent custom", "#accentT"],
      ["Match the video colour", "match video colour accent thumbnail adaptive tint app color", "#accentRow"],
      ["Watch next card when a video ends", "finished end what next replay surprise watch later card", "#playerHeading"],
      ["Settings and reset", "settings reset default", "#settingsH"],
      ["Replay welcome tour", "tour welcome intro guide", "#tourReplayBtn"],
      ["Report a problem", "report problem bug feedback email", "#rpH"],
      ["Keyboard shortcuts", "keyboard shortcut keys", "#scBox"],
      ["Listening help (screen off)", "screen off background listen premium", "#backgroundHelp"],
      ["Stop the sleep timer from the floating pill", "sleep timer stop cancel floating pill countdown off cross", "#ctl-sleep"],
      ["Sort Oldest first", "sort order oldest first old date watch later history favourites arrange", "#lhLater"],
      ["Slash focuses the library search", "slash keyboard shortcut focus search library find jump", "#libSearch"],
      ["Trim old Watch later videos", "trim old watch later 30 days clean backlog tidy stale", "#laterTrimBtn"],
      ["Copy the current lyric line", "copy lyric line current sing along karaoke clipboard share quote copy this line", "#lyrLineBtn"],
      /* Round 16971 (w6): three rows reached this chip and every one of them named an effect, so "Save this moment" -
         the words on the chip - reached none of them. */
      ["Save this moment", "save this moment save a moment mark bookmark add a moment timestamp", "#markAddBtn"],
      ["Responsive language switching", "language hindi gujarati switch responsive batching", "#langBtn"],
      ["What's new", "new latest recent additions updates features whats new", "#whatsNewCard"],
      ["Reschedule a watch reminder", "reschedule edit reminder change time date saved alarm cancel edit", "#remindCard517"],
      ["Reminder shows in the tab title", "reminder tab title alert other tab alarm due visible", "#remindCard517"],
      ["Reminder sound", "reminder chime beep sound alarm ring due audio", "#remindCard517"],
      ["Reminder notification", "reminder notification system alert background tab permission os popup banner hidden minimised", "#remindCard517"],
      ["Schedule a watch date", "schedule watch date future calendar reminder thirty days day month", "#remindCard517"],
      ["Watch reminder", "watch reminder alarm nudge remember to watch saved video time clock 7pm tonight tomorrow snooze bell", "#remindCard517"],
      ["Earlier additions", "earlier additions previous older whats new features archive history list show more", "#wnewArch475"],
      ["Start view", "start view open opens landing scroll section on launch visit home", "#startViewRow318"],
      ["Watch later added date", "watch later added date when saved how old days ago", "#lhLater"],
      ["Length on Watch later rows", "watch later length duration minutes how long each row pick fit break short", "#lhLater"],
      ["Length on every row", "length duration minutes how long each row queue favourites history search", "#lhQueue"],
      ["Queue search matches", "queue search results matches word filter bulk add saved videos", "#libQueueMatchBtn"],
      ["Save search matches to Watch later", "save search matches results watch later bulk add saved videos find hits park later", "#libLaterMatchBtn"],
      ["Pin favourites to the top", "pin favourite top keep important first p pinned", "#lhFavs"],
      ["Pin in Watch later", "pin watch later top keep important first must watch next saved", "#lhLater"],
      ["Pause when headphones disconnect", "pause headphones unplug disconnect bluetooth earphones wire out", "#unplugChk"],
      ["Only unwatched in Watch later", "watch later unwatched filter hide watched backlog left to watch", "#laterUnwBtn"],
      ["Sleep countdown on the video", "sleep timer countdown pill video pause time left clock", "#ctl-sleep"],
      ["Milestone cheers", "milestone progress 25 50 75 percent cheer celebrate halfway done milestones", "#mileBtn"],
      ["Vinyl look", "vinyl record disc spinning turntable retro music mode song", "#vinylBtn"],
      ["Watch map", "watch map seen parts glow strip seek bar progress watched rewatch skipped", "#wmapBtn"],
      ["Music visualizer", "visualizer dancing bars music sound waves audio animation local file", "#lpVizBtn"],
      ["Low-end suggestion on slow phones", "low end mode suggestion slow phone weak device lighter effects offer turn on once cores memory performance", "#a11yLowT"],
      ["Quality lock", "quality lock keep same quality every video remember hd 1080p 720p 480p auto data saver preference", "#qLockBtn"],
      ["Mono sound", "mono sound one ear single earphone both ears same channel downmix stereo fold local file hearing weak ear", "#lpMonoBtn"],
      ["Night sound", "night sound compressor loud quiet even soft late listening volume local file", "#lpNightBtn"],
      ["Left-right balance", "balance left right ear pan stereo earphone louder sound", "#lpBal"],
      ["Play flash", "play flash pause icon ripple pop video centre confirm glass", "#playFlashBtn"],
      ["Player tilt", "tilt 3d lean pointer mouse glass shine perspective move frame", "#tiltBtn"],
      ["Auto lyrics", "auto lyrics fetch find online lrclib song words karaoke internet sing along", "#lyricsAutoBtn"],
      ["Sync nudge", "lyrics timing shift earlier later offset nudge half second fix sync", "#lyrNudgeBack"],
      ["Night warm", "night warm picture sepia tint eyes late evening automatic colour", "#nightWarmBtn"],
      ["Progress line", "progress line bar bottom video fills watched mini player glance", "#progLineBtn"],
      // Round 9097: the three list cards each carry a chip that says "Save as text file", and typing that label
      // into the finder returned nothing at all - the history row was named "History as text file" and the other
      // two lists had no row, so the words printed on the button were not words the finder answered. Each list
      // has its row now, and each carries the chip's own words.
      ["History as text file", "history recently watched save text file save as text file export download list links dates finished record", "#histTxtBtn"],
      ["Save Watch later as a text file", "watch later save text file save as text file export download list links txt keep", "#laterTxtBtn"],
      ["Save favourites as a text file", "favourites save text file save as text file export download list links txt keep", "#favTxtBtn"],
      ["Watch later total time", "watch later total time length duration how long backlog saved list plan evening", "#laterTime"],
      ["Favourites total time", "favourites total time length duration how long starred saved heart list rewatch evening plan", "#favTime"],
      ["Daily watch limit", "daily limit cap stop total watch time today enough rest pause sleep", "#dlimChips"],
      ["Skip watched in queue", "skip watched finished seen queue next auto-next backlog left unwatched", "#qSkipWBtn"],
      ["Captions when muted", "captions cc subtitles auto mute muted sound off read quiet night", "#ccMuteBtn"],
      ["Favourite channels", "channel channels save star favourite creator subscribe open youtube", "#chanRow"],
      ["Daily goal ring", "goal ring daily target today watch time progress circle stats fill golden", "#goalRingBtn"],
      ["Watch badges", "badge badges achievement trophy reward unlock streak collector owl early marathon", "#badgesWrap"],
      ["Paused clock", "paused clock idle big glass time video stopped break away", "#pauseClockBtn"],
      ["Skip ripple", "skip ripple bubble seek jump back forward 10 seconds feedback video", "#skipRippleBtn"],
      ["Film bars", "film bars letterbox black bars cinema widescreen movie look video frame", "#filmBarsBtn"],
      ["Cinema curtains", "curtains theatre movie red velvet open close reveal start end show cinema", "#curtainsBtn"],
      ["Speed streaks", "speed streaks fast lines motion playback rate quick video sweep faster than normal", "#streaksBtn"],
      ["Live frame", "live frame border ring rainbow flowing gradient glowing edge video neon playing", "#liveFrameBtn"],
      ["Starlight", "starlight stars twinkle night sky background page sparkle pretty dark room", "#starsChk"],
      ["Snowfall", "snowfall snow flakes falling drifting winter page background pretty cozy", "#snowChk"],
      ["Video reflection", "video reflection mirror poster under frame cover flow glass pretty shine", "#reflChk"],
      ["Channel speed memory", "channel speed remember always this channel creator auto apply rate favourite", "#chSpeedBtn"],
      ["Queue unwatched from Watch later", "queue unwatched watch later add all backlog bulk move play saved", "#laterQueueBtn"],
      ["Pick for me", "pick for me suggest choose what to watch time budget minutes free fits watch later smart suggestion", "#laterPickBtn"],
      ["Fireflies", "fireflies firefly glow glowing wanderers lights garden night page background pretty ambient", "#fflyChk"],
      ["Tap ripples", "tap ripples rings touch pond water circle feedback page glass alive", "#tapRipChk"],
      ["Video reveal", "video reveal load fade glass soft intro transition frame pretty unveiling shine", "#revealChk"],
      ["Finish burst", "finish burst sparks celebration ribbon video ends done complete cheer confetti end", "#finChk"],
      ["Note mark on lists", "note mark pill lists rows library favourites watch later history queue search written remember see glance", "#notesH"],
      ["Queue unwatched favourites", "queue unwatched favourites unfinished not watched add all bulk evening play saved", "#favQueueUnwBtn"],
      ["Watch later from the mini player", "watch later mini player save parking floating docked small chip current video", "#miniLater"],
      ["Mute from the mini player", "mute unmute mini player sound silence volume floating docked pip small", "#miniMute"],
      ["Copy your picked local files", "copy list copy selected local files list names sizes clipboard share note whatsapp music folder", "#lpCopyBtn"],
      ["Copy your saved channels", "copy saved channels list favourite channel names links clipboard share friend whatsapp", ".chan-copy"],
      ["Copy your lists", "copy list watch later favourites history clipboard paste share chat titles links", "#laterCopyBtn"],
      ["Copy a playlist", "copy playlist list titles links clipboard paste share chat note text numbered", "#lhPlaylists"],
      ["Change favourites order", "change favourites order sort cycle newest a to z top rated shortest longest order time", "#favSortBtn"],
      ["Clear watched in Watch later", "watch later clear watched finished seen clean tidy backlog remove done", "#laterClrWBtn"],
      ["Undo a removal", "undo remove restore bring back mistake deleted row watch later favourites", "#lhLater"],
      ["Cinema settle", "cinema settle pause vignette frame rests dim edges paused relax still", "#settleChk"],
      ["Theme wave", "theme wave colour wave pours page theme button transition circle wipe pretty", "#waveChk"],
      ["Premiere countdown", "premiere countdown start clock time video plays by itself schedule movie night watch party", "#premRow"],
      ["Title card", "title card movie name sweeps frame start cinema intro pretty glass", "#titleChk"],
      ["Line up my evening", "line up my evening plan queue time budget minutes free watch later fill fit tonight batch several videos", "#laterPlanBtn"],
      ["Today at a glance", "today at a glance watch time goal progress strip start home stats quick peek streak", "#todayStrip"],
      ["React on video", "react on video emoji burst floating hearts fire clap laugh live stream pill video frame fun", "#reactChk"],
      ["Moment comet", "moment comet bookmark save dot seek bar fly spark glowing feedback saved moment", "#markAddBtn"],
      ["Backlog forecast", "backlog forecast watch later pace days clears estimate when done finish plan saved list", "#laterPace"],
      ["Playlist watched progress", "playlist watched progress how many finished seen done track study course season", "#lhPlaylists"],
      ["Rain glass", "rain glass raindrops trickle window weather cozy water drops glass video pretty ambience", "#rainChk"],
      ["Dream orbs", "dream orbs soft lights bokeh drift paused video glow pretty calm breathe", "#orbsChk"],
      ["Add to playlist from any list", "add to playlist file organise folder any list row watch later favourites history save into playlist collection tidy", "#lhLater"],
      ["Sort stats by plays", "stats sort plays most replayed count times played order top videos ranking", "#statsPlaysBtn"],
      ["Finish rate", "finish rate percent completed watched started videos stats insight how many finish end completion", "#lhStats"],
      ["Aurora glow", "aurora glow northern lights colours ribbons drift video frame pretty ambience sky", "#auroraChk"],
      ["Volume waves", "volume waves ripples rings sound level loud quiet feedback glass frame", "#vwaveChk"],
      ["Start over", "start over beginning restart from zero resumed partway video watch again fresh", "#infoCard"],
      ["Queue all of Continue watching", "queue all continue watching resume unfinished line up evening add every video", "#contQueueBtn"],
      ["Time left in Continue watching", "time left remaining continue watching how much left unwatched minutes fit break", "#lhContinue"],
      ["Magnetic moments", "magnet magnetic snap moment dot seek bar stick sticks exact saved moment scrub drag", "#seek"],
      ["Fine scrub", "fine scrub precise exact second press hold seek bar slow accurate adjust", "#seek"],
      ["Play unwatched from a playlist", "playlist play unwatched only left to watch course continue fresh unseen skip finished remaining", "#lhPlaylists"],
      ["Watch later length filter", "watch later length filter under 10 minutes 10-30 over 30 short medium long video fit time break quick", "#laterLenBtn"],
      ["Seek comet", "seek comet trail glow sparks follow scrub drag bar pretty tail light", "#scometChk"],
      ["Elastic edges", "elastic edges rubber band bounce spring seek bar start end edge scrub overshoot", "#seek"],
      ["Whip pan", "whip pan seek jump travel motion blur frame slide spring landing forward rewind fling", "#seek"],
      ["Moment beacon", "moment beacon saved moment pass spark pill name seek bar dot playback reaches announce", "#markAddBtn"],
      ["Skip seen parts", "skip seen parts rewatch already watched watched part section skip ahead seen before watch map chip jump past second time", "#sskipBtn"],
      ["Channel volume", "channel volume remember always this channel creator auto apply sound loud quiet level per channel", "#chVolBtn"],
      ["Loop pulse", "loop pulse a-b repeat wrap again ring count practice loop full video repeat turning feedback", "#abLabel"],
      /* Round 16971 (w6): the only row that reached this chip was the effect that pops when it is pressed, so
         typing the words printed on the chip found nothing at all. The chip has a row with its own words now. */
      ["Add to favourites", "add to favourites favourite star save this video to my favourites favs library", "#favBtn"],
      ["Mute pop", "mute pop sound on off unmute icon centre frame confirm feedback speaker waves", "#muteBtn"],
      ["Rotate picture", "rotate picture turn sideways 90 180 270 degrees phone video orientation portrait landscape tilted straighten", "#rotRow"],
      ["Mute break", "mute break timed mute for seconds ad loud intro restore sound automatically temporary quiet", "#muteBreakRow"],
      ["Slow-mo drift", "slow mo slow motion drift dreamy haze blobs floating lights slow speed 0.25 0.5 0.75 playback dream calm glass", "#speedChips"],
      ["Full screen bloom", "full screen bloom zoom spring light sweep sheen entering leaving fullscreen big picture glass ceremony", "#fsBtn"],
      ["Snooze in Watch later", "snooze watch later park hide till tomorrow 3 days week wake backlog not now postpone dim bottom", "#lhLater"],
      ["Check a backup", "check backup look inside file before import verify valid what is in safe counts exported date", "#libCheck"],
      ["Home stretch glow", "home stretch glow ending soon almost over finish warm golden embers sunset final seconds approaching end video about to end", "#seek"],
      ["Quality shine", "quality shine picture hd 1080 720 4k crisp sharpen sheen sweep change resolution clear auto best", "#qualityChips"],
      ["Recent searches", "recent searches history search again library chips repeat last words quick retype", "#libSearch"],
      ["Find in all moments", "find moments search saved moment name all videos jump bookmark marked spot chapter", "#markFindSum"],
      ["Videos in a playlist", "playlist videos items list inside see view reorder arrange order move up down remove play from position manage tidy contents", "#lhPlaylists"],
      ["Speak your note", "speak note voice dictate microphone talk hands free write words typing notes", "#noteMicBtn"],
      ["Time in the tab title", "tab title time left remaining playing paused browser tab bar another tab glance background switch window name", "#tabTimeChk"],
      ["Pause at a time", "pause at time stop timer part segment minute second watch only stop before ending jump seek one shot", "#pauseAtForm"],
      ["Library cascade", "library cascade rows rise stagger list repaint appear animation queue up next watch later favourites recently watched sort filter soft entrance", "#lhQueue"],
      ["Now playing lift", "now playing lift card spring sheen glass sweep info title channel new video load arrival entrance under frame ceremony", "#infoCard"],
      ["Toast spring", "toast spring notification bottom message confirm confirmation pop up springy sheen glass feedback saved cleared", "#vpToast"],
      ["Toast timer line", "toast timer line countdown drain bar bottom notification note how long stays visible undo time left accent", "#vpToast"],
      ["File picked queue videos into a playlist", "playlist picked selected queue pick many file folder add collection organise bulk many at once save into", "#qPickBtn"],
      ["Star picked queue videos", "star favourite picked selected queue pick many add favourites like save heart bulk many at once", "#qPickBtn"],
      ["New badge shine", "new badge shine shimmer glint light sweep whats new card latest additions sparkle gloss", "#whatsNewList"],
      ["Voice note on a video", "voice note record microphone spoken memo audio per video listen delete notes card", "#vnoteRow294"],
      ["My month card", "month card 30 days monthly picture share png watch stats calendar glow habit image", "#monthCardBtn294"],
      ["Speed ceiling", "speed ceiling cap top maximum fastest limit kids 2x mistake lock rate", "#speedCapRow294"],
      ["Sort queue by channel", "sort queue channel creator group same channel together order a to z sort by channel", "#sortChanQueueBtn294"],
      ["Reverse the queue", "reverse queue flip order backwards last first upside down reverse order", "#reverseQueueBtn"],
      ["Alarm days", "alarm days weekdays weekend which days ring daily alarm schedule monday friday sunday off", "#alarmDaysRow295"],
      ["Alarm volume", "alarm volume louder ring wake hear loud restore quiet evening volume back", "#alarmVolRow295"],
      ["Alarm backup tone", "alarm backup tone beep silent fail video did not start wake fallback sound test network down", "#alarmToneRow295"],
      ["Stall watch", "stall watch buffering stuck frozen spinner loading hang reload auto recover video not moving", "#wdBtn295"],
      ["Playback error log", "playback error log history recent errors code copy report problem diagnose failed videos record", "#errCard295"],
      ["Loop library", "loop library all saved loops every video a-b practice play jump across videos list", "#loopLibCard296"],
      ["Share a saved loop", "share saved loop link copy send friend practice a-b library loop", "#loopLibCard296"],
      ["Manage saved loops", "manage saved loops rename remove delete practice loop library clean up edit name old drill", "#loopLibCard296"],
      ["Search saved loops", "search loop library drills filter video title name time browse all more results practice", "#loopLibCard296"],
      ["Hop between parts", "next previous chapter part hop jump skip podcast section navigate", "#chapNext464"],
      ["Channel names on list rows", "channel name author creator shown on queue watch later history favourites search list rows who made the video at a glance", "#queueList"],
      ["Saved while offline", "offline no internet save link for later waiting for internet pending links play queue when back online network down", "#offLinks470"],
      ["Now in chapter", "now in chapter current chapter name now playing which part section live position seek bar restart community", "#chapNow408"],
      ["QR for handoff", "qr handoff continue another device scan code phone laptop tv move watching queue position camera", "#handoffQr410"],
      ["Share from this chapter", "share from this chapter link starts chapter beginning send friend lecture tutorial part section copy", "#chapShare410"],
      ["Share at this speed", "share at this speed link plays video current speed 1.5x 2x pace send friend lecture tutorial watch faster slower", "#speedLink409"],
      ["Saved lyrics library", "saved lyrics library all songs words every video play sing along list", "#lyricLibCard377"],
      ["Saved moments library", "saved moments library all marked videos every video bookmarks spots list jump first moment", "#momLibCard378"],
      ["Voice notes library", "voice notes library all spoken memos audio notes every video listen play recordings microphone", "#vnoteLibCard380"],
      ["Notes library", "notes library all typed notes every video written list open see note card", "#noteLibCard381"],
      ["Photo notes library", "photo notes library all picture image notes every video textbook whiteboard view gallery", "#vphotoLibCard381"],
      ["Timestamped notes library", "timestamped notes library notes at a time timed notes every video jump first note list all", "#tnoteLibCard382"],
      ["Find in all timed notes", "find in all timed notes search every timed note text words across videos jump second note at a time", "#tnoteFindCard383"],
      ["Bigger history", "bigger history keep more videos longer history size 50 100 200 rows remember older watched cap newest", "#histKeepBtn395"],
      ["Park the playing video", "park playing video not now watch later skip save for later next queue mood park this video park video", "#parkBtn296"],
      ["Welcome back", "welcome back greeting yesterday watched queue continue resume first open day hello", "#greetCard296"],
      ["Colour-blind safe look", "colour blind color safe palette accent accessibility underline active state hue vision deuteranopia", "#cbSafe296"],
      ["Automatic backup", "automatic backup auto download export weekly monthly schedule save file protect data", "#autoBkRow296"],
      ["Tempo trainer", "tempo trainer ab loop faster slower each loop pass practice speed steps ladder music dance language drill", "#tempoRow297"],
      ["Filter the queue", "filter queue find row title thin hide rows long queue search within up next list", "#qFilterRow297"],
      ["Pin queue rows", "pin queue rows protect keep clean up chips clear upcoming trim drop shorts long dedupe safe guard", "#queueList"],
      ["Volume steps", "volume steps step size arrow keys swipe wheel voice louder softer fine coarse one five ten twenty", "#volStepRow297"],
      ["Copy loop link", "copy loop link share a-b repeat section friend send url from to armed", "#abLinkBtn298"],
      ["Loop for minutes", "loop for minutes timed a-b repeat practise drill clock stop after practice", "#loopMinRow298"],
      ["Manage app storage", "manage app storage space size clear delete entries device full cleanup keys", "#storageCard298"],
      ["Photo note on a video", "photo note picture image attach camera gallery page whiteboard pose diagram per video", "#vphotoRow298"],
      ["Video card", "video card share image picture thumbnail qr poster send friend png now playing", "#vidCardBtn298"],
      ["Playlist default volume", "playlist default volume per playlist loud quiet music lullaby workout level", "#plList"],
      ["Copy moments link", "copy moments link share saved moments marks friend send url chapters spots", "#markLinkBtn299"],
      ["Loop breather", "loop breather rest pause between a-b loop passes practice breathe break repeat", "#abRestRow299"],
      ["Per-video quality memory", "per video quality remember this video 1080 720 480 one blurry upload exception", "#pvQualBtn299"],
      ["Remember speed per file", "remember speed per file local files lecture song own rate each file", "#lpSpdMemRow299"],
      ["Voice cut", "voice cut karaoke remove vocals centre middle sing along local files music only instruments", "#lpVcutBtn300"],
      ["Local playback recovery", "local playback recovery retry source reload stalled file direct media error last good position connection", "#localRecovery346"],
      ["Resume saved media links", "saved direct media links resume progress continue position remember playback", "#mediaResume347"],
      ["Import media playlists into the queue", "m3u direct media import selected queue fifty links without saving shelf preview playlist file text", "#mediaImport347"],
      ["Media queue recovery", "media queue failed links error automatic skip recovery countdown cancel privacy sleep source next", "#mediaQueueRecovery349"],
      ["Edit media collection", "edit media collection playlist draft names links reorder remove add save cancel conflict protection", "#mediaEditor349"],
      ["Media link collections", "named direct media playlists save restore queue collections multiple groups audio video links backup", "#mediaCollections349"],
      ["Export media playlists", "export direct media links playlist m3u txt transfer portable download selected names vlc", "#mediaExport349"],
      ["Media link queue", "direct media links queue playlist audio video auto next previous reorder tab streams", "#mediaLinkQueue347"],
      ["Import direct-media playlists", "m3u m3u8 direct media audio video import playlist preview text links saved shelf review", "#mediaImport347"],
      ["Saved media links", "saved direct media links audio video streams bookmark shelf collection named source library", "#mediaShelf346"],
      ["Play link", "play direct media link mp4 mp3 webm m4a ogg url http stream file address paste online hosted", "#lpLinkRow303"],      ["Double-click full screen", "double click local video full screen toggle desktop mouse picture big cinema", "#lpVideo"],      ["My wallpaper", "my wallpaper own photo picture backdrop background image behind glass personalise", "#wallpaperRow303"],      ["Left-handed layout", "left handed lefty swap gesture pad sides double tap seek left hand thumb", "#leftHandRow303"],      ["My EQ presets", "my eq presets save custom equalizer bass middle treble own named preset local files sound", "#lpEqCustRow303"],      ["Mini player size", "mini player size large bigger floating docked video enlarge small corner standard", "#miniSizeBtn304"],      ["Sleep timer in the mini player", "sleep timer mini player floating bedtime moon chip 15 30 60 minutes off small screen", "#miniSleepBtn304"],      ["History length filter", "history length filter recently watched short long videos under 10 10-30 over 30 minutes find", "#histLenBtn304"],      ["Favourites length filter", "favourites length filter saved short long videos under 10 10-30 over 30 minutes find", "#favLenBtn304"],      ["Playlist length filter", "playlist length filter videos box short long under 10 10-30 over 30 minutes find", "#plList"],




      ["Dialogue boost", "dialogue boost voice louder speech hear films lectures interviews quiet voice loud music local files", "#lpDbBtn302"],
      ["Pinch to zoom on local files", "pinch zoom two fingers local video magnify closer read slide scoreboard drag pan", "#lpPinchHint302"],
      ["Playlist lock", "playlist lock unlock protect accidental delete rename remove videos safe", "#lhPlaylists"],
      ["Remember EQ per file", "remember eq equalizer bass treble per file each file sound settings local", "#lpEqMemBtn302"],
      ["Mini player: any corner", "mini player move drag grip corner top bottom floating picture in picture place", "#miniGrip302"],
      ["Vibe presets", "vibe presets nightcore slowed reverb mood one tap speed pitch hall local files", "#lpVibeRow300"],
      ["Double-tap seek", "double tap seek local video jump 10 seconds left right middle play pause touch phone", "#lpDtapHint300"],
      ["Save queue as .m3u", "save queue m3u export download playlist file vlc kodi import other player", "#queueM3uBtn300"],
      ["Drift-off sound", "drift off sound sleep timer rain ocean white noise after timer fall asleep 30 minutes", "#sleepAfterRow300"],
      ["Remember volume per file", "remember volume per file boost level loud quiet each file local music lecture song gain", "#lpVolMemRow301"],
      ["My looks", "my looks saved theme accent colour preset night day mood one tap switch look outfit style", "#myLooksRow301"],
      ["Take a break", "take a break now manual rest card pause eyes tired countdown one two five minutes resume", "#takeBreakBtn301"],
      ["Playlist default quality", "playlist default quality per playlist 1080p 720p auto cinema music data saver hd", "#plList"],
      ["Alarm fade-in", "alarm fade in gentle wake soft start rising volume gradual morning light sleeper", "#alarmFadeRow297"],
      ["Finder cascade", "finder cascade search everything palette ctrl k results rise stagger entrance rows open soft cascade glass", "#palBtn"],
      ["Loop a moment", "loop a moment repeat section chorus part again and again hands free saved moment a-b between moments replay", "#markList"],
      ["Top channels", "top channels most watched creators ranking watch time stats favourite channel who watch most", "#lhStats"],
      ["Thumb shimmer", "thumb shimmer thumbnail skeleton loading glow list rows playlist covers pictures while loading", "#lhQueue"],
      ["Glass switches", "glass switches settings toggles iphone style on off switch look premium controls accessibility", "#autoPauseChk"],
      ["Speed keys", "speed keys keyboard shortcut slower faster playback speed less greater than shift comma period step 0.25 2x rate", "#sc14"],
      ["Stats grow", "stats grow bars chart week days hours calendar watch time statistics numbers grow rise pop in entrance animate progress card", "#lhStats"],
      ["Dock glide", "dock glide mini player corner spring slide up settle back dock undock scroll down small floating player entrance animation", "#playerDock"],
      ["Glass hints", "glass hints tooltip help bubble explain what chip does hover player bar effects info", "#cinemaBtn"],
      ["Menu lift", "menu lift floating top bar feature menu scroll shadow glass sticky navigation raise", "#featNav"],
      ["Queue remembers its place", "queue remembers place current row reload reopen app continue where you left off next auto-next previous marker saved", "#lhQueue"],
      ["P for previous video", "previous video key p keyboard shortcut queue back last played before", "#sc15"],
      ["W for Watch later", "watch later key w keyboard shortcut save for later add remove toggle playing video backlog", "#sc16"],
      ["Chip glow", "chip glow effect chips on glow breathe pulse status light player bar which effects running lit on", "#fxRow"],
      ["Live border", "live border now playing card edge glowing accent ring moving light glow around card on air playing", "#infoCard"],
      ["Y to copy link", "copy link key y keyboard shortcut share at this time current time timestamp clipboard subtitles off captions", "#sc17"],
      ["G to jump to a time", "go to time key g keyboard shortcut jump seek focus box type minutes seconds timestamp", "#sc18"],
      ["H for Favourites", "favourites key h keyboard shortcut heart star favorite save like add remove playing video", "#sc19"],
      ["U to undo a seek", "undo seek back jump mistake wrong place oops return lost place keyboard shortcut u toggle", "#sc20"],
      ["Ready glow", "ready glow link box input ring accent edge turning siri glow button breathe pulse valid link pasted waiting next tap obvious", "#linkInput"],
      ["Search frost", "search frost palette ctrl k frosted glass backdrop blur dim behind search spring entrance card veil", "#palBtn"],
      ["Glass sliders", "glass sliders volume slider fill liquid accent track frosted thumb dimmer equalizer balance boost iphone drag glow", "#vol"],
      ["Heading tiles", "heading tiles section icons frosted glass tile heading icon settings style iphone tinted squares link player downloader file help library", "#linkHeading"],
      ["Play next", "play next queue as next insert after current play next up first link add before rest lined up", "#queueNextBtn"],
      ["Sort queue by length", "sort queue length shortest longest first order duration arrange quick short evening long sort by length", "#sortLenQueueBtn"],
      ["Card float", "card float hover lift glass cards raise shadow edge float desktop mouse pointer mac gentle", "#ctl-sound"],
      ["Accent bloom", "accent bloom app color colour dot ring pop glow picked swatch theme tint match video custom", "#accentRow"],
      ["Watch later feed", "watch later feed auto play queue runs out finished empty continue binge unwatched next automatic keep playing backlog evening", "#qFeedBtn"],
      ["D for dark or light theme", "d key dark light theme toggle switch keyboard shortcut night day quick eyes bright dim", "#sc21"],
      ["Menu edge fade", "menu edge fade feature menu links ends soft fade melt ios carousel more links off edge scroll hint swipe", "#featNav"],
      ["Play-pause pop", "play pause button pop spring squash stretch animation transport state flip feedback", "#playBtn"],
      ["Recommended", "recommended device videos vlc shelf continue watching finish play again most played opened files next local suggestion", "#lpRecs505"],
      ["Tech stats", "tech stats for nerds live quality buffer resolution frames dropped speed volume playback technical player information overlay panel", "#techStatsBtn506"],
      ["Recent switcher", "recent switcher alt tab quick switch last videos watched continue replay thumbnails arrows enter keyboard history strip", "#rswBtn506"],
      ["Sleep fade length", "sleep fade length sound picture fade out last seconds minutes how long gentle volume dim choice", "#sleepFade"],
      ["Find your videos in Search", "find your videos in search palette ctrl k library favourites watch later queue history title play खोज वीडियो શોધ વીડિયો", "#palBtn"],
      ["Retime playback cues", "retime playback cues shift earlier later timing offset align two anchors points proportional stretch undo device cue sheet review", "#pcTiming513"],
      ["Skip-ahead cue", "skip ahead cue jump to time seek intro ads forward backward device file automatic cue sheet playback", "#playbackCues509"],
      ["YouTube cue sheet", "youtube cue sheet timed automatic speed volume pause jump cues arm playlist video automation", "#ytCues514"],
      ["Theme spin", "theme spin icon rotate turn animation dark light midnight auto chip button change sun moon", "#themeBtn"],
      ["I to copy title and link", "copy title link key i keyboard shortcut share paste chat name video text clipboard send friend whatsapp", "#sc23"],
      ["Z to skip and remove", "skip remove queue key z keyboard shortcut drop bad video next delete current playing not liking undo", "#sc24"],
      ["Q to find it in the queue", "queue find key q keyboard shortcut locate playing video current row scroll highlight ring where am i long queue", "#sc22"],
      ["Move to end", "move to end bottom queue pick many send last later rest plays first not in the mood reorder", "#qPickBtn"],
      ["Play picked next", "play picked next selected queue right after current now playing following upcoming sooner priority reorder pick many", "#qPickBtn"],
      ["Row hover lift", "row hover lift library rows queue favourites watch later history playlist raise float shadow thumbnail zoom desktop mouse pointer poster", "#lhQueue"],
      ["Drag lift", "drag lift queue row reorder pick up move grip float shadow glass edge iphone icon grab grabbing", "#lhQueue"],
      ["Landing glow", "landing glow menu tap jump section highlight halo teal edge fade scroll arrive find place ios style", "#lhQueue"],
      ["Glass scrollbar", "glass scrollbar scroll bar thumb slim teal track desktop laptop page scroll ios style hover", "#lhQueue"],
      ["Glass selection", "glass selection highlight select text tint teal blue caret cursor input ios style copy", "#lhQueue"],
      ["Copied tick", "copied tick copy confirmation green check pop chip button clipboard feedback receipt copy list title link", "#infoCopyBtn"],
      ["Skip to the player", "skip link keyboard tab screen reader accessibility jump player main content first focus", "#skipLink"],
      ["Copy as chapters", "chapters copy youtube description 0:00 timestamps list moments paste video description creator", "#markChapBtn"],
      ["Private viewing", "private viewing incognito do not record history watch stats resume continue watching hide privacy secret", "#privChk"],
      ["Copy embed code", "embed code iframe website blog html page share paste player snippet nocookie", "#embedBtn"],
      ["Copy as Markdown link", "markdown link notion obsidian github notes copy title timestamp bracket paste", "#mdLinkBtn"],
      ["Home and End keys", "home end key keyboard shortcut jump start beginning finish last end of video seek first second", "#sc26"],
      ["O to open on YouTube", "o key open playing video on youtube same second timestamp keyboard shortcut", "#sc27"],
      ["Clear upcoming but keep the playing video", "clear upcoming queue keep current playing drop rest remove after now playing tidy", "#clearUpcomingBtn"],
      ["Queue rows show when each video starts", "queue row start time estimated begins clock when will each video start eta schedule upcoming", "#lhQueue"],
      ["E to queue the playing video", "queue this video playing now key e keyboard shortcut add end of queue current chip now playing link opened from history", "#sc25"],
      ["Empty breath", "empty breath list icon tile pulse glow idle alive queue watch later favourites history nothing here ios widget", "#lhQueue"],
      ["Switch ring", "switch ring toggle switch ring pulse flip on off settings saver accessibility checkbox confirmation glass ios haptic", "#saverData"],
      ["Trim old history", "trim old history clean older than thirty days month prune delete privacy recently watched tidy shrink forget", "#histTrimBtn"],
      ["Queue favourites", "queue favourites starred hearts add all favourite list evening rewatch play every liked bulk saved", "#favQueueBtn"],
      ["Queue unfinished", "queue unfinished started half watched finish what i began history recently watched continue resume add all partly incomplete", "#histQueueBtn"],
      ["Menu bubble pop", "menu bubble pop library link queue count number badge spring change added removed video top feature menu", "#featNav"],
      ["Sleep ember", "sleep ember timer pill last minute warm glow amber countdown pause soon ending almost done night", "#ctl-sleep"],
      ["Live row glow", "live row glow now playing queue row equalizer bars dancing animated accent edge breathing glow iphone music current video indicator playing", "#queueList"],
      ["Smart queue picks", "smart queue picks select watched unwatched finished seen bulk pick many remove move whole queue", "#qPickBtn"],
      ["Glass chevrons", "glass chevrons faq tips shortcuts fold away box arrow chip spring open close expand collapse frosted rotate reveal answer help", "#scBox"],
      ["Glass shortcuts sheet", "glass shortcuts sheet keyboard question mark popup overlay frosted blur spring card iphone sheet keys help dialog", "#scBox"],
      ["Glass pick boxes", "glass pick boxes pick many queue select circle tick check orb bead picked row wash glow bulk iphone", "#qPickBtn"],
      ["Glass text fields", "glass text fields link box input search playlist name notes textarea well inset frosted focus glow lift typing field iphone", "#linkInput"],
      ["Glass file picker", "glass file picker choose files button local file pill gloss spring press hover lift drop box iphone", "#lpPickBtn"],
      ["Split a playlist", "split playlist divide cut half two parts long course mix new list part 2 undo songs lectures", "#plList"],
      ["Glass tour dots", "glass tour dots welcome tour progress dots steps capsule pill bead frosted first run replay intro", "#tourReplayBtn"],
      ["History in backups", "history backups export import recently watched resume spot watch stats streak new phone restore move device keep", "#libExport"],
      ["Save favourites as playlist", "save favourites as playlist keep liked starred hearts list turn into playlist new playlist one tap queue undo save as playlist", "#favPlBtn"],
      ["Save Watch later as playlist", "save watch later as playlist keep parked videos list turn into playlist new playlist one tap undo evening backlog save as playlist", "#laterPlBtn"],
      ["Sort queue A to Z", "sort queue a to z alphabetical title name order album course parts numbers undo z to a sort a to z", "#sortAzQueueBtn"],
      ["Queue a playlist next", "queue playlist next priority insert after current preserve playing upcoming move duplicates undo", "#plList"],
      ["Save unfinished history as playlist", "save unfinished history as playlist started resume continue watching half finished course keep queue unchanged undo save unfinished as playlist", "#histPlBtn"],
      /* Round 16971 (w6): the row said "Study sheet export" and never the chip's own "Save ..." words. */
      ["Save study sheet (.md)", "save study sheet save as md markdown export notes lesson revision", "#studySheetBtn"],
      ["Search notes in Library", "search notes library include private annotations written words find video topic titles ids queue matches pick matches", "#libNotesBtn"],
      ["Compare playlists", "compare playlists overlap common shared unique differences both only course duplicate videos read only", "#plList"],
      ["Clear finished from history", "clear finished history recently watched remove watched done completed tidy keep unfinished resume undo clear watched", "#histDoneBtn"],
      ["Playlist to top", "playlist to top first move up favourite everyday pin order priority reorder saved list undo", "#plList"],
      ["Keep first N in a playlist", "keep first trim playlist cut shorten long course mix top N only opening part remove rest undo", "#plList"],
      ["Open on YouTube", "open youtube website app watch page new tab like comment subscribe description share original official", "#infoYtBtn"],
      ["Saved lists on Now playing", "saved in which lists now playing card favourites watch later queue playlist already saved where", "#savedIn324"],
      ["Startup self-check", "startup self check part of the app did not start reload banner recovery broken script", "#vpBootWarn325"],
      ["Shuffle a playlist's saved order", "shuffle order playlist mix saved random jumble reorder different start course songs undo permanent", "#plList"],
      ["Glass rest cards", "glass rest cards break reminder daily watch limit pause eyes tired card frosted sheet bottom popup spring sleep", "#vpBreak"],
      ["Merge playlists", "merge playlists combine join two lists together add one playlist into another same topic courses songs undo", "#plList"],
      ["Glass keycaps", "glass keycaps key caps keys keyboard shortcuts list question mark sheet space frosted pressable shine button look", "#scBox"],
      ["Glass toasts", "glass toasts toast message note notification bottom saved copied undo frosted blur popup confirm", "#vpToast"],
      ["Sort a playlist by length", "sort playlist by length duration shortest first longest first quick short videos study lectures order tidy arrange undo", "#plList"],
      ["Sort a playlist A to Z", "sort playlist a to z alphabetical alphabet title name order tidy arrange undo songs lectures", "#plList"],
      ["Reverse a playlist", "reverse playlist order flip backwards newest first oldest first course lecture series upside down undo", "#plList"],
      ["Remove duplicates from a playlist", "remove duplicates playlist same video twice repeat copies clean tidy dedupe imported pasted list undo delete extra", "#plList"],
      ["Remove watched from a playlist", "remove watched playlist finished seen clear tidy course done videos undo delete old", "#plList"],
      ["Shuffle play", "shuffle play playlist random order mix music study list saved queue start different first track surprise", "#plList"],
      ["Key echo", "key echo keyboard shortcut keycap light flash pressed hardware keyboard feedback glass", "#scBox"],
      ["Glass colour orb", "glass colour orb color picker custom accent round swatch dot circle dome ring frosted pick any colour app colour", "#accentCustom"],
      ["Glass number boxes", "glass number boxes custom speed minutes time clock field input well inset frosted stepper arrows spinner digits iphone", "#speedCustom"],
      ["Glass dropdowns", "glass dropdowns select picker playlist chooser downloader quality list arrow chevron frosted menu combo box iphone settings", "#dl"],
      ["Glass dialogs", "glass dialogs popup confirm name box rename merge delete ask frosted blur spring card iphone sheet dialog modal prompt", "#vpAskBg"],
      ["Playlist actions More menu", "playlist actions more menu group chips overflow tidy crowded row hidden extra actions dropdown glass popover iphone sorts split merge rename export delete less clutter", "#plList"],
      ["Glass playlist progress", "glass playlist progress watched bar meter track fill glossy frosted well playlist row count done videos seen", "#plList"],
      ["Spoiler-free titles", "spoiler free blur hide titles thumbnails scores endings privacy library lists peek reveal glance screen", "#spoilerBtn"],
      ["Auto-dim when idle", "auto dim screen idle dark display bedtime night no touch hands off fade light oled battery sleep timer pair", "#autoDimRow285"],
      ["Float on top", "float on top picture in picture window always on top floating controls other app window desktop mini player outside browser", "#pipFloatBtn286"],
      ["Up next strip", "up next strip plays after this next three queue videos thumbnails glance what plays next upcoming", "#upnext3"],
      ["Test speakers", "test speakers left right channel check earbud headphone wrong way round stereo balance tone", "#spkTestBtn286"],
      ["Hide pointer while playing", "hide mouse pointer cursor over video while playing auto hide like tv youtube player desktop", "#hideCurChk286"],
      ["Search by channel", "search by channel channel:name operator library search filter videos from one channel exclude channel", "#libSearch"],
      ["Fade between songs", "fade between songs tracks crossfade smooth transition melt music mode local files gapless soft ending beginning", "#lpFadeBtn285"],
      ["Hall sound", "hall sound reverb echo room concert space acoustics live feeling local files speaker depth", "#lpHallBtn285"],
      ["Frame gallery", "frame gallery saved frames pictures screenshots keep inside app thumbnails download delete collection local files", "#lpGal285"],
      ["Car mode", "car mode driving big controls huge buttons one hand road trip play pause next previous volume fullscreen overlay", "#carBtn287"],
      ["Waveform seek bar", "waveform seek bar sound shape audio peaks loud quiet parts song chorus local files music scrub visual", "#lpSeekBar"],
      ["Skip sponsors", "skip sponsors sponsored segment ad read promo self promotion sponsorblock community auto skip seek past", "#sponBtn287"],
      ["Wide sound", "wide sound stereo widen spread headphones speakers spacious narrow boxed local files music", "#lpWideBtn287"],
      ["Offline thumbnails", "offline thumbnails pictures library rows images saved on device no internet network queue watch later history pwa cache", "#lhQueue"],
      ["Save just the sound", "save just the sound audio only wav extract music song file ringtone keep voice local download", "#lpWavBtn288"],
      ["Jump to the most replayed part", "hot spots replay heat most replayed part warm strip seek bar favourite moment local file jump", "#lpHotBtn288"],
      ["App lock", "app lock pin code privacy lock screen password protect open history queue casual glances keyboard focus modal mini player protection pauses local playback headset media session", "#lockRow288"],
      ["Lock after switching apps", "auto automatic app lock relock pin return tab away background privacy timeout", "#autoLock345"],
      ["Lock an idle paused session", "idle inactivity auto lock paused session abandoned pin privacy watching listening excluded", "#autoLock345"],
      ["Double view", "double view two videos at once second screen side by side compare watch together sync keep in step", "#dvBtn288"],
      ["Gallery view", "gallery view big thumbnails picture cards grid library lists photos covers visual browse", "#galBtn288"],
      ["Keep the screen on while playing", "keep screen on wake lock display sleep stays awake while playing video phone cooking workout", "#wakeChk289"],
      ["Show likes, dislikes and views", "likes dislikes views counts now playing card return youtube dislike community estimate stats numbers", "#rydChk289"],
      ["Jump to live", "jump to live edge live stream behind catch up dvr skip to now realtime broadcast", "#liveBtn289"],
      ["Full screen when a video starts", "full screen when video starts auto fullscreen on play every new video opens fullscreen automatic", "#autoFsChk289"],
      ["Export settings, without lists", "export settings only without lists small backup file no lists move settings another device preferences file carry over", "#libExpSet289"],
      ["Export just one list", "export only one list favourites watch later queue playlist small backup file move share partial export favourites", "#libExpOne324"],
      ["Only these channels", "only these channels allow whitelist trusted approved kids safe study channels block everything else skip queue rule", "#allowCard290"],
      ["Daily alarm", "daily play alarm every day same time wake up morning bhajan recurring repeat schedule play at clock time remembered", "#alarmRow290"],
      ["Tidy the player row", "tidy player row hide chips too many buttons clean simple customise choose which controls show declutter", "#tidyCard290"],
      ["Skip poorly rated videos", "skip poorly rated videos dislikes low rating community votes bad queue auto skip pass over return youtube dislike", "#rydSkipChk291"],
      ["Speed up to catch live", "speed up catch live stream joined late behind faster 1.25x until live edge then normal speed dvr cricket news", "#liveCatchChk291"],
      ["Auto-save moments", "auto save moments every 5 10 15 minutes long video lecture match automatic bookmarks timestamps spaced", "#autoMomBtn291"],
      ["Queue QR code", "queue qr code share scan phone camera another device move queue link picture", "#qrQueueBtn291"],
      ["Up next on the mini player", "up next mini player docked floating what plays after this queue title tap to play", "#miniUpNext291"],
      ["Keep only picked", "keep only picked queue pick many drop unpicked clear rest clean down chosen few tidy", "#qPickKeepBtn292"],
      ["Finish the queue by", "finish queue by clock time speed whole evening done over bedtime how fast playlist end", "#qFinishCard292"],
      ["Alarm plays", "daily alarm playlist pick choose source bhajan morning study wake up plays saved list every day loaded video or queue loaded video queue", "#alarmSrcSel292"],
      ["Sort Watch later by length", "sort watch later by length shortest longest first duration long big quick small video order list arrange organise sort by length", "#laterSortLenBtn"],
      ["Sort favourites by length", "sort favourites by length shortest longest duration order list arrange sort by length", "#favSortLenBtn"],
      ["Try again", "auto retry playback error hiccup try again once flaky network reload video failed", "#playerRetryBtn"],
      ["Seek position, with the chapter name", "seek bar hover scrub bubble shows saved moment name time tooltip find favourite spot", "#seekTip"],
      ["Quiet hours", "quiet hours night silent daily alarm play at eye rest do not disturb window from to sleep", "#quietRow293"],
      ["Skip the alarm once", "skip next alarm once tomorrow morning off one day only keep routine late night", "#alarmSkipBtn293"],
      ["Test the daily alarm", "test daily alarm sound hear check loud volume works morning try listen test the alarm sound", "#alarmTestBtn293"],
      ["Sponsor parts on the seek bar", "sponsor parts seek bar red bands segments sponsored see where skip sponsorblock visual show", "#sponBands305"],
      ["Blank screen while listening", "blank screen listening black battery oled save dark clock local files listen sound keep playing", "#lpBlankBtn305"],
      ["Speed in the mini player", "speed mini player docked change faster slower 1.25 1.5 2x lecture small floating", "#miniSpeedBtn305"],
      ["Search within a playlist", "search within playlist videos box find by name title inside open playlist filter text rows", "#plList"],
      ["Go to the playing video", "go to playing video playlist scroll where am i current row highlight pulse find", "#plList"],
      ["Text note on a video", "text note typed written note timestamp jump moment remember formula words memo per video", "#tnoteRow306"],
      ["Jump to the highlight", "highlight best moment most watched point of interest community jump skip to good part", "#hiBtn306"],
      ["Hide watched in a playlist", "hide watched finished seen playlist filter unwatched left to watch remaining", "#plList"],
      ["Skip intros and outros", "skip intro outro recap opening credits end card automatic series binge", "#sponIntroBtn306"],
      ["Community chapters", "chapters parts sections community named jump navigate long video podcast", "#chapBtn306"],
      ["Caption size", "caption size bigger captions cc subtitles font small big biggest readable eyes make captions bigger captions bigger bigger captions make caption text bigger caption text bigger", "#ccSizeBtn307"],
      ["Loop a local chapter", "loop chapter local file repeat section practice drill part recording lecture", "#lpChList"],
      ["Loop a chapter", "loop chapter community repeat section part bounds a-b tutorial lecture", "#chapBtn306"],
      ["Pause at chapter end", "pause chapter end stop after part lecture one chapter a night auto", "#chapBtn306"],
      ["Save chapters as moments", "save chapters moments keep dots seek bar backup offline names convert", "#chapBtn306"],
      ["Skip reminders and recaps", "skip reminders subscribe like recap preview filler sponsorblock community auto", "#sponMoreBtn308"],
      ["Skip non-music parts", "skip non music parts music video talking intro chat instrumental song sponsorblock community auto", "#sponMusicBtn309"],
      ["Mute sponsors instead of skipping", "mute sponsors volume quiet instead of skip seek jump keep picture sponsorblock sound off", "#sponMuteBtn309"],
      ["Jump to the loudest part", "loudest part drop chorus peak sound shape jump seek local file song waveform", "#lpPeakBtn309"],
      ["Surprise anywhere", "surprise anywhere random unwatched video any list queue watch later favourites playlists cross library dice pick play", "#qAnywhereBtn310"],
      ["Shift-drag a loop on the waveform", "shift drag select practice loop a-b waveform local seek bar region mark stretch chorus desktop mouse", "#lpLoopBox"],
      ["Playlist feed", "playlist feed auto play next unwatched from playlist when queue runs out ends empty continuous autoplay", "#qPlFeedBtn311"],
      ["Turn for full screen", "turn rotate phone sideways landscape auto full screen hands free watching tilt", "#fsLandBtn311"],
      ["Warn before closing during playback", "warn confirm close tab window shut accidental playing video protect queue place ask before", "#warnCloseChk312"],
      ["Long break in Focus sessions", "focus pomodoro long break every four 4 rounds triple longer rest study recovery", "#focusLong312"],
      ["Own subtitle file", "own subtitle file srt vtt upload subtitles captions overlay foreign film lecture no cc on youtube video sync nudge", "#subUpBtn314"],
      // Round 9161 (w2): the chip that turns the app's own subtitles on and off had no entry, so a reader
      // searching "own subtitles" found the look, the file and the size and not the switch - the one
      // control in that row they might be looking for when the line is in the way.
      ["Own subtitles on or off", "own subtitles on off hide show toggle switch captions overlay cover line turn back on again", "#subOff314"],
      ["Never suggest this video", "never suggest this video hide from surprise block auto pick feeds not interested stop suggesting skip", "#neverBtn316"],
      ["Clear the watch map", "clear watch map reset seen parts rewatch fresh start over forget watched stretches skip seen", "#wmapClearBtn316"],
      ["Quality drop on a repeat stall", "quality drop repeat stall buffering weak connection lower resolution keep playing auto hd 480 slow internet", "#wdBtn295"],
      ["Save corrected subtitles", "save corrected subtitles srt download fixed sync shifted timing own subtitle file keep corrected", "#subSaveBtn316"],
      ["Copy the spoken line", "copy spoken line subtitle current text quote film clipboard what did they say", "#subLineBtn316"],
      ["Subtitles not showing", "subtitles not showing captions not showing no subtitles no captions subtitle missing captions missing text not appearing blank screen cc not working why no subtitles troubleshoot", "#vpSubWhy9416"],
      ["Captions too small", "captions too small subtitles too small subtitle text too small caption text too small text too small hard to read subtitles cannot read subtitles can not read captions cannot read captions unreadable subtitles tiny captions too tiny subtitle text hard to read", "#vpSizeWhy9424"],
      ["Speed suggestion for long videos", "speed suggestion long video hour lecture movie watch faster 1.25x 1.5x 2x offer prompt save time", "#ctl-speed"],
      ["Scan a QR code", "scan qr code camera open shared link from another device phone point reader", "#qrScanBtn311"],
      ["Snooze the alarm", "snooze daily alarm ten more minutes ring again later morning postpone", "#alarmSnoozeBtn311"],
      ["Community chapter previous and next", "community chapter previous next back forward step named parts youtube panel", "#chapPrevBtn309"],
      ["Sound reset", "sound reset normal effects off eq flat balance centre night hall wide mono voice cut dialogue boost undo", "#lpSndResetBtn309"],
      ["Loop the highlight", "loop highlight most liked moment replay hook chorus solo a-b repeat", "#hiLoopBtn308"],
      ["Triple-tap for Cinema mode", "triple tap three taps cinema mode lights dim gesture pad dark room", "#gesturePad"],
      ["Chapter ticks on the seek bar", "chapter ticks marks seek bar parts community named dots tap jump", "#chapTicks308"],
      ["Undo a skip", "undo skip back sponsor intro outro reminder wrong mark restore toast", "#sponMoreBtn308"],
      ["Note dots on the seek bar", "note dots seek bar times written note amber jump notes timestamps", "#noteSeekBtn315"],
      ["Share a pack", "share pack link moments note loops together one link send friend import video collection copy pack link", "#packBtn315"],
      ["Queue data estimate", "queue data estimate mb gb mobile data cost plan current quality rough how much internet", "#queueData315"],
      ["Back to what I was watching", "back to what I was watching interrupted video return continue where stopped previous video tap", "#back315Btn"],
      ["Moments that name themselves", "moment spoken line subtitle name itself save no typing caption bookmark quick moment with the spoken line", "#capMomBtn315"],
      ["Loop the queue", "loop queue repeat whole queue again from the top first video cycle continuous binge marathon replay all when finished ended", "#qLoopBtn317"],
      ["Mix order for saved lists", "mix shuffle random order favourites watch later saved list surprise rediscover jumble", "#favMixBtn317"],
      ["Reverse order for saved lists", "reverse flip order favourites watch later saved list backwards bottom up oldest buried", "#favRevBtn317"],
      ["Keep first 10 in favourites", "keep first ten trim favourites shorten cut limit long list tidy scissors downsize", "#favKeepBtn317"],
      ["Keep first 10 in Watch later", "keep first ten trim watch later shorten cut limit long list tidy scissors downsize fresh", "#laterKeepBtn317"],
      ["Search in your own words", "search own words hindi gujarati hinglish native language finder palette \u0916\u094b\u091c \u0ab6\u0acb\u0aa7 khoj shodh", "#palBtn"],
      ["Ends at for local files", "ends at for local files finish time clock when will this file end recording lecture speed wall clock done by", "#lpSeekWrap"],
      ["Jump to the next saved moment", "jump next saved moment keyboard key bookmark ahead forward following marked spot moment hop your own keys", "#xkRow280"],
      ["Jump to the previous saved moment", "jump previous saved moment keyboard key bookmark back before earlier marked spot moment hop your own keys", "#xkRow280"],
      ["Copy link at this time from the keyboard", "copy link at this time keyboard key share timestamp current second url clipboard own keys", "#xkRow280"],
      ["Save a moment from your own key", "save this moment own key keyboard bookmark mark this second remember spot custom key", "#xkRow280"],
      ["Copy the shortcut list", "copy the shortcut list text share print send shortcuts keyboard list to a friend copy the list", "#scCopyBtn"],
      ["Find a shortcut", "find a shortcut search the list filter keys look up which key", "#scFind"],
      ["MP3 quality choice", "mp3 quality bitrate 128 192 320 kbps sound smaller file best sound download music song size data saver", "#dlMp3QRow536"],
      ["Original-audio download", "audio download original no conversion m4a opus webm fast faster music song sound file keep quality server", "#dl"],
    ];
    // Search in your own words (round 361 new 1): the finder's labels are translated, so a
    // Hindi phone finds the Sleep timer by typing the transliterated name - but nobody types
    // that. People type the word in their head. The most-used features now also answer to
    // everyday Hindi, Gujarati and romanised Hinglish words, on top of the English keywords.
    // Only search terms here - every visible label still comes from the message table.
    var WORDS361 = {
      // Round 482 fix 1: the finder's labels are translated, but the two new restore-point
      // features only carried English keywords, so a Hindi or Gujarati search ("रिस्टोर",
      // "વાપસ") never reached them - the same gap round 361 and round 471's follow-up
      // closed for the other features. Native words registered the same way.
      "Export a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u092b\u093c\u093e\u0907\u0932 \u092d\u0947\u091c\u0947\u0902 \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aab\u0abe\u0a87\u0ab2 \u0aae\u0acb\u0a95\u0ab2\u0acb restore file bheje",
      "Import a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u0932\u093e\u090f\u0902 \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0ab2\u0abe\u0ab5\u0acb restore laye lavo",
      "Export all restore points": "\u0938\u092d\u0940 \u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u092b\u093c\u093e\u0907\u0932 \u0aac\u0aa7\u0abe \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aab\u0abe\u0a87\u0ab2 sabhi restore file badha",
      "Queue all saved offline links": "ऑफ़लाइन लिंक कतार સેવ કરેલી લિંક કતાર offline link queue katar",
      "Pause while writing a note": "नोट लिखते समय रोकें નોંધ લખતી વખતે રોકો note likhte ruko pause typing",
      "V for voice search": "आवाज़ से खोजें અવાજથી શોધો awaaz se khojo avaj voice bol kar",
      "File player keys": "फ़ाइल प्लेयर कुंजी ફાઇલ પ્લેયર કી file player kunji key shortcut saaf visualizer copy list",
      "Speaker key": "स्पीकर कुंजी સ્પીકર કી speaker kunji key at sign awaaz bluetooth",
      "Volume boost keys": "वॉल्यूम बूस्ट कुंजी વૉલ્યુમ બૂસ્ટ કી volume boost kunji awaaz badhao ghatao",
      "Sort keys": "क्रम कुंजी ગોઠવણ કી sort kunji key naam size tareekh kram",
      "Save list key": "सूची सेव करें कुंजी યાદી સેવ કરો કી save list kunji key dollar txt file suchi sahejo",
      "Step size keys": "स्टेप आकार कुंजी સ્ટેપ કદ કી step size kunji key frame fps bracket",
      "Boost reset key": "बूस्ट रीसेट कुंजी બૂસ્ટ રીસેટ કી boost reset kunji key star normal awaaz",
      "Cast key": "कास्ट कुंजी કાસ્ટ કી cast kunji key tv screen",
      "Subtitle file key": "सबटाइटल फ़ाइल कुंजी સબટાઇટલ ફાઇલ કી subtitle kunji key srt vtt",
      "Balance center key": "बैलेंस सेंटर कुंजी બેલેન્સ સેન્ટર કી balance center kunji key stereo",
      "Choose files key": "फ़ाइल चुनें कुंजी ફાઇલ પસંદ કરો કી choose files kunji key add more",
      "Add chapter key": "अध्याय जोड़ें कुंजी પ્રકરણ ઉમેરો કી add chapter kunji key adhyay",
      "Sound preset key": "साउंड प्रीसेट कुंजी સાઉન્ડ પ્રીસેટ કી sound preset kunji key equalizer",
      "Subtitle size key": "सबटाइटल आकार कुंजी સબટાઇટલ કદ કી subtitle size kunji key captions",
      "Equalizer flat key": "इक्वलाइज़र फ्लैट कुंजी ઇક્વેલાઇઝર ફ્લેટ કી equalizer flat kunji key eq reset",
      "Balance nudge keys": "बैलेंस खिसकाएँ कुंजियाँ બેલેન્સ ખસેડો કીઓ balance nudge kunji keys stereo pan",
      "Subtitle sync keys": "सबटाइटल सिंक कुंजियाँ સબટાઇટલ સિંક કીઓ subtitle sync kunji keys captions timing",
      "Subtitle five-second step": "सबटाइटल पाँच सेकंड स्टेप સબટાઇટલ પાંચ સેકંડ સ્ટેપ subtitle paanch second five step bada jump sync timing",
      "Subtitle sync reset key": "सबटाइटल सिंक रीसेट कुंजी સબટાઇટલ સિંક રીસેટ કી subtitle sync reset kunji key captions timing",
      "Save synced key": "सिंक सबटाइटल सेव कुंजी સિંક સબટાઇટલ સેવ કી save synced kunji key subtitles download",
      "Sound reset key": "साउंड रीसेट कुंजी સાઉન્ડ રીસેટ કી sound reset kunji key awaaz normal",
      "Reset sound button": "साउंड रीसेट बटन સાઉન્ડ રીસેટ બટન reset sound button awaaz normal",
      "Restart file button": "फ़ाइल फिर शुरू बटन ફાઇલ ફરી શરૂ બટન restart file button shuru start over",
      "Copy time button": "समय कॉपी बटन સમય કૉપિ બટન copy time button timestamp clipboard",
      "Mute button": "म्यूट बटन મ્યૂટ બટન mute button awaaz band chalu silent",
      "Loop file button": "फ़ाइल दोहराएँ बटन ફાઇલ ફરી ચલાવો બટન loop file button repeat dohrao",
      "Copy name button": "नाम कॉपी બટન નામ કૉપિ copy name button file naam",
      "Back 10s button": "10 सेकंड पीछे 10 સેકન્ડ પાછળ back 10 button peeche",
      "Forward 10s button": "10 सेकंड आगे 10 સેકન્ડ આગળ forward 10 button aage",
      "Middle button": "बीच में जाएँ વચ્ચે જાઓ forward 10 button aage",
      "Near end button": "अंत के पास जाएँ અંત પાસે જાઓ forward 10 button aage",
      "Copy length button": "वीडियो की लंबाई कॉपी करें વિડિઓની લંબાઈ કૉપિ કરો forward 10 button aage",
      "Play start button": "शुरू से चलाएँ શરૂઆતથી ચલાવો forward 10 button aage",
      "Play pause button": "चलाएँ या रोकें ચલાવો અથવા રોકો forward 10 button aage",
      "Normal speed button": "सामान्य गति સામાન્ય ઝડપ forward 10 button aage",
      "Speed up button": "थोड़ी तेज़ करें થોડી ઝડપ વધારો forward 10 button aage",
      "Slow down button": "थोड़ी धीमी करें થોડી ઝડપ ઘટાડો forward 10 button aage",
      "Copy speed button": "चलाने की गति कॉपी करें ચલાવવાની ઝડપ કૉપિ કરો forward 10 button aage",
      "Copy time left button": "बचा हुआ समय કૉપિ બાકી સમય copy time left button remaining bacha",
      "Forward 30s button": "30 सेकंड आगे 30 સેકન્ડ આગળ forward 30 button aage",
      "Back 30s button": "30 सेकंड पीछे 30 સેકન્ડ પાછળ back 30 button peeche",
      "Quarter button": "चौथाई हिस्से पर जाएँ ચોથા ભાગ પર જાઓ quarter button chauthai",
      "Three quarters button": "तीन चौथाई पर जाएँ ત્રણ ચતુર્થાંશ પર જાઓ three quarters button teen chauthai",
      "Copy file size button": "फ़ाइल का आकार કૉપિ ફાઇલનું કદ copy file size button size aakar",
      "Copy file type button": "फ़ाइल का प्रकार કૉપિ ફાઇલનો પ્રકાર copy file type button format prakar",
      "Copy volume button": "आवाज़ का स्तर કૉપિ અવાજનું સ્તર copy volume button awaaz",
      "Volume half button": "आवाज़ आधी करें અવાજ અડધો કરો volume half button aadhi",
      "Volume full button": "आवाज़ पूरी करें અવાજ પૂરો કરો volume full button poori",
      "Speed double button": "गति दोगुनी करें ઝડપ બમણી કરો speed double button dugni",
      "Speed half button": "गति आधी करें ઝડપ અડધી કરો speed half button aadhi",
      "Copy percent button": "प्रगति प्रतिशत કૉપિ પ્રગતિ ટકા copy percent button pragati",
      "Ten percent button": "10 प्रतिशत पर जाएँ 10 ટકા પર જાઓ ten percent button das",
      "Ninety percent button": "90 प्रतिशत पर जाएँ 90 ટકા પર જાઓ ninety percent button nabbe",
      "Stop button": "रोकें और शुरू पर जाएँ રોકો અને શરૂઆતમાં જાઓ stop button rokein",
      "Volume up button": "आवाज़ थोड़ी बढ़ाएँ અવાજ થોડો વધારો volume up button badhao",
      "Volume down button": "आवाज़ थोड़ी घटाएँ અવાજ થોડો ઘટાડો volume down button ghatao",
      "Copy base name button": "एक्सटेंशन के बिना नाम કૉપિ એક્સ્ટેંશન વિના નામ copy base name button",
      "Back 5s button": "5 सेकंड पीछे 5 સેકન્ડ પાછળ back 5 button peeche",
      "Forward 5s button": "5 सेकंड आगे 5 સેકન્ડ આગળ forward 5 button aage",
      "Mute and start button": "म्यूट करें और शुरू पर जाएँ મ્યૂટ કરો અને શરૂઆતમાં જાઓ mute start button",
      "Copy end time button": "कुल अवधि કૉપિ કુલ સમયગાળો copy end time button",
      "Copy percent left button": "बचा प्रतिशत કૉપિ બાકી ટકા copy percent left button",
      "Copy video size button": "वीडियो का आकार कॉपी करें વિડિઓનું કદ કૉપિ કરો copy video size button resolution",
      "Copy aspect ratio button": "चौड़ाई-ऊँचाई अनुपात कॉपी करें પાસા ગુણોત્તર કૉપિ કરો copy aspect ratio button 16:9",
      "Copy buffered time button": "लोड हो चुका समय कॉपी करें લોડ થયેલો સમય કૉપિ કરો copy buffered time button loaded",
      "Copy frame number button": "फ़्रेम नंबर कॉपी करें ફ્રેમ નંબર કૉપિ કરો copy frame number button fps",
      "Copy sound state button": "आवाज़ की स्थिति कॉपी करें અવાજની સ્થિતિ કૉપિ કરો copy sound state button muted",
      "Copy quality label button": "गुणवत्ता लेबल कॉपी करें ગુણવત્તા લેબલ કૉપિ કરો copy quality label button 1080p",
      "Copy time and length button": "समय और लंबाई कॉपी करें સમય અને લંબાઈ કૉપિ કરો copy time and length button position total",
      "Copy file number button": "फ़ाइल क्रमांक कॉपी करें ફાઇલ ક્રમાંક કૉપિ કરો copy file number button queue position",
      "Copy time in seconds button": "समय सेकंड में कॉपी करें સમય સેકન્ડમાં કૉપિ કરો copy time in seconds button decimal",
      "Copy time left in seconds button": "बचा समय सेकंड में कॉपी करें બાકી સમય સેકન્ડમાં કૉપિ કરો copy time left in seconds button remaining",
      "Copy loop state button": "लूप स्थिति कॉपी करें લૂપ સ્થિતિ કૉપિ કરો copy loop state button practice loop",
      "Copy play state button": "प्ले स्थिति कॉपी करें પ્લે સ્થિતિ કૉપિ કરો copy play state button playing paused ended",
      "Copy ready state button": "तैयार स्थिति कॉपी करें તૈયાર સ્થિતિ કૉપિ કરો copy ready state button media ready metadata",
      "Copy network state button": "नेटवर्क स्थिति कॉपी करें નેટવર્ક સ્થિતિ કૉપિ કરો copy network state button browser media idle loading",
      "Copy error state button": "त्रुटि स्थिति कॉपी करें ભૂલ સ્થિતિ કૉપિ કરો copy error state button media error none decode",
      "Copy preload setting button": "प्रीलोड सेटिंग कॉपी करें પ્રીલોડ સેટિંગ કૉપિ કરો copy preload setting button player preload auto metadata",
      "Copy repeat flag button": "रिपीट फ्लैग कॉपी करें રિપીટ ફ્લેગ કૉપિ કરો copy repeat flag button whole video repeat on off",
      "Copy seeking state button": "सीक स्थिति कॉपी करें સીક સ્થિતિ કૉપિ કરો copy seeking state button player seeking not seeking",
      "Slow replay button": "धीमी गति से फिर चलाएँ ધીમી ઝડપે ફરી ચલાવો slow replay button",
      "Fast replay button": "तेज़ गति से फिर चलाएँ ઝડપી ગતિએ ફરી ચલાવો fast replay button",
      "Play from middle button": "बीच से चलाएँ વચ્ચેથી ચલાવો play middle button",
      "Play last seconds button": "आख़िरी पल चलाएँ છેલ્લી ક્ષણો ચલાવો play last button",
      "Play from quarter button": "चौथाई हिस्से से चलाएँ ચોથા ભાગથી ચલાવો play quarter button",
      "Play from three quarters button": "तीन चौथाई से चलाएँ ત્રણ ચતુર્થાંશથી ચલાવો play three quarters button",
      "Pause at middle button": "बीच में रोकें વચ્ચે રોકો pause middle button",
      "Pause near end button": "अंत के पास रोकें અંત પાસે રોકો pause end button",
      "Unmute and play button": "आवाज़ चालू करके चलाएँ અવાજ ચાલુ કરી ચલાવો unmute play button",
      "Speed three quarters button": "गति तीन चौथाई करें ઝડપ ત્રણ ચતુર્થાંશ કરો speed three quarters button",
      "Speed one and a half button": "गति डेढ़ गुनी करें ઝડપ દોઢી કરો speed one and a half button",
      "Speed triple button": "गति तिगुनी करें ઝડપ ત્રણ ગણી કરો speed triple button",
      "Volume quarter button": "आवाज़ चौथाई करें અવાજ ચોથો ભાગ કરો volume quarter button",
      "Volume three quarters button": "आवाज़ तीन चौथाई करें અવાજ ત્રણ ચતુર્થાંશ કરો volume three quarters button",
      "Speed 1.25x button": "गति 1.25x करें ઝડપ 1.25x કરો speed 1.25x button",
      "Speed 4x button": "गति 4x करें ઝડપ 4x કરો speed 4x button",
      "Speed 0.25x button": "गति 0.25x करें ઝડપ 0.25x કરો speed 0.25x button",
      "Speed 3x button": "गति 3x करें ઝડપ 3x કરો speed 3x button",
      "Speed 0.75x button": "गति 0.75x करें ઝડપ 0.75x કરો speed 0.75x button",
      "Speed 1.75x button": "गति 1.75x करें ઝડપ 1.75x કરો speed 1.75x button",
      "Speed 2.5x button": "गति 2.5x करें ઝડપ 2.5x કરો speed 2.5x button",
      "Volume 90 percent button": "आवाज़ 90 प्रतिशत करें અવાજ 90 ટકા કરો volume 90 percent button",
      "Volume 60 percent button": "आवाज़ 60 प्रतिशत करें અવાજ 60 ટકા કરો volume 60 percent button",
      "Volume 40 percent button": "आवाज़ 40 प्रतिशत करें અવાજ 40 ટકા કરો volume 40 percent button",
      "Volume 20 percent button": "आवाज़ 20 प्रतिशत करें અવાજ 20 ટકા કરો volume 20 percent button",
      "Volume 10 percent button": "आवाज़ 10 प्रतिशत करें અવાજ 10 ટકા કરો volume 10 percent button",
      "Jump to middle button": "बीच में जाएँ મધ્યમાં જાઓ jump middle button",
      "Jump to 20 percent button": "20 प्रतिशत पर जाएँ 20 ટકા પર જાઓ jump 20 percent button",
      "Jump to 40 percent button": "40 प्रतिशत पर जाएँ 40 ટકા પર જાઓ jump 40 percent button",
      "Jump to 60 percent button": "60 प्रतिशत पर जाएँ 60 ટકા પર જાઓ jump 60 percent button",
      "Jump to 80 percent button": "80 प्रतिशत पर जाएँ 80 ટકા પર જાઓ jump 80 percent button",
      "Jump to 30 percent button": "30 प्रतिशत पर जाएँ 30 ટકા પર જાઓ jump 30 percent button",
      "Jump to 70 percent button": "70 प्रतिशत पर जाएँ 70 ટકા પર જાઓ jump 70 percent button",
      "Jump to 95 percent button": "95 प्रतिशत पर जाएँ 95 ટકા પર જાઓ jump 95 percent button",
      "Jump to 15 percent button": "15 प्रतिशत पर जाएँ 15 ટકા પર જાઓ jump 15 percent button",
      "Jump to 35 percent button": "35 प्रतिशत पर जाएँ 35 ટકા પર જાઓ jump 35 percent button",
      "Jump to 45 percent button": "45 प्रतिशत पर जाएँ 45 ટકા પર જાઓ jump 45 percent button",
      "Jump to 55 percent button": "55 प्रतिशत पर जाएँ 55 ટકા પર જાઓ jump 55 percent button",
      "Jump to 65 percent button": "65 प्रतिशत पर जाएँ 65 ટકા પર જાઓ jump 65 percent button",
      "Jump to 85 percent button": "85 प्रतिशत पर जाएँ 85 ટકા પર જાઓ jump 85 percent button",
      "Jump to 5 percent button": "5 प्रतिशत पर जाएँ 5 ટકા પર જાઓ jump 5 percent button",
      "Back 15 seconds button": "पीछे 15 सेकंड 15 સેકન્ડ પાછળ back 15 seconds button",
      "Forward 15 seconds button": "आगे 15 सेकंड 15 સેકન્ડ આગળ forward 15 seconds button",
      "Back 20 seconds button": "पीछे 20 सेकंड 20 સેકન્ડ પાછળ back 20 seconds button",
      "Forward 20 seconds button": "आगे 20 सेकंड 20 સેકન્ડ આગળ forward 20 seconds button",
      "Back 60 seconds button": "पीछे 60 सेकंड 60 સેકન્ડ પાછળ back 60 seconds button",
      "Forward 60 seconds button": "आगे 60 सेकंड 60 સેકન્ડ આગળ forward 60 seconds button",
      "Back 3 seconds button": "पीछे 3 सेकंड 3 સેકન્ડ પાછળ back 3 seconds button",
      "Forward 3 seconds button": "आगे 3 सेकंड 3 સેકન્ડ આગળ forward 3 seconds button",
      "Forward 2 seconds button": "आगे 2 सेकंड 2 સેકન્ડ આગળ forward 2 seconds button",
      "Back 2 seconds button": "पीछे 2 सेकंड 2 સેકન્ડ પાછળ back 2 seconds button",
      "Volume 30 percent button": "आवाज़ 30 प्रतिशत करें અવાજ 30 ટકા કરો volume 30 percent button",
      "Volume 70 percent button": "आवाज़ 70 प्रतिशत करें અવાજ 70 ટકા કરો volume 70 percent button",
      "Volume 80 percent button": "आवाज़ 80 प्रतिशत करें અવાજ 80 ટકા કરો volume 80 percent button",
      "Volume 5 percent button": "आवाज़ 5 प्रतिशत करें અવાજ 5 ટકા કરો volume 5 percent button",
      "Volume 15 percent button": "आवाज़ 15 प्रतिशत करें અવાજ 15 ટકા કરો volume 15 percent button",
      "Volume 35 percent button": "आवाज़ 35 प्रतिशत करें અવાજ 35 ટકા કરો volume 35 percent button",
      "Volume 45 percent button": "आवाज़ 45 प्रतिशत करें અવાજ 45 ટકા કરો volume 45 percent button",
      "Volume 55 percent button": "आवाज़ 55 प्रतिशत करें અવાજ 55 ટકા કરો volume 55 percent button",
      "Volume 65 percent button": "आवाज़ 65 प्रतिशत करें અવાજ 65 ટકા કરો volume 65 percent button",
      "Volume 85 percent button": "आवाज़ 85 प्रतिशत करें અવાજ 85 ટકા કરો volume 85 percent button",
      "Volume 95 percent button": "आवाज़ 95 प्रतिशत करें અવાજ 95 ટકા કરો volume 95 percent button",
      "Speed 1.1x button": "गति 1.1x करें ઝડપ 1.1x કરો speed 1.1x button",
      "Speed 1.2x button": "गति 1.2x करें ઝડપ 1.2x કરો speed 1.2x button",
      "Speed 1.3x button": "गति 1.3x करें ઝડપ 1.3x કરો speed 1.3x button",
      "Speed 1.4x button": "गति 1.4x करें ઝડપ 1.4x કરો speed 1.4x button",
      "Speed 1.6x button": "गति 1.6x करें ઝડપ 1.6x કરો speed 1.6x button",
      "Speed 1.8x button": "गति 1.8x करें ઝડપ 1.8x કરો speed 1.8x button",
      "Speed 0.9x button": "गति 0.9x करें ઝડપ 0.9x કરો speed 0.9x button",
      "Speed 0.8x button": "गति 0.8x करें ઝડપ 0.8x કરો speed 0.8x button",
      "Speed 0.7x button": "गति 0.7x करें ઝડપ 0.7x કરો speed 0.7x button",
      "Speed 0.6x button": "गति 0.6x करें ઝડપ 0.6x કરો speed 0.6x button",
      "Speed 2.25x button": "गति 2.25x करें ઝડપ 2.25x કરો speed 2.25x button",
      "Speed 2.75x button": "गति 2.75x करें ઝડપ 2.75x કરો speed 2.75x button",
      "Speed 3.5x button": "गति 3.5x करें ઝડપ 3.5x કરો speed 3.5x button",
      "Speed 1.15x button": "गति 1.15x करें ઝડપ 1.15x કરો speed 1.15x button",
      "Speed 1.35x button": "गति 1.35x करें ઝડપ 1.35x કરો speed 1.35x button",
      "Speed 1.65x button": "गति 1.65x करें ઝડપ 1.65x કરો speed 1.65x button",
      "Speed 1.85x button": "गति 1.85x करें ઝડપ 1.85x કરો speed 1.85x button",
      "Speed 0.85x button": "गति 0.85x करें ઝડપ 0.85x કરો speed 0.85x button",
      "Speed 0.95x button": "गति 0.95x करें ઝડપ 0.95x કરો speed 0.95x button",
      "Speed 1.05x button": "गति 1.05x करें ઝડપ 1.05x કરો speed 1.05x button",
      "Speed 0.55x button": "गति 0.55x करें ઝડપ 0.55x કરો speed 0.55x button",
      "Speed 0.45x button": "गति 0.45x करें ઝડપ 0.45x કરો speed 0.45x button",
      "Speed 0.35x button": "गति 0.35x करें ઝડપ 0.35x કરો speed 0.35x button",
      "Speed 2.1x button": "गति 2.1x करें ઝડપ 2.1x કરો speed 2.1x button",
      "Speed 2.2x button": "गति 2.2x करें ઝડપ 2.2x કરો speed 2.2x button",
      "Speed 2.3x button": "गति 2.3x करें ઝડપ 2.3x કરો speed 2.3x button",
      "Speed 2.4x button": "गति 2.4x करें ઝડપ 2.4x કરો speed 2.4x button",
      "Speed 2.6x button": "गति 2.6x करें ઝડપ 2.6x કરો speed 2.6x button",
      "Speed 2.7x button": "गति 2.7x करें ઝડપ 2.7x કરો speed 2.7x button",
      "Speed 2.8x button": "गति 2.8x करें ઝડપ 2.8x કરો speed 2.8x button",
      "Speed 2.9x button": "गति 2.9x करें ઝડપ 2.9x કરો speed 2.9x button",
      "Speed 3.1x button": "गति 3.1x करें ઝડપ 3.1x કરો speed 3.1x button",
      "Speed 3.2x button": "गति 3.2x करें ઝડપ 3.2x કરો speed 3.2x button",
      "Speed 3.3x button": "गति 3.3x करें ઝડપ 3.3x કરો speed 3.3x button",
      "Speed 3.6x button": "गति 3.6x करें ઝડપ 3.6x કરો speed 3.6x button",
      "Speed 3.7x button": "गति 3.7x करें ઝડપ 3.7x કરો speed 3.7x button",
      "Speed 3.8x button": "गति 3.8x करें ઝડપ 3.8x કરો speed 3.8x button",
      "Speed 3.9x button": "गति 3.9x करें ઝડપ 3.9x કરો speed 3.9x button",
      "Speed 0.65x button": "गति 0.65x करें ઝડપ 0.65x કરો speed 0.65x button",
      "Speed 1.45x button": "गति 1.45x करें ઝડપ 1.45x કરો speed 1.45x button",
      "Speed 1.55x button": "गति 1.55x करें ઝડપ 1.55x કરો speed 1.55x button",
      "Speed 1.95x button": "गति 1.95x करें ઝડપ 1.95x કરો speed 1.95x button",
      "Speed 0.3x button": "गति 0.3x करें ઝડપ 0.3x કરો speed 0.3x button",
      "Speed 0.4x button": "गति 0.4x करें ઝડપ 0.4x કરો speed 0.4x button",
      "Speed 3.4x button": "गति 3.4x करें ઝડપ 3.4x કરો speed 3.4x button",
      "Speed 3.45x button": "गति 3.45x करें ઝડપ 3.45x કરો speed 3.45x button",
      "Speed 3.15x button": "गति 3.15x करें ઝડપ 3.15x કરો speed 3.15x button",
      "Speed 3.25x button": "गति 3.25x करें ઝડપ 3.25x કરો speed 3.25x button",
      "Speed 3.55x button": "गति 3.55x करें ઝડપ 3.55x કરો speed 3.55x button",
      "Speed 3.65x button": "गति 3.65x करें ઝડપ 3.65x કરો speed 3.65x button",
      "Speed 3.75x button": "गति 3.75x करें ઝડપ 3.75x કરો speed 3.75x button",
      "Speed 3.85x button": "गति 3.85x करें ઝડપ 3.85x કરો speed 3.85x button",
      "Speed 3.95x button": "गति 3.95x करें ઝડપ 3.95x કરો speed 3.95x button",
      "Back 25 seconds button": "पीछे 25 सेकंड 25 સેકન્ડ પાછળ back 25 seconds button",
      "Forward 25 seconds button": "आगे 25 सेकंड 25 સેકન્ડ આગળ forward 25 seconds button",
      "Back 45 seconds button": "पीछे 45 सेकंड 45 સેકન્ડ પાછળ back 45 seconds button",
      "Forward 45 seconds button": "आगे 45 सेकंड 45 સેકન્ડ આગળ forward 45 seconds button",
      "Back 90 seconds button": "पीछे 90 सेकंड 90 સેકન્ડ પાછળ back 90 seconds button",
      "Forward 90 seconds button": "आगे 90 सेकंड 90 સેકન્ડ આગળ forward 90 seconds button",
      "Back 120 seconds button": "पीछे 120 सेकंड 120 સેકન્ડ પાછળ back 120 seconds button",
      "Forward 120 seconds button": "आगे 120 सेकंड 120 સેકન્ડ આગળ forward 120 seconds button",
      "Back 40 seconds button": "पीछे 40 सेकंड 40 સેકન્ડ પાછળ back 40 seconds button",
      "Forward 40 seconds button": "आगे 40 सेकंड 40 સેકન્ડ આગળ forward 40 seconds button",
      "Back 35 seconds button": "पीछे 35 सेकंड 35 સેકન્ડ પાછળ back 35 seconds button",
      "Forward 35 seconds button": "आगे 35 सेकंड 35 સેકન્ડ આગળ forward 35 seconds button",
      "Back 50 seconds button": "पीछे 50 सेकंड 50 સેકન્ડ પાછળ back 50 seconds button",
      "Forward 50 seconds button": "आगे 50 सेकंड 50 સેકન્ડ આગળ forward 50 seconds button",
      "Back 75 seconds button": "पीछे 75 सेकंड 75 સેકન્ડ પાછળ back 75 seconds button",
      "Forward 75 seconds button": "आगे 75 सेकंड 75 સેકન્ડ આગળ forward 75 seconds button",
      "Back 8 seconds button": "पीछे 8 सेकंड 8 સેકન્ડ પાછળ back 8 seconds button",
      "Back 7 seconds button": "पीछे 7 सेकंड 7 સેકન્ડ પાછળ back 7 seconds button",
      "Back 12 seconds button": "पीछे 12 सेकंड 12 સેકન્ડ પાછળ back 12 seconds button",
      "Back 6 seconds button": "पीछे 6 सेकंड 6 સેકન્ડ પાછળ back 6 seconds button",
      "Back 4 seconds button": "पीछे 4 सेकंड 4 સેકન્ડ પાછળ back 4 seconds button",
      "Back 9 seconds button": "पीछे 9 सेकंड 9 સેકન્ડ પાછળ back 9 seconds button",
      "Back 11 seconds button": "पीछे 11 सेकंड 11 સેકન્ડ પાછળ back 11 seconds button",
      "Back 14 seconds button": "पीछे 14 सेकंड 14 સેકન્ડ પાછળ back 14 seconds button",
      "Back 13 seconds button": "पीछे 13 सेकंड 13 સેકન્ડ પાછળ back 13 seconds button",
      "Back 16 seconds button": "पीछे 16 सेकंड 16 સેકન્ડ પાછળ back 16 seconds button",
      "Back 18 seconds button": "पीछे 18 सेकंड 18 સેકન્ડ પાછળ back 18 seconds button",
      "Back 22 seconds button": "पीछे 22 सेकंड 22 સેકન્ડ પાછળ back 22 seconds button",
      "Back 28 seconds button": "पीछे 28 सेकंड 28 સેકન્ડ પાછળ back 28 seconds button",
      "Back 33 seconds button": "पीछे 33 सेकंड 33 સેકન્ડ પાછળ back 33 seconds button",
      "Back 38 seconds button": "पीछे 38 सेकंड 38 સેકન્ડ પાછળ back 38 seconds button",
      "Back 42 seconds button": "पीछे 42 सेकंड 42 સેકન્ડ પાછળ back 42 seconds button",
      "Back 48 seconds button": "पीछे 48 सेकंड 48 સેકન્ડ પાછળ back 48 seconds button",
      "Back 55 seconds button": "पीछे 55 सेकंड 55 સેકન્ડ પાછળ back 55 seconds button",
      "Back 65 seconds button": "पीछे 65 सेकंड 65 સેકન્ડ પાછળ back 65 seconds button",
      "Back 80 seconds button": "पीछे 80 सेकंड 80 સેકન્ડ પાછળ back 80 seconds button",
      "Back 100 seconds button": "पीछे 100 सेकंड 100 સેકન્ડ પાછળ back 100 seconds button",
      "Back 150 seconds button": "पीछे 150 सेकंड 150 સેકન્ડ પાછળ back 150 seconds button",
      "Back 180 seconds button": "पीछे 180 सेकंड 180 સેકન્ડ પાછળ back 180 seconds button",
      "Back 240 seconds button": "पीछे 240 सेकंड 240 સેકન્ડ પાછળ back 240 seconds button",
      "Back 300 seconds button": "पीछे 300 सेकंड 300 સેકન્ડ પાછળ back 300 seconds button",
      "Back 600 seconds button": "पीछे 600 सेकंड 600 સેકન્ડ પાછળ back 600 seconds button",
      "Forward 150 seconds button": "आगे 150 सेकंड 150 સેકન્ડ આગળ forward 150 seconds button",
      "Forward 180 seconds button": "आगे 180 सेकंड 180 સેકન્ડ આગળ forward 180 seconds button",
      "Forward 240 seconds button": "आगे 240 सेकंड 240 સેકન્ડ આગળ forward 240 seconds button",
      "Forward 300 seconds button": "आगे 300 सेकंड 300 સેકન્ડ આગળ forward 300 seconds button",
      "Forward 600 seconds button": "आगे 600 सेकंड 600 સેકન્ડ આગળ forward 600 seconds button",
      "Back 360 seconds button": "पीछे 360 सेकंड 360 સેકન્ડ પાછળ back 360 seconds button",
      "Forward 360 seconds button": "आगे 360 सेकंड 360 સેકન્ડ આગળ forward 360 seconds button",
      "Back 420 seconds button": "पीछे 420 सेकंड 420 સેકન્ડ પાછળ back 420 seconds button",
      "Forward 420 seconds button": "आगे 420 सेकंड 420 સેકન્ડ આગળ forward 420 seconds button",
      "Back 480 seconds button": "पीछे 480 सेकंड 480 સેકન્ડ પાછળ back 480 seconds button",
      "Forward 480 seconds button": "आगे 480 सेकंड 480 સેકન્ડ આગળ forward 480 seconds button",
      "Back 540 seconds button": "पीछे 540 सेकंड 540 સેકન્ડ પાછળ back 540 seconds button",
      "Forward 540 seconds button": "आगे 540 सेकंड 540 સેકન્ડ આગળ forward 540 seconds button",
      "Back 660 seconds button": "पीछे 660 सेकंड 660 સેકન્ડ પાછળ back 660 seconds button",
      "Forward 660 seconds button": "आगे 660 सेकंड 660 સેકન્ડ આગળ forward 660 seconds button",
      "Back 720 seconds button": "पीछे 720 सेकंड 720 સેકન્ડ પાછળ back 720 seconds button",
      "Forward 720 seconds button": "आगे 720 सेकंड 720 સેકન્ડ આગળ forward 720 seconds button",
      "Back 780 seconds button": "पीछे 780 सेकंड 780 સેકન્ડ પાછળ back 780 seconds button",
      "Forward 780 seconds button": "आगे 780 सेकंड 780 સેકન્ડ આગળ forward 780 seconds button",
      "Back 840 seconds button": "पीछे 840 सेकंड 840 સેકન્ડ પાછળ back 840 seconds button",
      "Forward 840 seconds button": "आगे 840 सेकंड 840 સેકન્ડ આગળ forward 840 seconds button",
      "Back 900 seconds button": "पीछे 900 सेकंड 900 સેકન્ડ પાછળ back 900 seconds button",
      "Forward 900 seconds button": "आगे 900 सेकंड 900 સેકન્ડ આગળ forward 900 seconds button",
      "Back 960 seconds button": "पीछे 960 सेकंड 960 સેકન્ડ પાછળ back 960 seconds button",
      "Forward 960 seconds button": "आगे 960 सेकंड 960 સેકન્ડ આગળ forward 960 seconds button",
      "Back 1200 seconds button": "पीछे 1200 सेकंड 1200 સેકન્ડ પાછળ back 1200 seconds button",
      "Forward 1200 seconds button": "आगे 1200 सेकंड 1200 સેકન્ડ આગળ forward 1200 seconds button",
      "Back 1500 seconds button": "पीछे 1500 सेकंड 1500 સેકન્ડ પાછળ back 1500 seconds button",
      "Forward 1500 seconds button": "आगे 1500 सेकंड 1500 સેકન્ડ આગળ forward 1500 seconds button",
      "Back 1800 seconds button": "पीछे 1800 सेकंड 1800 સેકન્ડ પાછળ back 1800 seconds button",
      "Forward 1800 seconds button": "आगे 1800 सेकंड 1800 સેકન્ડ આગળ forward 1800 seconds button",
      "Back 2400 seconds button": "पीछे 2400 सेकंड 2400 સેકન્ડ પાછળ back 2400 seconds button",
      "Forward 2400 seconds button": "आगे 2400 सेकंड 2400 સેકન્ડ આગળ forward 2400 seconds button",
      "Back 3000 seconds button": "पीछे 3000 सेकंड 3000 સેકન્ડ પાછળ back 3000 seconds button",
      "Forward 3000 seconds button": "आगे 3000 सेकंड 3000 સેકન્ડ આગળ forward 3000 seconds button",
      "Back 3600 seconds button": "पीछे 3600 सेकंड 3600 સેકન્ડ પાછળ back 3600 seconds button",
      "Forward 3600 seconds button": "आगे 3600 सेकंड 3600 સેકન્ડ આગળ forward 3600 seconds button",
      "Back 4200 seconds button": "पीछे 4200 सेकंड 4200 સેકન્ડ પાછળ back 4200 seconds button",
      "Forward 4200 seconds button": "आगे 4200 सेकंड 4200 સેકન્ડ આગળ forward 4200 seconds button",
      "Back 4800 seconds button": "पीछे 4800 सेकंड 4800 સેકન્ડ પાછળ back 4800 seconds button",
      "Forward 4800 seconds button": "आगे 4800 सेकंड 4800 સેકન્ડ આગળ forward 4800 seconds button",
      "Back 5400 seconds button": "पीछे 5400 सेकंड 5400 સેકન્ડ પાછળ back 5400 seconds button",
      "Forward 5400 seconds button": "आगे 5400 सेकंड 5400 સેકન્ડ આગળ forward 5400 seconds button",
      "Back 6000 seconds button": "पीछे 6000 सेकंड 6000 સેકન્ડ પાછળ back 6000 seconds button",
      "Forward 6000 seconds button": "आगे 6000 सेकंड 6000 સેકન્ડ આગળ forward 6000 seconds button",
      "Name a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u0928\u093e\u092e \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aa8\u0abe\u0aae restore naam",
      "Pin a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u092a\u093f\u0928 \u092c\u0948\u0915\u0905\u092a \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aaa\u0abf\u0aa8 \u0aac\u0ac7\u0a95\u0a85\u0aaa restore pin backup",
      "Peek inside a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u092c\u0948\u0915\u0905\u092a \u0926\u0947\u0916\u0947\u0902 \u091d\u093e\u0902\u0915\u094b \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0a9c\u0ac1\u0a93 restore backup dekho jhankho juo",
      "Restore one list from a restore point": "\u0930\u093f\u0938\u094d\u091f\u094b\u0930 \u0935\u093e\u092a\u0938 \u0932\u093f\u0938\u094d\u091f \u0ab0\u0abf\u0ab8\u0acd\u0a9f\u0acb\u0ab0 \u0aaa\u0abe\u0a9b\u0ac0 \u0aaf\u0abe\u0aa6\u0ac0 restore wapas list yadi",
      "Sleep timer": "\u0928\u0940\u0902\u0926 \u0938\u094b\u0928\u093e \u0930\u093e\u0924 \u0a8a\u0a82\u0a98 \u0ab8\u0ac1\u0ab5\u0ac1\u0a82 \u0ab0\u0abe\u0aa4 neend sona raat",
      "Sleep timer session recap": "\u0928\u0940\u0902\u0926 \u0930\u093e\u0924 \u0a8a\u0a82\u0a98 \u0ab0\u0abe\u0aa4 neend raat",
      "Sleep timer in the mini player": "\u0928\u0940\u0902\u0926 \u0a8a\u0a82\u0a98 neend",
      "MP3 quality choice": "MP3 \u0915\u094d\u0935\u093e\u0932\u093f\u091f\u0940 \u0a95\u0acd\u0ab5\u0abe\u0ab2\u0abf\u0a9f\u0ac0 mp3 quality",
      "Original-audio download": "\u0911\u0921\u093f\u092f\u094b \u0921\u093e\u0909\u0928\u0932\u094b\u0921 \u0a93\u0aa1\u0abf\u0aaf\u0acb \u0aa1\u0abe\u0a89\u0aa8\u0ab2\u0acb\u0aa1 audio download",
      "Sleep timer stops ambient sound": "\u0928\u0940\u0902\u0926 \u092c\u093e\u0930\u093f\u0936 \u0a8a\u0a82\u0a98 \u0ab5\u0ab0\u0ab8\u0abe\u0aa6 neend barish",
      "Queue total time": "\u0915\u0924\u093e\u0930 \u0915\u0941\u0932 \u0938\u092e\u092f \u0a95\u0aa4\u0abe\u0ab0 \u0a95\u0ac1\u0ab2 \u0ab8\u0aae\u0aaf katar kul samay",
      "Clear queue": "\u0915\u0924\u093e\u0930 \u0938\u093e\u092b \u0a95\u0aa4\u0abe\u0ab0 \u0ab8\u0abe\u0aab katar saaf",
      "Queue today": "\u0915\u0924\u093e\u0930 \u0906\u091c \u0a95\u0aa4\u0abe\u0ab0 \u0a86\u0a9c katar aaj",
      "Music mode": "\u0917\u093e\u0928\u093e \u0917\u093e\u0928\u0947 \u0a97\u0abe\u0aa8\u0ac1\u0a82 \u0a97\u0abe\u0aa3\u0abe gana gaane",
      "Equalizer": "\u0906\u0935\u093e\u091c \u092c\u0947\u0938 \u0a85\u0ab5\u0abe\u0a9c \u0aac\u0ac7\u0ab8 awaaz bass",
      "Export backup": "\u092c\u0948\u0915\u0905\u092a \u0938\u0941\u0930\u0915\u094d\u0937\u093f\u0924 \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0ab8\u0ac1\u0ab0\u0a95\u0acd\u0ab7\u0abf\u0aa4 backup surakshit",
      "Import backup": "\u092c\u0948\u0915\u0905\u092a \u0935\u093e\u092a\u0938 \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0aaa\u0abe\u0a9b\u0ac1\u0a82 backup wapas",
      "Copy backup to the clipboard": "\u092c\u0948\u0915\u0905\u092a \u0aac\u0ac7\u0a95\u0a85\u0aaa backup",
      "Lock a backup with a passphrase": "\u092c\u0948\u0915\u0905\u092a \u0924\u093e\u0932\u093e \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0aa4\u0abe\u0ab3\u0ac1\u0a82 backup tala",
      "Watch later": "\u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902 \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93 baad me dekhe pachhi juo",
      "Share as QR code": "\u0915\u094d\u092f\u0942\u0906\u0930 \u0915\u094b\u0921 \u0a95\u0acd\u0aaf\u0ac1\u0a86\u0ab0 \u0a95\u0acb\u0aa1 qr kod scan",
      "Share favourites": "\u0936\u0947\u092f\u0930 \u092d\u0947\u091c\u0947\u0902 \u0ab6\u0ac7\u0ab0 \u0aae\u0acb\u0a95\u0ab2\u0acb share bheje",
      "Share Watch later": "\u0936\u0947\u092f\u0930 \u092d\u0947\u091c\u0947\u0902 \u0ab6\u0ac7\u0ab0 \u0aae\u0acb\u0a95\u0ab2\u0acb share bheje",
      "App lock": "\u0924\u093e\u0932\u093e \u092a\u093f\u0928 \u0aa4\u0abe\u0ab3\u0ac1\u0a82 \u0aaa\u0abf\u0aa8 tala pin",
      "Guest session": "\u092e\u0947\u0939\u092e\u093e\u0928 \u0aae\u0ab9\u0ac7\u0aae\u0abe\u0aa8 mehmaan",
      "Voice control": "\u092c\u094b\u0932\u094b \u0906\u0935\u093e\u091c \u0aac\u0acb\u0ab2\u0acb \u0a85\u0ab5\u0abe\u0a9c bolo awaaz",
      "Voice announcements": "\u092c\u094b\u0932\u0915\u0930 \u0938\u0941\u0928\u093e\u0913 \u0aac\u0acb\u0ab2\u0ac0 \u0ab8\u0a82\u0aad\u0ab3\u0abe\u0ab5\u0acb bol kar sunao",
      "Up next, said out loud": "\u0905\u0917\u0932\u093e \u092c\u094b\u0932\u0915\u0930 \u0a86\u0a97\u0ab3 \u0aac\u0acb\u0ab2\u0ac0\u0aa8\u0ac7 agla bolkar",
      "Speed ramp": "\u0917\u0924\u093f \u0930\u092b\u094d\u0924\u093e\u0930 \u0a9d\u0aa1\u0aaa \u0a97\u0aa4\u0abf gati raftar",
      "Remember the speed per video": "\u0917\u0924\u093f \u0930\u092b\u094d\u0924\u093e\u0930 \u0a9d\u0aa1\u0aaa \u0a97\u0aa4\u0abf gati raftar",
      "Copy frame": "\u092b\u094b\u091f\u094b \u0924\u0938\u094d\u0935\u0940\u0930 \u0aab\u0acb\u0a9f\u0acb \u0aa4\u0ab8\u0ab5\u0ac0\u0ab0 photo tasvir screenshot",
      "Ambient sounds": "\u092c\u093e\u0930\u093f\u0936 \u0938\u092e\u0941\u0926\u094d\u0930 \u0ab5\u0ab0\u0ab8\u0abe\u0aa6 \u0ab8\u0aae\u0ac1\u0aa6\u0acd\u0ab0 barish samundar",
      "Mix a second ambient sound": "\u092c\u093e\u0930\u093f\u0936 \u0938\u092e\u0941\u0926\u094d\u0930 \u0ab5\u0ab0\u0ab8\u0abe\u0aa6 \u0ab8\u0aae\u0ac1\u0aa6\u0acd\u0ab0 barish samundar",
      "Eye rest": "\u0906\u0902\u0916\u0947\u0902 \u0906\u0930\u093e\u092e \u0a86\u0a82\u0a96\u0acb \u0a86\u0ab0\u0abe\u0aae aankhe aaram",
      "Privacy screen": "\u091b\u093f\u092a\u093e\u0913 \u0a9b\u0ac1\u0aaa\u0abe\u0ab5\u0acb chhipao",
      "Find dead videos": "\u091f\u0942\u091f\u0947 \u0aa4\u0ac2\u0a9f\u0ac7\u0ab2\u0abe tute",
      "Subtitles on top": "\u0909\u092a\u0936\u0940\u0930\u094d\u0937\u0915 \u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 upshirshak subtitle",
      "Own subtitle size": "\u0909\u092a\u0936\u0940\u0930\u094d\u0937\u0915 \u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 upshirshak",
      "Your own shortcut keys": "\u0915\u0940\u092c\u094b\u0930\u094d\u0921 \u0a95\u0ac0\u0aac\u0acb\u0ab0\u0acd\u0aa1 keyboard shortcut",
      "Cast to TV": "\u091f\u0940\u0935\u0940 \u0a9f\u0ac0\u0ab5\u0ac0 tv television",
      "Picture presets": "\u091a\u093f\u0924\u094d\u0930 \u0930\u0902\u0917 \u0a9a\u0abf\u0aa4\u0acd\u0ab0 \u0ab0\u0a82\u0a97 chitra rang",
      "Pinch to zoom": "\u091c\u093c\u0942\u092e \u0a9d\u0ac2\u0aae zoom",
      "Now playing on the lock screen": "\u0932\u0949\u0915 \u0938\u094d\u0915\u094d\u0930\u0940\u0928 \u0ab2\u0ac9\u0a95 \u0ab8\u0acd\u0a95\u0acd\u0ab0\u0ac0\u0aa8 lock screen",
      "Monthly data budget": "\u0921\u0947\u091f\u093e \u0aa1\u0ac7\u0a9f\u0abe data paisa kharch",
      "Queue data estimate": "\u0921\u0947\u091f\u093e \u0aa1\u0ac7\u0a9f\u0abe data kharch",
      "Reduce transparency": "\u092a\u093e\u0930\u0926\u0930\u094d\u0936\u093f\u0924\u093e \u0aaa\u0abe\u0ab0\u0aa6\u0ab0\u094d\u0ab6\u0a95\u0aa4\u0abe pardarshita",
      "Compact lists": "\u091b\u094b\u091f\u0940 \u0aa8\u0abe\u0aa8\u0ac0 chhoti nani",
      "Getting started": "\u0936\u0941\u0930\u0942 \u0ab6\u0ab0\u0ac2 shuru shuruaat kaise kem",
      "Remember the A-B loop": "\u0926\u094b\u0939\u0930\u093e\u0913 \u0aa6\u0acb\u0ab9\u0ab0\u0abe\u0ab5\u0acb dohrao",
      "Skip silence": "\u0916\u093e\u092e\u094b\u0936\u0940 \u0a96\u0abe\u0aae\u0acb\u0ab7\u0ac0 khamoshi",
      "Auto PiP": "\u0924\u0948\u0930\u0924\u0940 \u0935\u093f\u0902\u0921\u094b \u0aaa\u0abe\u0ab8\u0ac0 \u0a9f\u0ac7\u0aac tairti window pachhi tab",
      "Skip a stuck queue video": "अटका अगला છોડો આગળ atka agla chhodo skip",
      "Lyrics": "\u0917\u0940\u0924 \u092c\u094b\u0932 \u0a97\u0ac0\u0aa4 \u0aac\u0acb\u0ab2 geet bol",
      "Moments to note": "\u0928\u094b\u091f \u0aa8\u0acb\u0a82\u0aa7 note",
      "Pop notes at their time": "\u0928\u094b\u091f \u0aa8\u0acb\u0a82\u0aa7 note",
      "Blocked channels": "\u092c\u094d\u0932\u0949\u0915 \u0aac\u0acd\u0ab2\u0ac9\u0a95 block channel",
      "Playlist resume": "\u091c\u093e\u0930\u0940 \u0a9a\u0abe\u0ab2\u0ac1 jari chalu",
      "Import an .m3u playlist": "\u092a\u094d\u0932\u0947\u0932\u093f\u0938\u094d\u091f \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f playlist",
      "Save a playlist as .m3u": "\u092a\u094d\u0932\u0947\u0932\u093f\u0938\u094d\u091f \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f playlist",
      "Search operators": "\u0916\u094b\u091c \u0ab6\u0acb\u0aa7 khoj shodh",
      "Saved searches": "\u0916\u094b\u091c \u0ab6\u0acb\u0aa7 khoj shodh",
      "Pinned actions in Search": "\u092a\u093f\u0928 \u0aaa\u0abf\u0aa8 pin",
      "Search feed": "\u0916\u094b\u091c \u092b\u093c\u0940\u0921 \u0ab6\u0acb\u0aa7 \u0aab\u0ac0\u0aa1 khoj shodh feed",
      "Mark watched up to here": "\u0926\u0947\u0916\u093e \u0a9c\u0acb\u0aaf\u0ac7\u0ab2\u0ac1\u0a82 dekha joyelu watched",
      "CC in the mini player": "\u0915\u0948प्\u0936न \u0a95\u0ac5\u0aaa\u0acd\u0ab6\u0aa8 caption subtitle",
      "Cinema mode from your own key": "\u0938\u093f\u0928\u0947\u092e\u093e \u0ab8\u0abf\u0aa8\u0ac7\u0aae\u0abe cinema",
      "Open on YouTube from your own key": "\u092f\u0942\u091f\u094d\u092f\u0942\u092c \u0aaf\u0ac1\u0a9f\u0acd\u0aaf\u0ac2\u0aac youtube kholo",
      "Cinema in the mini player": "\u0938\u093f\u0928\u0947\u092e\u093e \u0ab8\u0abf\u0aa8\u0ac7\u0aae\u0abe cinema",
      "Stop at end of video in the mini player": "\u0930\u094b\u0915\u094b \u0ab0\u0acb\u0a95\u0acb roko stop",
      "Open on YouTube from the mini player": "\u092f\u0942\u091f\u094d\u092f\u0942\u092c \u0aaf\u0ac1\u0a9f\u0acd\u0aaf\u0ac2\u0aac youtube kholo",
      "Copy the shortcut list": "सूची कॉपी यादी યાદી કૉપી list copy",
      "Find a shortcut": "शॉर्टकट खोजें શોધો શોર્ટકટ shortcut khojo find"
    };
    var simpleOn = document.documentElement.classList.contains("simple-mode");
    FEATS.forEach(function (f) {
      // Round 8404: every feature is recorded in the catalogue before the simple-mode filter runs, because
      // the prune below may only drop a pin whose row does not exist anywhere - a pin on a feature that is
      // hidden right now (simple mode, a setting, a filtered query) is a real pin whose row is off screen.
      catalogue8404["feat:" + f[2]] = 1;
      if (simpleOn) { var fel = null; try { fel = document.querySelector(f[2]); } catch (e) {} if (fel && fel.offsetParent === null) { hidden8405.push({ label: T(f[0]), name: f[0], kw: f[1] + (WORDS361[f[0]] ? " " + WORDS361[f[0]] : ""), key: "feat:" + f[2] }); return; } }
      out.push({ label: T(f[0]), en: f[0], kw: f[1] + (WORDS361[f[0]] ? " " + WORDS361[f[0]] : ""), group: "Features", key: "feat:" + f[2], run: jump(f[2]) });
    });
    // Round 8411: the Player group mixed two kinds of row with nothing to tell them apart - "Exit at end" and
    // "Per-video volume" change the setting on the spot, while "Night volume" and "Fade in" only take you to
    // the control. Every other group is one kind: Actions act, Sections and Features find. These two are
    // finders, so they are listed with the finders, where the group's behaviour is the signal. They are
    // pushed here, after the feature rows, so the Features group stays one run instead of being split.
    out.push({ label: T("Night volume"), group: "Features", key: "feat:#nightVolRow", run: jump("#nightVolRow") });
    out.push({ label: T("Fade in"), group: "Features", key: "feat:#fadeInRow", run: jump("#fadeInRow") });
    // Round 9107: the floating sleep countdown carries its own +10 min and cancel buttons, and they sit outside the
    // sleep card, so no row reached them: three controls that work and could not be found by name. The pill only
    // exists on screen while a timer runs, so the row appears with it rather than pointing at nothing the rest of the time.
    var pill9107 = document.getElementById("sleepPill");
    if (pill9107 && pill9107.classList.contains("show")) out.push({ label: T("Sleep timer countdown on screen"), kw: "sleep timer countdown floating pill extend ten minutes cancel dismiss stop while playing dock mini player", group: "Features", key: "feat:#sleepPill", run: jump("#sleepPill") });
    // Round 9215 (w2): a heading is the one string a person reading a card is certain to type, and the rows
    // above only carry the headings somebody remembered to add. The page writes its own headings, so they are
    // read from it here instead: every heading on the page becomes a row named after itself, pointing at the
    // card it titles. The label is the heading as this page draws it, so on a Hindi page the row reads Hindi
    // without a second translation, and a heading that changes with state ("Selected files (0)") is indexed as
    // the person sees it. A heading whose words a Sections or Features row already carries is merged away by
    // dedupe8402 below, so this adds the headings nothing else knew and moves none of the rows that exist.
    // Round 9217 (w2): jump is a factory - it returns the function that does the work. The first version
    // of the row above called it instead, so picking a card heading closed the finder and did nothing at
    // all: no scroll, no flash, no word. Every other row in this list already passes jump(sel).
    (function indexHeadings9215() {
      // Round 9220 (w2): on a Hindi or Gujarati page a heading reads in that language, and the row was named and
      // searchable only in it - so a reader who types the English heading they know from a screenshot or a friend
      // got nothing. The language pass keeps the English it translated each heading from, the same way it does for
      // section links and help questions (rounds 9179 and 9198), and the row carries both.
      var seenH = {};
      Array.prototype.forEach.call(document.querySelectorAll("h2, h3, h4"), function (h) {
        var t = (h.textContent || "").replace(/\s+/g, " ").replace(/[\u2605\u2606\ud83d\udccc]/g, "").trim();
        if (!t || t.length < 3 || t.length > 60) return;
        if (h.closest && h.closest("#vpPal")) return;
        if (seenH[t]) return;
        var box = h.closest("[id]");
        if (!box) return;
        // Round 8989: a heading whose card Simple mode hides is not on the page, and indexing it made the
        // finder show a row for a control the mode has taken away - the case round 8405 exists to name. The
        // Features rows make the same test above, so a heading now follows the card it titles.
        if (simpleOn && box.offsetParent === null) return;
        // Round 9656 (w2): the Welcome back card is hidden until it has something to say, and until it paints
        // itself its heading is the static English the page ships with. The finder indexed that heading anyway,
        // so a Hindi page showed one English row for a card that was not on the page, and picking it went to a
        // heading nobody could see. A heading inside a card the page has hidden by state is not on the page, so
        // it is not indexed. The finder is rebuilt every time it opens, so the card is indexed once it shows.
        if (h.closest("[hidden]")) return;
        seenH[t] = 1;
        var id = box.id;
        var en9220 = (h.getAttribute && h.getAttribute("data-en5975")) || "";
        out.push({ label: t, kw: t + (en9220 ? " " + en9220 : ""), group: "Cards", key: "head:" + id, run: jump("#" + id) });
      });
    })();
    // Round 9526 (w2): round 9215 indexed every heading, but a details card's own title lives in its <summary>,
    // which is neither a heading nor a FEATS row - so a card built with createElement and a summary could not be
    // found by typing its own title. Measured before the change: 113 rendered cards, 8 of them returned nothing
    // that named them ("Favourites duel", "Trends", "Goals", "Handout options" returned no rows at all). The label
    // is the summary exactly as the page draws it, state suffix and all ("Media link queue (0/50)"), because that
    // is the string a person reads and types; dedupe8402 merges it into a Features row that already carries the
    // name, so a card with a hand-written row still shows one row, and jump("#id") lands on the card, not on the
    // section around it.
    (function indexCardTitles9526() {
      Array.prototype.forEach.call(document.querySelectorAll("details[id]"), function (d) {
        var s = d.querySelector(":scope > summary");
        if (!s) return;
        var t = (s.textContent || "").replace(/\s+/g, " ").trim();
        if (!t || t.length < 3 || t.length > 80) return;
        if (simpleOn && d.offsetParent === null) return;
        var en = (s.getAttribute && s.getAttribute("data-en5975")) || "";
        if (!en && window.__vpEnglishFromDrawn9527) {
          en = window.__vpEnglishFromDrawn9527(t);
          // A title that carries state ("Manage app storage (4 entries · 4.1 KB)") has no translation of its own,
          // so the English comes from the title without the trailing bracket - as a keyword only. The label stays
          // exactly as drawn, which is the guarantee round 9526 made.
          if (!en) {
            var bare9527 = t.replace(/\s*\([^)]*\)\s*$/, "").trim();
            if (bare9527 && bare9527 !== t) en = window.__vpEnglishFromDrawn9527(bare9527);
          }
        }
        out.push({ label: t, kw: t + (en ? " " + en : ""), group: "Cards", key: "cardtitle:" + d.id, run: jump("#" + d.id) });
      });
    })();
    var deduped8404 = dedupe8402(out);
    // Round 9113: the filter folded every row's label and search text on every keystroke - 1873 rows, twice each, for
    // one character - so a query that matched a single row still paid the same cost as one that matched 1809. Folded
    // copies are made once here, when the row is built, and read from there. The palette is rebuilt every time it
    // opens, so this is once per open, not once per key.
    deduped8404.forEach(function (it9113) {
      it9113.foldLabel9113 = window.__vpFoldHi(it9113.label).replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();   /* Round 17123 (w6): both sides, see below. */
      it9113.foldKw9113 = it9113.kw ? window.__vpFoldHi(it9113.kw).replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim() : "";
      // Round 9118: the disabled state is read here, once per open, for the same reason the folded text is: it is a
      // property of the page at the moment the palette opened, and reading it per keystroke put a lookup on the typing
      // path this lane just cleared.
      it9113.off9118 = window.__vpOffState9118 ? window.__vpOffState9118(it9113.key) : null;
    });
    deduped8404.forEach(function (it) { if (it.key) catalogue8404[it.key] = 1; (it.altKeys || []).forEach(function (k) { catalogue8404[k] = 1; }); });
    return deduped8404;
  }
  // Round 8404: a pin whose row exists nowhere refused a real pin while showing nothing, and there was no
  // row anywhere to unpin it from - a stored reference that only ever took away. Such a key is dropped when
  // the palette builds its list, so the eight-pin cap counts what a person can actually see. A key that is
  // merely not on screen right now is kept: only the catalogue decides, never the current list.
  var catalogue8404 = {};
  // Round 8405: the rows Simple mode keeps off the list, with the words that find them. The empty state
  // below needs them: "No matches." for a command that exists and is only hidden right now reads exactly
  // like a typo, so a person retypes a name that was right the first time.
  var hidden8405 = [];
  if (window.vpTrAdd) window.vpTrAdd({"Simple mode hides this - the pin is kept.": ["\u0938\u093f\u0902\u092a\u0932 \u092e\u094b\u0921 \u0907\u0938\u0947 \u091b\u093f\u092a\u093e\u0924\u093e \u0939\u0948 - \u092a\u093f\u0928 \u0938\u0941\u0930\u0915\u094d\u0937\u093f\u0924 \u0939\u0948.", "\u0ab8\u0abf\u0aae\u0acd\u0aaa\u0ab2 \u0aae\u0acb\u0aa1 \u0a86\u0aa8\u0ac7 \u0a9b\u0ac1\u0aaa\u0abe\u0ab5\u0ac7 \u0a9b\u0ac7 - \u0aaa\u0abf\u0aa8 \u0ab8\u0ac7\u0ab5\u0020\u0a95\u0ab0\u0ac7\u0ab2\u0acb \u0a9b\u0ac7."]});
  // Round 9083: aliases and repeats name one pin, so they share one row and one slot.
  // Keep unresolved keys here: the catalogue decides separately which hidden rows still exist.
  function distinctPins9083(pins) {
    return pins.map(function (k) { var m = byKey8402(k); return m && m.key ? m.key : k; })
      .filter(function (k, i, a) { return a.indexOf(k) === i; });
  }
  function prunePins8404() {
    var pins = readPins();
    var keep = distinctPins9083(pins.filter(function (k) { return catalogue8404[k] === 1; }));
    if (keep.length === pins.length && keep.every(function (k, i) { return pins[i] === k; })) return;
    try { localStorage.setItem(PINKEY, JSON.stringify(keep)); } catch (e) {}
  }
  // Round 8402: five names were listed twice - Music mode, Sleep timer and Lyrics as a Sections row and
  // a Features row, Per-video volume and Fade in as a Player row and a Features row. For the last two the
  // rows did different things: the Player row toggled the setting, the Features row only scrolled to the
  // control, so which row a person landed on decided whether they changed something or were shown where
  // it lives. One row per name now. The row that acts wins, then a Features row, which opens the section
  // and lands on the control itself; a Sections row, which only scrolls to the section, stands down. The
  // survivor carries every dropped row's search words and stable key, so a name is still found by the
  // words that found it and a pin or a recent pick on a dropped key still resolves.
  function dedupe8402(list) {
    // Round 8989: round 9215 turned every page heading into a "Cards" row, and this rank gave everything
    // that was not Sections or Features the top place - so a heading that repeats a feature's name ("Sleep
    // timer") took the name from the Features row that opens the control, which is the row 8402 decided to
    // keep. A Cards row only scrolls to a card, so it stands down to a Features row, the way a Sections row
    // does; a row that acts on the spot still wins outright.
    function rank8402(it) { return it.group === "Sections" ? 0 : (it.group === "Cards" ? 1 : (it.group === "Features" ? 2 : 3)); }
    // Round 8407: a row can carry its state in the label ("Per-video volume: off") and still be the same
    // name as the Features row that shares it, so the merge key is the name when there is one.
    function name8407(it) { return it.name || it.label; }
    var best = {};
    list.forEach(function (it) {
      var b = best[name8407(it)];
      if (!b || rank8402(it) > rank8402(b)) best[name8407(it)] = it;
    });
    var out = [];
    list.forEach(function (it) {
      if (best[name8407(it)] !== it) return;
      var kw = it.kw || "", alts = (it.altKeys || []).slice();
      list.forEach(function (o) {
        if (o === it || name8407(o) !== name8407(it)) return;
        if (o.kw) kw += (kw ? " " : "") + o.kw;
        if (o.key) alts.push(o.key);
      });
      var row = {};
      for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) row[k] = it[k];
      row.kw = kw;
      if (alts.length) row.altKeys = alts;
      out.push(row);
    });
    return out;
  }

  // Round 8403: the result count is spoken. Typing changed the list silently for anyone using a screen
  // reader - the rows appeared and vanished with no word that the query had done anything, and the empty
  // state said "No matches." only on screen. The region is written after every query-driven render and
  // cleared when the box is emptied, so a stale count is never left behind.
  if (window.vpTrAdd) window.vpTrAdd({
    "1 result": ["1 \u092a\u0930\u093f\u0923\u093e\u092e", "1 \u0aaa\u0ab0\u0abf\u0aa3\u0abe\u0aae"],
    "{n} results": ["{n} \u092a\u0930\u093f\u0923\u093e\u092e", "{n} \u0aaa\u0ab0\u0abf\u0aa3\u0abe\u0aae"],
    "{shown} of {total} match - the rest are in the library.": ["{total} \u092e\u0947\u0902 \u0938\u0947 {shown} \u092e\u093f\u0932\u0947 - \u092c\u093e\u0915\u0940 \u0932\u093e\u0907\u092c\u094d\u0930\u0947\u0930\u0940 \u092e\u0947\u0902 \u0939\u0948\u0902.", "{total} \u0aae\u0abe\u0a82\u0aa5\u0ac0 {shown} \u0aae\u0ab3\u0acd\u0aaf\u0abe - \u0aac\u0abe\u0a95\u0ac0 \u0ab2\u0abe\u0a87\u0aac\u0acd\u0ab0\u0ac7\u0ab0\u0ac0\u0aae\u0abe\u0a82 \u0a9b\u0ac7."],
    "This row cannot be pinned.": ["\u092f\u0939 \u0930\u094b \u092a\u093f\u0928 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u0924\u0940.", "\u0a86 \u0ab0\u0acb \u0aaa\u0abf\u0aa8 \u0aa5\u0a88 \u0ab6\u0a95\u0abe\u0aaf \u0aa8\u0ab9\u0ac0\u0a82."],
    "Takes you to the control.": ["\u0906\u092a\u0915\u094b \u0915\u0902\u091f\u094d\u0930\u094b\u0932 \u0924\u0915 \u0932\u0947 \u091c\u093e\u0924\u093e \u0939\u0948.", "\u0aa4\u0aae\u0aa8\u0ac7 \u0a95\u0a82\u0a9f\u0acd\u0ab0\u0acb\u0ab2 \u0ab8\u0ac1\u0aa7\u0ac0 \u0ab2\u0a88 \u0a9c\u0abe\u0aaf \u0a9b\u0ac7."],
    "Pin not added - 8 is the most. Unpin one to make room.": ["\u092a\u093f\u0928 \u0928\u0939\u0940\u0902 \u0932\u0917\u093e - \u091c\u093c\u094d\u092f\u093e\u0926\u093e \u0938\u0947 \u091c\u093c\u094d\u092f\u093e\u0926\u093e 8 \u0939\u0940. \u091c\u0917\u0939 \u092c\u0928\u093e\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u0915\u094b\u0908 \u090f\u0915 \u0905\u0928\u092a\u093f\u0928 \u0915\u0930\u0947\u0902.", "\u0aaa\u0abf\u0aa8 \u0a89\u0aae\u0ac7\u0ab0\u0acd\u0aaf\u0acb \u0aa8\u0ab9\u0ac0\u0a82 - \u0ab5\u0aa7\u0ac1\u0aae\u0abe\u0a82\u0ab9\u0ac0 8 \u0a9c. \u0a9c\u0a97\u0acd\u0aaf\u0abe \u0aac\u0aa8\u0abe\u0ab5\u0ab5\u0abe \u0a8f\u0a95 \u0a85\u0aa8\u0aaa\u0abf\u0aa8 \u0a95\u0ab0\u0acb."],
    "This one needs a saved playlist. No saved playlists yet, so make one first.": ["\u092f\u0939 \u0938\u0947\u0935\u0020\u0915\u093f\u090f \u092a\u094d\u0932\u0947\u0932\u093f\u0938\u094d\u091f \u092e\u093e\u0902\u0917\u0924\u093e \u0939\u0948. \u0905\u092d\u0940 \u0915\u094b\u0908 \u0938\u0947\u0935\u0020\u0915\u0940 \u092a\u094d\u0932\u0947\u0932\u093f\u0938\u094d\u091f \u0928\u0939\u0940\u0902 \u0939\u0948, \u0924\u094b \u092a\u0939\u0932\u0947 \u090f\u0915 \u092c\u0928\u093e\u090f\u0902.", "\u0a86 \u0ab8\u0ac7\u0ab5\u0020\u0a95\u0ab0\u0ac7\u0ab2\u0ac0 \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f \u0a9c\u0acb\u0a88\u0a8f \u0a9b\u0ac7. \u0a85\u0ab9\u0ac0\u0a82 \u0a95\u0acb\u0a88 \u0ab8\u0ac7\u0ab5\u0020\u0a95\u0ab0\u0ac7\u0ab2\u0ac0 \u0aaa\u0acd\u0ab2\u0ac7\u0ab2\u0abf\u0ab8\u0acd\u0a9f \u0aa8\u0aa5\u0ac0, \u0aa4\u0ac7 \u0aaa\u0ab9\u0ac7\u0ab2\u0abe \u0a8f\u0a95 \u0aac\u0aa8\u0abe\u0ab5\u0acb."],
    "This one cannot be used yet.": ["\u092f\u0939 \u0905\u092d\u0940 \u0907\u0938\u094d\u0924\u0947\u092e\u093e\u0932 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u0924\u093e.", "\u0a86 \u0ab9\u0a9c\u0ac0 \u0ab5\u0abe\u0aaa\u0ab0\u0ac0 \u0aa8 \u0ab6\u0a95\u0abe\u0aaf."],
    "Simple mode hides \"{name}\". Turn Simple mode off to use it.": ["\u0938\u093f\u0902\u092a\u0932 \u092e\u094b\u0921 \"{name}\" \u091b\u093f\u092a\u093e\u0924\u093e \u0939\u0948. \u0907\u0938\u0947 \u0907\u0938\u094d\u0924\u0947\u092e\u093e\u0932 \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u0938\u093f\u0902\u092a\u0932 \u092e\u094b\u0921 \u092c\u0902\u0926 \u0915\u0930\u0947\u0902.", "\u0ab8\u0abf\u0aae\u0acd\u0aaa\u0ab2 \u0aae\u0acb\u0aa1 \"{name}\" \u0a9b\u0ac1\u0aaa\u0abe\u0ab5\u0ac7 \u0a9b\u0ac7. \u0a8f\u0aa8\u0ac7 \u0ab5\u0abe\u0aaa\u0ab0\u0ab5\u0abe \u0aae\u0abe\u0a9f\u0ac7 \u0ab8\u0abf\u0aae\u0acd\u0aaa\u0ab2 \u0aae\u0acb\u0aa1 \u0aac\u0a82\u0aa7 \u0a95\u0ab0\u0acb."]
  });
  function announce8403(n, hasQuery, why) {
    var el = document.getElementById("vpPalLive");
    if (!el) return;
    if (!hasQuery) { el.textContent = ""; return; }
    el.textContent = n ? (n === 1 ? T("1 result") : T("{n} results").replace("{n}", n)) : (why || T("No matches."));
  }

  function paint() {
    Array.prototype.forEach.call(list.querySelectorAll(".vp-pal-item"), function (d, i) {
      d.classList.toggle("is-act", i === act);
      d.setAttribute("aria-selected", i === act ? "true" : "false");
      if (i === act) {
        input.setAttribute("aria-activedescendant", d.id);
        // Round 9115: this scrolled the active row into view on every paint, and a profile of three keystrokes put
        // scrollIntoView at 46% of the whole cost - a forced layout and a scroll per character, for a row that was
        // already on screen in the ordinary case (the list is rebuilt from the top and the active row is the first).
        // It scrolls only when the row is genuinely outside the box, which is the case it exists for.
        // Geometry is the cost, not the scroll: measuring the box and the row forces a layout, and so does
        // scrollIntoView. A keystroke rebuilds the list from the top with the first row active, so there is nothing to
        // scroll to - only a move of the highlight can need it, and the key handlers say when that happened.
        if (window.__vpPalScroll9115) d.scrollIntoView({ block: "nearest" });
      }
    });
  }

  window.__vpOffState9118 = offState9118;
  // Round 9121: 9118 read each control's disabled state once per open, so a control that went off - or came back - while
  // the box was open still read the state it had when the box opened. Same shape as a card whose paint only runs at load,
  // one layer up: the answer was measured, then frozen. A change to any control's disabled state drops the cache and the
  // per-row copy taken at build, and the rows repaint once per frame at most. Dropping the cache alone was not enough -
  // the built rows carry their own copy, and the first version of this fix still showed the stale line because of it.
  var offMo9121 = null, offRaf9121 = 0;
  function dropOff9121() {
    offCache9118 = {};
    items.forEach(function (it9121) { if (it9121 && it9121.off9118 !== undefined) delete it9121.off9118; });
    if (offRaf9121) return;
    var run9121 = function () {
      offRaf9121 = 0;
      if (ov && ov.open && list) render();
    };
    offRaf9121 = window.requestAnimationFrame ? window.requestAnimationFrame(run9121) : setTimeout(run9121, 16);
  }
  function watchOff9121() {
    if (offMo9121 || !window.MutationObserver) return;
    offMo9121 = new MutationObserver(function () { if (ov && ov.open) dropOff9121(); });
    // Both ways this app turns a control off: the disabled property (which reflects to the attribute) and aria-disabled,
    // which rounds 8429 and 8430 use for the controls that stay focusable so their reason line can be read.
    offMo9121.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["disabled", "aria-disabled"] });
  }
  function render() {
    // Round 6009 fix (w2): Hindi and Gujarati are written with or without the chandrabindu and
    // the nukta - "आँकड़े" and "आंकड़े" are the same word to a reader - and the filter compared
    // the raw text, so one spelling of a word found nothing while the other found fourteen rows.
    // Both sides are folded before the comparison, so either spelling finds the same rows.
    var fold6009 = window.__vpFoldHi;
    var q = fold6009((input.value || "").trim());
    /* Round 17103 (w6): a query with punctuation in it found nothing. Measured at 390x844 with a file open:
       the own-key select offers "Speed: next step" and "Sleep timer: next step", and typing either returned no row
       at all - the colon stayed in the query and no row carries it. Punctuation separates words, it is not one. */
    if (q) q = q.replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();
    // Rows built at open carry their folded text (round 9113); the ones assembled per render - pins, recents, your own
    // videos - are folded here and then, because they are a handful.
    function foldLabel9113(it) { return it.foldLabel9113 != null ? it.foldLabel9113 : fold6009(it.label).replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim(); }
    function foldKw9113(it) { return it.foldKw9113 != null ? it.foldKw9113 : (it.kw ? fold6009(it.kw).replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim() : ""); }
    shown = items.filter(function (it) { return !q || foldLabel9113(it).indexOf(q) >= 0 || foldKw9113(it).indexOf(q) >= 0; });
    // Round 8988: filtering alone left the order to the catalogue, so a phrase that names a feature opened
    // whichever earlier row happened to carry the same words - "skip silence" opened "File player keys",
    // "keyboard shortcuts" opened "Excerpt history keyboard shortcuts". The row that names the phrase is the
    // answer: a label that starts with it first, then a label that contains it, then a row that only carries
    // the words in its search text. Stable inside each tier, so nothing else moves.
    if (q) {
    // Round 9086: the exact label comes before a longer label that starts with it.
      // Round 9109: a word that starts a word outranks the same letters inside a longer one. "cut" was opening
      // "Your own shortcut keys" because shortcut contains cut, with "Listening cut list" behind it, and that is the
      // matcher's fault, not the catalogue's. The four tiers still decide first, so nothing moves across them; inside
      // a tier a match at a word boundary comes first, so a row only loses its place to one that matched the word.
      function atWord6009(hay, needle) {
        var i = hay.indexOf(needle);
        while (i >= 0) { if (i === 0 || !/[a-z0-9]/.test(hay.charAt(i - 1))) return true; i = hay.indexOf(needle, i + 1); }
        return false;
      }
      var tier8988 = [[], [], [], [], [], [], [], []];
      shown.forEach(function (it8988) {
        var lab8988 = foldLabel9113(it8988);
        var at8988 = lab8988.indexOf(q);
        var t8988 = lab8988 === q ? 0 : (at8988 === 0 ? 1 : (at8988 > 0 ? 2 : 3));
        var bound8988 = atWord6009(t8988 === 3 ? foldKw9113(it8988) : lab8988, q);
        tier8988[t8988 * 2 + (bound8988 ? 0 : 1)].push(it8988);
      });
      shown = [];
      for (var ti8988 = 0; ti8988 < tier8988.length; ti8988++) shown = shown.concat(tier8988[ti8988]);
    }
    // Round 508 new 1: your own videos join the results (see the main closure block).
    var vids508 = [];
    if (q && window.__vpPalVideos508) { try { vids508 = window.__vpPalVideos508(q); } catch (e) { vids508 = []; } }
    if (!q) {
      var pitems = [];
      distinctPins9083(readPins()).forEach(function (k) {
        // Round 8404: this read the primary key only, so a pin on a key round 8402 had handed to the row
        // that replaced it was missing from Pinned while the same row showed as pinned when found by
        // search. The row glyph, the unpin path and this group read the same helper now.
        var m = byKey8402(k);
        if (m && pitems.indexOf(m) < 0) pitems.push({ label: m.label, group: "Pinned", run: m.run, key: m.key });
        // Round 8992: a pin whose row Simple mode hides was dropped from Pinned without a word, so the pin
        // outlived the way to undo it. The row is listed with the line that says the mode is why it is not in
        // the list below, and picking it takes the person to the switch that brings it back - it does not
        // flip the setting itself.
        else if (!m) {
          for (var hp8992 = 0; hp8992 < hidden8405.length; hp8992++) {
            if (hidden8405[hp8992].key !== k) continue;
            (function (h8992) {
              // Round 9084: going to the Simple mode switch is not a pick of the hidden command.
              if (!pitems.some(function (x8992) { return x8992.key === k; })) pitems.push({ label: h8992.label, group: "Pinned", key: k, hiddenPin8992: true, noRec: true, run: function () {
                var b8992 = document.getElementById("simpleModeBtn");
                if (!b8992) return;
                if (b8992.scrollIntoView) b8992.scrollIntoView({ block: "center", behavior: window.vpReducedMotion() ? "auto" : "smooth" });
                try { b8992.focus(); } catch (e) {}
              } });
            })(hidden8405[hp8992]);
            break;
          }
        }
      });
      var ritems = [];
      readRec().forEach(function (m) {
        if (ritems.indexOf(m) < 0 && pitems.every(function (p) { return p.key !== m.key; })) ritems.push({ label: m.label, group: "Recently used", run: m.run, key: m.key });
      });
      // Round 380 fix 1: the Pinned and Recently used groups sit on top of the empty
      // Search box, but the same rows also stayed in the full list below, so a pinned
      // or recently used action showed twice (seen live: a pinned section under Pinned
      // and again under Sections) - the very 'listing twice' the dedupe between the
      // two top groups already avoided. Rows on top drop out of the full list now.
      var onTop = {};
      pitems.concat(ritems).forEach(function (it) { if (it.key) onTop[it.key] = true; });
      shown = shown.filter(function (it) { return !it.key || !onTop[it.key]; });
      if (ritems.length) shown = ritems.concat(shown);
      if (pitems.length) shown = pitems.concat(shown);
    }
    var vidsNote8414 = (vids508 && vids508.total > vids508.length)
      ? T("{shown} of {total} match - the rest are in the library.").replace("{shown}", String(vids508.length)).replace("{total}", String(vids508.total))
      : "";
    if (vids508.length) {
      shown = vids508.map(function (v508) {
        return { label: v508.title + " · " + T(v508.list), group: "Your videos", noRec: true, run: function () { if (window.__vpPalPlay508) window.__vpPalPlay508(v508.id); } };
      }).concat(shown);
    }
    // Round 9112: a person at 320 px sees about twelve rows, and the list was building every match - the single
    // letter "s" built 1809 rows and 5492 elements and took 1.8 seconds on a quarter-speed CPU. Only the first rows
    // are built now, and a line under them says how many matched, so nothing is hidden quietly. This is a slice of
    // the same ranked list, so the first row and every row above the cut are exactly what they were. The empty box
    // is left whole: that list is the catalogue a person browses, and there is no query to narrow it with.
    // Round 9114: the browse list was one flat run of 1873 rows - 5640 elements, 1246 ms to paint at a quarter speed -
    // and a person at 320 px saw twelve of them. Each category now shows its first forty and ends with a row that says
    // how many are behind it and reveals them on a tap. The caption keeps the category's true total, so nothing is
    // hidden quietly, and the state is per open: a new search or a new palette starts folded again.
    if (q) window.__vpPalOpen9114 = {};
    if (!q) {
      var cap9114 = 40, open9114 = window.__vpPalOpen9114 || {}, seen9114 = {}, capped9114 = [], full9114 = shown;
      var gtot9114 = {};
      full9114.forEach(function (it9114) { if (it9114.group) gtot9114[it9114.group] = (gtot9114[it9114.group] || 0) + 1; });
      full9114.forEach(function (it9114) {
        var g9114 = it9114.group || "";
        if (!g9114 || open9114[g9114]) { capped9114.push(it9114); return; }
        seen9114[g9114] = (seen9114[g9114] || 0) + 1;
        if (seen9114[g9114] <= cap9114) { capped9114.push(it9114); return; }
        if (seen9114[g9114] === cap9114 + 1) {
          var rest9114 = gtot9114[g9114] - cap9114;
          capped9114.push({ label: T("Show the other {n} in {group}").replace("{n}", String(rest9114)).replace("{group}", T(g9114)), group: g9114, noRec: true, more9114: true, keepOpen9114: true, run: function () {
            window.__vpPalOpen9114 = open9114; open9114[g9114] = true; render();
          } });
        }
      });
      shown = capped9114;
    }
    var matched9112 = shown.length;
    var SHOWN9112 = 40;
    // The guard in tests/round9098 asks whether a control's own words reach its row, and the answer is about the
    // ranking, not about how much of it fits on screen. This keeps the ranked keys so that question can still be
    // asked while the list builds only the top rows. No visible change.
    var ranked9112 = shown.map(function (it9112) { return it9112.key || ""; });
    window.__vpPalRank9112 = function () { return ranked9112; };
    if (q && shown.length > SHOWN9112) shown = shown.slice(0, SHOWN9112);
    if (act > shown.length - 1) act = shown.length - 1;
    if (act < 0) act = 0;
    list.innerHTML = "";
    if (matched9112 > shown.length) {
      // Not a silent cut: the count is the point, and it says what to do about it.
      var more9112 = document.createElement("div");
      more9112.className = "vp-pal-empty vp-pal-more9112";
      more9112.textContent = T("{shown} of {total} match. Keep typing to narrow it.")
        .replace("{shown}", String(shown.length)).replace("{total}", String(matched9112));
      list.appendChild(more9112);
    }
    // Round 9178 (w2): the hidden-command sentence was only reachable when nothing matched. A query that
    // names a command Simple mode hides can still match some other row on a stray keyword - "downloader"
    // matched "Heading tiles", whose word list happens to carry it - and then the screen showed an
    // unrelated row and said nothing about the command the person actually named. One lookup now, used
    // by the empty state and by the note under the results.
    function hiddenHit8405(qq, nameOnly) {
      if (!qq) return null;
      for (var hi8405 = 0; hi8405 < hidden8405.length; hi8405++) {
        var hh8405 = hidden8405[hi8405];
        if (fold6009(hh8405.label).indexOf(qq) >= 0) return hh8405;
        // The command's own name in either language: a Hindi page still answers to "download" for a row
        // that reads "डाउनलोडर", because the English name is what every other surface calls it.
        if (nameOnly && hh8405.name && fold6009(hh8405.name).indexOf(qq) >= 0) return hh8405;
        if (!nameOnly && hh8405.kw && fold6009(hh8405.kw).indexOf(qq) >= 0) return hh8405;
      }
      return null;
    }
    if (!shown.length) {
      input.removeAttribute("aria-activedescendant");
      // Round 8405: two different nothings read the same. A query that names a command Simple mode is
      // hiding right now is not a miss, and the person can act on it - so the line says which command
      // and what to do, and the live region says the same words instead of "No matches.".
      var hidden8405Hit = hiddenHit8405(q);
      var em = document.createElement("div");
      em.className = "vp-pal-empty";
      var empty8405 = hidden8405Hit ? T('Simple mode hides "{name}". Turn Simple mode off to use it.').replace("{name}", hidden8405Hit.label) : T("No matches.");
      em.textContent = empty8405;
      list.appendChild(em);
      announce8403(0, !!q, hidden8405Hit ? empty8405 : "");
      return;
    }
    // Round 9107: a person browsing could not see that one category holds almost every row until they were inside it,
    // so each caption carries its own count. The caption element keeps the group name alone - tests/round3343w4 asserts
    // the group label is exactly what the caption says - and the count is a separate muted span beside it.
    var gcount9107 = {};
    // Round 9114: the caption says how many rows the category holds, so it counts the whole category, not the rows left
    // after the cap - a caption reading "Features 40" would be the silent cut this round exists to avoid.
    (typeof full9114 !== "undefined" && full9114 ? full9114 : shown).forEach(function (c9107) { gcount9107[c9107.group] = (gcount9107[c9107.group] || 0) + 1; });
    var lastGroup = null, gwrap = null;
    shown.forEach(function (it, i) {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        // The rows were flat children of the listbox with a caption div between them, so
        // the caption was decoration: a screen reader read 1800 options and never said
        // which group it was in. Each caption now names a real group around its rows.
        gwrap = document.createElement("div");
        gwrap.setAttribute("role", "group");
        gwrap.setAttribute("aria-label", T(it.group));
        var cap9107 = document.createElement("div");
        cap9107.className = "vp-pal-grpcap";
        var g = document.createElement("div");
        g.className = "vp-pal-grp";
        g.setAttribute("aria-hidden", "true");
        g.textContent = T(it.group);
        // Round 8412: 236 of the feature rows read like commands ("Rename a video") but every one of them
        // only takes you to the control, and the group is the only place to say that once instead of in
        // 236 translated labels. The line is inside the caption, which is decoration - the group's own
        // label is what assistive tech announces.
        // Round 8992: the Pinned group says why one of its rows is not in the list below, so the line is
        // read once for the group rather than repeated on every row.
        if (it.group === "Pinned" && shown.some(function (s8992) { return s8992.group === "Pinned" && s8992.hiddenPin8992; })) {
          var subP8992 = document.createElement("span");
          subP8992.className = "vp-pal-grpsub";
          subP8992.id = "vpPalHiddenPinWhy";
          subP8992.textContent = T("Simple mode hides this - the pin is kept.");
          g.appendChild(subP8992);
        } else if (it.group === "Features") {
          var sub = document.createElement("span");
          sub.className = "vp-pal-grpsub";
          sub.textContent = T("Takes you to the control.");
          g.appendChild(sub);
        } else if (it.group === "Your videos" && vidsNote8414) {
          var subV = document.createElement("span");
          subV.className = "vp-pal-grpsub";
          subV.textContent = vidsNote8414;
          g.appendChild(subV);
        }
        cap9107.appendChild(g);
        var ct9107 = document.createElement("span");
        ct9107.className = "vp-pal-grpct";
        ct9107.setAttribute("aria-hidden", "true");
        ct9107.textContent = String(gcount9107[it.group] || 0);
        cap9107.appendChild(ct9107);
        gwrap.appendChild(cap9107);
        list.appendChild(gwrap);
      }
      var d = document.createElement("div");
      d.className = "vp-pal-item" + (it.more9114 ? " vp-pal-more-tap9114" : "");
      d.id = "vpPalItem" + i;
      d.setAttribute("role", "option");
      // Round 9098: the row carries the key it was built from, so a test can ask which control a row
      // reaches without clicking it. No visible change; tests/round9098 reads it.
      if (it.key) d.setAttribute("data-key", it.key);
      // Round 9087: only the hidden pin points to the reason, not the whole group.
      if (it.hiddenPin8992) d.setAttribute("aria-describedby", "vpPalHiddenPinWhy");
      var sp = document.createElement("span");
      sp.textContent = it.label;
      d.appendChild(sp);
      var off9118 = it.off9118 !== undefined ? it.off9118 : offState9118(it.key);
      var offTxt9118 = off9118 ? (off9118.why || T("Off right now")) : "";
      if (it.key) {
        // The row is an option, and an option must not hold a focusable control (axe
        // nested-interactive). The pin is a pointer affordance on the row; the keyboard
        // path is Shift+Enter on the filter box, which pins the highlighted result.
        var pb = document.createElement("span");
        pb.className = "vp-pal-pin";
        pb.setAttribute("aria-hidden", "true");
        var pnon = rowPinned8402(it);
        pb.textContent = pnon ? "\uD83D\uDCCC" : "\u2606";
        pb.title = T(pnon ? "Unpin this action" : "Pin this action");
        pb.addEventListener("click", function (e) { e.stopPropagation(); togglePin(it); });
        d.appendChild(pb);
        d.setAttribute("aria-label", it.label + (offTxt9118 ? " - " + offTxt9118 : "") + (pnon ? " - " + T("Pinned") : ""));
      }
      if (offTxt9118) {
        var sub9118 = document.createElement("span");
        sub9118.className = "vp-pal-rowsub9118";
        sub9118.textContent = offTxt9118;
        d.appendChild(sub9118);
      }
      d.addEventListener("click", function () { pick(i); });
      gwrap.appendChild(d);
    });
    // Round 9178 (w2): the rows keep their place; the note sits under them and names the command the
    // person typed, so a weak match cannot hide the thing Simple mode is holding back.
    var note8405 = hiddenHit8405(q, true);
    if (note8405) {
      var noteEl = document.createElement("div");
      noteEl.className = "vp-pal-empty vp-pal-note8405";
      noteEl.textContent = T('Simple mode hides "{name}". Turn Simple mode off to use it.').replace("{name}", note8405.label);
      list.appendChild(noteEl);
    }
    // Round 9112: the live region announces how many rows matched, not how many were built.
    announce8403(matched9112, !!q);
    if (note8405) {
      var liveEl = document.getElementById("vpPalLive");
      if (liveEl) liveEl.textContent += " " + T('Simple mode hides "{name}". Turn Simple mode off to use it.').replace("{name}", note8405.label);
    }
    paint();
  }

  // Round 9103: a row that goes somewhere hands focus to the control it names. The palette says "Takes you to
  // the control", and returning focus to the Search button in the header while the page scrolled to the panel left
  // a keyboard user's next Tab walking from the header, not from what they picked. Rows that do something (act:)
  // and the six demo targets still return focus to whatever opened the palette, which is where a person who just
  // ran a command wants to be.
  var DEMO_TARGETS9103 = ["#vpToast", "#vpSubWhy9416", "#vpSizeWhy9424", "#vpAskBg", "#vpBreak", "#tourReplayBtn"];
  function focusTarget9103(sel) {
    if (!sel || DEMO_TARGETS9103.indexOf(sel) >= 0) return;
    var el = null;
    try { el = document.querySelector(sel); } catch (e) { return; }
    // offsetParent is null for a details element inside a positioned section, so ask the same two questions
    // the jump above asks before it decides a target is on screen.
    if (!el) return;
    // Round 9806 (worker 5): when the pick is opening the section that holds the target, the target has no layout box
    // yet at this instant, and returning here also skipped the waiter at the end of this function - so nothing ever took
    // focus and the next Tab started from the previous pick's control, 4,519px off screen. Wait for the page instead.
    if (el.offsetParent === null && !(el.getClientRects && el.getClientRects().length)) {
      // nothing to do yet: the waiter below takes focus once the page has stopped moving
    } else {
    // Round 9117: a disabled control cannot take focus, so this handoff silently did nothing and focus fell back to the
    // body - measured on 108 rows in the file-open state, every one of them a control that is off at that moment. The row
    // still takes the person to the right place: when the control cannot hold focus, the nearest container with an id
    // takes it, so the control and the line that says why it is off are both on screen.
    var off9117 = (el.disabled === true) || el.getAttribute("aria-disabled") === "true";
    if (off9117) {
      var up9117 = el.parentElement;
      while (up9117 && up9117 !== document.body && !up9117.id) up9117 = up9117.parentElement;
      if (up9117 && up9117 !== document.body) {
        if (!up9117.hasAttribute("tabindex")) up9117.setAttribute("tabindex", "-1");
        el = up9117;
      }
    }
    if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(el.tagName) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
    }
  
      // Round 9804 (worker 5): a finder row must take you to the control it names, and it did not. Measured at
      // 390x900 from the top of the page: pressing "Volume full button" (feat:#lpVol100Btn) left the control 4,482px
      // above the viewport. The cause is the layout, not the scroll: the pick makes #lp grow by 12,267px and #study261
      // collapse by 4,984px, and the page is still moving at 2.5s - so the smooth scroll the jump starts is chasing a
      // target that is moving under it. Correcting the scroll while it runs loses to the animation; correcting once
      // after it stops still leaves the control off screen. This waits until the page has stopped moving - the scroll
      // and the document height both unchanged for 300ms - and only then scrolls to the control, once, centred, so the
      // answer does not depend on where its top edge happens to land.
      (function (sel9804) {
        var mine9804 = false;
        ["wheel", "touchstart", "keydown"].forEach(function (t9804) {
          window.addEventListener(t9804, function () { mine9804 = true; }, { once: true, passive: true });
        });
        function arrived9804(el) {
          var r = el.getBoundingClientRect();
          return (r.top >= -2 && r.top <= window.innerHeight - 40) || (r.height > window.innerHeight && r.top < 0 && r.bottom > 40);
        }
        var lastY = -1, lastH = -1, quiet = 0, ticks = 0;
        (function wait9804() {
          if (mine9804 || ticks++ > 40) return;
          var y = window.scrollY, h = document.documentElement.scrollHeight;
          if (Math.abs(y - lastY) < 1 && Math.abs(h - lastH) < 1) quiet += 1; else quiet = 0;
          lastY = y; lastH = h;
          if (quiet < 3) { setTimeout(wait9804, 100); return; }
          var el = null;
          try { el = document.querySelector(sel9804); } catch (e) { return; }
          // Round 9806 (worker 5): focus is handed over at pick time, when a section the pick is opening is still
          // collapsed - so the target has no layout box yet and the handover silently did nothing. Once the page has
          // stopped moving the target exists, so take focus then if it is still somewhere else.
          if (el && document.activeElement !== el && !el.contains(document.activeElement)) {
            if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(el.tagName) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
            try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
            // Round 9806 (worker 5): a section row's target is the anchor's hash target, and on this page that is an
            // empty container (#ctl-speed is a div with height 0), which takes no focus even with a tabindex. Measured:
            // calling focus() on it leaves activeElement on the body. So when the target cannot hold focus, the nearest
            // container that can takes it - the same handover the disabled controls got in round 9117.
            if (document.activeElement !== el) {
              var up9806 = el.parentElement;
              while (up9806 && up9806 !== document.body) {
                if (up9806.id && up9806.offsetHeight > 0) break;
                up9806 = up9806.parentElement;
              }
              if (up9806 && up9806 !== document.body) {
                if (!up9806.hasAttribute("tabindex")) up9806.setAttribute("tabindex", "-1");
                try { up9806.focus({ preventScroll: true }); } catch (e) { try { up9806.focus(); } catch (e2) {} }
              }
            }
          }
          if (!el || arrived9804(el)) return;
          try { el.scrollIntoView({ block: "center", behavior: "auto" }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
        })();
      })(sel);
}
  function targetOf9103(it) {
    if (!it || !it.key) return null;
    if (it.key.indexOf("feat:") === 0) return it.key.slice(5);
    if (it.key.indexOf("head:") === 0 || it.key.indexOf("cardtitle:") === 0) return "#" + it.key.slice(it.key.indexOf(":") + 1);
    // Round 9806 (worker 5): a section row had no target at all, so a pick scrolled to the section and left focus on
    // whatever the last pick focused - measured on "speed" (sec:#ctl-speed), which left focus 4,519px off screen.
    if (it.key.indexOf("sec:") === 0) {
      var v9806 = it.key.slice(4), hash9806 = v9806.indexOf("#");
      if (hash9806 >= 0) v9806 = v9806.slice(hash9806 + 1);
      if (!v9806) return null;
      return v9806.charAt(0) === "#" ? v9806 : "#" + v9806;
    }
    return null;
  }
  function pick(i) {
    var it = shown[i]; if (!it) return;
    if (!it.noRec) writeRec(it);
    // Round 9114: a row that reveals the rest of its category is not a pick - it changes what the list shows, so the
    // box stays open on the rows it just revealed.
    if (!it.keepOpen9114) close();
    // Round 9062 (w7): while a pick is being handled, the note it raises takes the line instead of
    // queueing behind whatever is showing (round 8406: the finder's explanation was raised and never
    // seen while the Low-end offer held the line). Set for the run only, and read by the toast through
    // window so there is one reader both closures see.
    window.__vpPickAnswer9062 = true;
    try { it.run(); } catch (e) {} finally { window.__vpPickAnswer9062 = false; }
    focusTarget9103(targetOf9103(it));
    if (it.en && it.key && it.key.indexOf("feat:") === 0 && window.__vpWnewUse3285) {
      try { window.__vpWnewUse3285(it.en, it.key.slice(5)); } catch (e) {}
    }
  }

  function relabel() {
    if (input) { input.setAttribute("placeholder", T("Type to filter. Enter opens, Esc closes.")); input.setAttribute("aria-label",T("Search everything: videos, sections and actions")); input.setAttribute("aria-keyshortcuts","Shift+Enter"); }
    // The keyboard instructions lived only in the placeholder, which assistive tech treats as
    // a hint it may skip. The same words are a real description now.
    var hintEl = ov && ov.querySelector("#vpPalHint");
    if (hintEl) hintEl.textContent = T("Type to filter. Enter opens, Esc closes.") + " " + T("Shift+Enter pins the highlighted result.");
    if(ov){ov.querySelector("#vpPalTitle").textContent=T("Search");ov.querySelector("#vpPalClose").textContent=T("Close");}
    if (ov) ov.setAttribute("aria-label", T("Search"));
    // Round 361 fix 2: relabel() runs on every language switch, but while the palette sat
    // open it only renamed the chrome - the result list kept the old language's labels
    // until the palette was closed and opened again. Rebuild and re-render in place.
    if (ov && ov.open) { items = buildItems(); render(); }
  }

  function open() {
    if (ov && !ov.open) { if (ov.parentNode) ov.parentNode.removeChild(ov); ov = null; input = null; list = null; }
    if (ov) { input.focus(); return; }
    // A closed saved-frame dialog remains in the DOM with aria-modal=true.
    // Only an active, visible modal owns focus and should block Search.
    /* Round 14084 (w9-notes): the language card is an inline div that carries aria-modal, sits below the fold, and made
       this return early - so on a first visit the Search chip did nothing at all (measured at 390x844: #palBtn clicked,
       focus stays on the button, #vpPal never appears; unmark the card and it opens at once). A modal claim on an element
       that is not a dialog is not a modal, so only an open dialog blocks Search now, which is what this line meant. */
    if(Array.prototype.some.call(document.querySelectorAll("dialog[aria-modal=true]"),function(e){return !e.hidden&&e.open&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=="hidden";})) return;
    prevFocus = document.activeElement; oldOverflow=document.body.style.overflow; document.body.style.overflow="hidden";
    ov = document.createElement("dialog");
    ov.id = "vpPal"; ov.setAttribute("aria-modal", "true");
    ov.innerHTML = '<div class="vp-pal-card"><div class="vp-pal-tools"><span id="vpPalTitle"></span><button class="chip" id="vpPalClose" type="button"></button></div><input id="vpPalIn" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="vpPalList" aria-describedby="vpPalHint"><span class="sr-only" id="vpPalHint"></span><div class="vp-pal-list" id="vpPalList" role="listbox"></div><span class="sr-only" id="vpPalLive" role="status" aria-live="polite" aria-atomic="true"></span></div>';
    document.body.appendChild(ov);
    ov.querySelector("#vpPalClose").onclick=close;
    ov.addEventListener("cancel", function () { if (ov) { var d = ov; ov = null; input = null; list = null; document.body.style.overflow = oldOverflow; setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 0); } });
    ov.addEventListener("keydown",function(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}else if(e.key==="Tab"){e.preventDefault();(document.activeElement===input?ov.querySelector("#vpPalClose"):input).focus();}});
    input = ov.querySelector("#vpPalIn");
    list = ov.querySelector("#vpPalList");
    items = buildItems();
    prunePins8404();
    act = 0;
    relabel();
    render();
    watchOff9121();
    ov.showModal();
    // Round 145 (Finder cascade): rise the first rows in on a quick stagger.
    if (window.__vpPalCascade) { try { window.__vpPalCascade(); } catch (e) {} }
    input.addEventListener("input", function () { act = 0; window.__vpPalScroll9115 = false; render(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); if (act < shown.length - 1) { act++; window.__vpPalScroll9115 = true; paint(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); if (act > 0) { act--; window.__vpPalScroll9115 = true; paint(); } }
      // Round 3284 fix: the result list is a listbox, and the app's other option
      // lists already jump with Home/End; without it a keyboard-only user had to
      // walk a long result list one row at a time. Home/End jump first/last.
      // Round 3288 fix: but the box is an editable filter, and taking Home/End
      // unconditionally stole the text caret's own keys mid-query (Home no longer
      // jumped to the start of what you typed). The list jump now wins only when
      // the caret is already at that edge - an empty box, or a second press.
      else if (e.key === "Home") { if (input.selectionStart === 0 && input.selectionEnd === 0) { e.preventDefault(); e.stopPropagation(); act = 0; window.__vpPalScroll9115 = true; paint(); } }
      else if (e.key === "End") { var endPos3288 = input.value.length; if (input.selectionStart === endPos3288 && input.selectionEnd === endPos3288) { e.preventDefault(); e.stopPropagation(); if (shown.length) { act = shown.length - 1; window.__vpPalScroll9115 = true; paint(); } } }
      // Round 8415: PageUp/PageDown did nothing here, so a keyboard-only user facing 1806 rows had one row
      // per press and the two ends - Home and End - and nothing in between. A page now moves by the rows
      // that fit on screen, measured from the list and a row rather than guessed, so it stays a page when
      // the list is short or tall. Both ends clamp instead of wrapping.
      else if (e.key === "PageDown" || e.key === "PageUp") {
        e.preventDefault(); e.stopPropagation();
        if (!shown.length) return;
        var pageRows8415 = 1;
        try {
          var firstRow8415 = list.querySelector(".vp-pal-item");
          var rowH8415 = firstRow8415 ? firstRow8415.getBoundingClientRect().height : 0;
          if (rowH8415 > 0) pageRows8415 = Math.max(1, Math.floor(list.clientHeight / rowH8415) - 1);
        } catch (err8415) {}
        act = e.key === "PageDown" ? Math.min(shown.length - 1, act + pageRows8415) : Math.max(0, act - pageRows8415);
        window.__vpPalScroll9115 = true;
        paint();
      }
      else if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (shown[act]) togglePin(shown[act]); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); pick(act); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    });
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    input.focus();
  }

  function close() {
    if (!ov) return;
    ov.close();
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null; input = null; list = null; document.body.style.overflow=oldOverflow;
    if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
    prevFocus = null;
  }

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      // Round 368 fix 3: a natively closed palette (cancel event, another script's
      // dialog.close()) left ov pointing at a closed ghost node, so this toggle and the
      // Search button silently "closed" nothing the first time and only opened on the
      // second press. Treat a non-open node as already closed.
      if (ov && !ov.open) { if (ov.parentNode) ov.parentNode.removeChild(ov); ov = null; input = null; list = null; }
      if (ov) close(); else open();
    }
  });

  var head = document.querySelector(".head-actions");
  var btn = null;
  if (head) {
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "chip"; btn.id = "palBtn";
    head.insertBefore(btn, head.firstChild);
    btn.addEventListener("click", open);
  }
  function relabelBtn() {
    if (btn) {
      btn.textContent = T("Search");
      btn.setAttribute("aria-label", T("Search everything: videos, sections and actions"));
    }
    relabel();
  }
  (window.__relang = window.__relang || []).push(relabelBtn);
  relabelBtn();

  var scUl = document.querySelector("#scBox ul");
  if (scUl) {
    var li = document.createElement("li");
    scUl.appendChild(li);
    // Round 6053 fix (w2): this row is built here, after the language pass has given every other
    // shortcut row its English words for the finder (round 5975), so it was the one row that could
    // not be found by them - in Hindi or Gujarati, "search everything" answered "No shortcut
    // matches that" while the row sat in the list. It carries its English words too now.
    var paintLi = function () { li.innerHTML = "<b>Ctrl+K</b>: " + T("search everything"); li.setAttribute("data-en5975", "<b>Ctrl+K</b>: search everything"); };
    (window.__relang = window.__relang || []).push(paintLi);
    paintLi();
  }
  window.__vpPalette = { open: open, close: close };
  window.addEventListener("load", function () { setTimeout(function () { if (window.__vpWnew283) window.__vpWnew283("Recently used in Search", "#palBtn"); }, 1650); });
  window.addEventListener("load", function () { setTimeout(function () { if (window.__vpWnew283) window.__vpWnew283("Pinned actions in Search", "#palBtn"); }, 1700); });
})();

window.__vpBundlesOk9022=window.__vpBundlesOk9022||{};window.__vpBundlesOk9022["app-4"]=true;
