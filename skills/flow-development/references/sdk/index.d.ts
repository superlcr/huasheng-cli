/**
 * flow 插件链路唯一的错误码表与码的类型。本文件不 import 任何东西：sdk/scripts/gen-error-codes.ts 把它原样生成到 ttv-web。
 */
/**
 * 错误码：前端接口的响应信封 `{code, message, data}`、工具结果 structuredContent、FlowProjectError、RunError 共用。
 * -400 ~ -699 归平台；插件自定义的码用 PLUGIN_CODE_MAX（-1000）及以下。
 */
declare const ErrorCode: {
    /** 参数不合方法目录、超长。 */
    readonly INVALID_PARAMS: -400;
    /** 网关凭据无效。 */
    readonly UNAUTHORIZED: -401;
    /** 无权访问该项目（agent-sidecar 鉴权）。 */
    readonly ACCESS_DENIED: -403;
    /** 平台没有这个接口，或插件没接 GUI、没接项目快照。 */
    readonly NOT_SUPPORTED: -404;
    /** 项目数据 server 没实现这个方法。 */
    readonly METHOD_NOT_IMPLEMENTED: -405;
    /** 已无发出方，保留只为前端旧分支编译；本地开发服务的 -409 表示冲突（排队项已变、项目已创建），不可重试。 */
    readonly DEV_PROJECT_BUSY: -409;
    /** 项目不存在（agent-sidecar；mt-project/* 上 ecode 的 -404 换成它，-404 只表示不支持）。 */
    readonly PROJECT_NOT_FOUND: -410;
    /** GUI 编辑带的 expected_revision 不是当前快照的 revision：内容已更新，编辑没有执行。 */
    readonly REVISION_CONFLICT: -411;
    /** 网关没有取得可用的搜索结果。 */
    readonly GATEWAY_NO_RESULTS: -412;
    /** 项目快照没被采纳。 */
    readonly SNAPSHOT_REJECTED: -422;
    /** 插件代码抛出的错误（未指定码时）。 */
    readonly PLUGIN_ERROR: -500;
    /** 不在花生平台、没有网关地址或凭据。 */
    readonly NOT_ON_PLATFORM: -501;
    /** 网关工具失败。 */
    readonly GATEWAY_ERROR: -502;
    /** 插件 server 未连接、已崩溃或超出重启上限。 */
    readonly SERVER_UNAVAILABLE: -503;
    /** 超过平台上限。 */
    readonly TIMEOUT: -504;
    /** 沙箱暂时不可达（agent-sidecar 转发失败；mt-project/* 上 ecode 的 -500 换成它）。 */
    readonly SANDBOX_UNREACHABLE: -506;
    /** run 失败：兜底（CLI 以错误收尾、进程退出）。 */
    readonly RUN_FAILED: -600;
    /** run 失败：模型服务返回错误；429 与 5xx 可重试，其余不可。 */
    readonly RUN_MODEL_ERROR: -601;
    /** run 失败：本轮步数用完；用户让它继续即可接着做。 */
    readonly RUN_MAX_TURNS: -602;
    /** run 失败：本轮额度用完。 */
    readonly RUN_BUDGET: -603;
    /** run 失败：发给模型前准备本轮输入失败（附件等）。 */
    readonly RUN_PREPARE_FAILED: -604;
    /** run 没能开始。 */
    readonly RUN_START_FAILED: -605;
    /** run 失败：模型网关返回 402，用户的花生米（积分）余额不足；充值后重试。 */
    readonly RUN_INSUFFICIENT_POINTS: -606;
};
type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
/** 插件自定义错误码的上界：插件自己的码必须 ≤ 这个值。 */
declare const PLUGIN_CODE_MAX = -1000;
/**
 * 插件自定义的码（≤ PLUGIN_CODE_MAX）。运行时就是数字；类型上不与 number 相交，裸数字不算，经 asPluginCode 判定后才是。
 * 不与 number 相交是为了让 `code === -999` 这种表外字面量的比较编译失败（与 number 相交时 TS 认为可能相等）。
 */
type PluginCode = {
    readonly __pluginCode: true;
};
/** 线上出现的码：0 表示成功，其余是 ErrorCode 或插件自定义的码。前端读到的 code 一律按这个类型。 */
type FlowCode = 0 | ErrorCode | PluginCode;
/** 码的数值（日志、指标、转成 number 的 API 用）。 */
declare function codeValue(c: FlowCode): number;
/** v 是表里的码。 */
declare function isErrorCode(v: unknown): v is ErrorCode;
/** n 是插件自定义的码时返回它（带上品牌），否则 undefined。 */
declare function asPluginCode(n: number): PluginCode | undefined;
/** 默认可重试的码（响应里带 retryable 时以响应为准）。 */
declare const RETRYABLE_CODES: ReadonlySet<unknown>;

/**
 * 错误的行为与线上形状：FlowProjectError、插件码的改写、FlowErrorPayload 的读写。码表在 ./code。
 */

/** 插件给出的码 → 线上码：≤ PLUGIN_CODE_MAX 与允许带出的平台码原样保留，其余改为 PLUGIN_ERROR（changed 表示给了码但被改掉）。 */
declare function normalizePluginCode(code: unknown): {
    code: ErrorCode | PluginCode;
    changed: boolean;
};
/** 线上读到的数字 → ErrorCode 或插件码；都不是（表外的码）时返回 undefined。 */
declare function asErrorCode(n: number): ErrorCode | PluginCode | undefined;
/** 错误的线上形状：工具结果的 structuredContent、本机入口 JSON-RPC 错误的 data。 */
interface FlowErrorPayload {
    /** ErrorCode，或插件自定义的 ≤ PLUGIN_CODE_MAX 的码。 */
    code: ErrorCode | PluginCode;
    /** 给终端用户和模型看。 */
    message: string;
    retryable: boolean;
    /** 给开发者排障看，不展示给终端用户。 */
    detail?: string;
    /** Runtime timer receipt, shared with the tool trace. Times are relative to admission. */
    timing?: {
        call_id: string;
        limit: 'silent' | 'total' | 'server';
        budget_ms: number;
        elapsed_ms: number;
        progress_reports: number;
        last_progress_ms: number | null;
        /** Event-loop stalls excluded from the idle budget. */
        host_unresponsive_ms?: number;
        /** Awake monotonic elapsed time when the host clock differs materially from wall time. */
        monotonic_elapsed_ms?: number;
    };
}
/** 读出 structuredContent / JSON-RPC error data 里的 FlowErrorPayload；不是这个形状时返回 undefined，码不在表里也不是插件码时换成 fallback。 */
declare function readErrorPayload(v: unknown, fallback: ErrorCode): FlowErrorPayload | undefined;
/**
 * SDK 函数用本错误报告失败。serveFlowProject 的项目编辑回调会自动保留插件错误码、消息、重试标记和详情。
 * 普通 MCP 工具请用 withFlowErrors 包裹注册回调，或自行返回带 structuredContent 的 isError 结果。
 * 第三方 MCP server 会将未经包装的异常转为文本，宿主只能报告通用错误。
 * 插件自定义的码用 PLUGIN_CODE_MAX（-1000）及以下；落在平台码段里的码会被改成 PLUGIN_ERROR。
 */
declare class FlowProjectError extends Error {
    readonly code: number;
    readonly retryable: boolean;
    readonly detail?: string;
    constructor(code: number, message: string, opts?: {
        retryable?: boolean;
        detail?: string;
    });
    /** 线上形状；code 既不在表里也不是插件码时按 PLUGIN_ERROR（平台码段里的码由平台再改写并提示作者）。 */
    toPayload(): FlowErrorPayload;
}

/**
 * 插件与花生平台之间的线上约定：_meta 键、资源 URI、扩展标识、环境变量名。用 SDK 时一般不用直接碰。
 */
/** 编辑工具 _meta 里的方法名键。 */
declare const META_PROJECT_METHOD = "com.bilibili.huasheng/projectMethod";
/** MCP Apps 扩展标识：client 握手时声明，表示能显示卡片、能调 visibility ['app'] 的工具。 */
declare const UI_EXTENSION = "io.modelcontextprotocol/ui";
/** 项目快照资源 URI。 */
declare const PROJECT_SNAPSHOT_URI = "project://snapshot/current";
/** 项目快照资源内容 `_meta` 里的 revision 键。 */
declare const SNAPSHOT_REVISION_META = "com.bilibili.huasheng/revision";
/** 官方 MCP 网关地址：花生平台给每个插件进程注入平台本机入口；普通 Claude Code 里由用户填公网网关。 */
declare const HUASHENG_MCP_URL_ENV = "HUASHENG_MCP_URL";
/** 官方 MCP 网关凭据：花生平台注入本机 token；普通 Claude Code 里填用户自己的调试凭据。 */
declare const HUASHENG_MCP_TOKEN_ENV = "HUASHENG_MCP_TOKEN";
/** 花生平台本机入口握手时在 capabilities.experimental 里声明的标记：SDK 据此知道对面是花生平台。 */
declare const HOST_CAPABILITY = "com.bilibili.huasheng/host";
/** 项目数据更新通知（notifyFlowProjectUpdated 发）：平台本机入口上的自定义请求。 */
declare const FLOW_PROJECT_UPDATED = "com.bilibili.huasheng/flow-project-updated";
/** 插件后台任务有了结果、要 Agent 接着做（notifyAgent 发）：平台本机入口上的自定义请求，params 是 { id, message }。 */
declare const AGENT_NOTIFY = "com.bilibili.huasheng/agent-notify";
/** notifyAgent 的 id、message 长度上限（字符）。 */
declare const AGENT_NOTIFY_ID_MAX = 200;
declare const AGENT_NOTIFY_MESSAGE_MAX = 4000;
/**
 * 平台怎么处理这条通知：started 空闲、已开一轮；queued 有轮次在跑或还没就绪，记下（随快照保存），收口后空闲再开；
 * duplicate 同一个进程同一个 id 已交过（换了实例也算）。
 */
type AgentNotifyDelivery = 'started' | 'queued' | 'duplicate';
/** 项目数据 server 握手时在 capabilities.experimental 里声明的标记（serveFlowProject 带上）：平台据此认出它。 */
declare const PROJECT_CAPABILITY = "com.bilibili.huasheng/project";
/** 快照没被采纳或没保存（平台发给项目数据 server 的通知）：params 是 SnapshotRejectedEvent；server 没注册处理函数时被忽略。 */
declare const SNAPSHOT_REJECTED = "com.bilibili.huasheng/snapshot-rejected";
/** 插件日志（SDK 的 log 发）：平台本机入口上的自定义通知，params 是 HostLogEntry。 */
declare const HOST_LOG = "com.bilibili.huasheng/log";
type HostLogLevel = 'debug' | 'info' | 'warn' | 'error';
interface HostLogEntry {
    level: HostLogLevel;
    message: string;
    data?: unknown;
}

/**
 * 给插件开发者看的日志。在花生平台里经平台本机入口那条连接（./host.ts）发通知 HOST_LOG，
 * 平台带上进程、调用与 run 写进平台日志和开发者模式的 Trace 页；不在花生平台时往 stderr 写一行可读文本。
 * 不用 await、不会抛错；终端用户看不到。
 */

type FlowLogLevel = HostLogLevel;
declare const log: {
    debug: (message: string, data?: unknown) => void;
    info: (message: string, data?: unknown) => void;
    warn: (message: string, data?: unknown) => void;
    error: (message: string, data?: unknown) => void;
};

/**
 * 进度的两个方向用同一个形状 ProgressReport：
 * - 发出：插件工具执行中用 reportProgress 向调用方报进度（MCP notifications/progress），平台据此重新计时并显示给用户。
 * - 收到：调官方工具时 GatewayOpts.onProgress 收到网关转来的进度，通常原样交给 reportProgress。
 */
