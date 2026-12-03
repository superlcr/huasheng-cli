# Agent 插件与 MCP

**简体中文** · [English](agents.md)

本页说明如何把 hs 接入 AI 客户端或编程助手。请先安装 hs 并运行 `hs auth login`，见[主 README](../README.zh.md)。
客户端在需要花生时会自己启动 `hs mcp serve`，你不需要常驻运行这条命令。客户端与 CLI 共用同一份登录态。

能用终端的助手也可以直接运行 `hs` 命令。但请改用 MCP：每条命令都按风险经三个入口之一交给助手，
你的客户端可以让只读操作直接通过，而在花积分、公开发布或删除之前先问你。

## 选插件还是只接 MCP

| | 插件 | 只接 MCP |
| :--- | :--- | :--- |
| 包含什么 | hs MCP server，以及四个技能：`make-video`、`use-flow`、`flow-development`（附带 Flow 开发指南与 SDK 手册）和 `upgrade` | hs MCP server。同样的指南可以通过 `hs_help` 读取 |
| 客户端 | Claude Code、Codex | 任何能运行本地 stdio MCP server 的客户端 |
| 适合 | 开发 Flow，以及需要分步指引的助手 | 制作和修改视频，以及不支持插件的客户端 |

同一个客户端里二选一。两种都装，助手会看到两组相同的花生工具。

插件从 `PATH` 上启动 `hs`。客户端找不到它时，先重启客户端（安装 hs 之前就打开的应用看不到新的 `PATH`），
或者改用只接 MCP、填完整路径：macOS 和 Linux 是 `~/.hs/bin/hs`，Windows 是 `%USERPROFILE%\.hs\bin\hs.exe`。
从 0.6.x 用 `hs upgrade` 升上来的，下次升级前 hs 仍在 `~/.local/bin/hs`。`which hs`（Windows 用 `where hs`）会输出实际路径。不要把个人的绝对路径提交进项目配置。

这些步骤配置的是你电脑上的助手。在花生上运行的 Flow，其创作工具由 Flow Runtime 提供，不需要为 Flow 本身做任何配置。

## Claude Code

### 插件

这个 GitHub 仓库本身就是一个 Claude Code 插件 marketplace：

```bash
claude plugin marketplace add superlcr/huasheng-cli
claude plugin install huasheng@huasheng
claude plugin list
```

