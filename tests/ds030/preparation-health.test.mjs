import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { probeHttpStatus } from '../../deploy/ds030/lib/preparation-health.mjs';

async function fixture(t, handler) {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}

test('each preparation probe opens a fresh connection even after the server closes idle sockets', async t => {
  const sockets = new Set();
  const { server, url } = await fixture(t, (req, res) => {
    assert.equal(req.headers.connection, 'close'); sockets.add(req.socket);
    res.writeHead(204); res.end();
  });
  await probeHttpStatus(url, 204); server.closeIdleConnections();
  await probeHttpStatus(url, 204);
  assert.equal(sockets.size, 2);
});
test('404 is accepted only when it is the explicit expected proxy status', async t => {
  const { url } = await fixture(t, (_req, res) => { res.writeHead(404); res.end('Not Found'); });
  await probeHttpStatus(url, 404);
  await assert.rejects(probeHttpStatus(url, 204), /status mismatch/);
});
test('redirects and unhealthy responses fail without following or retrying', async t => {
  let hits = 0;
  const { url } = await fixture(t, (req, res) => {
    hits++; res.writeHead(req.url === '/bad' ? 500 : 302, { Location: '/target' }); res.end();
  });
  await assert.rejects(probeHttpStatus(url, 204), /status mismatch/);
  await assert.rejects(probeHttpStatus(url + '/bad', 204), /status mismatch/);
  assert.equal(hits, 2);
});
test('connection resets fail closed without replaying the request', async t => {
  let hits = 0;
  const { url } = await fixture(t, (req) => { hits++; req.socket.destroy(); });
  await assert.rejects(probeHttpStatus(url, 204), /connection failed/);
  assert.equal(hits, 1);
});
test('a nonresponding endpoint is bounded by the probe deadline', async t => {
  const { url } = await fixture(t, () => {});
  await assert.rejects(probeHttpStatus(url, 204, { timeoutMs: 30 }), /deadline/);
});
