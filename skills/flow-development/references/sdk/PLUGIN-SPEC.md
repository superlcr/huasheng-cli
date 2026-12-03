# Flow SDK 接口与文件参考

第一次开发先读 [作者开发手册](DEVELOPMENT.md)（[English](DEVELOPMENT.en.md)）；本页详细定义接口、协议与配置字段。

给插件作者的开发指南与字段规格，随 `huasheng-flow-sdk` 发布，内容与同版本的 SDK 一致。SDK 的接口与注释在同包的 `dist/index.d.ts`，编辑器悬停即可看到；成片结构另有一份 `dist/mt-project.d.ts`，可以直接交给模型读。

- 第一部分「开发指南」：平台怎么运行插件，以及每项能力怎么实现
- 第二部分「文件参考」：插件里每个文件的字段；花生平台在 Claude Code 格式之外加的字段，汇总在「花生平台扩展的字段」

# 第一部分：开发指南

## 平台怎么运行插件

插件按 Claude Code plugin 的格式写。平台给每个项目起一个 Claude Code 会话，加载插件的 agent、skill、hook 与 MCP server，主 agent 由 `settings.json` 指定，模型按 `plugin.json` 的 `peanut.model` 经平台模型网关调用。会话记录随项目保存，用户隔天回来接着聊。

插件的 MCP server 用 MCP 官方 SDK 2.x（`@modelcontextprotocol/server`）按标准方式写：自己 `new McpServer`、`registerTool`、`registerResource`，用 `serveStdio` 启动。平台只说 MCP `2026-07-28`，1.x 的 `@modelcontextprotocol/sdk` 写的 server 连不上。已有插件升级见 [SDK 0.6 迁移指南](./MIGRATION-0.6.md)。`huasheng-flow-sdk` 不包装 server，只提供两样：

| | 提供 | 用途 |
|---|---|---|
| 平台能力函数 | `tts`、`asr`、`listVoices`、`materialSearch`、`webSearch`、`webImageSearch`、`imageGeneration`、`videoGeneration`、`mtToVideo`、`assetList` 等 | 调官方 MCP 网关的工具，任何进程都能调，见「官方工具」；录网页用 `html-to-video` 命令 |
| | `notifyFlowProjectUpdated()` | 项目数据变了，通知平台重读快照，返回时平台已读完；插件没有项目数据 server 时抛 `FlowProjectError(-404)`，快照没被采纳时抛 `FlowProjectError(-422)`，message 是原因；错误码见「错误码与日志」 |
| | `notifyAgent({ id, message })` | 插件自己的后台任务有了结果，叫主 agent 接着做：空闲时平台开一轮，见「插件自己的后台任务」 |
| 项目数据 server | 平台按 MCP 标记识别；官方实现 `FlowProjectProvider` + `serveFlowProject(provider)` | 向平台提供项目快照（成片与编辑页的分段、字幕）和前端的编辑操作，`.mcp.json` 里单独一个 server，见「项目数据与成片」「编辑方法」 |

项目数据 server 是 `.mcp.json` 里普通的一项 MCP server。平台按 MCP 握手里的项目数据标记识别它，不要求特定实现语言；官方支持路径是 SDK 的 `serveFlowProject(provider)`（TS/JS），它负责注册快照资源、编辑工具并校验快照。其它语言若要自行实现，需要复刻同一握手、资源与编辑方法协议，平台不为此提供兼容承诺；其它 server 用什么语言随意。快照结构只由 SDK 在返回前校验，平台不再查一遍。SDK 建的这个 server 握手时带一个项目数据标记，平台连上全部插件 server 后据此认出它，不用在 `plugin.json` 里声明；没有项目数据 server 的就是普通插件，前端没有编辑入口；两个 server 都声明项目数据标记时插件加载失败。编辑工具只交给前端，花生平台不把它们给模型。项目数据 server 与其它 MCP server 是不同进程、不共享内存，项目数据、成片、revision 都要放在文件里。

平台调插件 MCP server 的工具时，在请求的 `_meta['com.bilibili.huasheng/ctx']` 里注明这次调用的上下文（`caller`、`runActive`、`locale` 等）。SDK 不读它，插件要用时自己从工具 handler 的 `ctx.mcpReq._meta` 里取：

| 谁调用           | 调什么         | `caller` |
| ---------------- | -------------- | ---------- |
| 模型             | 模型工具       | `model`  |
| 平台执行 hook    | hook 工具      | `host`   |
| 对话里的界面卡片 | 卡片可调的工具 | `view`   |

编辑方法只拿到参数，不带这个上下文。

前端读项目数据 server 给出的快照显示时间轴与预览。本地开发用 hs CLI 的 `hs flow dev`：它在本机的 Linux 容器里用同一份平台代码（Flow Runtime）起服务，打开带 `plugin_dev` 参数的花生网站连上它，行为与线上一致。

上线用 `hs flow publish`：打成 zip 上传到花生插件市场并提交审核（`hs flow pack` 只生成 zip）。审核目前只做机审，检查包结构与配置（规则同下面的打包检查），通常几秒出结果；通过后自动启用；未通过时 publish 报 `FLOW_REVIEW_REJECTED`（暂不返回具体原因），对照本文的结构要求改好后重新 publish，会生成新版本。项目绑定插件版本后，沙箱启动时下载解压，按 `.mcp.json` 与 hooks 原样起进程。

**Runtime 只认 `.mcp.json` 与 hooks 声明的命令**，包里有什么文件就跑什么；它不假设语言、目录结构或构建方式，也不读 `flow.pack.json`。下面「构建、挑文件」是 hs 的开发约定，不是平台约束。Runtime 侧的打包只把给定目录原样打成 zip，再按解压出的包检查插件规范：

- 检查的是加载时会拒绝的配置：`plugin.json`（含 `peanut.model`、`peanut.platformProtocol`）、`.mcp.json` 与 hooks 能解析，`settings.json` 的主 agent 存在，组件 frontmatter 不声明 hooks / mcpServers，workflow 脚本以 `export const meta` 开头且不用 `isolation`（见「子 agent 与 workflow」），`.mcp.json` 与 hooks 命令里 `${CLAUDE_PLUGIN_ROOT}/…` 引用的文件都在最终 ZIP 里（被 `flow.pack.json` / `.flowpackignore` 排除掉的也算不在）。不起进程，server 能不能跑起来不检查：发布前用 `hs flow dev` 实际跑一遍。
- `hs flow pack` 先执行 `flow.pack.json` 的 `build`，再由 hs 挑文件交给 Runtime：`files`（白名单）和 `exclude`（在其后排除）；没写 `flow.pack.json` 时用旧版 `.flowpackignore`，两者都没有就整个目录。`.claude-plugin/plugin.json` 与 `.mcp.json` 始终保留。插件根目录有 `workflows/`、挑出的文件里却没有任何 `workflows/*.js` 时打包报错：`files` 要写上 `workflows/**`。凭据（`.env`、`.npmrc`）、开发依赖和给编程 Agent 看的文件，不排除就会随包下发到每个项目的沙箱。
- hs 永远不放进包：`.git`、`.flow/`、`.hs/`、根目录 `node_modules/`（hs 为开发装在 Linux 容器里的依赖）、`flow.pack.json`、`flow.runtime.json`、`.flowpackignore`。需要随包带依赖，就在 `build` 里把依赖打进产物，或自己打 zip 从网页创作中心上传。
- `.mcp.json` 的 `command`/`args` 必须指向包里真实存在的可执行入口（模板用 `bun ${CLAUDE_PLUGIN_ROOT}/dist/<name>.js`，由 `flow.pack.json` 的 build 从 `src/` 打出）。平台不构建、不监听源码：改源码后重启 `hs flow dev`，改依赖后更新 `package.json`/`bun.lock` 并重启。
- 包里不能有符号链接（沙箱解压时拒绝；不需要的写进 `flow.pack.json` 的 `exclude`，或不放进 `files`），归档大小以当前 Studio 配置为准；超过 20 MiB 的包需使用支持 BOSS 直传的 CLI 和配套 Runtime。

### 普通 Claude Code 里的行为

插件就是标准的 Claude Code plugin，也能直接放进普通 Claude Code（`claude --plugin-dir`）。依赖花生平台的部分不生效：

| 能力 | 普通 Claude Code |
|---|---|
| 用官方 SDK 写的工具、资源、提问、进度、日志 | 正常 |
| hook 工具 | 正常执行；Claude Code 不认 `visibility`，模型也看得到 |
| 界面卡片 | 工具照常执行、返回文本，不出卡片 |
| `_meta['com.bilibili.huasheng/ctx']` | 没有 |
| 平台能力函数 | 设了 `HUASHENG_MCP_URL` 与 `HUASHENG_MCP_TOKEN`（用户自己的凭据）就直连网关；没设抛 `FlowProjectError(-501)` |
| `notifyFlowProjectUpdated()` | 什么都不做 |
| `notifyAgent()` | 什么都不做，返回 `undefined` |
| 平台工具 `notify_flow_project_updated` | 没有（模型改完文件不会自动刷新预览） |
| 用户附的图片 | 不下载，也没有附件提醒 |
| 项目数据 server | 照常启动；Claude Code 不认 `visibility`，编辑工具（如 `project_rename`）模型也看得到、能调；项目数据资源能列出但没人读 |
| workflow | 照常运行，也没有平台的限制：模型可以现写脚本，`agent()` 不指定 `agentType` 也能调工具 |

## 模型工具

```ts
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { withFlowErrors } from 'huasheng-flow-sdk'
import { z } from 'zod'

function createServer() {
  const server = new McpServer({ name: 'my-flow', version: '1.0.0' })
  server.registerTool(
    'search_clips',
    {
      description: '为分镜检索视频素材。……',   // 模型据此决定什么时候调、怎么传参
      inputSchema: z.object({ clip_ids: z.array(z.number().int()).min(1).describe('要检索的分镜') }),
      annotations: { readOnlyHint: true },
    },
    withFlowErrors(async ({ clip_ids }, ctx) => {
      const found = await search(clip_ids, ctx.mcpReq.signal)
      return { content: [{ type: 'text' as const, text: JSON.stringify({ found }) }] }
    })
  )
  return server
}

serveStdio(createServer)
```

- 模型看到的工具名是 `mcp__plugin_<插件名>_<server>__<工具>`，在 agent 的 `tools` 里收窄时写这个全名。
- 超时：`.mcp.json` 里没给 server 写 `timeout` 时，工具调用 5 分钟内既没返回结果也没上报进度（`notifications/progress`）就超时，每次上报重新计时，单次调用最长 125 分钟。给 server 写了 `timeout`（毫秒，同 Claude Code，最多 125 分钟）时，它就是这个 server 每次工具调用的硬上限，上报进度不再延长（见「.mcp.json」）。超时时平台记一条问题记录，开发者模式的日志与 Trace 里写明这次用的超时和处理办法。一次性返回的短工具什么都不用做。
- 上报进度用 SDK 的 `reportProgress(ctx, { progress, total?, message? })`：有可数的进度就给 `total`，只是「还在做」就不给；`message` 写给用户看的文字，前端显示在工具卡片上。调用方没带 `progressToken` 时它什么也不做。MCP 规定同一个 `progressToken` 的 `progress` 必须严格递增，传入值不比上一次大时它按上一次的值加极小增量发出，所以一次调用里先后调几个官方工具、各自从 0 计也可以直接转发：`onProgress: (p) => reportProgress(ctx, p)`。插件工具里调官方工具时一定要转发，否则官方工具跑得久时外层会按静默超时掐断。
- 各入口的上限：模型调用 125 分钟；GUI 方法 20 秒（编辑器里等着结果，只做快的操作）；卡片调工具 10 分钟；卡片提供的工具 4 分 40 秒；hook 调工具按 `hooks.json` 的 `timeout`（缺省 60 秒，不随进度延长）。耗时超过 GUI、卡片上限的操作做成模型调用的工具，更长的拆成几次调用。工具调用期间平台保持沙箱存活；调用返回后不要在插件进程里继续做事，此时没有对话在跑、也没有调用在途，沙箱空闲 5 分钟会被回收。
- `ctx.mcpReq.signal` 在调用被取消（用户停止、超时）时触发，长任务要传给下游请求。
- 不要把媒体地址交给模型转抄：工具内部调官方能力、把结果写进项目数据，模型只传 id。
- 模型看到的结果：结果里有 `structuredContent` 时，模型看的是它序列化后的 JSON，`content` 的文本不交给模型；没有时看 `content`。带卡片的工具例外，见「界面卡片」。单条结果超过约 25000 token 时，模型只拿到一句「结果过大」的报错，看不到结果。结果大的工具分页返回，或只给模型要用的字段；交给模型的结果超过 5 万字符时平台记一条问题记录。

**工具标注**：MCP 标准的 `annotations` 原样交给 CLI。CLI 只并发执行标了 `readOnlyHint: true` 的工具，模型在同一轮发出的其他工具调用逐个执行；检索这类不改项目数据的工具应当标上。会写项目数据的工具不要标。

## 项目数据与成片

项目数据由插件自己定义，通常是工作目录（`${CLAUDE_PROJECT_DIR}`）下的一个 JSON 文件，随项目持久化。前端不读项目数据，只显示项目数据 server 给出的快照（成片 MTProject 与编辑页的分段、字幕）。平台不限制项目数据由谁改，有两种写法：

