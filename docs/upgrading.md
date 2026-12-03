# Upgrading hs and Flow projects

[简体中文](upgrading.zh.md) · **English**

The quickest way: send [the request below](#hand-it-to-your-ai) to an AI client connected to hs
(Claude Code, Codex and others; see [Agent plugin and MCP](agents.md)). It upgrades hs once you
agree, then checks and adapts each of your Flows and verifies them in the browser. The rest of this page
explains each step and what to do when one fails.

## Three things, upgraded separately

| What | What it is | How to upgrade | Affects |
| :--- | :--- | :--- | :--- |
| **hs** | The CLI and MCP server on this computer | `hs upgrade` | Everything on this computer |
| **Plugin or MCP connection** | What your AI client runs and the plugin copy it keeps | Reconnect the MCP server; refresh an installed plugin | That client |
| **A Flow's SDK and Runtime** | `huasheng-flow-sdk` in the project's `package.json`, and the Runtime image pinned in `flow.runtime.json` | `hs flow upgrade`, in that project | Only that project |

Upgrading hs does **not** change existing projects. Each Flow keeps its pinned SDK and Runtime
until you run `hs flow upgrade` in it, so old and new Flows can be developed side by side on the
same computer.

## When to upgrade

hs checks for a newer release at most once an hour; it asks GitHub and npm for the latest version
number, sends only its own version, and installs nothing. When yours is older:

| Where | What you see |
| :--- | :--- |
| Terminal | A line after each command: `Update recommended: hs X is available ...` |
| Scripts and agents reading stderr | The same line, at most once every 4 hours |
| `--json` output | An `update: {latest, command}` field |
| AI client over MCP | A note on a tool result asking the assistant to tell you and offer to update |

Set `HS_NO_UPDATE_CHECK=1` to turn the check off.

Upgrade when:

- **hs reports a newer version.** Upgrade hs first, then run `hs flow upgrade --check` in each
  Flow to see whether it should follow.
- **`hs flow dev` fails with `FLOW_RUNTIME_UPGRADE_REQUIRED`.** The project's Runtime is too old
  for the Huasheng website. Upgrade that project to keep using dev; `pack` and `publish` still work
  with the current pin.
- **The dev page opens but its chat never answers.** This usually means the Runtime is too old as
  well. A current hs reports `FLOW_RUNTIME_UPGRADE_REQUIRED` for it.
- **You want a newer SDK feature, or a migration note mentions an API you use.** Run
  `hs flow upgrade --check`.

## Hand it to your AI

An AI client connected to hs can do every step, including upgrading hs once you agree. Send it
this request:

> Help me bring hs and my Flows up to date.
> 1. Check with hs_read and the command `upgrade --check`, and tell me the installed and the latest
>    hs version. If a newer hs exists, ask me first; once I agree, run hs_commit with the command
>    `upgrade` and follow the job with hs_job. If the result has ran:false, give me the command it
>    prints to run myself. Then ask me to reconnect the hs MCP server, call hs_help and confirm that
>    hs_version changed; if it did not, ask me to reconnect again.
> 2. For each of my Flow projects (`<absolute path of each project>`), run `flow upgrade --check`
>    with hs_read in that directory and tell me the target version, which steps need code changes,
>    and their migration notes.
> 3. Where code must change, search the source for the old APIs and update them following the
>    migration notes (for example, SDK 0.6.10 removed `ffmpeg()` and `htmlToVideo()`; plugin code
>    runs the image's `ffmpeg` and `html-to-video` commands instead). Show me the changes; after I
>    commit them, stop this project's dev sessions and run `flow upgrade` with hs_write. If the build or type
>    check fails, keep fixing it from the error and the migration notes until the upgrade
>    succeeds. Do not delete features or loosen types to pass the check.
> 4. After the upgrade, start `flow dev`, give me the Web URL, and run one chat on the page to
>    verify it; then run `flow pack`. Tell me what you verified and what I still need to check in
>    the browser.
> 5. Do not publish a new version unless I ask.

With the hs plugin installed, the [upgrade skill](../skills/upgrade/SKILL.md) gives the assistant the
same steps. Reconnect the MCP server after hs is upgraded; until then the client runs the old version. The
[reconnect table](agents.md#staying-current) lists how for each client. If you installed the hs
plugin in Claude Code or Codex, refresh it too (same section), or the assistant keeps following the
old skill text.

## Do it yourself

### 1. Upgrade hs

```bash
hs --version     # what you have now
hs upgrade
hs --version     # confirm
```

What `hs upgrade` does depends on how you installed hs:

| Installed with | What `hs upgrade` does |
| :--- | :--- |
| `install.sh` or a downloaded package (macOS, Linux) | Downloads the latest release and its `SHA256SUMS`, verifies the checksum, checks that the new file starts, then swaps it in |
| `npm`, `pnpm` or `bun` global install | Runs `npm i -g @superlcr/hs@latest` (or the pnpm / bun equivalent) |
| `npx`, or a project's `node_modules` | Prints the command to run there |
| `install.ps1` (Windows) | Prints the PowerShell install command for you to run |

If any step fails, `hs upgrade` reports `UPGRADE_FAILED` and your current hs is unchanged. If hs
lives in a directory you cannot write to, run it with `sudo` or reinstall with the install script,
which installs into `~/.hs/bin`.

After upgrading: stop any running `hs flow dev` with Ctrl-C and start it again with the new hs, and
reconnect the hs MCP server in your AI clients.

#### Upgrading from 0.6.x

Since 0.7.0 the install scripts put hs in `~/.hs/bin`.

- **macOS and Linux:** after `hs upgrade` from 0.6.x the binary stays at `~/.local/bin/hs` and works
  as before. It moves to `~/.hs/bin` (with `~/.local/bin/hs` linking to it) on the next `hs upgrade`,
  or right away if you rerun the install script. `which hs` shows the path in use.
- **Windows:** the installer removes the previous install in `%LOCALAPPDATA%\Programs\hs` and its PATH
  entry. Change any AI client configured with that path (the Claude Desktop extension, an MCP config)
  to `%USERPROFILE%\.hs\bin\hs.exe`.

### 2. Check each project

In the Flow directory (read-only; it starts no engine and changes no file):

```bash
hs flow upgrade --check
hs flow upgrade --check --json     # for scripts and AI clients
```

It lists the current pin, the SDK and Runtime this hs recommends, what each release in between
changed, which of those releases change the SDK API (marked "code may need edits"), whether the
current pin can still run dev, and the next command.

JSON fields: `current`, `target`, `up_to_date`, `breaking` (some step needs code changes),
`steps[]` (`sdk_version`, `runtime_version`, `breaking`, `summary`, and `migration.zh` /
`migration.en` with the migration notes), `dev_supported`, `next_command`.

### 3. Change code (only for steps that change the SDK API)

Search your source for the old APIs and update them using the
[SDK migration notes](../skills/flow-development/references/sdk/MIGRATION-0.6.md) before you
upgrade. That saves a failed upgrade round. Recent changes to watch for:

| SDK | What changed | What to do |
| :--- | :--- | :--- |
| 0.6.10 | `ffmpeg()` and `htmlToVideo()` are removed; models no longer get the platform tool `mcp__peanut_platform__ffmpeg` | Run the image's `ffmpeg` / `ffprobe` / `html-to-video` commands from plugin code (example below); in agent and skill text, replace that tool name with "run ffmpeg in Bash" |
| 0.6.9 | `onProgress` takes `ProgressReport`; `GatewayProgress`, `META_TIMEOUT_MS` and `HUASHENG_MCP_SOCKET_ENV` are no longer exported | Use `onProgress: (p) => reportProgress(ctx, p)`; set tool timeouts with `timeout` (milliseconds) on the server in `.mcp.json` |
| 0.6.8 | `imageGeneration` `model` takes gateway model names; custom error codes must be `-1000` or lower | Use names such as `doubao-seedream-5-0-260128`; move your own error codes below `-1000` |
| 0.6.4 | New `imageGeneration` / `videoGeneration` parameters; `webSearch` searches web pages only; `searchFootage` is removed | Update parameters as the migration notes show; search images with `webImageSearch`; use `materialSearch` |

Replacements for SDK 0.6.10, inside the plugin process:

```ts
// ffmpeg: uses the sandbox's own CPU and memory and any file the plugin process can access
const proc = Bun.spawn(['ffmpeg', '-y', '-i', 'in.mp4', 'out.webm'], { cwd: projectDir, stderr: 'pipe' })
if ((await proc.exited) !== 0) throw new Error(await new Response(proc.stderr).text())

// Record a web page: stdout is one JSON object with the fields htmlToVideo returned; on failure ok is false and the exit code is non-zero
const rec = Bun.spawn(['html-to-video', url, '--duration-ms', '8000', '--width', '1920', '--height', '1080'], { stdout: 'pipe' })
const result = JSON.parse(await new Response(rec.stdout).text())
if (!result.ok) throw new Error(result.error)
```

With many call sites, add one small module that keeps the old function signatures and implements
them with these commands, then change only the imports. All options are in the
[SDK specification](../skills/flow-development/references/sdk/PLUGIN-SPEC.md). Run long transcodes
as background tasks.

### 4. Upgrade the project

```bash
git status                       # commit or stash your changes first; the upgrade compares files
hs flow upgrade                  # move to the SDK and Runtime this hs recommends
hs flow upgrade --to 0.6.9       # or pick an SDK version this hs provides
```

Stop every `hs flow dev` session of the project first. The upgrade:

1. copies the project to a temporary directory and changes the SDK and Runtime pins in the copy;
2. installs dependencies in the new Runtime, runs the `build` from `flow.pack.json`, type-checks,
   and loads the plugin;
3. only if all of that succeeds, replaces the project's `package.json`, `bun.lock` and
   `flow.runtime.json` (and writes `flow.pack.json` if needed). If any step fails, the project is
   unchanged.

A failed build or type check names the missing export or the wrong type and ends by pointing to
`hs flow upgrade --check`. Fix the code following that step's migration notes and run
`hs flow upgrade` again. If project files change during the upgrade, it stops with `FLOW_BUSY`;
run it again. `hs flow upgrade` never downgrades.

### 5. Verify and commit

```bash
hs flow dev                      # develop on the new Runtime; run one chat on the page
hs flow pack                     # check the package
git add package.json bun.lock flow.runtime.json flow.pack.json && git commit
hs flow publish                  # only when you want to release a new version
```

Cloud projects that already exist keep the Flow version they were created with. Projects created
after you publish a new version use it.

## FAQ

| Symptom | Cause and fix |
| :--- | :--- |
| `hs flow dev` reports `FLOW_RUNTIME_UPGRADE_REQUIRED` | The project's Runtime is too old. Run `hs flow upgrade --check`, then `hs flow upgrade` |
| The dev page opens but its chat never answers | The Runtime is too old. Run `hs upgrade`, then `hs flow upgrade` in the project |
| Upgrade fails with `FLOW_BUILD_FAILED` mentioning `No matching export ... for import "ffmpeg"` or `"htmlToVideo"` | SDK 0.6.10 removed these functions; see step 3. The project was not changed |
| Upgrade fails with other type errors | Read the migration notes of the steps `hs flow upgrade --check` marks as changing the SDK API, and fix the reported locations |
| `FLOW_SDK_INCOMPATIBLE` | `package.json` or `bun.lock` no longer matches the pin (edited by hand or a merge conflict). Restore those files from version control, or run `hs flow upgrade` |
| `--to` reports `INVALID_INPUT` | This hs does not provide that SDK version; the error lists the ones it does. For a newer version, run `hs upgrade` first |
| The dev page is still the old one after upgrading hs | The old dev process is still running. Press Ctrl-C, run `hs flow dev` again, and open the new URL it prints |
| The assistant still reports the old `hs_version` | The client has not restarted the MCP server. Reconnect it or restart the client |
| The assistant follows outdated Flow instructions | The installed plugin still has the old skill. Refresh it as described in [Agent plugin and MCP](agents.md#staying-current) |
| The assistant's upgrade returns `ran: false` | hs was started with `npx`, from a project's `node_modules`, or on Windows, so it cannot replace itself. Run the command in the result yourself (on Windows, the PowerShell install command), then reconnect the MCP server |
| `UPGRADE_FAILED` | The download, checksum, permissions or package manager failed, and your current hs is unchanged. Read the message and retry; for network problems, try again later or install with npm |
