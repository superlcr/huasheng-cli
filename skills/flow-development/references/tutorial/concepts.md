# Flow 的产品与运行模型

[教程目录](../tutorial.md) · [下一步，创建第一个 Flow](first-flow.md)

## 你在交付什么

Flow 把一种视频创作方法做成可以反复使用的程序。比如知识科普、排行榜、口播精剪、音乐短片，它们各有自己的输入、创作规则、数据结构和操作界面。作者将这些规则写成 agent 提示词、skill 和 TypeScript 工具，用户在花生中提供输入并与它协作。

一个项目是一部正在制作的作品。一个 Flow 可以创建很多项目，每个项目保存自己的文稿、分镜、素材、修改记录。作者发布 Flow 版本之后，用户选择它创建项目。后续修改继续作用于那个项目。

花生负责登录、模型运行、官方制作工具、对话界面、播放器、时间轴和导出。Flow 作者负责自己的创作流程、业务算法、项目文件与交互。平台已有的配音、识别、素材检索、视频录制等能力优先通过 SDK / MCP 使用；平台能力之外的算法和工具可以由 Flow 自己实现。

## 作者开发准则

1. **推荐 TypeScript。** 花生提供 TS SDK 与类型定义，默认模板和 Runtime 使用 Bun，业务代码、平台工具调用和项目接口可以在同一套语言与运行环境中完成。用类型检查尽早发现字段和单位错误。
2. **优先使用花生 builtin MCP。** TTS、ASR、素材检索、图片生成、HTML 录制和时间轴导出等能力，agent 优先调官方 MCP，TS 代码使用对应 SDK 函数。平台已经覆盖的能力不重复实现私有接口客户端；平台未覆盖的业务算法、效果或交互，可以由 Flow 自己提供。
3. **作品持续接入 GUI。** 按制作阶段保存业务状态，通过 provider 提供 Mighty 时间轴；分镜一确定就交一版全是 pending 分镜的骨架，让页面进入编辑页，再逐镜换成真实画面；并提供左侧文稿与章节定位。成片字幕是可选的另一项：画面里没有字幕、又想让平台压字幕时才写时间轴字幕轨。每完成一部分就通知更新，预览与导出使用同一份作品数据。
4. **可修改、可恢复。** GUI 与 agent 修改同一份 Project 数据；失败保留已有结果，重开项目能继续制作，不为了修改一句文案重新生成全片。

网页字段与实现步骤见[制作进度、字幕、章节与 Mighty](gui-integration.md)。

## 用户在网页上看到什么

- **网页只看快照。** 项目页显示什么完全由 `getSnapshot` 返回的快照决定，聊天里说「做好了」或发一个链接都不会改变页面。平台在启动时、网页编辑成功后、收到 `notifyFlowProjectUpdated()` / `notify_flow_project_updated` 通知后、每轮对话结束时重读快照；项目文件改了却不通知，页面就停在旧版本，直到这一轮结束。
- **两种页面。** 快照为 `null`、`timelines` 为空、画面轨只有普通 `placeholder`、或只有音频时，是**全屏对话页**：只有聊天。画面轨上有带 `src` 的 video / image / prefab，或 `userData.pending: true`（或 `failed: true`）的占位时，是**编辑页**：预览、时间轴、左侧文稿和对话同屏。用户确认分镜后就应该在编辑页。
- **渐进出片。** 分镜一确定先交骨架（每镜一个 pending 占位），再逐镜换成真实画面，每次保存后通知；失败的分镜标 `failed`；没有 pending / failed 才算完成，pending 导出后是空白。不要攒到最后一次性交。
- **普通 `placeholder` 只是时间轴上的空白**，不表示「生成中」。
- **字幕两个字段。** `timeline.subtitles` 是成片字幕（预览和导出都有，是可选的平台压字幕能力，画面里已有字幕就不要写）；`presentation.scripts` 只给左侧文稿列表。
- **项目封面。** `presentation.cover` 带了就换成这张，不带保留上一张。
- **快照不合规。** 这一版不被采纳，页面停在上一版，原因交给 agent；SDK 的校验错误与提示写在 `hs flow dev` 的输出里（stderr、问题记录），开发时要看。
- **花生米会用完。** 花光时模型调用以 `RUN_INSUFFICIENT_POINTS`（-606）失败，付费工具返回余额不足。开工前和批量花钱前用 `get_point_balance` / `getPointBalance` 查 `total_remain`，不够先告诉用户并给出选项；中途不足就停下、保存已完成的部分、只提醒一次，用户充值后从断点继续。

