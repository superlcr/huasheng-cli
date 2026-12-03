# hs CLI guide

[简体中文](cli.zh.md) · **English**

This page is for people who run `hs` commands directly. For installation, sign-in, and AI client
setup, see the [main README](../README.md). For `--json`, exit codes, and batch jobs, see
[Scripting and automation](automation.md).

Every command here also accepts `--json`. `hs help` shows the main workflow and the command
sections; `hs help commands` is the complete index, with each command's standard-only and spending
marks. `hs help <command>` is the reference for one command group; `hs help make` covers everyday
use and `hs help make-advanced` covers limits, recovery, JSON output, and errors.
Options belong to their command and action. Unknown or inapplicable options, missing values,
and invalid value types are rejected before anything runs.

Progress messages use English: ordinary milestones use the terminal text colour, success uses green, warnings use yellow, and failures use red. Project creation and file saving appear once; routine auto-replies are summarized. Recovery commands appear when action is needed. `--json` retains full detail and operation data.

## How commands are shaped

- **The object comes first, as a plain argument.** `hs clip edit 3 --text "..."`,
  `hs project show <pid>`, `hs history goto 2`, `hs task wait export:<task_id>`. A clip is its
  position or its 9-digit clip id (`hs help ids`).
- **The owning video is `--pid`.** Run `hs use <pid>` once and leave `--pid` off from then on. An
  explicit `--pid` always wins. `hs make` is the exception: without `--pid` it starts a new video.
- **Spending commands take `--estimate`.** It shows the price and changes nothing. What was actually
  spent is in `hs account bill`.
- **Long work is a task.** A command that starts work Huasheng keeps doing after it returns prints
  a `task` such as `export:<task_id>` or `op:<id>`. `hs task ls`, `hs task wait <task>` and
  `hs task stop <task>` work on every kind.
- **Standard-editor commands** (storyboard, clips, motion graphics, style, history, AI clip video)
  work only on videos made with the standard Huasheng editor. A Flow video refuses them with
  `STANDARD_PROJECT_ONLY` before anything changes. `hs publish` works on both (see below).

## Quick start: one command

```bash
hs make --script "Three little-known facts about Hangzhou's West Lake" --out ./out.mp4
```

`hs make` runs the whole workflow for you: it answers the agent's questions, approves the
storyboard, waits through production, and downloads the finished file.

```bash
hs make --script @script.txt --out ./video.mp4              # a script from a file
hs make --audio ./narration.m4a --out ./video.mp4           # your recording is the narration
hs make --script "Song dynasty tea whisking" --mode mg      # motion graphics, not footage
hs make --pid 123456789012345 --mode auto                   # resume where it stopped
```

`--mode` picks how the video is built: `clip` cuts from footage, `mg` adds motion graphics, and
`auto` (the default) lets Huasheng decide.

**`hs make` approves the storyboard for you, and that spends credits.** That is what "one
command" means; it prints what the approval cost. To read the storyboard and its price before
anything is charged, take the long way round below. If `make` stops anywhere, it prints the exact
command that continues from that point. Copy that line rather than re-running your original one,
which would start a second video.

Optional project language: use `--locale en-US` or `--locale zh-CN` with `hs project create` or a
new `hs make --script "..."` or `hs make --audio <file>` request. `en-US` makes an English video;
omit it for Chinese. `hs make --pid <pid>` resumes in the video's own language and does not accept
`--locale`.

## The long way round: step by step

`hs make` is those steps in a loop. Run them yourself when you want to read the storyboard,
rewrite narration, or change the look before paying for production.

**1. Sign in once.** The CLI and every AI client share `~/.hs/credentials.json`.

```bash
hs auth login
hs account          # a credit balance confirms you are signed in
```

**2. Start a video and remember it.** `hs use` saves the project id so every later command can
drop `--pid`.

```bash
hs project create --script "Three little-known facts about Hangzhou's West Lake"
hs project create --audio ./narration.m4a                      # audio mode; add --transcript @words.txt if you have it
hs use 123456789012345
```

**3. Wait for Huasheng to need you.** It plans on its own and stops when it has a question or a
storyboard. `hs wait` blocks until one of those happens.

```bash
hs wait                        # returns at PAUSED, PLAN_READY, READY, or FAILED
hs chat answer "Keep it light and fast"
```

`hs chat send` gives a direction at any time, not only when asked. Attach `--clip 3` or
`--animation 2` when "this" should mean one exact storyboard item; omit both for a project-wide
request. `hs chat history` shows what has been said so far.

```bash
hs chat send --clip 3 "find a calmer shot for this narration"
hs chat send --animation 2 "make this MG animation more concise"
```

**4. Read the storyboard and its price before paying.**

