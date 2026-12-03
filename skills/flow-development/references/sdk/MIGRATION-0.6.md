# SDK 0.5 → 0.6：MCP 协议与官方工具

0.6 是协议迁移，必须与支持 MCP `2026-07-28` 的 Runtime 配套使用。已有 Flow 仅替换 SDK 下载地址还不够，需要迁移自己的 MCP server、更新锁文件、重新构建并发布。已打包的旧 Flow 不会自动更新。

## 插件 server

| 0.5.x | 0.6.0 |
| --- | --- |
| peer 依赖 `@modelcontextprotocol/sdk` 1.x | `@modelcontextprotocol/server` 2.x |
| `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'` | `import { McpServer } from '@modelcontextprotocol/server'` |
| `await server.connect(new StdioServerTransport())` | `serveStdio(() => createServer())`（`@modelcontextprotocol/server/stdio`），每条连接一个 server 实例 |
| `inputSchema: { a: z.string() }` | `inputSchema: z.object({ a: z.string() })` |
| handler 的 `extra.signal` / `extra._meta` / `extra.sendNotification` | `ctx.mcpReq.signal` / `ctx.mcpReq._meta` / `ctx.mcpReq.notify` |
| `server.server.elicitInput(...)` 阻塞等回答 | 平台不支持，删掉：0.6 平台不处理 `inputRequired`，返回它的调用以 `NOT_SUPPORTED` 失败 |
| `.mcp.json` 远程 server `type: "sse"` | 只支持 `type: "http"`（Streamable HTTP） |

1. `package.json` 把 `@modelcontextprotocol/sdk` 换成 `@modelcontextprotocol/server`，`huasheng-flow-sdk` 升到 0.6.0，重新安装。
2. 每个 server 入口按上表改写：工具注册放进 `createServer()`，项目状态放文件，不放在 server 实例上。`serveFlowProject` 的用法不变。
3. 工具内提问的 handler 会被执行两次（问之前一次、带回答一次），提问之前的步骤不要有副作用。
4. 要打日志给平台，server 声明 `capabilities: { logging: {} }`，用 `ctx.mcpReq.log(level, data)`。
5. 重新打包 `dist/`，在本地实际跑一遍模型工具、提问、项目改名与预览后再发布新 Flow 版本。



将依赖 `@modelcontextprotocol/sdk` 的 server 用法迁到 `@modelcontextprotocol/server` 2.4.0。客户端依赖为 `@modelcontextprotocol/client` 2.4.0。不要对代码做机械的包名替换，工具回调和进度接口也有变化。

```ts
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'

function createServer() {
  const server = new McpServer({ name: 'my-flow', version: '0.1.0' })
  server.registerTool('hello', {
    description: 'Return a greeting',
    inputSchema: z.object({ name: z.string() }),
  }, async ({ name }) => ({ content: [{ type: 'text', text: `Hello ${name}` }] }))
  return server
}
serveStdio(createServer)
```

项目数据继续使用 `serveFlowProject(provider)`，由 SDK 创建对应协议的 server。`notifyFlowProjectUpdated()` 和官方工具函数仍使用 Runtime 注入的 `HUASHENG_MCP_URL`、`HUASHENG_MCP_TOKEN`。不要把旧版 server 的 `connect(new StdioServerTransport())` 留在新插件里。完整工具回调、取消和进度写法以本版本 PLUGIN-SPEC 和 Runtime 模板为准。

## 官方工具

SDK 0.6 覆盖当前网关的 13 个工具，新增 `generateBgm`。`listBgm`、`recommendBgm`、`ossUploadPresign` 均已提供。

- 语音接口延续 0.5，ASR 的旧网关字段适配保留，见 MIGRATION-0.5.md。
- `generateBgm` 会产生计费任务，验证工具目录时不要实际调用。
- `ossUploadPresign` 仅提供签名，调用者仍需根据真实文件计算大小和 MD5，再按返回的 headers 上传。不得传占位值。
- 网关工具 Schema 是参数依据，SDK 生成结果不替代网关的权限和业务校验。

## 验收

在容器环境更新依赖和锁文件，运行 typecheck 与业务测试。验证 `hs flow dev` 能连接工具 server 和项目数据 server、网页能展示与编辑快照、取消和进度正常，再执行 pack/publish。普通项目代码目录中保留 Linux 依赖，不在宿主机另装一份覆盖。

## 下一版（未发布，发版时定版本号）

不破坏现有写法，代码不用改。

- 快照有节点、却会让项目页停在全屏对话页时（画面轨上没有带 `src` 的 video / image / prefab，也没有 `pending` / `failed` 占位，例如只有普通占位和音频），SDK 与平台会提示，不拒收。
- 建议：检查自己的 Flow 是否在用户确认分镜后就交了一版每镜一个 `pending` 占位的骨架并通知平台，之后逐镜换成真实画面、每镜通知一次。只在全部做完才第一次交快照，或骨架用了不带 `pending` 的普通 `placeholder`，用户会一直停在对话页、看不到进度。见 PROJECT-SNAPSHOT.md「页面什么时候进入编辑页」与「渐进出片：先交骨架，再逐镜替换」。插件里的 `skills/project-snapshot` 副本不会自动更新，要对照新版自己补上。

## 0.6.23

不破坏现有写法，代码不用改。

