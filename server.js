const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const ngrok = require('ngrok');
const httpProxy = require('http-proxy');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

let ngrokUrl = '';
const proxy = httpProxy.createProxyServer({});
const PY_BASE_URL = process.env.PY_BASE_URL || 'http://127.0.0.1:8001';

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    const { pathname } = parsedUrl;

    // Handle ngrok URL endpoint
    if (pathname === '/api/ngrok-url') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.end(JSON.stringify({ url: ngrokUrl }));
      return;
    }

    // Proxy to Python server for any /pyapi/* path
    if (pathname.startsWith('/pyapi')) {
      // Rewrite path: /pyapi/... -> /...
      req.url = req.url.replace(/^\/pyapi/, '');
      proxy.web(req, res, { target: PY_BASE_URL, changeOrigin: true }, (err) => {
        console.error('> Proxy error:', err?.message);
        res.statusCode = 502;
        res.end('Bad Gateway');
      });
      return;
    }

    // Handle all other requests with Next.js (including all API routes)
    handle(req, res, parsedUrl);
  });

  const port = process.env.PORT || 3000;
  server.listen(port, async (err) => {
    if (err) throw err;
    console.log(`> Ready on http://localhost:${port}`);

    try {
      // Start ngrok when explicitly enabled (works in Docker and local)
      if (process.env.ENABLE_NGROK === 'true') {
        ngrokUrl = await ngrok.connect({
          proto: 'http',
          addr: port,
          authtoken: process.env.NGROK_AUTHTOKEN,
        });
        console.log(`> Ngrok tunnel established at: ${ngrokUrl}`);
        console.log(`> Mobile devices can connect at: ${ngrokUrl}/mobile`);
        console.log(`> Desktop can connect at: ${ngrokUrl}`);
      }
    } catch (error) {
      console.error('> Error establishing ngrok tunnel:', error);
      console.log('> Continuing without ngrok tunnel');
    }
  });
});