细节见[完整快照规范](../sdk/PROJECT-SNAPSHOT.md)的「页面什么时候进入编辑页」「渐进出片：先交骨架，再逐镜替换」「字幕」「项目封面」。

## 五个名字先认清

| 名字 | 用来做什么 | 谁使用 |
| --- | --- | --- |
| hs CLI | 安装开发环境、管理项目和 Flow、调试、打包与发布 | 开发者或命令行用户 |
| hs MCP | 让编程 AI 调用 hs 的同一套能力 | Codex 等开发助手 |
| Flow SDK | TypeScript 调平台工具，声明项目数据与 GUI 接口 | Flow 源码 |
| Flow Runtime | 在 Linux 中加载插件、运行模型和工具、对接花生网页 | hs 本地运行和云端运行 |
| Flow 的 agent / skill / 自定义工具 | 定义如何为最终用户制作和修改作品 | 花生中的创作 agent |

开发助手写你的 Flow，Flow 自己的 agent 制作用户的视频。开发助手的 `flow-development` skill 和工程里的 `skills/` 服务于这两个不同阶段。

## 一次制作怎样发生

```mermaid
flowchart TD
    U[用户输入文案或素材] --> A[Flow 的 agent 按业务规则规划]
    A --> C[自定义工具与花生官方工具]
    C --> D[保存当前 Project 的业务文件]
    D --> N[通知平台数据已更新]
    N --> P[provider.getSnapshot 读取业务文件]
    P --> T[timeline 决定预览和导出]
    P --> V[presentation 提供章节与文稿展示]
    G[网页编辑操作] --> H[provider 对应 handler]
    H --> D
```

SDK 的两个主要方向都在这条链路里。

- Flow 调花生。TS 代码调用 `tts`、`asr`、`materialSearch` 等 SDK 函数，agent 直接调用 Runtime 注入的官方 MCP 工具；录制 HTML 动画用镜像自带的 `html-to-video` 命令。身份与调用上下文由平台提供。
- 花生调 Flow。作者实现 `FlowProjectProvider` 并交给 `serveFlowProject`，平台读取当前快照、调用已实现的 GUI handler。

业务文件是可恢复的制作状态。快照是从业务文件计算出的展示与交付结构。保存文件后通知平台重读快照，用户才会看到更新。把成片导出成 MP4 和把 Flow 发布给他人使用，是两项独立操作。

## 本机开发与云端使用

`hs flow dev` 为当前 Flow 启动一个项目的运行环境，并给出独立网页 URL、端口和 session ID。每开一次 dev 绑定一个项目，同一份源码可以同时开几个 dev 调试不同项目；同一个项目目录同一时间只能被一个 dev 打开。

dev 启动时先执行一次 `flow.pack.json` 的 `build`，再把插件复制成本次会话的快照，运行的是这份快照。它不监听源码，改完代码要停掉 dev 再启动。

本地和云端使用同一套插件入口与项目接口。项目目录、用户目录和插件目录由宿主提供，作者用环境变量找文件。将绝对路径写进业务代码，会让代码只能在一台电脑上运行。

