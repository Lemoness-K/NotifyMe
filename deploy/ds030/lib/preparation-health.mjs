import http from 'node:http';

// Preparation can block on long file copies. Never retain a pooled idle socket.
export function probeHttpStatus(url, expected, { timeoutMs = 5000 } = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 5000) throw Error('invalid preparation probe timeout');
  return new Promise((resolve, reject) => {
    let settled = false, timer, request;
    const finish = error => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      if (error) { request?.destroy(); reject(error); } else resolve();
    };
    request = http.get(url, { agent: false, headers: { Connection: 'close' } }, response => {
      response.once('error', () => finish(Error('preparation health response failed')));
      response.once('aborted', () => finish(Error('preparation health response aborted')));
      if (response.statusCode !== expected) { response.resume(); finish(Error('preparation health status mismatch')); return; }
      let bytes = 0;
      response.on('data', chunk => { bytes += chunk.length; if (bytes > 65536) finish(Error('preparation health response too large')); });
      response.once('end', () => finish());
    });
    request.once('error', () => finish(Error('preparation health connection failed')));
    timer = setTimeout(() => finish(Error('preparation health deadline')), timeoutMs);
  });
}
