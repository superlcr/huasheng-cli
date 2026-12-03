# hs CLI 使用指南

**简体中文** · [English](cli.md)

本页适合直接运行 `hs` 命令的人。第一次安装、登录以及 AI 客户端接入见[主 README](../README.zh.md)；
`--json`、退出码与批量任务见[脚本与自动化](automation.zh.md)。

下面每条命令都接受 `--json`。`hs help` 展示主流程和命令分区；`hs help commands` 是完整索引，
标出每条命令是否只用于标准视频、是否会花钱。`hs help <命令>` 查看一组命令的参考；`hs help make`
面向日常使用，`hs help make-advanced` 包含止损、恢复、JSON 输出和错误说明。
参数只属于明确支持它的命令和动作。不认识、不适用、缺值或类型错误的参数会在执行前报错，什么都不会运行。

终端程序的进度文案统一使用英文：正常进度使用默认文字色，成功用绿色，警告用黄色，失败用红色。创建项目和保存文件各显示一次，常规自动回答只显示摘要；需要处理时才展示恢复命令。`--json` 保留完整详情和操作数据。

## 命令的写法

- **操作对象直接写在命令后面。** `hs clip edit 3 --text "..."`、`hs project show <pid>`、
  `hs history goto 2`、`hs task wait export:<task_id>`。分镜用位置或 9 位 clip id 指定（见 `hs help ids`）。
- **所属视频用 `--pid`。** 跑一次 `hs use <pid>` 之后就可以省掉 `--pid`；显式给出的 `--pid` 总是优先。
  例外是 `hs make`：不带 `--pid` 时它新建一个视频。
- **花钱的命令都接受 `--estimate`。** 只报价，什么都不改。实际花了多少看 `hs account bill`。
- **耗时的工作是任务（task）。** 命令返回后花生还会继续做的工作，会打印一个 `task`，例如
  `export:<task_id>` 或 `op:<id>`。`hs task ls`、`hs task wait <task>`、`hs task stop <task>` 对各类任务通用。
- **标准编辑器的命令**（分镜方案、分镜、MG 动画、风格、历史版本、AI 分镜视频）只用于花生标准
  编辑器做的视频。Flow 视频会在改动前以 `STANDARD_PROJECT_ONLY` 拒绝。`hs publish` 两种视频都能用（见下文）。

## 最快的一条:一句命令

```bash
hs make --script "杭州西湖的三个冷知识" --out ./out.mp4
```

`hs make` 把整条流程替你跑完：回答 AI 导演的提问、确认分镜方案、等待成片、下载文件。

```bash
hs make --script @script.txt --out ./video.mp4        # 文稿从文件读
hs make --audio ./口播.m4a --out ./video.mp4          # 用自己录的口播做旁白
hs make --script "三十秒讲清宋代点茶" --mode mg        # 走动画，不走实拍素材
hs make --pid 123456789012345 --mode auto             # 从上次停下的地方接着做
```

`--mode` 决定怎么做：`clip` 用实拍素材剪，`mg` 配动画，`auto`（默认）交给花生判断。

**`hs make` 会替你确认分镜方案，那一步要花积分。** 「一条命令」就是这个意思；它会打印出
这次确认花了多少。想在扣费之前先看方案和报价，走下面的分步做法。`make` 中途停在任何地方，
都会打印出从这里接着走的那条完整命令。照抄那一行，别重跑你最初那条，否则会再建一个视频。

可选项目语言：`hs project create` 和新建视频的 `hs make --script "..."`、`hs make --audio <文件>`
支持 `--locale en-US` 或 `--locale zh-CN`。`en-US` 做英文视频，省略时做中文视频。
`hs make --pid <pid>` 沿用视频已有的语言，不接受 `--locale`。

## 一步一步来

`hs make` 就是把下面这些步骤跑成一个循环。想先读分镜、改口播、调整观感再付钱，就自己走。

**1. 登录一次。** CLI 和所有 AI 客户端共用 `~/.hs/credentials.json`。

```bash
hs auth login
hs account          # 能看到积分余额就说明登录成功了
```

**2. 建项目并记住它。** `hs use` 存下项目 id，后面每条命令都可以省掉 `--pid`。

```bash
hs project create --script "杭州西湖的三个冷知识"
hs project create --audio ./口播.m4a                   # 音频模式；有逐字稿再加 --transcript @逐字稿.txt
hs use 123456789012345
```

**3. 等它来找你。** 花生自己规划，遇到要你拿主意才停。`hs wait` 会一直等到那一刻。

```bash
hs wait                        # 在 PAUSED / PLAN_READY / READY / FAILED 返回
hs chat answer "轻快一点，节奏快些"
```

`hs chat send` 可以随时提要求，不必等它问。说“这个”“这里”时，用 `--clip 3` 或
`--animation 2` 把当前分镜或 MG 动画一并传给花生；两个都不加就是针对整个项目。
`hs chat history` 看之前都说过什么。

```bash
hs chat send --clip 3 "给这段口播换一个更平静的画面"
hs chat send --animation 2 "把这个 MG 动画讲得更精炼"
```

**4. 付钱之前先读分镜和报价。**