/** 工具 handler 的第二个参数（@modelcontextprotocol/server 2.x 的 ctx）里用到的部分。 */
interface ProgressContext {
    mcpReq: {
        _meta?: {
            progressToken?: string | number;
        };
        notify(n: {
            method: 'notifications/progress';
            params: {
                progressToken: string | number;
                progress: number;
                total?: number;
                message?: string;
            };
        }): Promise<void>;
    };
}
interface ProgressReport {
    /** 已完成的量；有 total 时与 total 同一单位。 */
    progress: number;
    /** 总量，不知道就不给（只表示「还在做」）。 */
    total?: number;
    /** 给用户看的说明，如「配音 3/10」。 */
    message?: string;
}
/**
 * 上报进度。调用方没带 progressToken 时什么也不做。
 * 传入值不比上一次大时（例如一次调用先后调了几个官方工具，各自从 0 计），按上一次的值加一个极小增量发出：
 * 保证严格递增、平台照常续期，message 照常更新。
 */
declare function reportProgress(ctx: ProgressContext, report: ProgressReport): Promise<void>;

/**
 * 成片结构 MTProject：项目数据 server 由 `FlowProjectProvider.getSnapshot` 的 timeline 交给平台，前端据此显示时间轴与预览。
 */
/**
 * 顶层项目；至少包含一个节点或一条字幕。
 */
interface MTProject extends MTPrefab {
    /**
     * 供 prefab 节点引用并绘制的具名子项目；每个子项目都是独立的完整文档。
     */
    prefabs?: MTPrefab[] | null;
}
/**
 * 子项目；至少包含一个节点或一条字幕，必须有 id。
 */
interface MTPrefab {
    /**
     * 必填的画布和播放设置。
     */
    composition: MTComposition;
    /**
     * 并行时间线，按从后到前的图层顺序排列；默认空列表。
     */
    timelines?: MTTimeline[] | null;
    /**
     * 绘制在全部时间线上方的字幕轨，默认空列表。
     */
    subtitles?: MTSubtitle[] | null;
    /**
     * 必填的 prefab 标识；prefab 节点通过 src 引用该 id。
     */
    id: string;
    /**
     * 可选的文档名称。
     */
    name?: string;
}
/**
 * 文档中的时间线与字幕共用的输出画布和默认播放参数。
 */
interface MTComposition {
    /**
     * 必填画布 [宽, 高]，单位像素。
     */
    size: Vec2;
    /**
     * 画布颜色，支持 #RRGGBB 或 #RRGGBBAA；默认不透明黑色 #000000。
     */
    background?: string;
    /**
     * 合成播放倍速，默认 1。
     */
    speed?: number;
    /**
     * 合成音量增益，默认 1。
     */
    volume?: number;
    /**
     * 输出帧率，默认 30；小数形式的 NTSC 帧率会解析为精确分数。
     */
    fps?: number;
    /**
     * 必填的合成时长，单位秒，表示应用合成倍速前的时长。
     */
    duration: number;
    /**
     * 混音采样率，范围 8000～192000 Hz，默认 48000。
     */
    sampleRate?: number;
}
/**
 * 一条时间线；内部节点依次连续播放，不同时间线按图层叠加。
 */
interface MTTimeline {
    /**
     * 按播放顺序排列的节点，省略时按空列表处理。
     */
    nodes?: MTNode[];
    /**
     * 可选的时间线名称，用于按名称选择渲染计划和渲染目标。
     */
    name?: string;
    /**
     * 应用时间线倍速前的时长，单位秒；省略时由顺序排列的节点时长推导。
     */
    duration?: number;
    /**
     * 应用合成倍速前的根时间线偏移，单位秒；默认 0。
     */
    start?: number;
    /**
     * 自定义结束标记，单位秒；保留在快照中，但不参与时间线的放置计算。
     */
    end?: number;
    /**
     * 应用于子节点的播放倍速，默认 1。
     */
    speed?: number;
    /**
     * 时间线音量增益，默认 1。
     */
    volume?: number;
    /**
     * 按名称输出该时间线时的画布 [宽, 高]，单位像素；省略时使用合成画布。
     */
    size?: Vec2;
    /**
     * 应用于子节点坐标的父级局部偏移，单位像素；默认 [0, 0]。
     */
    position?: Vec2;
    /**
     * 绕时间线原点顺时针旋转的角度，单位度；默认 0。
     */
    rotation?: number;
    /**
     * 子节点未指定锚点时使用的默认归一化锚点，默认 [0.5, 0.5]；不移动时间线本身。
     */
    anchor?: Vec2;
    /**
     * 以时间线原点为中心的统一缩放或分轴缩放，默认 [1, 1]。
     */
    scale?: Scale;
}
/**
 * 可放置的节点。
 */
type MTNode = MTVideoNode | MTAudioNode | MTImageNode | MTPrefabNode | MTPlaceholderNode;
/**
 * 各类节点共用的字段。
 */
interface MTNodeFields {
    /**
     * 可选名称，与所属时间线名称一起用于按名称选择渲染计划和渲染目标。
     */
    name?: string;
    /**
     * 调用方附加的自定义数据，Mighty 不解释其内容。
     */
    userData?: unknown;
    /**
     * 素材在 1 倍速下的时长，单位秒；省略时由素材元数据或所在的放置区间确定。
     */
    duration?: number;
    /**
     * 源素材裁剪起点（秒，含，默认 0）。例如首镜 start=4，轨道从 0 开始时，成片第 0 秒就显示素材第 4 秒。
     */
    start?: number;
    /**
     * 源素材裁剪终点（秒，不含）。省略时使用 duration 或探测到的素材时长。同轨下一镜在本镜的放置时长结束后播放。
     */
    end?: number;
    /**
     * 播放倍速，与各级父容器的倍速相乘；默认 1。
     */
    speed?: number;
    /**
     * 局部布局 [宽, 高]，单位像素；省略时使用素材尺寸或合成画布尺寸。
     */
    size?: Vec2;
    /**
     * 锚点在父级局部坐标中的位置，单位像素；默认 [0, 0]。
     */
    position?: Vec2;
    /**
     * 布局框内的归一化锚点；继承 timeline.anchor，其默认值为 [0.5, 0.5]。
     * [0, 0] 是布局框左上角，[1, 1] 是右下角；布局框左上角在父级坐标中位于 position − anchor × size。
     */
    anchor?: Vec2;
    /**
     * 绕节点锚点顺时针旋转的角度，单位度；默认 0。
     */
    rotation?: number;
    /**
     * 以节点锚点为中心的统一缩放或分轴缩放，默认 [1, 1]。
     */
    scale?: Scale;
    /**
     * 画面透明度乘数，范围 [0, 1]；默认 1。
     */
    opacity?: number;
    /**
     * 音量增益，与各级父容器的增益相乘；默认 1。
     */
    volume?: number;
    /**
     * 为 true 时包含视频素材的音频，默认 false。
     */
    withAudio?: boolean;
    /**
     * 重复裁剪后的素材以填满放置区间，默认 false。
     */
    loop?: boolean;
    /**
     * 素材在局部布局框内的宽高比适配方式，默认 fit。
     */
    fit?: Fit;
    /**
     * 在 fit 适配前采样的归一化源区域，以方向校正后的素材为准；省略时采样完整素材。
     */
    crop?: Crop;
    /**
     * 仅用于 fit 的背景，支持 #RRGGBB、#RRGGBBAA 或 `blur(<sigma>px)`；省略时不加背景。
     */
    background?: string;
}
/**
 * 视频节点。
 */
interface MTVideoNode extends MTNodeFields {
    userData?: MTVideoNodeUserData;
    /**
     * 内置或已注册的素材类型，序列化字段名为 type。
     */
    type: "video";
    /**
     * 视频素材的完整 https 地址。
     */
    src: string;
}
/**
 * 音频节点。
 */
interface MTAudioNode extends MTNodeFields {
    /**
     * 内置或已注册的素材类型，序列化字段名为 type。
     */
    type: "audio";
    /**
     * 音频素材的完整 https 地址。
     */
    src: string;
}
/**
 * 图片节点；支持 PNG、JPG、GIF、APNG、WebP，动图按帧播放。
 */
interface MTImageNode extends MTNodeFields {
    /**
     * 内置或已注册的素材类型，序列化字段名为 type。
     */
    type: "image";
    /**
     * 图片素材的完整 https 地址。
     */
    src: string;
    /**
     * 图片显示时长，单位秒。
     */
    duration: number;
}
/**
 * 引用子项目的 prefab 节点。
 */
interface MTPrefabNode extends MTNodeFields {
    /**
     * 内置或已注册的素材类型，序列化字段名为 type。
     */
    type: "prefab";
    /**
     * 所属项目 prefabs 中子项目的 id。
     */
    src: string;
}
/**
 * 占位节点。
 */
interface MTPlaceholderNode extends MTNodeFields {
    userData?: MTPlaceholderNodeUserData;
    /**
     * 占位时长，单位秒。
     */
    duration: number;
    /**
     * 内置或已注册的素材类型，序列化字段名为 type。
     */
    type: "placeholder";
}
/**
 * 视频节点的 userData。
 */
interface MTVideoNodeUserData {
    /**
     * 若由 html 录制而来，原始 html 的完整 https 地址。
     */
    htmlUrl?: string;
}
/**
 * 占位节点的 userData。
 */
interface MTPlaceholderNodeUserData {
    /**
     * 画面仍在生成：前端把它当作一个生成中的分镜展示，生成完成后换成 video / image / prefab 节点。
     * 时间轴上只要有画面节点或生成中的占位，前端就从全屏对话切到视频编辑；不是生成中的空占位不算分镜。
     */
    pending?: boolean;
    /**
     * 这一镜生成失败、不可导出：前端标成失败分镜，导出时提示部分分镜生成失败。写 failed: true 时 pending 应为 false。
     */
    failed?: boolean;
}
/**
 * 绘制在所属文档合成画布上方的字幕源。
 */
interface MTSubtitle {
    /**
     * SRT、ASS 或 VTT 字幕的完整 https 地址。
     */
    src: string;
    /**
     * 显式样式覆盖；省略时保留输入样式或生成脚本的样式。
     */
    style?: MTSrtStyle;
}
/**
 * 字幕样式覆盖；省略的字段沿用输入 ASS 样式或生成脚本的默认值。
 */
interface MTSrtStyle {
    /**
     * 字幕脚本坐标系的宽度，单位像素；生成脚本默认 384。
     */
    playResX?: number;
    /**
     * 字幕脚本坐标系的高度，单位像素；生成脚本默认 288。
     */
    playResY?: number;
    /**
     * ASS 换行模式，范围 0～3；生成脚本默认 2（不自动换行）。
     */
    wrapStyle?: number;
    /**
     * 字体名称覆盖；生成脚本默认 Source Han Sans CN Medium。
     */
    fontName?: string;
    /**
     * 字体大小，单位为脚本坐标系像素；按 PlayRes 与输出画布的比例缩放。
     */
    fontSize?: number;
    /**
     * 主文字颜色，格式为 #RRGGBB；格式错误时使用白色。
     */
    primaryColor?: string;
    /**
     * 卡拉 OK 次要文字颜色，格式为 #RRGGBB；格式错误时使用白色。
     */
    secondaryColor?: string;
    /**
     * 文字描边颜色，格式为 #RRGGBB；格式错误时使用白色。
     */
    outlineColor?: string;
    /**
     * 阴影或不透明背景框颜色，格式为 #RRGGBB；格式错误时使用白色。
     */
    backColor?: string;
    /**
     * 为 true 时启用粗体；false 保留输入样式。
     */
    bold?: boolean;
    /**
     * 为 true 时启用斜体；false 保留输入样式。
     */
    italic?: boolean;
    /**
     * 为 true 时启用下划线；false 保留输入样式。
     */
    underline?: boolean;
    /**
     * 为 true 时启用删除线；false 保留输入样式。
     */
    strikeOut?: boolean;
    /**
     * 字形水平缩放，以脚本字体大小的百分比表示。
     */
    scaleX?: number;
    /**
     * 字形垂直缩放，以脚本字体大小的百分比表示。
     */
    scaleY?: number;
    /**
     * 额外字间距，单位为脚本坐标系像素。
     */
    spacing?: number;
    /**
     * ASS 文字旋转角度，单位度。
     */
    angle?: number;
    /**
     * ASS 边框模式：1 为描边加阴影，3 为不透明背景框。
     */
    borderStyle?: number;
    /**
     * 描边宽度，单位为脚本坐标系像素。
     */
    outline?: number;
    /**
     * 阴影偏移，单位为脚本坐标系像素。
     */
    shadow?: number;
    /**
     * 旧版 SSA 对齐编号（1～3 底部、5～7 顶部、9～11 中部），会转换为 ASS 数字键盘对齐方式。
     */
    alignment?: number;
    /**
     * 左边距，单位为脚本坐标系像素。
     */
    marginL?: number;
    /**
     * 右边距，单位为脚本坐标系像素。
     */
    marginR?: number;
    /**
     * 垂直边距，单位为脚本坐标系像素，从对齐的顶部或底部边缘计算。
     */
    marginV?: number;
    /**
     * ASS 旧版字体编码标识；输入文本仍使用 UTF-8。
     */
    encoding?: number;
}
/**
 * 素材填充节点布局框的方式。
 */
