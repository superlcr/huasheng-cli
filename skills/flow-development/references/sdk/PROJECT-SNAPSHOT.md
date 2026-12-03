---
name: project-snapshot
description: 写或改项目快照 ProjectSnapshot（项目页何时从全屏对话进入编辑页、pending 骨架与逐镜出片，成片 MTProject 的时间线、源素材裁切与分镜播放位置、成片字幕 timeline.subtitles，以及编辑页的分段、左侧文稿 presentation.scripts、项目封面）时使用，包括写生成项目快照的代码（getSnapshot）、决定成片要不要由平台压字幕、在 flow 的 skill 或 agent 里讲成片写法、调 mt_to_video 导出或 html-to-video 录制 html 分镜
---

# 项目快照与成片 MTProject

> 本文是 huasheng-flow-sdk 的开发规范（包内 `docs/PROJECT-SNAPSHOT.md`）。初始化插件工程时，它连同字段定义 `project-snapshot.d.ts`、`mt-project.d.ts` 一起拷成插件的 `skills/project-snapshot`，之后归插件自己维护，升级 SDK 不会再改动它。升级 SDK 后对照新版本的这份文档与类型声明，自行更新插件里的副本。

项目快照是 `getSnapshot` 的返回值：成片 `timeline`（MTProject）加 `presentation`（编辑页的分段与字幕、项目封面）。成片交给前端显示时间轴与预览，导出和 `mt_to_video` 也用它渲染。SDK 在返回快照前按字段定义校验，不合格时平台收不到这一版，前端停在上一版，原因会返回给通知方。字段的完整定义有两份，需要时用 Read 读取，与本文不一致时以它们为准：快照本身（`timeline`、`presentation` 的分段、字幕与封面）见 `project-snapshot.d.ts`，成片 MTProject 的节点与字段见 `mt-project.d.ts`。SDK 包里是 `dist/` 下的同名文件，插件的 `skills/project-snapshot` 里与本文同目录。

## 结构

```text
MTProject
├── id                 必填，字符串
├── name               项目名，前端用作标题
├── composition        必填：size [宽, 高]、duration（秒），可选 fps（默认 30）
├── timelines[]        时间线，按数组顺序从下往上叠图层
│   └── nodes[]        节点，在本条时间线上依次播放
├── subtitles[]        成片字幕（可选），画在所有时间线上方，见「字幕」
└── prefabs[]          子项目，供 prefab 节点按 id 引用
```

- 一条时间线里的节点按游标首尾相接：从轨道起点累加前面所有节点的放置时长，即得第 n 个节点的播放起点，不能重叠。要同时出现的内容（画面、口播、背景音乐、角标）放不同的时间线。
- 某段时间什么都不放，用 `placeholder` 节点占住这段时长，后面的节点才不会提前。
- 节点类型只有 `video`、`audio`、`image`、`prefab`、`placeholder`，不支持自定义类型。**没有 html 节点**，html 分镜见下文「html 分镜」。
- 除 `placeholder` 外每个节点都要有 `src`；`image` 和 `placeholder` 必须有 `duration`。
- `src` 写 https 地址，只收平台媒体域名（`*.hdslb.com`、`*.bilivideo.com` 与 BOSS 内网域名）。官方工具返回的地址直接写，临时地址要在有效期内提交，平台收到快照时按来源转存；线上不收本地路径，沙箱里自己合成的文件先用 `oss_upload_presign` 上传，写返回的 `url`，单个文件不超过 5GB。过了有效期怎么处理见 `PLUGIN-SPEC.md`「资源地址」。本地开发也接受项目内的相对路径，以及项目目录、用户目录（`FLOW_USER_DIR`）下的绝对路径。
- `timelines`、`subtitles`、`prefabs` 写 `null` 等同于空列表；其余字段不需要时直接省略，不要写 `null`。

## 页面什么时候进入编辑页

