import * as fs from 'node:fs';
import path from 'node:path';
import { digest, relative, separate, verifyRelease, syncDirectories } from './files.mjs';

// Every source component is opened beneath an already-held directory descriptor.
// Renaming a user-owned parent or replacing it with a symlink cannot redirect reads.
function directory(file) {
  if (!path.isAbsolute(file) || path.resolve(file) !== file) throw Error('canonical import path required');
  let fd = fs.openSync('/', fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    for (const part of file.split('/').filter(Boolean)) {
      const next = fs.openSync('/proc/self/fd/' + fd + '/' + part, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
      fs.closeSync(fd); fd = next;
    }
    return fd;
  } catch (error) { fs.closeSync(fd); throw error; }
}
function readRegular(rootFd, name) {
  relative(name); const parts = name.split('/'); let parent = fs.openSync('/proc/self/fd/' + rootFd, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    for (const part of parts.slice(0, -1)) {
      const next = fs.openSync('/proc/self/fd/' + parent + '/' + part, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW); fs.closeSync(parent); parent = next;
    }
    const fd = fs.openSync('/proc/self/fd/' + parent + '/' + parts.at(-1), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    try {
      const before = fs.fstatSync(fd);
      if (!before.isFile() || before.nlink !== 1 || before.size > 256 * 1024 ** 2) throw Error('regular bounded independent input required');
      const bytes = fs.readFileSync(fd), after = fs.fstatSync(fd);
      if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.mtimeMs !== after.mtimeMs || after.nlink !== 1) throw Error('import input changed'); return bytes;
    } finally { fs.closeSync(fd); }
  } finally { fs.closeSync(parent); }
}
export function importSealed(source, dest, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected)) throw Error('approved manifest digest required');
  separate(source, dest);
  const rootFd = directory(source); let created = false;
  try {
    const bytes = readRegular(rootFd, 'manifest.json');
    if (bytes.length > 4 * 1024 ** 2 || digest(bytes) !== expected) throw Error('manifest digest mismatch');
    const manifest = JSON.parse(bytes);
    if (manifest.format !== 1 || !Array.isArray(manifest.files)) throw Error('invalid import manifest');
    fs.mkdirSync(dest, { mode: 0o700 }); created = true;
    const names = new Set();
    for (const row of manifest.files) {
      relative(row.path); if (names.has(row.path)) throw Error('duplicate manifest path'); names.add(row.path);
      const file = path.join(dest, row.path); fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o755 });
      if (row.link !== undefined) {
        if (typeof row.link !== 'string' || path.isAbsolute(row.link) || !path.resolve(path.dirname(file), row.link).startsWith(dest + '/')) throw Error('relative internal link required');
        fs.symlinkSync(row.link, file);
      } else {
        const content = readRegular(rootFd, row.path); if (digest(content) !== row.sha256) throw Error('import payload changed');
        const fd = fs.openSync(file, 'wx', row.executable ? 0o755 : 0o644);
        try { fs.writeFileSync(fd, content); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      }
    }
    const fd = fs.openSync(dest + '/manifest.json', 'wx', 0o644);
    try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    verifyRelease(dest, expected);
    syncDirectories(dest);
    const parentFd = fs.openSync(path.dirname(dest), 'r'); try { fs.fsyncSync(parentFd); } finally { fs.closeSync(parentFd); }
    return dest;
  } catch (error) { if (created) fs.rmSync(dest, { recursive: true, force: true }); throw error; }
  finally { fs.closeSync(rootFd); }
}
