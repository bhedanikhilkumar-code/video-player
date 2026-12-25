const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
// Round 8515: this served the app from a copy in /tmp/vp-d4 that nothing in the repo creates, so on
// any other machine every request 404s and the test cannot start. It modifies nothing, so it serves
// the repo itself.
const root=path.join(__dirname,'..');let PORT=8799;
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
 const boot=async()=>{await p.goto('http://127.0.0.1:'+PORT+'/?cb=rsw',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);};
 await boot();
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',theme:'light',langPick360:true,lowFxHinted:true}));
  localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[],later:[],playlists:[],
   hist:[{id:'dQw4w9WgXcQ',title:'First recent video',t:42,dur:212},{id:'9bZkp7q19f0',title:'Second recent video',t:0,dur:252},{id:'kJQP7kiw5Fk',title:'Third recent video',t:100,dur:279}]}));});
 await boot();await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>matchMedia('(forced-colors: active)').matches),true,'the browser is in forced-colors mode');
 await p.evaluate(()=>document.getElementById('rswBtn506').click());
 await p.waitForSelector('#rswList506');
 await p.waitForTimeout(500);
 const r=await p.evaluate(()=>{
  const ul=document.getElementById('rswList506');
  const lis=[...ul.querySelectorAll('li')];
  const pick=l=>{const cs=getComputedStyle(l);return {cls:l.className,aria:l.getAttribute('aria-selected'),
   border:cs.borderTopWidth+' '+cs.borderTopStyle+' '+cs.borderTopColor,
   outline:cs.outlineWidth+' '+cs.outlineStyle+' '+cs.outlineColor};};
  return {n:lis.length,sel:lis.filter(x=>x.getAttribute('aria-selected')==='true').map(pick),
   others:lis.filter(x=>x.getAttribute('aria-selected')!=='true').map(pick)};
 });
 assert.ok(r.n>=3,'the recent switcher lists videos ('+r.n+')');
 assert.equal(r.sel.length,1,'one row is selected ('+JSON.stringify(r.sel)+')');
 const painted=o=>{const [ow,,oc]=o.outline.split(' ');const bw=parseFloat(o.border.split(' ')[0]);
  const ring=parseFloat(ow)>=2&&o.outline.split(' ')[1]!=='none';
  return ring;};
 assert.ok(painted(r.sel[0]),'in forced-colors mode the selected recent video paints a ring ('+JSON.stringify(r.sel[0])+')');
 assert.ok(r.others.every(o=>!painted(o)),'and the other rows do not ('+JSON.stringify(r.others)+')');
 assert.deepEqual(errors,[]);
 await p.screenshot({path:'/downloads/recent-switcher-forced-fixed.png'});
 await b.close();s.close();
 console.log('PASS the selected recent video is visible in forced-colors mode');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
