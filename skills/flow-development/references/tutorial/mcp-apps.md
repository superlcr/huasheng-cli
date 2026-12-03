# 做自己的 MCP App

[教程目录](../tutorial.md) · [示例源码](../examples/title-card.ts)

MCP App 是 Flow 在花生对话里展示的交互卡片。用户可以选分镜、改文案、确认方案，而不用把每个决定写成聊天消息。默认模板已有 `src/storyboard-card.ts`，它是制作视频前的分镜确认界面。本章新增一个更小的标题编辑卡片，帮助你理解协议与持久化。

## 1. 四个部分

| 部分 | 本例 | 作用 |
| --- | --- | --- |
| 模型可调用的工具 | `show_title_editor` | 模型决定何时展示卡片 |
| UI 资源 | `ui://title-editor/card.html` | 返回一份 HTML，显示在隔离 iframe |
| 卡片可调用的工具 | `read_title_editor`、`save_title_editor` | 读写真实项目文件 |
| 业务存储 | 默认模板的 `load` / `update` | 保证刷新页面后结果还在 |

模型工具用 `_meta.ui.resourceUri` 关联 UI 资源；资源 MIME 为 `text/html;profile=mcp-app`。`content` 给模型读，`structuredContent` 给卡片填充数据。卡片工具使用 `_meta.ui.visibility: ['app']`，不会暴露给模型。

工具仍运行在 Flow server 中，卡片通过宿主的 `tools/call` 桥调用。它不直接访问你的本机 HTTP 端口，也不需要知道登录凭据。协议依据是 [MCP Apps 规范](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx?plain=1)，花生实现范围见 [SDK 规范](../sdk/PLUGIN-SPEC.md)。

## 2. 把示例接到默认工程

将本教程附带的 [title-card.ts](../examples/title-card.ts) 复制到你的 Flow 的 `src/title-card.ts`。在 `src/flow.ts` 增加 import。

```ts
import { registerTitleCard } from './title-card.ts'
```

然后在 `createServer()` 内、`return server` 之前注册。

```ts
registerTitleCard(server, {
  read: () => {
    const doc = load()
    return { title: doc.title, revision: doc.revision }
  },
  save: async (title, expectedRevision) => update(doc => {
    if (doc.revision !== expectedRevision) {
      throw new Error('项目已更新，请读取当前标题后重试')
    }
    doc.title = title
    // update 在回调结束后递增 revision；这里返回保存后的版本。
    return { title: doc.title, revision: doc.revision + 1 }
  }),
})
```

模板的 `update` 提供文件锁与原子写入，`onUpdated(notifyFlowProjectUpdated)` 已接好保存后的刷新。这里的版本比较在锁里完成，多张卡片或 GUI 同时改项目时不会把旧值覆盖回去。这个示例只修改 `title`，保留其他字段。

在主 agent 的说明里加一句「用户希望手动改标题时，调用 `show_title_editor` 展示卡片」。保存后在 dev 终端按 Ctrl-C，用原项目重启（`hs flow dev --project-data <Project路径>`），dev 会重新构建并冻结新代码。在新会话的 shell 中执行 `bun run typecheck`，回到新的 Web 链接发「请展示标题编辑卡片」。

## 3. 卡片中的通信过程

示例使用少量原生 JavaScript，完整代码随教程提供。更复杂的 UI 可以用前端框架和 MCP Apps 客户端库，构建为平台可读取的资源，协议相同。

1. iframe 向宿主发送 `ui/initialize`，成功后发 `ui/notifications/initialized`。
2. 宿主通过 `ui/notifications/tool-result` 交付工具结果，卡片显示 `structuredContent`。
3. 用户点击保存，卡片发 `tools/call`，参数带标题和读取时的 revision。
4. Flow 验证版本、保存文件、通知快照更新，然后返回新标题和 revision。
5. 卡片显示成功，花生页头和 provider 读取结果一致。

`postMessage` 的接收端校验 `event.source === window.parent`。iframe 是隔离源，发送给父窗口时采用 `'*'`；不要用这个机制传秘密凭据。示例对返回值做类型校验，用户标题只通过 `input.value` / `textContent` 展示，避免把输入拼进 HTML。

## 4. 状态应落在哪里

卡片变量只负责当前显示，业务事实必须落到 Project 文件。用户刷新、切换会话、重新打开项目后，页面可能重放历史工具结果。因此本例不在加载历史卡片时自动访问后台；点击「读取当前标题」才读取最新状态。

保存请求超时不代表没有保存。先读取当前标题确认，不要自动重试写入。历史卡片用旧 revision 保存会失败，提示用户刷新。保存中的按钮禁用，防止重复点击。

分镜确认等操作还需要业务 id，例如 `plan_id`，服务器验证卡片仍对应当前方案。点击确认后需要模型继续制作时，先持久化确认结果，再通过 `ui/message` 请求继续；消息未送达与业务保存失败要分别提示。默认分镜卡片展示了完整实现。

## 5. 边界与验收

卡片的 iframe 没有宿主登录 Cookie，也不要依赖 localStorage 保存业务。优先内联必要脚本与样式；外部图片、脚本、请求还要符合资源声明与平台 CSP。不要为了方便把网关 token 放进 HTML。长时间视频制作交给正常模型工具或可查询的后台任务，保存按钮只做短操作。

接入后逐项验证。

- 展示卡片，改标题保存，页头更新；播放器仍正常。
- 刷新网页后重新展示，点击读取，值与项目文件一致。
- 打开两张卡片，第一张保存后第二张保存应提示冲突，读取后可继续。
- 网页 GUI 直接改名，再用旧卡片保存，应提示冲突。
- 停止 dev 后重新打开同一个 Project，标题仍在。
- 发布后在云端新建项目再做一次同样验证。开发会话里能显示，不能代替云端验收。

卡片控制业务数据，项目 provider 提供作品快照，两者通过同一份文件协作。继续看[验收与发布](test-publish.md)。
