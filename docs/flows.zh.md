# 开发花生 Flow

**简体中文** · [English](flows.md)

Flow 是发布到花生的可复用视频工作流，带自己的 agent、工具和编辑器接入。本页以「一分钟科普视频」为例，
带你从空目录做到发布 Flow。使用者输入文案，在花生网页确认分镜，得到有配音、有画面的作品，
还能继续修改和导出。你可以自己编写 TypeScript，也可以让 Codex 或 Claude Code 按本页完成。

安装方式与支持的系统见[主 README](../README.zh.md#安装)。Flow 的命令参考见
[CLI 指南的 Flow 一节](cli.zh.md#flow)和 `hs help flow`。

## 学习路线

| 你现在要做什么 | 阅读位置 | 完成时应看到什么 |
| :--- | :--- | :--- |
| 理解 Flow、平台和 SDK 各负责什么 | [SDK 作者手册](../skills/flow-development/references/sdk/DEVELOPMENT.md)第 1 节 | 能说清自己的输入、制作步骤和交付结果 |
| 安装 hs，做出第一个本地视频 | [先跑起来](#先跑起来) | 网页能播放，修改后预览更新 |
| 看懂工程，编写工具、项目数据与 GUI 方法 | [Flow 工程结构](#flow-工程结构)、[SDK 规范](../skills/flow-development/references/sdk/PLUGIN-SPEC.md) | 同一份项目数据驱动预览、编辑和导出 |
| 在网页展示制作进度、字幕、章节与作品 | [项目快照指南](../skills/flow-development/references/sdk/PROJECT-SNAPSHOT.md) | 分镜逐步出现，预览、定位与导出一致 |
| 正确处理临时媒体地址 | [Flow 开发指引 § Handling media URLs](../skills/flow-development/references/flow-guide.md#handling-media-urls) | 快照里的地址可以用临时链接；项目数据要存永久地址 |
| 给用户做自己的交互卡片 | SDK 规范「界面卡片（MCP Apps）」一节 | 对话中出现可操作、能保存状态的卡片 |
| 接入编程 AI | [Agent 与 MCP](agents.zh.md) | AI 能列出并调用 hs 工具 |
| 让 AI 推进开发 | [Flow 开发指引](../skills/flow-development/references/flow-guide.md) | AI 会查规范、编辑、运行、检查并报告结果 |
| 打包、发布，给别人使用 | [发布与更新](#发布与更新) | 用已发布的 Flow 新建云端项目并导出视频 |
| 把工程迁到新版 hs、SDK 或 Runtime | [升级](upgrading.zh.md) | `hs flow upgrade --check` 显示工程已是最新 |
| 遇到报错 | `hs help errors`、`hs help flow` | 在失败的那一步恢复 |

SDK 规范和项目快照指南只有中文；SDK 作者手册另有[英文版](../skills/flow-development/references/sdk/DEVELOPMENT.en.md)。
Flow 开发指引为英文。

## 开发准则

用 TypeScript 编写 Flow，由 Bun 执行，并使用花生 Flow SDK（`huasheng-flow-sdk`）。平台已有的制作能力，
如配音、素材检索、图片与视频生成，优先调用官方工具或 SDK 函数；平台没有覆盖的部分再由 Flow 自己实现。
制作过程中持续保存项目数据并通知网页，交付带字幕和章节的时间轴，而不只是最后返回一个视频链接。

## 先跑起来

先安装 hs（见 [README](../README.zh.md#安装)）和桌面版 Google Chrome；本机开发不支持其他浏览器。
本机 `init`、`dev`、`pack`、`publish` 支持 macOS 13 及以上和启用 WSL 2 的
Windows x64。Intel Mac 受支持，但完整的本地 Flow 开发链路尚未在 Intel 真机上验证。在你想放源码的父目录运行以下命令，它们同时适用于 macOS 终端和 Windows PowerShell。

```sh
hs version
hs auth login
hs flow init science-video
cd science-video
hs flow dev
```

`init` 生成带口播的视频示例并安装依赖。`dev` 保持前台运行，在 Chrome 中打开新项目的花生开发页。
Chrome 询问本地网络权限时请允许。hs 用你默认的 Chrome 用户目录打开，不会打开到测试工具另起的 Chrome；
想用别的窗口或个人资料时加 `--no-open`，再自己打开 dev 输出的 Web 链接。第一次测试可以输入这段需求：

> 请原样使用这段文案做一个横屏科普短片。用素材画面配音，先让我确认分镜。文案是「雷电发生时，光和声音一起出发。光传播得更快，所以我们先看到闪电，随后才听见雷声。」

在分镜卡片中确认，等配音和画面完成后播放检查。默认模板没有在对话里改标题的工具，教程 SDK 一章的第一个练习
就是自己加一个。这一步跑通后，再把示例改成你自己的科普工作流。

首次启动会下载本机引擎，约数百 MiB，之后复用。代码在 `science-video` 目录，hs 产生的其他文件都在
`~/.hs`。dev 中创建项目和对话会消耗账号积分。

`dev` 不监听文件变化。它先执行一次 `flow.pack.json` 中的 `build`，冻结一份插件副本并运行这份副本。
改完源码后按 Ctrl-C 停止 dev 再重新启动。增加依赖时在源码目录同时更新 `package.json` 和 `bun.lock`
（装有 Bun 时运行 `bun add --lockfile-only <包名>`，它只改这两个文件），再重启 dev，由 hs 按 Linux 安装。
只改 `package.json` 时 dev 会以 `FLOW_LOCK_OUTDATED` 停下。不要在自己电脑上运行 `npm install`、`bun install`
或不带 `--lockfile-only` 的 `bun add`，也不要在 dev 的 shell 里装依赖。dev 输出的 shell 命令
（如 `hs flow shell a1b2c3d4`）用来执行 `bun run typecheck` 这类检查。shell 的当前目录 `/plugin` 是插件快照，
项目数据在 `$CLAUDE_PROJECT_DIR`（`/workspace/projects/2233`，即 dev 输出的 Project 目录），用户数据在 `$FLOW_USER_DIR`；
`/project` 是同一份插件快照。新依赖在下一次 dev 启动时装进源码目录的 `node_modules`，编辑器那时才有它的类型；
`hs flow pack` 另在 hs 私有的 Linux 依赖卷里安装，不改源码目录。

同事只想使用你的 Flow 时不需要做这些：发布后在花生网页或用 `hs make --flow <id>` 选择它即可。[use-flow skill](../skills/use-flow/SKILL.md)
帮 AI 客户端查找并使用 Flow。

## 给 AI 的入口

安装包含 `flow-development` skill 的 hs agent 插件，或只接入 hs MCP（见 [Agent 与 MCP](agents.zh.md)）。
只接 MCP 的客户端调用 `hs_help`，传 `topic: "flow-dev"`（开发流程）和 `topic: "sdk"`（SDK 手册），
得到相同的指引。可以把下面的需求直接交给 AI：

> 用 hs 帮我开发「一分钟科普视频」Flow。先读 flow-development skill（或用 hs_help 依次查看 topic flow-dev 和 sdk），以及工程实际安装的 SDK。确认 hs 已安装、我已登录、MCP 工具可以调用。用默认模板在我选定的目录初始化，保留平台提供的配音、素材检索和项目快照能力，先跑通一个真实视频，再修改业务。每一步用真实返回值继续，记录 dev 会话的网页 URL 和目录，最后完成类型检查、网页预览和打包。我没要求时不要发布，并说明哪些检查实际完成了。

## 字段和接口查哪里

[SDK 规范](../skills/flow-development/references/sdk/PLUGIN-SPEC.md)描述插件格式、工具、项目 provider、hook、
配置与 MCP Apps。[SDK 类型声明](../skills/flow-development/references/sdk/index.d.ts)给出函数参数和返回值；
[mt-project.d.ts](../skills/flow-development/references/sdk/mt-project.d.ts) 与
[project-snapshot.d.ts](../skills/flow-development/references/sdk/project-snapshot.d.ts) 给出时间轴和快照字段。
工程建好后，改读工程自己的 `node_modules/huasheng-flow-sdk/docs/` 与 `dist/*.d.ts`：它们与该工程锁定的 SDK 一致，
所有示例都应通过工程里的类型检查。hs 自身的行为（dev、pack、publish）以 `hs help flow` 为准。

## 发布与更新

先停止该 Flow 的 dev 会话，再打包并检查结果：

```sh
hs flow pack
hs flow publish --cover ./cover.png --name "一分钟科普" --summary "根据你的文案生成一分钟口播科普视频"
```

`pack` 输出检查结果和包内文件；确认不包含凭据、用户数据、项目数据和私有素材。`publish` 会重新打包，
不接受 pack 生成的 ZIP 作参数。首次发布必须给 `--cover`；`hs flow fields` 列出可用 `--field` 设置的展示字段。
发布需要 Flow Studio 权限。

发布后版本处于审核中、已上线，或审核通过后等待运营上架。`publish` 返回 `reviewing` 时，稍后运行
`hs flow publish --resume`。用返回的 Flow ID 检查结果：

```sh
hs flow show <flow-id>
hs flow ls --mine
```

`ls --mine` 的 Status 列会显示 `In review`（审核中）、`Awaiting listing`（等待上架）、`Live`（已上线）或
`Live · update pending`（线上是旧版本，新版本等运营上架）等状态，描述的是你当前使用的花生网站；JSON 里
`live_on_website` 表示已发布的版本在这个网站上能否使用。审核中或等待上架时，`hs flow show <flow-id>` 也能显示你自己的这个 Flow。

新 Flow 在运营上架前，任何人（包括你自己）都不能用它建视频：`hs make --flow <flow-id>` 和 `hs project create --flow <flow-id>`
会以 `FLOW_NOT_LISTED` 停下，不创建任何东西。上架前继续用 `hs flow dev` 验证；上架后再以使用者身份测试
（`hs make --flow <flow-id>`、在网站上新建项目）。

发布改动时在同一目录再次 publish；工程记得绑定的 Flow，会新增一个版本。`hs flow edit <id> --summary <文本>` 修改简介，`--name`、`--cover`、`--field`
修改名称、封面和展示字段；改动需要审核，通过前对外仍显示原内容。`hs flow rm <id>` 永久删除 Flow 且无法恢复，
不要用它临时下架。审核错误和其他参数见 [CLI 指南](cli.zh.md#开发并发布自己的-flow)。

## 使用已发布 Flow 做视频

```sh
hs flow ls
hs flow ls --search "关键词"
hs flow show <flow-id>
hs make --flow <flow-id> --script @brief.txt --out ./video.mp4
```

换成列表中真实的 Flow ID。先看作者和说明，确认它能做你要的视频；空白模板只是骨架，不是视频流程。
`make` 会自动推进制作，可能消耗积分。中途停下时运行它输出的 `hs make --pid <pid>` 命令，不要重新创建。
Flow 用自定义卡片要求输入时（例如默认模板的分镜卡片），`make` 不替你确认，以 `FLOW_INPUT_REQUIRED` 停下并引用
Flow 最后一段话：在项目网页处理，或运行输出的 `hs chat send --pid <pid> "<你的回复>"`，再运行输出的 `hs make --pid <pid>` 命令继续。

只创建云端项目时运行 `hs project create --flow <flow-id> --script @brief.txt`，再按返回结果和 `hs help` 继续。
云端项目 ID、Flow ID、本地 dev 会话 ID 是不同的东西，互不替代。

### 和 Flow 视频（Pro）对话

Flow 视频和网页 Pro 页面一致：没有分镜方案要确认，没有报价，也没有方案确认这一步。`hs plan confirm`、分镜和风格命令对它报
`STANDARD_PROJECT_ONLY`（`hs fast` 也是：没有优先处理可切）；它的状态（`hs project show --json`）不带 `has_plan`、`is_fast`、`fast_upgrade_point`、`quota_exceeded`，改带 `session`。

- **文件**：`make --flow`、`project create --flow` 的 `--material` / `--folder`（最多 100 个），以及 `hs chat send`、`hs chat answer`
  的 `--attach`（每条消息最多 100 个），都和网页一样随消息直传，单个最大 2 GB。首条消息的文件和网页 Pro 首页一样一律按文件传（图片也是）；
  之后 `chat send`、`chat answer` 附带的 Flow 能看的图片（PNG、JPEG、WebP，5 MB 以内）按图片传，其余按文件传。每条命令都回显传了哪些
  （`--json` 里是 `attachments`）。不进素材库，也不按读素材计费；素材库 id 会先下载再传。
- **提问**：Flow 提问时，`hs project show`、`hs wait`、`hs chat history` 和停下的 `make` 都列出这一批的全部问题和选项。用一条
  `hs chat answer` 答完（选项序号、选项原文，或加 `--raw` 用自己的话；标明可多选的题用 `"1,3"`），hs 发出的答案消息和网页相同，
  并把答案开出的新一轮回复作为 `task` 返回。没有待答的问题时 `chat answer` 报 `NOT_PAUSED`，改用 `hs chat send` 回复。后台任务回报期间可以作答；
  你自己发起的回复还在进行时，等它结束再答。`make` 不替你回答 Flow 的提问或卡片：以 `FLOW_INPUT_REQUIRED` 停下，并给出要运行的
  `hs chat answer`（提问）或 `hs chat send`（卡片）命令。
- **后台任务**：一轮回复可以派出子 agent、workflow、shell 命令，回复结束后它们继续跑；全部结束前视频一直是 `PRODUCING`。
  `hs task ls` 列出它们（`flow:<id>`）和正在进行的回复（`run:<id>`）；`hs task wait <task>` 等一个，`hs task stop <task>` 停一个，
  `hs task stop --all` 停全部后台任务（不停回复正在等的前台任务，会指出它），`hs task background flow:<id>` 让回复不再等这个前台任务、接着往下做。
  你停掉或取消的回复不算失败：视频等你发下一条（`PAUSED`，下一步 `hs chat send`），和网页一致。
- **排队**：Flow 忙时发的消息进会话队列（`outcome: "queued"`）。`hs chat queue` 列出它们；`hs chat queue <item> --text "…"` 改写一条纯文字消息，
  `--remove` 撤回，`--steer` 交给正在进行的回复。
- **跟进**：`hs chat watch` 实时跟会话（`--live` 再逐行显示正在写的文字和新的 shell 输出），`hs chat history` 回看。两者都写明每轮回复由谁发起（你、排队的消息、后台任务回报、换 Flow 后的平台交接、平台说明），
  怎么结束（完成、停下提问、被停止、被取消，或出错及原因），以及花生拒绝了命令、拒绝了成片更新、拦截了内容、在项目页打开了卡片。

## Flow 工程结构

SDK 的 npm 包提供作者 API 和规范；Runtime 镜像负责运行 Flow。两者都由 hs 下载。写代码前先想清业务：
接受哪些输入、交付什么、项目文件的结构、哪些步骤由模型完成、哪些需要网页交互。示例工程是能运行的骨架，
不是你的视频。

```text
my-flow/
├── .claude-plugin/plugin.json   # 身份、版本、平台配置（peanut.sandbox 规格）
├── .mcp.json                    # MCP 服务，指向构建出的 dist/*.js
├── settings.json                # 选择主 agent
├── agents/                      # Flow agent 的步骤、工具与完成标准
├── skills/                      # Flow 自己的 agent 运行时使用的技能
├── src/flow.ts                  # 模型调用的业务工具
├── src/provider.ts              # 项目快照与网页编辑方法
├── src/project.ts               # 项目文件读写、时间轴转换
├── scripts/build.ts             # 把 src/ 打包到 dist/（云端沙箱没有 node_modules）
├── flow.pack.json               # 构建命令与进包文件
├── flow.runtime.json            # hs 锁定的 SDK 与 Runtime 版本
├── package.json / bun.lock      # 固定依赖
├── .flow/                       # hs 本地状态与打包输出，不要提交
└── node_modules/                # Linux 依赖，编辑器也能读类型
```

默认示例的主 agent 是 `agents/director.md`，空白模板是 `agents/main.md`。请提交 `package.json`、`bun.lock`、
`flow.runtime.json` 和 `flow.pack.json`。

有三种 skill 容易混淆。hs 插件的 `flow-development` 教你的编程 agent；工程里的 `.claude/skills/project-snapshot`
在开发时给你讲解快照；Flow 的 `skills/` 目录给 Flow 自己的 agent 运行时使用。

### 项目数据与网页如何连起来

`src/flow.ts` 用官方 MCP SDK 声明模型工具；`src/provider.ts` 用 `serveFlowProject` 提供项目数据。
它们是两个进程，通过项目文件共享状态，不共享内存。

```ts
import { serveFlowProject, type FlowProjectProvider } from 'huasheng-flow-sdk'
import { load, toMt, update } from './project.ts'

const provider: FlowProjectProvider = {
  async getSnapshot() {
    const doc = load()
    return { revision: doc.revision, timeline: toMt(doc) }
  },
  async onProjectRename({ name }) {
    await update(doc => { doc.title = name })
  },
}

await serveFlowProject(provider)
```

`load`、`toMt`、`update` 是模板自己的函数，不是 SDK 导出。`.mcp.json` 把 provider 指向
`${CLAUDE_PLUGIN_ROOT}/dist/provider.js`，由 `flow.pack.json` 的 build 生成。不要自行添加 SDK 未声明的 GUI 配置字段。

`getSnapshot()` 返回 `ProjectSnapshot`：

| 字段 | 约定 |
| :--- | :--- |
| `revision` | 非负、只增不减的整数；数据变化时增加 |
| `timeline` | MTProject，决定预览和导出 |
| `presentation.chapter.chapters` | 可选。升序的分段时间点，单位秒，不含 0 和片尾 |
| `presentation.scripts.cues` | 可选。`{start, end, text}` 数组，按时间排序且不重叠 |

`presentation` 只在编辑页展示，和 timeline 从同一份项目文件生成。字幕时间取自真实配音的对齐结果，
不要平均分配猜测。新项目返回有效的空时间轴。`null` 明确表示没有快照；读取出错时应抛错而不是返回 `null`，
这样上一版有效快照会保留。

### 谁写入，谁负责让页面更新

| 修改来源 | 怎么做 |
| :--- | :--- |
| 模型直接编辑项目文件 | 调用平台自带的 `notify_flow_project_updated`，并修正它返回的校验错误 |
| Flow 工具、hook、后台任务 | 保存后 `await notifyFlowProjectUpdated()` |
| provider 处理网页编辑 | 成功返回即可，平台会重新读取快照 |
| 本轮没有显式通知 | Runtime 在本轮结束时补读，不需要另写 Stop hook |

项目文件是唯一的真实来源。`getSnapshot` 每次从磁盘现算快照；不要再存一份「已发布」副本。项目文件位于
`CLAUDE_PROJECT_DIR`，插件资源位于 `CLAUDE_PLUGIN_ROOT`。Runtime 提供 `FLOW_USER_DIR` 时，它是跨项目共享的
用户数据目录（值为空表示不可用）；不要自创其他变量，也不要从 ID 推算路径。

数据存在但 JSON 损坏时必须报错，不能当作新项目写入空文档。写入时保留不认识的字段，并用原子替换写文件。
多个进程写同一个文件时需要锁或单一写入者；「读和写之间不 await」只能防同一进程内的竞争。

`notifyFlowProjectUpdated()` 没有返回值，也不报告新快照是否被接受。请查看 dev 日志和网页；
模型使用的平台通知工具会返回拒绝原因。

### 工具、成片和 GUI 的边界

- 工具输入使用明确的 schema 和具名对象字段，写清结果和错误，让模型能据此行动。不要把日志写到 MCP stdout。
- 工具调用 5 分钟内既无结果也无进度就会失败。长任务用 `reportProgress` 报告进度，或在 `.mcp.json` 的
  server 上设置 `timeout`（毫秒，最多 125 分钟）。
- `PROJECT_METHODS` 目前只有 `project/rename`，对应 `onProjectRename`。不要声明没有 handler 的重新配音、
  重选画面、换音色能力。
- MTProject 必须包含根 `id`、`composition.size`、`composition.duration` 等必填内容。节点按已安装的类型声明
  和 project-snapshot skill 编写，不凭记忆猜结构。
- 时间轴没有 HTML 节点：先用 `html-to-video` 命令把 HTML 录成视频，再放入视频节点。Runtime 镜像自带
  `ffmpeg` 与 `ffprobe` 命令。
- 素材 URL 必须符合平台规则。不要把本机绝对路径交给远端浏览器，也不要在项目文件里保存会过期的 URL：
  先下载，用 `ossUploadPresign` 上传，再保存返回的 URL。
- 官方工具的函数签名以 SDK 类型为准。密钥由 Runtime 提供，不要写进代码、文档或发布包。
- MCP Apps 用于工具需要在对话里出自定义交互卡片的场景，和项目 provider、主视频编辑器是不同入口；
  声明与调用方式见 SDK 规范。

### 标准开发迭代

1. 定义输入、数据结构、模型步骤、交付的视频和需要的 GUI 操作。
2. `init` 后读取已安装的 SDK 规范、类型和模板，再修改业务代码和 `agents/` 中的 agent 说明。
3. 运行 `dev`，在网页创建项目。测试对话、工具写入、模型直接改文件、GUI 改名和预览更新，
   并对照真实项目文件核对结果。
4. 在会话 shell 中执行类型检查和测试。重新打开同一个项目目录，验证持久化。需要并发时，
   用两个项目验证隔离和共享的用户数据。
5. 停止 dev 会话后 `pack`，阅读检查报告和包内文件，确认不包含凭据、用户数据、项目数据和私有素材。
6. 发布新版本后核对作者和版本，再以使用者身份新建云端项目、完成作品并导出。只有完成这一步，
   才算完整验证了这个工作流。

构建成功、类型检查成功、网页可用、云端可用是四种不同的证据。不要把其中一种写成「全部通过」。

### 旧工程迁移

hs 不会自行升级工程；每个工程都按 `flow.runtime.json`（旧工程是 `.flow/runtime.json`）锁定 SDK 与 Runtime。
在工程目录运行 `hs flow upgrade --check`，查看中间每个版本以及哪些需要改代码；再停止它的 dev 会话，
运行 `hs flow upgrade`。它先在副本上验证升级，构建或类型检查失败时不改动任何文件。不要通过删除版本锁
强行升级，也不要拿新文档里的导出去调用旧 SDK。详见[升级](upgrading.zh.md)。

迁移说明随插件提供，最新的改动在前：

- [MIGRATION-0.6.md](../skills/flow-development/references/sdk/MIGRATION-0.6.md)：MCP 协议 `2026-07-28`、
  官方工具变化以及每个 0.6.x 版本。
- [MIGRATION-0.5.md](../skills/flow-development/references/sdk/MIGRATION-0.5.md)：语音接口。
- [MIGRATION-0.4.md](../skills/flow-development/references/sdk/MIGRATION-0.4.md)：SDK 0.3 的
  `serveHuashengGui` / `getMTProject` / `notifyMTProjectUpdated` 改为 `serveFlowProject` / `getSnapshot` /
  `notifyFlowProjectUpdated`，快照改为 `{revision, timeline, presentation?}`，不再是裸 MTProject。

已安装的工程也在 `node_modules/huasheng-flow-sdk/docs/` 中带有这些说明。

## 给开发 Agent 的标准

安装 hs 插件后使用 `flow-development`；只接 MCP 的客户端调用 `hs_help`（`topic: "flow-dev"`）获得相同指引。
Agent 先检查已安装的 SDK，再按 init → 编辑 → dev → 检查 → pack → publish → 以使用者身份验证推进。
[Flow 开发指引](../skills/flow-development/references/flow-guide.md)可以直接交给 AI 阅读。

命令按风险经 `hs_read`、`hs_write` 或 `hs_commit` 运行；`hs flow publish` 走 `hs_commit`，需要你同意。
耗时的 MCP 操作返回 job，用 `hs_job` 跟进；dev 就绪后 job 仍是 `running`。记录 job ID、会话 ID、
插件 / 项目 / 用户三个目录和网页 URL。本地协议 pid `2233` 不是云端项目 ID，不要传给云端命令。
`hs_write` 传 `command: "flow shell"` 和 `script`，在对应会话内执行检查。重连后先检查当前状态，不要重复创建或发布。发布超时时，
在原工程用 `hs flow publish --resume` 恢复。Agent 用自己的文件工具编辑源码；hs MCP 没有通用的文件编辑工具。
