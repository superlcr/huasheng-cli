---
name: upgrade
description: Keep hs and Huasheng Flows current through hs MCP. Use when a result carries an update notice, when the user asks whether hs is up to date or asks to update hs, the plugin or a Flow's SDK and Runtime (升级 hs、更新插件、适配新版 SDK), or when flow dev reports FLOW_RUNTIME_UPGRADE_REQUIRED.
---

hs, the plugin in this client and each Flow project upgrade separately. Updating hs never changes a Flow project, and it does not refresh this plugin's skills. Call `hs_help` with `topic:"upgrade"` for the current procedure; it wins over this text if they differ.

## Tell the user about updates

When any hs result carries `update` (the JSON field or an "Update recommended" note), tell the user in your next reply and offer to update now. An outdated hs or Runtime can stop working with the Huasheng website. If they decline, continue and mention it again at a natural stop.

## Update hs

1. Check: `hs_read upgrade --check`. It installs nothing and reports `from`, `to`, `up_to_date` and `method`. `hs_help` also reports the running server's `hs_version`.
2. Install only after the user agrees: `hs_commit upgrade` with a `request_id`; follow the job with `hs_job`. `ran: false` means this install cannot replace itself (npx, a project's node_modules, or Windows): give the user the returned command to run. `UPGRADE_FAILED` leaves the current hs in place; report its message.
3. Reconnect: the running MCP server is still the old build. Ask the user to reconnect it (Claude Code: `/mcp`, choose huasheng, Reconnect, or start a new session; other clients: restart the client or its MCP connection).
4. Confirm: `hs_help` must now report the new `hs_version`. If it still reports the old one, the client has not restarted the server; do not continue through the old server.

## Refresh the plugin

The client keeps its own copy of these skills. After an hs upgrade, ask the user to refresh the plugin and start a new session:

```bash
claude plugin marketplace update huasheng
claude plugin update huasheng@huasheng
```

In Codex: `codex plugin marketplace upgrade huasheng`, then remove and add `huasheng@huasheng` again.

## Move a Flow to a newer SDK and Runtime

Do this for each Flow the user keeps developing, one at a time, with the absolute plugin directory as `cwd`.

1. Check (read-only, starts nothing, changes no file): `hs_read flow upgrade --check`. Report `current`, `target`, `breaking` and the `migration` notes of the breaking steps. `dev_supported: false`, or `FLOW_RUNTIME_UPGRADE_REQUIRED` from dev, means the pin can no longer run dev against the website.
2. Fix code first: search the source for the APIs a breaking step removes and update them following the notes; the flow-development skill and `hs_help` with `topic:"flow-dev"` have the details.
3. Ask the user to commit or stash their work, and stop that Flow's dev sessions.
4. Upgrade with the user's agreement: `hs_write flow upgrade` (optionally `--to <sdk-version>`); follow the job with `hs_job`. It checks the upgrade on a copy and changes the project only when the build, type check and load all pass.
5. Verify with `flow dev`, the project's own checks through `flow shell`, then `flow pack`. Report what you verified separately from what still needs the user's browser. Publish a new Flow version only when asked.
