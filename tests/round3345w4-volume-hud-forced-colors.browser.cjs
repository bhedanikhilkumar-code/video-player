const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
// Round 8515: this served the app from a copy in /tmp/vp-d4 that nothing in the repo creates, so on
// any other machine every request 404s and the test cannot start. It modifies nothing, so it serves
// the repo itself.
const root=path.join(__dirname,'..');let PORT=8829;
const MIME=f=>f.endsWith('.html')?'text/html':'application/octet-stream';
(async()=>{
 const s=http.createServer((q,r)=>{try{const f=path.join(root,(new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html'));r.setHeader('Content-Type',MIME(f));r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
 // Two lanes running browser tests at the same time used to collide on this fixed port and the
 // second run died with listen EADDRINUSE, which looked like a batch of red tests. Take the
 // preferred port when it is free, otherwise ask the kernel for one and route on whatever we got.
 // Round 3453: both listens are pinned to 127.0.0.1 and the browser talks to 127.0.0.1, because a
 // wildcard listen on the fallback can silently bind IPv4 while the first server holds IPv6, and then
 // localhost resolves to the other lane's server and the test hangs on boot instead of failing.
 await new Promise((res,rej)=>{const bad=e=>{if(e&&e.code==='EADDRINUSE'){s.removeListener('error',bad);s.listen(0,'127.0.0.1',res);}else rej(e);};
  s.once('error',bad);s.listen(PORT,'127.0.0.1',()=>{s.removeListener('error',bad);res();});});
 PORT=s.address().port;
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:1280,height:900},forcedColors:'active'});
 const p=await c.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:'+PORT)?r.continue():r.abort());
 const boot=async()=>{await p.goto('http://127.0.0.1:'+PORT+'/?cb=vh',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);};
 await boot();
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',theme:'dark',langPick360:true,lowFxHinted:true,volume:60}));});
 await boot();await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>matchMedia('(forced-colors: active)').matches),true,'the browser is in forced-colors mode');
 // arm the pill, then move the volume so it paints a level
 await p.keyboard.press('Shift');
 await p.evaluate(()=>{const v=document.getElementById('vol');v.value=60;v.dispatchEvent(new Event('input',{bubbles:true}));
  const l=document.getElementById('volLabel');l.textContent='61%';});
 await p.waitForTimeout(400);
 const r=await p.evaluate(()=>{
  const hud=document.getElementById('volHud');
  const fill=hud.querySelector('.vh-fill'), track=hud.querySelector('.vh-track');
  const g=e=>{const cs=getComputedStyle(e);return {bg:cs.backgroundColor,img:cs.backgroundImage,color:cs.color};};
  return {on:hud.classList.contains('on'),opacity:getComputedStyle(hud).opacity,
   fillW:Math.round(fill.getBoundingClientRect().width),trackW:Math.round(track.getBoundingClientRect().width),
   fill:g(fill),track:g(track),pct:hud.querySelector('.vh-pct').textContent};
 });
 assert.equal(r.on,true,'the volume pill is showing ('+JSON.stringify(r)+')');
 assert.ok(r.fillW>=20,'the fill bar has a real width ('+r.fillW+' of '+r.trackW+')');
 const transparent=bg=>/rgba\([^)]*,\s*0\)$/.test(bg);
 assert.ok(r.fill.img!=='none'||!transparent(r.fill.bg),'the filled part of the bar is actually painted, not a stripped gradient with nothing behind it ('+JSON.stringify(r.fill)+')');
 assert.ok(transparent(r.track.bg)||r.fill.bg!==r.track.bg,'and it is painted differently from the empty track ('+JSON.stringify([r.fill,r.track])+')');
 assert.deepEqual(errors,[]);
 await p.screenshot({path:'/downloads/volhud-forced-fixed.png',clip:{x:420,y:600,width:440,height:120}});
 await b.close();s.close();
 console.log('PASS the volume bar keeps its level visible in forced-colors mode ('+JSON.stringify([r.fill,r.track])+')');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
