// An earlier failure can remain on screen without belonging to the next batch alert.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({p,boot}) => {
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  let polls = 0;
  let infoN = 0;
  const json = (route, value) => route.fulfill({status:200, contentType:'application/json', body:JSON.stringify(value)});
  await p.route(API+'/**', async route => {
    const u = new URL(route.request().url());
    if (u.pathname === '/tasks') {
      const body = route.request().postDataJSON();
      /* Round 13968 made the bulk press open each link before it queues the row, so the lookup has to answer: a lookup refused
         here is a row that never reaches the download this guard is about. */
      if (body && body.type === 'info') { infoN++; return json(route, {id:'info-' + infoN}); }
      const name = new URL(body.url).pathname;
      return json(route, name === '/done.mp4' ? {id:'test-done'} : {error:{code:'extract_failed'}});
    }
    if (u.pathname.indexOf('/tasks/info-') === 0) return json(route, {status:'done', progress:100, result:{title:'Clip', formats:[{kind:'video', url:'/file.mp4', label:'video'}], items:[]}, file:'/file.mp4', name:'file.mp4'});
    if (u.pathname === '/tasks/test-done') {
      if (++polls === 1) return json(route,{status:'running',progress:37});
      await hold;
      return json(route,{status:'done',file:'/file.mp4',name:'file.mp4'});
    }
    if (u.pathname === '/file.mp4') return route.fulfill({status:200,body:'test',contentType:'application/octet-stream'});
    return json(route,{});
  });
  try {
    await boot();
    await p.evaluate(()=>{
      window.batchAlerts8873=[];
      window.__vpDlQDrained355=(done,failed)=>window.batchAlerts8873.push([done,failed]);
    });
    if (await p.locator('#dl').evaluate(el=>el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    const queue=async urls=>{await p.locator('#dlUrl').fill(urls);await p.locator('#dlQAllBtn').click();};
    const status=p.locator('#dlQ .dl-q-item .st');
    await queue('https://old.example/old.mp4');
    await p.waitForFunction(()=>document.querySelectorAll('#dlQ .st.err').length===1);
    await queue('https://new.example/fail.mp4 https://done.example/done.mp4');
    await p.waitForFunction(()=>document.querySelectorAll('#dlQ .st.err').length===2 && [...document.querySelectorAll('#dlQ .st')].some(el=>el.textContent==='Downloading 37%'));
    const before=await status.allTextContents();
    assert.match(before[0],/could not|failed/i);assert.match(before[1],/could not|failed/i);
    assert.equal(before[2],'Downloading 37%');
    assert.deepEqual(await p.evaluate(()=>window.batchAlerts8873),[]);
    release();
    await p.waitForFunction(()=>window.batchAlerts8873.length===1);
    assert.deepEqual(await p.evaluate(()=>window.batchAlerts8873),[[1,1]],'the completion summary does not claim the earlier failure');
    const after=await status.allTextContents();
    /* The finished row says Save and carries the fifteen-minute hint beside it now, so the state is the word, not the whole line. */
    assert.deepEqual(after.slice(0,2),[before[0],before[1]]);
    assert.match(after[2],/^Save\b/,'the finished row offers Save: ' + JSON.stringify(after[2]));
    console.log('PASS failed rows and download progress stay separate; the completion summary counts only this batch');
  } finally { release(); }
}).catch(error=>{console.error(error);process.exitCode=1;});
