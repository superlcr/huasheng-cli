# Flow author development handbook

SDK **0.6.23** speaks only MCP `2026-07-28` (servers use `@modelcontextprotocol/server` 2.x) and supports both ASR gateway contracts. This describes source capabilities, not proof that an installed CLI, existing project or deployed environment has upgraded. Check the project's package manifest, lockfile, actual SDK exports and `flow.runtime.json` first; do not remove the Runtime pin to force an upgrade.

Use this handbook to develop a Flow with a coding agent. The installed SDK's `docs/PLUGIN-SPEC.md` defines configuration and protocols; `dist/index.d.ts` defines callable APIs; `dist/mt-project.d.ts` defines timeline fields. Preserve required configuration identifiers exactly. They are not instructions to install additional host software.

## 1. The deliverable and SDK responsibilities

A Flow is a reusable video creation program. It interprets user input, uses production tools, persists project state, and exposes the result for Huasheng preview and export. The default starter provides a basic narrated-video workflow; the explicit blank scaffold only provides interfaces. Neither substitutes for testing your business requirements.

The SDK provides two directions of integration:

| Direction | API | Responsibility |
| --- | --- | --- |
| Flow calls Huasheng | `tts`, `asr`, `materialSearch`, other generated functions | Production capabilities; the model also has corresponding official gateway tools |
| Flow notifies Huasheng | `notifyFlowProjectUpdated()` | Ask the host to reread the snapshot after a persisted change |
| Flow wakes the agent | `notifyAgent({ id, message })` | A plugin-owned background job has a result; when the agent is idle the host starts a platform turn so it continues (PLUGIN-SPEC, plugin-owned background tasks) |
| Huasheng calls Flow | `FlowProjectProvider`, `serveFlowProject` | Project snapshot and author-implemented GUI operations |

Before coding, define inputs, intended output, persistent data schema, model operations and GUI needs. Read installed function signatures/results; do not guess gateway arguments from tool names.

Besides the package, every Flow should ship a **detail page file, `DESCRIPTION.md`**, in its root (see "Detail page" in section 8). It becomes the 技能描述 (description) and 如何使用 (usage) sections of the Flow's detail page on Huasheng, which users read to decide whether to use it; without it the page has only the cover and the one-line summary. `README.md` is for developers and never appears there.

The templates and this handbook use TypeScript, executed by the Bun included in Runtime. The platform starts processes exactly as `.mcp.json` declares, so model-tool servers may use another language, but their interpreter and dependencies must ship in the package; the platform only guarantees bun and bash. The project data server must use the SDK's `serveFlowProject`. Do not download interpreters during init/dev or tool execution. For transcoding use the `ffmpeg` / `ffprobe` commands bundled in the sandbox image (see PLUGIN-SPEC "ffmpeg"); for recording and other capabilities prefer the platform SDK; confirm platform support for additional native tools instead of installing a system environment from a Flow.

The default `hs flow init` now generates a basic narrated-video workflow: script,
storyboard approval, narration, footage and preview. Use `--template blank` for the
minimal interface skeleton. The project data file is yours to name and
design; the platform only defines the snapshot `getSnapshot` returns (the video starter
uses `doc.json`). In the starter, tools and GUI edits write through `update` (file lock,
re-read under the lock, atomic replace) and the agent may edit the file directly, then
call `notify_flow_project_updated`; `update` re-reads every time, so it keeps the agent's
edits. During development, have your coding agent write a skill that explains every field
(meaning, writer, which tool produced each URL): when a snapshot is rejected the reason
names the snapshot path and media node `name`, and the runtime agent uses that skill to
fix the field, so keep node names traceable to your data. Implement the optional
`onSnapshotRejected` on the provider to see every rejection during development.
The blank template remains illustrative and needs production persistence work.

## 2. Start a project

Install hs (see the hs README) and sign in. The CLI, MCP and published Flows run on macOS (Apple Silicon and Intel), Windows x64 and glibc Linux x64; there is no Linux arm64 build. Local init, dev and pack run on macOS 13 or later (Apple Silicon and Intel) and on Windows x64 with WSL 2, where hs provisions its own private engine; on Linux hs installs the CLI only, without a local development engine. Intel Macs are supported, but full local Flow development has not yet been verified on Intel hardware. Use desktop Chrome for browser testing.

