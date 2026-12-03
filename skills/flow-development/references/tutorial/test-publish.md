# 验收、打包、发布与使用

[教程目录](../tutorial.md)

源码检查证明程序可以构建；网页和云端验收证明用户能完成创作。两者都要做。

## 1. 本地验收一个真实短片

先确认 dev 运行的是最新代码：改过源码就停掉 dev，再用原项目重启。在 dev 打印的 shell 中运行以下命令。默认工程没有 `test` 脚本；自己加入了测试才执行相应脚本。

```sh
bun run typecheck
bun run build
```

保持 dev 终端运行，在它给出的 Web 链接里验证：

| 动作 | 验收结果 |
| --- | --- |
| 用一段短文创建作品 | 创作使用这段文案，出现当前 Flow 的工具和卡片 |
| 制作进行中 | 确认分镜后页面立刻进入编辑页，pending 分镜可见，已完成画面逐步替换占位 |
| 确认分镜，完成制作 | 有真实配音和画面，播放器能从头播到尾 |
| 检查字幕与章节 | 左侧文稿、章节定位与成片时间对齐；导出字幕另外验收 |
| 拖动进度条 | 能定位，不长期停在加载中 |
| 修改标题或业务参数 | 项目文件、GUI、快照一致，保留已生成内容 |
| 卡片刷新、重复点击、过期提交 | 持久化可恢复，错误可理解，不重复生产 |
| 使用导出按钮 | 下载 MP4 后检查画面、声音、时长和字幕 |
| Ctrl-C，再用 `--project-data <原Project路径>` 启动 | 已有作品可打开和继续编辑 |

制作会消耗账号积分，先用两三句话的小样确认流程，再测试长稿。测试失败时保存版本、报错、日志路径和复现步骤；不要把“工具返回成功”当作“播放器已验证”。

## 2. 检查发布包

回到 dev 终端按 Ctrl-C，等待 `Flow dev stopped`。这个 Flow 还有别的 dev 在运行时，pack 和 publish 会以 `FLOW_BUSY` 拒绝，并给出占用它的会话 ID。在 **Flow 源码目录** 执行：

```sh
hs flow pack
```

pack 在源码的一份私有副本里执行 `flow.pack.json` 的 `build`，按 `files` 和 `exclude` 挑出文件打成 ZIP，再解压检查插件配置。完成时终端显示 `Flow packaged`、归档路径（默认 `.flow/pack/<name>-<version>.zip`）、体积和 Runtime 版本；`--json` 结果的 `files` 列出包内文件，`findings` 列出检查发现的问题，人读输出也会逐条列出。hs 还按 SDK 规范预查 `plugin.json` 的 `peanut.sandbox`：不是对象或字段不是数字时报错（publish 在打包前就拒绝，免得上传后才被机审以 `sandbox_invalid` 驳回），超出 1–16 核、1024–32768 MB 时提示会被夹到边界；云端不支持的 CPU 与内存组合仍要到机审才知道。可以用 `--out <文件.zip>` 指定输出位置。

打开归档检查至少有 `.claude-plugin/plugin.json`、`.mcp.json`、agent / skill 文件，以及 `.mcp.json` 指向的 `dist/*.js`。字体、模板等运行时要读的资源也必须在包里。`.mcp.json` 或 hook 引用的文件不在包里时 pack 直接失败。pack 不启动 server，server 能否跑起来要靠 dev 验证。

发布规则写在工程根目录的 `flow.pack.json`。`files` 是白名单，`exclude` 在其后排除。保留工程现有的 `build` 和 `files`，需要时加上 `exclude`：

```json
{
  "exclude": [".env", ".env.*", "!.env.example", "*.log", "coverage/"]
}
```

`.git`、`.flow`、`node_modules`、`flow.pack.json`、`flow.runtime.json` 总不进包；`.claude-plugin/plugin.json` 和 `.mcp.json` 总会进包。包里不能有符号链接。旧工程没有 `flow.pack.json` 时 hs 才读 `.flowpackignore`；运行 `hs flow upgrade` 会把它转成 `flow.pack.json`。

项目运行数据默认在源码目录之外；如果自己把录音、调试产物或私人数据放进源码目录，确认它们不在 `files` 的选择范围内。不要粗暴排除整个 `assets` 或 `skills`，那可能正是运行所需的内容。

## 3. 发布第一个 Flow

发布和管理需要平台为你的账号开通 Flow Studio 权限，且只能修改自己的 Flow。没有权限时命令以 `FLOW_PERMISSION_REQUIRED` 停下；能浏览公共 Flow 不代表能发布。先确认当前登录身份和可填的展示字段：

```sh
hs auth status
hs flow fields
```

`flow fields` 列出演示视频、预估等展示字段的 key、类型和限制。云端沙箱规格写在 `.claude-plugin/plugin.json` 的 `peanut.sandbox`（如 `{"cpu": 2, "memoryMB": 4096}`，不写为 4 核 8 GB），机审时采用；`hs flow specs` 只列出平台规格供参考，publish 不接受规格参数。

