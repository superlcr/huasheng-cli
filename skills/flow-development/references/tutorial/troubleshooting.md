# 按失败阶段排障

[教程目录](../tutorial.md)

先保留 `hs version`、系统与芯片、完整命令、错误码、当前 dev 的 Logs 路径。根据出错阶段定位；不要先删除整个 `~/.hs`，里面可能有尚未备份的项目。每个错误码的说明见 `hs help errors` 和 `hs help flow`。

| 现象 | 先检查 | 下一步 |
| --- | --- | --- |
| 安装后找不到 `hs` | 安装页的路径说明 | macOS 先运行 `~/.hs/bin/hs version`（从 0.6.x 用 `hs upgrade` 升上来的在 `~/.local/bin/hs`，`which hs` 显示实际路径）；Windows 重开终端确认用户 PATH |
| `flow ls` 报网络错误 | 网络能否打开花生网站，错误码和请求地址 | 稍后重试；不要关闭 TLS 校验或安装证书 |
| 登录失效 | `hs auth status` | `hs auth login`，由本人完成浏览器授权 |
| init 报 `FLOW_ENGINE_UNSUPPORTED` | 系统和芯片 | 本机开发需要 macOS 13 及以上或 Windows x64；其他系统只能使用已发布的 Flow |
| init 下载慢或中断（`FLOW_ENGINE_DOWNLOAD`） | 终端显示的阶段、磁盘空间 | 重跑同一条命令，已下载的部分会保留 |
| Windows 报 `FLOW_ENGINE_SETUP_REQUIRED` | 是否在交互式终端运行 | 在 PowerShell 里重跑 `hs flow init`，同意管理员提示以启用 WSL 2，按提示重启 |
| 本机编辑器 import 标红 | init 是否完整成功，`node_modules` 是否存在 | 启动一次 `hs flow dev`，hs 会按锁文件补装依赖；再重启编辑器的 TS 服务。不要在本机运行 `npm install` |
| dev 报 `FLOW_LOCK_OUTDATED` | 是否只改了 `package.json` | 同时更新 `bun.lock`（如 `bun add --lockfile-only <包名>`），再启动 dev |
| dev 报 `FLOW_BUILD_FAILED` | 日志里 build 的输出 | 修好源码，再启动 dev |
| dev 报 `FLOW_RUNTIME_UPGRADE_REQUIRED` | 工程锁定的 Runtime 是否太旧 | 停掉这个 Flow 的 dev，运行 `hs flow upgrade --check`，再 `hs flow upgrade` |
| dev 报 `FLOW_HS_UPGRADE_REQUIRED` | 工程是否由更新的 hs 升级过 | 运行 `hs upgrade` 后重试 |
| dev 报 `FLOW_BUSY` | 这个项目目录或源码是否已在别的 dev 中打开 | 用对应会话，或先停掉它；新项目省略 `--project-data` |
| dev 页面无法连本地 | 当前 dev 是否还运行，链接是否来自这次输出 | 在同一台电脑的桌面版 Chrome 打开，允许本地网络访问；不要用手机、旧标签或另一台机器 |
| 网页直接进入一个空项目 | 传入的 Project 路径是否预先存在 | 已存在的目录按打开处理；新项目省略路径或使用不存在的路径，不要先 mkdir |
| 修改源码没有效果 | 是否重启了 dev | dev 只在启动时构建和冻结插件。停掉 dev 再启动；在 shell 里改的文件不会保留 |
| `flow shell` 报 `FLOW_SESSION_ENDED` | 对应的 dev 是否还在运行 | 用正在运行的 dev 打印的 Shell 命令；shell 不会自动选择或启动会话 |
| 工具可调用但播放器没有更新 | provider 是否启动，snapshot 是否有效 | 查看日志、项目文件与 revision；检查保存后的通知；不要在 getter 里生成新媒体 |
| 缩略图可见，播放一直加载 | 媒体 URL 可读性、时长和轨道参数 | 查播放器网络错误，核对视频编码与源裁切；真实播放和导出分别验证 |
| 卡片保存后刷新丢失 | 是否只改了 iframe 变量 | 改成服务端工具写 Project；历史卡片显式读取最新数据 |
| 卡片提示项目已更新 | 当前版本是否与卡片读取版本不同 | 读取当前状态，保留用户新输入再提交；不要跳过服务器冲突校验 |
| pack 报缺文件，或云端启动报文件不存在 | `.mcp.json`、`dist`、`flow.pack.json` 的 `files` | 看归档实际内容，确认动态读取的模板和字体也在 `files` 里 |
| publish / edit 报 `FLOW_PERMISSION_REQUIRED` 或 `FORBIDDEN` | 是否本人登录、是否开通 Flow Studio、是否本人的 Flow | 申请相应权限；公共浏览不要求这些权限 |
| 发布返回 `reviewing` 或 `FLOW_PUBLISH_UNCERTAIN` | 回执是否保留在原工程 | 在原目录执行 `hs flow publish --resume` |
| 审核驳回或下架 | 错误码与 `review_reason` | 按[发布章](test-publish.md)的错误码表处理 |
| 发版后行为没变 | 是否用旧云端项目测试，状态是否已是 Live | 用发布后的 Flow 新建项目，核对版本号 |