- SDK 0.6.23 (compatible, no code changes): agents and plugin code can read the user's remaining Huasheng credits (MCP tool get_point_balance and an SDK call); list_voices returns preview samples, so previewing a voice no longer runs tts or spends credits; a snapshot whose subtitles overlap or are out of order is accepted with a warning (start >= end is still rejected); a snapshot that would keep the project page on the full-screen chat (no video, image or prefab with src and no pending or failed placeholder) is accepted with a warning; project covers are limited in format and size, and a cover that could not be copied no longer rejects the snapshot. Docs explain how to submit a pending skeleton early and replace it shot by shot, and how timeline.subtitles differs from presentation.scripts. Runtime: a failed save of the finished video is no longer retried forever; switching Flows takes the hand-off run id from the new instance. hs: Flow detail pages read DESCRIPTION.md; hs flow edit also reports DESCRIPTION.md problems.

## 0.6.22

不破坏现有写法，代码不用改。

- 快照的 `presentation` 新增可选的项目封面 `cover: { url }`（类型 `Cover`）：带了就换成项目列表与左侧栏里的封面，不带保留之前的，从来没带过显示平台占位图。项目列表不再用技能封面代替项目封面。平台采纳快照时下载并转存这张图，临时地址也能用；换封面要换新地址。地址不是 http / https、平台读不到、地址后缀不是 .png / .jpg / .jpeg / .webp、不是 JPEG / PNG / WebP 或超过 10MB 时整份快照不被采纳。建议 16:9、不小于 640×360，竖屏成片要单独出横版封面。写法见 PROJECT-SNAPSHOT.md「项目封面」。插件里的 `skills/project-snapshot` 副本不会自动更新，要用封面就对照新版自己补上。

## 0.6.21

不破坏现有写法，代码不用改。

- SDK 0.6.21 (compatible, no code changes): a rejected snapshot reason names the field path and the media node (type and name), so the agent can find and fix the field; serveFlowProject takes an optional onSnapshotRejected callback; asset_move no longer reports success when nothing moved. Runtime: user-level memory is off by default and only project memory is kept; when a plugin's helper model is not on the gateway list the main model is used, and the user is told when a subagent model was unavailable; load errors shown to users no longer name the plugin id; the platform's model and SDK identity lines are replaced with neutral wording.

## 0.6.20

可能要改代码：

- 恢复后台任务的运行时长上限：每个后台任务（workflow、后台子 agent、后台 Bash）最多运行 60 分钟，到时平台停掉并告诉主 agent。0.6.19 把它和子 agent 数量上限一起去掉了，但有后台任务在跑时沙箱不能回收，一个永远不结束的后台任务会让沙箱一直开着。子 agent 数量仍按 Claude Code 的设定。
- SDK 恢复 0.6.1 起的零依赖，不再声明 peer `@modelcontextprotocol/server`。裸 `registerTool` 回调直接抛 `FlowProjectError` 时码会丢，Agent 看到 `-500`；工具回调用 `withFlowErrors(handler)` 包（从 `huasheng-flow-sdk` 导入，模板的 `src/tool-errors.ts` 自带同名实现），或自己返回带 `structuredContent` 的 `isError` 结果。插件自己 import 的 `@modelcontextprotocol/server` 照旧写在 `dependencies` 里（模板已有；0.6.16 起 `hs flow upgrade` 补进工程的那条保留即可）。Runtime 镜像不再为 SDK 装 `@modelcontextprotocol/server`，`hs flow upgrade` 也不再补它。
- `notifyAgent` 的返回值去掉 `noted`，只有 `started` / `queued` / `duplicate`。Agent 忙时记下的结果随项目快照保存，实例被回收或换了，新实例起来后照样开这一轮；交过的 `id` 换了实例仍返回 `duplicate`。实例正在回收时调用会失败（抛 `FlowProjectError`），结果没有交出去，catch 住即可。

## 0.6.19

不破坏现有写法，代码不用改。

- 去掉平台自设的上限（每个 workflow 200 个子 agent、每轮派 50 个、后台任务 60 分钟），按 Claude Code 的设定：一次 workflow 运行最多 1,000 个 agent。（后台任务时长上限 0.6.20 恢复。）规模大的 workflow 仍建议拆批，耗时长的步骤放进插件工具。

## 0.6.18

不破坏现有写法，代码不用改。子 agent、workflow、后台任务回到 Claude Code 标准行为：

- 去掉 agent 定义里的 `hs-thinking-effort` 与 `peanut.thinking`：照样能加载、不再生效，打包时提示。推理深浅用官方的 `effort`；一问一答、要关推理的判断改用 `llm()`（`thinking_effort: 'none'`）。
- 子 agent 不再要求指定插件 agent：workflow 里 `agent()` 不写 `agentType` 也能调工具。只有 `ask_question` 子 agent 仍不能调（没有提问通道）。
- `Workflow` 按 Claude Code 标准放行：模型可以现写脚本跑 dynamic workflow，插件没带 workflow 脚本时也有这个工具。
- agent 之间的通讯放开：`SendMessage`、`ListAgents`、任务清单（`TaskCreate` / `TaskGet` / `TaskList` / `TaskUpdate`）；子 agent 做完后可以用 `SendMessage` 续改。

## 0.6.17

不破坏现有写法，代码不用改。

