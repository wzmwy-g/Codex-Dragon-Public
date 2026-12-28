---
name: api-balance-whale
description: 显示或检查 Codex 小龙娘（小鲸鱼）桌面挂件，查看 API 余额与用量，指导配置多设备同步。仅在用户请求这些功能时使用。
---

# Codex 小龙娘

- 用户要求显示或启动挂件时调用 whale_open。Windows 需要 Codex 桌面端、Node.js 24 和 npm，第一次启动会下载 Electron。启动前说明首次下载，已有实例会复用。若首次下载超时，先用 whale_status 确认状态。
- 检查运行状态用 whale_status，查询 API 余额用 whale_balance，API 账户用量用 whale_usage。订阅用量和多设备占比请在挂件的「Codex 订阅 → 用量」中查看，不要把 API 账本当成订阅额度。
- 多设备同步默认关闭。按 [配对指南](../../FLEET.md) 指导用户在设置中填写自己的私有仓库。不要收集或输出令牌、配对密码、原始聊天或日志。
- 如果工具未加载，请先检查插件是否启用，重新打开本地会话。不要修改用户的模型配置或创建计划任务。
