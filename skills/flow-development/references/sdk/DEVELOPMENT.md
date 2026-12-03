# Flow 作者开发手册

SDK **0.6.23** 只说 MCP `2026-07-28`（server 用 `@modelcontextprotocol/server` 2.x），兼容两版语音识别网关。本文描述该版本代码，不代表你已安装的 CLI、工程或线上环境已经升级。首先检查工程 `package.json`、锁文件、实际 SDK 导出与 `flow.runtime.json`，使用对应版本；不删除版本锁定强行升级。

本文给第一次开发 Flow 的人及其编程 Agent 使用。完整配置和协议见同包 `PLUGIN-SPEC.md`，接口见 `dist/index.d.ts`，时间轴字段见 `dist/mt-project.d.ts`。文中的文件格式标识必须保持原样；它们不是额外的软件安装要求。

## 1. 你要交付什么

Flow 是可复用的视频创作程序：它定义如何理解用户输入、如何调用制作能力、如何保存项目、如何把结果交给花生展示和导出。默认模板提供基础口播视频流程：文案、分镜确认、配音、素材画面、预览。`--template blank` 保留最小接口骨架。两者都需要按你的业务修改并实测，不代表自动满足任意制作需求。

SDK 提供两组能力：

| 方向 | 作者使用的接口 | 作用 |
| --- | --- | --- |
| Flow 调花生 | `tts`、`asr`、`materialSearch` 等函数 | 获取配音、识别结果、素材等制作结果；模型也有对应的官方网关工具 |
| Flow 通知花生 | `notifyFlowProjectUpdated()` | 项目文件更新后，请平台重新读取项目快照 |
| Flow 叫醒 Agent | `notifyAgent({ id, message })` | 插件自己的后台任务有了结果，主 agent 空闲时平台开一轮让它接着做（PLUGIN-SPEC「插件自己的后台任务」） |
| 花生调 Flow | `FlowProjectProvider`、`serveFlowProject` | 读取时间轴和展示信息，执行作者实现的 GUI 编辑方法 |

开发前先写清五件事：输入是什么、最终作品是什么、业务数据如何存储、模型可以做哪些操作、网页需要哪些编辑入口。

除了插件包，每个 Flow 还要交付一份**详情页说明 `DESCRIPTION.md`**（放在 Flow 根目录，规格见第 8 节「详情页说明」）。它就是花生「技能详情」页上的「技能描述」与「如何使用」，用户靠它决定用不用这个 Flow；没有它，详情页只有封面和一句简介。`README.md` 是写给开发者的，不会出现在详情页。平台能力函数的参数和返回值必须从已安装 SDK 查，不能凭工具名称猜。

模板与本手册用 TypeScript，由 Runtime 自带的 Bun 执行。平台按 `.mcp.json` 原样起进程，也可以用别的语言写模型工具的 server，但解释器与依赖要随包自带，平台只保证 bun 与 bash；项目数据 server 的官方路径是 SDK 的 `serveFlowProject`（平台按 MCP 握手识别，不绑定语言；自行实现需复刻同一协议，不提供兼容承诺）。不在 init/dev 或工具调用中下载解释器。转码用沙箱镜像自带的 `ffmpeg` / `ffprobe` 命令（见 PLUGIN-SPEC「ffmpeg」），录制等能力优先调用平台 SDK；需要新的基础工具时先确认平台支持，不让 Flow 自行安装系统环境。

## 2. 从一个新工程开始

先按 hs 的 README 安装、登录。CLI、MCP 与已发布的工作流支持 macOS（Apple Silicon 与 Intel）、Windows x64 和 glibc Linux x64；没有 Linux arm64 版本。本地运行 init、dev、pack 支持 macOS 13 及以上（Apple Silicon 与 Intel）和启用 WSL 2 的 Windows x64，hs 在这些系统上自行准备私有引擎；Linux 只安装 CLI，不提供本地开发引擎。Intel Mac 受支持，但完整的本地 Flow 开发链路尚未在 Intel 真机上验证。网页联调用桌面版 Chrome。

```sh
hs auth login
hs flow init my-flow
cd my-flow
hs flow dev
```