```bash
hs plan confirm --estimate     # 要做成什么样，以及要花多少；什么都不确认
hs plan confirm                # 花积分，开始成片，并说出花了多少
```

**5. 逐个分镜调整。** 成片是一镜一镜渲的，任何一镜都能返工。

```bash
hs clip ls                                   # 每一镜的时长、画面、口播首行
hs clip show 3                               # 这一镜的完整口播和当前画面
hs clip edit 3 --text "换一句口播"
hs clip split 3 --at 2                       # 在第 2 行之后把这一镜拆开
hs clip candidates 3                         # 这一镜还有哪些画面可选
hs clip pick 3 --candidate 2
```

**6. 定观感与声音。** 不带参数跑 `hs style` 看全部；只给项名，它会告诉你这一项能填什么。

```bash
hs style                                     # 所有项和当前值
hs style bgm                                 # 这一项能填什么
hs style aspect 9:16
hs style subtitle-size 42
```

**7. 交付。**

```bash
hs export --out ./out.mp4                    # 下载成片
hs publish --title "西湖冷知识"               # 看 --submit 会投出去的整份稿件；什么都不投
hs publish --submit --title "西湖冷知识"      # 投稿到 B 站；这一步是公开的
```

`hs publish --submit` 是唯一会让内容变公开的命令。

## 项目状态

```text
create → PLANNING
       → PAUSED       等你回答                    → hs chat answer
       → PLANNING
       → PLAN_READY   等你确认                    → hs plan confirm
       → PRODUCING
       → READY        可以导出或投稿了
```

| 状态 | 含义 | 该做什么 |
| :--- | :--- | :--- |
| `QUEUED` | 在排队 | `hs fast on --estimate` 看优先处理的价钱；`hs fast on` 切过去 |
| `PLANNING` | 花生正在想或正在做 | 等 |
| `PAUSED` | **它问了你一个问题** | `hs chat answer "…"`；若问的是「要不要照此方案开始制作」，用 `hs plan confirm` |
| `PLAN_READY` | 分镜方案好了，此时还没扣过任何积分 | `hs plan confirm --estimate`，然后 `hs plan confirm` |
| `PRODUCING` | 正在一镜一镜渲染 | 等，或者先改已经好了的那几镜 |
| `READY` | 做完了 | `hs export` 或 `hs publish` |
| `FAILED` | 出错了 | `hs project show` 的 `reason` 会说明原因 |

`hs wait` 会停在 `PAUSED`、`PLAN_READY`、`READY`、`FAILED` 四个状态。`hs project show` 和 `hs wait`
还会返回 `next_actions`，直接告诉你从当前位置能做什么；其他命令只有在有一条能照抄运行的命令时，
才会在 `--json` 输出里带 `next_command`。各阶段的说明见 `hs help stages`。

## 命令参考

命令分五个区，与 `hs help` 一致。下面凡是要 `--pid` 的，跑过一次 `hs use <pid>` 之后都可以省掉。
标 **花钱** 的命令可能花积分、公开发布、永久删除或替换 hs；`hs help commands` 标的是同一批。

### 做视频