- SDK 0.6.17 / Runtime 0.2.0-preview.31 (compared with SDK 0.6.15 / Runtime preview.28): notifyAgent() wakes the agent when a plugin background task finishes. @modelcontextprotocol/server is now a peer dependency of the SDK, so errors thrown by plain registerTool handlers keep their business codes; templates and the Runtime image install it, and hs flow upgrade adds it to projects that lack it. Snapshots whose canvas size is not a positive integer are rejected. html-to-video prints its result as single-line JSON. validate no longer starts a platform-notes round. The SDK manuals now document the Huasheng platform extension fields (hs-* / peanut), llm() and hs-thinking-effort. Runtime preview.29 and preview.30 are superseded; preview.29 could not start (missing @modelcontextprotocol/server).

## 0.6.16

不破坏现有写法，代码不用改。

- SDK 0.6.16 (compatible): notifyAgent() wakes the agent when a plugin background task finishes; @modelcontextprotocol/server is now a peer dependency (templates already install it), so errors thrown by plain registerTool handlers keep their business codes; snapshots whose canvas size is not a positive integer are rejected. Runtime: html-to-video prints its result as single-line JSON; validate no longer starts a platform-notes round.

## 0.6.15

不破坏现有写法，代码不用改。

- 新增 `llm()`：插件代码直接调模型，一次调用一次请求（system、文字与图片 messages、`max_tokens`、`model`、`thinking_effort`），平台补凭据，不加系统提示和工具。看图选图、断句、翻译这类一问一答的判断，用它代替在 Bash 里打模型网关或派子 agent。见 PLUGIN-SPEC「插件代码调模型（llm）」。
- agent 的 Bash 里不再有模型网关的地址和凭据（`ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_API_KEY`）与本机入口 token；实例环境里的其他凭据也不带进 CLI。以前在 Bash 里直连模型的插件，改成在插件工具里调 `llm()`。`html-to-video` 照常可用。
- agent 定义的推理设置改为 `hs-thinking-effort`：`none` 不推理，`low` / `medium` / `high` / `xhigh` / `max` 开推理并定深浅；平台扩展的 frontmatter 字段统一用 `hs-` 前缀。旧写法 `peanut.thinking` 仍能用，打包时提示改名。主 agent 的推理只看 `plugin.json` 的 `peanut.model`。

## 0.6.14

不破坏现有写法，代码不用改。

- SDK 0.6.14 (compatible, no code changes): the handbook now lists the supported platforms correctly (the CLI runs on macOS, Windows x64 and glibc Linux x64; local init, dev and pack run on macOS 13 or later and on Windows x64 with WSL 2, and full local development is not yet verified on Intel Macs) and explains how to add a dependency: update package.json and bun.lock (bun add --lockfile-only), then restart hs flow dev; never run bun add inside hs flow shell. New SDK versions download from a new address; existing projects keep theirs. Runtime: a crashed server's record names its exit code or signal and keeps the last stderr lines; when plugin logs are rate-limited, the dropped-line count is reported when the second ends even if no further log arrives; the Claude Code unrecognized_model warning is logged at debug level; the web page again detects edits made to an outdated project snapshot.

## 0.6.13

不破坏现有写法，代码不用改。

- fix(flow): 快照被拒反馈与持久化鉴权的后续修复；fix: agent空闲期间project-snapshot快照被拒补发平台轮次的消息run；fix: 资产库已删资源同步素材检索服务；fix: 更新project-snapshot提交链路说明；fix: project-snapshot提交链路boss资源桶的处理；fix(flow-runtime): 汇入 Flow 质量修复；feat(flow-pro): 两层记忆——主 agent 统一 memory: project，用户层 MEMORY.md 补中英说明

## 0.6.12

不破坏现有写法，代码不用改。

- feat: snapshot最新快照永久化存储逻辑；feat(flow): 成片 MT 持久化到 agent-sidecar，导出改走 mt_to_video 计费

## 0.6.1

不涉及 MCP 写法，改的是 SDK 的发布形态与打包流程。从 0.6.0 升上来：

1. 项目快照写法改成 SDK 的开发规范 `docs/PROJECT-SNAPSHOT.md`，SDK 不再自带 `skills/mt-project`，也不再在安装依赖时同步。新工程初始化时得到的是 `skills/project-snapshot`（`SKILL.md`、`project-snapshot.d.ts`、`mt-project.d.ts`），`ProjectSnapshot` 与分段、字幕的类型也在里面，运行期的 agent 能读到。老工程删掉 `package.json` 的 `postinstall`（`bun scripts/sync-sdk-skills.ts`）、`scripts/sync-sdk-skills.ts`，以及 `.gitignore` 里的 `skills/mt-project/`；把 `skills/mt-project` 与 `.claude/skills/mt-project` 换成新版的 `PROJECT-SNAPSHOT.md` 与 `dist/project-snapshot.d.ts`、`dist/mt-project.d.ts`（可以沿用旧目录名，也可以改名，改名后同步改 agent 与其它 skill 里的引用路径），提交进仓库。
2. SDK 不再有 peer 依赖：zod 与 MCP SDK 已打进 SDK 自己的产物，装 SDK 不再要求装它们。插件源码自己 import 的 `@modelcontextprotocol/server`、`zod` 仍要写在插件的 `dependencies` 里。`PROJECT_METHODS` 的对外类型不再是 zod schema，只保证有 `safeParse`。
3. 打包不再替插件构建，也不再按白名单挑文件：`hs flow pack` / `publish` 把整个工程目录打成 zip、再检查插件规范；`peanut.assets` 不再生效，不想带的路径写进工程根目录的 `.flowpackignore`（gitignore 语法，可以从新版模板拷一份，至少排除 `node_modules/` 与凭据）。（历史说明：该版本曾由 hs 执行 `scripts.build`；后续版本已移除平台构建与监听，以当前 DEVELOPMENT 手册为准。）`hs flow pack` 的默认输出改到 `.flow/pack/`，工程根目录里旧的 zip 删掉，不然会被打进下一版包。
4. 重新构建、实际跑一遍 dev，打包后检查 zip 里的文件清单，再发布新 Flow 版本。

