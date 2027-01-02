
(function () {
  "use strict";
  var API = "https://vp-downloader.onrender.com";
  var $ = function (id) { return document.getElementById(id); };
  /* Round 17241 (w15): the codes that mean the LINK itself - the set round 14391 uses inside the single download, at the
     scope the queue can read too. */
  var linkCodes17241 = { extract_failed: 1, site_blocked: 1, unsupported: 1 };
  var urlIn = $("dlUrl"), infoBtn = $("dlInfoBtn"), statusEl = $("dlStatus"), errEl = $("dlError"), box = $("dlBox"),
      fmtSel = $("dlFmt"), vBtn = $("dlVideoBtn"), mBtn = $("dlMp3Btn"), bar = $("dlBar"), fill = $("dlBarFill"), subsEl = $("dlSubs");
  var info = null, busy = false, warmed = false, lastFile = null;
  var T = window.T || function (x) { return x; };
  var ERR = {
    youtube_blocked: "YouTube links can't be downloaded here. Play them in the player above.",
    // Round 9795 (w2): bad_url covers two things - text that is not a link, and a well-formed https link the server
    // refuses as a destination (measured: 192.168.1.1 and a dead host both come back bad_url). The old sentence told
    // the second person to enter a full https link they had already entered.
    bad_url: "That link cannot be used. Enter a full https:// link to a public video page.",
    busy: "The server is busy. Try again in a moment.",
    // Round 13500 (w19): a task that answered "running" for twenty-two minutes and then ran out of polls is not a
    // connection problem - the person is told the download did not finish, which is true whatever the cause was.
    // One string, read by fail() for a single download and by the queue's catch for a row.
    stalled: "This download did not finish. Tap Retry, or try again in a minute.",
    // Round 13505 (w19): what a person did when the lookup ran out of polls was paste a link and ask what is in it.
    // Nothing was downloading, so nothing is called a download.
    stalled_info: "The link could not be read. Try again in a minute.",
    site_blocked: "This site blocked the free server. Try another site.",
    unsupported: "That link is a page with no video on it. Open the page it came from and use its download button.",
    too_long: "The video is too long.",
    /* Round 16015 (downloader): a live stream is not a link that may be private or blocked - it is a stream the free server
       cannot record. Measured on the live server 2026-12-29: a live HLS link's lookup answered formats, its download failed
       with extract_failed, and this card told the person the link "may be private, or the site may block the free server". */
    /* Round 16030 (downloader): a private video and an age-restricted one are two different answers, and the server says which.
       Until now both arrived as extract_failed, whose sentence names both causes - so one of them was always false. */
    private_video: "This video is private, so the free server cannot download it. Ask the owner for access, or try another link.",
    age_restricted: "This video is age-restricted, and the free server cannot sign in, so it cannot download it. Try another link.",
    live_stream: "This link is a live stream, so the free server cannot record it. Wait until it ends, or try another link.",
    bad_range: "The From/To time is not valid. 'To' must be later than 'From'.",
    // Round 9790 (w2): the server sends this one code both for a link that is not public and for a site that blocks
    // the free server (measured: a public Vimeo link and a Vimeo id that does not exist both come back extract_failed),
    // so the sentence names both causes instead of asserting the one it cannot know.
    extract_failed: "Could not get a video from this link. The link may be private, or the site may block the free server - try another link.",
    net_slow: "The site was too slow for the free server. Try again in a moment.",
    // Round 9796 (w2): two codes the server really sends had no sentence, so both fell through to "Something went wrong."
    // too_large is reachable from the panel's own buttons - a TED talk, a site this panel names as an example, comes back
    // too_large on the real server; bad_kind is not reachable today and is here so no code the server sends is nameless.
    // Round 11943 (w2): measured today, From/To does not save a video the server has already refused as too
    // large (TED with from=10 to=20 came back too_large), so the sentence no longer offers it.
    too_large: "That video is too large for the free server. Try a shorter video.",
    bad_kind: "The server did not understand that download type. Try the video or MP3 button.",
    /* Round 16913 (downloader): the code the server itself uses when it could not make the file. */
    server_error: "The free server could not make that file. Try again, or try another link.",
    // Round 13187 (downloader lane): the server refuses an item index it cannot use, and the card needs a sentence
    // for it rather than "Something went wrong."
    bad_item: "That item is not in this link. Look it up again and pick one.",
    no_file: "The file could not be made on the server. Try another format.",
    bad_format: "That format is not available. Pick another one.",
    bad_type: "That request is not supported.",
    bad_quality: "That MP3 quality is not available. Pick 128k, 192k or 320k.",
    // Round 13189 (downloader): the two answers the server now gives for the audio format, each with a sentence that names
    // the way out rather than "Something went wrong".
    bad_codec: "That audio format is not one this app knows. Pick MP3.",
    codec_unavailable: "The server cannot make that format right now. Pick MP3, or try again later.",
    // Round 11934 (w2): two answers the server really gives had no sentence of their own - a 404 for a task it no
    // longer holds (measured today on the live server) and a body that is not JSON at all.
    // Round 11945 (w2): measured today, the free server answers HTTP 429 with code rate_limited and the message "Please
    // wait a minute before trying again." - a state with no sentence of its own, which fell through to "Something went
    // wrong. Please try again." and named neither the cause nor the wait.
    rate_limited: "The free server is asking for a pause. Wait a minute, then try again.",
    no_task: "The free server restarted and no longer has this task. Start the download again.",
    /* Round 15053 (downloader): the finished file is asked for before it is handed to the browser, and this is
       what a file the server will not serve says. It names no cause, because the card cannot know one. */
    file_gone: "The file is no longer on the server. Start the download again.",
    bad_answer: "The free server answered with something that was not a task. Try again in a minute.",
    // Round 14163 (downloader): the two answers a link that cannot give the shape a person asked for now gets, so
    // the refusal says which shape is missing and what to ask for instead of handing back the other file.
    no_audio_only: "This link has no separate audio track, so there is no audio file to keep as it is. Ask for MP3 to get just the sound.",
    no_video: "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, or MP3 to convert it.",
    // Round 14110 (downloader): the seven codes the server can send that had no sentence of their own, so they
    // landed on "Something went wrong. Please try again." - which is wrong advice for a conversion that failed and
    // says nothing at all about a container or a format this server cannot make.
    bad_body: "The app sent something the server could not read. Reload the page and try again.",
    bad_subs: "That caption language is not one this app can ask for. Pick a language the site offers.",
    bad_merge: "That container is not one this app can ask for. Pick MP4, WebM or MKV.",
    bad_vformat: "That video format is not one this app knows. Pick MP4, MP4 (smaller), WebM or MKV.",
    vformat_unavailable: "This server cannot make that video format right now. Pick another one, or keep the file as it is.",
    convert_failed: "The video could not be converted on the server. Try the plain download, or another format.",
    bad_id: "That playlist or video id does not look right. Open the page it came from and copy the link again.",
    bad_origin: "This page is not one the server answers for. Open the app from its own address and try again.",
    unreadable: "The page loaded, but the server could not read the video on it. Try again later, or use the page's own download button.",
    // Round 14017 (downloader): the sentence for a download the person stopped themselves - the server answers this code
    // for a cancelled id, so a poll that arrives after the cancel says why it stopped rather than blaming the server.
    // Round 14552 (downloader): the server refuses a range that starts at or past the end of the clip. Without a sentence
    // here the card would say the free server did not say why, about a server that said exactly why.
    range_past_end: "That time is past the end of the clip. Pick a time inside it.",
    cancelled: "You cancelled this download."
  };
  function isYT(u) {
    try { var h = new URL(u).hostname.toLowerCase(); return /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|youtubekids\.com|yt\.be)$/.test(h); } catch (e) { return false; }
  }
  var retryFn = null, retryBtn = $("dlRetryBtn"), lastErrMsg = "";
  /* Round 16090 (downloader): the server answered this download with a task that is already running for the same request - a
     queue row's. The card says so, and says what its Cancel chip does to both. */
  var cardShared = false;
  function noteShared() {
    if (!cardShared) return;
    try {
      var t = T("Same download as another row - Cancel stops both.");
      if ((statusEl.textContent || "").indexOf(t) < 0) statusEl.appendChild(document.createTextNode(" " + t));
    } catch (eS) {}
  }
  // Round 14585 (downloader): the timer that gives the Retry chip back after the pause a rate-limited answer asks for.
  var rateHold14585 = null;
  var copyBtn = $("dlCopyErr"), lastRaw = "";
  /* Round 16500 (downloader): copyUrl16500 - the link a copied error names is the one that failed, not whatever the box holds now. Measured: a download of .../111111111 failed, the box was changed to .../222222222, and Copy error copied "Downloader error: <the failure> | bad_answer | https://vimeo.com/222222222" - a bug report pairing the failure with a link that never produced it. */
  var lastErrUrl = "";
  function showErr(m) { lastErrMsg = m || ""; if (m) lastErrUrl = (info && info.url) || urlIn.value.trim(); errEl.textContent = T(m); if (m && window.vpExpandSection) window.vpExpandSection("dl"); if (!m) { retryBtn.hidden = true; copyBtn.hidden = true; } }
  copyBtn.addEventListener("click", function () {
    var t = "Downloader error: " + errEl.textContent + (lastRaw ? " | " + lastRaw : "") + " | " + (lastErrUrl || info && info.url || urlIn.value);
    vpCopySafe(t, function (ok) {
      if (ok) { toast(T("Copied")); copyBtn.textContent = T("Copied"); setTimeout(function () { copyBtn.textContent = T("Copy error"); }, 1500); }
      else window.toastFail9064(T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand."));
    });
  });
  var HK = "vp-dl-hist", histEl = $("dlHist"), histWrap = $("dlHistWrap");
  /* Round 16215 (downloader): how many downloads the free server keeps - server/app.py MAX_RETAINED = 8, and the oldest finished task's file goes the moment a ninth download is created. */
  var DL_KEEP_N16215 = 8;
  // Round 8210: five readers of vp-dl-hist each decided for themselves what a usable download row was,
  // and the Recent downloads card decided nothing at all - a row with no url still drew a chip, and
  // clicking it typed "undefined" into the downloader box and started a fetch for it. One cleaner now
  // serves the card, the backup export, the restore, Copy list and Save as text file, so a row that
  // cannot be downloaded is never drawn, never carried in a backup and never written into a list.
  window.__dlHistClean = function (v) {
    var out = [], i, x;
    if (!Array.isArray(v)) return out;
    for (i = 0; i < v.length; i++) {
      x = v[i];
      if (!x || typeof x !== "object" || Array.isArray(x)) continue;
      if (typeof x.url !== "string" || !x.url || x.url.length > 2000) continue;
      var t = window.__vpStatedTime(x.t); if (t === null) t = 0;
      /* Round 16130 (downloader): the codec a person picked for an mp3 download is what the file was made in, and the panel's
         label and both exports read it. This cleaner rebuilt every row without it, so a download made as m4a was shown as
         "MP3 - title" and exported as "title (MP3) - url" while the file on the server was an .m4a. Only a codec this build
         knows is kept, so a damaged store cannot put a strange word in the row. */
      out.push({ url: x.url, title: typeof x.title === "string" ? x.title.slice(0, 200) : "", kind: x.kind === "mp3" ? "mp3" : x.kind === "audio" ? "audio" : x.kind === "muted" ? "muted" : "video", codec: (typeof x.codec === "string" && CODEC_LABEL[x.codec]) ? x.codec : "", t: t });
    }
    return out;
  };
  function histGet() { try { return window.__dlHistClean(JSON.parse(localStorage.getItem(HK))); } catch (e) { return []; } }
  // Round 928: a refused write here was a bare catch, so a finished download that storage would not keep simply
  // never appeared on this card and nothing was said - the person saw a download finish and then an empty list.
  // The card's own clear button (8245) already puts the app's storage warning in front of the person when a
  // removal is refused, and the downloader's saveDlUrl already warns on a refused write; the add now does too.
  function histAdd(it) { var h = histGet().filter(function (x) { return !(x.url === it.url && x.kind === it.kind && (x.codec || "") === (it.codec || "")); }); h.unshift(it);
    /* Round 16265 (downloader): the list keeps ten rows and the eleventh download pushed the oldest one out in silence -
       the panel is headed "Recent downloads" and read as the whole list. The row that fell off is named in the panel line
       under the list, which stays until the next download. A toast was tried first and lost the race with the card's own
       batch notes, so this is a line of its own. */
    var dropped16265 = h.length > 10 ? h[10] : null;
    try { localStorage.setItem(HK, JSON.stringify(h.slice(0, 10))); } catch (e) { try { if (typeof window.vpStorageWarn475 === "function") window.vpStorageWarn475(); } catch (eW928) {} } histRender(); histDrop16265(dropped16265); }
  function histDrop16265(row) {
    var el = $("dlHistDrop"); if (!el) return;
    if (!row) { el.hidden = true; el.textContent = ""; return; }
    el.textContent = T("Oldest download dropped: {t}.").replace("{t}", row.title || row.url || ""); el.hidden = false;
  }
  function histRender() {
    var h = histGet(); histWrap.hidden = !h.length; histEl.innerHTML = "";
    h.forEach(function (it) {
      var li = document.createElement("li"), b = document.createElement("button");
      b.className = "chip"; b.type = "button"; b.style.textAlign = "left";
      b.textContent = (it.kind === "mp3" ? (it.codec && it.codec !== "mp3" ? CODEC_LABEL[it.codec] + " - " : "MP3 - ") : it.kind === "audio" ? T("Audio - ") : T("Video - "));
      var hNm8878 = document.createElement("bdi"); hNm8878.dir = "auto"; hNm8878.textContent = it.title || it.url; b.appendChild(hNm8878); /* Round 8211: the downloader writes a third kind - the "Audio file (no conversion)" button saves kind "audio" - and the queue card already names it. This card called every audio download a video. */
      b.title = it.url; b.addEventListener("click", function () { urlIn.value = it.url; infoBtn.click(); });
      li.appendChild(b); histEl.appendChild(li);
    });
  }
  /* Round 17127 (w3-storage): the recent-downloads card was the one list in the app that did not follow another tab -
     measured: tab A cleared the history (store empty) and tab B kept drawing its three rows, and its Clear then emptied
     them without the question the app promises, because the handler read a store that held none. The card re-reads its
     store on another tab's write now, the way every other list does. */
  try { window.addEventListener("storage", function (e) { if (e && e.key !== null && e.key !== HK) return; try { histRender(); } catch (eR) {} }); } catch (eL) {}
  $("dlHistClear").addEventListener("click", async function () {
    var rowsNow = 0; try { rowsNow = (JSON.parse(localStorage.getItem(HK) || "[]") || []).length; } catch (e) {}
    if (rowsNow && !await window.vpConfirm(T("Clear the download history? {n} entries will be removed.").replace("{n}", rowsNow), T("Clear"))) return;
    var snap = null; try { snap = localStorage.getItem(HK); } catch (e) {}
    // Round 8245: the clear said "Recent downloads cleared" and offered Undo whether or not the removal landed - a
    // refused removal left the list in storage and the card said it was gone. The removal is checked first now, and a
    // refusal puts the app's one storage warning in front of the person instead of a claim.
    var gone8245 = false;
    try { localStorage.removeItem(HK); gone8245 = localStorage.getItem(HK) === null; } catch (eG8245) { gone8245 = false; }
    histRender();
    if (!gone8245) { try { if (window.vpStorageWarning276) window.vpStorageWarning276(); } catch (eW8245) {} return; }
    // Round 14142 (w19): the same record the library's clears leave, for this store - so the Undo is still offered
    // after a reload and its click puts the rows back through the boot script in index.html.
    try {
      /* One moment later, because the note's own undo writes a record for the library store in the same task and would
         replace this one; this clear is not a library change, so the two are not the same record. */
      if (snap) setTimeout(function () {
        try { if (window.vpUndoKeepStore13900) window.vpUndoKeepStore13900(HK, snap, localStorage.getItem(HK), T("Recent downloads cleared"), T("Recent downloads restored")); } catch (eKeep19) {}
      }, 0);
    } catch (eKeep19b) {}
    if (snap) window.vpToastUndo(T("Recent downloads cleared"), function () {
      // Round 9305: the undo checks that the restore reached the device, so a refused write cannot leave the note
      // claiming the list came back. The toast helper turns a refused write into its own failure sentence.
      var back9305 = false;
      try { localStorage.setItem(HK, snap); back9305 = localStorage.getItem(HK) !== null; } catch (e9305) { back9305 = false; }
      if (typeof window.__vpUndoWriteRefused8851 === "function") window.__vpUndoWriteRefused8851(!back9305);
      histRender();
    }, T("Recent downloads restored"));
  });
  histRender();
  // Round 204 fix: the default status line was captured at load time, so on a page opened in
  // Hindi or Gujarati every later language switch restored that language's line under the new
  // UI. Keep the English source text as the translation key instead.
  var DEF_DL_STATUS = "YouTube links can't be downloaded - play them in the player above. For other sites (for example TikTok, TED, SoundCloud, Streamable) paste the link here.";
  var dlRelang = function () {
    retryBtn.textContent = T("Retry"); copyBtn.textContent = T("Copy error");
    // Round 9059: the error line was translated once, when the failure happened, so a switch mid-failure left it
    // in the old language while the chips, the status line, the queue and the recent list all moved.
    if (lastErrMsg) errEl.textContent = T(lastErrMsg);
    // Round 927: the queue owns the status line while it runs (9061), but this pass wrote the default sentence over
    // it whenever the formats box was closed - so switching language mid-batch replaced "Downloading 2 / 5" with the
    // card's opening line and the person lost the only place the batch's position was shown. A running queue repaints
    // its own line in the new language instead.
    if (!busy && box.hidden && !errEl.textContent) {
      if (typeof qRun !== "undefined" && qRun) queueLine9061();
      else statusEl.textContent = qCameBack922
        ? (qCameBack922 === 1 ? T("1 queued download came back and is waiting. Tap Start downloads.") : T("{n} queued downloads came back and are waiting. Tap Start downloads.").replace("{n}", qCameBack922))
        : T(DEF_DL_STATUS);
    }
    if (typeof Q !== "undefined") qRender();
    itemsPaint();
    sitesPaint();
    histRender();
  };
  (window.__relang = window.__relang || []).push(dlRelang);
  dlRelang();
  window.__dlHistRender = histRender;
  function setBusy(b, msg) { busy = b; infoBtn.disabled = vBtn.disabled = mBtn.disabled = b;
    // Round 14017 (downloader): the Cancel chip is there exactly while there is a download to stop.
    var cc14017 = $("dlCancel14017"); if (cc14017) cc14017.hidden = !b; if (msg) { qCameBack922 = 0; statusEl.textContent = T(msg); } }
  /* Leaving the page kills a running download - warn first (browser shows its own text). */
  window.addEventListener("beforeunload", function (e) {
    if (!busy && !qRun) return;
    e.preventDefault();
    e.returnValue = "";
  });
  function parseT(v) {
    v = (v || "").trim(); if (!v) return null;
    if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(v)) return NaN;
    var p = v.split(":").map(Number); if (p.some(isNaN)) return NaN;
    return p.reduce(function (a, x) { return a * 60 + x; }, 0);
  }
  function mb(n) { return n ? " (~" + (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + " MB)" : ""; }
  /* Round 15085 (downloader): how big the file that arrived is, for the finished line. The server answers the bytes it
     produced; an answer that does not (an older server) gets no size at all, because a size nobody measured is the same
     kind of claim as a download that never came. */
  function sizeText15085(n) {
    if (typeof n !== "number" || !isFinite(n) || n <= 0) return "";
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
    return (n / 1073741824).toFixed(1) + " GB";
  }
  function sizeSuffix15085(n) { var t = sizeText15085(n); return t ? " (" + t + ")" : ""; }

  // Round 13962 (downloader): the codec a format carries, in the name a person recognises. The server has sent vcodec and
  // acodec on every format since the info answer was written, and the label named the resolution, the container and the size and
  // never the codec - so two 1080p mp4 rows a person cannot tell apart in the list looked identical, and the one that plays on an
  // older phone was a coin toss. A codec this list has no name for is shown as its own token rather than hidden.
  function codecLab13962(v) {
    var s = String(v || "").toLowerCase();
    if (!s || s === "none") return "";
    if (/^(avc|h264|avc1)/.test(s)) return "H.264";
    if (/^(hev|hvc|h265|hevc)/.test(s)) return "H.265";
    if (/^(av01|av1)/.test(s)) return "AV1";
    if (/^vp0?9/.test(s)) return "VP9";
    if (/^vp0?8/.test(s)) return "VP8";
    if (/^(mp4a|aac)/.test(s)) return "AAC";
    if (/^opus/.test(s)) return "Opus";
    if (/^vorbis/.test(s)) return "Vorbis";
    return s.split(".")[0].toUpperCase();
  }

  // Round 9483 (w2): a download's length printed m:ss with no hour field, so a two-hour file read "120:00" on the
  // download card while every other length in the app reads "2:00:00". It asks the shared clock, keeping this
  // shape as the fallback for a first paint before that block has run.
  function dur(s) {
    if (!s) return "";
    if (typeof window.__vpClock8816 === "function") return window.__vpClock8816(Math.max(0, s), false);
    s = Math.round(s); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
  }

  function warm() { if (warmed) return; warmed = true; try { fetch(API + "/health", { mode: "no-cors" }).catch(function () { warmed = false; }); } catch (e) { warmed = false; } }
  urlIn.addEventListener("focus", warm);
  document.getElementById("dl").addEventListener("pointerdown", warm, { once: true });
  function saveDlUrl(u) { try { localStorage.setItem("vp-dl-url", JSON.stringify({ u: u, ts: Date.now() })); } catch (e) { try { if (typeof window.vpStorageWarn475 === "function") window.vpStorageWarn475(); } catch (e2) {} } }
  try {
    var rawDl = localStorage.getItem("vp-dl-url");
    if (rawDl) {
      if (rawDl.charAt(0) === "{") {
        var od = JSON.parse(rawDl);
        if (od && od.u && Date.now() - (od.ts || 0) < 3600000) urlIn.value = od.u;
        else localStorage.removeItem("vp-dl-url");
      } else { urlIn.value = rawDl; saveDlUrl(rawDl); }
    }
  } catch (e) {}
  retryBtn.addEventListener("click", function () { if (retryFn) { showErr(""); retryFn(); } });
  $("dlPasteBtn").addEventListener("click", function () {
    if (!navigator.clipboard || !navigator.clipboard.readText) return showErr("Paste is not available in this browser. Paste the link yourself.");
    navigator.clipboard.readText().then(function (t) { urlIn.value = (t || "").replace(/\s+/g, " ").trim(); showErr(""); warm(); }).catch(function () { showErr("Clipboard permission was denied. Paste the link yourself."); });
  });
  urlIn.addEventListener("keydown", function (e) { if (e.key === "Enter") infoBtn.click(); });
  urlIn.addEventListener("input", function () {
    if (!info || busy) return;
    var cur = urlIn.value.trim(), shown = info.url || "";
    if (cur !== shown && "https://" + cur !== shown) { info = null; box.hidden = true; /* Round 16491 (downloader): retryChip16491 - the Retry chip from the last failure stayed on screen after the link changed, and its press wiped the failure sentence and the chip itself while sending nothing at all, because download() returns at once when info is null. Measured: posts ["info a","download a"] before the press and the same two after it, with the error line emptied. A link the card no longer holds is not a download it can retry, so the chip goes with the link; the line set here already says what to do next. */ retryFn = null; retryBtn.hidden = true; statusEl.textContent = T("Link changed. Tap Get formats to look it up again."); }
  });

  function api(path, opts) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 90000);
    opts = opts || {}; opts.signal = c.signal;
    return fetch(API + path, opts).then(function (r) {
      clearTimeout(t);
      // Round 11934 (w2): measured against the live free server, /tasks/<id> for a task it no longer holds answers
      // HTTP 404 with an HTML page, not JSON. r.json() then threw a SyntaxError carrying no code, the poll loop read
      // that as a dropped connection and asked the same dead id ten more times, and the person was told to check a
      // connection that was working. A 404 is the server saying it does not have this task: no retry brings it back.
      if (r.status === 404) { var gone = new Error("no_task"); gone.code = "no_task"; throw gone; }
      return r.json().catch(function () { var bad = new Error("bad_answer"); bad.code = "bad_answer"; bad.status = r.status; throw bad; });
    });
  }
  // Round 534 new 1: automatic wake-retry. The free server sleeps and a cold start can
  // drop or time out the first request; that used to fail the task at once and make the
  // user tap Retry. Now the start request retries by itself a few times with growing
  // pauses, and the poll loop tolerates a longer blip, while the status line says what
  // is happening. Giving up still shows the same error and Retry chip as before.
  function w30Progress(el, prefix, p) {
    /* Round w30: the visible line counts up on every poll; the announcement does not. The percentage rides in a span
       the accessibility tree does not carry, so a screen reader hears the sentence once when the work starts - before
       this, every poll wrote a new percentage into the live line (measured: 20%, 40%, 60%, 80% for a five-poll
       download), which is the noise the queue's own region already refuses to make. */
    var pct = Math.max(0, Math.min(100, Math.round(p || 0))) + "%";
    var span = el.querySelector("#dlPctW30");
    if (!span || el.getAttribute("data-w30p") !== prefix) {
      el.setAttribute("data-w30p", prefix);
      el.innerHTML = String(prefix).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        + '<span id="dlPctW30" aria-hidden="true">' + pct + "</span>";
      return;
    }
    if (span.textContent !== pct) span.textContent = pct;
  }
  function runTask(body, onProg, onWake, onPost, onWait, onStart) {
    var tries = 0, answered = false;
    /* Round 16452 (w15): the queue started its row without asking whether the page already held that task. After a reload the card
       resumes the download the record names and the same link sits in the queue as Waiting - pressing Start posted a second start
       for one link, so the server ran two downloads of it. The row takes the task the record names instead. */
    function dlTaskAdopt13970(b) {
      var rec = dlTaskRead13970();
      if (!rec || !rec.id || !b || !b.url || rec.url !== b.url) return null; /* Round 16976 (w29): the record is the request, not the link - a download of the same link in another shape took the first task and never ran. */ try { if (JSON.stringify(rec.body || {}) !== JSON.stringify(b)) return null; } catch (eA) { return null; }
      if (!rec.started || Date.now() - rec.started > 20 * 60 * 1000) return null;
      return { id: rec.id, resumed: true };
    }
    function post() {
      if (onPost) onPost();
      var adopted13970 = dlTaskAdopt13970(body); if (adopted13970) return Promise.resolve(adopted13970);
      return api("/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .catch(function (e) {
          // Round 11945 (w2): a rate-limited answer is the server asking for a minute, not a dropped connection - asking
          // again 6, 12 and 18 seconds later is the opposite of what it asked for.
          if (e && e.code === "rate_limited") throw e;
          /* Round 15313 (downloader): an answer that is not the server's own JSON is still an answer - a 5xx page
             from the host or a crash, not a cold start. api() carries the status it came with, and a status means
             the server spoke: the card says what it knows at once instead of promising a waking server for the
             forty-one seconds the retry schedule runs (measured 2026-12-28). */
          if (e && e.status) throw e;
          if (++tries > 3) throw e;
          /* Round 16400 (downloader): the caller is told WHICH failure this is. A failure with no status came from the
             connection itself (the request never reached the server); a slow server never fails at all, it just has not
             answered yet, so its waking line is untouched. */
          if (onWake) onWake(tries, e);
          // Round 12801 (w2): 6 + 12 + 18 is thirty-six seconds, and the line above promises a minute. Measured
          // with the host refusing connections, this schedule is the whole of the wait. It now adds up to the minute
          // the app asked the person to wait, which is what a free server waking from sleep takes to answer.
          var cfg8728r = window.__vpWakeCfg8728 || {};
          return new Promise(function (r) { setTimeout(r, tries * (cfg8728r.retryBase || 11000)); }).then(post);
        });
    }
    return post().then(function (r) {
      if (r.error) throw r.error;
      if (onStart) onStart(r.id, r);
      answered = true;
      return new Promise(function (res, rej) {
        var misses = 0, polls = 0;
        (function poll() {
          // Round 13500 (w19): the poll budget running out is not the connection failing. The server answered every one of the
        // 900 polls and said "running"; what stopped was the file. It gets its own code so the row can say that.
        if (++polls > 900) return rej({ code: "stalled" });
          api("/tasks/" + r.id).then(function (s) {
            /* Round 15421 (downloader): an answer with no state is not a state. Measured on the tip 2026-12-28: a poll answered
               200 with an empty JSON body was read as progress, so the card said "Downloading... 0%" and kept polling until the
               nine-hundred-poll budget ran out - twenty-two minutes at the app's own interval - while an answer it could not read
               at all failed in about a minute. The state is what the poll is for; an answer without one is an answer this app
               cannot use, and it counts as one. A status the server does name, even one this build does not know, still rides
               along as progress, so a server that adds a state is not broken by an older page. */
            /* Round 16913 (downloader): batchRowErr16913 - an answer that carries the server's own error code is not an unreadable
               answer. Measured in a batch whose first row finished: the second row's task answered HTTP 400
               {code:"server_error"} and the row promised "Waking up the free server" for the whole retry schedule, because
               the code was thrown away with the missing status. The code rides along now, so the row names the failure. */
            if (!s || typeof s.status !== "string" || !s.status) throw { code: (s && typeof s.code === "string" && s.code) ? s.code : "bad_answer", status: 200 };
            misses = 0;
            /* Round 14493 (downloader): the person stopped this download, so nothing it says may paint over that - the card
               said "You cancelled this download." and one tick later wrote "Downloading... 90%" under it again. The poll
               stops here for a task the person cancelled, whatever the server goes on to answer. */
            if (r.id && window.__vpCancelAsked14017 === r.id) return;
            if (s.status === "done") return res(s);
            /* Round 17052 (w15): the server sends its error as a plain code string (error: "site_blocked"), and this line
               handed that string straight to the rejection, so the row read e.code on a string, found nothing, and said "the free
               server did not say why" while the app held a sentence for exactly that code. The code is carried in the shape the
               rest of the file reads. */
            if (s.status === "error") {
              var errCode17052 = s.error;
              return rej(errCode17052 && typeof errCode17052 === "object" ? errCode17052 : { code: (typeof errCode17052 === "string" && errCode17052) || "extract_failed" });
            }
            // Round 13956 (queue lane): the server takes a fourth download into a line instead of refusing it, and says how
            // many are queued ahead. The row has to say that, or a waiting download reads as a stalled one - and a queued task
            // reports progress 0, which would paint "Downloading 0%" straight over the line.
            if (s.status === "queued") { if (onWait) onWait(typeof s.ahead === "number" ? s.ahead : 0); }
            // Round 14419 (downloader): the whole status rides along, so a caller can say which step the work is in
            // instead of reading it out of a number that is capped at 90.
            else if (onProg) onProg(s.progress || 0, s);
            setTimeout(poll, 1500);
          }).catch(function (e) {
            // Round 11934 (w2): a 404 says the server does not have this task; asking again cannot change that. Any
            // other miss keeps the blip tolerance it had, and when it runs out the sentence names the answer that
            // came back rather than blaming the connection for a server that answered.
            if (e && e.code === "no_task") return rej(e);
            /* Round 16700 (downloader): queueErrRow16700 - an answer that carries the server's own error code is an
               answer, not a miss. Measured: a queued task whose poll answered HTTP 400 {code:"server_error"} every time
               was counted as a miss, so the row kept polling under "Waking up the free server" and never named the
               failure the server had already given it. */
            /* Round 16885 (lane w27): round 16700 made an answer that carries a code and a status end the attempt at once,
               because a coded answer is the server naming a failure. api() also gives an unreadable body the code
               bad_answer and keeps the response status on it, so a poll answered with a plain 500 page ended the
               download with a Retry chip - the behaviour round 15365 removed. An unreadable answer now rides the miss
               budget and the answered marker instead, and a task-shaped coded answer still ends the attempt. */
            if (e && e.code && e.status && e.code !== "bad_answer") return rej(e);
            // Round 12801 (w2): ten misses at 2.5 s is about thirty-six seconds, and the line above promises a
            // minute. A free server waking from sleep takes about fifty seconds, so this abandoned requests that would
            // have answered. The budget now lasts the minute the app asked the person to wait.
            var cfg8728 = window.__vpWakeCfg8728 || {};
            if (++misses > (cfg8728.misses || 24)) return rej(e && e.code ? e : { code: "net" });
            /* Round 15183 (downloader): whether the server ever answered, so a miss can say what it is - a dropped
               connection after the server made the task, or a first contact that has not been answered at all. */
            /* Round 15365 (downloader): a poll answered with a 5xx page is the server speaking, not the connection
               dropping - measured on the tip 2026-12-28: every poll answered a plain 500 and the card said "The connection
               dropped while the server was working" from 1.2 s until the miss budget ran out, about a server that was
               answering. The marker follows the answer: an answer that carries a status is "answered", a request that
               never answered stays "lost" (15183). */
            if (onWake && misses > 3) onWake(answered ? (e && e.status ? "answered" : "lost") : 0); setTimeout(poll, cfg8728.poll || 2500);
          });
        })();
      });
    });
  }
  // Round 7623: while a lookup is retrying, the person can clear the link box - and then the line says a
  // server is being woken without saying for which link, which is the one moment the card is doing something
  // they cannot identify. When the box no longer shows the link the attempt is about, the line names its host.
  // While the box still shows it the line stays exactly as it was: naming it there would be repeating back
  // what is on screen two lines above.
  // Round 9998 (w2): the two wake lines, in one place, so the lookup and the download say the same thing at the same
  // moments. Six seconds is long enough that a warm server never shows it, and a minute is the promise the first line
  // makes, so the second is what is true after that minute has passed. Returns one clear for both.
  function armWakeLine(el) {
    // Round 12801 (w2): the promise was drawn and replaced by the retry line a tenth of a second later, so a person never
    // read it, and the minute it named never arrived because the retries gave up at thirty-six seconds. The promise holds
    // while it is true; the line that replaces it is the one that is true after it expires.
    var cfg8728 = window.__vpWakeCfg8728 || {};
    el._woke8728 = false; el._late8728 = false;
    var w6 = setTimeout(function () { if (busy) { el._woke8728 = true; el.innerHTML = '<span class="dl-spin"></span>' + T("Waking up the free server. This can take up to a minute, please wait."); } }, cfg8728.wake6 || 6000);
    var w60 = setTimeout(function () { if (busy) { el._late8728 = true; el.innerHTML = '<span class="dl-spin"></span>' + T("Still waking the free server - this is taking longer than a minute."); } }, cfg8728.wake60 || 60000);
    return function () { clearTimeout(w6); clearTimeout(w60); };
  }
  /* Round 15372 (downloader): a lookup whose poll the server answered with an error page is not a server that is asleep.
     Measured on the tip 2026-12-28: every poll came back a plain 500 page and the card said "Still waking the free server -
     trying again automatically..." about a server that answered every request. 15365 gave the download card the difference
     runTask already knows; the two lookup cards ignored the marker and went straight to the waking line. */
  function answeredLine(el, w) {
    if (w !== "answered") return false;
    el.textContent = T("The server answered with an error. Trying again...");
    return true;
  }
  function dlWakeMsg(el, isText, host7623) {
    // Round 12801 (w2): nothing promised yet, so "still" would be a wait that has not happened; and while the promise is
    // on screen and still true it says more than "still trying", so the retry stays quiet unless it can add the one thing
    // the promise cannot - the link the attempt is about, when the box no longer shows it.
    if (!el._woke8728) return;
    if (!host7623 && !el._late8728) return;
    var m = host7623
      ? T("Still waking the free server for {host} - trying again automatically...").replace("{host}", host7623)
      : T("Still waking the free server - trying again automatically...");
    if (isText) el.textContent = m; else el.innerHTML = '<span class="dl-spin"></span>' + m;
  }
  function fail(e, kind) {
    var code = e && e.code;
    // Round 13505 (w19): the poll budget can run out on a lookup as well as on a download, and a person who asked what is
    // in a link was told a download did not finish - true of nothing they did. The sentence follows the work.
    var said = (code === "stalled" && kind === "info") ? ERR.stalled_info : ERR[code];
    showErr(said || (code === "net" || (e && e.name === "AbortError") || e instanceof TypeError
      ? "Could not reach the server. Check your connection or try again in a minute (the free server may be asleep)." : "Something went wrong. Please try again."));
    setBusy(false, "");
    // Round 204 fix: a failed lookup or download left the status line spinning "Waking up
    // the free server..." (or a frozen "Downloading... 34%") under the red error - still
    // promising progress after everything had stopped. Clear the line; the error box and
    // the Retry chip carry what happened and what to do next.
    statusEl.textContent = "";
    bar.hidden = true;
    lastRaw = (e && (e.code || "") + " " + (e.message || "")).slice(0, 200);
    copyBtn.hidden = false;
    if (retryFn && code !== "youtube_blocked" && code !== "bad_url" && code !== "bad_range") retryBtn.hidden = false;
    /* Round 14585 (downloader): the sentence under a rate-limited failure tells the person to wait a minute, and the chip under
       it posted the download again on the same tap - measured: posts ["info","download"] before the tap and
       ["info","download","download"] straight after. The card asks for a pause and its own control ignored it, on a free server
       that answers hammering with more of the same. The chip is held for the pause it asks for and comes back after; the guard
       shortens the pause through window.__vpRateHoldMs. */
    retryBtn.disabled = false; retryBtn.removeAttribute("aria-disabled");
    if (rateHold14585) { clearTimeout(rateHold14585); rateHold14585 = null; }
    if (code === "rate_limited") {
      retryBtn.disabled = true; retryBtn.setAttribute("aria-disabled", "true");
      var hold14585 = (window.__vpRateHoldMs > 0) ? window.__vpRateHoldMs : 60000;
      rateHold14585 = setTimeout(function () { retryBtn.disabled = false; retryBtn.removeAttribute("aria-disabled"); }, hold14585);
    }
  }

  infoBtn.addEventListener("click", function () {
    showErr(""); var u = urlIn.value.trim();
    if (!u) return showErr("Paste a link first.");
    if (links(u).length > 1) return showErr("Several links found. Tap Queue links to download them one after another.");
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    var uOk = false; try { var pu = new URL(u); uOk = (pu.protocol === "http:" || pu.protocol === "https:") && pu.hostname.indexOf(".") > 0 && !/\s/.test(u); } catch (e) {}
    if (!uOk) return showErr(ERR.bad_url);
    if (isYT(u)) return showErr(ERR.youtube_blocked);
    saveDlUrl(u);
    retryFn = function () { infoBtn.click(); };
    box.hidden = true; subsEl.innerHTML = "";
    setBusy(true, "Looking up formats...");
    // Round 9707 (w2): the six-second line promises "up to a minute" and never expires. The request is allowed ninety
    // seconds before it aborts, and the start is then retried up to three times, so between sixty seconds and the
    // first retry the card still told the person to wait for a minute that had already passed. Measured with a
    // request that never answers: at 7 s and again at 65 s the line read the same promise, and only the 90-second
    // abort changed it. The promise now expires at the minute it names, and what replaces it is true at that moment.
    var netFirst16400 = false;
    var clearWake = armWakeLine(statusEl);
    var wake7623 = function (w, err16400) {
      var cur = urlIn.value.trim(), same = (cur === u || "https://" + cur === u), host = "";
      if (!same) { try { host = new URL(u).hostname.replace(/^www\./i, ""); } catch (e) { host = ""; } }
      /* Round 16400 (downloader): a retry after a failure with no status is a dropped connection, not a sleeping server -
         the request never reached anything. The card says that at once, in its own words for it, and keeps saying it while
         the retries carry on. A slow server never fails, so its waking line is untouched. */
      if (err16400 && !err16400.status) { netFirst16400 = true; clearWake(); statusEl.textContent = T("Could not reach the server. Check your connection or try again in a minute (the free server may be asleep)."); return; }
      if (answeredLine(statusEl, w)) return;
      dlWakeMsg(statusEl, false, host);
    };
    runTask({ type: "info", url: u }, null, wake7623).then(function (s) {
      clearWake(); info = s.result; info.url = u; render(); setBusy(false, "Ready. Pick a format and download.");
    }).catch(function (e) { clearWake(); fail(e, "info"); });
  });

  // Round 10400 (w2): the format dropdown was built inside render() with a raw-English first option and the words
  // " + audio merge" spliced into the labels, and nothing rebuilt it when the language changed - so the one control a
  // person uses to pick a format was English at load and stayed English after a switch. Measured by reading this card
  // in English and again in Hindi: the option read "Best available (auto)" in both. It is its own function now, keeps
  // whatever format is selected, and repaints with the language like every other label in the card.
  function fmtBuild10400() {
    if (!info) return;
    var keep = fmtSel.value;
    var fs = (info.formats || []).filter(function (f) { return f.kind !== "audio"; });
    fs.sort(function (a, b) { return (b.height || 0) - (a.height || 0) || (b.tbr || 0) - (a.tbr || 0); });
    var seen = {}, html = '<option value="best">' + T("Best available (auto)") + '</option>';
    fs.forEach(function (f) {
      var key = f.height + f.ext + f.kind; if (seen[key]) return; seen[key] = 1;
      // Round 13962 (downloader): the codec is part of the name, between the container and the size.
      var codec = codecLab13962(f.vcodec) || codecLab13962(f.acodec);
      /* Round 14838 (downloader): a row that needs an audio merge shows the video stream's size, and the file that arrives
         is that stream plus the sound the merge pulls in. Measured on this tree (node, this expression, 2026-12-27):
         "720p mp4 H.264 (~12 MB) + audio merge" read exactly like a row whose number is the whole file, so nothing on the
         row said which number it was. The size says which it is now, and the row that already holds both streams keeps
         its plain size, because that number is the file's. */
      var lab = (f.height ? f.height + "p " : (f.note || "") + " ") + (f.ext || "") + (codec ? " " + codec : "") + (f.size ? (f.kind === "video" ? " " + T("video {s}").replace("{s}", "~" + (f.size / 1048576).toFixed(f.size > 10485760 ? 0 : 1) + " MB") : mb(f.size)) : "") + (f.kind === "video" ? " + " + T("audio merge") : "");
      html += '<option value="' + String(f.id).replace(/[^\w.+\-]/g, "") + '" data-mux="' + (f.kind === "video+audio" || f.kind === "other" ? 1 : 0) + '">' + lab.replace(/[<>&]/g, "") + "</option>";
    });
    fmtSel.innerHTML = html;
    if (keep) { fmtSel.value = keep; if (fmtSel.selectedIndex < 0) fmtSel.value = "best"; }
  }
  (window.__relang = window.__relang || []).push(fmtBuild10400);
  // Round 13187 (downloader lane): a link can hold several items - an Instagram carousel, a gallery, a post with more
  // than one clip - and the server reports them all (round 13163). The card drew only the first item's formats, so the
  // other items could not be reached from here at all. This row lists them and asks which one to download; a download
  // then carries that item's index, so the file that arrives is the one that was picked.
  var itemsBox = null, itemsLead = null, itemsRow = null;
  function itemsBuild() {
    // The language pass runs before this block's own `var` line does, so the first call can arrive with itemsBox still
    // undefined - measured: that built a second row on the page. It adopts the row when one is already there.
    var had = $("dlItems");
    if (had) { itemsBox = had; itemsLead = $("dlItemsLead"); itemsRow = $("dlItemsChips"); return; }
    if (itemsBox) return;
    itemsBox = document.createElement("div"); itemsBox.id = "dlItems"; itemsBox.className = "dl-items"; itemsBox.hidden = true;
    itemsLead = document.createElement("p"); itemsLead.className = "hint"; itemsLead.id = "dlItemsLead";
    itemsRow = document.createElement("div"); itemsRow.className = "row"; itemsRow.id = "dlItemsChips";
    itemsRow.setAttribute("role", "group"); itemsRow.setAttribute("aria-labelledby", "dlItemsLead");
    itemsBox.appendChild(itemsLead); itemsBox.appendChild(itemsRow);
    var lab = $("dlFmtLab");
    if (lab && lab.parentNode) lab.parentNode.insertBefore(itemsBox, lab); else box.insertBefore(itemsBox, box.firstChild);
    itemsRow.addEventListener("click", function (ev) {
      var qAll13956 = ev.target && ev.target.closest ? ev.target.closest("button[data-qall]") : null;
      if (qAll13956) { queueAllItems13956(); return; }
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-item]") : null;
      if (!b || busy || !info) return;
      var k = Number(b.getAttribute("data-item"));
      if (!(k >= 0) || k === info.item) return;
      pickItem(k);
    });
  }
  function itemsPaint() {
    itemsBuild();
    var list = (info && info.items) || [];
    if (list.length < 2) { itemsBox.hidden = true; itemsRow.innerHTML = ""; return; }
    itemsBox.hidden = false;
    itemsLead.textContent = T("This link holds {n} items. Pick the one to download.").replace("{n}", String(list.length));
    itemsRow.innerHTML = "";
    list.forEach(function (it, i) {
      var b = document.createElement("button"); b.type = "button";
      b.className = "chip" + (i === info.item ? " active" : "");
      b.setAttribute("data-item", String(i)); b.setAttribute("aria-pressed", String(i === info.item));
      b.textContent = String(i + 1);
      var nm = it && typeof it.title === "string" ? it.title : "";
      if (nm) b.title = nm;
      b.setAttribute("aria-label", T("Item {n} of {total}").replace("{n}", String(i + 1)).replace("{total}", String(list.length)) + (nm ? ": " + nm : ""));
      itemsRow.appendChild(b);
    });
    // Round 13956 (queue lane): the item row could only ever queue the one item on screen, so a link holding twelve items
    // was twelve pick-and-download rounds. The last chip queues every item into the download queue, inside the server's
    // twenty-item limit, and says how many it took.
    var qAll13956 = document.createElement("button"); qAll13956.type = "button"; qAll13956.className = "chip";
    qAll13956.setAttribute("data-qall", "1");
    qAll13956.textContent = T("Queue all {n}").replace("{n}", String(list.length));
    qAll13956.setAttribute("aria-label", T("Add every item in this link to the download queue"));
    itemsRow.appendChild(qAll13956);
  }
  function queueAllItems13956() {
    if (!info || busy) return;
    var list = (info.items || []).slice(0, 20);
    if (list.length < 2) return;
    showErr("");
    var opt = fmtSel.options[fmtSel.selectedIndex], added = 0;
    list.forEach(function (it, i) {
      var body = { type: "download", url: info.url, kind: "video", item: i };
      if (opt.value !== "best") { body.format = opt.value; if (opt.dataset.mux === "1") body.mux = true; }
      capWish13943(body); nameWish13204(body); if (dlTags13234) body.tags = true;
      if (qAdd(body, (it && it.title) || "", true)) added++;
    });
    if (added) { toast(added===1?T("Queued 1 item from this link."):T("Queued {n} items from this link.").replace("{n}", String(added))); if (!qNext()) qRender(); warm(); }
  }
  function pickItem(k) {
    var u = info.url;
    showErr(""); retryFn = function () { pickItem(k); };
    setBusy(true, "Looking up formats...");
    var clearWake = armWakeLine(statusEl);
    var wake = function (w) {
      var cur = urlIn.value.trim(), same = (cur === u || "https://" + cur === u), host = "";
      if (!same) { try { host = new URL(u).hostname.replace(/^www\./i, ""); } catch (e) { host = ""; } }
      if (answeredLine(statusEl, w)) return;
      dlWakeMsg(statusEl, false, host);
    };
    runTask({ type: "info", url: u, item: k }, null, wake).then(function (s) {
      clearWake(); info = s.result; info.url = u; render(); setBusy(false, "Ready. Pick a format and download.");
    }).catch(function (e) { clearWake(); fail(e, "info"); });
  }
  // The item travels with the download, so the file is the one on screen: without it the server fetches the first item.
  function withItem(body) {
    if (info && info.items && info.items.length > 1 && typeof info.item === "number") body.item = info.item;
    return body;
  }
  // Round 13215 (downloader lane): the free server runs about sixteen hundred extractors and answers them at /sites
  // (round 13192), and the card named four of them in its opening line. So a link from a site it can read and one from a
  // site it cannot looked identical until the lookup failed. This row is that list, searchable, fetched once and kept for
  // the page: a person can check a site before pasting, or see why a link failed without a round trip. YouTube is not in
  // the server's answer on purpose, and the row says where a YouTube link plays instead.
  var sitesBox = null, sitesSum = null, sitesQ = null, sitesCount = null, sitesList = null, sitesCache = null,
      sitesLoading = false, sitesFailed = false, sitesWant = false;
  var SITES_SHOWN13215 = 60;
  function sitesBuild() {
    // The same trap as the item row above: the language pass can run before this block's own `var` line does, so the
    // first call can arrive with sitesBox still undefined. Adopting the element that is already on the page keeps it one.
    var had = $("dlSites");
    if (had) {
      sitesBox = had; sitesSum = $("dlSitesSum"); sitesQ = $("dlSitesQ"); sitesCount = $("dlSitesCount"); sitesList = $("dlSitesList");
      return;
    }
    if (sitesBox) return;
    sitesBox = document.createElement("details"); sitesBox.id = "dlSites"; sitesBox.className = "dl-more";
    sitesSum = document.createElement("summary"); sitesSum.id = "dlSitesSum";
    sitesBox.appendChild(sitesSum);
    sitesQ = document.createElement("input"); sitesQ.id = "dlSitesQ"; sitesQ.type = "search"; sitesQ.className = "dl-sel";
    sitesQ.autocomplete = "off"; sitesQ.spellcheck = false; sitesQ.setAttribute("enterkeyhint", "search");
    sitesBox.appendChild(sitesQ);
    // Round 13480 (w9): this paragraph carries the refusal as well as the count ("The list could not be loaded. Your link
    // may still work - try it."), and round10012 found it silent: a plain hint paragraph is not a live region, so a
    // screen reader never said it. role="status" is the app's own word for a line that speaks - index.html carries 77
    // of them - and a polite status is right for a count as well as for a refusal.
    sitesCount = document.createElement("p"); sitesCount.className = "hint"; sitesCount.id = "dlSitesCount";
    sitesCount.setAttribute("role", "status");
    sitesBox.appendChild(sitesCount);
    sitesList = document.createElement("div"); sitesList.id = "dlSitesList";
    sitesBox.appendChild(sitesList);
    var yt = document.createElement("p"); yt.className = "hint"; yt.id = "dlSitesYt";
    sitesBox.appendChild(yt);
    if (errEl && errEl.parentNode) errEl.parentNode.insertBefore(sitesBox, errEl.nextSibling);
    else box.parentNode.insertBefore(sitesBox, box);
    sitesQ.addEventListener("input", function () { sitesPaint(); });
    sitesBox.addEventListener("toggle", function () { if (sitesBox.open) sitesLoad(); });
    sitesPaint();
  }
  // The search is the whole of it: a site matches when what was typed is in its name or in its key, in any case.
  // Round 17548 (downloader): a person asks with the address they copied, so the address is read down to its host's first
  // label - "vimeo.com", "www.vimeo.com" and a pasted link all ask about vimeo. The label is only used when it is at
  // least three letters, so a one-letter host narrows nothing and floods nothing.
  function sitesMatch13215(list, q) {
    var t = String(q || "").trim().toLowerCase();
    if (!t) return list.slice();
    var terms = [t];
    var host = t;
    var scheme = host.indexOf("://");
    if (scheme > 0 && scheme <= 12) host = host.slice(scheme + 3);
    if (host.indexOf("www.") === 0) host = host.slice(4);
    var cut = host.length;
    ["/", "?", "#"].forEach(function (c) {
      var k = host.indexOf(c);
      if (k >= 0 && k < cut) cut = k;
    });
    host = host.slice(0, cut);
    if (host && host !== t) terms.push(host);
    var label = host.split(".")[0];
    if (label.length >= 3 && terms.indexOf(label) < 0) terms.push(label);
    return list.filter(function (s) {
      var name = String(s.name || "").toLowerCase(), key = String(s.key || "").toLowerCase();
      return terms.some(function (x) { return x && (name.indexOf(x) >= 0 || key.indexOf(x) >= 0); });
    });
  }
  function sitesLoad() {
    sitesWant = true;
    if (sitesCache || sitesLoading) return;
    sitesLoading = true; sitesFailed = false;
    if (sitesCount) sitesCount.textContent = T("Loading the list...");
    api("/sites").then(function (a) {
      sitesLoading = false;
      var list = (a && a.sites) || [];
      sitesCache = { count: (a && typeof a.count === "number" ? a.count : list.length), sites: list };
      sitesPaint();
    }).catch(function () {
      sitesLoading = false; sitesFailed = true; sitesPaint();
    });
  }
  function sitesPaint() {
    sitesBuild();
    var q = sitesQ.value || "";
    var all = sitesCache ? sitesCache.sites : [];
    var n = sitesCache ? sitesCache.count : 0;
    sitesSum.textContent = sitesCache
      ? T("Sites the downloader can read ({n})").replace("{n}", String(n))
      : T("Sites the downloader can read");
    sitesQ.placeholder = T("Search a site");
    sitesQ.setAttribute("aria-label", T("Search a site"));
    var ytEl = $("dlSitesYt");
    if (ytEl) ytEl.textContent = T("YouTube is not in this list - YouTube links play in the player above.");
    if (sitesFailed) {
      sitesCount.textContent = T("The list could not be loaded. Your link may still work - try it.");
      sitesList.innerHTML = "";
      return;
    }
    if (!sitesCache) {
      sitesCount.textContent = sitesLoading ? T("Loading the list...") : T("Open this to see the sites the downloader can read.");
      sitesList.innerHTML = "";
      return;
    }
    var hits = sitesMatch13215(all, q);
    if (!q.trim()) sitesCount.textContent = (n === 1 ? T("1 site. Type to narrow the list.") : T("{n} sites. Type to narrow the list.").replace("{n}", String(n)));
    else if (!hits.length) sitesCount.textContent = T("No site matches \"{q}\".").replace("{q}", q.trim());
    else sitesCount.textContent = T("{m} of {n} sites match \"{q}\".").replace("{m}", String(hits.length))
      .replace("{n}", String(n)).replace("{q}", q.trim());
    sitesList.innerHTML = "";
    var shown = hits.slice(0, SITES_SHOWN13215);
    shown.forEach(function (s) {
      var row = document.createElement("div"); row.className = "dl-q-item";
      var l = document.createElement("span"); l.className = "l"; l.textContent = String(s.name || s.key || "");
      row.appendChild(l);
      sitesList.appendChild(row);
    });
    if (hits.length > shown.length) {
      var more = document.createElement("p"); more.className = "hint"; more.id = "dlSitesMore";
      more.textContent = T("Showing the first {m} matches. Type more to narrow the list.").replace("{m}", String(shown.length));
      sitesList.appendChild(more);
    }
  }
  // Round 11952 (w2): a TED talk's subtitle link is an HLS playlist, not a subtitle file. Measured: the info result carries
