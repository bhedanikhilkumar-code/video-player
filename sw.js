// Offline app shell is saved during install, before the first lost connection.
var CACHE = "vp-shell-v37";
// Round 13185 (worker 14): when this device took the copy it is running. The moment lives in the shell cache itself, beside
// the copy, so it survives the worker being restarted by the browser; only a NEW build rewrites it, and every navigation
// hands the current value to the open pages so a page that was loaded before the record existed learns it too.
var TOOK_PATH = "/__took13185";
function tookAt13185(cache, set) {
  var write = set ? cache.put(TOOK_PATH, new Response(String(Date.now()), {headers:{"content-type":"text/plain"}})) : Promise.resolve();
  return write.then(function() {
    return cache.match(TOOK_PATH);
  }).then(function(r) {
    return r && r.ok ? r.text() : "";
  }).then(function(t) {
    var n = Number(t);
    return isFinite(n) && n > 0 ? n : 0;
  }).catch(function() { return 0; });
}
var SHELL = ["/", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];
// Round 9353 moved the app's script out of the page into content-hashed app-*.js files, so the
// shell is no longer a fixed list: the document names its scripts and the names change with
// every build. The shell follows the document - whatever it asks for is what gets saved.
// Round 9156: recognising the page by a literal inside it ("window.__vpMainOk325 = true") made
// the worker refuse to install the moment that literal moved into app-1, which cost the app its
// offline shell on every load. The page is recognised by the app script it names instead.
var APP_SCRIPT = /^\/app-[^\/]+\.js$/;
function appScriptPaths(text) {
  var found = [], re = /<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi, m;
  while ((m = re.exec(text))) {
    var src = m[1].trim().replace(/^\.\//, "");
    if (/^[a-z]+:|^\/\//i.test(src)) continue; // another origin is not part of the shell
    if (src.charAt(0) !== "/") src = "/" + src;
    if (APP_SCRIPT.test(src) && found.indexOf(src) < 0) found.push(src);
  }
  return found;
}
// Round 9173: the two deferred language packs are named in the page's meta tags, so the worker reads their names the
// same way it reads the app script names - one source of names, no guessing a content hash. A pack a person has used
// once is served from the cache with the network down; a first visit never needs one, because the default language
// ships inline in the app.
var LANG_PACK = /^\/lang-[a-z]{2}\.[0-9a-f]+\.js$/;
function langPackPaths(text) {
  var found = [], re = /<meta\s+name=["']vp-lang-[a-z]{2}["']\s+content=["']([^"']+)["']/gi, m;
  while ((m = re.exec(text))) {
    var src = m[1].trim().replace(/^\.\//, "");
    if (/^[a-z]+:|^\/\//i.test(src)) continue;
    if (src.charAt(0) !== "/") src = "/" + src;
    if (found.indexOf(src) < 0) found.push(src);
  }
  return found;
}
// Offline library thumbnails (round 287): the app shell already opens offline, but every
// library row lost its picture without a connection. YouTube thumbnails the library has
// shown once now save themselves on the device (newest 400 kept) and the saved copy serves
// when the network is down or slow, so the queue, Watch later and history still look
// complete offline. Only thumbnails are cached this way - never videos or pages.
var THUMBS = "vp-thumbs-v1", THUMB_MAX = 400;
// Round 9954: a picture the person prepared for a trip is not the same thing as a picture the library happened to
// show. The prepared set gets its own cache, so the browsing trim can never take one, and the fetch handler below
// asks it first. The worker cannot read localStorage, so a list of prepared addresses in the app's own storage would
// be invisible to the half that does the trimming - a second cache is the only place both sides can see.
var PREPARED = "vp-thumbs-prepared-v1", PREPARED_MAX = 400;
// Installation and explicit repair use the same validation. A 200 Wi-Fi portal
// must not become the new offline app and evict a working older shell on activate.
async function verifiedShellEntry(path) {
  var ac = new AbortController(), timer = setTimeout(function() { ac.abort(); }, 10000);
  try {
    var r = await fetch(new Request(new URL(path, location.origin), {cache:"no-store", credentials:"same-origin", signal:ac.signal}));
    if (!r.ok) throw Error("http");
    var mime = r.headers.get("content-type") || "";
    if (path === "/") {
      var text = await r.clone().text();
      var scripts = appScriptPaths(text);
      if (!/text\/html/i.test(mime) || !scripts.length) throw Error("not-app");
      return {path:path, response:r, scripts:scripts, packs:langPackPaths(text)};
    } else if (path.endsWith(".webmanifest")) {
      var manifest = await r.clone().json();
      if (!manifest.name || !Array.isArray(manifest.icons) || !manifest.icons.length) throw Error("not-manifest");
    } else if (!/^image\//i.test(mime)) throw Error("not-image");
    return {path:path, response:r};
  } finally { clearTimeout(timer); }
}
// The page's own scripts are saved with the shell. A content-hashed name always holds the same
// bytes, so a saved copy is never stale: it is either the file the document asks for, or a name
// the document no longer mentions, which activate() clears along with the old cache.
async function verifiedScriptEntry(path) {
  var ac = new AbortController(), timer = setTimeout(function() { ac.abort(); }, 10000);
  try {
    var r = await fetch(new Request(new URL(path, location.origin), {cache:"no-store", credentials:"same-origin", signal:ac.signal}));
    if (!r.ok) throw Error("http");
    if (!/javascript|ecmascript/i.test(r.headers.get("content-type") || "")) throw Error("not-script");
    return {path:path, response:r};
  } finally { clearTimeout(timer); }
}
// Install, repair and status all use this: the fixed shell plus the scripts the document names,
// with the page written last so a failed download never leaves the device with no app at all.
async function shellPlan() {
  var entries = await Promise.all(SHELL.map(verifiedShellEntry));
  var home = entries.filter(function(x) { return x.path === "/"; })[0];
  var scripts = await Promise.all((home.scripts || []).map(verifiedScriptEntry));
  // The language packs are named in the page and the worker knows their names, but install does NOT download them: a
  // visitor who never switches language should not pay a megabyte for the two they will not read. They are cached the
  // first time they are actually fetched (the cache-first branch below writes through), which is what makes a language
  // used once work with the network down.
  var packs = (home.packs || []);
  return {entries:entries, scripts:scripts, packs:packs, ordered:scripts.concat(entries.filter(function(x) { return x.path !== "/"; }), [home])};
}
self.addEventListener("install", function(e) {
  e.waitUntil(shellPlan().then(async function(plan) {
    var cache = await caches.open(CACHE);
    await tookAt13185(cache, true);
    for (var item of plan.ordered) await cache.put(item.path, item.response);
    return self.skipWaiting();
  }));
});
self.addEventListener("activate", function(e) {
  e.waitUntil(caches.keys().then(function(keys) {
    return Promise.all(keys.filter(function(k) { return k.indexOf("vp-shell-") === 0 && k !== CACHE; }).map(function(k) { return caches.delete(k); }));
  }).then(function() {
    // Round 460: older workers saved opaque thumbnail copies, and the browser pads every
    // opaque cache entry to several MB in its storage quota (measured about 9 MB per
    // picture). Sweep them once; each one refetches as a small CORS copy on next use.
    return caches.open(THUMBS).then(function(cache) {
      return cache.keys().then(function(keys) {
        return Promise.all(keys.map(function(key) {
          return cache.match(key).then(function(res) { if (res && res.type === "opaque") return cache.delete(key); });
        }));
      });
    });
  }).catch(function() {}).then(function() { return self.clients.claim(); }));
});
// Round 460: the page asks for thumbnails no-cors, so a plain fetch hands back an opaque
// response and every saved copy cost megabytes of quota padding. i.ytimg.com answers CORS,
// so the worker fetches the picture itself with CORS and caches the readable copy instead:
// real sizes (~10 KB each), so 400 library pictures cost ~5 MB, not ~3.5 GB of quota.
function corsThumb(url) {
  return fetch(new Request(url.href, { mode: "cors", credentials: "omit" })).then(function(res) {
    if (res && res.ok && (res.headers.get("content-type") || "").indexOf("image/") === 0) return res;
    return null;
  }, function() { return null; });
}
function trimThumbs(cache) {
  return cache.keys().then(function(keys) {
    return Promise.all(keys.slice(0, Math.max(0, keys.length - THUMB_MAX)).map(function(key) { return cache.delete(key); }));
  });
}
// Round 9954: the prepared set has its own cap, and only the card's own preparation calls this. Nothing on the browsing
// path may ever trim it - that is the whole promise the card makes before a trip.
function trimPrepared(cache) {
  return cache.keys().then(function(keys) {
    return Promise.all(keys.slice(0, Math.max(0, keys.length - PREPARED_MAX)).map(function(key) { return cache.delete(key); }));
  });
}
self.addEventListener("fetch", function(e) {
  var req = e.request, url = new URL(req.url);
  if (req.method === "GET" && req.cache !== "reload" && /^(i\d*\.ytimg\.com|img\.youtube\.com)$/.test(url.hostname)) {
    // Round 9954: the prepared set is asked first, and its hit is served exactly as it was saved - not refreshed back
    // into the browsing cache, because that cache is the one that trims, and putting a prepared picture back in it
    // would hand it to the trim the prepared cache exists to escape.
    e.respondWith(caches.open(PREPARED).catch(function() { return null; }).then(function(prep) {
      return prep ? prep.match(req).then(function(p) { return (p && p.type !== "opaque") ? p : null; }, function() { return null; }) : null;
    }).then(function(preparedHit) {
      if (preparedHit) return preparedHit;
      return caches.open(THUMBS).catch(function() { return null; }).then(function(cache) {
        if (!cache) return fetch(req).catch(function() { return Response.error(); });
      return cache.match(req).then(function(hit) {
        if (hit && hit.type !== "opaque") {
          // A good readable copy: serve it now and refresh it in the background.
          var refresh = corsThumb(url).then(function(res) {
            if (!res) return;
            return cache.put(req, res).then(function() { return trimThumbs(cache); });
          });
          e.waitUntil(refresh.then(function() {}, function() {}));
          return hit;
        }
        var net = corsThumb(url).then(function(res) {
          if (res) {
            // A cache write is an optimisation, never a reason to hide a good image.
            return cache.put(req, res.clone()).then(function() { return trimThumbs(cache); }).then(function() { return res; }, function() { return res; });
          }
          // No readable copy (CORS refused): do not save another padded opaque entry;
          // keep an old opaque hit if one exists, else just pass the network answer through.
          if (hit) return hit;
          return fetch(req);
        });
        // On a cache hit respondWith resolves immediately. Keep the refresh alive and
        // consume a failed offline fetch instead of leaking an unhandled rejection.
        e.waitUntil(net.then(function() {}, function() {}));
        return hit || net.catch(function() { return Response.error(); });
      });
      });
    }));
    return;
  }
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Round 9156: the app's own script is one of the app-*.js files the document names. A
  // content-hashed name always holds the same bytes, so a saved copy is served first; a name the
  // cache has not seen is fetched once and saved, because the worker only reinstalls when sw.js
  // itself changes and a new build must save its own scripts as it loads.
  // Round 14210 (w14): a page reload marks its subresource requests with cache mode "reload", and this branch used to
  // skip them entirely - so a reload with the network down sent every bundle to a 503 and the saved offline copy could
  // not open, which is the one thing the offline promise is for. The branch is already network-first and refreshes the
  // cache when the network answers, so a reload gets fresh bytes through it too; the only thing the old condition bought
  // was losing the fallback on exactly the request that needs it.
  if (APP_SCRIPT.test(url.pathname) || LANG_PACK.test(url.pathname)) {
    // Round 11795 (worker 4), from main: this branch served the saved copy first, on the promise that a content-hashed name
    // always holds the same bytes. That promise stops being true the moment the bundle's name is stable - and a guard written
    // against a promise that has quietly become false keeps telling the truth about a world the app no longer lives in. So the
    // scripts get the shape the navigation already has: network first, and a stall past four seconds falls back to the saved
    // copy while the network request keeps going and refreshes it for next time.
    var savedScript = function() {
      return caches.open(CACHE).then(function(c) { return c.match(url.pathname); }).catch(function() { return undefined; });
    };
    var netScript = fetch(req).then(function(res) {
      if (res && res.ok) {
        var copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(function(c) { return c.put(url.pathname, copy); }).catch(function() {}));
        return res;
      }
      // Round 14210 (w14): a server that answers but refuses - a 503 while the site is down, a captive portal, an error
      // page - is not an answer for a script the page needs to boot. Before this, that response was handed straight to the
      // page, so the saved copy was never tried: a reload got a 503 for every bundle and the app could not open offline.
      // A refusal now takes the same road as a failed fetch and falls back to the saved copy.
      throw new Error('sw: not ok ' + (res && res.status));
    });
    e.waitUntil(netScript.catch(function() {}));
    e.respondWith(new Promise(function(resolve) {
      var settled = false, timer = null;
      function done(r) { if (settled) return; settled = true; clearTimeout(timer); resolve(r); }
      timer = setTimeout(function() { savedScript().then(function(r) { if (r) done(r); }); }, 4000);
      netScript.then(done, function() {
        if (settled) return;
        savedScript().then(function(r) { if (r) return done(r); done(Response.error()); });
      });
    }));
    return;
  }
  // Downloads and external videos are never cached by this worker.
  var shell = req.mode === "navigate" || SHELL.indexOf(url.pathname) >= 0 || APP_SCRIPT.test(url.pathname) || LANG_PACK.test(url.pathname);
  if (!shell) return;
  // Network first, but a connection that is "up" and stalled (lie-fi) must not freeze the
  // app: after 4 seconds a page load falls back to the saved copy while the network request
  // keeps going and refreshes the cache for next time.
  var key = req.mode === "navigate" ? "/" : url.pathname;
  // CacheStorage can be unavailable or evicted even while a worker is installed.
  // A failed cache read means no saved copy, never an unresolved navigation.
  function savedShell() {
    return caches.open(CACHE).then(function(c) { return c.match(key); }).catch(function() { return undefined; });
  }
  var net = fetch(req).then(async function(res) {
    // Round 490: a successful navigation is not necessarily our app. README/assets
    // and captive-portal HTML used to replace "/", breaking the next offline open.
    var navigation = req.mode === "navigate";
    var appPath = url.pathname === "/" || url.pathname === "/index.html";
    var validApp = false, namedScripts = [];
    if (navigation && appPath && res.ok && /text\/html/i.test(res.headers.get("content-type") || "")) {
      try { namedScripts = appScriptPaths(await res.clone().text()); validApp = namedScripts.length > 0; } catch (ignore) {}
    }
    if (res.ok && (!navigation || validApp)) {
      var copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(async function(c) {
        // Round 13169 (worker 14): the document is cached only once every script it names is in the cache. A deploy that
        // renames a bundle is a new document naming a bundle this device does not have, and the bundle it replaces does
        // not help - nothing on the device names it. Cached first, a stalled download leaves a document that asks for
        // something missing, and the offline copy is dead until the next good load. Cached after, the offline copy is
        // always the last whole build. The page is never held: this runs in waitUntil, after the response has been handed
        // over, and a script that cannot be fetched keeps the previous document silently.
        if (navigation && appPath && namedScripts.length) {
          for (var want of namedScripts) {
            var have = await c.match(want);
            if (have && have.ok) continue;
            var got = await fetch(new Request(new URL(want, location.origin), {cache:"no-store", credentials:"same-origin"}));
            if (!got || !got.ok) return;
            await c.put(want, got);
          }
        }
        // The document this device held a moment ago, read inside the same cache handle the write below uses: the set of
        // scripts it named is what tells a new build from the same one fetched again.
        var prevScripts13185 = null;
        if (navigation && appPath && namedScripts.length) {
          try {
            var prevDoc13185 = await c.match(key);
            if (prevDoc13185 && prevDoc13185.ok) prevScripts13185 = appScriptPaths(await prevDoc13185.clone().text()).join(",");
          } catch (ignore) {}
        }
        await c.put(key, copy);
        // Round 13185 (worker 14): the device records when it took the document it now runs, so a person can see how
        // old the copy on their phone is. The page cannot read this out of the cache by itself - the cache name belongs
        // to this file - so the time is handed to every open page here, and the page keeps it for the next visit.
        // Only a NEW build counts as taking an update: every online navigation caches the document it just fetched, so a
        // reload would otherwise reset the time to "just now" on a device that has not changed for a week.
        if (navigation && appPath && namedScripts.length) {
          try {
            var changedBuild = prevScripts13185 === null || prevScripts13185 !== namedScripts.join(",");
            var tookAt = await tookAt13185(c, changedBuild);
            self.clients.matchAll({type:"window"}).then(function (open) {
              for (var cl of open) { try { cl.postMessage({type:"VP_UPDATED13185", at: tookAt}); } catch (ignore) {} }
            });
          } catch (ignore) {}
        }
        // Round 11304 (worker 14): the shell keeps the scripts this document names and nothing else. A deploy that
        // ships a new app-1 bundle under the same CACHE name used to leave the old one here for good, because only a
        // CACHE bump ever cleared it - so every deploy added its bundle to the device's storage.
        if (navigation && appPath && namedScripts.length) {
          var held = await c.keys();
          for (var h of held) {
            var p = new URL(h.url).pathname;
            if (APP_SCRIPT.test(p) && namedScripts.indexOf(p) < 0) await c.delete(h);
          }
        }
      }).catch(function() {}));
    }
    if (navigation && appPath && res.ok && !validApp) {
      return savedShell().then(function(hit) { return hit || res; });
    }
    // HTTP failures are still resolved fetches. A saved app must win over a temporary
    // 404/5xx page just as it wins over a disconnected network. Never cache the error.
    if (!res.ok) return savedShell().then(function(hit) { return hit || res; });
    return res;
  });
  e.waitUntil(net.catch(function() {}));
  e.respondWith(new Promise(function(resolve) {
    var settled = false, timer = null;
    function done(r) { if (settled) return; settled = true; clearTimeout(timer); resolve(r); }
    if (req.mode === "navigate") timer = setTimeout(function() {
      savedShell().then(function(r) { if (r) done(r); });
    }, 4000);
    net.then(done, function() {
      if (settled) return;
      savedShell().then(function(res) {
        if (res) return done(res);
        if (req.mode !== "navigate") return done(Response.error());
        done(new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>You are offline | Video Player</title><body style="font:18px system-ui;padding:32px;max-width:560px;margin:auto"><h1>You are offline</h1><p>Connect to the internet and reopen Video Player once to save the app for offline use. Videos need an internet connection. Your saved library is still on this device.</p><p><a href="/">Try again</a></p></body></html>', {headers: {"Content-Type":"text/html; charset=utf-8"}}));
      });
    });
  }));
});

// Round 342: inspect/repair only this worker's six app-shell files. Lists and notes
// live elsewhere and are never read or changed. Install is still the normal route;
// this explicit repair is for a copy the browser partly evicted or a failed refresh.
self.addEventListener("message", function(e) {
  if (!e.data || ["VP_OFFLINE_STATUS342", "VP_OFFLINE_REPAIR342", "VP_TOOK13185", "VP_NEWER13358"].indexOf(e.data.type) < 0 || !e.ports || !e.ports[0]) return;
  var port = e.ports[0];
  function answer(x) { try { port.postMessage(x); } catch(ignore) {} }
  async function status() {
    var cache = await caches.open(CACHE), files = [];
    var namedMissing = [];
    for (var path of SHELL) {
      var r = await cache.match(path);
      files.push({path:path, saved:!!(r && r.ok)});
      /* Round 14974 (w19): only the page's scripts were named when missing, so a copy short of an icon or the manifest
         read as a bare count and the readiness line could not say which file broke. Everything but the page itself is
         named now. */
      /* Round 15018 (w19): the page itself was the one file the line never named, because it was left out of the
         list to keep the sentence short. It is the file a person needs most, so it is named now. */
      if (!(r && r.ok)) namedMissing.push(path === "/" ? "the page itself" : path);
    }
    // Round 12970 (worker 14): the page names the script it runs, and the loop below only counts app scripts the cache still
    // holds - so a bundle the browser evicted was not listed at all, the total shrank with it, and the check answered "Offline copy
    // ready" for a page that could not start. Measured: with app-1 dropped from the cache the chip said 10/10 ready and the app then
    // failed to boot with the site unreachable. The named script is checked by name here, so a missing one makes the answer
    // incomplete, and its name is not counted a second time by the cache walk below.
    var namedShellScripts = [];
    var homeDoc = await cache.match("/");
    /* Round 14841 (w19): with the saved page itself gone, this list stayed empty and the answer counted only the six fixed
       shell paths - measured with the shell cache emptied, the row said "Offline copy incomplete: 0 of 6 app files saved"
       for an app that needs eleven. The page sends the scripts it is running, and they are counted here. */
    if (!(homeDoc && homeDoc.ok) && Array.isArray(e.data.scripts) && e.data.scripts.length) {
      for (var sentPath of e.data.scripts) {
        if (typeof sentPath !== "string" || !APP_SCRIPT.test(sentPath) || namedShellScripts.indexOf(sentPath) >= 0) continue;
        namedShellScripts.push(sentPath);
        var sentCopy = await cache.match(sentPath);
        files.push({path: sentPath, saved: !!(sentCopy && sentCopy.ok)});
        if (!(sentCopy && sentCopy.ok)) namedMissing.push(sentPath);
      }
    }
    if (homeDoc && homeDoc.ok) {
      namedShellScripts = appScriptPaths(await homeDoc.clone().text());
      for (var namedPath of namedShellScripts) {
        var namedCopy = await cache.match(namedPath);
        files.push({path:namedPath, saved:!!(namedCopy && namedCopy.ok)});
        // Round 13206 (worker 14): the name of the file the saved page asks for and the cache does not hold. A count of
        // missing files tells a person their copy is broken; the name tells them what broke, and it is the one state this
        // seam produced for real - a deploy on bad wifi that cached the document before its bundle.
        if (!(namedCopy && namedCopy.ok)) namedMissing.push(namedPath);
      }
    }
    // Round 9156: the saved app-*.js files are part of the shell, so status counts them; a page
    // without the script it names is not an offline app.
    var keys = await cache.keys();
    for (var key of keys) {
      var name = new URL(key.url).pathname;
      if ((!APP_SCRIPT.test(name) && !LANG_PACK.test(name)) || SHELL.indexOf(name) >= 0) continue;
      if (namedShellScripts.indexOf(name) >= 0) continue; // the page named it, and it was counted above
      var copy = await cache.match(key);
      files.push({path:name, saved:!!(copy && copy.ok)});
    }
    // Round 13266 (worker 14): the same answer carries when this device took the copy it is running, so the readiness
    // check can tell an old copy from a current one without a second round trip to the worker.
    var tookAt = await tookAt13185(cache, false);
    return {ok:true, cache:CACHE, document:!!(homeDoc && homeDoc.ok), named:namedShellScripts, namedMissing:namedMissing, files:files, tookAt:tookAt};
  }
  e.waitUntil((async function() {
    if (e.data.type === "VP_OFFLINE_STATUS342") return answer(await status());
    // Round 13185 (worker 14): the page asks when this device took the copy it is running. A page loaded before the
    // record existed cannot hear a broadcast that was sent during its own navigation, so it asks instead.
    if (e.data.type === "VP_TOOK13185") return answer({at: await tookAt13185(await caches.open(CACHE), false)});
    // Round 13358 (worker 14): the readiness check asks whether a newer build is deployed, and it asks HERE because the
    // worker owns the cache. A fetch for the document from inside this handler does not pass through this file's own fetch
    // handler, so the deployed document is read without being written into the saved copy; a fetch from the page for the
    // same path is treated as shell and cached, which would put a newer document in the cache without its bundle.
    if (e.data.type === "VP_NEWER13358") {
      var newerCache = await caches.open(CACHE);
      var savedDoc = await newerCache.match("/"), deployedNames = null;
      try {
        var live = await fetch("/", { cache: "no-store", credentials: "same-origin" });
        if (live && live.ok) deployedNames = appScriptPaths(await live.text());
      } catch (err) { deployedNames = null; }
      var savedNames = savedDoc && savedDoc.ok ? appScriptPaths(await savedDoc.clone().text()) : [];
      if (!deployedNames || !deployedNames.length || !savedNames.length) return answer({ok:false});
      return answer({ok:true, newer: deployedNames.slice().sort().join(",") !== savedNames.slice().sort().join(",")});
    }
    var plan;
    try {
      plan = await shellPlan();
    } catch(err) { return answer({ok:false,error:"network"}); }
    try {
      var cache = await caches.open(CACHE), done = 0;
      // Write the page LAST. A failed download or quota failure keeps the old usable
      // page rather than deleting it first and leaving the device with no offline app.
      for (var item of plan.ordered) {
        await cache.put(item.path, item.response);
        answer({progress:++done,total:plan.ordered.length});
      }
      // Round 13240 (worker 14): a repair replaces the page, so the copy on this device is as new as this moment - and the
      // age line in Help has to hear it. Round 13185 recorded the moment only on the update path, where the worker caches
      // the document during a navigation, so a repaired copy kept reporting the age of the copy the repair replaced: the
      // person who had just fixed the app was told it was three days old, with no sign the answer was stale. Written
      // before the answer goes back, so a page that reloads on the answer still finds it.
      var tookAt = await tookAt13185(cache, true);
      try {
        self.clients.matchAll({type:"window"}).then(function (open) {
          for (var cl of open) { try { cl.postMessage({type:"VP_UPDATED13185", at: tookAt}); } catch (ignore) {} }
        });
      } catch (ignore) {}
      answer(await status());
    } catch(err) { answer({ok:false,error:"storage"}); }
  })().catch(function() { answer({ok:false,error:"storage"}); }));
});
