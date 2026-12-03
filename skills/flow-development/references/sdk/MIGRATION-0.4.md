# SDK 0.4.0 迁移说明

0.4.0 是项目数据协议的破坏性升级。配套本地 Runtime 为 0.2.0-preview.1；不要只替换 npm 包或只替换镜像。旧 0.3.0 工程可保留原镜像继续使用；创建新工程迁移源代码后再验证，不要删除旧工程或数据。

| 0.3.0 | 0.4.0 |
| --- | --- |
| `serveHuashengGui` / `HuashengGui` | `serveFlowProject` / `FlowProjectProvider` |
| `getMTProject` | `getSnapshot(): Promise<ProjectSnapshot \| null>` |
| `notifyMTProjectUpdated` | `notifyFlowProjectUpdated` |
| GUI edits | 实现 `onProjectRename({ name })`；其余方法只以 `PROJECT_METHODS` 为准 |

项目快照返回 `{ revision, timeline, presentation? }`，其中 timeline 是 MTProject。不要把 MTProject 直接作为 getSnapshot 返回值。项目数据进程与模型工具进程分别启动，通过项目文件共享状态，不共享内存。

1. 以新 CLI 的 `hs flow init` 生成新工程，保留其 `.mcp.json` 和 Runtime pin。
2. 把业务数据读写与成片转换移到新工程；provider 使用 `serveFlowProject`。每次从项目目录读取当前文件，文件损坏要报错，不能用空文档覆盖。
3. 模型工具写入后调用 `notifyFlowProjectUpdated()`；模型直接写文件后调用平台工具 `notify_flow_project_updated`。编辑 handler 成功后平台自动重读。无需自建发布快照工具或 Stop hook。
4. `presentation.chapter.chapters` 和 `presentation.scripts.cues` 从同一份业务数据派生，时间单位是秒；前者不含 0 与片尾，后者按开始时间排序且不重叠。
5. 当前只提供项目改名编辑方法，不声明尚未实现的节点编辑能力。
6. 先在副本项目数据上验证创建、重开、模型写文件、GUI 改名、更新后预览和打包，再发布新 Flow 版本。数据格式迁移由插件作者负责，CLI 不自动改写旧业务文件。

完整字段与约定见 [PLUGIN-SPEC.md](PLUGIN-SPEC.md)，接口真值为本包 `dist/index.d.ts` 和 `dist/mt-project.d.ts`。旧草稿中要求额外发布快照文件、Stop hook 或 npm Runtime 的说法不适用于此版本。
