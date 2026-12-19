// Only /restpilot and its children belong to this app. Other site paths pass through.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/restpilot') {
      url.pathname = '/restpilot/';
      return Response.redirect(url.toString(), 308);
    }
    if (!url.pathname.startsWith('/restpilot/')) return fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    url.pathname = url.pathname.slice('/restpilot'.length);
    if (['/', '/driver', '/fleet', '/simulation', '/sensors'].includes(url.pathname.replace(/\/$/, '') || '/')) {
      url.pathname = '/index.html';
    }
    return env.ASSETS.fetch(new Request(url, request));
  },
};
