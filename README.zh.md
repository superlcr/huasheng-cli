<div align="center">

# hs · 花生命令行

**从一句话到一条可投稿的成片**

[![Release](https://img.shields.io/github/v/release/superlcr/huasheng-cli?style=flat-square&color=00a1d6)](https://github.com/superlcr/huasheng-cli/releases/latest)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-lightgrey?style=flat-square)](https://github.com/superlcr/huasheng-cli/releases/latest)

**简体中文** · [English](README.md)

</div>

---

`hs` 把[花生](https://www.huasheng.cn)的视频创作能力做成了命令行:给一句话或一份文稿,
它替你完成选题、分镜、配音、素材、合成,产出一条可以直接导出或投稿的视频。
中途每一步都能介入修改。

**单文件二进制,下载即用**,不需要 Node、Python 或任何运行时。
每条命令都支持 `--json`,为脚本与 AI 客户端设计。

`hs` 把[花生](https://www.huasheng.cn)的视频生产流水线带到命令行。

| | 标准视频 | Flow 视频 |
|---|---|---|
| **是什么** | 花生内置的分镜编辑器 | 发布到花生的可复用工作流，自带专属 Agent 和工具 |
| **输入** | 一句话、一份脚本、或一段音频 | 把脚本交给 Flow，由 Flow 决定怎么做 |
| **交互** | 确认分镜方案，按需逐镜调整 | 在会话里回复，根据 Flow 的提问跟进 |
| **命令** | `hs make --script "..."` | `hs make --flow <id> --script "..."` |

两条路都只需要安装一次 hs、登录一次，再按需接入 AI 客户端。


## 第一步:安装并登录

无论之后使用哪种客户端,这一步都只做一次。

### 安装

三种方式随便挑,装到的是同一个二进制。

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.sh | sh
```

**Windows**,在 PowerShell 中执行:

```powershell
irm https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.ps1 | iex
```

以上两个安装脚本都会下载对应平台的包、**校验 SHA256**,装进 hs 自己的目录 `~/.hs/bin`。
macOS / Linux 另建 `~/.local/bin/hs` 软链指向它(那里原有的文件先挪进 `~/.hs/backups`),不改 shell 配置;
Windows 把 `~/.hs\bin` 加入用户 PATH 和当前会话。都不需要管理员权限。

**用 npm**,如果你本来就在 Node 生态里,或者只想先试试:

```bash
npx @superlcr/hs --help
npm install -g @superlcr/hs    # 装完命令仍然叫 hs
```

npm 包里只有一个很小的启动器,对应平台的二进制作为可选依赖装进来 ——
安装时不下载、不编译。

<details>
<summary>不使用安装脚本:手动下载</summary>

<br>

从 [Releases](https://github.com/superlcr/huasheng-cli/releases/latest) 下载对应平台的包,
解压后把可执行文件放进 `PATH` 中的任意目录:

| 平台 | 文件 |
| :--- | :--- |
| macOS · Apple Silicon | `hs-darwin-arm64.tar.gz` |
| macOS · Intel | `hs-darwin-x64.tar.gz` |
| Linux · x64 | `hs-linux-x64.tar.gz` |
| Windows · x64 | `hs-windows-x64.zip` |

每个 release 都附有 `SHA256SUMS`,**建议核对**:

```bash
shasum -a 256 -c SHA256SUMS
```

> 两个 macOS 包均经 Apple 签名与公证(Developer ID Application)。
> Windows 包未签名,首次运行可能出现 SmartScreen 提示,选择「更多信息 → 仍要运行」。

</details>

### 登录

新开一个终端,登录并确认能读到花生米余额:

```bash
hs auth login
hs account
```

CLI 和所有 AI 客户端共用 `~/.hs/credentials.json`,不需要分别登录。

这台机器没有浏览器(SSH、云主机、容器)?跑 `hs auth login --no-browser`,在任意设备上打开它打印的地址并授权,
再把浏览器最后跳到的地址粘回来(以 `http://127.0.0.1` 开头、页面打不开,这是正常的)。


## 第二步:选一种用法

两种用法使用同一个 `hs` 和同一份登录态,挑一个,或者都用。

### 用法一:直接使用 hs CLI

适合自己敲命令、写脚本或跑批量任务。`hs make` 可以从一句话或一份文稿开始,
自动完成创作、等待成片并下载。

用一句话生成视频:

```bash
hs make --script "介绍杭州西湖的三个冷知识" --out ./out.mp4
```

指定 MG 风格:

```bash
hs make --script "用 30 秒解释宋代点茶" --mode mg --out ./tea.mp4
```

从文件读取长文稿:

```bash
hs make --script @script.txt --out ./video.mp4
```

或者用自己录的口播开始 —— 本机文件或公网地址都行:

```bash
hs make --audio ./口播.m4a --out ./video.mp4
hs make --audio ./口播.m4a --transcript @逐字稿.txt --out ./video.mp4   # 有逐字稿就加上
```

花生会保留你的声音,按它去配画面。逐字稿可选,不给就由花生自己转写。支持
mp3、wav、flac、mp4、m4a;上传由 `hs` 自己完成,不需要、也不会要求你提供任何内部存储地址。

`hs make` 会替你确认分镜方案 —— 那一步扣花生米,它会打印出扣了多少。想先看方案和报价再决定,
用分步命令:`hs project create`、`hs wait`,然后先 `hs plan confirm --estimate` 再 `hs plan confirm`。
花钱的命令都接受 `--estimate`,实际花了多少看 `hs account bill`。
更多参数、分步修改、续跑和导出方法见[hs CLI 使用指南](docs/cli.zh.md),
JSON、退出码和批量任务见[脚本与自动化](docs/automation.zh.md)。

### 用法二:通过 MCP 在 AI 客户端中使用

`hs` 内置 MCP server。任何支持本地 STDIO MCP 的 AI 客户端,都可以通过下面的配置启动它:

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

能用终端的 AI 客户端也可以直接运行 `hs` 命令,但更推荐走 MCP:每条命令都按风险经三个工具之一交给助手,
客户端可以在花积分、公开发布或删除之前先问你。

这段配置的含义只有一件事:需要使用花生时,客户端运行 `hs mcp serve`。
不需要单独安装 hs MCP,也不要自己常驻运行这条命令。如果客户端提示找不到 `hs`,
把 `command` 换成 `which hs`(Windows 用 `where hs`)输出的完整路径。

下面是四个常见客户端的具体配置方法。使用其他 MCP 客户端时,把上面的同一组
`command` 和 `args` 填入它的 MCP server 设置即可。

#### ChatGPT Desktop App

1. 打开 **Settings → MCP servers → Add server**
2. 名称填 `huasheng`,类型选 **STDIO**
3. Command 填 `hs` 的完整路径,Arguments 依次填 `mcp`、`serve`
4. 保存并重启,然后输入 `/mcp` 确认 `huasheng` 已连接

ChatGPT Desktop 会显示时间轴、预览、素材选择和导出等交互卡片。它与 Codex CLI
共用 `~/.codex/config.toml`,所以在这里配置后 Codex CLI 也能直接使用。

#### Claude Desktop App

1. 下载 **[huasheng.mcpb](https://github.com/superlcr/huasheng-cli/releases/latest/download/huasheng.mcpb)**
2. 双击打开,在 Claude Desktop 中点「安装」
3. 确认 `hs` 的路径;默认是 `~/.hs/bin/hs`,Windows 上请改成 `%USERPROFILE%\.hs\bin\hs.exe`

如果改过安装位置,或从 0.6.x 用 `hs upgrade` 升上来(hs 在下次升级前仍在 `~/.local/bin/hs`),
填入 `which hs`(Windows 用 `where hs`)输出的完整路径。
首次安装提示扩展未签名时,选择继续。Claude Desktop 同样会显示交互卡片。

#### Codex CLI

```bash
codex mcp add huasheng -- hs mcp serve
codex mcp list
```

如果已经在 ChatGPT Desktop 中添加过 `huasheng`,无需重复执行。两者共享
`~/.codex/config.toml`。[OpenAI MCP 文档](https://developers.openai.com/codex/mcp)

#### Claude Code CLI

```bash
claude mcp add --scope user huasheng -- hs mcp serve
claude mcp list
```

这两条都在你刚刚登录过的那个终端里跑,所以直接写 `hs` 就能找到;万一找不到,换成 `which hs`
(Windows 用 `where hs`)输出的完整路径。Codex CLI 与 Claude Code 使用完整文字结果,
不显示桌面客户端的交互卡片。

#### 直接聊天使用

配置完成后,在 AI 客户端里直接说:

> 用花生做一条 30 秒的视频,讲讲为什么天是蓝的

也可以查看和继续修改已有项目:

> 列出我最近的花生项目

> 把第 2 个分镜的口播改短一点

> 给第 3 个分镜换一个更有科技感的画面

> 第 2 个分镜用我自己的文件 ./b-roll.mp4

> 换一个更温暖的旁白音色,先告诉我要多少花生米

助手通过三个工具运行 hs 命令。`hs_read` 什么都不改(状态、列表、等待、报价),可以设为自动批准。
`hs_write` 做可撤销的修改,例如改一个分镜。`hs_commit` 花报价内的花生米、公开发布或永久删除,例如确认分镜方案、
投稿、删项目;助手会先用 `--estimate` 报价,每次都要你同意。`hs_commit` 标为 destructive,会对这类工具做确认的客户端
会先问你;`hs` 自己不弹确认。`hs_help`、`hs_job`、`hs_login` 负责用法、耗时任务和登录。完整表格以及怎样只自动批准
`hs_read`,见 [Agent 插件与 MCP](docs/agents.zh.md)。

## Flow

Flow 是发布到花生的可复用视频工作流,带自己的 agent 和工具。浏览已发布的 Flow,用其中一个做视频:

```bash
hs flow ls
hs make --flow 123 --script "介绍宇宙的小视频" --out ./video.mp4
```

在 AI 客户端里可以说:「列出可用的花生 Flow,挑一个合适的做这条视频。」
想开发并发布自己的 Flow,见 [Flow](docs/flows.zh.md);编程助手请安装 [Agent 插件](docs/agents.zh.md)。

## 更多文档

- [hs CLI 使用指南](docs/cli.zh.md):分步创作、项目状态与完整命令表
- [脚本与自动化](docs/automation.zh.md):`--json`、退出码、批处理与 ID
- [Flow](docs/flows.zh.md):用已发布的 Flow 做视频,以及开发并发布自己的 Flow
- [Agent 插件与 MCP](docs/agents.zh.md):各客户端接入、检查连接与提示词
- [升级](docs/upgrading.zh.md):hs、插件与 MCP 连接,以及每个 Flow 的 SDK 与 Runtime
- [登录、隐私与系统要求](docs/security.zh.md):凭据、联网范围和支持平台

## 安全边界

- CLI 与所有 AI 客户端共用一份本机登录凭据;`hs` 不接触你的 B 站密码。
- 确认分镜方案会扣花生米,投稿会发到公网。生产后换音色、往素材库加素材同样扣花生米,扣了不退。`hs` 做命令说的事、做完报花了多少;要不要先问一声,由你、你的脚本或你的 AI 客户端决定。
- 文稿、口播音频和素材会上传到花生用于生成视频;`hs` 没有独立遥测或后台自动更新。唯一的额外连接是每小时至多一次
  向 GitHub 和 npm(registry.npmjs.org、registry.npmmirror.com)查最新版本号,只带 hs 自己的版本、可以关掉。

## 升级

```bash
hs upgrade
```

安装器装的会下载最新版、校验 SHA256 后替换;npm 装的会执行 `npm i -g @superlcr/hs@latest`。`hs` 从不自己下载或替换自己。
每小时至多一次它会向 GitHub 和 npm 问一下最新版本号,你的版本旧了就提示一句;`HS_NO_UPDATE_CHECK=1` 可以关掉。
`hs upgrade --check` 只报告版本。通过 MCP 接入的 AI 客户端也可以经你同意后替你运行升级(`hs_commit` 运行 `upgrade`)。

用 `hs mcp serve` 的 AI 客户端会一直跑着旧进程,直到它自己重启。升级后在 Claude Code 或 Codex 里开一个新会话,
Claude Desktop 则退出重开;在那之前客户端用的还是旧版本。客户端运行中升级在各平台都是安全的。
升级 hs 不会改动任何 Flow 工程;Flow 与 Agent 插件的升级见[升级](docs/upgrading.zh.md)。

## 反馈

使用中遇到问题,欢迎提交 [issue](https://github.com/superlcr/huasheng-cli/issues)。
请附上 `hs --version` 的输出 —— 它包含 commit 与构建时间,是定位问题的关键线索。