完整写法见 [PLUGIN-SPEC.md](PLUGIN-SPEC.md)。

## 0.6.3

**有一处破坏性改名，升级后不改代码会在构建时报 `No matching export ... searchVideoMaterial`。** 官方网关不再对 MCP 开放 `search_video_material`，换成 `material_search`；SDK 随之把 `searchVideoMaterial` 换成 `materialSearch`。0.6.3 另新增 `searchFootage`（按实体、品类、画幅等条件检索素材库，也支持以图搜图）。

| 0.6.2 `searchVideoMaterial` | 0.6.3 `materialSearch` |
| --- | --- |
| `queries: [text]` | `query: text`（一条） |
| `tts_duration`（毫秒，必填） | `duration_ms`（可选；传了过滤掉时长不够的素材） |
| `filter_mode: 'strict' \| 'relaxed'` | 删除；没结果时去掉 `duration_ms` 或改写 `query` 再试 |
| `user_picked_list` | `exclude_clip_uuids`（已选素材的 `clip_id`，最多 50 个） |
| `caller`、`search_origin`、`original_query`、`scene_*` 等编排字段 | 删除；身份由平台填 |
| 返回 `candidate_list[].clip_uuid / download_url` | 返回 `candidates[].clip_id / video_url` |
| — | 新增 `requirement`（精排要求）、`recall_material_source`（0 云端、1 本人上传、2 混合） |

改法参考模板 `src/project.ts` 的 `searchVideos`：按配音时长先搜一次，没结果再去掉 `duration_ms`。

`htmlToVideo` 和 `mtToVideo` 的参数与返回值也改了（网关按 MCP 契约转换，类型检查会报出旧写法）：

| 函数 | 0.6.2 | 0.6.3 |
| --- | --- | --- |
| `htmlToVideo` 参数 | `source`、`duration`（秒）、`with_audio`、`screenshots` | `url`（http(s)，或 `data:text/html;base64,…`，推荐先 `ossUploadPresign` 上传）、`duration_ms`；没有音频与截图 |
| `htmlToVideo` 返回 | `video.mp4_url`（HEVC 透明）、`video.webm_url`、`video.screenshots`、`blank`/`jank` 质量分 | `video_url`（webm，VP9 透明）、`width`/`height`/`fps`/`duration_ms` |
| `mtToVideo` 参数 | `project`、`name`、`force`、`awmark` | `project`、`target_prefab_id`；不再有 `force`、水印参数 |
| `mtToVideo` 返回 | `video.mp4_url`、`video.webm_url`、`video.duration`（秒）、`progress` 等 | `video_url`（mp4）、`width`/`height`/`fps`/`duration_ms` |
| `imageGeneration` / `videoGeneration` | 网关工具 `image_generation` / `video_generation` | 函数名与参数不变，底层换成 `basic_image_generation` / `basic_video_generation` |

依赖 HEVC 透明 mp4、截图或质量分的流程需要改用 webm 结果或自行截帧。

0.6.3 同时只从 BOSS 分发；平台内部用的 ffmpeg 参数 schema 移到 Runtime，SDK 对外类型不再引用 zod。其余 API 不变。

## 0.6.4

网关工具目录按当前网关重新生成。**有三处破坏性变更，升级后类型检查会报出旧写法。**

| 函数 | 0.6.3 | 0.6.4 |
| --- | --- | --- |
| `imageGeneration` | 网关工具 `basic_image_generation`；参数 `prompt`、`reference_image`、`size`（`2K`/`3K`/`4K`）、`output_format` | 网关工具 `image_generation`；参数 `model`（必填，`Seedream-5.0-lite` / `-pro` / `-flash` / `Seedream-5.5`）、`prompt`、`ratio`（必填）、`reference_image_urls`、`resolution`（`1K`/`2K`）、`background`、`number`；结果读 `image_urls` |
| `videoGeneration` | 网关工具 `basic_video_generation`；参数 `model`、`content[]`（`type` 加 `text` / `image_url` / `video_url` / `audio_url`）、`duration`（秒）、`ratio` | 网关工具 `video_generation`；参数 `model`、`prompt`、`duration_ms`（毫秒）、`ratio`、`resolution`、`first_last_frame_urls`、`reference_image_urls`、`reference_video_urls`、`reference_audio_urls` |
| `webSearch` | 网页与图片一起搜：`query`、`resource_types`、`top_k` / `web_top_k` / `image_top_k`、`sites` 等；返回不限结构 | 只搜网页：`query`、`count`、`sites`、`block_sites`、`after` / `before`（`YYYY-MM-DD`）；返回 `results[].{title, url, date, summary, site_name}` |

搜图改用新增的 `webImageSearch`：`query`、`count`、`block_sites`、`after` / `before`、`image_size`、`image_ratio`、`image_format`；返回 `results[].{title, url, date, image: {url, width, height}}`，图片地址已转存、外网可读。

生图写法参考模板 `src/flow.ts`。

