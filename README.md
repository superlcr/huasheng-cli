# ⚠️ This repository has been officially adopted and migrated

**hs CLI has been officially adopted by Huasheng and moved to the organization repository:**

➡️ **[huasheng-labs/huasheng-cli](https://github.com/huasheng-labs/huasheng-cli)**

**All future updates, releases, and support will be provided in the new repository.**

---

## Migration Guide

### New Installation

**Install Script (macOS, Linux, Windows/WSL):**
```bash
curl -fsSL https://raw.githubusercontent.com/huasheng-labs/huasheng-cli/main/install.sh | sh
```

**npm:**
```bash
npm install -g @huasheng-labs/hs
```

### Existing Users

If you installed hs before 2026-12-04, **your installation will not automatically upgrade to the new location**. The `hs upgrade` command checks this old repository and will continue to show v0.6.2 as the latest.

**To move to the new official releases**, reinstall using one of the commands above. Your credentials and projects are preserved.

---

## Why the Migration?

Huasheng has officially adopted the hs CLI project. The new repository under `huasheng-labs` represents the official, actively maintained version with ongoing development and support.

---

## About v0.6.2 (Last Release Here)

v0.6.2 (2026-11-03) is the final release in this repository. It remains fully functional and is the last version before Flows were introduced.

**New features since v0.6.2:**
- **Flow library** — Browse and use published video workflows (`hs flow ls`, `hs film --flow <id>`)
- Performance improvements and bug fixes

---

# ⚠️ 本仓库已被官方收录并迁移

**hs CLI 已被花生正式收录，并迁移至组织仓库：**

➡️ **[huasheng-labs/huasheng-cli](https://github.com/huasheng-labs/huasheng-cli)**

**后续所有更新、发布和支持均在新仓库提供。**

---

## 迁移指南

### 新用户安装

**安装脚本（macOS、Linux、Windows/WSL）：**
```bash
curl -fsSL https://raw.githubusercontent.com/huasheng-labs/huasheng-cli/main/install.sh | sh
```

**npm：**
```bash
npm install -g @huasheng-labs/hs
```

### 老用户升级

如果你在 2026-12-04 之前安装了 hs，**你的安装不会自动升级到新位置**。`hs upgrade` 命令检查的是本仓库，会继续显示 v0.6.2 为最新版本。

**要使用新的官方版本**，请用上述命令重新安装。你的登录凭据和项目会保留。

---

## 为什么迁移？

花生已正式收录 hs CLI 项目。`huasheng-labs` 下的新仓库代表官方、actively maintained 的版本，持续开发和支持。

---

## 关于 v0.6.2（本仓库最后版本）

v0.6.2 (2026-11-03) 是本仓库的最后一个版本，功能完整，是 Flow 功能引入前的最后版本。

**v0.6.2 之后的新功能：**
- **Flow 库** — 浏览和使用已发布的视频工作流（`hs flow ls`、`hs film --flow <id>`）
- 性能优化和问题修复

---

**For questions and support, visit the new repository: [huasheng-labs/huasheng-cli](https://github.com/huasheng-labs/huasheng-cli)**

**问题和支持请访问新仓库：[huasheng-labs/huasheng-cli](https://github.com/huasheng-labs/huasheng-cli)**

---

<div align="center">

# hs · Huasheng CLI

**From one sentence to a finished, publishable video**

[![Release](https://img.shields.io/github/v/release/superlcr/huasheng-cli?style=flat-square&color=00a1d6)](https://github.com/superlcr/huasheng-cli/releases/latest)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-lightgrey?style=flat-square)](https://github.com/superlcr/huasheng-cli/releases/latest)

[简体中文](README.zh.md) · **English**

</div>

---

`hs` brings [Huasheng](https://www.huasheng.cn)'s video creation pipeline to the command line.

| | Standard video | Flow video |
|---|---|---|
| **What it is** | Huasheng's built-in storyboard-based editor | A reusable workflow published to Huasheng, with its own agent and tools |
| **Input** | A sentence, a script, or a narration recording | A script you give the Flow; the Flow decides what to do with it |
| **Control** | You confirm the storyboard and can tweak each clip | You reply in conversation and follow the Flow's questions |
| **Command** | `hs make --script "..."` | `hs make --flow <id> --script "..."` |

For either path, install hs, sign in once, and optionally set up an AI client — then hs handles the rest.

**A single self-contained binary.** No Node, no Python, no runtime to install.
Every command supports `--json`, designed for scripts and AI clients.

## Step 1: install and sign in

Do this once, regardless of which client you use later.

### Install

Pick whichever suits you — all three give you the same binary.

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.sh | sh
```

**Windows**, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.ps1 | iex
```

Either installer downloads the package for your platform, **verifies its SHA256**, and installs
it into `~/.hs/bin`, where hs keeps all its files. On macOS and Linux, `~/.local/bin/hs` becomes a
link to it (an existing file there is moved to `~/.hs/backups` first); shell profiles are not
changed. On Windows, `~/.hs\bin` is added to your user PATH and the current session. No
administrator rights are needed.

**With npm**, if you already live in the Node ecosystem or just want to try it first:

```bash
npx @superlcr/hs --help
npm install -g @superlcr/hs    # the command is still `hs`
```

The npm package is a small launcher; the binary for your platform arrives as an optional
dependency, so nothing is downloaded or compiled at install time.

<details>
<summary>Manual download instead of the installer</summary>

<br>

Grab the package for your platform from
[Releases](https://github.com/superlcr/huasheng-cli/releases/latest), extract it, and place
the executable anywhere on your `PATH`:

| Platform | File |
| :--- | :--- |
| macOS · Apple Silicon | `hs-darwin-arm64.tar.gz` |
| macOS · Intel | `hs-darwin-x64.tar.gz` |
| Linux · x64 | `hs-linux-x64.tar.gz` |
| Windows · x64 | `hs-windows-x64.zip` |

Every release ships a `SHA256SUMS` file. **Verifying it is recommended:**

```bash
shasum -a 256 -c SHA256SUMS
```

> Both macOS packages are signed and notarized by Apple (Developer ID Application).
> The Windows package is unsigned; SmartScreen may prompt on first run — choose
> "More info → Run anyway".

</details>

### Sign in

Open a new terminal, sign in, and confirm that `hs` can read your credit balance:

```bash
hs auth login
hs account
```

The CLI and every AI client share `~/.hs/credentials.json`; you do not sign in separately.

No browser on that machine (SSH, a cloud server, a container)? Run `hs auth login --no-browser`, open
the address it prints on any device, approve, and paste back the address the browser lands on (it
starts with `http://127.0.0.1` and will not load — that is expected).


## Step 2: choose how you use it

Both paths use the same `hs` binary and the same sign-in — pick either, or both.

### Option 1: use hs CLI directly

Use this path for exact commands, scripts, or batch jobs. `hs make` can start from one sentence or
a complete script, run the creation workflow, wait for the finished video, and download it.

Create a video from one sentence:

```bash
hs make --script "Three little-known facts about West Lake" --out ./out.mp4
```

Request an MG-style video:

```bash
hs make --script "Explain Song dynasty tea whisking in 30 seconds" --mode mg --out ./tea.mp4
```

Read a long script from a file:

```bash
hs make --script @script.txt --out ./video.mp4
```

Or start from your own narration recording — a file on your computer or a public URL:

```bash
hs make --audio ./narration.m4a --out ./video.mp4
hs make --audio ./narration.m4a --transcript @words.txt --out ./video.mp4   # if you have the words
```

Huasheng keeps your voice and cuts footage to it. The transcript is optional; without it, Huasheng
transcribes the recording. Supported formats are mp3, wav, flac, mp4 and m4a; `hs` uploads the
file itself and you never need an internal storage address.

`hs make` approves the storyboard for you — that spends credits, and it prints how many. To read
the storyboard and its price first, use the step-by-step commands instead: `hs project create`,
`hs wait`, then `hs plan confirm --estimate` before `hs plan confirm`. Every command that spends
credits takes `--estimate`, and `hs account bill` shows what was spent. See the
[hs CLI guide](docs/cli.md) for parameters, step-by-step editing, resuming, and exporting. See
[Scripting and automation](docs/automation.md) for JSON, exit codes, and batches.

### Option 2: use hs through MCP in an AI client

`hs` includes an MCP server. Any AI client that supports local STDIO MCP can launch it with:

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

An AI client with a terminal could run `hs` commands directly, but MCP is the better way in: every
command reaches the assistant through one of three tools sorted by risk, so the client can ask you
before anything that spends credits, goes public or deletes.

This configuration simply tells the client to run `hs mcp serve` when Huasheng is needed. There is
no separate hs MCP package to install, and you should not keep the command running yourself. If the
client cannot find `hs`, replace `command` with the full path from `which hs` (`where hs` on Windows).

The following are setup examples for four common clients. For any other MCP client, enter the same
`command` and `args` in its MCP server settings.

#### ChatGPT Desktop App

1. Open **Settings → MCP servers → Add server**
2. Enter `huasheng` and choose **STDIO**
3. Set Command to the full path to `hs`; add `mcp` and `serve` as the two arguments
4. Save and restart, then type `/mcp` and check that `huasheng` is connected

ChatGPT Desktop renders interactive timeline, preview, footage, and export cards. It shares
`~/.codex/config.toml` with Codex CLI, so this setup also enables hs there.

#### Claude Desktop App

1. Download **[huasheng.mcpb](https://github.com/superlcr/huasheng-cli/releases/latest/download/huasheng.mcpb)**
2. Double-click it, then select Install in Claude Desktop
3. Confirm the path to `hs`. The default is `~/.hs/bin/hs`; on Windows change it to `%USERPROFILE%\.hs\bin\hs.exe`

If you changed the install location, or upgraded from 0.6.x with `hs upgrade` (hs then stays at
`~/.local/bin/hs` until the next upgrade), paste the full path from `which hs` (`where hs` on Windows).
Continue if the first install warns that the extension is unsigned. Claude Desktop also renders
interactive cards.

#### Codex CLI

```bash
codex mcp add huasheng -- hs mcp serve
codex mcp list
```

Do not add it again if you already configured `huasheng` in ChatGPT Desktop; both read
`~/.codex/config.toml`. See the [OpenAI MCP documentation](https://developers.openai.com/codex/mcp).

#### Claude Code CLI

```bash
claude mcp add --scope user huasheng -- hs mcp serve
claude mcp list
```

Both commands run in the same terminal where you just signed in, so plain `hs` resolves; if your
shell cannot find it, substitute the full path from `which hs` (`where hs` on Windows). Codex CLI
and Claude Code present complete text results instead of desktop interactive cards.

#### Use it through conversation

After setup, say in your AI client:

> Make me a 30-second video about why the sky is blue

You can inspect and refine existing projects too:

> List my recent Huasheng projects

> Make the narration in clip 2 shorter

> Replace clip 3 with more futuristic footage

> Use my own file ./b-roll.mp4 for clip 2

> Change the narrator to a warmer voice, and tell me the price first

The assistant runs hs commands through three tools. `hs_read` changes nothing (status, lists,
waits, price quotes) and is safe to auto-approve. `hs_write` makes changes that can be undone, such
as editing a clip. `hs_commit` spends quoted credits, goes public or deletes for good, such as
approving a storyboard, publishing or deleting a project; the assistant quotes the price with
`--estimate` first and needs your consent for each call. `hs_commit` is marked destructive, so a
client that confirms destructive tools asks you first; `hs` itself does not prompt. `hs_help`,
`hs_job` and `hs_login` cover usage, long jobs and sign-in. See
[Agent plugin and MCP](docs/agents.md) for the full table and how to auto-approve `hs_read` only.

## Flows

A Flow is a reusable video workflow published to Huasheng, with its own agent and tools. Browse the
published ones and make a video with one:

```bash
hs flow ls
hs make --flow 123 --script "A short video about space" --out ./video.mp4
```

In an AI client, ask: "List the available Huasheng Flows and make this video with a suitable one."
To build and publish your own Flow, see [Flows](docs/flows.md); for coding assistants, install the
[agent plugin](docs/agents.md).

## More documentation

- [hs CLI guide](docs/cli.md): step-by-step creation, states, and command groups
- [Scripting and automation](docs/automation.md): JSON, exit codes, batch control, and IDs
- [Flows](docs/flows.md): make videos with published Flows, and build and publish your own
- [Agent plugin and MCP](docs/agents.md): per-client setup, checking the connection, and prompts
- [Upgrading](docs/upgrading.md): hs, the plugin and MCP connection, and each Flow's SDK and Runtime
- [Sign-in, privacy, and requirements](docs/security.md): credentials, network boundaries, platforms

## Safety boundaries

- The CLI and every AI client share one local credential; `hs` never receives your Bilibili password.
- Approving a storyboard spends credits, and publishing goes public. So do changing the voice after
  production and adding footage to the library, and those credits are not refunded. `hs` does what the
  command says and reports the cost; whether you are asked first is up to you, your script, or your AI client.
- Scripts, narration recordings, and footage are uploaded to Huasheng for video creation; there is no separate telemetry
  channel or background updater. The only other connection is an hourly check of the latest release number on GitHub
  and npm (registry.npmjs.org, registry.npmmirror.com), which sends nothing but the hs version and can be turned off.

## Upgrading

```bash
hs upgrade
```

For an installer build, this downloads the latest release, checks its SHA256, and swaps it in; for
an npm install it runs `npm i -g @superlcr/hs@latest`. `hs` never downloads or replaces itself on
its own. At most once an hour it asks GitHub and npm for the latest release number and mentions it if yours is
older; set `HS_NO_UPDATE_CHECK=1` to turn that off. `hs upgrade --check` only reports. An AI client
connected over MCP can also run the upgrade for you (`hs_commit` with `upgrade`) once you agree.

AI clients that run `hs mcp serve` keep the old process until they restart. After upgrading, start
a new session in Claude Code or Codex, or quit and reopen Claude Desktop; until then the client is
still on the old version. Upgrading while a client is running is safe on every platform.
Upgrading hs changes no Flow project; see [Upgrading](docs/upgrading.md) for Flows and the agent plugin.

## Feedback

Found a problem? Please open an
[issue](https://github.com/superlcr/huasheng-cli/issues) and include the output of
`hs --version` — it carries the commit and build time, which is the key to diagnosing anything.