// .../ar.m3u8 served as application/vnd.apple.mpegurl, listing ar.vtt?segment=0&duration=30 and its neighbours, each a
// WebVTT whose cues start at 00:00 for its own window. The card called that "(vtt)" and opened it in a new tab, so a
// person got a playlist. The segments and the playlist both allow this origin, so the page can build the file itself.
function vtTime11952(t) {
  if (t < 0) t = 0;
  var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t - h * 3600 - m * 60;
  return ("0" + h).slice(-2) + ":" + ("0" + m).slice(-2) + ":" + (sec < 10 ? "0" : "") + sec.toFixed(3);
}
function subShift11952(text, offset) {
  var out = [], lines = String(text).replace(/\r/g, "").split("\n");
  for (var i = 0; i < lines.length; i++) {
    var L = lines[i];
    var m = L.match(/^(\d{2}):(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[.,](\d{3})(.*)$/);
    if (m) {
      var a = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000 + offset;
      var b = (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000 + offset;
      out.push(vtTime11952(a) + " --> " + vtTime11952(b) + (m[9] || ""));
    } else if (/^WEBVTT/.test(L) || /^NOTE\b/.test(L) || /^X-TIMESTAMP-MAP/.test(L)) {
      continue;
    } else out.push(L);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
var subGap = { miss: 0, all: 0 };
function subMerge11952(url) {
  return fetch(url).then(function (r) {
    if (!r.ok) throw new Error("playlist " + r.status);
    return r.text();
  }).then(function (text) {
    if (text.indexOf("#EXTM3U") !== 0) return text;
    var lines = text.split("\n"), off = 0, parts = [], chain = Promise.resolve(), gap = { miss: 0, all: 0 };
    // Round 12651 (w2): a playlist may list its segments as absolute urls, and `base + seg` asked for a url with a
    // url inside it - measured: the fetch failed, the click fell through to opening the playlist, and no subtitle file
    // was saved. Resolving against the playlist url handles relative, root-relative and absolute alike.
    var segUrl12651 = function (seg) { try { return new URL(seg, url).href; } catch (e) { return seg; } };
    lines.forEach(function (L, i) {
      var m = L.match(/^#EXTINF:([0-9.]+)/);
      if (!m) return;
      var d = parseFloat(m[1]), seg = (lines[i + 1] || "").trim();
      if (!seg || /^#/.test(seg)) { off += d; return; }
      chain = chain.then(function () {
        gap.all++;
        return fetch(segUrl12651(seg)).then(function (sr) { return sr.ok ? sr.text() : ""; }).then(function (body) {
          // A segment the server will not give up is a hole in the file, not a piece to drop quietly: measured,
          // one 404 in three left a thirty-second gap and nothing was said about it.
          // A piece that answers 200 with a web page is not a piece: measured, an HTML challenge page was pasted into the
          // file as a cue line. Anything that is not a WebVTT document counts as a miss, the same way a refusal does.
          if (!body || !/^\uFEFF?\s*WEBVTT/.test(body)) { gap.miss++; off += d; return; }
          parts.push(subShift11952(body, off));
          off += d;
        });
      });
    });
    // Round 12768 (w2): how many pieces became cues. Every piece can answer and every one of them can still be a miss -
    // measured, a playlist whose three pieces all answered with an HTML page saved a file whose whole content was
    // "WEBVTT" and said "Saved, but 3 of 3 pieces could not be fetched".
    return chain.then(function () { gap.made = parts.length; subGap = gap; return "WEBVTT\n\n" + parts.join("\n\n") + "\n"; });
  });
}
function subSave11952(url, lang) {
  return subMerge11952(url).then(function (text) {
    var blob = new Blob([text], { type: "text/vtt" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = String(lang || "subtitles").replace(/[^A-Za-z0-9_-]/g, "") + ".vtt";
    // A playlist with no segments produced a file whose whole content was "WEBVTT" and nothing else: measured, and the
    // page said nothing. Nothing is saved for an empty build; the sentence says why.
    // Round 12768 (w2): a file with no cue in it is not a file that was saved. Measured, every piece answering and every
    // one of them a miss still saved "WEBVTT" alone and said "Saved, but 3 of 3 pieces could not be fetched".
    if (!subGap.all || !subGap.made) {
      if (typeof window.toast === "function") window.toast(!subGap.all
        ? T("This subtitle file has no pieces - nothing was saved.")
        : T("None of the {n} pieces could be fetched - nothing was saved.").replace("{n}", String(subGap.all)));
      return;
    }
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    // Round <n> (w2): say when the file has holes in it - a person cannot tell a complete subtitle file from one that is
    // missing half a minute in the middle.
    if (subGap.miss > 0 && typeof window.toast === "function") {
      window.toast(subGap.miss === 1
        ? T("Saved, but 1 of {n} pieces could not be fetched - the file has a gap.").replace("{n}", String(subGap.all))
        : T("Saved, but {m} of {n} pieces could not be fetched - the file has gaps.").replace("{m}", String(subGap.miss)).replace("{n}", String(subGap.all)));
    }
  });
}

// Round 13943 (downloader): the caption choice that travels with a video download. The row above has listed a site's subtitle
// tracks since round 11952 and every one of them was a second file to fetch and keep in step; the server now embeds the caption
// in the video it saves, and this is the control that asks it to. The languages offered are the ones the site's own answer
// names, so the choice can never be one the site has nothing for, and the whole row is absent when there is no caption at all.
var dlCapOn = false, dlCapLang = "";
try { dlCapOn = localStorage.getItem("vp-dl-caps") === "1"; } catch (e) {}
var dlCapLangs = [];
function capPaint(subs) {
  var langs = Object.keys(subs || {}).filter(function (k) { return (subs[k] || [])[0]; });
  dlCapLangs = langs;
  if (dlCapLang && langs.indexOf(dlCapLang) < 0) dlCapLang = "";
  if (!dlCapLang && langs.length) dlCapLang = langs[0];
  if (!langs.length) dlCapOn = false;
  var old = $("dlCapRow13943"); if (old && old.parentNode) old.parentNode.removeChild(old);
  if (!langs.length) return;
  var row = document.createElement("div");
  row.id = "dlCapRow13943"; row.className = "row"; row.setAttribute("role", "group");
  row.setAttribute("aria-label", T("Captions in the saved file"));
  var lab = document.createElement("span"); lab.className = "label"; lab.textContent = T("Captions:"); row.appendChild(lab);
  var wrap = document.createElement("span"); wrap.className = "chips"; row.appendChild(wrap);
  var on = document.createElement("button");
  on.type = "button"; on.className = "chip"; on.id = "dlCapOn13943"; on.textContent = T("Include subtitles");
  on.setAttribute("aria-pressed", dlCapOn ? "true" : "false"); on.classList.toggle("active", dlCapOn);
  on.addEventListener("click", function () {
    dlCapOn = !dlCapOn;
    try { localStorage.setItem("vp-dl-caps", dlCapOn ? "1" : "0"); } catch (e) {}
    capPaint(subs);
    toast(dlCapOn ? T("Captions will be added to the video.") : T("The video will be saved without captions."));
  });
  wrap.appendChild(on);
  langs.forEach(function (lang) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.cap = lang; b.textContent = lang;
    b.setAttribute("aria-pressed", lang === dlCapLang ? "true" : "false");
    b.classList.toggle("active", lang === dlCapLang);
    b.setAttribute("aria-label", T("Caption language") + " " + lang);
    b.addEventListener("click", function () { dlCapLang = lang; capPaint(subs); });
    b.hidden = !dlCapOn;
    wrap.appendChild(b);
  });
  var hint = document.createElement("span"); hint.className = "hint"; hint.id = "dlCapHint13943";
  hint.textContent = T("Added inside the video file, so one file holds both");
  row.appendChild(hint);
  subsEl.appendChild(row);
}
function capWish13943(body) {
  if (!dlCapOn || !dlCapLang || dlCapLangs.indexOf(dlCapLang) < 0) return;
  body.subs = [dlCapLang];
}

// Round 13954 (downloader): the container a merged download comes out in. A site that offers the video and the audio
// separately leaves yt-dlp to put them in one file, and the server always chose mp4 - so a webm-only stream was pushed through
// a container it does not belong in, with nothing on the page to ask for anything else. The choice is remembered on the device
// like the other download settings, and the done answer says which container the file really came back as, because a site that
// serves one ready-made file ignores the request.
var MERGE_LABEL = { mp4: "MP4", webm: "WebM", mkv: "MKV" };
var dlMerge = "mp4";
try { var m0_13954 = localStorage.getItem("vp-dl-merge"); if (m0_13954 && MERGE_LABEL[m0_13954]) dlMerge = m0_13954; } catch (e) {}
function mergePaint() {
  var c = $("dlMergeChips13954");
  if (!c) return;
  var lab = $("dlMergeLab13954"); if (lab) lab.textContent = T("Container:");
  var hint = $("dlMergeHint13954");
  if (hint) hint.textContent = T("MP4 plays everywhere - WebM and MKV suit a webm-only site");
  ["mp4", "webm", "mkv"].forEach(function (k) {
    var b = c.querySelector('[data-merge="' + k + '"]');
    if (!b) {
      b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.merge = k;
      b.addEventListener("click", function () {
        dlMerge = k;
        try { localStorage.setItem("vp-dl-merge", k); } catch (e) {}
        mergePaint();
        toast(T("Container set to {f}.").replace("{f}", MERGE_LABEL[k]));
      });
      c.appendChild(b);
    }
    b.textContent = MERGE_LABEL[k];
    b.setAttribute("aria-pressed", k === dlMerge ? "true" : "false");
    b.classList.toggle("active", k === dlMerge);
    b.setAttribute("aria-label", T("Container") + " " + MERGE_LABEL[k]);
  });
}
function mergeRow13954() {
  if ($("dlMergeRow13954")) { mergePaint(); return; }
  var host = $("dlFmtRow") || ($("dlFmt") && $("dlFmt").closest ? $("dlFmt").closest(".row") : null) || $("dlFmt");
  if (!host || !host.parentNode) return;
  var row = document.createElement("div");
  row.id = "dlMergeRow13954"; row.className = "row"; row.setAttribute("role", "group");
  row.setAttribute("aria-label", T("Container of the saved file"));
  var lab = document.createElement("span"); lab.className = "label"; lab.id = "dlMergeLab13954"; row.appendChild(lab);
  var chips = document.createElement("span"); chips.className = "chips"; chips.id = "dlMergeChips13954"; row.appendChild(chips);
  var hint = document.createElement("span"); hint.className = "hint"; hint.id = "dlMergeHint13954"; row.appendChild(hint);
  host.parentNode.insertBefore(row, host.nextSibling);
  mergePaint();
  /* Round 17007 (w29): the row is built once, so a language switch left its label, hint and chips in the language
     the card was built in - measured: with a queue running the row still read "Container:" and "MP4 plays
     everywhere - WebM and MKV suit a webm-only site" in Hindi and Gujarati while the rest of the card answered.
     It repaints with the rest of the page now. */
  (window.__relang = window.__relang || []).push(function () {
    mergePaint();
    var mr13954 = $("dlMergeRow13954");
    if (mr13954) mr13954.setAttribute("aria-label", T("Container of the saved file"));
  });
}
function mergeWish13954(body) {
  if (dlMerge && dlMerge !== "mp4") body.merge = dlMerge;
}

function render() {
    // Round 13189 (downloader): the formats the server reported travel with this answer, so the row is taught its list here -
    // both paths that show a card end in render(), and neither of them asks the server for anything of its own.
    codecLearn(info && info.audio);
    // Round 13964 (downloader): the video formats travel with the same answer, and the row is painted from them.
    vformatLearn13964(info && info.video);
    vformatRow13964();
    $("dlTitle").textContent = info.title || "Video";
    $("dlSub").textContent = [info.site, dur(info.duration)].filter(Boolean).join(" - ");
    var th = $("dlThumb"); if (info.thumbnail && /^https:/.test(info.thumbnail)) { th.src = info.thumbnail; th.hidden = false; } else th.hidden = true;
    fmtBuild10400();
    actionsPaint686();
    itemsPaint();
    var subs = info.subtitles || {}, sh = "";
    Object.keys(subs).forEach(function (lang) {
      var s = subs[lang][0]; if (!s) return;
      var su = String(s.url || "").replace(/["'<>\s]/g, ""); if (!/^https:/.test(su)) return;
      // Round 11952 (w2): an HLS playlist is not a subtitle file, so the row says what it is and the click builds the file.
      var isList11952 = /\.m3u8(\?|$)/i.test(su);
      sh += '<a href="' + su + '" data-vtt11952="' + (isList11952 ? su : "") + '" data-lang11952="' + String(lang).replace(/[^A-Za-z0-9_-]/g, "") + '" target="_blank" rel="noopener noreferrer">' + T("Subtitles") + ': ' + String(lang).replace(/[<>&"]/g, "") + " (" + String(isList11952 ? "stream" : (s.ext || "")).replace(/[<>&"]/g, "") + ")</a>";
    });
    subsEl.innerHTML = sh;
    // Round 11952 (w2): the click builds the subtitle file for a playlist instead of opening the playlist itself.
    if (!subsEl.__vtt11952) {
      subsEl.__vtt11952 = true;
      subsEl.addEventListener("click", function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest("a[data-vtt11952]") : null;
        if (!a || !a.getAttribute("data-vtt11952")) return;
        ev.preventDefault();
        var lang = a.getAttribute("data-lang11952") || "subtitles";
        subSave11952(a.getAttribute("data-vtt11952"), lang).catch(function () { window.open(a.href, "_blank"); });
      });
    }
    // Round 13943 (downloader): the caption row is painted from the same answer, after the links it belongs with.
    capPaint(subs);
    // Round 13954 (downloader): the container choice belongs to the format row, and the card is only in the document once.
    mergeRow13954();
    box.hidden = false;
  }

  function download(kind) {
    if (busy || !info) return; showErr("");
    var from = parseT($("dlFrom").value), to = parseT($("dlTo").value);
    if (isNaN(from) || isNaN(to) || (from !== null && to !== null && to <= from)) return showErr(ERR.bad_range);
    retryFn = function () { download(kind); };
    var opt = fmtSel.options[fmtSel.selectedIndex], body = withItem({ type: "download", url: info.url, kind: kind });
    if (kind === "video" && opt.value !== "best") { body.format = opt.value; if (opt.dataset.mux === "1") body.mux = true; }
    if (kind === "mp3") { body.quality = mp3Q536; if (dlCodec !== "mp3") body.codec = dlCodec; }
    // Round 13943 (downloader): the captions asked for travel with the request. Only a video download can carry one - the
    // server refuses a caption on an audio-only request - so the choice is never sent where it would be refused.
    if (kind === "video") { capWish13943(body); mergeWish13954(body); vformatWish13964(body); }
    if (from !== null) body.from = from; if (to !== null) body.to = to;
    nameWish13204(body);
    if (dlTags13234) body.tags = true;
    // Round 13990 (downloader): the record that lets a reloaded page find this download again, written before the request
    // goes - the task id joins it the moment the server answers with one.
    dlTaskSave13970({ body: body, kind: kind, url: body.url || "", title: (info && info.title) || "", started: Date.now() });
    bar.hidden = false; fill.style.width = "3%";
    setBusy(true, kind === "mp3" ? (dlCodec === "mp3" ? "Making the MP3..." : T("Making the {f} file...").replace("{f}", CODEC_LABEL[dlCodec])) : kind === "audio" ? "Fetching the audio..." : kind === "muted" ? "Fetching the video without sound..." : "Downloading...");
    // Round 9998 (w2): this path set "Downloading..." and a 3% bar before the start request had been answered, and
    // nothing changed that sentence until the task id came back. Measured with a start request that never answers: at
    // 0 s, 7 s and 63 s the line still read "Downloading...". The lookup path has said what it is doing since its
    // six-second line, and since Round 9707 that line expires; this path now arms the same two lines and clears them at
    // the first real progress report, so the line names a download only once one exists.
    var clearWake = armWakeLine(statusEl);
    runTask(body, function (p, st) { clearWake(); fill.style.width = Math.max(5, p) + "%";
      /* Round 14419 (downloader): a conversion is not a download. The server caps progress at 90 while it downloads and
         keeps it there through the trim and the convert, so the card said "Downloading... 90%" for minutes while the file
         was already here and ffmpeg was working. The server now names the step; a server with no phase keeps the old line. */
      /* Round 14490 (downloader): the trim between the download and the convert is a step of its own, and the card said
         "Downloading... 90%" through it. The server names the step; a server with no phase keeps the line it had. */
      if (st && st.phase === "trim") { statusEl.textContent = T("Trimming the clip..."); noteShared(); return; }
      if (st && st.phase === "convert") {
        var want = String(body.vformat || "").toUpperCase();
        statusEl.textContent = want ? T("Converting to {f}...").replace("{f}", want) : T("Converting the file...");
        noteShared();
        return;
      }
      w30Progress(statusEl, (kind === "mp3" ? (dlCodec === "mp3" ? T("Making the MP3... ") : T("Making the {f} file...").replace("{f}", CODEC_LABEL[dlCodec]) + " ") : kind === "audio" ? T("Fetching the audio... ") : kind === "muted" ? T("Fetching the video without sound... ") : T("Downloading... ")) , p); noteShared(); }, function (w) {
      /* Round 15183 (downloader): the server had already answered this download - it made the task -
         so a poll that stops answering is a dropped connection, not a sleeping server, and the card may not tell the person
         the free server is waking up about a server that has been talking to them. It says the one thing it knows and
         offers Retry, which is a way out that needs no guess. A first contact that never answered keeps the waking
         sentence, because that is what a free server waking from sleep looks like (12801). */
      /* Round 15365 (downloader): the server answered with an error page. That is not a dropped connection, and it is not
         a reason to offer Retry either - the task may still be running server-side and the poll is still trying. The line
         says the one true thing; the budget still ends the attempt, and fail() then names the answer that came back. */
      if (w === "answered") {
        clearWake();
        statusEl.textContent = T("The server answered with an error. Trying again...");
        return;
      }
      if (w === "lost") {
        clearWake();
        statusEl.textContent = T("The connection dropped while the server was working. Trying again...");
        /* Round 15208 (downloader): the chip has to do what it says. Measured: pressing Retry inside this window did
           nothing at all - download() returns while the card is busy, so the press was swallowed and the person was
           left watching the same line and pressing a chip that answers nothing. The press abandons this attempt and
           starts a fresh one: the old task is marked cancelled so its poll can never paint over the new one (14493),
           and a DELETE asks the server to stop it. */
        retryFn = function () {
          var rec = dlTaskRead13970();
          if (rec && rec.id) {
            window.__vpCancelAsked14017 = rec.id;
            try { fetch(API + "/tasks/" + rec.id, { method: "DELETE" }).catch(function () {}); } catch (e) {}
          }
          setBusy(false, "");
          download(kind);
        };
        retryBtn.hidden = false;
        return;
      }
      dlWakeMsg(statusEl);
    }, null, function (ahead) {
        /* Round 14472 (downloader): the server takes a fourth download into a line and answers "queued" with how many are ahead.
           The card armed its waking line before the start request and only progress cleared it, so a download waiting behind three
           others said the free server was waking up - about a server that had already answered. The queue rows have said this since
           Round 13956; the card says the same two sentences now, and its waking line goes with them. */
        clearWake();
        statusEl.textContent = ahead > 0 ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");
      }, function (id, ans) {
      var rec = dlTaskRead13970() || { body: body, kind: kind, url: body.url || "", title: (info && info.title) || "", started: Date.now() };
      rec.id = id; dlTaskSave13970(rec);
      if (ans && ans.reused) { cardShared = true; noteShared(); }
    })
      .then(function (s) { clearWake();
        var fileOne8878 = dlFile8878(s.file);
        if (!fileOne8878) throw { code: "extract_failed" };
        return oneThere14700(fileOne8878).then(function (there) {
        if (!there) throw { code: "file_gone" };
        fill.style.width = "100%"; setBusy(false, T("Done! Your download will start: ") + (s.name || "file") + sizeSuffix15085(s.bytes)); noteShared();
        /* Round 14621 (downloader): the format list is the info answer, so a fallback to a smaller file kept a 720p label on a
           480p file and nothing on the card said so. The server reports the height it produced; when it is not the one picked, the
           line says both. */
        var wantH14621 = (function () { var fid = body && body.format; if (!fid) return null; var p = ((info && info.formats) || []).filter(function (f) { return String(f.id) === String(fid); })[0]; return p && p.height ? p.height : null; })();
        if (wantH14621 && s.height && Number(s.height) !== Number(wantH14621)) {
          statusEl.textContent += " " + T("It came as {n}p, not the {m}p you picked.").replace("{n}", String(s.height)).replace("{m}", String(wantH14621));
        }
        /* Round 16050 (downloader): the format list is a promise about the container too - a row that says "1080p webm" says the
           file will be a webm. A video stream on its own has to be merged with sound and the server merges into mp4 unless
           another container was asked for, so that row comes back as an mp4 file. 13954 said so only when a container had been
           asked for, and picking the row the list offers is the usual way to download. The height above and this are the same
           correction: the chip named something, the file is something else, and the card says which. */
        var wantExt14621 = (function () { var fid = body && body.format; if (!fid) return null; var p = ((info && info.formats) || []).filter(function (f) { return String(f.id) === String(fid); })[0]; return p && p.ext ? String(p.ext).toLowerCase() : null; })();
        if (wantExt14621 && s.container && String(s.container).toLowerCase() !== wantExt14621) {
          statusEl.textContent += " " + T("The file came as {f}, not the {g} you picked.").replace("{f}", String(s.container).toUpperCase()).replace("{g}", wantExt14621);
        }
        // Round 13235 (downloader): the file that came back is not always the format that was asked for - the server retries
        // with the next one the site offers rather than failing. Said out loud, with the extension it actually arrived as, so
        // nobody wonders why an MP3 request saved an m4a.
        // Round 13943 (downloader): what the file carries, not what was asked for. The server answers with the languages it
        // really fetched, so a site with no caption in the picked language says so here rather than at the moment the video
        // plays with none.
        // Round 13954 (downloader): a merge only happens when the site hands over separate streams. A site that serves one
        // ready-made file ignores the container asked for, and the file's own extension is what says so.
        if (body.merge && s.container && String(s.container).toLowerCase() !== body.merge) {
          toast(T("The file came as {f} - this site serves it ready-made, so the container was not changed.")
            .replace("{f}", String(s.container).toUpperCase()));
        }
        if (Array.isArray(s.captions) && s.captions.length === 0) {
          toast(T("This site had no caption in that language - the video was saved without captions."));
        }
        if (s.used === "fallback") {
          var ext13235 = ((s.name || "").match(/\.[A-Za-z0-9]{1,5}$/) || [""])[0].replace(".", "").toUpperCase();
          toast(T("That format was not available, so the file came as {f}.").replace("{f}", ext13235 || "another one"));
        }
        histAdd({ url: info.url, title: info.title, kind: kind, codec: body.codec || "", t: Date.now() });
        // Round 920: the address carries the task's own id, so a second download of the same request was a
        // different file with no saved place at all - the person started at zero and nothing said why. Each
        // copy keeps its own place under its own address; a fresh copy starts from the last place saved for
        // the same request (source, kind, format, quality, range), so a re-download picks up where the
        // previous copy was left, and two copies on the device do not overwrite each other.
        var req920 = "dl|" + body.url + "|" + body.kind + "|" + (body.format || "best") + "|" + (body.quality || "") + "|" + (body.codec || "") + "|" + (body.from == null ? "" : body.from) + "|" + (body.to == null ? "" : body.to);
        try {
          var addr920 = "dl|" + API + s.file, pm920 = JSON.parse(localStorage.getItem("vp-lp-pos.v1") || "{}");
          var rq920 = JSON.parse(localStorage.getItem("vp-dl-req.v1") || "{}"), prev920 = rq920[req920];
          var n920 = function (e) { return typeof e === "number" ? e : (e && typeof e === "object" && typeof e.t === "number" ? e.t : 0); }; if (prev920 && n920(pm920[prev920]) > 0 && !(n920(pm920[addr920]) > 0)) { pm920[addr920] = pm920[prev920]; localStorage.setItem("vp-lp-pos.v1", JSON.stringify(pm920)); }
          // Round 921: this map grew with every request ever downloaded and nothing ever left it. The newest
          // thirty are enough to seed a re-download of anything a person still comes back to; the rest are
          // addresses the server dropped fifteen minutes after their task. Re-adding the key moves it to the end,
          // so the newest survives and the oldest is the one that goes.
          delete rq920[req920]; rq920[req920] = addr920;
          var keys921 = Object.keys(rq920);
          for (var i921 = 0; i921 < keys921.length - 30; i921++) delete rq920[keys921[i921]];
          localStorage.setItem("vp-dl-req.v1", JSON.stringify(rq920));
        } catch (e920) {}
        /* Round 13837 (lane 13): the single download had the same hole - a done answer with no file handed the browser the
           server root and called it a download. */
        lastFile = fileOne8878; $("dlPlayBtn").hidden = false; nameKept13204(s.name); saveFrame15176(fileOne8878); saveAgain15176();
        dlTaskClear13970();
        });
      }).catch(function (e) {
      clearWake(); dlTaskClear13970();
      /* Round 14391 (downloader): the Retry chip asks the right question. A download that failed because the link would not resolve -
         extract_failed, the live server's answer to a dead link, "The media request failed. Try another supported link." - left the chip
         pointing at the same request, so tapping it posted the same dead link again and the person read the same sentence. A link-level
         failure now retries by looking the link up again, which is what a person means by trying the link again; a failure that is not
         about the link (a clip over the size gate, a stopped download, a conversion the server could not make) still retries the
         download itself, because that request can come out differently. */
      var linkCodes1391 = { extract_failed: 1, site_blocked: 1, unsupported: 1 };
      if (e && linkCodes1391[e.code]) retryFn = function () { infoBtn.click(); };
      fail(e);
    });
  }
  // Round 922: a batch that was still waiting comes back once the page's own start-up has run, because the
  // queue it lives in is declared further down this block than this line.
  // Round 14017 (downloader): the way out of a download that will not finish. Measured before this round: there was none -
  // the card could start a download and watch it, and a download the server had lost or a site had stalled left the person with
  // a bar that never moved and no button that stopped it. The chip appears while a download is running, and the beacon carries
  // only a cancel the person asked for: a plain reload must leave the download running, because that is what round 13990 exists
  // for, and a pagehide that cancelled every time would undo it.
  var dlCancelAsked14017 = null;
  /* Round 16692 (w15): the id whose resumed poll the person ended with Cancel. Measured: the DELETE went out and the
     error line said the download was cancelled, while the boot poll kept asking for the task and repainted "Finishing
     the download you started before the page reloaded... 40%" over it every tick. */
  var dlResumeOver13970 = null;
  // Round 14189 (downloader): the queue rows a person stopped, so a page that closes mid-cancel still tells the server - the same
  // beacon the single card has carried since 14017.
  var dlQCancel14189 = {};
  function dlCancel14017() {
    var rec = dlTaskRead13970();
    if (!rec || !rec.id) return;
    var id = rec.id;
    dlCancelAsked14017 = id; dlResumeOver13970 = id;
    dlTaskClear13970();
    /* Round w17: cancelling hides the Cancel chip, and the chip held the keyboard - focus fell to the page body, so a
       keyboard user had to tab in from the top again. The card's own error line takes the keyboard once the cancel has
       been said; if there is no line to land on, the URL field does, because that is the next thing to do from here. */
    setTimeout(function () {
      try {
        var lineC = document.getElementById("dlError"), urlC = document.getElementById("dlUrl");
        if (lineC && !lineC.hidden && (lineC.textContent || "").trim()) { lineC.setAttribute("tabindex", "-1"); lineC.focus(); return; }
        if (urlC) urlC.focus();
      } catch (eC) {}
    }, 30);
    // Round 14493 (downloader): a DELETE that never arrives leaves the download running on the server, and the card used to
    // say nothing about it - so it said the download was cancelled while it was still going. A refused or dropped request
    // says that out loud, with the Retry chip, which is the only way to start it again from here.
    window.__vpCancelAsked14017 = id;
    try {
      fetch(API + "/tasks/" + id, { method: "DELETE" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); })
        .catch(function () {
          showErr(T("The cancel did not reach the server, so the download may still finish. Tap Retry to start it again."));
          retryBtn.hidden = false;
        });
    } catch (e) {}
    bar.hidden = true; fill.style.width = "0%";
    // "Start it again" is where the Retry chip lives, the same as for a download the server no longer holds.
    retryFn = function () { if (rec.url) { urlIn.value = rec.url; } infoBtn.click(); };
    fail({ code: "cancelled" });
  }
  function dlCancelChip14017() {
    if ($("dlCancel14017")) return;
    var b = document.createElement("button");
    b.id = "dlCancel14017"; b.className = "chip"; b.type = "button"; b.hidden = true;
    b.textContent = T("Cancel"); b.setAttribute("aria-label", T("Cancel the download"));
    b.addEventListener("click", dlCancel14017);
    var host = bar.parentNode || box;
    host.insertBefore(b, bar.nextSibling);
  }
  window.addEventListener("pagehide", function () {
    if (dlCancelAsked14017) {
      try { navigator.sendBeacon(API + "/tasks/" + dlCancelAsked14017 + "/cancel", ""); } catch (e) {}
    }
    // Round 14189 (downloader): and every queue row the person stopped, not only the card's own download.
    Object.keys(dlQCancel14189).forEach(function (id) {
      try { navigator.sendBeacon(API + "/tasks/" + encodeURIComponent(id) + "/cancel", ""); } catch (e) {}
    });
  });
  // Round 13990 (downloader): a download the page lost. Measured before this round: a refresh during a download threw the
  // card's whole state away - the poll loop stopped, nothing on the device named the task, and the file the server was still
  // making finished into nothing. One record names the download that is running, so a reloaded page polls that id instead of
  // starting a second one, and says the download expired when the server no longer has it. There is one key, so there is one
  // row: a new download overwrites the old record rather than standing beside it.
  var DL_TASK_KEY = "vp-dl-task.v1";
  function dlTaskSave13970(rec) { try { localStorage.setItem(DL_TASK_KEY, JSON.stringify(rec)); } catch (e) {} }
  function dlTaskRead13970() {
    try { var r = JSON.parse(localStorage.getItem(DL_TASK_KEY) || "null"); return r && r.id ? r : null; } catch (e) { return null; }
  }
  function dlTaskClear13970() { try { localStorage.removeItem(DL_TASK_KEY); } catch (e) {} }
  function dlTaskLost13970(rec, code) {
    dlTaskClear13970();
    // The sentence for both of these already lives on the card's error line, and "start it again" is where the Retry chip is.
    // A resumed download the server no longer holds says so there rather than in the status line, which the card's own opening
    // sentence repaints over on load - measured: the expired line was written and the card's opening line replaced it.
    retryFn = function () { if (rec && rec.url) { urlIn.value = rec.url; } infoBtn.click(); };
    fail({ code: code });
  }
  /* Round 15176 (downloader): the save goes through a frame that is never shown, and the card offers Save again beside
     Play. Measured 2026-12-28: with the save as a page-level anchor, a file route that dropped the connection or answered
     500 after a good check took the app away - the browser put its own error page where the card had been, and the address
     that was copied went with it. A frame cannot do that: a load that fails inside it leaves the page it sits in alone.
     The card does not say the save failed. A frame from another origin reports nothing back - no event, no status, no
     body - so a sentence about it would be a claim nobody made, which is the thing this lane keeps taking out. Save again
     is offered whether the save worked or not: the file is still on the server, so the way out needs no false word. */
  function saveFrame15176(url) {
    if (!url) return;
    var f = document.createElement("iframe");
    f.hidden = true;
    f.src = url;
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 600000);
  }
  function saveAgain15176() {
    var play = $("dlPlayBtn");
    if (!play || !play.parentNode) return;
    var btn = $("dlSaveAgainBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "dlSaveAgainBtn";
      btn.className = "chip";
      /* Round 15276 (downloader): the chip asks the address first, the way the download itself does. Measured: a card
         left open past the server's fifteen minutes offered Save again, and pressing it saved an address the server no
         longer serves - a GET went out, no file arrived, no sentence appeared, and the done line above it went on saying
         the download would start. A file the server refuses (404/410) says so in the card's own sentence with Retry; a
         check that cannot run from here still saves, because the file was just made and the save is what works (11810). */
      btn.addEventListener("click", function () {
        var againUrl = lastFile;
        if (!againUrl) return;
        oneThere14700(againUrl).then(function (there) {
          if (!there) { fail({ code: "file_gone" }); return; }
          saveFrame15176(againUrl);
        }).catch(function () { saveFrame15176(againUrl); });
      });
      play.parentNode.appendChild(btn);
    }
    btn.textContent = T("Save");
    btn.setAttribute("aria-label", T("Save"));
    btn.hidden = false;
  }
  function dlTaskFinish13970(rec, s) {
    var fileOne13970 = dlFile8878(s.file);
    dlTaskClear13970();
    if (!fileOne13970) { setBusy(false); fail({ code: "extract_failed" }); return; }
    /* Round 16682 (w15): the download the reloaded page was finishing is a row of the batch it came from. Measured: the card
       said "Done! Your download will start: ...", every row stayed Waiting, the batch never moved on, and the next Start
       posted the finished link a second time. The row is credited here the way the queue credits its own finish, and the
       batch hands over. A row that is already running (the press adopted this task) keeps its own chain and is left alone. */
    var rowOne16682 = null;
    for (var qi16682 = 0; qi16682 < Q.length; qi16682++) {
      var q16682 = Q[qi16682];
      if (q16682.status === "waiting" && q16682.body && (q16682.body.url || "") === (rec.url || "")) { rowOne16682 = q16682; break; }
    }
    lastFile = fileOne13970; $("dlPlayBtn").hidden = false; nameKept13204(s.name);
    saveFrame15176(fileOne13970); saveAgain15176();
    if (rowOne16682) {
      rowOne16682.status = "done"; rowOne16682.file = fileOne13970; rowOne16682.name = s.name;
      batchResults8873.set(rowOne16682.id, "done");
      if (!dlDoneSave8878(rowOne16682)) qRender();
      saveQueued8878(rowOne16682, true);
      qSrWith("Done", rowOne16682.name || rowOne16682.title || hostOf(rowOne16682.body.url));
      histAdd({ url: rowOne16682.body.url, title: rowOne16682.title || hostOf(rowOne16682.body.url), kind: rowOne16682.body.kind, t: Date.now() });
      toast(T("The download finished after the page reloaded, so it was saved now."));
      qNext(); if (!qRun) queueResult9061();
      return;
    }
    fill.style.width = "100%"; setBusy(false, T("Done! Your download will start: ") + (s.name || "file") + sizeSuffix15085(s.bytes));
    histAdd({ url: rec.url || "", title: rec.title || "", kind: rec.kind || "video", codec: (rec.body && rec.body.codec) || "", t: Date.now() });
    toast(T("The download finished after the page reloaded, so it was saved now."));
  }
  function dlTaskResume13970() {
    var rec = dlTaskRead13970();
    if (!rec) { dlTaskClear13970(); return; }
    // The server keeps a finished task's file for fifteen minutes and forgets the task itself, so a record older than twenty
    // minutes is a row standing for something that cannot come back: it goes rather than sitting there saying a download runs.
    if (!rec.started || Date.now() - rec.started > 20 * 60 * 1000) { dlTaskClear13970(); return; }
    box.hidden = false; bar.hidden = false; fill.style.width = "3%";
    setBusy(true, "Finishing the download you started before the page reloaded...");
    var misses = 0;
    (function poll() {
      if (dlResumeOver13970 === rec.id) return;
      api("/tasks/" + rec.id).then(function (s) {
        if (dlResumeOver13970 === rec.id) return;
        misses = 0;
        if (s.status === "done") return dlTaskFinish13970(rec, s);
        /* Round 17077 (w15): the server says why a task failed, and a code the app already has a sentence for was thrown away
           here - measured with a link the server will not fetch (site_blocked): the card said "This download did not finish. Tap
           Retry, or try again in a minute." while the app held "This site blocked the free server...". The code is kept when it is
           one the app knows, and an unknown or empty answer keeps the old line. */
        if (s.status === "error") return dlTaskLost13970(rec, (typeof s.error === "string" && ERR[s.error]) ? s.error : "stalled");
        /* Round 16717 (downloader): reloadRefused16717 - an answer that carries the server's own error code is an answer,
           and it is not a task still running. Measured: a task whose poll answered HTTP 400 {code:"server_error"} every time
           came back as a plain answer with no status, so the resume loop read it as zero progress and repainted "Finishing
           the download you started before the page reloaded... 0%" every 1.5 s for as long as the page was open - beside a
           queue row that named the same failure. */
        if (!s.status && s.code) return dlTaskLost13970(rec, "stalled");
        var p = s.progress || 0;
        fill.style.width = Math.max(5, p) + "%";
        statusEl.textContent = T("Finishing the download you started before the page reloaded...") + " " + p + "%";
        setTimeout(poll, 1500);
      }).catch(function (e) {
        if (dlResumeOver13970 === rec.id) return;
        // no_task is the server saying it does not hold this id; asking again cannot change that, so the line says what the
        // person can do instead of polling a task that is gone.
        if (e && e.code === "no_task") return dlTaskLost13970(rec, "no_task");
        if (++misses > 24) return dlTaskLost13970(rec, "stalled");
        setTimeout(poll, 2500);
      });
    })();
  }
  setTimeout(qRestore922, 0);
  // Round 13990 (downloader): a download the page lost resumes here, before the person has to notice it is gone.
  setTimeout(dlTaskResume13970, 0);
  dlCancelChip14017();
  $("dlPlayBtn").addEventListener("click", function () { if (lastFile && window.vpPlayUrl) window.vpPlayUrl(lastFile, "dl|" + lastFile); });
  // Round 919: this button plays the address the server handed over, and the server keeps that file for
  // fifteen minutes. When it is gone the player's own line says the address is wrong - advice nobody here
  // can act on, since the person never typed it - and the line under the download still says the download
  // is on its way. Both describe one expired address, so both say the same true thing instead.
  var dlExpired919 = "This download link has expired - the server keeps each file for 15 minutes. Download it again here.";
  (function () {
    var v919 = $("lpVideo");
    if (!v919) return;
    v919.addEventListener("error", function () {
      if (!lastFile || v919.currentSrc !== lastFile) return;
      // The player's own listener for the same event writes its address sentence after this one runs, so
      // this says it again on the next task, where it is the last word rather than the first.
      function say919() {
        if (!lastFile || v919.currentSrc !== lastFile) return;
        if (window.lpSay3451) window.lpSay3451("lpSessionMsg", dlExpired919);
        statusEl.textContent = T(dlExpired919);
      }
      say919(); setTimeout(say919, 0);
    });
    // A language switch rebuilds the player's own line from its stored key; this keeps the sentence that
    // replaced it, and only while the element still carries it and still holds this download's address.
    (window.__relang = window.__relang || []).push(function () {
      var el = document.getElementById("lpSessionMsg");
      if (!el || el._k3451 !== dlExpired919 || !lastFile || v919.currentSrc !== lastFile) return;
      el.textContent = T(dlExpired919);
    });
  })();
  // Round 536 new 1: MP3 quality choice. Every MP3 used to come out at a fixed 192 kbps -
  // needlessly big for a speech podcast, not full quality for a song. Three chips
  // (128k / 192k / 320k, 192 keeping the old behaviour) apply to Download MP3, + Queue MP3
  // and the bulk MP3 queue, and the queue row names the picked bitrate. The choice is
  // saved on this device (same localStorage pattern as the MP3-only checkbox above) and
  // the server validates it, rejecting anything else with bad_quality.
  var mp3Q536 = "192";
  try { var q0_536 = localStorage.getItem("vp-dl-mp3q"); if (q0_536 === "128" || q0_536 === "192" || q0_536 === "320") mp3Q536 = q0_536; } catch (e) {}
  /* Round 14706 (downloader): while a range is set, every number above - the length beside the title and the size in each
     format row - describes the whole file, and the file that comes back is the clip. Measured on this tree (browser, stubbed
     API, 2026-12-27): a 3:34 source offering "720p mp4 H.264 (~12 MB)" and "360p mp4 H.264 (~4.0 MB)", with From 0 / To 10
     typed in, still read "SoundCloud - 3:34" with both sizes unchanged and nothing saying the clip is shorter, while the POST
     was right (from 0, to 10) and a ten-second clip of that pick arrives around 180 KB. */
  function rangeHintPaint686() {
    var h = $("dlRangeHint686"); if (!h) return;
    var a = (($("dlFrom") || {}).value || "").trim(), b = (($("dlTo") || {}).value || "").trim();
    h.textContent = (a || b) ? T("The duration and sizes above are for the whole file. Your clip comes back shorter.") : "";
  }
  ["dlFrom", "dlTo"].forEach(function (id) { var el = $(id); if (el && !el.__ranged686) { el.__ranged686 = 1; el.addEventListener("input", rangeHintPaint686); } });
  rangeHintPaint686();
  function mp3QPaint536() {
    rangeHintPaint686();
    var lab = $("dlMp3QLab536"), hint = $("dlMp3QHint536"), c = $("dlMp3QChips536"); if (!c) return;
    if (lab) lab.textContent = T("MP3 quality:");
    // Round 11944 (w2): a range forces 128k - measured today, mp3 320 with from=10 to=20 came back at 128,677 bps
    // while the whole file at the same pick is 320,105 - so the hint says that while a range is set, and the two range
    // fields repaint the hint as they are typed.
    [["dlFrom"], ["dlTo"]].forEach(function (ids) {
      var el = $(ids[0]);
      if (el && !el.__ranged11944) { el.__ranged11944 = 1; el.addEventListener("input", mp3QPaint536); }
    });
    var ranged536 = !!((($("dlFrom") || {}).value || "").trim() || (($("dlTo") || {}).value || "").trim());
    if (hint) hint.textContent = ranged536 ? T("A trimmed MP3 is made at 128k, whatever is picked here.") : T("128k smaller file - 320k best sound");
    $("dlMp3QRow536").setAttribute("aria-label", T("MP3 quality"));
    // Keep the same controls through a click or translation, so focus stays put.
    if (!c.children.length) ["128", "192", "320"].forEach(function (q) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.quality = q;
      b.addEventListener("click", function () {
        mp3Q536 = q; try { localStorage.setItem("vp-dl-mp3q", q); } catch (e) {}
        mp3QPaint536(); toast(T("MP3 quality set to {q} kbps.").replace("{q}", q));
      });
      c.appendChild(b);
    });
    Array.prototype.forEach.call(c.children, function (b) {
      var q = b.dataset.quality;
      b.textContent = q + "k"; b.setAttribute("aria-pressed", q === mp3Q536 ? "true" : "false"); b.classList.toggle("active", q === mp3Q536);
      /* Round 17515 (w13): the chip shows "128k" and named itself "MP3 quality 128 kbps", so the word a person
         says - 128k - was not in its name (WCAG 2.5.3 Label in Name). The Label-in-Name pass repairs this in English
         and cannot in Hindi: there the language pass wraps the Latin run, so the chip reads 128 + <span lang="en">k</span>,
         and the fold joins child nodes with a space (round 353's fix for run-together words), reads "128 k", finds that
         inside "128 kbps" and leaves the name alone. The visible token goes first here, in the form the chip shows it. */
      b.setAttribute("aria-label", q + "k - " + T("MP3 quality") + " " + q + " kbps");
    });
  }
  mp3QPaint536();
  (window.__relang = window.__relang || []).push(mp3QPaint536);
  window.addEventListener("storage", function (e) {
    if (e.key !== "vp-dl-mp3q" && e.key !== null) return;
    var value = e.key === null ? null : e.newValue;
    mp3Q536 = ["128", "192", "320"].indexOf(value) >= 0 ? value : "192";
    mp3QPaint536();
  });
  // Round 13189 (downloader): the converted-audio download was MP3 and nothing else, though the free server's own ffmpeg can
  // make m4a, wav, ogg and opus too - the formats a person needs when the audio goes into an editor rather than a phone.
  // The row is filled from what the server reports in /health, so a format is offered only where this server can really
  // encode it, and a codec the panel has no name for is left out rather than shown as a bare token. MP3 stays the default
  // and the fallback, so a device that remembers a format a server no longer has still gets a download.
  var CODEC_LABEL = { mp3: "MP3", m4a: "M4A", wav: "WAV", ogg: "OGG", opus: "OPUS" };
  var dlCodec = "mp3";
  try { var c0 = localStorage.getItem("vp-dl-codec"); if (c0 && CODEC_LABEL[c0]) dlCodec = c0; } catch (e) {}
  var codecList = ["mp3"];
  function codecPaint() {
    var lab = $("dlCodecLab"), hint = $("dlCodecHint"), c = $("dlCodecChips"), row = $("dlCodecRow"); if (!c || !row) return;
    if (lab) lab.textContent = T("Audio format:");
    if (hint) hint.textContent = T("MP3 plays everywhere - the other formats are for editing");
    row.setAttribute("aria-label", T("Audio format"));
    if (!c.children.length) codecList.forEach(function (k) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.codec = k;
      b.addEventListener("click", function () {
        dlCodec = k; try { localStorage.setItem("vp-dl-codec", k); } catch (e) {}
        codecPaint(); toast(T("Audio format set to {f}.").replace("{f}", CODEC_LABEL[k]));
      });
      c.appendChild(b);
    });
    Array.prototype.forEach.call(c.children, function (b) {
      var k = b.dataset.codec;
      b.textContent = CODEC_LABEL[k] || k; b.setAttribute("aria-pressed", k === dlCodec ? "true" : "false");
      b.classList.toggle("active", k === dlCodec); b.setAttribute("aria-label", T("Audio format") + " " + (CODEC_LABEL[k] || k));
    });
    row.hidden = codecList.length < 2;
    if (mBtn) mBtn.textContent = T("Download {f}").replace("{f}", CODEC_LABEL[dlCodec]);
    var qm = $("dlQMp3Btn"); if (qm) qm.textContent = T("+ Queue {f}").replace("{f}", CODEC_LABEL[dlCodec]);
  }
  codecPaint();
  (window.__relang = window.__relang || []).push(codecPaint);
  // Round 13189 (downloader): the list comes with the formats the panel already asked for, not from a request of its own. A
  // fetch at load was measured by the gate as a console error on any origin the server's allowlist does not name, and it
  // bought nothing: the row is only useful once a person has asked for a format.
  function codecLearn(a) {
      if (!Array.isArray(a)) return;
      var known = a.filter(function (k) { return CODEC_LABEL[k]; });
      if (known.indexOf("mp3") < 0) known.unshift("mp3");
      if (known.length === codecList.length && known.every(function (k, i) { return k === codecList[i]; })) return;
      codecList = known;
      if (codecList.indexOf(dlCodec) < 0) dlCodec = "mp3";
      var c = $("dlCodecChips"); if (c) c.innerHTML = "";
      codecPaint();
  }

  // Round 13964 (downloader): the video format a download is converted to. Audio could be converted five ways and video zero,
  // so a person who wanted a smaller mp4, a webm, or a container that takes any codec had no way to ask. The row is filled from
  // the targets the server reports with the formats it already sends, so a format this server cannot make is never offered;
  // "Keep as is" is the default and sends nothing, which is exactly what an older app asks.
  var VFORMAT_LABEL = { mp4: "MP4", "mp4-small": "MP4 (smaller)", webm: "WebM", mkv: "MKV" };
  var dlVformat = "";
  try { var v0_13964 = localStorage.getItem("vp-dl-vformat"); if (v0_13964 && VFORMAT_LABEL[v0_13964]) dlVformat = v0_13964; } catch (e) {}
  var vformatList = [];
  /* Round 14873 (downloader): the hint under the video-format row says what MP4 (smaller) does to the picture, before the file
     is made. The server's mp4-small target carries -vf scale=-2:min(720,ih), so a 1080p pick comes back 720p and the row said
     only "MP4 (smaller)" - Round 14646 made the card say it after the fact, which is one download too late. The number here is
     the server's cap, and the round's guard reads that same cap out of server/app.py so the two cannot drift apart. */
  function vformatHint13964(k) {
    return k === "mp4-small"
      ? T("MP4 (smaller) caps the picture at {h}p.").replace("{h}", "720")
      : T("Converted on the server - it takes longer than the plain download");
  }
  /* Round 14913 (downloader): the four download buttons are offered for every link, but a link whose formats are all sound has
     no picture: "Download video" and "Video, no sound" could only ever be answered with the server's refusal, which the card
     already knew before the press. Measured on this card (browser, stubbed API, 2026-12-27): a SoundCloud track, all formats
     audio, still showed both video buttons. A format yt-dlp calls "other" is a picture - a direct .mp4 answers that way - so
     only "audio" counts as sound. */
  function actionsFor686(info) {
    var fs = (info && info.formats) || [], picture = false, sound = false;
    /* Round 15016 (downloader): sound is its own answer, not the leftover of picture. A silent picture - a screen
       recording, a stock clip - has formats of kind "video" and no audio row at all, so the four sound controls
       could only be refused. Sound is false only when every row the site offers is a bare picture stream; a
       direct file answers kind "other" and carries its own sound, so an unknown kind is never called silent. */
    fs.forEach(function (f) { if (f.kind !== "audio") picture = true; });
    sound = fs.length ? fs.some(function (f) { return f.kind !== "video"; }) : true;
    /* Round 15021 (downloader): an answer that says nothing is not an answer that says no. With no formats to judge, the
       card left picture false and turned the video buttons off with the "sound only" sentence - a claim the answer never
       made. Nothing is turned off and nothing is said when the answer does not know; known says which it was. */
    if (!fs.length) return { video: true, muted: true, audio: true, sound: true, known: false };
    return { video: picture, muted: picture, audio: sound || picture, sound: sound, known: true };
  }
  function actionsPaint686() {
    var a686 = actionsFor686(info);
    var why = T("This link carries sound only - there is no picture to save.");
    var whyNoSound686 = T("This link has no sound - there is nothing to save as audio.");
    $("dlVideoBtn").disabled = !a686.video;
    $("dlMutedBtn").disabled = !a686.muted;
    $("dlQVideoBtn").disabled = !a686.video;
    $("dlQMutedBtn").disabled = !a686.muted;
    $("dlMp3Btn").disabled = !a686.sound;
    $("dlAudioBtn536").disabled = !a686.sound;
    $("dlQMp3Btn").disabled = !a686.sound;
    $("dlQAudioBtn536").disabled = !a686.sound;
    [["dlVideoBtn", a686.video], ["dlMutedBtn", a686.muted], ["dlQVideoBtn", a686.video], ["dlQMutedBtn", a686.muted],
     ["dlMp3Btn", a686.sound], ["dlAudioBtn536", a686.sound], ["dlQMp3Btn", a686.sound], ["dlQAudioBtn536", a686.sound]].forEach(function (p) {
      var b = $(p[0]); if (!b) return;
      b.setAttribute("aria-disabled", p[1] ? "false" : "true");
      if (p[1]) b.removeAttribute("title"); else b.setAttribute("title", why);
    });
    /* Round 15013 (downloader): the same sentence on the screen. A title is not shown on a phone, and this card is made for
       one - so the reason the two video buttons are off was written somewhere the person could not read it. */
    var hint151 = $("dlNoPicHint151");
    if (hint151) hint151.textContent = a686.known ? (a686.video ? (a686.sound ? "" : whyNoSound686) : why) : "";
  }
  function vformatPaint() {
    var c = $("dlVformatChips13964"), row = $("dlVformatRow13964");
    if (!c || !row) return;
    var lab = $("dlVformatLab13964"); if (lab) lab.textContent = T("Video format:");
    var hint = $("dlVformatHint13964");
    if (hint) hint.textContent = vformatHint13964(dlVformat);
    row.setAttribute("aria-label", T("Video format of the saved file"));
    var want = [""].concat(vformatList);
    if (!c.children.length) want.forEach(function (k) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.vformat = k;
      b.addEventListener("click", function () {
        dlVformat = k;
        try { localStorage.setItem("vp-dl-vformat", k); } catch (e) {}
        vformatPaint();
        toast(k ? T("Video format set to {f}.").replace("{f}", VFORMAT_LABEL[k]) : T("The file will be kept as the site made it."));
      });
      c.appendChild(b);
    });
    Array.prototype.forEach.call(c.children, function (b) {
      var k = b.dataset.vformat;
      b.textContent = k ? VFORMAT_LABEL[k] : T("Keep as is");
      b.setAttribute("aria-pressed", k === dlVformat ? "true" : "false");
      b.classList.toggle("active", k === dlVformat);
      b.setAttribute("aria-label", k ? T("Video format") + " " + VFORMAT_LABEL[k] : T("Keep as is"));
    });
    row.hidden = vformatList.length === 0;
    if (vformatList.length === 0) dlVformat = "";
  }
  function vformatRow13964() {
    if ($("dlVformatRow13964")) { vformatPaint(); return; }
    var host = $("dlMergeRow13954") || $("dlFmtRow") || $("dlFmt");
    if (!host || !host.parentNode) return;
    var row = document.createElement("div");
    row.id = "dlVformatRow13964"; row.className = "row"; row.setAttribute("role", "group"); row.hidden = true;
    var lab = document.createElement("span"); lab.className = "label"; lab.id = "dlVformatLab13964"; row.appendChild(lab);
    var chips = document.createElement("span"); chips.className = "chips"; chips.id = "dlVformatChips13964"; row.appendChild(chips);
    var hint = document.createElement("span"); hint.className = "hint"; hint.id = "dlVformatHint13964"; row.appendChild(hint);
    host.parentNode.insertBefore(row, host.nextSibling);
    vformatPaint();
  }
  function vformatLearn13964(a) {
    if (!Array.isArray(a)) return;
    var known = a.filter(function (k) { return VFORMAT_LABEL[k]; });
    if (known.length === vformatList.length && known.every(function (k, i) { return k === vformatList[i]; })) return;
    vformatList = known;
    if (vformatList.indexOf(dlVformat) < 0) dlVformat = "";
    var c = $("dlVformatChips13964"); if (c) c.innerHTML = "";
    vformatPaint();
  }
  function vformatWish13964(body) {
    if (!dlVformat || vformatList.indexOf(dlVformat) < 0) return;
    body.vformat = dlVformat;
  }

  // Round 13204 (downloader): the name a download is saved under. Every file used to keep whatever name the site gave it, so a
  // folder of clips from one site sorted by nothing in particular.
  //
  // The pattern is NOT applied here, and that is the whole point of this round: the browser obeys the server's
  // Content-Disposition filename and ignores the anchor's download attribute - measured, an anchor asking for
  // "Fixture - Fixture clip.m4a" saved "Fixture clip.m4a" - so the page sends the pattern with the request and the server
  // decides, validates and serves the name. What the page owns is the one thing the server cannot know: the names already
  // saved on this device, which it sends along so two names that differ only by case cannot both be written.
  var dlNamePat = "";
  try { var n0_13204 = localStorage.getItem("vp-dl-name"); if (typeof n0_13204 === "string") dlNamePat = n0_13204.slice(0, 120); } catch (e) {}
  var dlNames13204 = [];
  try {
    var ns0_13204 = JSON.parse(localStorage.getItem("vp-dl-names") || "[]");
    if (Array.isArray(ns0_13204)) dlNames13204 = ns0_13204.filter(function (x) { return typeof x === "string"; }).slice(0, 60);
  } catch (e) {}
  function nameWish13204(body) {
    var pat = String(dlNamePat || "").trim();
    if (!pat) return;
    body.namepattern = pat;
    if (dlNames13204.length) body.taken = dlNames13204.slice(0, 60);
  }
  function nameKept13204(name) {
    if (!name) return;
    dlNames13204 = [name].concat(dlNames13204.filter(function (x) { return x.toLowerCase() !== name.toLowerCase(); })).slice(0, 60);
    try { localStorage.setItem("vp-dl-names", JSON.stringify(dlNames13204)); } catch (e) {}
  }
  (function () {
    var el = $("dlNamePat"), lab = $("dlNameLab"), hint = $("dlNameHint");
    if (!el) return;
    var paint = function () {
      if (lab) lab.textContent = T("Filename pattern");
      if (hint) hint.textContent = T("Leave it empty to use the video's title. {title}, {site} and {date} are filled in.");
      if (document.activeElement !== el) el.value = dlNamePat;
      el.setAttribute("aria-label", T("Filename pattern"));
    };
    el.addEventListener("input", function () { dlNamePat = el.value.slice(0, 120); try { localStorage.setItem("vp-dl-name", dlNamePat); } catch (e) {} });
    paint();
    (window.__relang = window.__relang || []).push(paint);
    window.addEventListener("storage", function (e) { if (e.key !== "vp-dl-name" && e.key !== null) return; dlNamePat = (e.key === null ? "" : (e.newValue || "")).slice(0, 120); paint(); });
  })();
  // Round 13234 (downloader): title and artist tags. A converted download arrived with neither, so a folder of saved audio read
  // in a player as a list of file names. The flag is kept on this device, sent with both download paths, and the server writes
  // the tags from the answer it already has. Off by default, so a file is exactly what it was unless a person asks.
  var dlTags13234 = false;
  try { dlTags13234 = localStorage.getItem("vp-dl-tags") === "1"; } catch (e) {}
  (function () {
    var box = $("dlTagsBox"), lab = $("dlTagsT");
    if (!box) return;
    var paint = function () {
      if (lab) lab.textContent = T("Write title and artist tags");
      box.setAttribute("aria-label", T("Write title and artist tags"));
      box.checked = dlTags13234;
    };
    box.addEventListener("change", function () {
      dlTags13234 = !!box.checked;
      try { localStorage.setItem("vp-dl-tags", dlTags13234 ? "1" : "0"); } catch (e) {}
    });
    paint();
    (window.__relang = window.__relang || []).push(paint);
    window.addEventListener("storage", function (e) {
      if (e.key !== "vp-dl-tags" && e.key !== null) return;
      dlTags13234 = (e.key === null ? false : e.newValue === "1");
      paint();
    });
  })();
  // Round 13262 (downloader): what a pasted batch becomes. The bulk path had one checkbox - "Queue links as MP3 only" - which
  // is one special case of the choice a person with twenty links makes once. It is a select now, offering the four kinds the
  // card already has, and the checkbox is gone rather than sitting beside a select that says the same thing.
  var BULK_KINDS13262 = [
    ["video", "Video"],
    ["mp3", "MP3"],
    ["audio", "Audio file (no conversion)"],
    ["muted", "Video, no sound"]
  ];
  var bulkKind13262 = "video";
  try {
    var bk13262 = localStorage.getItem("vp-dl-bulkkind");
    if (bk13262 && BULK_KINDS13262.some(function (p) { return p[0] === bk13262; })) bulkKind13262 = bk13262;
    else {
      // the checkbox this replaces kept "1" or "0" under vp-dl-mp3; a device that chose MP3 keeps MP3, one that chose video
      // keeps video, and a device that never chose anything gets the default.
      var old13262 = localStorage.getItem("vp-dl-mp3");
      if (old13262 === "1") bulkKind13262 = "mp3";
    }
  } catch (e) {}
  (function () {
    var sel = $("dlBulkKind"), lab = $("dlBulkKindLab");
    if (!sel) return;
    var paint = function () {
      if (lab) lab.textContent = T("Queue links as");
      sel.setAttribute("aria-label", T("Queue links as"));
      sel.innerHTML = "";
      BULK_KINDS13262.forEach(function (p) {
        var o = document.createElement("option"); o.value = p[0]; o.textContent = T(p[1]); if (p[0] === bulkKind13262) o.selected = true;
        sel.appendChild(o);
      });
    };
    sel.addEventListener("change", function () {
      bulkKind13262 = sel.value;
      try { localStorage.setItem("vp-dl-bulkkind", bulkKind13262); } catch (e) {}
    });
    paint();
    (window.__relang = window.__relang || []).push(paint);
    window.addEventListener("storage", function (e) {
      if (e.key !== "vp-dl-bulkkind" && e.key !== null) return;
      var v = e.key === null ? "" : (e.newValue || "");
      bulkKind13262 = BULK_KINDS13262.some(function (p) { return p[0] === v; }) ? v : "video";
      paint();
    });
  })();
  // ---- Download queue ----
  var Q = [], DL_CAP = 20, qRun = false, qSeq = 0, qPaused11946 = false, qEl = $("dlQ"), qWrap = $("dlQWrap"), batchResults8873 = new Map(), qFailedLastBatch8873 = [];
  /* Round 16311 (downloader): a row joining the queue starts a new batch for the retry chip, so the failures that
     chip would retry are this batch's. The list used to be rebuilt whenever the queue looked idle, and it looks idle
     between two rows of one batch - before the later rows are even added. */
  function qAddRow16311(row) {
    /* A row added to an empty queue starts a new batch, so the failures the retry chip would take are this batch's.
       Rows added while the card still holds any are part of the same visible run and keep their failures. */
    if (!Q.length) qFailedLastBatch8873 = [];
    Q.push(row); return row;
  }
  // Round 12974 (w16): the queue's only live region was the card's batch line, so a person who cannot see the list heard
  // "Downloading 1 / 3" and then nothing until "1 finished, 1 failed." - four row state changes in between, and a removal
  // that said only that a denominator had changed. This region speaks the states a person can act on - a row starting,
  // a row reaching Finishing, finishing, failing, and being taken out of a running batch - and never the progress ticks,
  // which interrupt everything else the person is doing and say nothing they can use. Polite, not assertive: a download
  // queue is not an emergency.
  var qSrEl = null;
  // Round 13024 (w16): two of the queue's sentences are written as whole sentences, with a full stop, and round 12974 joined a
  // row's name to them with a colon - so a screen reader was told "Removed from the queue.: soundcloud.com" and "The
  // download failed.: soundcloud.com". Heard, that is a full stop followed by a colon. The name goes on after the sentence
  // with the sentence's own full stop taken off, in all three languages: Hindi ends on a danda, Gujarati and English on a
  // full stop. Nothing else about the sentence changes, and the strings themselves stay as they are because the card
  // prints them whole elsewhere.
  function qSrWith(sentence, name) {
    /* Round 10450 (w29): the line was composed once, in the language the card was built in, and the sr-only span kept it
       after a switch - measured with a queue running: the card answered in Hindi and Gujarati while the live region still
       read "Downloading Fixture clip". The sentence is kept as the key it came from, so a switch says it again in the new
       language instead of leaving the old one behind. */
    var sN = String(T(sentence) || "").replace(/[.\u0964]+$/, "");
    qSr(sN + ": " + name, function () { qSrWith(sentence, name); });
  }
  function qSr(msg, again) {
    if (!msg) return;
    if (!qSrEl || !qSrEl.isConnected) {
      qSrEl = document.getElementById("dlQSr");
      if (!qSrEl) {
        qSrEl = document.createElement("span");
        qSrEl.id = "dlQSr"; qSrEl.className = "sr-only";
        qSrEl.setAttribute("role", "status");
        qSrEl.setAttribute("aria-live", "polite");
        qSrEl.setAttribute("aria-atomic", "true");
        var host = document.getElementById("dlQ") || document.body;
        (host.parentNode || document.body).appendChild(qSrEl);
      }
    }
    qSrEl.textContent = msg;
    qSrAgain = typeof again === "function" ? again : null;
  }
  /* Round 10450 (w29): a language switch repaints the card, and the live region is part of the card. A line that still
     describes what is happening is said again in the new language; one that was a one-shot announcement has already been
     spoken, so it is cleared rather than left standing in a language the page no longer uses. */
  var qSrAgain = null;
  (window.__relang = window.__relang || []).push(function () {
    if (!qSrEl || !qSrEl.isConnected || !qSrEl.textContent) return;
    if (qSrAgain) qSrAgain(); else qSrEl.textContent = "";
  });
  // Round 13019 (w2): the row lives in app-1's TR_MSG with the rest of the dictionary now, so the sentence answers in
  // Hindi and Gujarati before this path has ever run. It used to be assigned here, on the way to the T() call, because a
  // top-level assign in this file threw "TR_MSG is not defined" on load.
  function qSrRemoved() {
    return T("Removed from the queue.");
  }
  function links(txt) { return ((txt || "").match(/https?:\/\/[^\s,]+/gi) || []).filter(function (v, i, a) { return a.indexOf(v) === i; }); }
  // Round 9309: the two doors disagreed about what a link is. The info button prepends https:// when the scheme is
  // missing, so "example.com/a.mp4" works one button away, while Queue links refused it as though nothing had been
  // pasted. The bulk path now reads a link the way the info path does - same prepend, same URL check - and keeps
  // only what passes it, so text that genuinely holds no link still gets the no-links sentence.
  function linkCandidates9309(txt) {
    var out = [], seen = {};
    (txt || "").split(/[\s,]+/).forEach(function (tok) {
      if (!tok) return;
      var u = tok;
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      var ok = false;
      try { var pu = new URL(u); ok = (pu.protocol === "http:" || pu.protocol === "https:") && pu.hostname.indexOf(".") > 0 && !/\s/.test(u); } catch (e) { ok = false; }
      if (!ok || seen[u]) return;
      seen[u] = 1; out.push(u);
    });
    return out;
  }
  urlIn.addEventListener("paste", function (e) {
    var t = e.clipboardData && e.clipboardData.getData("text"); if (!t || !/\s/.test(t.trim())) return;
    e.preventDefault(); t = t.replace(/\s+/g, " ").trim();
    urlIn.setRangeText(t, urlIn.selectionStart, urlIn.selectionEnd, "end");
  });
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } }
  // Round 8878: the server ages files from task creation, not from completion. The local
  // clock only changes the label; the file route answers whether this copy is still there.
  var saveAgeTimer8878 = 0, saveTTL8878 = 15 * 60 * 1000;
  function saveAgePaint8878() {
    clearTimeout(saveAgeTimer8878);
    var now = Date.now(), next = Infinity;
    Q.forEach(function (it) {
      if (it.status !== "done" || !it.started8878 || !it._saveAge8878) return;
      // Round 9138: the countdown runs from the last moment this row's file was known to be there, not only
      // from the task's creation. A Save check that comes back 200 proves the file alive, so the warning it
      // had already earned is a claim the row now knows is false - before this, a check that found the file
      // cleared nothing and the row went on saying the link may have expired over a Save that had just worked.
      var from = it.saveOk8878 || it.started8878;
      var left = from + saveTTL8878 - now;
      /* Round 13772 (lane 13): a row whose Save check came back gone kept the retention sentence, so one row told a person both
         "Save link is no longer available. Download again from this row." and "The server keeps each file for 15 minutes, so save
         it before then." The file is known gone, so the retention sentence is advice about something that is not there: the age
         line says nothing and the row's own state sentence is the only claim it makes. */
      it._saveAge8878.textContent = it.saveState8878 === "gone" ? "" : left <= 0 && (!it.saveState8878 || it.saveState8878 === "retry") ? " " + T("Save link may have expired. Open it to see.") : " " + T("The server keeps the last {n} files for 15 minutes, so save each one before then.").replace("{n}", String(DL_KEEP_N16215));
      if (left > 0) next = Math.min(next, left);
    });
    if (isFinite(next)) saveAgeTimer8878 = setTimeout(saveAgePaint8878, next);
  }
  window.addEventListener("focus", saveAgePaint8878);
  document.addEventListener("visibilitychange", saveAgePaint8878);
  /* Round 17210 (w29): the sentence under a finished row is written when the row is built, and a language chosen
     afterwards left it in English - measured: "The server keeps the last 8 files for 15 minutes, so save each one before
     then." in Hindi and in Gujarati while every other line of the card answered. The row is not rebuilt on a switch, so
     the line is repainted from the page it is on. */
  (window.__relang = window.__relang || []).push(function () {
    var keep8878 = String(DL_KEEP_N16215);
    var line8878 = " " + T("The server keeps the last {n} files for 15 minutes, so save each one before then.").replace("{n}", keep8878);
    Array.prototype.forEach.call(document.querySelectorAll("#dlQ .save-age8878"), function (n) { n.textContent = line8878; });
  });
  /* Round 13826 (lane 13): the check can now run without taking the file, so a row that has just finished asks the server
   whether the file is there before it offers Save. */
function saveQueued8878(it, checkOnly) {
    if (it.saveState8878 === "checking" || it.saveState8878 === "gone") return;
    var url = it.file, c = new AbortController(), timer = setTimeout(function () { c.abort(); }, 12000);
    // Round 13048 (w16): the queue says its row states out loud since 12974, but not the save link's. A person
    // who taps Save hears nothing while the app looks, and nothing when the answer is that the file is gone - the two
    // sentences that tell them what to do next lived only in the row's text. All three are states, not progress: the
    // check starting, the file being gone, and the app not being able to look.
    it.saveState8878 = "checking"; qRender(); qSr(T("Checking Save link…"));
    fetch(url, { method: "HEAD", cache: "no-store", redirect: "error", signal: c.signal }).then(function (response) {
      if (Q.indexOf(it) < 0 || it.file !== url) return;
      if (response.status === 404 || response.status === 410) { it.saveState8878 = "gone"; qSr(T("Save link is no longer available. Download again from this row.")); /* Round 13855 (w19): the card's result line was written when the batch ended, so it went on saying "The download
   finished." over a file this check has just found gone. The line is recomputed here, where the row's state changes. */
      try { queueResult9061(); } catch (eR) {} return; }
      if (!response.ok) throw new Error("Save link check failed");
      it.saveState8878 = "";
      it.saveOk8878 = Date.now();
      if (checkOnly) { qRender(); return; }
      // The browser's own downloader takes the file from the checked address, in a frame that is never
      // shown: the transfer streams instead of waiting for the whole file, and a file that disappears
      // now cannot put the server's error page in front of the person or replace this page.
      var frame = document.createElement("iframe");
      frame.hidden = true; frame.src = url; document.body.appendChild(frame);
      /* Round 15065 (downloader): the check announced itself to a screen reader when Save was pressed, and that
         was the last thing this region ever said - the check answered, the save started, and the line went
         on claiming a check was running. A save that starts says so. */
      qSr(T("Saving the file to your device."));
      setTimeout(function () { frame.remove(); }, 600000);
    }).catch(function () {
      if (Q.indexOf(it) >= 0 && it.file === url) { it.saveState8878 = "retry"; qSr(T("This app cannot look at the file on the server from here. Open the link to see whether it is still there.")); }
    }).finally(function () {
      clearTimeout(timer);
      if (Q.indexOf(it) >= 0 && it.file === url) qRender();
    });
  }
// Round 13688 (w17): the queue itself has been stored since round 922, but a finished row was not - it lived in memory
// only, so a finished row - the one that carries the Save link the free server keeps for fifteen minutes - vanished on the
// first reload, and with it the only route to a file that was still there. Finished rows are kept in a store now, with the moment the server answered, and rebuilt on load: the age
// label counts from that stored moment, so a reloaded row says how old it really is rather than looking fresh.
var DL_DONE_KEY8878 = "vp-dl-done.v1", DL_DONE_MAX8878 = 20;
/* Round 13837 (lane 13): the one place that says what a task's file field may be. The app prefixes API to it everywhere, so a
   path is the shape it expects; an absolute http(s) address is accepted as it comes, because the app can carry one, and
   anything else - empty, "/", a bare word, a space - is no file at all. Returns the address to use, or "" for none. */
/* Round 15053 (downloader): the card handed the finished file to the browser without asking for it first, so an address
   the server will not serve took the whole app away - measured on this card with a done answer whose file answered 404:
   no download arrived, and the browser put its own error page where the card had been, with nothing said anywhere. The
   queue row's Save chip was fixed for this in 12984 and the card's Download button was left with the hole. The file is
   asked for first, and only an answer of "it is there" hands it to the browser. A check that cannot run at all is not a
   file that is gone - 11810 measured that this app cannot always look at the server's files - so that answer saves. */
function oneThere14700(url) {
  var ctl = (typeof AbortController === "function" ? new AbortController() : null);
  var timer = setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } }, 12000);
  return fetch(url, { method: "HEAD", cache: "no-store", redirect: "error", signal: ctl ? ctl.signal : undefined })
    .then(function (r) { clearTimeout(timer); return !(r.status === 404 || r.status === 410); },
          function () { clearTimeout(timer); return true; });
}
function dlFile8878(f) {
  if (typeof f !== "string" || !f.trim() || /\s/.test(f)) return "";
  if (f.charAt(0) === "/" && f.length > 1) return API + f;
  if (/^https?:/i.test(f)) { try { new URL(f); return f; } catch (e) { return ""; } }
  return "";
}
function dlDoneSave8878(it) {
  try {
    var a = [];
    try { a = JSON.parse(localStorage.getItem(DL_DONE_KEY8878) || "[]"); } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    a = a.filter(function (x) { return x && x.file && x.file !== it.file; });
    var b = it.body || {};
    /* Round 17654 (downloader): the store kept the row, not the request that made its file - no type, no from/to, no
       format, no mux, no vformat, no tags. Round 17018 put the whole request in this row; Round 17007 rebuilt this bundle
       from a tree that predated it and the field went with it, so the guard that owns this line went red on the tip. The
       whole request travels with the row again. */
    a.push({ file: it.file, name: it.name || "", title: it.title || "", kind: b.kind || "", url: b.url || "", codec: b.codec || "", quality: b.quality || "", req: b,
      started8878: it.started8878 || Date.now(), saveOk8878: it.saveOk8878 || 0, at: Date.now() });
    localStorage.setItem(DL_DONE_KEY8878, JSON.stringify(a.slice(-DL_DONE_MAX8878)));
    it.notKept16252 = false;
    return true;
  } catch (e) {
    /* Round 16252 (w19): this write is the only record a finished row has, and its refusal was swallowed - the row said
       Done, the person reloaded, and the row that led to the file was gone while the server still held it. Measured on
       this tree with the store refusing the write (a full localStorage): the row said Done and nothing else, and after a
       reload the queue was empty. The row is told it was not kept, and says so beside its Save link, which still works
       for as long as the server keeps the file. The sentence is the app's own storage refusal, already translated, so no
       new vocabulary enters the dictionary. */
    it.notKept16252 = true;
    return false;
  }
}
function dlDoneForget8878(files) {
  /* Round 16264 (w19): "Clear finished" emptied the in-memory queue and offered Undo, but the store that a reload reads
     still held every row - measured with two stored rows: the click left the queue empty and vp-dl-done.v1 at 2, and one
     reload put both rows back. The clear now takes them out of the store as well, and refuses to claim a clear the store
     did not take, the way the rest of this app treats a write it could not make. */
  try {
    var a = [];
    try { a = JSON.parse(localStorage.getItem(DL_DONE_KEY8878) || "[]"); } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    var keep = a.filter(function (x) { return !x || files.indexOf(x.file) < 0; });
    localStorage.setItem(DL_DONE_KEY8878, JSON.stringify(keep));
    return true;
  } catch (e) { return false; }
}
function dlDoneRestore8878() {
  try {
    var a = JSON.parse(localStorage.getItem(DL_DONE_KEY8878) || "[]");
    if (!Array.isArray(a)) return;
    a.forEach(function (x) {
      // only a row the server finished comes back: an entry with no file, or one that says it is still running, is not
      // a finished row and must not be painted as one
      if (!x || typeof x.file !== "string" || !x.file || x.status === "running" || x.status === "failed") return;
      if (Q.some(function (q) { return q.file === x.file; })) return;
      Q.push({ id: ++qSeq, title: x.title || "", status: "done", file: x.file, name: x.name || "",
        /* Round 17654 (downloader): a row stored before this round has no request, so it gets one that at least carries the
           type the server dispatches on; a row stored since carries its own request back, range and format included. */
        body: (x.req && typeof x.req === "object") ? Object.assign({ type: "download" }, x.req) : { type: "download", kind: x.kind || "video", url: x.url || x.file, codec: x.codec || "", quality: x.quality || "" },
        started8878: x.started8878 || x.at || Date.now(), saveOk8878: x.saveOk8878 || 0 });
    });
  } catch (e) {}
}
dlDoneRestore8878();
/* Round 13826 (lane 13): a finished row comes back on the next visit, and it came back offering Save without anyone asking
   the server whether the file was still there - the half of this a person meets later, when the card is long gone. Every
   restored row takes the same check-only answer. */