`init` 默认生成基础视频工作流；需要空白骨架时用 `hs flow init my-flow --template blank`。它准备私有运行环境、生成源码并在 Linux 中安装依赖。`dev` 保持前台运行，打印当前会话的网页 URL、shell 命令、Plugin / Project / User 路径。打开这个 URL，在网页填写输入并创建项目；浏览器询问本地网络权限时允许。使用当前版本的默认连接方式，不自行导入证书或关闭浏览器安全设置。

三个常用入口：

- `hs flow dev`：新项目，网页创建。
- `hs flow dev --project-dir /absolute/existing-project`：继续已有项目。
- `hs flow dev --script @brief.txt --project-dir /absolute/new-project`：使用文案直接创建。路径必须不存在。

不要提前创建空 project 目录：已有目录会被当作已有项目。当前本地创建参数以 `hs help flow` 为准，不等同于云端项目创建的全部参数。

一个 dev 对应一个项目和一个 session。可以对同一 Flow 源码开启多个项目，但 project 目录必须不同。保留各自的 URL 和 session ID；本地协议 pid `2233` 不能用于云端项目操作。

## 3. 认识源码与三个运行目录

```text
my-flow/
  .claude-plugin/plugin.json   插件身份、版本和平台配置
  .mcp.json                   模型工具 / 项目 provider 的进程入口
  settings.json               主 agent 选择
  agents/main.md              你的业务流程、工具使用和完成标准
  skills/                     Flow 自己的 agent 按需使用的业务知识
  src/project.ts              业务文件读写、转换成时间轴
  src/provider.ts             getSnapshot 与 GUI 编辑方法
  src/flow.ts                 给模型调用的业务工具
  package.json / bun.lock      开发依赖与版本锁定
  flow.runtime.json          hs 记录的运行环境版本（入库，不手改）
  flow.pack.json             作者构建命令与进包文件选择（入库）
  .flow/                      hs 本地状态：锁、升级暂存、pack 输出（整个目录忽略，不放配置）
```

| 目录 | 保存什么 | 开发约定 |
| --- | --- | --- |
| Plugin | 源码、配置、Linux node_modules | 本机编辑，容器执行；当前容器挂载到 `/plugin` |
| Project | 当前作品的业务数据、素材与会话 | 默认 `~/.hs/projects/<uuid>`；代码使用 `CLAUDE_PROJECT_DIR`，不要写死本地 pid 或宿主路径 |
| User | 当前用户共享的数据和记忆 | 默认 `~/.hs/users/<uid>`；Runtime 提供 `FLOW_USER_DIR`（支持该契约的新版）；为空表示未配置，不猜路径。按 Flow ID 建子目录，多项目并发写入需要锁或原子更新 |

不指定位置的工具、缓存和日志归 hs 管理，默认在 `~/.hs`。模型工具进程与 provider 进程不共享内存，通过项目文件协作。不要把业务数据写进源码目录；不要在本机重新安装一份 macOS/Windows 依赖去覆盖 Linux node_modules。

另外区分三种 skill：hs 插件的 `flow-development` 帮编程 Agent 开发 Flow；工程 `.claude/skills/project-snapshot` 给开发者参考项目快照（与 Flow 的 `skills/project-snapshot` 一样，初始化时由 SDK 的 `docs/PROJECT-SNAPSHOT.md` 生成）；Flow 的 `skills/` 随作品插件运行，教它自己的 agent 做业务。

## 4. 实现项目 provider

两个模板都提供 `load`、`toMt`、`update`，它们是工程自己的函数，不是 SDK 导出。保留生成的 `.mcp.json` 入口，修改 `src/provider.ts`：

```ts
import { serveFlowProject, type FlowProjectProvider } from 'huasheng-flow-sdk'
import { load, toMt, update } from './project.ts'

const provider: FlowProjectProvider = {
  async getSnapshot() {
    const doc = load()
    return { revision: doc.revision, timeline: toMt(doc) }
  },
  async onProjectRename({ name }: { name: string }, context?: { signal: AbortSignal }) {
    await update(doc => {
      context?.signal.throwIfAborted()
      doc.title = name
    })
  },
}

await serveFlowProject(provider)
```

