import * as fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const digest = data => createHash('sha256').update(data).digest('hex');
export function id(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(value)) throw Error('invalid id');
  return value;
}
export function relative(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || /[\x00-\x1f\x7f]/.test(value) || path.isAbsolute(value) || value.split('/').some(x => !x || x === '.' || x === '..')) throw Error('invalid path');
  return value;
}
export function inside(root, file) {
  const r = fs.realpathSync(root), f = fs.realpathSync(file);
  if (f !== r && !f.startsWith(r + path.sep)) throw Error('path escape');
  return f;
}
function canonicalFuture(p) {
  p = path.resolve(p); if (fs.existsSync(p)) return fs.realpathSync(p);
  return path.join(canonicalFuture(path.dirname(p)), path.basename(p));
}
export function separate(a, b) {
  a = canonicalFuture(a); b = canonicalFuture(b);
  if (a === b || a.startsWith(b + path.sep) || b.startsWith(a + path.sep)) throw Error('path overlap');
}
export function atomicJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.tmp-' + randomUUID(); let fd;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600); fs.writeFileSync(fd, JSON.stringify(data, null, 2) + '\n'); fs.fsyncSync(fd); fs.closeSync(fd); fd = undefined;
    fs.renameSync(tmp, file); const parent = fs.openSync(path.dirname(file), 'r'); try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }
  } finally { if (fd !== undefined) fs.closeSync(fd); if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}