| 命令 | 作用 |
| :--- | :--- |
| `hs make --script <文本\|@文件> [--out <文件>]` | 文稿或录音进去，成片出来；见上面的快速开始。**花钱** |
| `hs make … [--deadline <秒>] [--stall-timeout <秒>]` | `--deadline` 限制整条命令的总时长（默认不限）。`--stall-timeout` 在这么久看不到任何变化时停下（默认 1800；`0` = 永不；实时进度事件能延长它，但从上次可见变化算起最多到 3 倍；一轮修复没有完成任何分镜又失败不算变化；排队、等空位的时间不计入）。两种停下都退出码 `5` 并给出续跑命令 |
| `hs project create --script <文本\|@文件>` | 建一个视频，打印它的 `pid`。免费；加 `--fast` 会按优先处理计费 |
| `hs project create --audio <文件\|地址> [--transcript <文本\|@文件>]` | 音频模式：用自己录的口播（本机文件或公网地址）代替 `--script`。逐字稿可选，不给就由花生自己转写。上传由 `hs` 完成 |
| `hs project ls [--limit 20]` | 最近的项目 |
| `hs project show [<pid>]` | 状态、设置，以及下一步能做什么 |
| `hs project rm <pid>` | 立刻删掉一个视频，不可恢复。**花钱** |
| `hs use <pid>` / `hs use` / `hs use --clear` | 记住、查看、清除当前项目 |
| `hs wait [--deadline <秒>]` | 默认等到需要决策、完成或失败；到期时，若已成功读取到尚未完成的状态，返回 `timed_out: true`、`still_running: true`，退出码 0；查询失败仍报错 |
| `hs chat answer <回答\|@文件>` | 回答它正在等的问题；一题一个答案，同一条命令答完 |
| `hs chat answer --video-generation @generation.json` | 填写待答的 AI 视频表单；这会提交付费生成。**花钱** |
| `hs chat send [--clip <#> \| --animation <#>] [--attach <id\|文件\|地址>] <消息\|@文件>` | 随时提要求，也可明确指向一项。`--attach`（可重复；标准版视频最多 8 个，Flow 视频最多 100 个）递文件给它：标准版视频递素材库里的素材（给文件或地址会先加进素材库，和 `hs material add` 一样计费）；Flow 视频和网页一样随消息直传，单个最大 2 GB，不进素材库、不计费。`--deadline` 限制整条命令，包括上传和等待任务空位 |
| `hs chat answer <回答...> --attach <文件\|地址\|id>` | Flow 视频：回答时一并发文件，传法同上 |
| `hs chat queue` / `hs chat queue <item> --text "…" \| --remove \| --steer` | Flow 视频：列出花生忙时排队等着的消息；改写一条纯文字消息、撤回一条，或把一条交给正在进行的回复 |
| `hs chat retry` | 让排队超时的视频重新排队；占用一个当天的新建名额 |
| `hs chat history [--limit 20] [--before <run_id>]` | 之前说过什么；`--before` 往前翻页。Flow 视频还写明每轮回复由谁发起（你、排队的消息、后台任务回报、平台说明）、怎么结束，每个问题和选项，被拒的命令和被拒的成片更新 |
| `hs chat watch [--live] [--deadline <秒>]` | 实时跟着看它在做什么；Flow 视频会一直跟到整个会话空闲 |
| `hs task ls` | 这个视频还在进行的工作：导出、AI 视频生成、分镜与音色改动、当前这一轮、Flow 后台任务 |
| `hs task wait <task> [--deadline <秒>]` | 只读：等某一个任务，`<task>` 照抄命令输出的 `task` 值 |
| `hs task stop <task>` / `hs task stop --all` | 停掉一个任务，或全部 Flow 后台任务。`run:<id>` 只停正在进行的回复 |
| `hs task background flow:<task_id>` | Flow 视频：回复不再等这个前台任务，接着往下做；任务继续在后台跑，结束后回报 |
| `hs view ls` | Flow 视频：Flow 在项目页开过的卡片（规划书、选图卡、审片卡等）及其数据 |
| `hs view rpc --view <view_id> --body <json\|@文件>` | Flow 视频：给自己渲染卡片的宿主读卡片的模板和工具清单（只读的 JSON-RPC） |
| `hs view call --view <view_id> --name <工具> [--args <json>] [--call-id <id>]` | Flow 视频：宿主在用户点卡片时调卡片的工具，可能扣米或改项目。**花钱**；AI 不要替用户点卡片 |
| `hs film show` | Flow 视频：成片的时间线（各轨道的画面和声音），给自己做预览播放器的宿主用。部分地址是签名地址，约 48 小时过期，过期后重新读一次 |
| `hs chat send --source-view <view_id> [--app-context <json>] <消息>` | Flow 视频：卡片替用户发消息（同网页卡片发的消息），可附卡片的上下文 |
| `hs export [--out <文件>] [--deadline <秒>] [--watermark] [--ai-mark \| --no-ai-mark]` | 等待渲染并下载，默认不限总时长 |
| `hs export --no-wait [--out <文件>]` | 提交后立即返回任务，暂不下载；`--out` 保留在续跑命令中 |
| `hs export --task <task_id> [--out <文件>]` | 接着等已经开始的导出，完成后下载 |
| `hs publish [--title …] [--tag …] [--cover …] [--ai-label on\|off] [--set source=…]` | 先导出，再给出投稿页链接和 `--submit` 会投出去的整份稿件。`--ai-label` 设 B 站的「AI 生成内容」声明（只有克隆音色的视频能改），转载必须给 `source` |
| `hs publish --submit [--title …] [--tag …] [--cover …]` | 投稿到 B 站。**这一步会公开，且不可撤销。花钱** |
| `hs fast` | 排队要等多久，以及优先处理的价钱 |
| `hs fast on [--estimate]` / `hs fast off` | 切到优先处理，或切回。已排上队之后 `on` 是单向的，并按优先处理计费。`on` **花钱** |

### 标准编辑器

这些命令只用于标准视频。