```sh
hs auth login
hs flow init my-flow
cd my-flow
hs flow dev
```

Init downloads a private environment and installs Linux dependencies. Dev stays in the foreground and prints the current Web URL, shell command, Plugin / Project / User paths. Open that URL, allow the browser's local network permission if requested, and create the project in the website. Follow the current connection defaults; do not import certificates or weaken browser settings.

Dev has three modes: no creation arguments opens web creation; `--project-dir /absolute/existing-project` reopens a project; `--script @brief.txt --project-dir /absolute/new-project` initializes directly. A new path must not exist. Do not pre-create an empty directory: existence selects the existing-project mode. Local creation arguments are defined by `hs help flow`, not all cloud project creation options.

Each dev owns one project/container/session. Several sessions may share one Flow source with distinct project directories. Keep each URL and session ID together. Local protocol pid `2233` is never a cloud project ID.

## 3. Files and runtime directories

| Plugin file | Purpose |
| --- | --- |
| `.claude-plugin/plugin.json` | Identity, version, platform configuration |
| `.mcp.json`, `settings.json` | Process entrypoints and main agent selection |
| `agents/main.md` | Business steps, tools, completion criteria |
| `skills/` | Business knowledge for the Flow's own runtime agent |
| `src/project.ts` | Persistent data and timeline conversion |
| `src/provider.ts` | Snapshot getter and GUI handlers |
| `src/flow.ts` | Model-facing business tools |
| `package.json`, `bun.lock`, `flow.runtime.json` | Dependency and execution version pins |
| `flow.pack.json` | Author build and ZIP file selection |
| `.flow/` | hs local state (locks, upgrade staging, pack output); ignore the whole directory and keep no configuration there |

Plugin source and Linux node_modules are edited/read on the host and mounted at `/plugin` in the current container. Project business data defaults to `~/.hs/projects/<uuid>` on the host; use `CLAUDE_PROJECT_DIR` in code, never a hardcoded development pid or host path. Shared user data defaults to `~/.hs/users/<uid>`; use returned/runtime-provided paths and do not invent `CLAUDE_USER_DIR`. Other managed tools, logs and caches default to `~/.hs` unless the user specifies a location.

Model tools and the provider are separate processes: share files, not module memory. Do not store business data in plugin source or overwrite Linux dependencies with host npm installs.

There are three different skills: the hs plugin's `flow-development` teaches a coding agent; the generated project's `.claude/skills/project-snapshot` helps the developer understand project snapshots (like the Flow's `skills/project-snapshot`, it is generated at init from the SDK's `docs/PROJECT-SNAPSHOT.md`); the Flow's `skills/` teaches its own production agent.

## 4. Implement the provider

The scaffold's `load`, `toMt`, `update` are plugin functions, not SDK exports. Preserve the generated MCP entrypoints and implement `src/provider.ts`:

```ts
import { serveFlowProject, type FlowProjectProvider } from 'huasheng-flow-sdk'
import { load, toMt, update } from './project.ts'

const provider: FlowProjectProvider = {
  async getSnapshot() {
    const doc = load()
    return { revision: doc.revision, timeline: toMt(doc) }
  },
  async onProjectRename({ name }: { name: string }, context?: { signal: AbortSignal }) {
    await update(doc => {
      context?.signal.throwIfAborted()
      doc.title = name
    })
  },
}

await serveFlowProject(provider)
```

`getSnapshot` returns `{ revision, timeline, presentation? }`, not a bare MTProject. Derive it from current business files on every read. A getter must not run an LLM, synthesize audio or mutate data. Do not keep a second published-snapshot file. Throw on read failure so the platform retains the last valid snapshot. `null` explicitly means no video yet, so the project page stays in full-screen chat; it is not an error fallback. Return a valid empty timeline if an initial timeline is needed; an empty timeline is not an exportable video.

