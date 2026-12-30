const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),API='https://vp-downloader.onrender.com';
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://local').pathname.replace(/^\//,'')||'index.html');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  try{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    let seq=0;
    await ctx.route('**/*',async(route)=>{
      const u=route.request().url(); if(u.startsWith(origin))return route.continue();
      if(!u.startsWith(API))return route.abort();
      const p=u.slice(API.length).split('?')[0];
      if(p==='/health')return route.fulfill({status:200,body:'ok'});
      if(p==='/tasks'&&route.request().method()==='POST'){let b=null;try{b=route.request().postDataJSON();}catch(e){} seq++;
        if(b&&b.type==='info')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'i'+seq})});
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'d'+seq})});}
      if(/^\/tasks\/i\d+$/.test(p))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'done',progress:100,result:{title:'Track',formats:[{kind:'video',url:'/files/x',label:'video'}],items:[]},file:'/files/x',name:'x.mp3'})});
      if(/^\/tasks\/d\d+$/.test(p))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'running',progress:40})});
      return route.fulfill({status:404,body:'{}'});
    });
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));});
    const p=await ctx.newPage();p.setDefaultTimeout(30000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    if(await p.locator('#dl').evaluate(el=>el.classList.contains('sec-collapsed')))await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(()=>/Downloading \d+%/.test((document.getElementById('dlQ')||{}).textContent||''),null,{timeout:20000});
    await p.waitForTimeout(4000);
    const r=await p.evaluate(()=>{const it=document.querySelector('#dlQ .dl-q-item');return {html:it?it.outerHTML.replace(/\s+/g,' ').slice(0,300):'none', cancel:!!(it&&it.querySelector('[data-qkind="cancel"]'))};});
    console.log('STATE '+JSON.stringify(r));
    assert.ok(r.cancel,'the running row offers Cancel without another render: '+r.html);
    console.log('PASS');
  } finally { await br.close(); srv.close(); }
})().catch(e=>{console.error('GUARD FAILED: '+e.message);process.exit(1);});