```bash
hs plan confirm --estimate     # what it will make, and what it will cost; approves nothing
hs plan confirm                # spends credits, starts production, and says how many
```

**5. Adjust the clips.** Production renders clip by clip; you can rework any of them.

```bash
hs clip ls                                   # every clip with length and footage
hs clip show 3                               # full narration and the footage in use
hs clip edit 3 --text "New narration"
hs clip split 3 --at 2                       # cut clip 3 after its second line
hs clip candidates 3                         # other footage for this clip
hs clip pick 3 --candidate 2
```

**6. Set the look and sound.** Run `hs style` with no arguments to see everything, or name one
item to be told what it accepts.

```bash
hs style                                     # every item and its current value
hs style bgm                                 # what this one accepts
hs style aspect 9:16
hs style subtitle-size 42
```

**7. Deliver it.**

```bash
hs export --out ./out.mp4                    # download the finished video
hs publish --title "West Lake"               # shows exactly what would be posted; posts nothing
hs publish --submit --title "West Lake"      # post it to Bilibili; this is public
```

`hs publish --submit` is the only command that makes anything public.

## Project states

```text
create → PLANNING
       → PAUSED       waiting for your answer       → hs chat answer
       → PLANNING
       → PLAN_READY   waiting for your approval     → hs plan confirm
       → PRODUCING
       → READY        ready to export or publish
```

| State | What it means | What to do |
| :--- | :--- | :--- |
| `QUEUED` | Waiting in line | `hs fast on --estimate` shows what priority costs; `hs fast on` takes it |
| `PLANNING` | Huasheng is thinking or working | Wait |
| `PAUSED` | **It asked you something** | `hs chat answer "…"`; if it is asking you to approve the plan, `hs plan confirm` |
| `PLAN_READY` | Storyboard ready; nothing has been charged yet | `hs plan confirm --estimate`, then `hs plan confirm` |
| `PRODUCING` | Rendering clip by clip | Wait, or edit clips that are already done |
| `READY` | Finished | `hs export` or `hs publish` |
| `FAILED` | Something went wrong | `hs project show` explains why in `reason` |

`hs wait` stops at `PAUSED`, `PLAN_READY`, `READY`, and `FAILED`. `hs project show` and `hs wait`
also return `next_actions`, which names what can happen from where you are; other commands add a
`next_command` to their `--json` output only when there is a command you can copy and run.
`hs help stages` describes each stage.

## Command reference

The commands come in five sections, the same as in `hs help`. Anything below that takes `--pid`
can omit it once you have run `hs use <pid>`. Commands marked **spends** can spend credits, go
public, delete for good, or replace hs; `hs help commands` marks the same ones.

### Make videos

