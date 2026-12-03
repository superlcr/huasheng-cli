# 让 AI 协助开发 Flow

[教程目录](../tutorial.md) · [客户端接入](../agents.md) · [flow-development skill](../../SKILL.md)

有两种 AI 在参与，工具不同。**编程助手**是你电脑上的 Codex、Claude Code 等，它用 hs MCP 初始化、管理开发会话、测试和发布。**Flow agent**在花生 Runtime 中创作视频，它使用 Runtime 提供的花生工具，以及你写的业务 MCP 工具。给编程助手接上 hs，并不会让任意本机 TS 程序自动拥有 Runtime 的工具网关。

## 1. 给出能验收的需求

下面这段可以直接交给已经连接 hs 的编程助手。把源码目录换成你选择的真实路径。

> 请按 hs 插件 flow-development skill 里的教程开发一个“一分钟科普视频”Flow。输入是用户提供的短文，原文不能擅自改写；制作横屏视频，先确认分镜，再用花生官方配音与素材工具制作。支持 GUI 改标题，提供一个标题编辑卡片。源码放在我指定的新目录。先读取 flow-development skill 和本工程 SDK 文档，再实现。每次运行记录 job ID、session ID、网页 URL 和三个目录，完成类型检查、真实网页预览、编辑、重开项目、导出与 pack。发布时使用我确认的名称、简介和封面；未完成的验证明确列出。

只想开发不发布时，将最后一句替换为「本次先完成本地开发与打包」。业务目标改变时让 AI 修改现有工程，不要每轮重新 init。

## 2. AI 第一步要读什么

1. `hs_help({})`：正在运行的 hs 版本（`hs_version`）、有无新版（`update`），以及每个入口接受的命令。
2. `hs_help({"topic":"flow-dev"})`：开发生命周期，和插件里的 flow-development skill 是同一份。
3. `hs_help({"topic":"sdk"})`：SDK 作者手册。
4. `hs_help({"command":"flow dev"})`：某条命令的参数、类型和应走的入口，其他命令同理。
5. 创建工程后读实际安装包的 `docs/PLUGIN-SPEC.md`、类型声明，以及默认模板源码和工程根目录的 `AGENTS.md`。项目里的依赖与类型是代码实现依据。
6. 要做卡片，再读本教程 MCP Apps 章和 `src/storyboard-card.ts`。

插件离线携带本教程和 SDK 文档。只有 MCP 的客户端先用 help 取得内嵌指南，再读工程文档。不要把“配置里写了 MCP”当成连接成功，必须实际调用 `hs_help` 拿到工具结果。没登录时调用 `hs_login`，由使用者在浏览器里完成登录。

## 3. MCP 的完整开发过程

以下是工具调用参数示例，不是终端命令。命令按风险分入口：`hs_read` 只读（`flow ls`、`flow show`、`flow fields`、`flow upgrade --check`），`hs_write` 做可撤销的修改与本机开发（`flow init`、`flow dev`、`flow shell`、`flow pack`、`flow upgrade`），`hs_commit` 发布、删除或花积分（`flow publish`、`flow edit`、`flow rm`、`make`），须先征得同意。命令送错入口会被拒绝，错误里写明该用哪个。尖括号表示替换为真实返回值；`cwd` 必须是已存在的绝对路径。Windows 使用真实 Windows 路径，JSON 中反斜线写成 `\\`。

初始化，用 `hs_write`：

```json
{
  "command": "flow init",
  "argv": ["science-video"],
  "cwd": "/absolute/chosen-parent",
  "request_id": "science-init-1"
}
```

约 30 秒内完成就直接返回结果，否则返回 job，再用 `hs_job` 读取状态。第一次 init 要下载引擎和 Runtime，通常会返回 job；不要因此重新提交。

```json
{"job_id":"<返回的job_id>","cursor":0,"wait_s":30}
```

下一次传上一次的 `next_cursor`，只读取新日志；`wait_s` 最多等 30 秒。只有完成状态和成功 `exit_code` 才能报告 init 成功。

随后用 `hs_write` 启动开发：

```json
{
  "command": "flow dev",
  "argv": ["--no-open"],
  "cwd": "/absolute/chosen-parent/science-video",
  "request_id": "science-dev-1"
}
```

dev 是长任务，就绪后立即返回，`status=running` 是正常状态；没有 `ready` 时用 `hs_job` 跟进。得到 `ready` 后，保留 `session_id`、`shell_command`、`web_url`、`directory`、`projects_dir` 和 `user_dir`。在同一台电脑的桌面版 Chrome 打开这一次返回的 `web_url`。MCP 不自动打开浏览器；AI 有浏览器工具时可以打开，否则将 URL 交给使用者。重开已有作品时在 `argv` 里加 `["--project-data","<projects_dir>"]`。

