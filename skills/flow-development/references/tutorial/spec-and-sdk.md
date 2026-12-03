# Flow 规范、SDK 与花生 GUI

[教程目录](../tutorial.md) · [自定义交互卡片](mcp-apps.md)

本章解释默认模板中的文件为什么这样组织，以及新增业务应该接在哪里。完整字段以[SDK 规范](../sdk/PLUGIN-SPEC.md)和[类型声明](../sdk/index.d.ts)、[快照规范](../sdk/PROJECT-SNAPSHOT.md)为准。

## 1. 一个可交付的工程

```text
science-video/
├── .claude-plugin/plugin.json   身份、版本、作者、模型与沙箱规格（peanut.model / peanut.sandbox）
├── .mcp.json                    工具与项目 provider 的启动入口
├── settings.json                选择默认 agent
├── agents/director.md            主流程与完成标准
├── agents/script-writer.md       写稿分工
├── skills/                      运行时业务知识，含 project-snapshot 快照参考
├── hooks/hooks.json              每轮开始时注入项目上下文
├── src/flow.ts                   自定义模型工具
├── src/project.ts                业务文件读写、平台调用与时间轴转换
├── src/provider.ts               项目快照与 GUI handler
├── src/storyboard-card.ts        默认分镜卡片
├── src/tool-errors.ts            withFlowErrors：保留工具错误码与重试建议
├── scripts/build.ts              把 src/ 连同依赖打包到 dist/
├── flow.pack.json                构建命令与进包文件
├── flow.runtime.json             hs 锁定的 SDK / Runtime 版本
├── package.json / bun.lock       依赖与锁文件
├── AGENTS.md / CLAUDE.md          给开发助手的工程说明
├── .claude/skills/               开发时给编程助手看的快照参考
├── .flow/                        hs 的本地状态与打包输出，不要提交
├── node_modules/                 Linux 开发依赖
└── dist/                         构建好的运行入口
```

插件清单保留 init 生成的结构。`name` 是稳定的英文标识，`version` 是插件版本；可选的 `displayName`、`description` 描述用户看到的用途，`author` 写真实作者；`peanut.model` 配置运行模型；`peanut.sandbox` 声明云端沙箱规格（`cpu`、`memoryMB`，不写为 4 核 8 GB），发布后由机审采用。`settings.json` 的 `agent` 指向 `agents/` 里的名字。

`flow.pack.json` 是 hs 的打包约定，Runtime 不读它。默认内容如下：`build` 是 dev 快照和 pack 之前执行的命令，`files` 是进包白名单，可再加 `exclude` 从中排除。

```json
{
  "build": { "command": "bun", "args": ["run", "build"] },
  "files": [".claude-plugin/**", ".mcp.json", "settings.json", "hooks/**", "agents/**", "skills/**", "dist/**"]
}
```

运行时要读的字体、模板等资源，记得加进 `files`。`.claude-plugin/plugin.json` 和 `.mcp.json` 总会进包；`.git`、`.flow`、`node_modules`、`flow.pack.json`、`flow.runtime.json` 总不进包。

`.mcp.json` 告诉 Runtime 怎样启动进程，默认内容如下。

```json
{
  "mcpServers": {
    "flow": {
      "command": "bun",
      "args": ["${CLAUDE_PLUGIN_ROOT}/dist/flow.js"]
    },
    "provider": {
      "command": "bun",
      "args": ["${CLAUDE_PLUGIN_ROOT}/dist/provider.js"]
    }
  }
}
```

`flow` 暴露模型工具，`provider` 提供项目数据。`serveFlowProject` 在 MCP 握手里声明项目数据能力，平台自动识别。每个插件最多一个项目 provider。新增自定义 server 时，在 `.mcp.json` 登记对应入口，并让构建脚本生成那个文件。

发布到云端后，入口及所依赖的资源都要存在于包里。默认 `build` 将依赖打进 `dist/*.js`，云端按声明启动它们。`node_modules` 只供开发使用，不进包，云端也不会再安装依赖。

## 2. 推荐用 TypeScript 编写业务逻辑

