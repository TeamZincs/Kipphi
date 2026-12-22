import type { Chart } from "../chart";
import type { TimeT, VideoAttachData } from "../chartTypes";
import { VideoScale } from "../chartTypes";
import type { EventNodeSequence } from "../event";
import { BgVideo } from "../video";
import { ComplexOperation, Operation } from "./basic";

/**
 * 往谱面里添加一个背景视频
 *
 * 视频是一个独立条目：从自己的 `time` 开始播，结束由媒体时长决定
 * （数据层不知道），所以**允许时间窗重叠**，也允许同一时刻有多个视频。
 *
 * ```ts
 * operations.do(new BgVideoAddOperation(chart, {
 *     path: "bga.mp4",
 *     time: [16, 0, 1],
 *     scale: VideoScale.cropCenter,
 * }));
 * ```
 *
 * @since 3.0.0
 */
export class BgVideoAddOperation extends Operation {
    updatesEditor = true;
    /** 真正插入的对象，`do`时确定（便于撤销/重放） */
    video!: BgVideo;
    constructor(
        public chart: Chart,
        public init: ConstructorParameters<typeof BgVideo>[0],
        /** 插入位置；缺省追加到末尾 */
        public index: number = -1
    ) {
        super();
        if (!init.path) {
            throw new Error("BgVideoAddOperation: path must not be empty");
        }
    }
    do(chart: Chart) {
        if (!this.video) {
            this.video = new BgVideo(this.init);
        }
        const index = this.index < 0 || this.index > chart.videos.length
            ? chart.videos.length
            : this.index;
        chart.videos.splice(index, 0, this.video);
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
    undo(chart: Chart) {
        const index = chart.videos.indexOf(this.video);
        if (index >= 0) {
            chart.videos.splice(index, 1);
        }
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
}

/** 删除一个背景视频 @since 3.0.0 */
export class BgVideoRemoveOperation extends Operation {
    updatesEditor = true;
    /** 被删掉时所在的位置，`do`时记下 */
    removedIndex = -1;
    constructor(public chart: Chart, public video: BgVideo) {
        super();
    }
    do(chart: Chart) {
        this.removedIndex = chart.videos.indexOf(this.video);
        if (this.removedIndex >= 0) {
            chart.videos.splice(this.removedIndex, 1);
        }
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
    undo(chart: Chart) {
        if (this.removedIndex < 0) {
            return;
        }
        chart.videos.splice(Math.min(this.removedIndex, chart.videos.length), 0, this.video);
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
}

/**
 * 修改视频的起始时间
 *
 * 变量序列是**视频局部时间**，所以改起点不会改变动画的形状，
 * 只是整条动画跟着平移。
 * @since 3.0.0
 */
export class BgVideoTimeChangeOperation extends Operation {
    updatesEditor = true;
    originalTime: TimeT;
    constructor(public chart: Chart, public video: BgVideo, public time: TimeT) {
        super();
        this.ineffective = video.time[0] === time[0]
            && video.time[1] === time[1]
            && video.time[2] === time[2];
        this.originalTime = [...video.time] as TimeT;
    }
    do(chart: Chart) {
        this.video.time = [...this.time] as TimeT;
        chart.refreshAnimVarEffectiveBeats();
    }
    undo(chart: Chart) {
        this.video.time = [...this.originalTime] as TimeT;
        chart.refreshAnimVarEffectiveBeats();
    }
}

/** 修改视频路径（不允许改成空串） @since 3.0.0 */
export class BgVideoPathChangeOperation extends Operation {
    updatesEditor = true;
    originalPath: string;
    constructor(public video: BgVideo, public path: string) {
        super();
        if (!path) {
            throw new Error("BgVideoPathChangeOperation: path must not be empty");
        }
        this.ineffective = video.path === path;
        this.originalPath = video.path;
    }
    do() {
        this.video.path = this.path;
    }
    undo() {
        this.video.path = this.originalPath;
    }
}

/** 修改视频的缩放模式 @since 3.0.0 */
export class BgVideoScaleChangeOperation extends Operation {
    updatesEditor = true;
    originalScale: VideoScale;
    constructor(public video: BgVideo, public scale: VideoScale) {
        super();
        this.ineffective = video.scale === scale;
        this.originalScale = video.scale;
    }
    do() {
        this.video.scale = this.scale;
    }
    undo() {
        this.video.scale = this.originalScale;
    }
}

/** 修改视频的 Z 轴索引（`null` = 背景视频层） @since 3.0.0 */
export class BgVideoZIndexChangeOperation extends Operation {
    updatesEditor = true;
    originalZIndex: number | null;
    constructor(public video: BgVideo, public zIndex: number | null) {
        super();
        this.ineffective = video.zIndex === zIndex;
        this.originalZIndex = video.zIndex;
    }
    do() {
        this.video.zIndex = this.zIndex;
    }
    undo() {
        this.video.zIndex = this.originalZIndex;
    }
}

/** 修改视频的附加参数（`null` = 取消附加、整屏铺） @since 3.0.0 */
export class BgVideoAttachChangeOperation extends Operation {
    updatesEditor = true;
    originalAttach: VideoAttachData | null;
    constructor(public video: BgVideo, public attach: VideoAttachData | null) {
        super();
        this.originalAttach = video.attach ? { ...video.attach } : null;
        this.ineffective = JSON.stringify(this.originalAttach) === JSON.stringify(attach);
    }
    do() {
        this.video.attach = this.attach ? { ...this.attach } : null;
    }
    undo() {
        this.video.attach = this.originalAttach ? { ...this.originalAttach } : null;
    }
}

/**
 * 替换视频的 alpha / dim 序列（`null` = 恒为 1 / 恒为 0）
 *
 * 序列本体住在根部的 `eventNodeSequences` 里，id 由视频 id 决定
 *（`#video.<id>.alpha`），所以换序列之后要重新登记一次。
 * @since 3.0.0
 */
export class BgVideoVarChangeOperation extends Operation {
    updatesEditor = true;
    original: EventNodeSequence<number> | null;
    constructor(
        public chart: Chart,
        public video: BgVideo,
        public channel: "alpha" | "dim",
        public sequence: EventNodeSequence<number> | null
    ) {
        super();
        this.original = video[channel];
        this.ineffective = this.original === sequence;
    }
    do(chart: Chart) {
        this.video[this.channel] = this.sequence;
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
    undo(chart: Chart) {
        this.video[this.channel] = this.original;
        chart.registerVideoVarSequences();
        chart.refreshAnimVarEffectiveBeats();
    }
}


/** 一次编辑视频时提交的属性补丁（只对发生变化的字段生成子操作） */
export interface BgVideoEditPatch {
    path?: string;
    time?: TimeT;
    scale?: VideoScale;
    zIndex?: number | null;
}

/**
 * 一次修改视频的路径 / 起始时间 / 缩放 / Z 轴索引。
 *
 * 编辑面板里这几项是一起提交的，拆成多条会让撤销栈里出现一串零碎操作；
 * 这里只把真正变化的字段包成子操作，整批作为一条记录。
 *
 * @example
 * ```ts
 * operations.do(new BgVideoEditOperation(chart, video, {
 *     path: "bga.mp4",
 *     time: [16, 0, 1],
 *     scale: VideoScale.cropCenter,
 *     zIndex: null,
 * }));
 * ```
 * @since 3.0.0
 */
export class BgVideoEditOperation extends ComplexOperation<Operation[]> {
    updatesEditor = true;
    constructor(chart: Chart, video: BgVideo, patch: BgVideoEditPatch) {
        const ops: Operation[] = [];
        if (patch.path !== undefined && video.path !== patch.path) {
            ops.push(new BgVideoPathChangeOperation(video, patch.path));
        }
        if (
            patch.time !== undefined
            && (video.time[0] !== patch.time[0]
                || video.time[1] !== patch.time[1]
                || video.time[2] !== patch.time[2])
        ) {
            ops.push(new BgVideoTimeChangeOperation(chart, video, patch.time));
        }
        if (patch.scale !== undefined && video.scale !== patch.scale) {
            ops.push(new BgVideoScaleChangeOperation(video, patch.scale));
        }
        if (patch.zIndex !== undefined && (video.zIndex ?? null) !== patch.zIndex) {
            ops.push(new BgVideoZIndexChangeOperation(video, patch.zIndex));
        }
        super(...ops);
        this.updatesEditor = true;
        // 视频不参与物量统计；沿用原面板的「不确定增量」语义，让谱面重数
        this.comboDelta = NaN;
        if (ops.length === 0) this.ineffective = true;
    }
}
