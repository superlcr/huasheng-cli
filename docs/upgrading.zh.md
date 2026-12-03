# 升级 hs 与 Flow 工程

**简体中文** · [English](upgrading.md)

最快的做法：把[下面这段话](#直接交给-ai)发给已接入 hs 的 AI 客户端（Claude Code、Codex 等，见
[Agent 插件与 MCP](agents.zh.md)）。它经你同意后升级 hs，再检查并适配你的每个 Flow，在浏览器里验证。
本页其余部分说明每一步在做什么、失败了怎么办。

## 三样东西，分开升级

| 东西 | 是什么 | 怎么升级 | 影响谁 |
| :--- | :--- | :--- | :--- |
| **hs** | 本机的 CLI 和 MCP server | `hs upgrade` | 这台电脑上的一切 |
| **插件或 MCP 连接** | AI 客户端运行的进程，以及它保存的插件副本 | 重连 MCP server；刷新已安装的插件 | 那个客户端 |
| **Flow 的 SDK 与 Runtime** | 工程 `package.json` 里的 `huasheng-flow-sdk`，以及 `flow.runtime.json` 锁定的 Runtime 镜像 | 在该工程里运行 `hs flow upgrade` | 只有这一个工程 |

升级 hs **不会**改动已有工程。每个 Flow 继续使用自己锁定的 SDK 和 Runtime，直到你在那个工程里运行
`hs flow upgrade`，所以新旧 Flow 可以在同一台电脑上同时开发。

## 什么时候升级

hs 每小时至多检查一次有没有新版：向 GitHub 和 npm 查询最新版本号，只发送自己的版本，不安装任何东西。你的版本旧了时：

| 在哪里 | 你会看到 |
| :--- | :--- |
| 终端 | 每条命令结束后一行 `Update recommended: hs X is available ...` |
| 读 stderr 的脚本和 agent | 同一行，每 4 小时至多一次 |
| `--json` 输出 | `update: {latest, command}` 字段 |
| 通过 MCP 使用的 AI 客户端 | 工具结果上附一句说明，请助手告诉你并提出替你更新 |

设置 `HS_NO_UPDATE_CHECK=1` 可以关掉检查。

以下情况该升级：

- **hs 提示有新版**。先升级 hs，再在每个 Flow 里运行 `hs flow upgrade --check`，看它要不要跟着升。
- **`hs flow dev` 报 `FLOW_RUNTIME_UPGRADE_REQUIRED`**。工程的 Runtime 太旧，花生网页已经不能用它。
  要继续用 dev 就得升级这个工程；`pack` 和 `publish` 用当前锁定仍可运行。
- **dev 页面能打开，但对话一直没有回应**。多半也是 Runtime 太旧。当前版本的 hs 会对此报 `FLOW_RUNTIME_UPGRADE_REQUIRED`。
- **想用新的 SDK 能力，或迁移说明里提到了你用的接口**。运行 `hs flow upgrade --check`。

## 直接交给 AI

接入 hs 的 AI 客户端能完成所有步骤，包括经你同意后升级 hs。把这段话发给它：

> 帮我把 hs 和我的 Flow 都更新到最新。
> 1. 用 hs_read 运行命令 `upgrade --check`，告诉我已安装的和最新的 hs 版本。
>    如果有新版 hs，先征求我同意；我同意后，用 hs_commit 运行命令 `upgrade`，并用 hs_job 跟进这个任务。
>    结果里 ran:false 的，把它给出的命令交给我自己运行。然后请我重连 hs 的 MCP server，调用 hs_help，
>    确认 hs_version 已经变了；没变就请我再重连一次。
> 2. 对我的每个 Flow 工程（`<每个工程的绝对路径>`），在该目录用 hs_read 运行 `flow upgrade --check`，
>    告诉我要升到的版本、哪些步骤需要改代码，以及对应的迁移说明。
> 3. 需要改代码的，先在源码里搜出旧接口，按迁移说明改好（例如 SDK 0.6.10 删除了 `ffmpeg()` 和 `htmlToVideo()`，
>    插件代码改为运行镜像自带的 `ffmpeg`、`html-to-video` 命令）。改完给我看；我提交后，停掉这个工程的 dev 会话，
>    再用 hs_write 运行 `flow upgrade`。构建或类型检查失败的，按报错和迁移说明继续改，直到升级成功。
>    不要为了通过检查而删功能或放宽类型。
> 4. 升级后启动 `flow dev`，把网页链接给我，在页面上跑一次对话验证；然后运行 `flow pack`。
>    告诉我哪些已经验证过、哪些还需要我在浏览器里看。
> 5. 除非我明确要求，不要发布新版本。

装了 hs 插件时，[upgrade 技能](../skills/upgrade/SKILL.md)会给助手同样的步骤。hs 升级之后要重连 MCP server；在那之前客户端跑的仍是旧版本。各客户端怎么重连见
[重连表](agents.zh.md#保持最新)。如果在 Claude Code 或 Codex 里装了 hs 插件，也要一并刷新（同一节），
否则助手会继续按旧的技能说明工作。

## 自己动手

### 1. 升级 hs

```bash
hs --version     # 当前版本
hs upgrade
hs --version     # 核对
```

`hs upgrade` 做什么取决于你怎么装的 hs：

| 安装方式 | `hs upgrade` 做什么 |
| :--- | :--- |
| `install.sh` 或下载的安装包（macOS、Linux） | 下载最新版和它的 `SHA256SUMS`，校验后先试跑新文件，再替换 |
| `npm`、`pnpm` 或 `bun` 全局安装 | 运行 `npm i -g @superlcr/hs@latest`（或 pnpm / bun 的等价命令） |
| `npx`，或某个项目的 `node_modules` | 打印要在那里运行的命令 |
| `install.ps1`（Windows） | 打印 PowerShell 安装命令，由你运行 |

任何一步失败，`hs upgrade` 都会报 `UPGRADE_FAILED`，当前的 hs 保持不变。如果 hs 所在目录你没有写权限，
用 `sudo` 运行，或用安装脚本重装（它装到 `~/.hs/bin`）。

升级之后：正在运行的 `hs flow dev` 按 Ctrl-C 停掉，用新版 hs 重新启动；在 AI 客户端里重连 hs 的 MCP server。

#### 从 0.6.x 升级

从 0.7.0 起，安装脚本把 hs 装到 `~/.hs/bin`。

- **macOS 与 Linux：** 从 0.6.x 运行 `hs upgrade` 后，hs 仍在 `~/.local/bin/hs`，照常可用；下一次 `hs upgrade`
  时移到 `~/.hs/bin`（`~/.local/bin/hs` 改为指向它的链接），重新运行一次安装脚本则立即移过去。`which hs` 显示实际路径。
- **Windows：** 安装器会删除原来 `%LOCALAPPDATA%\Programs\hs` 里的 hs 和它的 PATH 条目。用这个路径配置过的
  AI 客户端（Claude Desktop 扩展、MCP 配置）要改成 `%USERPROFILE%\.hs\bin\hs.exe`。

### 2. 检查每个工程

在 Flow 目录里运行（只读，不启动引擎，不改任何文件）：

```bash
hs flow upgrade --check
hs flow upgrade --check --json     # 给脚本和 AI 客户端读
```

它会列出当前锁定、这版 hs 推荐的 SDK 与 Runtime、中间每一版改了什么、哪几版改了 SDK 接口
（标注 “code may need edits”）、当前锁定还能不能跑 dev，以及下一步命令。

JSON 字段：`current`、`target`、`up_to_date`、`breaking`（有步骤需要改代码）、
`steps[]`（`sdk_version`、`runtime_version`、`breaking`、`summary`，以及迁移说明 `migration.zh` / `migration.en`）、
`dev_supported`、`next_command`。

### 3. 改代码（只有改了 SDK 接口的版本需要）

升级前先在源码里搜旧接口，按 [SDK 迁移说明](../skills/flow-development/references/sdk/MIGRATION-0.6.md)改好，
可以省掉一轮失败的升级。近几版需要注意：

| SDK | 改了什么 | 怎么改 |
| :--- | :--- | :--- |
| 0.6.10 | 删除 `ffmpeg()` 和 `htmlToVideo()`；模型不再有平台工具 `mcp__peanut_platform__ffmpeg` | 在插件代码里运行镜像自带的 `ffmpeg` / `ffprobe` / `html-to-video` 命令（见下方示例）；agent 和技能正文里写了那个工具名的，改成「在 Bash 里运行 ffmpeg」 |
| 0.6.9 | `onProgress` 参数改为 `ProgressReport`；不再导出 `GatewayProgress`、`META_TIMEOUT_MS`、`HUASHENG_MCP_SOCKET_ENV` | 用 `onProgress: (p) => reportProgress(ctx, p)`；工具超时改在 `.mcp.json` 的 server 上写 `timeout`（毫秒） |
| 0.6.8 | `imageGeneration` 的 `model` 改用网关模型名；自定义错误码必须 ≤ `-1000` | 换成 `doubao-seedream-5-0-260128` 等模型名；自己的错误码移到 `-1000` 以下 |
| 0.6.4 | `imageGeneration` / `videoGeneration` 新参数；`webSearch` 只搜网页；删除 `searchFootage` | 按迁移说明改参数；搜图用 `webImageSearch`；改用 `materialSearch` |

SDK 0.6.10 的替代写法（在插件进程里）：

```ts
// ffmpeg：使用沙箱自己的 CPU 和内存，可读写插件进程能访问的任何文件
const proc = Bun.spawn(['ffmpeg', '-y', '-i', 'in.mp4', 'out.webm'], { cwd: projectDir, stderr: 'pipe' })
if ((await proc.exited) !== 0) throw new Error(await new Response(proc.stderr).text())

// 录网页：stdout 是一个 JSON 对象，字段同原来 htmlToVideo 的返回值；失败时 ok 为 false、退出码非 0
const rec = Bun.spawn(['html-to-video', url, '--duration-ms', '8000', '--width', '1920', '--height', '1080'], { stdout: 'pipe' })
const result = JSON.parse(await new Response(rec.stdout).text())
if (!result.ok) throw new Error(result.error)
```

调用点很多时，可以写一个保留原函数签名的小模块，内部用这些命令实现，业务代码只改 import。
完整参数见 [SDK 规范](../skills/flow-development/references/sdk/PLUGIN-SPEC.md)。耗时的转码放到后台任务里做。

### 4. 升级工程

```bash
git status                       # 先提交或暂存手头的改动；升级要比对文件
hs flow upgrade                  # 采用这版 hs 推荐的 SDK 与 Runtime
hs flow upgrade --to 0.6.9       # 或指定一个这版 hs 提供的 SDK 版本
```

先停掉这个工程的所有 `hs flow dev` 会话。升级过程：

1. 把工程复制到临时目录，在副本里更换 SDK 与 Runtime 锁定；
2. 在新 Runtime 里安装依赖，运行 `flow.pack.json` 里的 `build`，做类型检查，并加载插件；
3. 全部成功后才替换工程的 `package.json`、`bun.lock` 和 `flow.runtime.json`（必要时写出 `flow.pack.json`）。
   任何一步失败，工程保持原样。

构建或类型检查失败时，报错会写明缺了哪个导出或哪个类型不对，最后提示运行 `hs flow upgrade --check`。
按那一步的迁移说明改好代码后再运行 `hs flow upgrade`。升级期间工程文件被改动会以 `FLOW_BUSY` 停下，重新运行即可。
`hs flow upgrade` 不会降级。

### 5. 验证并提交

```bash
hs flow dev                      # 用新 Runtime 开发，在页面上跑一次对话
hs flow pack                     # 检查打包
git add package.json bun.lock flow.runtime.json flow.pack.json && git commit
hs flow publish                  # 需要发布新版本时再运行
```

已经创建的云端项目继续使用创建时的 Flow 版本。发布新版本之后新建的项目才会用到它。

## 常见问题

| 现象 | 原因与做法 |
| :--- | :--- |
| `hs flow dev` 报 `FLOW_RUNTIME_UPGRADE_REQUIRED` | 工程的 Runtime 太旧。运行 `hs flow upgrade --check`，再 `hs flow upgrade` |
| dev 页面打开了，但对话一直没有回应 | Runtime 太旧。先 `hs upgrade`，再在工程里 `hs flow upgrade` |
| 升级报 `FLOW_BUILD_FAILED`，提到 `No matching export ... for import "ffmpeg"` 或 `"htmlToVideo"` | SDK 0.6.10 删除了这两个函数，见第 3 步。工程没有被改动 |
| 升级报其他类型错误 | 阅读 `hs flow upgrade --check` 标出的改了 SDK 接口的那几步的迁移说明，按报错位置修改 |
| `FLOW_SDK_INCOMPATIBLE` | `package.json` 或 `bun.lock` 与锁定不一致（手改过或合并冲突）。从版本控制恢复这些文件，或运行 `hs flow upgrade` |
| `--to` 报 `INVALID_INPUT` | 这版 hs 不提供那个 SDK 版本，报错里列出了可选版本。要更新的版本，先 `hs upgrade` |
| 升级 hs 后 dev 页面还是旧的 | 旧的 dev 进程还在运行。按 Ctrl-C，重新 `hs flow dev`，打开新输出的链接 |
| 助手报告的 `hs_version` 还是旧的 | 客户端没有重启 MCP server。重连它或重启客户端 |
| 助手按过时的 Flow 说明工作 | 已安装的插件还是旧技能。按 [Agent 插件与 MCP](agents.zh.md#保持最新) 刷新插件 |
| 助手升级 hs 返回 `ran: false` | hs 是用 `npx`、从项目的 `node_modules` 或在 Windows 上启动的，不能替换自己。自己运行结果里给出的命令（Windows 上是 PowerShell 安装命令），再重连 MCP server |
| `UPGRADE_FAILED` | 下载、校验、权限或包管理器出错，当前 hs 保持不变。看报错后重试；网络问题可稍后再试，或改用 npm 安装 |