try { Q.filter(function (it) { return it.status === "done" && it.file && !it.saveState8878; }).forEach(function (it) { saveQueued8878(it, true); }); } catch (e) {}
try { setTimeout(function () { qRender(); }, 0); } catch (e) {}
  function qRender() {
    // Round 12987 (w16): a state change rebuilt the whole list, and the rebuild threw the caret out of it. Measured with
    // three links queued and the third row's Remove control focused: one state change later document.activeElement was
    // BODY while that row was still on the page, and in a batch that happens every few seconds - the list was unusable
    // by keyboard while it ran. So the rows that did not change are kept as they are (their own nodes move into the new
    // list rather than being rebuilt), and the caret is put back by the row's own id and the control's kind, never by
    // position. A row whose own state changed is the only one whose nodes are new.
    var qFocusN = null, qActN = document.activeElement;
    if (qActN && qActN !== document.body && qEl.contains(qActN)) {
      var qLiN = qActN;
      while (qLiN && qLiN !== qEl && qLiN.__qid == null) qLiN = qLiN.parentNode;
      if (qLiN && qLiN.__qid != null) qFocusN = { id: qLiN.__qid, kind: qActN.getAttribute("data-qkind") || "",
        ix: Array.prototype.indexOf.call(qEl.children, qLiN) };
    }
    /* Round w30: a queue-head chip can go as well. Clear, Clear finished, Retry failed and Start are hidden by the same
       render that changes the list, and a control that becomes hidden does not keep the caret - it fell to BODY, the top
       of the document. The head is remembered here so the caret can be put back inside this card afterwards. */
    var qHeadActW30 = (qActN && qActN !== document.body && !qFocusN && qWrap && qWrap.contains(qActN)) ? qActN : null;
    var qKeptN = {};
    Array.prototype.forEach.call(qEl.children, function (li) { if (li.__qid != null) qKeptN[li.__qid] = li; });
    var qFragN = document.createDocumentFragment();
    var qPlaceN = function (it, li, sig) {
      var old = qKeptN[it.id];
      if (old && old.__qsig === sig) { delete qKeptN[it.id]; qFragN.appendChild(old); return; }
      li.__qid = it.id; li.__qsig = sig; qFragN.appendChild(li);
    };
    qWrap.hidden = !Q.length;
    Q.forEach(function (it) {
      var li = document.createElement("li");
      // Round 13574 (w19): a failed row says so, and the stylesheet lays that row out with its title on a line of its own.
      li.className = it.status === "error" ? "dl-q-item is-err" : "dl-q-item"; li.tabIndex = -1;
      var l = document.createElement("span"); l.className = "l";
      l.textContent = (it.body.kind === "mp3" ? (it.body.codec && it.body.codec !== "mp3" ? CODEC_LABEL[it.body.codec] + " - " : "MP3 " + (it.body.quality || "192") + "k - ") : it.body.kind === "audio" ? T("Audio - ") : it.body.kind === "muted" ? T("No sound - ") : T("Video - "));
      var qNm8878 = document.createElement("bdi"); qNm8878.dir = "auto"; qNm8878.textContent = it.title || hostOf(it.body.url); l.appendChild(qNm8878);
      var st = document.createElement("span"); st.className = "st";
      if (it.status === "waiting") st.textContent = T("Waiting");
      else if (it.status === "running") st.textContent = dlPct11950(it.progress, it);
      /* Round 16700 (downloader): a failed row had no line at all - it kept the row, its Retry chip and nothing else, so
         the reason the server gave was stored on the row (it.err) and never shown. It says it now. */
      else if (it.status === "error") st.textContent = T(it.err || "The download failed.");
      else if (it.status === "done") {
        it._saveAge8878 = null;
        if (it.saveState8878 === "gone") st.textContent = T("Save link is no longer available. Download again from this row.");
        else if (it.saveState8878 === "checking") st.textContent = T("Checking Save link…");
        else {
          var a = document.createElement("a"); a.href = it.file; a.download = it.name || ""; a.setAttribute("data-qkind", "save"); a.className = "chip"; a.style.display = "inline-flex"; a.style.alignItems = "center"; a.style.minHeight = "44px"; a.style.minWidth = "44px"; a.setAttribute("aria-label", T("Save") + " " + (it.name || it.title || "")); a.textContent = T("Save");
          // Round 13260 (downloader): the same sentence the card says, on the row, naming the extension the file actually arrived
          // as - so a batch that came back in another format is not silently another format.
          if (it.usedFallback13260) {
            var fx13260 = ((it.name || "").match(/\.[A-Za-z0-9]{1,5}$/) || [""])[0].replace(".", "").toUpperCase();
            var fb13260 = document.createElement("span"); fb13260.setAttribute("data-qkind", "fallback");
            fb13260.textContent = " " + T("That format was not available, so the file came as {f}.").replace("{f}", fx13260 || "another one");
            st.appendChild(fb13260);
          }
          // Round 11810 (w2): measured against the live server, /files/ sends no Access-Control-Allow-Origin, so a browser
          // cannot check the file from this page - the check failed every time and the click went nowhere with it.
          // The link is followed now, which is the one thing that works from here, and the check still runs beside it.
          // Round 12984 (worker 8): the Save link is the one control a person presses when a download has
          // already gone wrong, and it took the app away when it did: the handler checked the file and the anchor
          // then followed its own href, so a file the server had forgotten answered 404 with an HTML page and the
          // browser navigated to it - while the row saying "Save link is no longer available" was written in a page
          // already leaving. The check and the hidden iframe below are the whole save; the default action is the hole
          // the iframe exists to close.
          a.addEventListener("click", function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); saveQueued8878(it); }); st.appendChild(a);
          if (it.notKept16252) {
            var nk16252 = document.createElement("span"); nk16252.setAttribute("data-qkind", "notkept");
            nk16252.textContent = " " + T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.");
            st.appendChild(nk16252);
          }
          var age = document.createElement("span"); it._saveAge8878 = age; age.className = "save-age8878"; /* Round 16215 (downloader): the sentence promised every finished file a 15-minute Save link. The free server keeps the last 8 downloads and drops the oldest file as soon as a ninth arrives (server/app.py MAX_RETAINED), so in a batch of nine the first link is gone in minutes. The sentence names the limit it really has. */ age.textContent = " " + T("The server keeps the last {n} files for 15 minutes, so save each one before then.").replace("{n}", String(DL_KEEP_N16215)); st.appendChild(age);
          if (it.saveState8878 === "retry") st.appendChild(document.createTextNode(" " + T("This app cannot look at the file on the server from here. Open the link to see whether it is still there.")));
        }
      }
      else { st.className = "st err"; st.textContent = it.err ? T(it.err) : T("The download failed, and the free server did not say why. Try again, or try another link."); }
      it._st = st;
      var right = document.createElement("span"); right.className = "row"; right.style.gap = "8px"; right.appendChild(st);
      /* Round 16070 (downloader): one download, two rows - said on the row the server gave it to. */
      if (it.shared) {
        var sh = document.createElement("span"); sh.className = "st"; sh.setAttribute("data-qkind", "shared");
        sh.textContent = T("Same download as another row"); right.appendChild(sh);
      }
      /* Round 15570 (downloader): the row a cancel was pressed on says the cancel did not arrive, in the card's own words. */
      if (it.status === "running" && it.cancelFailed15570) {
        var cf15570 = document.createElement("span"); cf15570.className = "st err"; cf15570.setAttribute("data-qkind", "cancelfailed");
        cf15570.textContent = T("The cancel did not reach the server, so the download may still finish.");
        right.appendChild(cf15570);
      }
      if (it.itemsUnknown13968) {
        // Round 13968 (queue lane): a pasted link the app could not open is still queued, and this says the app never got to
        // look inside it - otherwise a link that holds twelve items reads exactly like a link that holds one.
        var unk13968 = document.createElement("span"); unk13968.className = "st";
        unk13968.textContent = T("items could not be checked"); right.appendChild(unk13968);
      }
      if (it.itemsWaiting13968) {
        /* A lookup that had not answered by the deadline is not a lookup that failed: nothing was checked, the free server is
           still waking. The row says what the card says for the same state, so the two never disagree. */
        var wait13968 = document.createElement("span"); wait13968.className = "st";
        /* Round 17213 (downloader): a pasted link whose lookup had not answered by the batch's own thirty-second deadline got the
           row above with the card's SIXTY-second sentence on it - and the flag was never cleared, so the row went on saying the
           server was still waking after it had answered and the file was finished. Measured at 2026-01-01 00:51-00:53 IST with a
           lookup that never answers and a download that does: at 30.6 s the row read "Video - vimeo.com / Downloading 0% / Still
           waking the free server - this is taking longer than a minute.", and with the download answered done the finished row read
           "Save ... Still waking the free server - this is taking longer than a minute. x". Thirty seconds is not longer than a
           minute, and a server that answered is not still waking. The row says what happened now, as a past event that stays true
           for as long as the row is on screen. */
        wait13968.textContent = T("The free server did not answer in thirty seconds, so the app never looked inside this link."); right.appendChild(wait13968);
      }
      if (it.itemsUnknown13968) {
        // Round 13975 (queue lane): that row had no way back. The only route to the items was to paste the link again, so the
        // row offers to open it once more, and says it is looking while it looks.
        if (it.checking13975) {
          var looking13975 = document.createElement("span"); looking13975.className = "st";
          looking13975.textContent = T("Checking the link again…"); right.appendChild(looking13975);
        } else {
          var chk13975 = document.createElement("button"); chk13975.className = "chip"; chk13975.type = "button";
          chk13975.setAttribute("data-qkind", "check"); chk13975.textContent = T("Check again");
          chk13975.setAttribute("aria-label", T("Open this link again and look for its items"));
          chk13975.addEventListener("click", function () { checkAgain13975(it); });
          right.appendChild(chk13975);
        }
      }
      if (it.status === "error") { var rb = document.createElement("button"); rb.className = "chip"; rb.type = "button"; rb.setAttribute("data-qkind", "retry"); rb.textContent = T("Retry"); rb.addEventListener("click", function () {
        /* Round 17241 (w15): a row that says the site blocked the free server is not a download to try again - the app's own
           rule (linkCodes1391) says these codes mean the link itself, so Retry asks about the link, the way the single
           download's Retry does. Measured: the old chip posted the same blocked link again. */
        if (linkCodes17241[it.code]) { urlIn.value = it.body.url; infoBtn.click(); return; }
        it.status = "waiting"; it.err = ""; qRender(); qNext(); }); right.appendChild(rb); }
      if (it.status === "done" && it.saveState8878 === "gone") {
        var again = document.createElement("button"); again.className = "chip"; again.type = "button"; again.setAttribute("data-qkind", "again"); again.textContent = T("Download again");
        again.addEventListener("click", function () {
        /* Round 16312 (w19): the row being restarted is still a finished row in the store a reload reads (vp-dl-done.v1,
           round 13688), so a reload after "Download again" painted the finished row back - with its dead Save link and
           no sign of the retry the person asked for. Measured with one stored row whose file answers 404: after the
           click the store still named the old file and a reload showed "Save link is no longer available" again. The
           old entry goes before the row is restarted, and a store that refuses stops the restart instead of leaving a
           finished row the next load brings back. */
        var oldFile16312 = it.file;
        if (oldFile16312 && !dlDoneForget8878([oldFile16312])) { statusEl.textContent = T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup."); return; }
        it.status = "waiting"; it.file = ""; it.saveState8878 = ""; if (!qNext()) qRender(); /* Round 10190 (w2): a finished row put back joins the list again, so the count is rewritten here too. */ if (qRun) queueLine9061(); }); right.appendChild(again);
      }
      // Round 14189 (downloader): a row that is running is the one row a person can be stuck with. The single card got its Cancel
      // in 14017; the queue - the path that runs several downloads and is where a person actually waits - had no control at all on
      // a running row, only an "x" on the rows that had not started. Measured: with two links queued and started, the running row
      // carried no buttons and pressing nothing was the only way to stop it. This sends the same DELETE the card sends, and the
      // row answers with the server's own cancelled code, so it says "You cancelled this download." and offers Retry like any
      // other failed row.
      if (it.status === "running" && it.taskId14189) {
        var cb14189 = document.createElement("button"); cb14189.className = "chip"; cb14189.type = "button";
        cb14189.setAttribute("data-qkind", "cancel"); cb14189.textContent = T("Cancel");
        cb14189.setAttribute("aria-label", T("Cancel the download"));
        cb14189.addEventListener("click", function () {
          var id = it.taskId14189;
          dlQCancel14189[id] = true;
          /* Round 15570 (downloader): the row swallowed this failure, so a Cancel that never arrived left the row saying
             "Downloading... 20%" and the person with no word at all about a tap that did nothing. The single card has said
             this since 14493; the queue says it on the row the tap was made on, and the Cancel chip stays to try again. */
          api("/tasks/" + encodeURIComponent(id), { method: "DELETE" }).then(function (r) {
            if (r && r.ok === false) throw new Error("http");
          }).catch(function () {
            it.cancelFailed15570 = true;
            qRender();
          });
        });
        right.appendChild(cb14189);
      }
      if (it.status !== "running") { var xb = document.createElement("button"); xb.className = "chip"; xb.type = "button"; xb.textContent = "x"; xb.setAttribute("data-qkind", "remove"); xb.setAttribute("aria-label", T("Remove from queue")); xb.addEventListener("click", function () { var wasRun12974 = qRun;
        /* Round 16281 (w19): a finished row taken out with its own x stayed in the store a reload reads (vp-dl-done.v1,
           round 13688), so the row came back on the next load - measured with two stored rows: after the click one row
           was painted and the store still read 2, and a reload painted both. The row is forgotten in the store first,
           and a store that refuses the write stops the removal instead of promising one the next load undoes. */
        var removedFile16281 = it.file;
        if ((it.status === "done" || it.status === "error") && removedFile16281 && !dlDoneForget8878([removedFile16281])) {
          statusEl.textContent = T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.");
          return;
        }
        Q = Q.filter(function (q) { return q !== it; }); qRender();
        // Round 12974 (w16): taking a row out of a running batch changed only the denominator in the batch line, so a
        // person who cannot see the list heard a number change and could not tell a row that finished from one that
        // failed from one that was taken away. Said plainly, in the app's words.
        if (wasRun12974) qSrWith(qSrRemoved(), it.title || hostOf(it.body.url)); /* Round 10190 (w2): the count grew with the list and never shrank - a waiting row removed while the queue ran left */ /* the card saying "Downloading 1 / 3" over two rows. Measured after the join fix of Round 10180. */ /* Round 16424 (lane w27): this chip removed a waiting row and then rebuilt the card line from the finished and
           failed counts alone, so a queue that still held a waiting row answered with the card opening sentence about
           YouTube links. Measured on the base: two rows restored, one removed, one still waiting, and the line read
           "YouTube links cannot be downloaded - play them in the player above...". The restored count follows the
           removal and the same sentence is said with the new number; with nothing waiting the empty sentence returns. */
        if (it.status === "waiting" && qCameBack922 > 0) qCameBack922--;
        if (qRun) queueLine9061();
        else if (qCameBack922 > 0) statusEl.textContent = qCameBack922 === 1 ? T("1 queued download came back and is waiting. Tap Start downloads.") : T("{n} queued downloads came back and are waiting. Tap Start downloads.").replace("{n}", qCameBack922);
        else queueResult9061(); }); right.appendChild(xb); }
      li.appendChild(l); li.appendChild(right);
      qPlaceN(it, li, [it.body.kind, it.title || "", it.status, it.status === "running" ? Math.min(99, Math.floor(it.progress || 0)) : "", it.err || "", it.saveState8878 || "", it.cancelFailed15570 ? "cancel-failed" : "", it.shared ? "shared" : ""].join("|"));
    });
    // The list is swapped in one go, and the caret is put back on the same row's same control. Moving a focused node out of
    // the document blurs it, which is why a row that was kept needs this as much as one that was rebuilt.
    qEl.innerHTML = "";
    qEl.appendChild(qFragN);
    if (qFocusN) {
      var qBackN = null;
      for (var qiN = 0; qiN < qEl.children.length && !qBackN; qiN++) {
        var qcN = qEl.children[qiN];
        if (qcN.__qid !== qFocusN.id) continue;
        var qCandsN = qcN.querySelectorAll("[data-qkind]");
        for (var qjN = 0; qjN < qCandsN.length; qjN++) {
          if (qCandsN[qjN].getAttribute("data-qkind") === qFocusN.kind) { qBackN = qCandsN[qjN]; break; }
        }
      }
      // Round 13038 (w16): 12987 put the caret back on the same control after a render. A control can also be gone -
      // the Remove chip of a row that starts downloading, the Retry chip of a row that is retried - and then the caret
      // fell to the page, so a person reading the queue with a keyboard lost their place in it the moment the row they
      // were on changed state. It goes to the row now: the row holds the caret, the region has already said what
      // changed, and the next Tab is the row's own controls rather than the top of the page.
      if (!qBackN) {
        for (var qk13038 = 0; qk13038 < qEl.children.length; qk13038++) {
          if (qEl.children[qk13038].__qid === qFocusN.id) { qBackN = qEl.children[qk13038]; break; }
        }
      }
      if (qBackN && qBackN !== document.activeElement) qBackN.focus();
    }
    saveAgePaint8878();
    qRetryRender();
    if (typeof qClearFinRender === "function") qClearFinRender();
    if (typeof qCopyRender === "function") qCopyRender();
    // Round 9311: the Save as text file chip beside Copy list was painted once at load and again on a language pass,
    // but never from the queue's own render - so at load the queue was empty, the chip was hidden, and it stayed
    // hidden however many links were queued. The feature was unreachable unless the person happened to switch
    // language. Copy list was wired in here; this is the same call it needed.
    if (typeof qTxtRender === "function") qTxtRender();
    /* Round w30: two ways the caret was left with nowhere to go - the row it was on was taken away (Remove, Clear,
       Clear finished, the batch drain), or the head chip it was on was hidden by this render. Either way it fell to
       BODY, so a person reading the queue with a keyboard was back at the top of the page and had to tab through the
       whole document to find the queue again. The caret now stays in the card: the row that took the removed row's
       place, else the queue's own heading, else the card's heading. Nothing here adds a tab stop. This runs after the
       head's own render, because that is what hides the chip the caret may be standing on. */
    var qLostW30 = !!(qActN && qActN !== document.body && (document.activeElement === document.body || !document.activeElement));
    if (qLostW30) {
      var qBackW30 = null;
      if (qFocusN && qEl.children.length) qBackW30 = qEl.children[Math.min(qFocusN.ix || 0, qEl.children.length - 1)];
      if (!qBackW30 && !qWrap.hidden) {
        var qHeadElW30 = document.getElementById("lhDlQ");
        if (qHeadElW30) { if (!qHeadElW30.hasAttribute("tabindex")) qHeadElW30.setAttribute("tabindex", "-1"); qBackW30 = qHeadElW30; }
      }
      if (!qBackW30) {
        var qCardW30 = document.getElementById("dlHeading");
        if (qCardW30) { if (!qCardW30.hasAttribute("tabindex")) qCardW30.setAttribute("tabindex", "-1"); qBackW30 = qCardW30; }
      }
      if (qBackW30) qBackW30.focus();
    }
    qSave922();
  }
  // Round 922: the queue lived only in memory, so a reload - or a phone dropping the tab - lost every item
  // still waiting, with nothing said. The rows come back as waiting ones and nothing starts by itself: the
  // server task ids they were given stop working fifteen minutes after their task, so re-attaching to them
  // would put a row on screen that cannot do what it says. Only rows that had not finished are kept.
  var qKey922 = "vp-dl-queue.v1", qCameBack922 = 0;
  function qSave922() {
    var keep = [];
    try {
      keep = Q.filter(function (it) { return it.status === "waiting" || it.status === "running" || it.status === "error"; })
        .map(function (it) { return { body: it.body, title: it.title || "", err: it.status === "error" ? (it.err || "") : "" }; });
      if (keep.length) localStorage.setItem(qKey922, JSON.stringify(keep));
      else localStorage.removeItem(qKey922);
    } catch (e922) {
      // Round 9290: a refused write here lost the whole waiting batch on the next reload and said nothing. The
      // card is one entry; this is the work the person set up, and they find out when they come back to a page
      // that no longer has it. The app's own storage warning now says so at the moment the write is refused -
      // but only when there was something to keep, because a refused removal of an empty store loses nothing.
      // Round 9306: a refused removal is not nothing. The old rows stay in the store, so the next reload brings
      // back a queue the person had just cleared - the removal looked done on screen and came undone on the next
      // open. 9294 warned only when there was something to keep; this asks the store what is actually there.
      var stillThere9306 = false;
      try { stillThere9306 = localStorage.getItem(qKey922) !== null; } catch (eG9306) { stillThere9306 = false; }
      if (keep.length || stillThere9306) { try { if (typeof window.vpStorageWarn475 === "function") window.vpStorageWarn475(); } catch (eW9290) {} }
    }
    // Round 923: the came-back sentence describes rows that are still waiting, so it goes when they do -
    // otherwise a person who removes them all is still told they are waiting.
    if (!keep.length && qCameBack922) { qCameBack922 = 0; if (!busy && !errEl.textContent) statusEl.textContent = T(DEF_DL_STATUS); }
  }
  function qRestore922() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(qKey922) || "null"); } catch (eR922) { saved = null; }
    if (!saved || !saved.length) return;
    /* Round 16732 (downloader): restoreAll16732 - every row the store holds comes back, not only the one that finished.
       Measured at 390x844: a batch of three ended "1 finished, 2 failed.", the store held all three (the two failures with
       their reasons), and a reload brought back the finished row alone - this returned early because the card had already
       put its finished download in the list, so the two failures the person could have retried were gone with nothing said. */
    var came16732 = 0;
    saved.forEach(function (row) {
      if (!row || !row.body || typeof row.body !== "object" || !row.body.url) return;
      /* the same link twice is one row, so a row already on screen is not added again */
      for (var i16732 = 0; i16732 < Q.length; i16732++) { if (Q[i16732] && Q[i16732].body && Q[i16732].body.url === row.body.url) return; }
      if (row.err) { qAddRow16311({ id: ++qSeq, body: row.body, title: row.title || "", status: "error", progress: 0, err: row.err }); return; }
      came16732++;
      qAddRow16311({ id: ++qSeq, body: row.body, title: row.title || "", status: "waiting", progress: 0 });
    });
    if (!Q.length) return;
    qRender();
    // The count is the useful part: "restored" alone leaves a person counting rows to know what happened. The
    // flag keeps the line repaintable, because the downloader's own language pass writes the default sentence
    // over it whenever the box is closed - which is exactly the state a restore lands in.
    /* Round 16732 (downloader): the count is the rows that came back waiting, not every row on screen - a row that came
       back failed is not waiting for a start, and a row the card already held never came back at all. */
    qCameBack922 = came16732;
    if (came16732) statusEl.textContent = (qCameBack922 === 1 ? T("1 queued download came back and is waiting. Tap Start downloads.") : T("{n} queued downloads came back and are waiting. Tap Start downloads.")).replace("{n}", qCameBack922);
  }
  // Round 13975 (queue lane): a pasted link the app could not open sat in the queue with "items could not be checked" and no
  // way back - the only route to its items was to paste the link again. The row opens it once more here: if it opens, the row
  // becomes its items, each with the index the server lists it under, in the same place in the queue; if it does not, the row
  // keeps saying its items are unchecked.
  function checkAgain13975(it) {
    if (!it || it.checking13975) return;
    it.checking13975 = true; qRender();
    runTask({ type: "info", url: it.body.url }, null, null).then(function (s) {
      it.checking13975 = false;
      var r = (s && s.result) || {}, items = (r.items || []).slice(0, 20);
      if (items.length > 1) {
        var at13975 = Q.indexOf(it);
        if (at13975 < 0) { qRender(); return; }
        // The row keeps the download it already started, and that download is this link's first item - so the index is
        // written on it rather than left to the server's default. The rest of the items join it, in order, after it.
        it.body.item = 0; it.title = (items[0] && items[0].title) || it.title || r.title || ""; it.itemsUnknown13968 = false;
        var made13975 = [], leftOut13975 = 0;
        items.slice(1).forEach(function (x, k) {
          var i = k + 1;
          if (Q.length + made13975.length >= DL_CAP) { leftOut13975++; return; }
          var b13975 = { type: "download", url: it.body.url, kind: it.body.kind, item: i };
          ["quality", "codec", "format", "mux", "name", "tags", "from", "to"].forEach(function (k) {
            if (it.body[k] !== undefined) b13975[k] = it.body[k];
          });
          made13975.push({ id: ++qSeq, body: b13975, title: (x && x.title) || r.title || "", status: "waiting", progress: 0 });
        });
        Q.splice.apply(Q, [at13975 + 1, 0].concat(made13975));
        if (leftOut13975) showErr(T("The queue is full ({n} items). Remove an item to make room.").replace("{n}", DL_CAP));
        else toast(T("This link holds {n} items - each one is in the queue now.").replace("{n}", String(items.length)));
        qRender(); qNext();
      } else {
        it.title = r.title || it.title; it.itemsUnknown13968 = false;
        toast(T("This link holds one item."));
        qRender();
      }
    }).catch(function () {
      it.checking13975 = false;
      toast(T("The link could not be opened again. Its items are still unchecked."));
      qRender();
    });
  }
  /* The queue is full: one sentence for every path that meets the cap, so an add and a batch press cannot say different things. */
  function qFullMsg() {
    return Q.some(function (q) { return q.status === "done" || q.status === "error"; }) ? T("The queue is full ({n} items). Clear finished items first.").replace("{n}", DL_CAP) : T("The queue is full ({n} items). Remove an item to make room.").replace("{n}", DL_CAP);
  }
  function qAdd(body, title, deferPaint) {
    /* Round 8261: this sentence named "Clear finished items first", and that chip is hidden whenever nothing is finished
       (qClearFinRender) - which is the ordinary way a queue of twenty gets there, since twenty pending items are the
       common shape. It names a control that exists in the state it is printed in. */
    if (Q.length >= DL_CAP) { showErr(qFullMsg()); return false; }
    qAddRow16311({ id: ++qSeq, body: body, title: title, status: "waiting", progress: 0 });
    if (!deferPaint && !qNext()) qRender();
    // Round 10180 (w2): the card's count is written when a row starts, so a row that joined a running queue left the
    // line saying "Downloading 1 / 1" while the list under it held two rows and the second read "Waiting" - measured
    // at 7 s and again at 63 s on a held start request. The count is a fact about the list, so it is rewritten when
    // the list grows; qNext has already written it correctly when this row started something.
    if (qRun) queueLine9061();
    return true;
  }
  // Round 9061: the card's status line belongs to the interactive flow, so while the queue ran it still showed the last
  // interactive result - typically "Done! Your download will start: ..." from the row that had just finished - over a row
  // that said "Downloading 45%". The queue now owns the line while it runs and says where it is in the list, which the
  // interactive line never does, so the two can never say opposite things at the same moment; when the list drains the
  // line says the queue's own result, using the same two sentences the drained-queue notification already uses.
  function queuePos9061() {
    // Round 12959 (worker 8): at counted the running row's index in the whole list, so a finished row ahead of it made
    // the line read "Downloading 2 / 2" over a row that said 40% - the header claimed the batch was on its last item
    // while an item was still downloading. at is the running row's place among the rows still to do; total stays the
    // list's own length, which is what 10180 fixed when a row joined a running queue and the line did not grow.
    var at = 0, total = Q.length, left = 0;
    for (var i = 0; i < Q.length; i++) {
      if (Q[i].status === "done" || Q[i].status === "error") continue;
      left++;
      if (Q[i].status === "running") at = left;
    }
    return { at: at, total: total };
  }
  function queueLine9061() {
    /* Round 14610 (w6): the running row says the free server has not answered yet ("Waking up the free server...") while this line
       above it said "Downloading 1 / 1" - two surfaces, one state, two claims, and the line is the one that is wrong. The line reads
       the running row's own waking state now and repeats the row's sentence, and the first progress report gives the line back. */
    for (var w = 0; w < Q.length; w++) {
      if (Q[w].status === "running" && Q[w].wake14610) { statusEl.textContent = T(Q[w].wake14610 === "late" ? "Still waking the free server - this is taking longer than a minute." : "Waking up the free server. This can take up to a minute, please wait."); return; }
    }
    var p = queuePos9061();
    if (!p.at) return;
    statusEl.textContent = T("Downloading ") + p.at + " / " + p.total;
  }
  function queueResult9061() {
    var done = 0, failed = 0, gone = 0;
    /* Round 13855 (w19): a finished task whose file the Save check found gone is not a finished download. The row
       says so and the card, one line above, still said "The download finished." - measured with the file answering 404. */
    for (var i = 0; i < Q.length; i++) { if (Q[i].status === "done") { done++; if (Q[i].saveState8878 === "gone") gone++; } else if (Q[i].status === "error") failed++; }
    // Round 13726 (w17): the result line counts the rows in the queue, and it was written once when the batch ended.
    // Removing a row afterwards left the sentence naming a row that was no longer there - measured with two downloads, one
    // finished and one refused: the failed row's own Remove chip took the row away, the Retry chip went with it, and the
    // line still read "1 finished, 1 failed." The remove handler recomputes the line now, and when nothing is left to
    // count the card goes back to its own empty sentence rather than keeping a total about rows that are gone.
    if (!done && !failed) { statusEl.textContent = T(DEF_DL_STATUS); return; }
    // Round 9312a: a batch where every row failed printed "0 finished, 2 failed" - a zero where a result belongs,
    // and a count that drags the wrong plural along in Hindi and Gujarati. Nothing finished is a state, so it is
    // named as one, with a singular sentence of its own because "All 1 downloads failed" is not English. The failed
    // count stays, because that is what the person has to act on.
    /* Round w30: the card speaks for the batch, the row speaks for its own file. A finished task whose Save link the
       check found gone is not a file that arrived, so the batch counts what arrived - and the per-file sentence stays
       with the row that owns it instead of being repeated here. When nothing arrived and nothing failed, the rows have
       already said why, so the card says nothing rather than claiming a batch that did not land. */
    var arrivedW30 = done - gone;
    if (!failed && !arrivedW30) { statusEl.textContent = ""; return; }
    statusEl.textContent = failed
      // Round 10300 (w2): the mixed sentence is a plural in Hindi and Gujarati, so a batch of one finished and one
      // failed read "1 पूरे हुए, 1 नहीं हुआ." - a plural verb on a count of one. English past participles do not
      // inflect, which is why the English row never showed it. This pair gets its own sentence in all three
      // languages, the way Round 9312a gave "All 1 downloads failed." its singular; every other combination keeps
      // the plural row. Measured on the card in each language before and after.
      ? (done ? (done === 1 && failed === 1 ? T("1 finished, 1 failed.") : T("{done} finished, {failed} failed.").replace("{done}", done).replace("{failed}", failed))
        : failed === 1 ? T("The download failed.") : T("All {failed} downloads failed.").replace("{failed}", failed))
      // Round 10200 (w2): the failure side has had a singular since Round 9312a - one failed download says "The
      // download failed." rather than "All 1 downloads failed." - and the success side never did, so a single
      // queued download that finished left the card reading "1 downloads finished.": a plural on a count of one,
      // in all three languages, because the Hindi and Gujarati rows are plurals too. The singular is its own
      // sentence, with its own rows, and it is used when the batch is exactly one.
      : arrivedW30 === 1 ? T("The download finished.") : T("{done} downloads finished.").replace("{done}", arrivedW30);
  }
  // Round 11950 (w2): the server counts one stream and then merges, so its progress can pass 100 while the file is still