| | agent 直接改（推荐） | flow 独占写 |
|---|---|---|
| 谁改项目数据 | 模型用 Read / Edit / Write 直接改文件；前端经编辑方法、由 flow 改 | 只有 flow：模型经模型工具，前端经编辑方法 |
| 怎么通知平台 | 模型改完调平台工具 `notify_flow_project_updated`；每轮对话结束时平台也重读一次 | 每次修改后在同一个函数里调 `notifyFlowProjectUpdated()` |
| 模型能做什么 | 文件里能写的都能做，包括作者没预料到的修改 | 只能做 flow 开放了工具的操作 |
| 要守的约定 | 见下文「agent 直接改的约定」 | 同进程避免跨 await 的读改写竞争；跨进程需要所有写入方遵守共享锁或单一写入者 |
| 适合 | 内容结构多变、希望模型自主发挥的插件 | 数据规则严格、每种操作都要校验的插件 |

推荐 agent 直接改：模型最擅长读写结构化文件，作者不用为每种修改写一个工具，skill 里把文件结构讲清楚即可。两种写法可以混用，比如分镜的增删由 flow 的工具做，画面地址、时长由模型直接写。

### 项目快照

`doc.json` 这类项目文件是唯一真源。`getSnapshot` 每次都从文件现算，不另存发布结果：

```ts
// src/provider.ts：模板把它打成 dist/provider.js，.mcp.json 的 provider 项指向产物
import { serveFlowProject } from 'huasheng-flow-sdk'

await serveFlowProject({
  // 平台读项目数据时调用：启动时、每次编辑成功后、每次收到更新通知后、每轮对话结束时
  getSnapshot: async () => {
    const doc = load()
    return { revision: doc.revision, timeline: toMt(doc) }
  },   // 新项目可给空时间轴；null 明确表示没有成片（页面停在对话页），不应用来吞掉读取错误
  onProjectRename: async ({ name }) => rename(name),   // 编辑方法，见下文
})
```

```ts
// src/flow.ts：flow 自己的工具改完项目数据后通知平台
import { notifyFlowProjectUpdated } from 'huasheng-flow-sdk'

async function setPicture(clipId: number, src: string) {
  save(withPicture(load(), clipId, src))
  await notifyFlowProjectUpdated()
}
```

`serveFlowProject` 建一个 MCP server，注册项目快照资源 `project://snapshot/current`（正文是去掉 revision 的快照 `{timeline, presentation?}`，`revision` 写进内容 `_meta`）和实现了的编辑方法对应的工具（方法名里的 `/` 换成 `_`，如 `project_rename`），握手时声明项目数据标记（`capabilities.experimental['com.bilibili.huasheng/project']`），连 stdio。

```json
{ "mcpServers": { "flow": { "command": "bun", "args": ["${CLAUDE_PLUGIN_ROOT}/dist/flow.js"] }, "provider": { "command": "bun", "args": ["${CLAUDE_PLUGIN_ROOT}/dist/provider.js"] } } }
```

谁改了项目数据，谁通知平台；平台收到后调 `getSnapshot` 重读，有变化就推给前端：

| 谁改 | 怎么通知 |
|---|---|
| 模型直接改文件 | 调平台工具 `notify_flow_project_updated`（平台自带，插件不用写也不用在 skill 里教发布）。工具会返回这次读取的结果：快照不合规范时带上原因，模型据此改正后再调 |
| flow 的模型工具、hook、后台任务 | 保存后调 `notifyFlowProjectUpdated()`；返回 void，不携带 timeline 校验结果，仍须核对日志或网页 |
| 编辑方法 | 不用通知：编辑成功返回后平台重读，新版本随 `mt-project/edit` 的返回（`mighty_version`）直接送到前端 |
| 都没通知 | 每轮对话结束前平台重读一次兜底，插件不用写 Stop hook |

- `revision` 只增不减，取文件的修改时间或文件里的计数都可以；平台丢弃比上一版小的 revision。平台比较包含 revision 的完整快照；同 revision 的内容变化仍会更新，仅 revision 变化也会更新。不要在每次 getter 调用时无条件增加 revision。
- 几个进程同时写同一个文件时，所有写入方必须遵守共享锁或单一写入者，SDK 不兜底。原子替换防止半文件读取，但不解决丢失更新。
- `getSnapshot` 读的是调用那一刻的文件：模型连续改几处再通知，平台读到的就是改完的结果。
- 项目页是全屏对话页还是编辑页由快照决定：返回 `null`、`timelines` 为空、画面轨只有普通 `placeholder` 或只有音频时停在对话页；画面轨上有带 `src` 的 video / image / prefab，或 pending / failed 占位时进入编辑页。分镜确定后就交 pending 骨架并通知，见 [PROJECT-SNAPSHOT.md](PROJECT-SNAPSHOT.md)「页面什么时候进入编辑页」与「渐进出片：先交骨架，再逐镜替换」。有节点却会停在对话页的快照照常采纳，SDK 与平台只提示（问题记录，本地 stderr）。
- 快照要符合 `ProjectSnapshot` 的类型（`dist/project-snapshot.d.ts` 与 `dist/mt-project.d.ts`）：已定义的字段校验类型与取值，未定义的字段放过。`serveFlowProject` 在返回快照前自动校验，不合格时读取直接报错，作者不用自己调；进程 stderr 也打一行原因。媒体地址由平台检查：https 地址要在平台白名单内（白名单域名的 http 自动升成 https）。线上不收本地路径与会过期的签名地址（见「资源地址」），沙箱里的文件先用 `oss_upload_presign` 上传、写返回的 `url`；本地开发也接受项目内的相对路径与项目目录、用户目录下的绝对路径。不满足的版本整版丢弃，前端停在上一版；原因返回给触发这次读取的一方：模型调 `notify_flow_project_updated` 时是工具结果，插件调 `notifyFlowProjectUpdated()` 时是抛出的 `FlowProjectError`（同时以平台说明告诉模型），前端编辑时是 `-422` 与 message，每轮收口时平台自己的重读以平台说明告诉模型。线上采纳后平台在后台把这一版存到平台（转存上传的文件），不阻塞采纳；存不进去（如上传的文件不存在、超过 5GB、来源读不到）时，平台已有一版就停在上一版，还没有时预览是沙箱里的这一版、不能导出；原因以平台说明告诉模型，在采纳新的一版之前 `notify_flow_project_updated` 也会带上。

被拒原因写明字段路径，媒体节点还带节点类型与 `name`（如 `timelines.1.nodes.3.src（audio 节点「voice-3」）`），签名参数省略不显示。节点 `name` 写成能对回项目数据的名字（模板用 `clip-<分镜 id>`、`voice-<分镜 id>`），模型才能从原因找到项目数据里对应的字段。

项目数据 server 想知道哪一版没被采纳或没保存，实现可选的 `onSnapshotRejected`：平台每次拒绝都调它，`stage` 为 `adopt`（读到后没采纳）或 `persist`（采纳了但没能存到平台），`reason` 与交给模型的一致。它只用来让开发者看到原因（比如写进插件自己的存储或上报），原因已经交给模型去修，插件不用处理；返回值与抛错都被忽略，不阻塞平台。同一原因平台已经记进问题记录（见「错误码与日志」），不要再用 `log.*` 记一遍。

```ts
await serveFlowProject({
  getSnapshot,
  // demo-flow 的写法：追加到插件数据目录，开发者翻文件看历次原因
  onSnapshotRejected: (e) => appendFileSync(join(process.env.CLAUDE_PLUGIN_DATA!, 'snapshot-rejections.jsonl'), `${JSON.stringify(e)}\n`),
})
```

### 编辑页的分段与字幕

快照可以多带 `presentation`，给编辑页展示（还可以带项目封面，见下节），平台原样透传给前端，不参与渲染与导出。其中 `scripts` 只给左侧文稿列表，不会变成成片字幕；成片字幕是 MTProject 的 `subtitles`（可选），字幕已经在画面里时不要写，三种做法见 [PROJECT-SNAPSHOT.md](PROJECT-SNAPSHOT.md) 的「字幕」一节：

```ts
getSnapshot: async () => ({
  revision,
  timeline,
  presentation: {
    chapter: { chapters: [12.5, 40] },   // 底部缩略图的切分点：[0, 12.5)、[12.5, 40)、[40, 片尾) 三段
    scripts: { cues: [{ start: 0, end: 2.4, text: '第一句' }, { start: 2.4, end: 5, text: '第二句' }] },   // 左侧文稿列表
  },
})
```

- 时间是预览播放时间轴上的秒（与 `composition.duration` 同一坐标）。
- 和 timeline 一样每次从项目文件推导，不单独存：分段按插件自己的段落结构（分镜、幕、章节）取每段第一个画面节点的起点；文稿用配音合成（`tts`）返回的逐句时间戳，加上该段配音在时间轴上的起点。写法见 [PROJECT-SNAPSHOT.md](PROJECT-SNAPSHOT.md) 的「编辑页的分段与字幕」。
- `chapter.chapters` 是升序的切分点，不含 0 和片尾；空数组或不给 `chapter` 就整片算一段。
- `scripts.cues` 每句 `0 <= start < end`；建议按 `start` 升序、互不重叠，违反会收到提示，不会被拒，编辑页按 `start` 排序展示。左侧文稿不读 MTProject 的 `subtitles`，`scripts` 也不进预览画面和导出：字幕已经压进画面时照样给 `scripts`、不写 `subtitles`。不给 `scripts` 左侧文稿列表就是空的。
- 与 `timeline` 同属这个 revision，任一字段变了都算一版新成片。
- `presentation` 随快照一起由 SDK 校验：切分点要严格升序且在 `(0, composition.duration)` 内，文稿每句 `start < end`，不合约定时整份快照不被采纳。文稿乱序或和上一句重叠只提示：平台记一条问题记录，不在花生平台时 stderr 打一行。

### 项目封面

`presentation.cover` 是项目自己的封面，显示在项目列表和左侧栏里（不是 `hs flow publish --cover` 的技能封面，平台不会拿技能封面兜底）：

```ts
presentation: { chapter, scripts, cover: { url: 'https://i0.hdslb.com/bfs/…/cover.jpg' } }
```

- 带了就换成这张；不带保留之前的封面，不算删除（清空成片也保留）；从来没带过时列表显示平台占位图。
- 平台采纳快照时下载这张图，转成 JPEG 存进项目自己的存储，随项目删除。地址只要提交时读得到就行，平台工具给的临时地址也可以。
- 是不是同一张只看地址（不含查询参数）：换封面要换新地址，覆盖上传到同一个地址不会生效。每版都带同一个地址没关系。
- 地址不是 http / https、平台读不到（规则同成片素材：BOSS、BFS 或平台工具返回的地址）、地址后缀不是 .png / .jpg / .jpeg / .webp、内容不是 JPEG / PNG / WebP、超过 10MB 或 1600 万像素时，整份快照不被采纳；地址失效（404）只跳过封面，快照照常采纳。
- 建议 16:9、不小于 640×360。列表按 312:176 居中裁切，竖屏成片要单独出一张横版封面。
- 封面地址存进项目文件，`getSnapshot` 照常从文件推导，不在 getter 里生成图片。创作者在对话里要求换封面时，flow 改好后重新提交快照，平台不另提供选封面的入口。完整规则见 [PROJECT-SNAPSHOT.md](PROJECT-SNAPSHOT.md) 的「项目封面」。

### agent 直接改的约定

模型和 flow 都会写同一个文件，靠这几条避免互相覆盖、避免坏数据进预览：

- **模型只改文件、不传成片**：模型改完文件调 `notify_flow_project_updated`，平台经 `getSnapshot` 当场读文件。不要另做让模型把整份成片或文件内容当参数传的工具。
- **前端编辑与模型写会互相覆盖**：编辑方法拿不到「有没有 run 在跑」。要协调就自己在文件里约定（比如模型工具开始改时写一个标记，编辑方法见到标记就抛 `FlowProjectError(-1409)` 这类插件自己的码），SDK 不替插件判断。
- **文件写坏要报错**：文件存在但不是合法 JSON 时（模型写坏了或正写到一半），`getSnapshot` 和编辑方法都要报错，不能当空文档写回去，否则整份数据被清空。
- **不认识的字段原样保留**：flow 每次都从文件读、改完写回，不缓存文档对象；模型加的字段 flow 不认识也要留着。想让模型的新想法进成片，转换时留透传位（例如分镜的 `node` 合并进节点、文档的 `mt` 合并进成片顶层）。
- **文件结构写进 skill**：字段含义、哪些字段由系统维护不要改，都写在 agent 或 skill 里；改完调 `notify_flow_project_updated` 这一句模型从工具描述就能知道，不用再教。模型改文件用 Edit / Write；python3 不在平台保证范围内（见「.mcp.json」一节），别让模型依赖它改项目数据。

### 节点约定

video / audio / prefab 的 `node.start/end` 以源素材开头为零点。每镜在成片上的播放位置由轨道起点与前序节点的放置时长决定。同轨两镜都裁各自素材的第 4～8 秒，轨道从 0 开始且倍速均为 1 时，成片依次播放第 0～4 秒和第 4～8 秒。

