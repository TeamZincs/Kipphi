import { EventType, InterpreteAs, VideoScale, type TimeT, type VideoAttachData, type VideoEventNodeDataKPA2, type VideoEventNodeSequenceDataKPA2 } from "./chartTypes";
import type { PhiraVideo } from "./extraTypes";
import { EventEndNode, EventNode, EventNodeLike, EventNodeSequence, EventStartNode } from "./event";
import { CONST_EVALUATOR } from "./evaluator";
import { fixedEasing } from "./easing";
import { NodeType } from "./util";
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

/**
 * 视频事件起始节点
 *
 * 与{@linkcode EventStartNode}的区别：多了一个{@linkcode scale}字段，
 * 且节点到下一节点之间视频恒定（没有缓动的意义）。
 *
 * @since 2.2.0
 */
export class VideoEventStartNode extends EventStartNode<string> {
    /** 视频缩放模式 */
    scale: VideoScale = VideoScale.cropCenter;
    /**
     * 不透明度序列（**视频段局部时间**，0对应该视频的`time`）
     *
     * `null`表示整段恒为1。序列是谱面级共享的，登记在`chart.sequenceMap`里。
     */
    alpha: EventNodeSequence<number> | null = null;
    /** 变暗程度序列（局部时间），`null`表示整段恒为0 */
    dim: EventNodeSequence<number> | null = null;
    /** Z 轴索引（PZP 扩展），`null`表示用默认的背景视频层 */
    zIndex: number | null = null;
    /** 附加到判定线上（PZP 扩展），`null`表示整屏铺 */
    attach: VideoAttachData | null = null;
    override next!: VideoEventEndNode | EventNodeLike<NodeType.TAIL, string>;
    override previous!: VideoEventEndNode | EventNodeLike<NodeType.HEAD, string>;
    /**
     * @param time 节点时间
     * @param value 视频路径，空串表示无视频
     * @param scale 缩放模式
     */
    constructor(time: TimeT, value: string, scale: VideoScale = VideoScale.cropCenter) {
        super(time, value);
        this.scale = scale;
        // 视频段内恒定的值，缓动没有任何意义
        // @ts-expect-error 去哪那么多规矩啊
        this.evaluator = CONST_EVALUATOR;
    }
    /** 视频段局部拍数：变量序列的时间基准是视频起点 */
    get localBeats(): number {
        return TC.toBeats(this.time);
    }
    /** 求指定（谱面）拍数处的不透明度 */
    evalAlpha(beats: number): number {
        return this.alpha ? this.alpha.getValueAt(beats - this.localBeats) : 1;
    }
    /** 求指定（谱面）拍数处的变暗程度 */
    evalDim(beats: number): number {
        return this.dim ? this.dim.getValueAt(beats - this.localBeats) : 0;
    }
    override clone(offset?: TimeT): VideoEventStartNode {
        const ret = super.clone(offset) as VideoEventStartNode;
        ret.scale = this.scale;
        // 变量序列共享，不复制
        ret.alpha = this.alpha;
        ret.dim = this.dim;
        ret.zIndex = this.zIndex;
        ret.attach = this.attach ? { ...this.attach } : null;
        return ret;
    }
}

/**
 * 视频事件结束节点
 *
 * 与{@linkcode EventEndNode}的区别：值和缩放模式都代理到前一个起始节点，
 * 因为视频在段内是恒定的。（与{@linkcode BPMEndNode}的做法一致）
 *
 * @since 2.2.0
 */
export class VideoEventEndNode extends EventEndNode<string> {
    override previous!: VideoEventStartNode;
    override next!: VideoEventStartNode;

    // @ts-expect-error 强加一个getter
    override get value(): string {
        return this.previous.value;
    }
    override set value(value: string) {
        if (!this.previous) { return; }
        this.previous.value = value;
    }
    /** 缩放模式同样代理到前一个起始节点 */
    get scale(): VideoScale {
        return this.previous.scale;
    }
    set scale(scale: VideoScale) {
        if (!this.previous) { return; }
        this.previous.scale = scale;
    }
    /** 变量序列同样代理到前一个起始节点 */
    get alpha(): EventNodeSequence<number> | null {
        return this.previous.alpha;
    }
    set alpha(alpha: EventNodeSequence<number> | null) {
        if (!this.previous) { return; }
        this.previous.alpha = alpha;
    }
    get dim(): EventNodeSequence<number> | null {
        return this.previous.dim;
    }
    set dim(dim: EventNodeSequence<number> | null) {
        if (!this.previous) { return; }
        this.previous.dim = dim;
    }
    /** 附加参数同样代理到前一个起始节点 */
    get zIndex(): number | null {
        return this.previous.zIndex;
    }
    set zIndex(zIndex: number | null) {
        if (!this.previous) { return; }
        this.previous.zIndex = zIndex;
    }
    get attach(): VideoAttachData | null {
        return this.previous.attach;
    }
    set attach(attach: VideoAttachData | null) {
        if (!this.previous) { return; }
        this.previous.attach = attach;
    }
    constructor(time: TimeT) {
        super(time, "");
    }
}