| Command | What it does |
| :--- | :--- |
| `hs make --script <text\|@file> [--out <file>]` | Script or recording in, finished video out; see the quick start. **Spends** |
| `hs make … [--deadline <s>] [--stall-timeout <s>]` | `--deadline` caps the whole command (default: no limit). `--stall-timeout` stops after that long with no visible change (default 1800; `0` = never; live progress events extend it to at most 3× since the last visible change; a repair round that ends failed again without finishing a scene is not a change; time queued or waiting for a slot is not counted). Both stops exit `5` with a resume command |
| `hs project create --script <text\|@file>` | Start a video and print its `pid`. Free; with `--fast` it bills priority |
| `hs project create --audio <file\|url> [--transcript <text\|@file>]` | Audio mode: your own narration recording (a file, or a public URL) instead of `--script`. The transcript is optional; leave it out and Huasheng transcribes the recording. `hs` uploads the file itself |
| `hs project ls [--limit 20]` | Your recent videos |
| `hs project show [<pid>]` | State, settings, and what can happen next |
| `hs project rm <pid>` | Delete a video at once; it cannot be undone. **Spends** |
| `hs use <pid>` / `hs use` / `hs use --clear` | Remember, show, or forget the current video |
| `hs wait [--deadline <seconds>]` | Wait for a decision, completion or failure. At the deadline, a successfully read unfinished state returns `timed_out: true`, `still_running: true`, exit 0; query failures remain errors |
| `hs chat answer <answer\|@file>` | Answer the question it is waiting on; one answer per question, all in one command |
| `hs chat answer --video-generation @generation.json` | Fill in a pending AI video form; this submits paid generation. **Spends** |
| `hs chat send [--clip <#> \| --animation <#>] [--attach <id\|file\|url>] <message\|@file>` | Give a direction, optionally about one exact item. `--attach` (repeatable; at most 8 on a standard video, 100 on a Flow video) hands it files: on a standard video, footage from your library (a file or URL is added to the library first, billed like `hs material add`); on a Flow video the file is uploaded with the message as on the website, up to 2 GB each, and nothing is added to your library or billed. The total `--deadline` includes uploads and waiting for a task slot |
| `hs chat answer <answer...> --attach <file\|url\|id>` | Flow videos: send files with the answer, uploaded the same way |
| `hs chat queue` / `hs chat queue <item> --text "…" \| --remove \| --steer` | Flow videos: list the messages waiting while Huasheng is busy; reword a plain-text one, withdraw one, or hand one to the reply in progress |
| `hs chat retry` | Requeue a video that timed out waiting in the queue; uses one of today's new-video slots |
| `hs chat history [--limit 20] [--before <run_id>]` | What has been said so far; `--before` pages further back. On a Flow video it also says who opened each reply (you, a queued message, a background task reporting back, a platform notice), how it ended, every question with its options, refused commands and refused film updates |
| `hs chat watch [--live] [--deadline <seconds>]` | Follow along while it works; for a Flow video, until the whole session goes idle |
| `hs task ls` | Work still in flight for the video: exports, AI video generations, clip and voice changes, the current round, Flow background tasks |
| `hs task wait <task> [--deadline <s>]` | Read-only: wait for one task, given as the `task` value a command printed |
| `hs task stop <task>` / `hs task stop --all` | Stop one task, or every Flow background task. `run:<id>` stops the reply in progress only |
| `hs task background flow:<task_id>` | Flow videos: the reply stops waiting for a foreground task and goes on; the task keeps running and reports back when it ends |
| `hs view ls` | Flow videos: the cards the Flow opened on the project page (plan, picture picker, review form…) with their data |
| `hs view rpc --view <view_id> --body <json\|@file>` | Flow videos: for a host that renders cards itself, read a card's template and tool list (read-only JSON-RPC) |
| `hs view call --view <view_id> --name <tool> [--args <json>] [--call-id <id>]` | Flow videos: the host runs a card's tool when the user clicks the card; it can spend credits or change the video. **Costs credits**; an AI should not click cards for the user |
| `hs film show` | Flow videos: the finished video's timeline (tracks of pictures and sound), for a host that previews it in its own player. Some addresses are signed and expire after about 48 hours; read it again after that |
| `hs chat send --source-view <view_id> [--app-context <json>] <message>` | Flow videos: a message the card sends for the user (as cards do on the website), optionally with the card's context |
| `hs export [--out <file>] [--deadline <seconds>] [--watermark] [--ai-mark \| --no-ai-mark]` | Wait for rendering and download. No time limit by default |
| `hs export --no-wait [--out <file>]` | Submit and return the task at once; no download yet. `--out` is kept in the resume command |
| `hs export --task <task_id> [--out <file>]` | Keep waiting for an export already started, then download it |
| `hs publish [--title …] [--tag …] [--cover …] [--ai-label on\|off] [--set source=…]` | Export, then show the upload page link and exactly what `--submit` would post. `--ai-label` sets Bilibili's AI-content declaration (only allowed on videos narrated by a cloned voice); `source` is required for a reposted video |
| `hs publish --submit [--title …] [--tag …] [--cover …]` | Post it to Bilibili. **This makes it public and cannot be undone. Spends** |
| `hs fast` | The queue wait and the price of priority processing |
| `hs fast on [--estimate]` / `hs fast off` | Switch to priority processing, or back. Once queued, `on` is one-way and bills priority. `on` **spends** |

### Standard editor

These commands work only on standard videos.

