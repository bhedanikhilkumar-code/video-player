const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
// Round 8515: this served the app from a copy in /tmp/vp-d4 that nothing in the repo creates, so on
// any other machine every request 404s and the test cannot start. It modifies nothing, so it serves
// the repo itself.
const root=path.join(__dirname,'..');let PORT=8751;
const MIME=f=>f.endsWith('.html')?'text/html':'application/octet-stream';
(async()=>{
 const s=http.createServer((q,r)=>{try{const f=path.join(root,(new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html'));r.setHeader('Content-Type',MIME(f));r.end(fs.readFileSync(f));}catch(r2){r.writeHead(404);r.end();}});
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
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:1280,height:800},forcedColors:'active'});
 const p=await c.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:'+PORT)?r.continue():r.abort());
 const boot=async()=>{await p.goto('http://127.0.0.1:'+PORT+'/?cb=fc',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);};
 await boot();
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',theme:'light',langPick360:true,lowFxHinted:true}));});
 await boot();
 await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>matchMedia('(forced-colors: active)').matches),true,'the browser is in forced-colors mode');
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#vpPal[open]');
 await p.waitForTimeout(600);
 const r=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('#vpPalList .vp-pal-item')];
  const act=document.querySelector('#vpPalList .vp-pal-item.is-act');
  const others=rows.filter(x=>x!==act);
  const pick=x=>{const cs=getComputedStyle(x);return {bg:cs.backgroundColor,outline:cs.outlineWidth+' '+cs.outlineStyle+' '+cs.outlineColor,border:cs.borderTopWidth+' '+cs.borderTopStyle,shadow:cs.boxShadow};};
  return {act:pick(act),others:others.slice(0,3).map(pick),n:rows.length,ariaSel:act.getAttribute('aria-selected')};
 });
 assert.ok(r.n>=3,'the palette lists results ('+r.n+')');
 assert.equal(r.ariaSel,'true','the highlighted row is the selected one');
 const painted=o=>parseFloat(o.outline.split(' ')[0])>=2&&o.outline.split(' ')[1]!=='none';
 assert.ok(painted(r.act),'in forced-colors mode the highlighted row carries a painted ring ('+JSON.stringify(r.act)+')');
 assert.ok(r.others.every(o=>!painted(o)),'and the other rows do not ('+JSON.stringify(r.others)+')');
 assert.deepEqual(errors,[]);
 await p.screenshot({path:'/downloads/palette-forced-colors-fixed.png'});
 await b.close();s.close();
 console.log('PASS the highlighted palette row is visible in forced-colors mode');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
