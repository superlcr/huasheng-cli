import { MTProject } from './mt-project';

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

export type { Chapter, Cover, ProjectSnapshot, Scripts, ScriptsCue };