type Fit = "fit" | "fill" | "stretch";
/**
 * 在 fit 适配前裁剪的归一化源区域；不改变布局框、锚点、位置或旋转。
 */
interface Crop {
    /**
     * 左边界占方向校正后素材宽度的比例。
     */
    x: number;
    /**
     * 上边界占方向校正后素材高度的比例，Y 轴向下递增。
     */
    y: number;
    /**
     * 裁剪宽度占方向校正后素材宽度的比例。
     */
    width: number;
    /**
     * 裁剪高度占方向校正后素材高度的比例。
     */
    height: number;
}
/**
 * 统一缩放或分轴缩放的倍数；省略时使用 [1, 1]。
 */
type Scale = number | Vec2;
/**
 * 两个坐标值或尺寸值，单位由使用该类型的字段说明。
 */
type Vec2 = [number, number];

declare const publicMTProjectSchema: {
    parse(value: unknown): MTProject;
    safeParse(value: unknown): {
        success: true;
        data: MTProject;
    } | {
        success: false;
        error: {
            issues: Array<{
                path: PropertyKey[];
                message: string;
            }>;
        };
    };
};

/**
 * 花生平台能力入口的连接：连 HUASHENG_MCP_URL（花生平台里是平台本机入口），凭据取 HUASHENG_MCP_TOKEN。
 * 官方工具函数（gateway/）与项目数据通知（project/）共用这一条连接，每个进程首次调用时建立，之后复用。
 */

/** 调用的公共选项。 */
interface GatewayOpts {
    /** 传工具 handler 的 ctx.mcpReq.signal：工具调用被取消时网关调用一起取消。 */
    signal?: AbortSignal;
    /** 官方工具的真实进度（上游有进度时才发）：转给 reportProgress，外层的插件工具随之续期、用户能看到。 */
    onProgress?: (p: ProgressReport) => void;
}
/** Release the shared MCP session after all operations in a short-lived process finish. */
declare function closeFlowConnection(): Promise<void>;

/**
 * 插件代码直接调模型：一次 llm() 就是一次 Anthropic Messages 请求，经平台本机入口发出，凭据在平台手里。
 * 平台不加系统提示和工具，请求里只有调用方给的 system、messages（文字与图片）；没给 model / thinking_effort 时取 plugin.json 的 peanut.model。
 */

type LlmImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
/** 消息里的一块：文字，或图片（字节、base64 或 https 地址）。 */
type LlmBlock = {
    type: 'text';
    text: string;
} | {
    type: 'image';
    data: Uint8Array;
    media_type: LlmImageMediaType;
} | {
    type: 'image';
    source: {
        type: 'base64';
        media_type: LlmImageMediaType;
        data: string;
    } | {
        type: 'url';
        url: string;
    };
};
interface LlmMessage {
    role: 'user' | 'assistant';
    content: string | LlmBlock[];
}
/** 推理开关与深浅：none 不推理，其余是推理开着时的档位（同官方 effort）。 */
type ThinkingEffort = 'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
interface LlmRequest {
    /** 系统提示，原样发出。 */
    system?: string;
    messages: LlmMessage[];
    /** 输出上限（含推理），1 ~ 32000。 */
    max_tokens: number;
    /** 模型 id；不给用 plugin.json 的 peanut.model.name。 */
    model?: string;
    /** 不给按 peanut.model 的 thinking / effort。 */
    thinking_effort?: ThinkingEffort;
    temperature?: number;
}
interface LlmResult {
    /** 回复里所有文字块拼起来（推理内容不在里面）。 */
    text: string;
    /** `max_tokens` 表示被截断。 */
    stop_reason: string | null;
    model: string;
    usage: {
        input_tokens: number;
        output_tokens: number;
        cache_read_input_tokens: number;
        cache_creation_input_tokens: number;
    };
}
/**
 * 发一次模型请求。失败抛 FlowProjectError：参数不对 -400，网关或模型出错 -502（429 / 5xx 可重试），不在花生平台 -501。
 * 和 Claude Code 的子 agent 不同：没有系统提示前缀、工具和多轮，token 只花在给定的内容上。
 */
declare function llm(req: LlmRequest, opts?: GatewayOpts): Promise<LlmResult>;

/**
 * 插件自己的后台任务（异步生成、轮询外部任务等）有了结果，叫 Agent 接着做：任何插件进程都可以调。
 * CLI 自己的后台任务（Bash run_in_background、后台子 agent）平台已会在完成时开一轮，不用调这里。
 */

interface AgentNotifyInput {
    /** 这次结果的唯一标识（如任务 id）：同一个进程重复发同一个 id 只交一次。最长 200 字符。 */
    id: string;
    /** 给 Agent 看的结果：做完了什么、产物在哪、下一步该做什么。最长 4000 字符。 */
    message: string;
}
/**
 * Agent 空闲时平台开一轮平台说明轮次，把 message 交给它；有轮次在跑时等那一轮收口后再开。
 * 不在花生平台时什么都不做、返回 undefined。参数不合法抛 FlowProjectError(ErrorCode.INVALID_PARAMS)。
 */
declare function notifyAgent(input: AgentNotifyInput): Promise<{
    delivery: AgentNotifyDelivery;
} | undefined>;