- 节点只有 video / audio / image / prefab / placeholder 五种，按 `dist/mt-project.d.ts` 写，不支持自定义类型。**没有 html 节点**：要用 html 做的分镜，先用 `html-to-video` 命令录成视频（见「html-to-video 命令」），以 video 节点给出，原始 html 地址放 `userData.htmlUrl`；录好之前是生成中的占位。
- **还没有画面的分镜**给成生成中的占位：`{ type: 'placeholder', duration, userData: { pending: true } }`，时长用配音时长或预估值，画面到了换成 video / image 节点再通知一次。画面轨上只要有带 `src` 的画面节点或生成中（或失败）的占位，前端就从全屏对话切到视频编辑；不带 `pending` 的普通占位不算。用户确认分镜后立刻给出一版全是 `pending` 占位的骨架并通知，制作进度就能逐镜看到（见 PROJECT-SNAPSHOT.md「渐进出片：先交骨架，再逐镜替换」）。
- **生成失败的分镜**留成占位并标失败：`{ type: 'placeholder', duration, userData: { pending: false, failed: true } }`。前端把它显示成失败分镜，导出时提示「部分分镜生成失败无法导出」；重新生成成功后换成画面节点。旧插件不写 `failed` 也合法。
- `userData` 只在节点上有约定：video 节点的 `htmlUrl`、placeholder 节点的 `pending` 与 `failed`；其余节点的 `userData` 不限结构、前端不解释。编辑页的分段与字幕用快照的 `presentation`，不靠 `userData`。
- 节点按锚点放置（默认锚点是中心 `[0.5, 0.5]`），`position` 不写就是 `[0, 0]`，画面会只剩左上角四分之一。铺满画布的节点要写 `size: [宽, 高]` 和 `position: [宽/2, 高/2]`（1920×1080 画布即 `size: [1920, 1080]`、`position: [960, 540]`）。
- 成片各字段的效果和写法见同目录的 [PROJECT-SNAPSHOT.md](PROJECT-SNAPSHOT.md)，字段定义是 `dist/project-snapshot.d.ts`（快照与 `presentation`）和 `dist/mt-project.d.ts`（成片节点）。初始化工程时，这三份拷成插件的 `skills/project-snapshot`（`SKILL.md` + 两份 `.d.ts`），运行期的 agent 也能读到字段定义；开发时的 AI 另有一份 `.claude/skills/project-snapshot`。拷完归插件自己维护，可以按业务改写；装依赖、升级 SDK 都不会再覆盖。升级 SDK 后对照新版本的 PROJECT-SNAPSHOT.md 与类型声明自行更新这些副本。

## 编辑方法

前端的每个写操作都是 `POST /api/v2/innovideo/mt-project/edit {pid, method, params}`，平台按 `method` 调项目数据 server 上实现了该方法的工具，`params` 就是工具参数。目前只有改项目名一个方法，方法清单与参数见 SDK 的 `PROJECT_METHODS`。在 `FlowProjectProvider` 上实现对应的 `on*` 方法，参数类型自动推导：

| method | `FlowProjectProvider` 上的方法 | 参数 |
|---|---|---|
| `project/rename` | `onProjectRename` | `ProjectRenameParams`：`{ name }`，1–80 字 |

```ts
import { FlowProjectError, serveFlowProject } from 'huasheng-flow-sdk'

await serveFlowProject({
  getSnapshot,
  onProjectRename: async ({ name }) => {
    if (isBusy()) throw new FlowProjectError(-1409, '正在生成，稍后再改', { retryable: true })   // 前端看到 {code: -1409, message, retryable: true}
    rename(name)   // 改项目数据；不用通知，返回后平台重读
  },
})
```

- 只实现自己支持的方法；没实现的方法前端没有入口，调到时拿到 `-405`。
- 参数已由平台按目录校验过、去掉了多余字段。抛 `FlowProjectError(code, message)` 时，插件自己的码（-1000 及以下）与下文列出的可保留平台码原样透传到前端，其余平台码段的码与其他错误都是 `-500`。参数不合目录或超过 256KB 前端拿到 `-400`；编辑后快照没被采纳是 `-422`；项目数据 server 不在线是 `-503`；超过平台上限（20 秒）是 `-504`，耗时的操作做成模型调用的工具。码的完整列表见「错误码与日志」。
- 编辑工具的 `visibility` 是 `['app']`：花生平台不交给模型；普通 Claude Code 不认 `visibility`，模型看得到、能调。要在花生平台上也让模型做同样的操作，在自己的 MCP server 里另注册一个模型工具，复用同一个实现函数。

## 错误码与日志

### 错误码

前端、模型和插件代码拿到的失败都带一个数字错误码（`ErrorCode`，从 `huasheng-flow-sdk` 导入），码段这样分：

| 码 | 常量 | 含义 | 可重试 |
|---|---|---|---|
| -400 | `INVALID_PARAMS` | 参数不合方法目录、超长 | 否 |
| -401 | `UNAUTHORIZED` | 网关凭据无效 | 否 |
| -403 | `ACCESS_DENIED` | 无权访问该项目 | 否 |
| -404 | `NOT_SUPPORTED` | 平台没有这个接口，或插件没接 GUI、没接项目快照 | 否 |
| -405 | `METHOD_NOT_IMPLEMENTED` | 项目数据 server 没实现这个编辑方法 | 否 |
| -409 | `DEV_PROJECT_BUSY` | 保留不用：平台不再发出；本地开发服务的 -409 表示操作冲突 | 否 |
| -410 | `PROJECT_NOT_FOUND` | 项目不存在 | 否 |
| -411 | `REVISION_CONFLICT` | 前端编辑带的 `expected_revision` 不是当前快照的 revision：内容已更新，编辑没有执行（只由平台发出） | 否 |
| -422 | `SNAPSHOT_REJECTED` | 项目快照没被采纳 | 否 |
| -500 | `PLUGIN_ERROR` | 插件代码抛出的错误（没给码，或给了平台码段的码） | 否 |
| -501 | `NOT_ON_PLATFORM` | 不在花生平台、没有网关地址或凭据 | 否 |
| -412 | `GATEWAY_NO_RESULTS` | 官方工具未取得可用结果，原因见 message | 否 |
| -502 | `GATEWAY_ERROR` | 网关工具失败 | 网关给出 |
| -503 | `SERVER_UNAVAILABLE` | 插件 server 未连接、已崩溃或超出重启上限（崩溃后重启期间到来的调用最多等 10 秒，连回后照常执行） | 否 |
| -504 | `TIMEOUT` | 超过平台上限 | 是 |
| -506 | `SANDBOX_UNREACHABLE` | 沙箱暂时不可达 | 是 |
| -600 ~ -606 | `RUN_*` | 一轮对话失败的原因：兜底、模型服务出错、步数用完、额度用完、准备输入失败、没能开始、花生米余额不足（`RUN_INSUFFICIENT_POINTS`，模型网关返回 402）（只出现在 RunError 上） | 视原因，余额不足不可重试 |

- **-400 ~ -699 归平台。** 插件自己的码用 -1000 及以下（`PLUGIN_CODE_MAX`），在插件自己的文档里说明含义。插件结果里出现平台码段的码时，平台改成 `-500`，并给开发者记一条问题记录。例外是 SDK 函数会抛给插件、插件可以原样转抛的码：`-400`、`-401`、`-403`、`-412`、`-422`、`-501`、`-502`、`-503`、`-504`、`-606`，保留原码和 retryable。`-404` 不在其中（前端见到 `-404` 会隐藏整个编辑能力），`notifyFlowProjectUpdated()` 抛的 `-404` 转抛后是 `-500`。
- 类型：`ErrorCode` 是上表所有码的联合；`FlowCode = 0 | ErrorCode | PluginCode` 是线上出现的码，插件码要经 `asPluginCode(n)` 判定。`FlowProjectError` 的 `code` 参数是普通 `number`，写自己的码不用套这些类型。
- 普通 MCP 工具请用 `server.registerTool(name, spec, withFlowErrors(handler))` 注册，`withFlowErrors` 从 `huasheng-flow-sdk` 导入（模板生成的 `src/tool-errors.ts` 自带同名实现）。标准 MCP server 会把未捕获的异常转为文本，包装后作者的错误码、retryable 和 detail 都保留；其他异常是 `-500`。也可以自己返回带 `structuredContent` 的 `isError` 结果。没包装的裸 `registerTool` 回调直接抛 `FlowProjectError` 时码会丢，Agent 看到的是 `-500` 和错误文本：SDK 自带一份 `@modelcontextprotocol/server`，与插件 server 用的不是同一份，管不到插件的 server。项目数据方法（`serveFlowProject`）已经内置这个处理。
- `new FlowProjectError(code, message, { retryable?, detail? })`：`retryable` 缺省按码判断（上表），`detail` 只给开发者看。
- 失败的工具结果（编辑方法、模型工具、View 调用）在 `structuredContent` 里是 `{ code, message, retryable, detail? }`，`content` 的文本是 `message`。模型据此决定要不要重试或换做法；前端编辑按 `code` 处理，`message` 直接显示给用户。

### 插件加载失败

缺 secret、`plugin.json` / `.mcp.json` 不合法、插件包不能用、插件 server 首次起不来时，项目打不开，用户看到「项目加载失败：插件加载失败：<原因>」。server 起不来时原因里带它 stderr 的最后几行。这类失败重试也一样，平台不再反复拉起实例，修好插件重新上传即可。

### 给开发者的日志

终端用户看不到插件日志。插件里用 SDK 的 `log` 写：

```ts
import { log } from 'huasheng-flow-sdk'

log.warn('素材缺少时长，已按 3 秒处理', { asset_id })   // 级别 debug / info / warn / error，第二个参数随意
```

- 不用 await，不会抛错；任何进程都能用，包括 command hook。
- 在花生平台里，日志经平台本机入口那条连接（与官方工具函数同一条，地址与凭据由平台注入）发给平台，平台按进程认出来源。该进程同一时刻只有一次工具调用在跑时，日志挂到那次调用下面；并发调用和后台任务里的日志只挂到当前 run。
- 不在花生平台（普通 Claude Code）时往 stderr 写一行 `[warn] 素材缺少时长，已按 3 秒处理 {"asset_id":3}`，进 CLI 的 MCP 日志。
- 每个进程每秒最多记 50 条，超出的丢弃，并记一条丢了多少。

平台也收另外两条通道：MCP 的 `notifications/message`（官方 SDK 的 `ctx.mcpReq.log(level, data)`）按原级别记；进程 stderr 的每一行按 warn 记，日志请走上面两条，stderr 留给未捕获的异常。插件 server 崩溃时，退出前最后 20 行 stderr 附在崩溃记录上。

平台把这些日志和下面这些事一起记成问题记录，带上 run、调用、server 与错误码：调用失败、工具结果过大或卡片工具的 `content` 为空（每个工具每种只记一次）、插件 server 崩溃重启与达到重启上限、快照被拒、hook 失败或超时、run 失败、插件加载失败。线上写进平台日志（每条一行 `[FLOW_LOG] {json}`，按 `[FLOW_LOG]` 能搜全）；`hs flow dev` 打在终端，同时出现在开发者模式的 Trace 页里，属于某次调用的挂在那次调用下面。`hs flow validate` 不把插件自己的日志当成打包问题。

## hook

hook 写在 `hooks/hooks.json`（字段见文件参考）。`mcp_tool` 类型的 hook 调插件 server 上的 hook 工具，工具返回的文本按 Claude Code 的 hook 输出 JSON 解释。最常用的是每轮对话前把项目现状告诉模型：

```ts
import { withFlowErrors } from 'huasheng-flow-sdk'

server.registerTool('inject_context', { inputSchema: z.object({}), _meta: { ui: { visibility: ['app'] } } }, withFlowErrors(async () => {
  const doc = load()
  const output = { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `当前项目「${doc.title}」……` } }
  return { content: [{ type: 'text' as const, text: JSON.stringify(output) }] }
}))
```

```json
{ "hooks": { "UserPromptSubmit": [{ "hooks": [{ "type": "mcp_tool", "server": "flow", "tool": "inject_context", "input": {} }] }] } }
```

hook 工具由平台在 hook 事件触发时调用（`caller` 为 `host`），不是模型调用，所以注册成 `visibility: ['app']`，平台就不把它交给模型；被 `hooks.json` 引用的工具，平台也不让卡片调。不能声明成 `model`，否则模型会在工具列表里看到它并自己去调。普通 Claude Code 不认 `visibility`，在那里模型看得到 hook 工具。

## 官方工具

花生官方工具（配音 `tts`、素材检索 `material_search`、AI 生图 `image_generation`、成片导出 `mt_to_video`、`web_search` 等，完整清单见下文）有两种用法（网页录制只有 `html-to-video` 命令，见下文）：

