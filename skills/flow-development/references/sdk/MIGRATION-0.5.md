# SDK 0.4 → 0.5：语音接口

SDK 0.5.0 与当前工具网关契约对齐，不能只升级依赖而不检查调用代码。Runtime 0.2.0-preview.6 配套提供新的默认模板、`FLOW_USER_DIR` 和 `peanut.assets`。

| 能力 | 0.4 | 0.5 |
| --- | --- | --- |
| 音色列表 | `type` / `keyword` / `category` / `limit` | `listVoices({ voice_type: 0 })` 查公共音色；传 `1` 查本人的克隆音色；筛选由作者在返回列表上完成 |
| 音色版本 | `engine`、`is_default`、试听地址 | `engines[{voice_id, model_name?}]`；第一项为推荐版本 |
| 配音字幕 | 请求 `srt: true`；返回对象 | 请求 `subtitle: true`；返回可选的 `srt` 字符串 |
| 配音时长 | 读取 `meta_url` / `sep_url` | 返回可选的 `duration_ms`；缺省时调用 ASR 获取实际时长 |
| ASR 参数 | `calibration` / `with_words` | `post_process` / `word_timestamps` |
| ASR 结果 | `utterances`、`start_time` / `end_time`、`audio_duration_ms` | `sentences`、`start_ms` / `end_ms`、`duration_ms` |

`voice_id` 仍是 **number**，`voice_type` 仍是必填的 `0 | 1`。ASR 不再返回 `calibration.applied`，不要据此推断对齐已成功；检查结果是否覆盖原稿、句/词时间是否有效。所有时间单位均为毫秒，写入成片时间轴时换算为秒。

插件统一使用上表的 0.5 ASR 字段。从 0.5.1 起，SDK 会读取当前连接的 `tools/list`，按网关声明的字段提交一次识别，把旧网关的句、词时间统一为毫秒字段。网关没有声明所请求的参数时，SDK 会在提交前报错。已发布的 Flow 带有构建时的 SDK，升级后需要重新打包并发布版本。

```ts
import { listVoices, tts, asr } from 'huasheng-flow-sdk'

const { voices } = await listVoices({ voice_type: 0 })
const voice = voices.find(v => v.engines.length > 0)
if (!voice) throw new Error('No voice available')
const audio = await tts({
  text: script,
  voice_id: voice.engines[0]!.voice_id,
  voice_type: voice.voice_type,
  subtitle: true,
})
const timing = await asr({
  audio_url: audio.audio_url,
  post_process: 'align',
  reference_text: script,
  word_timestamps: true,
})
const seconds = (audio.duration_ms ?? timing.duration_ms) / 1000
```

音频 URL 有有效期，保留返回的完整地址和签名参数，不能删除签名来延长有效期。需要长期保存的项目应保存媒体文件，避免只持久化临时链接。

升级后在 `hs flow shell <session>` 内更新工程 SDK 和锁文件，运行 typecheck、业务测试、网页创建与编辑、pack 验证；不要在宿主机安装另一套依赖覆盖容器依赖。官方 Flow 使用 TypeScript/Bun，不安装 Python/pip 或额外解释器。

## English

SDK 0.5 follows the current gateway contract. Update call sites together with the dependency and lockfile:

- `listVoices` requires `voice_type: 0 | 1`; filter results in your Flow. The first engine is recommended. Voice IDs remain numbers.
- TTS takes `subtitle: true`, returns optional SRT text and `duration_ms`, and no longer returns `meta_url` or `sep_url`. Use ASR when duration is absent.
- ASR takes `post_process` and `word_timestamps`; returns `sentences` with `start_ms` / `end_ms`, optional `words`, and `duration_ms`. There is no alignment-success flag: verify script coverage and timings yourself.
- The compatibility update discovers the connected gateway’s ASR arguments before submitting and maps legacy sentence and word timings to the 0.5 API. An unsupported option fails before submission. Rebuild and publish existing Flows to include the SDK update.
- Times are milliseconds; convert to seconds for the video timeline. Preserve signed media URLs; removing their signature does not extend their lifetime. Persist media files for long-lived projects.
- Runtime 0.2.0-preview.6 adds the updated starter, `FLOW_USER_DIR` and explicit `peanut.assets`. Update dependencies inside `hs flow shell`, then typecheck, test, verify the web editor and pack. Flow authoring uses TypeScript/Bun, without Python, pip or extra interpreters.
