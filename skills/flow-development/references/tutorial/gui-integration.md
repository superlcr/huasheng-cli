# 让花生网页看见制作过程和作品

[教程目录](../tutorial.md) · [SDK 与 provider](spec-and-sdk.md) · [完整快照规范](../sdk/PROJECT-SNAPSHOT.md)

一个可用的 Flow 应让用户在花生网页看见作品如何逐步完成，并能预览、定位、修改和导出。聊天里说“制作完成”或附一个 MP4 链接，还不足以完成项目接入。本章把开发者要实现的数据和网页效果逐一对应起来。

## 1. 网页从哪里拿数据

业务数据保存在 Project 目录。你实现 `FlowProjectProvider.getSnapshot()`，从这些文件推导当前 `ProjectSnapshot`，再用 `serveFlowProject(provider)` 接入平台。默认模板的 `src/provider.ts` 已完成注册，`src/project.ts` 的 `toMt` 和 `presentation` 负责转换。

| 想在网页显示什么 | 作者交付什么 | 说明 |
| --- | --- | --- |
| 已完成的画面与配音 | `snapshot.timeline` 中的 video / image / audio 节点 | Mighty `MTProject`，用于预览和最终导出 |
| 还在制作的画面 | 画面轨 `placeholder` 节点，`userData.pending: true` | 网页显示生成中的分镜，之后逐个替换成真实画面；分镜一确定就交，页面才进入编辑页（第 2 节） |
| 左侧逐句文稿与定位 | `snapshot.presentation.scripts.cues` | 每句 `start`、`end`、`text`，时间单位秒；只在左侧列表，不进预览画面和导出 |
| 底部章节 / 分镜分段 | `snapshot.presentation.chapter.chapters` | 成片上的切分点；按业务章节或分镜组织 |
| 成片里的字幕（预览画面与导出） | 可选：`snapshot.timeline.subtitles`（平台压字幕），或已制作到画面中的字幕，二者只选一种 | 不影响左侧文稿列表；三选一见第 3 节 |
| 用户改项目名 | provider 的 `onProjectRename({ name })` | 保存业务文件，平台重读快照 |
| 自定义业务交互 | 自己的 MCP 工具或 [MCP App](mcp-apps.md) | 保存同一份业务数据，再刷新作品 |

这些字段来自 SDK 定义，网页不会自动理解你在业务 JSON 中随意添加的 `progress`、`chapters` 等字段。把业务状态转换成上述平台契约。当前 GUI handler 以 SDK 类型为准，不自行假定存在字幕改色等回调。

## 2. 页面状态与渐进出片

**项目页有两种样子，由快照决定：**

| 快照 | 项目页 |
| --- | --- |
| `getSnapshot` 返回 `null`；或 `timelines` 为空；或画面轨上只有不带 `pending` 的普通 `placeholder`；或只有音频 | **全屏对话页**：只有聊天，没有预览、时间轴和左侧文稿 |
| 画面轨上至少有一个带 `src` 的 `video` / `image` / `prefab` 节点，或一个 `userData.pending: true`（或 `failed: true`）的 `placeholder` | **编辑页**：预览、时间轴、左侧文稿和对话同屏，用户能看着成片一点点出来 |

从编辑页回到第一行的状态，页面会退回对话页。用户确认分镜后就应该进入编辑页，不要等全部做完才第一次交成片。

**先交骨架，再逐镜替换。** 每一步都先保存业务文件，再通知平台：

1. **分镜一确定就交骨架**：每个分镜一个生成中的占位，时长没配音时用预估值；`composition.duration` 用这些时长之和；章节按分镜切；文稿可以先每镜一句（文字取分镜文案）。通知后项目页就进入编辑页，用户看到全部分镜在生成中。
2. **配音完成**：音轨换成真实音频，用真实时长修正占位时长，后面分镜、文稿和章节的起点跟着重算。保存并通知。
3. **每好一镜就换一镜**：把这一镜的占位换成 video / image，其余照旧 `pending`；保存并通知，用户不必等整片完成才看见第一镜。
4. **失败**：这一镜标成 `"userData": { "pending": false, "failed": true }`，网页显示失败分镜；保存可恢复的业务状态，说明失败步骤和重试方式，重试成功后换成画面节点。错误原因由工具结果、对话或自己的卡片展示，不发明平台不支持的状态字段。
5. **完成**：没有 `pending` 和 `failed` 的占位，必需的画面、配音和字幕都就绪，再提示用户预览和导出。`pending` 占位导出后是空白，不能把这类中间快照算成完成品。