花生提供 TypeScript SDK 和完整类型声明，因此推荐使用 TS，便于直接调用平台能力，并在构建前检查工具参数和快照结构。Runtime 自带 Bun，镜像里还有 `ffmpeg`、`ffprobe` 和 `html-to-video` 命令，但没有 Python。开发者在本机编辑 TS，hs 在 Linux 容器里安装依赖、运行和测试。优先使用平台现有能力，未覆盖的创作算法用自己的 TS 实现，也可以提供自定义 MCP 工具。引入原生扩展、系统命令或第三方二进制前，核对实际 Runtime 支持及发布包是否包含所需资源。

SDK 已由 `init` 安装并固定在 `package.json` 和 `bun.lock`。保留 init 生成的依赖地址，不要改成官方 npm 上的同名包；hs 每次启动时核对锁文件里 SDK 的来源和校验值。函数签名在 `node_modules/huasheng-flow-sdk/dist/index.d.ts`，数据规范在同包 `docs/`。

## 3. 使用花生提供的能力

| 创作任务 | Flow agent 调的官方 MCP 工具 | TypeScript 调用的 SDK 函数 |
| --- | --- | --- |
| 列出可用音色 | `list_voices` | `listVoices` |
| 配音 | `tts` | `tts` |
| 识别或对齐音频 | `asr` | `asr` |
| 检索视频素材 | `material_search` | `materialSearch` |
| 生成图片 / 视频 | `image_generation` / `video_generation` | `imageGeneration` / `videoGeneration` |
| 时间轴导出视频 | `mt_to_video` | `mtToVideo` |
| 上传沙箱里的文件 | `oss_upload_presign` | `ossUploadPresign` |
| 更新预览 | `notify_flow_project_updated` | `notifyFlowProjectUpdated` |

这是名称映射，完整清单见 SDK 规范「官方工具」，具体入参查 SDK 类型，返回结果要校验。官方工具由 Runtime 注入，Flow 不需要再次声明官方网关 server，也不自行实现鉴权、HTTP 接口和任务轮询。HTML 动画没有对应的工具或函数：在插件进程或 agent 的 Bash 里运行镜像自带的 `html-to-video` 命令录成视频（SDK 0.6.10 起删除了 `htmlToVideo()` 与 `ffmpeg()`）。

下面是 TS 调配音的完整函数。`voiceId` 和 `voiceType` 必须来自 `listVoices` 返回的实际音色，网络结果的时长单位转成秒后再进入时间轴。调用应发生在 Flow Runtime 内，本机直接运行的 TS 程序拿不到网关凭据。

```ts
import { asr, tts } from 'huasheng-flow-sdk'

export async function narrate(
  text: string,
  voiceId: number,
  voiceType: 0 | 1,
  signal?: AbortSignal,
) {
  const audio = await tts(
    { text, voice_id: voiceId, voice_type: voiceType },
    { signal },
  )
  if (!audio.audio_url) throw new Error('配音没有返回音频地址')
  let milliseconds = audio.duration_ms ?? 0
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    const alignment = await asr({ audio_url: audio.audio_url }, { signal })
    milliseconds = alignment.duration_ms
  }
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    throw new Error('配音没有返回有效时长')
  }
  return { src: audio.audio_url, duration: milliseconds / 1000 }
}
```

将结果保存到项目文件，再更新快照。`tts` 返回的 `audio_url` 是 7 天后失效的临时地址；哪些地址会过期、怎样写进项目文件和快照，按 SDK 规范「资源地址」处理。网络请求放在修改文件的锁之外，保存时确认目标分镜仍对应这次输入，避免用户改稿期间把旧配音写回去。默认模板已有相关实现，可以沿用。

## 4. 给模型增加自己的工具

默认模板没有让模型改标题的工具：在对话里要求改标题，agent 会说做不到。下面给它加一个。在默认 `src/flow.ts` 的 `createServer()` 中、`return server` 之前加入这段；`z`、`update` 在这个文件里已经导入。