新增资产库函数：`assetList`、`assetGet`、`assetAdd`、`assetMove`、`assetDelete`、`assetFolderCreate`、`assetFolderDelete`。`assetAdd` 会扣用户积分，验证时不要实际调用。

`materialSearch` 的函数与参数不变，但网关已不再给 `clip_id` 加 `hs://clip/` 前缀：返回的 `clip_id` 就是素材 uuid，`exclude_clip_uuids` 也只收 uuid。这是网关侧的改动，用 0.6.3 的插件同样受影响；按前缀截取 uuid 的代码要去掉，否则 `exclude_clip_uuids` 里带前缀的值不再被识别。

`searchFootage` 已移除，统一用 `materialSearch`。`FFMPEG_TOOL` 与 `ffmpegDescription` 不再从 SDK 导出（参数 schema 与描述在 Runtime），`ffmpeg()` 不变。

## 0.6.5

不破坏现有写法。`htmlToVideo` 的返回值加回 `console`：页面控制台输出，按级别分组（`{ log: [...], info: [...], ... }`），页面没有输出时省略。

## 0.6.11

不破坏现有写法，代码不用改。

- agent 定义新增 `peanut.thinking`（`disabled` / `adaptive`）：按 agent 关掉或打开推理。看图打分、断句这类一问一答的判断关掉推理，快几倍、省输出 token。不写时跟主 agent。
- workflow 的 `agent(prompt, { effort })` 可以按次给推理深度，覆盖 agent 定义里的 `effort`。见 PLUGIN-SPEC「按 agent 定推理（`peanut.thinking`）与 effort」。
- 迁移说明「0.6.10」补了可以直接复制的适配文件。

## 0.6.10

有破坏性变化，升级后跑一次类型检查。ffmpeg 与录网页都改成沙箱里的普通命令，平台不再代为执行：

- 删除 `ffmpeg()`：改在插件进程里直接运行镜像自带的 `ffmpeg` / `ffprobe`（如 `Bun.spawn(['ffmpeg', ...])`）。命令用的是沙箱自己的 CPU 和内存，读写的就是插件进程能读写的文件，没有「只能项目目录、900 秒超时」的限制；长视频转码放到后台任务里做。
- 删除 `htmlToVideo()`：改用 `html-to-video` 命令（`html-to-video ./slides --duration-ms 8000 --out clips/slides.webm`，stdout 是一个 JSON 对象），参数与返回字段同原来的 `htmlToVideo`，见 PLUGIN-SPEC「html-to-video 命令」。
- 模型不再有平台工具 `mcp__peanut_platform__ffmpeg`；agent 在 Bash 里用 `ffmpeg` 命令。agent 或 skill 的正文里写了这个工具名的，改成「在 Bash 里运行 ffmpeg」。
- 默认模板的 `src/project.ts` 改用 `html-to-video` 命令录片头，可照着改。

调用点多时，加一个保留原签名的小文件，业务代码只把 `from 'huasheng-flow-sdk'` 里的 `ffmpeg` / `htmlToVideo` 改成从它导入（返回字段与原函数相同，`exit_code` / `stderr` / `video_url` / `duration_ms` / `console` 等照旧可读）：

```ts
// src/sandbox-commands.ts
export async function ffmpeg(input: { args: string[]; timeout_seconds?: number }, opts: { signal?: AbortSignal; cwd?: string } = {}) {
  const proc = Bun.spawn(['ffmpeg', '-hide_banner', ...input.args], { cwd: opts.cwd ?? process.cwd(), stdout: 'pipe', stderr: 'pipe', signal: opts.signal })
  const timer = input.timeout_seconds ? setTimeout(() => proc.kill(), input.timeout_seconds * 1000) : undefined
  try {
    const [stdout, stderr, exit_code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited])
    return { exit_code, stdout, stderr }
  } finally { clearTimeout(timer) }
}

export async function htmlToVideo(
  args: { url: string; width?: number; height?: number; fps?: number; duration_ms?: number; screenshots_ms?: number[] },
  opts: { signal?: AbortSignal } = {},
) {
  const argv = ['html-to-video', args.url]
  if (args.width) argv.push('--width', String(args.width))
  if (args.height) argv.push('--height', String(args.height))
  if (args.fps) argv.push('--fps', String(args.fps))
  if (args.duration_ms) argv.push('--duration-ms', String(args.duration_ms))
  if (args.screenshots_ms?.length) argv.push('--screenshots-ms', args.screenshots_ms.join(','))
  const proc = Bun.spawn(argv, { stdout: 'pipe', stderr: 'inherit', signal: opts.signal })
  const [out, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
  const r = JSON.parse(out || '{}')
  if (code !== 0 || r.ok === false) throw new Error(`html-to-video 失败（退出码 ${code}）：${r.error ?? ''}`)
  return r
}
```

原来 `ffmpeg()` 的路径相对项目目录：传 `cwd` 为项目目录（`serveFlowProject` 的项目根）即可保持一致。原来因为「平台 ffmpeg 只能读写项目目录」而先下载到项目目录再处理的绕路可以去掉。

## 0.6.9

有破坏性变化，升级后跑一次类型检查：

- 官方工具函数 `onProgress` 的参数类型改为 `ProgressReport`（与新增的 `reportProgress` 同一形状），`GatewayProgress` 不再导出；`onProgress: (p) => reportProgress(ctx, p)` 可直接转发。
- 不再导出 `META_TIMEOUT_MS`（工具超时改由 `.mcp.json` 的 `timeout` 决定，见下）和 `HUASHENG_MCP_SOCKET_ENV`（agent 的 Bash 不再经平台入口跑 ffmpeg）。

