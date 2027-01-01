
/* Round 314 new 1: own subtitle file for YouTube videos. YouTube's own CC only works when the
   uploader added captions; a film or lecture without them had no subtitles here at all (the
   upload chips were local-file only). The Own subtitle file chip in the Subtitles card reads an
   .srt or .vtt from this device - nothing is uploaded, the file is parsed in this tab - and shows
   the lines in a glass bar over the player, kept in step with the video clock through the main
   player tick. -0.5s / +0.5s nudge chips fix files that run early or late (the shift is kept per
   video for this tab), Own subtitles on/off pauses the bar without losing the file, and switching
   between videos in this tab keeps each one's file (up to five). The bar follows the mini player,
   Cinema mode and themes on its own, sits out of the way of taps (pointer-events: none), and goes
   solid black under High contrast. When a local file takes over, the bar hides - that player has
   its own subtitles. Hindi and Gujarati text, feature finder and What's new included. */
(function () {
  "use strict";
  var T = window.T || function (s) { return s; };
  var toast = window.toast || function () {};

  var up = document.getElementById("subUpBtn314"), back = document.getElementById("subBack314"),
    fwd = document.getElementById("subFwd314"), back5 = document.getElementById("subBack5"),
    fwd5 = document.getElementById("subFwd5"), reset314 = document.getElementById("subReset314"),
    offBtn = document.getElementById("subOff314"),
    fileIn = document.getElementById("subFile314"), msg = document.getElementById("subMsg314"),
    lineBtn316 = document.getElementById("subLineBtn316"), saveBtn316 = document.getElementById("subSaveBtn316");
  // Round 8203: a refused pick used to live only in a toast, so the row looked exactly as it did
  // before the attempt. The refusal stays in the row's status line now, until the next pick or a
  // file that loads, and it is kept as a key so a language switch re-renders it.
  var refuse314 = null;
  // Round 8205: whether an own subtitle file is loaded, for the size row's hint.
  var ownLoaded8205 = false;
  window.__vpOwnLoaded8205 = function () { return ownLoaded8205; };
  // Round 8210 fix (w2): the subtitle search reads this file's cues (round 8207), so the line
  // under the search box has to be able to see this chip. It only knew the video's <track>.
  window.__vpOwnShown314 = function () { return !!shown; };
  var wrap = document.querySelector(".frame-wrap");
  if (!up || !wrap) return;
  // Full screen promotes only #frameBox, so an overlay appended to .frame-wrap was
  // left behind: own subtitles vanished exactly when the video filled the screen.
  var fsHost314 = document.getElementById("frameBox") || wrap;
  var st = document.createElement("style");
  st.textContent = "#subOv314{position:absolute;left:0;right:0;bottom:7%;margin-inline:auto;width:fit-content;max-width:88%;padding:6px 14px;border-radius:12px;background:rgba(10,10,18,.62);color:#fff;font-size:clamp(0.875rem,2.6vw,1.25rem);line-height:1.35;text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.9);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:6;pointer-events:none;white-space:pre-line;overflow-wrap:anywhere}"
    + "#subOv314[hidden]{display:none!important}"
    + "#sub314Row [hidden]{display:none!important}"
    + "html.high-contrast #subOv314{background:#000;text-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;border:1px solid #fff}"
    + "html.low-fx #subOv314{backdrop-filter:none;-webkit-backdrop-filter:none}"
    // Round 9177 (w2): "Easier reading" gave the line its wider letter spacing only because the spacing is
    // inherited from the wrapper - the line height it sets on paragraphs never reached the caption, and a
    // caption is usually two lines. The line follows the setting on its own now, not through its parent.
    + "html.easy-read #subOv314{line-height:1.9;letter-spacing:.02em;word-spacing:.06em}";
  document.head.appendChild(st);
  var ov = document.createElement("div");
  ov.id = "subOv314"; ov.hidden = true; ov.setAttribute("aria-hidden", "true");
  fsHost314.appendChild(ov);
  // Round 9272: the bar grew taller than the picture on a short screen. At Large with Bigger text on, a
  // 300-character line made a 363px bar in a 379px picture, and with Easier reading on it made 568px - the
  // first lines were cut off above the top edge and the caption covered everything. The bar is fitted to the
  // picture now: it keeps the size the person chose, and only a line that cannot fit is drawn smaller, down to
  // half the chosen size, so what a person gets is smaller words they can read rather than big words cut off.
  // Round 9294 (w2): the fit is measured once per paint, and that is only correct because the line does not change
  // under it. Measured with a karaoke cue (inline <00:00:02> timestamps): cueText9226 drops the tags and the bar reads
  // the whole line from the cue's first frame at one height (69px against a 109px limit at 390x844). If word-by-word
  // highlighting is ever added, the fit has to move with the words - a size computed once for a line that then grows
  // will overflow, which is exactly what round 9293 fixed for the picture changing under it.
  function fitSub9226() {
    var fb = document.getElementById("frameBox");
    if (!fb || ov.hidden) return;
    var limit = fb.clientHeight * 0.6;
    if (!limit) return;
    // Start from the size the person chose - the chip's own rule puts it back - then measure the real line.
    if (window.__vpSubSizeOwn) window.__vpSubSizeOwn();
    var size = parseFloat(getComputedStyle(ov).fontSize) || 0;
    if (!size) return;
    var h = ov.scrollHeight;
    if (h <= limit) return;
    var next = Math.max(size * 0.5, size * limit / h);
    // Round 9301 (w2): the estimate assumes the height scales with the font, and it does not - the bar's padding and
    // border do not shrink with the words, so the linear answer lands on the floor while a larger size still fits.
    // Measured with two 300-character cues at 390x844: 239px at 14px against a 109px limit, so the estimate asks for
    // 6.4px, stops at the 7px floor, and the bar then stands 69px - 40px of the room it is allowed, unused, with the
    // words smaller than they needed to be. Four steps up from the estimate find the largest size that still fits.
    var lo = next, hi = size, best = next;
    if (next < size) {
      for (var step = 0; step < 4; step++) {
        var mid = (lo + hi) / 2;
        ov.style.fontSize = mid + "px";
        if (ov.scrollHeight <= limit) { best = mid; lo = mid; } else { hi = mid; }
      }
    }
    ov.style.fontSize = (Math.round(best * 10) / 10) + "px";
  }
  // Round 9273: the note sat on the caption bar - "Subtitles loaded: ..." covered two rows of the line it was
  // reporting on. The app already answers this shape three times with a CSS variable (--vp-kb for the keyboard,
  // --vp-pill-h for the sleep pill, --vp-dock-h for the docked mini player) and the note's bottom is a calc of
  // them, so the bar's height is published the same way: no two boxes measured at different moments, and no
  // race with the cue being painted. The variable is the room the bar takes from the bottom of the screen, and
  // it is 0 whenever the bar is hidden or sits somewhere the note cannot reach.
  function subCapVar9226() {
    var h = 0;
    var vh = window.innerHeight || 0;
    // Round 13902 (w9-notes): the strip below is the VISIBLE strip. window.innerHeight is the layout viewport and
    // does not shrink when the keyboard opens, so a control the keyboard covers still counted as standing in the
    // note's strip: on 390x844 with a 420px keyboard, Load video at y 487 lifted the note 365px to y -16 with its
    // top cut off the screen. The keyboard owner (kbFit7541, app-1) publishes its height here.
    var vis13902 = Math.max(0, vh - (window.__vpKbPx7541 || 0));
    /* Round 17476 (w14): the note's height was read twice in one call - once for the caption bar's strip and
       again for the Load video strip, the second read after --vp-cap-h had been written, which forced a fresh
       layout of a page holding ~9,800 nodes. It is measured once here, before either write, and both strips
       and the note's room use that one number. */
    var noteEl17476 = document.getElementById("vpToast");
    var noteShown17476 = !!(noteEl17476 && noteEl17476.classList.contains("show"));
    var noteH17476 = noteShown17476 ? noteEl17476.offsetHeight : 0;
    if (ov && !ov.hidden) {
      var r = ov.getBoundingClientRect();
      // Only a bar that stands in the note's own strip counts - a bar on the bottom edge of the screen takes the
      // note's place, a bar halfway down a long page does not. The strip is the note's own height plus its
      // distance from the bottom edge, so a note made taller by the browser's font setting is still covered.
      // Round 9348 (w2): this runs on every note that appears, and a profile of twenty notes put a third of the
      // note's cost here. Two forced layouts and a computed-style read were the reason: the note's height was read
      // twice (the second time after --vp-cap-h had been written, which forces a fresh layout) and --vp-kb was read
      // back out of the stylesheet. The height is read once now and --vp-kb comes from the listener that owns it.
      var t = noteEl17476;
      var noteShown9348 = noteShown17476;
      var noteH = noteH17476;
      var kb = window.__vpKbPx7541 || 0;
      var noteTop = vh - 18 - kb - noteH;
      if (r.height > 0 && r.top < vis13902 && r.bottom > noteTop) h = Math.round(vh - r.top + 8);
    }
    // Round 11617 (worker 5, toast ordering): the caption bar is not the only thing standing in the note's strip. On a
    // 320x568 phone the primary Load video button stood there too, and the boot note's Turn on chip covered the top 39 px
    // of it - a tap meant for Load video turned on Low-end mode. The note is measured here rather than reusing the caption
    // bar's numbers, because the bar is usually hidden and then those are never read; the larger lift wins, so one
    // variable still owns the note's bottom and the note-room ceiling still caps it.
    (function () {
      var noteH = noteH17476;
      if (!noteShown17476) return;
      var lb = document.getElementById("loadBtn");
      if (!lb || !noteH) return;
      var lbR = lb.getBoundingClientRect();
      var noteTop = vh - 18 - (window.__vpKbPx7541 || 0) - noteH;
      if (lbR.height > 0 && lbR.top < vis13902 && lbR.bottom > noteTop) h = Math.max(h, Math.round(vh - lbR.top + 8));
    })();
    // Round 12659 (w15): this and the note's room below were written on documentElement, and a custom property inherits,
    // so every write re-styled the whole tree - 72 ms at 14,118 nodes, and one click that opens the player paid for
    // thirteen such passes, 612 ms. The only rules that read either variable are #vpToast's own bottom rules, so they are
    // written on #vpToast itself, where the recalc is that one element, and skipped when the value has not changed. A note
    // built later gets them from the same call the compose path already makes, because an empty inline style never matches.
    var capHost12659 = document.getElementById("vpToast") || document.documentElement;
    var capH12659 = (h > 0 ? h : 0) + "px";
    if (capHost12659.style.getPropertyValue("--vp-cap-h") !== capH12659) capHost12659.style.setProperty("--vp-cap-h", capH12659);
    // Round 9275: the lift above the bar had no ceiling, so on a 320x160 phone the note went to the top edge of the
    // screen and off it - measured at top -97 - and an empty intersection with the bar read as a pass while nobody
    // could see the note at all. The room left for it is published here, note and margin taken out of the viewport,
    // and every bottom rule that adds the bar's height is capped by it: on a picture too short for both, the note
    // moves to the top edge of the picture instead of leaving the screen.
    var nH = noteShown9348 ? noteH : 48;
    var room12659 = Math.max(0, vh - nH - 8) + "px";
    if (capHost12659.style.getPropertyValue("--vp-note-room") !== room12659) capHost12659.style.setProperty("--vp-note-room", room12659);
  }
  // Round 11617 (worker 5, toast ordering): subCapVar9226 is called when a note is composed, and the boot offer is shown
  // after that - measured on a 320x568 phone, the note's box was on screen with --vp-cap-h still 0, so the lift computed
  // for a hidden note was the only one there was. Re-running the same function when the note's own show class changes
  // keeps one owner for the variable and gives it the note it actually has to clear.
  (function () {
    function hook99999() {
      var t = document.getElementById("vpToast");
      if (!t) { setTimeout(hook99999, 300); return; }
      var was99999 = t.classList.contains("show");
      new MutationObserver(function () {
        var now99999 = t.classList.contains("show");
        if (now99999 === was99999) return;
        was99999 = now99999;
        subCapVar9226();
      }).observe(t, { attributes: true, attributeFilter: ["class"] });
      subCapVar9226();
    }
    hook99999();
  })();
  window.__vpSubCapVar9226 = subCapVar9226;
  // Round 13902 (w9-notes): --vp-cap-h was written only when a note was composed or its show class flipped, so the
  // lift outlived the state that caused it - the same note kept a 365px lift after the keyboard closed and hung at
  // bottom 461 in an 844px viewport, with Load video 219px below its strip. kbFit7541 in app-1 writes
  // __vpKbPx7541 and --vp-kb from visualViewport resize/scroll and is registered before this bundle runs, so a
  // listener here runs after it on the same event and reads the height that is now in force. It re-runs only when
  // that height changed: a viewport scroll that moves nothing costs nothing.
  (function () {
    var vv13902 = window.visualViewport;
    if (!vv13902) return;
    var lastKb13902 = window.__vpKbPx7541 || 0;
    function refit13902() {
      var kb = window.__vpKbPx7541 || 0;
      if (kb === lastKb13902) return;
      lastKb13902 = kb;
      subCapVar9226();
    }
    vv13902.addEventListener("resize", refit13902);
    vv13902.addEventListener("scroll", refit13902);
  })();
  // Round 9292 (w2): picture-in-picture is a surface that cannot contain DOM, so the app's own caption bar can never
  // appear in it. Measured on 34a2f15 with a sidecar .vtt loaded and a cue on screen: lpVideo.textTracks.length was 0
  // and the words lived only in #subOv314. While PiP is up the loaded cues are mirrored into a native text track, so
  // the browser can draw them in the window, and the page's own bar steps aside so nobody reads two sets of words.
  // Both are undone on exit. The rendering inside the PiP window itself is the browser's, not ours.
  var pipTrack9292 = null;
  function pipCueText9292(c) { var t = c && (c.text !== undefined ? c.text : (c.t !== undefined ? c.t : c.line)); return String(t === undefined || t === null ? "" : t); }
  function pipOn9292() {
    try {
      var e = entry(); if (!e || !e.cues || !e.cues.length || !ov) return;
      var v = document.getElementById("lpVideo"); if (!v || !v.addTextTrack) return;
      pipTrack9292 = v.addTextTrack("subtitles", "Captions", "en");
      pipTrack9292.mode = "showing";
      e.cues.forEach(function (c) {
        var a = Number(c && (c.start !== undefined ? c.start : c.s)), b = Number(c && (c.end !== undefined ? c.end : c.e));
        if (!isFinite(a) || !isFinite(b) || b <= a) return;
        try { pipTrack9292.addCue(new VTTCue(a, b, pipCueText9292(c))); } catch (err) {}
      });
      ov.hidden = true; ov.setAttribute("data-pip9292", "1");
    } catch (err) { pipTrack9292 = null; }
  }
  function pipOff9292() {
    try {
      if (pipTrack9292) { try { pipTrack9292.mode = "disabled"; } catch (err) {} pipTrack9292 = null; }
      if (ov && ov.getAttribute("data-pip9292")) { ov.removeAttribute("data-pip9292"); lastLine = ""; subCapVar9226(); }
    } catch (err) {}
  }
  document.addEventListener("enterpictureinpicture", pipOn9292, true);
  document.addEventListener("leavepictureinpicture", pipOff9292, true);
  window.__vpPip9292 = { on: pipOn9292, off: pipOff9292, track: function () { return pipTrack9292; } };
  window.__vpSubFit9226 = fitSub9226;
  window.addEventListener("resize", function () { fitSub9226(); subCapVar9226(); });
  // Round 9293 (w2): the fit ran on a window resize and on each new cue, and a file that swaps resolution mid-play
  // changes the picture the bar is fitted to without either of those happening - the video element fires its own
  // resize when videoWidth and videoHeight change. The bar re-fits then too, rather than staying sized for a picture
  // that is no longer on screen until the next cue happens to arrive.
  var lpVid9293 = document.getElementById("lpVideo");
  if (lpVid9293) lpVid9293.addEventListener("resize", function () { fitSub9226(); subCapVar9226(); });
  // Round 8111 new (w2): two chips save the same cues at the same timing in two formats - this row
  // writes .srt, the Subtitle sync row writes .vtt - and nothing on the panel said so, so a person
  // choosing between them had to guess or save both. One line under this row states the fact, and
  // only while both chips are on screen.
  // Round 8146 (w2): this block was written twice - a second element with the same id, a second hidden
  // flag and a second translate line - so the page carried two nodes called subSaveSame316 and
  // getElementById answered with the dead one, which nothing ever showed. One node, one id.
  var sameHint316 = document.createElement("p");
  sameHint316.className = "hint"; sameHint316.id = "subSaveSame316"; sameHint316.hidden = true;
  sameHint316.textContent = T("Both save chips write the same cues with the same timing - the own subtitle row as .srt, the sync row as .vtt.");
  var rowHost316 = document.getElementById("sub314Row");
  if (rowHost316 && rowHost316.parentNode) rowHost316.parentNode.insertBefore(sameHint316, rowHost316.nextSibling);
  var store = {}, order = [], curVid = null, shown = true, lastLine = "";
  // Round 9753 (w2): the ids whose file this tab has already dropped, so returning to one of them can say so instead
  // of looking like a video that never had a file.
  var evicted314 = {};
  // Round 8108 new (w2): round 6006 remembers a subtitle's timing per video file, but only on the
  // <track> path - which a local file never has - so a local file's correction lived in this tab's
  // store and died with the page, while the What's new card promises the timing is remembered per
  // file. It is kept on this device under the file's name and size, the same pair round 6075 uses
  // as its fallback when a file's timestamp moves.
  var SUBOFF314 = "vp-suboff314.v1";
  // Round 8153 fix (w2): the saved timing was keyed by the file's name and size alone, while everything else
  // in this tab keys a file by name, size and last-modified. Two different videos that happen to share a name
  // and a size therefore shared one correction: open the second and the row said "(Remembered for this file.)"
  // about a file it had never seen, with the subtitle already shifted. The key carries the timestamp now, and a
  // timing saved under the old key is still read once, so a correction someone already made is not lost.
  function subOffId314() {
    try {
      var api = window.__vpLocalQueue443;
      var id = api && api.fileIdentity509 && api.fileIdentity509();
      if (id && typeof id === "object" && id.name) return id;
    } catch (e) {}
    return null;
  }
  function subOffKey314() {
    var id = subOffId314();
    return id ? id.name + "|" + (id.size || 0) + "|" + (id.lastModified || 0) : "";
  }
  function subOffKeyOld314() {
    var id = subOffId314();
    return id ? id.name + "|" + (id.size || 0) : "";
  }
  function subOffRead314() {
    try { var m = JSON.parse(localStorage.getItem(SUBOFF314) || "{}"); return m && typeof m === "object" ? m : {}; } catch (e) { return {}; }
  }
  function subOffSaved314() {
    var k = subOffKey314();
    if (!k) return 0;
    var m = subOffRead314(), v = m[k];
    if (typeof v !== "number" || !isFinite(v) || Math.abs(v) > 60) v = m[subOffKeyOld314()];
    return typeof v === "number" && isFinite(v) && Math.abs(v) <= 60 ? Math.round(v * 10) / 10 : 0;
  }
  function subOffKeep314(off) {
    var k = subOffKey314();
    if (!k) return;
    try {
      var m = subOffRead314();
      if (off) m[k] = Math.round(off * 10) / 10; else delete m[k];
      delete m[subOffKeyOld314()];
      localStorage.setItem(SUBOFF314, JSON.stringify(m));
    } catch (e) {
      // Round 8185 fix (w2): the local-file store had the same bare catch, so a refused write lost the
      // nudge with no warning on the path a local file actually uses. Same warning as the rest.
      if (typeof window.vpStorageWarn475 === "function") window.vpStorageWarn475();
    }
  }
  // Decode like every other subtitle reader in the app (rounds 203, 586): UTF-16 BOM first,
  // strict UTF-8, then windows-1252. A plain UTF-8 read turned older Windows files into mojibake here.
  // Round 9624 (w2): the browser knows every character reference; six of them in a table does not.
  function unesc314(t) { var x = document.createElement("textarea"); x.innerHTML = String(t).replace(/</g, "&lt;"); return x.value; }
  function decode314(buf) {
    var u = new Uint8Array(buf);
    try {
      if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder("utf-16le").decode(u.subarray(2));
      if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder("utf-16be").decode(u.subarray(2));
      return new TextDecoder("utf-8", { fatal: true }).decode(u);
    } catch (e) {}
    try { return new TextDecoder("windows-1252").decode(u); } catch (e2) { return ""; }
  }
  // LRC lyrics as cues: one entry per stamp, [offset:] in ms, enhanced word stamps
  // (<00:12.30>) dropped - the same reading as the captions and embedded-lyrics paths.
  function parseLrc314(text) {
    var rows = [], offSec = 0, om = /^\s*\[offset:\s*([+-]?\d+)\s*\]/im.exec(text);
    if (om) offSec = (parseInt(om[1], 10) || 0) / 1000;
    text.replace(/<\d+:\d+(?:[.:]\d+)?>/g, "").split(/\r?\n/).forEach(function (row) {
      var m = /^\s*((?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+)(.*)$/.exec(row);
      if (!m) return;
      var txt = m[2].trim();
      if (!txt) return;
      m[1].replace(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g, function (_, mm, ss) {
        var t = (+mm) * 60 + parseFloat(ss.replace(":", ".")) - offSec;
        if (t >= 0) rows.push({ s: t, t: txt });
        return "";
      });
    });
    rows.sort(function (a, b) { return a.s - b.s; });
    rows = rows.slice(0, 6000);
    return rows.map(function (r, i) {
      var e = i + 1 < rows.length ? Math.min(rows[i + 1].s, r.s + 8) : r.s + 5;
      if (e <= r.s) e = r.s + 0.5;
      return { s: r.s, e: e, t: r.t };
    });
  }
  function tsec(s) {
    var m = s.trim().match(/^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
    if (!m) return null;
    var h = Number(m[1] || 0), mi = Number(m[2]), se = Number(m[3]), ms = Number((m[4] + "00").slice(0, 3));
    if (mi > 59 || se > 59) return null;
    return h * 3600 + mi * 60 + se + ms / 1000;
  }
  function parse(text) {
    text = text.replace(/^\uFEFF/, "").replace(/\r/g, "");
    // Round 9674 (w2): a file whose cues are separated by one newline instead of a blank line - common in files
    // that were edited by hand - read as one cue whose text was "Cue one 00:00:05.000 --> 00:00:07.000 Cue two",
    // and the second cue never appeared at its own time. A timing line starts a cue, so every cue gets its own
    // paragraph before the split. An SRT number belongs to the cue under it, so it moves with the timing line.
    text = text.replace(/(^|\n)((?:[ \t]*\d+[ \t]*\n)?)(?=[ \t]*(?:\d{1,3}:)?\d{1,3}:\d{2}[.,]\d{1,3}[ \t]*-->)/g, "$1\n$2");
    // Round 9675 (w2): the same .lrc case as the reader above - the picker offers the format, so the parser reads it.
    if (!/-->/.test(text) && window.__vpLrcParse) {
      var lrc975 = window.__vpLrcParse(text);
      if (lrc975 && lrc975.times.length) {
        var cuesL975 = lrc975.times.map(function (t, i) { var e = i + 1 < lrc975.times.length ? lrc975.times[i + 1] : t + 5; return { s: t, e: e > t ? e : t + 1, t: lrc975.lines[i] }; });
        cuesL975.sort(function (x, y) { return x.s - y.s; });
        // Round 16974 (w2): the LRC reader hands back the lines it could time and says nothing about the rest, so a
        // lyric line with no stamp vanished and the row counted the survivors. Measured with a three-line .lrc holding
        // one untimed line: the row read "Subtitles loaded: mixed.lrc (2 lines)" and said nothing about the third. The
        // .srt/.vtt path has counted this since round 9678 in the same words; this path now counts it too.
        var lrcNoTime16974 = 0, lrcNoText16974 = 0;
        text.split(/\r?\n/).forEach(function (row) {
          var t = row.trim();
          if (!t || /^\[[a-z]+:/i.test(t)) return;            // a blank row, or a tag like [ar:] and [offset:]
          var m = /^\s*((?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+)(.*)$/.exec(row);
          if (!m) { lrcNoTime16974++; return; }
          if (!m[2].trim()) lrcNoText16974++;
        });
        parse.dropped9229 = { back: 0, zero: 0, blank: lrcNoText16974, noTime: lrcNoTime16974, badTime: 0, trunc: cuesL975.length > 6000 };
        return cuesL975.slice(0, 6000);
      }
    }
    var blocks = text.split(/\n[ \t]*\n/), cues = [], dropBack9229 = 0, dropZero9229 = 0, dropBlank9229 = 0, dropNoTime975 = 0, dropBadTime9683 = 0, seenCue975 = false;
    blocks.forEach(function (b) {
      var lines = b.split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l !== ""; });
      // Round 9678 (w2): a paragraph with words in it and no timing line is not part of any cue - a caption whose
      // text carried a blank line in the middle, or a stray line between cues. It was dropped here in silence while
      // the transcript reader said "Skipped 1 subtitle line", so the same file was described two ways. Counted now.
      // Only after a cue has been seen: a file's header or its [Script Info] block is not a lost caption, and
      // counting those made an .ass file report a line it never lost.
      // Round 9683 (w2): a timing line typed with a single arrow ("00:00:01,000 -> 00:00:03,000") left the block with
      // no timing line, so it was dropped in silence here - and because a typo like this usually sits in the first
      // block, the "only after a cue has been seen" guard meant it was never counted at all. The reader called the
      // same line skipped. A block that carries a broken arrow is a lost caption wherever it sits; a file header
      // (WEBVTT, [Script Info]) has no arrow and is still not counted.
      var brokenArrow9683 = lines.some(function (l) { return /^\s*(?:\d{1,3}:)?\d{1,3}:\d{2}[.,]\d{1,3}\s*->(?!-)/.test(l); });
      // Round 9689 (w2): a WebVTT file from a converter carries NOTE comments and a STYLE block, and every one of
      // them was counted here as a caption that had lost its timing - a two-cue file with two comments read
      // "2 lines had no timing and were left out." The transcript reader has skipped NOTE, STYLE and REGION since
      // round 9622 for the same reason: they are not captions. Same rule here.
      var meta9689 = /^(NOTE|STYLE|REGION)(\s|$)/.test(lines[0] || "");
      if (lines.length && !meta9689 && !lines.some(function (l) { return /-->/.test(l); })) {
        if (brokenArrow9683) dropBadTime9683++;
        else if (seenCue975) dropNoTime975++;
      }
      for (var i = 0; i < lines.length; i++) {
        var lm = lines[i].match(/^(.+?)\s*-->\s*(.+?)(?:\s+.*)?$/);
        if (!lm) continue;
        var a = tsec(lm[1]), z = tsec(lm[2]);
        // Round 12963 (w11): a block whose arrow line carries a time this parser cannot read was dropped here with no
        // count at all - the block has a "-->", so the no-timing branch above stepped over it, and this line returned
        // without recording anything. Measured on the base: a five-line .srt with two such lines read "Subtitles
        // loaded: bad.srt (3 lines)" and the two lines were simply gone - not absorbed into a neighbour (the block is
        // dropped whole, text and all) and not named. The <track> row has named the same file since round 12950, and
        // the sentence, its plural form and both translations already exist here for the single-arrow case.
        if (a == null || z == null) { dropBadTime9683++; return; }
        // Round 9229 (w2): a line that ends before it starts, or one with no words left once its tags are read,
        // was dropped here without a word - the row then counted the lines that survived and said nothing about
        // the ones that did not, so a file of three lines read as a file of two. The parser owns what it drops
        // and hands the counts on; the row names them in the same words the <track> row already uses.
        seenCue975 = true;
        if (z === a) { dropZero9229++; return; }
        if (z < a) { dropBack9229++; return; }
        var tx = lines.slice(i + 1).join("\n").replace(/<(?:\/?(?:b|i|u|s|em|strong|ruby|rt|rp|c|v|lang|font)(?:[.\s][^<>]*)?|\d{1,3}:\d{2}(?::\d{2})?[.,]\d{1,3})>/gi, "").replace(/\{\\[^}]{0,200}\}/g, "");
        // Round 9624 (w2): this loader stripped markup and decoded nothing, so a caption reading "Wait&hellip;" showed
        // the entity name on the video. Same decode as the transcript reader: every character reference, nothing else.
        var tx = unesc314(tx).trim();
        if (tx) cues.push({ s: a, e: z, t: tx }); else dropBlank9229++;
        return;
      }
    });
    cues.sort(function (x, y) { return x.s - y.s; });
    parse.dropped9229 = { back: dropBack9229, zero: dropZero9229, blank: dropBlank9229, noTime: dropNoTime975, badTime: dropBadTime9683, trunc: cues.length > 6000 };
    return cues.slice(0, 6000);
  }
  // Round 9229 (w2): the counts ride on the entry, not as a finished English sentence, so a language switch
  // rebuilds this line the same way the <track> row rebuilds its own.
  // Round 9230 (w2): "a line starts after the video ends" and "a line ends before it starts" are two rules, and
  // both subtitle rows need the same answers - the <track> row from the browser's cues, this row from its own.
  // The rules live here, once, and each row only decides what to say with the counts.
  window.__vpShapes9230 = function (cues, dur) {
    var d = Number(dur) || 0, out = { past: 0, back: 0, zero: 0, blank: 0 };
    if (!cues) return out;
    for (var i = 0; i < cues.length; i++) {
      var c = cues[i] || {};
      var s = Number(c.startTime != null ? c.startTime : c.s);
      var e = Number(c.endTime != null ? c.endTime : c.e);
      if (d > 0 && isFinite(s) && s >= d) out.past++;
      // Round 9682 (w2): a cue that ends when it starts was counted as one that ends before it starts, so both
      // rows told a person their file had a backwards line when it had a line with no length. Split here, once.
      if (isFinite(s) && isFinite(e) && e < s) out.back++;
      if (isFinite(s) && isFinite(e) && e === s) out.zero++;
      // Round 9234 (w2): a cue whose words are all tags leaves nothing to draw. The own row's parser has counted
      // these since round 9229; the browser keeps such a cue, so the <track> row drew nothing and said nothing.
      // Round 9129: the strip here was unbounded, so a cue made of 300000 "<" took the tab for three seconds on every
      // load of a file like that (measured: 10k 230 ms, 50k 209 ms, 150k 958 ms, 300k 3057 ms - quadratic past 50k).
      // The tag and override shapes a caption actually carries are short, so the scan is bounded the way the parser's
      // own strip is, and a flood of brackets no longer walks the cue once per character.
      var words = String(c.text != null ? c.text : (c.t != null ? c.t : "")).replace(/<[^>]{0,200}>/g, "").replace(/\{[^}]{0,200}\}/g, "").trim();
      if (!words) out.blank++;
    }
    return out;
  };
  // Round 9259 (w2): this row described the file as it was when it loaded - "Subtitles loaded: x.vtt (1 line)" - while
  // the line under it said the file had been shifted. Two surfaces describing one file, one of them stale. The row
  // carries the current shift now, read from the same entry the chips and the sync row read, so the number has one
  // owner and both surfaces render it.
  function shiftNote9259(en) {
    var off = en && typeof en.off === "number" ? en.off : 0;
    if (!off) return "";
    var s = (off > 0 ? "+" : "\u2212") + Math.abs(off).toFixed(1) + " s";
    return " \u00b7 " + T("Shifted by {s}").replace("{s}", s);
  }
  function dropNote9229(en) {
    var d = (en && en.drop) || {}, out = "";
    // The cut comes first: it explains why the count above is not the number of lines in the file.
    if (d.trunc) out += " " + T("Only the first 6000 subtitle lines were loaded.");
    if (d.past) out += " " + window.__vpCountLine("1 line starts after the video ends.", "{n} lines start after the video ends.", d.past, { n: d.past });
    if (d.back) out += " " + window.__vpCountLine("1 line ends before it starts.", "{n} lines end before they start.", d.back, { n: d.back });
    if (d.zero) out += " " + window.__vpCountLine("1 line has no length.", "{n} lines have no length.", d.zero, { n: d.zero });
    if (d.blank) out += " " + window.__vpCountLine("1 line has no text.", "{n} lines have no text.", d.blank, { n: d.blank });
    // Round 9678 (w2): the line the parser drops for having no timing line at all, in the words that say what
    // happened rather than the reader's wider "timing or text could not be used".
    if (d.noTime) out += " " + window.__vpCountLine("1 line had no timing and was left out.", "{n} lines had no timing and were left out.", d.noTime, { n: d.noTime });
    if (d.badTime) out += " " + window.__vpCountLine("1 line had a timing that could not be read.", "{n} lines had a timing that could not be read.", d.badTime, { n: d.badTime });

    return out;
  }
  // Round 9231 (w2): the other direction of the same rule - a <track> file picked while this row holds one.
  window.__vpDropOwn9231 = function (why, quiet) {
    if (!curVid || !store[curVid]) return false;
    var prev = store[curVid];
    delete store[curVid];
    var at = order.indexOf(curVid);
    if (at >= 0) order.splice(at, 1);
    refuse314 = why;
    msg.dataset.for = "";
    shown = false;
    ov.hidden = true;
    lastLine = "";
    paint();
    // Round 9232 (w2): same offer as the track row - the file came from a dialog, so the note hands it back.
    if (!quiet && window.toastUndo) window.toastUndo(T(why), function () { window.__vpRestoreOwn9232(prev); }, T("Your own subtitles restored"));
    return true;
  };
  window.__vpRestoreOwn9232 = function (prev) {
    if (!curVid || !prev) return false;
    store[curVid] = prev;
    if (order.indexOf(curVid) < 0) order.push(curVid);
    refuse314 = null;
    msg.dataset.for = "";
    shown = true;
    paint();
    repaint314();
    if (window.__vpDropTrack9231) window.__vpDropTrack9231("Subtitles replaced by your own file.", true);
    return true;
  };
  function entry() { return curVid && store[curVid] ? store[curVid] : null; }
  function loadedLine9152(name, n) {
    return T(n === 1 ? "Subtitles loaded: {name} ({n} line)" : "Subtitles loaded: {name} ({n} lines)")
      .replace("{name}", name).replace("{n}", String(n));
  }
  // Round 9256 (w2): the <track> row says the same sentence now, so it asks the same builder rather than keeping a
  // second copy of it that could drift.
  window.__vpLoadedLine9152 = loadedLine9152;
  // Round 12955 (w11): a refused file left the file already loaded for this video in place and said only that this
  // one was unusable, so a person could not tell whether the subtitles they had were still there. Measured on the base:
  // with good.srt loaded, picking a .txt renamed .srt said "No subtitle lines found in that file." - and the +0.5 s
  // chip straight after still worked on good.srt and read "Subtitles loaded: good.srt (3 lines) · Shifted by +0.5
  // s". The file had never been touched and nothing said so. The <track> row beside it has said "Your previous
  // subtitles are unchanged." since round 499, so the same refusal told a person two different things depending on
  // which row refused it. One sentence, composed in one place, so every refusal this row makes says it.
  function refuseLine314(text) {
    var kept = !!(curVid && store[curVid]);
    return T(text) + (kept ? " " + T("Your previous subtitles are unchanged.") : "");
  }
  function paint() {
    up.textContent = T("📄 Own subtitle file");
    var en = entry();
    back.hidden = fwd.hidden = offBtn.hidden = !en;
    // Round 5939 new (w2): the sync row beside the panel can jump five seconds; this row could only
    // step half a second, so the same pair of chips sits here too, with the same one-minute ceiling.
    back5.hidden = fwd5.hidden = !en;
    // Round 5941 new (w2): the sync row has a Reset chip and this row did not, so putting a shifted
    // subtitle back where it started meant pressing the chips the same number of times again.
    // Round 9627 (w2): the third offset surface in the app, and the same rule as 9614 and 9626 - a Reset chip at an
    // offset of zero is a chip that changes nothing. This row steps the timing by half a second at a time up to a
    // minute, so the chip is also the only way back to zero in one tap; it now shows exactly when there is a shift to
    // undo, which also takes a chip out of a row that is crowded in Hindi and Gujarati at 320 px.
    reset314.hidden = !en || !en.off; reset314.textContent = T("Reset");
    // Round 3411: the chip resets the subtitle timing, but its name was the bare word "Reset" in a row
    // of eleven chips. The visible text stays short; the accessible name says what it resets, in every
    // language the app ships.
    reset314.setAttribute("aria-label", T("Reset subtitle timing"));
    // Round 5942 fix (w2): at the one-minute ceiling the sync row marks its chips aria-disabled so a
    // screen reader knows they cannot go further; these chips kept reading as ready to move.
    var lim314 = en ? en.off : 0;
    [back, back5].forEach(function (b) { b.setAttribute("aria-disabled", en && lim314 <= -60 ? "true" : "false"); });
    [fwd, fwd5].forEach(function (b) { b.setAttribute("aria-disabled", en && lim314 >= 60 ? "true" : "false"); });
    back5.setAttribute("aria-label", T("Subtitles 5 seconds earlier"));
    fwd5.setAttribute("aria-label", T("Subtitles 5 seconds later"));
    // Round 3409: the half-second chips next to them were the only two in the row with no name of their
    // own, so they read as bare "−0.5s" and "+0.5s" - numbers with nothing saying what they move.
    back.setAttribute("aria-label", T("Subtitles 0.5 seconds earlier"));
    fwd.setAttribute("aria-label", T("Subtitles 0.5 seconds later"));
    ownLoaded8205 = !!en;
    if (window.__vpSubSizeHint8205) window.__vpSubSizeHint8205();
    if (window.__vpSubSearchRefresh8207) window.__vpSubSearchRefresh8207();
    if (lineBtn316) lineBtn316.hidden = !en;
    if (saveBtn316) saveBtn316.hidden = !en;
    if (sameHint316) sameHint316.hidden = !en;
    offBtn.textContent = T(shown ? "Own subtitles: on" : "Own subtitles: off");
    offBtn.setAttribute("aria-pressed", shown ? "true" : "false");
    if (window.__vpSubSync314Mirror) window.__vpSubSync314Mirror(en ? en.off : null);
    if (!en) { msg.dataset.for = ""; msg.textContent = refuse314 ? refuseLine314(refuse314) : T(curVid && evicted314[curVid] ? "The subtitle file for this video was dropped - this tab keeps files for five videos." : "Subtitles file stays in this tab only - nothing is uploaded."); ov.hidden = true; lastLine = ""; subCapVar9226(); }
    else if (!msg.textContent || msg.dataset.for !== curVid) { msg.dataset.for = curVid; msg.textContent = loadedLine9152(en.name, en.cues.length) + shiftNote9259(en) + dropNote9229(en); }
  }
  // Round 8101 new (w2): the sync row and the F6/F7/F8 keys cannot see this store - they read the
  // video's <track>, which a local file does not have - so they drive this file's timing through
  // here and read the number back. Same one-minute ceiling and same 0.1 s step as the chips above.
  // Round 8120 new (w2): at loadstart the sync row resets its readout, and at that moment curVid is
  // still the file that just left - so this answers for the file now in the player, by its identity.
  window.__vpSubOffNow314 = function () {
    try {
      var api = window.__vpLocalQueue443;
      var id = api && api.fileIdentity509 && api.fileIdentity509();
      if (!id || typeof id !== "object") return null;
      var k = "local:" + (id.name || "") + "|" + (id.size || 0) + "|" + (id.lastModified || 0);
      var en = store[k];
      return en ? en.off : null;
    } catch (e) { return null; }
  };
  window.__vpSubOff314 = function (mode, d) {
    var en = entry();
    if (!en) return null;
    var before = en.off;
    if (mode === "rel") en.off = Math.max(-60, Math.min(60, Math.round((en.off + d) * 10) / 10));
    else if (mode === "abs") en.off = Math.max(-60, Math.min(60, Math.round(d * 10) / 10));
    if (en.off !== before) { msg.dataset.for = ""; paint(); subOffKeep314(en.off); repaint314(); }
    return { off: en.off, moved: en.off !== before };
  };
  // Round 8104 new (w2): the Save synced subtitles chip in the other row reads the <track> a local
  // file never has, so it could not save anything for a local file while this row's own save chip
  // could. This hands it the same cues at the same shift as WebVTT, which is the format that chip
  // promises in its file name.
  // Round 8152 (w2): the own row, the .srt save and the .vtt save all need the same number - how many cues
  // a shift has taken out of the video - and the sync row's save, which writes this file's cues when a local
  // file is loaded, said only "Subtitles saved (-5.0 s)." while the file it wrote had lost a cue. One count,
  // asked for by name, so no surface can describe this shift without it.
  window.__vpSubGone314 = function () {
    var en = entry();
    if (!en) return 0;
    var n = 0;
    en.cues.forEach(function (c) { if (!(c.e + en.off > 0)) n++; });
    return n;
  };
  window.__vpSubVtt314 = function () {
    var en = entry();
    if (!en) return null;
    var pad = function (n, w) { var s2 = String(Math.floor(n)); while (s2.length < w) s2 = "0" + s2; return s2; };
    var stamp = function (t) {
      if (!(t > 0)) t = 0;
      var h = Math.floor(t / 3600), m = Math.floor((t - h * 3600) / 60), s3 = Math.floor(t - h * 3600 - m * 60), ms = Math.round((t - Math.floor(t)) * 1000);
      if (ms === 1000) { ms = 0; s3++; }
      return pad(h, 2) + ":" + pad(m, 2) + ":" + pad(s3, 2) + "." + pad(ms, 3);
    };
    return "WEBVTT\n\n" + cues8150(en).map(function (c) { return stamp(c.s) + " --> " + stamp(c.e) + "\n" + c.t; }).join("\n\n") + "\n";
  };
  // Round 9226 (w2): a cue keeps the entities its file was written with, and this overlay wrote that text
  // straight in - so a caption reading "Tom &amp; Jerry" appeared on screen as "Tom &amp; Jerry" while the same
  // file drawn from a <track> read correctly, because the browser decodes there and this line did not. The five
  // named entities and the numeric ones are decoded for the line only; the cue text itself is left as the file
  // wrote it, so the export and the track path still see what they expect.
  function cueText9226(t) {
    return String(t).replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-fA-F]+);/g, function (m, k) {
      if (k === "amp") return "&";
      if (k === "lt") return "<";
      if (k === "gt") return ">";
      if (k === "quot") return '"';
      if (k === "apos") return "'";
      if (k === "nbsp") return "\u00a0";
      var n = k.charAt(0) === "#" ? (k.charAt(1).toLowerCase() === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)) : NaN;
      return isFinite(n) && n > 0 && n < 1114112 ? String.fromCodePoint(n) : m;
    });
  }
  var lastT314 = 0, lastDur314 = 0;
  // Round 8115 fix (w2): tick() runs only on timeupdate, seeked and loadedmetadata, so a correction
  // applied while the file was parked left the old line on screen until the next seek or play. The
  // offset change repaints now, using the last clock this tick saw.
  function repaint314() { if (curVid) tick(lastT314, lastDur314, curVid); }
  function tick(t, dur, id) {
    lastT314 = t; lastDur314 = dur;
    if (id !== curVid) { curVid = id; paint(); }
    var en = entry();
    if (!en || !shown) { if (!ov.hidden) { ov.hidden = true; lastLine = ""; subCapVar9226(); } return; }
    // Round 8115 fix (w2): positive meant later everywhere else in this module - the WebVTT export
    // (c.s + en.off), the .srt save, both download names ("plus-5.0s"), the sync row's chip labels and
    // readout, and the native <track> path's apply() - but `t + en.off` here pulled the overlay's cues
    // EARLIER, so at +5.0 s the overlay ran 5 s early while the track ran 5 s late for the same file.
    // Round 9240 (w2): two cues can cover the same moment - a speaker change, a song line over a line of dialogue.
    // The browser stacks both on the <track> path, but this bar kept only the last cue it found and dropped the
    // other without a word, so a line the file asked for never appeared. Every cue that covers this moment is
    // drawn, in the file's own order, and the bar grows to hold them (it has no height of its own).
    var tt = t - en.off, parts = [];
    for (var i = 0; i < en.cues.length; i++) { var c = en.cues[i]; if (c.s > tt) break; if (tt < c.e && c.t) parts.push(c.t); }
    var line = parts.join("\n");
    if (line !== lastLine) { lastLine = line; ov.textContent = cueText9226(line); ov.hidden = line === ""; fitSub9226(); stackFit9300(parts); subCapVar9226(); }
  }
  // Round 9300 (w2): round 9240 draws every cue that covers this moment and lets the bar grow, and the fit shrinks
  // the text to half the chosen size and then stops. Four long cues at one instant reached that floor and stood
  // 125px tall against the 109px limit the fit is supposed to keep - everything shown, at 7px, over the picture, and
  // nothing telling the person there was more than they could read. A stack that cannot fit at the floor now shows
  // the cues that do fit, in the file's order, and says how many are left out - a chosen behaviour instead of a
  // silent overflow, and no cue is lost without a word.
  function stackFit9300(parts) {
    var fb = document.getElementById("frameBox"); if (!fb || ov.hidden) return;
    var limit = fb.clientHeight * 0.6; if (!limit) return;
    if (ov.scrollHeight <= limit) return;
    for (var drop = 1; drop <= parts.length; drop++) {
      var keep = parts.slice(0, parts.length - drop);
      var more = T(drop === 1 ? "1 more caption at this moment" : "{n} more captions at this moment").replace("{n}", String(drop));
      ov.textContent = cueText9226(keep.concat([more]).join("\n"));
      if (ov.scrollHeight <= limit) break;
    }
  }
  window.__vpStackFit9300 = stackFit9300;
  window.__vpSubTick314 = tick;
  // Round 6136 (w2): the overlay was driven only by the YouTube player's own time loop, so with a
  // local file open the subtitle picker accepted a file and then did nothing at all - no line, no
  // chip, no message - because the module's curVid was never set and its tick never ran. The local
  // video drives it now, keyed by the file's own identity so each file keeps its own cues.
  (function () {
    var lpv = document.getElementById("lpVideo");
    if (!lpv) return;
    // Round 8102 fix (w2): fileIdentity509() returns an object, so "local:" + id was
    // "local:[object Object]" for every local file - one key for all of them. A subtitle file loaded
    // for one video stayed loaded for the next, painting its cues over the wrong video and showing
    // its timing chips for a file nobody had chosen. The key is built from the identity's own fields.
    var localId = function () {
      try {
        var api = window.__vpLocalQueue443;
        if (api && api.fileIdentity509) {
          var id = api.fileIdentity509();
          if (id && typeof id === "object") return "local:" + (id.name || "") + "|" + (id.size || 0) + "|" + (id.lastModified || 0);
          if (id) return "local:" + id;
        }
      } catch (e) {}
      return "local:" + (lpv.currentSrc || lpv.src || "");
    };
    var drive = function () {
      if (lpv.hidden || !lpv.src) return;
      tick(lpv.currentTime || 0, lpv.duration || 0, localId());
    };
    lpv.addEventListener("timeupdate", drive);
    lpv.addEventListener("seeked", drive);
    lpv.addEventListener("loadedmetadata", drive);
  })();
  // The YouTube tick rests while a local file plays; make sure the bar never lingers over it.
  // Round 8103 fix (w2): this watchdog was written before round 6136, when only the YouTube tick
  // drove this bar, so it hid the bar whenever the local player was visible - that kept the YouTube
  // line off a local file. The local file drives this overlay itself now, so the watchdog was hiding
  // the file's own line every 800 ms and only the next timeupdate brought it back: a paused video
  // sitting on a cue showed nothing at all. It hides only a bar that is not the local file's.
  setInterval(function () {
    var v = document.getElementById("lpVideo");
    if (!v || v.hidden || !v.src) return;
    if (curVid && curVid.indexOf("local:") === 0) return;
    if (!ov.hidden) { ov.hidden = true; lastLine = ""; subCapVar9226(); }
  }, 800);
  // Round 9229 (w2): the line is rebuilt on a language switch, but only while it is still the line this video's
  // loaded file put there - a later note ("Subtitles removed.") must not be overwritten by it.
  (window.__relang = window.__relang || []).push(function () {
    if (!curVid || !store[curVid] || msg.dataset.for !== curVid) return;
    msg.textContent = loadedLine9152(store[curVid].name, store[curVid].cues.length) + dropNote9229(store[curVid]);
  });
  up.addEventListener("click", function () {
    if (!curVid) { toastFail9064(T("Load a video first, then add its subtitle file.")); return; }
    fileIn.click();
  });
  fileIn.addEventListener("change", function () {
    var f = fileIn.files && fileIn.files[0]; fileIn.value = "";
    if (!f || !curVid) return;
    // Read the off choice before the load path repaints the row, so a file picked while the line is off keeps it off.
    var keepShown9694 = shown;
    refuse314 = null;
    // Round 9255 (w2): this row refuses a file over 600 KB, and the row above it takes the same file up to 2 MB - so the
    // refusal named a limit and left the person holding a file they had already chosen, with the way forward one control
    // up the page. The line names it now; the toast keeps the short reason.
    if (f.size > 600 * 1024) {
      refuse314 = "That file is too large for subtitles (600 KB max).";
      msg.dataset.for = "";
      msg.textContent = refuseLine314(refuse314) + " " + T("The \u201cLoad .srt / .vtt / .ass / .ssa / .lrc file\u201d row takes it up to 2 MB.");
      toast(refuseLine314(refuse314));
      return;
    }
    var rd = new FileReader();
    rd.onload = function () {
      var text314 = decode314(rd.result);
      // Round 9364 (w2): a file this app saved says in a NOTE line how much shift its cue times already
      // carry. It is read and taken out before parsing, and the row starts at zero instead of the
      // remembered correction - the file already has it.
      var note9364 = window.__vpShiftNote9364 ? window.__vpShiftNote9364(text314) : null;
      if (note9364 !== null && window.__vpShiftNoteStrip9364) text314 = window.__vpShiftNoteStrip9364(text314);
      var cues = parse(text314);
      // An .lrc lyrics file has no "-->" lines; read its stamps like the other LRC readers do.
      if (!cues.length && /^\s*\[\d+:\d+(?:[.:]\d+)?\]/m.test(text314)) cues = parseLrc314(text314);
      // Round 8204: an .ass or .ssa file loaded through the <track> row and was refused here, because
      // this row read srt, vtt and lrc only. It goes through the same converter the other row uses.
      if (!cues.length && /^\s*\[Events\]/im.test(text314) && window.__vpAssVtt) cues = parse(window.__vpAssVtt(text314));
      if (!cues.length) { refuse314 = "No subtitle lines found in that file."; msg.dataset.for = ""; msg.textContent = refuseLine314(refuse314); toast(refuseLine314(refuse314)); return; }
      if (order.indexOf(curVid) < 0) { order.push(curVid); if (order.length > 5) { var drop = order.shift(); if (drop !== curVid) { delete store[drop]; evicted314[drop] = true; } } }
      refuse314 = null;
      // Round 9230 (w2): the lines this row keeps can still start after the video ends, and it said nothing about
      // them - the <track> row has named them since round 9225. The duration is the one the player is showing now.
      var dur9230 = 0;
      try { var lv9230 = document.getElementById("lpVideo"); if (lv9230 && !lv9230.hidden && lv9230.src) dur9230 = lv9230.duration || 0; } catch (e) {}
      // Round 9748 (w2): the length above is read from the local file player only, so on this row - the YouTube one -
      // it was always 0 and a cue that starts after the video ends was kept without a word, although the comment
      // below says the length is the one the player is showing. For a link that player is the main one, and its
      // length is the seek bar's own max (the main script writes it there on every clock update). It is asked
      // second, only when no local file is in front. A max of 1 is the reset value, so it counts as unknown rather
      // than as a one-second video.
      var sk9748 = document.getElementById("seek");
      if (!dur9230 && sk9748) { var mx9748 = Number(sk9748.max) || 0; if (mx9748 > 1) dur9230 = mx9748; }
      var drop9230 = parse.dropped9229 || null, past9230 = window.__vpShapes9230 ? window.__vpShapes9230(cues, dur9230).past : 0;
      if (past9230) drop9230 = { past: past9230, back: (drop9230 && drop9230.back) || 0, zero: (drop9230 && drop9230.zero) || 0, blank: (drop9230 && drop9230.blank) || 0, noTime: (drop9230 && drop9230.noTime) || 0, badTime: (drop9230 && drop9230.badTime) || 0, trunc: !!(drop9230 && drop9230.trunc) };
      store[curVid] = { cues: cues, off: note9364 !== null ? 0 : subOffSaved314(), name: f.name.length > 40 ? f.name.slice(0, 37) + "…" : f.name, drop: drop9230 };
      delete evicted314[curVid];
      if (window.__vpDropTrack9231) window.__vpDropTrack9231("Subtitles replaced by your own file.");
      // Round 9694 (w2): the same rule as round 9692 for the row above - a file picked while the person's own
      // subtitles are off kept turning them back on. The off choice is theirs; the row says below that the file
      // arrived with the line still off, and names the chip that turns it back on.
      shown = keepShown9694; msg.dataset.for = ""; paint();
      // Round 8109 fix (w2): a correction that comes back with the file arrived silently - the row
      // read "+1.0 s" with nothing saying why, while the <track> path's own wording is "Subtitles
      // shifted by +1.0 s. (Remembered for this file.)". It says so here too.
      var rem8109 = store[curVid].off ? " " + T("(Remembered for this video.)") : "";
      var drop9229 = shiftNote9259(store[curVid]) + dropNote9229(store[curVid])
        + (shown ? "" : " " + T("Your own subtitles are off. The Own subtitles chip turns them back on."));
      if (rem8109 || drop9229) { msg.dataset.for = curVid; msg.textContent = loadedLine9152(store[curVid].name, cues.length) + drop9229 + rem8109; }
      toast(loadedLine9152(store[curVid].name, cues.length) + drop9229 + rem8109);
      if (note9364 !== null) {
        var noteLine9364 = " " + T("This file already carries the timing saved in it, so the shift is at zero.") + " (" + (note9364 > 0 ? "+" : "") + note9364.toFixed(1) + " s)";
        msg.dataset.for = curVid; msg.textContent = loadedLine9152(store[curVid].name, cues.length) + noteLine9364;
        toast(loadedLine9152(store[curVid].name, cues.length) + noteLine9364);
      }
      // Round 9366 (w2): a .srt file cannot say what shift is baked into it, so this device remembers the hash of
      // what it wrote. A file that matches comes in at the timing it was saved with, and the row says the same
      // sentence the .vtt note earns - the person does not need to know which of the two told the app.
      else if (window.__vpSrtFromApp9366) {
        var wantName9366 = store[curVid] && store[curVid].name;
        window.__vpSrtFromApp9366(text314).then(function (off9366) {
          if (off9366 === null || !store[curVid] || store[curVid].name !== wantName9366) return;
          store[curVid].off = 0; paint();
          var line9366 = " " + T("This file already carries the timing saved in it, so the shift is at zero.") + " (" + (off9366 > 0 ? "+" : "") + off9366.toFixed(1) + " s)";
          msg.dataset.for = curVid; msg.textContent = loadedLine9152(store[curVid].name, store[curVid].cues.length) + line9366;
          toast(loadedLine9152(store[curVid].name, store[curVid].cues.length) + line9366);
        }).catch(function () {});
      }
    };
    rd.onerror = function () { refuse314 = "File could not be read."; msg.dataset.for = ""; msg.textContent = refuseLine314(refuse314); toast(refuseLine314(refuse314)); };
    rd.readAsArrayBuffer(f);
  });
  // Round 316 new 4: save corrected subtitles - the -0.5s/+0.5s nudges fixed a file that
  // ran early or late, but the fix lived only in this tab; the next visit needed the same
  // nudging again. The 💾 Save as .srt chip downloads the loaded file with every line
  // shifted by the chosen offset, so the corrected file itself can stay on the device.
  // Round 8150 fix (w2): shifting a subtitle earlier than the start of the video pushed a cue's end past
  // zero, and both stamps clamp a negative time to 0 - so the saved file carried "00:00:00,000 -->
  // 00:00:00,000", a cue of no length, which most players drop and some readers choke on. A cue that ends
  // at or before zero is gone from the video entirely; it is left out of the file now, and a cue that
  // straddles zero keeps its start at zero. The numbering follows what is left.
  // Round 9366 (w2): .srt has no comment syntax, so a shifted .srt cannot say inside itself that its timing is
  // baked in the way the .vtt note does (round 9364). The app keeps the fact on this device instead: the content
  // hash of the file it wrote, with the shift it wrote at. A hash, not the name - a name is a presentation detail
  // that anyone can change, and it was already rejected once for that. On load, a file whose hash matches one this
  // app wrote is taken as it is, and the row says so. The .vtt note stays: it travels with the file, which a hash
  // kept here cannot.
  var SRTW9366 = "vp-srtwritten.v1";
  function hash9366(text) {
    try {
      if (typeof crypto === "undefined" || !crypto.subtle || !crypto.subtle.digest) return Promise.resolve(null);
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text))).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    } catch (e) { return Promise.resolve(null); }
  }
  function store9366() { try { var o = JSON.parse(localStorage.getItem(SRTW9366) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  window.__vpSrtWritten9366 = function (text, off) {
    if (typeof off !== "number" || !isFinite(off) || !off) return Promise.resolve(null);
    return hash9366(text).then(function (h) {
      if (!h) return null;
      var o = store9366();
      // Round 9367 (w2): the store was capped at 24 files and dropped the oldest on every save, so a person who
      // still had an older .srt on disk could load it after 24 more saves and get the double shift back with no
      // sign why - the record that would have recognised it was gone. The cap is 200 now, and eviction is by least
      // recently used: a file the app recognises on load is moved to the end of the store (see __vpSrtFromApp9366),
      // so the entries that fall off are the ones nobody has loaded since. 200 hashes are about 13 KB.
      delete o[h]; o[h] = Math.round(off * 10) / 10;
      var keys = Object.keys(o);
      if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(function (k) { delete o[k]; });
      try { localStorage.setItem(SRTW9366, JSON.stringify(o)); } catch (e) {}
      return o[h];
    }).catch(function () { return null; });
  };
  window.__vpSrtFromApp9366 = function (text) {
    return hash9366(text).then(function (h) {
      if (!h) return null;
      var o = store9366();
      if (typeof o[h] !== "number") return null;
      // Round 9367 (w2): a file the app recognises is one a person is still using, so it goes to the end of the
      // store and is the last to be dropped when the cap is reached.
      var off = o[h]; delete o[h]; o[h] = off;
      try { localStorage.setItem(SRTW9366, JSON.stringify(o)); } catch (e) {}
      return off;
    }).catch(function () { return null; });
  };
  function cues8150(en) {
    var out = [];
    en.cues.forEach(function (c) {
      var s2 = c.s + en.off, e2 = c.e + en.off;
      if (e2 > 0) out.push({ s: s2 > 0 ? s2 : 0, e: e2, t: c.t });
    });
    return out;
  }
  function stamp316(sec) {
    if (sec < 0) sec = 0;
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), se = Math.floor(sec % 60), ms = Math.round((sec - Math.floor(sec)) * 1000);
    function pad(n, w) { var t = String(n); while (t.length < w) t = "0" + t; return t; }
    return pad(h, 2) + ":" + pad(m, 2) + ":" + pad(se, 2) + "," + pad(ms, 3);
  }
  if (saveBtn316) saveBtn316.addEventListener("click", function () {
    var en = entry(); if (!en) { window.toastFail9064(T("Load a subtitle file first.")); return; }
    // Round 9227 (w2): .srt is plain text, so the escapes a WebVTT file uses to write & and < were being saved
    // as the characters "&amp;" and "&lt;" - correct in the .vtt chip beside it, wrong in this file, where every
    // other player shows them as typed. The line is decoded here and only here.
    var out = cues8150(en).map(function (c, i) { return (i + 1) + "\n" + stamp316(c.s) + " --> " + stamp316(c.e) + "\n" + cueText9226(c.t); }).join("\n\n") + "\n";
    // Round 9366 (w2): record what was written, so this device can recognise its own file when it is loaded back.
    if (en.off && window.__vpSrtWritten9366) window.__vpSrtWritten9366(out, en.off);
    var blob = new Blob([out], { type: "text/srt" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    // Round 8105 fix (w2): every save was called "subtitles-corrected.srt", so a second save at a
    // different shift replaced the first in the Downloads folder and the two timings could not be
    // compared - the same defect round 5532 fixed for the .vtt save chip, missed here.
    a.download = "subtitles-corrected" + (en.off ? "-" + (en.off > 0 ? "plus" : "minus") + "-" + Math.abs(en.off).toFixed(1) + "s" : "") + ".srt"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    // Round 8155 fix (w2): this chip writes the cues at their shift and leaves out any cue the shift pushed
    // before the start, but its note said only "Corrected subtitles saved." - the file name carries the shift,
    // the file itself may have lost a cue, and the sync row's save beside it says both. It says both here too,
    // and says nothing extra when there is no shift and nothing was lost.
    var off8155 = en.off, gone8155 = window.__vpSubGone314 ? window.__vpSubGone314() : 0;
    toast(T("Corrected subtitles saved.") + (off8155 ? " (" + (off8155 > 0 ? "+" : "") + off8155.toFixed(1) + " s)" : "") + (gone8155 ? " " + T("Cues removed before the start:") + " " + gone8155 : ""));
  });
  // Round 316 new 5: copy the spoken line - a film quote worth keeping meant typing it out
  // by hand, and with subtitles off the line was not even selectable. The 📋 Copy line chip
  // copies the line the bar is showing right now; with no line on screen it says so plainly.
  if (lineBtn316) lineBtn316.addEventListener("click", function () {
    if (!lastLine) { toast(T("No subtitle line on screen right now.")); return; }
    var txt = lastLine;
    function done(ok) { toast(ok ? T("Line copied.") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); }
    function fb() {
      try { var ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(ta); ta.select(); var ok2 = document.execCommand("copy"); ta.remove(); done(!!ok2); } catch (e) { done(false); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, fb); else fb();
  });
  // Round 5940 fix (w2): at the one-minute ceiling the chips kept toasting "Timing shifted by" the value
  // that was already set, which reads as if the tap did something. They say the timing is at its limit
  // now, the same words the sync row beside the panel uses.
  function shift314(d) {
    var en = entry(); if (!en) { window.toastFail9064(T("Load a subtitle file first.")); return; }
    var next = Math.max(-60, Math.min(60, Math.round((en.off + d) * 10) / 10));
    if (next === en.off) { toast(T("The subtitle timing is already at its limit.") + " (" + en.off.toFixed(1) + " s)"); return; }
    // Round 9757 (w2): paint() only rewrites this row's line when the sentence is missing or belongs to another
    // video, so a nudge left the row describing the file as it was before the shift - "Subtitles loaded: x.srt (3
    // lines)" with no shift on it - until the reader reselected the video. The reset chip below already clears that
    // cache; the two nudge chips do the same now, so the row's shift note is never older than the shift.
    en.off = next; msg.dataset.for = ""; paint(); subOffKeep314(en.off); repaint314();
    if (window.__vpSubSyncApplyFrom314) window.__vpSubSyncApplyFrom314(en.off);
    // Round 8151 fix (w2): a shift far enough earlier takes cues out of the video entirely, and the sync
    // row beside this one says how many ("Cues removed before the start: 3") while this row's toast said
    // only "Timing shifted by -5.0s" - two rows describing one shift, one of them leaving out what was
    // lost. Both surfaces count from the same cues and say the same words.
    var gone8151 = window.__vpSubGone314 ? window.__vpSubGone314() : 0;
    toast(T("Timing shifted by {n}s").replace("{n}", en.off.toFixed(1)) + (gone8151 ? " " + T("Cues removed before the start:") + " " + gone8151 : ""));
  }
  back.addEventListener("click", function () { shift314(-0.5); });
  fwd.addEventListener("click", function () { shift314(0.5); });
  back5.addEventListener("click", function () { shift314(-5); });
  fwd5.addEventListener("click", function () { shift314(5); });
  reset314.addEventListener("click", function () { var en = entry(); if (!en) { window.toastFail9064(T("Load a subtitle file first.")); return; } en.off = 0; msg.dataset.for = ""; paint(); subOffKeep314(0); repaint314();
    if (window.__vpSubSyncApplyFrom314) window.__vpSubSyncApplyFrom314(0);
    toast(T("Timing shifted by {n}s").replace("{n}", "0.0")); });
  offBtn.addEventListener("click", function () { shown = !shown; if (!shown) { ov.hidden = true; lastLine = ""; } paint(); if (shown) repaint314(); /* Round 8141 (w2): turning them back on left the line hidden until the next timeupdate, so a paused file showed nothing and the chip said "on" */ toast(T(shown ? "Own subtitles: on" : "Own subtitles: off"), 0, { kind: "subtoggle" }); });
  (window.__relang = window.__relang || []).push(function () { msg.dataset.for = ""; msg.textContent = ""; paint(); });
  (window.__relang = window.__relang || []).push(function () {
    if (sameHint316) sameHint316.textContent = T("Both save chips write the same cues with the same timing - the own subtitle row as .srt, the sync row as .vtt.");
    if (lineBtn316) { lineBtn316.textContent = T("📋 Copy line"); lineBtn316.setAttribute("aria-label", T("Copy the subtitle line on screen")); }
    if (saveBtn316) { saveBtn316.textContent = T("💾 Save as .srt"); saveBtn316.setAttribute("aria-label", T("Save the subtitles as a .srt file with the timing shift baked into the cue times - a .srt file has no place to write the shift down.")); saveBtn316.title = T("Save the subtitles as a .srt file with the timing shift baked into the cue times - a .srt file has no place to write the shift down."); }
  });
  paint();
})();

window.__vpBundlesOk9022=window.__vpBundlesOk9022||{};window.__vpBundlesOk9022["app-5"]=true;
