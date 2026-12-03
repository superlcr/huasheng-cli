# Scripting and automation

[简体中文](automation.zh.md) · **English**

`hs wait --deadline 60 --json` is suitable for a bounded polling loop. If a state was read successfully, an unfinished video at the deadline is a normal result (`timed_out: true`, `still_running: true`, exit 0). Missing state and query failures remain errors. Choose a deadline shorter than your AI client's command limit.

This page covers stable use from scripts, CI, and batch jobs. For interactive use, see the
[main README](../README.md).

## JSON output

Add `--json` to any command. Field names use `snake_case`. The contract below is stable: fields may be
added, but the shape of success and failure output does not change.

**Success** — standard output is the data itself (no envelope):

```console
$ hs project show --json
{"pid": 123456789012345, "state": "READY", ...}
```

**Failure** — the exit code is not `0` and standard error ends with exactly one JSON error object
(`hs make` may write single-line `{"event":...}` lines before it):

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "...",
    "retryable": true,
    "suggested_action": "retry",
    "next_command": "hs make --pid ... --mode mg",
    "retry_after_ms": 42000
  }
}
```

- `suggested_action` is one of `login` · `topup` · `retry` · `null`
- `next_command` appears only when there is a command you can actually run, pid filled in
- `retry_after_ms` (`RATE_LIMITED`, `DAILY_LIMIT`, `RUN_CONCURRENCY_LIMIT`, and a retryable
  `PLAN_CONTINUATION_UNCERTAIN`) says how long before trying again helps; `retry_at`
  (daily limit) is when the allowance resets, as ISO 8601 with `+08:00`
- Usage errors (unknown command, subcommand or option) are JSON too, with code `UNKNOWN_COMMAND`
  or `INVALID_INPUT` and exit code `2`
- `update: {latest, command}` is added to JSON objects (success and error) when a newer `hs` is known
  locally. It is only an extra field; array-shaped output never gets it

### Exit codes

Anything other than `0` is a failure, so `!= 0` checks keep working.

| Code | Meaning | What to do |
|---|---|---|
| `0` | success | |
| `1` | the command failed | read `error.code` |
| `2` | usage error, nothing was run | fix the command line |
| `4` | `hs make` only: the video or export failed, or anything not listed here | inspect; `resume` |
| `5` | make/export reached `--deadline`, or wait could not obtain a state before it; also make safety limits and stalls | inspect, then `resume` |
| `130` | Ctrl-C stopped local waiting; press again to force exit. No server cancellation was sent | use the recorded task ID and resume command |
| `143` | SIGTERM stopped local waiting; no server cancellation was sent | use the recorded task ID and resume command |
| `6` | out of credits, membership needed, or today's limit used up (`INSUFFICIENT_POINTS`, `VIP_REQUIRED`, `DAILY_LIMIT`) | top up / wait for `retry_at` |
| `7` | result unknown: `WRITE_OUTCOME_UNKNOWN`, `CREATE_OUTCOME_UNKNOWN`, `*_UNCERTAIN` with `retryable: false` | **check state before retrying** |
| `8` | a person has to sign in: `NO_CREDENTIAL`, `CREDENTIAL_EXPIRED`, `NOT_LOGGED_IN`, `CSRF_FAILED` | `hs auth login` |
| `9` | `ACCOUNT_RESTRICTED` | contact support; retrying will not help |
| `75` | temporary: `RATE_LIMITED`, `NETWORK_ERROR`, `RUN_CONCURRENCY_LIMIT`, `STREAM_IDLE`, `STREAM_INTERRUPTED`, `DOWNLOAD_TIMEOUT`, `CLIP_BUSY`, `CALL_BUDGET_EXHAUSTED`, a retryable `HTTP_ERROR`, `NOT_LOGGED_IN` with `suggested_action: "retry"` (hs already renewed the session), `*_UNCERTAIN` with `retryable: true` (e.g. `PLAN_CONTINUATION_UNCERTAIN`) | run the same command later, after `retry_after_ms` when given |

`retryable: true` on any other code (for example `UPLOAD_FAILED` or `URL_UNREACHABLE`) means trying again may help, but
its exit code stays `1` (`4` in `hs make`).

### `hs make`

- The moment the project exists, **standard error** gets one line
  `{"event":"hs.created","version":1,"at":...,"pid":...,"resume":"hs make --pid ..."[,"recovered":true]}`
  — always, not only with `HS_PROGRESS=1`. If your tool kills the process, run `resume` — never the
  original command, which makes a second video. `recovered: true` means Huasheng did not confirm the
  creation and hs found the video again in your recent videos instead of creating another one.
- Standard output holds **only** the final result, one JSON document spread over several lines — parse
  all of it. When `hs make` gets far enough to report a step and the exit code is not `0`, the result also
  carries `error` (the same object written to standard error) and `resume`; a failed export keeps
  the old `export_error` string next to `error`.
- **When `hs make` stops before it can report a step** (credits, sign-in, an unknown creation, a
  temporary error: exit codes `6`, `7`, `8`, `9`, `75` and early `4`s), standard output is **empty** and
  `{error, pid, resume}` is only on standard error. Always read `error` from standard error.
- With `--json` and standard error not a terminal, human progress lines are left out: standard error
  holds the `hs.created` line (once the project exists) and the `{error, pid, resume}` object on
  failure, plus `hs.progress` lines when `HS_PROGRESS=1`. Every event line is one line starting with
  `{"event":`; the error object is the last thing written.

### Progress events

`HS_PROGRESS=1` writes versioned `{"event":"hs.progress","version":1,...}` lines to standard error:
`hs make` progress, and `kind: "rate_limit_wait"` whenever any command waits more than 5 seconds for
the account's allowance. Without `--json`, such waits (and waits for a free task slot) print one human
line instead; with `--json` they print nothing.

### Tasks

Every command that starts work Huasheng keeps doing after it returns adds a `task` field: one string
that names that work, such as `export:<task_id>`, `video:<run_id>`, `run:<run_id>`, `op:<id>` or
`flow:<task_id>`. Pass it unchanged to `hs task wait <task>` or `hs task stop <task>`; each row of
`hs task ls --json` carries one too. Existing `task_id` fields keep their old meaning (the raw id).
`hs help task` lists which command starts which kind.

`hs task wait <task> --deadline 60 --json` only reads. A task still running at the deadline is a
normal result (`timed_out: true`, `still_running: true`, exit 0). `needs_action: true` means
waiting longer will not help: run its `next_command`. A task that ended without succeeding is an
error (`ACTION_FAILED`, `VOICE_CHANGE_FAILED`). Task errors are `INVALID_TASK_ID` (not a value hs
printed), `TASK_NOT_FOUND` and `TASK_NOT_STOPPABLE` (a clip change already sent; undo it with
`hs history undo`).

### Clip edits

Clip edits wait until applied in every output mode; `--no-wait` returns after acceptance. `applied: false` still means "running", not failed, and comes with
a `task` (`op:<id>`) and `next_command`: the read-only `hs task wait op:<id>` that confirms it later.
`hs wait` reports `retry_after_ms` (milliseconds, non-zero while queued) and `next_commands`, a list in the order to run
them: empty when there is nothing to run, one command for a question or to keep waiting, and two for a storyboard
(`hs plan confirm --estimate`, then `hs plan confirm`). It is plural because of that last case; everywhere else hs uses the
singular `next_command`.

### Breaking changes in this release

Anything that only checks `!= 0` keeps working. Scripts that branch on specific exit codes, read
`hs make` output line by line, or run clip edits without a terminal should check the following.

**Exit codes.** Before, every failure was `1` (`4` in `hs make`, which also used `5` for
`REPAIR_STALLED` / `REPAIR_TIME_LIMIT` and `6` for credits). Now:

| Error | Before | Now |
|---|---|---|
| `INSUFFICIENT_POINTS`, `VIP_REQUIRED`, `DAILY_LIMIT` outside `hs make` | `1` | `6` (unchanged in `hs make`) |
| `NO_CREDENTIAL`, `CREDENTIAL_EXPIRED`, `NOT_LOGGED_IN`, `CSRF_FAILED` | `1` / make `4` | `8` |
| `NOT_LOGGED_IN` with `suggested_action: "retry"` | `1` / make `4` | `75` |
| `ACCOUNT_RESTRICTED` | `1` / make `4` | `9` |
| `WRITE_OUTCOME_UNKNOWN`, `CREATE_OUTCOME_UNKNOWN`, `*_UNCERTAIN` with `retryable: false` | `1` / make `4` | `7` |
| `RATE_LIMITED`, `NETWORK_ERROR`, `STREAM_IDLE`, `STREAM_INTERRUPTED`, `DOWNLOAD_TIMEOUT`, `CLIP_BUSY`, `CALL_BUDGET_EXHAUSTED`, retryable `HTTP_ERROR`, `*_UNCERTAIN` with `retryable: true` | `1` / make `4` | `75` |
| `RUN_CONCURRENCY_LIMIT` | `1` / make `4` | `75` / make `5` |
| `REPAIR_STALLED`, `REPAIR_TIME_LIMIT` (make) | `5` | no longer returned: those stops are now `MAKE_STALLED` (`5`) |

`4` in `hs make` now only covers failures not listed above. `0`, `2`, and `hs make`'s `5` / `6`
keep their meaning.

**Clip edits use one policy in every output mode.** Default: wait until applied. Use `--no-wait` to return after acceptance, or `--deadline` to bound total execution.

**`hs make` announces the project on standard error.** The `hs.created` line is written to
standard error; standard output is still exactly one JSON document. Take the pid from that line, or
from `pid` / `resume` in the final result.

**Extra fields.** JSON objects may carry `update: {latest, command}` when a newer hs is known
locally; `hs wait` adds `needs_action`, `still_running`, `retry_after_ms` and
`next_commands`. Scripts that compare the full key set should allow them.

**Longer waits.** Commands wait for the account's allowance for up to `HS_RATE_LIMIT_WAIT` seconds
(default now 900, was 30). `hs plan confirm` and `hs chat send` include slot waiting in the total `--deadline` budget (default 0: unlimited).
`hs make` stops with exit code `5` (`MAKE_STALLED`) after `--stall-timeout` (default 1800 seconds) with no visible
change — scene counts, state, run. Live progress events extend that line, but at most to 3× `--stall-timeout` since
the last visible change; and `hs wait` returns at once when a question or a storyboard needs
you, or when the video finishes or fails. See the release notes for the full list.

## Control-flow rules

1. Nothing in `hs` asks "are you sure". Commands marked "spends/publishes/deletes" in
   `hs help commands` can spend credits, go public or delete for good, and four cannot be undone
   (`plan confirm` · `project rm` · `fast on` while queued · `publish --submit`): check with the
   person **before** running them. `--estimate` on a spending command shows the price and changes
   nothing (`plan confirm`, `material add`, `video generate`, `style voice <id>`, `fast on`).
   Two spend credits that are not refunded even though the result can be reverted from a
   checkpoint: `style voice` once production has started, and `material add` /
   `chat send --attach` with a file or URL. What was actually spent is in `hs account bill`.
2. `applied: false` means a clip operation is still running, not that it failed; run its `next_command`.
3. `timed_out: true` from `hs wait` or `hs task wait <task>` means call it again.

See `hs help json`, `hs help errors`, and `hs help batch` for the complete contract.

## IDs

Projects use a 15-digit `pid`. Clips accept a human-friendly position or a stable 9-digit `clip_id`.
Positions change when clips are added, removed, split, or merged; automation should prefer `clip_id`.



## Running many videos

One driver can run many videos in parallel, naming each with `--pid`:

```bash
export HS_PID_REQUIRED=1
hs project create --script @a.txt --json
hs wait --pid 123456789012345 --deadline 60 --json
hs task ls --pid 123456789012345 --json
```

- Set `HS_PID_REQUIRED=1`. Without it a missing `--pid` falls back to the video remembered by
  `hs use`, which in a batch quietly aims the command at the wrong video.
- hs knows the account's rate limits and queues calls across every hs process on the machine, so
  starting many videos at once finishes as fast as the account allows instead of failing.
  `HS_RATE_LIMIT_WAIT` caps the wait.
- Today's new-video allowance (`DAILY_LIMIT`) and the credit balance are shared by every video.
- Read results from `--json`, never from the text meant for people.

`hs help batch` is the complete guide.

## Recovery and progress (advanced)

Defaults need no tuning. These interfaces remain available for automation and existing scripts; ordinary creation does not require setting them.

`--max-questions` limits answers only; storyboard approval does not consume it. `--max-continuations` defaults to 3 additional production prompts after approval, saved locally across restarts. At `CONTINUATION_LIMIT`, the project is preserved: inspect its conversation before explicitly raising the limit.

`PLAN_CONTINUATION_UNCERTAIN` means a continuation may have been accepted. Inspect `hs chat history --pid <pid>` and `hs project show <pid>`; do not blindly resend. Progress polling and queue waiting do not consume attempts.

`REPAIR_CONTINUATION_UNCERTAIN` means a repair was dispatched but progress is unconfirmed. The CLI preserves its attempt budget across restarts and will not submit another repair for the same unresolved run. Inspect project status and chat history before intervening. If the conversation shows no new round after the failure, the repair never reached Huasheng (for example, hs was killed right before sending it): send it yourself with the `hs chat send --pid <pid> "…"` command quoted in the error message, then resume `hs make`. The new round releases the record.

`hs make` stops for exactly these reasons, each with exit code `5` and a resume command: the spending caps `--max-repairs` (automatic repairs, default 3, `REPAIR_LIMIT`), `--max-questions` (`QUESTION_LIMIT`) and `--max-continuations` (`CONTINUATION_LIMIT`), and the time limits `--stall-timeout` (`MAKE_STALLED`) and `--deadline` (`DEADLINE_EXCEEDED`). Counts survive restarts. A repair round that ends failed again without finishing a scene does not count as a change (a scene finishing during the round does), so repairs that keep failing stop with `MAKE_STALLED` once `--stall-timeout` passes, or earlier at `--max-repairs`. Time spent queued or waiting for a free task slot is not counted. The no-op `--max-stalled-repairs` and `--max-repair-seconds` flags are removed; `REPAIR_STALLED` and `REPAIR_TIME_LIMIT` are no longer returned.

`HS_PROGRESS=1 hs make ... --json` emits versioned `hs.progress` JSON events on stderr while stdout remains one final result. These events report observed progress; they are not a server push subscription.

`REPAIR_CONTINUATION_UNCERTAIN` preserves an unverified repair and includes a conversation inspection command. Explicit account or quota rejections release it for a later retry; a lost response never authorizes a second repair. Answers differ: Huasheng accepts at most one answer per question batch, so after a lost response the next attempt sends the answer again. `ANSWER_CONTINUATION_UNCERTAIN` means acceptance could not be verified; a refusal alone does not prove that an earlier answer was accepted. Inspect the conversation and wait before deciding whether to answer again. `hs make` keeps waiting in that case instead of stopping. `REPAIR_LIMIT` and `MAKE_STALLED` exit with code 5 and print a resume command (after `REPAIR_LIMIT` it names a higher `--max-repairs`). Inspect the project before using it. Successful completion clears the repair recovery window.

## Recording recovery

Re-recording a clip (`hs clip dub <clip>`) prints a task `op:<id>`. `hs task wait op:<id>` is read-only. A generated recording that is not applied yet returns `needs_action: true`, `done: false`, and an `hs clip dub --task <op_id>` command that applies the existing recording without generating another one. Only matching applied audio with completed assembly counts as success.

`RECORDING_PENDING` (exit 1) means an earlier local recording task is unfinished; this call submitted no new recording. Use the returned `hs clip dub --pid <pid> --task <op_id>` command to continue, or `hs task stop op:<id>` to discard the pending recording. Do not blindly retry the new-recording command. When tracking an existing recording, stderr emits `hs.operation_existing`; `hs.operation_started` is reserved for a newly accepted operation.

Concurrent hs calls sharing the same local state cannot submit two recordings for one clip: `CLIP_BUSY` (exit 75) means another call is still submitting. `ACTION_STATE_UNCERTAIN` (exit 7) means a submission lost its confirmed receipt; inspect the clip, then discard its pending recording with `hs task stop op:<id>` before starting another. `ACTION_STATE_UNAVAILABLE` (exit 1) means the local task records could not be read or saved; restore access and inspect remote state before repeating a write. Task records are saved under a cross-process lock so concurrent commands do not overwrite each other's handles.

Over MCP the same commands run through `hs_write` and the same task values come back; see [Agent plugin and MCP](agents.md).
