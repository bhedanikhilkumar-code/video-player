// Round 12528 (worker 14): a page left open across a deploy was never told. Measured on a real https origin with a real
// worker (scripts/prep-update-open.cjs): a build that names a new app-1 bundle leaves sw.js byte for byte the same, so no
// worker installs, the controllerchange note the page owns can never fire, and twenty seconds after the deploy the page
// was still running the bundle it was loaded with with nothing on screen. Only the "Check for updates" chip answered, and
// only when pressed. This round gives the page its own check - on a return to the tab and every half hour - and raises the
// app's own note ("A new version is ready - reload the page to use it.") with the Reload now chip the controllerchange
// path already builds. No new words, no automatic reload.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

// 1. The note and its chip become one function, so the two ways of learning about a new build say the same thing once.
const page = cwd + '/index.html';
let html = fs.readFileSync(page, 'utf8');
const PAGE_OLD = '    navigator.serviceWorker.addEventListener("controllerchange", function () {\n' +
'      if (!pendingUpdate || updateToastShown) return;\n' +
'      updateToastShown = true;\n' +
'      if (!window.toast) return;\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);\n' +
'      var tEl = document.getElementById("vpToast");\n' +
'      if (!tEl) return;\n' +
'      var rb = document.createElement("button");\n' +
'      rb.type = "button"; rb.className = "chip vp-offer";\n' +
'      rb.textContent = T0("Reload now");\n' +
'      rb.addEventListener("click", function () { location.reload(); });\n' +
'      tEl.appendChild(rb);\n' +
'    });\n';
const PAGE_NEW = '    // Round 12528 (worker 14): the note and its chip are one thing, and there are now two ways to learn a new build is\n' +
'    // ready - a worker that installed (below) and a deploy that never touched sw.js (app-1 asks for this). Both say the\n' +
'    // same sentence and offer the same chip, so the note is raised here once and the second caller finds it already shown.\n' +
'    function tellNewer12528() {\n' +
'      if (updateToastShown) return false;\n' +
'      updateToastShown = true;\n' +
'      if (!window.toast) return false;\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);\n' +
'      var tEl = document.getElementById("vpToast");\n' +
'      if (!tEl) return true;\n' +
'      var rb = document.createElement("button");\n' +
'      rb.type = "button"; rb.className = "chip vp-offer";\n' +
'      rb.textContent = T0("Reload now");\n' +
'      rb.addEventListener("click", function () { location.reload(); });\n' +
'      tEl.appendChild(rb);\n' +
'      return true;\n' +
'    }\n' +
'    window.__vpUpdateTell12528 = tellNewer12528;\n' +
'    navigator.serviceWorker.addEventListener("controllerchange", function () {\n' +
'      if (!pendingUpdate) return;\n' +
'      tellNewer12528();\n' +
'    });\n';
if (html.indexOf('__vpUpdateTell12528') >= 0) {
  console.log('prep: the note and its chip are already one function');
} else {
  if (html.split(PAGE_OLD).length - 1 !== 1) throw new Error('the controllerchange note was not found exactly once');
  fs.writeFileSync(page, html.replace(PAGE_OLD, PAGE_NEW));
  console.log('prep: the note and its chip are one function both callers use');
}

// 2. The page's own check, in the bundle so that a build's name changes with it (the chip's comparison reads that name).
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');
const B_OLD = '        }, function () { fin(T("Could not check. Try again.")); });\n' +
'      }, function () { uDone(T("Could not check. Try again.")); });\n' +
'    });\n' +
'  })();\n';
const B_NEW = B_OLD +
'\n' +
'  // Round 12528 (worker 14): the note that a new build is ready could only ever come from a worker installing, and no build\n' +
'  // in this repo changes sw.js - the bundle name is what changes - so a page left open across a deploy was never told.\n' +
'  // Measured: twenty seconds after a deploy that named a new bundle, registration.installing and registration.waiting were\n' +
'  // still null, no note appeared, and the page kept running the bundle it was loaded with; only the chip above answered,\n' +
'  // and only when a person pressed it. The page asks the site for its document when it comes back to the front and every\n' +
'  // half hour while it stays open, compares the bundle that document names with the one this page is running, and raises\n' +
'  // the app\'s own note - never a reload of its own, because that would cut a video in half. One request per check, no\n' +
'  // more than one check every ten seconds, nothing claimed when the request fails, and one note per page load.\n' +
'  (function () {\n' +
'    if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;\n' +
'    var FLOOR = 10000, PERIOD = 30 * 60 * 1000, last = 0, told = false, busy = false;\n' +
'    function running12528() {\n' +
'      var el = document.querySelector(\'script[src*="app-1."]\');\n' +
'      return el ? (el.getAttribute("src") || "").replace(/^\\//, "") : "";\n' +
'    }\n' +
'    function ask12528() {\n' +
'      if (told || busy || document.hidden) return;\n' +
'      if (navigator.onLine === false) return; // nothing was fetched, so nothing is claimed\n' +
'      var now = Date.now();\n' +
'      if (last && now - last < FLOOR) return;\n' +
'      last = now; busy = true;\n' +
'      fetch("/index.html?check=" + now, { cache: "no-store", credentials: "same-origin" }).then(function (r) {\n' +
'        return r.ok ? r.text() : "";\n' +
'      }).then(function (text) {\n' +
'        var m = /<script\\b[^>]*\\ssrc\\s*=\\s*["\']([^"\']*app-1\\.[^"\']+\\.js)["\']/i.exec(text || "");\n' +
'        var served = m ? m[1].replace(/^\\.\\//, "").replace(/^\\//, "") : "";\n' +
'        if (!served || served === running12528()) return;\n' +
'        told = true;\n' +
'        if (typeof window.__vpUpdateTell12528 === "function") window.__vpUpdateTell12528();\n' +
'      }, function () {}).then(function () { busy = false; });\n' +
'    }\n' +
'    document.addEventListener("visibilitychange", function () { if (!document.hidden) ask12528(); });\n' +
'    setInterval(ask12528, PERIOD);\n' +
'  })();\n';
if (s.indexOf('ask12528') >= 0) {
  console.log('prep: the page already asks the site for its document');
} else {
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('the update chip block was not found exactly once');
  fs.writeFileSync(file, s.replace(B_OLD, B_NEW));
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the page asks the site for its document on a return to the tab and every half hour');
}

console.log(run('node scripts/vp-relink.cjs ' + currentBundle));
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

// land.py needs the round's file list from the prep it runs, the same shape the earlier rounds printed.
const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile].join(' '));
