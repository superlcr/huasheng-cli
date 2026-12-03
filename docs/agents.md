# Agent plugin and MCP

[简体中文](agents.zh.md) · **English**

This page connects hs to an AI client or coding assistant. Install hs and run `hs auth login`
first; see the [main README](../README.md). The client starts `hs mcp serve` by itself whenever it
needs Huasheng, so you never keep that command running. The client and the CLI share one sign-in.

An assistant that has a terminal could also run `hs` commands directly. Use MCP instead: every
command reaches the assistant through one of three entries sorted by risk, so your client can let
reads through and ask you before anything that spends credits, goes public or deletes.

## Choose plugin or MCP only

| | Plugin | MCP only |
| :--- | :--- | :--- |
| What you get | The hs MCP server and four skills: `make-video`, `use-flow`, `flow-development` (with the Flow authoring guide and the SDK handbook) and `upgrade` | The hs MCP server. The same guides are available through `hs_help` |
| Clients | Claude Code, Codex | Any client that runs a local stdio MCP server |
| Good for | Developing Flows, and assistants that benefit from step-by-step guidance | Making and editing videos, and clients without plugin support |

Use one of the two in each client. Installing both gives the assistant two identical sets of
Huasheng tools.

The plugin starts `hs` from your `PATH`. If the client cannot find it, restart the client (an app
opened before you installed hs does not see the new `PATH`), or use MCP only with the full path:
`~/.hs/bin/hs` on macOS and Linux, `%USERPROFILE%\.hs\bin\hs.exe` on Windows. If you upgraded from
0.6.x with `hs upgrade`, hs stays at `~/.local/bin/hs` until the next upgrade. `which hs`
(`where hs` on Windows) prints the path in use. Do not commit a personal
absolute path into a project's configuration.

These steps configure the assistant on your computer. A Flow that runs on Huasheng gets its
creation tools from the Flow Runtime, so nothing here needs to be set up for the Flow itself.

## Claude Code

### Plugin

This GitHub repository is also a Claude Code plugin marketplace:

```bash
claude plugin marketplace add superlcr/huasheng-cli
claude plugin install huasheng@huasheng
claude plugin list
```

