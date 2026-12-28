const fs = require('node:fs');
const path = require('node:path');

// Register the watcher only, never the Electron window or the installer.
module.exports = function loginStart(shell, startup, dataDir, enabled) {
  const link = path.join(startup, 'Codex Dragon.lnk');
  const target = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const script = path.join(__dirname, 'supervisor.ps1');
  const args = `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${script}" -DataDir "${dataDir}" -Login`;
  const description = 'Codex Dragon - follow Codex';
  const exists = fs.existsSync(link);
  if (exists) {
    const previous = shell.readShortcutLink(link);
    if (previous.description !== description) throw Error('启动项名称已被占用');
    if (!enabled) return fs.unlinkSync(link);
    if (previous.args === args && previous.target.toLowerCase() === target.toLowerCase()) return;
  }
  if (!enabled) return;
  if (!shell.writeShortcutLink(link, exists ? 'replace' : 'create', {
    target, args, description, cwd: path.dirname(script)
  })) throw Error('无法写入启动项');
};
