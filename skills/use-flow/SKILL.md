---
name: use-flow
description: Find a published Huasheng Flow and make a video with it through hs MCP. Use when the user wants to browse Flows, pick one for a request, or create, follow and export a video made with a Flow (用 Flow 做视频、找 Flow). Building or changing a Flow uses the flow-development skill.
---

Help the user choose a published Flow and get a finished video from it. A Flow is a reusable video workflow with its own agent and tools; it decides how the video is made, so there is no storyboard to approve.

Every hs command runs through one entry chosen by its risk: `hs_read` changes nothing, `hs_write` makes changes that can be undone, `hs_commit` spends quoted credits, goes public or deletes for good. Call `hs_help` with `command` for exact options and with `topic:"flow-use"` for the full loop. Sign in with `hs_login` when a tool reports `NO_CREDENTIAL`.

## Find a Flow

1. `hs_read flow ls` lists published Flows with their authors and summaries; `hs_read flow ls --search <text>` narrows it.
2. `hs_read flow show <id>` reads one Flow's public details. Read the author and description before proposing it, and check that it makes the kind of video the user wants.
3. Show the user the candidates and let them choose. Never guess a Flow ID.

## Make the video

1. Create once: `hs_write project create --flow <id> --script "<brief>"`, and keep the returned pid. Files the user gives go with `--material <file|url|id>` (at most 10, 2 GB each); they are uploaded with the first message, not added to the library or billed. Pass `--pid <pid>` on every later command. Never create again because a later step failed.
2. Follow it with `hs_read wait --pid <pid>`. `timed_out: true` is not a failure; wait again. Answer the Flow's questions with `hs_write chat answer --pid <pid> <answer>`, one answer per question in one call, only when the user's request covers them; otherwise show every question with its options and stop. `session.ask.answerable_now: false` means a reply is still running: wait, then answer. When the Flow asks for input on its own card, read `hs_read chat history --pid <pid>` and pass the user's answer with `hs_write chat send --pid <pid> "<input>"`.
3. Ask the Flow for changes with `hs_write chat send --pid <pid> "<request>"`; `--attach <file|url|id>` (at most 8) sends files with it, uploaded the same way (a file or address routes to `hs_commit` because the entry cannot tell the project kind, though nothing is billed on a Flow video). Messages sent while it is busy are queued (`outcome: "queued"`); `--delivery steer` adds one to the reply in progress. `hs_read chat queue --pid <pid>` lists the queue; `hs_write chat queue <item> --remove --pid <pid>` withdraws one (`--text "..."` rewords, `--steer` hands it to the reply in progress).
4. A reply can start background tasks that keep running after it ends; the video stays PRODUCING until they finish. `hs_read task ls --pid <pid>` lists them (`flow:<task_id>`) and the reply in progress (`run:<run_id>`). `hs_write task stop <task> --pid <pid>` stops one; `hs_write task stop --all --pid <pid>` stops every background task; `hs_write task background flow:<task_id> --pid <pid>` lets the reply go on while a task it waits for keeps running.
5. When the video is READY and the user wants the file: `hs_write export --pid <pid>`, with `--out <absolute path>` to save it. Flow videos carry no watermark. To post one, `hs_write publish --pid <pid>` exports it for posting and returns the Bilibili upload page for the user to finish there; `--submit` and `--ai-label` are refused on a Flow video.

Standard-editor commands (plan, clip, mg, style, history, video generate) refuse a Flow video with `STANDARD_PROJECT_ONLY`; ask the Flow through `chat send` instead. A Flow video has no storyboard, quote or plan approval, so its status carries `session` and no `has_plan` / `is_fast` / `fast_upgrade_point`.

## Spending and IDs

- Producing a video with a Flow spends the user's credits for the work the Flow does; it cannot be quoted in advance. `hs_read account bill --pid <pid>` shows what was spent.
- `hs_commit make --flow <id> --script "<brief>"` runs the whole thing unattended, spends credits and needs the user's consent. If it stops, resume with the `make --pid <pid>` command it printed; never create again.
- A Flow ID, a cloud project pid and a local dev session ID are different things; none of them stands in for another.
