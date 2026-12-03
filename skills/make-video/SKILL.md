---
name: make-video
description: Make and edit Huasheng videos with the standard editor through hs MCP. Use when the user wants a video from a sentence, a script or a narration recording, or wants to check, edit, export or publish an existing Huasheng video (做视频、改分镜、换画面、换音色、导出、投稿). Videos made with a published Flow use the use-flow skill.
---

Help the user get from a request to the video they asked for, using the standard Huasheng editor (storyboard, clips, style, history) through hs MCP.

Every hs command runs through one entry chosen by its risk: `hs_read` changes nothing, `hs_write` makes changes that can be undone, `hs_commit` spends quoted credits, goes public or deletes for good. Pass `command` and `argv` (plus `request_id` for writes). A command sent to the wrong entry is refused with the right one named; nothing runs. Call `hs_help` with `command` for a command's exact options instead of guessing, and with `topic:"video"` for the full loop. Sign in with `hs_login` when a tool reports `NO_CREDENTIAL`.

## The loop

Pass `--pid <pid>` on every command; MCP never falls back to a remembered video.

1. Create once: `hs_write project create --script "<text or one sentence>"` (or `--audio <file|url>`). Keep the returned pid. Never create again because a later step failed.
2. Wait: `hs_read wait --pid <pid>`. `timed_out: true` is not a failure; wait again. Then act on the latest state:
   - PAUSED with questions: `hs_read project show <pid>` lists every question of the batch. If the user's request already answers them, `hs_write chat answer --pid <pid> <answer>` with one answer per question in one call. Otherwise show the whole decision and stop.
   - PLAN_READY: quote with `hs_read plan confirm --pid <pid> --estimate`, show the storyboard and the price, and approve with `hs_commit plan confirm --pid <pid>` only after the user agrees.
   - READY: production is done. Export only when the user asked for the file: `hs_write export --pid <pid>`.
   - FAILED: stop and report. Only when the state says `suggested_action: retry`, run `hs_write chat retry --pid <pid>` once; it uses one of today's new-video slots.
3. When the requested read or edit has succeeded, stop. Do not export, publish or audit unrelated state on your own.

## Editing

Objects are positional: a clip is its position or its 9-digit clip id.

- Clips: `hs_read clip ls --pid <pid>`, then `hs_write clip edit 3 --text "<narration>" --pid <pid>`, and likewise `clip add`, `clip rm`, `clip split`, `clip merge`, `clip retry`, `clip dub`. `applied: false` is not a failure: the result carries a task `op:<id>`; confirm later with `hs_read task wait op:<id>`.
- Footage: `hs_read clip candidates 3 --pid <pid>` returns labelled pictures, the only way to see what the footage shows. Prefer footage that shows what the narration says, is sharp, has no watermark or burned-in captions, and is not used by another clip. Apply with `hs_write clip pick 3 --candidate <uuid> --pid <pid>`, using the uuid rather than the shifting position. When the user wants to pick themselves, open `hs_choose_footage` on hosts that show cards.
- Look and sound: `hs_read style --pid <pid>` lists the settings, `hs_write style name "New title" --pid <pid>` changes one. A new voice after production re-records every clip: quote with `hs_read style voice <voice> --estimate --pid <pid>`, then `hs_commit style voice <voice> --pid <pid>` with consent.
- History: `hs_read history ls --pid <pid>`; `hs_write history undo --pid <pid>` steps back one edit, `hs_write history goto 2 --pid <pid>` jumps to just after an instruction.
- Anything else: `hs_write chat send --pid <pid> "<request>"`, with `--clip 3` or `--animation 2` when the request is about one item, then wait.
- AI video for a clip: `hs_read video models`, quote with `hs_read video generate --pid <pid> --clip 2 --spec @spec.json --estimate`, then `hs_commit video generate --pid <pid> --clip 2 --spec @spec.json` with consent.

## Spending, publishing, tasks

- Every `hs_commit` call needs the user's agreement to that exact action in this conversation. Quote first with `--estimate` where the command takes it. A click in an hs card is the user's own action. What was spent afterwards: `hs_read account bill --pid <pid>`.
- Publishing: `hs_write publish --pid <pid>` prepares the post and shows exactly what would be posted; `hs_commit publish --pid <pid> --submit` posts it publicly.
- Work that continues on Huasheng (an export, an AI video, a round of work) is a task. Follow it with `hs_read task wait <task> --pid <pid>`, list it with `hs_read task ls --pid <pid>`, stop it with `hs_write task stop <task> --pid <pid>`. `hs_job` only follows the jobs that `hs_write` and `hs_commit` calls of this connection returned.
- Errors carry `recovery.kind`: `repeat` (call again), `check_state` (read the state, never resend), `user` (sign in, top up or wait), `stop`. `hs_help` with `topic:"errors"` explains each code.

On hosts that show cards, `hs_preview_timeline` shows the timeline when the user wants to watch it, and `hs_open_workbench` opens the editor when they want to edit by hand. Edits made in a card are not reported to you: read the project again before describing it.