The project page shows only what the snapshot says. It stays in full-screen chat when `getSnapshot` returns `null`, `timelines` is empty, the picture track only has plain `placeholder` nodes without `pending`, or there is only audio. It switches to the editor (preview, timeline, transcript and chat together) as soon as the picture track has one `video` / `image` / `prefab` node with a `src`, or one `placeholder` with `userData.pending: true` (or `failed: true`). Once the user confirms the storyboard, publish a skeleton with one pending placeholder per clip and notify the platform, then replace placeholders clip by clip and notify after each; do not wait until everything is finished to publish the first snapshot. See "页面什么时候进入编辑页" and "渐进出片：先交骨架，再逐镜替换" in PROJECT-SNAPSHOT.md.

Revision is a nonnegative, nondecreasing integer. A lower value is rejected. The current platform compares the full snapshot, so changed content with the same revision can update, and a revision-only change can also update. Increment on business mutations, not on every getter call. Read revision and content from the same state.

**The SDK exposes `onProjectRename({name}, {signal}): Promise<void>`.** Names are 1–80 Unicode code points. GUI edits have a 20-second deadline. Pass the signal to asynchronous operations and check it before committing the change. It has no `onSubtitleColorChange`, `commands`/`edits` object or public snapshot `metadata` field. Adding arbitrary callbacks does not make the GUI call them. Extend platform and SDK contracts first.

After a successful GUI handler, the platform rereads automatically. Reuse business functions in a separate model-facing tool if the model needs the same operation; provider handlers do not automatically become model tools.

## 5. Persist and refresh

| Writer | Refresh |
| --- | --- |
| Model edits files directly | Built-in `notify_flow_project_updated`; inspect its change/rejection result |
| Flow tool, hook or background task | Save, then `await notifyFlowProjectUpdated()` |
| GUI handler | Return successfully; platform rereads |
| No explicit notification | Runtime rereads before finishing the run |

Do not add a custom `publish_preview`, a published-snapshot file or a Stop hook solely to refresh the preview. Snapshot refresh is separate from `hs flow publish`, which publishes the plugin version.

In the Huasheng host, `await notifyFlowProjectUpdated()` waits for the snapshot reread. A rejected snapshot throws `FlowProjectError(-422)` with the reason. A connection failure also rejects. With no configured host, the notification returns immediately.

Persistence requirements:
- Initialize only when the file is missing. Invalid existing JSON or permission errors must fail, never silently return defaults and overwrite data.
- Preserve unknown fields and read revision/content consistently.
- Use a temporary file in the same directory and atomic replacement to avoid partial JSON reads.
- Atomic replacement does not prevent lost updates. Coordinate MCP processes and GUI writers with a shared lock or one writer, re-reading the file under the lock instead of caching it. Direct model edits cannot take the lock: writers that re-read before every write keep them; to avoid the model editing while a tool runs, say so in its instructions (see "agent 直接改的约定" in PLUGIN-SPEC).

The blank scaffold illustrates interfaces, not production persistence. Its catch-all fallback is not a production error-handling pattern. The default video starter uses a shared write lock and atomic replacement for tools and GUI edits; the agent edits the file directly.

## 6. Timeline and presentation

`timeline` is MTProject. Root `id`, `composition.size` and `composition.duration` must satisfy the installed SDK. Durations are seconds. `timelines` is optional/nullable in the type; an explicit array is usually easier to maintain. Validate with `MTProjectSchema`; the platform also validates media addresses.

Presentation is optional UI assistance in the same revision:

```ts
import type { ProjectSnapshot } from 'huasheng-flow-sdk'

const snapshot: ProjectSnapshot = {
  revision: 1,
  timeline: {
    id: 'main',
    composition: { size: [1920, 1080], duration: 10 },
    timelines: [],
  },
  presentation: {
    chapter: { chapters: [4] },
    scripts: {
      cues: [
        { start: 0, end: 4, text: 'Part one' },
        { start: 4, end: 10, text: 'Part two' },
      ],
    },
  },
}
```