项目页有两种样子，由快照决定：

| 快照 | 项目页 |
|---|---|
| `getSnapshot` 返回 `null`；或 `timelines` 为空；或画面轨上只有不带 `pending` 的普通 `placeholder`；或只有音频 | **全屏对话页**：只有聊天，没有预览、时间轴和左侧文稿 |
| 画面轨上至少有一个带 `src` 的 `video` / `image` / `prefab` 节点，或一个 `userData.pending: true`（或 `failed: true`）的 `placeholder` | **编辑页**：预览、时间轴、左侧文稿和对话同屏，用户能看着成片一点点出来 |

- 从编辑页回到上面第一行的状态，页面会退回对话页。
- 用户确认分镜后就应该进入编辑页，不要等全部做完才第一次交成片。做法见「渐进出片：先交骨架，再逐镜替换」。
- 页面只看快照：聊天里说「做好了」或发一个视频链接，页面都不会变。平台在启动时、网页编辑成功后、收到更新通知（`notifyFlowProjectUpdated()` / `notify_flow_project_updated`）后、每轮对话结束前重读快照；项目文件改了却不通知，页面要等这一轮结束才更新。
- 时间轴上有节点、却落在第一行（例如只有普通占位和音频）时，SDK 与平台会提示这版快照会停在对话页，不拒收；提示在问题记录里，本地开发时在 `hs flow dev` 的输出（stderr）里。只有 `timelines` 全空时不提示，那是合法的「还没开始」。

## 摆放

- 节点按锚点放置，锚点默认在节点中心 `[0.5, 0.5]`，`position` 默认 `[0, 0]`。只写 `size` 不写 `position`，画面中心会落在画布左上角，只剩四分之一可见。
- 铺满画布：`size` 写画布尺寸，`position` 写画布中心。1920×1080 的画布是 `"size": [1920, 1080], "position": [960, 540]`，竖屏 1080×1920 是 `"size": [1080, 1920], "position": [540, 960]`。
- 素材比例和节点框不一致时，默认 `fit: "fit"` 会留透明边。加 `background: "blur(40px)"` 用素材自身的模糊画面补边，或写 `#RRGGBB` / `#RRGGBBAA` 纯色；要裁满用 `fit: "fill"`。
- 只要素材的一部分画面，用 `crop`（0~1 的比例，在适配之前裁），节点框和位置不变。

## 时长与对齐素材

读分镜时先区分两个时间坐标。video / audio / prefab 的 `node.start` 和 `node.end` 在源素材上取片段。同一轨的播放游标从 `timeline.start`（默认 0）出发，按节点顺序累加放置时长。左侧文稿 `presentation.scripts.cues` 的起止时间用成片坐标。

例如两段视频都预录了 4 秒，分别从各自素材的第 4 秒开始取 4 秒。在同一轨、轨道偏移为 0、所有倍速为 1 时：

| 节点顺序 | 源素材裁切（秒） | 成片播放区间（秒） |
|---|---|---|
| A | `start: 4, end: 8` | `[0, 4)` |
| B | `start: 4, end: 8` | `[4, 8)` |

成片第 0 秒显示 A 的第 4 秒，第 4 秒切到 B 的第 4 秒。诊断开头空白或两镜重叠时，先算这列播放区间，再检查对应素材帧。

节点在时间轴上占的长度：

| 节点 | 放置时长 |
|---|---|
| video / audio / prefab | `((end ?? duration) - start) / speed` |
| image / placeholder | `duration / speed` |

`start` 默认 0，`speed` 默认 1，并且和所在时间线的 `speed` 相乘。`start` 包含在内，`end` 不包含。