| Command | What it does |
| :--- | :--- |
| `hs plan show` | The storyboard, or the written brief before there is one |
| `hs plan confirm [--estimate] [--deadline <s>]` | Approve it. **This spends credits and cannot be undone.** `--estimate` shows the storyboard and the price and approves nothing. The total `--deadline` includes waiting for a task slot and safely handing off the approved plan |
| `hs clip ls` | Every clip: length, footage, first line of narration |
| `hs clip show <clip>` | One clip in full |
| `hs clip edit <clip> --text "…"` | Rewrite the narration (readings set earlier stay with their words) |
| `hs clip edit <clip> --say "word=reading"` | Tell the narrator how to read a word (repeatable; `--say -` removes all) |
| `hs clip add --text "…" [--after <clip> \| --before <clip>]` | Insert a new clip |
| `hs clip rm <clip>` | Remove one |
| `hs clip split <clip> --at <line>` | Split after a line of narration |
| `hs clip merge <clip> --into <clip>` | Merge two neighbouring clips |
| `hs clip retry <clip>` | Rebuild a clip that failed |
| `hs clip dub <clip> [--text "…"]` | Re-record the voice for one clip; `--text` re-records only the words that differ |
| `hs clip dub <clip> --undo` | Put the previous recording back |
| `hs clip candidates <clip> [--from similar --like <uuid>] [--captions]` | Other footage for this clip; `--captions` adds what each piece shows |
| `hs clip pick <clip> --candidate <#\|uuid>` | Use one of them |
| `hs clip pick <clip> --file <mp4\|mov\|jpg\|png\|url\|id> [--start <s>] [--crop x,y,w,h]` | Use your own footage for this clip instead. Free; `--start` picks where in the file it begins |
| `hs clip srt [--out <file>]` | Export subtitles as SRT |
| `hs mg ls` / `hs mg show <animation>` / `hs mg hide <animation>` | List, show or hide motion graphics |
| `hs mg rm <animation>` | Delete an animation for good. **Spends** |
| `hs mg add --clip <#> ["what it should show"]` / `hs mg edit <animation> "what to change"` | Ask Huasheng to add or change one. These are requests in the conversation (the same as `hs chat send --clip <#>` or `--animation <#>`), so follow them with `hs wait` |
| `hs style [<setting> [<value>]]` | Read or change the look and sound; see below |
| `hs history ls` | Edit history and the checkpoints you can go back to |
| `hs history show <version>` | Look at a checkpoint without moving |
| `hs history undo` / `hs history redo` | Step back or forward one edit |
| `hs history goto <version>` | Jump to just after one of your instructions |
| `hs video models` | AI video models and their prices |
| `hs video generate --clip <#> --spec <json\|@file> [--estimate]` | Generate AI video for a clip; `--estimate` prices it and submits nothing. **Spends** |

Clip edits (`edit`, `add`, `rm`, `split`, `merge`, `pick`, `retry`) wait until the change is
applied. `--no-wait` returns once Huasheng accepts it, with a task `op:<id>`; `hs task wait op:<id>`
confirms it later. `applied: false` is not a failure: the change is still running.

#### Style

`hs style` sets the look and sound of a video. With no value it tells you what an item accepts;
for voices and music it fetches the current list.

| Item | Accepts |
| :--- | :--- |
| `aspect` | `16:9` or `9:16` |
| `portrait-style` | How the portrait version frames the picture: `frame` / `blur` |
| `voice` | A narrator voice, by id or name (`hs voice ls` lists them). Free until production starts; after that see below |
| `speed` | Speaking pace, 1.0 to 2.0 |
| `name` | What this video is called |
| `subtitle` | on / off |
| `subtitle-size` | 22 / 32 / 42 / 54 (a preset also sets the matching outline) |
| `subtitle-color` | `#text/#outline`, or a preset name |
| `subtitle-outline` | Outline thickness, 1 to 200 |
| `bgm` | A track name, an id, or `off` |
| `bgm-volume` | 1 to 100; to silence it use `bgm off` |
| `voice-volume` | 0 to 100 |
| `auto-dub` | Re-record the voice after you rewrite narration: on / off |
| `sync` | Re-search footage after you rewrite narration: on / off |

**Changing the voice after production has started** re-records every clip and re-renders the
video, billed per character. Credits spent are not refunded. After completion, the edit can be
undone if its checkpoint is available; inspect `hs history ls` first. `hs style voice <id> --estimate`
quotes it without changing anything. Without `--estimate`, hs makes the change and waits until
every clip is done. `--no-wait` returns at once with its task, and `hs task wait op:<id>` follows
the re-recording without changing the voice again. Videos narrated by your own recording have no
voice to change.

```bash
hs style voice 磁性男音 --estimate      # "about 16 credits (283 billed characters)"; nothing changed
hs style voice 磁性男音                 # do it, then wait for the clips
hs style voice 磁性男音 --no-wait       # do it and come back later
```

There are around 150 stock voices, plus any voice you cloned on the website. Each one has a
name and a short description of how it sounds, so narrow the list instead of scrolling it:

```bash
hs voice ls                       # all of them, with the default marked
hs voice ls --search <text>       # match on the name, the sound, or the id
hs voice ls --json                # adds preview_url, to listen before choosing
```

Anywhere a voice is asked for, an id or a name works, and part of a name is enough as long as
it matches exactly one voice. If it matches several, `hs` lists them and asks you to pick by
id. It will not guess, because the wrong voice means re-recording the whole video.

Changing the pace applies to previews and the export from then on; nothing is rebuilt.
`hs style speed 1.3 --preview [--clip <#>]` renders one clip at that pace to listen to and
changes nothing.

#### History

`hs history` works on two scales that do not mix. `undo` and `redo` step through individual
edits, one at a time. `goto` jumps to one of your instructions, to the state just after it.
`show` looks at a checkpoint without moving, so look first and jump second. A `goto` keeps where
you were one `hs history undo` away. Checkpoints appear once the video has been produced.