This is a structure example, not a finished video: it has no picture or audio. Chapter cut points are sorted seconds excluding zero and the end. `scripts.cues` feeds the transcript list on the left of the editor. Each cue must start before it ends; cues should be sorted and non-overlapping (violations only produce a warning, not a rejection); derive actual timing from voice alignment plus each segment's timeline offset.

Captions in the video and the transcript on the left are two separate things:

- `timeline.subtitles` (the MTProject subtitle track) is drawn over the video in the web preview and burned into exports (`mt_to_video` and local export). It does not feed the transcript list. It is optional: the platform can burn captions for you, but you decide whether to use it.
- `presentation.scripts` only feeds the read-only transcript list on the left of the editor (click a line to seek). It never appears in the preview picture or in exports.

Pick one: (1) captions are already in your frames (html clips with text, or you burned them yourself): do NOT set `timeline.subtitles`, or the video gets two layers of captions; still set `presentation.scripts`. (2) Let the platform burn captions: set `timeline.subtitles` and also `presentation.scripts`, generated from the same timed sentences, and update both on edits. (3) No captions in the video: leave `timeline.subtitles` out; `scripts` is still useful as a transcript. Details are in the 字幕 (captions) section of `PROJECT-SNAPSHOT.md`.

### Project cover

`presentation.cover: { url }` is the project's own cover, shown in the project list and the sidebar. It is not the Flow cover from `hs flow publish --cover`, and the platform never falls back to the Flow cover. You can include one as soon as there is a picture and replace it in the final snapshot:

- When present it becomes the project cover. When absent the previous cover is kept (absence is not a deletion). A project that never had one shows the platform placeholder.
- When it accepts the snapshot, the platform downloads the image, converts it to JPEG and stores it with the project, so expiring URLs from platform tools work. A new cover needs a new URL: the platform compares URLs without the query string, and sending the same URL in every snapshot is fine.
- URL rules match timeline media: BOSS, BFS or URLs returned by platform tools; upload local sandbox files with `oss_upload_presign` and write the returned `url`. An unreadable URL, a URL that does not end in .png / .jpg / .jpeg / .webp, an image that is not JPEG / PNG / WebP, or a file over 10 MB rejects the whole snapshot; a URL that no longer exists only skips the cover.
- Use 16:9, at least 640×360. The list crops it to 312:176 around the center, so a portrait video needs a separate landscape cover.
- Store the cover URL in the project files and read it in `getSnapshot`; do not generate images in the getter. When the creator asks for a different cover in the conversation, the Flow updates it and submits the snapshot again; the platform has no separate cover picker. Full rules: "项目封面" in PROJECT-SNAPSHOT.md.

There is no HTML node: record HTML with the `html-to-video` command, then use a video node. Unfinished visuals can use placeholders with duration instead of fake media URLs. Check node size/position: with a centered anchor, `[0,0]` is not the canvas center. Follow Runtime media URL and project-relative-path rules; arbitrary host paths are not browser media. **Write URLs returned by official tools into project files and the snapshot as they are; use expiring URLs while they are valid.** Submit them in a snapshot before they expire: the platform copies them to long-term storage or stores the internal address when it receives the snapshot. If the plugin needs the file contents itself, or needs the same file after the URL expires, choose what fits: download it into the project directory while the URL is valid, or call the tool again for a new URL after it expires. Files generated in the sandbox are uploaded with `oss_upload_presign` first, then the returned `url` is written (local preview also accepts readable files under the project and user directories). See "资源地址" in `PLUGIN-SPEC.md`. Do not advertise unsupported node-edit capabilities.

## 7. Tools and agent instructions

Use `video_url` directly when generation finishes. An explicit `asset_id: null` means this generation created no library entry. Older services may omit `asset_id`, leaving registration unknown. When the user asks to save the video, check existing items with `assetList`. If a new entry is needed, explain the duration-based analysis charge and obtain consent before calling `assetAdd`. Use the ID returned by registration. Never infer an ID from the URL or automatically repeat generation or registration because an ID is missing.

### Check the balance before spending