`getSnapshot()` 返回 `{ revision, timeline, presentation? }`，不能直接返回裸 MTProject。它应从当前业务文件生成快照，不调用模型、不做 TTS、不修改项目，也不另存一份“已发布快照”。重读失败时抛错，平台保留上一份有效快照；`null` 表示没有成片，页面停在全屏对话页，并不表示读取失败。需要初始时间轴时返回合法的空时间轴；空时间轴不等于可导出的视频。

项目页显示什么只看快照：`null`、空 `timelines`、画面轨只有普通 `placeholder` 或只有音频时是全屏对话页；画面轨上有带 `src` 的 video / image / prefab，或 `userData.pending: true`（或 `failed: true`）的占位时进入编辑页（预览、时间轴、左侧文稿和对话同屏）。用户确认分镜后先交一版每镜一个 `pending` 占位的骨架并通知平台，再逐镜换成真实画面、每镜通知一次，不要等全部做完才第一次交。详见 PROJECT-SNAPSHOT.md「页面什么时候进入编辑页」与「渐进出片：先交骨架，再逐镜替换」。

`revision` 是非负、单调不减的整数。低于当前已接收值会被丢弃。当前平台比较的是完整快照：同 revision 的内容变化仍可触发更新，仅 revision 变化也会触发更新，因此不要在每次 getter 调用时无条件增加 revision。最好在业务数据修改时递增，并从同一次读取中获取 revision 与内容。

**当前 SDK 提供 `onProjectRename({name}, {signal}): Promise<void>`。** 名称长 1–80 个 Unicode 码点。GUI 有 20 秒时限，传递 signal 给等待操作，并在业务文件提交前检查 signal。没有 `onSubtitleColorChange`、通用 `commands` 或 `edits` 对象，也没有公开的 `metadata` 快照字段。扩展接口必须先由平台和 SDK 定义，不能只在作者代码里加一个方法就期待网页会调用。

重命名成功后平台重新读取快照；handler 不需重复通知。需要让模型也改名时，在模型工具里复用同一业务函数。provider 的编辑方法只供花生界面调用，不会自动成为模型工具。

## 5. 谁修改数据，谁触发刷新

| 修改来源 | 刷新方式 |
| --- | --- |
| 模型直接编辑项目文件 | 平台内置工具 `notify_flow_project_updated`，返回本次读取是否改变以及拒绝原因 |
| Flow 的工具、hook、后台任务 | 保存成功后 `await notifyFlowProjectUpdated()` |
| GUI 编辑 handler | 成功返回，平台自动重读 |
| 本轮未通知 | Runtime 在本轮结束前重读兜底 |

不要额外实现 `publish_preview` 工具、已发布快照文件或仅用于刷新预览的 Stop hook。项目快照刷新与 `hs flow publish` 是两回事：后者发布整个 Flow 插件版本。

花生宿主内，`await notifyFlowProjectUpdated()` 等待本次快照重读。拒绝快照时会抛出 `FlowProjectError(-422)` 并带上原因，连接故障也会抛错。没有配置花生宿主时，通知直接返回。

业务文件写入要做到：

- 只有“文件不存在”才能初始化；JSON 损坏、权限错误等必须报错，不能读成空文档再覆盖。
- 修改时保留不认识的字段；读取、revision 与快照内容来自同一份状态。
- 使用同目录临时文件加原子替换，防止 provider 读到半个 JSON。
- 原子替换不解决丢失更新。多个 MCP 进程与 GUI 同时写时，需要共享锁或单一写入者，并在锁内重读文件、不缓存文档。模型直接编辑拿不到锁：每次写入前重读的写入方不会覆盖它的修改；要防的是模型在工具运行中改文件，在给模型的说明里写明「工具正在运行时不要改」（见 PLUGIN-SPEC「agent 直接改的约定」）。