```bash
hs history ls
hs history show 2
hs history goto 2
hs history undo
```

#### AI video generation

For a ready project, generate directly with a clip and complete settings. `--spec` accepts JSON or
`@file`; alternatively supply all five of `--prompt`, `--model`, `--resolution`, `--ratio` and
`--duration`, with optional `--materials` JSON. Do not mix these forms. `--estimate` takes the same
inputs and needs no pending question when a clip is given.

Generation returns `accepted: true, applied: false` and a task `video:<run_id>`. Follow it with
`hs task wait video:<run_id>`; do not repeat generate to wait. If a submission response was lost,
`hs task ls` recovers the exact request from recent history without submitting again.

When you want the agent to propose settings first, use
`hs chat send --clip 1 "Generate a new scene for this shot"`, then read the pending form with
`hs project show --json` and answer it.

```sh
hs video models --json
hs video generate --clip 2 --spec @generation.json --estimate --json
hs video generate --clip 2 --spec @generation.json --json
hs task wait video:<run_id>
hs chat answer --video-generation @generation.json
hs chat answer "Cancel the video generation"
```

The settings file contains `prompt`, the exact catalog `model` name, `resolution`, `ratio`, integer
`duration` (5–15 seconds), and optional `materials:[{"id":123,"type":"image"}]`. Use local reference
ids from the form or `hs material ls --uploads`, up to 9 images and 3 videos with at most 15
reference-video seconds in total. Model specifications, material types and durations are checked
before submission. `hs video generate --estimate` without a clip prices the current form.
Estimates include reference charges and are not locked quotes. Automatic analysis of the generated
material may be billed separately and is not included. Like the web form, reference-video seconds
are rounded up before pricing; final billing may use fractional seconds and round only the total
credits. Plain text without `--video-generation` cancels or revises a request; it does not confirm
generation. Automated `make` stops at this form for explicit settings.

### Account

| Command | What it does |
| :--- | :--- |
| `hs auth login` | Sign in with your Bilibili account, in the browser |
| `hs auth login --no-browser [--port <n>]` | Sign in from a machine without a browser (SSH, server, container): open the printed address on any device, then paste back the address the browser lands on |
| `hs auth login --code <address\|code>` | Finish that sign-in in a separate command |
| `hs auth status` | Whether the saved session still works |
| `hs auth refresh` | Renew the session without signing in again |
| `hs auth logout` | Forget the saved credentials |
| `hs capabilities [--locale <locale>] --json` | See whether a new standard video can pin footage and whether the server accepts caption imports without an analysis fee. For an existing video, read `pinned_footage` from `hs project show --json`. |
| `hs account` | Your credit balance, batch by batch, with expiry dates, and your membership |
| `hs account bill [--pid <pid>] [--limit 20] [--type all\|in\|out]` | What the credits were spent on, with the per-item breakdown |
| `hs account bill --run latest` | What one round of work on the video cost, step by step |
| `hs material ls [--folder <id>] [--limit 20] [--status ready\|analysing\|uploaded\|failed] [--sort created\|updated] [--oldest]` | Your footage library, filtered and ordered |
| `hs material ls --uploads` | Files you sent while editing (never read; `hs material add <id>` reads one into the library) |
| `hs material add <file\|url\|id> [--name …] [--duration …] [--folder <id>]` | Add footage: files on this machine, public URLs, or ids of files sent while editing. Huasheng reads video before it can pick it, charged by the second; images are free. **Spends** |
| `hs material add <file\|url\|id> --estimate` | What adding would cost for the same files, without adding anything |
| `hs material rm <id>` | Delete footage for good. **Spends** |
| `hs material mkdir <name>` | Make a folder |
| `hs material mv <id> --to <folder>` | Move footage into one; `--to 0` is the top level |
| `hs material rename <folder> <new name>` | Rename a folder |
| `hs material rmdir <folder>` | Remove an empty folder |
| `hs pref ls` / `hs pref show <id>` | Style preferences, which belong to you rather than to one video |
| `hs pref add "name" "text"` / `hs pref edit <id> [--name …] [--content …]` | Save or change one |
| `hs pref rm <id>` | Delete one for good. **Spends** |
| `hs voice ls [--search <text>]` | Narrator voices, available before a video exists |

`hs material add`, `hs material rm` and `hs material mv` take several ids or files at once, up to
200. Offering footage with `--material` or `--folder` when starting a video does not force
Huasheng to use it.

### Flow commands