// being packed. The card printed that number as it came - measured at 130, a person read "Downloading 130%".
function dlPct11950(p, it) {
  /* Round 14465 (downloader): the queue draws its rows from a number alone, so a batch row said "Downloading 90%" while the
     server was converting - the same lie Round 14419 took off the card, still told on the rows. A row whose task is converting
     says so; a server with no phase keeps its number. */
  /* Round 14490 (downloader): the row says the trim too - the queue draws its text from this function, so without it a
     trimmed batch still read "Downloading 90%" while the server was cutting. */
  if (it && it.phase === "trim") return T("Trimming the clip...");
  if (it && it.phase === "convert") {
    var want = String((it.body && it.body.vformat) || "").toUpperCase();
    return want ? T("Converting to {f}...").replace("{f}", want) : T("Converting the file...");
  }
  var n = Math.floor(Number(p) || 0);
  if (n < 0) n = 0;
  if (n >= 100) return T("Finishing - the server is packing the file.");
  return T("Downloading ") + n + "%";
}

function qNext() {
    if (qRun) return;
    var it = null; for (var i = 0; i < Q.length; i++) if (Q[i].status === "waiting") { it = Q[i]; break; }
    if (!it) return;
    // Round 923: the queue is moving again, so nothing is waiting to be started and the came-back sentence
    // must not come back on the next language pass.
    qCameBack922 = 0;
    qRun = true; it.status = "running"; it.progress = 0; qRender(); queueLine9061();
    // Round 12974 (w16): the row that just started is said, because the batch line only says a number.
    qSr(T("Downloading ") + (it.title || hostOf(it.body.url)));
    // Round 10160 (w2): this row said "Downloading 0%" from the moment it started, before its start request had been
    // answered - the card's Download button had the same fault and Round 10130 gave it the two waking lines. Measured
    // with a start request that never answers: at 0 s, 7 s and 63 s the row still read "Downloading 0%", and the row's
    // own onWake only fires after a failed start request, so a cold server had no line here at all. The same two lines
    // now go on the row as plain text, and the first progress report gives the row back.
    var clearWakeQ = (function (el) {
      if (!el) return function () {};
      // Round 13054 (w16): the two wake lines are the card's answer to a cold free server - round 10160 put them on the
      // row so a person is not left with "Downloading 0%" for a minute - and they were written only into the row's text, so
      // a person who cannot see the list was left with exactly the silence those lines exist to break. Both are said now,
      // once each, when they appear on the row.
      var w6 = setTimeout(function () { if (it.status === "running" && el.isConnected) { el.textContent = T("Waking up the free server. This can take up to a minute, please wait."); qSr(T("Waking up the free server. This can take up to a minute, please wait.")); it.wake14610 = "wake"; queueLine9061(); } }, 6000);
      var w60 = setTimeout(function () { if (it.status === "running" && el.isConnected) { el.textContent = T("Still waking the free server - this is taking longer than a minute."); qSr(T("Still waking the free server - this is taking longer than a minute.")); it.wake14610 = "late"; queueLine9061(); } }, 60000);
      return function () { clearTimeout(w6); clearTimeout(w60); };
    })(it._st);
    // Round 204 fix: progress ticks rebuilt the whole queue list many times a second - churning
    // the DOM, dropping keyboard focus and re-reading every row to screen-reader users. Now only
    // the running row's status text updates between full renders (state changes still render fully).
    var held13970 = dlTaskRead13970();
    /* Round 16452 (w15): a record the page already holds for this same link is the task the card is finishing
       after a reload - overwriting it here dropped its id before the start could see it. */
    dlTaskSave13970(held13970 && held13970.url === ((it.body && it.body.url) || "") ? held13970 : { body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", title: it.title || "", started: Date.now() });
    runTask(it.body, function (p, st) { clearWakeQ(); if (it.wake14610) { it.wake14610 = ""; queueLine9061(); } it.progress = p; it.phase = st && st.phase; if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = it.resumed13970 ? (T("Finishing the download you started before the page reloaded...") + " " + p + "%") : dlPct11950(p, it); else qRender();
      // Round 12974 (w16): Finishing is a state, not a progress tick - it is said once for this row and never again, and
      // the ticks either side of it stay silent.
      if (p >= 100 && !it.saidFin12974) { it.saidFin12974 = 1; qSr(T("Finishing - the server is packing the file.")); } }, function () { if (it._st && it._st.isConnected) dlWakeMsg(it._st, true); }, function () { it.started8878 = Date.now(); it.saveOk8878 = 0; }, function (ahead) {
      // Round 13956 (queue lane): the row says it is in the server's line, and how many downloads are ahead of it.
      if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = ahead > 0
        ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");
    }, function (id, ans) {
      it.taskId14189 = id;
      /* Round 16527 (w15): the Cancel chip is drawn only when the list is rendered, and a running row is updated one progress
         tick at a time - so a download that started after the last render offered no way to stop it until something else
         repainted the list. The row gets its Cancel chip the moment the server names the task. */
      if (it._st && it._st.isConnected && it._st.parentNode && it.status === "running" && !it._st.parentNode.querySelector('[data-qkind="cancel"]')) {
        var cbq15 = document.createElement("button"); cbq15.className = "chip"; cbq15.type = "button";
        cbq15.setAttribute("data-qkind", "cancel"); cbq15.textContent = T("Cancel"); cbq15.setAttribute("aria-label", T("Cancel the download"));
        cbq15.addEventListener("click", function () {
          var qid = it.taskId14189; dlQCancel14189[qid] = true;
          api("/tasks/" + encodeURIComponent(qid), { method: "DELETE" }).then(function (r) {
            if (r && r.ok === false) throw new Error("http");
          }).catch(function () { it.cancelFailed15570 = true; qRender(); });
        });
        it._st.parentNode.appendChild(cbq15);
      }
      /* Round 16070 (downloader): the server reuses the running task for an identical request and says so with "reused": true.
         This card never read it, so a second row for the same link said "Downloading N%" over one download, and a Cancel on
         either row ended both - the other row then said "You cancelled this download." about a row nobody had touched. */
      var rec13970 = dlTaskRead13970() || { body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", title: it.title || "", started: Date.now() }; rec13970.id = id; dlTaskSave13970(rec13970); it._rec13970 = id;
      if (ans && ans.resumed) it.resumed13970 = true;
      if (ans && ans.reused) { it.shared = true; qRender(); }
    }).then(function (s) {
        /* Round 16976 (w29): the row that finished is done with its task; the record it left behind let the next start
           of the same link adopt a finished task instead of running one. */
        try { var rq13970 = dlTaskRead13970(); if (rq13970 && rq13970.id && rq13970.id === it._rec13970) dlTaskClear13970(); } catch (eQ13970) {}
      /* Round 13837 (lane 13): "done" with no file is not a download. Measured with the task answering done and file "":
         the card said "The download finished.", the row offered Save, and its address was the server root - the store kept
         that too, so the person had a finished download whose file was an HTML page. A done answer that names no path is
         the same failure the server already reports, so it takes that path and its existing sentence. */
      var file8878 = dlFile8878(s.file);
      if (!file8878) throw { code: "extract_failed" };
      clearWakeQ(); it.status = "done"; it.file = file8878; it.name = s.name; batchResults8873.set(it.id, "done"); if (!dlDoneSave8878(it)) qRender();
      /* Round 13826 (lane 13): a task that says done is not a file on the disk. The browser was handed the address and the
         card said "The download finished." without ever asking whether that address answers - measured with the file route
         answering 404: the card said finished and the row offered Save for a file the server did not have. The check the
         Save chip runs now runs here first, check-only: 404 and 410 mark the row gone, and every other answer (405, a refused
         connection, a host that will not answer HEAD) leaves the row exactly as it was, because unknown is not gone. */
      saveQueued8878(it, true);
      // Round 13260 (downloader): the answer says when the file is not the format that was asked for (round 13235). The single
      // download has said so since; a queued row threw the mark away, and a batch is where a substitution is most likely to
      // happen. Kept on the row so the render can say it, and so a repaint does not lose it.
      /* Round 14487 (downloader): the server sends captions only when the request asked for subtitles, and an empty list
         means the site had none in the language picked (Round 13940). The card's single download has said that out loud
         since; a queued row said nothing, so a batch saved the video without the caption the person picked and never
         mentioned it. The same sentence, from the same string - a batch says it once for each row that lost its caption. */
      if (Array.isArray(s.captions) && s.captions.length === 0) {
        toast(T("This site had no caption in that language - the video was saved without captions."));
      }
      it.usedFallback13260 = (s.used === "fallback");
      qSrWith("Done", it.name || it.title || hostOf(it.body.url));
      histAdd({ url: it.body.url, title: it.title || hostOf(it.body.url), kind: it.body.kind, t: Date.now() });
      // Round 12984 (worker 8): the same hole as the Save link, on the path almost everyone meets - a queued row
      // saved itself with a real anchor clicked straight at the server's file, so a file the server had forgotten
      // answered 404 with an HTML page and replaced the app. The hidden frame the manual Save uses does the same job
      // and cannot put an error page in front of the person.
      var frameAuto = document.createElement("iframe"); frameAuto.hidden = true; frameAuto.src = it.file; document.body.appendChild(frameAuto);
      setTimeout(function () { frameAuto.remove(); }, 600000);
    }).catch(function (e) {
      try { var rf13970 = dlTaskRead13970(); if (rf13970 && rf13970.id && rf13970.id === it._rec13970) dlTaskClear13970(); } catch (eF13970) {}
      clearWakeQ(); it.status = "error"; var c = e && e.code;
      qSrWith("The download failed.", it.title || hostOf(it.body.url));
      batchResults8873.set(it.id, "error");
      if (qFailedLastBatch8873.indexOf(it.id) < 0) qFailedLastBatch8873.push(it.id);
      it.err = ERR[c] || (c === "net" || e instanceof TypeError ? "Could not reach the server." : "The download failed, and the free server did not say why. Try again, or try another link.");
      /* Round 17241 (w15): the code the server gave is kept on the row, so the row can tell a link that will not be fetched
         from a download that can simply be tried again. */
      it.code = c || "";
      // Round 11946 (w2): a pause is not this row's problem alone - measured today, three queued links became three
      // requests in seconds, each refused with rate_limited, because the queue started the next row immediately.
      if (c === "rate_limited") qPaused11946 = true;
    }).then(function () {
qRun = false; qRender();
      // Round 11946 (w2): a pause stops the queue instead of marching it into the same refusal; the remaining rows stay
      // waiting and the Start button resumes them.
      if (qPaused11946) {
        qPaused11946 = false;
        statusEl.textContent = T("The free server is asking for a pause. The rest of the queue is waiting.");
        return;
      }
      qNext(); if (!qRun) queueResult9061();
      // Round 355 new 1: the queue just went idle. If anything finished since the last idle
      // moment and the user turned the alert on, the main-closure chip posts one system
      // notification (it fires only while the page is in the background).
      if (!qRun) {
        // Round 8873: the panel retains old failures, but a batch alert describes just this run.
        // A retry in the same run supersedes that row's earlier result rather than counting twice.
        var done = 0, failed = 0;
        batchResults8873.forEach(function (result) { if (result === "done") done++; else failed++; });
        // Round 13557 (w19): the chip that retries failures keeps the ids of this run's failures, so it can retry those and
        // not a row that failed in an earlier run. batchResults8873 is cleared below, because the sentence describes one run.
        /* Round 16311 (downloader): the retry list is kept by the failure itself now, so an idle moment only ends the map
           the batch sentence is counted from - it does not rewrite which rows the retry chip will take. */
        batchResults8873.clear();
        // Round 9145: the result sentence lives inside the downloader card, so a person who shut the card while a
        // batch ran was told nothing when it finished - the line was written off screen and out of the accessibility
        // tree, and nothing else on the page said a word. Shut, the same sentence is said as a note; open, the line
        // already carries it and the note stays quiet so one result is not announced twice.
        if (done > 0 && !document.hidden) {
          var dlSec9145 = document.getElementById("dl");
          if (dlSec9145 && dlSec9145.classList.contains("sec-collapsed") && statusEl.textContent && typeof window.toast === "function") window.toast(statusEl.textContent);
        }
        if (done > 0 && window.__vpDlQDrained355) window.__vpDlQDrained355(done, failed);
      }
    });
    return true;
  }
  // Round 204 new: one chip retries every failed download at once - a cold-started free server
  // used to mean tapping Retry on each row of a failed batch.
  // Round 924: a restored batch says it is waiting, and until now nothing on the card could start it - the
  // only ways a row began were adding another item or retrying a failure. This chip is the control the sentence
  // names, and it is on screen exactly when there is a waiting row and nothing is running.
  var qRetryBtn = $("dlQRetry"), qStartBtn = $("dlQStart");
  function qStartRender924() {
    if (!qStartBtn) return;
    qStartBtn.hidden = qRun || !Q.some(function (q) { return q.status === "waiting"; });
    qStartBtn.textContent = T("Start downloads");
  }
  if (qStartBtn) qStartBtn.addEventListener("click", function () { qNext(); });
  function qRetryRender() { if (!qRetryBtn) return; var wasHiddenW16 = qRetryBtn.hidden; qRetryBtn.hidden = !Q.some(function (q) { return q.status === "error"; });
    // Round 13059 (w16): a download that fails makes the Retry failed chip appear in the queue head, and the chip said
    // nothing - a person who cannot see the list heard the failure and never learned the remedy had arrived. Said
    // once, when it appears, in the chip own words; nothing when it hides and nothing on the renders between.
    if (wasHiddenW16 && !qRetryBtn.hidden) qSr(T("Tap the Retry failed button to try again."));
    qRetryBtn.textContent = T("Retry failed"); qStartRender924(); qClearRender925(); }
  // Round 925: Clear was the one chip in the queue head that stayed on screen when it had nothing to take.
  // An empty queue offers nothing to clear, and Clear deliberately keeps running rows, so a queue whose only
  // row is running offers nothing either - pressing it there did nothing and said nothing. It follows the same
  // rule as Start, Retry, Clear finished, Copy list and Save as text file: on screen only when it can act.
  function qClearRender925() {
    var b = $("dlQClear"); if (!b) return;
    b.hidden = !Q.some(function (q) { return q.status !== "running"; });
  }
  // Round 214 new 1: "Clear finished" - Clear removed every waiting row too, and the queue is
  // capped at 20, so after a batch you had to tap x on each finished row to make room. This chip
  // drops only done/error rows, keeps waiting and running ones, and offers Undo like Clear does.
  var qClearFinBtn = $("dlQClearFin");
  function qClearFinRender() { if (!qClearFinBtn) return; qClearFinBtn.hidden = !Q.some(function (q) { return q.status === "done" || q.status === "error"; }); }
  if (qClearFinBtn) qClearFinBtn.addEventListener("click", function () {
    var snap = Q.slice();
    /* Round 16264 (w19): the rows being cleared are also the store's, so the store goes with them - and when it will not,
       the clear does not happen and the app's own storage refusal is what the card says. */
    var storeWas16264 = null;
    try { storeWas16264 = localStorage.getItem(DL_DONE_KEY8878); } catch (eS16264) { storeWas16264 = null; }
    var files16264 = Q.filter(function (q) { return q.status === "done" || q.status === "error"; }).map(function (q) { return q.file; }).filter(function (f) { return typeof f === "string" && f; });
    if (files16264.length && !dlDoneForget8878(files16264)) {
      statusEl.textContent = T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.");
      return;
    }
    Q = Q.filter(function (q) { return q.status !== "done" && q.status !== "error"; });
    qRender();
    // Round 13598 (w19): with the last row cleared the card kept the batch sentence - "1 finished, 1 failed." over a queue
    // that no longer holds either row - so the line described a batch nobody could see. An empty queue says what it says
    // when it is empty.
    if (!Q.length) statusEl.textContent = T(DEF_DL_STATUS);
    var n = snap.length - Q.length;
    // Round 9307: the note was assembled as a translated fragment plus a number, so Hindi and Gujarati got English
    // word order with the count glued on the end. It is one whole-sentence row with the number as a placeholder now,
    // the way the queue's own added-count row reads (worker 2's round 9604).
    /* Round 16186 (downloader): the note named both kinds every time, so clearing two rows that both failed said "Cleared 2
       finished and failed downloads." - a finished download nobody had. Measured on this tree with two failed rows. Each kind
       is counted now and the note names only what was there; a batch with one of each says one of each. */
    var nFin = snap.filter(function (q) { return q.status === "done"; }).length;
    var nErr = n - nFin;
    /* Round 16926 (downloader): clearLiveRegion16926 - the queue's live region kept the sentence the cleared rows had put
       there. Measured with one finished and one failed row: the clear emptied the queue and the region still said "Tap the
       Retry failed button to try again." over a card with no failed row and no Retry failed button. It says what the clear
       did now, the same sentence the toast carries. */
    var clearNote16926 = nFin && nErr
      ? T("Cleared {n} finished and {m} failed downloads.").replace("{n}", nFin).replace("{m}", nErr)
      : nErr
        ? T("Cleared {n} failed downloads.").replace("{n}", nErr)
        : T("Cleared {n} finished downloads.").replace("{n}", nFin);
    if (n) qSr(clearNote16926);
    if (n) window.vpToastUndo(
      clearNote16926,
      function () {
        Q = snap; qRender();
        /* Round 16264 (w19): the Undo says the finished downloads are back, so the store they are back in is restored
           too - the exact text it held, so a refusal to write it is the only thing that can leave them gone. */
        try { if (storeWas16264 === null) localStorage.removeItem(DL_DONE_KEY8878); else localStorage.setItem(DL_DONE_KEY8878, storeWas16264); } catch (eU16264) {}
      }, T("Finished downloads restored"));
  });
  (window.__relang = window.__relang || []).push(qClearFinRender);

  // Copy the download queue (round 219 new 3): the recent-downloads list had a Copy list
  // chip, but the live queue did not, so moving a waiting batch to another device (or noting
  // what is still coming) meant re-typing every link. The chip (shown only while the queue
  // holds something) copies the items numbered - title, MP3 marker and status, then the
  // link - through the shared hang-safe vpCopySafe helper, with the copy-tick feedback the
  // other Copy list chips give. Hindi and Gujarati text, What's new and feature finder included.
  var qCopyBtn = $("dlQCopyBtn");
  function qCopyRender() { if (qCopyBtn) { qCopyBtn.hidden = !Q.length; qCopyBtn.textContent = T("Copy list"); qCopyBtn.setAttribute("aria-label", T("Copy the download queue")); } }
  if (qCopyBtn) qCopyBtn.addEventListener("click", function () {
    if (!Q.length) { showErr(T("Nothing in the download queue yet.")); return; }
    var btn = this;
    var text = Q.map(function (it, i) {
      var tags = [];
      if (it.body && it.body.kind === "mp3") tags.push("MP3");
      if (it.status === "waiting") tags.push(T("Waiting"));
      else if (it.status === "running") tags.push(dlPct11950(it.progress, it));
      else if (it.status === "done") tags.push(T("Done"));
      else tags.push(T("Failed"));
      return (i + 1) + ". " + (it.title || hostOf(it.body.url)) + (tags.length ? " (" + tags.join(", ") + ")" : "") + "\n" + it.body.url;
    }).join("\n");
    vpCopySafe(text, function (ok) { if (ok && typeof copyTick === "function") copyTick(btn); toast(ok ? T("Download queue copied") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); });
  });
  (window.__relang = window.__relang || []).push(qCopyRender);
  qCopyRender();

  // Save the download queue as a text file (round 222 new 5): the live queue could be
  // copied to the clipboard, but keeping a waiting batch as a file (or moving it to a
  // machine whose clipboard you cannot reach) meant pasting somewhere first. One chip,
  // shown only while the queue holds something, saves the same numbered list - title, MP3
  // marker and status, then the link - straight to a video-player-downloads.txt download,
  // the same etiquette as the Watch later and notes text saves. Hindi and Gujarati text,
  // What's new (capped) and feature finder included.
  var qTxtBtn = $("dlQTxtBtn");
  function qTxtRender() { if (qTxtBtn) { qTxtBtn.hidden = !Q.length; qTxtBtn.textContent = T("Save as text file"); qTxtBtn.setAttribute("aria-label", T("Save the download queue as a text file")); } }
  if (qTxtBtn) qTxtBtn.addEventListener("click", function () {
    if (!Q.length) { showErr(T("Nothing in the download queue yet.")); return; }
    var text = Q.map(function (it, i) {
      var tags = [];
      if (it.body && it.body.kind === "mp3") tags.push("MP3");
      if (it.status === "waiting") tags.push(T("Waiting"));
      else if (it.status === "running") tags.push(dlPct11950(it.progress, it));
      else if (it.status === "done") tags.push(T("Done"));
      else tags.push(T("Failed"));
      return (i + 1) + ". " + (it.title || hostOf(it.body.url)) + (tags.length ? " (" + tags.join(", ") + ")" : "") + "\n" + it.body.url;
    }).join("\n") + "\n";
    try {
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "video-player-downloads.txt";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast(T("Download queue saved as a text file"));
    } catch (e) { window.toastFail9064(T("Could not save the text file. Try again.")); }
  });
  (window.__relang = window.__relang || []).push(qTxtRender);
  qTxtRender();
  if (qRetryBtn) qRetryBtn.addEventListener("click", function () {
    var n = 0;
    // Round 13557 (w19): this chip said "Retry failed" and retried every row that had ever failed, so a row from an earlier
    // run came back with a batch it was not part of. It retries the rows the last batch failed; when that set is empty - a
    // restored queue, or a failure that arrived outside a batch - it falls back to the error rows, which is what it did.
    var batchOnly8873 = qFailedLastBatch8873.slice();
    var linkOne17241 = null;
    Q.forEach(function (q) {
      if (q.status !== "error") return;
      if (batchOnly8873.length && batchOnly8873.indexOf(q.id) < 0) return;
      /* Round 17241 (w15): a row that failed for its link is not a download to start again - it goes back through the lookup
         instead, the same rule the row's own Retry follows. */
      if (linkCodes17241[q.code]) { if (!linkOne17241) linkOne17241 = q; return; }
      q.status = "waiting"; q.err = ""; q.progress = 0; n++;
    });
    if (n) qFailedLastBatch8873 = [];
    qRender();
    // Round 9302: this sentence was written to the status line and replaced in the same tick, because qNext hands
    // the line to the queue at once (9061) - so "Retrying 5 failed downloads." was never on screen. The count is what
    // the person wants after tapping the chip, so it goes where the queue taking the line cannot erase it.
    if (linkOne17241) { urlIn.value = linkOne17241.body.url; infoBtn.click(); }
    if (n) { toast(T(n === 1 ? "Retrying 1 failed download." : "Retrying {n} failed downloads.").replace("{n}", n)); qNext(); }
  });
  (window.__relang = window.__relang || []).push(qRetryRender);
  $("dlQClear").addEventListener("click", function () {
    var snap = Q.slice();
    Q = Q.filter(function (q) { return q.status === "running"; }); qRender();
    /* Round 16195 (downloader): Clear keeps the running rows, and the note said "Download queue cleared" over a queue that
       still held one - the row kept downloading under a sentence that said the queue was gone. Measured on this tree with a
       running row and a waiting row. The note counts what it took and says how many are still downloading. */
    var took16195 = snap.length - Q.length;
    if (took16195 > 0) window.vpToastUndo(
      (Q.length
        ? T("Cleared {n} downloads. {m} still downloading.").replace("{n}", took16195).replace("{m}", Q.length)
        : T("Download queue cleared")),
      function () { Q = snap; qRender(); }, T("Download queue restored"));
  });
  $("dlQAllBtn").addEventListener("click", function () {
    showErr(""); var ls = linkCandidates9309(urlIn.value), kind = bulkKind13262, added = 0, skipped = 0, dup14613 = 0, noPic686 = 0;
    /* Round 16372 (downloader): a pasted item that is not a link was dropped without a word - the status line then said
       "Downloading 1 / 2", which itself says there are two things, so the person believed both went in. Measured on this
       tree with "https://vimeo.com/1 notalink https://vimeo.com/2": two rows, no note at all. */
    var notLink16372 = (String(urlIn.value).match(/\S+/g) || []).filter(function (t) { return !/^https?:\/\//i.test(t); }).length;
    // Round 9308: one sentence answered two faults. An empty box and a box full of text with no link in it
    // both got "Paste one or more links first", which tells the second person to do what they already did.
    // The empty box keeps that sentence; text that holds no link is told what a link has to look like.
    if (!ls.length) return showErr(urlIn.value.trim() ? "No links in what you pasted. Each link has to start with https:// - separate several with a space." : "Paste one or more links first (separated by spaces).");
    /* Round 14586 (w6): with the queue at its cap the press spent the whole lookup - thirty seconds of silence - before the add it was
       always going to refuse said the queue was full. The cap is known when the press happens, so the press says it at once, in the same
       sentence the add uses, and never asks the free server about a link it has no room for. */
    if (Q.length >= DL_CAP) return showErr(qFullMsg());
    /* Round 16363 (w15): the press looks each link up before it queues a row, and a lookup that cannot leave the phone takes
       until the batch's own thirty-second deadline to give up - measured: sixteen to thirty-six seconds in which the card did
       not change at all, so the button read as dead. The card says it is looking, in the sentence the single-link flow already
       uses, and puts the line back when the batch ends. */
    var looking16349 = T("Looking up formats..."), statusBefore16349 = statusEl.textContent;
    statusEl.textContent = looking16349;
    // Round 13968 (queue lane): the bulk loop queued a link without opening it, so a link that holds twelve items put its
    // first item in the queue and dropped the other eleven without a word - no title, no index, no sentence. Each link is
    // opened first now, one at a time so the free server is not handed twenty lookups at once, and every item it holds takes
    // its own row with its own title and item index. A link that cannot be opened keeps the old single row, and says on that
    // row that the app never got to look inside it.
    function bulkBody13968(u, item) {
      var b = { type: "download", url: u, kind: kind };
      if (item !== null) b.item = item;
      if (kind === "mp3") { b.quality = mp3Q536; if (dlCodec !== "mp3") b.codec = dlCodec; }
      // Round 13261 (downloader): a pasted batch carries what the card carries - the filename pattern and the tags flag.
      nameWish13204(b); if (dlTags13234) b.tags = true;
      return b;
    }
    function bulkDone13968() {
      /* Round 16363 (w15): the batch is over - if nothing else has written the line since the press, the card goes back to
         what it said before it, so "Looking up formats..." never stays over a finished batch. */
      if (statusEl.textContent === looking16349) statusEl.textContent = statusBefore16349;
      /* Round 14977 (downloader): the skip the batch already knew about. A link whose answer holds no picture cannot
         make a video, so it is counted here rather than queued as a row that must fail. */
      if (noPic686) toast(T("Skipped {n} link(s) with no picture to save.").replace("{n}", noPic686));
      /* Round 16372 (downloader): the same note for the items that were never links - named, with a count, so a paste
         of three things cannot look like three downloads. */
      if (notLink16372) toast(T(notLink16372 === 1 ? "1 pasted item was skipped - it is not a link." : "{n} pasted items were skipped - they are not links.").replace("{n}", notLink16372));
      if (!added && skipped) toast(T(skipped === 1 ? "Nothing was added. Skipped 1 YouTube link (not downloadable)." : "Nothing was added. Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));
      else if (skipped && added) toast(T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));
      if (!qRun && added) statusEl.textContent = T("Added {n} to the queue.").replace("{n}", added) + (skipped ? " " + T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped) : "");
      if (added) { if (!qNext()) qRender(); warm(); }
    }
    /* Round 14613 (w6): the queue already holds a link the press is about to add, and the press added a second row for it without a word.
       One row per link: the loop skips a link the queue already holds, says so at once in the sentence the app already carries, and spends
       no lookup on it. A finished or failed row is not in the way - the same link may be downloaded again after it. */
    function qHas14613(u) {
      for (var i = 0; i < Q.length; i++) { if (Q[i].status === "done" || Q[i].status === "error") continue; if (Q[i].body && Q[i].body.url === u) return true; }
      return false;
    }
    function bulkNext13968() {
      var u = ls.shift();
      if (!u) { bulkDone13968(); return; }
      if (isYT(u)) { skipped++; bulkNext13968(); return; }
      if (qHas14613(u)) { dup14613++; showErr(T("That video is already in the queue.")); bulkNext13968(); return; }
      /* Measured with every request unable to leave the phone: the press was silent - the lookup never settled, so this
         loop never reached its own catch, no row was queued and nothing was said, while the two download buttons beside it
         explain what is missing. A lookup that has not answered in thirty seconds is treated as one that could not be
         opened: the row is queued the same way the failure path queues it, and the loop moves on. Thirty seconds is a
         deadline for a hung request, not a limit on a slow one - the free server may take a minute to wake, and the
         answer that arrives later still replaces nothing because the row already exists. */
      var settled13968 = false, deadline13968 = setTimeout(function () {
        if (settled13968) return; settled13968 = true;
        if (qAdd(bulkBody13968(u, null), "", true)) { added++; Q[Q.length - 1].itemsWaiting13968 = true; }
        bulkNext13968();
      }, 30000);
      runTask({ type: "info", url: u }, null, null).then(function (s) {
        if (settled13968) return; settled13968 = true; clearTimeout(deadline13968);
        var r = (s && s.result) || {}, items = (r.items || []).slice(0, 20);
        /* Round 14977 (downloader): the batch asked for a picture and this link has none. Round 14913 made the card read
           its own video buttons from the same answer (actionsFor686); the batch reads it too now, counts the skip and
           spends no row on a download the server could only refuse. */
        if (r.formats && kind !== "mp3" && kind !== "audio" && !actionsFor686(r).video) { noPic686++; bulkNext13968(); return; }
        if (items.length > 1) {
          items.forEach(function (it, i) { if (qAdd(bulkBody13968(u, i), (it && it.title) || r.title || "", true)) added++; });
        } else if (qAdd(bulkBody13968(u, null), r.title || "", true)) added++;
        bulkNext13968();
      }).catch(function () {
        if (settled13968) return; settled13968 = true; clearTimeout(deadline13968);
        if (qAdd(bulkBody13968(u, null), "", true)) { added++; Q[Q.length - 1].itemsUnknown13968 = true; }
        bulkNext13968();
      });
    }
    bulkNext13968();
    // Round 9304: the skipped count is the only place a person learns a pasted link was refused, and this sentence
    // went to a line the queue takes in the same tick (9061) whenever anything was added - and was not written at all
    // when the queue was already running. The skip count goes to a toast, which survives both. The line keeps the
    // all-skipped case, where nothing starts and it is the only thing on screen.
    // Round 9604 (w2): the count went in between two translated fragments, which is English word order - Hindi and
    // Gujarati put it elsewhere, so "Skipped 3 YouTube link(s)" read as "छोड़े 3 YouTube लिंक" and "Added 3 to the
    // queue" as "जोड़े गए 3 कतार में". Each sentence is now one row with {n} where the count goes, and the row decides
    // where that is in its own language.
    // Round 9312b: when every pasted link was refused the line said "Added 0 to the queue." - a number that tells
    // a person nothing they cannot see, and one that drags a plural with it in Hindi and Gujarati. Nothing added is
    // a state, so it is named as one, and it goes to a toast because the queue takes the status line in the same
    // tick whenever anything is added. The refused count is the news, so it stays, with a singular sentence of its
    // own - "Skipped 1 YouTube link(s)" is not what a person should have to read.
  });
  function qFromInfo(kind) {
    if (!info) return; showErr("");
    var from = parseT($("dlFrom").value), to = parseT($("dlTo").value);
    if (isNaN(from) || isNaN(to) || (from !== null && to !== null && to <= from)) return showErr(ERR.bad_range);
    var opt = fmtSel.options[fmtSel.selectedIndex], body = withItem({ type: "download", url: info.url, kind: kind });
    if (kind === "video" && opt.value !== "best") { body.format = opt.value; if (opt.dataset.mux === "1") body.mux = true; }
    if (kind === "mp3") { body.quality = mp3Q536; if (dlCodec !== "mp3") body.codec = dlCodec; }
    // Round 13943 (downloader): the captions asked for travel with the request. Only a video download can carry one - the
    // server refuses a caption on an audio-only request - so the choice is never sent where it would be refused.
    if (kind === "video") { capWish13943(body); mergeWish13954(body); vformatWish13964(body); }
    if (from !== null) body.from = from; if (to !== null) body.to = to;
    nameWish13204(body);
    if (dlTags13234) body.tags = true;
    if (qAdd(body, info.title)) { if (!qRun) statusEl.textContent = T("Added to the queue."); toast(T("Added to the queue.")); }
  }
  $("dlQVideoBtn").addEventListener("click", function () { qFromInfo("video"); });
  $("dlQMp3Btn").addEventListener("click", function () { qFromInfo("mp3"); });
  // Round 536 new 2: original-audio download. MP3 conversion re-encodes on the free
  // server, so a long mix can take minutes; "audio" keeps the site's own best audio track
  // with no conversion - much faster and untouched quality. The file keeps its real
  // extension (m4a/webm/opus), which phone players and this app's local player open, and
  // dlPlayBtn can play it back right after it finishes.
  // Round 13164 (downloader): the shape a person wants for a background loop or a clip they will lay their own sound
  // over - the same download with no audio track in the file. The server asks for the best video-only stream and strips
  // the audio where the site has none, so the saved file never carries a track that was not asked for.
  $("dlMutedBtn").addEventListener("click", function () { download("muted"); });
  $("dlQMutedBtn").addEventListener("click", function () { qFromInfo("muted"); });
  $("dlAudioBtn536").addEventListener("click", function () { download("audio"); });
  $("dlQAudioBtn536").addEventListener("click", function () { qFromInfo("audio"); });
  vBtn.addEventListener("click", function () { download("video"); });
  mBtn.addEventListener("click", function () { download("mp3"); });
})();

window.__vpBundlesOk9022=window.__vpBundlesOk9022||{};window.__vpBundlesOk9022["app-2"]=true;