```ts
server.registerTool(
  'set_video_title',
  {
    description: '修改当前视频标题，保留现有文稿、配音和画面。用户要求改标题或片名时调用。',
    inputSchema: z.object({ title: z.string().trim().min(1).max(80) }),
  },
  async ({ title }) => {
    await update(doc => { doc.title = title })
    return {
      content: [{ type: 'text', text: `标题已修改为${title}` }],
      structuredContent: { title },
    }
  },
)
```

重启 dev，在对话里说“只把标题改成为什么先看到闪电”：页头标题和 Project 目录 `doc.json` 的 `title` 应同时变化，已有配音和画面不变。工程的 `src/` 里有 `tool-errors.ts` 时（较新的模板会生成它），可以把回调包进 `withFlowErrors(...)`（`import { withFlowErrors } from './tool-errors.ts'`），工具抛出 `FlowProjectError` 时调用方能读到原错误码、是否可重试和详情；没有这个文件时，按工程 `node_modules/huasheng-flow-sdk/docs/PLUGIN-SPEC.md` 的写法自己返回 `isError` 与 `structuredContent`。

默认 flow server 已设置 `onUpdated(notifyFlowProjectUpdated)`，所以这里的 `update` 在保存后会通知平台。独立写的工具需要自行保证“保存后通知”。日志写 stderr，MCP stdout 留给协议消息。

新增工具的说明写清输入、作用、已有数据的处理方式以及失败条件。工具返回真实结果和错误，agent 才能决定继续、重试还是询问用户。

MCP server 使用 `@modelcontextprotocol/server` 2.4，入口调用 `serveStdio(createServer)`。注册工具的 `inputSchema` 使用 `z.object(...)`。新 server 可以直接参照 init 生成的 `src/flow.ts`。

## 5. 项目数据如何交给 GUI

默认模板以 Project 目录的 `doc.json` 为业务数据。provider 与 flow server 是两个进程，读取同一份项目文件。`getSnapshot` 每次从当前文件生成快照，保留为读取操作。

```ts
import { serveFlowProject, type FlowProjectProvider } from 'huasheng-flow-sdk'
import { load, toMt, update, presentation } from './project.ts'

const provider: FlowProjectProvider = {
  async getSnapshot() {
    const doc = load()
    return {
      revision: doc.revision,
      timeline: toMt(doc),
      presentation: presentation(doc),
    }
  },
  async onProjectRename({ name }) {
    await update(doc => { doc.title = name })
  },
}

await serveFlowProject(provider)
```

`load`、`update`、`toMt`、`presentation` 是模板里的工程函数。业务结构可以自行设计，只要 provider 最终交付标准 `ProjectSnapshot`。

| 字段 | 内容 | 谁用 |
| --- | --- | --- |
| `revision` | 非负、单调不减的整数，保存业务修改时递增 | 平台跟踪项目变化 |
| `timeline` | `MTProject`，描述画布、音视频、字幕等 | 播放器、预览、导出 |
| `presentation.chapter.chapters` | 可选，成片分段点，单位秒 | 编辑页分段与定位 |
| `presentation.scripts.cues` | 可选，`start` / `end` / `text` | 左侧文稿与定位 |

`getSnapshot()` 可以返回 `null` 表示当前没有快照。读取失败、JSON 损坏应抛出错误，让平台保留上一份有效快照。默认初始化使用有效的空时间轴。getter 不调用配音、生成素材或模型，也不凭空递增 revision。

当前 `FlowProjectProvider` 的 GUI 编辑 handler 是 `onProjectRename`，对应 `project/rename`：网站提供改名入口时由它保存。dev 页面目前没有改名入口，本地验证改名用上面的 `set_video_title`。字幕样式、换画面等自定义操作由你的工具或 MCP App 实现，再保存并刷新。按类型声明实现平台支持的 handler。

制作过程中的 pending 占位、逐句字幕时间换算、章节切分和 Mighty 交付，完整步骤见 [GUI 交付指南](gui-integration.md)。

## 6. 保存后怎样刷新