- **video / audio 一定写上 `duration` 或 `end`**。只靠渲染器探测素材时长，前端预览算不出长度，这个节点在时间轴上是 0 秒。
- **素材播完、节点还没结束**：video 的 `end`（或 `duration`）超过素材末尾，或动图短于 image 的 `duration` 时，不写 `loop` 就停在最后一帧，直到节点结束。
- **素材比目标长**：用 `start` / `end` 截取需要的一段，例如素材 12 秒、分镜要 4 秒，写 `"start": 2, "end": 6`。
- **素材比目标短**：可用长度 = 素材时长 − `start`，按「可用长度 / 目标时长」分两档：
  - 不低于 0.5：慢放铺满。`end` 写素材末尾，`speed` 取这个比值。比如素材 3 秒、分镜 4 秒，写 `"end": 3, "speed": 0.75`。
  - 低于 0.5：再慢画面就几乎静止，改成按 0.5 倍慢放加循环。写 `"speed": 0.5, "loop": true, "end": start + 0.5 × 目标时长`，`end` 可以超过素材末尾，渲染器以 `[start, 素材末尾]` 为一轮循环补足。比如素材 2 秒、分镜 6 秒，写 `"end": 3, "speed": 0.5, "loop": true`。
  - 循环时一定写 `end`：只写 `duration` 时，画面只剩一轮的长度。
  - 可用长度不到 0.5 秒时不要循环：一轮不足一帧会渲染失败。这时按第一档拉伸，或者换素材。
- **口播和画面对齐**：一个分镜的画面时长取这个分镜的配音时长。画面轨和口播轨按同样顺序、同样时长排节点；没配音的分镜在口播轨上放同样长的 `placeholder`，后面的口播才不会错位。
- `composition.duration` 必填，写成片总时长，一般取最长那条时间线的结束时间。它会覆盖前端算出的时长，写短了尾部会被截掉。

## 常用写法

- **背景音乐铺满整片**：单独一条时间线，放一个 audio 节点，写 `"loop": true, "end": 成片总时长, "volume": 0.3`。要从曲子中间开始放，写 `"start": s, "end": 成片总时长 + s`：播放长度是 `end - start`，只写 `start` 时最后 s 秒没有音乐。`s` 要在 `[0, 曲长)` 内，否则渲染失败。
- **叠加层跟着分镜走**：标题、角标、动画这类叠加放在画面轨后面的单独时间线里。没有叠加的分镜，在这条轨上放同样时长的 `placeholder`，后面的叠加才对得上分镜。一个叠加跨几个相邻分镜时，合成一个节点、时长相加，动画不会在分镜交界处重新开始。整条轨都是占位时，不要这条轨。

## 渐进出片：先交骨架，再逐镜替换

画面还没生成好的分镜，在画面轨上放一个生成中的占位，前端把它显示成「生成中」的分镜：

```json
{ "type": "placeholder", "duration": 3.2, "userData": { "pending": true } }
```

按制作阶段交快照，每一步都是先保存项目文件，再通知平台（插件代码调 `notifyFlowProjectUpdated()`，模型直接改文件后调 `notify_flow_project_updated`）：

1. **分镜一确定就交骨架**：每个分镜一个生成中的占位，时长没配音时用预估值；`composition.duration` 用这些时长之和；`presentation.chapter` 按分镜切；`presentation.scripts` 可以先每镜一句（文字取分镜文案）。保存并通知后，项目页就进入编辑页，用户看到全部分镜在生成中。
2. **配音好了**：音轨换成真实音频，用真实时长修正占位时长，后面分镜的起点跟着重算；文稿换成真实逐句时间戳。保存并通知。
3. **每好一镜就换一镜**：把这一镜的占位换成 `video` / `image` 节点，其余照旧 `pending`。保存并通知。不要攒到全部完成再一次性交。
4. **失败**：这一镜标成 `"userData": { "pending": false, "failed": true }`，前端显示失败分镜，导出时提示「部分分镜生成失败无法导出」；重试成功后换成画面节点。不写 `failed` 也合法。
5. **完成**：没有 `pending` 和 `failed` 的占位时才算完成，再提示用户预览和导出。`pending` 占位导出后是空白。