占位写法：

```json
{ "type": "placeholder", "duration": 3.2, "userData": { "pending": true } }
```

常见错误：

- 全部做完才第一次通知平台：用户一直停在对话页，看不到进度。
- 骨架用了不带 `pending` 的普通 `placeholder`：页面不会进入编辑页，也不显示「生成中」。普通占位只用来在时间轴上留空白（例如口播轨上还没配音的位置）。
- 拿音频或字幕当进度先交：只有音频、只有字幕，页面都还在对话页。

时间轴上有节点、却会停在对话页的快照照常采纳，SDK 与平台只提示，提示写在 `hs flow dev` 的输出里。完整规则见[完整快照规范](../sdk/PROJECT-SNAPSHOT.md)的「页面什么时候进入编辑页」与「渐进出片：先交骨架，再逐镜替换」。

配音尚未生成时，预览占位可以使用估算时长；拿到真实时长后必须修正，并同步回算后续时间位置。不要把估计值当作最终音视频时长。无法衡量百分比时，报告实际阶段和已完成分镜数即可。

工具调用内部可以用 SDK 的 `reportProgress(ctx, …)` 上报 MCP 进度，表示该次调用的进展。工具 5 分钟内既无结果也无进度会超时，每次上报会重新计时，但总时长仍有上限（见 SDK 规范）；进度不替代项目快照。项目制作跨多次工具调用、可以重开恢复，因此网页上的制作状态应由持久化数据和快照支撑。

## 3. 文稿、字幕与章节分段

这两类数据都使用**成片时间坐标，单位秒**。例如两个分镜分别是 3.2 秒和 2.8 秒，那么第二镜在成片中的起点是 3.2，整片是 6 秒。

```ts
const presentation = {
  chapter: { chapters: [3.2] },
  scripts: {
    cues: [
      { start: 0, end: 3.2, text: '我们先看到闪电。' },
      { start: 3.2, end: 6, text: '随后才听见雷声。' },
    ],
  },
}
```

`chapters` 是切分点，不是章节对象或时长列表。上例表示 `[0, 3.2)` 和 `[3.2, 6)` 两段，不再放入 0 或片尾 6。多个分镜可以属于同一章，只在业务章节的边界切分。当前字段表达时间点，不要假定任意章节标题元数据都已被前端支持。

`cues` 按开始时间排序、互不重叠，且 `0 <= start < end`，落在成片时长内。优先使用 TTS / ASR 的真实逐句时间戳。分镜分别配音时，用以下换算：

```text
成片字幕 start = 该分镜在成片中的起点 + start_ms / 1000
成片字幕 end   = 该分镜在成片中的起点 + end_ms / 1000
```

例如第二镜 ASR 返回 `start_ms=400, end_ms=1800`，对应成片字幕 `start=3.6, end=5.0`。视频节点 `start/end` 表示源素材裁切位置，不能拿来当字幕在成片里的起点。

需要按原稿对齐配音，可通过 SDK 调用官方 ASR：

```ts
import { asr } from 'huasheng-flow-sdk'

export async function alignNarration(audioUrl: string, script: string) {
  return asr({
    audio_url: audioUrl,
    post_process: 'align',
    reference_text: script,
  })
}
```

保存返回的句子与时间戳，getter 只做换算，不在每次预览时重新 ASR。没有逐句时间戳但已有配音时，可以先按分镜时间窗给一条文稿 cue；尚未配音时不伪造精确的逐句时间戳。

**成片字幕与左侧文稿是两件事。** 快照里有两个字段，互不影响：

