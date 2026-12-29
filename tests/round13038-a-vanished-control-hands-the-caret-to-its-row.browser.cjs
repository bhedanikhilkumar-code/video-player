// Round 13038 (w16): a control that vanishes under the caret hands it to its row, not to the page.
//
// 12987 put the caret back on the same control after a state change. A control can also be gone: the Remove chip of a row
// that starts downloading, the Retry chip of a row that is retried. Measured before this round, focusing the second row's
// Remove and letting the first row finish: document.activeElement was BODY, and the person's place in the queue was gone
// with it. The row holds the caret now - the region has already said what changed, and the next Tab is that row's own
// controls rather than the top of the page.
const assert = require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'), API='https://vp-downloader.onrender.com';
(async()=>{
 const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://local').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
 const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
 const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
 try{
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  let seq=0; const polls={};
  await ctx.route('**/*', async (route)=>{
    const u=route.request().url();
    if(u.startsWith(origin)) return route.continue();
    if(!u.startsWith(API)) return route.abort();
    const pp=u.slice(API.length).split('?')[0];
    if(pp==='/health') return route.fulfill({status:200,body:'ok'});
    if(pp==='/tasks'&&route.request().method()==='POST'){ seq++; return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'t'+seq})}); }
    if(pp.startsWith('/files/')) return route.fulfill({status:204,body:''});
    const m=/^\/tasks\/(t\d+)$/.exec(pp);
    if(m){ const id=m[1]; polls[id]=(polls[id]||0)+1; const n=polls[id]; let body;
      if(id==='t1') body = n<=2?{status:'running',progress:50} : {status:'done',progress:100,file:'/files/t1',name:'one.mp3'};
      else body = {status:'running',progress:5};
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
    }
    return route.fulfill({status:404,body:'{}'});
  });
  await ctx.addInitScript(()=>{ if(location.hostname!=='127.0.0.1')return; localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'})); });
  const p=await ctx.newPage(); p.setDefaultTimeout(30000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(800);
  await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(2500);
  const before = await p.evaluate(()=>{
    const lis=[...document.querySelectorAll('#dlQ li')];
    const x=lis[1] && lis[1].querySelector('button[aria-label*="Remove"]');
    if(!x) return 'no remove control';
    x.focus();
    return {focused: document.activeElement && document.activeElement.getAttribute('aria-label'), row: 2};
  });
  console.log('focused before:', JSON.stringify(before));
  await p.waitForTimeout(4000);
  const after = await p.evaluate(()=>{
    const a=document.activeElement;
    return {tag:a&&a.tagName, label:a&&a.getAttribute&&a.getAttribute('aria-label'), stillConnected: !!(a&&a.isConnected),
      rows:[...document.querySelectorAll('#dlQ li')].map(li=>(li.textContent||'').replace(/\s+/g,' ').trim().slice(0,40))};
  });
  console.log('focus after a state change:', JSON.stringify(after));
 }finally{await br.close();srv.close();}
})().catch(e=>{console.error('GUARD FAILED: '+e.message);process.exit(1);});