常见错误：

- 全部做完才第一次通知平台：用户一直停在对话页，看不到进度。
- 骨架用了不带 `pending` 的普通 `placeholder`：页面不会进入编辑页，也不显示「生成中」。普通占位只用来在时间轴上留空白（例如口播轨上还没配音的位置）。
- 拿音频或字幕当进度先交：只有音频、只有字幕，页面都还在对话页。还没有分镜时返回空 `timelines` 或 `null` 即可。

## html 分镜

成片里不能直接放 html。要用 html 做动画分镜：

1. 写好 html 页面。页面要在约 10 秒内加载完，加载后自动播放动画，画布尺寸按成片画布排版。
2. 用沙箱里的 `html-to-video` 命令录制（见 PLUGIN-SPEC.md「html-to-video 命令」）：传 html 文件或它所在的目录，页面里的相对路径都能用。`--width` / `--height` 写成片画布尺寸，`--duration-ms` 写分镜时长（毫秒）。
3. 录制完成前，这个分镜先用 `pending` 占位。
4. 录好后换成 video 节点：`src` 用返回的 `video_url`，`userData.htmlUrl` 写原始 html 的地址。录出来的视频带透明通道，页面背景透明的地方会透出下层时间线。

## 字幕：成片字幕与左侧文稿是两件事

快照里和字幕有关的字段有两个，互不影响：

| 字段 | 影响哪里 | 不影响哪里 | 要不要写 |
|---|---|---|---|
| `timeline.subtitles`（MTProject 的字幕轨） | 成片画面：网页预览时画在视频上，导出（`mt_to_video`、网页本地导出）时压进视频 | 编辑页左侧的文稿列表 | 可选。这是平台提供的压字幕能力，用不用由 Flow 决定 |
| `presentation.scripts` | 编辑页左侧的文稿列表（只读，点一句跳到对应时间） | 成片画面：预览里不显示，导出的视频里也没有 | 可选，建议给 |

按 Flow 自己的字幕做法三选一：

1. **字幕已经在画面里**（html 分镜里写了字幕，或自己把字幕烧进了视频）：**不要写** `timeline.subtitles`，否则平台会再叠一层，成片里出现两层字幕。照样给 `presentation.scripts`，用户在左侧看到逐句文稿、点句子能跳转。
2. **让平台压字幕**：写 `timeline.subtitles`（srt / vtt / ass 文件），同时给 `presentation.scripts`。左侧列表不读字幕文件，不给 `scripts` 左侧就是空的。两份从同一份逐句时间戳生成；用户改字时两份一起改，否则左侧和画面对不上。
3. **成片不要字幕**：不写 `timeline.subtitles`；`scripts` 可以照样给，当作左侧文稿。

常见错误：

- 只写了 `scripts`，以为成片会有字幕：不会，预览和导出里都没有。
- 字幕已经烧进画面，又写了 `subtitles`：两层字幕。
- 只写了 `subtitles`，没写 `scripts`：左侧文稿列表是空的。

`timeline.subtitles` 的写法（上面第 2 种）：

- `subtitles: [{ "src": "https://…/a.srt" }]`，支持 srt / vtt / ass。可以用 `style` 覆盖字体、字号、颜色、描边、位置，字段见 `mt-project.d.ts` 的 `MTSrtStyle`。
- 字幕的 `src` 同样写完整的 https 地址（本地文件先用 `oss_upload_presign` 上传）。
- 字幕时间要和口播对齐，可用 `tts({..., subtitle: true})` 返回的 `srt` 字符串，或 ASR 的 `sentences` / `words` 生成字幕文件。`presentation.scripts` 用同一份逐句时间戳生成，写法见下节。

## 编辑页的分段与字幕