| Command | What it does |
| :--- | :--- |
| `hs flow ls [--search <text>]` / `hs flow show <id>` | **Use:** browse published Flows and read one's public details |
| `hs flow init [<directory>]` | **Build:** start a new Flow project |
| `hs flow dev [--dir <flow-dir>]` | Run a Flow locally against the Huasheng website |
| `hs flow shell <session-id>` | Open a shell in a running dev session |
| `hs flow pack [--dir <flow-dir>]` | Build and check the package |
| `hs flow upgrade [--check]` | Move a Flow to the SDK and Runtime this hs recommends; `--check` only reports |
| `hs flow publish [--dir <flow-dir>]` | Publish a new version for review. **Spends** (it goes public) |
| `hs flow ls --mine [--state active\|deleted\|all]` | **Manage:** your own Flows, including unpublished and deleted ones |
| `hs flow edit <id> --summary <text>` | Change a published Flow's details (`--name`, `--summary`, `--cover`, `--field <key>=<value>`); the change goes through review. **Spends** (it goes public) |
| `hs flow rm <id>` | Delete a Flow for good. **Spends** |
| `hs flow specs` / `hs flow fields` | Runtime sizes, and the extra display fields you can set |

The [Flows](#flows) section below explains each step.

### This computer

| Command | What it does |
| :--- | :--- |
| `hs upgrade` | Update hs to the latest release: SHA256-verified download for installer builds; npm / pnpm / bun global installs use that package manager. **Spends** (it replaces hs) |
| `hs upgrade --check` | Only report the installed and the recommended version |
| `hs version` | Print the version of hs (`hs --version` does the same) |
| `hs mcp serve` | Run as an MCP server so an AI client can use Huasheng; the client starts it |
| `hs help [<command>\|<guide>]` | The built-in reference |

## Tasks

Work that Huasheng keeps doing after a command returns is a task. Every command that starts one
prints its `task` value (also in `--json`), and `hs task` takes that value back unchanged:

| Task | Started by |
| :--- | :--- |
| `export:<task_id>` | `hs export`, `hs make --out <file>`, `hs publish` |
| `video:<run_id>` | `hs video generate` |
| `run:<run_id>` | `hs plan confirm`, `hs chat send`, `hs chat answer`, `hs mg add`, `hs mg edit` (a round of work) |
| `op:<id>` | Clip edits, re-recordings and voice changes hs is tracking on this computer |
| `flow:<task_id>` | Background tasks of a Flow video (sub-agents, workflows, shell commands) |

```bash
hs task ls
hs task wait export:<task_id> --deadline 60
hs task stop run:<run_id>
```

`hs task wait <task>` only reads. At `--deadline`, a task still running is a normal answer
(`timed_out: true`, exit 0). `needs_action: true` means waiting longer will not help: run its
`next_command`. `hs task stop <task>` cancels the work on Huasheng and deletes nothing; credits already
spent are not refunded. A clip change that was already sent cannot be stopped; undo it with
`hs history undo`. `op:` tasks live on this computer for 24 hours; the others are Huasheng's own
ids and work from anywhere.

## Credits and one-way steps

A command does what its verb says, including when that costs credits, which is normal here.
It says what it cost. Nothing asks "are you sure". To see the price first, add `--estimate`, or
use the read-only command in the right-hand column:

| Before you… | Look with |
| :--- | :--- |
| `hs material add <files>` | `hs material add <files> --estimate` |
| `hs plan confirm` | `hs plan confirm --estimate` |
| `hs video generate …` | `hs video generate … --estimate` |
| `hs style voice <id>` | `hs style voice <id> --estimate` |
| `hs fast on` | `hs fast on --estimate` (the same as `hs fast`) |
| `hs project rm <pid>` | `hs project show <pid>` |
| `hs publish --submit` | `hs publish` (same options, nothing posted) |

Four steps cannot be taken back: `hs plan confirm`, `hs fast on` while queued, `hs project rm`,
`hs publish --submit`. Most other steps are charged for the work Huasheng actually does, so they
cannot be priced in advance. Afterwards, `hs account bill --run latest` shows what a round came to,
`hs account` shows the balance and your membership, and `hs account bill` shows what the credits
were spent on.

An option `hs` does not know is an error, and nothing runs.

Waiting, recovery and duplicate-submission protection work by default. `--max-repairs` is an advanced spending guard for automatic repair attempts. For programmatic progress and compatibility controls, see [Scripting and automation](automation.md).

## Global options and environment

| Option | Meaning |
| :--- | :--- |
| `--json` | Structured output; see [Scripting and automation](automation.md) |
| `--pid <pid>` | Which video; `hs use <pid>` once and you can leave it out |
| `--no-color` | Plain text (`NO_COLOR` works too) |
| `--cookie <session>` | Override the saved sign-in, for development |

`HS_COOKIE`, `HS_CREDENTIALS_FILE`, `HS_STATE_FILE`, and `HS_PID_REQUIRED`
override the same things from the environment.

Huasheng limits how often one account may call some endpoints (for example ten new videos a minute).
hs knows those limits and queues requests across every hs process on the machine so that each one is
sent only when it will be accepted; a batch finishes as fast as the account allows instead of failing.
`HS_RATE_LIMIT_WAIT=<seconds>` caps how long a command waits for its turn (default 900; `0` fails at
once with `RATE_LIMITED`, whose `retry_after_ms` says when to try again). `HS_RATE_LIMITS=off` turns the
built-in queueing off, for debugging. `HS_NO_UPDATE_CHECK=1` turns off the hourly check
for a newer release. `HS_BASE_URL=<url>` points `hs upgrade` (and the install script) at a mirror of the
release packages and `SHA256SUMS`. `hs help env` explains each one.

## Execution and recovery

Remote business commands accept `--deadline <seconds>`, default 0 (unlimited). Uploads, task slots,
requests, polling and downloads share that budget. A terminal, a pipe and `--json` never change
what a command does. Local commands, `hs upgrade` and the persistent `hs mcp serve` do not accept it.

Clip edits wait until applied by default. `--no-wait` returns after acceptance with a task;
`hs task wait op:<id> --deadline 60` returns normally when a successfully checked change is still
pending, and failed reads remain errors.

Re-recording waits for generation and application. If it is interrupted, run the
`hs clip dub --task <op_id>` command it printed: it finishes applying the original recording
without generating another or overwriting a changed clip. To discard a recording that is still
generating or ready, run `hs task stop op:<id>`. Speed previews resume with
`hs style speed <rate> --preview --clip <#> --task <id>`. Own-footage recovery uses the registered
material id and keeps the crop and start position.

An export keeps going on Huasheng when hs stops waiting. `hs export --task <task_id>` resumes the
wait and downloads; `hs task wait export:<task_id>` only follows it; `hs task stop export:<task_id>`
cancels it. Publish recovery reuses the export and keeps the draft options, but omits `--submit`.
A successful `hs publish --submit` means the platform accepted the post for review.

## Flows

A Flow is a reusable video workflow published to Huasheng: its own agent, tools and
editor integration. Without `--flow`, hs uses the standard Huasheng editor described
above (storyboard, clips, style, publishing).

### Make a video with a published Flow

```bash
hs flow ls
hs flow show 123
hs make --flow 123 --script "A short video about space" --out video.mp4
hs project create --flow 123 --script "Your brief"
```

`hs flow ls` browses the published library and `hs flow show <id>` displays its public details;
neither needs sign-in. When you are signed in and the ID is one of your own Flows that is not in the
library yet (in review or awaiting listing), `hs flow show <id>` shows it from your Flows with its status.
A project keeps its Flow; `hs make --pid <pid>` cannot change it.

A Flow video differs from a standard one:

- There is no storyboard to approve. Follow it with `hs wait`, answer its questions with
  `hs chat answer`, and ask for changes with `hs chat send`.
- A reply can start background tasks that keep running after the reply ends; the video stays
  PRODUCING until they finish. `hs task ls` lists them as `flow:<task_id>` along with the reply in
  progress (`run:<run_id>`). `hs task stop flow:<task_id>` stops one, `hs task stop --all` stops
  every background task, and `hs task stop run:<run_id>` stops only the reply in progress.
- `hs chat send --delivery auto|queue|steer` chooses how a message joins a busy session: `auto`
  (the default) queues it while Huasheng is busy, `queue` always waits its turn, and `steer` adds it
  to the reply in progress.
- `hs export` downloads the video. It carries no watermark or AI mark, so `--watermark` and
  `--ai-mark` are refused.
- `hs publish` on a Flow video exports it for posting and hands back the Bilibili upload page, as the
  website does; post it there. `--submit` and `--ai-label` are refused on a Flow video.
- The standard-editor commands (`hs plan`, `hs clip`, `hs mg`, `hs style`, `hs history`,
  `hs video generate`) stop with `STANDARD_PROJECT_ONLY` before changing anything.

### Build and publish your own Flow

```bash
hs auth login
hs flow init my-flow
cd my-flow
hs flow dev
hs flow pack
hs flow publish --cover ./cover.png
```

hs downloads the Flow SDK and Runtime it needs by itself. Each Flow pins its SDK and
Runtime in `flow.runtime.json`; commit it with `package.json` and `bun.lock`. Upgrading
hs never changes a Flow: run `hs flow upgrade --check` in the Flow directory to see what
would change, then `hs flow upgrade` (stop its dev sessions first).

**Where it runs.** The CLI, MCP and cloud Flows work on macOS, Windows and glibc Linux
x64. Local `init`, `dev`, `pack` and `publish` need hs's private Linux engine, which hs
prepares itself on macOS 13 or later and on Windows x64 with WSL 2. Intel Macs are supported, but full local Flow development has not yet been verified on Intel hardware. No Docker Desktop, Node or Bun installation is needed, and hs does not change
your shell, PATH or Docker settings. The engine, images, caches and logs stay under
`~/.hs/flow`; the first preparation downloads several hundred MiB and is reused afterwards.
Each dev project keeps its conversation history and the plugin copies the Runtime makes at start in
`~/.hs/flow/projects/dev-data`; hs reclaims the plugin copies while the project is not open. The Flow
troubleshooting guide ("数据去哪了") lists what uses space and how to free it.
Local development needs desktop Google Chrome; other browsers are not supported.

**init** creates a narrated-video starter in the current empty directory (or the one you
name); `--template blank` creates a minimal skeleton. Dependencies are installed for Linux
into the Flow's `node_modules`; `--no-install` defers that to the first dev or pack.

**dev** stays in the foreground. It runs the optional `build` from `flow.pack.json`, freezes
a copy of the plugin source, starts the Runtime and opens the Huasheng development page in
Chrome. When ready it prints a session ID, the Web URL, the plugin, project and user
directories and a shell command such as `hs flow shell a1b2c3d4`; run that in another
terminal for checks such as `bun run typecheck`. dev does not watch: restart it after
changing source or dependencies (update `package.json` and `bun.lock` on the host, for example
with `bun add --lockfile-only <pkg>`; `package.json` alone stops dev with `FLOW_LOCK_OUTDATED`). Ctrl-C stops the session
and keeps all files. Several dev sessions can run at once from one Flow, each with its own
port, container and project; only the same `--project-data` directory cannot be opened twice.

- `--project-data <dir>`: an existing directory opens that project; an absent path (or none)
  opens creation in the browser. Default: `~/.hs/projects/<uuid>`.
- `--script <text|@file>` with optional `--voice`/`--locale`: create the project directly
  and open it. Not combined with an existing project directory.
- `--user-data <dir>`: user-level data, shared between projects. Default: `~/.hs/users/<uid>`.
- `--port`, `--no-open`, `--dir <plugin>`, `--verbose` (detailed logs; the full log path is
  always printed).

Creating and chatting in dev uses your account's credits. Allow local network access if
Chrome asks.

**pack** builds and validates the ZIP in the engine (`--out <file.zip>`). Root
`flow.pack.json` declares the `build` command, a `files` allowlist and `exclude` patterns;
without it the older `.flowpackignore` applies. Stop dev before pack or publish.

**publish** packs again, uploads the package and submits the version for review. hs waits
up to about two minutes:

- Review passed: the version is live, or waits for an operator to put it live.
- Still in review: `publish` returns `reviewing`. Run `hs flow publish --resume` later; it
  follows the submitted version without packing or uploading again.
- Rejected: `FLOW_REVIEW_REJECTED` with the reviewer's reason. Fix the Flow and publish again.
- `FLOW_REVIEW_FAILED` (a platform problem) and `FLOW_UNSHELVED` (taken off the shelf):
  contact Huasheng operations.

The first publication needs `--cover <url|image>` and can set `--name`, `--summary` and
repeatable `--field <key>=<value>` (`hs flow fields` lists them). The project remembers its
Flow; `--id <id>` targets an existing one and `--changelog` adds version notes. If a
response is lost, run `hs flow publish --resume` instead of publishing again; a lost
creation needs `--id` after finding the new Flow with `hs flow ls --mine`. The runtime size
comes from `peanut.sandbox` in `.claude-plugin/plugin.json`; `hs flow specs` lists the sizes.

### Manage your Flows

```bash
hs flow ls --mine
hs flow edit 123 --summary "A concise description" --field est_duration=3-5
hs flow rm 123
hs flow ls --mine --state deleted
```

Publishing and managing need Flow Studio access, and only the author can change a Flow.
`edit` submits the display change for review; the Flow keeps its current display until it
passes. `rm` deletes the Flow permanently; it cannot be restored. `--state active|deleted|all`
filters `hs flow ls --mine`. `hs help flow` is the complete reference.

## Where to go next

- `hs help <command>`: the full reference for one command, including its JSON shape and errors
- `hs help commands`: every command with its standard-only and spending marks
- `hs help ids`: how to point at a video or at one clip
- `hs help json`, `hs help errors`, `hs help batch`: the scripting contract
- `hs help env`: environment variables for CI, containers and scripts
- [Scripting and automation](automation.md): JSON, exit codes, batch control
- [Agent plugin and MCP](agents.md): using hs from an AI client
- [Sign-in, privacy, and requirements](security.md): credentials, network boundaries, platforms