/** 视频段，即一个视频的播放区间 */
export interface VideoSegment {
    /** 该视频段的起始节点 */
    node: VideoEventStartNode;
    /** 起始拍数 */
    startBeats: number;
    /** 结束拍数。最后一个视频段为Infinity */
    endBeats: number;
}

/**
 * 视频事件节点序列
 *
 * 结构与{@linkcode EventNodeSequence}完全一致（背靠背的Start/End对），
 * 但序列的语义是阶梯型的：节点处切换视频，节点之间视频恒定。
 *
 * 序列中的第一个节点必定位于[0, 0, 1]，缺失时会自动补一个空路径节点。
 *
 * ```
 * HEAD -> VS0(t=0) -> VE0(t1) -> VS1(t1) -> VE1(t2) -> ... -> VSn -> TAIL
 * ```
 *
 * 与事件序列不同，本序列使用独立的{@linkcode VideoEventNodeSequenceDataKPA2}格式，
 * 不导出求值器、宏和final节点。
 *
 * @since 2.2.0
 */
// @ts-expect-error 去，哪那么多规矩啊.png
export class VideoEventNodeSequence extends EventNodeSequence<string> {
    constructor(effectiveBeats: number) {
        super(EventType.video, effectiveBeats);
    }
    /**
     * 取指定拍数处的视频起始节点
     *
     * 收窄返回值类型，这样 `chart.video.name.getNodeAt(beats).scale` 不用再自己断言。
     * @since 2.2.1
     */
    override getNodeAt(beats: number, usePrev: boolean = false): VideoEventStartNode {
        return super.getNodeAt(beats, usePrev) as VideoEventStartNode;
    }
    /**
     * 创建一个仅含一个空路径节点的视频序列
     */
    static newVideoSeq(effectiveBeats: number): VideoEventNodeSequence {
        const sequence = new VideoEventNodeSequence(effectiveBeats);
        const node = new VideoEventStartNode([0, 0, 1], "");
        EventNode.connect(sequence.head, node);
        EventNode.connect(node, sequence.tail);
        sequence.listLength = 1;
        sequence.initJump();
        return sequence;
    }
    /**
     * 从KPA2数据创建视频事件节点序列
     * @param data
     * @param effectiveBeats 谱面有效拍数
     * @param pos 用于报错的位置标识
     */
    static fromKPA2JSON(
        data: VideoEventNodeSequenceDataKPA2 | null | undefined,
        effectiveBeats: number,
        pos: string = "video.name",
        chart?: Chart
    ): VideoEventNodeSequence {
        const sequence = new VideoEventNodeSequence(effectiveBeats);
        const raw = (data?.events ?? []).slice();
        raw.sort((a, b) => TC.cmp(a.time, b.time));
        // 序列可以为空，此时补一个位于0时刻的空路径节点
        if (!raw.length || TC.ne(raw[0]!.time, [0, 0, 1])) {
            raw.unshift({ time: [0, 0, 1], value: "", scale: VideoScale.cropCenter });
        }
        // 剔除时间不递增的节点
        const events: VideoEventNodeDataKPA2[] = [];
        let lastTime: TimeT | null = null;
        for (let i = 0; i < raw.length; i++) {
            const event = raw[i]!;
            if (lastTime && !TC.gt(event.time, lastTime)) {
                const badNode: EventNode<any> = new VideoEventStartNode(event.time, event.value ?? "");
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${i}]`).warn(badNode);
                continue;
            }
            lastTime = event.time;
            events.push(event);
        }
        let previous: VideoEventEndNode | null = null;
        for (let i = 0; i < events.length; i++) {
            const event = events[i]!;
            const start = new VideoEventStartNode(
                event.time,
                event.value ?? "",
                event.scale ?? VideoScale.cropCenter
            );
            start.alpha = VideoEventNodeSequence.resolveVarSeq(event.alpha, chart, `${pos}.events[${i}].alpha`);
            start.dim = VideoEventNodeSequence.resolveVarSeq(event.dim, chart, `${pos}.events[${i}].dim`);
            start.zIndex = event.zIndex ?? null;
            start.attach = event.attach ? { ...event.attach } : null;
            if (previous) {
                EventNode.connect(previous, start);
            } else {
                EventNode.connect(sequence.head, start);
            }
            const next = events[i + 1];
            if (!next) {
                // 最后一个起始节点直接连到尾节点，它的值无限延伸
                EventNode.connect(start, sequence.tail);
                break;
            }
            previous = new VideoEventEndNode(next.time);
            EventNode.connect(start, previous);
        }
        sequence.listLength = events.length;
        sequence.initJump();
        return sequence;
    }
    /**
     * 从Phira的extra.json视频列表创建视频事件节点序列
     *
     * 视频的alpha与dim不在这里处理，它们是全谱拉通的独立序列。
     *
     * @param videos Phira视频列表
     * @param effectiveBeats 谱面有效拍数
     * @since 2.2.0
     */
    static fromPhiraVideos(
        videos: PhiraVideo[] | null | undefined,
        effectiveBeats: number,
        pos: string = "video.name",
        buildVar?: (video: PhiraVideo) => {
            alpha: EventNodeSequence<number> | null;
            dim: EventNodeSequence<number> | null;
        }
    ): VideoEventNodeSequence {
        const seq = VideoEventNodeSequence.fromKPA2JSON({
            id: "@video.name",
            events: (videos ?? []).map(video => ({
                time: video.time,
                value: video.path,
                scale: fromPhiraScale(video.scale)
            }))
        }, effectiveBeats, pos);
        // 按时刻对应：补出来的空路径节点在`videos`里没有对应项
        const byBeats = new Map<number, PhiraVideo>();
        for (const video of videos ?? []) {
            byBeats.set(TC.toBeats(video.time), video);
        }
        for (const { node } of seq.segments()) {
            const video = byBeats.get(TC.toBeats(node.time));
            if (!video) { continue; }
            // PZP 扩展：zIndex 与 attach（与变量序列无关，总是要搬过来）
            node.zIndex = video.zIndex ?? null;
            node.attach = video.attach ? { ...video.attach } : null;
            if (!buildVar) { continue; }
            const vars = buildVar(video);
            node.alpha = vars.alpha;
            node.dim = vars.dim;
        }
        return seq;
    }

    /** 解析一个变量序列ID引用 */
    private static resolveVarSeq(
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
    /**
     * 导出为KPA2数据
     */
    dumpVideo(): VideoEventNodeSequenceDataKPA2 {
        const events: VideoEventNodeDataKPA2[] = [];
        let node = this.head.next as VideoEventStartNode;
        while (true) {
            events.push({
                time: [...node.time] as TimeT,
                value: node.value,
                scale: node.scale,
                // 变量序列本体在根部`eventNodeSequences`，这里只存ID
                ...(node.alpha ? { alpha: node.alpha.id } : {}),
                ...(node.dim ? { dim: node.dim.id } : {}),
                ...(node.zIndex !== null ? { zIndex: node.zIndex } : {}),
                ...(node.attach ? { attach: { ...node.attach } } : {})
            });
            const end = node.next;
            if (end.type === NodeType.TAIL) {
                break;
            }
            node = end.next;
        }
        return {
            events,
            id: this.id
        };
    }
    /**
     * 依次遍历所有视频段
     */
    *segments(): Generator<VideoSegment> {
        let node = this.head.next as VideoEventStartNode;
        while (true) {
            const end = node.next;
            if (end.type === NodeType.TAIL) {
                yield { node, startBeats: TC.toBeats(node.time), endBeats: Infinity };
                return;
            }
            yield { node, startBeats: TC.toBeats(node.time), endBeats: TC.toBeats(end.time) };
            node = end.next;
        }
    }
    /**
     * 获取指定拍数处的缩放模式
     */
    getScaleAt(beats: number): VideoScale {
        return (this.getNodeAt(beats) as VideoEventStartNode).scale;
    }
}

/// #enddeclaration
