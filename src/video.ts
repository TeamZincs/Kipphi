import {
    VideoScale,
    type BgVideoDataKPA2,
    type TimeT,
    type VideoAttachData,
} from "./chartTypes";
import type { PhiraVideo } from "./extraTypes";
import type { EventNodeSequence } from "./event";
import TC from "./time";
import { err } from "./env";
import type { Chart } from "./chart";

/// #declaration:global

/**
 * 与{@linkcode VideoScale}一一对应的Phira缩放模式字符串
 */
export const PHIRA_VIDEO_SCALES = ["cropCenter", "inside", "fit"] as const;

/**
 * 将{@linkcode VideoScale}转换为Phira的缩放模式字符串
 */
export const toPhiraScale = (scale: VideoScale) =>
    PHIRA_VIDEO_SCALES[scale] ?? PHIRA_VIDEO_SCALES[VideoScale.cropCenter];

/**
 * 将Phira的缩放模式字符串转换为{@linkcode VideoScale}
 */
export const fromPhiraScale = (scale: string): VideoScale => {
    const index = PHIRA_VIDEO_SCALES.indexOf(scale as typeof PHIRA_VIDEO_SCALES[number]);
    return index < 0 ? VideoScale.cropCenter : index;
};

/** 自动生成的视频 id 计数器（只在没有给 id 时用） */
let autoVideoId = 0;

/** {@linkcode BgVideo}的构造参数 */
export interface BgVideoInit {
    /** 稳定标识符，缺省按路径自动生成 */
    id?: string;
    /** 视频路径，**不允许为空串** */
    path: string;
    /** 起始时间 */
    time: TimeT;
    /** 缩放模式 @default VideoScale.cropCenter */
    scale?: VideoScale;
    /** Z 轴索引（PZP 扩展），`null`表示背景视频层 */
    zIndex?: number | null;
    /** 附加到判定线上（PZP 扩展），`null`表示整屏铺 */
    attach?: VideoAttachData | null;
    /** 不透明度序列（视频局部时间），`null`表示恒为1 */
    alpha?: EventNodeSequence<number> | null;
    /** 变暗程度序列（视频局部时间），`null`表示恒为0 */
    dim?: EventNodeSequence<number> | null;
}

/**
 * 谱面里的一个背景视频
 *
 * 这是 Phira / PZP 的真实结构：`extra.json` 的 `videos` 是一个**列表**，
 * 每一项从自己的 `time` 开始，**播到媒体自身的时长为止**；时间窗重叠就同时播放。
 * 这里只描述“谱面要求什么”，时长属于媒体，由播放器从视频源里取
 * （`VideoRenderingSource.duration`），数据层不存。
 *
 * 与特效的 uniform 一样，`alpha` / `dim` 是**视频局部时间**的序列
 *（0 对应该视频的 `time`），本体住在根部的 `eventNodeSequences` 里，
 * id 形如 `#video.<id>.alpha`；多个视频可以引用同一份（共享）。
 *
 * 注意 `attach` 是 PZP 扩展：Phira 里视频就是背景，`attach` 让它挂到判定线上。
 *
 * @since 3.0.0
 */
export class BgVideo {
    /** 稳定标识符；`alpha`/`dim` 序列 id 以它命名 */
    id: string;
    /** 视频路径（非空） */
    path: string;
    /** 起始时间 */
    time: TimeT;
    /** 缩放模式 */
    scale: VideoScale;
    /** Z 轴索引（PZP 扩展） */
    zIndex: number | null;
    /** 附加到判定线上（PZP 扩展） */
    attach: VideoAttachData | null;
    /** 不透明度序列（视频局部时间） */
    alpha: EventNodeSequence<number> | null;
    /** 变暗程度序列（视频局部时间） */
    dim: EventNodeSequence<number> | null;

    constructor(init: BgVideoInit) {
        this.id = init.id ?? BgVideo.makeId(init.path);
        this.path = init.path;
        this.time = [...init.time] as TimeT;
        this.scale = init.scale ?? VideoScale.cropCenter;
        this.zIndex = init.zIndex ?? null;
        this.attach = init.attach ? { ...init.attach } : null;
        this.alpha = init.alpha ?? null;
        this.dim = init.dim ?? null;
    }

    /** 按路径生成一个缺省 id */
    static makeId(path: string): string {
        const base = path.replace(/[^\w.-]+/g, "_");
        return `${base}#${autoVideoId++}`;
    }