| 命令 | 作用 |
| :--- | :--- |
| `hs plan show` | 分镜方案；还没有方案时给出书面需求 |
| `hs plan confirm [--estimate] [--deadline <秒>]` | 确认方案。**花积分，且不可撤销。** `--estimate` 展示方案和报价，什么都不确认。`--deadline` 包含等待任务空位及确认后的继续执行 |
| `hs clip ls` | 每一镜：时长、画面、口播首行 |
| `hs clip show <clip>` | 这一镜的全文 |
| `hs clip edit <clip> --text "…"` | 改口播（之前标好的读音跟着词走，不会丢） |
| `hs clip edit <clip> --say "词=读音"` | 告诉旁白某个词怎么读（可重复；`--say -` 全部去掉） |
| `hs clip add --text "…" [--after <clip> \| --before <clip>]` | 插一镜 |
| `hs clip rm <clip>` | 删一镜 |
| `hs clip split <clip> --at <行号>` | 在某一行之后拆开 |
| `hs clip merge <clip> --into <clip>` | 把相邻的两镜并成一镜 |
| `hs clip retry <clip>` | 重做失败的那一镜 |
| `hs clip dub <clip> [--text "…"]` | 单独重录这一镜的配音；`--text` 只重录改动的字词 |
| `hs clip dub <clip> --undo` | 换回上一次的录音 |
| `hs clip candidates <clip> [--from similar --like <uuid>] [--captions]` | 这一镜还有哪些画面可选；`--captions` 带上每段画面的内容描述 |
| `hs clip pick <clip> --candidate <#\|uuid>` | 换成其中一个 |
| `hs clip pick <clip> --file <mp4\|mov\|jpg\|png\|地址\|id> [--start <秒>] [--crop x,y,w,h]` | 改用你自己的画面。免费；`--start` 指定从文件第几秒开始 |
| `hs clip srt [--out <文件>]` | 导出 SRT 字幕 |
| `hs mg ls` / `hs mg show <animation>` / `hs mg hide <animation>` | 列出、显示或隐藏 MG 动画 |
| `hs mg rm <animation>` | 彻底删掉一条动画。**花钱** |
| `hs mg add --clip <#> ["想要的内容"]` / `hs mg edit <animation> "要改什么"` | 请花生新加或修改一段动画。它们是对话里的请求（等同 `hs chat send --clip <#>` 或 `--animation <#>`），之后用 `hs wait` 跟进 |
| `hs style [<setting> [<value>]]` | 查看或修改观感与声音；见下文 |
| `hs history ls` | 编辑记录，以及可以回到的历史版本 |
| `hs history show <version>` | 只看某个历史版本，不跳过去 |
| `hs history undo` / `hs history redo` | 撤销或重做一步编辑 |
| `hs history goto <version>` | 回到你某一条指令执行完之后 |
| `hs video models` | AI 视频模型及价格 |
| `hs video generate --clip <#> --spec <json\|@文件> [--estimate]` | 为一个分镜生成 AI 视频；`--estimate` 只估价，什么都不提交。**花钱** |

分镜改动（`edit`、`add`、`rm`、`split`、`merge`、`pick`、`retry`）默认等到修改生效。`--no-wait`
在花生接受后返回一个任务 `op:<id>`，之后用 `hs task wait op:<id>` 确认。`applied: false` 不是失败，
而是改动仍在进行。

#### 风格

`hs style` 设置视频的观感与声音。只给项名不给值时，它会告诉你这一项能填什么；声音和音乐还会替你拉一份当前列表。

| 设置项 | 可填 |
| :--- | :--- |
| `aspect` | `16:9` 或 `9:16` |
| `portrait-style` | 竖屏版怎么包装画面：`frame` / `blur` |
| `voice` | 旁白音色，填 id 或名字（`hs voice ls` 列出全部）。开始生产前免费，之后见下 |
| `speed` | 语速，1.0 到 2.0 |
| `name` | 这个视频叫什么 |
| `subtitle` | on / off |
| `subtitle-size` | 22 / 32 / 42 / 54（预设会连描边一起设好） |
| `subtitle-color` | `#字色/#描边色`，或预设名 |
| `subtitle-outline` | 描边粗细，1 到 200 |
| `bgm` | 曲名、id，或 `off` |
| `bgm-volume` | 1 到 100；要静音请用 `bgm off` |
| `voice-volume` | 0 到 100 |
| `auto-dub` | 改完口播是否自动重录：on / off |
| `sync` | 改完口播是否重新找画面：on / off |

**开始生产之后换音色**会把每个分镜重新配音、整片重新渲染，按字数扣花生米。
已扣花生米不退；完成后若有对应的历史版本，可以撤销修改，先用 `hs history ls` 检查。
`hs style voice <id> --estimate` 只报价、什么都不改。不带 `--estimate` 就真换，并一直等到所有分镜换完。
`--no-wait` 立刻返回它的任务，之后用 `hs task wait op:<id>` 跟进重新配音，不会重复换音色。
用你自己录音做旁白的视频没有音色可换。

```bash
hs style voice 磁性男音 --estimate      # 「约 16 花生米（283 个计费字）」，什么都没改
hs style voice 磁性男音                 # 真换，并等分镜换完
hs style voice 磁性男音 --no-wait       # 真换，回头再看
```

公共音色有 150 个左右，再加上你自己在网页上克隆的。每个都有名字和一句风格描述，
所以别翻，直接筛：

```bash
hs voice ls                  # 全部，默认音色会标出来
hs voice ls --search 温柔    # 名字、风格、id 都能匹配
hs voice ls --json           # 多给一个 preview_url，可以先听再选
```

凡是要填音色的地方，id 和名字都收；只写半个名字也行，只要它唯一命中一个音色。
命中多个时 `hs` 会把它们列出来让你按 id 挑。它不会替你猜，因为选错音色意味着整片重录。

改语速会应用到之后的预览和导出，无需重新生成分镜。
`hs style speed 1.3 --preview [--clip <#>]` 把一镜按这个语速渲染一段试听，什么都不改。

#### 历史版本

`hs history` 有两种粒度，互不混用。`undo`、`redo` 一次走一步编辑；`goto` 跳到你的某一条指令，
回到它执行完之后的状态。`show` 只看某个历史版本、不移动，所以先看再跳。`goto` 之后，原来的位置
用一次 `hs history undo` 就能回去。视频生产出来之后才有历史版本。