dev 启动时执行一次 `flow.pack.json` 的 `build`，然后冻结插件快照，不监听源码。编程助手用自己的文件编辑能力修改宿主机源码，改完用 `hs_job` 停掉 dev，再用新的 `request_id` 启动一次。在对应 Runtime 里运行有限时的命令，用 `hs_write` 的 `flow shell`：

```json
{
  "command": "flow shell",
  "argv": ["<ready中的8位session_id>"],
  "script": "bun run typecheck && bun run build",
  "request_id": "science-check-1"
}
```

长命令同样返回 job，用 `hs_job` 跟进。命令在容器的 `/plugin` 目录执行，不需要再启动交互 shell。`/plugin` 是快照副本，`node_modules` 只读，在这里改的文件不会保留。增加依赖时在宿主机源码目录同时更新 `package.json` 和 `bun.lock`（如 `bun add --lockfile-only <包名>`），再重启 dev；不要在宿主机安装依赖或全局工具。

验证结束用 `hs_job` 停止 dev：

```json
{"job_id":"<dev的job_id>","action":"stop"}
```

等待任务退出，再用 `hs_write` 执行 `flow pack`（`cwd` 为插件目录）。用户已授权发布时，用 `hs_commit` 调用 `flow publish`：运行规格来自 `plugin.json` 的 `peanut.sandbox`；首次发布需要 `--cover`，显示名 1–10 个字符，名称、简介、封面和展示字段向用户要，不要自己编。publish 最多等约 2 分钟机审；返回 `status: "reviewing"` 时，稍后用 `hs_commit` 调用 `flow publish`，`argv` 为 `["--resume"]`。返回值和审核错误按[发布章](test-publish.md)处理。

## 4. ID 与生命周期纪律

- `request_id` 表示同一次请求；相同 ID、相同参数复用任务。代码修改后的新一次检查要用新 ID。
- `job_id` 用于查询与取消任务。`session_id` 选择开发容器。`flow_id` 选择已发布工作流。云端 `pid` 选择云端作品。分别保存。
- 多个 dev 可以并行，每一个对应一个 Project；始终按本次 ready 选择容器和浏览器页面。不要猜“最近一个 session”。
- 本地协议 pid 不可交给云端项目工具。开发项目用它自己的本地 URL。
- MCP 连接拥有它启动的任务，`hs_job` 只能查本连接的 job。断开连接会结束 dev，项目文件保留。要恢复项目，用原 Project 目录重新 dev。
- 取消本地等待不等于撤销远端发布或终止云端制作。先查询真实状态，再决定下一步。
- `argv` 是参数数组，无 shell 展开。需要文件时传真实路径；不要指望 `$HOME`、`~` 或通配符在参数里自动展开。

## 5. 写代码时的约束

推荐使用 TypeScript 与 Bun，因为平台提供 TS SDK 和类型声明；优先复用 SDK / 官方 builtin MCP 的制作能力。平台没有提供的算法可以自行实现并暴露工具。不要仿造内部接口、复制鉴权和轮询代码，也不要在工具失败时静默换成另一个会改变业务结果的实现。

Project 是业务事实；User 保存用户级资料；Plugin 放源码与随包资源。不要将文案、配音结果、时间轴写进 Plugin，影响多个 Project。

GUI provider 实现 `getSnapshot`，需要改名时实现 `onProjectRename`。时间轴、文稿和章节由 snapshot 交付；其他编辑交互用工具或 MCP App，再保存并通知。不要编造未在类型声明里存在的回调。

付费制作、发布和下架按用户的任务范围执行。不要让用户逐项确认已经明确授权的工作；缺少必需的业务选择或本人登录时再提问。

实现视频 Flow 时，把[GUI 交付指南](gui-integration.md)作为验收依据：分镜确认后立刻交一版全是 pending 分镜的骨架，让页面进入编辑页，再逐镜保存与通知；提供按成片秒数换算的文稿 cues 与章节切分点（cues 只进左侧文稿，不是成片字幕）；Mighty timeline 同时服务预览和导出，要平台压字幕才写 `timeline.subtitles`，画面里已有字幕就不写。不要把聊天进度、一个 MP4 链接或前端专用 presentation 当成完整作品交付。

在 `hs flow dev` 给的网页里核对：分镜确认后页面立刻进入编辑页并显示生成中的分镜，之后逐镜出画面；只有全做完才出现编辑页，就是没交骨架。同时留意 `hs flow dev` 输出里的 SDK 提示（例如「这版快照会让项目页停在全屏对话页」）。页面行为的规则见[用户在网页上看到什么](concepts.md#用户在网页上看到什么)。

## 6. AI 的最终交付

报告源码位置、主要改动、SDK / Runtime 版本、实际通过的检查、当前 dev URL 与 session（仍在运行时）、发布回执和云端项目链接。网页操作没有做过就明确写“未验证”，不要将编译成功、图片缩略图或工具返回成功替代播放与导出验收。

交给下一位 AI 时，一起保留业务需求、项目目录、已验证结果与尚存问题；不保存登录 token、完整凭据配置或用户私密素材到仓库。