项目快照（`getSnapshot` 的返回值）除了成片 `timeline`，还可以带 `presentation`，给编辑页展示：底部缩略图按段显示，左侧按句列出文稿（`scripts`）。它不进成片，不参与渲染和导出：`scripts` 不会出现在预览画面和导出的视频里，成片要字幕见上节「字幕」。

```ts
presentation: {
  chapter: { chapters: [12.5, 40] },    // 切分点（秒）：[0, 12.5)、[12.5, 40)、[40, 片尾) 三段
  scripts: { cues: [{ start: 0, end: 2.4, text: '第一句' }, { start: 2.4, end: 5, text: '第二句' }] },
}
```

- 时间都是成片时间轴上的秒，和节点的放置位置同一坐标。
- `chapters` 升序，不含 0 和片尾；空数组表示整片一段。不给 `chapter` 也是整片一段。
- `cues` 每句 `0 <= start < end`，不合时整份快照不被采纳。建议按 `start` 升序、互不重叠；违反会收到提示（问题记录，本地 stderr），不会被拒，编辑页按 `start` 排序展示。不给 `scripts` 左侧文稿列表就是空的。
- 左侧文稿只读 `scripts`，不读 MTProject 的 `subtitles`；反过来 `scripts` 也不会变成成片字幕。字幕已经在画面里（html 分镜或自己烧进视频）时，照样给 `scripts`，不写 `subtitles`。

和 timeline 一样，每次 `getSnapshot` 都从项目文件推导，不单独存：

- **分段**：按插件自己的段落结构切。每个分镜一段时，切分点是第 2 个起每个画面节点的起点；有「幕」或章节时，取每幕第一个画面节点的起点。起点按画面轨上节点的放置时长逐个累加（见「时长与对齐素材」）。
- **文稿**：配音合成后，调用 `asr({audio_url, post_process: "align", reference_text: 原稿})` 取得 `sentences[{text,start_ms,end_ms}]`（毫秒，相对配音开头；逐字时间加 `word_timestamps: true`）。把它存进项目文件；生成快照时换成秒，再加上这段配音在时间轴上的起点。整篇只合成一次时起点是 0；按分镜分别合成时，起点是该分镜画面节点的起点。
- 还没配音的分镜不出文稿；有配音但没存逐句时间戳时，可以退一步每个分镜出一句，文字取分镜文案、时间取分镜的时间窗。
- 同时写了 `timeline.subtitles` 时，字幕文件和 `scripts` 用这同一份逐句时间戳生成，改字时一起改。
- 这些规则 SDK 会校验：切分点要严格升序且在 `(0, composition.duration)` 内，文稿每句 `start < end` 且不和上一句重叠。

## 项目封面

`presentation.cover` 是这个项目自己的封面，显示在项目列表和左侧栏里；Flow 项目支持投稿 B 站后，投稿的默认封面也用它。它和发布技能时 `hs flow publish --cover` 给的技能封面是两回事：技能封面只出现在技能社区，平台不会拿它给项目当封面。

```ts
presentation: {
  cover: { url: 'https://i0.hdslb.com/bfs/…/cover.jpg' },
}
```

### 平台怎么处理

平台只在采纳一版快照时看封面：

| 这一版快照 | 结果 |
| --- | --- |
| 带了 `cover`，是新地址 | 下载这张图，换成新封面 |
| 带了 `cover`，这个地址以前交过 | 不重新下载，直接用存过的那张 |
| 没带 `cover`（包括清空成片） | 保留上一版的封面，不算删除 |
| 从来没带过 | 项目列表显示平台的占位图 |

- 平台收到后马上下载，转成 JPEG（宽高不超过 1280，透明处垫白），存进这个项目自己的存储，和成片素材一样随项目删除。所以地址只要在提交这一刻读得到就行：平台工具给的临时地址也可以，之后过期不影响已经存下的封面。
- 是不是同一张封面只看地址，`?` 后面的查询参数不算。换封面要换一个新地址：往同一个地址覆盖上传新图、或只改查询参数，平台都认为没变。`oss_upload_presign` 每次上传都给新地址。
- 每一版都带同一个地址没关系，平台认出交过就跳过，不用自己记「交没交过」。