/** 官方 MCP 网关对插件开放的工具：入参（不含平台注入的 huasheng_meta）。 */
interface GatewayToolArgs {
    /** 按 voice_type 列出当前用户可用的配音音色：0 公共音色、1 本人的克隆音色（必填，两类都要时分两次调用）。公共音色可以用 category 只看一类，取值只能是：知识、商业、科技、资讯、故事、情感、趣味、体育、男性、女性（其中男性、女性是不偏题材的通用男声、女声）；不填返回全部公共音色，内容较多。每个音色带 voice_type（0 公共、1 克隆）和 engines，engines 每项是一个合成版本（model_name）及其 voice_id，第一项是推荐版本；调用 tts 时传所选版本那一项的 voice_id 和该音色的 voice_type。调用 tts 前先用本工具选音色。用户想先试听再选时，给他 engines 里的 preview_url（预录样音，不扣积分），不要逐个音色调 tts 合成试听：tts 每次调用都按字数扣用户积分。 */
    "list_voices": {
        /** 音色类型（必填）：0 公共音色、1 本人克隆音色 */
        "voice_type": 0 | 1;
        /** 只看这一类公共音色（可选，只能配合 voice_type=0 使用，不填返回全部）。按内容题材分：知识、商业、科技、资讯、故事、情感、趣味、体育；男性、女性是不偏题材的通用男声、女声，不是按性别筛选，其他分类里也有男声女声。每个音色只属于一个分类 */
        "category"?: "知识" | "商业" | "科技" | "资讯" | "故事" | "情感" | "趣味" | "体育" | "男性" | "女性";
    };
    /** 文本转语音。音色和合成版本用 list_voices 返回的 voice_id 指定，voice_type 传该音色的 voice_type（0 公共、1 克隆）；合成版本影响音质与计费。整段文本一次传入，在后台排队执行，耗时随文本长度增加。返回音频地址和音频总时长；subtitle=true 时另外返回 SRT 字幕。audio_url 带签名、7 天内有效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。每次调用都按字数扣用户积分；只是让用户试听、比较音色时，用 list_voices 的 preview_url（预录样音，不扣积分），不要为试听调本工具。 */
    "tts": {
        /** 待合成的文本，整段一次传入，不用自己分段 */
        "text": string;
        /** 取自 list_voices 返回的 engines[].voice_id，决定音色和合成版本 */
        "voice_id": number;
        /** 取自 list_voices 返回的该音色的 voice_type：0 公共音色、1 克隆音色 */
        "voice_type": 0 | 1;
        /** 是否同时生成 SRT 字幕（每行不超过 22 字），默认 false */
        "subtitle"?: boolean;
        /** 语速倍数，0.8~1.8，默认 1.0（原速）；大于 1 更快。合成后整体变速、音高不变，返回的时长和字幕都按变速后的音频算 */
        "speed"?: number;
    };
    /** 语音识别（中文普通话），把一段音频转成全文和带时间轴的分句。audio_url 必须是公网可直接下载的 http(s) 地址，文件不超过 500MB、时长不超过 1 小时。可选 post_process 在识别后处理：有大纲或只想修错字用 correct（reference_text 可不传），有逐字稿用 align（reference_text 必填）。word_timestamps=true 时每句额外返回逐字时间轴。纯音乐或静音会成功返回空文本。在后台排队执行，耗时随音频长度增加。 */
    "asr": {
        /** 待识别音频的 http(s) 地址，必须公网可直接下载；支持 mp3/wav/flac/m4a/aac/ogg 及含音轨的 mp4 等常见格式，文件不超过 500MB、时长不超过 1 小时 */
        "audio_url": string;
        /** 是否返回逐字时间轴（每句的 words），默认 false；长音频开启后结果会很大 */
        "word_timestamps"?: boolean;
        /** 识别后的处理方式。none：只识别。correct：用大模型修正错字、专有名词和标点，以实际说出的内容为准，reference_text 可选（大纲或草稿，用来认专有名词）。align：把 reference_text 里的逐字稿对到音频时间轴上，以稿子为准，reference_text 必填且必须是这段音频的逐字稿。后处理会让任务多花几十秒到几分钟 */
        "post_process"?: "none" | "correct" | "align";
        /** 参考文本，最多 20000 字。post_process=correct 时是可选的大纲/草稿，post_process=align 时是必填的逐字稿；post_process=none 时不能传 */
        "reference_text"?: string;
    };
    /** 从花生 BGM 曲库推荐背景音乐。prompt 直接传用户原话：视频文稿，或想要什么样的歌，或两者都有。返回候选曲目（含可播放地址、时长、情绪、节奏、副歌点、建议起播秒、响度）和服务对 prompt 的理解（interpreted）；rerank=true 时再由模型精选一首放在 selected 并给出理由。tracks 里的 sid 就是花生项目的 bgm_id。想换一首：把不满意的 sid 放进 exclude_sids 再调一次，或在 prompt 里补充想要的变化。 */
    "recommend_bgm": {
        /** 用户的原话，直接传进来即可：可以是视频的口播文稿/内容介绍，也可以是对配乐的描述（如「来首燃一点的电子乐，适合游戏混剪」「舒缓的钢琴曲，别太悲伤」），也可以两者都有。服务会先理解它再选曲。必填，最多 5000 字；文稿更长时传摘要或开头部分即可 */
        "prompt": string;
        /** 返回几首候选，默认 5，最多 15 */
        "top_k"?: number;
        /** true 时再由模型从候选里精选一首并给出理由（selected），多花几秒；false 只按语义相似度返回候选 */
        "rerank"?: boolean;
        /** 只推荐 AI 原创曲 */
        "only_ai"?: boolean;
        /** 只要这些人声类型，可选 无、哼唱、有歌词；有口播的视频建议选 无 */
        "vocal"?: Array<string>;
        /** 曲子最短时长（毫秒），如视频 90 秒可填 90000 */
        "min_duration_ms"?: number;
        /** 排除这些曲目的 sid；想「换一首」时把上次不满意的 sid 放进来，最多 200 个 */
        "exclude_sids"?: Array<number>;
    };
    /** 查花生 BGM 曲库。不传 sids 时按条件分页列出曲目（精简信息，不含播放地址）；传 sids 时返回这些曲目的详情（含一句话描述 caption、可播放地址、副歌点、建议起播秒、响度）。sid 就是花生项目的 bgm_id。想按视频内容自动挑歌用 recommend_bgm。 */
    "list_bgm": {
        /** 点查：要看详情的曲目 sid，最多 20 个；给了它其余筛选和分页都不生效，但 page、page_size 仍须在合法范围内。详情才有可播放地址 play_url */
        "sids"?: Array<number>;
        /** 按曲名、作者、适用题材模糊匹配 */
        "keyword"?: string;
        /** 只看某个品类，如 资讯、故事、科普、历史、情感、商业、体育、游戏、军事、科技、旅行；可选值见返回的 categories */
        "category"?: string;
        /** 人声类型；有口播的视频建议选 无 */
        "vocal"?: "无" | "哼唱" | "有歌词";
        /** 节奏快慢 */
        "tempo"?: "慢" | "中等" | "快";
        /** 只看 AI 原创曲 */
        "only_ai"?: boolean;
        /** 最短时长（毫秒） */
        "min_duration_ms"?: number;
        /** 最长时长（毫秒） */
        "max_duration_ms"?: number;
        /** 页码从 1 开始，省略或传 0 取第 1 页 */
        "page"?: number;
        /** 每页首数为 1 至 50，省略或传 0 取默认的 20 首 */
        "page_size"?: number;
    };
    /** 用 AI 现写一首背景音乐。两种用法：只有想法时给 prompt（一句话描述风格、情绪、用途），歌词由模型写；已经写好歌词时给 lyrics（用 [Verse]、[Chorus] 等标签分段），同时必须给 title 和 tags。要纯音乐传 instrumental=true。每次调用都会扣费，一次生成两首、每首约 2 分钟，生成约需 1 分钟。想从现成曲库里挑歌用 recommend_bgm。内容被审核拒绝时要改写描述或歌词，原样重投不会成功。tracks[].bgm_url 带签名、7 天内有效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。 */
    "generate_bgm": {
        /** 灵感模式：用一句话描述想要的音乐（风格、情绪、用途），歌词由模型写，最多 500 字。与 lyrics 二选一 */
        "prompt"?: string;
        /** 自定义模式：完整歌词，用 [Verse]、[Chorus]、[Bridge] 等标签分段，最多 5000 字。与 prompt 二选一；给了 lyrics 时 title 和 tags 必填 */
        "lyrics"?: string;
        /** 歌曲标题，最多 100 字。给了 lyrics 时必填 */
        "title"?: string;
        /** 风格标签，逗号分隔，如 folk */
        "tags"?: string;
        /** 不想要的风格，逗号分隔，最多 1000 字 */
        "negative_tags"?: string;
        /** 是否生成纯音乐（无人声），默认 false。要纯音乐又不写歌词时：不传 lyrics，传 instrumental=true 并给出 prompt；或给出 title 和 tags */
        "instrumental"?: boolean;
        /** 人声性别，m 男声、f 女声；不填由模型决定。instrumental=true 时不能传 */
        "vocal_gender"?: "m" | "f";
    };
    /** 用 mighty 渲染引擎把 MT 工程渲染成 mp4。本工具不生成 MT 工程，也不录制网页（录网页用沙箱里的 html-to-video 命令）。
     * - 输入：project 是 MT 工程的 JSON 对象；target_prefab_id 可只渲染其中某个 prefab。
     * - 返回：video_url（mp4）、width/height/fps、duration_ms（成片时长）。video_url 带签名、有时效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。
     * - 失败：project 不是合法的 MT 工程时调用直接返回错误；素材下载失败、渲染或上传出错时任务失败，返回错误信息。 */
    "mt_to_video": {
        /** MT 工程 JSON，详见 huasheng-flow-sdk 内 MTProject 结构声明 */
        "project": Record<string, unknown>;
        /** 只渲染工程里的某个 prefab（预制组件），填它的 id。不传渲染整个工程 */
        "target_prefab_id"?: string;
    };
    /** 把视频里的真人抠出来，输出一条带透明通道的人物前景视频（webm），背景透明，人物颜色和位置与原视频逐帧一致，合成由调用方自己做。只处理真人，不处理物体和动物；人手里拿的东西可能抠不完整。
     * - 输入：source_video_url 必须是公网可直接下载的 http(s) 视频地址，要求恒定 30fps、宽高都是偶数、长边不超过 3840、不超过 600 秒、文件不超过 1GB。这段画面前面还有同一镜头的画面时，可以把前 1 秒一起传进来并设 warmup_ms=1000，开头的抠像更稳定。
     * - 返回：video_url 是长期有效的公网地址。
     * - 耗时：秒级到分钟级，约为视频时长的 2 倍，另有排队时间。
     * - 失败：视频不符合要求时按提示修改后再调用；提示可以重试的失败可以原样重试。 */
    "person_matting": {
        /** 要抠像的视频，必须是公网可直接下载的 http(s) 地址。要求恒定 30fps、宽高都是偶数、长边不超过 3840、时长不超过 600 秒、文件不超过 1GB；不是 30fps 的视频要先转码 */
        "source_video_url": string;
        /** 开头这段只用来让模型进入状态，不出现在输出里，单位毫秒，0~1000，默认 0。按 30fps 换算成帧（四舍五入）。传 0 时输出的前十几帧抠像质量偏差；这段画面前面还有同一镜头的画面时，建议把前 1 秒一起传进来并设 1000 */
        "warmup_ms"?: number;
    };
    /** 按画面描述检索视频素材：先召回，再按 requirement 精排，返回候选素材的视频、封面、时长和描述。一般先调 tts 拿到配音时长，再把 duration_ms 传进来，过滤掉时长不够的素材。多个分镜要避免选到重复素材时，把已选的 clip_id 放进 exclude_clip_uuids。耗时秒级。没有结果时改写 query（换说法、去掉过细的限定）或放宽 requirement 再试，不要原样重试。candidates[].video_url：云端素材是永久地址，is_my_upload 为 true 的本人素材是临时地址，24 小时后失效。 */
    "material_search": {
        /** 检索词，写成「画面描述 */
        "query": string;
        /** 召回的素材数，默认 30 */
        "top_k"?: number;
        /** 这段画面的素材需求，要什么、不要什么，用于精排，如「要正面特写，不要字幕遮挡」。默认不限 */
        "requirement"?: string;
        /** 这段配音的时长（毫秒），通常是 tts 返回的 duration_ms。传了会过滤掉时长明显不够的素材 */
        "duration_ms"?: number;
        /** 已选用素材的 clip_id，最多 50 个。结果会排除与它们相似的素材，用于多个分镜之间避免重复 */
        "exclude_clip_uuids"?: Array<string>;
        /** 从哪里检索：0 仅云端素材库，1 仅本人上传的素材，2 两者混合。默认 0 */
        "recall_material_source"?: 0 | 1 | 2;
    };
    /** 搜索网页，返回标题、来源地址、摘要、站点名和发布时间。可用 sites 限定站点、block_sites 排除站点、after/before 按发布日期过滤。要找图片请用 web_image_search。一般几秒内返回。 */
    "web_search": {
        /** 搜索词。最长 72 字符（一个汉字算 2 个），超出只取前 72 字符 */
        "query": string;
        /** 返回结果数上限，1–50，默认 10 */
        "count"?: number;
        /** 只在这些站点里搜（域名，如 baijiahao.baidu.com），最多 100 个 */
        "sites"?: Array<string>;
        /** 排除这些站点（域名），最多 20 个 */
        "block_sites"?: Array<string>;
        /** 发布日期下界（含），YYYY-MM-DD，北京时间 */
        "after"?: string;
        /** 发布日期上界（含），YYYY-MM-DD，北京时间。只给 after 时上界为今天，只给 before 时不限下界 */
        "before"?: string;
    };
    /** 搜索互联网图片，返回图片地址（已转存，外网可直接访问）、宽高、所在页面地址和发布时间。可按尺寸、比例、格式过滤，block_sites 排除站点，after/before 按发布日期过滤。图片来自第三方网站，使用前注意版权。一般几秒到十几秒返回。 */
    "web_image_search": {
        /** 搜索词。最长 72 字符（一个汉字算 2 个），超出只取前 72 字符 */
        "query": string;
        /** 返回图片数上限，1–30，默认 10 */
        "count"?: number;
        /** 排除来自这些站点（域名）的图片，最多 20 个 */
        "block_sites"?: Array<string>;
        /** 发布日期下界（含），YYYY-MM-DD，北京时间 */
        "after"?: string;
        /** 发布日期上界（含），YYYY-MM-DD，北京时间。只给 after 时上界为今天，只给 before 时不限下界 */
        "before"?: string;
        /** 图片尺寸：small（≤300px）/ medium（300–600px）/ large（600–1080px）/ xlarge（>1080px），不传为不限 */
        "image_size"?: "small" | "medium" | "large" | "xlarge";
        /** 图片比例：tall（细长竖图）/ portrait（竖图）/ square（方图）/ landscape（横图）/ wide（细长横图），不传为不限 */
        "image_ratio"?: "tall" | "portrait" | "square" | "landscape" | "wide";
        /** 图片格式，不传为不限。jpg 和 jpeg 是两个独立取值，只按文件声明的格式匹配 */
        "image_format"?: "jpg" | "jpeg" | "png" | "gif" | "bmp";
        /** 可选：严格过滤不适宜内容（色情、暴恐等），开启后部分搜索词可能没有结果。默认 false */
        "safe_search"?: boolean;
    };
    /** 生成图片。
     *
     * 各模型的分辨率（括号内为不填时的默认值）、背景和参考图上限：
     * - doubao-seedream-5-0-260128：已下线，调用会失败，请改用 doubao-seedream-5-0-flash-260915 / doubao-seedream-5-5-261028
     * - doubao-seedream-5-0-pro-260628：1K、2K（默认 1K）；background 可选；参考图最多 10 张
     * - doubao-seedream-5-0-flash-260915：1K、2K（默认 1K）；background 可选；参考图最多 10 张
     * - doubao-seedream-5-5-261028：1K、2K（默认 1K）；background 可选；参考图最多 10 张 */
    "image_generation": {
        /** 模型，各模型差异见工具描述 */
        "model": "doubao-seedream-5-0-260128" | "doubao-seedream-5-0-pro-260628" | "doubao-seedream-5-0-flash-260915" | "doubao-seedream-5-5-261028";
        /** 画面描述 */
        "prompt": string;
        /** 参考图片的公网地址，上限随模型不同，见工具描述 */
        "reference_image_urls"?: Array<string>;
        /** 宽高比（宽:高） */
        "ratio": "1:1" | "4:3" | "3:4" | "16:9" | "9:16" | "3:2" | "2:3" | "21:9";
        /** 分辨率，不填用模型默认值；各模型支持的取值见工具描述 */
        "resolution"?: "1K" | "2K";
        /** 背景：transparent 透明背景（输出 png）、opaque 不透明背景；不填为不透明 */
        "background"?: "transparent" | "opaque";
        /** 一次生成几张，默认 1。目前可用的模型都只支持 1（原先唯一支持多张的 doubao-seedream-5-0-260128 已下线），要多张请多次调用 */
        "number"?: number;
    };
    /** 生成视频。
     * 支持纯文生视频、首尾帧生视频、参考素材（图片、视频、音频）生视频；首尾帧不能和参考素材同时使用。
     *
     * 各模型的时长、分辨率（括号内为不填时的默认值）和参考图片/视频/音频上限：
     * - doubao-seedance-2-0-260128：4-15 秒；480p、720p、1080p、4k（默认 720p）；9/3/3
     * - doubao-seedance-2-0-fast-260128：4-15 秒；480p、720p（默认 720p）；9/3/3
     * - doubao-seedance-2-0-mini-260615：4-15 秒；480p、720p（默认 720p）；9/3/3
     * - doubao-seedance-2-5-260628：4-30 秒；480p、720p、1080p、4k（默认 720p）；30/10/10
     * - doubao-seedance-2-5-flash-261115：4-30 秒；480p、720p（默认 720p）；10/5/5
     * - MiniMax-H3：4-15 秒；768p、2k（默认 768p）；9/3/3
     * - MiniMax-H3-Highspeed：4-15 秒；480p、768p（默认 768p）；9/3/3
     * - MiniMax-H3-Lite：4-15 秒；480p、768p（默认 768p）；9/3/3
     * - MiniMax-H3-Max：5-15 秒；480p、768p（默认 768p）；9/3/3
     * - wan3.0-video：无参考视频时 2-30 秒，有参考视频时参考视频总时长加输出时长不超过 30 秒；480p、720p、1080p（默认 720p）；10/5/5
     * - wan3.0-video-prime：无参考视频时 2-30 秒，有参考视频时参考视频总时长加输出时长不超过 30 秒；480p、720p、1080p（默认 720p）；10/5/5 */
    "video_generation": {
        /** 模型，各模型的时长、分辨率和参考素材上限见工具描述 */
        "model": "doubao-seedance-2-0-260128" | "doubao-seedance-2-0-fast-260128" | "doubao-seedance-2-0-mini-260615" | "doubao-seedance-2-5-260628" | "doubao-seedance-2-5-flash-261115" | "MiniMax-H3" | "MiniMax-H3-Highspeed" | "MiniMax-H3-Lite" | "MiniMax-H3-Max" | "wan3.0-video" | "wan3.0-video-prime";
        /** 画面和运镜描述 */
        "prompt": string;
        /** 视频时长，单位毫秒，按秒向上取整；范围随模型不同，见工具描述 */
        "duration_ms": number;
        /** 宽高比（宽:高） */
        "ratio": "1:1" | "4:3" | "3:4" | "16:9" | "9:16" | "21:9";
        /** 分辨率，不填用模型默认值；各模型支持的取值见工具描述 */
        "resolution"?: "480p" | "720p" | "768p" | "1080p" | "2k" | "4k";
        /** 首尾帧图片的公网地址：1 张为首帧，2 张依次为首帧、尾帧；不能和参考素材同时使用 */
        "first_last_frame_urls"?: Array<string>;
        /** 参考图片的公网地址，上限随模型不同，见工具描述 */
        "reference_image_urls"?: Array<string>;
        /** 参考视频的公网地址，上限随模型不同，见工具描述 */
        "reference_video_urls"?: Array<string>;
        /** 参考音频的公网地址，上限随模型不同，见工具描述 */
        "reference_audio_urls"?: Array<string>;
    };
    /** 生成 OSS 直传用的预签名 PUT 地址（默认 1 小时有效）。必须给文件大小 size 和 md5；上传时用 PUT 并原样带上返回的 headers，大小或 MD5 对不上会被 OSS 拒绝。返回的 url 是上传后读取用的预签名地址，会过期；要放进 flow 项目快照（成片）的文件，把这个 url 原样写进快照，平台会转存成长期文件。交给其他工具（如 asr）读取时，要在 url 过期前调用；过期后重新上传，不要复用存下来的旧 url。 */
    "oss_upload_presign": {
        /** 文件字节数，上传时 body 长度必须与之一致；单文件最大 5GiB */
        "size": number;
        /** 文件 MD5，32 位 hex 或 base64（16 字节摘要）；上传时 body 的 MD5 必须与之一致 */
        "md5": string;
        /** 原文件名，只用来取扩展名拼进 key */
        "file_name"?: string;
        /** 文件 MIME 类型，如 video/mp4；给了就签进 URL，上传时必须带同样的 Content-Type */
        "content_type"?: string;
        /** URL 有效期（秒），默认 3600，范围 60~86400 */
        "expire_seconds"?: number;
    };
    /** 列出用户自己资产库（我的素材）里一个目录下的文件夹与素材，像 ls 一样只列这一层，可按类型、理解状态过滤并分页。返回的 asset_id 用于 asset_get / asset_move / asset_delete。资产库跨项目共享。秒级返回。视频、音频的 url 是临时地址，几小时后失效。 */
    "asset_list": {
        /** 要列的文件夹（asset_list 返回的 folders[].folder_id），默认 0 根目录；不存在或不是本人的返回错误 */
        "folder_id"?: number;
        /** 只列这类素材：video 视频、image 图片、audio 音频；默认都列。不影响文件夹 */
        "type"?: "video" | "image" | "audio";
        /** 只列这个理解状态的素材；默认都列。不影响文件夹 */
        "status"?: "ready" | "processing" | "failed";
        /** 排序字段：ctime 入库时间（默认）、mtime 更新时间 */
        "order_by"?: "ctime" | "mtime";
        /** 排序方向，默认 desc 新的在前 */
        "order"?: "desc" | "asc";
        /** 第几页，从 1 开始，默认 1 */
        "page"?: number;
        /** 每页条数，文件夹与素材合计，默认 20，最多 500 */
        "page_size"?: number;
    };
    /** 按 asset_id 查资产库素材的最新信息与地址，可带理解摘要。秒级返回。视频、音频的 url 是临时地址，几小时后失效。 */
    "asset_get": {
        /** 要查的素材（asset_list 返回的 asset_id），最多 50 个 */
        "asset_ids": Array<number>;
        /** 是否带上理解摘要（画面内容描述等，理解完成的素材才有），默认 false */
        "with_summary"?: boolean;
    };
    /** 把一个文件加进用户的资产库（跨项目共享），视频和图片会自动送去理解，理解进度用 asset_get 查；理解完成后 material_search 检索本人素材时能召回它。会扣用户积分：理解视频按时长 0.25 积分/秒，图片按张计；积分不足时拒绝入库。调用前应告知用户并征得同意。要在资产库保留生成的视频，请先用 asset_list 确认，尚未入库时用本工具登记视频地址。秒级返回，理解在后台进行。 */
    "asset_add": {
        /** 要入库的文件地址。只收两类：B 站图床的图片（https://i0.hdslb.com/bfs/ 开头）、素材库存储里的音视频；其他地址会被拒绝 */
        "url": string;
        /** 资产库里显示的文件名，如 开场.mp4。素材类型按 url 的扩展名判断，与 name 无关 */
        "name": string;
        /** 放进哪个文件夹（asset_list 返回的 folder_id），默认 0 根目录 */
        "folder_id"?: number;
        /** 音视频时长（毫秒）。视频必填且不少于 3000，音频不少于 1000；图片不填。理解按它计费 */
        "duration_ms"?: number;
        /** 封面图地址，可选 */
        "cover_url"?: string;
    };
    /** 把资产库里的素材移到另一个文件夹（或根目录）。不存在、已删除或不是本人的素材跳过并列在 missing；一个都没移动时返回错误。秒级返回。 */
    "asset_move": {
        /** 要移动的素材（asset_id），最多 200 个 */
        "asset_ids": Array<number>;
        /** 目标文件夹（asset_list 返回的 folder_id），0 为根目录 */
        "target_folder_id": number;
    };
    /** 从用户资产库删除素材。删除不可恢复；资产库跨项目共享，其他项目里用到这些素材的画面也会播不了。调用前应向用户列出要删的素材并征得同意。不是本人的或已删除的素材跳过；一个都没删掉时返回错误。秒级返回。 */
    "asset_delete": {
        /** 要删除的素材（asset_id），最多 200 个 */
        "asset_ids": Array<number>;
    };
    /** 在用户资产库里新建文件夹。目前只能建在根目录，文件夹里不能再建文件夹；同一层不能重名。秒级返回。 */
    "asset_folder_create": {
        /** 文件夹名，同一层不能重名 */
        "name": string;
        /** 建在哪个文件夹下，默认 0 根目录。目前只支持根目录，传其他值会报错 */
        "parent_folder_id"?: number;
    };
    /** 删除用户资产库里的一个空文件夹；文件夹里还有素材时会失败，先把素材移走或删掉。删除不可恢复，调用前应征得用户同意。秒级返回。 */
    "asset_folder_delete": {
        /** 要删除的文件夹（asset_list 返回的 folder_id） */
        "folder_id": number;
    };
    /** 查当前用户（项目所属用户）还剩多少花生米（积分），判断够不够用看 total_remain，与网页显示的余额一致。只读，不扣花生米，秒级返回。在开工前、一次派多个子 agent 或启动 workflow 前、要批量调用付费工具或跑长任务前各查一次，不要轮询。估算花费：先做一小部分，再查一次，用两次 total_remain 的差推算全部做完要多少，留出余量。不够或吃紧时，先告诉用户预计花费和当前余额，让用户决定缩小范围、分批做还是充值，再继续；不要不提醒就把花生米花光。查询失败不代表余额不足：告诉用户余额暂时查不到，不要自行判定余额不足。 */
    "get_point_balance": Record<string, unknown>;
}
/** 声明了出参 schema 的工具：结果的 structuredContent。 */
interface GatewayToolResults {
    "list_voices": {
        "voices": Array<{
            "name": string;
            /** 0 公共音色、1 克隆音色，原样传给 tts 的 voice_type */
            "voice_type": 0 | 1;
            /** 音色封面图 URL；上游没有封面时不返回。Voice cover image URL; omitted when unavailable */
            "cover"?: string;
            "caption"?: string;
            "tags"?: Array<string>;
            /** 公共音色所属分类，可作为入参 category 的取值；克隆音色没有分类 */
            "category"?: string;
            /** 该音色可选的合成版本，第一项是推荐版本；选哪个版本就把那一项的 voice_id 传给 tts */
            "engines": Array<{
                /** 传给 tts 的 voice_id；同一音色的不同版本 voice_id 不同 */
                "voice_id": number;
                /** 合成版本，影响音质与计费：精准自然版、情感充沛版、标准朗读版，价格依次降低 */
                "model_name"?: string;
                /** 这个版本的试听样音（一段固定的示范朗读，音频地址），播放不扣积分；用户想先听听音色时直接给这个地址，不要为试听调用 tts。地址可能带签名（7 天内有效），要原样使用，去掉签名打不开。没有样音时不返回。Sample of this version (a fixed demo reading */
                "preview_url"?: string;
            }>;
        }>;
    };
    "tts": {
        /** 配音音频（wav）公网地址，带签名、7 天内有效，要原样使用；写进成片后平台会转存 */
        "audio_url": string;
        /** SRT 字幕全文。仅 subtitle=true 且字幕生成成功时返回；字幕失败不影响音频 */
        "srt"?: string;
        /** 音频总时长（毫秒），可直接用作 search_video_material 的 duration_ms */
        "duration_ms"?: number;
    };
    "asr": {
        /** 全文，各句依次拼接；没识别出语音时为空 */
        "text": string;
        /** 分句结果，时间单位毫秒；没识别出语音时为空数组 */
        "sentences": Array<{
            "text": string;
            "start_ms": number;
            "end_ms": number;
            /** 逐字时间轴，仅 word_timestamps=true 时返回 */
            "words"?: Array<{
                "text": string;
                "start_ms": number;
                "end_ms": number;
            }>;
        }>;
        /** 音频总时长（毫秒） */
        "duration_ms": number;
    };
    "recommend_bgm": {
        /** 服务对 prompt 的理解 */
        "interpreted"?: {
            /** prompt 被当成 script（文稿）还是 request（配乐描述） */
            "kind"?: string;
            /** 从 prompt 理解出的视频内容 */
            "summary": string;
            /** 从 prompt 理解出的配乐需求；选得不准时先看这里是否理解偏了，再改 prompt */
            "style": string;
            /** true 表示 prompt 里明确说了不要背景音乐 */
            "off"?: boolean;
            /** 理解 prompt 失败的原因；此时按原话直接检索 */
            "error"?: string;
        };
        /** 判定的视频题材 */
        "topic"?: string;
        /** rerank=true 且精排成功时的首选 */
        "selected"?: {
            /** 精选的曲目 sid，详情见 tracks 里同 sid 的那一项 */
            "sid": number;
            /** 选它的理由 */
            "reason"?: string;
        };
        "rerank": {
            "requested": boolean;
            /** 精排是否成功；false 时 selected 为空，可自己从 tracks 里挑 */
            "applied": boolean;
            /** true 表示需求里明确说了不要背景音乐 */
            "off"?: boolean;
            /** 精排没成功的原因 */
            "error"?: string;
        };
        /** 候选曲目，按语义相似度排序；为空表示过滤条件下没有合适的曲子 */
        "tracks": Array<{
            /** 曲目 id，即花生项目的 bgm_id */
            "sid": number;
            /** 语义召回名次，1 最相近 */
            "rank": number;
            /** 语义相似度，只在同一次结果内可比 */
            "sim": number;
            "name": string;
            "author"?: string;
            /** 时长（毫秒） */
            "duration_ms": number;
            /** 可直接播放/下载的音频地址 */
            "play_url": string;
            "cover_url"?: string;
            /** 是否 AI 原创曲 */
            "is_ai": boolean;
            /** 品类 */
            "category"?: string;
            /** 适合的视频题材 */
            "scene"?: string;
            "emotion": {
                /** 情绪极性：正向/中性/负向 */
                "polarity"?: string;
                /** 主情绪 */
                "primary"?: string;
                /** 情绪走向，如 平稳、递进、爆发 */
                "arc"?: string;
            };
            /** 节奏快慢 */
            "tempo"?: string;
            "bpm_range"?: string;
            /** 无、哼唱 或 有歌词 */
            "vocal"?: string;
            /** 副歌进入时间点（分:秒），可用于卡点 */
            "chorus_entry"?: Array<string>;
            /** 建议从第几秒开始播放（跳过前奏） */
            "start_sec"?: number;
            /** 积分响度 LUFS；配人声时 BGM 一般比人声低 12 LU 左右 */
            "loudness"?: number;
        }>;
    };
    "list_bgm": {
        /** 列表模式的结果（精简字段，没有播放地址） */
        "tracks"?: Array<{
            /** 曲目 id，即花生项目的 bgm_id；点查详情时传它 */
            "sid": number;
            "name": string;
            "author"?: string;
            "duration_ms": number;
            "category"?: string;
            /** 适合的视频题材 */
            "scene"?: string;
            /** 主情绪 */
            "emotion"?: string;
            "tempo"?: string;
            "vocal"?: string;
            /** 是否 AI 原创曲 */
            "is_ai": boolean;
        }>;
        /** 符合条件的总首数；大于 page*page_size 说明还有下一页 */
        "total"?: number;
        "page"?: number;
        "page_size"?: number;
        /** 当前其它筛选条件下各品类的曲目数，可用于 category 过滤 */
        "categories"?: Array<{
            "name": string;
            "count": number;
        }>;
        /** 点查模式的结果（完整字段） */
        "details"?: Array<{
            "sid": number;
            "name": string;
            "author"?: string;
            /** 一句话描述这首曲子适合什么内容、情绪与节奏 */
            "caption"?: string;
            "duration_ms": number;
            /** false 表示已下架：只能看信息，不再提供播放地址，也不该再选用 */
            "available": boolean;
            /** 可直接播放/下载的音频地址 */
            "play_url"?: string;
            "cover_url"?: string;
            "is_ai": boolean;
            "category"?: string;
            "scene"?: string;
            "emotion": {
                /** 情绪极性：正向/中性/负向 */
                "polarity"?: string;
                /** 主情绪 */
                "primary"?: string;
                /** 情绪走向，如 平稳、递进、爆发 */
                "arc"?: string;
            };
            "tempo"?: string;
            "bpm_range"?: string;
            "vocal"?: string;
            "lyrics_lang"?: string;
            /** 副歌进入时间点（分:秒） */
            "chorus_entry"?: Array<string>;
            /** 建议从第几秒开始播放（跳过前奏） */
            "start_sec"?: number;
            /** 积分响度 LUFS */
            "loudness"?: number;
        }>;
        /** 曲库里没有的 sid */
        "not_found"?: Array<number>;
    };
    "generate_bgm": {
        /** 生成的曲子，通常两首，可以挑一首用 */
        "tracks": Array<{
            /** mp3 公网地址，带签名、7 天内有效，要原样使用；写进成片后平台会转存 */
            "bgm_url": string;
            /** 时长（毫秒） */
            "duration_ms": number;
        }>;
    };
    "mt_to_video": {
        /** 成片地址 */
        "video_url": string;
        /** 实际输出宽度（像素） */
        "width": number;
        /** 实际输出高度（像素） */
        "height": number;
        /** 实际输出帧率 */
        "fps": number;
        /** 实际时长（毫秒） */
        "duration_ms": number;
    };
    "person_matting": {
        /** 透明人物前景视频：webm（VP9，带透明通道，straight alpha，未预乘），公网可访问，长期有效。颜色是输入原画，背景透明，宽高和人物位置与输入逐帧对应，无音轨。输出第 i 帧对应输入跳过预热段后的第 i 帧 */
        "video_url": string;
        /** 输出宽度（像素），等于输入宽度 */
        "width": number;
        /** 输出高度（像素），等于输入高度 */
        "height": number;
        /** 输出帧率，固定 30 */
        "fps": number;
        /** 输出时长（毫秒），等于输入时长减去预热段 */
        "duration_ms": number;
    };
    "material_search": {
        /** 候选素材，按推荐度降序；为空表示没有合适的素材 */
        "candidates": Array<{
            /** 素材 ID，可放进 exclude_clip_uuids */
            "clip_id": string;
            /** 素材视频（mp4）地址。云端素材是永久地址；is_my_upload 为 true 的本人素材是临时地址，24 小时后失效 */
            "video_url": string;
            /** 封面图地址 */
            "cover_url"?: string;
            /** 素材时长（毫秒） */
            "duration_ms": number;
            /** 画面描述 */
            "description"?: string;
            /** 命中的检索词 */
            "matched_query"?: string;
            /** 是否当前用户上传的素材，为 false 时省略 */
            "is_my_upload"?: boolean;
        }>;
    };
    "web_search": {
        /** 网页搜索结果，按相关性排序 */
        "results": Array<{
            /** 标题 */
            "title": string;
            /** 来源页面地址 */
            "url": string;
            /** 发布时间，Unix 毫秒。来源没有发布时间时省略 */
            "date"?: number;
            /** 正文摘要 */
            "summary"?: string;
            /** 站点名，如 百家号 */
            "site_name"?: string;
        }>;
    };
    "web_image_search": {
        /** 图片搜索结果，按相关性排序 */
        "results": Array<{
            /** 标题 */
            "title": string;
            /** 图片所在的来源页面地址 */
            "url": string;
            /** 发布时间，Unix 毫秒。来源没有发布时间时省略 */
            "date"?: number;
            /** 图片本身 */
            "image": {
                /** 图片地址，已转存，外网可直接访问 */
                "url": string;
                /** 宽（像素），未知时省略 */
                "width"?: number;
                /** 高（像素），未知时省略 */
                "height"?: number;
            };
        }>;
    };
    "image_generation": {
        "requested_count": number;
        "partial"?: boolean;
        "image_urls": Array<string>;
        "width": number;
        "height": number;
        "format": string;
    };
    "video_generation": {
        "video_url": string;
        "duration_ms": number;
        "width": number;
        "height": number;
    };
    "oss_upload_presign": {
        /** 预签名上传地址 */
        "upload_url": string;
        /** 上传用的 HTTP 方法，固定 PUT */
        "method": string;
        /** 上传时必须原样带上的请求头（含 Content-MD5 与 Content-Length），缺一个或改一个都会签名失败 */
        "headers": Record<string, string>;
        /** 上传成功后可直接 GET 读取对象的预签名地址，与 upload_url 同时过期 */
        "url": string;
        /** upload_url 与 url 的过期时间，unix 秒 */
        "expires_at": number;
    };
    "asset_list": {
        /** 当前目录下的文件夹（只在根目录有；文件夹里不能再建文件夹），排在素材之前占用分页 */
        "folders": Array<{
            /** 文件夹 id；传给 asset_list 的 folder_id 列出其中素材 */
            "folder_id": number;
            /** 文件夹名 */
            "name": string;
            /** 文件夹里的素材数（全部类型、全部状态） */
            "file_count": number;
        }>;
        /** 当前目录下的素材 */
        "assets": Array<{
            /** 素材 id，传给其他 asset_* 工具的 asset_ids */
            "asset_id": number;
            /** 素材类型：video 视频、image 图片、audio 音频 */
            "type": "video" | "image" | "audio";
            /** 文件名 */
            "name": string;
            /** 所在文件夹，0 为根目录 */
            "folder_id": number;
            /** 理解状态：ready 理解完成（有理解摘要，可被 material_search 检索本人素材时召回）、processing 理解中、failed 理解失败或积分不足、not_analyzed 历史项目上传的素材（没有理解，不会被检索召回，地址可直接使用） */
            "status": "ready" | "processing" | "failed" | "not_analyzed";
            /** 文件地址。图片是永久地址；视频、音频是临时地址，几小时后失效，过期后重新调 asset_list 或 asset_get 取 */
            "url"?: string;
            /** 封面图地址 */
            "cover_url"?: string;
            /** 时长（毫秒），图片没有 */
            "duration_ms"?: number;
            /** 文件大小（字节） */
            "file_size"?: number;
            /** 入库时间，Unix 毫秒 */
            "created_at"?: number;
        }>;
        /** 当前目录下文件夹与素材的总数，用于翻页 */
        "total": number;
        /** 后面是否还有更多（page+1 继续取） */
        "has_more": boolean;
    };
    "asset_get": {
        /** 查到的素材，按入参顺序 */
        "assets": Array<{
            /** 素材 id，传给其他 asset_* 工具的 asset_ids */
            "asset_id": number;
            /** 素材类型：video 视频、image 图片、audio 音频 */
            "type": "video" | "image" | "audio";
            /** 文件名 */
            "name": string;
            /** 所在文件夹，0 为根目录 */
            "folder_id": number;
            /** 理解状态：ready 理解完成（有理解摘要，可被 material_search 检索本人素材时召回）、processing 理解中、failed 理解失败或积分不足、not_analyzed 历史项目上传的素材（没有理解，不会被检索召回，地址可直接使用） */
            "status": "ready" | "processing" | "failed" | "not_analyzed";
            /** 文件地址。图片是永久地址；视频、音频是临时地址，几小时后失效，过期后重新调 asset_list 或 asset_get 取 */
            "url"?: string;
            /** 封面图地址 */
            "cover_url"?: string;
            /** 时长（毫秒），图片没有 */
            "duration_ms"?: number;
            /** 文件大小（字节） */
            "file_size"?: number;
            /** 入库时间，Unix 毫秒 */
            "created_at"?: number;
            /** 理解摘要（JSON 字符串），只在 with_summary=true 且理解完成时返回 */
            "summary"?: string;
        }>;
        /** 查不到的 asset_id（不存在、已删除或不是本人的） */
        "missing"?: Array<number>;
    };
    "asset_add": {
        /** 新素材的 id */
        "asset_id": number;
        /** 入库后的理解状态：processing 已送去理解（完成后用 asset_get 查）、ready 无需理解（如音频）、failed 入库即失败 */
        "status": "ready" | "processing" | "failed";
    };
    "asset_move": {
        /** 恒为 true；一个都没移动时工具返回错误而不是 false */
        "ok": boolean;
        /** 已在目标文件夹的 asset_id（含本来就在那里的），按入参顺序 */
        "moved"?: Array<number>;
        /** 没有移动的 asset_id（不存在、已删除或不是本人的），按入参顺序 */
        "missing"?: Array<number>;
    };
    "asset_delete": {
        /** 恒为 true；失败时工具返回错误而不是 false */
        "ok": boolean;
    };
    "asset_folder_create": {
        /** 新文件夹 id */
        "folder_id": number;
        /** 文件夹名 */
        "name": string;
    };
    "asset_folder_delete": {
        /** 恒为 true；失败时工具返回错误而不是 false */
        "ok": boolean;
    };
    "get_point_balance": {
        /** 现在能用的花生米，与网页显示的余额一致，判断够不够用看这个值。等于 package_remain + single_remain，已去掉过期的，不含 frozen_amount。进行中的模型调用和还没结束的异步工具任务结束时才扣，还没从这里扣掉 */
        "total_remain": number;
        /** total_remain 里来自会员套餐，以及赠送、奖励、退款的部分 */
        "package_remain": number;
        /** total_remain 里单独购买的花生米包（含企业发放、采购） */
        "single_remain": number;
        /** 进行中的功能预先冻结的花生米，已从余额里划出，不计入 total_remain。功能结束后按实际用量结算，没用完的退回 total_remain */
        "frozen_amount": number;
    };
}
type GatewayToolName = keyof GatewayToolArgs;
/** 工具名 → 网关描述。 */
declare const GATEWAY_TOOLS: Record<GatewayToolName, {
    description: string;
}>;

