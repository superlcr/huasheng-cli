# 从零开发一个花生 Flow

你将做出一个可反复使用的「一分钟科普视频」工作流：使用者输入文案，在花生网页确认分镜，得到有配音、有画面的作品，还能继续修改和导出。你可以自己编辑 TypeScript，也可以让 Codex、Claude Code 等编程助手按本教程完成。

本教程随 hs 一起发布，`hs version` 显示你用的版本。用这个 hs 新建的工程固定使用 SDK 0.6.12 与 Runtime 0.2.0-preview.25，配套版本记录在[版本清单](sdk/source.json)。安装方式与支持的系统见[安装页](https://github.com/superlcr/huasheng-cli/blob/main/README.zh.md)。开发、发布和使用都连接花生网站。

已有工程不会随 hs 升级而改变。继续开发旧工程前，先在工程目录运行 `hs flow upgrade --check`，再按[升级 hs 与 Flow 工程](https://github.com/superlcr/huasheng-cli/blob/main/docs/upgrading.zh.md)决定是否升级。SDK 每个版本的接口变化见 [SDK 迁移说明](sdk/MIGRATION-0.6.md)。

## 学习路线

| 你现在要做什么 | 阅读位置 | 完成时应看到什么 |
| --- | --- | --- |
| 理解 Flow、平台和 SDK 各负责什么 | [产品与运行模型](tutorial/concepts.md) | 能描述自己的输入、制作步骤和交付结果 |
| 安装工具，做出第一个本地视频 | [第一个 Flow](tutorial/first-flow.md) | 网页能播放；改代码、重启 dev 后看到新行为 |
| 看懂工程，写工具、项目数据与 GUI 接口 | [Flow 规范与 SDK](tutorial/spec-and-sdk.md) | 同一份项目数据驱动预览、编辑和导出 |
| 在网页展示制作进度、字幕、章节与作品 | [GUI 交付指南](tutorial/gui-integration.md) | 分镜逐步出现，预览、定位与导出一致 |
| 给用户做自己的交互界面 | [MCP Apps 实战](tutorial/mcp-apps.md) | 对话中有可操作、能保存状态的卡片 |
| 接入编程 AI | [安装 Agent 插件或 MCP](agents.md) | AI 能真实列出并调用 hs 工具 |
| 让 AI 独立推进开发 | [AI 开发操作手册](tutorial/ai-development.md) | AI 会查规范、编辑、调试、验证并报告结果 |
| 打包、发布，让别人使用 | [验收与发布](tutorial/test-publish.md) | 从已发布 Flow 新建云端作品并导出 |
| 遇到报错 | [排障](tutorial/troubleshooting.md) | 按具体失败阶段恢复 |

## 开发准则

推荐 TypeScript + Bun，直接使用花生 TS SDK；平台已有的制作能力优先调用官方工具或 SDK 函数，未覆盖的能力由 Flow 自己实现。制作过程中持续保存并通知 GUI，交付 Mighty 时间轴、字幕与章节信息，而不只是最后返回一个视频链接。[准则与职责](tutorial/concepts.md) · [GUI 对接步骤](tutorial/gui-integration.md)

## 先跑起来

本机开发（`init`、`dev`、`pack`、`publish`）需要 macOS 13 及以上，或启用 WSL 2 的 Windows x64，以及桌面版 Google Chrome。Intel Mac 受支持，但完整的本地 Flow 开发链路尚未在 Intel 真机上验证。Linux 和 Windows ARM64 上的 hs 默认只能浏览和使用已发布的 Flow。

在你想放源码的父目录运行下面的命令。它们在 macOS 终端和 Windows PowerShell 中写法相同。

```sh
hs version
hs auth login
hs flow init science-video
cd science-video
hs flow dev
```

- `hs auth login` 打开浏览器，由你本人完成登录。
- `hs flow init` 第一次运行时下载 hs 私有的 Linux 引擎和 Runtime 镜像，可能要几分钟，之后复用。完成时终端显示 `Flow created`、Runtime 与 SDK 版本；目录里是带口播的视频示例，依赖已经装好。
- `hs flow dev` 留在前台运行。就绪时终端显示 `Flow dev ready` 和本次会话 ID，下面列出 `Plugin`、`Project`、`User` 三个目录，`Web` 网页链接，`Shell` 命令和 `Logs` 日志路径，同时用 Chrome 打开 Web 链接。Chrome 询问本地网络权限时选择允许。

在打开的页面输入下面这段需求，做第一次测试。

> 请原样使用这段文案做一个横屏科普短片。用素材画面配音，先让我确认分镜。文案是「雷电发生时，光和声音一起出发。光传播得更快，所以我们先看到闪电，随后才听见雷声。」

在分镜卡片中确认，等配音和画面完成后点击播放器检查。默认模板没有在对话里改标题的工具，[SDK 一章](tutorial/spec-and-sdk.md)的第一个练习就是自己加一个。dev 里创建项目和对话会消耗账号积分。跑通之后，按[第一个 Flow](tutorial/first-flow.md)把示例改成你自己的工作流。

源码在你选的 `science-video` 目录。hs 产生的其他文件都在 `~/.hs`：引擎、镜像、缓存和日志在 `~/.hs/flow`，dev 默认的测试项目在 `~/.hs/projects`，测试用户数据在 `~/.hs/users`。hs 不安装全局软件，也不改你的 Docker 或 shell 配置。

同事只想使用你发布的 Flow 时不需要这些步骤：在花生网页选择它，或运行 `hs make --flow <flow-id> --script @brief.txt` 即可。

## dev 怎样运行你的代码

下面三条决定你怎样改代码、加依赖和做检查。

1. **dev 启动时冻结插件。** 启动时 hs 先执行一次 `flow.pack.json` 里的 `build`（默认模板是 `bun run build`，生成 `dist/`），再把插件复制成本次会话的快照并运行这份快照。dev 不监听文件，保存源码不会触发重建。改完代码，在 dev 终端按 Ctrl-C，再运行一次 `hs flow dev`。
2. **依赖在本机源码目录里改。** 在 `package.json` 增删依赖，同时更新 `bun.lock`，然后重启 dev；hs 在冻结快照之前按锁文件在 Linux 里安装。本机装有 Bun 时，在源码目录运行 `bun add --lockfile-only <包名>` 即可同时更新这两个文件，它不会在本机生成 `node_modules`。只改 `package.json` 而不更新 `bun.lock`，dev 会以 `FLOW_LOCK_OUTDATED` 停下。不要用本机的 `npm install`、`bun install` 或不带 `--lockfile-only` 的 `bun add` 覆盖工程里的 Linux 依赖。
3. **shell 只用来检查。** 另开一个终端，粘贴 dev 输出的 Shell 命令（形如 `hs flow shell a1b2c3d4`），进入本次会话的 Linux 环境。当前目录是 `/plugin`，可以运行 `bun run typecheck` 等检查。`/plugin` 是快照副本，其中的 `node_modules` 只读；在 shell 里改的文件不会写回源码，dev 结束时一并删除。

## 给 AI 的入口

在编程助手中安装 hs 插件，使用 `flow-development` skill。只接 MCP 的客户端调用 `hs_help`，传 `topic: "flow-dev"`（开发流程）和 `topic: "sdk"`（SDK 手册），得到同样的指引。接入方法见[安装 Agent 插件或 MCP](agents.md)，完整 Agent 指引见 [flow-guide.md](flow-guide.md)，逐步的 MCP 调用见 [AI 开发操作手册](tutorial/ai-development.md)。可以把下面这段需求直接交给 AI。

> 请按 hs 插件 flow-development skill 里的教程帮我开发「一分钟科普视频」Flow。先确认 hs 已安装、本人已登录、MCP 可调用。用默认模板在我选定的目录初始化，保留平台提供的配音、素材检索和项目快照能力，先跑通一个真实视频，再修改业务。每步用真实返回值继续，记录开发会话的 URL 和目录，完成类型检查、网页预览与打包。发布前按我的任务授权执行，说明哪些验证已经完成。

hs 的命令按风险经三个入口运行：`hs_read` 只读，`hs_write` 做可撤销的修改和本机开发（`flow init`、`flow dev`、`flow shell`、`flow pack`、`flow upgrade`），`hs_commit` 发布、删除或花积分（`flow publish`、`flow edit`、`flow rm`、`make`），须先征得你同意。耗时的调用返回 job，用 `hs_job` 跟进；dev 就绪后 job 仍是 `running`。AI 应记录 job ID、会话 ID、三个目录和网页 URL，用自己的文件工具编辑源码；hs MCP 没有通用的文件编辑工具。

## 字段和接口查哪里

[SDK 完整规范](sdk/PLUGIN-SPEC.md)描述插件格式、工具、项目 provider、hook、配置与 MCP Apps。[SDK 类型声明](sdk/index.d.ts)给出函数参数和返回值，[快照规范](sdk/PROJECT-SNAPSHOT.md)给出时间轴和编辑页字段。工程初始化后，改读本工程 `node_modules/huasheng-flow-sdk/docs/` 与 `dist/*.d.ts`：它们和工程锁定的 SDK 一致，所有示例都应通过工程里的类型检查。hs 自身的行为（dev、pack、publish）以 `hs help flow` 为准。

## 发布与更新

先停止这个 Flow 的所有 dev，再打包和发布。

```sh
hs flow pack
hs flow publish --name "一分钟科普" --summary "输入短文，确认分镜，制作配音科普视频" --cover ./cover.png --changelog "首个可用版本"
```

- `publish` 自己重新打包，不接受 pack 生成的 ZIP 作参数。
- 首次发布必须给封面。显示名 1–10 个字符；不给 `--name` 时用 `plugin.json` 的 `name`，像 `science-video` 这样超过 10 个字符的包名会被拒绝。
- 提交后进入机审，hs 最多等约 2 分钟。结果有三种：已上线；审核通过、等运营上架（`awaiting_listing`）；仍在审核（`reviewing`），稍后运行 `hs flow publish --resume` 跟进。
- 发布前写好根目录的 `DESCRIPTION.md`（`hs flow init` 已生成模板）：它就是技能详情页上的「技能描述」与「如何使用」，首次 publish 自动提交。没有它详情页是空的。
- 之后改了代码，在同一目录运行 `hs flow publish --changelog "说明变化"` 发新版本。改名称、简介、封面或展示字段用 `hs flow edit <flow-id> --summary <新简介>`（或 `--name`、`--cover`、`--field`）；更新详情页用 `hs flow edit <flow-id> --description DESCRIPTION.md`。
- `hs flow rm <flow-id>` 永久删除 Flow，不能恢复。

审核失败、回执恢复和展示字段的完整说明见[验收与发布](tutorial/test-publish.md)。

## 使用已发布 Flow 做视频

```sh
hs flow ls
hs flow ls --search "关键词"
hs flow show <flow-id>
hs make --flow <flow-id> --script @brief.txt --out ./video.mp4
```

换成列表中真实的 Flow ID。先看作者和说明，确认它能做你要的视频；空白模板只是骨架，不是视频流程。`make` 自动推进制作并可能消耗积分。中途停下时运行它输出的 `hs make --pid <pid>` 命令继续，不要重新运行创建命令。Flow 用自定义卡片等待输入时（例如默认模板的分镜卡片），`make` 不替你确认，以 `FLOW_INPUT_REQUIRED` 停下并引用 Flow 最后一段话：在项目网页处理，或运行输出的 `hs chat send --pid <pid> "<你的回复>"`，再运行输出的 `hs make --pid <pid>` 命令。

只创建云端项目时运行 `hs project create --flow <flow-id> --script @brief.txt`，再按返回结果和 `hs help` 继续。云端项目 ID、Flow ID、本地 dev 会话 ID 互不替代。

## 标准开发迭代

1. 定义输入、数据结构、模型步骤、交付的视频和需要的 GUI 操作。
2. `init` 后读工程实际安装的 SDK 规范、类型和模板，再改业务源码与 `agents/` 里的说明。
3. 运行 `dev`，在网页创建项目；测试对话、工具写入、模型直接改文件和预览更新（加了改名工具或网页提供改名入口时再测改名），对照真实项目文件核对结果。每次改代码后重启 dev。
4. 在会话 shell 中执行类型检查和业务测试；用原 Project 目录重开 dev，验证持久化。需要并发时，用两个项目验证隔离和共享的用户数据。
5. 停止这个 Flow 的所有 dev，`pack` 后检查报告与包内文件，确认不包含凭据、用户数据、项目数据和私有素材。
6. 发布新版本后核对作者与版本，再以使用者身份新建云端项目，完成作品并导出。只有完成这一步，才算验证了这个工作流。

**构建成功、类型检查成功、网页可用、云端可用是四种不同的证据。** 不要把其中一种写成「全链路通过」。

## 示例 Flow

`hs flow init` 生成的默认模板就是一份完整可参考的工程，包含分镜确认卡、配音、素材检索、项目快照，以及网页改名时调用的 `onProjectRename`；`hs flow init <目录> --template blank` 生成最小骨架。已发布的 Flow 用 `hs flow ls` 浏览，用 `hs flow show <flow-id>` 查看作者与说明。给使用者看的说明写在 `DESCRIPTION.md`（技能详情页），写清输入、制作步骤、交付结果、耗时与花费，方便使用者挑选；`README.md` 留给开发者。