## 获取足够的日志

默认 dev 只输出关键业务状态，完整日志总是保存到打印的 Logs 路径（`~/.hs/flow/logs/` 下）。要在终端看详细诊断，停止自己的会话后用 `hs flow dev --verbose` 重现；恢复同一作品时同时传原来的 `--project-data`。不要停掉别人的任务。

给维护者的最小复现包括源码提交、SDK / Runtime 版本、创建输入、准确失败步骤、错误附近日志和项目 URL。分享前去掉登录凭据、网关密钥与用户私人内容。

## 数据去哪了

工程源码在你指定的 init 目录。默认项目在 `~/.hs/projects/<uuid>`，用户数据在 `~/.hs/users/<uid>`，以 dev 打印的路径为准。hs 会自动清理默认位置里没用过的项目，只保留最近 20 个用过的；用 `--project-data` 指定的目录 hs 从不清理。引擎、镜像、依赖缓存和日志在 `~/.hs/flow`，hs 会在空闲时回收不再使用的部分。

`~/.hs` 的空间主要在这几处：

| 位置 | 内容 | 怎么释放 |
| --- | --- | --- |
| `~/.hs/flow/engine/vm` | 私有引擎的虚拟机磁盘（含已导入的 Runtime 镜像），通常最大 | 在旧 Flow 里运行 `hs flow upgrade`，让它们共用当前 Runtime；空闲时 hs 删掉没有 Flow 使用的镜像 |
| `~/.hs/flow/images` | Runtime 下载缓存 | 空闲时自动回收不再使用的版本 |
| `~/.hs/flow/projects/dev-data/<id>` | 每个 dev 项目（默认位置和 `--project-data` 的都在这里）的会话记录，以及 Runtime 每次启动时复制的插件副本（含 node_modules） | 插件副本在没有 dev 打开该项目时由 hs 空闲回收，下次 dev 会重新生成；会话记录在项目目录删除后随之回收 |
| `~/.hs/projects/<uuid>` | 默认位置的项目 | 自动保留最近 20 个；更早的可以手动删除 |

hs 从不删除你用 `--project-data` 指定的目录本身。要彻底释放一个不再需要的 `--project-data` 项目，先停止它的 dev，再删除该目录；下一次 Flow 命令结束时，hs 会回收它在 `dev-data` 里的会话记录。不要在 dev 运行时手动删除 `dev-data`。

Ctrl-C 停止当前开发 Runtime，不删除项目。被强行关掉的终端留下的容器，会在下一次 Flow 命令时自动回收。

不确定文件用途时，先备份具体目录再排查。`hs flow rm <flow-id>` 永久删除的是平台上的 Flow，不能用来清理本机缓存。