    /** 起始拍数 */
    get startBeats(): number {
        return TC.toBeats(this.time);
    }

    /** 谱面拍数 → 视频局部拍数（变量序列的时间基准） */
    toLocalBeats(beats: number): number {
        return beats - this.startBeats;
    }

    /**
     * 求指定**谱面拍数**处的不透明度
     *
     * 序列是局部时间，这里负责换算；`null` 时恒为 1。
     */
    evalAlpha(beats: number): number {
        return this.alpha ? this.alpha.getValueAt(this.toLocalBeats(beats)) : 1;
    }

    /** 求指定**谱面拍数**处的变暗程度（`null` 时恒为 0） */
    evalDim(beats: number): number {
        return this.dim ? this.dim.getValueAt(this.toLocalBeats(beats)) : 0;
    }

    /**
     * 是否从给定拍数开始播放
     *
     * 只是“起点判断”：结束时刻取决于媒体时长，数据层不知道，
     * 由播放器用 `startBeats + duration` 自己算。
     */
    startedAt(beats: number): boolean {
        return beats >= this.startBeats;
    }

    /** 复制一份（`attach` 深拷贝，变量序列共享） */
    clone(): BgVideo {
        const ret = new BgVideo({
            id: this.id,
            path: this.path,
            time: this.time,
            scale: this.scale,
            zIndex: this.zIndex,
            attach: this.attach,
            alpha: this.alpha,
            dim: this.dim,
        });
        return ret;
    }

    /** 导出为 KPA2 数据（变量序列只存 id） */
    dumpKPA(): BgVideoDataKPA2 {
        return {
            id: this.id,
            path: this.path,
            time: [...this.time] as TimeT,
            scale: this.scale,
            ...(this.alpha ? { alpha: this.alpha.id } : {}),
            ...(this.dim ? { dim: this.dim.id } : {}),
            ...(this.zIndex !== null ? { zIndex: this.zIndex } : {}),
            ...(this.attach ? { attach: { ...this.attach } } : {})
        };
    }

    /**
     * 从 KPA2 数据创建
     *
     * 路径为空视为脏数据：告警并返回 `null`（调用方负责筛掉）。
     */
    static fromKPA2JSON(
        data: BgVideoDataKPA2,
        chart?: Chart,
        pos: string = "videos"
    ): BgVideo | null {
        const path = data.path ?? "";
        if (path === "") {
            err.VIDEO_PATH_EMPTY(pos).warn();
            return null;
        }
        return new BgVideo({
            id: data.id,
            path,
            time: data.time ?? [0, 0, 1],
            scale: data.scale ?? VideoScale.cropCenter,
            zIndex: data.zIndex ?? null,
            attach: data.attach ?? null,
            alpha: BgVideo.resolveSeq(data.alpha, chart, `${pos}.alpha`),
            dim: BgVideo.resolveSeq(data.dim, chart, `${pos}.dim`),
        });
    }

    /** 解析一个变量序列 id 引用 */
    static resolveSeq(
        id: string | undefined,
        chart: Chart | undefined,
        pos: string
    ): EventNodeSequence<number> | null {
        if (!id) {
            return null;
        }
        const seq = chart?.sequenceMap.get(id) as EventNodeSequence<number> | undefined;
        if (!seq) {
            err.ANIM_VAR_SEQUENCE_NOT_FOUND(id, pos).warn();
            return null;
        }
        return seq;
    }

    /** 按起始时间稳定排序（不打乱同一时刻的声明顺序） */
    static sort(videos: BgVideo[]): BgVideo[] {
        return videos.slice().sort((a, b) => TC.cmp(a.time, b.time));
    }
}

/**
 * 从 Phira `extra.json` 的条目创建
 *
 * `alpha` / `dim` 由调用方提供（它们要先从动画变量转成序列）。
 */
export function bgVideoFromPhira(
    video: PhiraVideo,
    vars: { alpha: EventNodeSequence<number> | null; dim: EventNodeSequence<number> | null },
    pos: string = "videos"
): BgVideo | null {
    if (!video.path) {
        err.VIDEO_PATH_EMPTY(pos).warn();
        return null;
    }
    return new BgVideo({
        path: video.path,
        time: video.time,
        scale: fromPhiraScale(video.scale),
        zIndex: video.zIndex ?? null,
        attach: video.attach ?? null,
        alpha: vars.alpha,
        dim: vars.dim,
    });
}

/// #enddeclaration