```bash
hs history ls
hs history show 2
hs history goto 2
hs history undo
```

#### AI 视频生成

项目就绪时，可以指定分镜和完整参数直接生成。`--spec` 接收 JSON 或 `@文件`；也可一次给齐
`--prompt`、`--model`、`--resolution`、`--ratio`、`--duration`，可选 `--materials` JSON，两种写法不能混用。
`--estimate` 接受同样的输入，指定分镜时不要求已有待答表单。

生成返回 `accepted: true, applied: false` 和一个任务 `video:<run_id>`。用 `hs task wait video:<run_id>`
跟进，不要重复执行 generate 来等待。提交回执丢失时，`hs task ls` 会从近期历史中匹配原请求，不会重发生成。

希望 Agent 先建议参数时，用 `hs chat send --clip 1 "为这一镜生成新画面"` 发起需求，
再用 `hs project show --json` 读取待答表单并回答。

```sh
hs video models --json
hs video generate --clip 2 --spec @generation.json --estimate --json
hs video generate --clip 2 --spec @generation.json --json
hs task wait video:<run_id>
hs chat answer --video-generation @generation.json
hs chat answer "取消视频生成"
```

设置文件包含 `prompt`、目录里的精确 `model` 名称、`resolution`、`ratio`、整数 `duration`（5–15 秒），
可选 `materials:[{"id":123,"type":"image"}]`。参考素材使用表单或 `hs material ls --uploads` 返回的本地素材 ID；
最多 9 图和 3 视频，参考视频合计不超过 15 秒。提交前会校验模型规格和素材真实类型、时长。
`hs video generate --estimate` 不指定分镜时估算当前表单。估算包含参考素材费用，不锁价；生成素材后续的
自动解析可能另行扣费，不包含在此估算中。与网页表单一致，参考视频先向上取整到整秒再估价；实际计费可能
使用小数秒、最后才取整总积分。不带 `--video-generation` 的普通回答用于取消或修改要求，不确认生成。
自动 `make` 会在此表单停下，等待明确参数。

### 账户

| 命令 | 作用 |
| :--- | :--- |
| `hs auth login` | 用 B 站账号在浏览器里登录 |
| `hs auth login --no-browser [--port <n>]` | 在没有浏览器的机器上登录（SSH、服务器、容器）：在任意设备上打开打印出来的地址，授权后把浏览器跳到的地址粘回来 |
| `hs auth login --code <地址\|code>` | 用另一条命令完成上面那次登录 |
| `hs auth status` | 看保存的登录态还有没有效 |
| `hs auth refresh` | 续期，不必重新登录 |
| `hs auth logout` | 清掉本地凭据 |
| `hs capabilities [--locale <语言>] --json` | 查看新建标准版能否指定分镜素材、当前环境能否用理解结果免解析导入。已有项目看 `hs project show --json` 的 `pinned_footage`。 |
| `hs account` | 积分余额，按批次列出各自的过期时间，以及会员状态 |
| `hs account bill [--pid <pid>] [--limit 20] [--type all\|in\|out]` | 积分花在哪了，带逐项拆分 |
| `hs account bill --run latest` | 这个视频的某一轮工作花了多少，逐步列出 |
| `hs material ls [--folder <id>] [--limit 20] [--status ready\|analysing\|uploaded\|failed] [--sort created\|updated] [--oldest]` | 素材库，可过滤、排序 |
| `hs material ls --uploads` | 编辑时传过的文件（花生没读过；`hs material add <id>` 把它读进素材库） |
| `hs material add <文件\|地址\|id> [--name …] [--duration …] [--folder <id>]` | 加素材：本机文件、公网地址、或编辑时传过的文件的 id。视频要先被花生读一遍才能被选用，按秒计费；图片免费。**花钱** |
| `hs material add <文件\|地址\|id> --estimate` | 同样这些文件，加进来要花多少；什么都不加 |
| `hs material rm <id>` | 永久删除素材。**花钱** |
| `hs material mkdir <名字>` | 建一个文件夹 |
| `hs material mv <id> --to <文件夹>` | 把素材移进去；`--to 0` 是顶层 |
| `hs material rename <文件夹> <新名字>` | 重命名文件夹 |
| `hs material rmdir <文件夹>` | 删掉一个空文件夹 |
| `hs pref ls` / `hs pref show <id>` | 创作偏好；它属于你，不属于某一个视频 |
| `hs pref add "名字" "内容"` / `hs pref edit <id> [--name …] [--content …]` | 保存或修改一条 |
| `hs pref rm <id>` | 永久删除一条。**花钱** |
| `hs voice ls [--search <文本>]` | 旁白音色，还没建视频时也能看 |

`hs material add`、`hs material rm`、`hs material mv` 一次可以给多个 id 或文件，最多 200 个。
建视频时用 `--material` / `--folder` 把素材推荐给花生，**不等于强制它用**。

### Flow 命令