项目数据文件叫什么、怎么组织由你决定，平台只规定 `getSnapshot` 返回的快照；默认视频模板用 `doc.json` 示范。模板里工具与 GUI 编辑经 `update` 写入（文件锁、锁内重读、原子替换），Agent 也可以直接编辑这个文件，改完调 `notify_flow_project_updated`；`update` 每次在锁内重读文件，不会覆盖 Agent 的修改。改格式时保持两方都能写：不认识的字段原样保留，文件损坏时报错而不是读成空文档。

开发期间让编码 Agent 为项目数据写一份 skill，讲清每个字段的含义、由谁写、地址类字段来自哪个工具。快照被拒时，原因里带快照路径和媒体节点的 `name`，线上 Agent 靠这份 skill 找到并修好对应字段；所以节点 `name` 要能对回你的数据（模板用 `clip-<分镜 id>`、`voice-<分镜 id>`）。想在开发时看到所有被拒原因（包括平台存储阶段的），在 provider 上实现可选的 `onSnapshotRejected`（见 PLUGIN-SPEC「项目快照」）。

blank 模板仍用于说明最小接口，其通用 `catch` 回默认数据不能作为生产级错误处理照搬。

## 6. 时间轴、章节与字幕

`timeline` 使用 `MTProject`。根 `id`、`composition.size`、`composition.duration` 必须符合 SDK；时长单位是秒。`timelines` 类型上可省略或为 null，通常显式给出数组便于维护。时间轴节点用实际安装的类型与 `MTProjectSchema` 校验，平台还会校验媒体地址。

`presentation` 是同一版本的界面辅助信息，不参与成片渲染：

```ts
import type { ProjectSnapshot } from 'huasheng-flow-sdk'

const snapshot: ProjectSnapshot = {
  revision: 1,
  timeline: {
    id: 'main',
    composition: { size: [1920, 1080], duration: 10 },
    timelines: [],
  },
  presentation: {
    chapter: { chapters: [4] },
    scripts: {
      cues: [
        { start: 0, end: 4, text: '第一段' },
        { start: 4, end: 10, text: '第二段' },
      ],
    },
  },
}
```

这个例子只演示结构，没有画面或音轨，不是一个完成的作品。`chapter.chapters` 是升序切分点，排除 0 和片尾；上例把 10 秒内容分成两段。`scripts.cues` 是编辑页左侧的文稿列表，每句开始早于结束，建议按开始时间排序、不重叠（违反只提示、不拒收），实际项目应使用配音对齐时间加上该段在全片的起点。

成片字幕与左侧文稿是两件事。`scripts` 只给左侧文稿列表，预览画面里不显示，导出的视频里也没有。要平台把字幕压进成片，写 `timeline.subtitles`（可选的平台能力，srt / vtt / ass），同时照样给 `scripts`。字幕已经在画面里（html 分镜里写了字，或自己烧进了视频）时不要写 `timeline.subtitles`，否则成片里有两层字幕。三种做法怎么选、两份怎么保持一致，见 `PROJECT-SNAPSHOT.md` 的「字幕」一节。

### 项目封面

`presentation.cover: { url }` 是项目自己的封面，显示在项目列表和左侧栏里。它不是 `hs flow publish --cover` 的技能封面，平台也不会拿技能封面兜底。有画面后就可以带上，终版再换成正式封面：

- 带了就换成这张；不带保留之前的封面，不算删除；从来没带过时列表显示平台占位图。
- 平台采纳快照时下载这张图、转成 JPEG 存进项目自己的存储，所以平台工具给的临时地址也能用。换封面要换新地址：平台只看地址（不含查询参数）判断是不是同一张，每版都带同一个地址没关系。
- 地址规则同成片素材：BOSS、BFS 或平台工具返回的地址；沙箱里的本地文件先用 `oss_upload_presign` 上传，写返回的 `url`。读不到、地址后缀不是 .png / .jpg / .jpeg / .webp、内容不是 JPEG / PNG / WebP、超过 10MB 时整份快照不被采纳；地址失效只跳过封面。
- 建议 16:9、不小于 640×360。列表按 312:176 居中裁切，竖屏成片要单独出一张横版封面。
- 封面地址存进项目文件，`getSnapshot` 从文件读出来，不在 getter 里生成图片。创作者在对话里要求换封面时，flow 改好后重新提交快照；平台不另提供选封面的入口。完整规则见 PROJECT-SNAPSHOT.md 的「项目封面」。