A Flow that dispatches many sub-agents or calls paid tools in bulk can spend all of a user's points in minutes, before the user sees any plan. Before starting, and before dispatching a batch of sub-agents or a workflow, call `getPointBalance` once (the model calls the official tool `get_point_balance`). If the estimate does not fit, tell the user first and let them choose a smaller scope, batches or a top-up. The call is read-only, costs nothing and only returns the balance of the project owner.

- The fields match the points shown in the web membership info: `total_remain` (usable points, after expired ones, excluding frozen), split into `package_remain` (membership and granted) and `single_remain` (purchased separately), plus `frozen_amount`. Compare against `total_remain`. Model calls in progress and unfinished async tool tasks are deducted when they finish, so leave a margin.
- Every call reads the live balance. Too many queued calls from one user fail with retryable `-503`. Do not poll; check at the decision points.
- If the balance cannot be read the call fails with `-502`; do not treat that as insufficient points.

```ts
import { getPointBalance } from 'huasheng-flow-sdk'

// Call before dispatching sub-agents: perAgent is your Flow's measured cost per sub-agent. Returns undefined when it fits, otherwise what to tell the user first
export async function budgetWarning(count: number, perAgent: number): Promise<string | undefined> {
  const { total_remain: left } = await getPointBalance({})
  const need = count * perAgent
  if (left >= need) return undefined
  return `This needs about ${need} points and about ${left} are left. Ask the user whether to run ${Math.floor(left / perAgent)}, work in batches, or top up first.`
}
```

Add a line to `agents/main.md` as well: "Before dispatching 3 or more sub-agents or running a workflow, call `get_point_balance`; if the estimate exceeds `total_remain`, tell the user before starting."

Platform functions accept `GatewayOpts.onProgress` in their second argument. Official tools report real progress when their upstream has it; forward it with `onProgress: (p) => reportProgress(ctx, p)` as progress for the current MCP request, and pass the request's cancellation signal to `signal`. Progress resets the inactivity timer within the Runtime’s total time limit.

Use the official MCP SDK in `src/flow.ts`, with precise schemas, descriptions and model-readable results. Only read-only tools get `readOnlyHint: true`; report failures with `isError`. Keep logs off MCP stdout. The platform does not support MCP `input_required`; a tool that returns `inputRequired(...)` fails with `NOT_SUPPORTED`. A tool times out after 5 minutes without a result or progress: report progress with `reportProgress(ctx, …)` during long work, or set `timeout` on the server in `.mcp.json` (milliseconds, at most 125 minutes; a hard per-call limit for that server). Inspect generated SDK signatures before calling gateway functions, forward cancellation where supported, and store media results inside tools rather than asking the model to copy URLs/secrets. Runtime supplies gateway access; never embed account credentials. Progress does not grant unlimited execution time; follow platform timeout/background-work rules.

Wrap an ordinary MCP tool handler in `withFlowErrors` when registering it to preserve a custom error code, message, retryability and optional detail. An explicit tool error can return `isError: true` with those fields in `structuredContent`. When an unwrapped third-party MCP tool handler throws, MCP SDK 2.4 converts the exception to text. The host retains the message and reports the generic code `-500`. Project editing callbacks registered by `serveFlowProject` preserve these fields automatically, so they can throw `FlowProjectError` directly.

```ts
import { McpServer } from '@modelcontextprotocol/server'
import { FlowProjectError, withFlowErrors } from 'huasheng-flow-sdk'
import { z } from 'zod'

const server = new McpServer({ name: 'draft', version: '1.0.0' })
server.registerTool('check_title', { inputSchema: z.object({ title: z.string() }) },
  withFlowErrors(async ({ title }: { title: string }) => {
    if (!title.trim()) throw new FlowProjectError(-1028, 'A title is required', { retryable: false })
    return { content: [{ type: 'text' as const, text: title }] }
  }))
```

Prefer named object fields for model-facing parameters. The current model gateway rejects some tuple-generated JSON Schemas: expose a gradient as `{ position: number, color: string }[]`, rather than `[number, string][]`, and convert it internally if needed. Passing type checks and connecting MCP servers do not prove the model accepts their schemas; send an actual chat turn to verify.

