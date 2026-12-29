import fs from 'node:fs';
import path from 'node:path';

// Resolve only the displayed thread, never append titles to the usage ledger.
export function titleReader(home) {
  let cached;
  return id => {
    if (!id || !home) return '';
    const file = path.join(home, 'session_index.jsonl');
    try {
      const { size, mtimeMs } = fs.statSync(file);
      if (cached?.id === id && cached.size === size && cached.mtimeMs === mtimeMs) return cached.title;
      const bytes = Buffer.alloc(Math.min(size, 4 * 1024 * 1024));
      const fd = fs.openSync(file, 'r');
      try { fs.readSync(fd, bytes, 0, bytes.length, size - bytes.length); }
      finally { fs.closeSync(fd); }
      let title = '';
      for (const line of bytes.toString('utf8').split('\n').reverse()) {
        if (!line.includes(id)) continue;
        let row;
        try { row = JSON.parse(line); } catch { continue; }
        if (row.id !== id) continue;
        if (typeof row.thread_name === 'string') {
          const chars = Array.from(row.thread_name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/g,' ').trim());
          title = chars.length > 18 ? chars.slice(0,17).join('')+'…' : chars.join('');
        }
        break;
      }
      cached = { id, size, mtimeMs, title };
      return title;
    } catch { return ''; }
  };
}