### 什么会让整版快照被拒

下面这些情况整版快照不被采纳，前端停在上一版，原因（中英文）交给通知方，agent 能看到。要在项目文件里把封面改掉，否则之后每一版都会因为同一个封面被拒：

- 地址不是 http / https（新版 SDK 在返回快照前就会拦下）。
- 平台读不到这个地址：不是 BOSS、BFS 或平台工具返回的地址，或者所在的桶不让读。沙箱里的本地文件先用 `oss_upload_presign` 上传，写返回的 `url`。
- 地址后缀不是 `.png`、`.jpg`、`.jpeg`、`.webp`：平台采纳前只看地址就拦下。BFS 地址带 `@` 处理参数时看 `@` 后写的格式（`a.png@640w_360h.webp` 算 WebP），没写格式看原图后缀。
- 后缀对、但内容不是 JPEG、PNG 或 WebP（GIF、SVG、视频都不行）：平台下载时拦下。
- 超过 10MB，或者超过 1600 万像素。

下面这些情况只跳过封面，快照照常采纳，项目沿用上一张封面：地址已经失效（404）、读取超时、平台存储暂时写不进去。下一版再带这个地址时会重试。

### 怎么写

- 和分段、字幕一样从项目文件推导：封面地址存进项目文件，`getSnapshot` 读出来放进 `presentation`，不在 `getSnapshot` 里生成图片。
- 不必等到终版：有画面后就可以先带一张（比如第一张生成的图），终版再换成正式封面。
- 图片建议 16:9、不小于 640×360。列表按 312:176 居中裁切，竖屏成片要单独做一张横版封面，不要直接用竖屏画面。
- 创作者在对话里要求换封面时，把新图片的地址写进项目文件、通知平台重读，重新提交快照。平台没有另外的选封面入口。
- 本地 `hs flow dev` 不经过平台存储：快照里能看到原样的 `cover`，但项目列表里不会出现。要看列表效果，发布到 pre 后建一个项目。

## 发布前检查

1. 根上有 `id`，`composition` 有 `size` 和 `duration`，`duration` 等于成片总长。
2. 每个 video / audio 节点有 `duration` 或 `end`；每个 image / placeholder 节点有 `duration`。
3. 铺满画布的节点同时写了 `size` 和 `position`。
4. 同一条时间线上的节点首尾相接，口播轨与画面轨逐个分镜对齐。
5. 还没画面的分镜是 `pending` 占位；分镜确定后的第一版快照就是全是 `pending` 占位的骨架，页面能进入编辑页（见「页面什么时候进入编辑页」）。
6. 背景音乐写了 `volume`。
7. 所有地址都是完整的 https 地址；沙箱里的文件先用 `oss_upload_presign` 上传，写返回的 `url`；平台读不到的地址（不是 BOSS、BFS 或平台工具返回的 upos 地址）整版拒收。
8. 给了 `presentation` 时，切分点和文稿时间都落在成片时长内，按时间升序；带了 `cover` 时，地址是平台读得到的 http / https 图片（后缀是 .png / .jpg / .jpeg / .webp，内容是 JPEG、PNG 或 WebP，不超过 10MB）。
9. prefab 节点的 `src` 是 `prefabs` 里存在的 id，prefab id 不重复，prefab 之间不能直接或间接引用自己；节点同时写 `start`、`end` 时 `end > start`；`crop` 落在 0~1 内且宽高大于 0；image 的 `duration` 大于 0。SDK 返回快照前校验，不合格整版丢弃；不用 SDK 或用旧版 SDK 的插件，平台照样采纳，只在问题记录里告警；prefab 引用成环、画布尺寸（`composition.size`）不是正整数例外，平台同样整版拒收。
10. 媒体节点的 `name` 写成能对回项目数据的名字（如 `voice-<分镜 id>`）：平台拒收时原因里带字段路径与节点名，模型据此找到项目数据里对应的字段。
11. 字幕按「字幕」一节三选一：字幕已经在画面里（html 分镜或自己烧进视频）就不写 `timeline.subtitles`，否则成片有两层字幕；左侧文稿给 `presentation.scripts`。写了 `subtitles` 时也给 `scripts`，两份文字和时间一致。
12. 在 `hs flow dev` 的网页里走一遍：用户确认分镜后页面立刻进入编辑页、显示生成中的分镜，之后逐镜出画面。只有全部做完才出现编辑页，说明没交骨架；`hs flow dev` 输出里有「会让项目页停在全屏对话页」的提示，说明骨架用了普通占位。