- 模型直接调：工具名是 `mcp__huasheng-tools__<工具>`，清单以网关当前开放的为准。`hs flow dev --verbose` 运行时，第一轮开始（`Run started` 那一行）会打出 `init tools:`，列出模型能用的全部工具；不加 `--verbose` 时这行只写进启动摘要 Logs 指向的日志文件。
- 插件代码里调：flow-sdk 的平台能力函数，任何进程都能调（MCP server、项目数据 server、hook 脚本）。函数连环境变量 `HUASHENG_MCP_URL` 给的地址、带 `HUASHENG_MCP_TOKEN`（与 `notifyFlowProjectUpdated()` 共用这条连接）：
  - 花生平台里，平台给每个插件进程注入本机入口的地址与 token，平台以自己的凭据转给网关，插件拿不到网关凭据；
  - 普通 Claude Code 里，设置公网网关地址与自己的调试凭据后直连网关，费用记在凭据所属用户身上。
  - 没有地址或凭据抛 `FlowProjectError(-501)`，凭据无效抛 `-401`，入参错误抛 `-400`，无权访问抛 `-403`，搜索未取得可用结果抛 `-412`，积分不足抛 `-606`。网关排队繁忙可返回 `-503`，超时为 `-504`。其他网关失败回 `-502`。使用 message 展示原因，只有 retryable 为 true 时建议重试。插件取消调用（signal）时原样抛出取消错误。共享连接在没有在途调用约 1 秒后自动关闭，command hook 这类短进程调完函数、输出结果后会自然退出，下次调用自动重连；想立刻退出可 `await closeFlowConnection()`。hook 脚本不要留其他常驻的计时器或连接，否则进程不退出，平台按 hook 超时处理。

```ts
import { tts } from 'huasheng-flow-sdk'

// 每个网关工具一个函数：参数有类型，返回 structuredContent；工具失败抛带 code、retryable 与 message 的 FlowProjectError
const r = await tts({ text, voice_id, voice_type }, { signal: ctx.mcpReq.signal })
r.audio_url
```

- **有哪些工具、参数是什么**：见 SDK `dist/index.d.ts` 里的工具函数与 `GatewayToolArgs`，从网关代码生成，每个工具带网关的原文描述。SDK 提供当前 22 个官方工具的函数，包括 `materialSearch`、`asset*` 系列、`listBgm`、`recommendBgm`、`generateBgm`、`ossUploadPresign` 和 `getPointBalance`。以后网关新增工具仍需更新 SDK。插件不是 TS 写的，或要发现当前网关能力，可以用 MCP 客户端连 `HUASHENG_MCP_URL`（MCP Streamable HTTP，请求头 `Authorization: Bearer <HUASHENG_MCP_TOKEN>`），`tools/list` 看清单、按工具名 `tools/call`；平台只给本地 server 和 command hook 注入这两个变量，能调的是网关当前列出的全部工具。声明了出参 schema 的工具返回值有类型，其余的按网关描述自己解析。
- 传 `{ signal: ctx.mcpReq.signal }`：工具调用被取消时网关调用一起取消，否则耗时任务（生图、视频生成）会跑到网关返回为止。
- 传 `onProgress`：上游有进度的官方工具会回真实进度，转给 `reportProgress(ctx, p)`，外层插件工具随之续期、用户能看到；没有进度的官方工具调用期间外层不会续期，耗时可能超过 5 分钟时，给插件 server 在 `.mcp.json` 写比它长的 `timeout`。
- 时长：网关排队最多 60 分钟（超过取消任务、不扣费，以失败返回，可以稍后重试），执行最多 60 分钟（超过取消任务、不扣费，以失败返回，可以重试）。
- 网关调用记到当前 run，没有 run 时平台签发一个新的操作 id。SDK 不把网关调用关联到发起它的那次工具调用。

### 查花生米余额

`get_point_balance`（SDK `getPointBalance`）返回项目所属用户本人的花生米余额，只读、不扣花生米，阶段和余额为 0 时都能调。身份取自平台凭据，参数里不能指定用户。

| 字段 | 含义 |
| --- | --- |
| `total_remain` | 可用花生米总数 = `package_remain + single_remain`，已扣过期、不含冻结，同网页显示的余额；进行中的模型调用、未结束的异步工具任务还没扣。判断够不够用用它 |
| `package_remain` | 其中会员套餐与各类赠送、奖励、退款发放的 |
| `single_remain` | 其中单独购买的花生米包（含企业发放、采购） |
| `frozen_amount` | 进行中的功能预先冻结的花生米，不计入 `total_remain`；结束后按实际用量结算，没用完的退回 |

- 每次都查实时余额；同一用户排队中的请求过多时抛 `-503`（retryable）。余额本身查不到抛 `-502`，不代表余额不足。
- 用法：开工前、一次派多个子 agent 或启动 workflow 前、长任务前查一次，预计花费超过 `total_remain` 时先告诉用户，不要不提醒就把花生米花光。写法示例见 DEVELOPMENT「花钱前先查余额」。

用户创建项目时选的配音音色，平台写进首轮用户消息的 system-reminder（`voice_id`、`voice_type`，与 `tts` 的同名参数一致）。模型据此调 `tts`；配音在插件代码里合成的，让模型把这两个值作为工具参数传进来，或写进项目文档。没选音色（比如音频创建）时没有这条提醒。

用户创建项目时选的语速（不是 1 倍时）由平台自动带给每次官方 `tts` 调用（`speed` 参数），插件代码和模型调的都算，返回的音频、`duration_ms` 和字幕都已是该语速；首轮 system-reminder 里同时告诉模型这个语速。插件不要再对 `tts` 的结果变速，否则会叠加两次；调用方显式传了 `speed` 时以调用方为准。

## 插件代码调模型（llm）

插件代码里要让模型做一问一答的判断（看图打分、选图裁图、断句、挑关键词、翻译），用 flow-sdk 的 `llm()`：一次调用就是一次模型请求（Anthropic Messages 协议），平台补凭据，插件拿不到网关 token。

```ts
import { llm } from 'huasheng-flow-sdk'

const r = await llm({
  system: '你是图片编辑……只回一个 JSON',
  messages: [{ role: 'user', content: [
    { type: 'text', text: '这一镜要的画面：……' },
    { type: 'image', data: jpegBytes, media_type: 'image/jpeg' },          // 字节
    { type: 'image', source: { type: 'url', url: 'https://i0.hdslb.com/…' } }, // 或 https 地址
  ] }],
  max_tokens: 1200,
  thinking_effort: 'none',
}, { signal: ctx.mcpReq.signal })
r.text          // 回复里的文字（推理内容不在里面）
r.stop_reason   // 'max_tokens' 表示被截断
r.usage         // input_tokens / output_tokens / cache_read_input_tokens / cache_creation_input_tokens
```

- 请求里只有你给的 `system` 和 `messages`：平台不加系统提示、不加工具、不做多轮，token 只花在给定的内容上。和派一个 Claude Code 子 agent 相比，没有每次约 1,800 token 的固定前缀，也没有取题、交答案的额外请求。
- `model` 不给用 `plugin.json` 的 `peanut.model.name`；`thinking_effort` 取 `none`（不推理）或 `low` / `medium` / `high` / `xhigh` / `max`（推理开着定深浅），不给按 `peanut.model` 的 thinking / effort。`max_tokens` 必填，1 ~ 32000，含推理。
- 只能在插件进程里调（MCP server、项目数据 server、hook）：模型的 Bash 里调会被拒绝（`-403`）。Bash 里也拿不到模型网关的地址和凭据，要在 Bash 里用模型，请把判断写成插件工具。
- 失败抛 `FlowProjectError`：参数不对 `-400`，模型或网关出错 `-502`（429 / 5xx 的 retryable 为 true），平台还没就绪 `-503`（可重试），不在花生平台 `-501`。
- 同一会话同时在途的请求最多 8 个，多出来的排队；记到当前 run。

## ffmpeg

沙箱镜像自带 ffmpeg / ffprobe（BtbN 构建的 n8.1.3，GPL 版），在 Bash 或插件进程里（模型、插件的 server 与 hook、skill 脚本）直接用，和本机的 ffmpeg 一样：

```sh
ffprobe -v error -show_entries format=duration -of csv=p=0 in.mp4   # 12.345000
ffmpeg -i in.mp4 -vf scale=720:-2 -y out.mp4
```

- 画字（`drawtext`、`subtitles`）用系统字体：装了 Noto，中文写 `font='Noto Sans CJK SC'`，`fc-list` 看全部字体。
- 模型的 Bash 工具默认 2 分钟超时，耗时长的命令要调大 timeout。
- 插件代码里用子进程调它（如 Bun 的 `Bun.spawn(['ffmpeg', ...])`），把工具的 `signal` 传进去，用户取消时进程随之终止。

## html-to-video 命令

Bash 或插件进程里用 `html-to-video` 把网页录成视频，目标可以是：

- `http(s)://` 地址：直接录这个页面。
- 本地目录：录目录里的 `index.html`，目录作为站点根，页面里的相对路径（图片、字体、脚本、样式）都能用。
- 本地 `.html` 文件：以它所在的目录为站点根。

本地目录必须在项目目录或用户目录里。

```sh
html-to-video --help

html-to-video ./slides --duration-ms 8000 --out clips/slides.webm
html-to-video ./cards/title.html --width 1080 --height 1920 --screenshots-ms 0,2500
html-to-video https://example.com/demo.html | jq -r .video_url
```

- **stdout 只有一行 JSON 对象**（单行，整段 stdout 或最后一行都能直接 `JSON.parse`），方便脚本解析；进度在 stderr。
  - 成功：`{"ok": true, ...}`，退出 0。字段：`video_url`、`mp4_url`、`width` / `height` / `fps` / `duration_ms`、`blank` / `jank`、`screenshot_urls`、`console`；给了 `--out` 时另有 `out`（保存到的绝对路径）。
  - 失败：`{"ok": false, "error": "原因"}`。录制、下载或平台报错退出 1，参数错误 2，不在花生平台 127，中断 130 / 143。录完但 `--out` 下载失败时，同时带上录制结果。
- `--out <路径>`：把视频下载到这个路径，`.mp4` 结尾下 HEVC 版本（`mp4_url`），否则下 webm（`video_url`）；不给就只返回地址。
- 页面需在约 10 秒内加载完成；站点外的资源要用永久 https 地址，并允许跨域（`Access-Control-Allow-Origin`）。站点内的文件用相对路径引用：以 `/` 开头的路径在本地开发里找不到。
- 模型的 Bash 工具默认 2 分钟超时，录得长时调大 timeout 或放到后台运行。
- 本地目录由命令自己提供，读文件的权限就是 Bash / 插件进程自己的权限。本地开发（`hs flow dev`）里录制服务连不到作者电脑，命令把站点打成 zip 传到 BOSS 再录，站点大时上传要些时间。
- 只有命令。插件代码里用子进程调命令（如 `Bun.spawn(['html-to-video', ...], { env: process.env })`），把工具的 `signal` 传进去；命令每 30 秒在 stderr 输出一行进度，可转成外层工具的进度续期。`html-to-video --help` 有完整说明。

## 资源地址

**要求：第二天打开项目时，项目里的媒体要还能播放、能导出。** 官方工具返回的地址，不论永久还是临时，都可以原样写进项目文件和快照，平台收到快照时按来源处理。若要保证永久可用，要在临时地址的有效期内交快照，平台采纳后会转存到长期存储；要过了有效期还能用，就在有效期内下载到项目目录，或者过期后重新调工具取新地址，再在有效期内交。

| 类型 | 哪些字段 |
|---|---|
| 永久地址 | `material_search` 的云端素材（`is_my_upload` 省略）、`image_generation`、`html-to-video` / `mt_to_video` 的成片、`recommend_bgm` / `list_bgm`、`web_image_search` 的图片、资产库的图片 |
| 临时地址 | `tts.audio_url`（带签名，7 天）、`generate_bgm.tracks[].bgm_url`（带签名，7 天）、`material_search` 里 `is_my_upload` 为 true 的 `video_url`（24 小时）、`asset_list` / `asset_get` 的视频与音频 `url`（约 2 小时）、`video_generation.video_url`（约 2 小时）、`oss_upload_presign` 返回的 `url`（`expires_at`） |

字段的有效期以工具说明为准（模型看工具描述，代码看 SDK 类型注释）。临时地址要在有效期内使用：写进快照的临时地址，平台收到时就按来源转存或改存内网地址，之后签名过期也不影响这一版。插件代码自己要读文件内容（如用 ffmpeg 剪辑）、把它交给其他工具读（如 `asr` 的 `audio_url`）、或者过了有效期还要再用同一个文件时，按自身情况选：在有效期内下载到项目目录，或者过期后重新调工具取新地址（`asset_get`、`asset_list` 可按 id 重取；tts、generate_bgm 只能重新生成，自己经 `oss_upload_presign` 上传的文件重新上传）。过期的地址写进快照时，平台可能读不到源文件，这一版会被拒收，原因里写明是哪个文件。

- 线上快照只收平台媒体域名的地址（`*.hdslb.com`、`*.bilivideo.com` 与 BOSS 内网域名），不收本地路径（预览页、渲染服务读不到沙箱里的文件）。平台收到后按来源处理：公共桶的永久地址原样保留；资产库、`video_generation` 的视频音频改存内网地址，前端读时重签；其余（`oss_upload_presign`、tts、generate_bgm 等）转存到长期存储。只处理渲染要用的地址：video / audio / image 节点和字幕的 `src`；`userData.htmlUrl` 不转存，上传的 html 会随上传桶过期。平台读不到的（第三方站点、没登记的 upos 地址）拒绝，原因里写明「先下载再用 `oss_upload_presign` 上传」。agent 调 `notify_flow_project_updated` 时，线上平台最多等 10 秒保存结果，保存失败会把原因放在工具结果里；之后才失败的，平台另外告诉 agent：有轮次在跑时并进当前轮，空闲时开一轮平台说明轮次（一次故障只开一轮）；项目已删除时不告诉。
- 沙箱里自己生成的文件（如 ffmpeg 合成的视频）用 `oss_upload_presign` 上传，上传完成后把返回的 `url` 写进项目文件；上传没完成，项目文件里不要先写本地路径。这个地址同样是临时地址，要在有效期内提交进快照，平台收到后转存，单个文件不超过 5GB。要交给其他工具读（比如配音后过一段时间才发布、发布时才做 `asr`），到时候重新上传，不要复用存下来的旧地址。不要为了拿长期地址再调 `mt_to_video` 渲染一遍。
- 本地开发里快照也接受项目内的相对路径，以及项目目录、用户目录下的绝对路径。

