// Round 17578 (w13): the hidden-host pass swept the whole document once a second, forever, and every control it measured
// cost a bounding-rect read - four idle seconds on the boot page cost 4 sweeps and 8 rect reads, and each read forces
// layout. A host only becomes drawn when something changed, so the triggers do the work now and the interval is a
// thirty-second backstop.
// This guard counts the sweeps an idle page costs, then holds each trigger separately: a style-attribute change, a
// `<style>` text change, and a resize must each repair the host that became drawn.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2000);
  const idle = await p.evaluate(async () => {
    window.__ahScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '[aria-hidden="true"]') window.__ahScans++;
      return r;
    };
    await new Promise((r) => setTimeout(r, 4000));
    return window.__ahScans;
  });
  assert.ok(idle <= 1, 'an idle page does not sweep its hidden hosts once a second (' + idle + ' sweeps in 4 s)');

  const byStyle = await p.evaluate(async () => {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.textContent = 'hidden control';
    btn.style.display = 'none';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 400));
    const before = host.getAttribute('aria-hidden');
    btn.style.display = '';
    await new Promise((r) => setTimeout(r, 600));
    return { before, after: host.getAttribute('aria-hidden') };
  });
  assert.equal(byStyle.before, 'true', 'a host with no drawn control stays hidden');
  assert.equal(byStyle.after, null, 'a style change that makes its control drawn repairs the host');

  const byStyleText = await p.evaluate(async () => {
    const st = document.createElement('style');
    st.textContent = '.guard17578a{display:none}';
    document.head.appendChild(st);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.className = 'guard17578a';
    btn.textContent = 'hidden by a style rule';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 400));
    const before = host.getAttribute('aria-hidden');
    st.textContent = '.guard17578a{display:block}';
    await new Promise((r) => setTimeout(r, 900));
    return { before, after: host.getAttribute('aria-hidden') };
  });
  assert.equal(byStyleText.before, 'true', 'a control hidden by a style rule leaves its host hidden');
  assert.equal(byStyleText.after, null, 'a <style> text change that makes it drawn repairs the host');

  const startWidth = await p.evaluate(() => window.innerWidth);
  const byResize = await p.evaluate(async () => {
    const st = document.createElement('style');
    // Hidden at the width the page is at now, drawn once the viewport grows past it - so the trigger really is the resize.
    st.textContent = '@media (max-width:' + (window.innerWidth + 50) + 'px){.guard17578b{display:none}}';
    document.head.appendChild(st);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.className = 'guard17578b';
    btn.textContent = 'drawn only on a wide viewport';
    host.appendChild(btn);
    document.body.appendChild(host);
    await new Promise((r) => setTimeout(r, 600));
    return host.getAttribute('aria-hidden');
  });
  assert.equal(byResize, 'true', 'on a narrow viewport the control is not drawn, so the host stays hidden');
  await p.setViewportSize({ width: startWidth + 200, height: 844 });
  // Wait for the repair itself, bounded: a loaded box can take longer than a fixed sleep, and a fixed sleep then reads the
  // sweep as missing. The assertion is unchanged - the host must end repaired, or afterResize is 1 and this fails.
  await p.waitForFunction(() => [].slice.call(document.querySelectorAll('div[aria-hidden="true"]'))
    .filter((h) => (h.textContent || '').indexOf('drawn only on a wide viewport') >= 0).length === 0, null, { timeout: 5000 }).catch(() => {});
  const afterResize = await p.evaluate(() => {
    const hosts = [].slice.call(document.querySelectorAll('div[aria-hidden="true"]'))
      .filter((h) => (h.textContent || '').indexOf('drawn only on a wide viewport') >= 0);
    return hosts.length;
  });
  assert.equal(afterResize, 0, 'a resize that makes the control drawn repairs the host');
  await p.setViewportSize({ width: startWidth, height: 844 });
  console.log('PASS an idle page costs ' + idle + ' sweeps in 4 s, and a style change, a <style> text change and a resize each repair the host');
});