## 示例

三个分镜：第 1 个是检索到的视频素材（截取一段），第 2 个是 html 录成的视频，第 3 个还在生成。另有口播、背景音乐、成片字幕，以及编辑页的分段与左侧文稿。示例同时写了 `subtitles` 和 `scripts`，是「字幕」一节的第 2 种做法（让平台压字幕）；画面里已经有字幕时去掉 `subtitles`，只留 `scripts`。

```json
{
  "id": "main",
  "name": "城市夜景",
  "composition": { "size": [1920, 1080], "fps": 30, "duration": 10.5 },
  "timelines": [
    {
      "name": "main",
      "nodes": [
        {
          "type": "video", "src": "https://boss.hdslb.com/aigc-public/…/night.mp4",
          "start": 2, "end": 5.5, "size": [1920, 1080], "position": [960, 540], "background": "blur(40px)"
        },
        {
          "type": "video", "src": "https://boss.hdslb.com/aigc-public/…/clip-2.mp4",
          "duration": 4, "size": [1920, 1080], "position": [960, 540],
          "userData": { "htmlUrl": "clips/2.html" }
        },
        { "type": "placeholder", "duration": 3, "userData": { "pending": true } }
      ]
    },
    {
      "name": "voice",
      "nodes": [
        { "type": "audio", "src": "https://boss.hdslb.com/…/v1.wav", "duration": 3.5 },
        { "type": "audio", "src": "https://boss.hdslb.com/…/v2.wav", "duration": 4 },
        { "type": "audio", "src": "https://boss.hdslb.com/…/v3.wav", "duration": 3 }
      ]
    },
    {
      "name": "bgm",
      "nodes": [
        { "type": "audio", "src": "https://boss.hdslb.com/aigc-public/…/bgm.mp3", "end": 10.5, "loop": true, "volume": 0.3 }
      ]
    }
  ],
  "subtitles": [{ "src": "https://boss.hdslb.com/…/voice.srt" }]
}
```

对应的 `presentation`（每个分镜一段，文稿按配音逐句时间戳换算，和 `voice.srt` 出自同一份时间戳，带项目封面）：

```json
{
  "chapter": { "chapters": [3.5, 7.5] },
  "scripts": { "cues": [{ "start": 0, "end": 3.5, "text": "夜幕降临，城市亮起灯火。" }, { "start": 3.5, "end": 7.5, "text": "三组数字看懂夜间经济。" }] },
  "cover": { "url": "https://i0.hdslb.com/bfs/…/cover.jpg" }
}
```

## 调 mt_to_video 导出

- `project` 传整份 MTProject 对象。要只渲染某个子项目，`target_prefab_id` 填它的 prefab id。
- 返回 `video_url`（mp4）、`width` / `height` / `fps` 与 `duration_ms`（毫秒）。
- 素材都要是可访问的完整 https 地址。
- 工程至少要有一个节点或一条字幕。
- `pending` 占位在渲染结果里是一段空白。导出前先确认所有分镜都已经有画面。