首次发布必须提供封面，可以是 http(s) 图片 URL，也可以是本机 5 MB 以内的 JPG / PNG，hs 会上传：

```sh
hs flow publish --name "一分钟科普" --summary "输入短文，确认分镜，制作配音科普视频" --cover ./cover.png --changelog "首个可用版本"
```

- 显示名 1–10 个字符。不给 `--name` 时用 `plugin.json` 的 `name`，超过 10 个字符会被拒绝。
- 简介最多 200 个字符，不给时用 `plugin.json` 的 `description`。更新说明最多 512 个字符。
- 展示字段用可重复的 `--field <key>=<value>`，key 和格式来自 `hs flow fields`：文本可以写 `@文件`，范围写成 `3-5`，视频列表用逗号分隔 URL 或本机 MP4（每个不超过 20 MB）。
- **发布前写好 `DESCRIPTION.md`。** 它就是花生技能详情页上的「技能描述」和「如何使用」，使用者靠它挑选 Flow；没有它，详情页只剩封面和一句简介。首次 publish 会自动带上源码根目录的 `DESCRIPTION.md`（也可以 `--description <文件>` 指定）；文件缺失时 hs 在上传前提醒。`README.md` 是开发说明，不会上详情页。

### 详情页说明 DESCRIPTION.md

`hs flow init` 已在根目录生成模板，第一行是 `<!-- hs:description-template -->` 标记。按模板把内容改成你的 Flow，然后删掉这行标记。`hs flow pack` 会在文件缺失、仍是模板、没有「如何使用」段、超过 1 MB 或引用了详情页显示不了的媒体时给出警告；看到这些警告就先改好再发布。

- 第一个标题含「如何使用」「使用方法」「Usage」「How to use」的位置之前是「技能描述」，之后是「如何使用」；这行标题本身不显示。与网页上传 markdown 的拆分规则一致。
- 建议包含：一句话说明；能做什么（输入、产出的画幅/时长/风格、是否有配音字幕、适合谁）；效果展示；`## 如何使用` 写用户实际要做的几步；注意事项（耗时、花费、不支持的内容）。
- 图片、视频只显示 https 地址。写本目录里文件的相对路径（如 `![样片](docs/sample.png)`）时，hs 发布前上传并替换成 https 地址，源码文件不改。截图建议放 `docs/` 这类不进包的目录。
- 完整规格：`hs help flow-description`，或 [SDK 作者手册](../sdk/DEVELOPMENT.md) 第 8 节「详情页说明」。

`publish` 会按当前源码重新打包，不接收前一步的 ZIP 作参数。之后它上传、登记 Flow、提交版本，然后等机审结果，最多约 2 分钟。结果有三种：

| 终端显示 | 含义 | 下一步 |
| --- | --- | --- |
| `Flow published` · Live | 机审通过，已在花生网站上线（JSON 中 `live_on_website: true`） | 用返回的 Flow ID 核对 |
| `Flow approved` · Waiting for an operator to list it | 机审通过，正式网站要等运营上架（`awaiting_listing: true`、`live_on_website: false`） | 等运营上架，无需再发布；上架前用 `hs flow dev` 验证 |
| `Still in review` | 2 分钟内没出结果（`status: "reviewing"`） | 稍后运行 `hs flow publish --resume` |

`--resume` 只跟进已经提交的那个版本，不重新打包、不再上传。成功结果带 `flow_id`、`version_id`、`version_code`、包校验值 `sha256` 和回执路径，把这些记到自己的发布记录里。

```sh
hs flow ls --mine
hs flow show <返回的flow_id>
```

机审通过后版本先在内部测试环境生效，正式网站的上架由运营操作。hs 的人读输出和 Status 列只描述你当前使用的花生网站：JSON 的 `status: "published"` 表示机审通过，`live_on_website` 才表示这个网站上已经能用。

`ls --mine` 列出你的所有 Flow，Status 列显示 `In review`、`Awaiting listing`、`Live`、`Live · update pending`（已上线的是旧版本，新版本等运营上架）、`Rejected` 等状态；JSON 每行带同样的 `listing_status`。公共列表与详情显示作者昵称，作者身份来自登录账号。

审核没通过时按错误码处理：

| 错误码 | 含义与处理 |
| --- | --- |
| `FLOW_REVIEW_REJECTED` | 机审驳回，`review_reason` 原样给出服务端理由。修好包后再次 `hs flow publish` |
| `FLOW_REVIEW_FAILED` | 平台审核异常，不是包的问题。联系花生运营，确认修复后再发布 |
| `FLOW_REVIEW_IN_PROGRESS` | 这个 Flow 还有一个版本在审，同一时间只审一个，什么都没上传。先 `hs flow publish --resume`，审完再发布 |
| `FLOW_UNSHELVED` | 版本通过了，但运营把 Flow 下架了。联系运营，重新发布没有用 |
| `FLOW_PUBLISH_UNCERTAIN` | 远端写入可能已经成功。保留源码目录，运行 `hs flow publish --resume` 核对，不要先重新发布、改名或删除回执 |