/** 按 voice_type 列出当前用户可用的配音音色：0 公共音色、1 本人的克隆音色（必填，两类都要时分两次调用）。公共音色可以用 category 只看一类，取值只能是：知识、商业、科技、资讯、故事、情感、趣味、体育、男性、女性（其中男性、女性是不偏题材的通用男声、女声）；不填返回全部公共音色，内容较多。每个音色带 voice_type（0 公共、1 克隆）和 engines，engines 每项是一个合成版本（model_name）及其 voice_id，第一项是推荐版本；调用 tts 时传所选版本那一项的 voice_id 和该音色的 voice_type。调用 tts 前先用本工具选音色。用户想先试听再选时，给他 engines 里的 preview_url（预录样音，不扣积分），不要逐个音色调 tts 合成试听：tts 每次调用都按字数扣用户积分。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function listVoices(args: GatewayToolArgs["list_voices"], opts?: GatewayOpts): Promise<GatewayToolResults["list_voices"]>;
/** 文本转语音。音色和合成版本用 list_voices 返回的 voice_id 指定，voice_type 传该音色的 voice_type（0 公共、1 克隆）；合成版本影响音质与计费。整段文本一次传入，在后台排队执行，耗时随文本长度增加。返回音频地址和音频总时长；subtitle=true 时另外返回 SRT 字幕。audio_url 带签名、7 天内有效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。每次调用都按字数扣用户积分；只是让用户试听、比较音色时，用 list_voices 的 preview_url（预录样音，不扣积分），不要为试听调本工具。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function tts(args: GatewayToolArgs["tts"], opts?: GatewayOpts): Promise<GatewayToolResults["tts"]>;
/** 语音识别（中文普通话），把一段音频转成全文和带时间轴的分句。audio_url 必须是公网可直接下载的 http(s) 地址，文件不超过 500MB、时长不超过 1 小时。可选 post_process 在识别后处理：有大纲或只想修错字用 correct（reference_text 可不传），有逐字稿用 align（reference_text 必填）。word_timestamps=true 时每句额外返回逐字时间轴。纯音乐或静音会成功返回空文本。在后台排队执行，耗时随音频长度增加。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function asr(args: GatewayToolArgs["asr"], opts?: GatewayOpts): Promise<GatewayToolResults["asr"]>;
/** 从花生 BGM 曲库推荐背景音乐。prompt 直接传用户原话：视频文稿，或想要什么样的歌，或两者都有。返回候选曲目（含可播放地址、时长、情绪、节奏、副歌点、建议起播秒、响度）和服务对 prompt 的理解（interpreted）；rerank=true 时再由模型精选一首放在 selected 并给出理由。tracks 里的 sid 就是花生项目的 bgm_id。想换一首：把不满意的 sid 放进 exclude_sids 再调一次，或在 prompt 里补充想要的变化。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function recommendBgm(args: GatewayToolArgs["recommend_bgm"], opts?: GatewayOpts): Promise<GatewayToolResults["recommend_bgm"]>;
/** 查花生 BGM 曲库。不传 sids 时按条件分页列出曲目（精简信息，不含播放地址）；传 sids 时返回这些曲目的详情（含一句话描述 caption、可播放地址、副歌点、建议起播秒、响度）。sid 就是花生项目的 bgm_id。想按视频内容自动挑歌用 recommend_bgm。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function listBgm(args: GatewayToolArgs["list_bgm"], opts?: GatewayOpts): Promise<GatewayToolResults["list_bgm"]>;
/** 用 AI 现写一首背景音乐。两种用法：只有想法时给 prompt（一句话描述风格、情绪、用途），歌词由模型写；已经写好歌词时给 lyrics（用 [Verse]、[Chorus] 等标签分段），同时必须给 title 和 tags。要纯音乐传 instrumental=true。每次调用都会扣费，一次生成两首、每首约 2 分钟，生成约需 1 分钟。想从现成曲库里挑歌用 recommend_bgm。内容被审核拒绝时要改写描述或歌词，原样重投不会成功。tracks[].bgm_url 带签名、7 天内有效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function generateBgm(args: GatewayToolArgs["generate_bgm"], opts?: GatewayOpts): Promise<GatewayToolResults["generate_bgm"]>;
/** 用 mighty 渲染引擎把 MT 工程渲染成 mp4。本工具不生成 MT 工程，也不录制网页（录网页用沙箱里的 html-to-video 命令）。
 * - 输入：project 是 MT 工程的 JSON 对象；target_prefab_id 可只渲染其中某个 prefab。
 * - 返回：video_url（mp4）、width/height/fps、duration_ms（成片时长）。video_url 带签名、有时效，要原样使用（去掉签名打不开）；写进成片的地址平台会转存，不用重新上传。
 * - 失败：project 不是合法的 MT 工程时调用直接返回错误；素材下载失败、渲染或上传出错时任务失败，返回错误信息。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function mtToVideo(args: GatewayToolArgs["mt_to_video"], opts?: GatewayOpts): Promise<GatewayToolResults["mt_to_video"]>;
/** 把视频里的真人抠出来，输出一条带透明通道的人物前景视频（webm），背景透明，人物颜色和位置与原视频逐帧一致，合成由调用方自己做。只处理真人，不处理物体和动物；人手里拿的东西可能抠不完整。
 * - 输入：source_video_url 必须是公网可直接下载的 http(s) 视频地址，要求恒定 30fps、宽高都是偶数、长边不超过 3840、不超过 600 秒、文件不超过 1GB。这段画面前面还有同一镜头的画面时，可以把前 1 秒一起传进来并设 warmup_ms=1000，开头的抠像更稳定。
 * - 返回：video_url 是长期有效的公网地址。
 * - 耗时：秒级到分钟级，约为视频时长的 2 倍，另有排队时间。
 * - 失败：视频不符合要求时按提示修改后再调用；提示可以重试的失败可以原样重试。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function personMatting(args: GatewayToolArgs["person_matting"], opts?: GatewayOpts): Promise<GatewayToolResults["person_matting"]>;
/** 按画面描述检索视频素材：先召回，再按 requirement 精排，返回候选素材的视频、封面、时长和描述。一般先调 tts 拿到配音时长，再把 duration_ms 传进来，过滤掉时长不够的素材。多个分镜要避免选到重复素材时，把已选的 clip_id 放进 exclude_clip_uuids。耗时秒级。没有结果时改写 query（换说法、去掉过细的限定）或放宽 requirement 再试，不要原样重试。candidates[].video_url：云端素材是永久地址，is_my_upload 为 true 的本人素材是临时地址，24 小时后失效。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function materialSearch(args: GatewayToolArgs["material_search"], opts?: GatewayOpts): Promise<GatewayToolResults["material_search"]>;
/** 搜索网页，返回标题、来源地址、摘要、站点名和发布时间。可用 sites 限定站点、block_sites 排除站点、after/before 按发布日期过滤。要找图片请用 web_image_search。一般几秒内返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function webSearch(args: GatewayToolArgs["web_search"], opts?: GatewayOpts): Promise<GatewayToolResults["web_search"]>;
/** 搜索互联网图片，返回图片地址（已转存，外网可直接访问）、宽高、所在页面地址和发布时间。可按尺寸、比例、格式过滤，block_sites 排除站点，after/before 按发布日期过滤。图片来自第三方网站，使用前注意版权。一般几秒到十几秒返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function webImageSearch(args: GatewayToolArgs["web_image_search"], opts?: GatewayOpts): Promise<GatewayToolResults["web_image_search"]>;
/** 生成图片。
 *
 * 各模型的分辨率（括号内为不填时的默认值）、背景和参考图上限：
 * - doubao-seedream-5-0-260128：已下线，调用会失败，请改用 doubao-seedream-5-0-flash-260915 / doubao-seedream-5-5-261028
 * - doubao-seedream-5-0-pro-260628：1K、2K（默认 1K）；background 可选；参考图最多 10 张
 * - doubao-seedream-5-0-flash-260915：1K、2K（默认 1K）；background 可选；参考图最多 10 张
 * - doubao-seedream-5-5-261028：1K、2K（默认 1K）；background 可选；参考图最多 10 张
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function imageGeneration(args: GatewayToolArgs["image_generation"], opts?: GatewayOpts): Promise<GatewayToolResults["image_generation"]>;
/** 生成视频。
 * 支持纯文生视频、首尾帧生视频、参考素材（图片、视频、音频）生视频；首尾帧不能和参考素材同时使用。
 *
 * 各模型的时长、分辨率（括号内为不填时的默认值）和参考图片/视频/音频上限：
 * - doubao-seedance-2-0-260128：4-15 秒；480p、720p、1080p、4k（默认 720p）；9/3/3
 * - doubao-seedance-2-0-fast-260128：4-15 秒；480p、720p（默认 720p）；9/3/3
 * - doubao-seedance-2-0-mini-260615：4-15 秒；480p、720p（默认 720p）；9/3/3
 * - doubao-seedance-2-5-260628：4-30 秒；480p、720p、1080p、4k（默认 720p）；30/10/10
 * - doubao-seedance-2-5-flash-261115：4-30 秒；480p、720p（默认 720p）；10/5/5
 * - MiniMax-H3：4-15 秒；768p、2k（默认 768p）；9/3/3
 * - MiniMax-H3-Highspeed：4-15 秒；480p、768p（默认 768p）；9/3/3
 * - MiniMax-H3-Lite：4-15 秒；480p、768p（默认 768p）；9/3/3
 * - MiniMax-H3-Max：5-15 秒；480p、768p（默认 768p）；9/3/3
 * - wan3.0-video：无参考视频时 2-30 秒，有参考视频时参考视频总时长加输出时长不超过 30 秒；480p、720p、1080p（默认 720p）；10/5/5
 * - wan3.0-video-prime：无参考视频时 2-30 秒，有参考视频时参考视频总时长加输出时长不超过 30 秒；480p、720p、1080p（默认 720p）；10/5/5
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function videoGeneration(args: GatewayToolArgs["video_generation"], opts?: GatewayOpts): Promise<GatewayToolResults["video_generation"] & Record<string, unknown>>;
/** 生成 OSS 直传用的预签名 PUT 地址（默认 1 小时有效）。必须给文件大小 size 和 md5；上传时用 PUT 并原样带上返回的 headers，大小或 MD5 对不上会被 OSS 拒绝。返回的 url 是上传后读取用的预签名地址，会过期；要放进 flow 项目快照（成片）的文件，把这个 url 原样写进快照，平台会转存成长期文件。交给其他工具（如 asr）读取时，要在 url 过期前调用；过期后重新上传，不要复用存下来的旧 url。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function ossUploadPresign(args: GatewayToolArgs["oss_upload_presign"], opts?: GatewayOpts): Promise<GatewayToolResults["oss_upload_presign"]>;
/** 列出用户自己资产库（我的素材）里一个目录下的文件夹与素材，像 ls 一样只列这一层，可按类型、理解状态过滤并分页。返回的 asset_id 用于 asset_get / asset_move / asset_delete。资产库跨项目共享。秒级返回。视频、音频的 url 是临时地址，几小时后失效。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetList(args: GatewayToolArgs["asset_list"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_list"]>;
/** 按 asset_id 查资产库素材的最新信息与地址，可带理解摘要。秒级返回。视频、音频的 url 是临时地址，几小时后失效。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetGet(args: GatewayToolArgs["asset_get"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_get"]>;
/** 把一个文件加进用户的资产库（跨项目共享），视频和图片会自动送去理解，理解进度用 asset_get 查；理解完成后 material_search 检索本人素材时能召回它。会扣用户积分：理解视频按时长 0.25 积分/秒，图片按张计；积分不足时拒绝入库。调用前应告知用户并征得同意。要在资产库保留生成的视频，请先用 asset_list 确认，尚未入库时用本工具登记视频地址。秒级返回，理解在后台进行。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetAdd(args: GatewayToolArgs["asset_add"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_add"]>;
/** 把资产库里的素材移到另一个文件夹（或根目录）。不存在、已删除或不是本人的素材跳过并列在 missing；一个都没移动时返回错误。秒级返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetMove(args: GatewayToolArgs["asset_move"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_move"]>;
/** 从用户资产库删除素材。删除不可恢复；资产库跨项目共享，其他项目里用到这些素材的画面也会播不了。调用前应向用户列出要删的素材并征得同意。不是本人的或已删除的素材跳过；一个都没删掉时返回错误。秒级返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetDelete(args: GatewayToolArgs["asset_delete"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_delete"]>;
/** 在用户资产库里新建文件夹。目前只能建在根目录，文件夹里不能再建文件夹；同一层不能重名。秒级返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetFolderCreate(args: GatewayToolArgs["asset_folder_create"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_folder_create"]>;
/** 删除用户资产库里的一个空文件夹；文件夹里还有素材时会失败，先把素材移走或删掉。删除不可恢复，调用前应征得用户同意。秒级返回。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function assetFolderDelete(args: GatewayToolArgs["asset_folder_delete"], opts?: GatewayOpts): Promise<GatewayToolResults["asset_folder_delete"]>;
/** 查当前用户（项目所属用户）还剩多少花生米（积分），判断够不够用看 total_remain，与网页显示的余额一致。只读，不扣花生米，秒级返回。在开工前、一次派多个子 agent 或启动 workflow 前、要批量调用付费工具或跑长任务前各查一次，不要轮询。估算花费：先做一小部分，再查一次，用两次 total_remain 的差推算全部做完要多少，留出余量。不够或吃紧时，先告诉用户预计花费和当前余额，让用户决定缩小范围、分批做还是充值，再继续；不要不提醒就把花生米花光。查询失败不代表余额不足：告诉用户余额暂时查不到，不要自行判定余额不足。
 * 失败抛 FlowProjectError，保留官方网关返回的业务码、详情和 retryable。 */
