import { loadEnv } from 'vite';
import { handleMailTest } from './mailTest.js';
import { outlookPreviewBridge } from './outlookPreviewVite.js';

export const mailTestDevPlugin = () => ({
  name: 'newgears-local-mail-test',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/previa-2027/' || url.pathname === '/previa-2027') {
        req.url = '/test/fixtures/next-season.html' + url.search;
      }
      next();
    });
    server.middlewares.use('/api/team-management/mail-test', async (req, res) => {
      const host = req.headers.host || '';
      const loopback = ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
      if (!loopback || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) { res.writeHead(403).end(); return; }
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 1024) { res.writeHead(413).end(); return; }
          chunks.push(chunk);
        }
        const request = new Request('http://' + host + '/api/team-management/mail-test', {
          method: req.method, headers: req.headers,
          ...(req.method === 'POST' ? { body: Buffer.concat(chunks) } : {}),
        });
        const env = { ...loadEnv(server.config.mode, server.config.envDir, ''), ...process.env };
        const outlook = await outlookPreviewBridge({ root: env.OneDriveCommercial, recipient: env.OUTLOOK_PREVIEW_RECIPIENT,
          flowUrl: env.OUTLOOK_PREVIEW_FLOW_URL, directOnly: env.OUTLOOK_PREVIEW_MODE === 'direct' });
        const response = await handleMailTest(request, env, { local: true, outlook });
        res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
      } catch { res.writeHead(400).end(); }
    });
  },
});