`html-to-video` 录制的页面里，站点内的文件用相对路径引用，其余用永久 https 地址。

## 向用户提问

模型向用户提问用平台工具 `ask_question`（`mcp__peanut_platform__ask_question`）：调用后本轮结束，用户的回答是下一条消息。平台不开放 Claude Code 的 AskUserQuestion。

平台不支持 MCP `2026-07-28` 的多轮请求（MRTR，Multi Round-Trip Requests）：握手不声明 elicitation、sampling、roots，工具返回 `inputRequired(...)` 时这次调用以 `NOT_SUPPORTED` 失败，不会重发。

## 子 agent 与 workflow

插件有两种方式让模型并行做事，都是 Claude Code 原生能力：

- **Agent 工具**：主 agent 把任务派给 `agents/` 里的插件 agent。
- **workflow**：插件在 `workflows/*.js` 里写编排脚本（Claude Code 的 dynamic workflow），用 `agent()`、`parallel()`、`pipeline()` 编排插件 agent，主 agent 按名字启动它。

分工原则：编排（循环、分支、汇总）写在 workflow 脚本里，确定性处理（拼图、裁切、校验、缓存、写回项目数据）写在插件 MCP 工具里，需要判断的步骤交给子 agent。

### agent 之间的通讯

Claude Code 里 agent、workflow、task 之间的通讯工具，平台都放开，用法和普通 Claude Code 一样：

| 工具 | 用途 |
| --- | --- |
| `SendMessage` | 给另一个 agent 发消息。最常用的是**续改原来的子 agent**：子 agent 做完后，Agent 工具的结果里有它的 `agentId`，主 agent 用 `SendMessage({ to: <agentId>, message, summary })` 把修改意见发给它，它带着上一次的完整历史接着改，不用重新派一个、也不用把背景再讲一遍。子 agent 也可以给 `main` 或别的 agent 发消息 |
| `ListAgents` | 列出这次会话里能发消息的 agent |
| `TaskStop` | 停掉一个在跑的后台任务或子 agent |
| `TaskCreate` / `TaskGet` / `TaskList` / `TaskUpdate` | 会话内共享的任务清单：主 agent 拆任务，子 agent 领取、更新状态 |

- 续改出来的那次运行在平台上照常显示为后台任务：重新开始计时，结束后同样会开一轮通知主 agent。
- 想让主 agent 「改规划、改某一幕就回到原来的子 agent 上改」，在主 agent 的提示词里写明：记下每个子 agent 返回的 `agentId`，修改用 `SendMessage` 续上，不要新派。
- 给子 agent 收窄了 `tools:` 时，要它能给别人发消息、看任务清单，就把 `SendMessage`、`TaskList` 等写进它的 `tools:`。
- agent teams（teammate）在平台上用不了：平台跑在非交互模式，Claude Code 不派 teammate，带 `name` 的 Agent 调用照常起普通子 agent。

### 后台任务的生命周期

workflow 和后台运行的子 agent 都是后台任务，挂在会话上，不挂在某一轮对话上：

- 调用立即返回，本轮对话照常结束，不等任务。
- 任务结束后，Claude Code 把结果作为一条通知交给主 agent，平台据此自动发起新的一轮，主 agent 在这一轮里接着处理结果。这一轮在前端显示为平台发起的对话，不需要用户发消息。
- 用户能在输入框旁看到正在跑的子 agent 与后台任务（workflow 会列出当前阶段和每个 agent 的状态），可以单独停止某一个。用户点「停止」只停当前回复，不停后台任务。
- 任务没跑完时沙箱实例不算空闲、不会回收；实例意外退出时任务随之中断，不会自动续跑。
- 平台给后台任务设了上限（见下文「平台上限」），超限时平台停掉任务，并把原因告诉主 agent。

### 插件自己的后台任务

插件 server 自己在后台跑的活（异步生成、轮询外部任务等）不是 Claude Code 的后台任务，结束时平台不会自己开新的一轮：主 agent 说完「结果回来后我接着做」就停在那里，直到用户发消息。这类任务出结果时，在插件代码里调 `notifyAgent`：

```ts
import { notifyAgent } from 'huasheng-flow-sdk'

await notifyAgent({ id: `storyboard-${jobId}`, message: `14 张分镜图已生成，结果在 storyboard.json；接着按用户选的风格出视频` })
```

- 主 agent 空闲时平台立即开一轮平台说明轮次，把 `message` 交给它（前端显示为平台发起的对话）；有轮次在跑或用户消息在排队时先记下，那一轮收口、空闲后再开，同时记下的几条合成一轮。记下的结果和排队的用户消息一样随项目快照保存：实例被回收或换了，新实例起来后照样开这一轮。实例正在回收时调用会失败，结果没有交出去。
- 返回 `{ delivery }`：`started` 已开一轮，`queued` 已记下、等空闲再开，`duplicate` 这个插件进程已交过同一个 `id`，换了实例也算（平台只交一次，重试时用同一个 `id` 不会多开轮次）。不在花生平台时返回 `undefined`。
- `id` 1–200 字符，`message` 1–4000 字符，超出抛 `FlowProjectError(-400)`。`message` 写给模型看：做完了什么、产物在哪、下一步做什么；平台在前面加一句「插件的后台任务有了结果」的说明，按会话语言出。
- 旧 Runtime 不认这个请求，`notifyAgent` 抛 `FlowProjectError(-404)`；要兼容旧平台就 catch 住，改为等用户发消息。
- 只在需要主 agent 接着做时调；进度用 `reportProgress`，项目数据变了仍要调 `notifyFlowProjectUpdated()`。

### workflow 的写法与调用

脚本放在插件的 `workflows/` 目录（或 `plugin.json` 的 `workflows` 字段指定的位置），每个文件一个 workflow。第一条语句必须是纯字面量的 `meta`：

```js
// workflows/split.js
export const meta = {
  name: 'split',
  description: '逐镜判断字幕断句并提交',
  phases: [{ title: 'Split' }],
}

phase('Split')
const results = await parallel(
  args.shots.map((shot) => () =>
    agent(`镜头 ${shot.id}：${shot.text}`, { agentType: 'my-flow:judge', label: `split-${shot.id}` })
  )
)
return { done: results.filter(Boolean).length }
```

- workflow 的名字是 `<插件名>:<meta.name>`（上例 `my-flow:split`）。主 agent 这样启动：`Workflow({ name: 'my-flow:split', args: { shots: [...] } })`，`args` 原样成为脚本里的全局 `args`，传 JSON 值。在主 agent 的提示词里写明什么时候调用哪个 workflow、`args` 怎么填。
- `Workflow` 工具照 Claude Code 标准：按名字调插件自带的 workflow，也可以让模型现写脚本（`script`）跑一次 dynamic workflow。续跑一次中断的运行用 `Workflow({ name, resumeFromRunId })`，已完成的 agent 直接用缓存。
- 脚本在隔离环境里运行，不能读写文件、不能执行命令，`Date.now()`、`Math.random()`、`import()` 都不可用；所有读写都经子 agent 或插件工具。
- 平台不替换 `.js` 里的 `${...}`（会破坏 JS 模板字符串）；脚本要用的配置由主 agent 通过 `args` 传入。

### 子 agent

子 agent 按 Claude Code 标准运行：Agent 工具派的、workflow 里 `agent()` 起的都一样，平台不另外限制它的类型和工具。

- `agent()` 可以不写 `agentType`（Claude Code 用默认的 workflow 子 agent，带全部工具），也可以指定插件 agent（写全名 `<插件名>:<agent 名>`，如 `my-flow:judge`）。
- 建议给要反复跑的步骤写插件 agent，用 `tools:` 只列它需要的工具（插件工具写全名，见「模型工具」）：工具少，提示词短、并行时前缀缓存命中，也不容易跑偏。
- 一问一答、不需要工具的判断（看图打分、断句、翻译）不必派子 agent，在插件代码里调 `llm()` 更省（见「插件代码调模型（llm）」）。
- 子 agent 在后台运行，不能调用 `ask_question`，平台直接拒绝；要用户确认的点让它写进返回结果，由主 agent 去问。需要中途确认的流程拆成多个 workflow。
- `agent()` 不能用 `isolation`（`worktree` / `remote`）：平台工作区不是 git 仓库，也没有云端执行。脚本里出现 `isolation:`，打包时报错。
- `agent()` 可以按次给 `effort`（`low` / `medium` / `high` / `xhigh` / `max`），覆盖 agent 定义里的 `effort`；Claude Code 不认 `thinking` 选项（打包时提示）。
- 子 agent 与主 agent 的文件与 Bash 边界相同。尽量不让子 agent 用 Bash：并发的 Bash 更容易失败，也更慢。
- workflow 里 `agent()` 起的子 agent 一律用 `peanut.model.workflow_subagent_model`（不填同 `name`）：脚本里 `agent()` 写的 `model` 不生效（实测脚本写 `model: 'claude-opus-4-7'` 时请求用的仍是平台模型），脚本里写网关不认识的模型名也不会出错。不同步骤要不同模型时，拆成用 Agent 工具派的插件 agent。
- `workflow_subagent_model` 填了网关不支持的模型时，会话启动时平台改用 `name`（见下文 `peanut.model` 一节）。取不到网关模型清单时照原配置调用，子 agent 一调模型就失败：`agent()` 返回 `null`，workflow 任务的结束原因记 `model_unavailable`，平台开的那一轮说明写「后台任务的子 agent 用不了插件配置的模型，没能完成：<任务描述>」。

### 平台上限

子 agent 数量按 Claude Code 的设定，平台不另设：一次 workflow 运行最多 1,000 个 agent（超了 Claude Code 自己报错），单个 `parallel()` / `pipeline()` 最多 4,096 项，每轮派多少子 agent 不限。后台子 agent 长时间没有输出时 Claude Code 会重试它（`agent()` 可用 `stallMs` 调）。

平台只保留一个资源上限：**每个后台任务（workflow、后台子 agent、后台 Bash）从开始起最多运行 60 分钟**，到时平台停掉它。只要还有后台任务在跑，沙箱就不能回收；本机 Claude Code 关掉终端后台任务就没了，云端沙箱没有这一步，一个永远不结束的后台任务（后台起的服务、`tail -f`、Monitor）会让沙箱一直开着。

- 平台按时长上限停掉任务后，把原因告诉主 agent（一条标明「平台通知（不是用户发的消息）」的说明，不开新的一轮），主 agent 在下一轮回复里能据此说明；平台开的那一轮在历史里的说明也写着原因：「后台任务超时被停止：<任务描述>」。Claude Code 停掉 workflow 时不通知主 agent，所以 workflow 被停后不一定有那一轮。
- 用户在前端停掉的任务，平台不另外说明，同 Claude Code：后台子 agent 被停时主 agent 收到「已停止」的通知，workflow 被停时什么都不收到。
- 子 agent 遇到花生米余额不足时调不了模型，`agent()` 返回 `null`、后台子 agent 以失败结束；平台把原因告诉主 agent（一条标明「平台通知（不是用户发的消息）」的说明，不开新的一轮），平台开的那一轮说明写「后台任务因花生米余额不足没能完成：<任务描述>」。主 agent 自己遇到余额不足时，这一轮以 `RUN_INSUFFICIENT_POINTS`（-606）失败。
- 规模大的 workflow 拆成多次调用，或分批用 `args` 传入；耗时长的步骤放进插件 MCP 工具，并给工具做好超时。

### 并发与成本

- 同时运行的 workflow 子 agent 数由平台按沙箱规格设定：小规格 2 个，大规格 4 个，平台最多放到 8 个；多出来的 agent 排队。
- 派一批子 agent 前先查一次余额（「官方工具」一节的 `get_point_balance`），预计花费超过 `total_remain` 时先让主 agent 跟用户确认。
- 每个子 agent 都是一次独立的模型会话，token 照常计入项目费用。工具不收窄时单个子 agent 的提示词就有约 6000 token；一次 workflow 尽量控制在 10 个 agent 以内，在 `description` 和主 agent 提示词里写清楚规模。
- 并行的子 agent 共享同样的前缀缓存（同一个 agent 类型、同样的工具），把共同的说明放进 agent 定义，变化的部分放进 `agent()` 的 prompt。

## 用户附的图片

用户在对话里附的图片（成片预览上的截图、批注截图、上传的图片）由平台交给模型，插件不用处理：

- 每轮开始时，平台把本轮 bfs 上的图片（`*.hdslb.com/bfs/…`）下载到 CLI 的临时目录 `$TMPDIR/attachments/<run_id>/`，在本轮消息前加一条提醒，列出每张图的本地路径和原地址；模型用 Read 查看。
- 每轮最多下载 10 张，单张不超过 5MB，只认 png / jpg / gif / webp。其余附件（视频、音频、不是 bfs 地址的图片、超限的图片）只在提醒里列出原地址并注明原因。
- 只附了图片、没写文字的消息照常发出。
- 临时目录不随项目持久化，实例回收后文件消失。提醒里带原地址，模型之后要再看就用 curl 下载到 `$TMPDIR` 再 Read。
- 插件 server 看不到这个临时目录：模型要把图交给插件工具（比如当素材），传原地址。
- 附件来自用户资产库时，提醒里同时给出它的 `asset_id`（素材 id，整数），可直接交给下面的 `asset_*` 工具。