declare function getPointBalance(args: GatewayToolArgs["get_point_balance"], opts?: GatewayOpts): Promise<GatewayToolResults["get_point_balance"]>;

/**
 * 项目快照 ProjectSnapshot：项目数据 server 的 `getSnapshot` 返回它，成片 `timeline` 的结构在同目录的 mt-project.ts。
 * `presentation`（编辑页的底部分段、左侧文稿，项目封面）只给前端展示，不进成片，不参与渲染与导出。
 * 项目页由 timeline 决定：画面轨上有带 src 的 video / image / prefab，或 pending / failed 占位时进入编辑页；
 * getSnapshot 返回 null、timelines 为空、只有普通占位或只有音频时停在全屏对话页。
 */

/** 底部缩略图的分段。 */
interface Chapter {
    /** 分段的切分时间点（秒），升序，不含 0 和片尾；空数组表示整片一段。 */
    chapters: number[];
}
/**
 * 只给编辑页左侧的文稿列表，结构对齐 SRT：数组顺序即句序号。
 * 不在预览画面里显示、不进导出；要成片字幕用 timeline.subtitles（可选），字幕已在画面里就不要写。
 */
interface Scripts {
    /** 每句 start < end，否则整份拒收；建议按 start 升序、互不重叠，违反只提示不拒收。 */
    cues: ScriptsCue[];
}
interface ScriptsCue {
    start: number;
    end: number;
    text: string;
}
/**
 * 项目封面：项目列表与左侧栏显示它（不是 hs flow publish --cover 的技能封面）。
 * - 带了就换成这张；不带保留之前的封面（不算删除）；从来没带过时列表显示平台占位图。
 * - 平台采纳快照时下载并转存，临时地址也能用；只按地址（不含查询参数）判断是不是同一张，换封面要换新地址。
 * - JPEG / PNG / WebP，地址后缀须是 .png / .jpg / .jpeg / .webp，不超过 10MB；读不到或格式不对时整份快照不被采纳。建议 16:9、不小于 640×360，竖屏成片单独出横版封面。
 * - 地址规则同成片素材：BOSS、BFS 或平台工具返回的地址；沙箱里的本地文件先用 oss_upload_presign 上传，写返回的 url。
 */
