// Round 6008 fix (w2): a runtime sweep of every literal T("...") key found 38 strings that fell
// back to English in Hindi and Gujarati - the playlist lock, mark-unwatched, playlist sort, playlist
// note, playlist restore and the watch-stats card. T() falls back to the key, so nothing threw; the
// reader just saw English mid-sentence. This pins those keys in both languages.
const assert=require('node:assert/strict');
const KEYS=["Playback hiccup - trying the video again once...","🔒 Locked","🔓 Lock","Locked:","Rename, Delete and removing videos need Unlock first.","Unlocked:","Queue replaced with the shuffled playlist","↺ Mark unwatched","Everything in this playlist is unwatched.","Marked as unwatched","Play some videos in this playlist first - at least 2 with a play count are needed to sort.","Playlist sorted: most played first","Playlist sorted: least played first","➕ Queue playlist unwatched","Everything in this playlist is watched or already queued.","Queue the unwatched videos of this playlist after the playing queue","⭐ Queue playlist top rated","No videos in this playlist rated 4 or 5 stars to add.","Queue this playlist's videos rated 4 or 5 stars, best first","📝 Note","A short note for this playlist (what it is for, who it is for)","Note saved.","Note removed.","This playlist is locked.","Unlock it with the Lock chip on the playlist.","By rating","Add at least 2 videos to this playlist first.","Rate at least 2 videos in this playlist first.","Playlist sorted: best rated first","Playlist saved as an .m3u file.","Playlist deleted:","Could not restore it: a playlist with that name exists now.","Could not restore it: the playlist list is full at 30.","Peak hour","HD Video Player - Watch stats","Last 7 days","Most watched","top 10"];
require('./round538-harness.cjs')(async({p,errors})=>{
const missing=()=>p.evaluate((ks)=>ks.filter(k=>window.T(k)===k),KEYS);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
assert.deepEqual(await missing(),[],'every one of these strings has Hindi text');
assert.equal(await p.evaluate(()=>window.T('Most watched')),'सबसे ज़्यादा देखे गए','the stats heading is Hindi');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
assert.deepEqual(await missing(),[],'and Gujarati text');
assert.equal(await p.evaluate(()=>window.T('Playlist saved as an .m3u file.')),'પ્લેલિસ્ટ .m3u ફાઇલમાં સચવાઈ.','the playlist save line is Gujarati');
assert.deepEqual(errors,[]);console.log('PASS all 38 strings read in Hindi and Gujarati');});
