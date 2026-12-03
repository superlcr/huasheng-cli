# Agent 插件与 MCP

各客户端的完整接法、检查连接和只自动批准读操作的设置，见公开文档 [Agent 插件与 MCP](https://github.com/superlcr/huasheng-cli/blob/main/docs/agents.zh.md)（[English](https://github.com/superlcr/huasheng-cli/blob/main/docs/agents.md)）。本页只列 Flow 开发需要的要点。

先安装 hs 并运行 `hs auth login`。客户端在需要时自己启动 `hs mcp serve`，与 CLI 共用同一份登录态。**同一个客户端里插件和只接 MCP 二选一**，两种都装会出现两组相同的花生工具。

## 插件

GitHub 仓库 `superlcr/huasheng-cli` 本身就是插件 marketplace，插件含 hs MCP 和 `flow-development` 等四个技能：

```sh
claude plugin marketplace add superlcr/huasheng-cli
claude plugin install huasheng@huasheng

codex plugin marketplace add superlcr/huasheng-cli
codex plugin add huasheng@huasheng
```

开新会话，调用 `/huasheng:flow-development`，或直接描述要开发的 Flow。

## 只接 MCP

```sh
claude mcp add --scope user huasheng -- hs mcp serve
codex mcp add huasheng -- hs mcp serve
```

其他支持本地 stdio 的客户端：命令填 `hs`（或完整路径），参数填 `mcp` 和 `serve`。客户端找不到 `hs` 时填完整路径：macOS 和 Linux 是 `~/.hs/bin/hs`，Windows 是 `%USERPROFILE%\.hs\bin\hs.exe`。从 0.6.x 用 `hs upgrade` 升上来的，hs 暂时仍在 `~/.local/bin/hs`；`which hs`（Windows 用 `where hs`）会输出实际路径。不要把个人绝对路径提交进项目配置。

接好后让 AI 实际调用一次 `hs_help`，核对它报告的 `hs_version` 与终端 `hs --version` 一致。

## 工具

| 工具 | 用途 |
| --- | --- |
| `hs_help` | 命令用法、由哪个入口运行，以及指南（`flow-dev`、`sdk` 等）；报告 `hs_version` |
| `hs_read` | 什么都不改的命令，可设为免确认 |
| `hs_write` | 可撤销的修改与本机开发（含 `flow init`、`flow dev`、`flow pack`、`flow shell`）；耗时操作返回 job |
| `hs_commit` | 花积分、公开发布、永久删除与升级（含 `flow publish`、`upgrade`），每次须先征得你同意 |
| `hs_job` | 跟进或停止本连接返回的 job |
| `hs_login` | 通过浏览器登录 |

## 让 Agent 正确开始

第一次开发先读 [从零开发 Flow](tutorial.md)，再读 [SDK 作者手册](sdk/DEVELOPMENT.md)（[English](sdk/DEVELOPMENT.en.md)）；完整字段与协议见 [SDK 参考](sdk/PLUGIN-SPEC.md)。只接 MCP 时用 `hs_help` 读取同样的内容（先 `topic: "flow-dev"`，再 `topic: "sdk"`）。工程建好后，以工程实际安装的 SDK 文档与类型为准。

本地 dev 会话 ID 不是云端项目 ID，不要猜“最新”会话。源码用客户端自己的文件工具修改，依赖安装与测试经 `flow shell` 在 Flow 容器里执行。发布、删除和制作视频会改变远端状态或消耗积分，Agent 只在你交代的范围内操作。

## 升级之后

升级 hs 后要重连 MCP（Claude Code 用 `/mcp` 重连或开新会话，其他客户端重启连接），并刷新已安装的插件；每个还要继续开发的 Flow 工程运行 `hs flow upgrade --check`。详见 [升级 hs 与 Flow 工程](https://github.com/superlcr/huasheng-cli/blob/main/docs/upgrading.zh.md)。