## 用户的本地素材

用户自己的素材在两个地方：

| | 资产库（我的素材） | NAS 用户目录 |
|---|---|---|
| 是什么 | 用户上传进花生的视频、图片、音频，跨项目共享 | 用户自己的文件，所有项目共享 |
| 怎么用 | 官方工具 `asset_*`（模型直接调；插件代码调 SDK 的 `assetList`、`assetGet` 等函数） | 模型用 Read / Write / Bash；插件进程用环境变量 `FLOW_USER_DIR` 给的路径 |

`FLOW_USER_DIR` 由宿主分配：本地开发宿主配置了共享用户目录时，`FLOW_USER_DIR` 指向该目录。未配置时为空，为空表示用户目录不可用，不要按 uid 猜路径。多个项目可能同时写，按 Flow ID 建子目录，并发写入要加锁或原子更新。

资产库工具：

| 工具 | 作用 |
|---|---|
| `asset_list` | 像 `ls` 一样列一个目录下的文件夹与素材，可按类型（video / image / audio）、理解状态过滤，分页 |
| `asset_get` | 按 `asset_id` 查素材信息，`with_summary` 时带理解摘要 |
| `asset_add` | 把文件加进资产库，视频、图片自动送去理解，**会扣用户积分**。生成视频的播放地址可直接使用。`asset_id: null` 表示本次生成未建素材条目。旧服务省略该字段时，入库情况未知。仅在用户要保存素材时查库确认，说明收费并征得同意后调用。以入库回执的编号为准，请勿从地址推断编号或自动重复生成、入库。只收 bfs 图片与素材库存储里的音视频地址 |
| `asset_move` | 移动到别的文件夹 |
| `asset_delete` | 删除，**不可恢复**，其他项目里用到它的画面也会播不了 |
| `asset_folder_create` / `asset_folder_delete` | 建文件夹（只能建在根目录，传子目录会报错）；只能删空文件夹，非空会报错 |

- 素材用 `asset_id`（整数）标识，从 `asset_list`、`asset_get` 或附件提醒里取。视频、音频的 `url` 是签名地址，几小时后过期，过期了重新 `asset_list` 或 `asset_get` 取；图片地址不过期。
- 按画面内容找资产库里的素材用 `material_search`：`recall_material_source` 取 1 只检索本人素材、2 本人与云端混合。召回结果带可直接用的 `video_url`、`cover_url`、`duration_ms`、`description`，`is_my_upload` 标出本人素材；删除、移动等管理操作从 `asset_list` 浏览开始，不要顺着检索结果去删。`search_footage` 只检索云端素材库。
- 平台不对这些工具做确认拦截。会扣积分、会删东西的操作，模型应先向用户说明并征得同意；插件代码直接调用时，确认由插件自己负责。
- 资产库是用户的全局数据。项目用了哪些素材，插件自己记在项目数据里。

## 界面卡片（MCP Apps）

工具可以在对话里出一张可交互的卡片（MCP Apps 规范）：模型每调用一次这个工具，前端出一张新卡片，卡片里能看到工具的入参与结果，能调所属 server 的工具，也能替用户发消息给 agent。适合「展示一份规划等用户确认」「在卡片上挑选、调整」这类交互。默认模板的 `src/storyboard-card.ts`（分镜规划卡片）是完整的例子。

### 声明

按 MCP Apps 规范写：工具的 `_meta.ui.resourceUri` 指向卡片页面，页面是 mimeType 为 `text/html;profile=mcp-app` 的 `ui://` 资源。

```ts
import { FlowProjectError, withFlowErrors } from 'huasheng-flow-sdk'

const CARD = 'ui://storyboard/card.html'
const MIME = 'text/html;profile=mcp-app'

// 模型调用它时出卡片：content 给模型看，structuredContent 给卡片用
server.registerTool('show_plan', { description: '……', inputSchema: z.object({ title: z.string() }), _meta: { ui: { resourceUri: CARD } } }, async ({ title }) => ({
  content: [{ type: 'text', text: '已在界面上展示规划，等用户确认' }],
  structuredContent: { plan_id: 1, title },
}))

// 只给卡片调，模型看不到
server.registerTool(
  'decide_plan',
  { description: '……', inputSchema: z.object({ plan_id: z.number().int(), decision: z.enum(['confirmed', 'revise']) }), _meta: { ui: { resourceUri: CARD, visibility: ['app'] } } },
  withFlowErrors(async ({ decision }) => {
    if (decided) throw new FlowProjectError(-1409, '这版规划已经做过决定')
    return { content: [{ type: 'text' as const, text: decision }] }
  })
)

// 卡片页面
server.registerResource('plan-card', CARD, { mimeType: MIME }, async () => ({ contents: [{ uri: CARD, mimeType: MIME, text: CARD_HTML }] }))
```

- **模型只看 `content`，卡片看 `structuredContent`。** 模型调用带 `_meta.ui.resourceUri` 的工具时，平台把 `structuredContent` 去掉再交给模型（失败时只留 `code`、`message`、`retryable`、`detail`），卡片收到的是完整结果。所以：
  - `content` 写给模型：一两句说清结果和下一步，带上模型后面要用的 id，如「已出规划卡（8 幕 62 镜，revision 3），等用户在卡片上保存，本轮到此结束」。`content` 没有内容时平台补一句「结果已在卡片里展示给用户」，并记一条问题记录。
  - `structuredContent` 只放卡片首屏要渲染的项目数据。脚本、字体、组件目录这类不随项目变化的内容放进 `ui://` 资源，或做成只给卡片调的工具（`visibility: ['app']`）按需取：结果每次出卡片都要推给前端、写进对话历史，超过 10 万字符时平台记一条问题记录。
- `visibility` 不写时是 `['model', 'app']`，模型和卡片都能调；`['app']` 只给卡片调。hook 工具卡片调不了。普通 Claude Code 不认 `visibility`。
- 页面要用外部资源时，在资源内容的 `_meta.ui.csp` 里声明域名（见下文「沙箱与资源」）。
- 平台不预读卡片页面：模型每次调用都出卡片，页面由前端在卡片挂载时读取；读不到或内容为空时卡片显示「预览加载失败」。打包不检查卡片页面，发布前在本地实际出一次卡片确认。
- 只有模型调用会出卡片；同一个工具被前端、hook 或卡片调用时不出。
- 页面写成字符串常量放在 server 代码里，不用单独处理静态文件。

### 卡片页面能做什么

卡片放在 iframe 里，经 postMessage 上的 JSON-RPC 和平台通信。先发 `ui/initialize`（返回宿主信息：深色主题、`zh-CN`、时区、容器宽度、当前显示模式与可选模式 `inline` / `fullscreen` / `pip`，窄屏不给 `pip`），收到结果后发 `ui/notifications/initialized`，之后：

| 方向 | 方法                                  | 用途                                                                                                                   |
| ---- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 收到 | `ui/notifications/tool-input-partial` | 模型还在生成参数时的部分入参，可能多次到                                                                             |
| 收到 | `ui/notifications/tool-input`       | 完整入参，工具开始执行时到                                                                                             |
| 收到 | `ui/notifications/tool-result`      | 工具结果（`structuredContent`、`isError`）                                                                         |
| 收到 | `ui/notifications/tool-cancelled`   | 工具调用被取消                                                                                                         |
| 发出 | `tools/call`                        | 调插件 server 上卡片可调的工具，`caller` 为 `view`；平台侧按 server 的超时计时、server 发进度时续期，最长 10 分钟。卡片自己也有一个计时器，见下文 |
| 发出 | `resources/read`                    | 读所属 server 的资源                                                                                                   |
| 发出 | `ui/message`                        | 替用户发一条消息给 agent（只取文本），效果等于用户在输入框里发送                                                       |
| 发出 | `ui/update-model-context`           | 更新给模型的上下文：随用户的下一条消息以 `<app-context>` 交给模型，用过即清；只取 text 块与 `structuredContent`。每张卡片最多 8K 字符（超出截断），最多带最新的 10 张；合计超过 32K 字符时用户这条消息发送失败。页面刷新或卡片卸载后没发出的 context 会丢 |
| 发出 | `ui/open-link`                      | 新标签页打开 http(s) 链接                                                                                              |
| 发出 | `ui/notifications/size-changed`     | 上报内容高度，卡片按它显示；不报时按默认高度                                                                           |
| 发出 | `notifications/message`             | 日志：在浏览器控制台，error 及以上会上报监控                                                                           |
| 发出 | `ui/notifications/request-teardown` | 请求关闭卡片                                                                                                           |
| 发出 | `ui/request-display-mode`           | 切换内联 / 全屏 / 悬浮窗（`pip`：右下角浮窗，滚动对话时一直可见，同一时间只有一张）；卡片在 `appCapabilities.availableDisplayModes` 里声明了模式时只在声明范围内切换        |
| 发出 | `ui/download-file`                  | 下载文件：一次最多 5 项、内嵌内容合计 10MB，链接只放行 http(s)                                                          |

卡片调工具时卡片自己的超时：`@modelcontextprotocol/ext-apps` 的 `app.callServerTool(params, options)` 不传 `options` 时，按 MCP SDK 的默认 60 秒到点并取消这次调用，不管平台那边的上限有多长。耗时超过 60 秒的工具要显式传，例如：

```js
await app.callServerTool(
  { name: 'render', arguments: { id } },
  { timeout: 600_000, resetTimeoutOnProgress: true, onprogress: (p) => show(p) }
)
```

`onprogress` 收 server 报的进度；`resetTimeoutOnProgress` 让进度重新计时。平台对卡片调用的上限是 10 分钟，`timeout` 写得更长也会在平台那边到点。

卡片也可以给模型提供工具：`ui/initialize` 时在 `appCapabilities` 里声明 `tools`，响应平台的 `tools/list` 与 `tools/call`。模型看到的说明前面会加「[界面工具，来自插件 server「…」的 View]」；每张卡片最多 16 个，结果要在 4 分 40 秒内返回。工具名只能用字母、数字、`_`、`-`，最长 64；说明最多 1024 字，inputSchema 不超过 8K 字符；不合规时用户发消息会被拒。工具只在卡片挂载在用户页面上时提供给模型。

可以照默认模板手写这套消息，也可以用 MCP Apps 官方 SDK（`@modelcontextprotocol/ext-apps`），但脚本要内联进页面。

### 沙箱与资源

- iframe 只开了 `allow-scripts`，页面没有同源身份：不能用 cookie、localStorage，也不能直接请求后端；要数据就经 `tools/call` 调所属 server。
- 内联的 `<script>` 与 `<style>` 可以用；外部脚本、样式、图片、视频、字体与网络请求默认都被 CSP 拦掉。确实要用时在资源内容的 `_meta.ui.csp` 里声明（`resourceDomains`、`connectDomains` 等），写成带协议的源，如 `https://i0.hdslb.com` 或 `https://*.hdslb.com`（不带协议、或 `wss://` 的会被丢掉）；平台再与自己的白名单取交集（以平台配置为准，默认是花生的媒体域名 `https://*.hdslb.com`、`https://*.bilivideo.com`）。`data:` 的图片、音视频、字体不用声明。
- `_meta.ui.permissions` 只放行 `clipboardWrite` 与 `geolocation`。

### 设计要点

- **状态以项目数据为准**：刷新页面、重拉历史都会让卡片重新挂载，卡片里的变量会丢。用户在卡片上做的决定要写进项目数据，卡片挂载后再读回来。
- **不要一挂载就调工具**：调用要经沙箱实例，用户打开旧项目时，历史里的每张卡片都会挂载，一挂载就查会把已回收的实例全部拉起来。等用户指向、聚焦或点击时再查。
- **卡片可能过期**：新的一次调用会出新卡片，旧卡片还在历史里。用 `structuredContent` 里的 id 认领自己那一份，过期的卡片锁住不让操作；卡片可调的工具也要校验。
- **对话里要有同样的路**：用户可能不点卡片、直接在对话里回复。给模型一个效果相同的工具（如 `confirm_plan`），在 agent 提示词里写明两种情况各怎么做。
- **出了卡片就结束本轮**：要等用户操作的卡片，在 agent 提示词里写明「出卡片后结束本轮，等用户在卡片上操作」，否则模型会接着往下做。

# 第二部分：文件参考

## 目录结构

```
<plugin>/
├── .claude-plugin/plugin.json   # 必须：清单
├── .mcp.json                    # 可：MCP server 声明
├── settings.json                # 可：指定主 agent
├── agents/<name>.md             # 可：agent 定义
├── skills/<name>/SKILL.md       # 可：skill
├── commands/<name>.md           # 可：斜杠命令
├── output-styles/<name>.md      # 可：输出风格
├── workflows/<name>.js          # 可：workflow 脚本（见「子 agent 与 workflow」）
├── hooks/hooks.json             # 可：hooks
├── dist/                        # 可：构建产物（由 flow.pack.json 的 build 生成，见 .mcp.json）
├── flow.runtime.json            # 必须：hs 记录的 Runtime/SDK 版本 pin
├── flow.pack.json               # 可：作者构建命令与进包文件选择
├── .flowpackignore              # 旧版：打包排除清单（flow.pack.json 的 legacy fallback）
└── ...                          # 其它文件：源码、脚本、资料、自带的依赖等，默认全部进包
```