interface Cover {
    /** http / https 图片地址。 */
    url: string;
}
/** 项目当前的一版数据。 */
interface ProjectSnapshot {
    /** 单调递增，平台据此判断有没有更新。 */
    revision: number;
    /** 作品内容：用于预览与导出，也决定项目页是对话页还是编辑页（见文件头）。 */
    timeline: MTProject;
    /** 展示辅助信息：编辑页的底部分段与左侧文稿、项目封面，与 timeline 同属这个 revision；不给就没有。时间都是 timeline 上的秒。 */
    presentation?: {
        chapter?: Chapter;
        /** 只给编辑页左侧文稿列表，不在预览画面里显示、不进导出；要成片字幕用 timeline.subtitles（可选），字幕已在画面里就不要写。 */
        scripts?: Scripts;
        /** 项目封面，规则见 Cover：不带时保留之前的封面。 */
        cover?: Cover;
    };
}

/**
 * 项目编辑方法目录：前端的每个写操作是一个 method，平台把 params 校验后交给项目数据 server 上实现了该方法的工具。
 * 作者在 `FlowProjectProvider` 上按 handler 名实现，参数按这里的定义。
 */

/** 编辑方法名。对外类型手写、不从 zod 推导：SDK 已把 zod 打进自己的产物，使用方不必安装；与下面目录的一致性由 typecheck 检查。 */
type ProjectMethod = 'project/rename';
/** 改项目名的参数。 */
interface ProjectRenameParams {
    /** 新项目名，1～80 字。 */
    name: string;
}
/** 参数校验器：结构与 zod 的 safeParse 一致；参数与结果都是对象。 */
interface ProjectMethodCheck {
    safeParse(value: unknown): {
        success: true;
        data: Record<string, unknown>;
    } | {
        success: false;
        error: {
            issues: Array<{
                path: PropertyKey[];
                message: string;
            }>;
        };
    };
}
interface ProjectMethodSpec {
    /** FlowProjectProvider 上的方法名。 */
    handler: string;
    params: ProjectMethodCheck;
    result: ProjectMethodCheck;
}
/** 方法目录的对外视图：平台转发编辑请求前按它校验参数。 */
declare const PROJECT_METHODS: Record<ProjectMethod, ProjectMethodSpec>;
declare function isProjectMethod(method: string): method is ProjectMethod;