Use `listBgm`, `recommendBgm` and `ossUploadPresign` for existing platform capabilities. The platform supplies and verifies user/project identity; never embed keys or implement a parallel HTTP/MCP client. Model agents can use the host-injected MCP tools directly; TypeScript business tools call the SDK. Ordinary ASR/TTS is not proof of support for lyrics, Cantonese/reference-text forced alignment, sound effects or song generation. Inspect the actual tool contract.

Init copies `skills/project-snapshot` and the editor skill from the SDK's `docs/PROJECT-SNAPSHOT.md`, `dist/project-snapshot.d.ts` and `dist/mt-project.d.ts`. After that the project owns them and may adapt them; installing dependencies or upgrading the SDK never overwrites them. After an upgrade, compare them with the new SDK's files and update them yourself. TTS returns optional `duration_ms`; use ASR `duration_ms` when absent. Sentence/word captions use ASR `sentences` / `words` with `start_ms` / `end_ms`. Preserve the author's caption text and do not claim an alignment success flag that the service does not return.

For one-shot model judgements (picking or cropping images, splitting captions, choosing keywords, translating), call the SDK's `llm()` from plugin code: each call is one model request, the platform adds the credentials, images can be passed directly, and no system prompt or tools are added. The agent's Bash has no model gateway address or credentials, so do not call the model from Bash scripts; put the judgement in a plugin tool. Subagents, workflows and background tasks run as standard Claude Code; agents can continue an earlier subagent with `SendMessage`, and reasoning depth uses the official `effort` field. The fields the platform adds to the Claude Code format (`peanut` in `plugin.json`) are listed in PLUGIN-SPEC "花生平台扩展的字段".

Put business steps in `agents/main.md`, and schema/units/editable fields/tool choices/completion criteria in the Flow's skills. Explain actual audio duration, incomplete assets, and targeted edits without recreating the whole video. Keep detailed SDK references available on demand rather than injecting the entire manual every turn.

Use MCP Apps only for custom interactive tool cards. Cards, the project provider and the main video editor are separate interfaces. Persist card decisions in project files so reload works; see PLUGIN-SPEC for the full protocol.

## 8. Test, package and publish

Copy the dev session's shell command into another terminal:

```sh
hs flow shell <session-id>
bun run typecheck
```

The scaffold provides `typecheck` and `build` (`scripts/build.ts` bundles `src/*.ts` with dependencies into `dist/*.js`, because the cloud sandbox has no node_modules). The build is declared in root `flow.pack.json`; hs runs it before the dev snapshot and before pack. The platform does not recognize `scripts.build`, build or watch. `files`/`exclude` select the ZIP; the template ships manifests, agents, skills, hooks and `dist/`. Restart `hs flow dev` after source edits. To add a dependency, update both `package.json` and `bun.lock` in the Flow directory (with Bun installed, `bun add --lockfile-only <pkg>` changes only those two files), then restart `hs flow dev`; hs installs it for Linux before starting. Changing only `package.json` stops dev with `FLOW_LOCK_OUTDATED`. Do not run `bun add` inside `hs flow shell`: the node_modules there are read-only. The session shell is for checks and tests, not for dependency or source changes (edits only affect the current snapshot).

Exercise creation, model changes, GUI rename, preview refresh, reopen with the same project directory, and malformed-data failure without erasing files. For video-producing Flows check audio, timing, subtitles, visuals and exported output. Typecheck alone is not browser or cloud acceptance.

Stop the plugin's dev sessions, then:

```sh
hs flow pack
hs flow specs
hs flow publish --name "My Flow" --summary "What it does" --cover <image>   # also sends DESCRIPTION.md
hs flow show <returned-flow-id>
hs flow ls --mine
```

### Detail page (DESCRIPTION.md)

**Write one for every Flow.** The Flow's detail page on Huasheng is this file: everything before the first usage heading is the description, everything after it is the usage section. Without it both sections are empty and users have to guess from the cover and summary.