## 花生平台扩展的字段

插件就是 Claude Code 插件，文件格式照 Claude Code 的写。花生平台另加的设置只在两处：

- 组件文件的 frontmatter（目前只有 `agents/<name>.md`）：平台字段以 `hs-` 开头。
- `.claude-plugin/plugin.json`：平台字段都放在 `peanut` 下。

Claude Code 不认识这些字段，加载时会忽略，所以同一份插件放进普通 Claude Code 也能用，只是这些设置不生效。以后新增的平台字段也只按这两种写法加。

| 字段 | 写在哪 | 取值 | 作用 |
| --- | --- | --- | --- |
| `peanut.model` | `plugin.json` | 对象（必填） | 会话用的模型、推理、上下文窗口等，见「peanut.model」 |
| `peanut.sandbox` | `plugin.json` | `{ "cpu", "memoryMB" }` | 沙箱规格，不写为 4 核 8 GB，见「peanut.sandbox」 |

- **frontmatter 目前没有平台字段**：agent、skill 等全按 Claude Code 官方字段写。`hs-` 前缀留给平台以后用；agent 定义里写了不认识的 `hs-` 字段（如 `hs-temperature`），`hs flow pack`、上架机审和平台加载都会报错，不会悄悄不生效。`peanut` 下不认识的字段目前不检查，照上表核对拼写。
- **已撤掉的字段**：SDK 0.6.11 ~ 0.6.17 的 agent frontmatter `hs-thinking-effort` 和 `peanut: { thinking }` 不再生效（子 agent 回到 Claude Code 标准行为），照样能加载，打包时提示。推理深浅改用官方的 `effort` 字段；要关掉推理做一问一答的判断，用 `llm()` 的 `thinking_effort: 'none'`。

---

## .claude-plugin/plugin.json

```json
{
  "name": "my-flow",
  "displayName": "一键成片",
  "version": "1.0.0",
  "description": "一键成片插件",
  "author": { "name": "花生团队", "email": "dev@example.com" },
  "keywords": ["成片", "分镜"],
  "userConfig": {
    "style": {
      "type": "string",
      "title": "默认风格",
      "description": "成片默认风格",
      "default": "清新",
      "options": ["清新", "商务", "复古"]
    },
    "search_token": {
      "type": "string",
      "title": "素材检索 token",
      "description": "调用第三方素材库的凭据",
      "sensitive": true
    }
  },
  "peanut": {
    "model": {
      "name": "deepseek-v4.1-flash",
      "small_fast_model": "deepseek-v4.1-flash",
      "thinking": { "type": "disabled" }
    },
    "sandbox": { "cpu": 4, "memoryMB": 8192 }
  }
}
```

除 `peanut` 外都是 Claude Code 官方标准字段。`peanut` 下是平台扩展，Claude Code 加载插件时会忽略它（`claude plugin validate` 只提示 warning），所以同一份插件也能直接放进 Claude Code 使用。

| 字段                             | 必填 | 说明                                                                       |
| -------------------------------- | ---- | -------------------------------------------------------------------------- |
| `name`                         | 是   | 插件名。只能用小写字母、数字、连字符，以字母或数字开头，最长 64 个字符     |
| `displayName`                  | 否   | 界面上显示的名字，可以有空格和中文                                         |
| `version`                      | 否   | 版本号                                                                     |
| `description`                  | 否   | 一句话介绍插件                                                             |
| `author`                       | 否   | 作者：`name` 必填，`email`、`url` 可选                               |
| `keywords`                     | 否   | 检索标签                                                                   |
| `userConfig`                   | 否   | 插件的配置项，每个 key 是一个配置项，见下文                                |
| `userConfig.<key>.type`        | 是   | 取值类型：`string` / `number` / `boolean` / `directory` / `file` |
| `userConfig.<key>.title`       | 是   | 配置项名称                                                                 |
| `userConfig.<key>.description` | 是   | 配置项说明                                                                 |
| `userConfig.<key>.default`     | 否   | 默认值                                                                     |
| `userConfig.<key>.required`    | 否   | 是否必须有值                                                               |
| `userConfig.<key>.options`     | 否   | 只能从这几个值里选（仅 `string`）                                        |
| `userConfig.<key>.sensitive`   | 否   | 是否是密钥类的值，如 token                                                 |
| `workflows`                    | 否   | workflow 脚本的位置：插件内的路径或路径数组（文件或目录）。写了就替换默认的 `workflows/` 目录，路径不能指到插件外 |
| `peanut.model`                 | 是   | 插件运行时 agent 用的模型，见下文                                          |
| `peanut.sandbox`               | 否   | 插件运行的沙箱规格（CPU、内存），不写为 4 核 8 GB，见下文                  |

`userConfig` 每一项里只能写上表列出的字段，多写一个不认识的字段，Claude Code 就加载不了插件。配置项的 key 只能用字母、数字、下划线，不能以数字开头。

不支持 `dependencies`：一个实例只加载一个插件，写了非空值插件加载不了。

> 平台目前只取 `default`：用户还不能填值。标了 `required` 却没有 `default` 的配置项，插件加载不了。

**userConfig 是什么**：插件作者留给「装插件的人」填的参数，插件代码和提示词里读它，不用把值写死。典型用途是默认风格、第三方服务地址、调用第三方服务的 token。

- 读取方式：提示词和配置文件里写 `${user_config.<key>}`；插件 server 和脚本里读环境变量 `CLAUDE_PLUGIN_OPTION_<KEY>`（KEY 大写）。
- 标了 `sensitive` 的值（如 token）只应在 server 和脚本里通过环境变量读取，不要写进 agent、skill、command 的正文，否则会出现在发给模型的提示词里。

### peanut.model

指定插件运行时 agent 用哪些模型。一次会话里会按用途用到几类模型，只填 `name` 时全部用它：

| 字段                    | 必填 | 说明                                                                                                                  |
| ----------------------- | ---- | --------------------------------------------------------------------------------------------------------------------- |
| `name`                | 是   | 主 agent 用的模型                                                                                                     |
| `small_fast_model`    | 否   | 后台小任务用的模型（网页摘要、生成标题等），不填同 `name`                                                           |
| `subagent_model`      | 否   | agent 文件里没写 `model` 的子 agent（通过 Agent 工具派出去的）用的模型，不填同 `name`                              |
| `workflow_subagent_model` | 否 | workflow 里 `agent()` 起的子 agent 一律用的模型，脚本里写的 `model` 不生效，不填同 `name`                       |
| `fallback_model`      | 否   | 主模型不可用时自动切换的模型，不能和 `name` 相同                                                                    |
| `thinking`            | 否   | 思考模式：`{"type": "disabled"}`（默认）/ `{"type": "enabled", "budget_tokens": 8000}` / `{"type": "adaptive"}` |
| `effort`              | 否   | 推理强度：`low` / `medium` / `high` / `xhigh` / `max`                                                       |
| `max_output_tokens`   | 否   | 单次回复最多输出多少 token                                                                                            |
| `context_window`      | 否   | 上下文窗口大小（token）                                                                                               |
| `auto_compact_window` | 否   | 上下文超过多少 token 时自动压缩                                                                                       |
| `extra_body`          | 否   | 原样附加到模型请求体里的字段，用于模型特有的参数                                                                      |

- 模型名填平台模型网关支持的模型 ID，如 `deepseek-v4.1-flash`。不要带供应商前缀（`deepseek/deepseek-v4.1-flash` 网关找不到）。
- 审核只检查模型名不为空，不检查网关支不支持。会话启动时平台向模型网关取一次支持的模型清单（`GET /v1/models`）：`small_fast_model`、`subagent_model`、`workflow_subagent_model` 不在清单里的改用 `name`，`fallback_model` 不在清单里的去掉，每改一处记一条 `model_fallback` 告警（`hs flow dev` 的 Trace 页能看到）。`name` 本身不受支持时不改，这一轮以 `RUN_MODEL_ERROR`（-601，不可重试）失败，提示「插件配置的模型当前不可用，请联系插件作者检查模型配置」。取不到清单时照原配置调用：Agent 工具派的子 agent 起不来时，平台告诉主 agent 这是插件模型配置问题、不要重试并向用户说明；workflow 子 agent 见「平台上限」一节下的 `model_unavailable`。
- 不能填 `base_url`、API key 等连接信息，模型统一由平台调用；`peanut.model` 里写了上表以外的字段，插件加载不了。
- agent 文件里 `model` 写 `inherit` / `opus` / `sonnet` 时用 `name`，写 `haiku` 时用 `small_fast_model`，不写时用 `subagent_model`；不同子 agent 最多能区分这三档。这些只对 Agent 工具派出的子 agent 生效，workflow 里的子 agent 一律用 `workflow_subagent_model`。

### peanut.sandbox

指定插件运行的沙箱规格。不写、写成 `{}` 或 `null`，都用默认的 4 核 8 GB。

| 字段       | 必填 | 说明                                                                   |
| ---------- | ---- | ---------------------------------------------------------------------- |
| `cpu`      | 否   | vCPU 核数，不填为 `4`。向上取整到整核，范围 1~16 核                   |
| `memoryMB` | 否   | 内存（MB），不填为 `8192`。向上取整到整 GB，范围 1~32 GB（1024~32768） |

- 两个字段都必须是数字。写成字符串（如 `"2"`、`"8G"`）或 `sandbox` 本身不是对象，审核不通过（`sandbox_invalid`）。
- 超出范围不报错，按范围夹住：`0.5` 核、`1536` MB 按 1 核 2 GB；`64` 核按 16 核；`0` 或负数按最小值。只写一个字段时，另一个用默认值，如 `{"cpu": 2}` 为 2 核 8 GB。
- 磁盘大小不能指定，由平台决定。
- 规格在审核时确定，绑定到这个版本；要换规格就改 `plugin.json` 后重新 publish。
- 平台没有这个规格时，审核阶段会自动创建，这一次审核会多花几分钟到十几分钟。云沙箱平台不支持的 CPU 与内存组合，审核不通过（`sandbox_unsupported`），换一个常见组合（如 2 核 4 GB、4 核 8 GB、8 核 16 GB）。
- 本地 `hs flow pack`、`hs flow dev` 不检查这个字段，写错了要到审核时才发现。
- 规格越大越贵；workflow 子 agent 的并发数也按规格设定（见「平台上限」）。

---

## 打包配置（可选）

`flow.pack.json` 位于工程根目录，是作者自己的打包策略。Runtime 不读它（本地 dev 和云端都一样）；hs 用它构建并挑出 ZIP 内容。只认 `build`、`files`、`exclude` 三个字段，写错字段名直接报错。

```json
{
  "build": { "command": "bun", "args": ["run", "build"], "timeoutSec": 600 },
  "files": [
    ".claude-plugin/plugin.json",
    ".mcp.json",
    "dist/**",
    "agents/**",
    "skills/**"
  ],
  "exclude": ["**/*.map"]
}
```

- `build`：`hs flow dev` 在复制快照前、`hs flow pack`/`publish` 在打 ZIP 前执行；命令在 Runtime 的 Linux 容器里、插件根目录下运行，失败或超时中止本次操作。
- `files`：写了它，ZIP 只收匹配的路径；没写的 `src/`、`scripts/`、`tests/` 不进包。匹配到的目录包含其下全部文件。有 workflow 的插件要写上 `workflows/**`，漏了打包报错。
- `exclude`：在 `files` 之后排除。`.claude-plugin/plugin.json` 与 `.mcp.json` 始终保留。
- `files` 与 `exclude` 都用 `.gitignore` 写法：`*`、`?`、`**`，`!` 取反，结尾 `/` 只匹配目录，含 `/` 的从插件根算起，不含 `/` 的匹配任意层级。
- 旧工程（有 `package.json` 的 `build` 或 `.flowpackignore`、没有 `flow.pack.json`）由 `hs flow upgrade` 迁移成等价的 `flow.pack.json`。
- 不写 `flow.pack.json`：继续用根目录 `.flowpackignore`；再没有就整目录进包。`files` 存在时忽略 `.flowpackignore`。
- `flow.pack.json` 与 `flow.runtime.json` 本身不会进 ZIP；`.flow/` 本地状态也不会。

## .mcp.json

```json
{
  "mcpServers": {
    "flow": {
      "command": "bun",
      "args": ["${CLAUDE_PLUGIN_ROOT}/dist/flow.js"],
      "env": { "FOO": "bar", "SEARCH_TOKEN": "${SEARCH_TOKEN}" }
    },
    "search": {
      "type": "http",
      "url": "https://example.com/mcp",
      "headers": { "Authorization": "Bearer xxx" }
    }
  }
}
```

`mcpServers` 下每个 key 是一个 server 名。分两种：

**本地 server**（如上例 `flow`）

| 字段        | 必填 | 说明                   |
| ----------- | ---- | ---------------------- |
| `command` | 是   | 启动命令               |
| `args`    | 否   | 启动参数               |
| `env`     | 否   | 传给 server 的环境变量 |
| `cwd`     | 否   | 工作目录，默认插件目录 |
| `timeout` | 否   | 这个 server 每次工具调用的硬上限，毫秒，同 Claude Code 的 `timeout`；最多 125 分钟（7500000），上报进度不延长。不写时按 5 分钟静默超时（收到进度重新计时）加 125 分钟总上限 |