开一个新会话，运行 `/huasheng:make-video`、`/huasheng:use-flow`、`/huasheng:flow-development` 或
`/huasheng:upgrade`，或者直接描述需求。参见 [Claude Code 插件文档](https://code.claude.com/docs/en/plugin-marketplaces)。

### 只接 MCP

```bash
claude mcp add --scope user huasheng -- hs mcp serve
claude mcp list
```

开一个新会话，输入 `/mcp` 查看连接。

## Codex

### 插件

这个仓库同时也是一个 Codex 插件 marketplace：

```bash
codex plugin marketplace add superlcr/huasheng-cli
codex plugin add huasheng@huasheng
codex plugin list
```

开一个新会话，使用其中一个技能或直接描述需求。如果你的 Codex 没有 `codex plugin` 命令，改用只接 MCP。

### 只接 MCP

```bash
codex mcp add huasheng -- hs mcp serve
codex mcp list
```

ChatGPT Desktop 与 Codex CLI 共用 `~/.codex/config.toml`，在其中一个里添加的 MCP server，另一个也能看到。
想在 ChatGPT Desktop 里添加，按 [README 里的步骤](../README.zh.md#chatgpt-desktop-app)操作。
参见 [OpenAI MCP 文档](https://developers.openai.com/codex/mcp)。

## Cursor

在 `~/.cursor/mcp.json`（所有项目）或某个项目的 `.cursor/mcp.json` 的 `mcpServers` 下加入 `huasheng`，
保留已有的其他服务：

```json
{
  "mcpServers": {
    "huasheng": {
      "command": "hs",
      "args": ["mcp", "serve"]
    }
  }
}
```

打开 Cursor 的 MCP 设置，启用 `huasheng`，确认能列出它的工具。参见 [Cursor MCP 文档](https://cursor.com/docs/context/mcp)。

## VS Code 与 GitHub Copilot

```bash
code --add-mcp '{"name":"huasheng","type":"stdio","command":"hs","args":["mcp","serve"]}'
```

也可以在命令面板运行 **MCP: Open User Configuration**，在 `servers` 下加入：

```json
{
  "servers": {
    "huasheng": {
      "type": "stdio",
      "command": "hs",
      "args": ["mcp", "serve"]
    }
  }
}
```

接受信任提示后，在 agent 会话里检查花生工具。参见 [VS Code MCP 配置参考](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)。

## Claude Desktop 与其他 stdio 客户端

**Claude Desktop**：下载 [huasheng.mcpb](https://github.com/superlcr/huasheng-cli/releases/latest/download/huasheng.mcpb)，
打开后选择安装。Claude Desktop 不读 shell 的 `PATH`，所以扩展会要你填 `hs` 的完整路径：`~/.hs/bin/hs`，
Windows 为 `%USERPROFILE%\.hs\bin\hs.exe`（从 0.6.x 用 `hs upgrade` 升上来的，下次升级前是 `~/.local/bin/hs`；`which hs` 会输出它）。如果 Claude Desktop 提示扩展未签名，选择继续。

**其他客户端**：能启动本地 stdio server 的客户端都能运行 hs。命令填 `hs`（或它的完整路径），参数填 `mcp` 和 `serve`。
接受 `mcpServers` JSON 的客户端，可以直接使用 Cursor 一节的那段配置。

`hs mcp serve` 是本地进程，不是 HTTP 地址。只接受远程 HTTP MCP server 的在线产品无法连接它。

## 检查连接

1. 客户端显示 `huasheng` 已连接：`claude mcp list`、`codex mcp list`、Claude Code 里的 `/mcp`，或客户端的 MCP 设置。
2. 工具调用能成功。对助手说：

   > 调用 hs_help，告诉我它报告的 hs_version。

   它应当与你在终端运行 `hs --version` 输出的版本一致。
3. 如果工具报 `NO_CREDENTIAL`，让助手帮你登录（它会调用 `hs_login`，给你一个在浏览器里授权的链接），
   或者在终端运行 `hs auth login` 后再问一次。未登录时 server 照样能启动，所以连接本身看起来可能是正常的。

## 工具

每条 hs 命令都按它能做什么，经三个入口之一运行。助手传入命令和参数，例如 `command: "clip edit"`、
`argv: ["--pid", "123456789012345", "3", "--text", "..."]`。送错入口的命令会被拒绝，并点名该用哪个，什么都不会运行。

| 工具 | 运行什么 | 是否要你同意 |
| :--- | :--- | :--- |
| `hs_read` | 什么都不改的命令：状态、列表、等待、`--estimate` 报价、`upgrade --check` | 不需要；可以设为自动批准 |
| `hs_write` | 可撤销的修改和本机工作：建视频、回答、改分镜和风格、导出、`flow init`、`flow dev`、`flow pack`、`flow shell` | 在你交代的任务范围内 |
| `hs_commit` | 花报价内的积分、公开发布、永久删除或替换 hs 的命令：确认分镜方案、生成 AI 视频、投稿、删除、优先处理、`flow publish`、`upgrade` | 每次都需要。助手会先用 `--estimate` 报价 |
| `hs_help` | 某条命令的参数、由哪个入口运行，以及指南（`video`、`flow-use`、`flow-dev`、`sdk`、`upgrade`、`errors`）；报告 `hs_version` | 不需要 |
| `hs_job` | 跟进或停止以 job 形式返回的耗时 `hs_write` / `hs_commit` 调用 | 不需要 |
| `hs_login` | 通过浏览器登录 | 你在 B 站页面上授权 |

能渲染 MCP Apps 的客户端（ChatGPT Desktop、Claude Desktop）还有三张卡片：`hs_open_workbench`（手动编辑视频）、
`hs_preview_timeline`（看时间线）和 `hs_choose_footage`（自己给某一镜挑画面）。在卡片里点按钮就是你本人的操作。

`hs_commit` 标为 destructive，会确认 destructive 工具的客户端每次调用前都会问你；hs 自己从不弹确认。
有些 `hs_write` 的工作按花生实际做的量计费，事前报不了价，例如对话里的一次请求；实际花了多少看 `hs account bill`。
命令发起的云端工作（导出、AI 视频、Flow 后台任务）是任务（task）：助手用 `hs_read` 运行 `task wait <task>` 跟进，而不是用 `hs_job`。

### 只自动批准读操作

让 `hs_read` 不经询问直接运行，可以在每次查状态时省一次点击，而且它什么都不改。`hs_write` 和 `hs_commit`
保持询问，至少保持 `hs_commit` 询问。

- **Claude Code：** 把这个工具加进 `~/.claude/settings.json` 的 `permissions.allow`。MCP server 以 `huasheng`
  添加时，名字是 `mcp__huasheng__hs_read`；`/permissions` 会显示准确的名字，来自插件的 server 名字不同。

  ```json
  { "permissions": { "allow": ["mcp__huasheng__hs_read"] } }
  ```

- **Codex 与 ChatGPT Desktop：** 在 `~/.codex/config.toml` 里为单个工具设置批准方式
  （[Codex 配置](https://github.com/openai/codex/blob/main/docs/config.md)）：

  ```toml
  [mcp_servers.huasheng.tools.hs_read]
  approval_mode = "approve"
  ```

- **VS Code、Cursor 和其他客户端：** 客户端询问是否运行 `hs_read` 时，选择只针对这个工具的「总是允许」。
  不要允许这个 server 的全部工具。

## 让 Agent 开始工作

### 做一个视频

> 用 hs 做一个 30 秒的视频，讲天空为什么是蓝色的。确认任何东西之前先给我看分镜方案和价格，最后给我项目链接。

插件的 [make-video 技能](../skills/make-video/SKILL.md)带助手走完标准编辑器的流程；只接 MCP 的客户端用
`hs_help` 和 `topic: "video"` 读取同样的循环。

### 开发 Flow

先读 [Flow](flows.zh.md)。插件在 [flow-development 技能](../skills/flow-development/SKILL.md)里带着开发指南和 SDK 手册。
只接 MCP 的客户端用 `hs_help` 读取同样的内容（先 `topic: "flow-dev"`，再 `topic: "sdk"`）。
工程建好之后，以该工程实际安装的 SDK 文档和类型为准。

可以把下面这段需求交给助手：

> 用 hs 帮我开发一个 Flow。先调用 hs_help（topic flow-dev）读取 Flow 指南，再读取工程里实际安装的 SDK 文档。
> 在我指定的目录里编辑源码，通过 hs 管理本地开发会话。把当前会话的网页链接、shell 会话 ID，
> 以及 plugin、project、user 目录告诉我，并运行工程自己的类型检查和测试。先不要发布。

### 使用已发布的 Flow

> 用 hs 列出可用的 Flow，展示作者和说明，帮我挑一个适合这个需求的。然后按我确认的文案创建视频。
> 告诉我你实际执行了哪些操作，并给我项目链接。

[use-flow 技能](../skills/use-flow/SKILL.md)负责这件事；只接 MCP 的客户端用 `hs_help` 和 `topic: "flow-use"`。

本地 dev 会话 ID 不是云端项目 ID，助手也不应猜测「最新的」会话。源码用客户端自己的文件工具修改；
依赖安装和测试经 `flow shell` 在 Flow 的容器里执行。发布、删除和制作视频会改变远端状态或扣花生米，助手应只在你交代的任务范围内操作。

## 保持最新

hs 每小时至多检查一次有没有新版。有新版时，终端在命令结束后提示一行，`--json` 结果带 `update: {latest, command}`，
MCP server 会在工具结果上附一句说明，请助手告诉你并提出替你更新。助手用 `hs_read` 运行 `upgrade --check` 检查；
经你同意，用 `hs_commit` 运行 `upgrade` 安装。结果里 `ran: false` 的（`npx`、项目的 `node_modules` 或 Windows），
它会把要运行的命令交给你。插件的 [upgrade 技能](../skills/upgrade/SKILL.md)带助手走完这些步骤。升级 hs 和插件见[升级](upgrading.zh.md)。

升级 hs 之后要重连 MCP server；在那之前客户端跑的仍是旧版本：

| 客户端 | 怎么重连 |
| :--- | :--- |
| Claude Code | 输入 `/mcp`，选 huasheng → Reconnect；或开一个新会话 |
| Codex、ChatGPT Desktop | 重启客户端 |
| Cursor、VS Code | 在 MCP 设置里把 `huasheng` 关掉再打开，或重启客户端 |
| Claude Desktop | 退出后重新打开 |

然后让助手调用 `hs_help`，确认 `hs_version` 已是新版本。

升级 hs 不会改动已安装的插件，客户端保留着自己那份技能副本。请一并刷新插件，然后开新会话：

```bash
# Claude Code
claude plugin marketplace update huasheng
claude plugin update huasheng@huasheng

# Codex
codex plugin marketplace upgrade huasheng
codex plugin remove huasheng@huasheng
codex plugin add huasheng@huasheng
```

升级 hs 也不会改动任何 Flow 工程。在每个还要继续开发的 Flow 里运行 `hs flow upgrade --check`，见[升级](upgrading.zh.md)。