常见错误：

- 不存在 HTML 节点。先用 `html-to-video` 命令录制，再使用视频节点。
- 未完成画面可以用带 `duration` 的 placeholder 表达，不能把不存在的 URL 当已完成素材。
- 铺满画布的节点要核对 `size` 和 `position`；默认中心锚点下 `[0,0]` 不是画布中心。
- URL、项目相对路径和媒体白名单按 Runtime 契约处理；浏览器不能访问任意宿主绝对路径。
- **官方工具返回的地址直接写进项目文件和快照；临时地址要在有效期内使用**：在有效期内提交进快照，平台收到时按来源转存或改存内网地址。插件自己要读文件内容、或过期后还要再用时，按自身情况选：有效期内下载到项目目录，或者过期后重新调工具取。沙箱里自己生成的文件先用 `oss_upload_presign` 上传，再写返回的 `url`（本机预览也可用项目相对路径和项目、用户目录内可读的绝对路径）。规则见 `PLUGIN-SPEC.md`「资源地址」。
- 不声明平台尚不支持的节点编辑 capability；按钮出现不代表有对应实现。

## 7. 制作工具与模型提示词

`src/flow.ts` 使用官方 MCP SDK 定义工具，输入 schema、描述和返回值要让模型能直接使用。只读工具才标 `readOnlyHint: true`；保存项目的工具不能标成只读。工具成功返回与业务成功应一致，错误使用 `isError`，MCP stdout 只能输出协议消息。平台不支持 MCP 的 `input_required`，工具返回 `inputRequired(...)` 会以 `NOT_SUPPORTED` 失败。工具缺省 5 分钟内没有结果也没有进度就超时：长任务用 `reportProgress(ctx, …)` 上报进度，或在 `.mcp.json` 里给 server 写 `timeout`（毫秒，最多 125 分钟，是这个 server 每次调用的硬上限）。

普通 MCP 工具要保留自定义错误码，请在注册时用 `withFlowErrors` 包裹回调。它会把错误码、消息、能否重试和可选详情放入结构化错误结果。如果自行返回错误，请同时提供 `isError: true` 和包含这些字段的 `structuredContent`。直接从第三方 MCP 工具回调抛错时，MCP SDK 2.4 会把异常转成文本，宿主会保留文字并报告通用错误码 `-500`。`serveFlowProject` 注册的项目编辑回调已自动处理，可以直接抛出 `FlowProjectError`。

```ts
import { McpServer } from '@modelcontextprotocol/server'
import { FlowProjectError, withFlowErrors } from 'huasheng-flow-sdk'
import { z } from 'zod'

const server = new McpServer({ name: 'draft', version: '1.0.0' })
server.registerTool('check_title', { inputSchema: z.object({ title: z.string() }) },
  withFlowErrors(async ({ title }: { title: string }) => {
    if (!title.trim()) throw new FlowProjectError(-1028, 'A title is required', { retryable: false })
    return { content: [{ type: 'text' as const, text: title }] }
  }))
```

给模型的参数优先使用带字段名的对象。当前模型网关会拒绝部分 tuple 生成的 JSON Schema：例如渐变应声明为 `{ position: number, color: string }[]`，不要暴露 `[number, string][]`；业务内部可再转换。类型检查和 MCP 连接成功不能证明模型接受工具 schema，必须实际发送一次对话验证。

平台已有能力直接使用 SDK 函数：`listBgm` 查询曲库、`recommendBgm` 推荐配乐、`ossUploadPresign` 申请素材直传地址。签名和用户/项目身份由平台校验，Flow 不保存密钥、不自行拼接身份字段。模型可直接调用宿主注入的同名 MCP 工具；业务工具用 TypeScript SDK 调用同一能力，不再另写 HTTP/MCP 客户端。歌词、粤语或参考稿强制对齐、音效与歌曲生成不能假定普通 ASR/TTS 已支持，先核对公开工具契约。

