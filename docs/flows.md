# Develop a Huasheng Flow

[简体中文](flows.zh.md) · **English**

A Flow is a reusable video workflow published to Huasheng: its own agent, tools and editor
integration. This page takes you from an empty directory to a published Flow, using a
one-minute science explainer as the example. The person using it enters a script, confirms
the storyboard on the Huasheng website, and gets a narrated video with pictures that they
can keep editing and export. You can write the TypeScript yourself or ask Codex or Claude Code
to do it with this page.

For installation and supported systems, see the [main README](../README.md#install). The
command reference for Flows is the [Flows section of the CLI guide](cli.md#flows) and
`hs help flow`.

## Learning path

| What you want to do | Where to read | What you should see when done |
| :--- | :--- | :--- |
| Understand what the Flow, the platform and the SDK each do | [SDK handbook](../skills/flow-development/references/sdk/DEVELOPMENT.en.md), section 1 | You can describe your inputs, production steps and deliverable |
| Install hs and make a first local video | [Run it first](#run-it-first) | The web page plays the video, and the preview updates after an edit |
| Understand the project and write tools, project data and GUI methods | [Structure of a Flow project](#structure-of-a-flow-project), [SDK specification](../skills/flow-development/references/sdk/PLUGIN-SPEC.md) | One project document drives preview, editing and export |
| Show progress, subtitles, chapters and the result in the web page | [Project snapshot guide](../skills/flow-development/references/sdk/PROJECT-SNAPSHOT.md) | Scenes appear one by one; preview, seeking and export agree |
| Handle temporary media URLs correctly | [Flow authoring guide § Handling media URLs](../skills/flow-development/references/flow-guide.md#handling-media-urls) | Snapshot media uses temporary URLs; project data stores permanent URLs |
| Give users your own interactive cards | SDK specification, section "界面卡片（MCP Apps）" | The conversation shows a card that can be operated and keeps its state |
| Connect a coding AI | [Agents and MCP](agents.md) | The AI can list and call the hs tools |
| Let an AI drive development | [Flow authoring guide](../skills/flow-development/references/flow-guide.md) | The AI reads the specification, edits, runs, checks and reports |
| Pack and publish for others | [Publish and update](#publish-and-update) | A cloud project made from the published Flow exports a video |
| Move a project to a newer hs, SDK or Runtime | [Upgrading](upgrading.md) | `hs flow upgrade --check` reports the project as up to date |
| Fix an error | `hs help errors`, `hs help flow` | You recover at the stage that failed |

The SDK specification and project snapshot guide are in Chinese; the SDK handbook has an
English and a [Chinese](../skills/flow-development/references/sdk/DEVELOPMENT.md) version.

## Development principles

Write the Flow in TypeScript running on Bun and use the Huasheng Flow SDK
(`huasheng-flow-sdk`). When the platform already offers a production capability, such as
narration, footage search or image and video generation, call its official tool or SDK
function; implement only what it does not cover. Save project data as production goes and
notify the web page each time, and deliver a timeline with subtitles and chapters rather than
only returning a video link at the end.

## Run it first

Install hs ([README](../README.md#install)) and desktop Google Chrome; other browsers are not
supported for local development. Local `init`, `dev`, `pack` and `publish` run on macOS 13 or
later and on Windows x64 with WSL 2. Intel Macs are supported, but full local Flow development has not yet been verified on Intel hardware. In the parent directory where you
want the source, run the following commands; they work in the macOS terminal and in Windows
PowerShell.

```sh
hs version
hs auth login
hs flow init science-video
cd science-video
hs flow dev
```

`init` creates a narrated-video starter and installs its dependencies. `dev` stays in the
foreground and opens the Huasheng development page for a new project in Chrome. Allow local
network access if Chrome asks. hs opens Chrome with your default Chrome profile directory, never a
Chrome that a test tool started with its own profile; to use another window or profile, pass
`--no-open` and open the printed Web URL yourself. Use this brief for the first run:

> Use this script exactly as written to make a landscape science short. Narrate it over
> footage, and let me confirm the storyboard first. The script: "When lightning strikes,
> light and sound set off together. Light travels faster, so we see the flash first and hear
> the thunder afterwards."

Confirm the storyboard card, wait for the narration and pictures, and play the result. The
default template has no tool for renaming the video from chat; adding one is the first exercise
in the tutorial's SDK chapter. Once this works, change the starter into your own science workflow.

The first start downloads the local engine, several hundred MiB, and reuses it afterwards.
Your code stays in `science-video`; everything else hs creates goes under `~/.hs`. Creating
and chatting in dev spends your account's credits.

`dev` does not watch files. It runs the `build` from `flow.pack.json` once, freezes a copy of
the plugin and runs that copy. After changing source, stop dev with Ctrl-C and start it again.
To add a dependency, update both `package.json` and `bun.lock` in the source directory (with Bun
installed, `bun add --lockfile-only <pkg>` changes only those two files), then restart dev; hs
installs it for Linux. Changing only `package.json` stops dev with `FLOW_LOCK_OUTDATED`. Do not run
`npm install`, `bun install` or `bun add` without `--lockfile-only` on your computer, or anything
in the dev shell, to add it. The shell command dev
prints, such as `hs flow shell a1b2c3d4`, is for checks such as `bun run typecheck`. In the shell,
`/plugin` (and its older alias `/project`) is the plugin snapshot; project data is in
`$CLAUDE_PROJECT_DIR` (`/workspace/projects/2233`, the Project directory dev printed) and user data in
`$FLOW_USER_DIR`. A new dependency reaches the source directory's `node_modules`, and the editor's types,
the next time dev starts; `hs flow pack` installs into a private Linux volume of hs and leaves the source
directory alone.

Colleagues who only want to use your Flow do not need any of this: once it is published they
choose it on the Huasheng website or with `hs make --flow <id>`. The [use-flow skill](../skills/use-flow/SKILL.md)
helps an AI client find and run one.

## Entry points for AI

Install the hs agent plugin, which includes the `flow-development` skill, or connect only the hs
MCP server ([Agents and MCP](agents.md)). An MCP-only client gets the same guidance from
`hs_help` with `topic: "flow-dev"` (the authoring workflow) and `topic: "sdk"` (the SDK
handbook). You can give an AI this request:

> Help me develop a "one-minute science video" Flow with hs. First read the flow-development
> skill (or hs_help with topic flow-dev, then sdk) and the SDK installed in the project.
> Check that hs is installed, I am signed in and the MCP tools respond. Initialize from the
> default template in the directory I choose, keep the platform's narration, footage search
> and project snapshot features, and get one real video working before changing the business
> logic. Continue from the actual results of each step, record the dev session's Web URL and
> directories, and finish with a type check, a web preview and a pack. Do not publish unless
> I ask, and tell me which checks were actually done.

## Where to look up fields and interfaces

The [SDK specification](../skills/flow-development/references/sdk/PLUGIN-SPEC.md) describes
the plugin format, tools, the project provider, hooks, configuration and MCP Apps. The
[SDK type declarations](../skills/flow-development/references/sdk/index.d.ts) give function
parameters and results; [mt-project.d.ts](../skills/flow-development/references/sdk/mt-project.d.ts)
and [project-snapshot.d.ts](../skills/flow-development/references/sdk/project-snapshot.d.ts)
give timeline and snapshot fields. Once a project exists, read its own
`node_modules/huasheng-flow-sdk/docs/` and `dist/*.d.ts` instead: they match the SDK that
project pins, and every example should pass the project's type check. On hs behaviour (dev,
pack, publish), `hs help flow` is the reference.

## Publish and update

Stop the Flow's dev sessions, then pack and check the result:

```sh
hs flow pack
hs flow publish --cover ./cover.png --name "Science in a minute" --summary "A one-minute narrated explainer from your script"
```

`pack` prints its checks and the package contents; make sure no credentials, user data,
project data or private footage is included. `publish` packs again and does not take the pack
ZIP as an argument. The first publication needs `--cover`; `hs flow fields` lists the extra
display fields you can set with `--field`. Publishing needs Flow Studio access.

After publishing, the version is in review, live, or has passed review and waits for an
operator to list it. If `publish` returns `reviewing`, run `hs flow publish --resume` later.
Check the result with the returned Flow ID:

```sh
hs flow show <flow-id>
hs flow ls --mine
```

The Status column of `ls --mine` shows `In review`, `Awaiting listing`, `Live` or `Live · update pending`
(an older version is live and the new one waits for an operator), among others. It describes the Huasheng
website this hs uses; in JSON, `live_on_website` says whether a published version is live there.
`hs flow show <flow-id>` also shows your own Flow while it is in review or awaiting listing.

Until an operator lists a new Flow, nobody can create a video with it, including you: `hs make --flow <flow-id>`
and `hs project create --flow <flow-id>` stop with `FLOW_NOT_LISTED` and nothing is created. Keep verifying it
with `hs flow dev` until then. Testing it as a user (`hs make --flow <flow-id>`, a new project on the website)
works once it is listed.

To release a change, publish again from the same directory; the project remembers its Flow and
adds a new version. `hs flow edit <id> --summary <text>` changes the summary, and `--name`, `--cover` and `--field` change the rest; the change
goes through review, and the Flow keeps its current display until it passes. `hs flow rm <id>`
deletes the Flow permanently and cannot be undone, so do not use it to take a Flow down
temporarily. Review errors and other options are in the [CLI guide](cli.md#build-and-publish-your-own-flow).

## Make a video with a published Flow

```sh
hs flow ls
hs flow ls --search "keyword"
hs flow show <flow-id>
hs make --flow <flow-id> --script @brief.txt --out ./video.mp4
```

Use a real Flow ID from the list. Read its author and description first to make sure it makes
the kind of video you want; the blank template is a skeleton, not a video workflow. `make` runs
production for you and may spend credits. If it stops, run the `hs make --pid <pid>` command it
prints instead of creating again. A Flow that asks for input on a custom card (such as the default template's storyboard card) stops
with `FLOW_INPUT_REQUIRED`; `make` never approves a Flow's own card, and it quotes the Flow's last
message. Answer on the project page or with the printed `hs chat send --pid <pid> "<your reply>"`,
then continue with the printed `hs make --pid <pid>` command.

To create only the cloud project, run `hs project create --flow <flow-id> --script @brief.txt`
and continue as the result and `hs help` describe. A cloud project ID, a Flow ID and a local dev
session ID are different things; none of them can stand in for another.

### Talking to a Flow video (Pro)

A Flow video works like the website's Pro page. It has no storyboard to approve, no quote and no
plan confirmation: `hs plan confirm`, the clip and style commands refuse it with
`STANDARD_PROJECT_ONLY` (so does `hs fast`: there is no priority to switch), and its status
(`hs project show --json`, also the result of `project create --flow`) leaves out `has_plan`,
`is_fast`, `fast_upgrade_point` and `quota_exceeded`. It carries `session` instead.

- **Files.** `--material` / `--folder` on `make --flow` and `project create --flow` (at most 100) and
  `--attach` on `hs chat send` and `hs chat answer` (at most 100 per message) are uploaded with the
  message as on the website, up to 2 GB each. Files with the first message all go up as files, as on
  the website's Pro home page (pictures too). Later, on `chat send` and `chat answer`, pictures the
  Flow can look at (PNG, JPEG, WebP up to 5 MB) go up as images and everything else as a file. Every
  command echoes what went up (`attachments` in `--json`). Nothing is added to your material library
  and nothing is billed for reading it; a library id is downloaded and uploaded again.
- **Questions.** When the Flow asks, `hs project show`, `hs wait`, `hs chat history` and a stopped
  `make` list every question of the batch with its options. Answer all of them in one
  `hs chat answer` call (by number, option text or your own words with `--raw`; a question marked
  several allowed takes `"1,3"`); hs sends the same answer message as the website, and returns the
  new reply it started as `task`. Without an open question, `chat answer` refuses with `NOT_PAUSED`:
  reply with `hs chat send`. A question can be answered while a background task reports back;
  while your own reply is still running, answer once it ends. `make` never answers a Flow's
  questions or cards: it stops with `FLOW_INPUT_REQUIRED` and prints the `hs chat answer` (question)
  or `hs chat send` (card) command to run.
- **Background work.** A reply can start sub-agents, workflows and shell commands that keep running
  after it; the video stays `PRODUCING` until they finish. `hs task ls` lists them (`flow:<id>`) with
  the reply in progress (`run:<id>`); `hs task wait <task>` follows one, `hs task stop <task>` stops one,
  `hs task stop --all` stops every background task (not a foreground one the reply waits for; it names
  that one), and `hs task background flow:<id>` lets the reply go on while a task it waits for keeps
  running. A reply you stop or cancel is not a failure: the video waits for your next message
  (`PAUSED`, next `hs chat send`), as on the website.
- **The queue.** Messages sent while the Flow is busy wait in the session queue
  (`outcome: "queued"`). `hs chat queue` lists them; `hs chat queue <item> --text "…"` rewords a
  plain-text one, `--remove` withdraws it and `--steer` hands it to the reply in progress.
- **Following along.** `hs chat watch` streams the session (`--live` adds the text as it is written,
  line by line, and new shell output lines), and `hs chat history` reads it back. Both
  say who opened each reply (you, a queued message, a background task reporting back, the platform
  after a Flow switch, or a platform notice), how it ended (finished, stopped to ask, stopped,
  cancelled, or an error with its reason), and when Huasheng refused a command, rejected a film
  update, blocked content or opened a card on the project page.

## Structure of a Flow project

The SDK npm package provides the author API and the specification; the Runtime image runs the
Flow. hs downloads both. Before writing code, settle the business: what the Flow accepts, what
it delivers, how the project file is structured, which steps the model performs and which need
interaction on the web page. The starter is a working skeleton, not your video.

```text
my-flow/
├── .claude-plugin/plugin.json   # identity, version, platform settings (peanut.sandbox size)
├── .mcp.json                    # MCP servers, pointing at the built dist/*.js
├── settings.json                # selects the main agent
├── agents/                      # the Flow agent's steps, tools and completion criteria
├── skills/                      # skills for the Flow's own agent at run time
├── src/flow.ts                  # business tools the model calls
├── src/provider.ts              # project snapshot and web editing methods
├── src/project.ts               # reading and writing the project file, timeline conversion
├── scripts/build.ts             # bundles src/ into dist/ (the cloud sandbox has no node_modules)
├── flow.pack.json               # build command and the files that go into the package
├── flow.runtime.json            # SDK and Runtime versions pinned by hs
├── package.json / bun.lock      # pinned dependencies
├── .flow/                       # hs local state and pack output; do not commit
└── node_modules/                # Linux dependencies; your editor can read the types
```

The default starter's main agent is `agents/director.md`; the blank template uses
`agents/main.md`. Commit `package.json`, `bun.lock`, `flow.runtime.json` and `flow.pack.json`.

Three kinds of skill are easy to confuse. The hs plugin's `flow-development` skill teaches your
coding agent. The project's `.claude/skills/project-snapshot` explains snapshots to you while
developing. The Flow's `skills/` directory is for the Flow's own agent when it runs.

### How project data reaches the web page

`src/flow.ts` declares the model's tools with the official MCP SDK. `src/provider.ts` serves the
project data with `serveFlowProject`. They are separate processes that share state through the
project file, not memory.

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

`load`, `toMt` and `update` are the template's own functions, not SDK exports. `.mcp.json`
points the provider at `${CLAUDE_PLUGIN_ROOT}/dist/provider.js`, which the `flow.pack.json`
build produces. Do not add GUI configuration fields the SDK does not declare.

`getSnapshot()` returns a `ProjectSnapshot`:

| Field | Rule |
| :--- | :--- |
| `revision` | A nonnegative integer that never decreases; increase it when the data changes |
| `timeline` | The MTProject; it determines preview and export |
| `presentation.chapter.chapters` | Optional. Ascending cut points in seconds, excluding 0 and the end |
| `presentation.scripts.cues` | Optional. `{start, end, text}` entries, sorted by time and not overlapping |

`presentation` is only shown in the editor, and is derived from the same project file as the
timeline. Take subtitle timing from the actual narration alignment, not from evenly divided
guesses. For a new project, return a valid empty timeline. `null` explicitly means there is no
snapshot. On a read error, throw instead of returning `null`, so the last good snapshot stays.

### Who writes, and who refreshes the page

| Who changed the data | What to do |
| :--- | :--- |
| The model edited the project file directly | It calls the built-in `notify_flow_project_updated` and fixes any validation errors it returns |
| A Flow tool, hook or background task | Save, then `await notifyFlowProjectUpdated()` |
| A provider handler for a web edit | Return successfully; the platform reads the snapshot again |
| Nobody notified during the turn | The Runtime reads it again when the turn ends; no Stop hook is needed |

The project file is the only source of truth. `getSnapshot` computes the snapshot from disk on
every call; do not keep a separate "published" copy. Project files live in
`CLAUDE_PROJECT_DIR` and plugin resources in `CLAUDE_PLUGIN_ROOT`. Shared user data is in
`FLOW_USER_DIR` when the Runtime provides it (an empty value means it is unavailable); do not
invent other variables or derive paths from IDs.

When the data exists but its JSON is damaged, fail with an error; never treat it as a new
project and write an empty document. When writing, keep fields you do not recognize and replace
the file atomically. If several processes write the same file, use a lock or a single writer;
"no `await` between read and write" only prevents races inside one process.

`notifyFlowProjectUpdated()` returns nothing and does not report whether the new snapshot was
accepted. Check the dev logs and the web page; the model's built-in notification does report
rejection reasons.

### Boundaries of tools, output and GUI

- Give tool inputs an explicit schema with named object fields, and describe results and
  errors so the model can act on them. Never log to MCP stdout.
- A tool call fails after 5 minutes with neither a result nor progress. Report progress with
  `reportProgress` during long work, or set `timeout` on the server in `.mcp.json`
  (milliseconds, at most 125 minutes).
- `PROJECT_METHODS` currently contains only `project/rename`, handled by `onProjectRename`. Do
  not advertise re-narration, re-picking footage or voice changes that have no handler.
- An MTProject needs a root `id`, `composition.size`, `composition.duration` and the other
  required fields. Write nodes from the installed type declarations and the project-snapshot
  skill, not from memory.
- There is no HTML node: record HTML with the `html-to-video` command, then place the video.
  `ffmpeg` and `ffprobe` are available as ordinary commands in the Runtime image.
- Media URLs must follow the platform's rules. Do not pass local absolute paths to the remote
  browser, and do not keep URLs that expire in project files: download them, upload with
  `ossUploadPresign`, and store the returned URL.
- Signatures of the official tools come from the SDK types. The Runtime supplies their
  credentials; never put keys in code, docs or the package.
- MCP Apps are for tools that need a custom interactive card in the conversation. They are a
  separate entry point from the project provider and the main video editor; see the SDK
  specification for the declaration and calls.

### Development iteration

1. Define the inputs, the data structure, the model's steps, the delivered video and the GUI
   actions you need.
2. After `init`, read the installed SDK specification, types and template, then change the
   business code and the agent instructions in `agents/`.
3. Run `dev` and create a project on the web page. Test the conversation, writes by tools,
   direct file edits by the model, renaming in the GUI and preview updates. Check the results
   against the actual project file.
4. In the session shell, run the type check and your tests. Reopen the same project directory
   to check persistence. When concurrency matters, use two projects to check isolation and
   shared user data.
5. Stop the dev sessions, `pack`, and read the check report and the package contents. Make sure
   it contains no credentials, user data, project data or private footage.
6. After publishing a new version, check the author and version, then, as a user, create a cloud
   project, finish a video and export it. Only this step proves the workflow works end to end.

A successful build, a successful type check, a working web page and a working cloud project are
four different pieces of evidence. Do not report one of them as "everything passes".

### Migrating older projects

hs never upgrades a project by itself; each project keeps the SDK and Runtime pinned in
`flow.runtime.json` (older projects: `.flow/runtime.json`). Run `hs flow upgrade --check` in the
project to see every release in between and which ones need code changes, then stop its dev
sessions and run `hs flow upgrade`. It checks the upgrade on a copy and changes nothing if the
build or type check fails. Do not delete the pin to force an upgrade, and do not call exports
from newer docs against an older SDK. See [Upgrading](upgrading.md).

The migration notes, newest change first, are bundled with the plugin:

- [MIGRATION-0.6.md](../skills/flow-development/references/sdk/MIGRATION-0.6.md): MCP protocol
  `2026-07-28`, official tool changes and every 0.6.x release.
- [MIGRATION-0.5.md](../skills/flow-development/references/sdk/MIGRATION-0.5.md): speech
  interfaces.
- [MIGRATION-0.4.md](../skills/flow-development/references/sdk/MIGRATION-0.4.md): SDK 0.3's
  `serveHuashengGui` / `getMTProject` / `notifyMTProjectUpdated` became `serveFlowProject` /
  `getSnapshot` / `notifyFlowProjectUpdated`, and the snapshot became
  `{revision, timeline, presentation?}` instead of a bare MTProject.

The installed project also carries them in `node_modules/huasheng-flow-sdk/docs/`.

## Standard for development agents

With the hs plugin installed, use `flow-development`; an MCP-only client calls
`hs_help` with `topic: "flow-dev"` for the same guidance. The agent first checks the installed SDK, then works
through init → edit → dev → check → pack → publish → verify as a user. The
[Flow authoring guide](../skills/flow-development/references/flow-guide.md) can be handed to an
AI as is.

Commands run through `hs_read`, `hs_write` or `hs_commit` by risk; `hs flow publish` goes through
`hs_commit` and needs your consent. Long MCP operations return a job; follow it with `hs_job`. A dev
job stays `running` after it is ready. Record the job ID, session ID, the plugin, project and user
directories and the Web URL. The local protocol pid `2233` is not a cloud project ID; never pass it
to cloud commands. `hs_write` with `command: "flow shell"` and a `script` runs checks inside the
matching session. After reconnecting, check the
current state before creating or publishing again. If publishing times out, recover with
`hs flow publish --resume` in the original project. The agent edits source with its own file
tools; hs MCP has no general file editing tool.