| 命令 | 作用 |
| :--- | :--- |
| `hs flow ls [--search <文本>]` / `hs flow show <id>` | **使用：** 浏览已发布的 Flow，查看某个 Flow 的公开信息 |
| `hs flow init [<directory>]` | **开发：** 新建一个 Flow 工程 |
| `hs flow dev [--dir <flow-dir>]` | 在本机运行 Flow，连接花生网站 |
| `hs flow shell <session-id>` | 进入一个正在运行的 dev 会话的 shell |
| `hs flow pack [--dir <flow-dir>]` | 构建并检查发布包 |
| `hs flow upgrade [--check]` | 把 Flow 升到这个 hs 推荐的 SDK 与 Runtime；`--check` 只报告 |
| `hs flow publish [--dir <flow-dir>]` | 发布新版本并提交审核。**花钱**（会公开） |
| `hs flow ls --mine [--state active\|deleted\|all]` | **管理：** 自己的 Flow，包括未发布和已删除的 |
| `hs flow edit <id> --summary <文本>` | 修改已发布 Flow 的展示信息（`--name`、`--summary`、`--cover`、`--field <key>=<值>`），改动要过审核。**花钱**（会公开） |
| `hs flow rm <id>` | 永久删除 Flow。**花钱** |
| `hs flow specs` / `hs flow fields` | 运行规格，以及可以设置的额外展示字段 |

