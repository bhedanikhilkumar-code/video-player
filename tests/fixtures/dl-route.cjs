// The download card's fixture route, in one place.
//
// Contract for every browser guard that drives the download card:
//
//   const dlRoute = require('./fixtures/dl-route.cjs');
//   await dlRoute.install(p, async (route, req) => { ... own /tasks and /tasks/<id> answers ... });
//
// install(page, handler) registers one route on '**/*':
//   - a host that is not the downloader continues untouched, so the page's own files load normally
//   - GET /health answers {"ok":true}: the card asks the downloader's health before it looks a link up, and a route
//     that answers only **/tasks** leaves that probe to a network the test box does not have, so the card says it
//     could not reach the server and never becomes ready (measured on the tip 2026-12-31: #dlBox hidden for 90 s
//     while the page polled /tasks/i1 every 2.5 s)
//   - everything else goes to handler(route, { pathname, method, body }), which owns /tasks and /tasks/<id> and
//     fulfills the route itself.
//
// A download-card guard that installs its own route instead of this one is outside this family, and it will break the
// same way the next time the card grows a probe.
const DL_HOST = 'onrender';

function install(page, handler) {
  return page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.host.indexOf(DL_HOST) < 0) return route.continue();
    if (url.pathname === '/health') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    }
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) { body = ''; }
    return handler(route, { pathname: url.pathname, method: route.request().method(), body: body });
  });
}

module.exports = { install: install, DL_HOST: DL_HOST };