| 内容 | 本机默认位置 | 容器内位置 | 应该保存什么 |
| --- | --- | --- | --- |
| Plugin | `init` 的目标目录 | `/plugin`（启动时的快照） | 源码、配置、固定资源、依赖、构建输出 |
| Project | `~/.hs/projects/<uuid>` | `/workspace/projects/2233` | 当前作品的数据与生成结果 |
| User | `~/.hs/users/<登录 uid>` | `/workspace/users/<uid>` | 该用户跨项目使用的记忆与数据 |

`--project-data` 和 `--user-data` 可以指定你自己的路径；三个目录不能互相嵌套。dev 输出的路径是本次运行的实际位置。代码读取 `CLAUDE_PROJECT_DIR`、`CLAUDE_PLUGIN_ROOT` 和 `FLOW_USER_DIR`；`FLOW_USER_DIR` 可能为空，使用前检查。在容器里，Project 目录挂在 `/workspace/projects/2233`，User 目录挂在 `/workspace/users/<uid>`，插件快照在 `/plugin`（`/project` 是同一份快照，留给旧 Runtime）；`hs flow shell <session-id>` 设置同样的 `CLAUDE_PROJECT_DIR` 与 `FLOW_USER_DIR`。Runtime 的沙箱会在 Project 目录里放一些 0 字节的占位文件（如 `.bashrc`、`.mcp.json`、`.claude/settings.json`），用来屏蔽 agent 对这些路径的写入；它们不是你的数据，不要提交到版本库。User 中的业务数据按你的 Flow 名称分子目录，多个项目可能同时访问它。

不指定 `--project-data` 时，项目放在 `~/.hs/projects/<uuid>`。hs 自动清理这里没用过的项目，只保留最近 20 个用过的；要长期保留的测试作品，用 `--project-data` 放到自己的目录。

容器运行 Linux。`node_modules` 保存在本机源码目录中，但由 hs 在 Linux 环境里安装，编辑器可以读取里面的类型；它以只读方式挂进容器。检查和测试通过 `hs flow shell <session-id>`，或 MCP `hs_write` 的 `flow shell`（命令放在 `script`）执行。增加依赖时改本机源码目录的 `package.json` 和 `bun.lock`，再重启 dev；dev 启动时把它装进源码目录的 `node_modules`。`hs flow pack` 在 hs 私有的 Linux 依赖卷里另装一份，不改源码目录。

在 dev 终端按 Ctrl-C，会结束这次 dev 的服务和容器，并断开它的 shell。项目和用户文件保留，便于重新打开。关闭网页不会停止 dev。私有引擎和下载的镜像留在 `~/.hs/flow` 继续复用，空闲时自动停机。

## 四种 ID

| 值 | 用途 | 从哪里取 |
| --- | --- | --- |
| 本地 session ID | `hs flow shell <session-id>` 连到哪次 dev | 当前 dev 输出 |
| MCP job ID | AI 用 `hs_job` 查询或停止哪项操作 | `hs_write` / `hs_commit` 返回 |
| Flow ID | 选择哪一个已发布工作流 | `flow publish` / `flow ls` |
| 云端项目 ID | 打开、续聊或导出哪部作品 | `project create` / `make` 返回 |

本地协议中的 `2233` 是每次隔离 dev 内的项目编号。网页通过当前 dev URL 的地址和端口访问对应服务。对云端项目操作时，必须使用实际返回的云端项目 ID。

## 怎样设计一个易用的 Flow

先写一份很短的产品说明。

1. 用户提供什么。文案、原片、音频、主题中哪些必需，缺少时问什么。
2. 最终交付什么。画幅、配音、画面风格、字幕、时长及成功标准。
3. 哪些内容由人确认。先确认规划，再启动配音和画面生产，卡片和文字都可以表达决定。
4. 怎样修改。换一句文案只重做相关配音和画面，保留其他已完成素材。
5. 怎样恢复。每阶段及时保存，失败后识别缺失项，避免重复产生素材和费用。

第一版先做一条短视频，从创建到修改再到导出全部走通，随后扩展风格与能力。
