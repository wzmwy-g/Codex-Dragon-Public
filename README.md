# Codex 小龙娘

<img src="assets/dragon-codex.png" align="right" width="145" alt="紫白色的 Codex 小龙娘">

Windows 桌面用量挂件，默认跟随 Codex 启动。这个 Fork 基于 [Yang-huai406 的 Codex Whale](https://github.com/Yang-huai406/Codex-Whale-Public)，新增了紫白色小龙娘和跨设备用量统计。

## 小龙娘样式

默认使用 **Codex** 样式。点击右下角的小龙娘，气泡会显示周额度、今日 Token 用量（亿）和本机占比。今日用量从北京时间零点起算，本机占比按本次周额度重置以来各设备的估算积分计算。

喜欢原来的小鲸鱼，可以在 **设置 → 资源 → 资源管理 → 管理** 中切换到 **DSH**。角色和配色会一起切换。

<br clear="right">

## 启动与显示

Windows 首次启动小龙娘后，设置里的两个开关默认都开启，可以分别调整。

- **开机自启动** 控制登录 Windows 时是否自动运行。关闭后需手动启动小龙娘。
- **跟随 Codex** 开启时仅在 Codex 窗口中显示，关闭后独立显示在桌面。

只开启自启动时，登录后直接显示桌面挂件。只开启跟随时，手动启动一次即可在本次登录期间跟随 Codex。卸载前请关闭开机自启动。移动 ZIP 解压目录后请从新位置启动一次以更新路径。

## 多设备同步

默认只统计本机。开启同步后，各台电脑通过你自己的 GitHub 私有仓库交换加密的用量数据。电脑可以分处不同网络，也不用同时在线。

1. **首次配置**　按[配对指南](FLEET.md)初始化独立的私有数据仓库，在第一台电脑打开 **设置 → 多设备同步**，配置仓库。两端都留空即可自动配对，密钥存放在同一私有仓库。有独立加密需求时，两端填写相同的配对密码（至少 8 位）。
2. **添加设备**　在另一台电脑填写相同的仓库名，沿用第一台的配对方式，取一个不同的设备名。每台电脑可使用独立的 GitHub 细粒度令牌，仅授予数据仓库 Contents 读写权限。
3. **比较用量**　打开 **用量 → 设备用量**，按日、周、月或官方额度重置周期查看各台电脑的用量和占比。重置时间根据本地日志推算，本机占比按已同步设备的估算积分计算。

运行期间每 5 分钟同步一次，离线时显示上次同步的结果。配好 GitHub Actions 后，每周自动压缩数据分支的提交历史，保留所有月份的用量数据。

## 通过 Codex 插件市场安装（Windows）

先安装 Git 和 [Node.js 24（含 npm）](https://nodejs.org/)。在 Codex 的插件市场添加 `https://github.com/wzmwy-g/Codex-Dragon-Public.git`，选择 **Codex 小龙娘** 安装。也可以在 PowerShell 中运行：

```powershell
codex plugin marketplace add https://github.com/wzmwy-g/Codex-Dragon-Public.git
codex plugin add api-balance-whale@codex-dragon
```

在 Codex 桌面端新开本地对话，选择插件并发送「显示 Codex 小龙娘」。首次打开会自动安装 Electron，已有挂件会复用。安装本身不会启动挂件或开启多设备同步。插件沿用上游内部标识 `api-balance-whale`，请避免同时启用两个版本。

## Windows ZIP 启动

安装 [Node.js 24 和 npm](https://nodejs.org/)，[下载本仓库 ZIP](https://github.com/wzmwy-g/Codex-Dragon-Public/archive/refs/heads/main.zip) 并完整解压到固定目录。打开 Codex，双击 `启动小龙娘.cmd`。首次运行会下载 Electron。

## 来源与许可

本项目 Fork 自 [Yang-huai406/Codex-Whale-Public](https://github.com/Yang-huai406/Codex-Whale-Public)。原作为 [MeteorNOX 的 DeepSeek Balance Whale Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)，macOS 实现由 [1llysviel 贡献](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget/pull/128)。

代码和文档沿用 [MIT 许可](LICENSE)。图片、动图和音效的使用范围见[素材分发说明](docs/MATERIALS-PERMISSION.md)、[来源记录](PROVENANCE.md)和[第三方声明](THIRD_PARTY_NOTICES.md)。