## 4. 验证别人怎么使用

开发终端可以关闭。状态是 Live（`live_on_website: true`）之后，打开花生网站，在工作流入口选择刚发布的 Flow，新建一个云端项目，再走一遍输入、卡片确认、播放、编辑和导出。这次运行的是已上传的包，不依赖本机源码或磁盘。显示 `Awaiting listing` 时，这个网站上还没有它，连你自己也不能用它建项目：`hs make --flow <flow_id>` 和 `hs project create --flow <flow_id>` 报 `FLOW_NOT_LISTED`，什么都不创建。这段时间继续用 `hs flow dev` 验证，等运营上架、状态变成 Live 再以使用者身份验证；`Live · update pending` 时网站上跑的仍是上一个版本。`hs flow show <flow_id>` 在上架前也能显示你自己的 Flow 和它的状态。

命令行可以浏览、选择并创建：

```sh
hs flow ls --search 科普
hs flow show <flow_id>
hs project create --flow <flow_id> --script "请制作一个介绍雷电的小视频"
```

保留返回的云端项目 ID 和网页 URL。需要继续聊天时使用真实项目 ID：

```sh
hs chat send "请把标题改为为什么先看到闪电" --pid <云端项目ID>
```

要让 CLI 推进视频制作并下载文件，可用：

```sh
hs make --flow <flow_id> --script "请制作一个介绍雷电的小视频" --out ./science.mp4
```

`make` 会推进制作并可能自动确认、消耗积分；它替你回答花生的标准问题，但不替你回答 Flow 自己的卡片或提问。Flow 一轮结束时停在自定义卡片上等输入（例如默认模板的分镜卡片），`make` 以退出码 5、`FLOW_INPUT_REQUIRED` 停下，终端原样引用 Flow 最后一段话（JSON 在 `status.last_message`）。在项目网页的卡片上处理，或运行输出的 `hs chat send --pid <pid> "<你的回复>"`，然后再运行输出的 `hs make --pid <pid> ...` 跟进成片；没回复就重跑 make 只会立刻再停一次。继续已有项目必须用返回的 `--pid`，不要重新运行不带 pid 的创建命令，否则会再建一个项目。运行细节见 `hs help make`。

## 5. 修改和继续发布

改源码、完成本地验收，再在同一目录执行 `hs flow publish --changelog "说明用户能看到的变化"`。建议同时把 `plugin.json` 的 `version` 加一，方便区分。工程记得它绑定的 Flow，会给它新增一个版本；绑定后再带 `--name`、`--summary`、`--cover` 或 `--field` 会被拒绝，展示资料改用 `flow edit`。换电脑或重新获取源码后，先 `hs flow ls --mine` 查明 Flow ID，再用 `hs flow publish --id <flow_id>` 发布，避免另建一个同名 Flow。绑定记录在 hs 的数据目录（`~/.hs` 下按工程区分），不在源码里。

绑定的 Flow 被 `hs flow rm <flow_id>` 删除后，普通 publish 以 `FLOW_ARCHIVED` 停下。要把这份源码发布成一个新 Flow，带上新 Flow 的展示资料运行 `hs flow publish --name <名称> --summary <简介> --cover <封面>`：hs 把旧绑定挪到一旁并新建 Flow。要发到你已有的另一个 Flow，用 `--id <flow_id>`。

新版本的运行规格同样取自 `peanut.sandbox`。云端项目创建时绑定当时的 Flow 版本，因此每次发布后用一个新云端项目验证，不要用已打开的旧项目推断新版是否生效。

修改展示资料：

```sh
hs flow edit <flow_id> --summary "新的简介"
```

更新详情页（技能描述 / 如何使用）：

```sh
hs flow edit <flow_id> --description DESCRIPTION.md
```

已发布但详情页还空着的 Flow，用这条命令补上；之后每次 `hs flow publish`，如果线上详情页仍为空，输出会给出这条命令。`--name`、`--cover`、`--field` 修改其他资料；封面只能替换，不能清空；`--field <key>=` 留空表示清除该字段。edit 会提交一个只含展示内容的版本，经过同样的机审，结果和 publish 一样是已上线、等运营上架或仍在审核；生效前对外仍显示原内容。这个版本也占一个版本号（`Version N` 加一），包内容不变，所以 `Version` 与 `plugin.json` 的 `version` 不会一一对应；输出会写明这是只改内容的版本。

删除：

```sh
hs flow rm <flow_id>
```

`rm` 永久删除这个 Flow，不能恢复，也不能再给它发新版本；只在确定不再需要时使用。删除后用 `hs flow ls --mine --state deleted` 查看已删除的 Flow。

发布完成应留一份简短记录：源码提交、SDK / Runtime 版本、Flow ID 与版本号、验证用的项目 URL、播放与导出结果，以及未测试的范围。这样其他人才能复现这次交付。
