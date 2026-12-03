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

export type { Crop, Fit, MTAudioNode, MTComposition, MTImageNode, MTNode, MTNodeFields, MTPlaceholderNode, MTPlaceholderNodeUserData, MTPrefab, MTPrefabNode, MTProject, MTSrtStyle, MTSubtitle, MTTimeline, MTVideoNode, MTVideoNodeUserData, Scale, Vec2 };