| 字段 | 影响哪里 | 不影响哪里 | 要不要写 |
| --- | --- | --- | --- |
| `timeline.subtitles`（MTProject 的字幕轨） | 成片画面：网页预览时画在视频上，导出（`mt_to_video`、网页本地导出）时压进视频 | 编辑页左侧的文稿列表 | 可选。这是平台提供的压字幕能力，用不用由 Flow 决定 |
| `presentation.scripts` | 编辑页左侧的文稿列表（只读，点一句跳到对应时间） | 成片画面：预览里不显示，导出的视频里也没有 | 可选，建议给 |

按 Flow 自己的字幕做法三选一：

1. **字幕已经在画面里**（HTML 分镜里写了字幕，或自己把字幕烧进了视频）：不要写 `timeline.subtitles`，否则平台会再叠一层，成片里出现两层字幕。照样给 `presentation.scripts`。
2. **让平台压字幕**：写 `timeline.subtitles`（SRT / VTT / ASS 文件），同时给 `presentation.scripts`。左侧列表不读字幕文件，不给 `scripts` 左侧就是空的。两份从同一份逐句时间戳生成，用户改字时一起改。
3. **成片不要字幕**：不写 `timeline.subtitles`；`scripts` 照样可以给，当作左侧文稿。

常见错误：只写 `scripts` 以为成片会有字幕（预览和导出里都没有）；字幕已经烧进画面又写 `subtitles`（两层字幕）；只写 `subtitles` 没写 `scripts`（左侧文稿是空的）。写法见[完整快照规范](../sdk/PROJECT-SNAPSHOT.md)的「字幕」一节。

## 4. “提交 Mighty”到底做什么

Mighty 是描述作品的时间轴数据结构，SDK 类型名是 `MTProject`。作者把它作为 `getSnapshot()` 返回值的 `timeline` 交给花生。平台用同一份数据做预览与导出。通常不需要自己再写一个上传时间轴的私有 HTTP 请求，也不应另外维护一份与预览不同的导出工程。

一轮更新的顺序是：

```text
调用 builtin MCP / SDK 制作媒体
→ 保存媒体结果与业务状态，递增 revision
→ notifyFlowProjectUpdated()
→ 平台调用 provider.getSnapshot()
→ 得到 { revision, timeline, presentation }
→ 更新网页预览、字幕和分段
```

Flow 的 TS 工具在保存后调用 `await notifyFlowProjectUpdated()`；默认模板的 flow server 已通过 `onUpdated` 接好。模型直接改了项目文件时调用官方 `notify_flow_project_updated`。GUI handler 成功返回后平台会重读。具体代码见 [SDK 章](spec-and-sdk.md)。

返回的快照是同一 revision 下的一整份一致数据。先完整保存，再通知；不要在 getter 内写文件、调用生成工具或递增 revision。通知失败可能意味着数据已经落盘而快照不合规范，应检查返回原因，不能直接重做付费媒体。

主动调用 `mtToVideo` / `mt_to_video` 可以导出作品，但它负责渲染，不代替保存项目和通知网页。HTML 动画先用镜像自带的 `html-to-video` 命令录成视频，再放入 Mighty 的 video 节点。

## 5. 最小网页交付检查

- 确认分镜后页面立刻进入编辑页，显示生成中的分镜；完成一镜后，该镜变为真实画面。只有全部做完才出现编辑页，说明没交骨架；`hs flow dev` 输出里的 SDK 提示也要看。
- 配音、画面和字幕沿同一条成片时间轴对齐；改稿引起时长变化时，后续字幕与章节随之移动。
- 左侧逐句文稿与底部分段可定位，章节点和 cues 无越界、重叠或混用毫秒。
- 播放、拖动、改名（你加的改名工具，或网站提供的改名入口）和自定义卡片操作有效，刷新与重新打开 Project 后数据仍在。
- 导出前没有未完成的必要画面；导出的声音、字幕和画面与网页预览一致；成片里只有一层字幕（画面里自带字幕时没写 `timeline.subtitles`）。

把这些作为 Flow 的完成标准写进自己的主 agent / skill，并按[验收与发布](test-publish.md)测试。