Start a new session, then run `/huasheng:make-video`, `/huasheng:use-flow`,
`/huasheng:flow-development` or `/huasheng:upgrade`, or just describe what you need.
See the [Claude Code plugin documentation](https://code.claude.com/docs/en/plugin-marketplaces).

### MCP only

```bash
claude mcp add --scope user huasheng -- hs mcp serve
claude mcp list
```

Start a new session and type `/mcp` to see the connection.

## Codex

### Plugin

This repository is also a Codex plugin marketplace:

```bash
codex plugin marketplace add superlcr/huasheng-cli
codex plugin add huasheng@huasheng
codex plugin list
```

Start a new session, then use one of the skills or describe what you need. If your Codex has no
`codex plugin` command, use MCP only.

### MCP only

```bash
codex mcp add huasheng -- hs mcp serve
codex mcp list
```

ChatGPT Desktop and Codex CLI share `~/.codex/config.toml`, so an MCP server added in one appears
in the other. To add it from ChatGPT Desktop instead, follow the
[README steps](../README.md#chatgpt-desktop-app). See the
[OpenAI MCP documentation](https://developers.openai.com/codex/mcp).

## Cursor

Add `huasheng` under `mcpServers` in `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` in
one project, and keep the servers already there:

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

Open Cursor's MCP settings, enable `huasheng`, and check that its tools are listed. See the
[Cursor MCP documentation](https://cursor.com/docs/context/mcp).

## VS Code and GitHub Copilot

```bash
code --add-mcp '{"name":"huasheng","type":"stdio","command":"hs","args":["mcp","serve"]}'
```

Or run **MCP: Open User Configuration** from the Command Palette and add the server under
`servers`:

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

Accept the trust prompt, then check the Huasheng tools in an agent session. See the
[VS Code MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

## Claude Desktop and other stdio clients

**Claude Desktop:** download
[huasheng.mcpb](https://github.com/superlcr/huasheng-cli/releases/latest/download/huasheng.mcpb),
open it, and select Install. Claude Desktop does not read your shell `PATH`, so the extension asks
for the full path to `hs`: `~/.hs/bin/hs`, or `%USERPROFILE%\.hs\bin\hs.exe` on Windows (after `hs upgrade`
from 0.6.x, `~/.local/bin/hs` until the next upgrade; `which hs` prints it). Continue
if Claude Desktop warns that the extension is unsigned.

**Other clients:** any client that starts a local stdio server can run hs. Set the command to `hs`
(or its full path) and the arguments to `mcp` and `serve`. Clients that accept an `mcpServers`
JSON block take the snippet in the Cursor section unchanged.

`hs mcp serve` is a local process, not an HTTP address. Online products that only accept remote
HTTP MCP servers cannot connect to it.

## Check the connection

1. The client lists `huasheng` as connected: `claude mcp list`, `codex mcp list`, `/mcp` in
   Claude Code, or the client's MCP settings.
2. A tool call works. Ask the assistant:

   > Call hs_help and tell me the hs_version it reports.

   It should match the version that `hs --version` prints in your terminal.
3. If a tool reports `NO_CREDENTIAL`, ask the assistant to sign you in (it calls `hs_login` and
   gives you a link to approve in your browser), or run `hs auth login` in a terminal and ask
   again. The server starts while you are signed out, so the connection itself can look fine.

## The tools

Every hs command runs through one of three entries, chosen by what the command can do. The
assistant passes the command and its arguments, for example `command: "clip edit"` with
`argv: ["--pid", "123456789012345", "3", "--text", "..."]`. A command sent to the wrong entry is
refused with the right one named, and nothing runs.

| Tool | What it runs | Your consent |
| :--- | :--- | :--- |
| `hs_read` | Commands that change nothing: status, lists, waits, `--estimate` quotes, `upgrade --check` | Not needed; safe to auto-approve |
| `hs_write` | Changes that can be undone, and local work: create a video, answer, edit clips and style, export, `flow init`, `flow dev`, `flow pack`, `flow shell` | Within the task you gave |
| `hs_commit` | Commands that spend quoted credits, go public, delete for good or replace hs: approve a storyboard, generate AI video, publish, delete, priority processing, `flow publish`, `upgrade` | Needed for each action. The assistant quotes the price with `--estimate` first |
| `hs_help` | Options for one command, which entry runs it, and the guides (`video`, `flow-use`, `flow-dev`, `sdk`, `upgrade`, `errors`); reports `hs_version` | Not needed |
| `hs_job` | Follow or stop a long `hs_write` / `hs_commit` call that came back as a job | Not needed |
| `hs_login` | Sign in through your browser | You approve on Bilibili's page |

Clients that render MCP Apps (ChatGPT Desktop, Claude Desktop) also get three cards:
`hs_open_workbench` (edit a video by hand), `hs_preview_timeline` (watch the timeline) and
`hs_choose_footage` (pick footage for one clip yourself). A click in a card is your own action.

`hs_commit` is marked destructive, so a client that confirms destructive tools asks you before
each call; hs itself never prompts. Some `hs_write` work is billed for what Huasheng actually does
and cannot be quoted in advance, such as a request in the conversation; `hs account bill` shows what
was spent. The cloud work a command starts (an export, an AI video, a Flow background task) is a
task: the assistant follows it with `hs_read` and `task wait <task>`, not with `hs_job`.

### Auto-approve reads only

Letting `hs_read` run without asking saves a click on every status check and changes nothing.
Keep `hs_write` and `hs_commit` on ask, or at least `hs_commit`.

- **Claude Code:** add the tool to `permissions.allow` in `~/.claude/settings.json`. With the MCP
  server added as `huasheng` the name is `mcp__huasheng__hs_read`; `/permissions` shows the exact
  name, which differs when the server comes from the plugin.

  ```json
  { "permissions": { "allow": ["mcp__huasheng__hs_read"] } }
  ```

- **Codex and ChatGPT Desktop:** set a per-tool approval in `~/.codex/config.toml`
  ([Codex configuration](https://github.com/openai/codex/blob/main/docs/config.md)):

  ```toml
  [mcp_servers.huasheng.tools.hs_read]
  approval_mode = "approve"
  ```

- **VS Code, Cursor and other clients:** when the client asks to run `hs_read`, choose its
  "always allow" option for that tool only. Do not allow all tools of the server.

## Get an agent started

### Make a video

> Use hs to make a 30-second video about why the sky is blue. Show me the storyboard and its price
> before you approve anything, and give me the project link.

The plugin's [make-video skill](../skills/make-video/SKILL.md) guides the assistant through the
standard editor; an MCP-only client reads the same loop with `hs_help` and `topic: "video"`.

### Develop a Flow

Read [Flows](flows.md) first. The plugin carries the authoring guide and SDK handbook in its
[flow-development skill](../skills/flow-development/SKILL.md). MCP-only clients read the same
material with `hs_help` (`topic: "flow-dev"`, then `topic: "sdk"`). Once a project exists, the SDK
documentation and types installed in that project take precedence.

You can give the assistant this request:

> Use hs to help me develop a Flow. First call hs_help with topic flow-dev for the Flow guide and
> read the SDK documentation installed in the project. Edit the source in the directory I name, and
> manage the local development session through hs. Give me the Web URL, the shell session ID and the
> plugin, project and user directories of the current session, and run the project's own type
> check and tests. Do not publish yet.

### Use a published Flow

> Use hs to list the available Flows with their authors and descriptions, and help me pick one
> for this request. Then create the video with the brief I confirm. Tell me which operations you
> actually ran and give me the project link.

The [use-flow skill](../skills/use-flow/SKILL.md) covers this; MCP-only clients use `hs_help` with
`topic: "flow-use"`.

A local dev session ID is not a cloud project ID, and the assistant should not guess the "latest"
session. Source is edited with the client's own file tools; dependency installs and tests run in
the Flow's container through `flow shell`. Publishing, deleting and producing videos change remote
state or spend credits, so the assistant should stay within the task you gave it.

## Staying current

hs checks for a newer release at most once an hour. When one exists, the terminal shows a line
after a command, `--json` results carry `update: {latest, command}`, and the MCP server adds a
short note to a tool result asking the assistant to tell you and offer to update. The assistant
checks with `hs_read` and `upgrade --check`. With your consent it installs the update with
`hs_commit` and `upgrade`; if the result has `ran: false` (`npx`, a project's `node_modules`, or
Windows), it gives you the command to run instead. The plugin's
[upgrade skill](../skills/upgrade/SKILL.md) walks through this. Upgrading hs and the plugin is
covered in [Upgrading](upgrading.md).

After upgrading hs, reconnect the MCP server; until then the client keeps running the old version:

| Client | How to reconnect |
| :--- | :--- |
| Claude Code | Type `/mcp`, choose huasheng → Reconnect, or start a new session |
| Codex, ChatGPT Desktop | Restart the client |
| Cursor, VS Code | Turn `huasheng` off and on in the MCP settings, or restart the client |
| Claude Desktop | Quit and reopen the app |

Then ask the assistant to call `hs_help` and check that `hs_version` is the new version.

Upgrading hs does not change an installed plugin; the client keeps its own copy of the skills.
Refresh it as well, then start a new session:

```bash
# Claude Code
claude plugin marketplace update huasheng
claude plugin update huasheng@huasheng

# Codex
codex plugin marketplace upgrade huasheng
codex plugin remove huasheng@huasheng
codex plugin add huasheng@huasheng
```

Upgrading hs also changes no Flow project. Run `hs flow upgrade --check` in each Flow you keep
developing; see [Upgrading](upgrading.md).