`skills/project-snapshot` 和编辑器 skill 在初始化时从 SDK 的 `docs/PROJECT-SNAPSHOT.md` 与 `dist/project-snapshot.d.ts`、`dist/mt-project.d.ts` 拷来，之后归工程维护，可以按业务改写；升级 SDK 不会覆盖它们，升级后对照新版本的这几份文件自行更新。TTS 返回可选的 `duration_ms`，缺省时用 ASR 的 `duration_ms` 获取真实时长。需要分句/逐字字幕时使用 ASR 的 `sentences` / `words`，时间字段为 `start_ms` / `end_ms`；字幕保留作者原文，不能宣称返回了不存在的对齐成功标记。

视频生成完成后可以直接使用 `video_url`。`asset_id: null` 表示本次生成没有创建素材库条目。旧服务可能省略 `asset_id`，此时入库情况未知。用户要求保留到素材库时，先用 `assetList` 查已有条目。需要新增时，说明视频理解按时长扣积分，经用户同意调用 `assetAdd`，以入库回执的素材编号为准。请勿从地址猜编号，也不要因缺少编号而自动重试生成或入库。

### 花钱前先查余额

Flow 一次派很多子 agent、或要批量调用付费工具时，可能几分钟就把用户的花生米花光，而用户在规划卡出来之前看不到任何提示。开工前、派一批子 agent 或启动 workflow 前，先用 `getPointBalance`（模型直接调是官方工具 `get_point_balance`）查一次，估不够就先告诉用户，让用户决定缩小范围、分批做还是充值。它只读、不扣花生米，只能查项目所属用户本人的余额。

- 返回字段与网页会员信息里的积分一致：`total_remain`（可用总数，已扣过期、不含冻结）、其中的 `package_remain`（套餐与赠送）和 `single_remain`（单独购买），以及 `frozen_amount`（冻结中）。判断够不够用看 `total_remain`。正在跑的模型调用、还没结束的异步工具任务完成时才扣，实际可花的可能更少，估算要留余量。
- 每次都查实时余额。同一用户排队中的请求过多时抛 `-503`（retryable）。不要轮询，在关键节点各查一次。
- 余额查不到时抛 `-502`，不要据此认定余额不足。

```ts
import { getPointBalance } from 'huasheng-flow-sdk'

// 派子 agent 前调用：perAgent 是自己 Flow 实测的单个子 agent 花费。返回 undefined 表示够用，否则返回要先告诉用户的话
export async function budgetWarning(count: number, perAgent: number): Promise<string | undefined> {
  const { total_remain: left } = await getPointBalance({})
  const need = count * perAgent
  if (left >= need) return undefined
  return `预计要 ${need} 花生米，当前约剩 ${left}。请先和用户确认：减少到 ${Math.floor(left / perAgent)} 个、分批做，还是充值后继续。`
}
```

在 `agents/main.md` 里也写一句：「一次派 3 个以上子 agent、或要跑 workflow 前，先调 `get_point_balance`；预计花费超过 `total_remain` 时先跟用户说清，不要直接开工。」

平台函数的第二个参数支持 `GatewayOpts.onProgress`：上游有进度的官方工具回真实进度，用 `onProgress: (p) => reportProgress(ctx, p)` 转成本次 MCP 调用的进度，并把请求的取消信号传给 `signal`。有进度时 Runtime 会续期静默超时，仍受总时长上限约束。

调用 `tts`、`asr` 等平台函数前查 `dist/index.d.ts` 中相应参数/结果，传递支持的取消信号。媒体地址由工具内部保存到业务文件，模型通常只传业务 ID；不要让模型抄写长 URL 或凭据。平台工具由 Runtime 注入，不需要插件复制账号密钥。长任务遵守平台超时与后台任务约定；进度通知不是无限延长执行时间的许可。