| 数据修改者 | 刷新方式 |
| --- | --- |
| 自定义工具、hook、后台任务 | 保存后 `await notifyFlowProjectUpdated()` |
| 默认模板 flow server 的 `update` | 已通过 `onUpdated` 接好通知 |
| provider 的 GUI handler | 成功返回后平台自动重读 |
| 允许直接改业务文件的 agent | 保存后调官方 `notify_flow_project_updated` |

默认视频模板要求 agent 通过工具修改 `doc.json`，保留此约定即可。平台在每轮结束时还会补读快照。通知抛错时检查具体原因与磁盘状态，数据可能已经保存，不能把整个配音或生成步骤从头重做。

所有写入要保证完整性。使用原子替换、跨进程锁或单一写入者，保留不认识的业务字段；默认模板的 `update` 已带锁和原子写入。任何长网络请求先完成，再在短暂的文件事务中检查并保存。

## 7. 时间轴怎样正确显示

`MTProject` 至少提供根 `id`、`composition.size`、`composition.duration` 和时间线。下例以一个已有媒体地址生成完整快照，单位为秒。

```ts
import type { ProjectSnapshot } from 'huasheng-flow-sdk'

export function oneClipSnapshot(
  mediaUrl: string,
  seconds: number,
  revision: number,
): ProjectSnapshot {
  return {
    revision,
    timeline: {
      id: 'main',
      name: '我的科普视频',
      composition: { size: [1920, 1080], duration: seconds, fps: 30 },
      timelines: [{
        name: 'picture',
        nodes: [{
          type: 'video', src: mediaUrl, duration: seconds,
          size: [1920, 1080], position: [960, 540],
        }],
      }],
    },
    presentation: { chapter: { chapters: [] } },
  }
}
```

同一轨道按节点顺序依次播放，多个轨道叠加。`start` / `end` 截取的是源素材时间，成片起点由轨道内之前节点的时长累加得到。`position` 是放置位置，铺满 1920×1080 画布时同时给 `size: [1920,1080]` 与 `position: [960,540]`。

- 视频、音频给明确的 `duration` 或 `end`。图片给 `duration`。片长来自真实结果。
- 视频画面和配音分别放轨道。避免素材原声与配音意外叠加，按业务设置 `volume`。
- 章节时间严格递增，落在 0 与总时长之间。文稿 cues 按时间排序、不重叠。
- 文稿展示和成片字幕分别配置。要让导出的 MP4 有字幕，给时间轴字幕轨或已制作好的字幕画面，只选一种，否则成片有两层字幕；三选一见 [GUI 交付指南](gui-integration.md)第 3 节。
- HTML 动画先用 `html-to-video` 命令录制，再把结果作为 video 节点。节点只有 video、audio、image、prefab、placeholder 五种。
- 远端预览和渲染需要可读取的素材地址。宿主机绝对路径不能直接作为远端媒体 URL；按平台工具要求上传或转换。

工程 `skills/project-snapshot/` 包含完整的项目快照指南与类型。它由 init 从 SDK 复制一次，随你的插件进入运行环境，可作为 agent 编排时间轴的参考。之后由作者维护，升级 SDK 不会覆盖它；升级后与新 SDK 的 `docs/PROJECT-SNAPSHOT.md` 对照更新。

## 8. Skill、hook 与配置

业务 skill 放在 `skills/<名称>/SKILL.md`，有 `name`、`description` 元信息，正文说明步骤、字段、工具与完成条件。常用流程规则放主 agent，按需查阅的长说明放 skill。可附类型定义、示例、模板等资源，运行时用插件根路径定位。

hook 用于 Runtime 事件触发的固定动作，例如模板在一轮开始时注入项目上下文。支持的事件和 `mcp_tool` 结构按 SDK 规范声明，hook 工具设为 `visibility: ['app']`。先复用默认模板，确有需求再新增。

`plugin.json` 的 `userConfig` 可声明默认业务配置，目前平台读取 `default`。不要把需要用户输入秘密值的流程建立在尚无配置界面的假设上。平台工具鉴权由 Runtime 注入；第三方能力的凭据按平台实际支持方式处理，并排除在发布包之外。