server 名只能用字母、数字、`_`、`-`，最长 64 个字符；本地与远程 server 都只能写表里的字段，多写插件加载不了。`env` 里写的 `PATH`、`HOME`、`TMPDIR`、`LANG` 与 `CLAUDE_*` 内置变量以平台为准。

本地 server 在沙箱里运行，只看得到插件目录（只读）、项目工作区、插件数据目录与本项目的会话 transcript 目录，`/tmp` 与 HOME 是私有的空目录。**运行时契约只有 `.mcp.json` 的 `command`/`args`：平台按原样执行，不假设语言，不构建，也不要求 `dist`。** 线上沙箱没有 node_modules，所以模板用 `flow.pack.json` 的 build 把 `src/<名字>.ts` 连同依赖打成 `dist/<名字>.js`；这是模板的选择，不是运行时限制。依赖要么由 Runtime 镜像提供（平台只保证 bun 与 bash），要么随包携带（在 `.flowpackignore` 里保留依赖目录，或由作者自己构建成自包含产物并把 `.mcp.json` 指向它）。原生模块要能在线上的 linux x64 上运行。

平台只保证 bun 与 bash 两个解释器，Flow 自己的 server、hook 与脚本只依赖这两个。python3、node 不在保证范围内。本地与线上 Runtime 镜像目前都带 Debian 12 的 python3（3.11）、pip、venv 和 Node.js 26（含 npm），pip 默认走阿里云源、npm 默认走 npmmirror，但镜像升级可能换版本或去掉。系统 Python 受 PEP 668 保护，直接 `pip install` 会报 `externally-managed-environment`；用户要用第三方 Python 包时，在项目工作区里建 venv（`python3 -m venv .venv && .venv/bin/pip install <包>`），再用 `.venv/bin/python` 运行。npm 包同样装在项目工作区（`npm install <包>`），沙箱里不能 `npm install -g`。工作区随项目持久化，换沙箱实例后 venv 与 `node_modules` 仍在；镜像里的 python3 换了版本时 venv 要重建。临时文件写 `$TMPDIR`，不要写死 `/tmp`。用 hs 本地开发时 Runtime 跑在 Linux 容器里，外壳与线上是同一份，访问外壳外的路径会报错。

**远程 server**（如上例 `search`）

| 字段        | 必填 | 说明                |
| ----------- | ---- | ------------------- |
| `type`    | 是   | `http`（Streamable HTTP；MCP `2026-07-28` 没有 HTTP+SSE 传输）|
| `url`     | 是   | 服务地址            |
| `headers` | 否   | 请求头，比如鉴权    |
| `timeout` | 否   | 同本地 server |

`.mcp.json` 里 `${NAME}` 这种不是内置变量的写法（如上例 `${SEARCH_TOKEN}`）是插件密钥，由平台注入，模型看不到。可以写 `${NAME:-默认值}`。

平台给每个本地 server 和 command hook 注入 `HUASHENG_MCP_URL`、`HUASHENG_MCP_TOKEN`，`env` 里写了同名项以平台的为准。要在普通 Claude Code 里也调官方工具，在 `env` 里写 `"HUASHENG_MCP_URL": "${HUASHENG_MCP_URL}"`、`"HUASHENG_MCP_TOKEN": "${HUASHENG_MCP_TOKEN}"`：Claude Code 从启动它的 shell 环境展开，平台里展开成注入的值。

---

## settings.json

```json
{
  "agent": "director"
}
```

| 字段      | 必填 | 说明                                                              |
| --------- | ---- | ----------------------------------------------------------------- |
| `agent` | 否   | 主 agent，填 `agents/` 下的文件名（不带 `.md`），文件必须存在 |

- 指定后，这个 agent 的正文**整个替换** Claude Code 默认的 system prompt，和在本地 Claude Code 里加载插件的效果一样。主 agent 的人设、规则、运行环境说明都要写在正文里，平台不追加任何内容。
- 被替换掉的默认 prompt 里包含工具用法、代码修改等指导。需要这些行为时，在正文里自己写。
- 跨会话记忆由平台接管，正文里不用写：平台把主 agent 的 frontmatter 一律设为 `memory: project`（写了 `user` / `local` 也会被改掉），项目内的记忆存在项目工作区里。跨项目共享的用户层记忆目前默认关闭。
- 不填 `agent`（或没有 settings.json）时，主 agent 用 Claude Code 默认的 system prompt。
- 只认 `agent` 这一个字段，写别的字段不报错，但不会生效。

---

## agents/\<name\>.md

```markdown
---
name: director
description: 视频导演，负责和用户沟通、规划并制作分镜、更新成片预览
tools: list_clips, delete_clip
model: inherit
---

你是视频导演。……（这里写 agent 的人设和行为规则）
```

| 字段            | 必填 | 说明                                                                                                                                     |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | 是   | agent 名                                                                                                                                 |
| `description` | 是   | 这个 agent 干什么。主 agent 据此决定要不要把任务派给它                                                                                   |
| `tools`       | 否   | 只允许用哪些工具，逗号分隔。不填就是全部可用。要反复跑的步骤建议收窄                                                   |
| `model`       | 否   | 用哪个模型，`inherit` 表示跟主 agent 一样；`opus` / `sonnet` / `haiku` 对应 `plugin.json` 里 `peanut.model` 的配置（见上文） |
| `maxTurns`    | 否   | 最多几次模型请求，到了就停下、返回标为未完成的结果。用来兜住空转，别卡在正常流程需要的次数上                                         |
| `effort`      | 否   | 推理开着时想多深：`low` / `medium` / `high` / `xhigh` / `max`，覆盖 `peanut.model.effort`；workflow `agent()` 按次给的再覆盖它      |
| 正文            | 是   | agent 的人设和规则                                                                                                                       |

插件里任何 `.md` 的 frontmatter 都不能写 `hooks` 或 `mcpServers`，写了插件加载不了；hook 写在 `hooks/hooks.json`，MCP server 写在 `.mcp.json`。

上表都是 Claude Code 的官方字段，平台不另加 agent 字段（`hs-` 前缀留给平台，见「花生平台扩展的字段」）。

---

## skills/\<name\>/SKILL.md

```markdown
---
name: storyboard
description: 规划分镜结构时使用：开场、主体、收尾三段式
---

# 分镜规划

1. 开场一镜点题，3 秒以内。
2. ……
```

| 字段            | 必填 | 说明                                         |
| --------------- | ---- | -------------------------------------------- |
| `name`        | 是   | skill 名，和目录名一致                       |
| `description` | 是   | 什么时候用这个 skill。模型根据它决定是否加载 |
| 正文            | 是   | 具体的知识或步骤，加载后模型照着做           |

skill 目录下可以放附件（类型定义、模板、参考资料、脚本等），正文里用 `${CLAUDE_PLUGIN_ROOT}/skills/<name>/<文件>` 引用，平台加载时替换成实际路径。插件目录对模型只读：Read 能读，Bash 能读也能执行（如 `bash ${CLAUDE_PLUGIN_ROOT}/skills/<name>/scripts/check.sh`），两者都不能写，脚本的产物要写到工作区。脚本同样只能用 bun 与 bash，依赖要自带（见「本地 server」）。模型在 Bash 里也可以直接写 `$CLAUDE_PLUGIN_ROOT`、`$CLAUDE_PROJECT_DIR`，与正文替换出的路径相同。

---

## commands/\<name\>.md

```markdown
---
description: 为当前项目制作成片
argument-hint: [主题]
---

为当前项目制作成片，主题：$ARGUMENTS。按 progressive-preview skill 逐个制作并更新预览。
```

| 字段              | 必填 | 说明                                                                                  |
| ----------------- | ---- | ------------------------------------------------------------------------------------- |
| `description`   | 否   | 命令说明，显示在命令列表里                                                            |
| `argument-hint` | 否   | 参数提示                                                                              |
| 正文              | 是   | 用户输入 `/<插件名>:<name>` 时发给模型的话。`$ARGUMENTS` 会被替换成用户输入的参数 |

---

## output-styles/\<name\>.md

```markdown
---
name: 简洁
description: 回复只说结论
---

回复不超过三句话，只说结论。
```

| 字段            | 必填 | 说明           |
| --------------- | ---- | -------------- |
| `name`        | 是   | 风格名         |
| `description` | 否   | 风格说明       |
| 正文            | 是   | 回复风格的要求 |

---

## hooks/hooks.json

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "mcp_tool",
            "server": "flow",
            "tool": "inject_context",
            "input": { "prompt": "${prompt}" }
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "mcp__plugin_my-flow_flow__delete_clip",
        "hooks": [
          {
            "type": "command",
            "command": "${CLAUDE_PLUGIN_ROOT}/scripts/guard.sh",
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

结构是三层：`hooks` → **事件名** → 一组 **matcher + handler**。

| 字段                | 必填              | 说明                                                                                                      |
| ------------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| 事件名              | 是                | 什么时候触发，常用的见下表                                                                                |
| `matcher`         | 否                | 只在匹配的工具上触发，写模型看到的完整工具名（插件工具是 `mcp__plugin_<插件名>_<server>__<工具>`），多个用 `\|` 隔开，也可以写正则。不填就是每次都触发 |
| `hooks[].type`    | 是                | `mcp_tool`：调插件 server 的工具；`command`：运行插件里的脚本                                         |
| `hooks[].server`  | `mcp_tool` 必填 | 调哪个 server，只能填本插件 `.mcp.json` 里的 server                                                     |
| `hooks[].tool`    | `mcp_tool` 必填 | 调哪个工具                                                                                                |
| `hooks[].input`   | 否                | 传给工具的参数，`${prompt}`、`${tool_input.file_path}` 这类写法会换成事件里对应字段的值，取不到时为空 |
| `hooks[].command` | `command` 必填  | 要运行的脚本                                                                                              |
| `hooks[].timeout` | 否                | 超时秒数，默认 60，到点即失败（hook 阻塞着本轮对话，上报进度不延长）；`mcp_tool` 最多 7500 秒。hook 工具里有耗时操作时按实际耗时写，不要依赖默认值 |

- 只支持 `command` 和 `mcp_tool` 两种 type，写了 `prompt` / `agent` / `http` 插件加载不了。
- `command` 从 stdin 读事件内容；`mcp_tool` 的工具返回的文本等同于脚本的 stdout。
- `command` 直接写插件里的脚本（如 `${CLAUDE_PLUGIN_ROOT}/scripts/guard.sh`）时，脚本要有执行权限：`chmod +x`，并用 `git update-index --chmod=+x` 把权限提交进仓库。没有执行权限时打包直接报错；改成 `sh ${CLAUDE_PLUGIN_ROOT}/scripts/guard.sh` 这样交给解释器执行则不需要。
- 返回规则：脚本 exit 0 时读 stdout，是 JSON 就按 Claude Code hook 输出格式解析，纯文本只在 `UserPromptSubmit` / `SessionStart` 时作为上下文加给模型；exit 2 表示拦截，原因写在 stderr，只对 `PreToolUse` / `PostToolUse` / `UserPromptSubmit` / `Stop` / `SubagentStop` 有效。`mcp_tool` 没有退出码，要拦截就返回 JSON（如 `{"decision": "block"}`）。不支持异步输出（`async: true` 按无输出处理）。脚本出错、超时或工具报错只记失败，不拦截。
- hook 不能放行权限、改写工具参数或权限规则，这类返回会被忽略。

常用事件：

| 事件名               | 触发时机                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `UserPromptSubmit` | 用户发出消息时                                                                                                        |
| `PreToolUse`       | 模型调用工具之前，可以拦截                                                                                            |
| `PostToolUse`      | 工具调用完之后                                                                                                        |
| `Stop`             | 模型回答完一轮时                                                                                                      |
| `SessionStart`     | 会话开始（含恢复会话、上下文压缩后）的第一条用户消息之前；matcher 匹配 source：`startup` / `resume` / `compact` |

---

## 可用变量

`.mcp.json`、command hook 的 `command`、agent / skill / command / output-style 的正文里可以用。`plugin.json`、`settings.json` 不做替换；`mcp_tool` 的 `input` 只认事件字段（如 `${prompt}`）。

| 变量                      | 含义                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `${CLAUDE_PLUGIN_ROOT}` | 插件所在目录。正文里展开的路径只给模型用，不要当参数传给插件 server；server 里用自己的 `CLAUDE_PLUGIN_ROOT` 环境变量                  |
| `${CLAUDE_PLUGIN_DATA}` | 插件的数据目录：`<项目工作区>/.plugin-data/<插件>`，随项目持久化，每个项目一份。在工作区内，agent 也能读写，不要放不能给 agent 看的内容。平台只在 server 与 hook 里给出这个值，agent / skill / command 正文里不要用它，要指向数据文件就写工作区里的相对路径 |
| `${CLAUDE_PROJECT_DIR}` | 当前项目的工作区（agent 与 command hook 的工作目录），随项目持久化                                                                        |
| `${user_config.<key>}`  | `plugin.json` 里 userConfig 的取值（平台目前只取 `default`，见上文）                                                                  |
| `${<NAME>}`             | 插件密钥（只在 `.mcp.json` 里）                                                                                                         |