让模型做一问一答的判断（看图选图、断句、挑关键词、翻译），在插件代码里调 SDK 的 `llm()`：一次调用就是一次模型请求，平台补凭据，图片可以直接传，不加系统提示和工具。agent 的 Bash 里没有模型网关的地址和凭据，不要在 Bash 脚本里直接请求模型，把判断写成插件工具。子 agent、workflow、后台任务都按 Claude Code 标准运行，agent 之间可以用 `SendMessage` 续改原来的子 agent；推理深浅用官方的 `effort` 字段。平台在 Claude Code 格式之外加的字段（`plugin.json` 的 `peanut`）汇总在 PLUGIN-SPEC「花生平台扩展的字段」。

`agents/main.md` 写业务目标与步骤，Flow 的 skill 写数据结构、单位、可修改字段、工具选择和完成标准。例如要求“使用真实音频时长布局”“缺素材时保留未完成状态”“用户只要修改时不要重新制作全片”。不要把 SDK 的所有文档塞进每轮模型提示词；将细节放进按需读取的 skill/reference。

需要自定义交互卡片时才接 MCP Apps。它与项目 provider、主视频编辑器是三种不同入口；卡片状态也要落项目文件，刷新后不能只靠浏览器内存恢复。完整协议见 PLUGIN-SPEC。

## 8. 检查、打包与发布

在另一个终端复制 dev 打印的 shell 命令：

```sh
hs flow shell <session-id>
bun run typecheck
```

模板有 `typecheck` 与 `build`（`scripts/build.ts`，把 `src/*.ts` 连同依赖打成 `dist/*.js`，因为线上沙箱没有 node_modules）。`build` 是工程自己的脚本，由根目录 `flow.pack.json` 的 `build` 声明：hs 在 dev 快照与 pack 之前执行它，平台本身不识别 `scripts.build`、不构建、不监听。`files`/`exclude` 决定哪些文件进包，模板只收清单、agents、skills、hooks 与 `dist/`。改源码后停止并重启 `hs flow dev`。新增依赖时在 Flow 目录同时更新 `package.json` 和 `bun.lock`（装有 Bun 时运行 `bun add --lockfile-only <包名>`，它只改这两个文件），再重启 `hs flow dev`，由 hs 在启动前按 Linux 安装；只改 `package.json` 时 dev 会以 `FLOW_LOCK_OUTDATED` 停下。不要在 `hs flow shell` 里运行 `bun add`：那里的 node_modules 是只读的。会话 shell 只用于检查和测试，不用于改依赖或源码（改动只影响当前快照）。

至少实测：新建项目、模型修改、GUI 改名、快照刷新、关闭后用同一 project 目录重开、损坏文件不会被清空。需要视频的 Flow 还应检查声音、时长、字幕、画面与导出结果。类型检查通过不等于网页或云端通过。

测试完成后停止该插件的 dev，再执行：

```sh
hs flow pack
hs flow specs
hs flow publish --name "我的 Flow" --summary "用途说明" --cover <封面图>   # 同时提交 DESCRIPTION.md
hs flow show <返回的FlowID>
hs flow ls --mine
```

### 详情页说明（DESCRIPTION.md）

**强烈建议每个 Flow 都写。** 花生的技能详情页正文就是这份文件：第一个「如何使用」类标题之前是「技能描述」，之后是「如何使用」。没有这份文件，详情页这两块是空的，使用者只能看封面和一句简介来猜这个 Flow 能做什么。

| 环节 | hs 做什么 |
| --- | --- |
| `hs flow init` | 在根目录生成模板，第一行是 `<!-- hs:description-template -->` 标记，写完删掉 |
| `hs flow pack` | 文件缺失、仍是模板、没有「如何使用」段、超过 1 MB、引用了不可显示的媒体时，逐条给出警告（不阻止打包） |
| 首次 `hs flow publish` | 自动读取 `DESCRIPTION.md`（或 `--description <文件>`），随 Flow 一起提交；没有文件时在上传前提醒 |
| `hs flow edit <id> --description DESCRIPTION.md` | 更新已发布 Flow 的详情页，提交一个只含展示内容的版本，同样经过机审 |
| 之后的 `hs flow publish` | 发布完成后检查线上详情页，仍为空时给出可直接运行的 `hs flow edit` 命令 |