新增与行为变化：

- 新增 `reportProgress(ctx, { progress, total?, message? })`：插件工具执行中向调用方报进度，平台据此重新计时并显示给用户。同一次调用里值不增长时 SDK 自动补成严格递增。
- 超时：没给 server 在 `.mcp.json` 写 `timeout` 时，工具调用 5 分钟内既没返回也没上报进度就超时，最长 125 分钟；写了 `timeout`（毫秒，同 Claude Code）就是硬上限。见 PLUGIN-SPEC「超时」。
- 平台不支持 `inputRequired`，返回它的调用以 `NOT_SUPPORTED` 失败。
- 沙箱镜像直接装 ffmpeg / ffprobe，Bash 与插件进程里是普通命令，不再受「只能读写项目目录和用户目录、超时」的限制；平台工具 `ffmpeg` 与 SDK 的 `ffmpeg()` 不变。
- Bash 与插件进程里新增 `html-to-video` 命令，把网页、本地目录或 `.html` 录成视频（没有对应的 SDK 函数），见 PLUGIN-SPEC「html-to-video 命令」。
- 官方工具新增 `personMatting`（真人抠像，输出透明背景的人物前景 webm）；`listVoices` 加可选 `category`（公共音色分类），返回的音色带 `category`；`htmlToVideo` 加可选 `headers`（录制时同源请求带的请求头，最多 8 个）。

## 0.6.8

大多数 Flow 不用改代码，重新构建即可。有两处要检查：

- **错误码**：新增 `ErrorCode`（`-400`～`-699` 归平台）与 `FlowProjectError` 的可选参数 `{ retryable, detail }`，返回的错误多了 `retryable`。插件自定义的码要用 `PLUGIN_CODE_MAX`（`-1000`）及以下；抛 `FlowProjectError` 时用了平台码段里、又不在 `-500 / -401 / -422 / -501 / -502` 中的码（比如自己抛 `-404`），会被改成 `-500`，不在花生平台运行时 stderr 会提示。官方工具失败时，网关回的码和 `retryable` 原样带回，不再一律是 `-502`。
- **`imageGeneration` 的 `model`**：取值改成网关的真实模型名 `doubao-seedream-5-0-260128` / `doubao-seedream-5-0-pro-260628` / `doubao-seedream-5-0-flash-260915` / `doubao-seedream-5-5-261028`，旧的 `Seedream-5.0-lite` 等写法类型检查不再通过（网关已经只认新名字）。

其余只加不改：新增 `log.debug/info/warn/error`（写进平台问题记录）；工具描述写明各模型的分辨率、时长与参考素材上限；`tts` 的 `audio_url`、资产库视频音频的 `url` 是临时地址；沙箱里 agent 的 Bash 可直接用 `ffmpeg` / `ffprobe`（经平台本机入口，见 PLUGIN-SPEC）；PLUGIN-SPEC 补充 `plugin.json` 的 `peanut.sandbox` 规格说明。

## 0.6.7

0.6.6 只在 BOSS 上留了一份，没有被任何 Runtime 锁定，直接用 0.6.7。

不破坏现有写法，只加可选字段。`htmlToVideo` 参数加 `screenshots_ms`（毫秒，可带小数，最多 10 个），返回加 `screenshot_urls`（渲染帧原图 PNG，顺序同 `screenshots_ms`）、`mp4_url`（同一次录制的 HEVC 透明版本）、`blank`（空白帧占比）、`jank`（丢帧分）；`webImageSearch` 参数加 `safe_search`。

## English

SDK 0.6 requires a matching Runtime with MCP `2026-07-28`. Migrate custom servers to `@modelcontextprotocol/server` 2.4.0 and `serveStdio(createServer)`, update handler/context APIs and lockfiles, then rebuild existing Flows. Merely replacing the SDK tarball does not migrate a v1 server. `serveFlowProject` handles the project-data server. Gateway connection variables and project-update notifications remain unchanged.

The SDK covers 13 gateway tools, including `generateBgm`. Voice APIs and legacy ASR field adaptation are retained. BGM generation is billable. Upload presigning requires real file size and MD5 and still requires an upload. Verify types, server connections, editor snapshots, cancellation and progress inside the container before packing and publishing.

Next SDK release (unpublished; version set at release time) is compatible: no code changes. A snapshot that has nodes but keeps the project page in full-screen chat (no `video` / `image` / `prefab` node with a `src` and no `pending` / `failed` placeholder on the picture track, for example only plain placeholders and audio) now gets a warning, not a rejection. Recommended: check that your Flow publishes a skeleton with one pending placeholder per clip right after the user confirms the storyboard, notifies the platform, then replaces placeholders clip by clip and notifies after each. Publishing the first snapshot only when everything is done, or using plain placeholders as the skeleton, keeps users in chat with no visible progress. See "页面什么时候进入编辑页" and "渐进出片：先交骨架，再逐镜替换" in PROJECT-SNAPSHOT.md; update the plugin's own `skills/project-snapshot` copy yourself.

