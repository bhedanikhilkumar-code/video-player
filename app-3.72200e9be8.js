window.__vpFinishedW6=window.__vpFinishedW6||function(t,dur){/* Round 17626 (w6): "finished" had four definitions in this app - the place store dropped a place at ten seconds from the end, the resume read a place above five, the shelf counted a place only below five from the end, and the end-of-file step called a file finished five seconds short. Measured on a 40 second clip: watched to 0:30, the place was deleted, so reloading offered no Continue for a file with ten seconds left. One rule now: a file is finished when the time left is at most max(5, min(10, 10% of the length)) - five seconds on a short clip, ten on a long one - and every place rule asks this one function. */if(typeof t!=="number"||!isFinite(t)||!isFinite(dur)||dur<=0)return false;var win=Math.max(5,Math.min(10,dur*0.10));return (dur-t)<=win;};
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
    function decodeAudioSafe345(dc, data, success, failure) { try { var pending = dc.decodeAudioData(data, success, failure); if (pending && typeof pending.catch === "function") pending.catch(function () {}); } catch (e) { failure(e); } }
  var file = $("lpFile"), vid = $("lpVideo"), ctl = $("lpCtl"), gain = $("lpGain"), gv = $("lpGainVal"), warn = $("lpWarn"), sp = $("lpSpeeds");
  // Round 3436 (worker 4): a file this browser cannot decode was accepted silently - the name appeared in the
  // card, the frame stayed blank and nothing told the person the file would never play. The failure is now
  // said out loud, in a status region so it is announced as well as shown, and it clears on the next file
  // that does load.
  var FILE_ERR_3436 = "This file could not be played. It may be damaged, or in a format this browser cannot open.";
  function showFileError3436(show) {
    var el = $("lpFileErr"); if (!el) return;
    /* Round 16932 (w31): while the picked file's bytes are unread this line is not the answer either - it says the file may
       be damaged or in a format this browser cannot open, next to a card saying the same thing in other words, before
       anything has looked at the bytes. The error is remembered and said once the sniff has answered.
       unsniffedSaysNothingTODAY */
    if (show && vid && /^blob:/i.test(vid.currentSrc || vid.getAttribute("src") || "") && vid.dataset.sniffed5548 !== (vid.currentSrc || vid.getAttribute("src") || "")) {{ vid.dataset.sniffErr5548 = "1"; return; }}
    // Round 3450 (worker 4): the message was written while the line was still hidden, so the text landed
    // outside the accessibility tree and a status region that is not live yet announces nothing. Show the
    // line first, then write into it.
    if (show) { el.hidden = false; window.lpSay3451("lpFileErr", FILE_ERR_3436); }
    else { window.lpSay3451("lpFileErr", ""); el.hidden = true; }
    if (window.__vpQueueFailMark7617) window.__vpQueueFailMark7617(!!show);
  }
  // Round 3451 (worker 4): the local card's status lines were written once, in whatever language was live at
  // that moment, so switching language left them in the old one - including the line that explains why a file
  // would not play and the jump-to-time complaint. Each line remembers the English key it is showing, and one
  // repaint hook rewrites whichever of them is up when the language changes.
  window.lpSay3451 = function (id, key, literal) {
    var el = document.getElementById(id); if (!el) return;
    if (literal != null) { el._k3451 = ""; el.textContent = literal; return; }
    if (key) { el._k3451 = key; el.textContent = typeof window.T === "function" ? window.T(key) : key; return; }
    el._k3451 = ""; el.textContent = "";
  };
  (window.__relang = window.__relang || []).push(function () {
    ["lpFileErr", "lpJumpMsg"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el._k3451) el.textContent = typeof window.T === "function" ? window.T(el._k3451) : el._k3451;
    });
  });
  if (vid) {
    // Round 8604: this region's sentence is about a file's format ("damaged, or in a format this browser
    // cannot open") - advice for a file the person chose. Round 5551 gave the status line link advice because
    // someone who opened a link did not encode it and cannot re-encode it, and this region went on saying the
    // file sentence underneath, so a link that played and then lost its transfer was told it could not be
    // played at all. A link's failure is said on the status line; a file keeps the advice it can act on.
    vid.addEventListener("error", function () {
      if (!vid.currentSrc) return;
      if (/^https?:/i.test(vid.currentSrc)) { showFileError3436(false); return; }
      // Round 8652: a file that played and then lost its bytes is not a file that could not be played. The browser
      // reports the same media error for a link that dropped and a file whose bytes went away, so the error cannot
      // tell them apart - the fact the player records can, and it decides here. The format line would deny playback
      // that already happened, one line above the line and card that say it stopped partway; the row keeps its mark.
      if (vid.dataset.hasplayed === "yes") { if (window.__vpQueueFailMark7617) window.__vpQueueFailMark7617(true); var el8652 = $("lpFileErr"); if (el8652) { window.lpSay3451("lpFileErr", ""); el8652.hidden = true; } return; }
      // Round 8671: a 0-byte file is not a guess. The element carries the size (5575) and 8660 already has the
      // sentence for this state, so this region stops guessing "damaged, or in a format this browser cannot open"
      // over a file the app knows is empty - the line under the picker was telling one story while the line and the
      // card above it told another, and the picker's story offered nothing the person could act on. The format
      // sentence stays for the file it is true of (8604 for links, 8652 for a file that played and lost its bytes).
      if (/^blob:/i.test(vid.currentSrc) && vid.dataset.fileSize5575 === "0" && window.__vpEmptyFileLine8660) {
        var elE8671 = $("lpFileErr");
        if (elE8671) { elE8671.hidden = false; window.lpSay3451("lpFileErr", window.__vpEmptyFileLine8660()); if (window.__vpWhenUndoArmed8660) window.__vpWhenUndoArmed8660(function (full8660) { window.lpSay3451("lpFileErr", full8660); }); }
        if (window.__vpQueueFailMark7617) window.__vpQueueFailMark7617(true);
        return;
      }
      showFileError3436(true);
    });
    vid.addEventListener("loadeddata", function () { showFileError3436(false); });
    vid.addEventListener("emptied", function () { showFileError3436(false); });
  }
  // Round 3438 (worker 4): with a local file playing, the dock's frame still said "Enter a link above to play
  // a video here" and the mini player had no title at all, so the one place that shows what is playing told the
  // person something untrue. Only that line and the now-playing title are touched; the dock's layout, the time
  // pill and everything the YouTube path owns are left exactly as they were.
  (function () {
    var phText = $("phText"), info = $("infoTitle");
    phText.dir = "auto"; // Round 9212 (worker 8): the line leads with the file name, so the name decides its direction.
    if (!vid || !phText) return;
    var basePh = phText.textContent, wrote = null, lastLine = "";
    // Past an hour the minutes column would run on past 60 ("120:00" for a two hour file), so an hour gets its
    // own column - the same shape as the app's other time text.
    function fmtSec3438(x) { x = Math.max(0, Math.floor(x || 0)); var h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), sec = x % 60; return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (sec < 10 ? "0" : "") + sec; }
    // With more than one file chosen, the app plays whichever row is active in its own queue, so the name has
    // to come from that row - reading the first file in the input named the wrong file after Next.
    function fileName3438() {
      var act = document.querySelector("#lpQueue button.chip.active");
      if (act && act.__vpQueueFile445) return act.__vpQueueFile445.name;
      var f = $("lpFile"); return (f && f.files && f.files.length) ? f.files[0].name : "";
    }
    function paintLocalDock3438() {
      var nm = fileName3438();
      var filesLeft = (function () { var f = $("lpFile"); return !!(f && f.files && f.files.length); })();
      // A YouTube video can be loaded while a local file is still open. The dock belongs to that video then, so
      // the local file stops writing to it - the same `seek.max > 1` test the dock's own time pill uses to know
      // a real video is loaded.
      /* Round 15008 (w16): the seek bar's length is not evidence about which source the dock belongs to - the local
         player drives the same bar, so a file's own 12 s made this true and the dock's name for the file was written and
         then wiped on the next video event. The app's own source flag says which player is the source, so that decides
         it, and the fallback below stays for the case where no flag was ever written. */
      var ytBusy = (function () {
        if (window.__vpSourceLocal12980 === true) return false;
        if (window.__vpIsPlaying && window.__vpIsPlaying()) return true;
        return !!(document.querySelector("#frameBox iframe")) && window.__vpSourceLocal12980 !== true;
      })();
      if (!filesLeft || !nm || ytBusy) {
        if (wrote !== null) {
          // The prompt is also written by the i18n pass, so it is read back through the same translator: a
          // language change while a file plays must not leave an English prompt under a Hindi page. basePh is
          // captured on the first write, not at load, for the same reason.
          // Only text this line itself wrote is put back: if the video path has already written its own line
          // there, wiping it would be the same lie in the other direction.
          if (lastLine && phText.textContent === lastLine) phText.textContent = prompt3438();
          if (info && info.textContent === wrote) info.textContent = "";
          wrote = null; lastLine = "";
        }
        return;
      }
      // Round 8860: the dock's line showed "0:12 / 10:59" only when the element knew its duration; on a file whose
      // length only the app knows it showed the name alone.
      var d = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null || 0;
      // A 60-character file name wrapped to three lines at 18px and pushed the frame's waveform row out of the
      // box, so the name is shortened in the middle - both ends still identify the file - and the full name
      // stays on the line as its title. The time always keeps its place at the end.
      // Round 9212 (worker 8): the shortening counts characters, not UTF-16 units, so an emoji is never cut in
      // half and a combining mark never loses the letter it sits on. The middle shape is round 8860's.
      function clip3438(s, head, tail) { var cp = Array.from(s), h = cp.slice(0, head), t = cp.slice(cp.length - tail), mk = function (ch) { return /^\p{M}$/u.test(ch); }; while (h.length && mk(h[h.length - 1])) h.pop(); while (t.length && mk(t[0])) t.shift(); return h.join("") + "\u2026" + t.join(""); }
      var shown = nm.length > 40 ? clip3438(nm, 24, 14) : nm;
      var line = d > 0 ? shown + " \u00b7 " + fmtSec3438(vid.currentTime) + " / " + fmtSec3438(d) : shown;
      if (line !== lastLine) { phText.textContent = line; phText.title = nm; lastLine = line; }
      if (info && info.textContent !== nm) info.textContent = nm;
      wrote = nm;
    }
    // The prompt this line puts back, per page language: the same three strings as the #phText row of the
    // language table, which is out of reach from here.
    var PH3438 = { en: "Enter a link above to play a video here", hi: "\u090a\u092a\u0930 \u0932\u093f\u0902\u0915 \u0921\u093e\u0932\u0947\u0902 \u0914\u0930 \u0935\u0940\u0921\u093f\u092f\u094b \u092f\u0939\u093e\u0902 \u091a\u0932\u093e\u090f\u0902", gu: "\u0a89\u0aaa\u0ab0 \u0ab2\u0abf\u0a82\u0a95 \u0aa8\u0abe\u0a96\u0acb \u0a85\u0aa8\u0ac7 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0a85\u0ab9\u0ac0\u0a82 \u0a9a\u0ab2\u0abe\u0ab5\u0acb" };
    function prompt3438() { return PH3438[document.documentElement.lang] || basePh || PH3438.en; }
    vid.addEventListener("loadedmetadata", paintLocalDock3438);
    vid.addEventListener("timeupdate", paintLocalDock3438);
    vid.addEventListener("play", paintLocalDock3438);
    vid.addEventListener("emptied", paintLocalDock3438);
    vid.addEventListener("error", paintLocalDock3438);
    document.addEventListener("vp-local-queue443", paintLocalDock3438);
    paintLocalDock3438();
  })();
  var ctx = null, node = null, curUrl = null, eqNodes = null, nightNode = null, panNode = null, monoNode = null, hallConv285 = null, hallWet285 = null, wideSplit287 = null, wideMerger287 = null, wideWet287 = null, vcutSplit300 = null, vcutMatrix300 = null, dbSplit302 = null, dbMatrix302 = null;
  var channelRouter543 = null, routeCompare543 = false, peakSoftener547 = null, soundCompare547 = null, crossfeed554 = null, crossfeedMode554 = "off", lowCut557 = null, lowCutMode557 = "off", polarity559 = null, polarityMode559 = "off", notch561 = null, notchMode561 = "off", highCut562 = null, highCutMode562 = "off", channelOffset567 = null, offsetMode567 = "off", bandAudition570 = null, bandMode570 = "off";
  // Round 8804: what a person hears at night is capped; where their slider sits is not. The chosen level stays on
  // the element and in the per-file memory, and the cap is a gain in this chain, so the panel's "30% (night cap)"
  // readout and the sound both come from window.__vpNightCap8477(). A cap that moves the slider would rewrite the
  // level they chose and their per-file memory with it, and they would have to put it back in the morning.
  var nightCapGain8477 = null;
  function nightCapWant8477() {
    var cap = (typeof window.__vpNightCap8477 === "function") ? window.__vpNightCap8477() : 0;
    var v = vid.volume || 0;
    if (!cap || v <= 0) return 1;
    return Math.min(1, (cap / 100) / v);
  }
  function applyNightCap8477() {
    var want = nightCapWant8477();
    if (want < 1 && !ctx && vid.currentSrc) ensureAudio();
    if (nightCapGain8477) { nightCapGain8477.gain.value = want; window.__vpNightCapNode8477 = nightCapGain8477; }
    window.__vpNightCapGain8477 = want;
    window.__vpNightCapCtx8477 = ctx ? ctx.state : "none";
    if (window.__vpNightPaint8477) window.__vpNightPaint8477();
  }
  vid.addEventListener("play", applyNightCap8477);
  vid.addEventListener("volumechange", applyNightCap8477);
  setInterval(applyNightCap8477, 30000);
  applyNightCap8477();
  function ensureAudio() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); var src = ctx.createMediaElementSource(vid);
    var fb = ctx.createBiquadFilter(); fb.type = "lowshelf"; fb.frequency.value = 200;
    var fm = ctx.createBiquadFilter(); fm.type = "peaking"; fm.frequency.value = 1000; fm.Q.value = 1;
    var ft = ctx.createBiquadFilter(); ft.type = "highshelf"; ft.frequency.value = 3200;
    node = ctx.createGain(); node.gain.value = gain.value / 100;
    var comp = ctx.createDynamicsCompressor();
    comp.knee.value = 20; comp.attack.value = 0.003; comp.release.value = 0.25;
    var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    channelRouter543 = window.VPChannelRouter543.create(ctx, src, routeCompare543 ? "stereo" : lp.channelRoute543);
    polarity559 = window.VPPolarity559.create(ctx, channelRouter543.output, polarityMode559);
    channelOffset567 = window.VPChannelOffset567.create(ctx, polarity559.output, offsetMode567);
    channelOffset567.output.connect(fb); fb.connect(fm); fm.connect(ft); ft.connect(comp);
    if (pan) { comp.connect(pan); pan.connect(node); } else { comp.connect(node); }
    // Round 204 new: the mono fold lives in the chain from the start - one gain node
    // flipped between one and two channels at runtime (two channels is a passthrough),
    // so toggling mono never needs the graph rebuilt.
    var monoN = ctx.createGain(); monoN.channelCountMode = "explicit"; monoN.channelCount = 2;
    node.connect(monoN);
    var delay276 = null, output276 = ctx.createGain(), soundMix547 = ctx.createGain();
    output276.gain.value = vid.paused ? 0 : 1;
    crossfeed554 = window.VPCrossfeed554.create(ctx, soundMix547, crossfeedMode554);
    lowCut557 = window.VPLowCut557.create(ctx, crossfeed554.output, lowCutMode557);
    notch561 = window.VPNotch561.create(ctx, lowCut557.output, notchMode561);
    highCut562 = window.VPHighCut562.create(ctx, notch561.output, highCutMode562);
    bandAudition570 = window.VPBandAudition570.create(ctx, highCut562.output, bandMode570);
    peakSoftener547 = window.VPPeakSoftener547.create(ctx, bandAudition570.output, lp.peak547);
    soundCompare547 = window.VPSoundCompare547.create(ctx, src, peakSoftener547.output);
    nightCapGain8477 = ctx.createGain();
    nightCapGain8477.gain.value = nightCapWant8477();
    window.__vpNightCapNode8477 = nightCapGain8477;
    soundCompare547.output.connect(output276); output276.connect(nightCapGain8477); nightCapGain8477.connect(ctx.destination); window.__lpOutput276 = output276;
    function flushDelay276() {
      if(delay276){try{monoN.disconnect(delay276);}catch(e){} try{if(vcutMatrix300)vcutMatrix300.disconnect(delay276);}catch(e){} try{if(dbMatrix302)dbMatrix302.disconnect(delay276);}catch(e){} try{delay276.disconnect();}catch(e){}}
      delay276=ctx.createDelay(2);delay276.delayTime.value=window.__vpDelayValue276?window.__vpDelayValue276()/1000:0;
      (lp.vcut&&vcutMatrix300?vcutMatrix300:(lp.dboost&&dbMatrix302?dbMatrix302:monoN)).connect(delay276);delay276.connect(soundMix547);window.__lpDelay276=delay276;
    }
    window.__lpFlushDelay276 = flushDelay276;
    function muteAndFlush276(){output276.gain.setValueAtTime(0,ctx.currentTime);flushDelay276();}
    function openOutput276(){
      var target=vid.paused||vid.seeking?0:1;
      // Round 283 new 5 (Soft pause): with the toggle on, resuming fades the sound back
      // in over about a third of a second instead of snapping on mid-note.
      if(target===1&&lp.soft){try{output276.gain.cancelScheduledValues(ctx.currentTime);output276.gain.setValueAtTime(Math.max(0.0001,output276.gain.value),ctx.currentTime);output276.gain.setTargetAtTime(1,ctx.currentTime,0.12);return;}catch(e){}}
      output276.gain.setValueAtTime(target,ctx.currentTime);
    }
    vid._vpResumeOutput346 = openOutput276;
    flushDelay276();
    ['pause','seeking','emptied','loadstart'].forEach(function(ev){vid.addEventListener(ev,muteAndFlush276);});
    ['play','playing','seeked'].forEach(function(ev){vid.addEventListener(ev,openOutput276);});
    monoNode = monoN;
    // Round 285 new 4 (Hall sound): a convolver send taps the chain after the mono
    // fold, wet-only into the shared output, so the delay line and every upstream
    // control (boost, EQ, balance, song fade) keep their meaning with the echo on.
    hallConv285 = ctx.createConvolver(); hallWet285 = ctx.createGain(); hallWet285.gain.value = 0;
    monoN.connect(hallConv285); hallConv285.connect(hallWet285); hallWet285.connect(soundMix547);
    if (typeof hallApply285 === "function") hallApply285();
    // Round 287 new 2 (Wide sound): a pure side-difference send tapped after the mono fold.
    // Only the L-R difference is added back (wider left on the left, mirrored on the right),
    // so the centre voice stays exactly as loud and mono fold upstream simply silences the
    // effect - no clipping risk on centred sound. The wet gain carries the level, so the
    // four matrix gains never change at runtime.
    wideSplit287 = ctx.createChannelSplitter(2); wideMerger287 = ctx.createChannelMerger(2); wideWet287 = ctx.createGain(); wideWet287.gain.value = 0;
    var wg1 = ctx.createGain(); wg1.gain.value = 0.5;
    var wg2 = ctx.createGain(); wg2.gain.value = -0.5;
    var wg3 = ctx.createGain(); wg3.gain.value = -0.5;
    var wg4 = ctx.createGain(); wg4.gain.value = 0.5;
    monoN.connect(wideSplit287);
    wideSplit287.connect(wg1, 0); wg1.connect(wideMerger287, 0, 0);
    wideSplit287.connect(wg2, 1); wg2.connect(wideMerger287, 0, 0);
    wideSplit287.connect(wg3, 0); wg3.connect(wideMerger287, 0, 1);
    wideSplit287.connect(wg4, 1); wg4.connect(wideMerger287, 0, 1);
    wideMerger287.connect(wideWet287); wideWet287.connect(soundMix547);
    // Round 300 new: Voice cut - a mid/side matrix drops the centre (L+R)/2, where the
    // voice usually sits. Taps monoN like Wide sound; the dry path switches to it in
    // flushDelay276 while the toggle is on.
    vcutSplit300 = ctx.createChannelSplitter(2);
    vcutMatrix300 = ctx.createChannelMerger(2);
    var vA300 = ctx.createGain(), vB300 = ctx.createGain(), vC300 = ctx.createGain(), vD300 = ctx.createGain();
    vA300.gain.value = 0.5; vB300.gain.value = -0.5; vC300.gain.value = -0.5; vD300.gain.value = 0.5;
    monoN.connect(vcutSplit300);
    vcutSplit300.connect(vA300, 0); vA300.connect(vcutMatrix300, 0, 0);
    vcutSplit300.connect(vB300, 1); vB300.connect(vcutMatrix300, 0, 0);
    vcutSplit300.connect(vC300, 0); vC300.connect(vcutMatrix300, 0, 1);
    vcutSplit300.connect(vD300, 1); vD300.connect(vcutMatrix300, 0, 1);
    // Round 302 new: Dialogue boost - the mirror of Voice cut. Instead of dropping the
    // centre, (L+R)/2 is added back onto both sides, so the voice stands out of loud
    // music or effects. The sides (L-R) pass unchanged; the dry path switches to it in
    // flushDelay276 while the toggle is on.
    dbSplit302 = ctx.createChannelSplitter(2);
    dbMatrix302 = ctx.createChannelMerger(2);
    var dA302 = ctx.createGain(), dB302 = ctx.createGain(), dC302 = ctx.createGain(), dD302 = ctx.createGain();
    dA302.gain.value = 1.4; dB302.gain.value = 0.4; dC302.gain.value = 0.4; dD302.gain.value = 1.4;
    monoN.connect(dbSplit302);
    dbSplit302.connect(dA302, 0); dA302.connect(dbMatrix302, 0, 0);
    dbSplit302.connect(dB302, 1); dB302.connect(dbMatrix302, 0, 0);
    dbSplit302.connect(dC302, 0); dC302.connect(dbMatrix302, 0, 1);
    dbSplit302.connect(dD302, 1); dD302.connect(dbMatrix302, 0, 1);
    if (typeof wideApply287 === "function") wideApply287();
    eqNodes = { b: fb, m: fm, t: ft }; nightNode = comp; panNode = pan;
    if (typeof eqApply === "function") eqApply();
    if (typeof nightBalApply === "function") nightBalApply();
    if (typeof monoApply === "function") monoApply();
    // Meter before the controllable boost: matching must not measure its own gain.
    window.__lpMeterSource276 = pan || comp;
    window.__lpNode = node; window.__lpCtx = ctx;
  }
  // The media element is rerouted into Web Audio; the context owns the real output.
  window.vpSetLocalSink276 = function (id) {
    try { ensureAudio(); if(!ctx || typeof ctx.setSinkId !== 'function') return Promise.reject(new Error('unsupported')); return ctx.setSinkId(id); }
    catch(e) { return Promise.reject(e); }
  };
  // Round 8215: a position is resumable only when it is a whole number of seconds, past the five-second
  // floor, and more than ten seconds from the end. The writer and the resume each carried their own
  // version of that fact - the writer saved from zero, the resume read above five - so a position of one
  // to five seconds was written, took one of the thirty keys, and could never be used. One rule now, and
  // the writer refuses to store what the resume would never read.
  window.__vpPosUsable8215 = function (t, dur) {
    return typeof t === "number" && isFinite(t) && t > 5 && !window.__vpFinishedW6(t, dur);
  };
  var LK = "vp-lp.v1", PK = "vp-lp-pos.v1", lp = { gain: 100, rate: 1, lshuffle: false, lrepeat: 0, viz: false, night: false, bal: 0, fade: 0, hall: "off", wide: "off", vcut: false, eq: { b: 0, m: 0, t: 0 } };
  /* Round 13071 (w3-storage): the place store held 30 records and the recent files list holds 40, so ten files that were still on the
     shelf lost their Continue row without a word. Space was never the reason for 30 - forty places are about three
     kilobytes of a five megabyte budget - so the limit is the shelf's, and the shelf now writes it once as
     window.__vpRecentMax12836. This trim takes no number of its own: it reads the shelf's, and if the shelf has not
     written one it leaves the store alone rather than falling back to a number of its own. */
  window.__vpTrimPlaces13071 = function (m) {
    var keep = window.__vpRecentMax12836;
    if (!(keep > 0)) return m;
    /* Round 13085 (w19): the trim took Object.keys(m) from the front - insertion order - so a place whose own stamp
       was newer than its position went first. Two writer paths leave the two out of step: a write skipped because the
       position was not worth keeping, and a write skipped because another tab had written later; both leave the key
       where it was. Measured on a store one short of its cap whose first key carried the newest stamp: the next write
       dropped that newest place. The trim drops the oldest stamp now; a record carrying none (a place written before
       the stamp existed) sorts as the oldest, which is the order it was already evicted in, and equal stamps keep
       insertion order, so the earlier-written of two equally old places goes. */
    var keys = Object.keys(m);
    if (keys.length > keep) {
      var stamp13079 = function (k) { var e = m[k]; return (e && typeof e === "object" && typeof e.a === "number" && isFinite(e.a)) ? e.a : 0; };
      keys.sort(function (x, y) { return stamp13079(x) - stamp13079(y); });
      while (keys.length > keep) delete m[keys.shift()];
    }
    return m;
  };
  try { var sv = JSON.parse(localStorage.getItem(LK) || "null"); if (sv) { if (sv.gain >= 100 && sv.gain <= 300) lp.gain = sv.gain; // Round 9210 (w2): this read 0.0625 to 3, and the speed chips run to 4 - so every rate above 3 that a person
  // picked with the 3.1x to 4x buttons was saved and then thrown away on the next load, and the file came back at
  // normal speed. The ceiling is the fastest the row offers now, and tests/round9210 fails when a chip goes past it.
  if (sv.rate >= 0.0625 && sv.rate <= 4) lp.rate = sv.rate; if (typeof sv.lshuffle === "boolean") lp.lshuffle = sv.lshuffle; if (sv.lrepeat === true) lp.lrepeat = 1; else if (typeof sv.lrepeat === "number" && sv.lrepeat >= 0 && sv.lrepeat <= 2) lp.lrepeat = Math.round(sv.lrepeat); if (sv.ccSize === "s" || sv.ccSize === "m" || sv.ccSize === "l") lp.ccSize = sv.ccSize; if (sv.ccBg === "none" || sv.ccBg === "solid") lp.ccBg = sv.ccBg;
    // Round 5901 fix (w2): the Subtitle font and Subtitle position chips saved their choice
    // into vp-lp.v1, but this loader only read ccSize and ccBg back, so both reset to
    // Default on every reload while size and background kept theirs.
    if (sv.ccFont === "serif" || sv.ccFont === "round" || sv.ccFont === "mono") lp.ccFont = sv.ccFont;
    if (sv.ccPos === "up" || sv.ccPos === "top") lp.ccPos = sv.ccPos; if (sv.eq) ["b", "m", "t"].forEach(function (k) { if (typeof sv.eq[k] === "number" && sv.eq[k] >= -12 && sv.eq[k] <= 12) lp.eq[k] = Math.round(sv.eq[k]); }); if (sv.viz === true) lp.viz = true; if (sv.night === true) lp.night = true; if (typeof sv.bal === "number" && sv.bal >= -100 && sv.bal <= 100) lp.bal = Math.round(sv.bal); if (sv.mono === true) lp.mono = true; if (sv.soft === true) lp.soft = true; if ([0, 2, 4, 8].indexOf(sv.fade) >= 0) lp.fade = sv.fade; if (["off", "room", "hall"].indexOf(sv.hall) >= 0) lp.hall = sv.hall; if (["off", "wide", "extra"].indexOf(sv.wide) >= 0) lp.wide = sv.wide; if (sv.vcut === true) lp.vcut = true; if (sv.dboost === true) lp.dboost = true; } } catch (e) {}
  lp.peak547 = "off";
  try { var peakSaved547 = JSON.parse(localStorage.getItem(LK) || "{}"); if (peakSaved547 && window.VPPeakSoftener547.valid(peakSaved547.peak547)) lp.peak547 = peakSaved547.peak547; } catch (e547) {}
  lp.channelRoute543 = "stereo";
  try { var routeSaved543 = JSON.parse(localStorage.getItem(LK) || "{}"); if (routeSaved543 && window.VPChannelRouter543.valid(routeSaved543.channelRoute543)) lp.channelRoute543 = routeSaved543.channelRoute543; } catch (e543) {}
  gain.value = lp.gain;
  function saveLp() { try { localStorage.setItem(LK, JSON.stringify(lp)); return true; } catch (e) { if(window.vpStorageWarning276)window.vpStorageWarning276(); return false; } }
  function setGain() { var v = Number(gain.value); lp.gain = v; saveLp(); gv.textContent = v + "%"; gain.setAttribute("aria-valuetext", v + "%"); warn.hidden = v <= 200; if (node) node.gain.value = v / 100; }
  gv.textContent = lp.gain + "%"; gain.setAttribute("aria-valuetext", lp.gain + "%"); warn.hidden = lp.gain <= 200;
  gain.addEventListener("input", function () { ensureAudio(); setGain(); });
  vid.addEventListener("play", ensureAudio);
  // Soft pause (round 283 new 5): pausing a local file cut the sound dead mid-note,
  // and a hard cut on boosted bass clicks. With Soft pause on, every script-driven
  // pause first eases the shared output gain to silence over about a third of a
  // second, then the pause lands; resuming fades back in (see openOutput276). The
  // seek/emptied mutes stay instant so scrubbing and file changes never lag. The
  // choice is kept in lp (vp-lp.v1), so it rides the backup. Hindi and Gujarati text
  // lives in the main closure like the other local-player strings; What's new and
  // feature finder included. Checked first: Fade in/out cover the main player's
  // video ends and the local chain muted instantly - nothing eased a mid-listen
  // pause on local files.
  var origPause283 = vid.pause.bind(vid), origPlay346 = vid.play.bind(vid), softPend283 = 0;
  function cancelSoft346() { clearTimeout(softPend283); softPend283 = 0; vid._vpSoftPaused346 = false; }
  window.__vpLocalPause490 = function () { cancelSoft346(); origPause283(); };
  vid.pause = function () {
    if (document.querySelector("#vpLock288[open],#privOv269[open]") || !lp.soft || !ctx || vid.paused) { cancelSoft346(); return origPause283(); }
    try { if (window.__lpOutput276) { var g = window.__lpOutput276.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(Math.max(0.0001, g.value), ctx.currentTime); g.setTargetAtTime(0, ctx.currentTime, 0.09); } } catch (e) {}
    cancelSoft346(); vid._vpSoftPaused346 = true;
    softPend283 = setTimeout(function () { cancelSoft346(); origPause283(); }, 300);
  };
  // play() on an already-playing native element emits no play event. Cancel at the
  // method boundary as well, and reverse the fading output rather than leaving it silent.
  vid.play = function () {
    var reversing = !!softPend283; cancelSoft346(); var result = origPlay346();
    if (reversing && vid._vpResumeOutput346) vid._vpResumeOutput346();
    return result;
  };
  vid.addEventListener("play", cancelSoft346); vid.addEventListener("emptied", cancelSoft346);
  // Fade between songs (round 285 new 3): one file ending and the next starting with a
  // hard cut jars in a Music-mode listening session, and boosted bass clicks on the cut.
  // The Song fade chip beside Loudness match cycles Off / 2 s / 4 s / 8 s: a fresh file
  // eases in from silence, and the last seconds of a playing file sink toward silence in
  // step with the clock, so one song melts into the next. Seeking out of the fade zone
  // restores full level, and the seek/pause mutes stay instant so scrubbing never lags.
  // Works on files opened here; the YouTube player's sound cannot be changed (a browser
  // security limit). Kept in lp.fade (vp-lp.v1) so it rides the backup. Hindi and Gujarati
  // text lives in the main closure like the other local-player strings; What's new and
  // feature finder included. Checked first: Fade in/out cover the main player's video
  // starts and ends, and Soft pause eases mid-listen pauses - nothing joined two files.
  var T285 = window.T || function (x) { return x; };
  var fadeBtn285 = $("lpFadeBtn285"), fadeHint285 = $("lpFadeHint285");
  if (fadeBtn285) {
    var fadeDefs285 = [0, 2, 4, 8], fadeZone285 = false;
    function outGain285() { return window.__lpOutput276 ? window.__lpOutput276.gain : null; }
    function fadePaint285() {
      fadeBtn285.textContent = lp.fade ? T285("🎚 Song fade: {n} s").replace("{n}", lp.fade) : T285("🎚 Song fade: off");
      fadeBtn285.setAttribute("aria-pressed", lp.fade ? "true" : "false");
      fadeBtn285.classList.toggle("active", !!lp.fade);
      if (fadeHint285) { fadeHint285.hidden = false; fadeHint285.textContent = T285("One song melts into the next: the ending fades out and the new one fades in. Works on files you open here; the YouTube player's sound cannot be changed (a browser security limit)."); }
    }
    (window.__relang = window.__relang || []).push(fadePaint285);
    fadeBtn285.addEventListener("click", function () {
      var i = fadeDefs285.indexOf(lp.fade);
      lp.fade = fadeDefs285[(i + 1) % fadeDefs285.length];
      saveLp(); fadeZone285 = false; fadePaint285();
    });
    vid.addEventListener("playing", function () {
      if (!lp.fade) return;
      if (vid.currentTime > Math.min(1.5, lp.fade)) return; // only a fresh start fades in
      // The chain's own playing handler is registered at first play, after this one, so
      // without the defer it would set the output to full instantly and skip the rise.
      setTimeout(function () {
        var g = outGain285(); if (!g || !window.__lpCtx) return;
        if (vid.paused || vid.currentTime > Math.min(1.5, lp.fade)) return;
        try { var t = window.__lpCtx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.setTargetAtTime(1, t, lp.fade / 3); } catch (e) {}
      }, 0);
    });
    vid.addEventListener("timeupdate", function () {
      if (!lp.fade) { fadeZone285 = false; return; }
      // Round 8866: the fade-out near the end of a file asked the element, and isFinite(Infinity) is false, so on a
      // file whose length only the app knows the fade never armed at all.
      var dur = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null || 0;
      if (!dur || vid.paused || vid.seeking) return;
      var left = dur - vid.currentTime;
      var g = outGain285(); if (!g || !window.__lpCtx) return;
      try {
        var t = window.__lpCtx.currentTime;
        if (left <= lp.fade && left > 0.12) {
          fadeZone285 = true;
          g.cancelScheduledValues(t);
          g.setTargetAtTime(Math.max(0.0001, left / lp.fade), t, 0.06);
        } else if (fadeZone285 && left > lp.fade) {
          fadeZone285 = false;
          g.cancelScheduledValues(t);
          g.setTargetAtTime(1, t, 0.08);
        }
      } catch (e) {}
    });
    fadePaint285();
  }

  if (window.__vpWnew283) window.__vpWnew283("Fade between songs", "#lpFadeBtn285");
  // Hall sound (round 285 new 4): a downloaded song sounds flat next to a live recording
  // because a phone speaker strips the room away. The Hall sound chip beside Mono cycles
  // Off / Room / Hall and adds the echo of a small room or a big hall to files opened
  // here: a convolver send taps the audio chain after the mono fold (built in
  // ensureAudio) and feeds a wet-only share into the shared output, so the boost,
  // equalizer, balance, delay and fade controls all keep their meaning with the echo on.
  // Works on files opened here; the YouTube player's sound cannot be changed (a browser
  // security limit). Kept in lp.hall (vp-lp.v1) so it rides the backup. Hindi and
  // Gujarati text lives in the main closure like the other local-player strings; What's
  // new and feature finder included. Checked first: the equalizer only shapes tone and
  // Night sound only evens loudness - nothing added a sense of space.
  var hallBtn285 = $("lpHallBtn285"), hallHint285 = $("lpHallHint285");
  function hallImpulse285(seconds, decay) {
    var rate = ctx.sampleRate, len = Math.max(1, Math.floor(rate * seconds));
    var buf = ctx.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  function hallApply285() {
    if (!ctx || !hallConv285 || !hallWet285) return;
    try {
      if (lp.hall === "room") { hallConv285.buffer = hallImpulse285(0.7, 2.6); hallWet285.gain.value = 0.20; }
      else if (lp.hall === "hall") { hallConv285.buffer = hallImpulse285(2.4, 1.9); hallWet285.gain.value = 0.32; }
      else hallWet285.gain.value = 0;
    } catch (e) {}
  }
  if (hallBtn285) {
    var hallDefs285 = ["off", "room", "hall"];
    function hallPaint285() {
      hallBtn285.textContent = T285("🎛 Hall sound: " + lp.hall);
      hallBtn285.setAttribute("aria-pressed", lp.hall !== "off" ? "true" : "false");
      hallBtn285.classList.toggle("active", lp.hall !== "off");
      if (hallHint285) { hallHint285.hidden = false; hallHint285.textContent = T285("Adds the echo of a small room or a big hall to files you open here - like hearing the song where it was played. Works on local files; the YouTube player's sound cannot be changed (a browser security limit)."); }
    }
    window.__lpHallPaint285 = hallPaint285;
    (window.__relang = window.__relang || []).push(hallPaint285);
    hallBtn285.addEventListener("click", function () {
      var i = hallDefs285.indexOf(lp.hall);
      lp.hall = hallDefs285[(i + 1) % hallDefs285.length];
      saveLp(); hallApply285(); hallPaint285();
    });
    hallPaint285();
  }

  if (window.__vpWnew283) window.__vpWnew283("Hall sound", "#lpHallBtn285");

  // Wide sound (round 287 new 2): a downloaded song can sound narrow and boxed-in on
  // headphones. A chip beside Hall sound cycles Off / Wide / Extra and adds the stereo
  // side-difference back into the picture through its own send on the shared output, so
  // boost, EQ, balance, delay, song fade and hall keep their meaning with it on. Kept in
  // lp.wide (vp-lp.v1) so it rides the backup. Checked first: Mono folds to one channel,
  // Hall adds echo, balance pans - nothing widened the stereo image. Hindi and Gujarati
  // text lives in the main closure, What's new and feature finder included.
  var T287 = window.T || function (x) { return x; };
  var wideBtn287 = $("lpWideBtn287"), wideHint287 = $("lpWideHint287");
  function wideApply287() {
    if (!wideWet287) return;
    try { wideWet287.gain.value = lp.wide === "wide" ? 0.8 : lp.wide === "extra" ? 1.5 : 0; } catch (e) {}
  }
  if (wideBtn287) {
    var wideDefs287 = ["off", "wide", "extra"];
    function widePaint287() {
      wideBtn287.textContent = T287("📡 Wide sound: ") + T287(lp.wide);
      wideBtn287.setAttribute("aria-pressed", String(lp.wide !== "off"));
      wideBtn287.classList.toggle("active", lp.wide !== "off");
      if (wideHint287) { wideHint287.hidden = false; wideHint287.textContent = T287("Spreads the sound wider than your headphones, like the band stepped further apart. Works on files you open here; the YouTube player's sound cannot be changed (a browser security limit)."); }
    }
    (window.__relang = window.__relang || []).push(widePaint287);
    wideBtn287.addEventListener("click", function () {
      var i = wideDefs287.indexOf(lp.wide);
      lp.wide = wideDefs287[(i + 1) % wideDefs287.length];
      ensureAudio(); saveLp(); wideApply287(); widePaint287();
    });
    widePaint287();

  // Voice cut (round 300): takes the middle voice out of files opened here - sing
  // along or hear the music on its own. The matrix above drops (L+R)/2; Mono switches
  // off because one channel has no middle. Hindi/Gujarati in the main closure, in the
  // feature finder and the What's new card.
  var T300 = window.T || function (x) { return x; };
  var vcutBtn300 = $("lpVcutBtn300"), vcutHint300 = $("lpVcutHint300");
  function vcutRender300() {
    if (vcutBtn300) {
      vcutBtn300.textContent = "\uD83C\uDFA4 " + T300("Voice cut") + ": " + T300(lp.vcut ? "on" : "off");
      vcutBtn300.setAttribute("aria-pressed", lp.vcut ? "true" : "false");
      vcutBtn300.classList.toggle("active", !!lp.vcut);
    }
    if (vcutHint300) { vcutHint300.textContent = T300("Takes the middle voice out of files you open here - sing along or hear the music on its own. Strongest on studio songs; some voice can stay, and Mono switches off because one channel has no middle. Hall and Wide still echo a little of the voice. The YouTube player's sound cannot be changed (a browser security limit)."); vcutHint300.hidden = !lp.vcut; }
  }
  if (vcutBtn300) vcutBtn300.addEventListener("click", function () {
    lp.vcut = !lp.vcut;
    if (lp.vcut && lp.dboost) { lp.dboost = false; if (window.__lpDbPaint302) window.__lpDbPaint302(); }
    if (lp.vcut && lp.mono) { lp.mono = false; monoApply(); monoRender(); }
    saveLp(); ensureAudio(); if (window.__lpFlushDelay276) window.__lpFlushDelay276(); vcutRender300();
    toast(lp.vcut ? T300("Voice cut on") : T300("Voice cut off"));
  });
  (window.__relang = window.__relang || []).push(vcutRender300);
  vcutRender300();

  // Dialogue boost (round 302 new 1): Voice cut drops the middle voice for karaoke,
  // but the opposite problem had no answer - a quiet voice buried under loud music or
  // effects in a film, lecture or interview. This chip adds the centre (L+R)/2 back
  // onto both sides through the matrix above, so speech stands out. Voice cut and
  // Dialogue boost cancel each other, so turning one on turns the other off; Mono
  // switches off because one channel has no middle. Remembered in vp-lp.v1 (rides the
  // backup), Hindi/Gujarati in the main closure, feature finder and What's new included.
  var dbBtn302 = $("lpDbBtn302"), dbHint302 = $("lpDbHint302");
  function dbRender302() {
    if (dbBtn302) {
      dbBtn302.textContent = "\uD83D\uDDE3 " + T300("Dialogue boost") + ": " + T300(lp.dboost ? "on" : "off");
      dbBtn302.setAttribute("aria-pressed", lp.dboost ? "true" : "false");
      dbBtn302.classList.toggle("active", !!lp.dboost);
    }
    if (dbHint302) { dbHint302.textContent = T300("Lifts the voice out of loud music and effects in files you open here - for films, lectures and interviews that are hard to hear. Voice cut switches off (they cancel each other), and Mono switches off because one channel has no middle. Hall and Wide still echo the voice a little. The YouTube player's sound cannot be changed (a browser security limit)."); dbHint302.hidden = !lp.dboost; }
  }
  window.__lpDbPaint302 = dbRender302;
  if (dbBtn302) dbBtn302.addEventListener("click", function () {
    lp.dboost = !lp.dboost;
    if (lp.dboost && lp.vcut) { lp.vcut = false; vcutRender300(); }
    if (lp.dboost && lp.mono) { lp.mono = false; monoApply(); monoRender(); }
    saveLp(); ensureAudio(); if (window.__lpFlushDelay276) window.__lpFlushDelay276(); dbRender302();
    toast(lp.dboost ? T300("Dialogue boost on") : T300("Dialogue boost off"));
  });
  (window.__relang = window.__relang || []).push(dbRender302);
  dbRender302();

  // Vibe presets (round 300): one tap gives a local file a whole mood - Nightcore
  // (1.25x with the classic fast voice) or Slowed + reverb (0.75x in a hall) - and
  // Back to normal restores speed, pitch and hall together. Hindi/Gujarati in the
  // main closure, in the feature finder and the What's new card.
  var vibeRow300 = document.createElement("div"); vibeRow300.className = "row"; vibeRow300.id = "lpVibeRow300"; vibeRow300.style.flexWrap = "wrap";
  var vibeLab300 = document.createElement("span"); vibeLab300.className = "label"; vibeLab300.id = "lpVibeLab300";
  var vibeChips300 = document.createElement("span"); vibeChips300.className = "chips"; vibeChips300.id = "lpVibeChips300";
  vibeChips300.setAttribute("role", "group"); vibeChips300.setAttribute("aria-labelledby", "lpVibeLab300");
  vibeRow300.appendChild(vibeLab300); vibeRow300.appendChild(vibeChips300);
  var vibeAfter300 = $("lpPitchHint") || sp;
  vibeAfter300.parentNode.insertBefore(vibeRow300, vibeAfter300.nextSibling);
  function vibeSpeed300(r) {
    var t = r + "x", hit = null;
    [].forEach.call(sp.children, function (c) { if (c.textContent === t) hit = c; });
    if (hit) hit.click(); else { vid.playbackRate = r; lp.rate = r; saveLp(); }
  }
  function vibePitch300(mode) {
    var pc = document.querySelector('#lpPitchChips .chip[data-value="' + mode + '"]');
    if (pc) pc.click();
  }
  function vibeHall300(mode) { lp.hall = mode; saveLp(); ensureAudio(); hallApply285(); if (window.__lpHallPaint285) window.__lpHallPaint285(); }
  [["night", function () { vibeSpeed300(1.25); vibePitch300("chipmunk"); vibeHall300("off"); toast(T300("Nightcore: 1.25x speed with the fast voice.")); }],
   ["slow", function () { vibeSpeed300(0.75); vibePitch300("natural"); vibeHall300("hall"); toast(T300("Slowed + reverb: 0.75x speed in a hall.")); }],
   ["norm", function () { vibeSpeed300(1); vibePitch300("natural"); vibeHall300("off"); toast(T300("Back to normal: 1x speed, natural pitch, hall off.")); }]].forEach(function (v) {
    var c = document.createElement("button"); c.type = "button"; c.className = "chip"; c.dataset.vibe = v[0];
    c.addEventListener("click", v[1]);
    vibeChips300.appendChild(c);
  });
  function vibeRender300() {
    vibeLab300.textContent = T300("Vibe presets");
    [].forEach.call(vibeChips300.children, function (c) {
      c.textContent = (c.dataset.vibe === "night" ? "\uD83C\uDF19 " : c.dataset.vibe === "slow" ? "\uD83C\uDF0A " : "\u21A9\uFE0F ") + T300(c.dataset.vibe === "night" ? "Nightcore" : c.dataset.vibe === "slow" ? "Slowed + reverb" : "Back to normal");
    });
  }
  (window.__relang = window.__relang || []).push(vibeRender300);
  vibeRender300();

  // Double-tap seek (round 300): a quick double-tap on the local video jumps 10
  // seconds (left or right third) or toggles play (middle). Touch and pen only -
  // mouse users have the controls bar. Hindi/Gujarati in the main closure, in the
  // feature finder and the What's new card.
  var dtapHint300 = document.createElement("p"); dtapHint300.className = "hint"; dtapHint300.id = "lpDtapHint300";
  ctl.parentNode.insertBefore(dtapHint300, ctl);
  var dtap300 = 0;
  vid.addEventListener("pointerup", function (e) {
    if (e.pointerType === "mouse") return;
    if (window.__lpPinchT302 && Date.now() - window.__lpPinchT302 < 500) { dtap300 = 0; return; }
    var now = Date.now();
    if (now - dtap300 < 350) {
      dtap300 = 0;
      var r = vid.getBoundingClientRect(), fx = (e.clientX - r.left) / Math.max(1, r.width);
      if (fx < 0.35) { vid.currentTime = Math.max(0, vid.currentTime - 10); toast(T300("-10 seconds"), 900); }
      // Round 8853: the right-hand double tap jumped forward only when the element knew its own duration, and it
      // showed "+10 seconds" whether or not it moved - on a file whose length only the offscreen learner knows, the
      // tap said it had jumped and the playhead stayed where it was. It asks the app's length reader for the guard
      // and the ceiling now, so the tap moves ten seconds and only claims it when it does - with no length known at all it still jumps, the way
      // the left tap always has, and lets the element stop it at the end.
      else if (fx > 0.65) { var len8853 = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null; vid.currentTime = len8853 ? Math.min(len8853, vid.currentTime + 10) : vid.currentTime + 10; toast(T300("+10 seconds"), 900); }
      else if (vid.paused || vid._vpSoftPaused346) localPlay(); else vid.pause();
      e.preventDefault();
    } else dtap300 = now;
  });
  function dtapRender300() { dtapHint300.textContent = T300("Double-tap the video: the left or right side jumps 10 seconds, the middle plays or pauses."); }
  (window.__relang = window.__relang || []).push(dtapRender300);
  dtapRender300();

  // Pinch to zoom (round 302 new 2): the Picture zoom chips set fixed steps, but a
  // lecture slide or a scoreboard on a phone screen asks for "a little closer, right
  // there". Two fingers on the local video zoom smoothly between 1x and 3x around the
  // pinch; one finger while zoomed drags the picture (a small move still counts as a
  // tap, so double-tap seek and play/pause are untouched); pinching back to 1x
  // recentres. The zoom resets when a new file opens and Flip keeps working - the
  // transform carries its --vp-fx/--vp-fy vars. touch-action is pan-y so the page
  // still scrolls vertically from the video while horizontal drags and pinches are
  // handled here. Hindi/Gujarati in the main closure, feature finder and What's new.
  var pinchSt302 = document.createElement("style");
  pinchSt302.textContent = "#lpVideo{touch-action:pan-y}#lpVideo{transform:translate(var(--vp-ltx,0px),var(--vp-lty,0px)) scale(calc(var(--vp-fx,1)*var(--vp-lz,1)),calc(var(--vp-fy,1)*var(--vp-lz,1)))}";
  document.head.appendChild(pinchSt302);
  var pzHint302 = document.createElement("p"); pzHint302.className = "hint"; pzHint302.id = "lpPinchHint302";
  if (dtapHint300.parentNode) dtapHint300.parentNode.insertBefore(pzHint302, dtapHint300.nextSibling);
  var pz302 = { pts: {}, n: 0, scale: 1, tx: 0, ty: 0, d0: 0, s0: 1, px: 0, py: 0, moved: false };
  function pzApply302() {
    vid.style.setProperty("--vp-lz", pz302.scale);
    vid.style.setProperty("--vp-ltx", pz302.tx + "px");
    vid.style.setProperty("--vp-lty", pz302.ty + "px");
  }
  function pzClamp302() {
    var r = vid.getBoundingClientRect();
    var mx = Math.max(0, (r.width / pz302.scale) * (pz302.scale - 1) / 2), my = Math.max(0, (r.height / pz302.scale) * (pz302.scale - 1) / 2);
    pz302.tx = Math.max(-mx, Math.min(mx, pz302.tx)); pz302.ty = Math.max(-my, Math.min(my, pz302.ty));
  }
  function pzReset302() { pz302.scale = 1; pz302.tx = 0; pz302.ty = 0; pzApply302(); }
  function pzMid302() {
    var ks = Object.keys(pz302.pts), a = pz302.pts[ks[0]], b = pz302.pts[ks[1]];
    return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  vid.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    pz302.pts[e.pointerId] = { x: e.clientX, y: e.clientY }; pz302.n++;
    if (pz302.n === 2) { var m = pzMid302(); pz302.d0 = m.d; pz302.s0 = pz302.scale; pz302.px = m.x; pz302.py = m.y; pz302.moved = false; }
    else if (pz302.n === 1) { pz302.px = e.clientX; pz302.py = e.clientY; pz302.moved = false; }
  });
  vid.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse" || !pz302.pts[e.pointerId]) return;
    pz302.pts[e.pointerId].x = e.clientX; pz302.pts[e.pointerId].y = e.clientY;
    if (pz302.n === 2) {
      var m = pzMid302();
      pz302.scale = Math.max(1, Math.min(3, pz302.s0 * m.d / pz302.d0));
      pz302.tx += m.x - pz302.px; pz302.ty += m.y - pz302.py; pz302.px = m.x; pz302.py = m.y;
      if (pz302.scale === 1) { pz302.tx = 0; pz302.ty = 0; }
      pzClamp302(); pzApply302();
      window.__lpPinchT302 = Date.now(); pz302.moved = true;
    } else if (pz302.n === 1 && pz302.scale > 1) {
      var dx = e.clientX - pz302.px, dy = e.clientY - pz302.py;
      if (pz302.moved || Math.abs(dx) + Math.abs(dy) > 8) {
        pz302.moved = true; window.__lpPinchT302 = Date.now();
        pz302.tx += dx; pz302.ty += dy; pz302.px = e.clientX; pz302.py = e.clientY;
        pzClamp302(); pzApply302();
      }
    }
  });
  ["pointerup", "pointercancel"].forEach(function (ev) { vid.addEventListener(ev, function (e) {
    if (!pz302.pts[e.pointerId]) return;
    delete pz302.pts[e.pointerId]; pz302.n = Math.max(0, pz302.n - 1);
    if (pz302.moved) { window.__lpPinchT302 = Date.now(); pz302.moved = false; }
    if (pz302.n === 1) { var k = Object.keys(pz302.pts)[0]; pz302.px = pz302.pts[k].x; pz302.py = pz302.pts[k].y; }
    if (pz302.n === 0 && pz302.scale > 1.02) toast(T300("Zoom {n}%").replace("{n}", Math.round(pz302.scale * 100)), 900);
  }); });
  vid.addEventListener("loadedmetadata", pzReset302);
  function pzRender302() { pzHint302.textContent = T300("Pinch with two fingers to zoom in on the video; drag with one finger while zoomed. Pinch back to 100% to recentre."); }
  (window.__relang = window.__relang || []).push(pzRender302);
  pzRender302();
  }
  [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3].forEach(function (r) {
    // Round 3322 fix: the chips showed the chosen speed only as colour, so a screen reader user could not hear which
    // speed was on. Each chip now carries aria-pressed, kept in step wherever the speed changes (here, on click, and
    // when a file loads with the kept speed), like the YouTube speed chips and the pitch chips beside these.
    var b = document.createElement("button"); b.className = "chip" + (r === lp.rate ? " active" : ""); b.type = "button"; b.textContent = r + "x"; b.setAttribute("aria-pressed", r === lp.rate ? "true" : "false");
    b.addEventListener("click", function () { vid.playbackRate = r; lp.rate = r; saveLp(); if (window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(r); if (window.__vpSpeedHud) window.__vpSpeedHud(r); });
    sp.appendChild(b);
  });
  // Round 3325 fix: the Precision speed buttons (Normal speed, Speed up a little, Slow down a little) set the rate
  // straight on the video and never repainted this row, so the row went on showing the old speed as the chosen one, and
  // a rate off the ladder left a stale chip marked. One helper paints the row from the real rate; every speed path uses it.
  window.__vpSyncSpeedChips3325 = function (r) {
    var rate = Number(r);
    [].forEach.call(sp.children, function (c) {
      var on = isFinite(rate) && Math.abs(parseFloat(c.textContent) - rate) < 0.001;
      c.classList.toggle("active", on); c.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };
  // Round 3364 fix: the preset speed buttons (Speed to half, 2x, 1.25x and the rest, seventy of them)
  // set the rate straight on the video and toasted, so the chip row kept showing the old speed as the
  // chosen one and the next file came back at the old rate. One setter now owns the rate for them all.
  // Round 3367 fix: it also records the speed for the open file, so "Remember speed per file" keeps a speed
  // set with any control, not only one picked from the chip row.
  window.__vpSetRate3364 = function (r) {
    var rate = Number(r); if (!isFinite(rate)) return;
    appRate8477 = rate;
    vid.playbackRate = rate; lp.rate = rate; saveLp();
    if (window.__vpMemSpeed299) window.__vpMemSpeed299(rate);
    if (window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(rate);
    if (window.__vpSpeedHud) window.__vpSpeedHud(rate);
  };
  // Round 9261: the per-file speed memory lives in its own closure (round 299) and had no way to read
  // the player's saved speed, so a file with no speed of its own could not say that the rate it opened
  // at was the saved one. One reader, beside the setter that owns the value.
  window.__vpSavedRate3364 = function () { return Number(lp.rate); };
  window.__vpSavedGain3364 = function () { return Number(lp.gain); };
  // Round 8808: a browser's own player can change a file's speed - Firefox offers Speed in its built-in control bar -
  // and that sets the element's rate directly, through none of the app's speed buttons. The row went on showing 1x
  // while the file played at 2x, and the next file quietly went back to 1x, undoing the choice. One ratechange
  // listener keeps the row, the remembered speed and the per-file memory honest whichever control moved the speed.
  // The app's own setter records what it applied, so this does not repeat work it has already done.
  var appRate8477 = -1;
  vid.addEventListener("ratechange", function () {
    var r = Number(vid.playbackRate);
    if (!isFinite(r) || r <= 0) return;
    if (Math.abs(r - appRate8477) < 0.001) return;
    appRate8477 = r;
    lp.rate = r; saveLp();
    if (window.__vpMemSpeed299) window.__vpMemSpeed299(r);
    if (window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(r);
    if (window.__vpSpeedHud) window.__vpSpeedHud(r);
  });
  function show(url, local) {
    if (!local) { discardClearUndo8839(); nameNowPlaying5512(""); }
    cancelPendingFrac8832();
    delete vid.dataset.fileName276; delete vid.dataset.fileModified7544;
    if (curUrl && curUrl.indexOf("blob:") === 0) URL.revokeObjectURL(curUrl);
    var startRate9714 = (typeof window.__vpStoredSpeed9714 === "function") ? window.__vpStoredSpeed9714() : (lp.rate > 0 ? lp.rate : 1);
     $("lpClose").disabled=false; curUrl = url; vid.src = url; vid.hidden = false; ctl.hidden = false; if (local) { var _vpLocalOnce = function () { vid.removeEventListener("loadedmetadata", _vpLocalOnce); document.dispatchEvent(new Event("vp-local-video-ready")); }; vid.addEventListener("loadedmetadata", _vpLocalOnce); } // Round 14532 (w5): with the per-file speed memory on, opening a file pushed the Speed setting (1x) over the
    // rate in play, so a person playing everything at 1.5x opened the next file at 1x - and the ratechange that
    // push caused was read as a choice, so that file kept a 1x nobody picked. Measured with the memory on: file A at
    // 1.5x, open file B, and vp-lpspeeds.v1 holds B at 1 while the row drops to 1x; open A again and A is stamped 1x
    // too. The memory is what wins for a file that has one, and a file without one follows the shared speed (round
    // 299 and round 9261 both say so), so with the memory on the shared speed is the one to start from.
    try { var memOn9714 = JSON.parse(localStorage.getItem("vp-prefs.v1") || "null"); if (memOn9714 && memOn9714.lpSpdMem299 === true && lp.rate > 0) startRate9714 = lp.rate; } catch (eMemOn9714) {}
    vid.playbackRate = startRate9714; lp.rate = startRate9714;
    if (typeof LP_DEF === "string" && sessionMsg) sessionMsg.textContent = T(LP_DEF); // round 303 fix 4: clear any earlier "could not be played" line now that a new file is loading
    if (window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(startRate9714);
  }
  // Round 303 new 1 hook: the direct-link row lives in the main closure (where TR_MSG
  // is reachable); it plays through this one bridge so the real show() path is used.
  window.__lpShowUrl303 = function (u) { try { if (!window.vpPlayUrl) return false; window.vpPlayUrl(u); return true; } catch (e) { return false; } };
  var clearUndo8839 = null;
  function discardClearUndo8839() {
    if (clearUndo8839) clearUndo8839.remove();
    clearUndo8839 = null;
  }
  var posKey = null, lastPos = 0;
  window.__vpPosKey8857 = function () { return posKey; };
  // Round 9384: two tabs overwrote each other's place and the winner was whichever tab wrote last, not whoever was
  // watching - a tab parked at 0:35 wrote its stale place back over the 1:35 another tab had saved, and the person
  // reopened at 0:35. The place is stored with the time of the playback activity that produced it, and a tab skips
  // its own write when the store already holds activity newer than its own. A tab that is playing keeps moving its
  // own time forward, so the person watching wins over a parked tab; a bare number in the store (what every device
  // holds today) counts as older than any timed write, so an upgrade does not throw anyone's place away.
  var activityAt9384 = 0;
  function touchActivity9384() { activityAt9384 = Date.now(); }
  var localFiles = [], localIndex = -1, localSessionOwned443 = false, session = "mediaSession" in navigator ? navigator.mediaSession : null;
  var sessionMsg = $("lpSessionMsg");
  var T = window.T || function (x) { return x; };
  (function () {
    var monoBtn = $("lpMonoBtn"); if (!monoBtn || !monoBtn.parentNode) return;
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "chip"; btn.id = "lpSoftBtn"; btn.setAttribute("aria-pressed", "false");
    monoBtn.parentNode.insertBefore(btn, monoBtn.nextSibling);
    function paint() {
      btn.textContent = "\uD83C\uDFA7 " + T("Soft pause") + ": " + T(lp.soft ? "on" : "off");
      btn.setAttribute("aria-pressed", lp.soft ? "true" : "false");
      btn.classList.toggle("active", !!lp.soft);
    }
    (window.__relang = window.__relang || []).push(paint); paint();
    btn.addEventListener("click", function () {
      lp.soft = !lp.soft; saveLp(); paint();
      setStickyMsg5570(function () { return lp.soft ? T("Soft pause on - the sound eases out and back in.") : T("Soft pause off."); });
    });
    if (window.__vpWnew283) window.__vpWnew283("Soft pause", "#lpSoftBtn");
  })();
  var LP_DEF = sessionMsg.textContent;
  // Total size of picked files (round 229 new 4): before queuing tonight's folder you
  // could not tell whether the batch was 200 MB or 20 GB without adding the sizes in your
  // head. A small line under the list adds them up (GB once the total passes a gigabyte)
  // and updates on every pick, sort, shuffle or clear. Hindi and Gujarati text, What's
  // new and feature finder; the translation strings live in the main closure like the
  // other local-player strings.
  // Round 13440 (w19): the page has one way to say a size (window.__vpSize9485, with fmt8127's fallback). This panel
  // uses that, so a file reads the same size here as it does anywhere else on the page.
  function size13440(n) {
    if (typeof window.__vpSize9485 === "function") return window.__vpSize9485(n);
    return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
  }
  function lpTotalPaint() {
    var line = $("lpTotalLine"); if (!line) return;
    if (!localFiles.length) { line.hidden = true; line.textContent = ""; return; }
    var total = 0; localFiles.forEach(function (f) { total += f.size || 0; });
    var size = total >= 1073741824 ? (total / 1073741824).toFixed(1) + " GB" : (total / 1048576).toFixed(total < 10485760 ? 1 : 0) + " MB";
    line.hidden = false;
    line.textContent = (localFiles.length === 1 ? T("Total: {size} across 1 file") : T("Total: {size} across {n} files")).replace("{size}", size).replace("{n}", localFiles.length);
    line.setAttribute("aria-label", T("Total size of picked files"));
  }
  (window.__relang = window.__relang || []).push(lpTotalPaint);
  // Round 5844: a selection with no way to drop one file meant re-picking every other file to lose one.
  // Each row now carries its own Remove beside the Play button (a button cannot nest in a button), named
  // per file so seven "Remove" buttons are not seven identical announcements. Removing the file that is
  // playing stops playback rather than keeping a source the list no longer holds - a local file cannot be
  // re-fetched, so the queue's "the player still holds it" would be a promise this list cannot keep.
  function stopLocalPlayback5844() {
    saveLocalPositionNow(); releaseLocalMediaSession8831();
    // Round 8877: Remove unloads this source just like Close; its picked track and pending reads go too.
    clearSub(); setSubNote443(null); subFile.value = "";
    // Round 8840: unloading drops the open-file key, not the saved progress or chapter data.
    posKey = null; chRender(); vid.pause();
    if (document.pictureInPictureElement === vid && document.exitPictureInPicture) document.exitPictureInPicture().catch(function () {});
    thumbVid.pause(); thumbVid.removeAttribute("src"); thumbVid.load(); thumbOk = false; lpThumb.hidden = true; lpSeekWrap.hidden = true;
    delete vid.dataset.fileName276; vid.removeAttribute("src"); vid.load();
    if (curUrl && curUrl.indexOf("blob:") === 0) URL.revokeObjectURL(curUrl);
    curUrl = null; vid.hidden = true; ctl.hidden = true;
    // Round 5845: the frame's placeholder reads the file name from the picker when no row is active, so a
    // cleared input is what puts the boot prompt back. Without it the frame kept naming the file that had
    // just been removed, under a sentence saying it was removed.
    file.value = "";
    var cb = $("lpClose"); if (cb) cb.disabled = true;
    resetLocalLoop();
  }
  function removeLocalFile5844(i) {
    if (i < 0 || i >= localFiles.length) return;
    var wasPlaying = i === localIndex, name = localFiles[i].name;
    localFiles.splice(i, 1);
    if (wasPlaying) { localIndex = -1; stopLocalPlayback5844(); setStickyMsg5570(function () { return T("Removed {name} from the selection while it was open. Playback stopped.").replace("{name}", name); }); }
    /* Round 15536 (w16): only the open file's removal said anything, so a person using a screen reader heard
       nothing when another row went. Every removal now says which file left the selection. */
    else { setStickyMsg5570(function () { return T("Removed {name} from the selection.").replace("{name}", name); }); if (i < localIndex) localIndex--; }
    // Round 8826: removing another row changes the position (5844), not the open file's state.
    // Round 8876: updateLocalButtons already paints the rows and total, so Remove must not repaint them first.
    // It repaints the position only when that line still owns the status (8810, 8811), leaving the finished
    // message (7688) in place until playback or a seek clears it.
    lpPickPaint(); updateLocalButtons();
    var list = $("lpQueue"), target = null;
    if (localFiles.length && list) { var btns = list.querySelectorAll('button[data-file-index]'); target = btns[Math.min(i, localFiles.length - 1)]; }
    // Round 5844: when the last file goes the list itself is hidden (the wrap hides on an empty selection),
    // and a heading inside a hidden container cannot take focus - so the pick button, which is what the
    // person needs next, is where focus lands.
    else { var pb = $("lpPickBtn"), h = $("lpQueueH"); if (h) h.tabIndex = -1; target = (pb && !pb.disabled) ? pb : h; }
    if (target) target.focus();
  }
  // Round 7617 new: the row for a file the player just refused looked exactly like the rows for files that
  // play, and stayed marked active - so the list claimed the broken file was the one playing while the
  // player said it could not play it. The row carries the failure now, and it is driven from
  // showFileError3436(), the one function that writes the error line, so the two cannot drift. It is a
  // statement about the current attempt: the next file that loads wipes it.
  // Round 8627: the mark belongs to the row, not to the selection. One flag plus "i === localIndex" meant a file
  // that failed lost its mark the moment another file loaded, so a person looking down the list could not tell
  // which one was broken. The mark is kept per file now and cleared when that file loads without failing.
  var failedFiles8627 = new Set();
  window.__vpQueueFailMark7617 = function (on) { var f = localFiles[localIndex]; if (!f) return; var had = failedFiles8627.has(f); if (on) failedFiles8627.add(f); else failedFiles8627.delete(f); if (had !== failedFiles8627.has(f)) renderLocalQueue(); };
  function renderLocalQueue() {
    var wrap = $("lpQueueWrap"), list = $("lpQueue"), focused445 = document.activeElement;
    var focusedFile445 = list.contains(focused445) ? focused445.__vpQueueFile445 : null, restore445 = null;
    wrap.hidden = !localFiles.length; list.textContent = "";
    lpTotalPaint();
    document.dispatchEvent(new Event("vp-local-queue443"));
    $("lpQueueH").textContent = T("Selected files") + " (" + localFiles.length + ")";
    $("lpQueueHint").textContent = T("Files stay on this device. After a reload, pick again, tap Play and allow access once. Works in Chrome and Edge, not in Safari yet.");
    localFiles.forEach(function(f,i){
      var li=document.createElement("li"), b=document.createElement("button"), number=document.createElement("span"), name=document.createElement("span"), size=document.createElement("span");
      b.type="button"; b.className="chip"+(i===localIndex?" active":""); b.dataset.fileIndex=i; b.__vpQueueFile445=f;if(f===focusedFile445)restore445=b;
      if(i===localIndex) b.setAttribute("aria-current","true");
      number.className="file-number";number.textContent=String(i+1).padStart(2,"0");name.className="file-name";name.dir="auto";name.textContent=f.name;
      // Round 13440 (w19): a row that names a file should say how big it is, in the units the rest of the page
      // uses - the selection is what a person is about to load.
      size.className="file-size";size.textContent=size13440(f.size);
      b.appendChild(number);b.appendChild(name);
      b.appendChild(size);
      if (failedFiles8627.has(f)) { var bad7617 = document.createElement("span"); bad7617.className = "file-fail"; bad7617.textContent = "⚠ " + T("Could not play"); b.appendChild(bad7617); b.setAttribute("aria-label", T("{name} could not be played").replace("{name}", f.name)); }
      b.addEventListener("click",function(){playLocalAt(i,true);});
      // Round 9369: the row is a file button followed by its own Remove button, so Tab from a file landed on the
      // Remove button in between and a fifty-file queue took a hundred stops to walk. Tab goes file to file now,
      // and Delete on the focused row is the keyboard route to the same removal the button performs.
      b.setAttribute("aria-keyshortcuts","Delete Backspace");
      b.addEventListener("keydown",function(e){if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();removeLocalFile5844(i);}});
      var rm5844=document.createElement("button");rm5844.type="button";rm5844.className="chip";rm5844.dataset.fileRemove=String(i);rm5844.textContent=T("Remove");rm5844.tabIndex=-1;rm5844.setAttribute("aria-label",T("Remove {name} from the selection").replace("{name}",f.name));rm5844.addEventListener("click",function(){removeLocalFile5844(i);});
      var rowWrap5844=document.createElement("div");rowWrap5844.className="row";rowWrap5844.appendChild(b);rowWrap5844.appendChild(rm5844);li.appendChild(rowWrap5844);list.appendChild(li);
    });
    if(restore445)restore445.focus({preventScroll:true});
  }
  // Round 445: a reference-based shuffle bag and reversible listening journey.
  // No File is persisted. Reordering keeps identity; removals and additions reconcile.
  var shuffleState445 = {enabled:false,known:[],bag:[],seen:[],trail:[],cursor:-1,cycle:1};
  function shuffledFiles445(files) {
    var result = files.slice();
    for (var i=result.length-1;i>0;i--) {var j=Math.floor(Math.random()*(i+1)),f=result[i];result[i]=result[j];result[j]=f;}
    return result;
  }
  function syncLocalShuffle445() {
    var s=shuffleState445,playing=localFiles[localIndex];
    if (!lp.lshuffle || !playing) {s.enabled=false;s.known=[];s.bag=[];s.seen=[];s.trail=[];s.cursor=-1;s.cycle=1;return s;}
    if (!s.enabled || !s.known.some(function(f){return localFiles.indexOf(f)>=0;})) {
      s.enabled=true;s.known=localFiles.slice();s.seen=[playing];s.trail=[playing];s.cursor=0;s.cycle=1;
      s.bag=shuffledFiles445(localFiles.filter(function(f){return f!==playing;}));return s;
    }
    var oldCursor=s.cursor;
    s.cursor=s.trail.slice(0,oldCursor+1).filter(function(f){return localFiles.indexOf(f)>=0;}).length-1;
    s.trail=s.trail.filter(function(f){return localFiles.indexOf(f)>=0;});
    s.seen=s.seen.filter(function(f){return localFiles.indexOf(f)>=0;});
    if (s.trail[s.cursor]!==playing) {s.trail=s.trail.slice(0,s.cursor+1);s.trail.push(playing);s.cursor=s.trail.length-1;}
    if(s.seen.indexOf(playing)<0)s.seen.push(playing);
    s.bag=s.bag.filter(function(f){return localFiles.indexOf(f)>=0&&s.seen.indexOf(f)<0;});
    var added=localFiles.filter(function(f){return s.known.indexOf(f)<0&&s.seen.indexOf(f)<0&&s.bag.indexOf(f)<0;});
    s.bag=s.bag.concat(shuffledFiles445(added));s.known=localFiles.slice();
    if(s.trail.length>200){var excess=s.trail.length-200;s.trail.splice(0,excess);s.cursor=Math.max(0,s.cursor-excess);}
    return s;
  }
  function localShuffleStep445(n) {
    var s=syncLocalShuffle445(),target;
    if(!s.enabled||localFiles.length<2)return;
    if(n<0){if(s.cursor<=0)return;target=s.trail[--s.cursor];}
    else if(s.cursor<s.trail.length-1)target=s.trail[++s.cursor];
    else {
      if(!s.bag.length){s.seen=[localFiles[localIndex]];s.bag=shuffledFiles445(localFiles.filter(function(f){return f!==localFiles[localIndex];}));s.cycle++;}
      target=s.bag.shift();if(!target)return;s.seen.push(target);s.trail.push(target);s.cursor=s.trail.length-1;
    }
    playLocalAt(localFiles.indexOf(target),true);
  }
  window.__vpLocalShuffle445 = function () {
    var s=syncLocalShuffle445();
    return {enabled:s.enabled,cycle:s.cycle,previous:s.trail.slice(0,s.cursor).map(function(f){return f.name;}),current:s.trail[s.cursor]?s.trail[s.cursor].name:"",next:s.trail.slice(s.cursor+1).concat(s.bag).map(function(f){return f.name;})};
  };
  function localCanStep443(n) {
    if (!localFiles.length) return false;
    // Round 8806: with nothing open - the file that was playing was removed from the list - the queue can still
    // have files, so the step buttons still have somewhere to go. A dead Next beside two rows is a control that
    // lies about what is available, and the only way on was to hunt for a row and click it.
    if (localIndex < 0) return true;
    if (lp.lshuffle) { var journey445=syncLocalShuffle445(); return localFiles.length>1 && (n>0 || journey445.cursor>0); }
    return !!lp.lrepeat || (n < 0 ? localIndex > 0 : localIndex < localFiles.length - 1);
  }
  function updateLocalButtons() { $("lpPrev").disabled = !localCanStep443(-1); $("lpNext").disabled = !localCanStep443(1); syncLocalTrackActions443(); renderLocalQueue(); reindexFileLine5555(); }
  // Round 8810: the "File 2 of 4: name" line was written when a file opened, and rebuilt when a row above the
  // playing one was removed (round 5844) - but sorting the picked files moves the playing row the same way and left
  // the line describing the old position, so the list showed row 04 and the line still said File 1. Two surfaces
  // naming one fact, disagreeing. The line is rebuilt here from where the file sits now, in the one place every
  // reorder and removal already goes through, and only while it is still the line on screen - the rule round 5553
  // set for the failure sentences: any other message that has taken the line wins and this one stays quiet.
  function reindexFileLine5555() {
    if (!fileLine5555 || localIndex < 0 || !localFiles[localIndex]) return;
    if (sessionMsg.textContent !== fileLine5555.text) return;
    if (fileLineText5555(localIndex, localFiles[localIndex].name) === fileLine5555.text) return;
    setFileLine5555(localIndex, localFiles[localIndex].name);
  }
  function renderLpModes() {
    [["lpShuffleBtn", "lshuffle", "Shuffle"]].forEach(function (x) {
      var b = $(x[0]); if (!b) return;
      b.textContent = T(x[2]) + ": " + T(lp[x[1]] ? "on" : "off");
      b.setAttribute("aria-pressed", String(lp[x[1]])); b.classList.toggle("active", lp[x[1]]);
    });
    var rptBtn = $("lpRepeatBtn");
    if (rptBtn) {
      rptBtn.textContent = lp.lrepeat === 2 ? T("Repeat one") + ": " + T("on") : T("Repeat all") + ": " + T(lp.lrepeat ? "on" : "off");
      rptBtn.setAttribute("aria-pressed", String(lp.lrepeat > 0)); rptBtn.classList.toggle("active", lp.lrepeat > 0);
    }
  }
  [["lpShuffleBtn", "lshuffle"]].forEach(function (x) {
    var b = $(x[0]); if (!b) return;
    /* Measured with the store refusing: the chip said "Shuffle: on" while nothing was saved. saveLp answers now, and a
       refused save puts the flag back before the paint. */
    b.addEventListener("click", function () {
      var prevLpVal = lp[x[1]];
      lp[x[1]] = !lp[x[1]];
      if (saveLp() === false) lp[x[1]] = prevLpVal;
      renderLpModes(); updateLocalButtons();
    });
  });
  (function () { var b = $("lpRepeatBtn"); if (b) b.addEventListener("click", function () { lp.lrepeat = lp.lrepeat >= 2 ? 0 : lp.lrepeat + 1; saveLp(); renderLpModes(); updateLocalButtons(); }); })();
  (window.__relang = window.__relang || []).push(renderLpModes);
  renderLpModes();

  // Round 8874: quote unusual file names as JSON strings. Unlike replacing whitespace,
  // this keeps a real line break, tab, quote or blank name recoverable after pasting.
  function localFileListText8874() {
    return localFiles.map(function (f, i) {
      var mb = f.size ? " (" + (f.size / 1048576).toFixed(f.size < 10485760 ? 1 : 0) + " MB)" : "";
      var name = f.name;
      if (!name.trim() || /["\\\x00-\x1f\x7f\u0085\u2028\u2029]/.test(name) || name !== name.trim()) {
        name = JSON.stringify(name).replace(/[\u0085\u2028\u2029]/g, function (ch) {
          return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
        });
      }
      return (i + 1) + ". " + name + mb;
    }).join("\n");
  }
  // Copy file list (round 218 new 4): a picked batch of local files could be played, shuffled
  // and repeated, but not taken out of the app - noting what is in tonight's folder meant
  // typing names by hand. The Copy list chip next to Shuffle copies them numbered, with each
  // file's size, through the shared hang-safe copy helper.
  (function () {
    var cpBtn = $("lpCopyBtn"); if (!cpBtn) return;
    function paint() { cpBtn.textContent = T("Copy list"); cpBtn.setAttribute("aria-label", T("Copy the selected files as a list")); }
    cpBtn.addEventListener("click", function () {
      if (!localFiles.length) { toast(T("Choose files first, then copy the list.")); return; }
      var text = localFileListText8874();
      vpCopySafe(text, function (ok) { toast(ok ? T("File list copied") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); });
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();

  // Save file list as a text file (round 221 new 4): the picked batch could be copied to
  // the clipboard, but keeping a folder's list (or moving it to a notes app that takes
  // files) meant pasting somewhere first. One chip saves the same numbered list, with
  // each file's size, straight to a .txt download - the same etiquette as the Watch
  // later and notes text saves. The translation entries live inside the main app
  // closure (this block cannot see TR_MSG), same as Sort by size.
  (function () {
    var txtBtn = $("lpTxtBtn"); if (!txtBtn) return;
    function paint() { txtBtn.textContent = T("Save list as text file"); txtBtn.setAttribute("aria-label", T("Save the selected files as a text file")); }
    txtBtn.addEventListener("click", function () {
      if (!localFiles.length) { toast(T("Choose files first, then save the list.")); return; }
      var text = localFileListText8874() + "\n";
      try {
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "video-player-files.txt";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        toast(T("File list download requested. Your browser chooses where it is saved."));
      } catch (e) { window.toastFail9064(T("Could not save the file. Try again.")); }
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();

  // Sort picked files A to Z (round 219 new 4): a picked batch of local files could be
  // shuffled and repeated, but a folder that imports in a jumbled order (camera names,
  // track numbers) could not be tidied without re-picking. One chip orders the picked
  // files by name (natural order, so track 2 comes before track 10), keeps the playing
  // file highlighted at its new place, and says so when the list is already sorted.
  (function () {
    var sortBtn = $("lpSortBtn"); if (!sortBtn) return;
    function paint() { sortBtn.textContent = T("Sort A to Z"); sortBtn.setAttribute("aria-label", T("Sort the selected files A to Z")); }
    sortBtn.addEventListener("click", function () {
      if (!localFiles.length) { toast(T("Choose files first, then sort them.")); return; }
      var playing = localIndex >= 0 ? localFiles[localIndex] : null;
      var sorted = localFiles.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: "base" }); });
      var same = sorted.every(function (f, i) { return f === localFiles[i]; });
      if (same) { toast(T("Files are already in A to Z order.")); return; }
      localFiles = sorted;
      if (playing) localIndex = localFiles.indexOf(playing);
      updateLocalButtons();
      toast(T("Files sorted A to Z."));
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();

  // Round 8670: the link queue's card has a Clear and the picked-file list had only a Remove on each row, so a batch
  // picked by mistake could be undone only by re-picking every other file. This is the same control, and it follows
  // the rule this queue already settled in 443: the playing file is the one row it cannot hand back, because a local
  // file cannot be re-fetched and every reader of the current file (Save the sound, Float on top, the failure
  // sentences) would go on naming a file the list no longer holds. The rows go, the file on screen keeps playing
  // untouched - no pause, no reload, no seek - and the undo puts the same files back in the same order.
  (function () {
    var clearBtn = $("lpClearSel8670"); if (!clearBtn) return;
    function paint() { clearBtn.textContent = T("Clear other files"); clearBtn.setAttribute("aria-label", T("Remove every other file from the selection. The playing file stays open.")); }
    clearBtn.addEventListener("click", function () {
      var keep = localIndex >= 0 ? localFiles[localIndex] : null, dropped = localFiles.length - (keep ? 1 : 0);
      if (!dropped) { toast(T(keep ? "Only the playing file is left in the selection." : "Choose files first, then clear them.")); return; }
      discardClearUndo8839();
      var removed8839 = localFiles.map(function (f, i) { return {file: f, index: i}; }).filter(function (row) { return row.file !== keep; });
      localFiles = keep ? [keep] : []; localIndex = keep ? 0 : -1;
      // Round 8836: this only edits the queue. The position line repaints if it is still showing,
      // while a message about the unchanged source (such as Finished) keeps the status line.
      lpPickPaint(); renderLocalQueue(); lpTotalPaint(); updateLocalButtons();
      var said = keep ? T(dropped === 1 ? "Cleared 1 other file. The playing file stays open." : "Cleared {n} other files. The playing file stays open.").replace("{n}", String(dropped))
                      : T("Cleared {n} files.").replace("{n}", String(dropped));
      // Round 8839: reverse only Clear, not later additions or a later choice of open file.
      clearUndo8839 = window.toastUndo(said, function () {
        clearUndo8839 = null;
        var open = localFiles[localIndex], restored = localFiles.slice();
        var keys = new Set(restored.map(window.__vpFileKey8857));
        removed8839.forEach(function (row) {
          var key = window.__vpFileKey8857(row.file);
          if (keys.has(key)) return;
          keys.add(key);
          restored.splice(Math.min(row.index, restored.length), 0, row.file);
        });
        localFiles = restored; localIndex = open ? restored.indexOf(open) : -1;
        lpPickPaint(); renderLocalQueue(); lpTotalPaint(); updateLocalButtons();
      }, T("Selection restored."));
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();

  // Sort picked files by size (round 220 new 5): a picked batch could be ordered A to Z,
  // but clearing space or finding the one heavy clip in tonight's folder meant reading
  // every size in the list. One chip orders the picked files largest first, keeps the
  // playing file highlighted at its new place, and says so when the list already is in
  // size order - the same etiquette as Sort A to Z. Hindi and Gujarati text, What's new
  // (kept at 10) and feature finder included.
  // The translation entries for this chip live inside the main app closure (next to the
  // What's new list) - this separate script block cannot see TR_MSG (the live headless
  // check caught the ReferenceError before this shipped as a silent English-only chip).
  (function () {
    var sizeBtn = $("lpSizeBtn"); if (!sizeBtn) return;
    function paint() { sizeBtn.textContent = T("Sort by size"); sizeBtn.setAttribute("aria-label", T("Sort the selected files from largest to smallest")); }
    sizeBtn.addEventListener("click", function () {
      if (!localFiles.length) { toast(T("Choose files first, then sort them.")); return; }
      var playing = localIndex >= 0 ? localFiles[localIndex] : null;
      var sorted = localFiles.slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
      var same = sorted.every(function (f, i) { return f === localFiles[i]; });
      if (same) { toast(T("Files are already in size order.")); return; }
      localFiles = sorted;
      if (playing) localIndex = localFiles.indexOf(playing);
      updateLocalButtons();
      toast(T("Files sorted by size, largest first."));
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();

  // Sort picked files by date (round 229 new 5): the camera roll hands over clips in
  // whatever order the picker felt like, and the video you shot an hour ago sat somewhere
  // in the middle. One chip orders the picked files newest first, keeps the playing file
  // highlighted at its new place, and says so when the list already is in date order -
  // the same etiquette as Sort by size next to it. Translation strings live in the main
  // closure with the other local-player strings; What's new and feature finder included.
  (function () {
    var dateBtn = $("lpDateBtn"); if (!dateBtn) return;
    function paint() { dateBtn.textContent = T("Sort by date"); dateBtn.setAttribute("aria-label", T("Sort the selected files from newest to oldest")); }
    dateBtn.addEventListener("click", function () {
      if (!localFiles.length) { toast(T("Choose files first, then sort them.")); return; }
      var playing = localIndex >= 0 ? localFiles[localIndex] : null;
      var sorted = localFiles.slice().sort(function (a, b) { return (b.lastModified || 0) - (a.lastModified || 0); });
      var same = sorted.every(function (f, i) { return f === localFiles[i]; });
      if (same) { toast(T("Files are already in date order.")); return; }
      localFiles = sorted;
      if (playing) localIndex = localFiles.indexOf(playing);
      updateLocalButtons();
      toast(T("Files sorted by date, newest first."));
    });
    (window.__relang = window.__relang || []).push(paint);
    paint();
  })();
  var localPlayRequest445 = 0;
  function localPlay() {
    var request=++localPlayRequest445,source=curUrl,p=vid.play();
    if(p&&p.catch)p.catch(function(error){
      if(request!==localPlayRequest445||source!==curUrl||vid.getAttribute("src")!==source||vid.hidden||!vid.paused||(error&&error.name==="AbortError"))return;
      /* Round 16897 (w31): the file on screen was refused a moment ago and both surfaces already say why - a rejection
         that arrives after that must not replace the sentence with the generic one. refusedLineKeepsTODAY */
      if(vid.dataset.refuse5548&&vid.dataset.refuse5548===source){{delete vid.dataset.refuse5548;return;}}
      /* Round 16932 (w31): the same rejection wrote the generic sentence over a picked file whose bytes were still being
         read. The rejection is remembered and the sniff decides. unsniffedSaysNothingTODAY */
      if(/^blob:/i.test(source||"")&&vid.dataset.sniffed5548!==source){{vid.dataset.sniffErr5548="1";return;}}
      sessionMsg.textContent=T(error&&error.name==="NotAllowedError"?"Tap Play on the local player to continue. Your browser blocked automatic playback.":window.__vpCouldNotPlayFile8669());
    });
  }
  /* Round 15008 (w16): the queue stepped to another file and nothing said which. The dock's own line for a local file
     already knew the name - and it was wiped on the next video event, because the test that decides "a link has taken
     the dock" read the shared seek bar's length, which the local player also drives: measured, the name lived 340 ms in
     #infoTitle and the tab title went back to "HD Video Player", while the dock's line kept the empty prompt. The gate
     below reads the app's own source flag instead, so the dock's line, its mini title and the tab title (which follows
     #infoTitle by the page's one title rule) all name the file for as long as it is the source.
     This door also says it once, in a live region, in the app's own words: every way into the queue - a pick, the dock's
     Next chip, the card's Next chip, a queue row, the end of a file - lands here, and a file that closes or a link that
     takes the player clears it, so no name stays behind the file it belonged to. */
  function nameNowPlaying5512(name) {
    var live5512 = document.getElementById("lpNowName5512");
    if (!live5512) return;
    /* Round 17090 (w29): the line is written when a file becomes current, and a language chosen afterwards left it in the
       language it was written in - measured with a file loaded: it read "Now playing: clip20.webm" in Hindi and in
       Gujarati while the rest of the player answered. The name it was said for is kept, so a switch says it again. */
    live5512.setAttribute("data-name5512", name || "");
    var line5512 = name ? T("Now playing: {t}").replace("{t}", name) : "";
    if (live5512.textContent !== line5512) live5512.textContent = line5512;
  }
  (window.__relang = window.__relang || []).push(function () {
    var live5512 = document.getElementById("lpNowName5512");
    if (live5512) nameNowPlaying5512(live5512.getAttribute("data-name5512") || "");
  });
  function playLocalAt(i, auto) {
    if (i < 0 || i >= localFiles.length) return;
    // Round 13228 (lane 13): a file becoming current is what a step is. The floating window's re-arm reads this flag so it can
    // tell a step, where the person still wants the window, from a close, where they do not.
    pipStep13228 = true;
    saveLocalPositionNow(); localIndex = i; var f = localFiles[i];
    // Round 8640: the "could not be played" line belonged to the file that failed and stayed up while the next
    // file was loading, so a file a person had just picked was announced as damaged before it had a chance to
    // play - while the row beside it was already clean, because the mark is kept per File object (8627). The
    // line goes when the next file opens, here, the one place every door into the queue goes through.
    showFileError3436(false);
    // Round 7543 fix: the resume point was keyed by the name and the byte size alone, so two different
    // videos that share both (a "video.mp4" downloaded twice, same length) shared one position and the
    // second opened where the first was left. The file's last-modified time is part of the key now, so a
    // file resumes where it was and a different file with the same name and size starts at the beginning.
    posKey = window.__vpFileKey8857(f); touchActivity9384(); if (window.__vpRenderPractice8857) window.__vpRenderPractice8857();
    show(URL.createObjectURL(f), true); vid.dataset.fileName276 = f.name; vid.dataset.fileSize5575 = String(f.size); vid.dataset.fileModified7544 = String(f.lastModified || 0); updateLocalButtons();
    setFileLine5555(localIndex, f.name);
    nameNowPlaying5512(f.name);
    // Round 8824: while an interruption holds playback the file loads where it belongs and stays paused, so the
    // card's own answer decides it - "Keep it paused" and "Pause here" leave it at the start, the two carry-on
    // answers and the break's own resume start it. The press that chose this file is still honoured; it is the
    // card, not the queue, that decides whether playback continues.
    // Round 8828: and that rule is not about this door. Every route that starts or continues playback while a
    // card holds it passes the same gate - the play element's own play event enforces it for routes added later,
    // and the queue asks it here before it even tries.
    if (auto && !(window.__vpPlayHeld && window.__vpPlayHeld())) localPlay();
  }
  function localStep(n) {
    if (!localFiles.length) return;
    // Round 8806: nothing open, so a step starts at the end of the queue it is stepping from: Next at the first
    // file, Previous at the last. Shuffle starts its journey from that file, the way it would from a row press.
    if (localIndex < 0) { playLocalAt(n > 0 ? 0 : localFiles.length - 1, true); return; }
    if (lp.lshuffle) { localShuffleStep445(n); return; }
    var t = localIndex + n;
    if (lp.lrepeat) t = ((t % localFiles.length) + localFiles.length) % localFiles.length;
    if (t >= 0 && t < localFiles.length) playLocalAt(t, true);
  }
  $("lpPrev").addEventListener("click",function(){localStep(-1);});
  $("lpNext").addEventListener("click",function(){localStep(1);});
  // Round 208 fix 5: the native file input always spoke the browser's own language
  // ("Choose Files" / "No file chosen" in English) inside a translated page - seen live
  // in Hindi. The input is now hidden and a translated chip opens it, with a translated
  // status line that follows the choice (the lpSubFile picker already used this pattern).
  var lpPickBtn = $("lpPickBtn"), lpPickName = $("lpPickName");
  // Round 8602: removing the open file clears the native input; an empty selection returns to the boot prompt.
  // Round 8812: the picker label describes the selection, even when the native input is empty.
  // Round 13225 (w17): the name under the Choose files chips is capped at two lines with the family's head-and-tail
  // treatment, because a long name made the card grow without a limit. The whole name stays in the element's text (an
  // sr-only child) and the painted halves are aria-hidden, so the live region still announces the file's name once and in
  // full while the eye gets two lines. This section can be closed, so the fit is the family's own trigger, published by
  // app-1 as window.__vpFitWhenShown13224: a row with no box cannot be measured, and a second trigger would drift from the
  // one the lists use.
  function vpPickNameFit13225() {
    if (!lpPickName) return;
    // Round 13236 note for the next reader: this function never spells the paint line's assignment. The meta-guard round13142
    // finds the paint by the first occurrence of that literal and rewrites it to a bare sentence to prove the direction
    // guard still catches it; a second occurrence here would make it rewrite the wrong statement and the meta-guard would
    // then pass on a tree where it must fail.
    var el = lpPickName;
    var srOld = lpPickName.querySelector(".vp-name-sr");
    var whole = srOld ? (srOld.textContent || "") : (lpPickName.textContent || "");
    var done = function () {
      if (lpPickName.classList.contains("vp-name-split")) return true;
      if (lpPickName.clientWidth <= 0 || lpPickName.clientHeight <= 0) return false;
      var lh = parseFloat(window.getComputedStyle(lpPickName).lineHeight) || 21;
      if (lpPickName.scrollHeight <= lh * 2 + 2) return true;
      var sr = document.createElement("span"); sr.className = "sr-only vp-name-sr"; sr.textContent = whole;
      var head = document.createElement("span"); head.className = "vp-name-head"; head.setAttribute("aria-hidden", "true"); head.textContent = whole;
      var tail = document.createElement("span"); tail.className = "vp-name-tail"; tail.setAttribute("aria-hidden", "true");
      el.textContent = "";
      lpPickName.appendChild(sr); lpPickName.appendChild(head); lpPickName.appendChild(tail);
      lpPickName.classList.add("vp-name-split");
      var n = Math.min(whole.length, 40), tries = 0;
      tail.textContent = "\u2026" + window.__vpTailFrom13270(whole, n);
      while (n > 4 && tail.scrollWidth > tail.clientWidth + 1 && tries++ < 60) { n -= 1; tail.textContent = "\u2026" + window.__vpTailFrom13270(whole, n); }
      return true;
    };
    // A long name can be replaced by a short one: undo the split first, or the second paint measures the two halves
    // instead of the whole name.
    if (lpPickName.classList.contains("vp-name-split")) { lpPickName.classList.remove("vp-name-split"); el.textContent = whole; }
    var fit = window.__vpFitWhenShown13224;
    if (fit) fit(lpPickName, done); else done();
  }
  function lpPickPaint() {
    if (!lpPickBtn || !lpPickName) return;
    lpPickBtn.textContent = T("📁 Choose files");
    // Round 8812: this line asked the file input how many files it held, and Choose a folder fills the list
    // without touching that input - so a folder selection was announced as "No file chosen" beside three rows and
    // a playing file. It names the selection now, the same fact the rows and the "File n of m" line name, and the
    // counter it used to keep in step by hand is gone: a count kept separately can disagree
    // with the list. An empty selection still returns to the boot prompt.
    var pickedNow8812 = localFiles.length;
    lpPickName.textContent = !pickedNow8812 ? T("No file chosen") : (pickedNow8812 === 1 && localFiles[0] ? localFiles[0].name : T("{n} files chosen").replace("{n}", pickedNow8812));
    vpPickNameFit13225();
  }
  if (lpPickBtn) lpPickBtn.addEventListener("click", function () { file.click(); });

  // Round 8857: one pick of a folder, and its videos join the list instead of replacing it. Where the browser has no
  // directory picker the same input opens the multi-file picker and the chip says "Choose files instead", so it is
  // never a button that does nothing. Duplicates are recognised by __vpFileKey8857 - the one fact that says which file
  // this is - so a video already here is counted as already here rather than added twice, a file that cannot play is
  // skipped and counted, and the note at the end gives both numbers.
  var lpFolder = $("lpFolder"), lpFolderBtn = $("lpFolderBtn");
  if (lpFolder && lpFolderBtn) {
    var canFolder8857 = typeof lpFolder.webkitdirectory !== "undefined";
    var paintFolder8857 = function () { lpFolderBtn.textContent = "📂 " + T(canFolder8857 ? "Choose a folder" : "Choose files instead"); };
    lpFolderBtn.addEventListener("click", function () { lpFolder.click(); });
    lpFolder.addEventListener("change", function () {
      var list = Array.prototype.slice.call(lpFolder.files || []);
      lpFolder.value = "";
      window.__vpAddFiles8857(list);
    });
    (window.__relang = window.__relang || []).push(paintFolder8857);
    paintFolder8857();
  }
  window.__vpAddFiles8857 = function (list) {
    var all = Array.prototype.slice.call(list || []);
    var out = { added: 0, already: 0, repeated: 0, skipped: 0 };
    if (!all.length) return out;
    var playable = all.filter(function (f) { return typeof window.__vpFilePlayable5577 !== "function" || window.__vpFilePlayable5577(f); });
    out.skipped = all.length - playable.length;
    var have = {};
    localFiles.forEach(function (f) { have[window.__vpFileKey8857(f)] = 1; });
    // Round 8867: count every picked file, including repeated keys inside this folder.
    // A repeated key in this pick is not the same as a file that was already queued.
    var fresh = [], seen = Object.create(null);
    playable.forEach(function (f) {
      var k = window.__vpFileKey8857(f);
      if (have[k]) { out.already++; return; }
      if (seen[k]) { out.repeated++; return; }
      seen[k] = 1; fresh.push(f);
    });
    if (!fresh.length && !out.already && !out.skipped) { toast(T("That folder holds no videos.")); return out; }
    var wasEmpty = !localFiles.length;
    fresh.forEach(function (f) { localFiles.push(f); });
    out.added = fresh.length;
    lpPickPaint(); renderLocalQueue(); lpTotalPaint();
    if (typeof updateLocalButtons === "function") updateLocalButtons();
    if (wasEmpty && localFiles.length) playLocalAt(0, false);
    var parts = [T("Added {n} videos").replace("{n}", out.added)];
    if (out.already) parts.push(out.already === 1 ? T("1 was already here") : T("{n} were already here").replace("{n}", out.already));
    if (out.repeated) parts.push(T("Duplicates in this pick skipped: {n}.").replace("{n}", out.repeated));
    if (out.skipped) parts.push(T("Skipped files that cannot be played here: {n}.").replace("{n}", out.skipped));
    toast(parts.join(" \u00b7 "));
    return out;
  };
  (window.__relang = window.__relang || []).push(lpPickPaint);
  lpPickPaint();
  // Round 8638: the same file picked twice in one batch became two rows with the same name, and because the
  // failure mark is kept per File object (8627) only one of them carried it - two rows a person cannot tell
  // apart, one saying the file failed and one not, both bound to fail the same way. The link queue already
  // refuses a duplicate address (8637); a batch now refuses a duplicate file by the key the app already uses for
  // a file's identity, name|size|lastModified, so a copy under another name stays its own row.
  function dedupePicked8627(list) {
    var seen = {}, keep = [];
    list.forEach(function (f) { var k = window.__vpFileKey8857(f); if (seen[k]) return; seen[k] = 1; keep.push(f); });
    return keep;
  }
  file.addEventListener("change", function () {
    // An empty/cancelled picker is not a request to discard the active queue.
    var offered445 = Array.prototype.slice.call(file.files || []);
    var picked445 = dedupePicked8627(offered445);
    if (!picked445.length) return;
    /* Round 14329 (w31): this door dropped copies that repeat inside one pick and said nothing, so a person
       who picked six files and had two copies was told "4 files chosen" with no word about the two. Round 8867
       counted repeats for the folder door; this door counts them now and the notice names them. */
    replaceQueue8862(picked445, 0, offered445.length - picked445.length);
  });
  // Round 274: one door for "open these files" used by the drop zone (and Open with).
  // Round 5577's rule - one implementation since 8644: a file labelled video or audio is accepted, a
  // file with no type and no media extension is accepted (a recording the system hands over unlabelled), and only
  // a file that is positively something else is refused - lived only inside the drop handler. The door 274 built
  // for "Open with" had no rule, so a text file or a photo became a queue row that existed only to fail. The same
  // rule now has a name the other doors can call. The drop zone's own copy is left exactly as 5577 wrote it.
  window.__vpFilePlayable5577 = function (f) {
    var t = ((f && f.type) || "").toLowerCase(), name = (f && f.name) || "";
    var ext = (name.split(".").pop() || "").toLowerCase(), hasExt = /\.[A-Za-z0-9]{1,6}$/.test(name);
    if (/^(video|audio)\//.test(t)) return true;
    // Round 8643: a file the app saved itself can carry a label that no longer describes it - the offline shelf
    // stores a copy when the browser labels it media OR when its name ends in a media extension (432), so a real
    // recording saved under a stale label was refused here and the person told to save a file the app already had.
    // A media extension in the name is a fact about the file; a label that says otherwise is what an earlier step
    // claimed. The extension wins, and the player still says what happened if the bytes cannot be decoded.
    if (hasExt && ["mp4", "webm", "mkv", "mov", "m4v", "mp3", "m4a", "aac", "ogg", "oga", "opus", "weba", "wav", "flac"].indexOf(ext) >= 0) return true;
    if (t && t !== "application/octet-stream") return false;
    if (!hasExt) return true;
    return ["mp4", "webm", "mkv", "mov", "m4v", "mp3", "m4a", "aac", "ogg", "oga", "opus", "weba", "wav", "flac"].indexOf(ext) >= 0;
  };
  // Round 8862: two doors replace the whole selection - the file picker and the drop zone (which "Open with" also
  // uses). Round 8861 gave the picker a note with both numbers and an Undo; the drop zone did the same act silently, so
  // a dropped list arrived with no word and no way back. One function now does the act for both doors, because two
  // doors that replace a list must not disagree about whether they say so.
  function replaceQueue8862(list, skipped, repeated) {
    discardClearUndo8839();
    var oldList = localFiles.slice(), oldIndex = localIndex, wasPlaying = !vid.paused && !vid.ended;
    var oldSticky = oldIndex < 0 && failMsg5553 && sessionMsg.textContent === failMsg5553.text ? failMsg5553 : null;
    var kept = {}; list.forEach(function (f) { kept[window.__vpFileKey8857(f)] = 1; });
    var replaced = oldList.filter(function (f) { return !kept[window.__vpFileKey8857(f)]; }).length;
    /* Round 14719 (w5): picking a file that is already in the queue said "Added 1 video" - a claim about an
       addition the list did not take, because the row it matched was already there. Measured: the same file picked
       twice left one row and the note still read "Added 1 video". The note counts what was already here and claims
       only the files the list actually gained. */
    var hereR = 0;
    try {
      var oldKeysR = {};
      oldList.forEach(function (f) { oldKeysR[window.__vpFileKey8857(f)] = 1; });
      list.forEach(function (f) { if (oldKeysR[window.__vpFileKey8857(f)]) hereR++; });
    } catch (eR) { hereR = 0; }
    window.__vpFreshQueue = list.length - hereR;
    var freshR = window.__vpFreshQueue;
    if (hereR) repeated = (repeated || 0) + hereR;
    localFiles = list;
    lpPickPaint();
    playLocalAt(0, false);
    // Round 8868: one notice owns both the replacement and skipped-file counts. A second toast
    // hid the first one. With nothing to replace, only the skipped-file notice is needed.
    var skipNote = skipped ? T("Skipped files that cannot be played here: {n}.").replace("{n}", skipped) : "";
    var repeatedNote = repeated ? (repeated === 1 ? T("1 was already here") : T("{n} were already here").replace("{n}", repeated)) : "";
    if (!oldList.length) { var firstNote = [repeatedNote, skipNote].filter(Boolean).join(" \u00b7 "); if (firstNote) toast(firstNote); return; }
    // Round 9376: "Added 1 video" is a claim about the files, and at this point the app has only looked at their
    // names. A file that turned out not to be media was still counted as a video, so the notice said "Added 1 video"
    // over a row the app had just marked "Could not play" - the screen claiming something it could not deliver. The
    // notice waits for the first file's own outcome now: a file that loads speaks exactly as before, one that fails
    // leaves the count out and keeps the part that is still true ("1 file replaced"), and when nothing is left to say
    // it says nothing at all, because the row's own line is the specific message and names the way out.
    var speak8862 = function (counted) {
    var said = [];
    if (counted !== false && freshR > 0) said.push(freshR === 1 ? T("Added 1 video") : T("Added {n} videos").replace("{n}", String(freshR)));
    if (freshR > 0) said.push(replaced === 0 ? T("nothing replaced") : (replaced === 1 ? T("1 file replaced") : T("{n} files replaced").replace("{n}", String(replaced))));
    if (repeatedNote) said.push(repeatedNote);
    if (skipNote) said.push(skipNote);
    var note = said.join(" · ");
    // Round 14634 (w5): the note is the last word about this action, and a refused save printed its sentence
    // first and this one after it, so the screen ended on "Added 1 video" while the store had taken nothing.
    // A save refused in the same breath says so here too, so the last word is never a success the device did not keep.
    try { var refusedN = window.__vpSaveRefusedN; if (refusedN && Date.now() - refusedN < 4000) note += " · " + T("not saved: browser storage is full or blocked"); } catch (eRefN) {}
    if (typeof window.toastUndo !== "function") { toast(note); return; }
    window.toastUndo(note, function () {
      // Round 8865: an old queue can have rows but no open file (Remove on the active row).
      // Replacing opened a new source; restoring only the rows left that unrelated source open.
      if (oldIndex < 0) {
        stopLocalPlayback5844(); posKey = null; fileLine5555 = null;
        showFileError3436(false);
        if (oldSticky) setStickyMsg5570(oldSticky.build, oldSticky.id);
        else { failMsg5553 = null; sessionMsg.textContent = T(LP_DEF); }
      }
      localFiles = oldList; localIndex = oldIndex;
      lpPickPaint(); renderLocalQueue(); lpTotalPaint(); updateLocalButtons();
      if (oldIndex >= 0 && oldList[oldIndex]) playLocalAt(oldIndex, wasPlaying);
    }, T("Selection restored."));
    };
    // The first file's own answer, once: loadedmetadata means it opened, error means it did not. The timer is the
    // fallback for a file that is slow enough that neither has happened yet, and it keeps today's wording because
    // nothing has contradicted it yet.
    var spoke9376 = false;
    var once9376 = function (ok) {
      if (spoke9376) return;
      spoke9376 = true;
      clearTimeout(timer9376);
      vid.removeEventListener("loadedmetadata", ok9376);
      vid.removeEventListener("error", fail9376);
      speak8862(ok);
    };
    var ok9376 = function () { once9376(true); }, fail9376 = function () { once9376(false); };
    var timer9376 = setTimeout(function () { once9376(true); }, 2500);
    vid.addEventListener("loadedmetadata", ok9376);
    vid.addEventListener("error", fail9376);
  }
  window.vpOpenFiles = function (list) {
    var a = Array.prototype.slice.call(list || []);
    if (!a.length) return false;
    // Round 8642: the app already knows a text file or a photo cannot play, so this door does not hand one to the
    // queue to fail there - it refuses it in the drop zone's own words, and says how many it left out of a mixed
    // list (5578). A file that might play - a video the picker does not list, an unlabelled recording - still comes
    // through, which is what round 274 built this door for.
    var kept8642 = a.filter(window.__vpFilePlayable5577);
    if (!kept8642.length) { window.toastFail9064(T("That file cannot be played here.")); return false; }
    var skipped8642 = a.length - kept8642.length;
    replaceQueue8862(dedupePicked8627(kept8642), skipped8642);
    /* Round 17691 (w5): the line that says how many files were left out of a mixed list is a plain note, and a
       plain note gives up the line to whatever is already on it - measured on this door: a mixed list right after
       boot opened the film and never said it had skipped the text file, because another note was still on the line,
       and when a failure note wins instead a person reads "That file cannot be played here.", which says nothing
       opened at all. The count is a refusal of part of the list, so it is raised as a failure note when the plain
       one did not reach the line: one sentence, and the same words the app already uses for it. */
    if (skipped8642 > 0) {
      setTimeout(function () {
        try {
          var line8642 = T("Skipped files that cannot be played here: {n}.").replace("{n}", String(skipped8642));
          var t8642 = document.getElementById("vpToast");
          var shown8642 = (t8642 && t8642.classList.contains("show")) ? (t8642.textContent || "") : "";
          if (shown8642.indexOf(line8642) < 0 && window.toastFail9064) window.toastFail9064(line8642);
        } catch (e8642) {}
      }, 250);
    }
    return true;    var kept8642 = a.filter(window.__vpFilePlayable5577);
    if (!kept8642.length) { window.toastFail9064(T("That file cannot be played here.")); return false; }
    replaceQueue8862(dedupePicked8627(kept8642), a.length - kept8642.length);
    return true;
  };
  window.vpLocalPlan276 = function () { return { format: 'vp-local-playlist', version: 1, files: localFiles.map(function(f){return {name:f.name,size:f.size,lastModified:f.lastModified||0};}), index:Math.max(0,localIndex), position:isFinite(vid.currentTime)?vid.currentTime:0 }; };
  function seekRecipe8872(saved, duration) {
    var opened = Math.max(0, Math.min(saved, Math.max(0, duration - 0.1)));
    try {
      vid.currentTime = opened;
      if (saved > duration) vid.dispatchEvent(new CustomEvent("vp-recipe-clamped8872", { detail: { saved: saved, opened: vid.currentTime } }));
    } catch (err) {}
  }
  window.vpRestoreLocalPlan276 = function (files,index,position) {
    if(!files.length)return;discardClearUndo8839();localFiles=files.slice();lpPickPaint();
    playLocalAt(Math.max(0,Math.min(files.length-1,index)),false);var source=curUrl;
    // Round 8812: this gave up when the element did not know the length at loadedmetadata, so a headerless file
    // never resumed where it was left. It asks the one function instead, and if the length is still not known it
    // waits for it: the offscreen learner calls back into this once it has the number.
    vid.addEventListener('loadedmetadata',function restore(){
      vid.removeEventListener('loadedmetadata',restore);
      if(curUrl!==source)return;
      var knownR = (typeof knownLen8812 === "function") ? knownLen8812() : ((isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null);
      if (knownR) { seekRecipe8872(position, knownR); return; }
      if (typeof position === "number" && isFinite(position) && position > 0) vid.dataset.pendingRestore8812 = String(position);
    },{once:true});
  };
  function mediaAction(name, fn) { if (session) try { session.setActionHandler(name, fn); } catch(e) {} }
  // Round 8831: releasing the local source releases its OS controls as well. The picked files may
  // still be in the queue, but ownership is claimed again only when a source starts playing.
  function releaseLocalMediaSession8831() {
    if (!localSessionOwned443) return;
    localSessionOwned443 = false;
    if (!session) return;
    session.metadata = null;
    session.playbackState = "none";
    ["play", "pause", "stop", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach(function(name) { mediaAction(name, null); });
    try { if (session.setPositionState) session.setPositionState(); } catch(e) {}
  }
  var lastPosState = 0;
  // Round 9877 (lane 13): one writer for the card's state, fed by the element itself. Four rounds each found a route
  // that wrote this state its own way - claiming the session said "playing", the pause said "paused", the ended path
  // said "none" in some branches only, and a seek to the end while paused said nothing at all - so the same file could
  // read two different things depending on how the person got there. Every route now calls this, and it asks the
  // element: nothing loaded is "none", ended is "none", paused is "paused", and otherwise it is "playing".
  function msSync443() {
    if (!localSessionOwned443 || !session) return;
    try {
      if (!vid.currentSrc && !vid.getAttribute("src")) { session.playbackState = "none"; return; }
      session.playbackState = vid.ended ? "none" : (vid.paused ? "paused" : "playing");
      // Round 13200 (lane 13): the album field carried the app's own name and nothing else, so a lock screen showing the
      // second of three files said "HD Video Player". This is the one place that knows the position, so it says it here;
      // a single file keeps the name it had, because a position in a queue of one is noise.
      var pos13200 = (localIndex >= 0 && localFiles.length > 1) ? (window.__vpOfPair17756 ? window.__vpOfPair17756(localIndex + 1, localFiles.length) : ((localIndex + 1) + " of " + localFiles.length)) : "HD Video Player";
      /* Round 16177 (w19): with one file there is no position to say and this fallback is the app's own name, so a
         tagged song's album was replaced by "HD Video Player" on the first play. When the tags name the file that is
         playing and there is no position to say, the card keeps the album the tags gave it. */
      var tagm16177 = window.__vpMsTag16177, curm16177 = vid.getAttribute("src") || vid.currentSrc || "";
      if (tagm16177 && tagm16177.title && tagm16177.src && tagm16177.src === curm16177 && localFiles.length <= 1) {
        if (window.MediaMetadata && session.metadata && !session.metadata.album) {
          session.metadata = new MediaMetadata({ title: session.metadata.title, artist: session.metadata.artist, album: tagm16177.album || "HD Video Player", artwork: session.metadata.artwork });
        }
      } else if (window.MediaMetadata && session.metadata && session.metadata.album !== pos13200) {
        var pm13200 = session.metadata;
        session.metadata = new MediaMetadata({ title: pm13200.title, artist: pm13200.artist, album: pos13200, artwork: pm13200.artwork });
      }

    } catch (e) {}
  }
  function updatePosState(force) {
    // Round 9876 (lane 13): a file dragged to its very end while paused sets `ended` without firing an "ended" event,
    // so the only thing that had written the card's state was the pause, and a finished file read "paused" - while
    // the same file played to its end read "none". The end is the end however the person got there, and this runs on
    // every time update and every seek.
    msSync443();
    if (!localSessionOwned443 || !session || !session.setPositionState) return;
    var now = Date.now();
    if (!force && now - lastPosState < 900) return;
    lastPosState = now;
    try {
      if (!(vid.duration > 0) || !isFinite(vid.duration)) return;
      session.setPositionState({ duration: vid.duration, position: Math.min(vid.currentTime, vid.duration), playbackRate: vid.playbackRate || 1 });
    } catch (e) {}
  }
  function captureArtwork() {
    if (!localSessionOwned443 || !session || !window.MediaMetadata || !(vid.videoWidth > 0)) return;
    try {
      var w = 320, h = Math.max(1, Math.round(w * vid.videoHeight / vid.videoWidth));
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(vid, 0, 0, w, h);
      var url = cv.toDataURL("image/jpeg", 0.7);
      // Round 13168 fix: this capture is here to put a still on the lock screen, not to name the file. The app names a
      // local file itself - its name without the extension, artist "Local file" - and writing the raw file name here
      // replaced that name 1.2 s into every playback. Keep what the session already says and replace only the artwork.
      var prevMd = session.metadata;
      session.metadata = new MediaMetadata({ title: prevMd && prevMd.title ? prevMd.title : (localIndex >= 0 && localFiles[localIndex] ? localFiles[localIndex].name : "Local media"), artist: prevMd && prevMd.artist ? prevMd.artist : "HD Video Player", album: prevMd && prevMd.album ? prevMd.album : "", artwork: [{ src: url, sizes: w + "x" + h, type: "image/jpeg" }] });
    } catch (e) {}
  }
  function syncLocalTrackActions443() {
    if (!localSessionOwned443) return;
    // Round 13994 (lane 13): this set both actions from the LOCAL file list alone, and that list holds one file while a link queue of
    // two rows sits behind it - so a playing local file had its next and previous cleared off the card while the app's own
    // #nextBtn and #prevQueueBtn were live on screen, and a lock screen or a car display had no way to reach the next track.
    // The local list still steps locally when it can. When it cannot but the page's queue can, the card presses the same two chips
    // the link path already presses (round 12500): the card offers what the app can do, not what one list happens to hold.
    var pagePrev273 = document.getElementById("prevQueueBtn"), pageNext273 = document.getElementById("nextBtn");
    var pageCanStep273 = !!(pagePrev273 && !pagePrev273.disabled && pageNext273 && !pageNext273.disabled);
    mediaAction("previoustrack", localCanStep443(-1) ? function(){localStep(-1);} : (pageCanStep273 ? function(){ if (pagePrev273 && !pagePrev273.disabled) pagePrev273.click(); } : null));
    mediaAction("nexttrack", localCanStep443(1) ? function(){localStep(1);} : (pageCanStep273 ? function(){ if (pageNext273 && !pageNext273.disabled) pageNext273.click(); } : null));
  }
  // Round 13228 (lane 13): a person watching a local queue in the floating window pressed Next and the window was gone - the
  // next file played in the page and nothing brought the window back. The app now remembers that the window was wanted: it is
  // set when a window opens, cleared when the person closes it, and kept across a step, so the new file goes back into the
  // window it was asked for. A step taken while nothing was floating opens nothing, and a close is never undone by a step.
  var pipWanted13228 = false, pipStep13228 = false;
  vid.addEventListener("enterpictureinpicture", function () { pipWanted13228 = true; });
  vid.addEventListener("leavepictureinpicture", function () { if (!pipStep13228) pipWanted13228 = false; });
  vid.addEventListener("playing", function () {
    if (!pipStep13228) return;
    pipStep13228 = false;
    if (!pipWanted13228 || document.pictureInPictureElement || !(vid.videoWidth > 0)) return;
    try { var pipR13228 = vid.requestPictureInPicture(); if (pipR13228 && pipR13228.catch) pipR13228.catch(function () {}); } catch (e) {}
  });
  function claimLocalSession() {
    // A queued play event may arrive after Pause or a source switch.
    if (!session || vid.paused || vid.hidden || !vid.getAttribute("src")) return;
    /* Round 16177 (w19): this runs on every play event, so one pause and one resume put the raw file name and
       "HD Video Player" over a tagged song's card. The tags are read after this writer first runs, and nothing told it
       they exist, so the card the reader had built was replaced by the file name. When the tags name the file that is
       playing, the card is theirs and this writer leaves it alone. */
    var tag16177 = window.__vpMsTag16177, cur16177 = vid.getAttribute("src") || vid.currentSrc || "";
    var tagged16177 = !!(tag16177 && tag16177.title && tag16177.src && tag16177.src === cur16177);
    if (window.MediaMetadata && !tagged16177) session.metadata = new MediaMetadata({title: localIndex >= 0 && localFiles[localIndex] ? localFiles[localIndex].name : "Local media", artist:"HD Video Player"});
    mediaAction("play",localPlay); mediaAction("pause",function(){vid.pause();});
    /* Round 17778 (w13) second commit: the session offered play, pause, the two track actions and the three seeks and
       not stop, so the operating system's Stop control, where it draws one, answered nothing. Stop is not pause: it
       stops the file where it began and takes the card down, which is what the control means. */
    mediaAction("stop",function(){try{vid.pause();vid.currentTime=0;}catch(eStop17756){} if(session){session.metadata=null;session.playbackState="none";}});
    localSessionOwned443 = true; syncLocalTrackActions443();
    mediaAction("seekbackward",function(d){vid.currentTime=Math.max(0,vid.currentTime-(d.seekOffset||10));});
    mediaAction("seekforward",function(d){if(isFinite(vid.duration))vid.currentTime=Math.min(vid.duration,vid.currentTime+(d.seekOffset||10));});
    mediaAction("seekto",function(d){if(isFinite(d.seekTime) && isFinite(vid.duration))vid.currentTime=Math.max(0,Math.min(vid.duration,d.seekTime));});
    var artworkSource445 = vid.getAttribute("src");
    setTimeout(function () { if (localSessionOwned443 && vid.getAttribute("src") === artworkSource445) captureArtwork(); }, 1200);
    msSync443();
    document.dispatchEvent(new Event("vp-local-playing"));
  }
  // Round 3320 fix: the lock-screen title was only written when playback started, so after choosing another file
  // the old name stayed there until Play. It now follows the loaded file; the old file's artwork is dropped.
  vid.addEventListener("loadedmetadata", function () {
    if (!localSessionOwned443 || !session || !window.MediaMetadata || !session.metadata || localIndex < 0 || !localFiles[localIndex]) return;
    if (session.metadata.title === localFiles[localIndex].name) return;
    try { session.metadata = new MediaMetadata({ title: localFiles[localIndex].name, artist: "HD Video Player" }); } catch (e) {}
  });
  vid.addEventListener("play",claimLocalSession);
  vid.addEventListener("emptied",function(){msSync443();});
  vid.addEventListener("timeupdate", function () { updatePosState(false); });
  ["seeked", "ratechange", "durationchange", "play", "pause"].forEach(function (ev) { vid.addEventListener(ev, function () { updatePosState(true); }); });
  vid.addEventListener("pause",function(){msSync443();});
  vid.addEventListener("ended",function(){if(window.__vpSleepStopped300){window.__vpSleepStopped300=false;if(session)session.playbackState="none";return;}if(typeof loopB!=="undefined" && loopB!==null)return;if(lp.lrepeat===2&&localFiles.length&&localIndex>=0){vid.currentTime=0;localPlay();}else if(lp.lshuffle&&localFiles.length>1)localStep(1);else if(localIndex>=0&&localIndex<localFiles.length-1)localStep(1);else if(lp.lrepeat&&localFiles.length)playLocalAt(0,true);else { if(session)session.playbackState="none"; if(typeof window.__vpFsExitAtEnd9853==="function" && window.__vpFsExitAtEnd9853() && document.fullscreenElement && document.exitFullscreen){ var pfs9853=document.exitFullscreen(); if(pfs9853&&pfs9853.catch)pfs9853.catch(function(){}); } }});
  // Round 5553: these failure lines were written once, in whatever language was on screen
  // when the file failed, and never repainted. Switching language afterwards left the one
  // line that matters ("this file could not be played") in the old language while the rest
  // of the card translated around it. The message now remembers its own key and repaints on
  // a language change, but only while it is still the line on screen - any other message
  // that has taken over the status line wins and this one stays quiet.
  // Round 5555: the "File 2 of 4: name" line was built once, by joining translated pieces in
  // the language of that moment, so a language switch left the line that tells you which file
  // you are looking at in the old language while the rest of the card translated. It is now
  // rebuilt from its parts on a language change instead of being kept as a finished sentence,
  // and only while it is still the line on screen.
  // The "File 2 of 4: name" line. Two things feed it and both have to leave it true:
  //   - which row is playing: a reorder or a removal moves the row under an open file (5844 for the removal, 8810
  //     for the sorts, through reindexFileLine5555 below - every reorder goes through updateLocalButtons, so a new
  //     reorder chip inherits the rebuild instead of needing its own copy);
  //   - how many files the list holds: the folder pick adds files to the selection instead of replacing it (8857),
  //     so the count can change while the row and the name stay the same (8811).
  // Both are why the sentence is built from a position rather than read back from the copy kept on the element.
  var fileLine5555 = null;
  /* Round 16068 (w3-storage): this line added "Media controls available where your browser allows them" to every pick,
     including a file whose own type says it is not media at all. Measured on a fresh page with notes.txt (text/plain):
     the line read "File 1 of 1: notes.txt. Media controls available where your browser allows them." for six seconds
     and the sentence about the file - the one the byte sniff below already knows how to say - never appeared. The
     browser names the type at pick time, so a type that is neither video nor audio is a fact the app already holds, and
     the line says what that fact means instead of promising controls over a text file. A type that is empty says
     nothing about the file (a .mkv can arrive with no type at all), so it keeps the old wording and the sniff decides. */
  function fileLineNotMedia5555(f) { var t = f && typeof f.type === "string" ? f.type : ""; return !!t && !/^(video|audio)\//i.test(t); }
  window.__vpFileLineNotMedia5555 = fileLineNotMedia5555;
  function fileLineText5555(index, name) { if (fileLineNotMedia5555(localFiles[index])) return T("This file is not a video or audio file. Choose a media file."); return T("File ") + (index + 1) + T(" of ") + localFiles.length + ": " + name + (session ? T(". Media controls available where your browser allows them.") : T(". This browser does not support Media Session controls.")); }
  function setFileLine5555(i, name) { fileLine5555 = { index: i, name: name, text: "" }; fileLine5555.text = fileLineText5555(i, name); sessionMsg.textContent = fileLine5555.text; }
  // Round 7688: a local file that reached its end looked exactly like one paused on the last frame - the
  // element is paused at the end in both cases, so the only thing telling "watched it" from "stopped in the
  // last second" was the play control, which a person may not be looking at. One line says it, and it is
  // true only while the player is still sitting at the end of that same file: playing, seeking back, or
  // opening anything else clears it, and a queue that moves on to the next file never shows it at all.
  var ENDED_LINE7688 = "Finished - press play to watch again.";
  function endedLineClear7688() {
    if (!failMsg5553 || failMsg5553.id !== ENDED_LINE7688) return false;
    var f = localFiles[localIndex];
    if (f) setFileLine5555(localIndex, f.name); else setFailMsg5553("");
    return true;
  }
  vid.addEventListener("ended", function () {
    var f7688 = localFiles[localIndex];
    if (!f7688) return;
    if (/^https?:/i.test(vid.getAttribute("src") || "")) return;
    // Whatever else handles "ended" runs first - a loop restart, an autoplay step, a queue advance. The line
    // is decided after all of them, and only if this file is still the one sitting at its end.
    setTimeout(function () {
      if (!vid.ended) return;
      if (localFiles[localIndex] !== f7688) return;
      if (/^https?:/i.test(vid.getAttribute("src") || "")) return;
      setStickyMsg5570(function () { return T(ENDED_LINE7688); }, ENDED_LINE7688);
    }, 0);
  });
  ["play", "seeking", "loadstart", "emptied"].forEach(function (ev) { vid.addEventListener(ev, endedLineClear7688); });
  // Round 5570: every line this player writes about a file, a failure or a chapter was written
  // once with T() in the language of that moment and never rebuilt, so a language switch left
  // the line in the old language while the card around it translated. The sticky line now takes
  // a builder instead of a finished string, so any message can be rebuilt from its parts.
  var failMsg5553 = null;
  function setStickyMsg5570(build, id) { failMsg5553 = { id: id || null, build: build, text: build() }; sessionMsg.textContent = failMsg5553.text; }
  // Round 8803: closing the files is a message about the line, not an empty line - it says the chapters and the
  // saved progress survived. It was written straight into the element with no record of owning it, so the
  // language pass could not rebuild it and, because no file is loaded afterwards, put the bare-page hint there
  // instead: the one sentence a person wants to read after closing was the one a language switch deleted.
  // Round 8805: thirteen jump controls - middle, near end, quarters, the percent jumps, play from the middle,
  // play the last seconds, pause at the middle, pause near the end - all refused silently on a file whose length
  // the element did not know: each handler begins with a guard that returns when duration is not a positive
  // number, so pressing one moved nothing, said nothing and looked broken. The length is knowable: one seek far
  // past the end makes the element work it out (measured on a headerless webm: Infinity -> 5.917 in 22ms), and
  // after that every one of those handlers works untouched. So the press is taken, the length is resolved, and
  // the same chip is pressed again - no handler's arithmetic is rewritten, and each keeps its own toast.
  // The resolution is not synchronous (duration is still Infinity immediately after the seek), so this waits for
  // durationchange, with a fallback that says so instead of leaving the press unanswered. 400ms is not a measured
  // requirement - the measured resolve is 22ms - it is headroom for a slower machine, and firing early costs only
  // a sentence, since nothing has moved yet.
  // Round 8814: Back and Forward toast a fixed distance whatever happened - measured on a 35s clip, Back 10 from
  // 0:00 moved nothing and still said "Back 10 seconds", and Forward 30 from the end moved nothing and said
  // "Forward 30 seconds". At an end that is a claim about an action that did not happen, so those two states say
  // where the playhead already is. Every move that does happen keeps the distance sentence it always had, and no
  // chip's clamping changes: only what is said at the boundary.
  (function () {
    var step8814 = /^lp(Back|Fwd)\d+Btn$/;
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!el || !step8814.test(el.id)) return;
      var v = vid;
      if (!v) return;
      var back = el.id.indexOf("lpBack") === 0;
      if (back) {
        if (v.currentTime > 0.01) return;                       // it will move: the chip says its own distance
        ev.stopPropagation(); ev.preventDefault();
        delete v.dataset.pendingRestore8812; cancelPendingFrac8832();
        toast(T("Already at the start."));
        return;
      }
      var len = (typeof knownLen8812 === "function") ? knownLen8812() : ((isFinite(v.duration) && v.duration > 0) ? v.duration : null);
      if (!len || v.currentTime < len - 0.05) return;           // it will move, or the length is not known
      ev.stopPropagation(); ev.preventDefault();
      delete v.dataset.pendingRestore8812; cancelPendingFrac8832();
      toast(T("Already at the end."));
    }, true);
  })();
  (function () {
    var jump8805 = ["lpMidBtn", "lpEndBtn", "lpQuarterBtn", "lpThreeQBtn", "lpHalfBtn", "lpJump20Btn", "lpJump95Btn", "lpTenPctBtn", "lpNinetyPctBtn", "lpPlayMidBtn", "lpPlayLastBtn", "lpPauseMidBtn", "lpPauseEndBtn"];
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!el || jump8805.indexOf(el.id) < 0) return;
      var v = vid;
      if (!v) return;
      if (fileLen8845(v)) return;                                   // the length is known: the chip does its own work
      ev.stopPropagation(); ev.preventDefault();                    // take the press, resolve, then press again
      var settled = false, poll8846 = 0, backstop8846 = 0;
      // Round 8846: the press waits for the length instead of going to get it. It used to seek the visible
      // element past the end, which put the playhead at the end of the file for a frame - measured on a 35 s
      // headerless file, the bar painted 100% and "0:34 / 0:34" with the playhead at 34.92 before the chip's
      // own 50% and "0:17". Nothing on this path seeks any more: the length comes from the offscreen probe
      // when the element has no duration, or from the element's own metadata when it has not loaded yet, and
      // the jump lands when either answers. A wait and a failure say different things - the sentence is for a
      // file that never answers, and the player's own failure line speaks for a file that failed.
      function settle8846() { settled = true; clearTimeout(backstop8846); clearInterval(poll8846); v.removeEventListener("durationchange", resolved); v.removeEventListener("error", quiet8846); }
      function resolved() {
        if (settled) return;
        if (!fileLen8845(v)) return;
        settle8846();
        el.click();
      }
      function gaveUp() {
        if (settled) return;
        settle8846();
        setStickyMsg5570(function () { return T("The length is not known yet - play a moment, then try again."); }, "The length is not known yet - play a moment, then try again.");
      }
      function quiet8846() { if (!settled) settle8846(); }          // the element failed: the player's own line says why
      v.addEventListener("durationchange", resolved);
      v.addEventListener("error", quiet8846);
      if (v.duration === Infinity && typeof learnLenDetached8812 === "function") learnLenDetached8812();
      backstop8846 = setTimeout(gaveUp, 5000);
      poll8846 = setInterval(function () {
        if (settled) return;
        if (fileLen8845(v)) { resolved(); return; }
        if (v.dataset.lenDetached8812 === "gaveup") gaveUp();
      }, 30);
      resolved();                                                   // it may already be known by the time the probe is started
    }, true);
  })();
  // Round 8806: a file whose header carries no length - a MediaRecorder webm, or anything still being written -
  // loads with duration Infinity, and until something made the element work the length out, the seek bar could not
  // report a position and thirteen jump chips refused silently. The element can work it out itself with one seek
  // past the end, and doing that once when the file loads, while it sits at the start and nothing is playing, means
  // the bar and the chips are right from the first moment and no press has to probe.
  // Measured at load, three runs of three: duration Infinity -> 5.917 and no frame from the end was presented -
  // only the first frame, media time 0. The same probe on a press DID present the end frame (39ms, media time 5.92),
  // which is why it belongs here rather than behind the press. One probe per file, recorded on the element.
  // Round 8808: the probe must not land on a press. Measured: play pressed 170ms after a headerless file was
  // chosen started the element, the probe's seek to the end landed 60ms later, and the file sat paused at 5.92 for
  // ever - the person pressed play on a 6s clip and got a finished one. So the probe waits before it starts and
  // never runs for a file that has been played at all, and if a press does land while it is running the probe puts
  // the playhead back where it was pressed from and resumes, rather than leaving the file at the end.
  function resolveLengthAtLoad8806() {
    var v = vid;
    if (!v || !v.getAttribute("src")) return;
    if (v.dataset.lenProbe8806) return;                        // one probe per file
    if (v.duration !== Infinity) return;                       // a real length, or no file, pays nothing
    if (v.readyState < 2) return;
    if (v.dataset.lenPending8808) return;                      // already waiting to probe this file
    v.dataset.lenPending8808 = "1";
    var source8837 = v.getAttribute("src");
    setTimeout(function () {
      // Round 8837: an older timer must not clear the new source's pending mark or seek it.
      if (v.getAttribute("src") !== source8837) return;
      delete v.dataset.lenPending8808;
      if (v.dataset.lenProbe8806) return;
      // Round 8812: a file that has been played must not have its playhead seeked (8808), so its length is
      // learned offscreen instead of on the visible element - measured: 24ms, no frame from the end presented.
      // Round 8835: the visible probe restores its starting time when it settles. If a resume is
      // waiting for this duration, learn it offscreen so that rewind cannot undo the resume.
      if (v.dataset.lenPlayed8808 || !v.paused || v.dataset.pendingRestore8812) { if (typeof learnLenDetached8812 === "function") learnLenDetached8812(); return; }
      if (v.duration !== Infinity || v.readyState < 2) return;
      probeNow8808();
    }, 300);
  }
  function probeNow8808() {
    var v = vid;
    v.dataset.lenProbe8806 = "running";
    var at = v.currentTime || 0;
    function settle(state) {
      v.removeEventListener("durationchange", settle);
      clearTimeout(timer);
      if (v.dataset.lenProbe8806 !== "running") return;
      v.dataset.lenProbe8806 = state;
      if (!(isFinite(v.duration) && v.duration > 0)) return;
      if (v.dataset.lenPlayed8808) {                           // a press landed during the probe: give it back
        v.currentTime = Math.min(at, v.duration);
        if (v.paused) v.play();
        return;
      }
      if (!v.paused) return;                                   // play wins: never drag a playing file back
      v.currentTime = Math.min(at, v.duration);
    }
    var timer = setTimeout(function () { settle("gaveup"); }, 800);
    v.addEventListener("durationchange", function onDur() {
      v.removeEventListener("durationchange", onDur);
      if (isFinite(v.duration) && v.duration > 0) settle("done");
    });
    v.currentTime = 1e101;
  }
  // Round 8807: the probe mark belongs to the file it was recorded for. It was never cleared, so a second
  // headerless file loaded after the first was never probed - measured: file A resolved to 5.917 and marked
  // "done", then file B loaded with duration Infinity and stayed there, because the mark from A still said done.
  // A new resource starts with no mark.
  function clearLengthMark8807() { try { delete vid.dataset.lenProbe8806; delete vid.dataset.lenPlayed8808; delete vid.dataset.lenPending8808; delete vid.dataset.lenResolve8810; delete vid.dataset.lenKnown8812; delete vid.dataset.lenDetached8812; delete vid.dataset.pendingRestore8812; } catch (e) { vid.dataset.lenProbe8806 = ""; } }
  vid.addEventListener("play", function () { vid.dataset.lenPlayed8808 = "1"; });
  // A device file that is playing is playing: the same html class the library player sets, so the effects that read it
  // (speed streaks, settle, slow-mo drift, whip pan, quality shine) stop being unreachable for a file.
  window.__vpLocalPlaying = true;
  ["play", "playing"].forEach(function (ev) { vid.addEventListener(ev, function () { document.documentElement.classList.add("vp-playing"); }); });
  ["pause", "ended", "emptied"].forEach(function (ev) { vid.addEventListener(ev, function () { document.documentElement.classList.remove("vp-playing"); }); });
  vid.addEventListener("loadstart", clearLengthMark8807);
  vid.addEventListener("emptied", function () { clearLengthMark8807(); cancelPendingFrac8832(); });
  vid.addEventListener("loadeddata", resolveLengthAtLoad8806);
  vid.addEventListener("canplay", resolveLengthAtLoad8806);

  function setClosedLine8803() {
    fileLine5555 = null;
    setStickyMsg5570(function () { return T("Files closed. Your chapters and saved progress are kept."); }, "Files closed. Your chapters and saved progress are kept.");
  }
  function setFailMsg5553(key) { setStickyMsg5570(function () { return T(key); }, key); }
  // Round 8667: a queue can be emptied under a failure - Clear removes every row - and the sentence decided when the link
  // failed went on offering "choose another link" over nothing. The queue asks this to re-word the line it set, and only
  // while the failed source on screen is one that came from that queue.
  window.__vpQueueFailReword8667 = function () {
    try {
      var el = document.getElementById("lpVideo"), k = el && el.dataset ? (el.dataset.qfail8667 || "") : "", s = el ? (el.currentSrc || el.getAttribute("src") || "") : "";
      if (!k || !el.error || !/^https?:/i.test(s)) return;
      if (!window.__vpQueuedSrc8650(s)) return;
      if (k === "stopped") { setFailMsg5553(window.__vpTransferLine8662(true)); return; }
      setFailMsg5553(window.__vpLastRow9051 && window.__vpLastRow9051() ? "This media link could not play. It was the last queued link; pick an earlier link." : (window.__vpQueuedChoice8659() ? window.__vpPickRecovery8678("This media link could not play. Choose another link or use Media queue recovery.","This media link could not play. Choose another link.") : window.__vpPickRecovery8678("This media link could not play. Add another link or use Media queue recovery.","This media link could not play. Add another link.")));
    } catch (e) {}
  };
  // Round 5564: the recovery card lives in its own closure and owns the retry, so it needs a
  // way to take over this sticky line when a retry works. It may only replace the line while
  // the line is still the one written here; anything else that took the status line wins.
  // Round 5566: the reloaded line said "Press Play when ready" and then stayed there while the
  // video played. Once playback actually starts that line has done its job, so it steps aside
  // for the normal status line.
  // Round 5572: "Playing this link." stayed on screen after the clip reached its end, and the
  // recovery card kept "Press Play when ready." while the thing was already playing. Both are
  // states that had changed, so both step aside when the fact behind them changes.
  vid.addEventListener("ended", function () {
    if (failMsg5553 && failMsg5553.id === "Playing this link.") setFailMsg5553("Finished playing this link.");
  });
  vid.addEventListener("play", function () {
    // Round 7571: a direct link that started playing from the open path kept the local-file hint in the
    // status line - "Select one or more local files..." while a link was playing - because this listener
    // only ever rewrote the two reload lines. Any play from an http(s) source says what it is now.
    var linkPlay7571 = /^https?:/i.test(vid.getAttribute("src") || "");
    var reloadLine7571 = !!(failMsg5553 && (failMsg5553.id === "Source reloaded. Press Play when ready." || failMsg5553.id === "Source reloaded from the start. This source would not jump back to where it stopped. Press Play when ready."));
    // Round 5767: the element fires "play" as soon as play() is called, before a byte has arrived,
    // so a queued link whose host never answered sat on "Playing this link." for ten seconds while
    // nothing played. A link that is only starting says so; "playing" is the event that means it.
    if (linkPlay7571 && !reloadLine7571) { setFailMsg5553("Opening the link…"); return; }
    if (!failMsg5553 || failMsg5553.id !== "Source reloaded. Press Play when ready." && failMsg5553.id !== "Source reloaded from the start. This source would not jump back to where it stopped. Press Play when ready.") return;
    var f5566 = localFiles[localIndex];
    if (f5566) setFileLine5555(localIndex, f5566.name); else setFailMsg5553("Playing this link.");
  });
  vid.addEventListener("loadedmetadata", function () {
    // Round 5775: a link that has loaded but not started left the local-file hint on the status
    // line - "Select one or more local files..." while a link sat ready in the player, with the
    // card beside it saying "Ready to play". Round 7571 fixed the hint while a link plays; this
    // is the paused half. Only when nothing else owns the line.
    if (!failMsg5553 && /^https?:/i.test(vid.getAttribute("src") || "")) setFailMsg5553("Ready to play");
  });
  vid.addEventListener("playing", function () {
    // Round 5767: playback has actually started, so the line can say so - for a link that came
    // from the queue, from a pasted address, or from a reload that has now caught up.
    // Round 5806: except while the recovery card owns the line with a reload sentence - a reload
    // that completes while the user is already playing says "Source reloaded. Playing this source."
    // on both surfaces (round 5732), and this listener was overwriting the line half of it.
    var id5806 = failMsg5553 && failMsg5553.id;
    if (id5806 && /^Source reloaded/.test(id5806)) return;
    if (/^https?:/i.test(vid.getAttribute("src") || "")) setFailMsg5553("Playing this link.");
  });
  window.__vpStickyReplace5553 = function (el, key) {
    if (!failMsg5553 || !el || el.textContent !== failMsg5553.text) return false;
    setFailMsg5553(key); return true;
  };
  // Round 5560: a direct link whose host accepts the connection and then sends nothing left
  // the app silent. The status line still read "Select one or more local files" and the
  // recovery card sat on "Waiting for playable media..." for as long as anyone watched, so a
  // slow link and a dead one looked identical. A link that has sent no media after ten
  // seconds now says so, and the line goes back to the normal one as soon as media arrives.
  var LINKWAIT5560 = "This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.";
  var QUEUEDWAIT5766 = "This queued link has not sent any media yet. The host may be slow or blocking it. Choose another link or use Media queue recovery.";
  // Round 8678: the pointer-free twin, and the id check below accepts both - the line is the same line whichever
  // version the settings chose, so recognising only one of them would leave the wait line stuck on screen.
  var QUEUEDWAITPLAIN8678 = "This queued link has not sent any media yet. The host may be slow or blocking it. Choose another link.";
  // Round 9052: "Choose another link" was wrong in two of the three states this line can appear in - the only row has
  // no other link, and the last row has none after it. Same reader as the failure family, one sentence per state.
  var QUEUEDWAITADD9052 = "This queued link has not sent any media yet. The host may be slow or blocking it. Add another link.";
  var QUEUEDWAITLAST9052 = "This queued link has not sent any media yet. The host may be slow or blocking it. It was the last queued link; pick an earlier link.";
  var linkWait5560 = null;
  // Round 7590: the recovery card had to read this watchdog's sentence to know whether a link had gone
  // quiet, so a wording change or a translation would have broken it. The state is a read-only data
  // attribute on the player instead - "no-media" once the watchdog has said so, "none" at every other
  // time - and the card follows that.
  function setLinkWaitState5560(state) {
    var v = (state === "no-media") ? "no-media" : "none";
    if (vid.dataset.linkwait5560 === v) return;
    vid.dataset.linkwait5560 = v;
  }
  setLinkWaitState5560("none");
  // Round 7596: a mid-playback drop and a file that never decoded both arrive as MediaError 4, so a card
  // that only sees the error cannot tell them apart. The player now says whether this source ever produced
  // a frame: "yes" once playback has actually started, "no" for a fresh source and for one that never
  // played. A later error does not clear it - that is the fact worth knowing.
  // Round 5792: the contract, in one place. data-hasplayed is "yes" from the moment this source produces
  // its first frame, and it is cleared only when a DIFFERENT source starts (or when the source is emptied
  // out entirely). Reloading the same source - the recovery card's Retry, a re-open of the same URL, a
  // re-seek after an error - keeps it: reloading has not changed the fact that this source has played, and
  // a file that played four seconds of itself must not be described as a format that never decoded.
  function setHasPlayed7596(yes) { var val = yes ? "yes" : "no"; if (vid.dataset.hasplayed === val) return; vid.dataset.hasplayed = val; }
  setHasPlayed7596(false);
  vid.addEventListener("playing", function () { setHasPlayed7596(true); playedSrc7596 = vid.getAttribute("src") || ""; });
  // Round 5790: a reload of the same source fires loadstart again, which threw away the fact that
  // this source had already produced frames - so a file that played and then hit damage read as
  // one that never decoded, and the retry blamed the format. Only a different source clears it.
  var playedSrc7596 = "";
  vid.addEventListener("loadstart", function () {
    var s = vid.getAttribute("src") || "";
    if (s && s === playedSrc7596) { setHasPlayed7596(true); return; }
    setHasPlayed7596(false);
  });
  vid.addEventListener("emptied", function () { setHasPlayed7596(false); });
  function clearLinkWait5560() { if (linkWait5560) { clearTimeout(linkWait5560); linkWait5560 = null; } setLinkWaitState5560("none"); }
  function armLinkWait5560() {
    clearLinkWait5560();
    var src = vid.getAttribute("src") || "";
    if (!/^https?:/i.test(src)) { setLinkWaitState5560("none"); return; }
    setLinkWaitState5560("none");
    // Round 8649: the queue is asked about itself here, and the answer is used ten seconds later, by which time a row
    // can be gone - so a queued link the player still holds would be warned about "the address", which the person
    // never typed. Whether this source came from the queue is remembered against the source now, at the moment the
    // queue still holds it, and read back when the warning fires for that same source.
    vid.dataset.queued8649src = src;
    vid.dataset.queued8649 = (typeof window.__vpQueueLink349 === "function" && window.__vpQueueLink349()) ? "1" : "0";
    linkWait5560 = setTimeout(function () {
      linkWait5560 = null;
      if (vid.getAttribute("src") !== src || vid.readyState >= 1 || vid.error) return;
      // Round 5571: while the recovery card is running a retry it owns the status line, so this
      // warning must not fire over the card's "Reloading this source..." and tell the user to
      // press the button they have already pressed.
      if (vid.dataset.retry5571) return;
      setLinkWaitState5560("no-media");
      // Round 5766: a queued link was told to "Check the address", an address the user never
      // typed, when the queue box below already offers the next link. Round 5588 gave a queued
      // link that fails the queue's own words; the ten second warning now does the same.
      var queuedNow8649 = typeof window.__vpQueueLink349 === "function" && window.__vpQueueLink349();
      if (!queuedNow8649 && vid.dataset.queued8649 === "1" && vid.dataset.queued8649src === src) queuedNow8649 = true;
      setFailMsg5553(queuedNow8649 ? (window.__vpLastRow9051 && window.__vpLastRow9051() ? QUEUEDWAITLAST9052 : (window.__vpQueuedChoice8659 && window.__vpQueuedChoice8659() ? window.__vpPickRecovery8678(QUEUEDWAIT5766, QUEUEDWAITPLAIN8678) : QUEUEDWAITADD9052)) : LINKWAIT5560);
    }, 10000);
  }
  vid.addEventListener("loadstart", armLinkWait5560);
  ["loadedmetadata", "canplay", "error", "emptied", "abort"].forEach(function (ev) { vid.addEventListener(ev, clearLinkWait5560); });
  vid.addEventListener("loadedmetadata", function () {
    if (failMsg5553 && (failMsg5553.id === LINKWAIT5560 || failMsg5553.id === QUEUEDWAIT5766 || failMsg5553.id === QUEUEDWAITPLAIN8678 || failMsg5553.id === QUEUEDWAITADD9052 || failMsg5553.id === QUEUEDWAITLAST9052)) {
      failMsg5553 = null;
      // Round 8623: taking the warning back restored the default local-file hint, so a direct link that
      // answered after ten seconds sat ready under "Select one or more local files..." - advice about files
      // for a link - while the recovery card above it said "Ready to play". A link gets the link's own line
      // back, and which one depends on whether it is already playing.
      if (/^https?:/i.test(vid.getAttribute("src") || "")) setFailMsg5553(vid.paused ? "Ready to play" : "Playing this link.");
      else sessionMsg.textContent = T(LP_DEF);
    }
    // Round 5778: a file picked while a link warning was up kept the generic "Select one or more
    // local files" hint - the warning had replaced the file's own line and clearing the warning
    // restored the default instead of the file. The file line names the file and its place in the
    // batch, so it comes back when that file is the source again.
    var f5778 = localFiles[localIndex];
    if (f5778 && /^blob:/i.test(vid.getAttribute("src") || "") && !failMsg5553) setFileLine5555(localIndex, f5778.name);
  });
  (window.__relang = window.__relang || []).push(function () {
    if (fileLine5555 && sessionMsg.textContent === fileLine5555.text) { fileLine5555.text = fileLineText5555(fileLine5555.index, fileLine5555.name); sessionMsg.textContent = fileLine5555.text; }
    if (!failMsg5553 || sessionMsg.textContent !== failMsg5553.text) return;
    failMsg5553.text = failMsg5553.build(); sessionMsg.textContent = failMsg5553.text;
  });
  // Round 5798: named so the queue can ask for the line to be worked out again after it changes
  // what the source is - see __vpFailLineRefresh5798 below.
  // Round 8625: one answer to "what is true about this source right now", read only from the marks the app
  // already keeps on the element - the error code, hasplayed, notMedia5737, empty8608, linkwait5560 and
  // retry5571 - so the player line, the recovery card and the queue can be held to one state instead of three
  // chains deciding separately. It changes no wording and no behaviour: every surface still maps the state to
  // its own words, and the queue keeps its own advice for the same state.
  function failState8625() {
    var src = vid.getAttribute("src") || "";
    if (!src) return "idle";
    if (vid.dataset.retry5571) return "reloading";
    if (vid.dataset.linkwait5560 === "no-media") return "waiting";
    if (vid.error) {
      if (vid.dataset.empty8608 === "1" && /^https?:/i.test(src)) return "empty";
      if (vid.dataset.notMedia5737 === "1") return "notmedia";
      if (vid.error.code === 2) return "connection";
      if (vid.dataset.hasplayed === "yes") return "stopped";
      if (vid.error.code === 3) return "stopped";
      if (vid.error.code === 4) return "unsupported";
      return "failed";
    }
    if (vid.readyState >= 1) return "ready";
    return "loading";
  }
  window.__vpFailState8625 = failState8625;
  function failLine5570(){
    // Round 5548: a zero-byte file is not an unsupported format, but this said it was, which
    // sends the user off to transcode a file that has nothing in it. Name the real problem.
    // Round 5551: the same line also greeted a failing direct link, where "try a format your
    // browser supports" is advice the user cannot act on: they did not encode that video and
    // cannot re-encode it. A link gets link advice, a picked file keeps the format advice.
    // Round 5562: a transfer that ends before the file does is not a format problem and not a
    // bad address. The video played and then stopped, so "could not be played" and "try another
    // format" both send the user to the wrong place. If frames were already playing, say it
    // stopped partway instead.
    // Round 5587: when a retry fails, the one thing that is not wrong is the address - the
    // source played from it a moment earlier. The line told the user to check it anyway, while
    // the card below said the reload failed. A reload that fails says so on both surfaces.
    // Round 5803: the mark is read, not consumed. Round 5798 made this handler re-runnable (the
    // queue asks for the line again when it changes), and consuming the mark meant the second run
    // dropped the reload fact and fell back to the plain failure wording - so the line and the card
    // disagreed about the same source. The mark is still cleared when the source changes or a retry
    // succeeds, which is where it stops being true.
    var reloadFailed5587 = vid.dataset.reload5587 === "1";
    // Round 8674: only a link can carry this mark now (8673: a file snapshot cannot start a retry), so the two file
    // arms that used to live here are gone with the sentences they named.
    if (reloadFailed5587) { setFailMsg5553("The reload failed. This source is still not playable."); return; }
    // Round 5763: a file whose tail is missing can be opened by seeking straight into the missing
    // part, and then it has never played - yet it was reported as having stopped partway, one line
    // under "This source has not played yet". The player records whether the source has played
    // (round 7596), so both surfaces ask that instead of reading the clock, which a seek moves.
    // Round 8608: a response with no bytes in it is neither a format problem nor a bad address - the host sent
    // nothing. Name that and stop there: why a host returns nothing is not something this app knows.
    if (vid.dataset.empty8608 === "1" && /^https?:/i.test(vid.getAttribute("src") || "")) { setFailMsg5553("This link came back empty (0 bytes). Check the address, then retry this source."); return; }
    var src5551=vid.getAttribute("src")||"",stopped5562=vid.dataset.hasplayed==="yes";
    // Round 5588: a queued link that fails was answered with "Check the address or try another
    // link" - an address the user never typed, while the queue box below already said what to
    // do. A queued link now gets the queue's own advice.
    var queued5588 = !stopped5562 && typeof window.__vpQueueLink349 === "function" && window.__vpQueueLink349();
    // Round 8648: that question is asked of the queue, and it is asked again every time the queue changes (5798) -
    // so removing the row turned a queued link's failure into advice about an address the person never typed, while
    // the player was still holding that very link. The fact that this source came from the queue is remembered
    // against the source while the queue still holds it, and read back for that same source afterwards; a source the
    // queue never gave the player is answered as the direct link it is.
    if (queued5588) { vid.dataset.queued8648src = src5551; vid.dataset.queued8648 = "1"; }
    else if (!stopped5562 && vid.dataset.queued8648 === "1" && vid.dataset.queued8648src === src5551) queued5588 = true;
    // Round 5770, widened by Round 8659: a queued link that fails with nothing else to choose is told to add one
    // instead - and "nothing else to choose" means neither button offers a row, not just Next. Round 5574 made the
    // same correction for files. The question is answered once, in hasChoice8659.
    var queuedNoChoice5770 = false;
    if (queued5588) { try { queuedNoChoice5770 = !window.__vpQueuedChoice8659(); } catch (e) {} }
    // Round 8605: the queued-link wording was asked first, so a queued link that played and then lost its
    // transfer was told it "could not play" - the opposite of what happened, and of what the recovery card
    // beside it said. The transfer fact comes first; only a link that never played is a link that could not.
    try { vid.dataset.qfail8667 = queued5588 ? (stopped5562 ? "stopped" : "couldnot") : ""; } catch (e) {}
    if (/^https?:/i.test(src5551)) { setFailMsg5553(stopped5562?window.__vpTransferLine8662(window.__vpQueuedSrc8650(src5551)):(queued5588?(window.__vpLastRow9051 && window.__vpLastRow9051() ? "This media link could not play. It was the last queued link; pick an earlier link." : (queuedNoChoice5770?window.__vpPickRecovery8678("This media link could not play. Add another link or use Media queue recovery.","This media link could not play. Add another link."):window.__vpPickRecovery8678("This media link could not play. Choose another link or use Media queue recovery.","This media link could not play. Choose another link."))):"This link could not be played. Check the address or try another link.")); return; }
    var f5548=localFiles[localIndex],empty5548=!!(f5548&&f5548.size===0&&/^blob:/i.test(src5551));
    // Round 5574: "or choose Next file" was offered even when this was the only file picked,
    // where Next is greyed out - advice the user cannot follow. Offer it only when a next file
    // really exists (one file picked, or the last file of a batch, has no next).
    /* Round 16068 (w3-storage): a file whose own type says it is not media is known not to be media before a byte of it is
       read, so its failure line says so at once instead of "This file could not be played. Try a format your browser
       supports." - the sentence that sends a person off to convert a text file. Measured on a fresh page with notes.txt
       (text/plain): the line read the could-not-play sentence until the byte sniff answered a moment later. The sniff
       still runs and still decides for a file whose type claims media and whose bytes are not. */
    var notMedia5548 = !empty5548 && typeof window.__vpFileLineNotMedia5555 === "function" && window.__vpFileLineNotMedia5555(f5548);
    /* Round 16932 (w31): a picked file whose first bytes have not been read yet is not a file this browser refused - but
       the pick path painted the could-not-play sentence at once, and the media element's own error put the raw
       "format not supported" text on the card beside it, for as long as the sniff took. The sentence waits for the
       sniff: it answers with the not-media line, or - when the bytes really are media and the element refused them -
       with the could-not-play line. unsniffedSaysNothingTODAY */
    var sniffRuns16932 = !!(f5548 && !empty5548 && !notMedia5548 && !stopped5562);
    if (sniffRuns16932) {{ try {{ delete vid.dataset.sniffed5548; }} catch (eSniffReset16932) {{}} }}
    if (!sniffRuns16932) setFailMsg5553(empty5548?window.__vpEmptyFileLine8660():notMedia5548?window.__vpNotMediaLine8660():stopped5562?window.__vpStoppedFileLine8661():window.__vpCouldNotPlayFile8669());
    /* Round 16897 (w31): the play() rejection used to write the generic could-not-play sentence over this one, so the
       same file was explained two ways - the card said it is empty, the player line said its format is unsupported.
       The refused source is remembered here and the rejection below leaves the line alone for it.
       refusedLineKeepsTODAY */
    try {{ vid.dataset.refuse5548 = (empty5548 || notMedia5548) ? src5551 : ""; }} catch (eRefuse16897) {{}}
    if (notMedia5548) { try { vid.dataset.notMedia5737 = "1"; var nm5548 = window.__vpNotMediaLine8660(); if (window.__vpCardNote5593) window.__vpCardNote5593(nm5548); var elNM5548 = $("lpFileErr"); if (elNM5548) { elNM5548.hidden = false; window.lpSay3451("lpFileErr", nm5548); } } catch (eNM5548) {} }
    // Round 5593: a file whose first bytes are not a media container at all - a text file renamed
    // .mp4, say - was answered with "try a format your browser supports", which sends the user
    // off to convert something that was never a video. The bytes decide, not the name.
    if (f5548 && !empty5548) {
      try {
        f5548.slice(0, 16).arrayBuffer().then(function (buf) {
          if (vid.getAttribute("src") !== src5551 || localFiles[localIndex] !== f5548) return;
          var b = new Uint8Array(buf), s16 = "";
          for (var i = 0; i < b.length; i++) s16 += String.fromCharCode(b[i]);
          var isMedia = /^(RIFF|OggS|fLaC|ID3)/.test(s16) || s16.slice(4, 8) === "ftyp" ||
            (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) ||
            (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0) ||
            // Round 13218 (w11): three video containers that were not on this list, so a .wmv, a .flv and a .vob were
            // told they were "not a video or audio file" - a false sentence that blames the person who chose the file and
            // hides the one that names the container. ASF/WMV's GUID, FLV's "FLV", MPEG-PS's pack start code.
            (b[0] === 0x30 && b[1] === 0x26 && b[2] === 0xB2 && b[3] === 0x75) ||
            (b[0] === 0x46 && b[1] === 0x4C && b[2] === 0x56) ||
            (b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0xBA);
          if (isMedia) {{
            /* Round 16932 (w31): the bytes are media and the element refused them - now, and only now, the could-not-play
               sentence is the honest one. unsniffedSaysNothingTODAY */
            try {{ vid.dataset.sniffed5548 = src5551; }} catch (eSniffMedia16932) {{}}
            if (vid.dataset.sniffErr5548) {{ delete vid.dataset.sniffErr5548; setFailMsg5553(window.__vpCouldNotPlayFile8669()); showFileError3436(true); }}
            return;
          }}
          // Round 5779: a good file queued behind this one makes "or Next file" real advice, the
          // same correction round 5574 made for the decode failure.
          var notMediaMsg5779 = window.__vpNotMediaLine8660();
          setFailMsg5553(notMediaMsg5779);
          /* Round 16941 (w5): the sniff answers "not a video or audio file" for a junk file, and the card
             said so while the player line kept the batch position sentence it was given at pick time - "File 2 of 2:
             junk.mp4. Media controls available where your browser allows them." - which promises controls for a file
             that cannot play. The line carries the position AND the refusal now, and a file on its own carries the
             refusal alone. The sentences are the ones already in the table, so no new key is added. */
          try {
            if (fileLine5555 && typeof sessionMsg !== "undefined" && sessionMsg) {
              var pos16941 = localFiles && localFiles.length > 1;
              fileLine5555.text = pos16941
                ? T("File ") + (fileLine5555.index + 1) + T(" of ") + localFiles.length + ": " + fileLine5555.name
                  + " - " + notMediaMsg5779
                : notMediaMsg5779;
              sessionMsg.textContent = fileLine5555.text;
            }
          } catch (eFileLine16941) {}
          try {{ delete vid.dataset.sniffErr5548; vid.dataset.sniffed5548 = src5551; }} catch (eSniffNotMedia16932) {{}}
          vid.dataset.notMedia5737 = "1";
          if (window.__vpCardNote5593) window.__vpCardNote5593(notMediaMsg5779);
          // Round 8672: the region under the picker wrote its own sentence about this failure and guessed - "may be
          // damaged, or in a format this browser cannot open" - over a file whose first bytes the app had just read
          // and found to be no media at all. Three surfaces, two stories, and the guess sat nearest the picker. The
          // correction belongs here rather than in the error handler: the error fires before this sniff answers, so
          // the handler cannot know yet. The empty state never reaches this block - a 0-byte file has no bytes to
          // sniff (empty5548 skips it), so its own, more specific sentence keeps that state.
          var elE8672 = $("lpFileErr");
          if (elE8672) { elE8672.hidden = false; window.lpSay3451("lpFileErr", notMediaMsg5779); }
          if (window.__vpQueueFailMark7617) window.__vpQueueFailMark7617(true);
        });
      } catch (e) {}
    }
  }
  vid.addEventListener("error", failLine5570);
  // Round 5798: the failure line is decided from the queue at the moment of failure. Clearing or
  // removing rows does not change the source, but it changes whether the source is a queued link,
  // so the queue asks for the line to be worked out again.
  window.__vpFailLineRefresh5798 = function () { if (vid.error) failLine5570(); };
  document.addEventListener("vp-youtube-selected",function(){localSessionOwned443=false;vid.pause(); if(session) {session.metadata=null;session.playbackState="none";["play","pause","previoustrack","nexttrack","seekbackward","seekforward","seekto"].forEach(function(n){mediaAction(n,null);});}});
  // Round 9268: the files that have already been told where they came back to, for this page session only.
  var resumeSaid8812 = {};
  vid.addEventListener("loadedmetadata", function () {
    var lk7547 = lpLoopKey7547(), lm7547 = lk7547 ? lpLoops7547()[lk7547] : null;
    if (lm7547 && typeof lm7547.a === "number" && typeof lm7547.b === "number" && vid.duration > 0 && lm7547.b <= vid.duration + 0.5) {
      loopA = lm7547.a; loopB = lm7547.b; lpLoopCount = 0;
      // Round 7549: the count comes back with the loop. A row saved before this round has no count,
      // so it comes back as an endless loop instead of a broken one.
      lpLoopLimit = [0, 2, 3, 5, 10].indexOf(lm7547.n) >= 0 ? lm7547.n : 0;
      lpLadder = [0, 5, 10, 20].indexOf(lm7547.l) >= 0 ? lm7547.l : 0;
      lpLadderCap = [1.5, 2, 3].indexOf(lm7547.c) >= 0 ? lm7547.c : 2;
      lpLadderHold = [1, 2, 3].indexOf(lm7547.h) >= 0 ? lm7547.h : 1;
      lpLadderPass = 0;
      lpLadderBase = lpLadder ? (vid.playbackRate || 1) : null;
      lpDrillStart = vid.playbackRate || 1;
      lpDrillLast7563 = "";
      lpLadderPaint();
      loopText();
      // Round 7550: the typed loop fields showed nothing while the remembered loop ran, because only
      // the buttons ever filled them. They show the loop that came back now.
      if (window.__vpLoopTypedSync7550) window.__vpLoopTypedSync7550();
      toast(T("Remembered loop back: ") + lfmt(lm7547.a) + " - " + lfmt(lm7547.b));
    }
    // the chip reads the key of the file that just opened, so it repaints with every file
    if (window.__vpLoopMemPaint7547) window.__vpLoopMemPaint7547();
    if (!posKey) return;
    if (posKey && window.__vpAdoptLegacy7548) { var barePos7548 = (vid.dataset && vid.dataset.fileName276) || ""; if (barePos7548) window.__vpAdoptLegacy7548(PK, posKey, barePos7548); }
    try {
  /* Round 13047 (w3-storage): a copy, a re-download or a sync gives the same video a new modified time, so the identity misses and the
     person starts at 0:00 while the shelf still shows where they were and the app's own sentence is "Pick the same file
     again - it will continue where you stopped". The name and the size are the parts a copy does not change: this finds the
     most recent place stored under them, the way __vpAdoptLegacy7548 adopts one stored under the bare name. It is a plain
     function of the store and the key so the rule can be measured on its own, and the resume asks it only when the exact
     identity has nothing. */
  window.__vpAdoptSameFile13047 = function (m, posKey) {
    if (!m || typeof m !== "object" || Array.isArray(m) || !posKey) return null;
    var parts = String(posKey).split("|");
    if (parts.length < 3) return null;
    var head = parts[0] + "|" + parts[1] + "|", bestA = -1, bestT = 0, bestK = null;
    Object.keys(m).forEach(function (k) {
      if (k === posKey || k.indexOf(head) !== 0) return;
      var e = m[k], v = (typeof e === "number") ? e : (e && typeof e === "object" ? e.t : undefined);
      if (!(v > 0)) return;
      var a = (e && typeof e === "object" && typeof e.a === "number") ? e.a : 0;
      if (a > bestA) { bestA = a; bestT = v; bestK = k; }
    });
    return bestK ? { key: bestK, t: bestT } : null;
  };
      var m = JSON.parse(localStorage.getItem(PK) || "{}"), entryE9384 = m[posKey], t = (typeof entryE9384 === "number") ? entryE9384 : (entryE9384 && typeof entryE9384 === "object" ? entryE9384.t : undefined);
      if (!(t > 0) && window.__vpAdoptSameFile13047) {
        var adopted13047 = window.__vpAdoptSameFile13047(m, posKey);
        if (adopted13047) { t = adopted13047.t; entryE9384 = m[adopted13047.key]; }
      }
      var lenR8812 = (typeof knownLen8812 === "function") ? knownLen8812() : ((isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null);
      // Round 9265: a local file with a place saved jumped there without a word, so a file that opened at
      // 0:42 looked like a file that began at 0:42 - the seek bar was the only clue, and it looks the same
      // as a file that simply started. It says where it came back to now, with the same Undo the YouTube
      // resume offers: the note takes you to the place, the Undo takes you back to the start.
      if (lenR8812 && window.__vpPosUsable8215(t, lenR8812)) {
        /* Round 16673 (w12): "Rewind on resume" (vp-rewback.v1, 5 / 10 / 30 s) was honoured on the YouTube and library
           paths only. A local file resumed through the Continue-watching card started at the exact second even with 5 s
           chosen - measured: left at 20.0 s, rewback 5, the same file back at 20.00. The file path rewinds now, when the
           place is at least 20 s in, and the Undo goes to the exact place instead of the start, which is the control that
           makes the rewind safe. */
        var rw279 = 0;
        if (typeof t === "number" && isFinite(t) && t >= 20 && typeof window.__vpRewBack279 === "function") {
          var pick279 = Number(window.__vpRewBack279());
          if (isFinite(pick279) && pick279 > 0) rw279 = Math.min(t, pick279);
        }
        var at279 = Math.max(0, t - rw279);
        vid.currentTime = t;
        if (rw279 > 0) vid.currentTime = at279;
        // Round 9268: the note was said on every open, so a person switching between two half-watched files heard
        // it every time. It is said once per file per page session - the first time that file comes back - because
        // its whole job is to show that the app remembers, and after that it is the person's own habit. The place
        // itself is still applied on every open; only the words are once. Nothing is stored, so a reload starts
        // the page session again.
        if (!resumeSaid8812[posKey]) {
          resumeSaid8812[posKey] = 1;
          toastUndo(T("Back at {t} - the place you left this file.").replace("{t}", lfmt(at279)), function () { try { vid.currentTime = t; } catch (e) {} }, T("Back at {t} - the place you left this file.").replace("{t}", lfmt(t)));
        }
      }
      else if (!lenR8812 && typeof t === "number" && isFinite(t) && t > 0) vid.dataset.pendingRestore8812 = "auto:" + t;
    } catch (e) {}
  });
  ["play", "playing", "seeking", "seeked"].forEach(function (ev) { vid.addEventListener(ev, touchActivity9384); });
  vid.addEventListener("timeupdate", function () {
    if (!vid.paused) touchActivity9384();
    if (!posKey || Date.now() - lastPos < 5000) return; lastPos = Date.now();
    saveLocalPositionNow();
  });
  // Seekbar preview for local files: the thin bar under the player shows the real frame
  // of the moment under your finger or mouse. Frames are drawn on this device, never uploaded.
  var lpSeekWrap = $("lpSeekWrap"), lpSeekBar = $("lpSeekBar"), lpSeekFill = $("lpSeekFill");

  // Waveform seek bar (round 287 new 4): the local seek bar was a plain line - finding the
  // drop, the quiet verse or the loud chorus in a song meant scrubbing blind. The bar now
  // draws the file's sound shape behind the progress fill: the audio is decoded on the
  // device (nothing uploaded), compressed into 240 peaks and kept for the session, so the
  // shape appears a moment after the file loads and survives repaints and theme flips.
  // Files over 25 MB are skipped so a long recording never stalls the page (the bar keeps
  // working as before); Low-end mode hides the drawing. Checked first: the Visualizer
  // dances to live sound and frame preview shows pictures while scrubbing - nothing mapped
  // the sound shape onto the seek bar itself. Hindi and Gujarati text lives in the main
  // closure, What's new and feature finder included.
  (function () {
    var bar = $("lpSeekBar"); if (!bar) return;
    var ACw = window.AudioContext || window.webkitAudioContext;
    var st = document.createElement("style");
    st.textContent = "#lpSeekBar{position:relative;overflow:hidden}#lpWaveCvs287{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.5}html.low-fx #lpWaveCvs287,html.high-contrast #lpWaveCvs287{display:none}#lpSeekBar .lp-seekfill{position:relative;z-index:1;pointer-events:none}";
    document.head.appendChild(st);
    var cvs = document.createElement("canvas"); cvs.id = "lpWaveCvs287"; cvs.setAttribute("aria-hidden", "true");
    bar.insertBefore(cvs, bar.firstChild);
    if (!ACw) return;
    var cache = new WeakMap(), cur = null;
    // Round 309 new 3: share the decoded peaks with the main closure, so the Loudest
    // part chip there can read the shape without decoding the file a second time.
    window.__vpWavePeaks309 = function () { try { return (localIndex >= 0 && localFiles[localIndex] && cache.has(localFiles[localIndex])) ? cache.get(localFiles[localIndex]) : null; } catch (e) { return null; } };
    function draw(peaks) {
      var w = bar.clientWidth || 300, hgt = bar.clientHeight || 24, dpr = Math.min(2, window.devicePixelRatio || 1);
      cvs.width = Math.round(w * dpr); cvs.height = Math.round(hgt * dpr);
      var g = cvs.getContext("2d"); if (!g) return;
      var col = getComputedStyle(document.documentElement).getPropertyValue("--teal").trim() || "#0a8";
      g.clearRect(0, 0, cvs.width, cvs.height); g.fillStyle = col;
      var n = peaks.length, bw = cvs.width / n;
      for (var i = 0; i < n; i++) {
        var bh = Math.max(1, peaks[i] * cvs.height * 0.92);
        g.fillRect(i * bw + bw * 0.15, (cvs.height - bh) / 2, Math.max(1, bw * 0.7), bh);
      }
    }
    function build(f) {
      cur = f || null; cvs.width = 0;
      if (!f || document.documentElement.classList.contains("low-fx")) return;
      if (cache.has(f)) { draw(cache.get(f)); return; }
      if (f.size > 25 * 1048576) return;
      var source443 = curUrl;
      function isCurrent443() { return !document.documentElement.classList.contains("low-fx") && cur === f && curUrl === source443 && localIndex >= 0 && localFiles[localIndex] === f; }
      var rd = new FileReader();
      rd.onload = function () {
        if (!isCurrent443()) return;
        var dc; try { dc = new ACw(); } catch (e) { return; }
        decodeAudioSafe345(dc, rd.result, function (buf) {
          try { dc.close(); } catch (e) {}
          if (document.documentElement.classList.contains("low-fx")) return;
          try {
            var channels548 = [];
            for(var c548=0;c548<buf.numberOfChannels;c548++)channels548.push(buf.getChannelData(c548));
            var d0=channels548[0];
            var n = 240, step = Math.max(1, Math.floor(d0.length / n)), peaks = [];
            for (var i = 0; i < n; i++) {
              var m = 0, off = i * step;
              for (var j = 0; j < step; j += 64) { for(var ch548=0;ch548<channels548.length;ch548++){var v=Math.abs(channels548[ch548][off+j]||0);if(v>m)m=v;} }
              peaks.push(Math.min(1, m * 0.85));
            }
            cache.set(f, peaks);
            if (isCurrent443()) draw(peaks);
          } catch (e) {}
        }, function () { try { dc.close(); } catch (e) {} });
      };
      rd.onerror = function () {};
      rd.readAsArrayBuffer(f);
    }
    // Hidden waveforms must not decode a second full audio buffer in Low-end mode.
    var lowWave548 = document.documentElement.classList.contains("low-fx");
    new MutationObserver(function(){
      var next = document.documentElement.classList.contains("low-fx");
      if(next === lowWave548)return;lowWave548=next;
      if(next)clearWave443();
      else if(localIndex>=0 && localFiles[localIndex])build(localFiles[localIndex]);
    }).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    function clearWave443() { cur = null; cvs.width = 0; }
    vid.addEventListener("emptied", clearWave443);
    document.addEventListener("vp-local-closed", clearWave443);
    vid.addEventListener("loadedmetadata", function () {
      clearWave443();
      if (localIndex >= 0 && localFiles[localIndex]) build(localFiles[localIndex]);
    });
    window.addEventListener("resize", function () {
      if (localIndex >= 0 && localFiles[localIndex] && cache.has(localFiles[localIndex])) draw(cache.get(localFiles[localIndex]));
    });
  })();
  var lpThumb = $("lpThumb"), lpThumbCv = $("lpThumbCv"), lpThumbT = $("lpThumbT");
  var thumbVid = document.createElement("video");
  thumbVid.muted = true; thumbVid.preload = "auto"; thumbVid.playsInline = true; thumbVid.crossOrigin = "anonymous";
  var thumbOk = false, thumbSeekT = -1, thumbDrawing = false;
  function lfmt(s) { if (!isFinite(s) || s < 0) return "0:00"; s = Math.floor(s); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h > 0 ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(ss).padStart(2, "0"); }
  // Round 586: the hover bubble names the chapter under the cursor, like the YouTube
  // seek tip (round 463). Unnamed chapters read "Chapter n", as the list does.
  function lpThumbLabel(t) {
    var base = lfmt(t);
    if (typeof window.__vpLocalChap586 === "function") {
      var c = window.__vpLocalChap586(t);
      if (c) base += " \u00b7 " + (c.n || (T("Chapter") + " " + (c.i + 1)));
    }
    return base;
  }
  // Round 586: an audio file has no frames, so its hover preview was a black canvas
  // around a correct time. Hide the canvas when the file has no video track and keep
  // the time bubble on its own.
  thumbVid.addEventListener("loadeddata", function () { thumbOk = true; lpThumb.classList.toggle("audio", !(thumbVid.videoWidth > 0)); });
  thumbVid.addEventListener("error", function () { thumbOk = false; });
  thumbVid.addEventListener("seeked", function () {
    if (thumbSeekT < 0) return;
    try {
      if (thumbVid.videoWidth > 0) {
        var c2 = lpThumbCv.getContext("2d");
        c2.drawImage(thumbVid, 0, 0, lpThumbCv.width, lpThumbCv.height);
      }
      lpThumbT.textContent = lpThumbLabel(thumbSeekT);
    } catch (e) { thumbOk = false; lpThumb.hidden = true; }
    thumbDrawing = false;
  });
  function lpSeekFrac(e) {
    var r = lpSeekBar.getBoundingClientRect();
    return r.width > 0 ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0;
  }
  var lpScrub = false;
  // Keyboard scrubbing showed no bubble at all: the thumbnail preview answered
  // only the pointer, so arrow-key seeks never showed the time or chapter they
  // landed on. Focus and arrow keys now show the same bubble at the playhead;
  // it stays until the bar loses focus (mirrors the YouTube seek tip).
  function lpPreviewShow586(t) {
    // Round 8852: the preview asked the element for the length. On a file whose length only the offscreen learner
    // knows, that number is Infinity, so the bubble either refused or placed itself at the far left of the bar for
    // every position. It asks the app's one length reader, the same one the seek itself has used since 8810.
    var len8852 = (typeof fileLen8845 === "function") ? fileLen8845(vid) : null;
    if (!len8852 || !(thumbOk && thumbVid.src)) return;
    var r = lpSeekBar.getBoundingClientRect();
    if (!(r.width > 0)) return;
    var frac = Math.min(1, Math.max(0, t / len8852));
    lpThumb.hidden = false;
    lpThumbT.textContent = lpThumbLabel(t);
    var px = frac * r.width, half = lpThumb.offsetWidth / 2;
    if (half > 0) px = Math.min(Math.max(px, half), Math.max(half, r.width - half));
    lpThumb.style.left = px + "px";
    if (!thumbDrawing && Math.abs(t - thumbSeekT) > 0.34) {
      thumbDrawing = true; thumbSeekT = t;
      try { thumbVid.currentTime = t; } catch (err2) {}
    }
  }
  // Round 8810: one function owns "seek to a fraction of the file". On a file whose length the element does not
  // know, the bar used to compute frac * Infinity and write currentTime = Infinity, which the element silently
  // ignores - measured: a click at the middle logged "Infinity" and the playhead stayed at 0. Four attempts to
  // patch that with a per-press resolve all lost, because more than one writer could resolve and seek at once: a
  // second press started a second seek past the end, which landed after the fraction and put the playhead back at
  // the end. So there is one choke point now, one pending fraction in one slot, and one place that learns the
  // length and applies it. A press while a resolve is running updates the slot; it never starts a second resolve.
  var pendingFrac8810 = null;
  var fracWait8844 = 0;
  // Round 8832: an unresolved scrub belongs to the outgoing media source. Drop it and its
  // listener before another source can fire durationchange, and also when playback is emptied.
  function cancelPendingFrac8832() {
    pendingFrac8810 = null;
    clearTimeout(fracWait8844);
    vid.removeEventListener("durationchange", lenKnown8810);
  }
  // Round 8812: a file whose length the element does not know was only ever fixed while it sat paused at load. A
  // headerless file that starts PLAYING - the queue's Next/Prev, or a person pressing play inside the 300ms wait -
  // is deliberately never probed by 8808, so its bar never reported a fraction and its remembered position was
  // lost: the restore runs on loadedmetadata, gives up when the length is not finite, and by then the file is
  // already playing from the start. Measured on a two-file queue: back on the headerless file the probe mark was
  // null, duration still Infinity two seconds later, and it played from 0 while the mp4 beside it resumed at 13.
  // The length is learned instead from a detached element - measured: 24ms, no frame presented, the visible player
  // untouched - and recorded on the element. One function answers "how long is this file": the element's own
  // duration when it is finite, the recorded length when it is not, and nothing else asks the element directly.
  // Round 8845: thirteen jump chips each asked the element how long the file is, so a length the app had
  // already worked out elsewhere was invisible to them - the seek bar, the loop card and the restore path
  // all ask one question, and these chips asked a second one. They ask the same one now.
  function fileLen8845(v) {
    if (typeof knownLen8812 === "function") return knownLen8812();
    return (v && isFinite(v.duration) && v.duration > 0) ? v.duration : null;
  }
  // Round 8851: a percentage chip should not have to know how long the file is - it knows a fraction and asks where
  // that lands. Fourteen chips added after 8845 still asked the element for the length and refused in silence on a
  // file whose length only the app knows, so the question lives in one function now and a chip added later inherits
  // it instead of repeating the old one.
  function seekFrac8851(v, frac) {
    var len = (typeof fileLen8845 === "function") ? fileLen8845(v) : null;
    if (!v || !len) return false;
    frac = Number(frac);
    if (!isFinite(frac)) return false;
    frac = Math.max(0, Math.min(1, frac));
    v.currentTime = Math.max(0, Math.min(len, len * frac));
    return true;
  }
  window.__vpSeekFrac8851 = seekFrac8851;
  function knownLen8812() {
    if (!vid) return null;
    if (isFinite(vid.duration) && vid.duration > 0) return vid.duration;
    var rec = parseFloat(vid.dataset.lenKnown8812);
    return (isFinite(rec) && rec > 0) ? rec : null;
  }
  // Round 8813: the loop card and the file-info panel kept their own copy of the question "how long is this file",
  // so on a file whose length only the offscreen learner knew, the bar read "0:13 / 0:39" while Set B said "The
  // length is not known yet". Every length read in that card asks this one function now.
  function elementKnowsLen8813() { return isFinite(vid.duration) && vid.duration > 0; }
  function loopLen8813() {
    if (typeof knownLen8812 === "function") return knownLen8812();
    return (isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null;
  }
  function recordLen8812(d) {
    if (!vid || !(isFinite(d) && d > 0)) return;
    if (isFinite(vid.duration) && vid.duration > 0) return;          // the element wins over anything recorded
    vid.dataset.lenKnown8812 = String(d);
    // Round 8881: the Recommended shelf's row for this file was written without a length, because the metadata
    // arrives before this number does. The row follows the learned length now.
    if (vid.dataset.fileName276 && typeof window.__vpLpHistLen505 === "function") window.__vpLpHistLen505(vid.dataset.fileName276, d);
    if (typeof lenKnown8810 === "function") lenKnown8810();
    if (typeof applyPendingRestore8812 === "function") applyPendingRestore8812();          // a bar press waiting for the length
    if (typeof paintSeekBar3366 === "function") paintSeekBar3366();
    // Round 8858: the chapter marks and the "now in chapter" outline are drawn from the file's length, so they
    // follow it when the app learns it instead of staying absent until the next chapter render.
    if (typeof window.__vpChapLenKnown8858 === "function") window.__vpChapLenKnown8858();
    // Round 8859: the loop card's A/B bar is drawn from the same length, so it follows it too.
    if (typeof window.__vpLoopPaint8859 === "function") window.__vpLoopPaint8859();
  }
  function applyPendingRestore8812() {
    if (!vid) return;
    // Round 8838: automatic resume still follows the saved-position rule when duration arrives late.
    // An explicit playlist opening intentionally keeps its existing clamp behavior.
    var request8838 = vid.dataset.pendingRestore8812 || "";
    var auto8838 = request8838.indexOf("auto:") === 0;
    var pending = parseFloat(auto8838 ? request8838.slice(5) : request8838);
    if (!(isFinite(pending) && pending > 0)) return;
    var known = knownLen8812();
    if (!known) return;
    delete vid.dataset.pendingRestore8812;
    if (auto8838 && !window.__vpPosUsable8215(pending, known)) return;
    if (!auto8838) { seekRecipe8872(pending, known); return; }
    try { vid.currentTime = Math.max(0, Math.min(pending, Math.max(0, known - 0.1))); } catch (err) {}
  }
  ["loadedmetadata", "loadeddata", "canplay", "durationchange"].forEach(function (ev) {
    vid.addEventListener(ev, function () { if (typeof applyPendingRestore8812 === "function") applyPendingRestore8812(); });
  });
  function learnLenDetached8812() {
    var source = vid && vid.getAttribute("src");
    if (!source || vid.dataset.lenDetached8812) return;
    if (vid.duration !== Infinity) return;
    vid.dataset.lenDetached8812 = "running";
    // Round 8833: both the result and the timeout belong to the resource the probe opened.
    // Another file can already be on screen when either callback fires.
    var probe = document.createElement("video");
    var timer = setTimeout(function () { settle(undefined); }, 3000);
    function read() {
      if (isFinite(probe.duration) && probe.duration > 0) settle(probe.duration);
    }
    function seek() { try { probe.currentTime = 1e101; } catch (err) {} }
    function settle(duration) {
      clearTimeout(timer);
      probe.removeEventListener("durationchange", read);
      probe.removeEventListener("loadedmetadata", seek);
      probe.removeAttribute("src"); probe.load();
      if (vid.getAttribute("src") !== source || vid.dataset.lenDetached8812 !== "running") return;
      vid.dataset.lenDetached8812 = duration === undefined ? "gaveup" : "done";
      if (duration !== undefined) recordLen8812(duration);
    }
    probe.preload = "metadata"; probe.muted = true;
    probe.addEventListener("loadedmetadata", seek);
    probe.addEventListener("durationchange", read);
    try { probe.src = source; } catch (err) { settle(undefined); }
  }
  // Round 11803: the Keyboard shortcuts list says "U: jump back to where you were before the last seek", and with a file
  // open only the page-wide seek keys ever recorded one. The file's own seek bar takes its seeks itself - a press or a
  // drag through seekToFrac8810, the arrows through seekLocalTo8842, and both stop the event before the page-wide handler
  // sees it - so the seek a person most often makes recorded nothing, and U afterwards either did nothing or went back to
  // a keyboard jump from minutes ago. Both bar paths arm the same undo the keys arm, stamped with the file it belongs to
  // (the same two fields the page-wide keys write), so one rule holds for every seek the person makes.
  function vpUndoArm11803() {
    if (!vid) return;
    var from = vid.currentTime;
    if (!(isFinite(from) && from >= 0)) return;
    vid._vpUndo49 = from;
    vid._vpUndo49f = (vid.dataset && vid.dataset.fileName276) || vid.currentSrc || vid.getAttribute("src") || "";
  }
  // Round 8842: a finite seek can run before duration is known. It supersedes a delayed
  // restore, whether it came from a skip button or the player keyboard.
  function seekLocalTo8842(time) {
    if (!vid.getAttribute("src") || !(vid.duration > 0) || !isFinite(time)) return;
    vpUndoArm11803();
    delete vid.dataset.pendingRestore8812;
    cancelPendingFrac8832();
    var length = knownLen8812();
    vid.currentTime = Math.max(0, length ? Math.min(length, time) : time);
  }
  window.__vpSeekLocalTo8842 = seekLocalTo8842;
  // Round 8849: the local keyboard asks the same length reader the chips and the loop card ask. It lives in this
  // closure, so it is published here the way the seek helper above is, instead of each caller parsing the record.
  window.__vpFileLen8849 = fileLen8845;
  function seekToFrac8810(frac) {
    if (!vid) return;
    // Round 11803: armed here, at the press, so a seek the bar resolves a moment later still goes back to the position the
    // person was at when they pressed rather than to wherever the playhead had drifted by then.
    vpUndoArm11803();
    // Round 8834: an explicit scrub supersedes the position waiting to be restored for this file.
    delete vid.dataset.pendingRestore8812;
    frac = isFinite(frac) ? Math.min(1, Math.max(0, frac)) : 0;
    var known = (typeof knownLen8812 === "function") ? knownLen8812() : null;
    if (known) {
      pendingFrac8810 = null;
      try { vid.currentTime = frac * known; } catch (err) {}
      return;
    }
    pendingFrac8810 = frac;
    if (vid.dataset.lenResolve8810 === "running") return;
    vid.dataset.lenResolve8810 = "running";
    vid.addEventListener("durationchange", lenKnown8810);
    // Round 8844: a length the element cannot report is worked out by the offscreen probe, never by
    // moving the playhead the person is watching. A seek past the end on the visible element put it
    // at the end of the file for a frame, and the bar painted a position nobody chose - measured on
    // a 35 s headerless file, a drag to the middle painted 100% and "0:34 / 0:34" before the drag's
    // own 50% and "0:17 / 0:34". The probe resolves the same length without touching what is shown.
    // If no length arrives the bar says so, the way the jump chips do, and the playhead stays put.
    if (typeof learnLenDetached8812 === "function") learnLenDetached8812();
    clearTimeout(fracWait8844);
    fracWait8844 = setTimeout(function () {
      if (pendingFrac8810 === null || knownLen8812()) return;
      pendingFrac8810 = null;
      vid.dataset.lenResolve8810 = "";
      vid.removeEventListener("durationchange", lenKnown8810);
      toast(T("The length is not known yet - play a moment, then try again."));
    }, 3600);
  }
  function lenKnown8810() {
    var known = (typeof knownLen8812 === "function") ? knownLen8812() : null;
    if (!known) return;
    vid.removeEventListener("durationchange", lenKnown8810);
    vid.dataset.lenResolve8810 = "done";
    var f = pendingFrac8810;
    pendingFrac8810 = null;
    if (f !== null) { try { vid.currentTime = f * known; } catch (err) {} }
  }
  function lpPreviewAt(e, commit) {
    // Round 8852: the seek was committed through the one choke point and then the preview gave up on the element's
    // own duration, so on such a file a drag moved the playhead while the bubble never appeared at all - no
    // thumbnail and no time under the cursor on exactly the file where the bar is the only way to find a place.
    var frac = lpSeekFrac(e);
    // The seek is committed first and always: the choke point is what learns the length in the first place, so
    // gating the press on a length the app does not have yet would stop it ever learning one.
    if (commit) seekToFrac8810(frac);
    var len8852 = (typeof fileLen8845 === "function") ? fileLen8845(vid) : null;
    if (!len8852) return;
    var t = frac * len8852;
    var r = lpSeekBar.getBoundingClientRect();
    if (commit) { try { vid.currentTime = t; } catch (err) {} }
    if (thumbOk && thumbVid.src) {
      // Round 586: keep the bubble inside the bar - centred on the cursor as before,
      // but clamped so the bar's first and last moments stay readable instead of the
      // bubble hanging halfway off the card's edge.
      lpThumb.hidden = false;
      lpThumbT.textContent = lpThumbLabel(t);
      var px = frac * r.width, half = lpThumb.offsetWidth / 2;
      if (half > 0) px = Math.min(Math.max(px, half), Math.max(half, r.width - half));
      lpThumb.style.left = px + "px";
      if (!thumbDrawing && Math.abs(t - thumbSeekT) > 0.34) {
        thumbDrawing = true; thumbSeekT = t;
        try { thumbVid.currentTime = t; } catch (err2) {}
      }
    }
  }
  if (lpSeekBar) {
    lpSeekBar.addEventListener("pointerdown", function (e) { lpScrub = true; try { lpSeekBar.setPointerCapture(e.pointerId); } catch (err) {} lpPreviewAt(e, true); });
    lpSeekBar.addEventListener("pointermove", function (e) { lpPreviewAt(e, lpScrub); });
    lpSeekBar.addEventListener("pointerup", function (e) { lpScrub = false; lpPreviewAt(e, true); });
    lpSeekBar.addEventListener("pointercancel", function () { lpScrub = false; lpThumb.hidden = true; });
    lpSeekBar.addEventListener("pointerleave", function () { if (!lpScrub) lpThumb.hidden = true; });
    lpSeekBar.addEventListener("keydown", function (e) {
      if (!(vid.duration > 0)) return;
      // Round 3444: Home, End, PageUp and PageDown are seeked by the page-wide playback keys
      // rather than by this bar, so the bubble kept the time it had when the bar took focus: a
      // focused slider read "0:00" with the playhead already at the end. The bar sees the key
      // first, so refresh on the next frame, once the page-wide handler has moved the playhead.
      if (e.key === "Home" || e.key === "End" || e.key === "PageUp" || e.key === "PageDown") {
        requestAnimationFrame(function () { lpPreviewShow586(vid.currentTime); });
        return;
      }
      // A slider's vertical arrows are its horizontal ones (ARIA): without them a
      // press fell through to the document-level volume keys, so aiming at the
      // position changed the volume instead.
      var k = e.key === "ArrowUp" ? "ArrowRight" : e.key === "ArrowDown" ? "ArrowLeft" : e.key;
      if (k !== "ArrowLeft" && k !== "ArrowRight") return;
      // This bar takes the seek itself: the event must not bubble to the document-level
      // playback keys, which used to seek a second time (one press jumped both steps).
      e.stopPropagation(); e.preventDefault();
      var step = 10;
      try { var pf = JSON.parse(localStorage.getItem("vp-prefs.v1") || "null"); if (pf && [5, 10, 15, 30].indexOf(pf.seekStep) >= 0) step = pf.seekStep; } catch (err) {}
      var d = (k === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : step);
      seekLocalTo8842(vid.currentTime + d);
      if (typeof lpPreviewShow586 === "function") lpPreviewShow586(vid.currentTime);
    });
    lpSeekBar.addEventListener("focus", function () { if (typeof lpPreviewShow586 === "function") lpPreviewShow586(vid.currentTime); });
    lpSeekBar.addEventListener("blur", function () { lpThumb.hidden = true; });
    // Round 3366 fix: this ran only on timeupdate, so a file that was opened and left paused announced "0"
    // with no length, and after switching files the bar still read the last file's numbers. One paint, run
    // whenever the length or the position becomes known, not only while the file plays.
    function paintSeekBar3366() {
      // Round 8802: a file whose length the element does not know (Infinity) has no fraction to report, and
      // the old arithmetic made one anyway - currentTime / Infinity is 0 for ever, so the bar said the
      // playhead was at the start while the file played. It carries the elapsed time instead and draws no
      // fill, because a fill is a proportion and there is none; the bar still seeks, which is all it promises.
      // Round 8812: the fraction is painted from the one answer to "how long is this file", so a length learned
      // from a detached probe counts here too, and a file the element never measures is not stuck without a bar.
      // Round 8847: while the load probe is working the length out it has moved the playhead past the end, and
      // this paint would report that position as the person's - measured at load on a 35 s headerless webm, the
      // bar held 100% and "0:34 / 0:34" with the playhead at 34.92 before the probe put it back to 0. The paint
      // waits for the probe to settle; the element's own length and the probe's contract are untouched.
      if (vid.dataset.lenProbe8806 === "running") return;
      var len3366 = (typeof knownLen8812 === "function") ? knownLen8812() : ((isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null);
      if (!len3366) {
        lpSeekFill.style.width = "0%";
        lpSeekBar.removeAttribute("aria-valuenow");
        if (vid.currentTime > 0) lpSeekBar.setAttribute("aria-valuetext", lfmt(vid.currentTime));
        else lpSeekBar.removeAttribute("aria-valuetext");
        return;
      }
      var pct = vid.currentTime / len3366 * 100;
      lpSeekFill.style.width = pct + "%";
      lpSeekBar.setAttribute("aria-valuenow", String(Math.round(pct)));
      lpSeekBar.setAttribute("aria-valuetext", lfmt(vid.currentTime) + " / " + lfmt(len3366));
    }
    ["timeupdate", "loadedmetadata", "durationchange", "seeked", "emptied", "loadstart"].forEach(function (ev) { vid.addEventListener(ev, paintSeekBar3366); });
    paintSeekBar3366();
  }
  var baseShowPv = show;
  show = function (url, local) {
    // Round 12964 (w11): every source the player shows passes through here, and `local` is the only thing in the app that
    // knows whether it is a device file or a link. The subtitle-folder card used to infer it from the DOM and got it wrong
    // both ways (the local element keeps its blob src and its file name after a link takes over; the frame keeps its
    // iframe after a local file does). One place says it now and the card reads it. The local file name is left alone:
    // positions, speeds and the local queue all read it.
    window.__vpSourceLocal = !!local;
    baseShowPv(url, local);
    thumbOk = false; thumbSeekT = -1; lpThumb.hidden = true;
    if (local) thumbVid.src = url;
    else { thumbVid.removeAttribute("src"); try { thumbVid.load(); } catch (e) {} }
    if (lpSeekWrap) lpSeekWrap.hidden = false;
  };

  // Equalizer for local files: bass / middle / treble in the same chain as the boost, saved on this device.
  var eq = lp.eq, eqB = $("lpEqB"), eqM = $("lpEqM"), eqT = $("lpEqT"), lpEqPresets = $("lpEqPresets");
  var EQ_PRESETS = [["Flat", 0, 0, 0], ["Bass boost", 7, 1, 0], ["Vocal", -2, 5, 2], ["Treble boost", 0, 1, 7]];
  function eqLabel() {
    var bTx = (eq.b > 0 ? "+" : "") + eq.b + " dB", mTx = (eq.m > 0 ? "+" : "") + eq.m + " dB", tTx = (eq.t > 0 ? "+" : "") + eq.t + " dB";
    $("lpEqBVal").textContent = bTx;
    $("lpEqMVal").textContent = mTx;
    $("lpEqTVal").textContent = tTx;
    if (eqB) eqB.setAttribute("aria-valuetext", bTx);
    if (eqM) eqM.setAttribute("aria-valuetext", mTx);
    if (eqT) eqT.setAttribute("aria-valuetext", tTx);
  }
  function eqPresetMark() {
    if (!lpEqPresets) return;
    [].forEach.call(lpEqPresets.children, function (c, i) {
      var on = EQ_PRESETS[i][1] === eq.b && EQ_PRESETS[i][2] === eq.m && EQ_PRESETS[i][3] === eq.t;
      c.classList.toggle("active", on); c.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function eqApply() {
    if (eqNodes) { eqNodes.b.gain.value = eq.b; eqNodes.m.gain.value = eq.m; eqNodes.t.gain.value = eq.t; }
    eqLabel(); eqPresetMark();
  }
  function eqPresetText() { if (lpEqPresets) [].forEach.call(lpEqPresets.children, function (c, i) { c.textContent = T(EQ_PRESETS[i][0]); }); }
  if (lpEqPresets) EQ_PRESETS.forEach(function (pr) {
    var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.textContent = T(pr[0]); b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { eq.b = pr[1]; eq.m = pr[2]; eq.t = pr[3]; eqB.value = eq.b; eqM.value = eq.m; eqT.value = eq.t; saveLp(); eqApply(); });
    lpEqPresets.appendChild(b);
  });

  [["b", eqB], ["m", eqM], ["t", eqT]].forEach(function (pair) {
    pair[1].value = eq[pair[0]];
    pair[1].addEventListener("input", function () { ensureAudio(); eq[pair[0]] = Number(pair[1].value); saveLp(); eqApply(); });
  });
  eqApply();

  // Music visualizer (round 96): dancing glass bars under the local player that follow the
  // sound of the open file, tapped off the same audio chain as the boost and equalizer, so
  // everything is read on this device. Local files only - the YouTube player's sound cannot
  // be read (a browser security limit). Off by default, remembered on this device in the
  // local-player store and riding the backup, translated in Hindi and Gujarati.
  var vizWrap = $("lpViz"), vizCv = $("lpVizCv"), vizBtn = $("lpVizBtn"), vizHint = $("lpVizHint");
  var vizSt = document.createElement("style");
  vizSt.textContent = ".lp-viz{margin-top:10px;border-radius:16px;border:1px solid var(--hairline,#e6e2e3);background:var(--card,rgba(255,255,255,.5));box-shadow:0 8px 24px rgba(0,0,0,.12);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);overflow:hidden}"
    + ".lp-viz[hidden]{display:none}"
    + ".lp-viz canvas{display:block;width:100%;height:56px}";
  document.head.appendChild(vizSt);
  var vizAn = null, vizData = null, vizRaf = 0, vizCtx = null, vizBars = null;
  function vizEnsure() {
    if (vizAn || !window.__lpCtx || !window.__lpNode) return !!vizAn;
    try {
      vizAn = window.__lpCtx.createAnalyser();
      vizAn.fftSize = 128; vizAn.smoothingTimeConstant = 0.78;
      window.__lpNode.connect(vizAn);
      vizData = new Uint8Array(vizAn.frequencyBinCount);
      vizBars = new Float32Array(32);
    } catch (e) { vizAn = null; }
    return !!vizAn;
  }
  function vizSize() {
    if (!vizCv || !vizWrap || vizWrap.hidden) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = vizWrap.clientWidth || 300;
    if (vizCv.width !== Math.round(w * dpr)) { vizCv.width = Math.round(w * dpr); vizCv.height = Math.round(56 * dpr); }
    vizCtx = vizCv.getContext("2d"); vizCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function vizAccent() {
    var cs = getComputedStyle(document.documentElement);
    var v = (cs.getPropertyValue("--accent") || cs.getPropertyValue("--teal") || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v : "#2dd4bf";
  }
  function vizDraw() {
    vizRaf = 0;
    if (!lp.viz || vid.paused || vid.ended || vid.hidden || document.hidden) return;
    if (!vizEnsure()) return;
    vizSize(); if (!vizCtx) return;
    vizAn.getByteFrequencyData(vizData);
    var w = vizWrap.clientWidth || 300, h = 56, n = 32, bw = w / n;
    vizCtx.clearRect(0, 0, w, h);
    var ac = vizAccent();
    for (var i = 0; i < n; i++) {
      var bin = Math.floor(Math.pow(i / n, 1.35) * (vizData.length - 6)) + 2;
      var v = vizData[bin] / 255;
      vizBars[i] = Math.max(v, vizBars[i] * 0.82);
      var bh = Math.max(2, vizBars[i] * (h - 8));
      var x = i * bw + bw * 0.18, bwid = bw * 0.64, y = h - 4 - bh;
      var g = vizCtx.createLinearGradient(0, y, 0, h);
      g.addColorStop(0, ac); g.addColorStop(1, ac + "55");
      vizCtx.fillStyle = g;
      vizCtx.beginPath();
      if (vizCtx.roundRect) vizCtx.roundRect(x, y, bwid, bh, 3); else vizCtx.rect(x, y, bwid, bh);
      vizCtx.fill();
    }
    vizRaf = requestAnimationFrame(vizDraw);
  }
  function vizKick() { if (!vizRaf && lp.viz && !vid.paused && !vid.ended && !vid.hidden) vizRaf = requestAnimationFrame(vizDraw); }
  function vizApplyVis() { if (vizWrap) vizWrap.hidden = !(lp.viz && !vid.hidden); if (vizWrap && !vizWrap.hidden) { vizSize(); vizKick(); } }
  function vizRender() {
    if (!vizBtn) return;
    vizBtn.textContent = "\uD83C\uDFB5 " + T("Visualizer") + ": " + T(lp.viz ? "on" : "off");
    vizBtn.setAttribute("aria-pressed", lp.viz ? "true" : "false");
    vizBtn.classList.toggle("active", !!lp.viz);
    if (vizHint) vizHint.textContent = T("Dancing bars follow the sound of your file. YouTube videos cannot drive them (a browser security limit).");
    if (vizHint) vizHint.hidden = !lp.viz;
    vizApplyVis();
  }
  if (vizBtn) vizBtn.addEventListener("click", function () {
    lp.viz = !lp.viz; saveLp(); vizRender();
    if (lp.viz) { ensureAudio(); vizSize(); vizKick(); }
    toast(lp.viz ? T("Visualizer on") : T("Visualizer off"));
  });
  vid.addEventListener("play", vizKick);
  // Round 550: a background frame exits without rearming itself. Restart only
  // when visible and enabled; cancel pending work immediately on pause/hide.
  function vizStop550() { if (vizRaf) cancelAnimationFrame(vizRaf); vizRaf = 0; }
  vid.addEventListener("pause", vizStop550);
  vid.addEventListener("ended", vizStop550);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) vizStop550(); else vizKick();
  });
  window.addEventListener("pagehide", vizStop550);
  window.addEventListener("resize", function () { if (vizWrap && !vizWrap.hidden) vizSize(); }, { passive: true });
  if (window.MutationObserver) new MutationObserver(vizApplyVis).observe(vid, { attributes: true, attributeFilter: ["hidden"] });
  (window.__relang = window.__relang || []).push(vizRender);
  vizRender();

  // Night sound and left-right balance (round 97): two small hearing aids in the Equalizer
  // card for files opened here. Night sound runs a gentle compressor in the same on-device
  // audio chain as the boost and EQ, so loud and quiet parts come closer and late-night
  // listening stays soft. Balance slides the sound towards the left or right ear with a
  // stereo panner - handy when one earphone sounds louder. Both are off / centred by
  // default, remembered on this device in the local-player store (which rides the backup
  // export/import), local files only - the YouTube player's sound cannot be changed (a
  // browser security limit). Translated in Hindi and Gujarati.
  var nightBtn = $("lpNightBtn"), nightHint = $("lpNightHint"), balIn = $("lpBal"), balVal = $("lpBalVal"), balLab = $("lpBalLab"), balHint = $("lpBalHint");
  var balSupported = !!(window.AudioContext || window.webkitAudioContext) && !!(window.AudioContext && window.AudioContext.prototype && window.AudioContext.prototype.createStereoPanner);
  if (!balSupported && window.webkitAudioContext && window.webkitAudioContext.prototype && window.webkitAudioContext.prototype.createStereoPanner) balSupported = true;
  function balText() {
    var b = lp.bal || 0;
    if (b === 0) return T("Center");
    return (b < 0 ? T("Left") : T("Right")) + " " + Math.abs(b) + "%";
  }
  function nightBalApply() {
    if (nightNode) { nightNode.threshold.value = lp.night ? -32 : 0; nightNode.ratio.value = lp.night ? 8 : 1; }
    if (panNode) { try { panNode.pan.value = (lp.bal || 0) / 100; } catch (e) {} }
  }
  function nightBalRender() {
    if (nightBtn) {
      nightBtn.textContent = "\uD83C\uDF19 " + T("Night sound") + ": " + T(lp.night ? "on" : "off");
      nightBtn.setAttribute("aria-pressed", lp.night ? "true" : "false");
      nightBtn.classList.toggle("active", !!lp.night);
    }
    if (nightHint) { nightHint.textContent = T("Loud and quiet parts are evened out, so late-night listening stays soft. Works on files you open here; the YouTube player's sound cannot be changed (a browser security limit)."); nightHint.hidden = !lp.night; }
    if (balLab) balLab.textContent = T("Balance: ");
    if (balVal) balVal.textContent = balSupported ? balText() : T("Not supported here");
    if (balHint) balHint.textContent = balSupported ? T("Move the sound towards the left or right ear - handy when one earphone sounds louder. Works on files you open here.") : T("This browser cannot move sound left or right, so Balance stays in the middle.");
    if (balIn) { balIn.disabled = !balSupported; balIn.value = lp.bal || 0; balIn.setAttribute("aria-valuetext", balSupported ? balText() : T("Center")); }
  }
  if (nightBtn) nightBtn.addEventListener("click", function () {
    lp.night = !lp.night; saveLp(); ensureAudio(); nightBalApply(); nightBalRender();
    toast(lp.night ? T("Night sound on") : T("Night sound off"));
  });
  if (balIn) balIn.addEventListener("input", function () {
    lp.bal = Math.max(-100, Math.min(100, Number(balIn.value) || 0)); saveLp(); ensureAudio(); nightBalApply(); nightBalRender();
  });
  (window.__relang = window.__relang || []).push(nightBalRender);
  nightBalRender();

  // Mono sound (round 204): one tap folds stereo down to mono for files opened here, so
  // both ears hear the same thing - handy with a single earphone, or when one side of a
  // pair is quieter. Off keeps the original stereo. Remembered on this device in the
  // local-player store (which rides the backup export/import), local files only - the
  // YouTube player's sound cannot be changed (a browser security limit). Translated in
  // Hindi and Gujarati, in the feature finder and the What's new card.
  var monoBtn = $("lpMonoBtn"), monoHint = $("lpMonoHint");
  function monoApply() { if (monoNode) monoNode.channelCount = lp.mono ? 1 : 2; }
  function monoRender() {
    if (monoBtn) {
      monoBtn.textContent = "🔈 " + T("Mono sound") + ": " + T(lp.mono ? "on" : "off");
      monoBtn.setAttribute("aria-pressed", lp.mono ? "true" : "false");
      monoBtn.classList.toggle("active", !!lp.mono);
    }
    if (monoHint) { monoHint.textContent = T("Both ears hear the same sound - handy with one earphone or a weaker ear on one side. Works on files you open here; the YouTube player's sound cannot be changed (a browser security limit)."); monoHint.hidden = !lp.mono; }
  }
  if (monoBtn) monoBtn.addEventListener("click", function () {
    lp.mono = !lp.mono; saveLp(); ensureAudio(); monoApply(); monoRender();
    toast(lp.mono ? T("Mono sound on") : T("Mono sound off"));
  });
  (window.__relang = window.__relang || []).push(monoRender);
  monoRender();

  // Round 543: route source channels before effects, without changing the media file.
  (function () {
    var translate = function (s) { return window.T ? window.T(s) : s; };
    var modes543 = [["stereo", "Original stereo"], ["swap", "Swap left and right"], ["left", "Left channel to both ears"], ["right", "Right channel to both ears"]];
    var descriptions543 = {
      stereo: "Keep the original left and right channels.",
      swap: "Exchange the channels when a recording or your headphones are reversed.",
      left: "Hear only the original left channel in both ears. Useful for split-language recordings or a broken right channel.",
      right: "Hear only the original right channel in both ears. Useful for split-language recordings or a broken left channel."
    };
    var box = document.createElement("details"); box.className = "lp-workbench"; box.id = "channelRoute543";
    box.innerHTML = '<summary id="crTitle543"></summary><p class="hint" id="crHint543"></p><div id="crChoices543" class="cr-choices543" role="group" aria-labelledby="crTitle543"></div><div class="cr-map543" aria-hidden="true"><div><span id="crLeft543"></span><b id="crLeftOut543"></b></div><div><span id="crRight543"></span><b id="crRightOut543"></b></div></div><button type="button" class="btn" id="crCompare543" aria-pressed="false"></button><p id="crStatus543" class="hint" role="status"></p><p class="hint" id="crEffects543"></p>';
    var anchor = $("lpMonoHint"); anchor.parentNode.insertBefore(box, anchor.nextSibling);
    var style = document.createElement("style");
    style.textContent = '#channelRoute543{margin-top:14px;overflow-wrap:anywhere}#channelRoute543 summary{cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center}.cr-choices543{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.cr-choices543 button{min-width:0;white-space:normal;text-align:start;min-height:54px;line-height:1.4}.cr-choices543 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}.cr-map543{margin:12px 0;padding:12px;border:1px solid var(--hairline);border-radius:16px;background:var(--chipbg);display:grid;gap:10px}.cr-map543>div{display:flex;justify-content:space-between;gap:12px}.cr-map543 b{text-align:end}@media(max-width:350px){.cr-choices543{grid-template-columns:1fr}}';
    document.head.appendChild(style);
    function current() { return window.VPChannelRouter543.valid(lp.channelRoute543) ? lp.channelRoute543 : "stereo"; }
    function paint() {
      var selected = current(), mode = routeCompare543 ? "stereo" : selected;
      $("crCompare543").textContent = translate(routeCompare543 ? "Return to chosen channels" : "Hear original channels");
      $("crCompare543").setAttribute("aria-pressed", String(routeCompare543));
      $("crCompare543").disabled = selected === "stereo";
      $("crTitle543").textContent = translate("Stereo channel routing");
      $("crHint543").textContent = translate("Choose which source channel reaches each ear. Device files only; this does not change YouTube audio or edit your file.");
      $("crEffects543").textContent = translate("Routing runs before EQ, balance and other effects. Mono combines the routed channels; Voice cut can silence a one-channel route.");
      $("crStatus543").textContent = translate(routeCompare543 ? "Comparing original channels. Your chosen routing is not changed or saved over." : descriptions543[selected]);
      modes543.forEach(function (m, i) { var b = $("crChoices543").children[i]; b.textContent = translate(m[1]); b.setAttribute("aria-pressed", String(m[0] === selected)); });
      $("crLeft543").textContent = translate("Left ear"); $("crRight543").textContent = translate("Right ear");
      $("crLeftOut543").textContent = "← " + translate(mode === "right" || mode === "swap" ? "Right source" : "Left source");
      $("crRightOut543").textContent = "← " + translate(mode === "left" || mode === "swap" ? "Left source" : "Right source");
    }
    function choose(mode) {
      routeCompare543 = false;
      lp.channelRoute543 = mode;
      if (channelRouter543) channelRouter543.set(mode);
      saveLp(); paint();
    }
    modes543.forEach(function (m) { var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.route = m[0]; b.addEventListener("click", function () { choose(m[0]); }); $("crChoices543").appendChild(b); });
    function endComparison() { if (!routeCompare543) return; routeCompare543 = false; if (channelRouter543) channelRouter543.set(current()); paint(); }
    $("crCompare543").addEventListener("click", function () { routeCompare543 = !routeCompare543; if (channelRouter543) channelRouter543.set(routeCompare543 ? "stereo" : current()); paint(); });
    ["loadstart", "emptied"].forEach(function (ev) { vid.addEventListener(ev, endComparison); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) endComparison(); });
    window.addEventListener("pagehide", endComparison);
    window.__vpResetRoute543 = function (check) { var changed = current() !== "stereo"; if (!check && changed) choose("stereo"); return changed; };
    window.addEventListener("storage", function (e) {
      if (e.key !== LK) return;
      routeCompare543 = false;
      try { var p = JSON.parse(e.newValue || "{}"); lp.channelRoute543 = p && window.VPChannelRouter543.valid(p.channelRoute543) ? p.channelRoute543 : "stereo"; if (channelRouter543) channelRouter543.set(current()); paint(); } catch (err) {}
    });
    (window.__relang = window.__relang || []).push(paint); paint();
  })();

  // Round 547: a final-mix compressor, after boost and the wet effects returns.
  // Unlike Night sound (upstream), it also sees Hall, Wide and Dialogue boost.
  (function () {
    var translate = function (s) { return window.T ? window.T(s) : s; };
    var choices = [["off", "Unchanged"], ["gentle", "Gentle softening"], ["strong", "Strong softening"]];
    var descriptions = {
      off: "Original dynamics. Boost and effects can still overload the output.",
      gentle: "Soften loud peaks above -6 dB after all sound effects.",
      strong: "More control for uneven recordings: soften peaks above -12 dB."
    };
    var card = document.createElement("details"); card.id = "peakSoftener547"; card.className = "lp-workbench";
    card.innerHTML = '<summary id="peakTitle547"></summary><p id="peakHint547" class="hint"></p><div id="peakChoices547" role="group" aria-labelledby="peakTitle547"></div><p id="peakStatus547" class="hint" role="status"></p><p id="peakLimit547" class="hint"></p>';
    var anchor = $("lpWarn"); anchor.parentNode.insertBefore(card, anchor.nextSibling);
    var style = document.createElement("style");
    style.textContent = '#peakSoftener547{margin:14px 0;min-width:0;overflow-wrap:anywhere}#peakSoftener547 summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:650}#peakChoices547{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#peakChoices547 button{min-width:0;white-space:normal;min-height:58px;line-height:1.4;text-align:start}#peakChoices547 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}@media(max-width:420px){#peakChoices547{grid-template-columns:1fr}}';
    document.head.appendChild(style);
    function current() { return window.VPPeakSoftener547.valid(lp.peak547) ? lp.peak547 : "off"; }
    function paint() {
      $("peakTitle547").textContent = translate("Peak softener");
      $("peakHint547").textContent = translate("Tame sudden loud peaks in device files after boost, EQ and every sound effect. YouTube audio is unchanged.");
      $("peakLimit547").textContent = translate("Not a hearing-safety limit or a guaranteed clipping preventer. Keep your device volume comfortable. Off preserves the original signal.");
      $("peakStatus547").textContent = translate(descriptions[current()]);
      choices.forEach(function (choice, i) { var b = $("peakChoices547").children[i]; b.textContent = translate(choice[1]); b.setAttribute("aria-pressed", String(current() === choice[0])); });
      if ($("peakMeter547")) meterState547();
    }
    function choose(mode) {
      lp.peak547 = mode; if (peakSoftener547) peakSoftener547.set(mode); saveLp(); paint();
    }
    choices.forEach(function (choice) {
      var button = document.createElement("button"); button.type = "button"; button.className = "chip"; button.dataset.peak547 = choice[0];
      button.addEventListener("click", function () { choose(choice[0]); }); $("peakChoices547").appendChild(button);
    });
    window.addEventListener("storage", function (event) {
      if (event.key !== LK && event.key !== null) return;
      try {
        var saved = JSON.parse(event.newValue || "{}");
        if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
        lp.peak547 = window.VPPeakSoftener547.valid(saved.peak547) ? saved.peak547 : "off";
        if (peakSoftener547) peakSoftener547.set(lp.peak547);
        paint();
      } catch (error) { /* A malformed peer write must not interrupt playback. */ }
    });
    // Measure the actual compressor, only while the open panel can be useful.
    var meterRow = document.createElement("div"); meterRow.id = "peakMeterRow547";
    meterRow.innerHTML = '<label for="peakMeter547" id="peakMeterLabel547"></label><meter id="peakMeter547" min="0" max="24" value="0"></meter><span class="hint" id="peakMeterText547"></span>';
    $("peakStatus547").after(meterRow);
    var meterTimer547 = 0;
    function measure547() {
      var comparing = !!soundCompare547 && soundCompare547.active();
      var running = !comparing && !!peakSoftener547 && !vid.paused && !vid.ended && !document.hidden && current() !== "off";
      var reduction = running ? peakSoftener547.reduction() : 0;
      if (!Number.isFinite(reduction)) reduction = 0;
      $("peakMeter547").value = Math.min(24, Math.max(0, reduction));
      $("peakMeterLabel547").textContent = translate("Live peak reduction");
      $("peakMeter547").setAttribute("aria-label", translate("Live peak reduction"));
      $("peakMeterText547").textContent = translate(comparing ? "Original sound comparison is active." : running ? "Reduction: {n} dB" : current() === "off" ? "Choose a softening mode to measure its effect." : "Play a file to measure gain reduction.").replace("{n}", reduction.toFixed(1));
      $("peakMeter547").setAttribute("aria-valuetext", $("peakMeterText547").textContent);
    }
    function meterState547() {
      clearInterval(meterTimer547); meterTimer547 = 0; measure547();
      if (card.open && !(soundCompare547 && soundCompare547.active()) && peakSoftener547 && !vid.paused && !vid.ended && !document.hidden && current() !== "off") meterTimer547 = setInterval(measure547, 250);
    }
    style.textContent += '#peakMeterRow547{display:grid;gap:6px;margin:12px 0;padding:12px;border:1px solid var(--hairline);border-radius:12px;background:var(--chipbg)}#peakMeter547{width:100%;height:18px;accent-color:var(--teal)}#peakMeterLabel547{font-weight:600}';
    document.addEventListener("vp-sound-compare547", meterState547);
    card.addEventListener("toggle", meterState547);
    ["playing", "pause", "ended", "emptied"].forEach(function (event) { vid.addEventListener(event, meterState547); });
    document.addEventListener("visibilitychange", meterState547);
    window.addEventListener("pagehide", function () { clearInterval(meterTimer547); meterTimer547 = 0; });
    (window.__relang = window.__relang || []).push(measure547);
    measure547();
    window.__vpResetPeak547 = function (check) { var changed = current() !== "off"; if (!check && changed) choose("off"); return changed; };
    (window.__relang = window.__relang || []).push(paint); paint();
  })();

  // Compare the entire sound chain, without destroying any chosen effect settings.
  (function () {
    var translate = function (s) { return window.T ? window.T(s) : s; };
    var card = document.createElement("details"); card.id = "soundCompare547"; card.className = "lp-workbench";
    card.innerHTML = '<summary id="soundCompareTitle547"></summary><p class="hint" id="soundCompareHint547"></p><button type="button" class="btn" id="soundCompareButton547" aria-pressed="false"></button><p class="hint" role="status" id="soundCompareStatus547"></p><p class="hint" id="soundCompareVolume547"></p>';
    $("peakSoftener547").after(card);
    var style = document.createElement("style"); style.textContent = '#soundCompare547{margin:14px 0;min-width:0;overflow-wrap:anywhere}#soundCompare547 summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:650}#soundCompareButton547{width:100%;white-space:normal;line-height:1.4}#soundCompareButton547[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}';document.head.appendChild(style);
    function active() { return !!soundCompare547 && soundCompare547.active(); }
    function paint() {
      $("soundCompareTitle547").textContent = translate("Compare sound effects");
      $("soundCompareHint547").textContent = translate("Hear this device file before routing, boost, EQ and sound effects, then return to your exact setup. Your settings stay saved and unchanged. Playback speed, volume, fades and pause still work.");
      $("soundCompareButton547").textContent = translate(active() ? "Return to sound effects" : "Hear without sound effects");
      $("soundCompareButton547").setAttribute("aria-pressed", String(active()));
      $("soundCompareStatus547").textContent = translate(active() ? "Original sound comparison is active." : "Your chosen sound effects are active.");
      $("soundCompareVolume547").textContent = translate("This comparison is not loudness matched. Lower device volume first. Changing a control, pausing or switching files ends the comparison. YouTube is unchanged.");
    }
    function end() { if (active()) { soundCompare547.set(false); paint(); document.dispatchEvent(new Event("vp-sound-compare547")); } }
    $("soundCompareButton547").addEventListener("click", function () { if (!soundCompare547) { try { ensureAudio(); } catch (error) {} } if (!soundCompare547) { $("soundCompareStatus547").textContent = translate("Sound comparison is not available in this browser."); return; } soundCompare547.set(!active());paint();document.dispatchEvent(new Event("vp-sound-compare547")); });
    // A capture listener returns to the edited mix BEFORE the selected setting runs.
    $("lpCtl").addEventListener("click", function (event) { if (!card.contains(event.target)) end(); }, true);
    $("lpCtl").addEventListener("input", end, true);
    ["pause", "loadstart", "emptied", "ended"].forEach(function (event) { vid.addEventListener(event, end); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) end(); });
    window.addEventListener("pagehide", end);
    window.addEventListener("storage", function (event) { if (event.key === LK || event.key === null) end(); });
    (window.__relang = window.__relang || []).push(paint);paint();
  })();

  // Round 554: deliberately session-only, separate from persisted sound preferences.
  (function(){
    var card=document.createElement('details');card.id='crossfeed554';card.className='lp-workbench';card.innerHTML='<summary data-cf="Headphone crossfeed"></summary><p class="hint" data-cf="For hard-panned device recordings, blend a quiet, filtered copy of each channel into the opposite ear. This is different from Mono or Wide. Try at a comfortable volume; preference varies. No hearing or comfort guarantee."></p><div class="row" id="cfChoices554"></div><p class="hint" id="cfStatus554" role="status" aria-live="polite"></p><p class="hint" data-cf="Opposite-channel copy: 700 Hz low-pass, 0.3 ms delay. Direct signal is reduced, not boosted."></p><p class="hint" data-cf="Session only. Resets to Off when the source changes or closes. Before Peak softener; the original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#crossfeed554{margin:14px 0;overflow-wrap:anywhere}#crossfeed554 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#crossfeed554 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#crossfeed554 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Crossfeed off'],['light','Light crossfeed'],['medium','Medium crossfeed']],error=false;
    function paint(){card.querySelectorAll('[data-cf]').forEach(function(e){e.textContent=T(e.dataset.cf);});modes.forEach(function(m,i){var b=$('cfChoices554').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(crossfeedMode554===m[0]));});$('cfStatus554').textContent=T(error?'Crossfeed unavailable in this browser. Your selection was not applied.':crossfeedMode554==='light'?'Light: 12% filtered opposite channel, 88% direct.':crossfeedMode554==='medium'?'Medium: 24% filtered opposite channel, 76% direct.':'Crossfeed off: original channel separation.');}
    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!crossfeed554&&mode!=='off')throw Error('unavailable');crossfeedMode554=mode;if(crossfeed554)crossfeed554.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.crossfeed=m[0];b.addEventListener('click',function(){choose(m[0]);});$('cfChoices554').appendChild(b);});
    function reset(){crossfeedMode554='off';error=false;if(crossfeed554)crossfeed554.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetCross554=function(check){var changed=crossfeedMode554!=='off';if(!check)reset();return changed;};window.__vpCrossfeed554=function(){return {mode:crossfeedMode554,active:!!crossfeed554};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Headphone crossfeed','#crossfeed554');},17820);});
  })();

  // Round 557: deliberately session-only, separate from persisted sound preferences.
  (function(){
    var card=document.createElement('details');card.id='lowCut557';card.className='lp-workbench';card.innerHTML='<summary data-lc="Low-cut filter"></summary><p class="hint" data-lc="Reduce very low frequencies in device recordings. This is a high-pass filter, not noise removal. It can thin voices and remove wanted bass. Try at a comfortable volume; no hearing-safety guarantee."></p><div class="row" id="lcChoices557"></div><p class="hint" id="lcStatus557" role="status" aria-live="polite"></p><p class="hint" data-lc="Second-order Butterworth high-pass: about -3 dB at the cutoff, 12 dB per octave below it. Both channels keep their separation."></p><p class="hint" data-lc="Session only. Source changes, closing and Sound reset turn it off. Before Peak softener; original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#lowCut557{margin:14px 0;overflow-wrap:anywhere}#lowCut557 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#lowCut557 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#lowCut557 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Low-cut off'],['20','20 Hz low-cut'],['80','80 Hz low-cut'],['120','120 Hz low-cut']],error=false;
    function paint(){card.querySelectorAll('[data-lc]').forEach(function(e){e.textContent=T(e.dataset.lc);});modes.forEach(function(m,i){var b=$('lcChoices557').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(lowCutMode557===m[0]));});$('lcStatus557').textContent=T(error?'Low-cut is unavailable in this browser. Your selection was not applied.':lowCutMode557==='off'?'Low-cut off: the dry signal is unchanged.':'Active cutoff: {n} Hz.').replace('{n}',lowCutMode557);}
    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!lowCut557&&mode!=='off')throw Error('unavailable');lowCutMode557=mode;if(lowCut557)lowCut557.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.lowCut=m[0];b.addEventListener('click',function(){choose(m[0]);});$('lcChoices557').appendChild(b);});
    function reset(){lowCutMode557='off';error=false;if(lowCut557)lowCut557.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetLowCut557=function(check){var changed=lowCutMode557!=='off';if(!check)reset();return changed;};window.__vpLowCut557=function(){return {mode:lowCutMode557,active:!!lowCut557};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Low-cut filter','#lowCut557');},18120);});
  })();

  // Round 562: deliberately session-only, separate from persisted sound preferences.
  (function(){
    var card=document.createElement('details');card.id='bandAudition570';card.className='lp-workbench';card.innerHTML='<summary data-ba="Band-limited audition"></summary><p class="hint" data-ba="Listen to device audio through a 300-3400 Hz band to audition it with less bass and treble. This does not isolate voices, remove noise or simulate a telephone codec. Wanted sounds outside the band are reduced too. Use a comfortable volume."></p><div class="row" id="baChoices570"></div><p class="hint" id="baStatus570" role="status" aria-live="polite"></p><p class="hint" data-ba="Cascaded second-order high-pass at 300 Hz and low-pass at 3400 Hz. Cutoffs are gradual, not brick walls. Channels stay separate. Other enabled sound effects still apply."></p><p class="hint" data-ba="Session only. Source changes, closing and Sound reset turn it off. After High-cut and before Peak softener; original-sound comparison bypasses it. No file edits, microphone, upload, YouTube effect or hearing-safety guarantee."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#bandAudition570{margin:14px 0;overflow-wrap:anywhere}#bandAudition570 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#bandAudition570 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#bandAudition570 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Full-band audition'],['band','Audition 300-3400 Hz']],error=false;
    function paint(){card.querySelectorAll('[data-ba]').forEach(function(e){e.textContent=T(e.dataset.ba);});modes.forEach(function(m,i){var b=$('baChoices570').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(bandMode570===m[0]));});$('baStatus570').textContent=T(error?'Band audition unavailable. Your selection was not applied.':bandMode570==='off'?'Band audition off: dry signal unchanged.':'Band audition active: 300-3400 Hz.');}

    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!bandAudition570&&mode!=='off')throw Error('unavailable');bandMode570=mode;if(bandAudition570)bandAudition570.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.bandAudition=m[0];b.addEventListener('click',function(){choose(m[0]);});$('baChoices570').appendChild(b);});
    function reset(){bandMode570='off';error=false;if(bandAudition570)bandAudition570.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetBandAudition570=function(check){var changed=bandMode570!=='off';if(!check)reset();return changed;};window.__vpBandAudition570=function(){return {mode:bandMode570,active:!!bandAudition570};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Band-limited audition','#bandAudition570');},19420);});
  })();
  (function(){
    var card=document.createElement('details');card.id='highCut562';card.className='lp-workbench';card.innerHTML='<summary data-hc="High-cut filter"></summary><p class="hint" data-hc="Reduce high frequencies in device recordings with a low-pass filter. It can soften steady hiss but removes wanted detail too. This is not intelligent noise removal or a hearing-safety limit. Try at a comfortable volume."></p><div class="row" id="hcChoices562"></div><p class="hint" id="hcStatus562" role="status" aria-live="polite"></p><p class="hint" data-hc="Second-order Butterworth low-pass: about -3 dB at the cutoff. Attenuation grows above it. Channels stay separate; this is different from the treble shelf."></p><p class="hint" data-hc="Session only. Source changes, closing and Sound reset turn it off. After the notch and before Peak softener; original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#highCut562{margin:14px 0;overflow-wrap:anywhere}#highCut562 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#highCut562 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#highCut562 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','High-cut off'],['4000','4 kHz high-cut'],['8000','8 kHz high-cut'],['12000','12 kHz high-cut']],error=false;
    function paint(){card.querySelectorAll('[data-hc]').forEach(function(e){e.textContent=T(e.dataset.hc);});modes.forEach(function(m,i){var b=$('hcChoices562').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(highCutMode562===m[0]));});$('hcStatus562').textContent=T(error?'High-cut unavailable. Your selection was not applied.':highCutMode562==='off'?'High-cut off: the dry signal is unchanged.':'Active high cutoff: {n} Hz.').replace('{n}',highCutMode562);}
    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!highCut562&&mode!=='off')throw Error('unavailable');highCutMode562=mode;if(highCut562)highCut562.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.highCut=m[0];b.addEventListener('click',function(){choose(m[0]);});$('hcChoices562').appendChild(b);});
    function reset(){highCutMode562='off';error=false;if(highCut562)highCut562.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetHighCut562=function(check){var changed=highCutMode562!=='off';if(!check)reset();return changed;};window.__vpHighCut562=function(){return {mode:highCutMode562,active:!!highCut562};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('High-cut filter','#highCut562');},18620);});
  })();

  // Round 561: deliberately session-only, separate from persisted sound preferences.
  (function(){
    var card=document.createElement('details');card.id='notch561';card.className='lp-workbench';card.innerHTML='<summary data-nt="Mains-frequency notch"></summary><p class="hint" data-nt="Try a narrow 50 or 60 Hz notch on device recordings with steady mains hum. It removes wanted sound at that frequency too. This is not general noise removal and does not target hum harmonics. Try at a comfortable volume."></p><div class="row" id="ntChoices561"></div><p class="hint" id="ntStatus561" role="status" aria-live="polite"></p><p class="hint" data-nt="After low-cut and before Peak softener. Session only; source changes, closing and Sound reset turn it off. Original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#notch561{margin:14px 0;overflow-wrap:anywhere}#notch561 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#notch561 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#notch561 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Notch off'],['50','50 Hz notch'],['60','60 Hz notch']],error=false;
    function paint(){card.querySelectorAll('[data-nt]').forEach(function(e){e.textContent=T(e.dataset.nt);});modes.forEach(function(m,i){var b=$('ntChoices561').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(notchMode561===m[0]));});$('ntStatus561').textContent=T(error?'Notch unavailable. Your selection was not applied.':notchMode561==='off'?'Notch off: the dry signal is unchanged.':'Active notch: {n} Hz. Q = 30; channels stay separate.').replace('{n}',notchMode561);}
    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!notch561&&mode!=='off')throw Error('unavailable');notchMode561=mode;if(notch561)notch561.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.notch=m[0];b.addEventListener('click',function(){choose(m[0]);});$('ntChoices561').appendChild(b);});
    function reset(){notchMode561='off';error=false;if(notch561)notch561.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetNotch561=function(check){var changed=notchMode561!=='off';if(!check)reset();return changed;};window.__vpNotch561=function(){return {mode:notchMode561,active:!!notch561};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Mains-frequency notch','#notch561');},18520);});
  })();

  // Round 559: deliberately session-only, separate from persisted sound preferences.
  (function(){
    var card=document.createElement('details');card.id='channelOffset567';card.className='lp-workbench';card.innerHTML='<summary data-co="Channel time offset"></summary><p class="hint" data-co="Delay just one routed channel by 1 or 5 ms to audition a timing difference in device recordings. This is not whole-audio lip sync, channel swap or sign inversion. It can change stereo position and mono cancellation, and may sound worse. No automatic alignment or phase-repair guarantee. Use a comfortable volume."></p><div class="row" id="coChoices567"></div><p class="hint" id="coStatus567" role="status" aria-live="polite"></p><p class="hint" data-co="Session only. Source changes, closing and Sound reset turn it off. After routing and polarity, before EQ and Mono. Original-sound comparison bypasses it. Changes are smoothed and can briefly bend pitch. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#channelOffset567{margin:14px 0;overflow-wrap:anywhere}#channelOffset567 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#channelOffset567 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#channelOffset567 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Channel offset off'],['l1','Delay left 1 ms'],['r1','Delay right 1 ms'],['l5','Delay left 5 ms'],['r5','Delay right 5 ms']],error=false;
    function paint(){card.querySelectorAll('[data-co]').forEach(function(e){e.textContent=T(e.dataset.co);});modes.forEach(function(m,i){var b=$('coChoices567').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(offsetMode567===m[0]));});$('coStatus567').textContent=error?T('Channel offset unavailable. Your selection was not applied.'):offsetMode567==='off'?T('Off: both channels keep their timing.'):T(modes.find(function(m){return m[0]===offsetMode567;})[1]);}

    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!channelOffset567&&mode!=='off')throw Error('unavailable');offsetMode567=mode;if(channelOffset567)channelOffset567.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.channelOffset=m[0];b.addEventListener('click',function(){choose(m[0]);});$('coChoices567').appendChild(b);});
    function reset(){offsetMode567='off';error=false;if(channelOffset567)channelOffset567.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetChannelOffset567=function(check){var changed=offsetMode567!=='off';if(!check)reset();return changed;};window.__vpChannelOffset567=function(){return {mode:offsetMode567,active:!!channelOffset567};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Channel time offset','#channelOffset567');},19120);});
  })();
  (function(){
    var card=document.createElement('details');card.id='polarity559';card.className='lp-workbench';card.innerHTML='<summary data-plr="Right-channel polarity"></summary><p class="hint" data-plr="Audition sign inversion of the right routed channel before EQ and Mono. This is not a time delay, channel swap or universal phase repair. Use a comfortable volume; mono summing and Voice cut can change substantially."></p><div class="row" id="plrChoices559"></div><p class="hint" id="plrStatus559" role="status" aria-live="polite"></p><p class="hint" data-plr="Session only. Source changes, closing and Sound reset turn it off. Original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect."></p>';$('lpCtl').prepend(card);
    var css=document.createElement('style');css.textContent='#polarity559{margin:14px 0;overflow-wrap:anywhere}#polarity559 .row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#polarity559 button[aria-pressed=true]{border:2px solid var(--teal);font-weight:700;text-decoration:underline;text-underline-offset:4px}#polarity559 :focus-visible{outline:3px solid var(--teal);outline-offset:3px}';document.head.appendChild(css);
    var modes=[['off','Polarity unchanged'],['invert','Invert right channel']],error=false;
    function paint(){card.querySelectorAll('[data-plr]').forEach(function(e){e.textContent=T(e.dataset.plr);});modes.forEach(function(m,i){var b=$('plrChoices559').children[i];b.textContent=T(m[1]);b.setAttribute('aria-pressed',String(polarityMode559===m[0]));});$('plrStatus559').textContent=T(error?'Polarity control unavailable. Your selection was not applied.':polarityMode559==='off'?'Off: both routed channels keep their signs.':'On: right output is multiplied by -1; left output is unchanged.').replace('{n}',polarityMode559);}
    function choose(mode){error=false;try{if(mode!=='off')ensureAudio();if(!polarity559&&mode!=='off')throw Error('unavailable');polarityMode559=mode;if(polarity559)polarity559.set(mode);}catch(e){error=true;}paint();}
    modes.forEach(function(m){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.polarity=m[0];b.addEventListener('click',function(){choose(m[0]);});$('plrChoices559').appendChild(b);});
    function reset(){polarityMode559='off';error=false;if(polarity559)polarity559.set('off');paint();}
    ['loadstart','emptied'].forEach(function(e){vid.addEventListener(e,reset);});['vp-local-closed','vp-youtube-selected'].forEach(function(e){document.addEventListener(e,reset);});window.addEventListener('pagehide',reset);
    window.__vpResetPolarity559=function(check){var changed=polarityMode559!=='off';if(!check)reset();return changed;};window.__vpPolarity559=function(){return {mode:polarityMode559,active:!!polarity559};};(window.__relang=window.__relang||[]).push(paint);paint();
    window.addEventListener('load',function(){setTimeout(function(){if(window.__vpWnew283)window.__vpWnew283('Right-channel polarity','#polarity559');},18320);});
  })();

  // Subtitle upload: .srt/.vtt files are converted to WebVTT on this device, never uploaded.
  // Round 8205: with an own subtitle file loaded and no video captions, the size row above looked
  // live - a chip lit up - but sized nothing the person could see, because it styles the video's
  // own captions and that file has its own size chip. The row says so now, and only in that state.
  var sizeHint8205 = $("lpSubSizeHint8205");
  window.__vpSubSizeHint8205 = function () {
    if (!sizeHint8205) return;
    var own = !!(window.__vpOwnLoaded8205 && window.__vpOwnLoaded8205());
    var v8205 = document.getElementById("lpVideo");
    var hasTrack = !!(v8205 && v8205.querySelector("track"));
    // The appearance rows are built in script and inserted ahead of this line, so it lands after
    // the last of them; say so explicitly rather than relying on the order they are created in.
    var bgs8205 = document.getElementById("lpSubBgs");
    if (bgs8205 && bgs8205.nextElementSibling !== sizeHint8205 && bgs8205.parentNode) bgs8205.parentNode.insertBefore(sizeHint8205, bgs8205.nextSibling);
    sizeHint8205.hidden = !(own && !hasTrack);
    sizeHint8205.textContent = sizeHint8205.hidden ? "" : T("These size, font, background and position settings style the video's own captions. Your own subtitle file keeps its own look in the row above.");
  };
  (window.__relang = window.__relang || []).push(function () { if (window.__vpSubSizeHint8205) window.__vpSubSizeHint8205(); });
  var subBtn = $("lpSubBtn"), subFile = $("lpSubFile"), subOff = $("lpSubOff"), subRm5958 = $("lpSubRm5958"), subMsg = $("lpSubMsg"), subSizes = $("lpSubSizes");
  var subUrl = null, subTrack = null, ccSize = "m";
  // Round 9182 (w2): these chips kept their own copy of the size in vp-lp.v1, which the row's copy
  // overwrote on every load. The size is one fact now, kept by the row's own-size control and read here
  // through __vpSubSizeGet, so a copy saved before this round is handed to it once - and only when that
  // control was never moved off its default, because neither copy carries which one was chosen last.
  if ((lp.ccSize === "s" || lp.ccSize === "l") && window.__vpSubSizeGet && window.__vpSubSizeGet() === "m" && window.__vpSubSizeOwn) window.__vpSubSizeOwn(lp.ccSize);
  if (window.__vpSubSizeGet) ccSize = window.__vpSubSizeGet() || "m";
  // Round 5957 fix (w2): "Subtitles off" threw the picked file away instead of hiding the captions,
  // so turning them back on meant finding the same file again. It is a real toggle now: the track
  // stays loaded, its mode goes hidden and back, and the same chip reads "Subtitles on".
  var subHidden = false;
  // .ass / .ssa subtitles: take the Dialogue lines of [Events], drop the styling, keep the timing and text.
  function assToVtt(text) {
    var cols = null, cues = [], inEvents = false;
    text.split("\n").forEach(function (l) {
      var sec = /^\s*\[([^\]]+)\]\s*$/.exec(l);
      if (sec) { inEvents = sec[1].toLowerCase() === "events"; return; }
      if (!inEvents) return;
      var fm = /^\s*Format:\s*(.*)$/i.exec(l);
      if (fm) { cols = fm[1].split(",").map(function (c) { return c.trim().toLowerCase(); }); return; }
      var dm = /^\s*Dialogue:\s*(.*)$/i.exec(l);
      if (!dm || !cols) return;
      var parts = dm[1].split(","), si = cols.indexOf("start"), ei = cols.indexOf("end"), ti = cols.indexOf("text");
      if (si < 0 || ei < 0 || ti < 0 || parts.length <= ti) return;
      var body = parts.slice(ti).join(",").replace(/\{[^}]{0,200}\}/g, "").replace(/\\[Nn]/g, "\n").replace(/\\h/g, " ").trim();
      var ts = function (t) {
        var m = /^\s*(\d+):(\d{1,2}):(\d{1,2})(?:[.](\d{1,3}))?\s*$/.exec(t);
        if (!m) return null;
        var p2 = function (n) { return ("0" + n).slice(-2); };
        var ms = Number(((m[4] || "") + "000").slice(0, 3)), tot = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
        return p2(Math.floor(tot / 3600)) + ":" + p2(Math.floor(tot % 3600 / 60)) + ":" + p2(tot % 60) + "." + ("00" + ms).slice(-3);
      };
      var a = ts(parts[si]), b = ts(parts[ei]);
      if (a && b && body) cues.push({ a: a, b: b, x: body });
    });
    cues.sort(function (p, q) { return p.a < q.a ? -1 : p.a > q.a ? 1 : 0; });
    return "WEBVTT\n\n" + cues.map(function (c, i) { return (i + 1) + "\n" + c.a + " --> " + c.b + "\n" + c.x; }).join("\n\n") + "\n";
  }
  // Round 8204: the own-subtitle row reads srt, vtt and lrc; this converter is what the <track> row
  // uses for .ass / .ssa, and it is shared here so the two rows accept the same files.
  if (typeof window !== "undefined") window.__vpAssVtt = assToVtt;
  // .lrc lyric files: each timed line becomes a caption that lasts until the next line (at most 8 s, last line 5 s).
  function lrcToVtt(text) {
    var rows = [], offMs = 0, om = /^\s*\[offset:\s*([+-]?\d+)\s*\]/im.exec(text);
    if (om) offMs = parseInt(om[1], 10) || 0;
    text.replace(/<\d+:\d+(?:[.:]\d+)?>/g, "").split("\n").forEach(function (row) {
      var m = /^\s*((?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+)(.*)$/.exec(row);
      if (!m || !m[2].trim()) return;
      m[1].replace(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g, function (_, mm, ss) { var t0 = (+mm) * 60 + parseFloat(ss.replace(":", ".")) - offMs / 1000; /* Round 14751 (w9-notes): a line the offset pushed before the start was dropped in silence - measured with [offset:2000] and a line at 0:00, a three-line file loaded as "(2 lines)" and the first line was gone, while the row beside this one names its own cut (round 12950). A line that belongs at or before the start is kept at the start, so nothing in the file is lost and the count the sentence gives is the count of the file. */ rows.push({ t: Math.max(0, t0), x: m[2].trim() }); return ""; });
    });
    rows.sort(function (a, b) { return a.t - b.t; });
    var ts = function (sec) { var ms = Math.round(sec * 1000), h = Math.floor(ms / 3600000), mi = Math.floor(ms / 60000) % 60, s2 = Math.floor(ms / 1000) % 60, r = ms % 1000, p = function (n, w) { return String(n).padStart(w, "0"); }; return p(h, 2) + ":" + p(mi, 2) + ":" + p(s2, 2) + "." + p(r, 3); };
    return "WEBVTT\n\n" + rows.map(function (r, i) {
      var end = i + 1 < rows.length ? Math.min(rows[i + 1].t, r.t + 8) : r.t + 5;
      if (end <= r.t) end = r.t + 0.5;
      return ts(r.t) + " --> " + ts(end) + "\n" + r.x;
    }).join("\n\n") + "\n";
  }
  // Round 12950 (w11): a timing line the converter cannot normalise is handed to the browser as caption TEXT (round
  // 5901 keeps a bare arrow from being rewritten), so the cue it belonged to never exists and its words are gone. The
  // load line reported only the cues that survived - "Subtitles loaded: film.srt (5 lines)" for a ten-line file - as if
  // the file had five. The own-subtitle row beside it has named these since round 9683 ("N lines had a timing that
  // could not be read."); the same file told a person two different things depending on which row loaded it. This counts
  // the arrow lines whose two sides are not both readable times, using the same shape the converter tests.
  // Round 13078 (w2): the sibling assignment twenty lines up already asks whether window exists before touching it; this
  // one did not, so any harness that runs the converter outside a browser threw "window is not defined" at the first line of
  // the function - which is how five subtitle guards went red without the app changing at all.
  if (typeof window !== "undefined") window.__vpBadTimingLines12950 = function (text) {
    var TS = /^\s*(?:\d+:)?\d{1,2}:\d{1,2}(?:[,.]\d{1,3})?\s*$/;
    var n = 0;
    String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n").forEach(function (l) {
      if (l.indexOf("-->") < 0) return;
      var m = /^(\s*)(\S+)(\s*-->\s*)(\S+)/.exec(l);
      if (!m) return;
      if (TS.test(m[2]) && TS.test(m[4])) return;
      // "A --> B" and "5 --> 10" are caption words with an arrow in them, not a broken timing.
      if (!/\d\s*:/.test(m[2] + m[4])) return;
      n++;
    });
    return n;
  };
  function srtToVtt(text) {
    text = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    if (text.indexOf("-->") < 0 && /^\s*\[\d+:\d+(?:[.:]\d+)?\]/m.test(text)) return lrcToVtt(text);
    if (/^\s*\[(Script Info|V4\+? Styles|Events)\]/im.test(text)) return assToVtt(text);
    var pad2 = function (n) { n = String(n); return n.length < 2 ? "0" + n : n; };
    // Round 203 fix: normalise every timing line to HH:MM:SS.mmm. SRT files with 2-digit ms (00:00:05,50),
    // no hours (00:15,000) or 1-digit hours (0:00:10,000) were silently dropped by the browser.
    text = text.split("\n").map(function (l) {
      if (l.indexOf("-->") < 0) return l;
      // Only the two timestamps are rewritten. Anything after them (SubRip X1:.. Y1:.. coordinates, WebVTT cue settings) stays as it was.
      var tm = /^(\s*)(\S+)(\s*-->\s*)(\S+)([\s\S]*)$/.exec(l);
      if (!tm) return l;
      // Round 5901 fix (w2): a caption line whose text merely contains an arrow ("A --> B",
      // "5 --> 10" in a tutorial) was rewritten as if it were a timing line, so the browser
      // read it as a cue header and the whole line disappeared from the captions. A line is
      // a timing line only when both sides are real timestamps.
      var TS5901 = /^\s*(?:\d+:)?\d{1,2}:\d{1,2}(?:[,.]\d{1,3})?\s*$/;
      if (!TS5901.test(tm[2]) || !TS5901.test(tm[4])) return l;
      var fixTs = function (t) {
        return t.replace(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[,.](\d{1,3}))?$/, function (m, h, mi, sec, ms) {
          var tot = (+(h || 0)) * 3600 + (+mi) * 60 + (+sec);
          return pad2(Math.floor(tot / 3600)) + ":" + pad2(Math.floor(tot % 3600 / 60)) + ":" + pad2(tot % 60) + "." + ((ms || "") + "000").slice(0, 3);
        });
      };
      return tm[1] + fixTs(tm[2]) + tm[3] + fixTs(tm[4]) + tm[5];
    }).join("\n");
    if (/^\s*WEBVTT/.test(text)) return text;
    // SRT files exported from ASS/SSA editors carry override blocks like {\an8} or {\i1}; they showed up as literal text on screen.
    // Round 5901 fix (w2): a WebVTT payload may not contain "-->", so a caption whose text is
    // "A --> B" or "5 --> 10" was read as a cue header and lost entirely. A text line that is
    // not a timing line keeps its words and shows an arrow glyph instead of the three dashes.
    var TS5901b = /^\s*(?:\d+:)?\d{1,2}:\d{1,2}(?:[,.]\d{1,3})?\s*-->\s*(?:\d+:)?\d{1,2}:\d{1,2}(?:[,.]\d{1,3})?\s*(?:[\s\S]*)$/;
    text = text.split("\n").map(function (l) {
      var clean = l.replace(/\{\\[^}\n]{0,200}\}/g, "");
      if (l.indexOf("-->") < 0) return clean;
      if (TS5901b.test(l)) return l;
      return clean.replace(/-->/g, "\u2192");
    }).join("\n");
    return "WEBVTT\n\n" + text;
  }
  function subDecode(buf) {
    // Round 203 fix: read UTF-16 (BOM) and old Windows-1252 subtitle files, not only UTF-8.
    var u = new Uint8Array(buf);
    try {
      if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder("utf-16le").decode(u.subarray(2));
      if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder("utf-16be").decode(u.subarray(2));
      return new TextDecoder("utf-8", { fatal: true }).decode(u);
    } catch (e) {}
    try { return new TextDecoder("windows-1252").decode(u); } catch (e2) { return ""; }
  }
  var subReadVersion443 = 0, subReader443 = null;
  function cancelSubRead443() {
    subReadVersion443++;
    var old = subReader443; subReader443 = null;
    if (old && old.readyState === 1) try { old.abort(); } catch (e) {}
  }
  function clearSub() {
    cancelSubRead443();
    if (subTrack) { try { subTrack.remove(); } catch (e) {} subTrack = null; }
    if (subUrl) { URL.revokeObjectURL(subUrl); subUrl = null; }
    subHidden = false;
    if (subOff) { subOff.hidden = true; subOff.textContent = T("Subtitles off"); subOff.setAttribute("aria-pressed", "true"); }
    if (subRm5958) subRm5958.hidden = true;
    if (window.__vpSubSyncClear5959) window.__vpSubSyncClear5959();
  }
  // Round 9231 (w2): the two subtitle rows each hold their own file, and picking one left the other drawing - two
  // different lines stacked on screen while both rows said "loaded". The file picked last wins, and the row that
  // loses its file says so instead of going on claiming it.
  var subText9232 = null, subName9232 = "";
  window.__vpDropTrack9231 = function (why, quiet) {
    if (!subTrack) return false;
    var text = subText9232, name = subName9232, hiddenWas = subHidden;
    clearSub();
    setSubNote443(why);
    // Round 9232 (w2): the discarded file came from a file dialog, so "pick it again" costs a person a browse - the
    // note offers the old layer back, the same way the list's destructive actions do. A quiet drop is part of a
    // restore and offers nothing.
    if (!quiet && window.toastUndo) window.toastUndo(T(why), function () { window.__vpRestoreTrack9232(text, name, hiddenWas); }, T("Track subtitles restored"));
    return true;
  };
  // Round 9232 (w2): put the same file back, and take it back from the own row while doing so.
  window.__vpRestoreTrack9232 = function (text, name, hiddenWas) {
    if (!text || !vid) return false;
    clearSub();
    subUrl = URL.createObjectURL(new Blob([text], { type: "text/vtt" }));
    subTrack = document.createElement("track");
    subTrack.kind = "subtitles"; subTrack.label = name || "subtitles"; subTrack.srclang = "en"; subTrack.src = subUrl; subTrack.default = true;
    vid.appendChild(subTrack);
    try { for (var i = 0; i < vid.textTracks.length; i++) vid.textTracks[i].mode = (vid.textTracks[i] === subTrack.track) ? "showing" : "disabled"; } catch (e) {}
    if (subTrack.track && subTrack.track.mode !== "showing") subTrack.track.mode = "showing";
    subHidden = !!hiddenWas; subTogglePaint();
    subText9232 = text; subName9232 = name || "";
    setSubNote443("loaded", name || "");
    if (window.__vpDropOwn9231) window.__vpDropOwn9231("Your own subtitles were replaced by this file.", true);
    return true;
  };
  var SUB_SIZES = [["s", "Small"], ["m", "Medium"], ["l", "Large"]];
  function ccSizeApply() {
    if (window.__vpSubSizeGet) ccSize = window.__vpSubSizeGet() || "m";
    // Round 9182 (w2): vp-lp.v1 keeps its copy as a mirror so a backup still carries the size, but
    // nothing reads it as a source any more - the two cannot disagree, so the track's cue classes and
    // the app's own line always show the same size.
    if (lp.ccSize !== ccSize) { lp.ccSize = ccSize; saveLp(); }
    ["lp-cc-s", "lp-cc-m", "lp-cc-l"].forEach(function (c) { document.documentElement.classList.remove(c); });
    document.documentElement.classList.add("lp-cc-" + ccSize);
    // Round 9181 (w2): the classes above style the track's cues; the overlay is drawn by the app, so it
    // takes the same choice through the one owner that writes its font size.
    // Round 9430 (w2): the owner paints both controls now (see __vpSubSizeOwn), so this call must not bounce
    // back into it - the flag is set while the owner is painting, and the two would otherwise call each other.
    if (window.__vpSubSizeOwn && !window.__vpSubSizeBusy) window.__vpSubSizeOwn(ccSize);
    // Round 5543 fix: the size chips were created with aria-pressed="false" and only the
    // active class was ever updated, so a screen reader heard "Small, not pressed" for
    // every size, including the one in use. The background and font rows next to them set
    // aria-pressed correctly; these do now too.
    if (subSizes) [].forEach.call(subSizes.children, function (c, i) { var on = c.dataset.value === ccSize; c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on)); });
  }
  function subChipText() { if (subSizes) [].forEach.call(subSizes.children, function (c, i) { c.textContent = T(SUB_SIZES[i][1]); }); }
  // Round 9430 (w2): the own-subtitle size chip is the second control for this one setting, and the owner repaints
  // it through this - a panel chip that changes the size must move that chip's face too.
  window.__vpCcSizePaint = ccSizeApply;
  if (subSizes) SUB_SIZES.forEach(function (o) {
    var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.textContent = T(o[1]); b.dataset.value = o[0]; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { if (window.__vpSubSizeOwn) window.__vpSubSizeOwn(o[0]); ccSizeApply(); });
    subSizes.appendChild(b);
  });
  ccSizeApply();
  // Round 203: subtitle background - shaded box (default), outline only or solid black.
  (function () {
    if (!subSizes) return;
    var BG = [["", "Shaded"], ["none", "Outline only"], ["solid", "Solid black"]];
    var cur = (lp.ccBg === "none" || lp.ccBg === "solid") ? lp.ccBg : "";
    var lab = document.createElement("div"); lab.className = "label"; lab.id = "lpSubBgLab";
    var row = document.createElement("div"); row.id = "lpSubBgs";
    // Round 9152 (w2): three places wrote the loaded line - this paint, the row's own message and the
  // toast - and none of them had a singular, so a one-line file read "(1 lines)". One builder now, so
  // the next place that wants the sentence asks for it instead of copying it.
  function paint() {
      var root = document.documentElement; root.classList.remove("lp-bg-none", "lp-bg-solid"); if (cur) root.classList.add("lp-bg-" + cur);
      // Round 9173 (w2), corrected by 9190: these classes style video::cue, which is what draws this
      // row's line from the <track> the picker attaches. The overlay write below serves the YouTube row's
      // picker (#subFile314), not this row. 9173's comment said the opposite, and its pin measured the
      // hidden overlay instead of the class it drives.
      var ov = document.getElementById("subOv314");
      if (ov) {
        // Round 9431 (w2): this paint runs when the own-subtitle look row changes the backing now, so the inline
        // value it writes must not beat the high-contrast rule that keeps a black box there - the theme's answer
        // is the one a person asked for when they turned contrast up.
        var hcBg = document.documentElement.classList.contains("high-contrast");
        ov.style.background = hcBg ? "" : cur === "none" ? "transparent" : cur === "solid" ? "#000" : "";
        ov.style.textShadow = cur === "none"
          ? "0 0 3px #000, 0 0 3px #000, 1px 1px 2px #000, -1px -1px 2px #000"
          : cur === "solid" ? "none" : "";
      }
      lab.textContent = T("Subtitle background");
      [].forEach.call(row.children, function (c, i) { c.textContent = T(BG[i][1]); var on = c.dataset.value === cur; c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on)); });
      if (window.__vpSubLookBgPaint503) window.__vpSubLookBgPaint503();
    }
    // Round 9431 (w2): the subtitle backing has one owner. Two rows set it - this one and the own-subtitle look
    // row - and each kept its own store and its own words, so a person could pick Outline only here and see
    // "Frosted" still pressed there. This setter is the only writer of lp.ccBg and paint() is the only painter of
    // both rows; anything else that wants to set the backing calls __vpSubBgSet rather than keeping a copy.
    window.__vpSubBgGet = function () { return cur; };
    window.__vpSubBgSet = function (v) {
      cur = (v === "none" || v === "solid") ? v : "";
      if (cur) lp.ccBg = cur; else delete lp.ccBg;
      saveLp();
      // The look row keeps the colour in vp-sublook.v1 and that key records the backing as its old word, so a
      // change here refreshes it through the look row's own writer instead of keeping a second copy of the word.
      if (window.__vpSubLookOldKey503) window.__vpSubLookOldKey503();
      paint();
    };
    // Round 9431 (w2): the backing lives in vp-lp.v1 now, so a choice made in another open tab has to reach this
    // one. The look row's own listener only hears vp-sublook.v1, which is the colour's key - this one owns the
    // store, so it is the one that follows a change made elsewhere.
    window.addEventListener("storage", function (e) {
      if (e.key !== LK && e.key !== null) return;
      var v2 = "";
      try { var s2 = JSON.parse(localStorage.getItem(LK) || "{}") || {}; v2 = (s2.ccBg === "none" || s2.ccBg === "solid") ? s2.ccBg : ""; } catch (err) {}
      if (v2 === cur) return;
      cur = v2; paint();
    });
    // One-time carry-over: before this round the look row kept the backing in vp-sublook.v1, so a person who
    // chose Solid black or Outline only there would silently fall back to the default when the look row starts
    // reading this store. Read the old key once, when this store holds no choice, map its three words, write the
    // result here, and leave the old key alone - it still holds the colour, and a backup carries it.
    (function () {
      if (cur) return;
      var old = null; try { old = localStorage.getItem("vp-sublook.v1"); } catch (e) { old = null; }
      if (!old || !/^(w|y|c|g)-(glass|solid|clear)$/.test(old)) return;
      var was = old.slice(2);
      var mapped = was === "clear" ? "none" : was === "solid" ? "solid" : "";
      if (!mapped) return;
      lp.ccBg = mapped; saveLp(); cur = mapped;
    })();
    BG.forEach(function (o) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.value = o[0];
      b.addEventListener("click", function () { if (window.__vpSubBgSet) window.__vpSubBgSet(o[0]); });
      row.appendChild(b);
    });
    subSizes.parentNode.insertBefore(row, subSizes.nextSibling); subSizes.parentNode.insertBefore(lab, row);
    (window.__relang = window.__relang || []).push(paint); paint();
  })();
  // Round 356 new 1: Subtitle font - see the note in the main script. Mirrors the
  // background chip row above: a label plus one chip per font, root-class apply, relang-safe.
  (function () {
    if (!subSizes || !subSizes.parentNode) return;
    var st = document.createElement("style"); st.id = "subFontCss356";
    st.textContent = ":root.lp-ff-serif video::cue{font-family:Georgia,'Times New Roman',serif}"
      + ":root.lp-ff-round video::cue{font-family:'Trebuchet MS','Segoe UI',system-ui,sans-serif;font-weight:600}"
      + ":root.lp-ff-mono video::cue{font-family:ui-monospace,Menlo,Consolas,monospace}";
    document.head.appendChild(st);
    var FONTS = [["", "Default font"], ["serif", "Serif"], ["round", "Rounded"], ["mono", "Monospace"]];
    var cur = (lp.ccFont === "serif" || lp.ccFont === "round" || lp.ccFont === "mono") ? lp.ccFont : "";
    var lab = document.createElement("div"); lab.className = "label"; lab.id = "lpSubFontLab356";
    var row = document.createElement("div"); row.id = "lpSubFont356"; row.className = "row";
    // Round 5984 fix (w2): four font chips with "Subtitle font" above them read as "Default font",
    // "Serif", "Rounded", "Monospace" to a screen reader, with nothing saying what they change. The
    // row is a group named by that label now, the same shape the picture look rows already use.
    row.setAttribute("role", "group"); row.setAttribute("aria-labelledby", "lpSubFontLab356");
    // Round 9172 (w2), corrected by 9190: these classes style video::cue, and video::cue is what draws
    // this row's line - the browser renders the <track> the picker attaches. The overlay write below
    // serves the YouTube row's picker (#subFile314), not this row. 9172's comment said the opposite, and
    // its pin measured the hidden overlay instead of the class it drives.
    var OWN_FONTS356 = {
      serif: "Georgia,'Times New Roman',serif",
      round: "'Trebuchet MS','Segoe UI',system-ui,sans-serif",
      mono: "ui-monospace,Menlo,Consolas,monospace"
    };
    function applyOwnFont356() {
      var ov = document.getElementById("subOv314");
      if (!ov) return;
      ov.style.fontFamily = OWN_FONTS356[cur] || "";
      ov.style.fontWeight = cur === "round" ? "600" : "";
    }
    function paint() {
      var root = document.documentElement;
      root.classList.remove("lp-ff-serif", "lp-ff-round", "lp-ff-mono");
      if (cur) root.classList.add("lp-ff-" + cur);
      applyOwnFont356();
      lab.textContent = T("Subtitle font");
      [].forEach.call(row.children, function (c, i) {
        c.textContent = T(FONTS[i][1]);
        var on = c.dataset.value === cur;
        c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on));
      });
    }
    FONTS.forEach(function (o) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.value = o[0];
      b.addEventListener("click", function () { cur = o[0]; if (cur) lp.ccFont = cur; else delete lp.ccFont; saveLp(); paint(); });
      row.appendChild(b);
    });
    subSizes.parentNode.insertBefore(row, subSizes.nextSibling); subSizes.parentNode.insertBefore(lab, row);
    (window.__relang = window.__relang || []).push(paint); paint();
  })();
  // Round 356 new 2: Subtitle position - see the note in the main script. The cue.line write
  // runs on track load (captured from <track> elements, which also covers the sync nudge's
  // rebuilt source), on chip taps, and once more shortly after a tap for late-arriving cues.
  (function () {
    if (!subSizes || !subSizes.parentNode || !vid) return;
    var POS = [["", "Default position", 0], ["up", "Raised", -4], ["top", "High", -8]];
    var cur = (lp.ccPos === "up" || lp.ccPos === "top") ? lp.ccPos : "";
    var lab = document.createElement("div"); lab.className = "label"; lab.id = "lpSubPosLab356";
    var row = document.createElement("div"); row.id = "lpSubPos356"; row.className = "row";
    // Round 5984 fix (w2): same gap as the font row above - the position chips had no group name.
    row.setAttribute("role", "group"); row.setAttribute("aria-labelledby", "lpSubPosLab356");
    function applyCues() {
      var tr = subTrack && subTrack.track;
      if (!tr) return;
      var cues = tr.cues;
      if (!cues) return;
      for (var i = 0; i < cues.length; i++) {
        try {
          cues[i].snapToLines = true;
          cues[i].line = cur === "up" ? -4 : cur === "top" ? -8 : "auto";
        } catch (e) {}
      }
    }
    // Round 9171 (w2), corrected by 9190: this row's subtitle file is drawn by the browser from a real
    // <track>, and "Raised" and "High" move that line through cue.line, which is what the chips above
    // set. The overlay styling below serves the YouTube row's picker (#subFile314), whose line is
    // #subOv314 - not this row. 9171's comment said the opposite, and its pin measured the hidden overlay.
    function applyOwn356() {
      window.__vpSubPos356 = cur;
      if (window.__vpSubPlaceOwn) window.__vpSubPlaceOwn();
    }
    function paint() {
      lab.textContent = T("Subtitle position");
      [].forEach.call(row.children, function (c, i) {
        c.textContent = T(POS[i][1]);
        var on = c.dataset.value === cur;
        c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on));
      });
    }
    POS.forEach(function (o) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.value = o[0];
      b.addEventListener("click", function () {
        cur = o[0]; if (cur) lp.ccPos = cur; else delete lp.ccPos; saveLp();
        // Round 9468 (w2): "Subtitles on top" pins this row's line at 7% and wins over these chips, so tapping
        // High while it was on marked High as the chosen position and moved nothing - two controls on one card,
        // the losing one still reporting itself as chosen. Choosing a position turns the top chip off through
        // that chip's own click, so the control the person just touched is the one that takes effect and the two
        // cannot both read as chosen.
        var topB9468 = document.getElementById("subTopBtn329");
        if (topB9468 && topB9468.getAttribute("aria-pressed") === "true") topB9468.click();
        paint();
        applyOwn356();
        applyCues(); setTimeout(applyCues, 800);
      });
      row.appendChild(b);
    });
    // <track> load events do not bubble, but a capture listener on the video still sees them.
    vid.addEventListener("load", function (e) {
      if (e.target && e.target.tagName === "TRACK") setTimeout(applyCues, 60);
    }, true);
    subSizes.parentNode.insertBefore(row, subSizes.nextSibling); subSizes.parentNode.insertBefore(lab, row);
    (window.__relang = window.__relang || []).push(paint); paint();
    applyOwn356();
    setTimeout(applyCues, 1200);
  })();
  if (subBtn) subBtn.addEventListener("click", function () { subFile.click(); });
  // Round 84: the Reset sound button puts the volume boost, the balance and the equalizer back to normal, like F10.
  var lpRs84 = $("lpSoundResetBtn"); if (lpRs84) lpRs84.addEventListener("click", function () { var g = $("lpGain"), bl = $("lpBal"), fl = document.querySelectorAll("#lpEqPresets .chip")[0]; if (g) { g.value = "100"; g.dispatchEvent(new Event("input", { bubbles: true })); } if (bl) { bl.value = "0"; bl.dispatchEvent(new Event("input", { bubbles: true })); } if (fl) fl.click(); var lv84 = $("lpVideo"); if (lv84) { if (lv84.muted) lv84.muted = false; lv84.volume = 1; } toast(T("Sound back to normal"), 1200); });
  // Round 85: the Restart file button jumps the open file back to its start.
  // Round 8841: an explicit Restart supersedes a saved place still waiting on duration,
  // just as an explicit scrub does (8834). Otherwise the old position can jump back later.
  var lpRe85 = $("lpRestartBtn"); if (lpRe85) lpRe85.addEventListener("click", function () { var v = $("lpVideo"); if (v) { delete v.dataset.pendingRestore8812; v.currentTime = 0; toast(T("Back at the start"), 1200); } });
  // Round 86: the Copy current time button copies the current time of the open file, like 1:05, to the clipboard.
  // Round 9809 (worker 5): fifteen copy chips in the player card said nothing at all when there was nothing to copy -
  // measured at 390x900 with no file open: the clipboard kept what was on it and no note was raised, so a press read as a
  // dead control. The card already has the words for this ("Nothing to copy yet.", which the list copy paths use) and the
  // error chip already says its own version ("There is no error to copy."), so these say the existing sentence.
  function lpNothing9809() { try { toast(T("Nothing to copy yet."), 1800); } catch (e) {} }
  var lpCt86 = $("lpCopyTimeBtn"); if (lpCt86) lpCt86.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var n = Math.max(0, Math.floor(v.currentTime || 0)), hh = Math.floor(n / 3600), mm = Math.floor(n % 3600 / 60), ss = n % 60, txt = (hh ? hh + ":" + (mm < 10 ? "0" : "") + mm : mm) + ":" + (ss < 10 ? "0" : "") + ss; window.vpCopySay(txt); });
  // Round 87: the Mute or unmute button switches the sound of the open file off and on.
  var lpMu87 = $("lpMuteBtn"); if (lpMu87) lpMu87.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = !v.muted; toast(T(v.muted ? "Muted" : "Sound on"), 1200); });
  // Round 3323 fix: the Mute button wrote its pressed state only in its own click handler, so "Mute and go to start",
  // the M key, and loading a new file while muted (the browser keeps the element muted, so the next file played
  // silently) all left it claiming sound was on. It now follows the video's own mute state wherever that changes.
  (function () {
    var b3323 = $("lpMuteBtn"), v3323 = $("lpVideo"); if (!b3323 || !v3323) return;
    function sync3323() { b3323.setAttribute("aria-pressed", v3323.muted ? "true" : "false"); }
    v3323.addEventListener("volumechange", sync3323);
    v3323.addEventListener("loadstart", sync3323);
    sync3323();
  })();
  // Round 88: the Loop this file button repeats the open file, like the O key.
  // Round 3362 fix: the button was the only thing that painted the loop state, so the o key and a
  // key the reader bound to the loop action (both flip video.loop on the element itself) left it
  // saying "not pressed" while the file went on repeating. One helper paints the button from the
  // real state, and an attribute watcher repaints it whenever anything else flips loop.
  var lpLf88 = $("lpLoopFileBtn");
  window.__vpSyncLoopFile3362 = function () { var v = $("lpVideo"), b = $("lpLoopFileBtn"); if (!v || !b) return; b.setAttribute("aria-pressed", v.loop ? "true" : "false"); };
  if (lpLf88) lpLf88.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.loop = !v.loop; window.__vpSyncLoopFile3362(); toast(T(v.loop ? "Repeat file: on" : "Repeat file: off"), 1200); });
  (function () { var v = $("lpVideo"); if (!v) return; window.__vpSyncLoopFile3362(); try { new MutationObserver(function () { window.__vpSyncLoopFile3362(); }).observe(v, { attributes: true, attributeFilter: ["loop"] }); } catch (e) {} })();
  // Round 89: the Copy file name button copies the name of the open file.
  var lpCn89 = $("lpCopyNameBtn"); if (lpCn89) lpCn89.addEventListener("click", function () { var f = (typeof localFiles !== "undefined" && localIndex >= 0) ? localFiles[localIndex] : null; if (!f || !f.name) { lpNothing9809(); return; } window.vpCopySay(f.name); });
  // Round 90: the Back 10 seconds button jumps the open file back, stopping at the start.
  var lpBk90 = $("lpBack10Btn"); if (lpBk90) lpBk90.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, (v.currentTime || 0) - 10); toast(T("Back 10 seconds"), 1000); });
  // Round 91: the Forward 10 seconds button jumps the open file ahead, stopping at the end.
  var lpFw91 = $("lpFwd10Btn"); if (lpFw91) lpFw91.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 10); toast(T("Forward 10 seconds"), 1000); });
  // Round 92: the Jump to the middle button moves the open file to its halfway point.
  var lpMd92 = $("lpMidBtn"); if (lpMd92) lpMd92.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 / 2; toast(T("Jump to the middle"), 1000); });
  // Round 93: the Jump near the end button moves the open file to one second before its end.
  var lpEn93 = $("lpEndBtn"); if (lpEn93) lpEn93.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = Math.max(0, len8845 - 1); toast(T("Jump near the end"), 1000); });
  // Round 8815: one clock for the copy chips. Round 94 formatted the length with the hour in it and round 123's
  // total-length chip formatted its own m:ss, so on a 1:01:40 file that chip copied "30:50 / 61:40" while the
  // length chip, the position chip and the bar on the same screen all said 1:01:40. Both chips ask this now.
  function lpClock8815(x) {
    var n = Math.max(0, Math.floor(x || 0)), h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), ss = n % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (ss < 10 ? "0" : "") + ss;
  }
  // Round 94: the Copy video length button copies how long the open file is.
  // Round 8885: seven copy chips in the local player asked the element for the length and returned in silence when it
  // was not finite, so on a file whose length only the app knows copy length, copy time left, copy percent, copy end,
  // copy percent left, copy position and copy seconds left all did nothing at all. One reader answers for all seven.
  function lpCopyLen8885(v) {
    if (typeof window.__vpFileLen8849 === "function") return window.__vpFileLen8849(v);
    return (isFinite(v.duration) && v.duration > 0) ? v.duration : null;
  }
  var lpCl94 = $("lpCopyLenBtn"); if (lpCl94) lpCl94.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = lpClock8815(L); window.vpCopySay(txt); });
  // Round 95: the Play from the start button restarts the open file and plays it.
  var lpPs95 = $("lpPlayStartBtn"); if (lpPs95) lpPs95.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = 0; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 96: the Play or pause button switches the open file between playing and paused.
  var lpPp96 = $("lpPlayPauseBtn"); if (lpPp96) lpPp96.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause(); });
  // Round 3321 fix: the button's name stays neutral ("Play or pause"), so its pressed state tells screen readers whether the file plays.
  (function () {
    var b3321 = $("lpPlayPauseBtn"), v3321 = $("lpVideo"); if (!b3321 || !v3321) return;
    function sync3321() { b3321.setAttribute("aria-pressed", (!v3321.paused && !v3321.ended) ? "true" : "false"); }
    ["play", "playing", "pause", "ended", "emptied", "loadstart", "loadedmetadata"].forEach(function (ev) { v3321.addEventListener(ev, sync3321); });
    sync3321();
  })();
  // Round 97: the Normal speed button sets the open file back to 1x speed.
  var lpSp97 = $("lpSpeed1Btn"); if (lpSp97) lpSp97.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1); else v.playbackRate = 1; if (window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(v.playbackRate); toast(T("Normal speed"), 1000); });
  // Round 98: the Speed up button raises the speed of the open file by 0.25x, up to 4x.
  // Round 3365 fix: Speed up a little and Slow down a little set the rate on the video and repainted the chips but
  // never remembered the rate, so the next file opened at the old speed while the row claimed the new one.
  var lpSu98 = $("lpSpeedUpBtn"); if (lpSu98) lpSu98.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var r = Math.min(4, Math.round(((v.playbackRate || 1) + 0.25) * 100) / 100); if (window.__vpSetRate3364) window.__vpSetRate3364(r); else v.playbackRate = r; toast(T("Speed") + ": " + r + "x", 1000); });
  // Round 99: the Slow down a little button lowers the speed of the open file by 0.25x, down to 0.25x.
  var lpSd99 = $("lpSpeedDownBtn"); if (lpSd99) lpSd99.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var r = Math.max(0.25, Math.round(((v.playbackRate || 1) - 0.25) * 100) / 100); if (window.__vpSetRate3364) window.__vpSetRate3364(r); else v.playbackRate = r; toast(T("Speed") + ": " + r + "x", 1000); });
  // Round 100: the Copy playback speed button copies the current speed of the open file.
  var lpCs100 = $("lpCopySpeedBtn"); if (lpCs100) lpCs100.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var txt = (v.playbackRate || 1) + "x"; window.vpCopySay(txt); });
  // Round 101: the Copy time left button copies how much of the open file is left.
  var lpCl101 = $("lpCopyLeftBtn"); if (lpCl101) lpCl101.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var n = Math.max(0, Math.floor(L - (v.currentTime || 0))), hh = Math.floor(n / 3600), mm = Math.floor(n % 3600 / 60), ss = n % 60, txt = (hh ? hh + ":" + (mm < 10 ? "0" : "") + mm : mm) + ":" + (ss < 10 ? "0" : "") + ss; window.vpCopySay(txt); });
  // Round 102: the Forward 30 seconds button jumps the open file ahead, stopping at the end.
  var lpF30102 = $("lpFwd30Btn"); if (lpF30102) lpF30102.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; seekLocalTo8842(v.currentTime + 30); toast(T("Forward {n} seconds").replace("{n}", 30), 1000); });
  // Round 103: the Back 30 seconds button jumps the open file back, stopping at the start.
  var lpB30103 = $("lpBack30Btn"); if (lpB30103) lpB30103.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; seekLocalTo8842(v.currentTime - 30); toast(T("Back {n} seconds").replace("{n}", 30), 1000); });
  // Round 104: the Jump to a quarter button moves the open file to a quarter of its length.
  var lpQt104 = $("lpQuarterBtn"); if (lpQt104) lpQt104.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 / 4; toast(T("Jump to a quarter"), 1000); });
  // Round 105: the Jump to three quarters button moves the open file to three quarters of its length.
  var lpQ3105 = $("lpThreeQBtn"); if (lpQ3105) lpQ3105.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 * 3 / 4; toast(T("Jump to three quarters"), 1000); });
  // Round 106: the Copy file size button copies the size of the open file.
  var lpCb106 = $("lpCopyBytesBtn"); if (lpCb106) lpCb106.addEventListener("click", function () { var f = (typeof localFiles !== "undefined" && localIndex >= 0) ? localFiles[localIndex] : null; if (!f || typeof f.size !== "number") { lpNothing9809(); return; } var b = f.size, txt = b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB"; window.vpCopySay(txt); });
  // Round 107: the Copy file type button copies the type of the open file.
  var lpCy107 = $("lpCopyTypeBtn"); if (lpCy107) lpCy107.addEventListener("click", function () { var f = (typeof localFiles !== "undefined" && localIndex >= 0) ? localFiles[localIndex] : null; if (!f) { lpNothing9809(); return; } var m = /\.([A-Za-z0-9]+)$/.exec(f.name || ""), txt = f.type || (m ? m[1].toLowerCase() : ""); if (!txt) return; window.vpCopySay(txt); });
  // Round 108: the Copy volume level button copies the volume of the open file as a percent.
  var lpCv108 = $("lpCopyVolBtn"); if (lpCv108) lpCv108.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var txt = Math.round((v.muted ? 0 : v.volume) * 100) + "%"; window.vpCopySay(txt); });
  // Round 109: the Volume to half button sets the volume of the open file to 50 percent.
  var lpV50109 = $("lpVol50Btn"); if (lpV50109) lpV50109.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.5; toast(T("Volume") + ": 50%", 1000); });
  // Round 110: the Volume to full button sets the volume of the open file to 100 percent.
  var lpV100110 = $("lpVol100Btn"); if (lpV100110) lpV100110.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 1; toast(T("Volume") + ": 100%", 1000); });
  // Round 111: the Speed to double button sets the speed of the open file to 2x.
  var lpS2111 = $("lpSpeed2Btn"); if (lpS2111) lpS2111.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2); else v.playbackRate = 2; toast(T("Speed") + ": 2x", 1000); });
  // Round 112: the Speed to half button sets the speed of the open file to 0.5x.
  var lpSh112 = $("lpSpeedHalfBtn"); if (lpSh112) lpSh112.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.5); else v.playbackRate = 0.5; toast(T("Speed") + ": 0.5x", 1000); });
  // Round 113: the Copy progress percent button copies how far the open file has played, as a percent.
  var lpCp113 = $("lpCopyPctBtn"); if (lpCp113) lpCp113.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = Math.round((v.currentTime || 0) / L * 100) + "%"; window.vpCopySay(txt); });
  // Round 114: the Jump to 10 percent button moves the open file to a tenth of its length.
  var lpTp114 = $("lpTenPctBtn"); if (lpTp114) lpTp114.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 / 10; toast(T("Jump to {n} percent").replace("{n}", 10), 1000); });
  // Round 115: the Jump to 90 percent button moves the open file to nine tenths of its length.
  var lpNp115 = $("lpNinetyPctBtn"); if (lpNp115) lpNp115.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 * 0.9; toast(T("Jump to {n} percent").replace("{n}", 90), 1000); });
  // Round 116: the Stop and go to start button pauses the open file and returns to its start.
  var lpSt116 = $("lpPauseStartBtn"); if (lpSt116) lpSt116.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.pause(); v.currentTime = 0; toast(T("Stopped"), 1000); });
  // Round 117: the Volume up a little button raises the volume of the open file by 10 percent.
  var lpVu117 = $("lpVolUpBtn"); if (lpVu117) lpVu117.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = Math.min(1, Math.round((v.volume + 0.1) * 100) / 100);/* Round 8841: this button stops at 100% and said so, while the Volume boost slider below it reaches 300% - a person who wanted louder sound pressed the button, read "100%", and had no reason to think the app could go further. At the ceiling the toast now says where the rest is; below it, nothing is added. */ if (v.volume >= 1) { toast(T("Volume") + ": 100%. " + T("For louder sound, use Volume boost below - it goes up to 300%."), 1600); return; } toast(T("Volume") + ": " + Math.round(v.volume * 100) + "%", 1000); });
  // Round 118: the Volume down a little button lowers the volume of the open file by 10 percent.
  var lpVd118 = $("lpVolDownBtn"); if (lpVd118) lpVd118.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = Math.max(0, Math.round((v.volume - 0.1) * 100) / 100); toast(T("Volume") + ": " + Math.round(v.volume * 100) + "%", 1000); });
  // Round 119: the Copy name without extension button copies the open file name without its extension.
  var lpCbn119 = $("lpCopyBaseBtn"); if (lpCbn119) lpCbn119.addEventListener("click", function () { var f = (typeof localFiles !== "undefined" && localIndex >= 0) ? localFiles[localIndex] : null; if (!f || !f.name) { lpNothing9809(); return; } var txt = f.name.replace(/\.[^.\/]+$/, "") || f.name; window.vpCopySay(txt); });
  // Round 120: the Back 5 seconds button jumps the open file back, stopping at the start.
  var lpB5120 = $("lpBack5Btn"); if (lpB5120) lpB5120.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, (v.currentTime || 0) - 5); toast(T("Back {n} seconds").replace("{n}", 5), 1000); });
  // Round 121: the Forward 5 seconds button jumps the open file ahead, stopping at the end.
  var lpF5121 = $("lpFwd5Btn"); if (lpF5121) lpF5121.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 5); toast(T("Forward {n} seconds").replace("{n}", 5), 1000); });
  // Round 122: the Mute and go to start button silences the open file and returns to its start.
  var lpMs122 = $("lpMuteStartBtn"); if (lpMs122) lpMs122.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = true; v.currentTime = 0; toast(T("Muted"), 1000); });
  // Round 123: the Copy total length with time button copies the current time and the total length together.
  var lpCe123 = $("lpCopyEndBtn"); if (lpCe123) lpCe123.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = lpClock8815(v.currentTime) + " / " + lpClock8815(L); window.vpCopySay(txt); });
  // Round 124: the Copy percent left button copies how much of the open file is still to play, as a percent.
  var lpCq124 = $("lpCopyLeftPctBtn"); if (lpCq124) lpCq124.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = (100 - Math.round((v.currentTime || 0) / L * 100)) + "%"; window.vpCopySay(txt); });
  // Round 327: the Copy video size button copies the pixel size of the open video, like 1280x720.
  var lpCr327 = $("lpCopyResBtn"); if (lpCr327) lpCr327.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (!v.videoWidth) { lpNothing9809(); return; } var txt = v.videoWidth + "x" + v.videoHeight; window.vpCopySay(txt); });
  // Round 328: the Copy aspect ratio button copies the width to height ratio of the open video, like 16:9.
  var lpCa328 = $("lpCopyAspectBtn"); if (lpCa328) lpCa328.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (!v.videoWidth || !v.videoHeight) { lpNothing9809(); return; } var txt = (function () { var a = v.videoWidth, b = v.videoHeight; while (b) { var r = a % b; a = b; b = r; } return (v.videoWidth / a) + ":" + (v.videoHeight / a); })(); window.vpCopySay(txt); });
  // Round 329: the Copy buffered time button copies how many seconds of the open video are loaded so far.
  var lpCf329 = $("lpCopyBufBtn"); if (lpCf329) lpCf329.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = (v.buffered && v.buffered.length ? Math.round(v.buffered.end(v.buffered.length - 1)) : 0) + "s"; window.vpCopySay(txt); });
  // Round 330: the Copy frame number button copies the approximate frame number at the current time, using the chosen frame rate.
  // Round 7606: the frame number was the time multiplied by the chosen rate, so on a file that is not that
  // rate it counted frames the file does not have - 45 where the file calls that moment frame 18. It divides
  // by the same step the Step back / Step forward buttons use, so the number on the clipboard is the frame
  // the picture is really on.
  var lpCm330 = $("lpCopyFrameBtn"); if (lpCm330) lpCm330.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var fs7606 = (typeof window.__vpFrameStep7604 === "function") ? window.__vpFrameStep7604() : 1 / Number(($("lpFps") || {}).value || 30); if (!(fs7606 > 0)) fs7606 = 1 / 30; var txt = String(Math.round((v.currentTime || 0) / fs7606)); window.vpCopySay(txt); });
  // Round 331: the Copy sound state button copies whether the open video is muted or has sound on, with the volume.
  var lpCx331 = $("lpCopyMuteBtn"); if (lpCx331) lpCx331.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = (v.muted || v.volume === 0) ? T("Muted") : T("Sound on ({n}%)").replace("{n}", String(Math.round(v.volume * 100))); window.vpCopySay(txt); });
  // Round 332: the Copy quality label button copies a quality label for the open video such as 720p, from its picture height.
  var lpCz332 = $("lpCopyQualBtn"); if (lpCz332) lpCz332.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (!v.videoHeight) { lpNothing9809(); return; } var txt = Math.round(v.videoHeight) + "p"; window.vpCopySay(txt); });
  // Round 333: the Copy time and length button copies the current time and the total length together, like 1:05 / 3:20.
  var lpCw333 = $("lpCopyPosBtn"); if (lpCw333) lpCw333.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = (function (s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (q < 10 ? "0" : "") + q; })(v.currentTime) + " / " + (function (s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (q < 10 ? "0" : "") + q; })(L); window.vpCopySay(txt); });
  // Round 334: the Copy file number button copies which file of the opened list is playing, like 2 of 5.
  var lpCu334 = $("lpCopyNumBtn"); if (lpCu334) lpCu334.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (typeof localFiles === "undefined" || typeof localIndex === "undefined" || localIndex < 0) { lpNothing9809(); return; } var txt = (localIndex + 1) + " of " + localFiles.length; window.vpCopySay(txt); });
  // Round 335: the Copy time in seconds button copies the current time as plain seconds with one decimal, like 83.4.
  var lpCj335 = $("lpCopySecBtn"); if (lpCj335) lpCj335.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = (Math.round((v.currentTime || 0) * 10) / 10).toFixed(1); window.vpCopySay(txt); });
  // Round 336: the Copy time left in seconds button copies the time left as plain seconds with one decimal, like 12.5.
  var lpCk336 = $("lpCopyLeftSecBtn"); if (lpCk336) lpCk336.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; var L = lpCopyLen8885(v); if (!L) { lpNothing9809(); return; } var txt = (Math.round(Math.max(0, L - (v.currentTime || 0)) * 10) / 10).toFixed(1); window.vpCopySay(txt); });
  // Round 337: the Copy loop state button copies the practice loop status text, like A 0:01 / B 0:02.
  var lpCk337 = $("lpCopyLoopBtn"); if (lpCk337) lpCk337.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (!String(document.getElementById("lpLoopMsg").textContent || "").trim()) return; var txt = String(document.getElementById("lpLoopMsg").textContent || "").trim(); window.vpCopySay(txt); });
  // Round 338: the Copy play state button copies the play state as one word: Playing, Paused or Ended.
  var lpCk338 = $("lpCopyPlayStateBtn"); if (lpCk338) lpCk338.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = T(v.ended ? "Ended" : (v.paused ? "Paused" : "Playing")); window.vpCopySay(txt); });
  // Round 339: the Copy ready state button copies how much of the media the browser has ready: Nothing, Metadata, Current frame, Next frame or Enough to play.
  var lpCk339 = $("lpCopyReadyBtn"); if (lpCk339) lpCk339.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = T(["Nothing","Metadata","Current frame","Next frame","Enough to play"][Math.max(0, Math.min(4, v.readyState | 0))]); window.vpCopySay(txt); });
  // Round 340: the Copy network state button copies what the browser is doing with the media: Empty, Idle, Loading or No source.
  var lpCk340 = $("lpCopyNetBtn"); if (lpCk340) lpCk340.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = T(["Empty","Idle","Loading","No source"][Math.max(0, Math.min(3, v.networkState | 0))]); window.vpCopySay(txt); });
  // Round 341: the Copy error state button copies the media error as a label: None, Aborted, Network, Decode or Unsupported.
  // Round 7619: this chip copied one bare word - "Unsupported" - so a person handing a failure to someone
  // else sent no file name and no detail, and the reply it invites is "what did it say?". It copies the file,
  // the code word and its number, and the sentence the player already shows, so the message is usable as it
  // stands. With no error it copies nothing and says so: "None" on a clipboard reads like an error code to
  // whoever receives it. The code word stays English on purpose - it is a token the other end greps for.
  var lpCk341 = $("lpCopyErrBtn"); if (lpCk341) lpCk341.addEventListener("click", function () {
    var v = $("lpVideo"); if (!v) return;
    if (!v.error) { toast(T("There is no error to copy."), 1800); return; }
    var word341 = ({1:"Aborted",2:"Network",3:"Decode",4:"Unsupported"}[v.error.code] || "Unknown");
    var name341 = "";
    var row341 = document.querySelector("#lpQueue button[data-file-index].active .file-name");
    if (row341) name341 = (row341.textContent || "").trim();
    if (!name341 && v.currentSrc) { try { name341 = decodeURIComponent((v.currentSrc.split("/").pop() || "")).slice(0, 80); } catch (e) { name341 = ""; } }
    if (!name341) name341 = "This file";
    var said341 = ((document.getElementById("lpFileErr") || {}).textContent || "").trim();
    // Round 8628: the code word is what the element reports and it stays, but for a link it was the whole report -
    // "empty.mp4 - Unsupported (media error 4)" for a body that came back empty, contradicting the player line and
    // the card directly above it. With no file-error line to carry, the report carries the sentence the screen is
    // showing about this source, so the copy a person pastes says what they are looking at.
    if (!said341) {
      var line8628 = ((document.getElementById("lpSessionMsg") || {}).textContent || "").trim();
      if (!line8628 || /^(Playing this|Ready to play)/.test(line8628)) line8628 = ((document.getElementById("recoveryMsg346") || {}).textContent || "").trim();
      said341 = line8628;
    }
    var txt = name341 + " - " + word341 + " (media error " + v.error.code + ")" + (said341 ? " - " + said341 : "");
    window.vpCopySay(txt, name341 + " - " + word341, 1800);
  });
  // Round 342: the Copy preload setting button copies the preload setting of the player: Auto, Metadata or None.
  var lpCk342 = $("lpCopyPreloadBtn"); if (lpCk342) lpCk342.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = T({auto:"Auto",metadata:"Metadata",none:"None"}[String(v.preload || "auto").toLowerCase()] || "Auto"); window.vpCopySay(txt); });
  // Round 343: the Copy repeat flag button copies whether the whole video repeats: On or Off.
  var lpCk343 = $("lpCopyLoopFlagBtn"); if (lpCk343) lpCk343.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = (v.loop ? "On" : "Off"); window.vpCopySay(txt); });
  // Round 344: the Copy seeking state button copies whether the player is jumping to a new time right now: Seeking or Not seeking.
  var lpCk344 = $("lpCopySeekBtn"); if (lpCk344) lpCk344.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return;  var txt = T(v.seeking ? "Seeking" : "Not seeking"); window.vpCopySay(txt); });
  // Round 125: the Slow replay from start button plays the open file again from the start at 0.75x.
  var lpSr125 = $("lpSlowStartBtn"); if (lpSr125) lpSr125.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.75); else v.playbackRate = 0.75; v.currentTime = 0; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); toast(T("Speed") + ": 0.75x", 1000); });
  // Round 126: the Fast replay from start button plays the open file again from the start at 1.5x.
  var lpFr126 = $("lpFastStartBtn"); if (lpFr126) lpFr126.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.5); else v.playbackRate = 1.5; v.currentTime = 0; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); toast(T("Speed") + ": 1.5x", 1000); });
  // Round 127: the Play from the middle button starts the open file from its halfway point.
  var lpPm127 = $("lpPlayMidBtn"); if (lpPm127) lpPm127.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 / 2; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 128: the Play the last seconds button starts the open file about one second before its end.
  var lpPl128 = $("lpPlayLastBtn"); if (lpPl128) lpPl128.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = Math.max(0, len8845 - 1); var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 129: the Play from a quarter button starts the open file a quarter of the way in.
  var lpPq129 = $("lpPlayQuarterBtn"); if (lpPq129) lpPq129.addEventListener("click", function () { var v = $("lpVideo"); if (!seekFrac8851(v, 0.25)) return; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 130: the Play from three quarters button starts the open file three quarters of the way in.
  var lpP3130 = $("lpPlayThreeQBtn"); if (lpP3130) lpP3130.addEventListener("click", function () { var v = $("lpVideo"); if (!seekFrac8851(v, 0.75)) return; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 131: the Pause at the middle button pauses the open file at its halfway point.
  var lpPz131 = $("lpPauseMidBtn"); if (lpPz131) lpPz131.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.pause(); v.currentTime = len8845 / 2; });
  // Round 132: the Pause near the end button pauses the open file one second before its end.
  var lpPe132 = $("lpPauseEndBtn"); if (lpPe132) lpPe132.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.pause(); v.currentTime = Math.max(0, len8845 - 1); });
  // Round 133: the Unmute and play button turns the sound on and plays the open file.
  var lpUp133 = $("lpUnmuteStartBtn"); if (lpUp133) lpUp133.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
  // Round 134: the Speed to three quarters button sets the speed of the open file to 0.75x.
  var lpS34134 = $("lpSpeed34Btn"); if (lpS34134) lpS34134.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.75); else v.playbackRate = 0.75; toast(T("Speed") + ": 0.75x", 1000); });
  // Round 135: the Speed to one and a half button sets the speed of the open file to 1.5x.
  var lpS15135 = $("lpSpeed15Btn"); if (lpS15135) lpS15135.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.5); else v.playbackRate = 1.5; toast(T("Speed") + ": 1.5x", 1000); });
  // Round 136: the Speed to triple button sets the speed of the open file to 3x.
  var lpS3136 = $("lpSpeed3Btn"); if (lpS3136) lpS3136.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3); else v.playbackRate = 3; toast(T("Speed") + ": 3x", 1000); });
  // Round 137: the Volume to a quarter button sets the volume of the open file to 25 percent.
  var lpV25137 = $("lpVol25Btn"); if (lpV25137) lpV25137.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.25; toast(T("Volume") + ": 25%", 1000); });
  // Round 138: the Volume to three quarters button sets the volume of the open file to 75 percent.
  var lpV75138 = $("lpVol75Btn"); if (lpV75138) lpV75138.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.75; toast(T("Volume") + ": 75%", 1000); });
  // Round 139: the Speed to 1.25x button sets the playback speed of the open file to 1.25x.
  var lpS125139 = $("lpSpd125Btn"); if (lpS125139) lpS125139.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.25); else v.playbackRate = 1.25; toast(T("Speed") + ": 1.25x", 1000); });
  // Round 140: the Speed to 4x button sets the playback speed of the open file to 4x.
  var lpS4140 = $("lpSpd4Btn"); if (lpS4140) lpS4140.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(4); else v.playbackRate = 4; toast(T("Speed") + ": 4x", 1000); });
  // Round 141: the Speed to 0.25x button sets the playback speed of the open file to 0.25x.
  var lpS025141 = $("lpSpd025Btn"); if (lpS025141) lpS025141.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.25); else v.playbackRate = 0.25; toast(T("Speed") + ": 0.25x", 1000); });
  // Round 142: the Speed to 3x button sets the playback speed of the open file to 3x.
  var lpS3142 = $("lpSpd3Btn"); if (lpS3142) lpS3142.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3); else v.playbackRate = 3; toast(T("Speed") + ": 3x", 1000); });
  // Round 143: the Speed to 0.75x button sets the playback speed of the open file to 0.75x.
  var lpS075143 = $("lpSpd075Btn"); if (lpS075143) lpS075143.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.75); else v.playbackRate = 0.75; toast(T("Speed") + ": 0.75x", 1000); });
  // Round 144: the Speed to 1.75x button sets the playback speed of the open file to 1.75x.
  var lpS175144 = $("lpSpd175Btn"); if (lpS175144) lpS175144.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.75); else v.playbackRate = 1.75; toast(T("Speed") + ": 1.75x", 1000); });
  // Round 145: the Speed to 2.5x button sets the playback speed of the open file to 2.5x.
  var lpS25145 = $("lpSpd25Btn"); if (lpS25145) lpS25145.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.5); else v.playbackRate = 2.5; toast(T("Speed") + ": 2.5x", 1000); });
  // Round 146: the Volume to 90 percent button sets the volume of the open file to 90 percent.
  var lpV90146 = $("lpVol90Btn"); if (lpV90146) lpV90146.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.9; toast(T("Volume") + ": 90%", 1000); });
  // Round 147: the Volume to 60 percent button sets the volume of the open file to 60 percent.
  var lpV60147 = $("lpVol60Btn"); if (lpV60147) lpV60147.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.6; toast(T("Volume") + ": 60%", 1000); });
  // Round 148: the Volume to 40 percent button sets the volume of the open file to 40 percent.
  var lpV40148 = $("lpVol40Btn"); if (lpV40148) lpV40148.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.4; toast(T("Volume") + ": 40%", 1000); });
  // Round 149: the Volume to 20 percent button sets the volume of the open file to 20 percent.
  var lpV20149 = $("lpVol20Btn"); if (lpV20149) lpV20149.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.2; toast(T("Volume") + ": 20%", 1000); });
  // Round 150: the Volume to 10 percent button sets the volume of the open file to 10 percent.
  var lpV10150 = $("lpVol10Btn"); if (lpV10150) lpV10150.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.1; toast(T("Volume") + ": 10%", 1000); });
  // Round 151: the Jump to the middle button moves the open file to half of its length.
  var lpHalf151 = $("lpHalfBtn"); if (lpHalf151) lpHalf151.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 / 2; toast(T("Jump to the middle"), 1000); });
  // Round 152: the Jump to 20 percent button moves the open file to 20 percent of its length.
  var lpJ20152 = $("lpJump20Btn"); if (lpJ20152) lpJ20152.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 * 0.2; toast(T("Jump to {n} percent").replace("{n}", 20), 1000); });
  // Round 153: the Jump to 40 percent button moves the open file to 40 percent of its length.
  var lpJ40153 = $("lpJump40Btn"); if (lpJ40153) lpJ40153.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.4)) toast(T("Jump to {n} percent").replace("{n}", 40), 1000); });
  // Round 154: the Jump to 60 percent button moves the open file to 60 percent of its length.
  var lpJ60154 = $("lpJump60Btn"); if (lpJ60154) lpJ60154.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.6)) toast(T("Jump to {n} percent").replace("{n}", 60), 1000); });
  // Round 155: the Jump to 80 percent button moves the open file to 80 percent of its length.
  var lpJ80155 = $("lpJump80Btn"); if (lpJ80155) lpJ80155.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.8)) toast(T("Jump to {n} percent").replace("{n}", 80), 1000); });
  // Round 156: the Jump to 30 percent button moves the open file to 30 percent of its length.
  var lpJ30156 = $("lpJump30Btn"); if (lpJ30156) lpJ30156.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.3)) toast(T("Jump to {n} percent").replace("{n}", 30), 1000); });
  // Round 157: the Jump to 70 percent button moves the open file to 70 percent of its length.
  var lpJ70157 = $("lpJump70Btn"); if (lpJ70157) lpJ70157.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.7)) toast(T("Jump to {n} percent").replace("{n}", 70), 1000); });
  // Round 158: the Jump to 95 percent button moves the open file to 95 percent of its length.
  var lpJ95158 = $("lpJump95Btn"); if (lpJ95158) lpJ95158.addEventListener("click", function () { var v = $("lpVideo"); var len8845 = fileLen8845(v); if (!v || !len8845) return; v.currentTime = len8845 * 0.95; toast(T("Jump to {n} percent").replace("{n}", 95), 1000); });
  // Round 159: the Jump to 15 percent button moves the open file to 15 percent of its length.
  var lpJ15159 = $("lpJump15Btn"); if (lpJ15159) lpJ15159.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.15)) toast(T("Jump to {n} percent").replace("{n}", 15), 1000); });
  // Round 160: the Jump to 35 percent button moves the open file to 35 percent of its length.
  var lpJ35160 = $("lpJump35Btn"); if (lpJ35160) lpJ35160.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.35)) toast(T("Jump to {n} percent").replace("{n}", 35), 1000); });
  // Round 161: the Jump to 45 percent button moves the open file to 45 percent of its length.
  var lpJ45161 = $("lpJump45Btn"); if (lpJ45161) lpJ45161.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.45)) toast(T("Jump to {n} percent").replace("{n}", 45), 1000); });
  // Round 162: the Jump to 55 percent button moves the open file to 55 percent of its length.
  var lpJ55162 = $("lpJump55Btn"); if (lpJ55162) lpJ55162.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.55)) toast(T("Jump to {n} percent").replace("{n}", 55), 1000); });
  // Round 163: the Jump to 65 percent button moves the open file to 65 percent of its length.
  var lpJ65163 = $("lpJump65Btn"); if (lpJ65163) lpJ65163.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.65)) toast(T("Jump to {n} percent").replace("{n}", 65), 1000); });
  // Round 164: the Jump to 85 percent button moves the open file to 85 percent of its length.
  var lpJ85164 = $("lpJump85Btn"); if (lpJ85164) lpJ85164.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.85)) toast(T("Jump to {n} percent").replace("{n}", 85), 1000); });
  // Round 165: the Jump to 5 percent button moves the open file to 5 percent of its length.
  var lpJ5165 = $("lpJump5Btn"); if (lpJ5165) lpJ5165.addEventListener("click", function () { if (seekFrac8851($("lpVideo"), 0.05)) toast(T("Jump to {n} percent").replace("{n}", 5), 1000); });
  // Round 166: the Back 15 seconds button moves the open file back 15 seconds, stopping at the start.
  var lpBk15166 = $("lpBack15Btn"); if (lpBk15166) lpBk15166.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 15); toast(T("Back {n} seconds").replace("{n}", 15), 1000); });
  // Round 167: the Forward 15 seconds button moves the open file forward 15 seconds, stopping at the end.
  var lpFw15167 = $("lpFwd15Btn"); if (lpFw15167) lpFw15167.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 15); toast(T("Forward {n} seconds").replace("{n}", 15), 1000); });
  // Round 168: the Back 20 seconds button moves the open file back 20 seconds, stopping at the start.
  var lpBk20168 = $("lpBack20Btn"); if (lpBk20168) lpBk20168.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 20); toast(T("Back {n} seconds").replace("{n}", 20), 1000); });
  // Round 169: the Forward 20 seconds button moves the open file forward 20 seconds, stopping at the end.
  var lpFw20169 = $("lpFwd20Btn"); if (lpFw20169) lpFw20169.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 20); toast(T("Forward {n} seconds").replace("{n}", 20), 1000); });
  // Round 170: the Back 60 seconds button moves the open file back 60 seconds, stopping at the start.
  var lpBk60170 = $("lpBack60Btn"); if (lpBk60170) lpBk60170.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 60); toast(T("Back {n} seconds").replace("{n}", 60), 1000); });
  // Round 171: the Forward 60 seconds button moves the open file forward 60 seconds, stopping at the end.
  var lpFw60171 = $("lpFwd60Btn"); if (lpFw60171) lpFw60171.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 60); toast(T("Forward {n} seconds").replace("{n}", 60), 1000); });
  // Round 172: the Back 3 seconds button moves the open file back 3 seconds, stopping at the start.
  var lpBk3172 = $("lpBack3Btn"); if (lpBk3172) lpBk3172.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 3); toast(T("Back {n} seconds").replace("{n}", 3), 1000); });
  // Round 173: the Forward 3 seconds button moves the open file forward 3 seconds, stopping at the end.
  var lpFw3173 = $("lpFwd3Btn"); if (lpFw3173) lpFw3173.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 3); toast(T("Forward {n} seconds").replace("{n}", 3), 1000); });
  // Round 174: the Forward 2 seconds button moves the open file forward 2 seconds, stopping at the end.
  var lpFw2174 = $("lpFwd2Btn"); if (lpFw2174) lpFw2174.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 2); toast(T("Forward {n} seconds").replace("{n}", 2), 1000); });
  // Round 175: the Back 2 seconds button moves the open file back 2 seconds, stopping at the start.
  var lpBk2175 = $("lpBack2Btn"); if (lpBk2175) lpBk2175.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 2); toast(T("Back {n} seconds").replace("{n}", 2), 1000); });
  // Round 176: the Volume to 30 percent button sets the volume of the open file to 30 percent.
  var lpV30176 = $("lpVol30Btn"); if (lpV30176) lpV30176.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.3; toast(T("Volume") + ": 30%", 1000); });
  // Round 177: the Volume to 70 percent button sets the volume of the open file to 70 percent.
  var lpV70177 = $("lpVol70Btn"); if (lpV70177) lpV70177.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.7; toast(T("Volume") + ": 70%", 1000); });
  // Round 178: the Volume to 80 percent button sets the volume of the open file to 80 percent.
  var lpV80178 = $("lpVol80Btn"); if (lpV80178) lpV80178.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.8; toast(T("Volume") + ": 80%", 1000); });
  // Round 179: the Volume to 5 percent button sets the volume of the open file to 5 percent.
  var lpV5179 = $("lpVol5Btn"); if (lpV5179) lpV5179.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.05; toast(T("Volume") + ": 5%", 1000); });
  // Round 180: the Volume to 15 percent button sets the volume of the open file to 15 percent.
  var lpV15180 = $("lpVol15Btn"); if (lpV15180) lpV15180.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.15; toast(T("Volume") + ": 15%", 1000); });
  // Round 181: the Volume to 35 percent button sets the volume of the open file to 35 percent.
  var lpV35181 = $("lpVol35Btn"); if (lpV35181) lpV35181.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.35; toast(T("Volume") + ": 35%", 1000); });
  // Round 182: the Volume to 45 percent button sets the volume of the open file to 45 percent.
  var lpV45182 = $("lpVol45Btn"); if (lpV45182) lpV45182.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.45; toast(T("Volume") + ": 45%", 1000); });
  // Round 183: the Volume to 55 percent button sets the volume of the open file to 55 percent.
  var lpV55183 = $("lpVol55Btn"); if (lpV55183) lpV55183.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.55; toast(T("Volume") + ": 55%", 1000); });
  // Round 184: the Volume to 65 percent button sets the volume of the open file to 65 percent.
  var lpV65184 = $("lpVol65Btn"); if (lpV65184) lpV65184.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.65; toast(T("Volume") + ": 65%", 1000); });
  // Round 185: the Volume to 85 percent button sets the volume of the open file to 85 percent.
  var lpV85185 = $("lpVol85Btn"); if (lpV85185) lpV85185.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.85; toast(T("Volume") + ": 85%", 1000); });
  // Round 186: the Volume to 95 percent button sets the volume of the open file to 95 percent.
  var lpV95186 = $("lpVol95Btn"); if (lpV95186) lpV95186.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.muted = false; v.volume = 0.95; toast(T("Volume") + ": 95%", 1000); });
  // Round 187: the Speed to 1.1x button sets the playback speed of the open file to 1.1x.
  var lpS11187 = $("lpSpd11Btn"); if (lpS11187) lpS11187.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.1); else v.playbackRate = 1.1; toast(T("Speed") + ": 1.1x", 1000); });
  // Round 188: the Speed to 1.2x button sets the playback speed of the open file to 1.2x.
  var lpS12188 = $("lpSpd12Btn"); if (lpS12188) lpS12188.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.2); else v.playbackRate = 1.2; toast(T("Speed") + ": 1.2x", 1000); });
  // Round 189: the Speed to 1.3x button sets the playback speed of the open file to 1.3x.
  var lpS13189 = $("lpSpd13Btn"); if (lpS13189) lpS13189.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.3); else v.playbackRate = 1.3; toast(T("Speed") + ": 1.3x", 1000); });
  // Round 190: the Speed to 1.4x button sets the playback speed of the open file to 1.4x.
  var lpS14190 = $("lpSpd14Btn"); if (lpS14190) lpS14190.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.4); else v.playbackRate = 1.4; toast(T("Speed") + ": 1.4x", 1000); });
  // Round 191: the Speed to 1.6x button sets the playback speed of the open file to 1.6x.
  var lpS16191 = $("lpSpd16Btn"); if (lpS16191) lpS16191.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.6); else v.playbackRate = 1.6; toast(T("Speed") + ": 1.6x", 1000); });
  // Round 192: the Speed to 1.8x button sets the playback speed of the open file to 1.8x.
  var lpS18192 = $("lpSpd18Btn"); if (lpS18192) lpS18192.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.8); else v.playbackRate = 1.8; toast(T("Speed") + ": 1.8x", 1000); });
  // Round 193: the Speed to 0.9x button sets the playback speed of the open file to 0.9x.
  var lpS09193 = $("lpSpd09Btn"); if (lpS09193) lpS09193.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.9); else v.playbackRate = 0.9; toast(T("Speed") + ": 0.9x", 1000); });
  // Round 194: the Speed to 0.8x button sets the playback speed of the open file to 0.8x.
  var lpS08194 = $("lpSpd08Btn"); if (lpS08194) lpS08194.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.8); else v.playbackRate = 0.8; toast(T("Speed") + ": 0.8x", 1000); });
  // Round 195: the Speed to 0.7x button sets the playback speed of the open file to 0.7x.
  var lpS07195 = $("lpSpd07Btn"); if (lpS07195) lpS07195.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.7); else v.playbackRate = 0.7; toast(T("Speed") + ": 0.7x", 1000); });
  // Round 196: the Speed to 0.6x button sets the playback speed of the open file to 0.6x.
  var lpS06196 = $("lpSpd06Btn"); if (lpS06196) lpS06196.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.6); else v.playbackRate = 0.6; toast(T("Speed") + ": 0.6x", 1000); });
  // Round 197: the Speed to 2.25x button sets the playback speed of the open file to 2.25x.
  var lpS225197 = $("lpSpd225Btn"); if (lpS225197) lpS225197.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.25); else v.playbackRate = 2.25; toast(T("Speed") + ": 2.25x", 1000); });
  // Round 198: the Speed to 2.75x button sets the playback speed of the open file to 2.75x.
  var lpS275198 = $("lpSpd275Btn"); if (lpS275198) lpS275198.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.75); else v.playbackRate = 2.75; toast(T("Speed") + ": 2.75x", 1000); });
  // Round 199: the Speed to 3.5x button sets the playback speed of the open file to 3.5x.
  var lpS35199 = $("lpSpd35Btn"); if (lpS35199) lpS35199.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.5); else v.playbackRate = 3.5; toast(T("Speed") + ": 3.5x", 1000); });
  // Round 200: the Speed to 1.15x button sets the playback speed of the open file to 1.15x.
  var lpS115200 = $("lpSpd115Btn"); if (lpS115200) lpS115200.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.15); else v.playbackRate = 1.15; toast(T("Speed") + ": 1.15x", 1000); });
  // Round 201: the Speed to 1.35x button sets the playback speed of the open file to 1.35x.
  var lpS135201 = $("lpSpd135Btn"); if (lpS135201) lpS135201.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.35); else v.playbackRate = 1.35; toast(T("Speed") + ": 1.35x", 1000); });
  // Round 202: the Speed to 1.65x button sets the playback speed of the open file to 1.65x.
  var lpS165202 = $("lpSpd165Btn"); if (lpS165202) lpS165202.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.65); else v.playbackRate = 1.65; toast(T("Speed") + ": 1.65x", 1000); });
  // Round 203: the Speed to 1.85x button sets the playback speed of the open file to 1.85x.
  var lpS185203 = $("lpSpd185Btn"); if (lpS185203) lpS185203.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.85); else v.playbackRate = 1.85; toast(T("Speed") + ": 1.85x", 1000); });
  // Round 204: the Speed to 0.85x button sets the playback speed of the open file to 0.85x.
  var lpS085204 = $("lpSpd085Btn"); if (lpS085204) lpS085204.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.85); else v.playbackRate = 0.85; toast(T("Speed") + ": 0.85x", 1000); });
  // Round 205: the Speed to 0.95x button sets the playback speed of the open file to 0.95x.
  var lpS095205 = $("lpSpd095Btn"); if (lpS095205) lpS095205.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.95); else v.playbackRate = 0.95; toast(T("Speed") + ": 0.95x", 1000); });
  // Round 206: the Speed to 1.05x button sets the playback speed of the open file to 1.05x.
  var lpS105206 = $("lpSpd105Btn"); if (lpS105206) lpS105206.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.05); else v.playbackRate = 1.05; toast(T("Speed") + ": 1.05x", 1000); });
  // Round 207: the Speed to 0.55x button sets the playback speed of the open file to 0.55x.
  var lpS055207 = $("lpSpd055Btn"); if (lpS055207) lpS055207.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.55); else v.playbackRate = 0.55; toast(T("Speed") + ": 0.55x", 1000); });
  // Round 208: the Speed to 0.45x button sets the playback speed of the open file to 0.45x.
  var lpS045208 = $("lpSpd045Btn"); if (lpS045208) lpS045208.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.45); else v.playbackRate = 0.45; toast(T("Speed") + ": 0.45x", 1000); });
  // Round 209: the Speed to 0.35x button sets the playback speed of the open file to 0.35x.
  var lpS035209 = $("lpSpd035Btn"); if (lpS035209) lpS035209.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.35); else v.playbackRate = 0.35; toast(T("Speed") + ": 0.35x", 1000); });
  // Round 210: the Speed to 2.1x button sets the playback speed of the open file to 2.1x.
  var lpS21210 = $("lpSpd21Btn"); if (lpS21210) lpS21210.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.1); else v.playbackRate = 2.1; toast(T("Speed") + ": 2.1x", 1000); });
  // Round 211: the Speed to 2.2x button sets the playback speed of the open file to 2.2x.
  var lpS22211 = $("lpSpd22Btn"); if (lpS22211) lpS22211.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.2); else v.playbackRate = 2.2; toast(T("Speed") + ": 2.2x", 1000); });
  // Round 212: the Speed to 2.3x button sets the playback speed of the open file to 2.3x.
  var lpS23212 = $("lpSpd23Btn"); if (lpS23212) lpS23212.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.3); else v.playbackRate = 2.3; toast(T("Speed") + ": 2.3x", 1000); });
  // Round 213: the Speed to 2.4x button sets the playback speed of the open file to 2.4x.
  var lpS24213 = $("lpSpd24Btn"); if (lpS24213) lpS24213.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.4); else v.playbackRate = 2.4; toast(T("Speed") + ": 2.4x", 1000); });
  // Round 214: the Speed to 2.6x button sets the playback speed of the open file to 2.6x.
  var lpS26214 = $("lpSpd26Btn"); if (lpS26214) lpS26214.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.6); else v.playbackRate = 2.6; toast(T("Speed") + ": 2.6x", 1000); });
  // Round 215: the Speed to 2.7x button sets the playback speed of the open file to 2.7x.
  var lpS27215 = $("lpSpd27Btn"); if (lpS27215) lpS27215.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.7); else v.playbackRate = 2.7; toast(T("Speed") + ": 2.7x", 1000); });
  // Round 216: the Speed to 2.8x button sets the playback speed of the open file to 2.8x.
  var lpS28216 = $("lpSpd28Btn"); if (lpS28216) lpS28216.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.8); else v.playbackRate = 2.8; toast(T("Speed") + ": 2.8x", 1000); });
  // Round 217: the Speed to 2.9x button sets the playback speed of the open file to 2.9x.
  var lpS29217 = $("lpSpd29Btn"); if (lpS29217) lpS29217.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(2.9); else v.playbackRate = 2.9; toast(T("Speed") + ": 2.9x", 1000); });
  // Round 218: the Speed to 3.1x button sets the playback speed of the open file to 3.1x.
  var lpS31218 = $("lpSpd31Btn"); if (lpS31218) lpS31218.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.1); else v.playbackRate = 3.1; toast(T("Speed") + ": 3.1x", 1000); });
  // Round 219: the Speed to 3.2x button sets the playback speed of the open file to 3.2x.
  var lpS32219 = $("lpSpd32Btn"); if (lpS32219) lpS32219.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.2); else v.playbackRate = 3.2; toast(T("Speed") + ": 3.2x", 1000); });
  // Round 220: the Speed to 3.3x button sets the playback speed of the open file to 3.3x.
  var lpS33220 = $("lpSpd33Btn"); if (lpS33220) lpS33220.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.3); else v.playbackRate = 3.3; toast(T("Speed") + ": 3.3x", 1000); });
  // Round 221: the Speed to 3.6x button sets the playback speed of the open file to 3.6x.
  var lpS36221 = $("lpSpd36Btn"); if (lpS36221) lpS36221.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.6); else v.playbackRate = 3.6; toast(T("Speed") + ": 3.6x", 1000); });
  // Round 222: the Speed to 3.7x button sets the playback speed of the open file to 3.7x.
  var lpS37222 = $("lpSpd37Btn"); if (lpS37222) lpS37222.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.7); else v.playbackRate = 3.7; toast(T("Speed") + ": 3.7x", 1000); });
  // Round 223: the Speed to 3.8x button sets the playback speed of the open file to 3.8x.
  var lpS38223 = $("lpSpd38Btn"); if (lpS38223) lpS38223.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.8); else v.playbackRate = 3.8; toast(T("Speed") + ": 3.8x", 1000); });
  // Round 224: the Speed to 3.9x button sets the playback speed of the open file to 3.9x.
  var lpS39224 = $("lpSpd39Btn"); if (lpS39224) lpS39224.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.9); else v.playbackRate = 3.9; toast(T("Speed") + ": 3.9x", 1000); });
  // Round 225: the Speed to 0.65x button sets the playback speed of the open file to 0.65x.
  var lpS065225 = $("lpSpd065Btn"); if (lpS065225) lpS065225.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.65); else v.playbackRate = 0.65; toast(T("Speed") + ": 0.65x", 1000); });
  // Round 226: the Speed to 1.45x button sets the playback speed of the open file to 1.45x.
  var lpS145226 = $("lpSpd145Btn"); if (lpS145226) lpS145226.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.45); else v.playbackRate = 1.45; toast(T("Speed") + ": 1.45x", 1000); });
  // Round 227: the Speed to 1.55x button sets the playback speed of the open file to 1.55x.
  var lpS155227 = $("lpSpd155Btn"); if (lpS155227) lpS155227.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.55); else v.playbackRate = 1.55; toast(T("Speed") + ": 1.55x", 1000); });
  // Round 228: the Speed to 1.95x button sets the playback speed of the open file to 1.95x.
  var lpS195228 = $("lpSpd195Btn"); if (lpS195228) lpS195228.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(1.95); else v.playbackRate = 1.95; toast(T("Speed") + ": 1.95x", 1000); });
  // Round 229: the Speed to 0.3x button sets the playback speed of the open file to 0.3x.
  var lpS03229 = $("lpSpd03Btn"); if (lpS03229) lpS03229.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.3); else v.playbackRate = 0.3; toast(T("Speed") + ": 0.3x", 1000); });
  // Round 230: the Speed to 0.4x button sets the playback speed of the open file to 0.4x.
  var lpS04230 = $("lpSpd04Btn"); if (lpS04230) lpS04230.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(0.4); else v.playbackRate = 0.4; toast(T("Speed") + ": 0.4x", 1000); });
  // Round 231: the Speed to 3.4x button sets the playback speed of the open file to 3.4x.
  var lpS34231 = $("lpSpd34Btn"); if (lpS34231) lpS34231.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.4); else v.playbackRate = 3.4; toast(T("Speed") + ": 3.4x", 1000); });
  // Round 232: the Speed to 3.45x button sets the playback speed of the open file to 3.45x.
  var lpS345232 = $("lpSpd345Btn"); if (lpS345232) lpS345232.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.45); else v.playbackRate = 3.45; toast(T("Speed") + ": 3.45x", 1000); });
  // Round 233: the Speed to 3.15x button sets the playback speed of the open file to 3.15x.
  var lpS315233 = $("lpSpd315Btn"); if (lpS315233) lpS315233.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.15); else v.playbackRate = 3.15; toast(T("Speed") + ": 3.15x", 1000); });
  // Round 234: the Speed to 3.25x button sets the playback speed of the open file to 3.25x.
  var lpS325234 = $("lpSpd325Btn"); if (lpS325234) lpS325234.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.25); else v.playbackRate = 3.25; toast(T("Speed") + ": 3.25x", 1000); });
  // Round 235: the Speed to 3.55x button sets the playback speed of the open file to 3.55x.
  var lpS355235 = $("lpSpd355Btn"); if (lpS355235) lpS355235.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.55); else v.playbackRate = 3.55; toast(T("Speed") + ": 3.55x", 1000); });
  // Round 236: the Speed to 3.65x button sets the playback speed of the open file to 3.65x.
  var lpS365236 = $("lpSpd365Btn"); if (lpS365236) lpS365236.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.65); else v.playbackRate = 3.65; toast(T("Speed") + ": 3.65x", 1000); });
  // Round 237: the Speed to 3.75x button sets the playback speed of the open file to 3.75x.
  var lpS375237 = $("lpSpd375Btn"); if (lpS375237) lpS375237.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.75); else v.playbackRate = 3.75; toast(T("Speed") + ": 3.75x", 1000); });
  // Round 238: the Speed to 3.85x button sets the playback speed of the open file to 3.85x.
  var lpS385238 = $("lpSpd385Btn"); if (lpS385238) lpS385238.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.85); else v.playbackRate = 3.85; toast(T("Speed") + ": 3.85x", 1000); });
  // Round 239: the Speed to 3.95x button sets the playback speed of the open file to 3.95x.
  var lpS395239 = $("lpSpd395Btn"); if (lpS395239) lpS395239.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; if (window.__vpSetRate3364) window.__vpSetRate3364(3.95); else v.playbackRate = 3.95; toast(T("Speed") + ": 3.95x", 1000); });
  // Round 240: the Back 25 seconds button moves the open file back 25 seconds, stopping at the start.
  var lpBk25240 = $("lpBack25Btn"); if (lpBk25240) lpBk25240.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 25); toast(T("Back {n} seconds").replace("{n}", 25), 1000); });
  // Round 241: the Forward 25 seconds button moves the open file forward 25 seconds, stopping at the end.
  var lpFw25241 = $("lpFwd25Btn"); if (lpFw25241) lpFw25241.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 25); toast(T("Forward {n} seconds").replace("{n}", 25), 1000); });
  // Round 242: the Back 45 seconds button moves the open file back 45 seconds, stopping at the start.
  var lpBk45242 = $("lpBack45Btn"); if (lpBk45242) lpBk45242.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 45); toast(T("Back {n} seconds").replace("{n}", 45), 1000); });
  // Round 243: the Forward 45 seconds button moves the open file forward 45 seconds, stopping at the end.
  var lpFw45243 = $("lpFwd45Btn"); if (lpFw45243) lpFw45243.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 45); toast(T("Forward {n} seconds").replace("{n}", 45), 1000); });
  // Round 244: the Back 90 seconds button moves the open file back 90 seconds, stopping at the start.
  var lpBk90244 = $("lpBack90Btn"); if (lpBk90244) lpBk90244.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 90); toast(T("Back {n} seconds").replace("{n}", 90), 1000); });
  // Round 245: the Forward 90 seconds button moves the open file forward 90 seconds, stopping at the end.
  var lpFw90245 = $("lpFwd90Btn"); if (lpFw90245) lpFw90245.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 90); toast(T("Forward {n} seconds").replace("{n}", 90), 1000); });
  // Round 246: the Back 120 seconds button moves the open file back 120 seconds, stopping at the start.
  var lpBk120246 = $("lpBack120Btn"); if (lpBk120246) lpBk120246.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 120); toast(T("Back {n} seconds").replace("{n}", 120), 1000); });
  // Round 247: the Forward 120 seconds button moves the open file forward 120 seconds, stopping at the end.
  var lpFw120247 = $("lpFwd120Btn"); if (lpFw120247) lpFw120247.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 120); toast(T("Forward {n} seconds").replace("{n}", 120), 1000); });
  // Round 248: the Back 40 seconds button moves the open file back 40 seconds, stopping at the start.
  var lpBk40248 = $("lpBack40Btn"); if (lpBk40248) lpBk40248.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 40); toast(T("Back {n} seconds").replace("{n}", 40), 1000); });
  // Round 249: the Forward 40 seconds button moves the open file forward 40 seconds, stopping at the end.
  var lpFw40249 = $("lpFwd40Btn"); if (lpFw40249) lpFw40249.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 40); toast(T("Forward {n} seconds").replace("{n}", 40), 1000); });
  // Round 250: the Back 35 seconds button moves the open file back 35 seconds, stopping at the start.
  var lpBk35250 = $("lpBack35Btn"); if (lpBk35250) lpBk35250.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 35); toast(T("Back {n} seconds").replace("{n}", 35), 1000); });
  // Round 251: the Forward 35 seconds button moves the open file forward 35 seconds, stopping at the end.
  var lpFw35251 = $("lpFwd35Btn"); if (lpFw35251) lpFw35251.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 35); toast(T("Forward {n} seconds").replace("{n}", 35), 1000); });
  // Round 252: the Back 50 seconds button moves the open file back 50 seconds, stopping at the start.
  var lpBk50252 = $("lpBack50Btn"); if (lpBk50252) lpBk50252.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 50); toast(T("Back {n} seconds").replace("{n}", 50), 1000); });
  // Round 253: the Forward 50 seconds button moves the open file forward 50 seconds, stopping at the end.
  var lpFw50253 = $("lpFwd50Btn"); if (lpFw50253) lpFw50253.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 50); toast(T("Forward {n} seconds").replace("{n}", 50), 1000); });
  // Round 254: the Back 75 seconds button moves the open file back 75 seconds, stopping at the start.
  var lpBk75254 = $("lpBack75Btn"); if (lpBk75254) lpBk75254.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 75); toast(T("Back {n} seconds").replace("{n}", 75), 1000); });
  // Round 255: the Forward 75 seconds button moves the open file forward 75 seconds, stopping at the end.
  var lpFw75255 = $("lpFwd75Btn"); if (lpFw75255) lpFw75255.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 75); toast(T("Forward {n} seconds").replace("{n}", 75), 1000); });
  // Round 256: the Back 8 seconds button moves the open file back 8 seconds, stopping at the start.
  var lpBk8256 = $("lpBack8Btn"); if (lpBk8256) lpBk8256.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 8); toast(T("Back {n} seconds").replace("{n}", 8), 1000); });
  // Round 257: the Back 7 seconds button moves the open file back 7 seconds, stopping at the start.
  var lpBk7257 = $("lpBack7Btn"); if (lpBk7257) lpBk7257.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 7); toast(T("Back {n} seconds").replace("{n}", 7), 1000); });
  // Round 258: the Back 12 seconds button moves the open file back 12 seconds, stopping at the start.
  var lpBk12258 = $("lpBack12Btn"); if (lpBk12258) lpBk12258.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 12); toast(T("Back {n} seconds").replace("{n}", 12), 1000); });
  // Round 259: the Back 6 seconds button moves the open file back 6 seconds, stopping at the start.
  var lpBk6259 = $("lpBack6Btn"); if (lpBk6259) lpBk6259.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 6); toast(T("Back {n} seconds").replace("{n}", 6), 1000); });
  // Round 260: the Back 4 seconds button moves the open file back 4 seconds, stopping at the start.
  var lpBk4260 = $("lpBack4Btn"); if (lpBk4260) lpBk4260.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 4); toast(T("Back {n} seconds").replace("{n}", 4), 1000); });
  // Round 261: the Back 9 seconds button moves the open file back 9 seconds, stopping at the start.
  var lpBk9261 = $("lpBack9Btn"); if (lpBk9261) lpBk9261.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 9); toast(T("Back {n} seconds").replace("{n}", 9), 1000); });
  // Round 262: the Back 11 seconds button moves the open file back 11 seconds, stopping at the start.
  var lpBk11262 = $("lpBack11Btn"); if (lpBk11262) lpBk11262.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 11); toast(T("Back {n} seconds").replace("{n}", 11), 1000); });
  // Round 263: the Back 14 seconds button moves the open file back 14 seconds, stopping at the start.
  var lpBk14263 = $("lpBack14Btn"); if (lpBk14263) lpBk14263.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 14); toast(T("Back {n} seconds").replace("{n}", 14), 1000); });
  // Round 264: the Back 13 seconds button moves the open file back 13 seconds, stopping at the start.
  var lpBk13264 = $("lpBack13Btn"); if (lpBk13264) lpBk13264.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 13); toast(T("Back {n} seconds").replace("{n}", 13), 1000); });
  // Round 265: the Back 16 seconds button moves the open file back 16 seconds, stopping at the start.
  var lpBk16265 = $("lpBack16Btn"); if (lpBk16265) lpBk16265.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 16); toast(T("Back {n} seconds").replace("{n}", 16), 1000); });
  // Round 266: the Back 18 seconds button moves the open file back 18 seconds, stopping at the start.
  var lpBk18266 = $("lpBack18Btn"); if (lpBk18266) lpBk18266.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 18); toast(T("Back {n} seconds").replace("{n}", 18), 1000); });
  // Round 267: the Back 22 seconds button moves the open file back 22 seconds, stopping at the start.
  var lpBk22267 = $("lpBack22Btn"); if (lpBk22267) lpBk22267.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 22); toast(T("Back {n} seconds").replace("{n}", 22), 1000); });
  // Round 268: the Back 28 seconds button moves the open file back 28 seconds, stopping at the start.
  var lpBk28268 = $("lpBack28Btn"); if (lpBk28268) lpBk28268.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 28); toast(T("Back {n} seconds").replace("{n}", 28), 1000); });
  // Round 269: the Back 33 seconds button moves the open file back 33 seconds, stopping at the start.
  var lpBk33269 = $("lpBack33Btn"); if (lpBk33269) lpBk33269.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 33); toast(T("Back {n} seconds").replace("{n}", 33), 1000); });
  // Round 270: the Back 38 seconds button moves the open file back 38 seconds, stopping at the start.
  var lpBk38270 = $("lpBack38Btn"); if (lpBk38270) lpBk38270.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 38); toast(T("Back {n} seconds").replace("{n}", 38), 1000); });
  // Round 271: the Back 42 seconds button moves the open file back 42 seconds, stopping at the start.
  var lpBk42271 = $("lpBack42Btn"); if (lpBk42271) lpBk42271.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 42); toast(T("Back {n} seconds").replace("{n}", 42), 1000); });
  // Round 272: the Back 48 seconds button moves the open file back 48 seconds, stopping at the start.
  var lpBk48272 = $("lpBack48Btn"); if (lpBk48272) lpBk48272.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 48); toast(T("Back {n} seconds").replace("{n}", 48), 1000); });
  // Round 273: the Back 55 seconds button moves the open file back 55 seconds, stopping at the start.
  var lpBk55273 = $("lpBack55Btn"); if (lpBk55273) lpBk55273.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 55); toast(T("Back {n} seconds").replace("{n}", 55), 1000); });
  // Round 274: the Back 65 seconds button moves the open file back 65 seconds, stopping at the start.
  var lpBk65274 = $("lpBack65Btn"); if (lpBk65274) lpBk65274.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 65); toast(T("Back {n} seconds").replace("{n}", 65), 1000); });
  // Round 275: the Back 80 seconds button moves the open file back 80 seconds, stopping at the start.
  var lpBk80275 = $("lpBack80Btn"); if (lpBk80275) lpBk80275.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 80); toast(T("Back {n} seconds").replace("{n}", 80), 1000); });
  // Round 276: the Back 100 seconds button moves the open file back 100 seconds, stopping at the start.
  var lpBk100276 = $("lpBack100Btn"); if (lpBk100276) lpBk100276.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 100); toast(T("Back {n} seconds").replace("{n}", 100), 1000); });
  // Round 277: the Back 150 seconds button moves the open file back 150 seconds, stopping at the start.
  var lpBk150277 = $("lpBack150Btn"); if (lpBk150277) lpBk150277.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 150); toast(T("Back {n} seconds").replace("{n}", 150), 1000); });
  // Round 278: the Back 180 seconds button moves the open file back 180 seconds, stopping at the start.
  var lpBk180278 = $("lpBack180Btn"); if (lpBk180278) lpBk180278.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 180); toast(T("Back {n} seconds").replace("{n}", 180), 1000); });
  // Round 279: the Back 240 seconds button moves the open file back 240 seconds, stopping at the start.
  var lpBk240279 = $("lpBack240Btn"); if (lpBk240279) lpBk240279.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 240); toast(T("Back {n} seconds").replace("{n}", 240), 1000); });
  // Round 280: the Back 300 seconds button moves the open file back 300 seconds, stopping at the start.
  var lpBk300280 = $("lpBack300Btn"); if (lpBk300280) lpBk300280.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 300); toast(T("Back {n} seconds").replace("{n}", 300), 1000); });
  // Round 281: the Back 600 seconds button moves the open file back 600 seconds, stopping at the start.
  var lpBk600281 = $("lpBack600Btn"); if (lpBk600281) lpBk600281.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 600); toast(T("Back {n} seconds").replace("{n}", 600), 1000); });
  // Round 282: the Forward 150 seconds button moves the open file forward 150 seconds, stopping at the end.
  var lpFw150282 = $("lpFwd150Btn"); if (lpFw150282) lpFw150282.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 150); toast(T("Forward {n} seconds").replace("{n}", 150), 1000); });
  // Round 283: the Forward 180 seconds button moves the open file forward 180 seconds, stopping at the end.
  var lpFw180283 = $("lpFwd180Btn"); if (lpFw180283) lpFw180283.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 180); toast(T("Forward {n} seconds").replace("{n}", 180), 1000); });
  // Round 284: the Forward 240 seconds button moves the open file forward 240 seconds, stopping at the end.
  var lpFw240284 = $("lpFwd240Btn"); if (lpFw240284) lpFw240284.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 240); toast(T("Forward {n} seconds").replace("{n}", 240), 1000); });
  // Round 285: the Forward 300 seconds button moves the open file forward 300 seconds, stopping at the end.
  var lpFw300285 = $("lpFwd300Btn"); if (lpFw300285) lpFw300285.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 300); toast(T("Forward {n} seconds").replace("{n}", 300), 1000); });
  // Round 286: the Forward 600 seconds button moves the open file forward 600 seconds, stopping at the end.
  var lpFw600286 = $("lpFwd600Btn"); if (lpFw600286) lpFw600286.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 600); toast(T("Forward {n} seconds").replace("{n}", 600), 1000); });
  // Round 287: the Back 360 seconds button moves the open file back 360 seconds, stopping at the start.
  var lpBk360287 = $("lpBack360Btn"); if (lpBk360287) lpBk360287.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 360); toast(T("Back {n} seconds").replace("{n}", 360), 1000); });
  // Round 288: the Forward 360 seconds button moves the open file forward 360 seconds, stopping at the end.
  var lpFw360288 = $("lpFwd360Btn"); if (lpFw360288) lpFw360288.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 360); toast(T("Forward {n} seconds").replace("{n}", 360), 1000); });
  // Round 289: the Back 420 seconds button moves the open file back 420 seconds, stopping at the start.
  var lpBk420289 = $("lpBack420Btn"); if (lpBk420289) lpBk420289.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 420); toast(T("Back {n} seconds").replace("{n}", 420), 1000); });
  // Round 290: the Forward 420 seconds button moves the open file forward 420 seconds, stopping at the end.
  var lpFw420290 = $("lpFwd420Btn"); if (lpFw420290) lpFw420290.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 420); toast(T("Forward {n} seconds").replace("{n}", 420), 1000); });
  // Round 291: the Back 480 seconds button moves the open file back 480 seconds, stopping at the start.
  var lpBk480291 = $("lpBack480Btn"); if (lpBk480291) lpBk480291.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 480); toast(T("Back {n} seconds").replace("{n}", 480), 1000); });
  // Round 292: the Forward 480 seconds button moves the open file forward 480 seconds, stopping at the end.
  var lpFw480292 = $("lpFwd480Btn"); if (lpFw480292) lpFw480292.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 480); toast(T("Forward {n} seconds").replace("{n}", 480), 1000); });
  // Round 293: the Back 540 seconds button moves the open file back 540 seconds, stopping at the start.
  var lpBk540293 = $("lpBack540Btn"); if (lpBk540293) lpBk540293.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 540); toast(T("Back {n} seconds").replace("{n}", 540), 1000); });
  // Round 294: the Forward 540 seconds button moves the open file forward 540 seconds, stopping at the end.
  var lpFw540294 = $("lpFwd540Btn"); if (lpFw540294) lpFw540294.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 540); toast(T("Forward {n} seconds").replace("{n}", 540), 1000); });
  // Round 295: the Back 660 seconds button moves the open file back 660 seconds, stopping at the start.
  var lpBk660295 = $("lpBack660Btn"); if (lpBk660295) lpBk660295.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 660); toast(T("Back {n} seconds").replace("{n}", 660), 1000); });
  // Round 296: the Forward 660 seconds button moves the open file forward 660 seconds, stopping at the end.
  var lpFw660296 = $("lpFwd660Btn"); if (lpFw660296) lpFw660296.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 660); toast(T("Forward {n} seconds").replace("{n}", 660), 1000); });
  // Round 297: the Back 720 seconds button moves the open file back 720 seconds, stopping at the start.
  var lpBk720297 = $("lpBack720Btn"); if (lpBk720297) lpBk720297.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 720); toast(T("Back {n} seconds").replace("{n}", 720), 1000); });
  // Round 298: the Forward 720 seconds button moves the open file forward 720 seconds, stopping at the end.
  var lpFw720298 = $("lpFwd720Btn"); if (lpFw720298) lpFw720298.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 720); toast(T("Forward {n} seconds").replace("{n}", 720), 1000); });
  // Round 299: the Back 780 seconds button moves the open file back 780 seconds, stopping at the start.
  var lpBk780299 = $("lpBack780Btn"); if (lpBk780299) lpBk780299.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 780); toast(T("Back {n} seconds").replace("{n}", 780), 1000); });
  // Round 300: the Forward 780 seconds button moves the open file forward 780 seconds, stopping at the end.
  var lpFw780300 = $("lpFwd780Btn"); if (lpFw780300) lpFw780300.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 780); toast(T("Forward {n} seconds").replace("{n}", 780), 1000); });
  // Round 301: the Back 840 seconds button moves the open file back 840 seconds, stopping at the start.
  var lpBk840301 = $("lpBack840Btn"); if (lpBk840301) lpBk840301.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 840); toast(T("Back {n} seconds").replace("{n}", 840), 1000); });
  // Round 302: the Forward 840 seconds button moves the open file forward 840 seconds, stopping at the end.
  var lpFw840302 = $("lpFwd840Btn"); if (lpFw840302) lpFw840302.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 840); toast(T("Forward {n} seconds").replace("{n}", 840), 1000); });
  // Round 303: the Back 900 seconds button moves the open file back 900 seconds, stopping at the start.
  var lpBk900303 = $("lpBack900Btn"); if (lpBk900303) lpBk900303.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 900); toast(T("Back {n} seconds").replace("{n}", 900), 1000); });
  // Round 304: the Forward 900 seconds button moves the open file forward 900 seconds, stopping at the end.
  var lpFw900304 = $("lpFwd900Btn"); if (lpFw900304) lpFw900304.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 900); toast(T("Forward {n} seconds").replace("{n}", 900), 1000); });
  // Round 305: the Back 960 seconds button moves the open file back 960 seconds, stopping at the start.
  var lpBk960305 = $("lpBack960Btn"); if (lpBk960305) lpBk960305.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 960); toast(T("Back {n} seconds").replace("{n}", 960), 1000); });
  // Round 306: the Forward 960 seconds button moves the open file forward 960 seconds, stopping at the end.
  var lpFw960306 = $("lpFwd960Btn"); if (lpFw960306) lpFw960306.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 960); toast(T("Forward {n} seconds").replace("{n}", 960), 1000); });
  // Round 307: the Back 1200 seconds button moves the open file back 1200 seconds, stopping at the start.
  var lpBk1200307 = $("lpBack1200Btn"); if (lpBk1200307) lpBk1200307.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 1200); toast(T("Back {n} seconds").replace("{n}", 1200), 1000); });
  // Round 308: the Forward 1200 seconds button moves the open file forward 1200 seconds, stopping at the end.
  var lpFw1200308 = $("lpFwd1200Btn"); if (lpFw1200308) lpFw1200308.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 1200); toast(T("Forward {n} seconds").replace("{n}", 1200), 1000); });
  // Round 309: the Back 1500 seconds button moves the open file back 1500 seconds, stopping at the start.
  var lpBk1500309 = $("lpBack1500Btn"); if (lpBk1500309) lpBk1500309.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 1500); toast(T("Back {n} seconds").replace("{n}", 1500), 1000); });
  // Round 310: the Forward 1500 seconds button moves the open file forward 1500 seconds, stopping at the end.
  var lpFw1500310 = $("lpFwd1500Btn"); if (lpFw1500310) lpFw1500310.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 1500); toast(T("Forward {n} seconds").replace("{n}", 1500), 1000); });
  // Round 311: the Back 1800 seconds button moves the open file back 1800 seconds, stopping at the start.
  var lpBk1800311 = $("lpBack1800Btn"); if (lpBk1800311) lpBk1800311.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 1800); toast(T("Back {n} seconds").replace("{n}", 1800), 1000); });
  // Round 312: the Forward 1800 seconds button moves the open file forward 1800 seconds, stopping at the end.
  var lpFw1800312 = $("lpFwd1800Btn"); if (lpFw1800312) lpFw1800312.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 1800); toast(T("Forward {n} seconds").replace("{n}", 1800), 1000); });
  // Round 313: the Back 2400 seconds button moves the open file back 2400 seconds, stopping at the start.
  var lpBk2400313 = $("lpBack2400Btn"); if (lpBk2400313) lpBk2400313.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 2400); toast(T("Back {n} seconds").replace("{n}", 2400), 1000); });
  // Round 314: the Forward 2400 seconds button moves the open file forward 2400 seconds, stopping at the end.
  var lpFw2400314 = $("lpFwd2400Btn"); if (lpFw2400314) lpFw2400314.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 2400); toast(T("Forward {n} seconds").replace("{n}", 2400), 1000); });
  // Round 315: the Back 3000 seconds button moves the open file back 3000 seconds, stopping at the start.
  var lpBk3000315 = $("lpBack3000Btn"); if (lpBk3000315) lpBk3000315.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 3000); toast(T("Back {n} seconds").replace("{n}", 3000), 1000); });
  // Round 316: the Forward 3000 seconds button moves the open file forward 3000 seconds, stopping at the end.
  var lpFw3000316 = $("lpFwd3000Btn"); if (lpFw3000316) lpFw3000316.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 3000); toast(T("Forward {n} seconds").replace("{n}", 3000), 1000); });
  // Round 317: the Back 3600 seconds button moves the open file back 3600 seconds, stopping at the start.
  var lpBk3600317 = $("lpBack3600Btn"); if (lpBk3600317) lpBk3600317.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 3600); toast(T("Back {n} seconds").replace("{n}", 3600), 1000); });
  // Round 318: the Forward 3600 seconds button moves the open file forward 3600 seconds, stopping at the end.
  var lpFw3600318 = $("lpFwd3600Btn"); if (lpFw3600318) lpFw3600318.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 3600); toast(T("Forward {n} seconds").replace("{n}", 3600), 1000); });
  // Round 319: the Back 4200 seconds button moves the open file back 4200 seconds, stopping at the start.
  var lpBk4200319 = $("lpBack4200Btn"); if (lpBk4200319) lpBk4200319.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 4200); toast(T("Back {n} seconds").replace("{n}", 4200), 1000); });
  // Round 320: the Forward 4200 seconds button moves the open file forward 4200 seconds, stopping at the end.
  var lpFw4200320 = $("lpFwd4200Btn"); if (lpFw4200320) lpFw4200320.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 4200); toast(T("Forward {n} seconds").replace("{n}", 4200), 1000); });
  // Round 321: the Back 4800 seconds button moves the open file back 4800 seconds, stopping at the start.
  var lpBk4800321 = $("lpBack4800Btn"); if (lpBk4800321) lpBk4800321.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 4800); toast(T("Back {n} seconds").replace("{n}", 4800), 1000); });
  // Round 322: the Forward 4800 seconds button moves the open file forward 4800 seconds, stopping at the end.
  var lpFw4800322 = $("lpFwd4800Btn"); if (lpFw4800322) lpFw4800322.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 4800); toast(T("Forward {n} seconds").replace("{n}", 4800), 1000); });
  // Round 323: the Back 5400 seconds button moves the open file back 5400 seconds, stopping at the start.
  var lpBk5400323 = $("lpBack5400Btn"); if (lpBk5400323) lpBk5400323.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 5400); toast(T("Back {n} seconds").replace("{n}", 5400), 1000); });
  // Round 324: the Forward 5400 seconds button moves the open file forward 5400 seconds, stopping at the end.
  var lpFw5400324 = $("lpFwd5400Btn"); if (lpFw5400324) lpFw5400324.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 5400); toast(T("Forward {n} seconds").replace("{n}", 5400), 1000); });
  // Round 325: the Back 6000 seconds button moves the open file back 6000 seconds, stopping at the start.
  var lpBk6000325 = $("lpBack6000Btn"); if (lpBk6000325) lpBk6000325.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.max(0, v.currentTime - 6000); toast(T("Back {n} seconds").replace("{n}", 6000), 1000); });
  // Round 326: the Forward 6000 seconds button moves the open file forward 6000 seconds, stopping at the end.
  var lpFw6000326 = $("lpFwd6000Btn"); if (lpFw6000326) lpFw6000326.addEventListener("click", function () { var v = $("lpVideo"); if (!v) return; v.currentTime = Math.min(v.duration || 0, (v.currentTime || 0) + 6000); toast(T("Forward {n} seconds").replace("{n}", 6000), 1000); });
  // Round 5901 fix (w2): this status line was written once in whatever language was live at
  // that moment, so loading a subtitle file and then switching to Hindi or Gujarati left
  // "Subtitles loaded: <file>" in English while every chip around it was translated. The
  // message is now remembered as a kind plus the file name and rebuilt on a language switch.
  var subNote443 = null;
  // Round 9225 (w2): a file can load perfectly and still hold lines that can never show - one that starts after
  // the video ends, or one that ends before it starts. The line said "Subtitles loaded" and nothing else, so the
  // missing caption looked like a fault in the app rather than a fault in the file. The counts come from the cues
  // the browser actually holds, which is the set that can be drawn.
  function paintSubNote443() {
    if (!subMsg) return;
    if (!subNote443) { subMsg.textContent = subNone13997(); return; }
    var ex = subNote443.extra || {};
    // Round 9256 (w2): the own-subtitle row says how many lines a file brought ("Subtitles loaded: x.vtt (2 lines)")
    // and this row never did, so the same file told a person two different things depending on which row loaded it.
    // The count is known once the browser has parsed the cues, which is also when the shape counts are worked out.
    var line = subNote443.kind === "loaded"
      ? (typeof ex.n === "number" && window.__vpLoadedLine9152 ? window.__vpLoadedLine9152(subNote443.name, ex.n) : T("Subtitles loaded: ") + subNote443.name)
      : T(subNote443.kind);
    if (ex.past) line += " " + window.__vpCountLine("1 line starts after the video ends.", "{n} lines start after the video ends.", ex.past, { n: ex.past });
    if (ex.back) line += " " + window.__vpCountLine("1 line ends before it starts.", "{n} lines end before they start.", ex.back, { n: ex.back });
    if (ex.zero) line += " " + window.__vpCountLine("1 line has no length.", "{n} lines have no length.", ex.zero, { n: ex.zero });
    // Round 9692 (w2): a file can arrive while the captions are off, and then the row said "Subtitles loaded" and the
    // screen showed nothing - it read as if the pick had failed. The file is loaded and the captions are off because
    // that is what the person chose; the row says so and names the chip that turns them back on.
    if (subNote443.kind === "loaded" && window.__vpSubHidden5957 && window.__vpSubHidden5957()) line += " " + T("Captions are off. The Subtitles chip turns them back on.");
    if (ex.blank) line += " " + window.__vpCountLine("1 line has no text.", "{n} lines have no text.", ex.blank, { n: ex.blank });
    // Round 12950 (w11): the count above is the cues the browser kept, and on a file with unreadable timing lines that is
    // not the number of lines the file had. The row names the difference in the own row's words.
    if (ex.badTime) line += " " + window.__vpCountLine("1 line had a timing that could not be read.", "{n} lines had a timing that could not be read.", ex.badTime, { n: ex.badTime });
    // Round 16980 (w2): the same rule one format over. An .lrc line with no stamp is not a caption this row can show, and
    // the converter dropped it in silence - measured with a three-line file holding one untimed line, the row read
    // "Subtitles loaded: mixed.lrc (2 lines)" and said nothing about the third. The own-subtitle row has named exactly
    // this since round 16974; the row beside it now says the same words.
    if (ex.noTime) line += " " + window.__vpCountLine("1 line had no timing and was left out.", "{n} lines had no timing and were left out.", ex.noTime, { n: ex.noTime });
    subMsg.textContent = line;
  }
  // Round 13997: a local file with no subtitle tracks hid the Subtitles toggle and left this row empty, so the row said
  // nothing at all - the person looked for a control that was not there and the app was silent about it. The row now says
  // why, and names the button that fixes it (the subtitle file button sits in the same row).
  function subNone13997() {
    if (!vid || !vid.currentSrc || !/^(blob:|file:)/.test(vid.currentSrc)) return "";
    if ((vid.textTracks ? vid.textTracks.length : 0) || subTrack || subUrl) return "";
    return T("This file has no subtitles. Load a subtitle file with the button below.");
  }
  // Round 13997: the quality card stayed on screen for a local file, where none of its choices can do anything - the other
  // half of the same lie. It steps aside for the file and its line takes its place; a YouTube video brings it back.
  window.__vpNoSubs13997 = subNone13997;
  function paintLocalCards13997() {
    var local = !!(vid && vid.currentSrc && /^(blob:|file:)/.test(vid.currentSrc));
    var card = document.getElementById("ctl-quality"), note = document.getElementById("qlLocalNote");
    if (card) card.hidden = local;
    if (note) { note.hidden = !local; note.textContent = T("Quality choices are only for YouTube videos."); }
    paintSubNote443();
  }
  vid.addEventListener("loadedmetadata", paintLocalCards13997);
  vid.addEventListener("emptied", paintLocalCards13997);
  // Round 14328 (w16): the note's sentence is markup, so a language switch while the note is showing has to repaint it.
  (window.__relang = window.__relang || []).push(function () { try { paintLocalCards13997(); } catch (e) {} });
  function setSubNote443(kind, name, extra) { subNote443 = kind ? { kind: kind, name: name || "", extra: extra || null } : null; paintSubNote443(); }
  (window.__relang = window.__relang || []).push(paintSubNote443);
  // Round 5956 fix (w2): "Subtitles off" does not hide the track, it throws the picked file away -
  // the button disappears and there is no way back except picking the same file again. The line it
  // left said "Subtitles turned off.", which reads like a toggle, so the way back went unsaid.
  function subTogglePaint() {
    // Round 5958 new (w2): hiding the captions is no longer a way to get rid of the file, so a chip
    // that does throw it away sits beside them - it shows while a file is loaded and says what it did.
    if (subRm5958) { subRm5958.hidden = !subTrack; subRm5958.textContent = T("Remove subtitle file"); }
    if (!subOff) return;
    if (!subTrack) { subOff.hidden = true; return; }
    subOff.hidden = false;
    subOff.textContent = subHidden ? T("Subtitles: off") : T("Subtitles: on");
    subOff.setAttribute("aria-pressed", subHidden ? "false" : "true");
    // Round 9429 (w2), overturning round 5964: this chip said what the next tap would do ("Subtitles off"
    // while the captions were on), and 5964 therefore took aria-pressed off it so a screen reader would not
    // read "Subtitles off, pressed". That reasoning weighed consistency inside this one chip and missed what
    // the person reads: someone watching captions who sees "Subtitles off" reads it as a fact about the app,
    // not as an instruction - and the own-subtitle chip beside it and the CC chip both name the state. All
    // three describe state now, and because a control that shows its state must say so to a screen reader,
    // aria-pressed is back. Do not flip this back to the action without answering that: the action reading
    // is only safe when it is the only reading, and here two neighbours read as state.
  }
  (window.__relang = window.__relang || []).push(subTogglePaint);
  // The C key flips every track by hand, so it goes through this chip while a picked subtitle file is
  // loaded - otherwise the chip's words and the captions on screen could disagree.
  window.__vpSubToggle5957 = function () { if (subOff && subTrack && !subOff.hidden) { subOff.click(); return true; } return false; };
  window.__vpSubHidden5957 = function () { return subHidden; };
  // Round 5961 new (w2): the "Subtitles off" chip changed meaning - it hides the captions now instead
  // of dropping the file, and a "Remove subtitle file" chip does the discarding. A reader who learned
  // the old meaning has to hear about it, so the pair is announced through the card's own helper.
  // The card announces late additions on staggered timers and keeps only ten rows, so this one takes a
  // slot after the first burst instead of at parse time, where it would be trimmed out unseen.
  setTimeout(function () { if (window.__vpWnew283) window.__vpWnew283("Subtitles on / off and Remove", "#lpSubBtn"); }, 6100);
  if (subRm5958) subRm5958.addEventListener("click", function () {
    if (!subTrack) return;
    // Round 5962 fix (w2): this chip hides itself when it does its job, and a button that hides
    // itself drops the keyboard user back to the top of the page - the next Tab started again from
    // the browser chrome instead of from the Subtitles row they were working in. Focus goes to the
    // Load chip that replaces it, which is the control they need next anyway.
    var hadFocus5962 = document.activeElement === subRm5958;
    // Round 9233 (w2): this chip threw the file away and told the person to pick it again - a browse for something
    // they had already chosen. The note now offers it back, the same way a replaced file is offered back.
    var text9233 = subText9232, name9233 = subName9232, hiddenWas9233 = subHidden;
    clearSub();
    setSubNote443("Subtitles removed.");
    if (window.toastUndo) window.toastUndo(T("Subtitles removed."), function () { window.__vpRestoreTrack9232(text9233, name9233, hiddenWas9233); }, T("Track subtitles restored"));
    if (hadFocus5962 && subBtn && !subBtn.hidden) { try { subBtn.focus(); } catch (e) {} }
  });
  if (subOff) subOff.addEventListener("click", function () {
    if (!subTrack) return;
    subHidden = !subHidden;
    try { if (subTrack.track) subTrack.track.mode = subHidden ? "hidden" : "showing"; } catch (e) {}
    subTogglePaint();
    // Round 8211 fix (w2): the search line above the row says when the captions are off, but it
    // only wrote that when the search ran - so hiding them with this chip left it saying "1 match -
    // Enter jumps to the next one" over a blank screen until the person retyped. The line follows
    // the captions now. The C key comes through this chip too, so it gets the same answer.
    if (window.__vpSubSearchRefresh8207) window.__vpSubSearchRefresh8207();
    setSubNote443(subHidden ? "Subtitles turned off." : "Subtitles turned on.");
    // The C key runs through this chip, so the short note it used to show lives here now - a tap
    // gets the same answer as the key.
    toast(subHidden ? T("Subtitles off") : T("Subtitles on"), 1500, { kind: "subtoggle" });
  });
  // Round 9413 (w2): "copy subtitles" found nothing in the feature finder because there was nothing to
  // find - no control in the app copied caption text, so no row could lead to one. This chip copies the
  // line the browser is drawing at this moment, read from the same <track> the captions come from, and
  // says on its own face what it copies: one line, not the whole subtitle file. Subtitles off, a gap
  // between lines and no file loaded each answer for themselves instead of copying nothing quietly.
  // The two sentences this chip says when there is nothing to copy are the ones the own-subtitle row's
  // "Copy line" chip has said since round 316 - one condition, one sentence, and the older chip was there
  // first. Do not give this chip its own wording for them.
  if (window.vpTrAdd) window.vpTrAdd({
    "Copy caption on screen": ["स्क्रीन पर दिख रहा कैप्शन कॉपी करें", "સ્ક્રીન પર દેખાતું કૅપ્શન કૉપિ કરો"],
    "Copy the caption line the video is showing right now - one line, not the whole subtitle file.": ["वीडियो पर अभी जो कैप्शन लाइन दिख रही है उसे कॉपी करें - एक लाइन, पूरी सबटाइटल फ़ाइल नहीं.", "વિડિયો પર અત્યારે જે કૅપ્શન લાઇન દેખાય છે તે કૉપિ કરો - એક લાઇન, આખી સબટાઇટલ ફાઇલ નહીં."]
  });
  (function () {
    var panelSizes = document.getElementById("lpSubSizes"), videoEl = document.getElementById("lpVideo");
    if (!panelSizes || !panelSizes.parentNode) return;
    var row = document.createElement("div"); row.className = "row"; row.id = "lpSubCopyRow9412";
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "chip"; btn.id = "lpSubCopy9412";
    row.appendChild(btn);
    var hint8205 = document.getElementById("lpSubSizeHint8205");
    var anchor9412 = (hint8205 && hint8205.parentNode) ? hint8205 : panelSizes;
    anchor9412.parentNode.insertBefore(row, anchor9412.nextSibling);
    // What is on screen, from the track the browser is drawing: the cue whose start and end hold the
    // current time. A hidden or disabled track draws nothing, so nothing is copied from it.
    function line9412() {
      if (!videoEl || !(videoEl.currentSrc || videoEl.src)) return { state: "novideo" };
      /* A device file with its own subtitle file (#subFile314) draws the line in #subOv314 and adds no TextTrack,
         so this function found no cues and the chip answered "Load a subtitle file first." with that line on screen.
         The caption on screen is what the chip promises to copy, whichever of the two loaders put it there. */
      var ownOv9412 = document.getElementById("subOv314");
      if (ownOv9412 && !ownOv9412.hidden && ownOv9412.getClientRects().length) {
        var ownLine9412 = String(ownOv9412.textContent || "").replace(/\s+/g, " ").trim();
        if (ownLine9412) return { state: "ok", text: ownLine9412 };
      }
      var tt = subTrack && subTrack.track;
      if (!tt || !tt.cues || !tt.cues.length) return { state: "nocues" };
      if (subHidden || tt.mode === "disabled" || tt.mode === "hidden") return { state: "hidden" };
      var t = videoEl.currentTime || 0, out = [];
      for (var i = 0; i < tt.cues.length; i++) {
        var c = tt.cues[i];
        if (!c || !(c.startTime <= t && t < c.endTime)) continue;
        var line = String(c.text || "").replace(/\s+/g, " ").trim();
        if (line && out.indexOf(line) < 0) out.push(line);
      }
      return out.length ? { state: "ok", text: out.join("\n") } : { state: "none" };
    }
    window.__vpSubLine9412 = line9412;
    function paint9412() {
      btn.textContent = T("Copy caption on screen");
      btn.setAttribute("aria-label", T("Copy the caption line the video is showing right now - one line, not the whole subtitle file."));
    }
    (window.__relang = window.__relang || []).push(paint9412);
    paint9412();
    btn.addEventListener("click", function () {
      var r = line9412();
      if (r.state === "ok") {
        var shown = r.text.length > 60 ? r.text.slice(0, 57) + "..." : r.text;
        if (window.vpCopySay) window.vpCopySay(r.text, shown, 2200);
        else toast(r.text, 2200);
        return;
      }
      if (r.state === "novideo" || r.state === "nocues") { window.toastFail9064(T("Load a subtitle file first."), 2200); return; }
      toast(T("No subtitle line on screen right now."), 2200);
    });
  })();
  // Round 9416 (w2): "subtitles not showing" is a person with a problem, not a person looking for a switch,
  // and the finder had no row for it - both phrases returned nothing. One row answers it now. It names the
  // state the app can actually see - a file loaded with subtitles switched off, no file loaded at all, or a
  // YouTube video whose own captions this app has no way to see - instead of sending them to one of two
  // switches to guess between. Where it cannot tell, it says that rather than picking.
  if (window.vpTrAdd) window.vpTrAdd({
    "Subtitles not showing": ["सबटाइटल नहीं दिख रहे", "સબટાઇટલ દેખાતા નથી"],
    "A subtitle file is loaded, but subtitles are switched off. Turn them back on to see them.": ["सबटाइटल फ़ाइल लोड है, पर सबटाइटल बंद हैं. दिखाने के लिए उन्हें फिर चालू करें.", "સબટાઇટલ ફાઇલ લોડ છે, પણ સબટાઇટલ બંધ છે. દેખાડવા માટે તેમને ફરી ચાલુ કરો."],
    "Your own subtitle file is loaded, but own subtitles are switched off. Turn them back on to see them.": ["आपकी अपनी सबटाइटल फ़ाइल लोड है, पर अपने सबटाइटल बंद हैं. दिखाने के लिए उन्हें फिर चालू करें.", "તમારી પોતાની સબટાઇટલ ફાઇલ લોડ છે, પણ પોતાના સબટાઇટલ બંધ છે. દેખાડવા માટે તેમને ફરી ચાલુ કરો."],
    "Subtitles are on and the file is loaded. If the screen is blank, this part of the video has no line in the file.": ["सबटाइटल चालू हैं और फ़ाइल लोड है. अगर स्क्रीन खाली है, तो वीडियो के इस हिस्से की कोई लाइन फ़ाइल में नहीं है.", "સબટાઇટલ ચાલુ છે અને ફાઇલ લોડ છે. જો સ્ક્રીન કોરી હોય, તો વિડિયોના આ ભાગની કોઈ લાઇન ફાઇલમાં નથી."],
    "No subtitle file is loaded for this file. Load one, and its lines appear over the video.": ["इस फ़ाइल के लिए कोई सबटाइटल फ़ाइल लोड नहीं है. एक लोड करें, उसकी लाइनें वीडियो पर दिखेंगी.", "આ ફાઇલ માટે કોઈ સબટાઇટલ ફાઇલ લોડ નથી. એક લોડ કરો, તેની લાઇનો વિડિયો પર દેખાશે."],
    "No subtitle file is loaded here, and this app cannot see whether the video has captions of its own. Turn CC on and check.": ["यहां कोई सबटाइटल फ़ाइल लोड नहीं है, और यह ऐप नहीं देख सकता कि वीडियो के अपने कैप्शन हैं या नहीं. CC चालू करके देखें.", "અહીં કોઈ સબટાઇટલ ફાઇલ લોડ નથી, અને આ એપ જોઈ શકતી નથી કે વિડિયોના પોતાના કૅપ્શન છે કે નહીં. CC ચાલુ કરીને જુઓ."]
  });
  window.__vpSubWhy9416 = function () {
    // A note that says nothing is wrong should not hold the screen: the two "on and loaded" answers live 3000 ms,
    // and every answer here is a toast, so it clears itself and a tap dismisses it early.
    var say = function (k, ms) { toast(T(k), ms || 4600); };
    var v = document.getElementById("lpVideo");
    var localOpen = !!(v && (v.currentSrc || v.src));
    var hasTrack = !!(v && v.querySelector("track"));
    var ownLoaded = !!(window.__vpOwnLoaded8205 && window.__vpOwnLoaded8205());
    var ownShown = !(window.__vpOwnShown314 && window.__vpOwnShown314() === false);
    var ytOpen = !!document.querySelector('iframe[src*="youtube"]');
    if (hasTrack) {
      if (window.__vpSubHidden5957 && window.__vpSubHidden5957()) return say("A subtitle file is loaded, but subtitles are switched off. Turn them back on to see them.");
      return say("Subtitles are on and the file is loaded. If the screen is blank, this part of the video has no line in the file.", 3000);
    }
    if (ownLoaded) {
      if (!ownShown) return say("Your own subtitle file is loaded, but own subtitles are switched off. Turn them back on to see them.");
      return say("Subtitles are on and the file is loaded. If the screen is blank, this part of the video has no line in the file.", 3000);
    }
    if (localOpen) return say("No subtitle file is loaded for this file. Load one, and its lines appear over the video.");
    if (ytOpen) return say("No subtitle file is loaded here, and this app cannot see whether the video has captions of its own. Turn CC on and check.");
    return say("Load a video first, then add its subtitles.");
  };
  // Round 9424 (w2): "captions too small" is a person saying the text is hard to read, and it returned no rows at
  // all. Two size controls can be the answer - the size of a subtitle file's line, and the size of the video's own
  // captions - so one row reads which of them is on screen and names it, the same way the "not showing" row above
  // does, instead of offering both and making the person guess. When an own subtitle file is on screen over the
  // video's captions, the row says which of the two is the one they are looking at.
  if (window.vpTrAdd) window.vpTrAdd({
    "Captions too small": ["कैप्शन बहुत छोटे हैं", "કૅપ્શન બહુ નાના છે"],
    "The subtitles here are the file you loaded. Subtitle size in the Subtitles panel sets how big they are.": ["यहां सबटाइटल आपकी लोड की फ़ाइल के हैं. सबटाइटल पैनल में सबटाइटल का आकार तय करता है कि वे कितने बड़े दिखें.", "અહીં સબટાઇટલ તમારી લોડ કરેલી ફાઇલના છે. સબટાઇટલ પેનલમાં સબટાઇટલનું સાઇઝ નક્કી કરે છે કે તે કેટલા મોટા દેખાય."],
    "Your own subtitle file is on screen over the video's captions. Own subtitle size sets how big that line is.": ["वीडियो के कैप्शन के ऊपर आपकी अपनी सबटाइटल फ़ाइल दिख रही है. अपने सबटाइटल का आकार उस लाइन का आकार तय करता है.", "વિડિયોના કૅપ્શનની ઉપર તમારી પોતાની સબટાઇટલ ફાઇલ દેખાય છે. પોતાના સબટાઇટલનું સાઇઝ એ લાઇનનું સાઇઝ નક્કી કરે છે."],
    "Your own subtitle file is showing. Own subtitle size sets how big its line is.": ["आपकी अपनी सबटाइटल फ़ाइल दिख रही है. अपने सबटाइटल का आकार उसकी लाइन का आकार तय करता है.", "તમારી પોતાની સબટાઇટલ ફાઇલ દેખાય છે. પોતાના સબટાઇટલનું સાઇઝ તેની લાઇનનું સાઇઝ નક્કી કરે છે."],
    "The video's own captions are showing. Caption size sets how big they are.": ["वीडियो के अपने कैप्शन दिख रहे हैं. कैप्शन का आकार तय करता है कि वे कितने बड़े दिखें.", "વિડિયોના પોતાના કૅપ્શન દેખાય છે. કૅપ્શનનું સાઇઝ નક્કી કરે છે કે તે કેટલા મોટા દેખાય."],
    "Nothing is on screen to size yet. Turn CC on for the video's own captions, or load a subtitle file.": ["अभी स्क्रीन पर आकार देने के लिए कुछ नहीं है. वीडियो के अपने कैप्शन के लिए CC चालू करें, या सबटाइटल फ़ाइल लोड करें.", "અત્યારે સ્ક્રીન પર સાઇઝ આપવા માટે કંઈ નથી. વિડિયોના પોતાના કૅપ્શન માટે CC ચાલુ કરો, અથવા સબટાઇટલ ફાઇલ લોડ કરો."]
  });
  window.__vpSizeWhy9424 = function () {
    var say = function (k) { toast(T(k), 4600); };
    var v = document.getElementById("lpVideo");
    var hasTrack = !!(v && v.querySelector("track"));
    var ownLoaded = !!(window.__vpOwnLoaded8205 && window.__vpOwnLoaded8205());
    var ownShown = !(window.__vpOwnShown314 && window.__vpOwnShown314() === false);
    var ccBtn = document.getElementById("ccBtn");
    var ccOn = !!(ccBtn && ccBtn.getAttribute("aria-pressed") === "true");
    if (hasTrack) return say("The subtitles here are the file you loaded. Subtitle size in the Subtitles panel sets how big they are.");
    if (ownLoaded && ownShown && ccOn) return say("Your own subtitle file is on screen over the video's captions. Own subtitle size sets how big that line is.");
    if (ownLoaded && ownShown) return say("Your own subtitle file is showing. Own subtitle size sets how big its line is.");
    if (ccOn) return say("The video's own captions are showing. Caption size sets how big they are.");
    return say("Nothing is on screen to size yet. Turn CC on for the video's own captions, or load a subtitle file.");
  };
  if (subFile) subFile.addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = "";
    if (!f) return;
    // Round 9692 (w2): the off choice is read here, before clearSub() resets it, so a file picked while the captions
    // are off keeps them off instead of turning them back on behind the person's back.
    var keepHidden9692 = subHidden;
    cancelSubRead443();
    // Round 5902 fix (w2): a subtitle file picked before any video was open was dropped
    // without a word - no message, no track, and the pick was gone. It now says what to do.
    if (!vid || !(vid.currentSrc || vid.src)) { setSubNote443("Load a video first, then add its subtitles."); return; }
    if (f.size > 2 * 1024 * 1024) { setSubNote443("That subtitle file is too large (over 2 MB)."); return; }
    var rd = new FileReader(), sourceAtRead = curUrl, versionAtRead443 = subReadVersion443;
    subReader443 = rd;
    function stillCurrent443() { return subReader443 === rd && versionAtRead443 === subReadVersion443 && !!curUrl && curUrl === sourceAtRead; }
    rd.onload = function () {
      if (!stillCurrent443()) return;
      subReader443 = null;
      var subRaw12950 = subDecode(rd.result);
      var badTiming12950 = window.__vpBadTimingLines12950 ? window.__vpBadTimingLines12950(subRaw12950) : 0;
      // Round 16980 (w2): an .lrc file's lines that carry no stamp at all. srtToVtt hands .lrc to lrcToVtt, which keeps
      // only the stamped lines; nothing counted the rest, so the row's count was the cues and the missing line went
      // unmentioned. Only for an .lrc (no arrow line, a stamp on some line) - a .srt's stray text is a different rule.
      var noTiming16980 = 0;
      if (subRaw12950.indexOf("-->") < 0 && /^\s*\[\d+:\d+(?:[.:]\d+)?\]/m.test(subRaw12950)) {
        subRaw12950.replace(/<\d+:\d+(?:[.:]\d+)?>/g, "").split("\n").forEach(function (row) {
          var t = row.trim();
          if (!t || /^\[[a-z]+:/i.test(t)) return;                    // blank, or a tag such as [ar:] / [offset:]
          var m = /^\s*((?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+)(.*)$/.exec(row);
          if (!m || !m[2].trim()) noTiming16980++;
        });
      }
      var vtt = srtToVtt(subRaw12950);
      // Round 9364 (w2): the same NOTE line the own-subtitle row reads - a file this app saved already has
      // the shift in its cue times, so grab() below must not add the remembered correction again.
      window.__vpNote9364 = window.__vpShiftNote9364 ? window.__vpShiftNote9364(vtt) : null;
      if (window.__vpNote9364 !== null && window.__vpShiftNoteStrip9364) vtt = window.__vpShiftNoteStrip9364(vtt);
      // Round 499: a wrong/empty file used to erase working captions and say Loaded.
      if (window.__vpParseCaptions499 && !window.__vpParseCaptions499(vtt).length) {
        setSubNote443("No readable subtitles were found. Your previous subtitles are unchanged."); return;
      }
      clearSub();
      subUrl = URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));
      // Round 9692 (w2): picking another file turned the captions back on. An explicit off is the person's decision,
      // and picking a new file is not the same as asking to see it - round 5958 already settled that hiding is not a
      // way to get rid of the file, and this is the same rule from the other side. The choice is kept, and the row
      // says below that the file loaded with the captions still off, so nothing is silent and nothing is overridden.
      subTrack = document.createElement("track");
      subTrack.kind = "subtitles"; subTrack.label = f.name; subTrack.srclang = "en"; subTrack.src = subUrl; subTrack.default = true;
      vid.appendChild(subTrack);
      try { for (var i = 0; i < vid.textTracks.length; i++) vid.textTracks[i].mode = (vid.textTracks[i] === subTrack.track) ? (keepHidden9692 ? "hidden" : "showing") : "disabled"; } catch (e) {}
      if (subTrack.track && subTrack.track.mode !== (keepHidden9692 ? "hidden" : "showing")) subTrack.track.mode = keepHidden9692 ? "hidden" : "showing";
      subText9232 = vtt; subName9232 = f.name;
      subHidden = keepHidden9692; subTogglePaint();
      toast(T("Subtitles loaded"));
      setSubNote443("loaded", f.name, { badTime: badTiming12950, noTime: noTiming16980 });
      if (window.__vpDropOwn9231) window.__vpDropOwn9231("Your own subtitles were replaced by this file.");
      // Round 9225 (w2): read the cues the browser kept, once they are there, and name the ones that cannot show.
      var noteCues9225 = function () {
        var tt = subTrack && subTrack.track, cues = tt && tt.cues;
        if (!cues || !cues.length) return;
        // Round 8879: the cue note was handed the element's duration, which is Infinity on a file whose length only
        // the app knows, so every cue counted as inside the file.
        var lenCue = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null;
        var shapes9230 = (window.__vpShapes9230 && lenCue) ? window.__vpShapes9230(cues, lenCue) : { past: 0, back: 0, zero: 0 };
        var past9225 = shapes9230.past, back9225 = shapes9230.back, blank9225 = shapes9230.blank;
        setSubNote443("loaded", f.name, { n: cues.length, past: past9225, back: back9225, zero: shapes9230.zero || 0, blank: blank9225, badTime: badTiming12950, noTime: noTiming16980 });
      };
      if (subTrack.addEventListener) subTrack.addEventListener("load", noteCues9225);
      setTimeout(noteCues9225, 400);
      if (window.__vpSubSizeHint8205) window.__vpSubSizeHint8205();
    };
    rd.onerror = function () { if (!stillCurrent443()) return; subReader443 = null; setSubNote443("That subtitle file could not be read."); };
    rd.readAsArrayBuffer(f);
  });
  var baseShowSub = show;
  show = function (url, local) { clearSub(); if (subMsg) subNote443 = null; subMsg.textContent = ""; baseShowSub(url, local); };

  // Chapters for local files: your own jump markers, saved on this device per file.
  // Round 5568: releasing a chapter loop left "Looping chapter 0:10 - 0:20." sitting in the
  // status line, still reporting a loop that was no longer running - the chips showed it off
  // while the line said it was on. The line also held whatever language was live when it was
  // written. The note now keeps its own bounds, rebuilds on a language switch, and steps aside
  // for "Chapter loop off." when the loop is released while the note is still on screen.
  var chLoopNote411 = null;
  function chLoopNoteText411() { return T("Looping chapter ") + chFmt(chLoopNote411.a) + " - " + chFmt(chLoopNote411.b) + "."; }
  function setChLoopNote411(a, b) { chLoopNote411 = { a: a, b: b, text: "" }; chLoopNote411.text = chLoopNoteText411(); sessionMsg.textContent = chLoopNote411.text; }
  function clearChLoopNote411() {
    if (!chLoopNote411) return;
    var onScreen = sessionMsg.textContent === chLoopNote411.text;
    chLoopNote411 = null;
    if (onScreen) setFailMsg5553("Chapter loop off.");
  }
  (window.__relang = window.__relang || []).push(function () {
    if (!chLoopNote411 || sessionMsg.textContent !== chLoopNote411.text) return;
    chLoopNote411.text = chLoopNoteText411(); sessionMsg.textContent = chLoopNote411.text;
  });
  var CH_KEY = "vp-chapters.v1", chList = $("lpChList"), chAdd = $("lpChAdd");
  var chStore = {};
  // Round 3301: only a list of {t, n} rows is a chapter list. A damaged entry (a string, an object) made
  // the chapter list throw "list.sort is not a function" every time that file opened.
  // Round 8220: the cleaner moved to the app's main script (window.__vpCleanChapters3301), because the
  // restore runs before this region does and used to write the chapters store raw. One implementation, used
  // by the import and by every reader here.
  var chClean3301 = window.__vpCleanChapters3301;
  try { chStore = chClean3301(JSON.parse(localStorage.getItem(CH_KEY) || "null")); } catch (e) {}
  // Round 466 fix 5: chapters you add to your own files were written whole from this tab's memory, so
  // with the app open in two tabs the tab that saved last wiped the chapters the other tab had made for
  // other files - the two-tab flaw of fixes 1 to 4. A save now merges only the files this tab changed
  // into what is stored (the 50-file cap still applies to the merged result), and a change from another
  // tab is adopted at once.
  function chSnap466(o) { var b = {}; Object.keys(o).forEach(function (k) { b[k] = JSON.stringify(o[k]); }); return b; }
  var chBase466 = chSnap466(chStore);
  function chRead466() { try { return chClean3301(JSON.parse(localStorage.getItem(CH_KEY) || "null")); } catch (e) { return {}; } }
  function chSave() {
    try {
      var latest = chRead466();
      Object.keys(chStore).concat(Object.keys(chBase466)).forEach(function (k) {
        if (JSON.stringify(chStore[k]) === chBase466[k]) return;
        if (chStore[k] && chStore[k].length) latest[k] = chStore[k]; else delete latest[k];
      });
      var ks = Object.keys(latest), chDropped466 = [];
      // Round 7342 added the warning; round 7349 names the file. The store keeps its keys in
      // insertion order, not by age, so "the oldest file" was a claim the app cannot make - the
      // dropped key's own file name is what the user can check.
      while (ks.length > 50) { var dk466 = ks.shift(); /* Round 12999 (w3-storage): a chapter list is keyed "file:<name>|<size>|<modified>", the player's own identity for a device
           file, so the cap named the store key to the person: the chapters saved for "file:other0.webm" were
           dropped. The row says the file name now - the same reader the Recommended shelf uses, one bundle over. */
        chDropped466.push(String(dk466).split("|")[0].replace(/^file:/, "")); delete latest[dk466]; }
      localStorage.setItem(CH_KEY, JSON.stringify(latest)); chStore = latest; chBase466 = chSnap466(chStore);
      if (chDropped466.length === 1) { try { toast(T("Chapter lists are full at 50 files. The chapters saved for \"{f}\" were dropped.").replace("{f}", chDropped466[0].slice(0, 40))); } catch (eT) {} }
      else if (chDropped466.length > 1) { try { toast(T("Chapter lists are full at 50 files. Chapter lists for {n} files were dropped.").replace("{n}", chDropped466.length)); } catch (eT) {} }
    } catch (e) {
      // Round 8231: a refused write left the chapter on screen and gone at the next open, with no warning at all.
      try { if (window.vpStorageWarning276) window.vpStorageWarning276(); } catch (eW) {}
    }
  }
  window.addEventListener("storage", function (e) {
    if (e.key !== CH_KEY && e.key !== null) return;
    chStore = chRead466(); chBase466 = chSnap466(chStore);
    if (typeof chRender === "function") { try { chRender(); } catch (e2) {} }
  });
  function chCur() { return posKey ? (chStore[posKey] = chStore[posKey] || []) : null; }
  // Round 584 fix: embedded chapters the user deleted came back on the next play of the file.
  // The tag reader re-imports them every session, and a fully deleted chapter list cannot record
  // "already imported" because empty lists are dropped from the store above. A small separate
  // store remembers which files already had their embedded chapters imported; the tag reader
  // asks through this bridge before importing again, so a deletion now sticks. Device-local on
  // purpose: after a fresh install the import simply runs once more - but a restore from a backup
  // is not a fresh install (round 8248): the backup exists so a new device continues the old one, so
  // this store now travels with it and a restored phone keeps the chapters a person deleted.
  var EMB_KEY = "vp-chapters-embedded.v1";
  window.__vpChEmbedded584 = function (claim) {
    if (!posKey) return true;
    var done = {};
    try { var d = JSON.parse(localStorage.getItem(EMB_KEY) || "null"); if (d && typeof d === "object" && !Array.isArray(d)) done = d; } catch (e) {}
    if (done[posKey]) return true;
    if (!claim) return false;
    done[posKey] = 1;
    var ks = Object.keys(done);
    while (ks.length > 200) delete done[ks.shift()];
    // Round 8250: a refused claim was silent, so the deletion did not stick and the chapters came back on the next
    // play with nothing said - the gap 8231 closed for the chapter list itself. It reports the refused write now.
    try { localStorage.setItem(EMB_KEY, JSON.stringify(done)); } catch (e) { try { if (window.vpStorageWarning276) window.vpStorageWarning276(); } catch (eW) {} }
    return false;
  };
  // Round 8819: the chapter list was the last clock in the local player that counted past an hour in minutes.
  // Measured on a 1:01:40 file with a chapter at the end: the row read "61:40 - Chapter 2" under a bar reading
  // "1:01:40 / 1:01:40", and the row's own aria names ("Loop this chapter 61:40", "Rename chapter 61:40") said it
  // too, as did "Chapter added at" and the copied chapter list. It asks the player's one clock now.
  function chFmt(t) { t = Math.max(0, Math.floor(t)); return (typeof window.__vpClock8816 === "function") ? window.__vpClock8816(t, false) : (Math.floor(t / 60) + ":" + ((t % 60) < 10 ? "0" : "") + (t % 60)); }
  // Round 8858: six chapter surfaces asked the element how long the file is - the marks on the seek bar, the "now in
  // chapter" outline, the past-end rule on a chapter row, the chapter loop chip, the even split and the typed list.
  // On a file whose length only the app knows (a headerless recording the offscreen learner measured) the element
  // still answers Infinity, so every one of them behaved as if the file were empty: no marks on the bar, no outline
  // on the row playing now, a loop chip that did nothing at all, "The file is shorter than one chapter." on an
  // eleven-minute file, and pasted times past the end taken as chapters. They ask the player's one length reader
  // now, the same one the seek bar, the jump chips and the keyboard ask.
  function chLen8858() {
    if (typeof window.__vpFileLen8849 === "function") return window.__vpFileLen8849(vid);
    return (isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null;
  }
  function chRender() {
    if (!chList) return;
    chList.textContent = "";
    var list = chCur();
    if (chAdd) chAdd.disabled = !list;
    if (!list) { chTicks(); return; }
    list.sort(function (a, b) { return a.t - b.t; });
    list.forEach(function (ch, i) {
      var li = document.createElement("li"); li.className = "ch-item";
      var go = document.createElement("button"); go.type = "button"; go.className = "chip ch-go";
      go.textContent = chFmt(ch.t) + " \u00b7 " + (ch.n || (T("Chapter") + " " + (i + 1)));
      go.dataset.t411 = String(ch.t);
      // Round 8154 fix (w2): a chapter list can arrive from a longer copy of the same video - the import takes
      // any positive time - and the player clamps a seek past the duration to the end, so the row said "1:40"
      // and tapping it landed at 0:35 with nothing said. A chapter past the end of this file now goes to the end
      // and says why, in the card's own status line, so the time on the row and the place it takes you agree.
      go.addEventListener("click", function () {
        // Round 8858: the past-end rule asked the element, so on a file whose length only the app knows it never
        // fired and a chapter past the end was taken to the end in silence.
        var dur8154 = chLen8858() || 0;
        if (dur8154 && ch.t > dur8154) {
          vid.currentTime = dur8154; localPlay();
          toast(T("Chapter {t} is past the end of this file, so it plays from the end.").replace("{t}", chFmt(ch.t)));
          return;
        }
        vid.currentTime = ch.t; localPlay();
      });
      var rn = document.createElement("button"); rn.type = "button"; rn.className = "chip ch-mini"; rn.textContent = "\u270e";
      rn.setAttribute("aria-label", T("Rename chapter") + " " + chFmt(ch.t));
      rn.addEventListener("click", async function () { var nv = await vpAsk(T("Chapter name"), ch.n || ""); if (nv !== null) { ch.n = nv.trim().slice(0, 40); chSave(); chRender(); } });
      // Round 307 new 2: loop this chapter. Drilling one part of a recorded lecture or
      // song meant setting the practice loop's A and B by hand around the chapter. Each
      // chapter row gains a loop chip: it sets the local practice loop to the chapter's
      // bounds (its own start to the next chapter, or the file's end) and plays from the
      // start, and tapping it again (or Clear loop) lets go. The loop chips, pass counter
      // and every other practice-loop rule behave exactly as if A and B were set by hand.
      var lp307 = document.createElement("button"); lp307.type = "button"; lp307.className = "chip ch-mini"; lp307.textContent = "\ud83d\udd01";
      lp307.setAttribute("aria-label", T("Loop this chapter") + " " + chFmt(ch.t));
      lp307.title = T("Loop this chapter");
      if (typeof loopA !== "undefined" && loopA !== null && loopB !== null && Math.abs(loopA - ch.t) < 0.5) lp307.classList.add("active");
      lp307.addEventListener("click", function () {
        // Round 8858: this returned on a file whose length only the app knows, so the chip did nothing at all - no
        // loop, no message, nothing to tell a person the chip had been pressed.
        var len8858 = chLen8858();
        if (!len8858) return;
        if (loopA !== null && loopB !== null && Math.abs(loopA - ch.t) < 0.5) { resetLocalLoop(); chRender(); return; }
        // Round 12788 (w11): the loop end was the next chapter's start whatever the file's length, so a chapter list from a
        // longer copy of the same file (the import takes any positive time) set the loop to "0:02 - 10:00" on a
        // 12-second file - a range the file does not have, and a loop that never came round because the playhead never
        // reached 10:00. The end is the next chapter or the end of the file, whichever comes first.
        var end = (i + 1 < list.length) ? Math.min(list[i + 1].t, len8858) : len8858;
        // Round 12777 (w11): a chapter list can arrive from a longer copy of the same file (the import takes any positive
        // time), and the loop chip read a start past the end as a chapter with no room left - "This chapter is too short
        // to loop." over a 10:00 chapter in a 12-second file, where the chapter is not short at all. It names the real
        // reason now; the short-chapter message stays for a chapter that is really too short.
        if (ch.t >= len8858) { setFailMsg5553("This chapter is past the end of the file, so there is nothing to loop."); return; }
        if (end - ch.t < 0.5) { setFailMsg5553("This chapter is too short to loop."); return; }
        loopA = ch.t; loopB = end; lpLoopCount = 0; loopText();
        vid.currentTime = ch.t; localPlay();
        setChLoopNote411(ch.t, end);
        chRender();
      });
      var del = document.createElement("button"); del.type = "button"; del.className = "chip ch-mini"; del.textContent = "\u2715";
      del.setAttribute("aria-label", T("Delete chapter") + " " + chFmt(ch.t));
      del.addEventListener("click", function () {
        /* Round 17000 (w11): one tap on the x removed a chapter with no note and no undo, and when that chapter was the one
           the practice loop was set to, the loop kept running and the status line kept naming a chapter that was gone.
           Measured on the base: the loop set from "Loop this chapter 1:00", then its x - the row disappeared, the line still
           said "Looping chapter 1:00 - 4:00.", and nothing offered the chapter back. The delete says so now, offers the
           undo, and a loop anchored on that chapter is released with the reason. */
        var at17000 = list.indexOf(ch), gone17000 = { t: ch.t, n: ch.n };
        var held17000 = (loopA !== null && loopB !== null && Math.abs(loopA - ch.t) < 0.5) ? { a: loopA, b: loopB } : null;
        list.splice(at17000, 1); chSave(); chRender();
        if (held17000) { resetLocalLoop(); chRender(); }
        var said17000 = T("Chapter {t} deleted.").replace("{t}", chFmt(gone17000.t));
        if (held17000) said17000 += " " + T("Its chapter loop was released too.");
        var back17000 = function () {
          var l = chCur(); if (!l) return;
          l.splice(Math.min(at17000, l.length), 0, gone17000);
          l.sort(function (x, y) { return x.t - y.t; });
          chSave(); chRender();
          if (held17000) { loopA = held17000.a; loopB = held17000.b; lpLoopCount = 0; loopText(); setChLoopNote411(held17000.a, held17000.b); chRender(); }
        };
        if (window.toastUndo) window.toastUndo(said17000, back17000, T("Chapter restored")); else toast(said17000);
      });
      li.appendChild(go); li.appendChild(lp307); li.appendChild(rn); li.appendChild(del); chList.appendChild(li);
    });
    chTicks();
    if (typeof chNowPaint411 === "function") chNowPaint411(true);
  }
  // Round 586: read-only bridge for the seek-bar hover bubble - which chapter, if
  // any, holds a given time. Never creates a store entry (chCur would).
  window.__vpLocalChap586 = function (t) {
    var list = posKey && chStore[posKey];
    if (!list || !list.length || !(t >= 0)) return null;
    for (var i = 0; i < list.length; i++) {
      var end = (i + 1 < list.length) ? list[i + 1].t : Infinity;
      if (t >= list[i].t && t < end) return { n: list[i].n || "", i: i };
    }
    return null;
  };
  function chTicks() {
    var bar = $("lpSeekBar"); if (!bar) return;
    [].forEach.call(bar.querySelectorAll(".ch-tick"), function (x) { x.remove(); });
    var list = chCur(), len8858 = chLen8858();
    if (!list || !len8858) return;
    list.forEach(function (ch) {
      // Round 12819 (w11): a chapter list can arrive from a longer copy of the same file, and the bar clamped such a
      // chapter's mark to the far right - a mark that says a chapter starts at the end of this file, where none does.
      // Measured: a 12-second file with chapters at 0:02 and 10:00 drew a mark at 100% for a chapter that starts
      // eight minutes past the end. The row keeps the chapter and names the reason when it is used (round 12777);
      // the bar marks only the starts that exist in this file.
      if (!(ch.t < len8858)) return;
      var tick = document.createElement("i"); tick.className = "ch-tick";
      tick.style.left = Math.min(100, Math.max(0, ch.t / len8858 * 100)) + "%";
      bar.appendChild(tick);
    });
  }
  // Round 411 new 1: Current chapter marked on local files. Community chapters on YouTube
  // show a live "Now in chapter" line (round 408), but a local file's own chapter list -
  // the one you built yourself - gave no sign of which chapter you were in: on a long
  // movie or lecture with a dozen chapters you had to compare times in your head. The row
  // for the part playing now is now outlined and announced to screen readers, and the
  // mark follows playback and seeks on its own.
  var chNowLastT411 = null;
  function chNowPaint411(force) {
    if (!chList) return;
    var list = chCur(), curT = null;
    var len8858 = chLen8858();
    if (list && list.length && len8858) {
      list.forEach(function (ch) { if (ch.t < len8858 && vid.currentTime >= ch.t && (curT === null || ch.t > curT)) curT = ch.t; });
    }
    if (!force && curT === chNowLastT411) return;
    chNowLastT411 = curT;
    [].forEach.call(chList.querySelectorAll(".ch-go"), function (b) {
      var on = curT !== null && Number(b.dataset.t411) === curT;
      b.classList.toggle("ch-now411", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
  }
  // Round 8858: the marks and the outline are drawn from the length, so they follow it the moment the app learns it
  // instead of staying absent until the next chapter render. A chapter added before the bar was touched is the
  // ordinary case: the length arrives after the list is already on screen.
  window.__vpChapLenKnown8858 = function () { chTicks(); chNowPaint411(true); };
  vid.addEventListener("timeupdate", function () { chNowPaint411(false); });
  vid.addEventListener("seeked", function () { chNowPaint411(false); });
  (function () {
    var st = document.createElement("style");
    st.textContent = ".ch-go.ch-now411{outline:2px solid var(--teal);outline-offset:1px;font-weight:700}\nhtml.high-contrast .ch-go.ch-now411{outline-width:3px}";
    document.head.appendChild(st);
  })();
  window.addEventListener("load", function () { setTimeout(function () { if (window.__vpWnew283) window.__vpWnew283("Current chapter marked on local files", "#lpChH"); }, 2260); });
  if (chAdd) chAdd.addEventListener("click", function () {
    var list = chCur(); if (!list) return;
    if (list.length >= 20) { setFailMsg5553("A file can hold up to 20 chapters. Delete one first."); return; }
    var t = Math.floor(vid.currentTime);
    for (var ci = 0; ci < list.length; ci++) if (Math.abs(list[ci].t - t) < 2) { setFailMsg5553("There is already a chapter at this time."); return; }
    list.push({ t: t, n: "" }); chSave(); chRender();
    setStickyMsg5570(function () { return T("Chapter added at ") + chFmt(t) + "."; });
  });
  vid.addEventListener("loadedmetadata", chTicks);
  var baseShowCh = show;
  show = function (url, local) { baseShowCh(url, local); chRender(); };
  chRender();

  // Round 278 new 5: split a local file into even chapters in one tap. Long recordings
  // (classes, matches) had to be marked by hand one chapter at a time; 'Every 5 min' and
  // 'Every 10 min' build an even set named Part 1, Part 2... using the same saved chapter
  // list, so the ticks on the seek bar and renames work as usual. Checked first: only
  // manual chapter adding existed.
  (function () {
    var chRow = chAdd && chAdd.parentNode; if (!chRow) return;
    var row = document.createElement("div"); row.className = "row"; row.id = "lpChAutoRow278"; row.style.marginTop = "6px";
    var lab = document.createElement("span"); lab.className = "hint"; row.appendChild(lab);
    function labPaint() { lab.textContent = T("Auto chapters:"); }
    [5, 10].forEach(function (m) {
      var c = document.createElement("button"); c.type = "button"; c.className = "chip";
      row.appendChild(c);
      function cp() { c.textContent = T("Every {n} min").replace("{n}", m); }
      (window.__relang = window.__relang || []).push(cp); cp();
      c.addEventListener("click", function () {
        var list = chCur();
        if (!list) { setFailMsg5553("Choose a local file first."); return; }
        // Round 8858: the split asked the element, so an eleven-minute file whose length only the app knows was
        // answered with "The file is shorter than one chapter." and split into nothing.
        var len8858 = chLen8858();
        if (!len8858 || len8858 < m * 60) { setFailMsg5553("The file is shorter than one chapter."); return; }
        var step = m * 60, n = 0, t = 0;
        var fresh = [];
        while (t <= len8858 - 1 && fresh.length < 20) { fresh.push({ t: Math.floor(t), n: T("Part") + " " + (fresh.length + 1) }); t += step; }
        var mine16651 = list.slice();
        list.length = 0; fresh.forEach(function (x) { list.push(x); });
        chSave(); chRender();
        /* Round 16651 (w11): the split cleared the chapter list before it wrote its own parts, so a person who
           had marked their own chapters lost them to one tap with nothing said and no way back - measured on a
           twelve-minute file: a chapter at 2:00 became Part 1/2/3 and the toast line stayed empty. The app already
           offers its own Undo note for the other destructive tap in this box (Clear loop), so the split offers the
           same here when it has something of the person's to give back. */
        if (mine16651.length && typeof toastUndo === "function") {
          toastUndo(T("Chapters split every {n} min.").replace("{n}", m) + " " + T("Your own chapters were replaced."), function () {
            var now16651 = chCur(); if (!now16651) return;
            now16651.length = 0; mine16651.forEach(function (x) { now16651.push(x); });
            chSave(); chRender();
          }, T("Your own chapters are back."));
        }
        // Round 12766 (w11): the loop stops at the 20-chapter cap, and the line said "Chapters split every 5 min." for a
        // file it had only covered part of - a two-hour file split every five minutes ended at 1:35:00 with the last
        // 85 minutes unmarked and nothing saying so. When the cap is what stopped it, the line says that too.
        var capped12766 = (t <= len8858 - 1);
        setStickyMsg5570(function () { return T("Chapters split every {n} min.").replace("{n}", m) + (capped12766 ? " " + T("It stopped at 20 chapters - the rest of the file has none.") : ""); });
      });
    });
    chRow.parentNode.insertBefore(row, chRow.nextSibling);
    (window.__relang = window.__relang || []).push(labPaint); labPaint();
    // Round 6095 fix (w2): the split named the parts in the language that was active when the chip
    // was pressed, so switching language left "भाग 1" sitting beside "ઓટો પ્રકરણો:". A name that
    // still looks exactly like a generated one ("Part 1", "भाग 1", "ભાગ 1" and so on, numbered in
    // order) is renamed in the language now in use; a name the reader typed is left alone.
    (window.__relang = window.__relang || []).push(function () {
      var l = chCur(); if (!l || !l.length) return;
      var cur = T("Part"), re = /^(Part|\u092d\u093e\u0917|\u0aad\u0abe\u0a97) (\d+)$/, changed = false;
      l.forEach(function (ch, i) {
        var m = re.exec(ch.n || "");
        if (m && +m[2] === i + 1 && ch.n !== cur + " " + (i + 1)) { ch.n = cur + " " + (i + 1); changed = true; }
      });
      if (changed) { chSave(); chRender(); }
    });
  })();

  // Chapter previous/next (round 283 new 3): with chapters marked on a long file,
  // moving one section back or forward still meant opening the list and picking the
  // right row. A Prev / Next pair beside 'Add chapter here' jumps straight to the
  // boundary: Previous returns to the start of the section you are in (or the one
  // before when you are at its edge, or the start of the file before the first
  // chapter), Next hops to the following chapter and says when you are already at
  // the last one. Both keep playing, follow renames and deletions through the same
  // saved list, and stay disabled until a file with chapters is open. Hindi and
  // Gujarati text (in the main closure), What's new and feature finder included.
  // Checked first: only tapping a chapter row existed - no boundary jumping.
  (function () {
    var chRow2 = chAdd && chAdd.parentNode; if (!chRow2) return;
    var prev = document.createElement("button"); prev.type = "button"; prev.className = "chip"; prev.id = "lpChPrev";
    var next = document.createElement("button"); next.type = "button"; next.className = "chip"; next.id = "lpChNext";
    chRow2.appendChild(prev); chRow2.appendChild(next);
    function paint() {
      prev.textContent = "\u23EE " + T("Previous chapter");
      next.textContent = T("Next chapter") + " \u23ED";
      var l = chCur(), on = !!(l && l.length);
      prev.disabled = !on; next.disabled = !on;
    }
    (window.__relang = window.__relang || []).push(paint);
    var baseRender283 = chRender;
    chRender = function () { baseRender283(); paint(); };
    paint();
    prev.addEventListener("click", function () {
      var l = chCur(); if (!l || !l.length) { setFailMsg5553("No chapters yet - add one first."); return; }
      var cur = vid.currentTime, target = 0, back = true;
      l.forEach(function (ch) { if (ch.t <= cur - 3 && ch.t > target) target = ch.t; });
      if (target > 0) back = false;
      vid.currentTime = target; localPlay();
      setStickyMsg5570(function () { return back ? T("Back to the start of the file.") : T("Previous chapter") + " " + chFmt(target); });
    });
    next.addEventListener("click", function () {
      var l = chCur(); if (!l || !l.length) { setFailMsg5553("No chapters yet - add one first."); return; }
      var cur = vid.currentTime, target = -1, len12828 = chLen8858();
      // Round 12828 (w11): a chapter list can arrive from a longer copy of the same file, and Next took that chapter's
      // time all the same - the player clamped the seek to the end, so "Next chapter" ended the video and the line that
      // named where it went ("Next chapter 10:00") was overwritten a moment later by "Finished". A chapter that starts
      // past the end of this file is not a stop inside it. The row's own jump still goes to the end and names why (8154).
      l.forEach(function (ch) { if (ch.t > cur + 0.5 && (!len12828 || ch.t < len12828) && (target < 0 || ch.t < target)) target = ch.t; });
      if (target < 0) {
        /* Round 16741 (w11): a chapter list can arrive from a longer copy of the same file, and 12828 stopped
           Next from seeking to a chapter that starts past the end of this one. It then said "This is the last
           chapter." beside a list that visibly carries more - measured on the base with a twelve-second file
           whose list is 0:02 and 10:00: Next at 0:02 said "This is the last chapter." while the 10:00 row sat
           right there in the list. The sentence now names that case; a file whose list really ends here keeps
           the old sentence. */
        var beyond16741 = 0;
        l.forEach(function (ch) { if (ch.t > cur + 0.5 && len12828 && ch.t >= len12828) beyond16741++; });
        setFailMsg5553(beyond16741 ? "This is the last chapter in this file - the next one starts past its end." : "This is the last chapter.");
        return;
      }
      vid.currentTime = target; localPlay();
      setStickyMsg5570(function () { return T("Next chapter") + " " + chFmt(target); });
    });
    if (window.__vpWnew283) window.__vpWnew283("Chapter previous and next", "#lpChPrev");
  })();

  // Chapters from a typed list (round 284 new 1): long recordings (lectures, matches)
  // often come with a chapter list in a comment or a notes app - "0:00 Intro", "12:40
  // Second half". Typing twenty chapters one by one with 'Add chapter here' was the only
  // way in. A paste box under the chapter tools takes the whole list at once (the same
  // line shapes the YouTube-moments paste accepts: brackets, bullets, hours), skips
  // duplicates, times past the end of the file and anything past the 20-chapter cap,
  // and the new chapters get the same seek-bar ticks, renames and Prev/Next jumps.
  // Saved per file on this device through the same vp-chapters.v1 store, so it rides
  // the backup. Hindi/Gujarati in the main closure, What's new and feature finder.
  // Checked first: only manual adding, auto-split and Prev/Next existed for local files.
  (function () {
    var ul = $("lpChList"); if (!ul) return;
    var box = document.createElement("details"); box.className = "mark-paste"; box.id = "lpChPasteBox";
    var sum = document.createElement("summary"); sum.id = "lpChPasteSum"; box.appendChild(sum);
    var ta = document.createElement("textarea"); ta.className = "note-box"; ta.id = "lpChPasteText"; ta.dir = "auto"; ta.rows = 4; ta.maxLength = 2000;
    ta.setAttribute("placeholder", "0:00 Intro\n1:23 Chorus"); box.appendChild(ta);
    var row = document.createElement("div"); row.className = "row";
    var go = document.createElement("button"); go.type = "button"; go.className = "chip"; go.id = "lpChPasteAdd";
    row.appendChild(go); box.appendChild(row);
    var hint = document.createElement("p"); hint.className = "hint"; hint.id = "lpChPasteHint"; box.appendChild(hint);
    var msg = document.createElement("span"); msg.className = "hint"; msg.id = "lpChPasteMsg"; msg.setAttribute("role", "status"); box.appendChild(msg);
    if (window.vpTrAdd) window.vpTrAdd({
      "This chapter is past the end of the file, so there is nothing to loop.": ["\u092f\u0939 \u0905\u0927\u094d\u092f\u093e\u092f \u092b\u093c\u093e\u0907\u0932 \u0915\u0947 \u0905\u0902\u0924 \u0938\u0947 \u0906\u0917\u0947 \u0939\u0948, \u0907\u0938\u0932\u093f\u090f \u0932\u0942\u092a \u0915\u0930\u0928\u0947 \u0915\u094b \u0915\u0941\u091b \u0928\u0939\u0940\u0902.", "\u0a86 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0aab\u0abe\u0a87\u0ab2\u0aa8\u0abe \u0a85\u0a82\u0aa4\u0aa5\u0ac0 \u0a86\u0a97\u0ab3 \u0a9b\u0ac7, \u0a8f\u0a9f\u0ab2\u0ac7 \u0ab2\u0ac2\u0aaa \u0a95\u0ab0\u0ab5\u0abe \u0a9c\u0ac7\u0ab5\u0ac1\u0a82 \u0a95\u0a82\u0a88 \u0aa8\u0aa5\u0ac0."],
      "It stopped at 20 chapters - the rest of the file has none.": ["20 \u0905\u0927\u094d\u092f\u093e\u092f\u094b\u0902 \u092a\u0930 \u0930\u0941\u0915 \u0917\u092f\u093e - \u092c\u093e\u0915\u0940 \u092b\u093c\u093e\u0907\u0932 \u092e\u0947\u0902 \u0915\u094b\u0908 \u0905\u0927\u094d\u092f\u093e\u092f \u0928\u0939\u0940\u0902.", "20 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0aaa\u0ab0 \u0a85\u0a9f\u0a95\u0acd\u0aaf\u0ac1\u0a82 - \u0aac\u0abe\u0a95\u0ac0\u0aa8\u0ac0 \u0aab\u0abe\u0a87\u0ab2\u0aae\u0abe\u0a82 \u0a95\u0acb\u0a88 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0aa8\u0aa5\u0ac0."],
      "No new chapters were added.": ["\u0915\u094b\u0908 \u0928\u092f\u093e \u0905\u0927\u094d\u092f\u093e\u092f \u0928\u0939\u0940\u0902 \u091c\u0941\u0921\u093c\u093e.", "\u0a95\u0acb\u0a88 \u0aa8\u0ab5\u0ac1\u0a82 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0a89\u0aae\u0ac7\u0ab0\u0abe\u0aaf\u0ac1\u0a82 \u0aa8\u0ab9\u0ac0\u0a82."],
      "skipped: no time at the start of the line.": ["छोड़ा: पंक्ति की शुरुआत में समय नहीं है।", "છોડ્યું: લીટીની શરૂઆતમાં સમય નથી."], "skipped: too close to a chapter you already have.": ["\u091b\u094b\u0921\u093c\u093e: \u092a\u0939\u0932\u0947 \u0938\u0947 \u092e\u094c\u091c\u0942\u0926 \u0905\u0927\u094d\u092f\u093e\u092f \u0915\u0947 \u092c\u0939\u0941\u0924 \u092a\u093e\u0938 \u0939\u0948.", "\u0a9b\u0acb\u0aa1\u0acd\u0aaf\u0ac1\u0a82: \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0ab9\u0abe\u0a9c\u0ab0 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0\u0aa8\u0ac0 \u0aac\u0ab9\u0ac1 \u0aa8\u0a9c\u0ac0\u0a95 \u0a9b\u0ac7."]
    });
    ul.parentNode.insertBefore(box, ul);
    function paint() {
      sum.textContent = T("Add chapters from a typed list");
      go.textContent = "\u2795 " + T("Add as chapters");
      hint.textContent = T("One per line: time, then a name - for example 1:23 Chorus. They become chapters for this file.");
      ta.setAttribute("aria-label", T("Add chapters from a typed list"));
    }
    (window.__relang = window.__relang || []).push(paint); paint();
    go.addEventListener("click", function () {
      var list = chCur();
      if (!list) { msg.textContent = T("Choose a local file first, then add chapters."); return; }
      // Round 8858: a pasted time past the end was checked against the element's own duration, which is Infinity on
      // a file whose length only the app knows, so it was taken as a chapter the row then could not reach.
      var len8858 = chLen8858();
      // Round 6082 fix (w2): a line within two seconds of a chapter the file already had was
      // dropped without a word, so a pasted list of ten could land six chapters and say "Added 6"
      // as if the other four had never been there. Those lines are counted and reported now.
      var added = 0, pastEnd = 0, full = 0, near = 0, noTime16696 = 0;
      ta.value.split(/\r?\n/).forEach(function (ln) {
        var m = ln.match(/^\s*[\[(\u25B6\u25BA\u2022*\-]*\s*(\d{1,3}:[0-5]\d(?::[0-5]\d)?)\s*[\])]?\s*[-\u2013\u2014|:.]?\s*(.*)$/);
        if (!m) { if (ln.trim()) noTime16696++; return; }
        var sec = typeof window.vpParseTime === "function" ? window.vpParseTime(m[1]) : NaN;
        if (!isFinite(sec)) { noTime16696++; return; }
        var name = (m[2] || "").trim().slice(0, 40);
        if (len8858 && sec > len8858) { pastEnd++; return; }
        if (list.some(function (x) { return Math.abs(x.t - sec) < 2; })) { near++; return; }
        if (list.length >= 20) { full++; return; }
        list.push({ t: sec, n: name }); added++;
      });
      if (added) { chSave(); chRender(); ta.value = ""; }
      // Round 12745 (w11): a well-formed list whose times all sit past the end of the file said "No new times found - write
      // lines like 1:23 Chorus." right beside "2 skipped: past the end of the video." - the times were found and read, so
      // the first sentence told the person to write the lines they had just written. The format hint is for lines that
      // did not parse at all; when lines were read and dropped for a named reason, the message says only that nothing was
      // added and the skip clauses carry the reason.
      var chDropped12745 = pastEnd + full + near;
      msg.textContent = added ? (T("Added ") + added + (added === 1 ? T(" chapter.") : T(" chapters."))) : (chDropped12745 ? T("No new chapters were added.") : T("No new times found - write lines like 1:23 Chorus."));
      if (pastEnd) msg.textContent += " " + pastEnd + " " + T("skipped: past the end of the video.");
      if (full) msg.textContent += " " + full + " " + T("skipped: a file keeps up to 20 chapters.");
      if (near) msg.textContent += " " + near + " " + T("skipped: too close to a chapter you already have.");
      /* Round 16696 (w11): a pasted line with no time at the start, or a time like 9:99 that is not a time, was
         dropped before any counter saw it, so a ten-line list that landed six chapters said "Added 6 chapters." as if
         the other four had never been written. 6082 counted the near-duplicate lines and 12745 stopped the format hint
         from claiming no times were found, but these lines stayed invisible. They are counted and named now, and a
         blank line is still not a line. */
      if (noTime16696) msg.textContent += " " + noTime16696 + " " + T("skipped: no time at the start of the line.");
    });
    if (window.__vpWnew283) window.__vpWnew283("Chapters from a typed list", "#lpChPasteBox");
  })();

  // Copy the chapter list (round 284 new 2): chapters could go in (by hand, auto-split or
  // the typed list) but not out - moving a file's chapters to a note, a message or the
  // video description meant retyping every time. A Copy list chip beside Prev/Next puts
  // the saved chapters on the clipboard as "0:00 Name" lines, ready to paste anywhere
  // (and straight back into the typed-list box on another device). Hindi/Gujarati in the
  // main closure, What's new and feature finder included.
  (function () {
    var nx = $("lpChNext"); if (!nx) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.id = "lpChCopy";
    nx.parentNode.appendChild(b);
    function paint() { b.textContent = "\uD83D\uDCCB " + T("Copy chapter list"); var l = chCur(); b.disabled = !(l && l.length); }
    (window.__relang = window.__relang || []).push(paint);
    var baseRender284 = chRender;
    chRender = function () { baseRender284(); paint(); };
    paint();
    b.addEventListener("click", function () {
      var l = chCur();
      if (!l || !l.length) { setFailMsg5553("No chapters yet - add one first."); return; }
      var text = l.slice().sort(function (a, b2) { return a.t - b2.t; }).map(function (ch, i) { return chFmt(ch.t) + " " + (ch.n || (T("Chapter") + " " + (i + 1))); }).join("\n");
      function done(ok) { toast(ok ? T("Chapter list copied") : T("Could not copy - select the text and copy it by hand.")); }
      if (window.vpCopySafe) window.vpCopySafe(text, done); else done(false);
    });
    if (window.__vpWnew283) window.__vpWnew283("Copy the chapter list", "#lpChCopy");
  })();

  // Round 278 new 3: a repeat count for the local practice loop. The loop used to spin
  // forever until cleared by hand; the YouTube A-B loop already had a 2/3/5/10 count.
  // The same chips now sit under the local loop, it stops on its own when the count runs
  // out, and the message shows the pass number while it runs.
  var loopA=null,loopB=null,lpLoopLimit=0,lpLoopCount=0;
  // Round 7554: a practice ladder on the loop. A drill that repeats a passage can step the speed up on
  // every pass, so the same bars get faster on their own. The step and its cap sit in the loop box, they
  // ride the remembered loop, and the speed goes back to where the drill started when it ends, so a
  // ladder never changes the speed the file opens at.
  var lpLadder=0,lpLadderCap=2,lpLadderBase=null,lpLadderChips=[],lpLadderCapChips=[];
  // Round 7559: a ladder that climbs on every pass is the sprint shape; learning a passage wants the same
  // tempo a few times before it moves. Hold is how many passes sit at one speed before the ladder steps.
  var lpLadderHold=1,lpLadderPass=0,lpLadderHoldChips=[];
  function lpLadderPaint(){
    lpLadderChips.forEach(function(c){var on=Number(c.dataset.step)===lpLadder;c.classList.toggle("active",on);c.setAttribute("aria-pressed",String(on));});
    lpLadderCapChips.forEach(function(c){var on=Number(c.dataset.cap)===lpLadderCap;c.classList.toggle("active",on);c.setAttribute("aria-pressed",String(on));});
    lpLadderHoldChips.forEach(function(c){var on=Number(c.dataset.hold)===lpLadderHold;c.classList.toggle("active",on);c.setAttribute("aria-pressed",String(on));
      // Round 6098 fix (w2): round 7599 hooked this card up to the relang job but left three things
      // written once at build time - the "Step up every" and "passes" labels beside the hold chips, and
      // each hold chip's accessible name. They are painted here now, which the relang job already calls.
      c.setAttribute("aria-label",T("Step up every")+" "+c.dataset.hold+" "+T("passes"));});
    if($("lpLadderHoldLab7559"))$("lpLadderHoldLab7559").textContent=T("Step up every");
    if($("lpLadderPassLab7559"))$("lpLadderPassLab7559").textContent=T("passes");
    var line=$("lpLadderLine7554"); if(!line)return;
    var every7559=lpLadderHold>1?(T("every")+" "+lpLadderHold+" "+T("passes")):T("a pass");
    line.textContent=lpLadder?(T("Ladder:")+" +"+lpLadder+"% "+every7559+", "+T("up to")+" "+lpLadderCap+"x \u00b7 "+T("now")+" "+(Math.round((vid.playbackRate||1)*100)/100)+"x"):T("Ladder off: every pass keeps the same speed.");
  }
  function lpLadderStep(){ var v=vid.playbackRate||1; return Math.min(lpLadderCap, Math.round(v*(1+lpLadder/100)*100)/100); }
  function lpLadderApply(r){
    if(window.__vpSetRate3364) window.__vpSetRate3364(r); else vid.playbackRate=r;
    if(window.__vpSyncSpeedChips3325) window.__vpSyncSpeedChips3325(r);
  }
  function lpLadderTick(){
    /* Round 16780 (w19): the tempo trainer steps a device file here - this loop is the file's own, so the rung
       app-1 keeps for the saved video is asked for and applied through the player's own rate setter. */
    if (window.__vpTempoStep16780) { var tR16780 = window.__vpTempoStep16780(vid.playbackRate); if (tR16780) { lpLadderApply(tR16780); lpLadderPaint(); return; } }
    if(!lpLadder)return;
    if(lpLadderBase===null)lpLadderBase=vid.playbackRate||1;
    lpLadderPass++;
    if(lpLadderPass<lpLadderHold){lpLadderPaint();return;}
    lpLadderPass=0;
    var next=lpLadderStep();
    if(next-(vid.playbackRate||1)>0.004)lpLadderApply(next);
    lpLadderPaint();
  }
  // Round 7557: a counted drill ended with "Practice loop finished: 5 passes", which says nothing about
  // what the ladder did. The finish line now carries the speed it started at and the speed it reached, so
  // a ladder reads as an achievement rather than a setting.
  // Round 7563: the finish line was a toast, so the one thing a drill produced - how many passes and what
  // speed it reached - was gone a few seconds later. The loop box keeps it until the next drill starts.
  var lpDrillStart=null,lpDrillLast7563="";
  // Round 7579: the framing the user did by hand is the valuable part, so finishing a counted drill keeps
  // A, B and the ladder and stops the drill instead of throwing the loop away. "Run it again" re-arms the
  // same drill in one press.
  var lpRerun7579=null;
  // Round 7566: a drill that starts the instant you press Restart gives no time to get the instrument up.
  // With Count in on, Restart waits three beats - and any adjustment, Escape or a tap cancels it, so a pass
  // can never start while the user is still changing the loop.
  var lpCountIn7566=false,lpCountTimer7566=null,lpCountLeft7566=0;
  // Round 7567: checking a passage is a different job from drilling it. Play once runs from A to B and stops
  // there - no repeat, no pass counted - so a passage can be heard before a drill is set on it.
  var lpOnce7567=false;
  // Round 7575: Play once belongs to the loop it was armed on. Trim an end, type a new one or set A again
  // and the armed pass is dropped, instead of stopping a loop the user never asked to play once.
  var lpOnceKey7575="";
  function lpOnceKeyNow7575(){ return String(loopA)+"|"+String(loopB); }
  // Round 7568: Clear loop is the only destructive button in the box - it throws away A, B, the pass count and
  // the ladder shape in one tap. It now offers the app's own Undo note (so Alt+Z works too), and a new Set A
  // or another file closes that window instead of letting the old loop come back over the new one.
  var loopUndoToken7568=0;
  function loopUndoClose7568(){
    loopUndoToken7568++;
    try{ var b=document.querySelector("#vpToast .vp-undo"); if(b && String(b.getAttribute("aria-label")||"").indexOf(T("Loop cleared"))>=0) b.remove(); }catch(e){}
  }
  function lpOncePaint7567(){ var b=$("lpPlayOnce7567"); if(!b)return; b.setAttribute("aria-pressed",String(lpOnce7567)); b.classList.toggle("active",lpOnce7567); }
  function lpOnceStop7567(){ if(!lpOnce7567)return; lpOnce7567=false; lpOncePaint7567(); }
  function countInStop7566(){ if(lpCountTimer7566!==null){clearInterval(lpCountTimer7566);lpCountTimer7566=null;} lpCountLeft7566=0; var m=$("lpCountInMsg7566"); if(m){m.hidden=true;m.textContent="";} }
  function countInStart7566(){
    if(loopA===null||!lpCountIn7566)return;
    countInStop7566();
    try{vid.pause();}catch(e){}
    lpCountLeft7566=3;
    var m=$("lpCountInMsg7566"); if(m){m.hidden=false;m.textContent=T("Count in:")+" "+lpCountLeft7566;}
    lpCountTimer7566=setInterval(function(){
      lpCountLeft7566--;
      if(lpCountLeft7566<=0){ countInStop7566(); try{var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){} return; }
      if(m)m.textContent=T("Count in:")+" "+lpCountLeft7566;
    },700);
  }
  function lpDrillDone(n){
    var end=Math.round((vid.playbackRate||1)*100)/100;
    var start=lpDrillStart===null?end:Math.round(lpDrillStart*100)/100;
    var base=T("Practice loop finished: {n} passes.").replace("{n}",n);
    if(Math.abs(end-start)<0.005){lpDrillLast7563=base;return base;}
    lpDrillLast7563=base+" "+T("Speed")+" "+start+"x "+T("to")+" "+end+"x";
    return lpDrillLast7563;
  }
  function lpDrillFinish7579(){
    lpRerun7579={a:loopA,b:loopB,limit:lpLoopLimit,ladder:lpLadder,cap:lpLadderCap,hold:lpLadderHold};
    if (typeof window.__vpLocalLoopDone8857 === "function") { try { window.__vpLocalLoopDone8857(lpRerun7579.limit); } catch (e) {} }
    lpDone14692 = lpRerun7579.limit || 0;
    lpLadderReset();
    lpLoopCount=0;
    // the drill is over, so the player stops on B rather than looping a passage nobody is drilling
    try{vid.pause();}catch(e){}
    /* Round 16518 (w11): the line above promised the player stops on B, and it stopped wherever the
       timeupdate tick found it - measured 12.40 s for a passage ending at 12.00, so a counted drill ended past
       the end of the passage and the loop line read B 0:12 over a playhead at 0:12.4. */
    try{vid.currentTime=loopB;}catch(e){}
    loopText(); lpLadderPaint();
  }
  function lpLadderReset(){
    if(lpLadder&&lpLadderBase!==null&&Math.abs((vid.playbackRate||1)-lpLadderBase)>0.004)lpLadderApply(lpLadderBase);
    lpLadderBase=null; lpLadderPass=0; lpLadderPaint();
  }
  var lpLoopChips=[];
  function lpLoopPaint(){lpLoopChips.forEach(function(c){c.classList.toggle("active",Number(c.dataset.n)===lpLoopLimit);c.setAttribute("aria-pressed",String(Number(c.dataset.n)===lpLoopLimit));});}
  // Round 7598: a viewer who wanted a still had to screenshot the whole screen. The chip beside the frame
  // steps saves the frame at the playhead as a PNG named with the source and the time. A source whose host
  // does not allow it cannot be captured at all - the canvas refuses - and that says so plainly instead of
  // saving a blank picture or doing nothing.
  (function () {
    var v = $("lpVideo"), host = $("lpFrameNext");
    if (!v || !host || !host.parentNode) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.id = "lpSaveFrame7598";
    var TAINT = "This source does not allow its picture to be saved.";
    function paint7598() { b.textContent = T("Save frame"); }
    (window.__relang = window.__relang || []).push(paint7598);
    function baseName7598() {
      var n = (v.dataset && v.dataset.fileName276) || "";
      if (!n) {
        var src = v.getAttribute("src") || "";
        try { var u = new URL(src, location.href); n = u.pathname.split("/").pop() || u.hostname || "frame"; } catch (e) { n = "frame"; }
      }
      n = String(n).replace(/\.[a-z0-9]+$/i, "").replace(/[^\w\u0900-\u097F\u0A80-\u0AFF .-]+/g, "-").replace(/\s+/g, " ").trim();
      return n || "frame";
    }
    function stamp7598(t) {
      var m = Math.floor(t / 60), sec = t - m * 60;
      return m + "m" + (sec < 10 ? "0" : "") + (Math.round(sec * 100) / 100) + "s";
    }
    function save7598(blob, name) {
      try {
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url; a.download = name; a.rel = "noopener";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
        toast(T("Frame download requested. Your browser chooses where it is saved."));
      } catch (e) { toast(T(TAINT)); }
    }
    b.addEventListener("click", function () {
      if (!v.getAttribute("src")) { window.toastFail9064(T("Open a video first, then save a frame.")); return; }
      if (!(v.videoWidth > 0) || v.readyState < 2) { window.toastFail9064(T("Wait for the picture to load, then save a frame.")); return; }
      var name = baseName7598() + "-" + stamp7598(v.currentTime || 0) + ".png";
      var cv = document.createElement("canvas");
      cv.width = v.videoWidth; cv.height = v.videoHeight;
      var ctx = null;
      try { ctx = cv.getContext("2d"); } catch (e) { ctx = null; }
      if (!ctx) { toast(T(TAINT)); return; }
      try { ctx.drawImage(v, 0, 0, cv.width, cv.height); } catch (e) { toast(T(TAINT)); return; }
      try {
        cv.toBlob(function (blob) {
          if (!blob) { toast(T(TAINT)); return; }
          save7598(blob, name);
        }, "image/png");
      } catch (e) { toast(T(TAINT)); }
    });
    // Round 7600: a loop is a passage, and reviewing a passage one still at a time means eight presses and
    // eight files. A strip chip beside the single frame saves evenly spaced frames across the loop as one
    // PNG. It is only offered while a loop is set - without a loop the single frame is the whole story - and
    // if any frame cannot be captured it names that frame and writes nothing, rather than saving a strip with
    // a hole in it.
    var sb = document.createElement("button");
    sb.type = "button"; sb.className = "chip"; sb.id = "lpSaveStrip7600"; sb.hidden = true;
    var STRIP_N7600 = 8, curA7600 = null, curB7600 = null;
    function stripPaint7600() { sb.textContent = T("Save strip"); sb.hidden = !(curA7600 !== null && curB7600 !== null); }
    (window.__relang = window.__relang || []).push(stripPaint7600);
    window.__vpStripLoop7600 = function (a, b) {
      curA7600 = (typeof a === "number") ? a : null;
      curB7600 = (typeof b === "number") ? b : null;
      stripPaint7600();
    };
    function seekTo7600(t) {
      return new Promise(function (resolve) {
        var done = false;
        function fin(ok) { if (done) return; done = true; try { v.removeEventListener("seeked", on); } catch (e) {} resolve(ok); }
        function on() { fin(true); }
        try { v.addEventListener("seeked", on); v.currentTime = t; } catch (e) { fin(false); return; }
        setTimeout(function () { fin(false); }, 2500);
      });
    }
    function grab7600(t) {
      return seekTo7600(t).then(function (ok) {
        if (!ok) return null;
        var cv = document.createElement("canvas");
        cv.width = v.videoWidth; cv.height = v.videoHeight;
        var ctx = cv.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(v, 0, 0, cv.width, cv.height);
        return cv;
      });
    }
    function compose7600(tiles, times) {
      var n = tiles.length;
      var tileW = 240, tileH = Math.round(tileW * (tiles[0].height / tiles[0].width)), pad = 4, labelH = 18;
      var out = document.createElement("canvas");
      out.width = n * tileW + (n + 1) * pad; out.height = tileH + labelH + pad * 2;
      var ctx = out.getContext("2d");
      ctx.fillStyle = "#101314"; ctx.fillRect(0, 0, out.width, out.height);
      for (var i = 0; i < n; i++) {
        var x = pad + i * (tileW + pad);
        ctx.drawImage(tiles[i], x, pad, tileW, tileH);
        ctx.fillStyle = "#e6f2ef"; ctx.font = "12px system-ui, sans-serif";
        ctx.fillText(stamp7598(times[i]), x + 2, pad + tileH + 13);
      }
      return out;
    }
    /* Round 17256 (toast component): this failure was raised through the plain toast, so the component could not tell it was a
       failure and handed back the success sentence it displaced. It goes through the app's own failure path now. */
    function fail7600(i) { window.toastFail9064(T("Frame {i} of {n} could not be captured. Nothing was saved.").replace("{i}", i).replace("{n}", STRIP_N7600)); }
    sb.addEventListener("click", function () {
      if (curA7600 === null || curB7600 === null) return;
      if (!(v.videoWidth > 0) || v.readyState < 2) { window.toastFail9064(T("Wait for the picture to load, then save a frame.")); return; }
      var a = curA7600, b = curB7600, len = b - a;
      if (!(len > 0)) { toast(T("The loop is already as small as it can get.")); return; }
      var wasAt = v.currentTime, wasPaused = v.paused;
      var times = [];
      for (var i = 0; i < STRIP_N7600; i++) {
        var t = a + (len * i) / (STRIP_N7600 - 1);
        times.push(Math.min(Math.max(a, t), Math.max(a, b - 0.05)));
      }
      sb.disabled = true; sb.textContent = T("Capturing frames...");
      var tiles = [], failed = 0, chain = Promise.resolve();
      times.forEach(function (t, idx) {
        chain = chain.then(function () {
          if (failed) return null;
          return grab7600(t).then(function (cv) { if (!cv) { failed = idx + 1; return null; } tiles.push(cv); return null; })
            .catch(function () { failed = idx + 1; return null; });
        });
      });
      chain.then(function () {
        try { v.currentTime = wasAt; if (!wasPaused) v.play(); } catch (e) {}
        if (failed) { sb.disabled = false; stripPaint7600(); fail7600(failed); return; }
        var out;
        try { out = compose7600(tiles, times); } catch (e) { sb.disabled = false; stripPaint7600(); fail7600(1); return; }
        var name = baseName7598() + "-" + stamp7598(a) + "-" + stamp7598(b) + "-strip.png";
        try {
          out.toBlob(function (blob) {
            sb.disabled = false; stripPaint7600();
            if (!blob) { fail7600(1); return; }
            save7598(blob, name);
          }, "image/png");
        } catch (e) { sb.disabled = false; stripPaint7600(); fail7600(1); }
      });
    });
    host.parentNode.appendChild(b);
    host.parentNode.appendChild(sb);
    paint7598(); stripPaint7600();
  })();
  // Round 6115 (w2): the clip button and its real-time note were wrapped for translation but had no
  // rows, so a Hindi or Gujarati loop card showed both in English. The note's facts (real time, 40
  // seconds, local files only) are all kept in both languages.
  window.vpTrAdd({
    "Save this loop as a clip": ["इस लूप को क्लिप के रूप में सेव करें", "આ લૂપને ક્લિપ તરીકે સેવ કરો"],
    "Recording runs in real time: a 40 second loop takes 40 seconds. Local files only.": ["रिकॉर्डिंग असली समय में चलती है: 40 सेकंड के लूप में 40 सेकंड लगते हैं. सिर्फ़ लोकल फ़ाइलें.", "રેકોર્ડિંગ સાચા સમયમાં ચાલે છે: 40 સેકન્ડના લૂપમાં 40 સેકન્ડ લાગે છે. ફક્ત લોકલ ફાઇલો."]
  });
  function loopText(){
    if(lpOnce7567&&lpOnceKey7575!==lpOnceKeyNow7575())lpOnceStop7567();
    $("lpLoopH").textContent=T("Local practice loop");$("lpSetA").textContent=T("Set A");$("lpSetB").textContent=T("Set B");$("lpLoopClear").textContent=T("Clear loop");
    $("lpSetB").disabled=loopA===null;$("lpLoopClear").disabled=loopA===null;
    // Round 7555: two chips that put the playhead exactly on a loop boundary. With a ladder pushing the
    // speed up, restarting a drill meant hunting the playhead back to A by hand.
    if($("lpJumpA7555")){$("lpJumpA7555").textContent=T("Jump to A");$("lpJumpA7555").disabled=loopA===null;}
    if($("lpJumpB7555")){$("lpJumpB7555").textContent=T("Jump to B");$("lpJumpB7555").disabled=loopB===null;}
    // Round 7556: one tap starts the drill over - playhead on A, pass count back to the first pass, and
    // the speed back to where the ladder began - instead of three separate fixes by hand.
    if($("lpRestartDrill7556")){$("lpRestartDrill7556").textContent=T("Restart drill");$("lpRestartDrill7556").disabled=loopA===null;}
    if($("lpPlayOnce7567")){$("lpPlayOnce7567").textContent=T("Play once");$("lpPlayOnce7567").disabled=(loopA===null||loopB===null);}
    if($("lpLoopClip7609")){$("lpLoopClip7609").textContent=T("Save this loop as a clip");$("lpLoopClip7609").disabled=(loopA===null||loopB===null);}
    if($("lpJumpWhy7615"))$("lpJumpWhy7615").textContent=(loopA===null||loopB===null)?T("Set both ends to jump between them."):"";
    if($("lpNextEnd7616")){$("lpNextEnd7616").textContent=T("Next end");$("lpNextEnd7616").disabled=(loopA===null||loopB===null);}
    if($("lpLoopClipHint7609"))$("lpLoopClipHint7609").textContent=T("Recording runs in real time: a 40 second loop takes 40 seconds. Local files only.");
    // Round 7558: framing a passage to the note usually needs one end moved a fraction of a second, which
    // used to mean setting both ends again. These move one end by a quarter second, held to repeat.
    if($("lpTrimLab7558"))$("lpTrimLab7558").textContent=T("Trim:");
    if($("lpLoopSizeRow7562")){$("lpLoopSizeLab7562").textContent=T("Loop size:");
      [].forEach.call($("lpLoopSizeRow7562").querySelectorAll(".chip"),function(c){c.disabled=(loopA===null||loopB===null);});}
    if($("lpTrimRow7558"))[].forEach.call($("lpTrimRow7558").querySelectorAll(".chip"),function(c){
      var d=c.dataset.trim;c.disabled=(d.charAt(0)==="a")?loopA===null:loopB===null;
    });
    var cnt=(lpLoopLimit>0&&loopB!==null&&!lpDone14692)?" · "+T("Pass {a} of {b}").replace("{a}",Math.min(lpLoopCount+1,lpLoopLimit)).replace("{b}",lpLoopLimit):"";
    // Round 7560: trimming an end a quarter second at a time is shaping the length of the passage, so the
    // loop line says that length instead of leaving it to be worked out in your head.
    var len7560=(loopA!==null&&loopB!==null)?((Math.round((loopB-loopA)*10)/10)+"s"):"";
    // Round 8817: the card prints its own arithmetic - two ends and the length between them - so all three views of
    // the loop say the same time. lfmt floored, and every trim chip moves an end by a quarter second (7558), so two
    // presses of B+ left the line reading "A 0:05  / B 0:12 · 7.5s": a loop starting at five seconds, seven and a
    // half long, ending at 0:12, above boxes reading 0:12 while the handles said 0:12.5. Worse, the box is the
    // editable record of the loop, so Enter in it after a trim put the end back to 0:12 and lost the trim (7624's
    // concern). The ends now carry the length's precision, in the line and in the boxes. Whole seconds are unchanged.
    var end8817=function(x){return (typeof window.__vpClock8816==="function")?window.__vpClock8816(x,true):lfmt(x);};
    $("lpLoopMsg").textContent=(loopA!==null?"A "+end8817(loopA)+" ":"")+(loopB!==null?" / B "+end8817(loopB)+(len7560?" · "+len7560:"")+" · "+(lpDone14692?T("Practice loop finished: {n} passes.").replace("{n}",lpDone14692):T("Loop active")+cnt):(loopA!==null?"· "+T("Set B at least 0.5 seconds later."):T("Set A, then set B at least 0.5 seconds later.")));/* Round 16445 (w11): with A set and B not, this line read "A 0:10 Set A, then set B at least 0.5 seconds later." - two sentences glued by a space, and it asked for the end that was already set. */
    if($("lpTrimStepRow7569"))[].forEach.call($("lpTrimStepRow7569").querySelectorAll(".chip"),function(c){c.disabled=(loopA===null&&loopB===null);});
    if(window.__vpLoopHandles7587)window.__vpLoopHandles7587(loopA,loopB);
    if(window.__vpStripLoop7600)window.__vpStripLoop7600(loopA,loopB);
    var rrRow7579=$("lpRerunRow7579"); if(rrRow7579)rrRow7579.hidden=!(lpRerun7579&&lpRerun7579.a===loopA&&lpRerun7579.b===loopB);
    var last7563=$("lpDrillLast7563"); if(last7563){last7563.hidden=!lpDrillLast7563;last7563.textContent=lpDrillLast7563;}
    // Round 7624: the two typed boxes are a view of the loop, not a memory of the last edit. Opening a
    // different file clears the loop and this line says so, but the boxes kept the previous file's times -
    // so the card said "Set A, then set B" above a complete loop belonging to another video, and anything
    // that reads those boxes (Enter in a field, a Halve chip) would arm a loop at the wrong timestamps.
    // They follow the loop now, in the one place the loop is painted, so a remembered loop still shows its
    // own times when it comes back and a dropped one leaves nothing behind.
    if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550();
    lpLoopPaint();
  }
  // Round 7599: this card painted its labels when it was built and never again, so a live language switch left
  // the practice drill in English until the page reloaded, while the cards beside it repainted at once. It
  // registers the same relang hook they use. loopText and lpLadderPaint repaint everything that has its own
  // paint function; the two labels that were only ever written once - the ladder row and its "up to" - are
  // written here, so no label in the card is left behind.
  (window.__relang = window.__relang || []).push(function () {
    try { loopText(); } catch (e) {}
    try { lpLadderPaint(); } catch (e) {}
    try { var labLadder = $("lpLadderLab7554"); if (labLadder) labLadder.textContent = T("Practice ladder:"); } catch (e) {}
    try { var labCap = $("lpLadderCapLab7554"); if (labCap) labCap.textContent = T("up to"); } catch (e) {}
    // Round 8741: the chips were built once, so the step chip that reads "Off" kept English after a switch while
    // the labels beside it turned. Repaint every chip that carries a word, and the hold label, from T().
    try { var holdL = $("lpLadderHoldLab7559"); if (holdL) holdL.textContent = T("Step up every"); } catch (e) {}
    try { var stRow = $("lpLadderRow7554"); if (stRow) Array.prototype.forEach.call(stRow.querySelectorAll("button[data-step]"), function (c8741) { var n8741 = String(c8741.dataset.step); c8741.textContent = (n8741 === "0") ? T("Off") : "+" + n8741 + "%"; }); } catch (e) {}
  });
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.style.marginTop="6px";row.id="lpLoopCountRow278";
    var lab=document.createElement("span");lab.className="hint";lab.id="lpLoopCountLab278";row.appendChild(lab);
    row.setAttribute("role","group");row.setAttribute("aria-labelledby","lpLoopCountLab278");
    [0,2,3,5,10].forEach(function(n){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.n=n;c.textContent=n===0?"∞":n+"×";
      c.addEventListener("click",function(){
        lpLoopLimit=n;lpLoopCount=0;loopText();
        // Round 7549: changing the count while this file's loop is remembered updates the stored row,
        // so the next open brings back the count you last chose rather than the one saved earlier.
        var kk7549=lpLoopKey7547();
        if(kk7549&&lpLoops7547()[kk7549]&&loopA!==null&&loopB!==null)lpLoopSave7547(loopA,loopB);
      });
      row.appendChild(c);lpLoopChips.push(c);
    });
    box.insertBefore(row,$("lpLoopMsg"));
    function labPaint(){lab.textContent=T("Repeat:");}
    (window.__relang=window.__relang||[]).push(labPaint);labPaint();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.id="lpLadderRow7554";row.style.marginTop="6px";
    var lab=document.createElement("span");lab.className="hint";lab.id="lpLadderLab7554";lab.textContent=T("Practice ladder:");row.appendChild(lab);
    row.setAttribute("role","group");row.setAttribute("aria-labelledby","lpLadderLab7554");
    [0,5,10,20].forEach(function(n){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.step=n;c.textContent=n===0?T("Off"):"+"+n+"%";
      c.addEventListener("click",function(){lpLadder=n;lpLadderBase=n?(vid.playbackRate||1):null;lpLadderPass=0;lpDrillStart=vid.playbackRate||1;lpLadderPaint();});
      row.appendChild(c);lpLadderChips.push(c);
    });
    var capLab=document.createElement("span");capLab.className="hint";capLab.id="lpLadderCapLab7554";capLab.textContent=T("up to");row.appendChild(capLab);
    [1.5,2,3].forEach(function(v){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.cap=v;c.textContent=v+"x";
      c.addEventListener("click",function(){lpLadderCap=v;lpLadderPaint();});
      row.appendChild(c);lpLadderCapChips.push(c);
    });
    // Round 7561: with the hold chips in the same row, the ladder row wrapped mid-group and its own line
    // flowed inline after the chips, reading as part of the chip list. The hold gets its own row and the
    // ladder line a full row under it.
    var hrow=document.createElement("div");hrow.className="row";hrow.id="lpLadderHoldRow7561";hrow.style.marginTop="4px";
    var holdLab=document.createElement("span");holdLab.className="hint";holdLab.id="lpLadderHoldLab7559";holdLab.textContent=T("Step up every");hrow.appendChild(holdLab);
    [1,2,3].forEach(function(n){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.hold=n;c.textContent=String(n);
      c.setAttribute("aria-label",T("Step up every")+" "+n+" "+T("passes"));
      c.addEventListener("click",function(){lpLadderHold=n;lpLadderPass=0;lpLadderPaint();});
      hrow.appendChild(c);lpLadderHoldChips.push(c);
    });
    var passLab=document.createElement("span");passLab.className="hint";passLab.id="lpLadderPassLab7559";passLab.textContent=T("passes");hrow.appendChild(passLab);
    var line=document.createElement("p");line.className="hint";line.id="lpLadderLine7554";line.style.flexBasis="100%";line.style.margin="4px 0 0";hrow.appendChild(line);
    box.insertBefore(row,$("lpLoopMsg"));box.insertBefore(hrow,$("lpLoopMsg"));
    (window.__relang=window.__relang||[]).push(lpLadderPaint);lpLadderPaint();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.id="lpJumpRow7555";row.style.marginTop="6px";
    // Round 7615: jumping to an end set the playhead and left it playing, so with the loop armed the loop pulled
    // it straight back to A - a jump that undid itself in half a second. It also landed wherever the time fell
    // rather than on the frame that end was set on, and said nothing about where it had gone. It pauses now, lands
    // on the frame the end was set on, and names that frame in the loop box.
    function snap7615(t){
      var step=(window.__vpFrameStep7604&&window.__vpFrameStep7604())||0;
      if(!(step>0)) return {t:Math.max(0,t),frame:null};
      var f=Math.floor(t/step+1e-6);
      return {t:Math.max(0,f*step),frame:f};
    }
    function jumpEnd7615(which){
      var target=which==="A"?loopA:loopB;
      if(target===null||target===undefined)return false;
      var s=snap7615(target);
      try{vid.pause();}catch(e){}
      try{vid.currentTime=Math.max(0,Math.min(s.t,(loopLen8813()||s.t)));}catch(e){}
      loopText();
      var msg=$("lpLoopMsg");
      if(msg) msg.textContent = s.frame===null
        ? T(which==="A"?"At A":"At B")
        : T(which==="A"?"At A, frame {n}":"At B, frame {n}").replace("{n}",String(s.frame));
      return true;
    }
    window.__vpJumpEnd7615=jumpEnd7615;
    var a=document.createElement("button");a.type="button";a.className="chip";a.id="lpJumpA7555";a.disabled=true;
    a.addEventListener("click",function(){ jumpEnd7615("A"); });
    var b=document.createElement("button");b.type="button";b.className="chip";b.id="lpJumpB7555";b.disabled=true;
    b.addEventListener("click",function(){ jumpEnd7615("B"); });
    // Round 7616: one control that walks A, then B, then A again, for comparing the two ends by eye. It is a
    // plain button that keeps its focus, so a keyboard reader Tabs to it once and presses Enter or Space
    // to keep cycling - the keyboard half of the key that was asked for, without taking a key that the
    // rest of the page already uses (every letter and nearly every punctuation key is bound).
    var next=document.createElement("button");next.type="button";next.className="chip";next.id="lpNextEnd7616";next.disabled=true;
    next.addEventListener("click",function(){
      if(loopA===null||loopB===null)return;
      var st=(window.__vpFrameStep7604&&window.__vpFrameStep7604())||0;
      var aT=st>0?Math.floor(loopA/st+1e-6)*st:loopA;
      var atA=Math.abs(vid.currentTime-aT)<(st>0?st/2:0.05);
      jumpEnd7615(atA?"B":"A");
    });
    row.appendChild(a);row.appendChild(b);row.appendChild(next);
    var why=document.createElement("span");why.className="hint";why.id="lpJumpWhy7615";
    row.appendChild(why);
    box.insertBefore(row,$("lpLoopMsg"));
    loopText();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var host=$("lpJumpRow7555")||box;
    var b=document.createElement("button");b.type="button";b.className="chip";b.id="lpRestartDrill7556";b.disabled=true;
    b.addEventListener("click",function(){
      if(loopA===null)return;
      lpLadderReset(); lpLoopCount=0; lpDrillStart=vid.playbackRate||1;
      try{vid.currentTime=Math.max(0,Math.min(loopA,(loopLen8813()||loopA)));}catch(e){}
      loopText();
      if(lpCountIn7566){countInStart7566();return;}
      try{var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}
    });
    host.appendChild(b);
    var once=document.createElement("button");once.type="button";once.className="chip";once.id="lpPlayOnce7567";once.disabled=true;
    once.setAttribute("aria-pressed","false");
    once.addEventListener("click",function(){
      if(loopA===null||loopB===null)return;
      lpOnce7567=true; lpOnceKey7575=lpOnceKeyNow7575(); lpOncePaint7567();
      try{vid.currentTime=Math.max(0,Math.min(loopA,(loopLen8813()||loopA)));}catch(e){}
      // Round 7573: with Count in on, Play once started the pass straight away - the one place in the loop
      // box that ignored the count the user had turned on. It waits for the count like Restart drill does,
      // and the single pass still stops at B.
      if(lpCountIn7566){ countInStart7566(); return; }
      countInStop7566();
      try{var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}
    });
    host.appendChild(once);
    // Round 7609: save the loop that is marked, as a clip. The note beside it says the one thing that
    // matters before a press: this records while the file plays, so the clip takes as long as the loop.
    var clip7609=document.createElement("button");clip7609.type="button";clip7609.className="chip";clip7609.id="lpLoopClip7609";clip7609.disabled=true;
    clip7609.addEventListener("click",function(){
      if(loopA===null||loopB===null)return;
      if(typeof window.__vpClipFromLoop7609!=="function")return;
      window.__vpClipFromLoop7609(loopA,loopB);
    });
    host.appendChild(clip7609);
    var clipHint7609=document.createElement("p");clipHint7609.className="hint";clipHint7609.id="lpLoopClipHint7609";
    box.insertBefore(clipHint7609,$("lpLoopMsg"));
    loopText();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.id="lpTrimRow7558";row.style.marginTop="6px";
    var lab=document.createElement("span");lab.className="hint";lab.id="lpTrimLab7558";lab.textContent=T("Trim:");row.appendChild(lab);
    row.setAttribute("role","group");row.setAttribute("aria-labelledby","lpTrimLab7558");
    var STEP7558=0.25, GAP7558=0.5, hold7558=null;
    // Round 7569: a quarter second is right for framing a note and slow for cutting a long passage down.
    // The trim chips read the step from here, so the switch and the hold-to-repeat move by the same amount.
    var trimStep7569=STEP7558;
    function paint7558(){ loopText(); if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550(); }
    function rnd7558(v){return Math.round(v*100)/100;}
    // one end moves; it can never reach the other, and the ladder, the pass count and the remembered row
    // are left alone - trimming is the same session-only change as setting A or B by hand.
    var refuseWhy16539="", refuseAt16539=0;
    /* Round 16539 (w11): every trim chip refused in silence when its end could not move - measured on the base
       with a 0:10-0:12 loop: A+ stopped at 0:11.5 (the 0.5 s the two ends must keep between them) and said nothing,
       and A- at the start of the file and B+ at the end of the file did the same, with the chip live the whole time.
       Halve and Double already say why they cannot go further; the four trim chips say it now, once per press rather
       than once per 200 ms while the chip is held. */
    function refuse16539(why){ var t16539=Date.now();
      if(refuseWhy16539===why&&t16539-refuseAt16539<1200)return;
      refuseWhy16539=why; refuseAt16539=t16539;
      var say=why==="start"?T("The loop already starts at the beginning of the video.")
        :why==="end"?T("The loop already runs to the end of the video.")
        :T("The loop is already as small as it can get.");
      try{ if(typeof toast==="function") toast(say); }catch(e){} }
    function step7558(d){
      if(lpCountTimer7566!==null)countInStop7566();
      if(d==="a-"){ if(loopA===null)return; if(loopA<=0){ refuse16539("start"); return; } loopA=Math.max(0,rnd7558(loopA-trimStep7569)); }
      else if(d==="a+"){ if(loopA===null||loopB===null)return; if(loopA+trimStep7569>loopB-GAP7558){ refuse16539("gap"); return; } loopA=rnd7558(loopA+trimStep7569); }
      else if(d==="b-"){ if(loopA===null||loopB===null)return; if(loopB-trimStep7569<loopA+GAP7558){ refuse16539("gap"); return; } loopB=rnd7558(loopB-trimStep7569); }
      else { if(loopB===null)return; var lim=Math.max(0,(loopLen8813()||loopB)-0.05); if(loopA!==null&&loopB+trimStep7569>lim){ refuse16539("end"); return; } loopB=rnd7558(Math.min(lim,loopB+trimStep7569)); }
      paint7558();
    }
    function stop7558(){ if(hold7558!==null){clearInterval(hold7558);hold7558=null;} }
    function start7558(d){ stop7558(); step7558(d); hold7558=setInterval(function(){step7558(d);},200); }
    // Round 6131 (w2): these chips and the step chips below carry their words in aria-label only, and
    // those were set once at build time - so a language switch left English labels on a translated
    // row. Both lists remember their English key and repaint on a language change.
    var trimChips7569 = [];
    [["a-",T("Loop start earlier"),"Loop start earlier"],["a+",T("Loop start later"),"Loop start later"],["b-",T("Loop end earlier"),"Loop end earlier"],["b+",T("Loop end later"),"Loop end later"]].forEach(function(pair){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.trim=pair[0];c.disabled=true;
      c.setAttribute("aria-label",pair[1]);
      c.textContent=pair[0]==="a-"?"A \u2212":pair[0]==="a+"?"A +":pair[0]==="b-"?"B \u2212":"B +";
      c.addEventListener("pointerdown",function(e){ if(e.button&&e.button!==0)return; start7558(pair[0]); });
      ["pointerup","pointercancel","pointerleave"].forEach(function(ev){c.addEventListener(ev,stop7558);});
      c.addEventListener("click",function(e){ if(e.detail===0)step7558(pair[0]); });
      c.dataset.label=pair[2]||"";
      trimChips7569.push([c,pair[2]]);
      row.appendChild(c);
    });
    // Round 7569: the step switch sits on its own row under the trim chips, and the chip that is in force
    // says so - pressed and highlighted - so the coarse step is never a hidden mode.
    var stepRow=document.createElement("div");stepRow.className="row";stepRow.id="lpTrimStepRow7569";stepRow.style.marginTop="6px";
    var stepLab=document.createElement("span");stepLab.className="hint";stepLab.id="lpTrimStepLab7569";stepLab.textContent=T("Trim step:");stepRow.appendChild(stepLab);
    stepRow.setAttribute("role","group");stepRow.setAttribute("aria-labelledby","lpTrimStepLab7569");
    var stepChips7569=[];
    [["fine",0.25,"\u00bc s",T("Trim step: a quarter second"),"Trim step: a quarter second"],["coarse",1,"1 s",T("Trim step: one second"),"Trim step: one second"]].forEach(function(t){
      var c=document.createElement("button");c.type="button";c.className="chip";c.disabled=true;
      c.id=(t[0]==="fine"?"lpTrimStepFine7569":"lpTrimStepCoarse7569");
      c.dataset.trimstep=t[0];c.textContent=t[2];c.setAttribute("aria-label",t[3]);c.dataset.label=t[4]||"";
      c.addEventListener("click",function(){ stop7558(); trimStep7569=t[1]; stepPaint7569(); });
      stepChips7569.push(c);stepRow.appendChild(c);
    });
    function stepPaint7569(){
      stepChips7569.forEach(function(c){
        var on=(c.dataset.trimstep==="fine")?(trimStep7569===0.25):(trimStep7569===1);
        c.setAttribute("aria-pressed",on?"true":"false");
        c.classList.toggle("active",on);
        c.setAttribute("aria-label", c.textContent + " - " + T(c.dataset.label||""));
      });
      trimChips7569.forEach(function(p){ p[0].setAttribute("aria-label", p[0].textContent + " - " + T(p[1])); });
      stepLab.textContent=T("Trim step:");
    }
    (window.__relang=window.__relang||[]).push(stepPaint7569);
    stepPaint7569();
    window.addEventListener("blur",stop7558);
    box.insertBefore(row,$("lpLoopMsg"));
    // Round 7572: the step row was inserted before the trim row, so "Trim step:" sat above the chips it
    // changes and read as a separate control. It belongs directly under them.
    row.parentNode.insertBefore(stepRow,row.nextSibling);
    loopText();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.id="lpLoopSizeRow7562";row.style.marginTop="6px";
    var lab=document.createElement("span");lab.className="hint";lab.id="lpLoopSizeLab7562";lab.textContent=T("Loop size:");row.appendChild(lab);
    row.setAttribute("role","group");row.setAttribute("aria-labelledby","lpLoopSizeLab7562");
    var GAP7562=0.5;
    // Round 7577: at the half-second floor Halve and Halve here did nothing and said nothing, so pressing
    // them again and again looked broken. They say the loop is as small as it can get.
    function tooSmall7577(){ toast(T("The loop is already as small as it can get.")); }
    function tooLong16471(){ toast(T("The loop already runs to the end of the video.")); }
    function rnd7562(v){return Math.round(v*100)/100;}
    // Round 7562: drilling a trouble spot means making the loop smaller and smaller around the same place.
    // Both chips keep the centre of the loop where it is, never let an end pass the other, and never go
    // past the file. Like the trim chips this is a session change: the ladder, the count and the remembered
    // row are left alone.
    // Round 7565: the half a drill actually wants is the one you are standing in. When a mistake is heard at
    // 0:08 inside a 0:05-0:13 loop, Halve here narrows to 0:05-0:09 instead of the centre of the passage.
    function sizeHere7565(){
      if(lpCountTimer7566!==null)countInStop7566();
      if(loopA===null||loopB===null)return;
      var dur=loopLen8813()||0, t=vid.currentTime||0, len=loopB-loopA, c=(loopA+loopB)/2;
      if(!(len>0)||!(dur>0))return;
      // Round 7576: Halve here with the playhead outside the loop did nothing and said nothing, which
      // reads as a broken chip. It now says where the playhead has to be, like the shift-drag hint does.
      if(t<loopA||t>loopB){ toast(T("Move the playhead inside the loop to halve at it.")); return; }
      var half=len/2;
      if(half<GAP7562){ tooSmall7577(); return; }
      var a=t<=c?loopA:c, b=t<=c?c:loopB;
      if(b-a<GAP7562){ tooSmall7577(); return; }
      loopA=rnd7562(a); loopB=rnd7562(b); lpLoopCount=0;
      loopText(); if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550();
    }
    function size7562(factor){
      if(lpCountTimer7566!==null)countInStop7566();
      if(loopA===null||loopB===null)return;
      var dur=loopLen8813()||0, len=loopB-loopA, c=(loopA+loopB)/2, next=len*factor;
      if(!(len>0)||!(dur>0))return;
      if(next<GAP7562){ tooSmall7577(); return; }
      if(next>dur-0.1)next=dur-0.1;
      var a=Math.max(0,rnd7562(c-next/2)), b=Math.min(rnd7562(dur-0.05),rnd7562(c+next/2));
      if(b-a<GAP7562){ tooSmall7577(); return; }
      /* Round 16471 (w11): near the end of the file Double cannot keep its promise - it clamps to the file, so
         the loop grows by a fraction and then stops growing at all, and that last press did nothing and said nothing
         while the chip stayed live. Halve has had its own sentence for its limit since 7577; Double has one now. */
      if(b-a<=len+0.01){ tooLong16471(); return; }
      loopA=a; loopB=b; lpLoopCount=0;
      loopText(); if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550();
    }
[["here",T("Halve at the playhead"),sizeHere7565],["half",T("Halve the loop"),function(){size7562(0.5);}],["double",T("Double the loop"),function(){size7562(2);}]].forEach(function(pair){
      var c=document.createElement("button");c.type="button";c.className="chip";c.dataset.size=pair[0];c.disabled=true;
      c.setAttribute("aria-label",pair[1]);c.textContent=pair[0]==="here"?T("Halve here"):pair[0]==="half"?T("Halve"):T("Double");
      c.addEventListener("click",pair[2]);
      row.appendChild(c);
    });
    // Round 6098 fix (w2): the halve and double chips were labelled at build time too, so they kept
    // "Halve here", "Halve" and "Double" - visible text and accessible name - after a language switch.
    function sizePaint7562(){
      [].forEach.call(row.querySelectorAll(".chip"),function(c){
        var k=c.dataset.size;
        c.setAttribute("aria-label", k==="here"?T("Halve at the playhead"):k==="half"?T("Halve the loop"):T("Double the loop"));
        c.textContent = k==="here"?T("Halve here"):k==="half"?T("Halve"):T("Double");
      });
    }
    (window.__relang=window.__relang||[]).push(sizePaint7562);
    sizePaint7562();
    box.insertBefore(row,$("lpLoopMsg"));
    loopText();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var p=document.createElement("p");p.className="hint";p.id="lpDrillLast7563";p.hidden=true;
    box.insertBefore(p,$("lpLoopMsg").nextSibling);
    // Round 7579: one press re-arms the drill that just finished - same passage, same pass count, same ladder.
    var rrRow=document.createElement("div");rrRow.className="row";rrRow.id="lpRerunRow7579";rrRow.style.marginTop="6px";rrRow.hidden=true;
    var rr=document.createElement("button");rr.type="button";rr.className="chip";rr.id="lpRerun7579";
    function rrPaint7579(){ rr.textContent=T("Run it again"); }
    rr.addEventListener("click",function(){
      if(!lpRerun7579)return;
      if(lpRerun7579.a!==loopA||lpRerun7579.b!==loopB)return;
      countInStop7566();
      loopA=lpRerun7579.a; loopB=lpRerun7579.b; lpLoopLimit=lpRerun7579.limit;
      lpLadder=lpRerun7579.ladder; lpLadderCap=lpRerun7579.cap; lpLadderHold=lpRerun7579.hold;
      lpLoopCount=0; lpLadderPass=0; lpLadderBase=lpLadder?(vid.playbackRate||1):null;
      try{vid.currentTime=Math.max(0,Math.min(loopA,(loopLen8813()||loopA)));}catch(e){}
      loopText(); lpLadderPaint(); if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550();
      if(lpCountIn7566){ countInStart7566(); return; }
      try{var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}
    });
    rrRow.appendChild(rr);
    box.insertBefore(rrRow,p.nextSibling);
    (window.__relang=window.__relang||[]).push(rrPaint7579);rrPaint7579();
  })();
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    var row=document.createElement("div");row.className="row";row.id="lpCountInRow7566";row.style.marginTop="6px";
    var c=document.createElement("button");c.type="button";c.className="chip";c.id="lpCountIn7566";c.setAttribute("aria-pressed","false");
    function paint7566(){c.textContent="\u23F1 "+T("Count in")+": "+(lpCountIn7566?T("on"):T("off"));c.setAttribute("aria-pressed",String(lpCountIn7566));c.classList.toggle("active",lpCountIn7566);}
    c.addEventListener("click",function(){lpCountIn7566=!lpCountIn7566;paint7566();if(!lpCountIn7566)countInStop7566();});
    row.appendChild(c);
    var msg=document.createElement("span");msg.className="hint";msg.id="lpCountInMsg7566";msg.hidden=true;msg.setAttribute("role","status");
    row.appendChild(msg);
    box.insertBefore(row,$("lpLoopMsg"));
    (window.__relang=window.__relang||[]).push(paint7566);paint7566();
    document.addEventListener("pointerdown",function(){ if(lpCountTimer7566!==null)countInStop7566(); },true);
    document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&lpCountTimer7566!==null){countInStop7566();e.preventDefault();} },true);
    ["lpSetA","lpSetB","lpLoopClear","lpJumpA7555","lpJumpB7555"].forEach(function(id){var b=$(id);if(b)b.addEventListener("click",countInStop7566);});
  })();
  // Round 7574: Play once was armed for a loop and stayed armed when that loop was cleared, so the next
  // loop played one pass and stopped as if Play once had been pressed for it. Every path that drops the
  // loop drops the armed pass with it.
  function resetLocalLoop(){clearChLoopNote411();loopA=null;loopB=null;lpLoopCount=0;lpDone14692=0;lpLoopLimit=0;if(typeof lpLoopPaint==="function")lpLoopPaint();lpRerun7579=null;if(typeof lpOnceStop7567==="function")lpOnceStop7567();loopText();}
  // Round 7547: the practice loop was forgotten the moment the file closed, so a passage you were
  // drilling had to be found again every time. "Remember this loop" keeps it per file - keyed by the
  // name, the byte size and the last-modified time like the other per-file memories - up to as many files as the
  // shelf holds (window.__vpRecentMax12836, round 13103), oldest forgotten and named, and brings it back when that file
  // opens again.
  var LPLOOP7547 = "vp-lploops.v1";
  function lpLoops7547() { try { var o = JSON.parse(localStorage.getItem(LPLOOP7547) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function lpLoopKey7547() { var d = (vid && vid.dataset) || {}; if (!d.fileName276) return ""; return d.fileName276 + "|" + (d.fileSize5575 || "") + "|" + (d.fileModified7544 || ""); }
  // Round 7548: two picked files that share a name make that name ambiguous, so neither adopts a row
  // saved by an older build under the bare name.
  window.__vpNameAmbiguous7548 = function (nm) {
    if (!nm) return false;
    var c = 0; for (var i = 0; i < localFiles.length; i++) { if (localFiles[i] && localFiles[i].name === nm) c++; }
    return c > 1;
  };
  // Round 7549: the repeat count belongs to the remembered loop. A passage drilled ten times came back
  // as an endless loop because only A and B were stored, so the row now carries the count as well.
  /* Round 13103 (w3-storage): vp-lploops.v1 held the practice loops for 25 files - round 7547's comment said so - while the shelf holds
     40, so a person who drilled passages on thirty files kept the last twenty-five they saved and lost the rest with no word.
     Twenty-five loop records are a few kilobytes, so the number was never about space; it is the shelf's, read from the
     constant round 13071 wrote. This trim takes no number of its own and returns the keys it dropped, and the save leaves the
     dropped file's name where the message can read it. */
  window.__vpTrimLoops13103 = function (m) {
    var keep = window.__vpRecentMax12836, dropped = [];
    if (!(keep > 0)) return dropped;
    var ks = Object.keys(m);
    while (ks.length > keep) { var k = ks.shift(); dropped.push(k); delete m[k]; }
    return dropped;
  };
  window.__vpLoopDrop13103 = "";
  /* The name the message shows is the file the trim actually dropped - the oldest record in the store - taken from the
     trim's own list rather than re-derived somewhere else. */
  window.vpLoopDropName13103 = function (dropped) {
    return (dropped && dropped.length) ? String(dropped[0]).split("|")[0] : "";
  };
  function lpLoopSave7547(a, b) {
    var k = lpLoopKey7547(); if (!k) return false;
    var o = lpLoops7547();
    delete o[k];
    if (a != null && b != null) o[k] = { a: a, b: b, n: lpLoopLimit, l: lpLadder, c: lpLadderCap, h: lpLadderHold };
    var dropped13103 = window.__vpTrimLoops13103(o); window.__vpLoopDrop13103 = window.vpLoopDropName13103(dropped13103);
    try { localStorage.setItem(LPLOOP7547, JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  (function () {
    var box = $("lpLoopBox"), msgEl = $("lpLoopMsg"); if (!box || !msgEl) return;
    var row = document.createElement("div"); row.className = "row"; row.id = "lpLoopMemRow7547";
    var chip = document.createElement("button"); chip.type = "button"; chip.className = "chip"; chip.id = "lpLoopMem7547"; chip.setAttribute("aria-pressed", "false");
    row.appendChild(chip); box.insertBefore(row, msgEl);
    function on7547() { var k = lpLoopKey7547(); return !!(k && lpLoops7547()[k]); }
    function paint7547() { chip.textContent = "\uD83D\uDCCC " + T("Remember this loop") + ": " + (on7547() ? T("on") : T("off")); chip.setAttribute("aria-pressed", String(on7547())); }
    chip.addEventListener("click", function () {
      if (on7547()) { var okLoop312304 = lpLoopSave7547(null, null); paint7547();
        // Round 12304 (w17): lpLoopSave7547() answers true or false, and the set path beside this one reads it.
        if (okLoop312304 === false) { window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")); return; }
        toast(T("Loop memory removed for this video.")); return; }
      if (loopA == null || loopB == null) { window.toastFail9064(T("Set A and B first to remember them.")); return; }
      if (!lpLoopSave7547(loopA, loopB)) { window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")); return; }
      if (window.__vpLoopDrop13103) toast(T("Practice loops are full at {n} files. The loop saved for \"{f}\" was dropped.").replace("{n}", String(window.__vpRecentMax12836)).replace("{f}", window.__vpLoopDrop13103));
      else toast(T("Loop remembered - it comes back when this video loads again.")); paint7547();
    });
    (window.__relang = window.__relang || []).push(paint7547); paint7547();
    window.__vpLoopMemPaint7547 = paint7547;
  })();
  // Round 8802: setting A only records the playhead, and the playhead is known even when the file's length is
  // not - a MediaRecorder webm, or anything still being written, reports Infinity. The guard that refused it
  // silently is gone: pressing a control and having the card behave as if you had not is the worst of the three
  // ways to say no, and there was nothing to say no to.
  // Round 14681 (w15): the A-B panel reads the engine's own count, so its readout cannot claim 0/3 while the file loops.
  window.__vpLocalLoop8857 = function () { return { a: loopA, b: loopB, count: lpLoopCount, limit: lpLoopLimit }; };
  window.__vpSetLocalLoop8857 = function (a, b) { loopA = a; loopB = b; lpLoopCount = 0; lpDone14692 = 0; loopText(); try { vid.currentTime = a; } catch (e) {} localPlay(); };
  // Round 14605 (w15): the A-B panel can start a device-file loop now, so it needs the way to stop one - the practice
  // loop's own reset, not a second engine.
  window.__vpClearLocalLoop8857 = function () { resetLocalLoop(); };
  // Round 14681 (w15): the A-B panel's limit chips and rest breather, handed to the engine that does the looping.
  var lpRest14681 = 0;
  // Round 14692 (w15): the passes a finished count ended with. lpDrillFinish7579 reset the count to 0 and the box then
  // painted "Loop active · Pass 1 of 3" over a repeat that had already finished.
  var lpDone14692 = 0;
  window.__vpSetLocalLoopLimit8857 = function (n) { lpLoopLimit = n | 0; lpLoopCount = 0; lpDone14692 = 0; loopText(); if (typeof lpLoopPaint === "function") lpLoopPaint(); };
  window.__vpSetLocalLoopRest8857 = function (n) { lpRest14681 = n | 0; };
  $("lpSetA").addEventListener("click",function(){loopUndoClose7568();var la8813=loopLen8813();if(la8813&&la8813<=0)return;loopA=vid.currentTime;loopB=null;lpLoopCount=0;loopText();});
  // Round 8802: B is the end of the passage, so it is placed against the file's length - and while that length
  // is not known the card says so instead of arming a loop it cannot place. The sentence carries the way
  // forward, because a refusal without one reads as a bug in a card that has already explained how to set a loop.
  $("lpSetB").addEventListener("click",function(){if(loopA===null)return;var lb8813=loopLen8813();if(!lb8813){$("lpLoopMsg").textContent=T("The length is not known yet - play a moment, then set B.");return;}if(vid.currentTime<loopA+.5){$("lpLoopMsg").textContent=T("Choose B after A.");return;}loopB=vid.currentTime;lpLoopCount=0;lpDrillStart=vid.playbackRate||1;lpDrillLast7563="";loopText();});
  $("lpLoopClear").addEventListener("click",function(){
    var snap7568=(loopA===null)?null:{a:loopA,b:loopB,count:lpLoopCount,limit:lpLoopLimit,ladder:lpLadder,cap:lpLadderCap,hold:lpLadderHold};
    lpLadderReset(); resetLocalLoop();
    if(!snap7568)return;
    loopUndoToken7568++; var tok7568=loopUndoToken7568;
    if(!window.vpToastUndo)return;
    window.vpToastUndo(T("Loop cleared"), function(){
      if(tok7568!==loopUndoToken7568)return;
      loopA=snap7568.a; loopB=snap7568.b; lpLoopCount=snap7568.count; lpLoopLimit=snap7568.limit;
      lpLadder=snap7568.ladder; lpLadderCap=snap7568.cap; lpLadderHold=snap7568.hold;
      lpLadderPass=0; lpLadderBase=lpLadder?(vid.playbackRate||1):null;
      loopText(); lpLadderPaint(); if(window.__vpLoopTypedSync7550)window.__vpLoopTypedSync7550();
    }, T("Loop back"));
  });
  // Typed loop ends: Set A / Set B only take the playhead, so an exact passage (1:23 to 1:41) meant scrubbing for it.
  (function(){
    var box=$("lpLoopBox");if(!box)return;
    if(window.vpTrAdd)window.vpTrAdd({"Loop start time":["लूप शुरू होने का समय","લૂપ શરૂ થવાનો સમય"],"Loop end time":["लूप खत्म होने का समय","લૂપ પૂરો થવાનો સમય"],"Set the loop start first.":["पहले लूप की शुरुआत तय करें.","પહેલા લૂપની શરૂઆત નક્કી કરો."],"Type a time like 1:23, inside the file.":["1:23 जैसा समय लिखें, फ़ाइल के अंदर का.","1:23 જેવો સમય લખો, ફાઇલની અંદરનો."]});
    var row=document.createElement("div");row.className="row";row.id="lpLoopTypeRow";row.style.marginTop="6px";
    function mk(id,ph){var e=document.createElement("input");e.type="text";e.id=id;e.className="note-box lp-loop-type";e.size=7;e.placeholder=ph;e.style.cssText="width:7em";row.appendChild(e);return e;}
    var ia=mk("lpLoopAT","0:00"),ib=mk("lpLoopBT","0:30");
    box.insertBefore(row,$("lpLoopMsg"));
    function lab(){ia.setAttribute("aria-label",T("Loop start time"));ib.setAttribute("aria-label",T("Loop end time"));}
    (window.__relang=window.__relang||[]).push(lab);lab();
    // Round 7550: the typed loop fields live in this closure, so the code that brings a remembered
    // loop back needs a way to fill them; without it the boxes stayed blank beside a running loop.
    window.__vpLoopTypedSync7550 = sync;
    function ts(x){return typeof window.__vpClock8816==="function"?window.__vpClock8816(x,true):fmt(Math.floor(x));}
    function sync(){ia.value=loopA!==null?ts(loopA):"";ib.value=loopB!==null?ts(loopB):"";}
    ["lpSetA","lpSetB","lpLoopClear"].forEach(function(id){$(id).addEventListener("click",function(){setTimeout(sync,0);});});
    function parse(el){var t=typeof window.vpParseTime==="function"?window.vpParseTime(el.value):NaN;var pl8813=loopLen8813();if(!isFinite(t)||t<0||!pl8813||(t>pl8813&&elementKnowsLen8813())){$("lpLoopMsg").textContent=T("Type a time like 1:23, inside the file.");sync();return null;}return t;}
    ia.addEventListener("change",function(){if(!ia.value.trim()){resetLocalLoop();sync();return;}var t=parse(ia);if(t===null)return;var ca8813=loopLen8813();if(ca8813&&t>ca8813)t=ca8813;loopA=t;loopB=null;lpLoopCount=0;loopText();sync();});
    ib.addEventListener("change",function(){if(!ib.value.trim()){loopB=null;loopText();sync();return;}if(loopA===null){$("lpLoopMsg").textContent=T("Set the loop start first.");sync();return;}var t=parse(ib);if(t===null)return;var cb8813=loopLen8813();if(cb8813&&t>cb8813)t=cb8813;if(t<loopA+.5){$("lpLoopMsg").textContent=T("Choose B after A.");sync();return;}loopB=t;lpLoopCount=0;loopText();sync();});
  })();
  vid.addEventListener("timeupdate",function(){
    if(window.__vpLoopHold7609)return;
    if(loopA===null||loopB===null||vid.paused||vid.currentTime<loopB)return;
    if(lpOnce7567){ lpOnce7567=false; lpOncePaint7567(); try{vid.pause();}catch(e){} /* Round 16518 (w11): this pass ends on B, but the check runs on timeupdate, which lands up to a quarter second after the end - measured 8.32 s for a passage ending at 8.00, so the file came to rest past the end it was framed to. */ try{vid.currentTime=loopB;}catch(e){} loopText(); return; }
    lpLadderTick();
    if(lpLoopLimit>0){lpLoopCount++;if(lpLoopCount>=lpLoopLimit){var n=lpLoopLimit;var msg557=lpDrillDone(n);lpDrillFinish7579();toast(msg557);return;}}
    if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(false)) return;
    /* Round 14681 (w15): the rest breather holds the file at B before the next pass, the way the YouTube path does. */
    if (lpRest14681 > 0) {
      try{vid.pause();}catch(e){}
      var rA14681=loopA, rB14681=loopB;
      setTimeout(function(){
        if (loopA !== rA14681 || loopB !== rB14681) return;
        if (vid.currentTime < rB14681 - 1.5) return;
        /* Round 14794 (w15): this resume could not tell the rest's own pause from a pause somebody else made, so a sleep
           timer that fired during a rest had the file started again three seconds later - measured at 5.97 s and playing
           after the timer had said paused. The timer sets __vpSleepStopped300 for exactly this question, and a pause that
           stopped playback is not a pause to undo. */
        if (window.__vpSleepStopped300) return;
        vid.currentTime = rA14681; localPlay(); loopText();
      }, lpRest14681 * 1000);
      return;
    }
    vid.currentTime=loopA;loopText();
  });
  vid.addEventListener("ended",function(){if(loopA!==null&&loopB!==null){
    lpLadderTick();
    if(lpLoopLimit>0){lpLoopCount++;if(lpLoopCount>=lpLoopLimit){var n2=lpLoopLimit;var msg557=lpDrillDone(n2);lpDrillFinish7579();toast(msg557);return;}}
    if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(false)) return; vid.currentTime=loopA;localPlay();}});

  // Round 278 new 4: File info for local files. Until now the app never said what a chosen
  // file actually is; one tap on 'File info' shows its name, size, type, length, picture
  // size and rough bitrate, so a clip that looks wrong can be checked without leaving the
  // app. Nothing is uploaded or saved. Checked first: only the YouTube info card existed.
  (function () {
    var anchorBox = $("lpLoopBox"); if (!anchorBox || !anchorBox.parentNode) return;
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "chip"; btn.id = "lpInfoBtn278";
    var panel = document.createElement("p"); panel.className = "hint"; panel.id = "lpInfo278"; panel.hidden = true; panel.setAttribute("role", "status");
    panel.style.cssText = "white-space:pre-line;margin:6px 0 0";
    anchorBox.parentNode.insertBefore(panel, anchorBox.nextSibling);
    anchorBox.parentNode.insertBefore(btn, panel);
    function fill() {
      var f = (localIndex >= 0 && localIndex < localFiles.length) ? localFiles[localIndex] : null;
      if (!f) { panel.textContent = T("Choose a local file first."); return; }
      var lines = [T("Name") + ": " + (f.name || "-")];
      if (Number.isSafeInteger(f.size) && f.size >= 0) { var unit = f.size >= 1073741824 ? "GiB" : f.size >= 1048576 ? "MiB" : f.size >= 1024 ? "KiB" : "B", divisor = unit === "GiB" ? 1073741824 : unit === "MiB" ? 1048576 : unit === "KiB" ? 1024 : 1; lines.push(T("Size") + ": " + (unit === "B" ? String(f.size) + " B" : (f.size / divisor).toFixed(1) + " " + unit + " (" + f.size + " B)")); }
      if (f.type) lines.push(T("Type") + ": " + f.type);
      var infoLen8813 = loopLen8813();
      if (infoLen8813) {
        lines.push(T("Length") + ": " + lfmt(infoLen8813));
        if (f.size) lines.push(T("Bitrate") + ": ~" + Math.round(f.size * 8 / infoLen8813 / 1000) + " kbps");
      }
      if (vid.videoWidth) lines.push(T("Picture") + ": " + vid.videoWidth + " × " + vid.videoHeight + " px");
      panel.textContent = lines.join("\n");
    }
    btn.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) fill();
      btn.setAttribute("aria-pressed", String(!panel.hidden));
    });
    ["emptied", "loadstart", "error", "loadedmetadata"].forEach(function (event) { vid.addEventListener(event, function () { if (!panel.hidden) fill(); }); });
    function paintBtn() { btn.textContent = "\u2139\uFE0F " + T("File info"); if (!panel.hidden) fill(); }
    (window.__relang = window.__relang || []).push(paintBtn); paintBtn();
  })();
  // A practice range belongs to this open file, never the next file.
  // Round 8818: a drill is practice on one passage of one file, and it now ends with that file. The loop already
  // went with it (7624); the ladder and the speed it had climbed did not - measured, one pass at +10% left the speed
  // at 1.21x, and the next file opened at 1.21x with the ladder still armed and still climbing (1.61x after its own
  // first pass). A speed the user chose still carries across files as it always has; only a drill's climb is undone,
  // and only when a drill was actually running, so an ordinary file change is untouched.
  var showBeforeLoop=show;show=function(url,local){
    if(local&&typeof lpLadderReset==="function"&&(lpLadder||lpLadderBase!==null)){
      var base8818=(lpLadderBase!==null&&lpLadderBase!==undefined)?lpLadderBase:(vid.playbackRate||1), was8818=!!lpLadder;
      lpLadderReset();lpLadder=0;if(typeof lpLadderPaint==="function")lpLadderPaint();
      if(was8818)toast(T("Drill ended - the ladder is off and the speed went back to {n}x.").replace("{n}",String(Math.round(base8818*100)/100)), 0, { keep: true });
    }
    loopUndoClose7568();resetLocalLoop();lpDrillLast7563="";countInStop7566();lpOnceStop7567();showBeforeLoop(url,local);};
  (window.__relang=window.__relang||[]).push(loopText);loopText();


  var showBeforePrecise=show;show=function(url,local){$("lpJump").value="";window.lpSay3451("lpJumpMsg", "");showBeforePrecise(url,local);};
  // Round 7607: the picker said 30 fps while the step was the file's own 12, so the one control that names a
  // rate named the wrong one. Once the frame size is measured the picker carries the file's own rate as its
  // first choice and sits on it until a reader picks a number instead; before that there is nothing measured to
  // name, so the picker stays on its 30 fps default and the hint says the steps are approximate.
  // Round 6114 (w2): the frame-rate picker's first choice named the measured rate in English in every
  // language - "From this file (12 fps)" sat in a Hindi or Gujarati picker. The words are translated and
  // the rate stays digits plus "fps" outside the key, like the "24 fps" choices beside it.
  window.vpTrAdd({"From this file": ["इस फ़ाइल से", "આ ફાઇલમાંથી"]});
  function syncRate7607(){
    var sel=$("lpFps"), m=(window.__vpFrameMs7604&&window.__vpFrameMs7604.get())||0;
    var opt=sel.querySelector('option[value="file"]');
    if(m>0){
      if(!opt){ opt=document.createElement("option"); opt.value="file"; sel.insertBefore(opt, sel.firstChild); }
      opt.textContent=T("From this file")+" ("+Math.round(1000/m)+" fps)";
      if(!lpFpsPicked7604&&sel.value!=="file") sel.value="file";
    } else {
      if(opt&&sel.value==="file") sel.value="30";
      if(opt) opt.remove();
    }
  }
  function preciseText(){
    [["lpPreciseH","Precision controls"],["lpJumpLab","Jump to time"],["lpJumpGo","Go"],["lpFrameBack","Step back"],["lpFrameNext","Step forward"],["lpFpsLab","Step size"],["lpFrameHint","Pauses the video. Frame steps are approximate; choose the video frame rate."]].forEach(function(p){$(p[0]).textContent=T(p[1]);});
    var m7604p=(window.__vpFrameMs7604&&window.__vpFrameMs7604.get())||0;
    $("lpFrameHint").textContent=(!lpFpsPicked7604&&m7604p)?T("Pauses the video. One step is this file's own frame, measured while it plays."):T("Pauses the video. Frame steps are approximate; choose the video frame rate.");
    syncRate7607();
    if(!window.__vpFpsChg7604){window.__vpFpsChg7604=1;$("lpFps").addEventListener("change",function(){lpFpsPicked7604=$("lpFps").value!=="file";preciseText();});}
    if(!window.__vpFrameEvt7604){window.__vpFrameEvt7604=1;document.addEventListener("vpframe7604",function(){preciseText();});}
  }
  $("lpJumpForm").addEventListener("submit",function(e){
    e.preventDefault();var raw=$("lpJump").value.trim(), parts=raw.split(":"), t=0;
    var rel=/^[+-]/.test(raw)?(raw.charAt(0)==="-"?-1:1):0;t=window.vpParseTime?window.vpParseTime(rel?raw.slice(1):raw):NaN;
    var jl8813=loopLen8813();if(rel&&isFinite(t)&&jl8813){t=Math.max(0,vid.currentTime+rel*t);if(t>=jl8813)t=Math.max(0,jl8813-1);}
    if(!isFinite(t)){ window.lpSay3451("lpJumpMsg", "Use m:ss or h:mm:ss within this file.");return; }
    if(!jl8813||t>=jl8813){window.lpSay3451("lpJumpMsg", "Use m:ss or h:mm:ss within this file.");return;}
    resetLocalLoop();vid.currentTime=t;window.lpSay3451("lpJumpMsg", null, lfmt(t));$("lpJump").setAttribute("aria-invalid","false");
  });
  var lpFpsPicked7604=false;
  function frameStepSec7604(){ var m7604=(window.__vpFrameMs7604&&window.__vpFrameMs7604.get())||0; var r7607=Number($("lpFps").value); if(lpFpsPicked7604&&r7607>0) return 1/r7607; if(m7604) return m7604/1000; return r7607>0?1/r7607:1/30; }
  window.__vpFrameStep7604=frameStepSec7604;
  // Round 8850: Step back and Step forward asked the element for its length and returned silently when it had none,
  // so on a file whose length only the offscreen learner knows both buttons stayed enabled, did nothing, and said
  // nothing - the same hole End and the digit keys had. They ask the app's one length reader now, for the clamp and
  // for the guard; the picture check stays, because a frame step needs a picture to step through.
  function frameStep(d){var len8850=(typeof loopLen8813==="function")?loopLen8813():null;if(!len8850||!vid.videoWidth)return;cancelSoft346();origPause283();resetLocalLoop();var s7604=frameStepSec7604();vid.currentTime=Math.max(0,Math.min(len8850,vid.currentTime+d*s7604));$("lpJumpMsg").textContent=vid.currentTime.toFixed(3)+" s";}
  $("lpFrameBack").addEventListener("click",function(){frameStep(-1);});$("lpFrameNext").addEventListener("click",function(){frameStep(1);});
  function frameEnabled(){ $("lpFrameBack").disabled=$("lpFrameNext").disabled=!vid.videoWidth; }
  vid.addEventListener("loadedmetadata",frameEnabled);vid.addEventListener("emptied",frameEnabled);
  (window.__relang=window.__relang||[]).push(preciseText);preciseText();frameEnabled();


  function saveLocalPositionNow(){
    // Round 8653: a failing element's current time is where the bytes ran out, not a place the file played - a 40
    // second file played to 6 and then jumped into the missing part saved 24, and re-picking it resumed at 0:24,
    // straight back into the failure the app had just recorded. What is remembered has to be a place it played.
    if (vid.error) return;
    // Round 6103 fix (w2): a saved "3:12 of 10:00" is itself a record that the file was watched, and it
    // sits on the recent-files row where anyone using the device sees it. A private session keeps no
    // place now, the same way it keeps no history row: losing your place is the cost of private viewing.
    if (document.documentElement.classList.contains("vp-private")) return;
    var saveLen8812 = (typeof knownLen8812 === "function") ? knownLen8812() : ((isFinite(vid.duration) && vid.duration > 0) ? vid.duration : null);
    if(!posKey||!saveLen8812)return;
    try {
      // Round 9389: a store that went bad while the app was open used to kill every later save - the parse threw
      // inside the catch and nothing was written, so the place was dead for the session and nothing said so.
      // Measured: another tab wrote "{broken", the file played on six seconds, and the store still held "{broken".
      // The raw bytes are copied to vp-corrupt-<store> first (never over 100 KB) and the save carries on.
      var rawPos9389 = localStorage.getItem(PK), m = null, repaired9389 = false;
      try { m = JSON.parse(rawPos9389 || "{}"); } catch (e9389) { m = {}; repaired9389 = true; }
      // Round 9390: a store that PARSES but is the wrong shape ("[]", "null", "0", "") was declined by every save,
      // so the place could never be written again - for that session and every session after it, silently, with the
      // feature looking merely empty. Measured on all four shapes: the store was left exactly as it was, nothing
      // copied, no error. The same rule as an unparseable value now: keep the bytes, repair, say one sentence.
      if (!m || typeof m !== "object" || Array.isArray(m)) { m = {}; repaired9389 = true; }
      if (repaired9389) {
        var copied9389 = false;
        if (rawPos9389 && rawPos9389.length <= 102400) { try { localStorage.setItem("vp-corrupt-" + PK, rawPos9389); copied9389 = true; } catch (e2) {} }
        if (window.__vpCorruptNotice9389) window.__vpCorruptNotice9389(PK, copied9389);
      }
      if (!m || typeof m !== "object" || Array.isArray(m)) return;
      /* Round NUM (lane 13): a row hidden on the Recommended shelf came back on the next load, because the place was written again
         here when the page unloaded - the file was still loaded, so the player had a position to save. A hidden file's place is not
         written: the shelf marks it and this asks the marker before it saves. Opening the file again clears the marker, so a file
         that is played again comes back with its place, which is what the shelf's sentence promises. */
      if (posKey && window.__vpHidden505 && window.__vpHidden505(posKey)) return;
      var pos8215 = Math.floor(vid.currentTime);
      /* Round 15095 (w3-storage): the storage card says "Clearing is permanent", and clearing Playback positions
         while a file was open was undone by this writer on the way out - the file still stood at its place, so the place
         was written again and the file resumed from it. Measured: cleared at 0:13 with the file paused, reloaded, and the
         store carried the same 0:13 back. A place this player wrote, that the store no longer carries, and that playback
         has not moved past since, was cleared by the person: it is not written again. A person who keeps watching past
         that second still gets a place, because that is new watching after the clear. */
      var wrotePos14402 = window.__vpWrotePos14402 || (window.__vpWrotePos14402 = {});
      if (!stored9384 && typeof wrotePos14402[posKey] === 'number' && pos8215 <= wrotePos14402[posKey] + 1) return;

      // Round 9267: the entry was deleted first and only put back when the position was worth keeping, so a
      // save that fired before the file had played erased the place the person had left. Picking another file
      // does exactly that: the pause arrives while the element still stands at 0:00 of the file it is leaving,
      // so the place for that file was deleted and never written back. Measured: a place at 0:12 for file A,
      // then opening file B, left the store empty. A place is rewritten only by a position worth keeping now;
      // a file watched to its end still gives its place up, because a finished file must not open near its end.
      // The insertion order is refreshed the same way, by the writes that happen.
      // Round 9384: a tab that has not played since it opened has an old activity time, so it does not write over a
      // place another tab produced later - that is the parked tab that used to win.
      var prevPlaceW6 = (m[posKey] && typeof m[posKey] === "object" && typeof m[posKey].t === "number") ? m[posKey].t : ((typeof m[posKey] === "number") ? m[posKey] : null);var userSeekW6 = !!(window.__vpUserSeekW6 && (Date.now() - window.__vpUserSeekW6) < 5000);/* Round 17609 (w6): a continue starts ten seconds early by design, and that rewound point was written back as the new place - measured with two tabs, one watched the clip to 0:22, the other opened it at 0:12 and the store went to 0:12 in both, so the shelf stepped back for a file nobody had watched there. A place behind the stored one is written only when the person seeked. */if (prevPlaceW6 != null && pos8215 < prevPlaceW6 - 1 && !userSeekW6) return;var stored9384 = m[posKey], storedAt9384 = (stored9384 && typeof stored9384 === "object" && typeof stored9384.a === "number") ? stored9384.a : 0;
      if (storedAt9384 && storedAt9384 > activityAt9384 && !userSeekW6) return;
      if (window.__vpPosUsable8215(pos8215, saveLen8812)) { delete m[posKey]; m[posKey] = { t: pos8215, a: userSeekW6 ? Date.now() : (activityAt9384 || Date.now()) }; }
      else if (window.__vpFinishedW6(pos8215, saveLen8812)) delete m[posKey];
      window.__vpTrimPlaces13071(m);
      localStorage.setItem(PK, JSON.stringify(m));
      wrotePos14402[posKey] = pos8215;
      /* Round 10119: round 8208 taught the Recommended shelf to follow the file history in the same session, by telling it
         when a history row is written. The saved place is a different store, written here by the player, and it told nobody:
         a file watched in this session kept its place in the store and the shelf still said "Opened once" until the next
         boot, where the same row read "Continue from 0:59". The place tells the shelf the same way the history does. */
      try { document.dispatchEvent(new Event("vp-lphist505-change")); } catch (ePos10119) {}
    } catch (e) { /* Round 7450: a refused resume write used to vanish; the local player now shows the same storage note the other stores do. */ if (typeof window.vpStorageWarn475 === "function") window.vpStorageWarn475(); }
  }
  vid.addEventListener("pause",saveLocalPositionNow);window.addEventListener("pagehide",saveLocalPositionNow);
  $("lpClose").addEventListener("click",function(){
    discardClearUndo8839();
    localSessionOwned443=false;saveLocalPositionNow();vid.pause();
    if(document.pictureInPictureElement===vid&&document.exitPictureInPicture)document.exitPictureInPicture().catch(function(){});
    clearSub();subMsg.textContent="";subFile.value="";
    thumbVid.pause();thumbVid.removeAttribute("src");thumbVid.load();thumbOk=false;lpThumb.hidden=true;lpSeekWrap.hidden=true;
    delete vid.dataset.fileName276;vid.removeAttribute("src");vid.load();if(curUrl&&curUrl.indexOf("blob:")===0)URL.revokeObjectURL(curUrl);curUrl=null; nameNowPlaying5512("");
    localFiles=[];localIndex=-1;posKey=null;file.value="";lpPickPaint();vid.hidden=true;ctl.hidden=true;updateLocalButtons();chRender();resetLocalLoop();
    $("lpJump").value="";window.lpSay3451("lpJumpMsg", "");$("lpClose").disabled=true;
    if(ctx&&ctx.state==="running")ctx.suspend();
    if(session){session.metadata=null;session.playbackState="none";["play","pause","previoustrack","nexttrack","seekbackward","seekforward","seekto"].forEach(function(n){mediaAction(n,null);});}
    document.dispatchEvent(new Event("vp-local-closed"));setClosedLine8803();file.focus();
  });
  (window.__relang=window.__relang||[]).push(function(){$("lpClose").textContent=T("Close files");});$("lpClose").textContent=T("Close files");

  // File references stay in memory. Editing never calls show(), load() or play().
  (function () {
    var expected = [], history = [], revision = 0;
    function sync() {
      if (localFiles.length !== expected.length || localFiles.some(function(f, i) { return f !== expected[i]; })) { expected = localFiles.slice(); history = []; revision++; }
    }
    function current() { return localIndex >= 0 ? localFiles[localIndex] : null; }
    function commit(list, playing) {
      localFiles = list; expected = list.slice(); localIndex = playing ? list.indexOf(playing) : -1; revision++;
      lpPickPaint(); updateLocalButtons();
    }
    window.__vpLocalQueue443 = {
      currentFile548: function () { return current(); },
      fileIdentity509: function () { var f = current(); return f ? {name:f.name,size:f.size,lastModified:f.lastModified} : null; },
      snapshot: function () { sync(); return {files:localFiles.map(function(f){return f.name;}),index:localIndex,revision:revision,undo:!!history.length && (!current() || history[history.length-1].indexOf(current()) >= 0)}; },
      edit: function (action, i, version) {
        sync(); if (version !== revision || !Number.isInteger(i) || i < 0 || i >= localFiles.length) return false;
        var playing = current(), next = localFiles.slice();
        if (action === "remove") { if (i === localIndex) return false; next.splice(i,1); }
        else if (action === "up" || action === "down") { var to = i + (action === "up" ? -1 : 1); if (to < 0 || to >= next.length) return false; var f = next.splice(i,1)[0]; next.splice(to,0,f); }
        else return false;
        history.push(localFiles.slice()); if (history.length > 20) history.shift(); commit(next,playing); return true;
      },
      review: function (files) {
        sync(); var seen = new Set(localFiles.map(function(f){return JSON.stringify([f.name,f.size,f.lastModified]);})), accepted = [], duplicates = 0, unsupported = 0;
        files.forEach(function(f){
          if (!(f instanceof File) || !(/^(audio|video)\//.test(f.type) || /\.(mp4|webm|mkv|mov|m4v|mp3|m4a|aac|ogg|oga|ogv|wav|flac|opus)$/i.test(f.name))) {unsupported++;return;}
          var id=JSON.stringify([f.name,f.size,f.lastModified]);if(seen.has(id)){duplicates++;return;}seen.add(id);accepted.push(f);
        });
        return {files:accepted,duplicates:duplicates,unsupported:unsupported,over:localFiles.length+accepted.length>200,revision:revision};
      },
      append: function (files, version) {
        sync(); if (version !== revision || !localFiles.length || !files.length) return false;
        var checked = this.review(files); if (checked.over || checked.files.length !== files.length) return false;
        var playing = current(); history.push(localFiles.slice());if(history.length>20)history.shift();commit(localFiles.concat(checked.files),playing);return true;
      },
      undo: function () { sync(); if (!history.length) return false; var playing = current(), previous = history[history.length-1]; if (playing && previous.indexOf(playing)<0) return false; history.pop();commit(previous,playing);return true; }
    };
    document.dispatchEvent(new Event("vp-local-queue443"));
  })();
  var lpRelang = function () { if (!curUrl && !(failMsg5553 && sessionMsg.textContent === failMsg5553.text)) sessionMsg.textContent = T(LP_DEF); subChipText(); eqPresetText(); chRender(); renderLocalQueue(); };
  (window.__relang = window.__relang || []).push(lpRelang);
  lpRelang();
  // Save just the sound (round 288 new 1): a song or a clip you opened here sometimes
  // only needs its audio - a ringtone, a voice note to forward, a track for a music app.
  // The downloader handles links from other sites, but a file already on the device had
  // no way to keep just its sound without leaving the app. A chip in the local card now
  // decodes the open file on this device (nothing is uploaded) and downloads a .wav with
  // the same name plus "-sound". Files over 25 MB are refused with a plain message, so a
  // long recording never stalls the page (the same guard as the waveform seek bar).
  // Checked first: the downloader's MP3 mode works on site links, Save a clip trims
  // video, Copy frame keeps a picture - nothing kept only the sound of a picked file.
  // Hindi and Gujarati text in the main closure, What's new and feature finder included.
  (function () {
    var ACw = window.AudioContext || window.webkitAudioContext;
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "chip"; btn.id = "lpWavBtn288";
    var msg = document.createElement("p"); msg.className = "hint"; msg.id = "lpWavMsg288"; msg.setAttribute("role", "status");
    var anchor = $("lpInfoBtn278") || $("lpLoopBox");
    if (!anchor || !anchor.parentNode) return;
    anchor.parentNode.insertBefore(msg, anchor.nextSibling);
    anchor.parentNode.insertBefore(btn, msg);
    function wavBlob(buf) {
      var chs = Math.min(2, buf.numberOfChannels), sr = buf.sampleRate, len = buf.length;
      var bytes = 44 + len * chs * 2, ab = new ArrayBuffer(bytes), dv = new DataView(ab);
      function ws(o, str) { for (var i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); }
      ws(0, "RIFF"); dv.setUint32(4, bytes - 8, true); ws(8, "WAVE"); ws(12, "fmt ");
      dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, chs, true);
      dv.setUint32(24, sr, true); dv.setUint32(28, sr * chs * 2, true); dv.setUint16(32, chs * 2, true); dv.setUint16(34, 16, true);
      ws(36, "data"); dv.setUint32(40, len * chs * 2, true);
      var d0 = buf.getChannelData(0), d1 = chs > 1 ? buf.getChannelData(1) : null, off = 44;
      for (var i = 0; i < len; i++) {
        var v0 = Math.max(-1, Math.min(1, d0[i])); dv.setInt16(off, v0 < 0 ? v0 * 32768 : v0 * 32767, true); off += 2;
        if (d1) { var v1 = Math.max(-1, Math.min(1, d1[i])); dv.setInt16(off, v1 < 0 ? v1 * 32768 : v1 * 32767, true); off += 2; }
      }
      return new Blob([ab], { type: "audio/wav" });
    }
    var busy = false, exportEpoch549 = 0;
    // A read/decode cannot be aborted reliably, so keep the single-flight lock until
    // it settles, but discard its result as soon as the selected source changes.
    function invalidateSound549() { exportEpoch549++; msg.textContent = ""; }
    ["emptied"].forEach(function (event) { vid.addEventListener(event, invalidateSound549); });
    ["vp-local-closed", "vp-youtube-selected"].forEach(function (event) { document.addEventListener(event, invalidateSound549); });
    window.addEventListener("pagehide", invalidateSound549);
    btn.addEventListener("click", function () {
      if (busy) return;
      var f = (localIndex >= 0 && localIndex < localFiles.length) ? localFiles[localIndex] : null;
      if (!f || vid.hidden) { window.toastFail9064(T("Choose a local file first.")); return; }
      if (!ACw) { msg.textContent = T("This browser cannot save the sound."); return; }
      if (f.size > 25 * 1048576) { msg.textContent = T("This file is over 25 MB - too big to save its sound on the device."); return; }
      busy = true; btn.disabled = true; msg.textContent = T("Reading the sound...");
      var mine549 = exportEpoch549, source549 = vid.currentSrc || vid.src;
      function current549() { return mine549 === exportEpoch549 && !vid.hidden && source549 === (vid.currentSrc || vid.src) && localFiles[localIndex] === f; }
      var rd = new FileReader();
      rd.onerror = function () { busy = false; btn.disabled = false; if (current549()) msg.textContent = T("Could not read this file."); };
      rd.onload = function () {
        if (!current549()) { busy = false; btn.disabled = false; return; }
        var dc; try { dc = new ACw(); } catch (e) { busy = false; btn.disabled = false; msg.textContent = T("This browser cannot save the sound."); return; }
        decodeAudioSafe345(dc, rd.result, function (buf) {
          if (!current549()) { try { dc.close(); } catch (e) {} busy = false; btn.disabled = false; return; }
          try {
            var blob = wavBlob(buf);
            var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
            a.download = (f.name || "sound").replace(/\.[a-z0-9]+$/i, "") + "-sound.wav";
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
            msg.textContent = T("Sound download requested. Your browser chooses where it is saved.");
          } catch (e) { msg.textContent = T("Could not save the sound of this file."); }
          try { dc.close(); } catch (e2) {}
          busy = false; btn.disabled = false;
        }, function () { try { dc.close(); } catch (e) {} busy = false; btn.disabled = false; if (current549()) msg.textContent = T("Could not read the sound of this file."); });
      };
      rd.readAsArrayBuffer(f);
    });
    function paint() { btn.textContent = "\uD83C\uDFB5 " + T("Save just the sound"); }
    (window.__relang = window.__relang || []).push(paint); paint();
  })();
  // Hot spots (round 288 new 2): a song's best drop or a clip's funniest second is the
  // part you keep dragging back to, but the seek bar gave no sign of where that was. A
  // slim warm strip now grows under the local seek bar as you listen: every two seconds
  // of real playback marks the part you are on, so the parts you replay glow brighter
  // across visits (saved on this device per file, newest 25 files kept, nothing
  // uploaded). A chip beside it jumps straight to your most replayed moment of the open
  // file. Checked first: the waveform seek bar draws the SOUND's shape, Skip seen skips
  // parts you finished - nothing showed which parts you keep coming back to. Hindi and
  // Gujarati text in the main closure, What's new and feature finder included.
  (function () {
    var wrap = $("lpSeekWrap"); if (!wrap || !wrap.parentNode) return;
    var HK = "vp-hot288.v1", NB = 60, heat = null, heatKey = "", lastTick = 0;
  /* Round 13080 (w3-storage): the heat store held 25 records and the shelf holds 40, so a person with forty files half-watched kept
     heat for the last twenty-five opened and the strip for a file still on the shelf came back empty with nothing said.
     Space was never the reason - twenty-five records of sixty buckets are about five kilobytes of a five megabyte budget -
     so the number is the shelf's, read from the constant round 13071 wrote for it. This trim takes no number of its own and
     returns the keys it dropped. */
  /* Round 13090 (w3-storage): vp-hot288.v1 held the most-watched moments for the files a person plays and rode no backup - the export
     list and the import list both missed it, so a restore on a new phone kept the history, the places, the chapters and the
     practice loops and quietly lost the heat for every file. It goes in with the loops (round 7459) through one cleaner that
     both directions run: an entry that is not a heat record is refused, a bucket that is not a number is zeroed rather than
     drawn, and the store lands inside the shelf's own cap rather than above it. */
  window.__vpCleanHeat13090 = function (v) {
    var out = {}, refused = 0, ks, i, j, k, e, b, n;
    window.__vpCleanHeat13090.lastDropped = 0;
    window.__vpCleanHeat13090.lastRefused = 0;
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e0) { v = null; } }
    if (!v || typeof v !== 'object' || Array.isArray(v)) { window.__vpCleanHeat13090.lastRefused = 1; return out; }
    ks = Object.keys(v);
    for (i = 0; i < ks.length; i++) {
      k = ks[i]; e = v[k];
      if (typeof k !== 'string' || k.indexOf('|') < 0 || k.length > 200 || !e || typeof e !== 'object'
          || Array.isArray(e) || !Array.isArray(e.b)) { refused++; continue; }
      b = [];
      for (j = 0; j < e.b.length && j < 60; j++) {
        n = e.b[j];
        b.push(typeof n === 'number' && isFinite(n) && n > 0 ? Math.min(n, 1000000) : 0);
      }
      out[k] = { b: b };
    }
    window.__vpCleanHeat13090.lastRefused = refused;
    window.__vpCleanHeat13090.lastDropped = window.__vpTrimHeat13080(out).length;
    return out;
  };
  window.__vpTrimHeat13080 = function (m) {
    var keep = window.__vpRecentMax12836, dropped = [];
    if (!(keep > 0)) return dropped;
    var ks = Object.keys(m);
    while (ks.length > keep) { var k = ks.shift(); dropped.push(k); delete m[k]; }
    return dropped;
  };
    var st = document.createElement("style");
    st.textContent = "#lpHotCvs288{display:block;width:100%;height:7px;margin-top:2px;border-radius:99px}#lpHotRow288{margin-top:6px}";
    document.head.appendChild(st);
    var strip = document.createElement("canvas"); strip.id = "lpHotCvs288"; strip.setAttribute("aria-hidden", "true");
    wrap.appendChild(strip);
    var hint = document.createElement("p"); hint.className = "hint"; hint.id = "lpHotHint288";
    var row = document.createElement("div"); row.className = "row"; row.id = "lpHotRow288"; row.hidden = true;
    var jump = document.createElement("button"); jump.type = "button"; jump.className = "chip"; jump.id = "lpHotBtn288";
    row.appendChild(jump);
    wrap.parentNode.insertBefore(row, wrap.nextSibling);
    wrap.parentNode.insertBefore(hint, row);
    function readAll() { try { var m = JSON.parse(localStorage.getItem(HK) || "{}"); return m && typeof m === "object" ? m : {}; } catch (e) { return {}; } }
    function writeAll(m) { try { window.__vpTrimHeat13080(m); localStorage.setItem(HK, JSON.stringify(m)); } catch (e) {} }
    function curKey() { var f = (localIndex >= 0 && localIndex < localFiles.length) ? localFiles[localIndex] : null; return f ? f.name + "|" + f.size : ""; }
    function draw() {
      var w = strip.clientWidth || 300, dpr = Math.min(2, window.devicePixelRatio || 1);
      strip.width = Math.round(w * dpr); strip.height = Math.round(7 * dpr);
      var g = strip.getContext("2d"); if (!g) return;
      g.clearRect(0, 0, strip.width, strip.height);
      if (!heat || !heat.b) return;
      var mx = 1, i;
      for (i = 0; i < NB; i++) if ((heat.b[i] || 0) > mx) mx = heat.b[i];
      var col = getComputedStyle(document.documentElement).getPropertyValue("--teal").trim() || "#0a8";
      var bw = strip.width / NB;
      g.fillStyle = col;
      for (i = 0; i < NB; i++) {
        if (!heat.b[i]) continue;
        g.globalAlpha = 0.25 + 0.75 * (heat.b[i] / mx);
        g.fillRect(Math.floor(i * bw), 0, Math.max(1, Math.ceil(bw) - 1), strip.height);
      }
      g.globalAlpha = 1;
    }
    function paint() {
      jump.textContent = "\uD83D\uDD25 " + T("Jump to the most replayed part");
      hint.textContent = T("The warm strip under the seek bar marks the parts you replay most, learned on this device.");
    }
    vid.addEventListener("loadedmetadata", function () {
      var k = curKey(); heatKey = k; heat = null; lastTick = 0;
      if (k) { var m = readAll(); if (m[k] && m[k].b && Object.prototype.toString.call(m[k].b) === "[object Array]" && m[k].b.length === NB) heat = m[k]; }
      row.hidden = !heat;
      draw();
    });
    vid.addEventListener("timeupdate", function () {
      // Round 8856: the warm strip asked the element how long the file is, and Infinity passes a "> 0" test, so every
      // tick was recorded as "at the start": measured on an eleven-minute headerless file, all the heat sat in bin 0
      // and the jump chip then aimed at Infinity and moved nothing. It asks the player's length reader.
      var lenHot = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null;
      if (!heatKey || !lenHot || vid.paused) return;
      var now = Date.now(); if (now - lastTick < 2000) return; lastTick = now;
      if (!heat) { heat = { b: [] }; for (var i = 0; i < NB; i++) heat.b.push(0); }
      var bin = Math.min(NB - 1, Math.floor(vid.currentTime / lenHot * NB));
      heat.b[bin] = (heat.b[bin] || 0) + 1;
      if (row.hidden) row.hidden = false;
      draw();
    });
    function save() {
      // Round 6103 fix (w2): the replay map is a record of where this file was watched, and it is shown
      // back as a heat bar with "jump to your most replayed moment". A private session keeps none.
      if (document.documentElement.classList.contains("vp-private")) return;
      if (!heatKey || !heat) return;
      var m = readAll(); delete m[heatKey]; m[heatKey] = { b: heat.b }; writeAll(m);
    }
    vid.addEventListener("pause", save); window.addEventListener("pagehide", save);
    jump.addEventListener("click", function () {
      var lenHot = (typeof window.__vpFileLen8849 === "function") ? window.__vpFileLen8849(vid) : null;
      if (!heat || !lenHot) return;
      var bi = 0;
      for (var i = 0; i < NB; i++) if ((heat.b[i] || 0) > (heat.b[bi] || 0)) bi = i;
      if (!heat.b[bi]) return;
      vid.currentTime = Math.min(Math.max(0, lenHot - 0.5), (bi + 0.5) / NB * lenHot);
      var pp = vid.play(); if (pp && pp.catch) pp.catch(function () {});
    });
    window.addEventListener("resize", draw, { passive: true });
    (window.__relang = window.__relang || []).push(paint); paint();
  })();
  window.vpPlayUrl = function (url, key) {
    localSessionOwned443=false;saveLocalPositionNow(); cancelSoft346(); origPause283();
    localFiles = []; localIndex = -1; file.value = ""; lpPickPaint(); updateLocalButtons();
    posKey = typeof key === "string" && key ? key : null;
    if (session) { session.metadata = null; session.playbackState = "none"; ["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach(function (name) { mediaAction(name, null); }); }
    show(url, false);
    if (window.vpExpandSection) window.vpExpandSection("lp");
    $("lp").scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth" });
  };
})();

window.__vpBundlesOk9022=window.__vpBundlesOk9022||{};window.__vpBundlesOk9022["app-3"]=true;

  // Round 9993: a reload with a device file open dropped it and said nothing - the player came back empty and the
  // person was left to guess why their place was gone. Nothing can be restored here (a picked file is a blob URL that
  // does not survive a reload), so the sentence is the whole fix: what happened, and the one route that works, pick the
  // same file again. It is raised only when a reload actually dropped a device file - not on a fresh open, not after a
  // link took the player, and not when the player came back empty for any other reason.
  (function () {
    var K = "vp-local-drop.v1";
    function boot() {
    // Round 13019 (w2): the row lives in app-1's TR_MSG with the rest of the dictionary now, so the sentence answers in
    // Hindi and Gujarati before this note has ever been raised. It used to be assigned here, on the way to the T() call.
    var vid = document.getElementById("lpVideo"), inp = document.getElementById("lpFile");
    if (!vid || !inp) return;

    function setLocalDrop(name) { try { sessionStorage.setItem(K, String(name || "").slice(0, 120)); } catch (e) {} }
    function clearLocalDrop() { try { sessionStorage.removeItem(K); } catch (e) {} }
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (f) setLocalDrop(f.name);
    });
    vid.addEventListener("loadstart", function () {
      var s = vid.currentSrc || vid.src || "";
      if (s && !/^blob:/i.test(s)) clearLocalDrop();
    });
    var line = document.createElement("p");
    line.className = "hint"; line.id = "lpLocalGoneNNNN"; line.setAttribute("role", "status"); line.hidden = true;
    var host = document.getElementById("lpCtl") || vid;
    if (host && host.parentNode) host.parentNode.insertBefore(line, host.nextSibling);
    var pending = null;
    try { pending = sessionStorage.getItem(K); sessionStorage.removeItem(K); } catch (e) {}
    window.addEventListener("load", function () {
      setTimeout(function () {
        if (!pending) return;
        if (vid.currentSrc || vid.getAttribute("src")) return;
        var said = typeof window.T === "function" ? window.T("This file was picked from your device, so it cannot be reopened after a reload. Pick {f} again to carry on.") : "This file was picked from your device, so it cannot be reopened after a reload. Pick {f} again to carry on.";
        line.textContent = said.replace("{f}", pending);
        line.hidden = false;
      }, 900);
    });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  })();