| Step | What hs does |
| --- | --- |
| `hs flow init` | Writes a template whose first line is the `<!-- hs:description-template -->` marker; delete it when done |
| `hs flow pack` | Warns (never fails) when the file is missing, still the template, has no usage section, exceeds 1 MB or references media the page cannot show |
| First `hs flow publish` | Sends `DESCRIPTION.md` (or `--description <file>`) with the new Flow; warns before uploading when there is none |
| `hs flow edit <id> --description DESCRIPTION.md` | Updates a published Flow's page as a content-only version, reviewed like any other |
| Later `hs flow publish` | Checks the live page afterwards and, while it is empty, prints the `hs flow edit` command to run |

The split matches the website's markdown upload: at the first heading containing 如何使用, 使用方法, Usage or How to use; the heading line is dropped (the page has its own titles); `#` inside code blocks is not a heading; without such a heading the whole file is the description and usage stays empty.

Suggested layout: title and a one-line pitch; what it makes (inputs, output format, length, style, narration and subtitles, audience); samples; `## 如何使用` (or `## Usage`) with the steps a user follows; notes on time, cost and limitations. Use the language of your users.

Limits: at most 1 MB of text; markdown and safe HTML render, scripts, styles and inline `style` attributes are removed. Images, video and audio show only from absolute `https` URLs. A relative path to a file inside the Flow directory is uploaded by hs to Huasheng's public attachment bucket and replaced with its https URL (images PNG/JPG/GIF/WebP up to 10 MB, video MP4/WebM/MOV up to 200 MB, audio MP3/M4A up to 50 MB); your source file is not changed. Keep screenshots and samples in a directory that is not packed, such as `docs/`. Write for users (what to provide, what they get, how long, what it costs, what is not supported), not for developers. `--field description=@a.md` / `--field usage=@b.md` still set one section, but not together with `--description`.

Publishing requires task authorization and account permissions and creates or updates a public version as soon as it passes review. Publish rebuilds and repacks; it does not consume the earlier pack ZIP argument. Exclude credentials/project/user data from the package. Reconcile an uncertain publish with `flow publish --resume` from the original plugin directory instead of creating again. Verify a cloud project using the new version; production/export may spend credits and must stay within the user's scope.

## 9. Coding-agent handoff

With the hs development plugin installed, a user can ask:

> Build a Flow that makes narrated videos from scripts. Read flow-development, the installed SDK handbook and types first. Confirm versions and available callbacks, explain the data/tool design, implement in my workspace, use hs for dev and container checks, return the browser URL, then package it. Do not publish yet. Report every unverified step.

The coding agent edits files with host tools; hs MCP manages execution. It is distinct from the Flow's production agent. Browser sign-in and required native/browser approvals belong to the user. Before handing over, have the coding agent write `DESCRIPTION.md` as in section 8 (template marker removed, no detail page warnings from `hs flow pack`). Deliver source location, actual versions, checks performed, session/preview or archive path, and unverified items; build success alone is not a working-flow claim.

## Host user storage and package contents

New Runtime versions expose `FLOW_USER_DIR` to plugin MCP processes and hooks. It is the host-assigned writable directory shared across this user's projects; an empty value means unavailable. Do not infer paths from IDs. Use a Flow-specific subdirectory and coordinate concurrent writes.

`hs flow pack` first runs the optional root `flow.pack.json` build, then selects files with its `files` allowlist and `exclude` rules, zips them (without `.git`, hs's `.flow/` state or the container's development dependencies), and checks the plugin specification against the extracted archive. It writes to `.flow/pack/` by default. Without `flow.pack.json`, the legacy root `.flowpackignore` still applies; without either, everything ships. `.claude-plugin/plugin.json` and `.mcp.json` always ship. Update the selection when adding credentials, local data or large files. Do not ship symlinks or fonts without distribution rights. Studio sets the upload size limit and signs a direct upload to BOSS. Older runtimes may still reject packages over 20 MiB; update the CLI and run `hs flow upgrade` in an existing project. `peanut.assets` no longer has any effect.
