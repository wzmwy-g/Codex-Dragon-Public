# Codex 小龙娘多设备同步（Windows）

解压整个仓库到固定位置。在 Windows 上安装 Node.js 24 与 npm，打开 Codex 后双击「启动小龙娘.cmd」。首次运行下载 Electron，之后由本机监视程序跟随 Codex。此入口不注册开机启动。请勿同时运行原版和本版。不要用上游安装包覆盖本目录。

- 右下角小龙娘菜单 → 用量 → 设备用量。点日、周、月、重置周期，左右箭头翻阅历史。自然日按北京时间 00:00，周一为一周开始。周额度窗口从官方日志快照推断，若提前重置则按首次观察的时间分段，缺失、过期、延迟快照可能影响精度。
- 设备占比按已同步的 GPT-6.3 Astra 标准等价积分计算，每百万未缓存输入、缓存输入、输出分别按 200、10、1000。其他模型计入 Token 总量，不计积分。占比不是官方分账。日志来源为本机 CODEX_HOME，请勿将多台设备的原始日志混在一起。
- 设置 → 多设备同步。新仓库可让所有设备都留空，自动生成的密钥与数据同仓存储，仓库读者可解密。也可在各端填写相同的密码（至少 8 位）。已有加密数据须沿用原密码，不能直接切换模式。已设置时显示掩码，可复制原密码，留空保存沿用。第二台填不同设备名、相同 owner/codex-usage-sync 和密码。可使用每台独立的 GitHub 细粒度令牌，仅授予专用私有仓库 Contents 读写权限。留空时使用 Git 凭据管理器中的仓库所有者登录。不要把密码放入 GitHub 或聊天。请安全备份密码，剪贴板历史可能保留副本。
- 新设备的仓库栏默认留空。保存并开启同步后，可点「手动更新」立即按已保存配置同步。每 5 分钟读取并合并加密月文件，仅更新变化的内容。关闭期间下次启动补扫。离线显示上次数据，冲突下次重试。不同设备可以异步运行。单机缓存位于 %APPDATA%\WhaleUsageV1，凭据由 Electron safeStorage 保护，保留 %LOCALAPPDATA%\WhaleUsageWidget\desktop-profile。用量缓存是本地明文。勿共用缓存目录。
- 新建仓库时使用独立私有 codex-usage-sync，main 放置 .github/workflows/compact.yml（取自 sync-template），另建 whale-data 分支并在根目录放 .whale-store，内容为 whale-usage-v1。已有配置无需再建。允许 Actions 对数据分支强推。每周日北京时间 04:00 尝试将整个当前数据树写为新根提交，强推前检查原提交，保留所有月份。GitHub 的实际回收时间不保证。不要在该分支保存其他文件。
- 暂停上传请点设置里的暂停。停止当前监视进程可在项目根目录从 PowerShell 执行 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File desktop/supervisor.ps1 -DataDir "$env:LOCALAPPDATA\WhaleUsageWidget" -Stop`。