/** 用户项目数据提供方：插件作者实现、交给 serveFlowProject，向平台提供项目的呈现、交付与操作。 */
interface FlowProjectProvider {
    /**
     * 当前项目数据，从文件生成。平台读取时机：启动时、每次编辑成功后、每次 notifyFlowProjectUpdated 后、每轮对话结束时。
     * 返回 null、timelines 为空、画面轨只有不带 pending 的普通占位或只有音频时，项目页停在全屏对话页；
     * 画面轨上有带 src 的 video / image / prefab，或 userData.pending（或 failed）为 true 的占位，才进入编辑页。分镜一确定就交 pending 骨架，见 PROJECT-SNAPSHOT.md「页面什么时候进入编辑页」。
     */
    getSnapshot(): Promise<ProjectSnapshot | null>;
    /** 改项目名；不实现则前端没有这个入口。成功返回后平台自己重读项目数据。 */
    onProjectRename?(params: ProjectRenameParams, context: {
        signal: AbortSignal;
    }): Promise<void>;
    /**
     * 平台没采纳或没保存某一版快照时通知插件，给开发者看（写进插件自己的日志）；可选。
     * 原因平台已经交给 agent 去修，插件不用处理；返回值与抛错都被忽略。
     */
    onSnapshotRejected?(event: SnapshotRejectedEvent): void | Promise<void>;
}
/** 一版快照没被采纳或没保存。 */
interface SnapshotRejectedEvent {
    /** 平台给这一版的版本号。 */
    version: number;
    /** 原因，与交给 agent 的一致（按会话语言）。 */
    reason: string;
    /** adopt：平台读到后没采纳（结构、媒体地址等）；persist：采纳了但没能保存到平台（如文件不存在、超过 5GB）。 */
    stage: 'adopt' | 'persist';
}

/**
 * 项目数据 server：注册项目快照资源与编辑工具，握手声明项目数据标记。
 * 对外只导出 serveFlowProject（连 stdio）；createProjectServer 给测试拿未连接的 server（测试经 serveStdio 连 InMemory）。
 */

interface FlowToolErrorResult {
    isError: true;
    content: Array<{
        type: 'text';
        text: string;
    }>;
    structuredContent: FlowErrorPayload & Record<string, unknown>;
    [key: string]: unknown;
}
/** Preserve typed plugin errors before the standard MCP server serializes a thrown error as text. */
declare function withFlowErrors<A extends unknown[], R>(handler: (...args: A) => R | Promise<R>): (...args: A) => Promise<R | FlowToolErrorResult>;
/** 入口文件里调用：平台读项目数据时调 getSnapshot，前端编辑时调对应的 on* 方法。 */
declare function serveFlowProject(provider: FlowProjectProvider): Promise<void>;

/**
 * 项目数据变了，通知平台重读快照（getSnapshot）：插件代码里模型工具、hook、后台任务改完文件后调用，任何插件进程都可以。
 * 模型自己改完文件用平台工具 notify_flow_project_updated，不经这里。
 */
/**
 * 编辑方法里不用调，编辑成功返回后平台会自己重读。不在花生平台时什么都不做。插件没有项目数据 server 时抛 FlowProjectError(ErrorCode.NOT_SUPPORTED)；
 * 快照没被平台采纳（结构不合法、媒体地址不允许等）时抛 FlowProjectError(ErrorCode.SNAPSHOT_REJECTED)，message 是原因。
 */
declare function notifyFlowProjectUpdated(): Promise<void>;

export { AGENT_NOTIFY, AGENT_NOTIFY_ID_MAX, AGENT_NOTIFY_MESSAGE_MAX, ErrorCode, FLOW_PROJECT_UPDATED, FlowProjectError, GATEWAY_TOOLS, HOST_CAPABILITY, HOST_LOG, HUASHENG_MCP_TOKEN_ENV, HUASHENG_MCP_URL_ENV, META_PROJECT_METHOD, publicMTProjectSchema as MTProjectSchema, PLUGIN_CODE_MAX, PROJECT_CAPABILITY, PROJECT_METHODS, PROJECT_SNAPSHOT_URI, RETRYABLE_CODES, SNAPSHOT_REJECTED, SNAPSHOT_REVISION_META, UI_EXTENSION, asErrorCode, asPluginCode, asr, assetAdd, assetDelete, assetFolderCreate, assetFolderDelete, assetGet, assetList, assetMove, closeFlowConnection, codeValue, generateBgm, getPointBalance, imageGeneration, isErrorCode, isProjectMethod, listBgm, listVoices, llm, log, materialSearch, mtToVideo, normalizePluginCode, notifyAgent, notifyFlowProjectUpdated, ossUploadPresign, personMatting, readErrorPayload, recommendBgm, reportProgress, serveFlowProject, tts, videoGeneration, webImageSearch, webSearch, withFlowErrors };
export type { AgentNotifyDelivery, AgentNotifyInput, Chapter, Cover, Crop, Fit, FlowCode, FlowErrorPayload, FlowLogLevel, FlowProjectProvider, GatewayOpts, GatewayToolArgs, GatewayToolName, GatewayToolResults, HostLogEntry, HostLogLevel, LlmBlock, LlmImageMediaType, LlmMessage, LlmRequest, LlmResult, MTAudioNode, MTComposition, MTImageNode, MTNode, MTNodeFields, MTPlaceholderNode, MTPlaceholderNodeUserData, MTPrefab, MTPrefabNode, MTProject, MTSrtStyle, MTSubtitle, MTTimeline, MTVideoNode, MTVideoNodeUserData, PluginCode, ProgressContext, ProgressReport, ProjectMethod, ProjectMethodCheck, ProjectMethodSpec, ProjectRenameParams, ProjectSnapshot, Scale, Scripts, ScriptsCue, SnapshotRejectedEvent, ThinkingEffort, Vec2 };