SDK 0.6.22 is compatible: no code changes. Snapshot `presentation` accepts an optional project cover `cover: { url }` (type `Cover`). When present it becomes the cover in the project list and sidebar; when absent the previous cover is kept; a project that never had one shows the platform placeholder. The project list no longer uses the Flow cover in place of a project cover. The platform downloads and stores the image when it accepts the snapshot, so expiring URLs work; a new cover needs a new URL. A URL that is not http / https, cannot be read, does not end in .png / .jpg / .jpeg / .webp, is not JPEG / PNG / WebP or is over 10 MB rejects the whole snapshot. Use 16:9, at least 640×360; portrait videos need a separate landscape cover. See "项目封面" in PROJECT-SNAPSHOT.md. The plugin's own `skills/project-snapshot` copy is not updated automatically; add the cover section yourself if you use it.

SDK 0.6.20 may need code changes. The background task duration limit is back: each background task (workflow, background subagent, background Bash) runs at most 60 minutes, then the platform stops it and tells the main agent. 0.6.19 had removed it with the subagent count limits, but a sandbox cannot be reclaimed while a background task runs. Subagent counts still follow Claude Code. The SDK is dependency-free again as since 0.6.1 and no longer declares `@modelcontextprotocol/server` as a peer: a bare `registerTool` callback that throws `FlowProjectError` loses its code and the agent sees `-500`. Wrap tool callbacks with `withFlowErrors(handler)` (from `huasheng-flow-sdk`; templates ship the same helper in `src/tool-errors.ts`) or return an `isError` result with `structuredContent` yourself. Keep `@modelcontextprotocol/server` in the plugin's own `dependencies` (templates have it; keep the entry `hs flow upgrade` added since 0.6.16). The Runtime image no longer installs it for the SDK and `hs flow upgrade` no longer adds it. `notifyAgent` no longer returns `noted`, only `started` / `queued` / `duplicate`. Results kept while the agent is busy are saved with the project snapshot, so a new instance still starts that turn after recycling, and an `id` already delivered stays `duplicate` across instances. A call made while the instance is being recycled fails with `FlowProjectError` and the result is not delivered; catch it.

SDK 0.6.19 is compatible: no code changes. The platform's own limits (200 subagents per workflow, 50 spawns per turn, 60-minute background tasks) are gone; Claude Code's own limit of 1,000 agents per workflow run applies.

SDK 0.6.18 is compatible: no code changes. Subagents, workflows and background tasks return to standard Claude Code behaviour. `hs-thinking-effort` and frontmatter `peanut.thinking` still load but no longer take effect (pack warns); use the official `effort`, and `llm()` with `thinking_effort: 'none'` for one-shot judgements. Workflow `agent()` no longer needs a plugin `agentType`; only `ask_question` stays blocked for subagents. `Workflow` accepts inline scripts (dynamic workflows) and is offered even when the plugin ships no workflow script. Agent messaging is open: `SendMessage`, `ListAgents` and the task list tools; continue a finished subagent with `SendMessage`.

SDK 0.6.15 is compatible: no code changes. New `llm()` sends one model request from plugin code (system, text and image messages, `max_tokens`, `model`, `thinking_effort`); the platform adds the credentials and no system prompt or tools. Use it for one-shot judgements instead of calling the model gateway from Bash or spawning a subagent. Bash no longer has the model gateway address or credentials (`ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_API_KEY`) or the local endpoint token, and other instance credentials stay out of the CLI; move Bash-side model calls into a plugin tool that calls `llm()`. `html-to-video` keeps working. Agent reasoning is set with `hs-thinking-effort` (`none`, or `low` / `medium` / `high` / `xhigh` / `max`), and platform frontmatter fields use the `hs-` prefix; `peanut.thinking` still loads with a pack warning. The main agent's reasoning follows `peanut.model` in `plugin.json`.