export function json(file) {
  const st = fs.lstatSync(file);
  if (!st.isFile() || st.size > 4 * 1024 * 1024) throw Error('invalid JSON file');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function allowed(name) {
  if (!/^(dist\/|node_modules\/|runtime\/|ops\/|package(?:-lock)?\.json$)/.test(name)) throw Error('forbidden bundle path');
  if (/(^|\/)(\.env[^/]*|runtime\.env|operations\.env|state|backups|archives|\.git)(\/|$)|\.(sqlite(?:-wal|-shm)?|db|pem|key)$/i.test(name)) throw Error('forbidden sensitive file');
}
function inventory(root, checkAllowed = true) {
  const list = [];
  function walk(dir, prefix = '') {
    for (const name of fs.readdirSync(dir).sort()) {
      const rel = prefix + name; if (rel === 'manifest.json') continue;
      relative(rel); if (checkAllowed) allowed(rel + (fs.lstatSync(path.join(dir, name)).isDirectory() ? '/' : ''));
      const file = path.join(root, rel), st = fs.lstatSync(file);
      if (st.isSymbolicLink()) { inside(root, file); list.push({ path: rel, link: fs.readlinkSync(file) }); }
      else if (st.isDirectory()) walk(file, rel + '/');
      else if (st.isFile()) {
        if (st.nlink !== 1) throw Error('hardlink forbidden');
        const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
        try { const before = fs.fstatSync(fd); const data = fs.readFileSync(fd); const after = fs.fstatSync(fd); if (before.ino !== st.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw Error('unstable input'); list.push({ path: rel, sha256: digest(data), executable: Boolean(st.mode & 0o111) }); }
        finally { fs.closeSync(fd); }
      } else throw Error('special file forbidden');
    }
  }
  walk(root); return list.sort((a, b) => a.path.localeCompare(b.path));
}
const required = ['dist/server/main.js', 'dist/web/index.html', 'runtime/bin/node', 'package.json', 'ops/Caddyfile', 'ops/maintenance.Caddyfile'];
function requireFiles(files) { for (const p of required) if (!files.some(x => x.path === p && x.sha256)) throw Error('required release file missing'); if (!files.some(x => x.path.startsWith('node_modules/') && x.sha256)) throw Error('required dependencies missing'); }
export function makeManifest(root, metadata) {
  const files = inventory(root); requireFiles(files); id(metadata.id);
  if (typeof metadata.revision !== 'string' || !metadata.revision || !['arm64', 'x64'].includes(metadata.architecture) || !/^[a-f0-9]{64}$/.test(metadata.inputDigest ?? '')) throw Error('input provenance required');
  const html = fs.readFileSync(path.join(root, 'dist/web/index.html'), 'utf8');
  const assets = ['dist/web/index.html'];
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)) {
    const rel = 'dist/web/' + match[1].replace(/^\//, ''); relative(rel); if (!files.some(x => x.path === rel && x.sha256)) throw Error('asset missing'); assets.push(rel);
  }
  const manifest = { format: 1, id: metadata.id, revision: metadata.revision, architecture: metadata.architecture, files, assets: [...new Set(assets)], inputDigest: metadata.inputDigest };
  atomicJson(path.join(root, 'manifest.json'), manifest); return manifest;
}
export function verifyRelease(root, expectedDigest) {
  const file = path.join(root, 'manifest.json'), manifest = json(file), actualDigest = digest(fs.readFileSync(file));
  if (expectedDigest && actualDigest !== expectedDigest) throw Error('manifest digest mismatch');
  if (manifest.format !== 1 || !Array.isArray(manifest.files)) throw Error('incomplete manifest'); id(manifest.id);
  if (!manifest.revision || !['arm64', 'x64'].includes(manifest.architecture) || !/^[a-f0-9]{64}$/.test(manifest.inputDigest ?? '')) throw Error('input provenance required');
  const actual = inventory(root); requireFiles(actual);
  if (actual.length !== manifest.files.length || actual.some((x, i) => x.path !== manifest.files[i]?.path)) throw Error('inventory mismatch');
  if (JSON.stringify(actual) !== JSON.stringify(manifest.files)) throw Error('file hash or link mismatch');
  if (!Array.isArray(manifest.assets) || !manifest.assets.includes('dist/web/index.html') || manifest.assets.some(a => !actual.some(f => f.path === a && f.sha256))) throw Error('invalid assets');
  return { manifest, digest: actualDigest, root: fs.realpathSync(root) };
}
export function syncDirectories(root, sync = fs.fsyncSync) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) if (entry.isDirectory()) syncDirectories(path.join(root, entry.name), sync);
  const fd = fs.openSync(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
  try { sync(fd); } finally { fs.closeSync(fd); }
}
export function publishRelease(source, store, release, sync = fs.fsyncSync) {
  id(release); separate(source, store); const verified = verifyRelease(source);
  if (verified.manifest.id !== release) throw Error('release id mismatch'); fs.mkdirSync(store, { recursive: true, mode: 0o755 });
  const dest = path.join(store, release); if (fs.existsSync(dest)) throw Error('release exists');
  const tmp = path.join(store, '.stage-' + randomUUID()); fs.mkdirSync(tmp, { mode: 0o700 });
  try {
    for (const item of verified.manifest.files) {
      const file = path.join(tmp, item.path); fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o755 });
      if (item.link !== undefined) fs.symlinkSync(item.link, file);
      else { fs.copyFileSync(path.join(source, item.path), file, fs.constants.COPYFILE_EXCL); fs.chmodSync(file, item.executable ? 0o755 : 0o644); const fd = fs.openSync(file, 'r'); try { sync(fd); } finally { fs.closeSync(fd); } }
    }
    fs.copyFileSync(path.join(source, 'manifest.json'), path.join(tmp, 'manifest.json')); fs.chmodSync(path.join(tmp, 'manifest.json'), 0o644);
    const manifestFd = fs.openSync(path.join(tmp, 'manifest.json'), 'r'); try { sync(manifestFd); } finally { fs.closeSync(manifestFd); }
    verifyRelease(tmp, verified.digest); fs.chmodSync(tmp, 0o755);
    syncDirectories(tmp, sync);
    if (fs.existsSync(dest)) throw Error('release exists'); fs.renameSync(tmp, dest);
    const fd = fs.openSync(store, 'r'); try { sync(fd); } finally { fs.closeSync(fd); } return dest;
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true }); }
}
export function copyInput(source, output, input, protectedPaths) {
  const nested = path.relative(fs.realpathSync(source), canonicalFuture(output));
  if (!/^(?:\.local\/ds030|ds030-work)\/[A-Za-z0-9_-]+\/source$/.test(nested)) separate(source, output);
  for (const p of protectedPaths) { try { separate(output, p); } catch { throw Error('protected output'); } }
  if (fs.existsSync(output)) throw Error('output exists');
  if (!input.revision || !Array.isArray(input.files) || !input.files.length) throw Error('explicit input required');
  const checked = [], names = new Set();
  for (const row of input.files) {
    relative(row.path); if (names.has(row.path) || /(^|\/)(\.env[^/]*|node_modules|dist|\.git|\.local|ds030-work)(\/|$)|\.(sqlite|db|pem|key)$/.test(row.path)) throw Error('forbidden input path'); names.add(row.path);
    const file = path.join(source, row.path); inside(source, file); const st = fs.lstatSync(file);
    if (!st.isFile() || st.nlink !== 1) throw Error('input must be independent regular file');
    const bytes = fs.readFileSync(file); if (digest(bytes) !== row.sha256) throw Error('input hash mismatch'); checked.push([row.path, bytes]);
  }
  fs.mkdirSync(output, { recursive: false, mode: 0o700 });
  for (const [rel, bytes] of checked) { const dest = path.join(output, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, bytes, { flag: 'wx' }); }
}