下文 [Flow](#flow) 一节逐步说明。

### 本机

| 命令 | 作用 |
| :--- | :--- |
| `hs upgrade` | 升到最新版：安装器装的会下载并校验 SHA256，npm / pnpm / bun 全局安装的交给对应的包管理器。**花钱**（会替换 hs） |
| `hs upgrade --check` | 只报告已安装版本和推荐版本 |
| `hs version` | 打印 hs 的版本（`hs --version` 效果相同） |
| `hs mcp serve` | 以 MCP server 方式运行，给 AI 客户端用；由客户端启动 |
| `hs help [<command>\|<guide>]` | 内置参考 |

## 任务

命令返回后花生还会继续做的工作就是任务。发起任务的命令都会打印它的 `task` 值（`--json` 里也有），
`hs task` 原样接收这个值：

| 任务 | 由谁发起 |
| :--- | :--- |
| `export:<task_id>` | `hs export`、`hs make --out <文件>`、`hs publish` |
| `video:<run_id>` | `hs video generate` |
| `run:<run_id>` | `hs plan confirm`、`hs chat send`、`hs chat answer`、`hs mg add`、`hs mg edit`（一轮工作） |
| `op:<id>` | hs 在本机跟踪的分镜改动、重新配音和换音色 |
| `flow:<task_id>` | Flow 视频的后台任务（子 agent、workflow、shell 命令） |

```bash
hs task ls
hs task wait export:<task_id> --deadline 60
hs task stop run:<run_id>
```

`hs task wait <task>` 只读。到 `--deadline` 时任务仍在进行是正常结果（`timed_out: true`，退出码 0）。
`needs_action: true` 表示再等也没用：运行它给出的 `next_command`。`hs task stop <task>` 在花生上取消这项工作，
不删除任何东西；已花的积分不退。已经发出的分镜改动停不下来，用 `hs history undo` 撤销。
`op:` 任务保存在本机，有效 24 小时；其他任务是花生自己的 id，在哪台机器上都能用。

## 积分与不可撤销的几步

命令做的就是动词说的那件事，包括要花积分的时候，在这里那是常态。做完会说花了多少，
不会问「你确定吗」。想先看价钱，加 `--estimate`，或者用右栏的只读命令：

| 做之前… | 先看 |
| :--- | :--- |
| `hs material add <files>` | `hs material add <files> --estimate` |
| `hs plan confirm` | `hs plan confirm --estimate` |
| `hs video generate …` | `hs video generate … --estimate` |
| `hs style voice <id>` | `hs style voice <id> --estimate` |
| `hs fast on` | `hs fast on --estimate`（与 `hs fast` 相同） |
| `hs project rm <pid>` | `hs project show <pid>` |
| `hs publish --submit` | `hs publish`（同样的参数，什么都不投） |

四步撤不回：`hs plan confirm`、排队中的 `hs fast on`、`hs project rm`、`hs publish --submit`。
其余大多数操作按花生实际做的工作量收费，事前算不出。事后 `hs account bill --run latest` 看这一轮花了多少，
`hs account` 看余额和会员状态，`hs account bill` 看积分花在哪了。

`hs` 不认识的参数一律报错，什么都不跑。

自动等待、恢复和防重复提交默认开启，无需调参。`--max-repairs` 是高级止损选项：限制自动修复次数。程序接入与兼容参数见[脚本与自动化](automation.zh.md)。

## 全局参数与环境变量

| 参数 | 含义 |
| :--- | :--- |
| `--json` | 结构化输出；见[脚本与自动化](automation.zh.md) |
| `--pid <pid>` | 指定哪个视频；跑过 `hs use <pid>` 之后可以省 |
| `--no-color` | 纯文本、不上色（`NO_COLOR` 同样有效） |
| `--cookie <session>` | 覆盖已保存的登录态，开发用 |

`HS_COOKIE`、`HS_CREDENTIALS_FILE`、`HS_STATE_FILE`、`HS_PID_REQUIRED`
可以从环境变量覆盖同样这些东西。

花生对同一个账号调用部分接口的频率有限制（例如每分钟最多新建 10 个视频）。hs 知道这些限制，
会在本机所有 hs 进程之间排队，每个请求只在一定能被接受时才发出；批量任务按账号允许的最快速度跑完，
而不是失败。`HS_RATE_LIMIT_WAIT=<秒>` 限制一条命令最多等多久（默认 900；`0` 表示不等，直接报
`RATE_LIMITED`，其中 `retry_after_ms` 说明多久后再试）。`HS_RATE_LIMITS=off` 关掉内置排队，调试用。`HS_NO_UPDATE_CHECK=1` 关掉每小时一次的新版本检查。`HS_BASE_URL=<地址>` 让 `hs upgrade`（以及安装脚本）从镜像下载安装包和 `SHA256SUMS`。每个变量的说明见 `hs help env`。

## 执行与恢复

远端业务命令统一接受 `--deadline <秒>`，默认 0 表示不限整条命令的总时长。上传、等空位、请求、轮询和
下载共用同一预算。输出为终端、管道或 `--json` 都不改变命令的行为；本地命令、`hs upgrade` 及常驻的
`hs mcp serve` 不接受此参数。

分镜改动默认等到修改生效。`--no-wait` 在提交被接受后返回一个任务；`hs task wait op:<id> --deadline 60`
在已查得仍未完成的状态时正常返回，读取失败仍是错误。

重配音会等生成并应用。中断后运行它打印的 `hs clip dub --task <op_id>`：它把原任务的录音应用完，
不会再生成一份，也不会覆盖之后改过的分镜。要丢弃生成中或已就绪的录音，运行 `hs task stop op:<id>`。
语速试听用 `hs style speed <值> --preview --clip <#> --task <id>` 继续已有任务。自有素材登记后的恢复
命令用素材 ID，保留裁剪与起点。

hs 停止等待后，导出仍在花生上继续。`hs export --task <task_id>` 接着等并下载；`hs task wait export:<task_id>`
只跟进；`hs task stop export:<task_id>` 取消。投稿准备使用已有导出任务恢复，恢复命令保留稿件参数但不自动带
`--submit`。`hs publish --submit` 成功只表示平台接收稿件，仍需审核。

## Flow

Flow 是发布到花生的可复用视频工作流，带自己的 agent、工具和编辑器接入。不传 `--flow` 时，
hs 使用上文介绍的花生标准编辑器（分镜方案、分镜、风格、投稿）。

### 用已发布的 Flow 做视频

```bash
hs flow ls
hs flow show 123
hs make --flow 123 --script "介绍宇宙的小视频" --out video.mp4
hs project create --flow 123 --script "你的需求"
```

`hs flow ls` 浏览公开发布库，`hs flow show <id>` 查看公开信息，两者都无需登录。已登录时，如果这个 ID
是你自己还没进发布库的 Flow（审核中或等待上架），`hs flow show <id>` 从你的 Flow 里读出它并显示状态。项目创建后绑定的
Flow 不变，`hs make --pid <pid>` 不能更换。

Flow 视频与标准视频的区别：

- 没有分镜方案要确认。用 `hs wait` 跟进，用 `hs chat answer` 回答提问，用 `hs chat send` 提修改。
- 一轮回复可以启动后台任务，回复结束后继续运行；任务结束前视频保持 PRODUCING。`hs task ls` 把它们
  列为 `flow:<task_id>`，同时列出正在进行的回复（`run:<run_id>`）。`hs task stop flow:<task_id>` 停一个，
  `hs task stop --all` 停掉全部后台任务，`hs task stop run:<run_id>` 只停当前这次回复。
- `hs chat send --delivery auto|queue|steer` 决定会话忙时消息怎么排入：`auto`（默认）在花生忙时排队，
  `queue` 总是排队，`steer` 并入正在进行的回复。
- `hs export` 下载成片。Flow 成片不加水印和 AI 标识，因此会拒绝 `--watermark`、`--ai-mark`。
- 对 Flow 视频运行 `hs publish`，会和网页一样导出投稿用的成片，并给出 B 站投稿页，在那里投稿。
  Flow 视频不接受 `--submit` 和 `--ai-label`。
- 标准编辑器的命令（`hs plan`、`hs clip`、`hs mg`、`hs style`、`hs history`、`hs video generate`）会在改动前以 `STANDARD_PROJECT_ONLY` 停下。

### 开发并发布自己的 Flow

```bash
hs auth login
hs flow init my-flow
cd my-flow
hs flow dev
hs flow pack
hs flow publish --cover ./cover.png
```

hs 会自动下载所需的 Flow SDK 和 Runtime。每个 Flow 在 `flow.runtime.json` 中锁定 SDK 与 Runtime，
请与 `package.json`、`bun.lock` 一起提交。升级 hs 不会改动任何 Flow：在 Flow 目录运行
`hs flow upgrade --check` 查看会变化什么，再执行 `hs flow upgrade`（先停止它的 dev 会话）。

**运行环境。** CLI、MCP 和云端 Flow 支持 macOS、Windows 和 glibc Linux x64。本机
`init`、`dev`、`pack`、`publish` 需要 hs 的私有 Linux 引擎，hs 会在 macOS 13 及以上
和启用 WSL 2 的 Windows x64 上自行准备。Intel Mac 受支持，但完整的本地 Flow 开发链路尚未在 Intel 真机上验证。无需安装 Docker Desktop、Node 或 Bun，也不修改 shell、PATH
或 Docker 配置。引擎、镜像、缓存和日志都在 `~/.hs/flow`；首次准备下载数百 MiB，之后复用缓存。每个 dev 项目的会话记录和 Runtime 复制的插件副本在
`~/.hs/flow/projects/dev-data`，插件副本在项目没有打开时由 hs 回收；占用说明与释放方法见 Flow 排障文档的「数据去哪了」。
本机开发需要桌面版 Google Chrome，不支持其他浏览器。

**init** 在当前空目录（或指定目录）生成带口播的视频示例；`--template blank` 生成最小骨架。
依赖按 Linux 安装到 Flow 的 `node_modules`；`--no-install` 推迟到首次 dev 或 pack。

**dev** 保持前台运行。它先执行 `flow.pack.json` 中可选的 `build`，冻结一份插件源码快照，启动 Runtime，
并在 Chrome 中打开花生开发页。就绪后输出会话 ID、网页 URL、插件/项目/用户目录，以及
`hs flow shell a1b2c3d4` 这样的命令；在另一个终端运行它，可执行 `bun run typecheck` 等检查。
dev 不监听文件变化：改源码或依赖（在宿主同时更新 `package.json` 和 `bun.lock`，如 `bun add --lockfile-only <包名>`；只改 `package.json` 会以 `FLOW_LOCK_OUTDATED` 停下）后重启 dev。Ctrl-C 停止会话并保留全部文件。
同一个 Flow 可以同时运行多个 dev，各有独立端口、容器和项目；只有同一个 `--project-data` 目录不能同时打开。

- `--project-data <目录>`：已有目录直接打开该项目；目录不存在（或不传）时在网页中创建。默认 `~/.hs/projects/<uuid>`。
- `--script <文案|@文件>`，可选 `--voice`、`--locale`：直接创建项目并打开；不能与已有项目目录同时使用。
- `--user-data <目录>`：用户级数据，项目间共享。默认 `~/.hs/users/<uid>`。
- `--port`、`--no-open`、`--dir <插件目录>`、`--verbose`（展开详细日志；完整日志路径总会输出）。

dev 中创建和对话消耗账号积分。Chrome 询问本地网络权限时请允许。

**pack** 在引擎中构建并校验 ZIP（`--out <文件.zip>`）。根目录的 `flow.pack.json` 声明 `build` 命令、
`files` 白名单和 `exclude` 规则；没有时沿用旧的 `.flowpackignore`。pack、publish 前先停止 dev。

**publish** 重新打包、上传并提交版本审核。hs 最多等待约两分钟：

- 审核通过：版本已上线，或等待运营上线。
- 仍在审核：返回 `reviewing`。稍后运行 `hs flow publish --resume`，它跟进已提交的版本，不再打包或上传。
- 未通过：`FLOW_REVIEW_REJECTED`，附审核原因。修改后重新发布。
- `FLOW_REVIEW_FAILED`（平台问题）与 `FLOW_UNSHELVED`（已被下架）：联系花生运营。

首次发布必须给 `--cover <地址|图片>`，可设置 `--name`、`--summary` 和可重复的 `--field <key>=<值>`
（`hs flow fields` 列出可填字段）。工程会记住绑定的 Flow；`--id <id>` 指定已有 Flow，`--changelog`
填写版本说明。响应丢失时运行 `hs flow publish --resume`，不要重复发布；若丢失的是创建响应，先用
`hs flow ls --mine` 找到新 Flow，再带 `--id` 恢复。运行规格来自 `.claude-plugin/plugin.json` 的
`peanut.sandbox`，`hs flow specs` 列出可用规格。

### 管理自己的 Flow

```bash
hs flow ls --mine
hs flow edit 123 --summary "简洁的介绍" --field est_duration=3-5
hs flow rm 123
hs flow ls --mine --state deleted
```

发布与管理需要 Flow Studio 权限，且只有作者能修改。`edit` 把展示信息改动提交审核，通过前对外仍显示原内容。
`rm` 永久删除 Flow，无法恢复。`--state active|deleted|all` 用于筛选 `hs flow ls --mine`。
完整参考见 `hs help flow`。

## 接下来看哪里

- `hs help <命令>`：单条命令的完整参考，含 JSON 结构与错误码
- `hs help commands`：全部命令，并标出只用于标准视频和会花钱的那些
- `hs help ids`：怎么指到一个视频、或指到某一镜
- `hs help json`、`hs help errors`、`hs help batch`：脚本化的完整契约
- `hs help env`：给 CI、容器与脚本用的环境变量
- [脚本与自动化](automation.zh.md)：JSON、退出码、批量控制
- [Agent 插件与 MCP](agents.zh.md)：在 AI 客户端里使用 hs
- [登录、隐私与系统要求](security.zh.md)：凭据、联网范围、支持平台
