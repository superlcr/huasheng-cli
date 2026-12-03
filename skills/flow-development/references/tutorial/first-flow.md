# 做出第一个 Flow

[教程目录](../tutorial.md) · [理解 Flow](concepts.md) · [继续学习 SDK](spec-and-sdk.md)

本章在默认视频模板上做「一分钟科普视频」。首次安装只需要按[安装页](https://github.com/superlcr/huasheng-cli/blob/main/README.zh.md)执行自己系统的命令，准备花生账号和桌面 Google Chrome。安装器负责 hs 和配套开发工具，Windows x64 首次准备 WSL 可能要求系统确认或重启，按屏幕提示继续即可。

## 1. 安装后检查

在终端或 PowerShell 运行。

```sh
hs version
hs auth login
hs auth status
hs flow ls
```

浏览器登录由你本人完成。`auth status` 显示当前账号，`flow ls` 列出已发布的 Flow，说明网站可达；公共列表本身允许匿名浏览。本机开发需要 macOS 13 及以上，或启用 WSL 2 的 Windows x64。MCP / 插件连接方法在 [AI 接入](../agents.md)，可以接好 AI 再执行余下步骤。

## 2. 初始化源码

在你选好的源码父目录运行。

```sh
hs flow init science-video
cd science-video
```

第一次 init 会下载 hs 私有的 Linux 引擎和 Runtime 镜像，终端逐项显示进度；Windows 首次准备 WSL 时可能弹出管理员确认，按提示继续。完成时显示 `Flow created`、Runtime 与 SDK 版本、`Dependencies: Installed in node_modules` 和下一步命令（在父目录运行 init 时是 `hs flow dev --dir <目录>`，可以直接复制）。目录里有 `src`、`agents`、`skills`、`package.json`、`bun.lock`、`flow.pack.json`、`flow.runtime.json` 等文件。

目录名就是包名，只能用小写英文字母、数字和连字符，以字母或数字开头，最长 64 个字符；目标目录必须不存在或为空。`flow.runtime.json` 锁定这个工程的 SDK 与 Runtime，`flow.pack.json` 声明构建命令和进包文件，连同 `package.json`、`bun.lock` 一起提交到版本库。

默认模板已经包含文案、分镜确认卡、配音、素材画面、项目快照，provider 也实现了网页改名时调用的 `onProjectRename`。模板没有让模型在对话里改标题的工具，这个工具在 [SDK 一章](spec-and-sdk.md)第 4 节由你自己加。先保留这条可运行的流程。需要完全自定义时可以运行 `hs flow init my-empty-flow --template blank`，自行补齐制作能力。

## 3. 启动开发，做一条短片

```sh
hs flow dev
```

保持这个终端运行。启动时 hs 先在 Linux 里准备依赖，执行一次 `flow.pack.json` 的 `build`，再冻结一份插件快照并启动它。就绪后终端显示：

| 行 | 含义 |
| --- | --- |
| `Flow dev ready` 后面的 8 位编号 | 本次会话 ID |
| `Plugin` / `Project` / `User` | 源码、项目数据、用户数据的实际目录 |
| `Web` | 本次会话的网页链接 |
| `Shell` | 进入本次 Linux 环境的命令 |
| `Logs` | 完整日志 |

记下 Project 路径，后面重新打开时要用。Chrome 自动打开 Web 链接，询问本地网络权限时选择允许；dev 使用本机回环地址上的 HTTP，不需要安装证书。没有自动打开时，在同一台电脑的桌面版 Chrome 里打开 Web 链接。hs 用你默认的 Chrome 用户目录打开（Chrome 里最近使用的个人资料），不会打开到测试工具用独立 `--user-data-dir` 启动的 Chrome；想用别的 Chrome 窗口或个人资料，运行 `hs flow dev --no-open`，再自己打开 Web 链接。在页面提供以下文案。

> 请原样使用下面的文案制作横屏视频。先展示分镜规划，等我确认再配音、匹配素材。文案是「雷电发生时，光和声音一起出发。光传播得更快，所以我们先看到闪电，随后才听见雷声。」

确认分镜后，检查配音和画面逐步出现，点击播放并听声音。这时在对话里要求改标题，agent 会说没有改标题的工具，这是默认模板的真实状态；加上 [SDK 一章](spec-and-sdk.md)第 4 节的 `set_video_title` 并重启 dev 后，再要求“只把标题改成为什么先看到闪电”，页头标题和 Project 目录里 `doc.json` 的 `title` 应同时变化。

如果页面等待你确认卡片或回答问题，先完成这项交互。完成状态应由真实音频、画面和项目数据支撑。

## 4. 把模板改成自己的业务

用 VS Code 或编程 AI 打开整个 `science-video` 目录，在本机编辑源码。

| 要改变的行为 | 默认模板主要位置 |
| --- | --- |
| 怎样理解用户、制作步骤、何时确认和结束 | `agents/director.md` |
| 写稿分工 | `agents/script-writer.md` |
| 分镜规则、HTML 动画规范 | `skills/storyboard/SKILL.md`、`skills/html-clip/SKILL.md` |
| 自定义业务工具 | `src/flow.ts` |
| 项目读写、配音和时间轴转换 | `src/project.ts` |
| GUI 数据与编辑 handler | `src/provider.ts` |
| 分镜交互卡片 | `src/storyboard-card.ts` |
| 工作流身份、说明与平台配置 | `.claude-plugin/plugin.json` |

先给 `agents/director.md` 增加以下业务规则，同时保留模板已有的续做、失败处理和完成检查。

```text
用户要求你写科普文案时，使用日常语言，先讲现象，再解释原因，最后给一个生活中的例子。
用户提供完整文案时保持原文，不为凑一分钟而扩写。
目标是一分钟以内的横屏科普短片。制作前给出分镜，等用户确认。
检索画面应对应讲解对象，检索不到合适素材时说明原因并选择模板支持的替代方式。
修改某一句只处理受影响的分镜，保留已完成且未受影响的素材。
```

在插件清单 `.claude-plugin/plugin.json` 里加上 `"displayName": "一分钟科普视频"`，把 `description` 改成这份 Flow 真正能做的事，需要时加上 `author`。`name` 保持与工程一致。云端显示的名称在首次发布时用 `--name` 设置，1–10 个字符。

改完后让它生效：

1. 在 dev 终端按 Ctrl-C，看到 `Flow dev stopped`。
2. 用原项目重新启动，保留刚才的作品：`hs flow dev --project-data <刚才的Project绝对路径>`。只想看新项目时直接运行 `hs flow dev`。
3. 终端重新出现 `Flow dev ready` 后，在新打印的 Web 链接里发一条新请求。提示词改动只对新一轮对话生效。

`build` 失败时 dev 不会启动，终端显示 `FLOW_BUILD_FAILED` 和失败的命令；修好源码再启动。

可以直接让 AI 完成这一步。

> 在当前默认模板上实现一分钟科普视频。先阅读 AGENTS.md、SDK 规范和 director.md，再修改提示词与插件说明。保留原有文件存储、分镜确认、配音、素材检索和完成检查。改完重启 dev 并做类型检查，把当前网页链接和 Project 路径给我。我要用上面的雷电文案验证。

## 5. 检查与依赖

另开一个终端，粘贴 dev 输出里的完整 Shell 命令。下面的 ID 要换成本次输出，不能照抄。

```sh
hs flow shell <session-id>
```

shell 先在终端打印本次会话的目录，提示符变成 `flow [<session-id>] /plugin $`，当前目录是 `/plugin`。shell 里的目录与 Flow 自己的进程看到的一样：

| shell 里的位置 | 内容 |
| --- | --- |
| `/plugin` | 插件快照，即 dev 启动时的源码目录（`/project` 是同一份快照，留给旧 Runtime） |
| `$CLAUDE_PROJECT_DIR`（`/workspace/projects/2233`） | 本次项目的数据，就是 dev 输出的 Project 目录 |
| `$FLOW_USER_DIR`（`/workspace/users/<uid>`） | 用户数据，就是 dev 输出的 User 目录 |

运行检查：

```sh
bun run typecheck
bun run build
```

工程有 `test` 脚本时再运行 `bun run test`。输入 `exit` 离开；dev 停止时 shell 也会断开。

`/plugin` 是 dev 启动时的快照，`node_modules` 只读。在 shell 里改文件、装包都不会写回源码，dev 结束时一并删除。所以：

- 改代码：在本机源码目录改，然后重启 dev。
- 加依赖：在本机源码目录同时更新 `package.json` 和 `bun.lock`，然后重启 dev，hs 在 Linux 里按锁文件安装。本机装有 Bun 时，在源码目录运行 `bun add --lockfile-only <包名>`（开发依赖加 `-d`）即可，它只改这两个文件。只改 `package.json` 时 dev 会以 `FLOW_LOCK_OUTDATED` 停下。在 shell 里运行 `bun add` 会报只读文件系统之类的错误，什么也不改。
- 新依赖出现在工程 `node_modules`（编辑器才有它的类型）是在下一次 `hs flow dev` 启动时：dev 把依赖装进源码目录。`hs flow pack` 另在 hs 私有的 Linux 依赖卷里按锁文件安装，只用于打包，不写工程的 `node_modules`；所以只跑 pack 时编辑器里还看不到新包。
- 不要在本机运行 `npm install`、`bun install` 或不带 `--lockfile-only` 的 `bun add`：它们会用 macOS / Windows 的依赖覆盖工程里的 Linux `node_modules`。

本机编辑器直接读取工程里的 Linux 依赖即可得到类型提示。同一份源码开着多个 dev 时，它们共用依赖；改依赖前先停掉这个 Flow 的其他 dev。

## 6. 重新打开和并行调试

在 dev 终端按 Ctrl-C。保留刚才输出的 Project 路径，重新运行。

```sh
hs flow dev --project-data <刚才的Project绝对路径>
```

页面直接进入这部已有作品。标题、文稿和素材应仍在，继续局部修改，确认持久化正常。

新项目有三种入口。

| 运行方式 | 打开的页面 |
| --- | --- |
| `hs flow dev`，或指定一个不存在的 `--project-data` | 网页创建，固定使用当前 Flow |
| 给 `--script`，可选 `--voice` / `--locale`，Project 路径不存在 | hs 提交这段输入，直接进入项目详情 |
| 指定一个已经存在的 `--project-data` | 直接进入已有项目详情 |

已有目录会被当作已有项目，包括空目录。新项目不要提前创建 Project 文件夹。创建参数和已存在的 Project 目录同时传入会报错。

把测试文案保存成 UTF-8 的 `brief.txt`，也可以直接创建。

```sh
hs flow dev --script "@brief.txt"
```

不给 `--project-data` 时，项目放在 `~/.hs/projects/<uuid>`；hs 会清理没用过的项目，只保留最近 20 个用过的。要长期保留的测试作品，用 `--project-data` 指定自己的目录。

另一个终端再次运行 `hs flow dev`，会得到另一个项目、会话 ID 和 Web 链接。通过各自的会话 ID 进入对应 shell。同一个 Project 目录同一时间只能被一个 dev 打开。

## 7. 下一步交付

本地播放器、声音、重新打开（以及你加的改名工具）都通过后，按[验收与发布](test-publish.md)执行 `pack`、`publish` 和云端使用验证。需要新增业务工具或卡片时，继续读 [SDK](spec-and-sdk.md) 和 [MCP Apps](mcp-apps.md)。