拆分规则与网页「上传 markdown」完全一致：在第一个标题含「如何使用」「使用方法」「Usage」「How to use」的位置切开，标题行本身丢掉（详情页自带段落标题）；代码块里的 `#` 不算标题；没有这样的标题时全文都是技能描述、「如何使用」为空。

推荐结构：

```markdown
# Flow 名称
> 一句话：做什么视频、适合谁

## 能做什么
- 输入：用户要提供什么（文稿、主题、素材、歌词……）
- 产出：画幅、大致时长、风格、是否带配音和字幕
- 适合：场景和人群

## 效果展示
![成片截图](docs/sample.png)

## 如何使用
1. 选择这个 Flow 新建项目，填入……
2. 确认分镜 / 配音……
3. 制作完成后在编辑页预览、调整并导出

## 注意事项
- 大概耗时与花费、不支持的内容、已知限制
```

限制与约定：

- 正文不超过 1 MB。支持 markdown 与安全的 HTML；脚本、样式和内联 `style` 会被去掉。
- 图片、视频、音频只显示绝对 `https` 地址。写 Flow 目录内文件的相对路径时，hs 发布前把它上传到花生的公共附件桶并替换成 https 地址（图片 PNG/JPG/GIF/WebP 不超过 10 MB，视频 MP4/WebM/MOV 不超过 200 MB，音频 MP3/M4A 不超过 50 MB），源码里的文件不改。截图、样片建议放在 `docs/` 等不进包的目录。
- 写给使用者看：说清要提供什么、能得到什么、要多久、大概花多少花生米、不支持什么。不要写安装、调试、源码结构之类的开发内容，那些属于 `README.md`。
- 仍可用 `--field description=@a.md`、`--field usage=@b.md` 单独设置某一块，但不能和 `--description` 同时用。

`hs flow pack` 先执行根目录 `flow.pack.json` 的 `build`，再按 `files`/`exclude` 选出发布内容，打成 zip（不含 `.git`、hs 的 `.flow/` 状态与容器里的开发依赖），最后按解压出的包检查插件规范，默认写到 `.flow/pack/`。没写 `flow.pack.json` 时继续用根目录 `.flowpackignore`；再没有就整目录。`.claude-plugin/plugin.json` 和 `.mcp.json` 始终保留。新增凭据、本地数据或大文件时同步更新清单。包里不能有符号链接，不能带未获授权的字体。大包由 Studio 签名后直传 BOSS，大小以服务端配置为准。旧 Runtime 仍可能在 20 MiB 处拒绝打包，更新 CLI 后请在已有项目运行 `hs flow upgrade`。`peanut.assets` 已不再生效。

发布须用户任务授权及对应账号权限；审核通过即创建或更新公开版本。`publish` 自己重新执行构建与打包，不接收之前 pack 的 ZIP 参数。检查包内没有凭据、业务项目文件和用户数据；发布超时先用原工程 `flow publish --resume` 对账，不重复创建。最终用新发布版本做一次云端项目验证；涉及付费制作或导出，遵守用户任务范围。

## 9. 交给编程 Agent 的任务

安装 hs 开发插件后，可直接说：

> 帮我开发一个根据文案制作讲解视频的 Flow。先读取 flow-development skill、当前工程的 SDK 开发手册和类型声明，确认版本与支持能力。先说明业务数据和工具设计，再在指定目录实现。用 hs 管理开发会话，在容器中检查，给我网页验证地址，完成后打包；先不要发布。任何未实测的步骤请明确说明。

编程 Agent 使用自己的文件工具改源码；hs MCP 管理 init/dev/shell/pack 等运行操作。不要把开发你的 Flow 的 Agent，与 Flow 上线后为用户制作视频的 Agent 混为一谈。登录和必要的网页授权由用户本人完成。

交付前让编程 Agent 按第 8 节写好 `DESCRIPTION.md`（删掉模板标记，`hs flow pack` 没有详情页相关警告）。交付时应给出源码位置、实际 SDK/Runtime 版本、做过的检查、网页/session 或打包路径、未验证项。不要仅凭一条“构建成功”声称完整工作流可用。