SDK 0.6.11 is compatible: no code changes. Agent definitions accept `peanut.thinking` (`disabled` / `adaptive`) to turn reasoning off or on per agent (quick one-shot judgements run several times faster without it; omitted means the main agent's setting), and workflow `agent(prompt, { effort })` sets the reasoning depth per call. See PLUGIN-SPEC.

SDK 0.6.10 has breaking changes; run the type checker after upgrading. `ffmpeg()` is removed: run the image's `ffmpeg` / `ffprobe` directly from the plugin process (for example `Bun.spawn(['ffmpeg', ...])`); it uses the sandbox's own CPU and memory and the files the process can access, without the old project-directory and 900-second limits. `htmlToVideo()` is removed: use the `html-to-video` command (same parameters and result fields; stdout is one JSON object, see PLUGIN-SPEC). Models no longer get the platform tool `mcp__peanut_platform__ffmpeg`; agents run `ffmpeg` in Bash, so replace that tool name in agent and skill text. The default template records its title card with `html-to-video`.

SDK 0.6.9 has breaking changes; run the type checker after upgrading. The `onProgress` argument of gateway functions is now `ProgressReport` and `GatewayProgress` is no longer exported, so `onProgress: (p) => reportProgress(ctx, p)` forwards directly. `META_TIMEOUT_MS` (tool timeouts now come from the server `timeout` in `.mcp.json`) and `HUASHENG_MCP_SOCKET_ENV` are no longer exported. New: `reportProgress(ctx, { progress, total?, message? })` reports progress from a plugin tool (the platform restarts its timer and shows it); values that do not increase within a call are bumped to stay strictly increasing. Without a server `timeout`, a tool call times out after 5 minutes with no result or progress (at most 125 minutes); with `timeout` (milliseconds, as in Claude Code) it is a hard limit. `inputRequired` is not supported and fails with `NOT_SUPPORTED`. The sandbox image ships `ffmpeg` / `ffprobe` as plain commands for Bash and plugin processes (the platform `ffmpeg` tool and SDK `ffmpeg()` are unchanged), and a new `html-to-video` command records a web page, local directory or `.html` file (no SDK function; see PLUGIN-SPEC). New gateway function `personMatting` (person matting to a transparent-background webm); `listVoices` takes an optional `category` and returns it per voice; `htmlToVideo` takes optional `headers` (at most 8, sent with same-origin requests).

SDK 0.6.8: most Flows only need a rebuild. Two things to check. Errors: `ErrorCode` (platform range `-400`…`-699`) and optional `FlowProjectError` options `{ retryable, detail }` are added, and error results carry `retryable`. Custom plugin codes must be `PLUGIN_CODE_MAX` (`-1000`) or lower; a thrown code inside the platform range other than `-500 / -401 / -422 / -501 / -502` (for example `-404`) is rewritten to `-500`, with a stderr notice off-platform. Failed official tools now return the gateway's code and `retryable` instead of always `-502`. `imageGeneration` `model` values are now the gateway's model names (`doubao-seedream-5-0-260128`, `doubao-seedream-5-0-pro-260628`, `doubao-seedream-5-0-flash-260915`, `doubao-seedream-5-5-261028`); the old `Seedream-5.0-lite` style names no longer type-check (the gateway already accepts only the new names). Additions only otherwise: `log.debug/info/warn/error` (recorded as platform issues), per-model limits in tool descriptions, temporary-URL notes for `tts` and asset-library media, `ffmpeg` / `ffprobe` available to the agent's Bash through the platform host, and the `peanut.sandbox` spec in PLUGIN-SPEC.

SDK 0.6.7 (0.6.6 was uploaded but never pinned; use 0.6.7) adds optional fields only: `htmlToVideo` takes `screenshots_ms` (milliseconds, fractions allowed, at most 10) and returns `screenshot_urls` (rendered-frame PNGs in the same order), `mp4_url` (HEVC-with-alpha version of the same recording), `blank` (blank-frame ratio) and `jank` (frame-drop score); `webImageSearch` takes `safe_search`.

SDK 0.6.5 adds `console` back to the `htmlToVideo` result (page console output grouped by level, omitted when empty); nothing else changes.

SDK 0.6.4 regenerates the gateway catalog and breaks callers: `imageGeneration` and `videoGeneration` now use the new `image_generation` / `video_generation` protocols (`model`, `prompt`, `ratio`, plus `duration_ms` and URL-list references for video); `webSearch` searches web pages only (`query`, `count`, `sites`, `block_sites`, `after` / `before`) and image search moves to the new `webImageSearch`; `searchFootage` is removed in favour of `materialSearch`; asset-library functions (`assetAdd`, `assetGet`, `assetList`, `assetMove`, `assetDelete`, `assetFolderCreate`, `assetFolderDelete`) are added. The gateway no longer prefixes `materialSearch` `clip_id` with `hs://clip/`, and `exclude_clip_uuids` accepts bare uuids only (this also affects 0.6.3 plugins). `FFMPEG_TOOL` and `ffmpegDescription` are no longer exported; `ffmpeg()` is unchanged. Run the type checker after upgrading.

SDK 0.6.3 has breaking gateway changes. `searchVideoMaterial` is replaced by `materialSearch` (`query` instead of `queries`, optional `duration_ms` instead of `tts_duration`, `exclude_clip_uuids` instead of `user_picked_list`, no `filter_mode` or orchestration fields; results are `candidates[].clip_id` / `video_url`); `searchFootage` is new. `htmlToVideo` takes `url` and `duration_ms` (no audio or screenshots) and returns `video_url` (VP9 webm with alpha) plus `duration_ms`. `mtToVideo` takes `project` and `target_prefab_id` (no `force` or watermark) and returns `video_url` (mp4) plus `duration_ms`. `imageGeneration` / `videoGeneration` keep their signatures. Follow the template's `src/project.ts` and `src/flow.ts`.

SDK 0.6.1 changes packaging, not MCP usage. The SDK bundles zod and the MCP SDK and has no peer dependencies. The project snapshot guide moves to `docs/PROJECT-SNAPSHOT.md` and is copied into `skills/project-snapshot` once at init. Packing no longer builds or selects files: it zips the whole project minus `.flowpackignore`, then checks the extracted package; Later releases removed platform build and watch; see the current DEVELOPMENT handbook.

Next release (unpublished; version set at release time) has three breaking changes. `imageGeneration` now calls `image_generation`: `model` (required), `prompt`, `ratio` (required), optional `reference_image_urls`, `resolution`, `background`, `number`; read `image_urls`. `videoGeneration` now calls `video_generation`: `model`, `prompt`, `duration_ms`, `ratio`, optional `resolution` and reference URL lists. `webSearch` searches web pages only (`query`, `count`, `sites`, `block_sites`, `after`/`before`) and returns `results[]`; use the new `webImageSearch` for images. `htmlToVideo` returns `console` again (page console output grouped by level; omitted when empty). New asset functions: `assetList`, `assetGet`, `assetAdd` (charges credits), `assetMove`, `assetDelete`, `assetFolderCreate`, `assetFolderDelete`. The gateway no longer prefixes `materialSearch` `clip_id` with `hs://clip/`; it is the bare clip uuid for every SDK version, so drop any prefix handling.
