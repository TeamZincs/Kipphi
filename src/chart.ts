import { SCHEMA, VERSION } from "./version";

import {
    TimeCalculator
} from "./bpm";

import {
    BezierEasing,
    Easing,
    linearEasing,
    NormalEasing,
    rpeEasingArray,
    SegmentedEasing,
    TemplateEasing,
    TemplateEasingLib,
} from "./easing";

import {
    EventNodeSequence,
    EventStartNode,
    EventEndNode,
    EventNode,
    SpeedENS,
} from "./event";

import {
    BgVideo,
    bgVideoFromPhira,
} from "./video";

import {
    EffectNodeSequence,
    PhiraEffectParser,
} from "./effect";
import type { EffectStartNode } from "./effect";
import { NoiseArea } from "./noiseArea";
import type { NoiseAreaOptionsDataKPA2 } from "./chartTypes";
// 只在导出特效变量时用到（见 dumpPhiraEffects），运行时依赖是单向的：
// rpeChartCompiler 对 Chart 只有 type-only 引用，不会成环。
import { RPEChartCompiler } from "./rpeChartCompiler";

import TC from "./time";

import {
    NodeType,
    beatsToTimeT
} from "./util"

import {
    JudgeLine
} from "./judgeline";

import {
    NNNList,
    type NNNOrTail,
    NNNode,
    Note
} from "./note";

import {
    type TimeT,
    type ValueTypeOfEventType,
    type BPMSegmentData,
    type ChartDataRPE,
    type ChartDataKPA,
    type EffectNodeSequenceDataKPA2,
    type JudgeLineDataRPE,
    type EasingDataKPA2,
    EasingType,
    type EvaluatorDataKPA2,
    EvaluatorType,
    type EasedEvaluatorDataOfType,
    EventType,
    EventValueType,
    type EventValueTypeOfType,
    type EventValueESType,
    type PhiraAnimVarESType,
    type ExpressionEvaluatorDataKPA2,
    type TextEasedEvaluatorKPA2,
    type EventNodeSequenceDataKPA2,
    type EventNodeSequenceDataKPA3,
    type ChartDataKPA2,
    type ChartDataKPA3,
    type EventDataKPA2,
    type EventDataRPELike,
    InterpreteAs,
    MacroEvaluatorBodyData,
    MacroEvaluatorDataKPA2,
    FinalEventStartNodeDataKPA2,
    MacroData,
    MacroLink,
    NoteMacroLink
} from "./chartTypes";
import { ColorEasedEvaluator, Evaluator, ExpressionEvaluator, NumericEasedEvaluator, TextEasedEvaluator, VectorEasedEvaluator, type EasedEvaluatorOfType } from "./evaluator";
import { err, ERROR_IDS, KPAError }  from "./env";
import { MacroLib, EventMacroTime, EventMacroValue, EventMacro, NoteMacro } from "./macro";
import type { PhiraAnimVar, PhiraEffect, PhiraExtraJson, PhiraVideo } from "./extraTypes";

/// #declaration:global


/** 事件层上可以编辑的事件类型（速度不在事件层上，单独存在speedSequence） */
export type BasicEventName = "moveX" | "moveY" | "rotate" | "alpha";





export type UIName = "combo"  | "combonumber" | "score" | "pause" | "bar" | "name" | "level"



/**
 * 补在 BPM 列表最前面那一段的 BPM
 *
 * 用这么大的值是为了让「第 0 拍到第一段真正的 BPM」几乎不花时间
 *（1 拍 ≈ 6e-9 秒），从而不影响谱面真实内容的时间轴。
 *
 * @since 3.0.0
 */
export const SYNTHETIC_LEADING_BPM = 1e10;

/**
 * 表示一张谱面的核心数据结构
 *
 * 包含了谱面的所有元素：判定线、音符、事件序列等信息
 */
export class Chart {
    /** 谱面中所有的判定线列表 */
    judgeLines: JudgeLine[] = [];
    /** 时间计算器，用于处理BPM变化和时间转换 */
    readonly timeCalculator = new TimeCalculator();
    /** 无父级的根判定线列表 */
    orphanLines: JudgeLine[] = [];
    

    
    /** 谱面名称 */
    name: string = "unknown";
    /** 谱面难度等级 */
    level: string = "unknown";
    /** 曲师信息 */
    composer: string = "unknown";
    /** 谱师信息 */
    charter: string = "unknown";
    /** 插画师信息 */
    illustrator: string = "unknown";
    
    /** 谱面偏移时间（秒） */
    offset: number = 0;
    
    /** 模板缓动库，用于管理和复用缓动函数 */
    readonly templateEasingLib = new TemplateEasingLib(EventNodeSequence.newSeq<EventType.easing>, ExpressionEvaluator);
    readonly macroLib = new MacroLib();
    
    /** 事件序列映射表，通过ID索引事件序列
     *
     * 这里装的是异构序列（数值/文本/颜色），因此用any承载VT
     */
    readonly sequenceMap = new Map<string, EventNodeSequence<any>>();
    /** 有效节拍数（基于谱面持续时间计算得出） */
    effectiveBeats: number;
    /** 音符节点列表，用于管理谱面上的所有音符 */
    nnnList: NNNList;
    /** 判定线组列表，用于组织和分类判定线 */
    judgeLineGroups: JudgeLineGroup[] = [];
    /** 谱面持续时间（秒） */
    duration: number;

    /**
     * BPM 列表开头那段是 {@linkcode initCalculator} 补出来的（原谱从非 0 拍开始）
     *
     * 导出时要去掉，免得往返一次就多一段 1e10 BPM。
     * @since 3.0.0
     */
    syntheticLeadingBpm: boolean = false;

    /**
     * 谱面里的背景视频列表
     *
     * 每个视频从自己的 `time` 开始、播到**媒体自身时长**结束，时间窗可以重叠
     * （多个视频同时播放）。数据层不存时长，播放器从视频源取。
     *
     * 视频上的 `alpha` / `dim` 序列会以 `#video.<id>.alpha` 之类的 ID 登记进
     * {@linkcode sequenceMap}（与特效的变量序列同一套规则）。
     *
     * @since 3.0.0
     */
    videos: BgVideo[] = [];

    /**
     * 谱面级特效序列数组
     *
     * 每个元素是一条"线"，下标即{@linkcode EffectNodeSequence.line}——
     * **与判定线无关**，仅为兼容RPE侧"事件序列归属某条线"的编号习惯。
     * 同一条序列内的特效互不重叠。
     *
     * @see {@linkcode EffectNodeSequence}
     * @since 2.3.0
     */
    effects: EffectNodeSequence[] = [];

    /**
     * 谱面噪域列表
     *
     * 与判定线 / 特效平级；几何完全由各自的形状求值器给出。
     * @since 3.1.0
     */
    noiseAreas: NoiseArea[] = [];

    /**
     * 噪域全局选项
     * @since 3.1.0
     */
    noiseAreaOptions: NoiseAreaOptionsDataKPA2 = {};

    /** 谱面制作所用时间（以秒计） */
    chartingSeconds: number;
    /** RPE格式的谱面制作时间（以秒计） */
    rpeChartingSeconds: number;

    
    /** 标记谱面是否已被修改 */
    modified: boolean = false;
    /** 谱面最大连击数 */
    maxCombo: number = 0;


    /** 暂停按钮绑定的判定线 */
    pauseAttach:       JudgeLine | null = null;
    /** 连击数字绑定的判定线 */
    combonumberAttach: JudgeLine | null = null;
    /** 连击标识绑定的判定线 */
    comboAttach:       JudgeLine | null = null;
    /** 进度条绑定的判定线 */
    barAttach:         JudgeLine | null = null;
    /** 分数显示绑定的判定线 */
    scoreAttach:       JudgeLine | null = null;
    /** 歌曲名称显示绑定的判定线 */
    nameAttach:        JudgeLine | null = null;
    /** 难度等级显示绑定的判定线 */
    levelAttach:       JudgeLine | null = null;

    /** 仅用于构造时检查 
     * @internal
     */
    segmentedTemplates: Map<(SegmentedEasing & { easing: TemplateEasing}), [string, TimeT]> = new Map();

    constructor() {
    }
    
    /**
     * 获取有效节拍数
     * @returns 基于谱面持续时间计算的有效节拍数
     */
    getEffectiveBeats() {
        const effectiveBeats = this.timeCalculator.secondsToBeats(this.duration)
        this.effectiveBeats = effectiveBeats
        return this.effectiveBeats
    }
    
    /**
     * 从RPE格式的JSON数据创建谱面对象
     * @param data RPE格式的谱面数据
     * @param duration 谱面持续时间（秒）
     * @param extraJson Phira的extra.json，传入时用它初始化视频通道
     * @returns 创建的Chart对象
     */
    static fromRPEJSON(data: ChartDataRPE, duration: number, extraJson?: PhiraExtraJson) {
        const chart = new Chart();
        chart.judgeLineGroups = (data.judgeLineGroup || ["Default"]).map(group => new JudgeLineGroup(group));
        chart.name = data.META.name;
        chart.level = data.META.level;
        chart.offset = data.META.offset;
        chart.composer = data.META.composer ?? "unknown";
        chart.charter = data.META.charter ?? "unknown";
        chart.illustrator = data.META.illustration ?? "unknown";
        chart.duration = duration;
        /*
         * 两个"谱面时长"是分开保存的：`chartTime` 是RPE侧的编辑时长，
         * `kpaChartTime` 是KPA侧的。以前这里在读完 `kpaChartTime` 之后
         * 又补了一句 `chartingSeconds = 0`，等于把它整个丢掉——RPE 读进来再
         * 编译回去，`kpaChartTime` 永远是 0。
         */
        chart.chartingSeconds = data.kpaChartTime ?? 0;
        chart.rpeChartingSeconds = data.chartTime ?? 0;
        chart.initCalculator(data.BPMList)
        chart.nnnList = new NNNList(chart.getEffectiveBeats())
        if (data.blockAreaList !== undefined) {
            if (!Array.isArray(data.blockAreaList)) {
                err.INVALID_NOISE_AREA_LIST("blockAreaList", data.blockAreaList).warn();
            } else {
                for (let i = 0; i < data.blockAreaList.length; i++) {
                    const area = NoiseArea.fromRPEJSON(data.blockAreaList[i]!, i, chart);
                    if (area) chart.noiseAreas.push(area);
                }
            }
        }
        
        
        
        const judgeLineDataList: JudgeLineDataRPE[] = <JudgeLineDataRPE[]>data.judgeLineList;
        const judgeLineList: JudgeLine[] = judgeLineDataList.map(
            (lineData, id) =>
                JudgeLine.fromRPEJSON(chart, id, lineData, chart.templateEasingLib, chart.timeCalculator)
        );
        const length = judgeLineList.length;
        chart.judgeLines = judgeLineList;
        for (let i = 0; i < length; i++) {
            const data = judgeLineDataList[i];
            const line = judgeLineList[i];
            const father = data.father === -1 ? null : judgeLineList[data.father];
            if (father) {
                father.children.add(line);
                line.father = father;
            } else {
                chart.orphanLines.push(line);
            }
        }
        if (extraJson) {
            chart.initEffectsFromExtraJson(extraJson);
            chart.initVideoFromExtraJson(extraJson, chart.getEffectiveBeats());
        }
        chart.countMaxCombo();
        return chart
    }

    /**
     * 从KPA格式的JSON数据创建谱面对象
     * @param data KPA格式的谱面数据
     * @returns 创建的Chart对象
     */
    static fromKPAJSON(data: ChartDataKPA | ChartDataKPA2 | ChartDataKPA3) {
        const chart = new Chart();
        
        chart.duration = data.duration;
        chart.name = data.info.name;
        chart.level = data.info.level;
        chart.illustrator = data.info.illustrator ?? "unknown";
        chart.composer = data.info.composer ?? "unknown";
        chart.charter = data.info.charter ?? "unknown";
        chart.offset = data.offset;
        chart.judgeLineGroups = data.judgeLineGroups.map(group => new JudgeLineGroup(group));
        
        const interpreteAsSecs = data.version && data.version >= 203;
        if (interpreteAsSecs) {
            chart.chartingSeconds = data.chartTime ?? 0;
            chart.rpeChartingSeconds = data.rpeChartTime ?? 0;
        } else {
            chart.chartingSeconds = data.chartTime ? data.chartTime * 60 : 0;
            chart.rpeChartingSeconds = data.rpeChartTime ? data.rpeChartTime * 60 : 0;
        }

        chart.initCalculator(data.bpmList);
        chart.nnnList = new NNNList(chart.getEffectiveBeats());
        /**
         * 影响事件的格式、是否存在“求值器”这一中间层以及判定线的属性名
         */
        const isKPA2 = data.version >= 200;
        /** 3.0.0 起事件序列改用稠密节点对结构（KPA3）；2.x 仍是 events + final */
        const isKPA3 = data.version >= 300000;
        const templateEasings = isKPA2 ? (data as ChartDataKPA2).templateEasings : (data as ChartDataKPA).envEasings;
        const len = templateEasings.length
        for (let i = 0; i < len; i++) {
            const easingData = templateEasings[i];
            chart.templateEasingLib.require(easingData.name);
        }

        if (isKPA2) {
            chart.templateEasingLib.readWrapperEasings((data as ChartDataKPA2).wrapperEasings);
            if (isKPA3) {
                const sequences = (data as ChartDataKPA3).eventNodeSequences;
                const length = sequences.length;
                for (let i = 0; i < length; i++) {
                    const seqData = sequences[i]!;
                    type VT = ValueTypeOfEventType<typeof seqData.type>
                    const sequence = EventNodeSequence.fromKPA3JSON<typeof seqData.type, VT>(
                        seqData.type,
                        seqData as unknown as EventNodeSequenceDataKPA3<VT>,
                        chart,
                        seqData.id
                    );
                    sequence.id = seqData.id;
                    chart.sequenceMap.set(sequence.id, sequence);
                }
            } else {
                const sequences = (data as ChartDataKPA2).eventNodeSequences;
                const length = sequences.length;
                for (let i = 0; i < length; i++) {
                    const seqData = sequences[i]!;
                    type VT = ValueTypeOfEventType<typeof seqData.type>
                    const sequence = EventNodeSequence.fromKPA2JSON<typeof seqData.type, VT>(
                        seqData.type,
                        seqData.events as EventDataKPA2<VT>[],
                        chart,
                        seqData.id,
                        seqData.final as FinalEventStartNodeDataKPA2<VT>
                    );
                    sequence.id = seqData.id;
                    chart.sequenceMap.set(sequence.id, sequence);
                }
            }

            chart.macroLib.readTimeMacros((data as ChartDataKPA2).timeMacros ?? []);
            chart.macroLib.readValueMacros((data as ChartDataKPA2).valueMacros ?? []);
            chart.initVideo(data as ChartDataKPA2, chart.getEffectiveBeats());
            chart.initEffects(data as ChartDataKPA2, chart.getEffectiveBeats());
            chart.initNoiseAreas(data as ChartDataKPA2);
        } else {
            
            const sequences = (data as ChartDataKPA).eventNodeSequences
            const length = sequences.length
            for (let i = 0; i < length; i++) {
                const seqData = sequences[i];
                const sequence = EventNodeSequence.fromRPEJSON<typeof seqData.type, ValueTypeOfEventType<typeof seqData.type>>(
                    seqData.type,
                    seqData.events,
                    chart,
                    seqData.id,
                    seqData.endValue);
                sequence.id = seqData.id;
                chart.sequenceMap.set(sequence.id, sequence);
            }
        }

        for (let i = 0; i < len; i++) {
            const easingData = templateEasings[i];
            const sequence = chart.sequenceMap.get(easingData.content);
            if (!sequence) {
                continue; // 后面check的时候会错误处理
            }
            if (sequence.type !== EventType.easing) {
                throw err.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS(easingData.name);
            }
            if (typeof sequence.head.next!.value !== "number") {
                throw err.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS(easingData.name);
            }
            chart.templateEasingLib.implement(easingData.name, sequence as EventNodeSequence<number>);
        }
        for (let i = 0; i < len; i++) {
            const easingData = templateEasings[i];
            const sequence = chart.sequenceMap.get(easingData.content) as EventNodeSequence;
            // 遍历该序列检查循环依赖
            if (sequence.hasReferenceTo(sequence)) {
                throw err.TEMPLATE_EASING_CIRCULAR_REFERENCE(easingData.name);
            }
        }

        chart.templateEasingLib.check();

        chart.checkSegmentedTemplates();

        for (const lineData of data.orphanLines) {
            const line: JudgeLine = JudgeLine.fromKPAJSON(data.version, chart, lineData.id, lineData, chart.templateEasingLib, chart.timeCalculator)
            chart.orphanLines.push(line)
        }
        chart.judgeLines.sort((a, b) => a.id - b.id);
        chart.countMaxCombo();
        
        const ui = data.ui;
        if (ui) for (const uiname of ["combo", "combonumber", "score", "pause", "bar", "name", "level"] satisfies UIName[]) {
            if (typeof ui[uiname] === "number") { // 踩坑，线号可为0
                const line = chart.judgeLines[ui[uiname]]
                if (!line) {
                    continue;
                }
                chart.attachUIToLine(uiname, line);
            }
        }
        return chart;
    }
    
    /**
     * 初始化时间计算器
     * @param bpmList BPM变化列表
     */
    initCalculator(bpmList: BPMSegmentData[]) {
        /*
         * 规定：BPM 列表必须从 `[0,0,1]` 开始。
         *
         * 有谱师把第一段写成从 1 拍开始，于是 0 拍之前根本没有定义 ——
         * 取节点时会报 "Got a node after the given beats..."，负拍数换算也全乱。
         * 这里在前面补一段 `SYNTHETIC_LEADING_BPM`：0→1 拍只花 6e-9 秒，
         * 谱面真正内容的时间轴完全不受影响。
         *
         * 补出来的这一段**不会被导出**（见 {@linkcode dumpBpmList}），
         * 所以 RPE / KPA 往返不会平白多出一段。
         */
        const list = (bpmList ?? []).slice();
        this.syntheticLeadingBpm = false;
        if (list.length && !TC.eq(list[0]!.startTime, [0, 0, 1])) {
            list.unshift({ bpm: SYNTHETIC_LEADING_BPM, startTime: [0, 0, 1] });
            this.syntheticLeadingBpm = true;
        }
        this.timeCalculator.bpmList = list;
        this.timeCalculator.duration = this.duration;
        // 负数秒（0 拍之前）用第一个真正的 BPM，而不是补出来的 1e10 段
        this.timeCalculator.leadingBpm = (this.syntheticLeadingBpm ? list[1]?.bpm : list[0]?.bpm) ?? 120;
        this.timeCalculator.initSequence()
    }

    /**
     * 导出 BPM 列表
     *
     * 与 {@linkcode timeCalculator.dump} 的区别：把 {@linkcode initCalculator}
     * 补出来的那一段（1e10 BPM @ 0 拍）去掉，保持往返干净。
     */
    dumpBpmList(): BPMSegmentData[] {
        const list = this.timeCalculator.dump();
        if (this.syntheticLeadingBpm && list.length > 1
            && TC.eq(list[0]!.startTime, [0, 0, 1])
            && list[0]!.bpm === SYNTHETIC_LEADING_BPM) {
            return list.slice(1);
        }
        return list;
    }

    /**
     * 初始化视频通道
     *
     * KPA1没有视频通道，此时保留构造时的默认空序列。
     *
     * @param data KPA2谱面数据
     * @param effectiveBeats 谱面有效拍数
     * @since 2.2.0
     */
    initVideo(data: ChartDataKPA2, effectiveBeats: number) {
        this.videos = [];
        const legacyAlpha = data.video?.alpha
            ? PhiraEffectParser.varSeqToPhiraAnimVar(data.video.alpha)
            : undefined;
        const legacyDim = data.video?.dim
            ? PhiraEffectParser.varSeqToPhiraAnimVar(data.video.dim)
            : undefined;
        const to = beatsToTimeT(effectiveBeats);

        if (data.videos?.length) {
            for (let i = 0; i < data.videos.length; i++) {
                const video = BgVideo.fromKPA2JSON(data.videos[i]!, this, `videos[${i}]`);
                if (video) {
                    this.videos.push(video);
                }
            }
        } else if (data.video?.name) {
            // 3.0.0 之前把视频当成"阶梯序列"（每段持续到下一个视频开始），
            // 与 Phira/PZP 的语义不符。新模型里每条都从自己的起点开始播，
            // 结束由媒体时长决定；空路径条目是旧格式的产物，直接丢弃。
            const events = (data.video.name.events ?? [])
                .slice()
                .sort((a, b) => TC.cmp(a.time, b.time));
            for (let i = 0; i < events.length; i++) {
                const event = events[i]!;
                const pos = `video.name.events[${i}]`;
                if (!event.value) {
                    err.VIDEO_PATH_EMPTY(pos).warn();
                    continue;
                }
                // 旧数据里 alpha/dim 可能是按段存的ID，也可能是谱面级整条序列
                const alpha = event.alpha
                    ? BgVideo.resolveSeq(event.alpha, this, `${pos}.alpha`)
                    : legacyAlpha
                        ? PhiraEffectParser.animVarToSequence(legacyAlpha, event.time, to, `${pos}.alpha`, false)
                        : null;
                const dim = event.dim
                    ? BgVideo.resolveSeq(event.dim, this, `${pos}.dim`)
                    : legacyDim
                        ? PhiraEffectParser.animVarToSequence(legacyDim, event.time, to, `${pos}.dim`, false)
                        : null;
                this.videos.push(new BgVideo({
                    path: event.value,
                    time: event.time,
                    ...(event.scale !== undefined ? { scale: event.scale } : {}),
                    zIndex: event.zIndex ?? null,
                    attach: event.attach ?? null,
                    alpha,
                    dim,
                }));
            }
        }

        this.videos = BgVideo.sort(this.videos);
        this.registerVideoVarSequences();
        this.refreshAnimVarEffectiveBeats();
    }

    /**
     * 把视频上的变量序列登记进`sequenceMap`（ID 形如 `#video.<id>.alpha`）
     *
     * 视频变了（增删、换序列）之后要重新调一次；操作类里也是这么用的。
     */
    registerVideoVarSequences() {
        for (const video of this.videos) {
            if (video.alpha) {
                this.registerAnimVarSequence(video.alpha, `#video.${video.id}.alpha`);
            }
            if (video.dim) {
                this.registerAnimVarSequence(video.dim, `#video.${video.id}.dim`);
            }
        }
    }

    /**
     * 从Phira的extra.json初始化视频通道
     *
     * 每个视频各自的alpha与dim动画变量会按时间顺序拼接成两条全谱拉通的序列。
     * 视频之间的空档由{@linkcode EventNodeSequence.fromRPEJSON}自动补成常量段。
     *
     * @param extraJson Phira的extra.json
     * @param effectiveBeats 谱面有效拍数
     * @since 2.2.0
     */
    initVideoFromExtraJson(extraJson: PhiraExtraJson, effectiveBeats: number) {
        const videos = (extraJson.videos ?? [])
            .slice()
            .sort((a, b) => TC.cmp(a.time, b.time));
        // 每个视频的 alpha/dim 都是独立的、以自身起点为 0 的序列，
        // 不再"持续到下一个视频开始"（结束由媒体时长决定）
        const to = beatsToTimeT(effectiveBeats);
        this.videos = [];
        videos.forEach((video, index) => {
            // extra.json里这两个字段可能整个缺失，回落到各自的默认值
            const alpha = PhiraEffectParser.animVarToSequence(
                video.alpha ?? 1, video.time, to, `videos[${index}].alpha`);
            const dim = PhiraEffectParser.animVarToSequence(
                video.dim ?? 0, video.time, to, `videos[${index}].dim`);
            const built = bgVideoFromPhira(video, { alpha, dim }, `videos[${index}]`);
            if (built) {
                this.videos.push(built);
            }
        });
        this.registerVideoVarSequences();
        this.refreshAnimVarEffectiveBeats();
    }
    
    /**
     * 从Phira的extra.json初始化特效序列
     *
     * extra.json的`effects`是扁平数组，这里按区间打包成若干条序列
     * （{@linkcode EffectNodeSequence.fromPhiraEffects}），下标即各序列的`line`。
     * 无效条目会被跳过。
     *
     * @param extraJson Phira的extra.json
     * @since 2.3.0
     */
    initEffectsFromExtraJson(extraJson: PhiraExtraJson) {
        const effects = PhiraEffectParser.parse(extraJson.effects, "effects");
        this.effects = EffectNodeSequence.fromPhiraEffects(effects, this.getEffectiveBeats());
        for (const seq of this.effects) {
            seq.chart = this;
            seq.registerVarSequences(this);
        }
        this.refreshAnimVarEffectiveBeats();
        this.checkShaderConflicts();
    }

    /**
     * 从KPA2数据初始化特效序列
     *
     * KPA1没有该字段，此时保留默认的空数组。
     *
     * @param data KPA2谱面数据
     * @param effectiveBeats 谱面有效拍数
     * @since 2.3.0
     */
    initEffects(data: ChartDataKPA2, effectiveBeats: number) {
        this.effects = (data.effects ?? []).map((seqData, line) => {
            const seq = EffectNodeSequence.fromKPA2JSON(seqData, effectiveBeats, `effects[${line}]`, this);
            seq.line = line;
            return seq;
        });
        for (const seq of this.effects) {
            seq.chart = this;
            seq.registerVarSequences(this);
        }
        this.refreshAnimVarEffectiveBeats();
        this.checkShaderConflicts();
    }

    /**
     * 从KPA2数据初始化噪域
     *
     * 旧版本没有该字段，保留默认的空数组。
     * @since 3.1.0
     */
    initNoiseAreas(data: ChartDataKPA2) {
        this.noiseAreaOptions = data.noiseAreaOptions
            ? { ...data.noiseAreaOptions }
            : {};
        this.noiseAreas = [];
        if (data.noiseAreas === undefined) return;
        if (!Array.isArray(data.noiseAreas)) {
            err.INVALID_NOISE_AREA_LIST("noiseAreas", data.noiseAreas).warn();
            return;
        }
        for (let i = 0; i < data.noiseAreas.length; i++) {
            const area = NoiseArea.fromKPAJSON(data.noiseAreas[i]!, this, `noiseAreas[${i}]`);
            if (area) this.noiseAreas.push(area);
        }
    }

    /**
     * 把动画变量序列登记进{@linkcode sequenceMap}
     *
     * 序列ID优先沿用数据里已有的；没有或撞名时用`fallbackId`。
     * 已经是同一个对象的引用直接跳过（共享是允许的）。
     *
     * @returns 最终使用的ID
     */
    registerAnimVarSequence(seq: EventNodeSequence<any>, preferredId: string): string {
        // 从KPA文件读进来的序列已经按文件里的ID登记过了，原样保留
        if (this.sequenceMap.get(seq.id) === seq) {
            return seq.id;
        }
        let id = preferredId;
        if (this.sequenceMap.has(id)) {
            // 撞名（例如同一条线上多个同名变量）：追加序号兜底
            let suffix = 2;
            while (this.sequenceMap.has(`${preferredId}.${suffix}`)) {
                suffix++;
            }
            id = `${preferredId}.${suffix}`;
        }
        seq.id = id;
        this.sequenceMap.set(id, seq);
        return id;
    }

    /**
     * 重算动画变量序列的有效拍数
     *
     * 变量序列的时间基准是**消费者局部时间**，所以它的长度应当取"引用它的
     * 那些段里最长的那个"。序列可以被多个特效/视频段引用，任何一段的时间
     * 发生变化后都应当调用本方法。
     */
    refreshAnimVarEffectiveBeats() {
        const lengths = new Map<EventNodeSequence<any>, number>();
        const consider = (seq: EventNodeSequence<any>, startBeats: number, endBeats: number) => {
            const length = endBeats - startBeats;
            if (!(length > 0)) { return; }
            const current = lengths.get(seq);
            if (current === undefined || length > current) {
                lengths.set(seq, length);
            }
        };
        const chartEnd = this.getEffectiveBeats();
        for (const effectSeq of this.effects) {
            for (const effect of effectSeq.effects()) {
                const end = effect.next;
                const endBeats = end.type === NodeType.TAIL ? chartEnd : TC.toBeats(end.time);
                for (const [, varSeq] of effect.vars) {
                    consider(varSeq, effect.localBeats, endBeats);
                }
            }
        }
        for (const video of this.videos) {
            // 视频只有起点，终点取决于媒体时长，数据层不知道 —— 按谱面结束算
            for (const varSeq of [video.alpha, video.dim]) {
                if (varSeq) {
                    consider(varSeq, video.startBeats, chartEnd);
                }
            }
        }
        for (const [seq, length] of lengths) {
            if (seq.effectiveBeats !== length) {
                seq.effectiveBeats = length;
                seq.initJump();
            }
        }
    }

    /**
     * 把所有动画变量序列（特效 + 视频）收进给定集合
     *
     * 导出KPA时它们要和别的事件序列一起写进`eventNodeSequences`；
     * 顺便确保ID已经分配好。
     */
    collectAnimVarSequences(collector: Set<EventNodeSequence<any>>) {
        for (const seq of this.effects) {
            seq.registerVarSequences(this);
            for (const effect of seq.effects()) {
                for (const [, varSeq] of effect.vars) {
                    collector.add(varSeq);
                }
            }
        }
        this.registerVideoVarSequences();
        for (const video of this.videos) {
            if (video.alpha) { collector.add(video.alpha); }
            if (video.dim) { collector.add(video.dim); }
        }
    }

    /**
     * 往特效序列数组末尾追加一条序列，并维护`line`下标
     * @returns 新序列的`line`
     * @since 2.3.0
     */
    addEffectSequence(sequence: EffectNodeSequence): number {
        const line = this.effects.length;
        sequence.line = line;
        sequence.chart = this;
        sequence.registerVarSequences(this);
        this.effects.push(sequence);
        return line;
    }

    /**
     * 从特效序列数组中移除一条序列，并重新编址`line`
     * @returns 被移除序列的原下标，不存在时返回`-1`
     * @since 2.3.0
     */
    removeEffectSequence(sequence: EffectNodeSequence): number {
        const index = this.effects.indexOf(sequence);
        if (index < 0) {
            return -1;
        }
        this.effects.splice(index, 1);
        this.renumberEffectLines();
        return index;
    }

    /** 让每条特效序列的`line`等于其在数组中的下标 */
    renumberEffectLines() {
        for (let i = 0; i < this.effects.length; i++) {
            this.effects[i].line = i;
        }
    }

    /**
     * 获取指定拍数处激活的特效段
     * @param beats 拍数
     * @returns 激活的特效起始节点，按序列顺序
     * @since 2.3.0
     */
    getActiveEffects(beats: number): EffectStartNode[] {
        const ret: EffectStartNode[] = [];
        for (const seq of this.effects) {
            for (const node of seq.activeAt(beats)) {
                ret.push(node);
            }
        }
        return ret;
    }

    /** 导出特效序列为KPA2数据 */
    dumpEffects(): EffectNodeSequenceDataKPA2[] {
        this.renumberEffectLines();
        const chartEndBeats = this.getEffectiveBeats();
        return this.effects.map(seq => seq.dumpEffect(chartEndBeats));
    }

    /**
     * 导出特效为Phira的extra.json的`effects`数组
     *
     * 变量序列默认走{@linkcode RPEChartCompiler.dumpAnimVarSequence}：
     * 模板缓动会被展开、表达式/贝塞尔被线性化成折线。不传`dumpVar`时内部
     * 临时建一个编译器；已经有编译器（比如{@linkcode ExtraJsonCompiler}）
     * 的调用方应当把自己的传进来，好复用它的缓存。
     *
     * @param dumpVar 变量序列的导出器
     */
    dumpPhiraEffects(
        dumpVar?: (seq: EventNodeSequence<PhiraAnimVarESType>, originBeats: number) => PhiraAnimVar<PhiraAnimVarESType> | null
    ): PhiraEffect[] {
        const chartEndBeats = this.getEffectiveBeats();
        if (dumpVar) {
            return EffectNodeSequence.toPhiraEffects(this.effects, dumpVar, chartEndBeats);
        }
        const compiler = new RPEChartCompiler(this);
        return EffectNodeSequence.toPhiraEffects(
            this.effects,
            (seq, originBeats) => compiler.dumpAnimVarSequence(seq, originBeats),
            chartEndBeats
        );
    }

    /**
     * 更新有效节拍数
     * @param duration 新的持续时间
     */
    updateEffectiveBeats(duration: number) {
        const EB = this.timeCalculator.secondsToBeats(duration);
        for (let i = 0; i < this.judgeLines.length; i++) {
            const judgeLine = this.judgeLines[i]
            judgeLine.updateEffectiveBeats(EB);
        }
        // 视频不隶属于任何判定线，其 alpha/dim 序列的长度单独跟进
        // （refreshAnimVarEffectiveBeats 会按引用它们的视频段重算）
        // 动画变量序列的长度跟随引用它们的段
        this.refreshAnimVarEffectiveBeats();
    }
    
    /**
     * 导出为KPA格式数据
     * @returns KPA格式的谱面数据对象
     */
    dumpKPA(): Required<ChartDataKPA3> {
        const eventNodeSequenceCollector = new Set<EventNodeSequence>();
        const orphanLines = [];
        for (const line of this.orphanLines) {
            orphanLines.push(line.dumpKPA(eventNodeSequenceCollector, this.judgeLineGroups));
        }
        const envEasings = this.templateEasingLib.dump(eventNodeSequenceCollector);
        // 动画变量序列（特效/视频）也住在 eventNodeSequences 里
        this.refreshAnimVarEffectiveBeats();
        this.collectAnimVarSequences(eventNodeSequenceCollector);
        const eventNodeSequenceData: EventNodeSequenceDataKPA3<EventValueESType>[] = [];
        for (const sequence of eventNodeSequenceCollector) {
            eventNodeSequenceData.push(sequence.dump());
        }
        return {
            version: VERSION,
            $schema: SCHEMA,
            duration: this.duration,
            bpmList: this.dumpBpmList(),
            templateEasings: envEasings,
            wrapperEasings: this.templateEasingLib.dumpWrapperEasings(),
            macroEvaluators: this.macroLib.dumpMacroEvaluators(),
            timeMacros: this.macroLib.dumpTimeMacros(),
            valueMacros: this.macroLib.dumpValueMacros(),
            noteMacros: this.macroLib.dumpNoteMacros(),
            eventNodeSequences: eventNodeSequenceData,
            info: {
                level: this.level,
                name: this.name,
                charter: this.charter,
                illustrator: this.illustrator,
                composer: this.composer
            },
            ui: {
                combo: this.comboAttach?.id,
                combonumber: this.combonumberAttach?.id,
                score: this.scoreAttach?.id,
                pause: this.pauseAttach?.id,
                bar: this.barAttach?.id,
                name: this.nameAttach?.id,
                level: this.levelAttach?.id
            },
            offset: this.offset,
            // alpha/dim 存在 videos[].alpha/dim 里（只存序列ID）
            videos: this.videos.map(video => video.dumpKPA()),
            effects: this.dumpEffects(),
            noiseAreas: this.noiseAreas.map(area => area.dumpKPA()),
            noiseAreaOptions: { ...this.noiseAreaOptions },
            orphanLines: orphanLines,
            judgeLineGroups: this.judgeLineGroups.map(g => g.name),
            chartTime: this.chartingSeconds,
            rpeChartTime: this.rpeChartingSeconds
        };
    }
    
    /**
     * 创建一个新的二级音符节点
     * @param time 节点时间
     * @returns 新创建的NNNode对象
     */
    createNNNode(time: TimeT) {
        return new NNNode(time)
    }
    
    /**
     * 创建一个新的事件节点序列
     * @param type 事件类型
     * @param name 序列名称（ID）
     * @returns 新创建的事件节点序列
     * @throws {KPAError<ERROR_IDS.SEQUENCE_NAME_OCCUPIED>}
     */
    createEventNodeSequence<T extends EventType>(type: T, name: string) {
        if (this.sequenceMap.has(name)) {
            throw err.SEQUENCE_NAME_OCCUPIED(name);
        }
        const seq = EventNodeSequence.newSeq(type, this.getEffectiveBeats());
        seq.id = name;
        this.sequenceMap.set(name, seq);
        return seq;
    }

    registerEventNodeSequence<T extends EventType>(type: T, name: string, seq: EventNodeSequence<T>) {
        if (this.sequenceMap.has(name)) {
            throw err.SEQUENCE_NAME_OCCUPIED(name);
        }

        /*
         * 改名之前先摘掉旧 key。
         *
         * 典型场景：`createSequence` 先按 `#0.0.speed` 注册了一次，这里又改成
         * `#0.speed` —— 只 set 不 delete 的话，索引里会留一条指向**同一个**
         * 序列的垃圾条目，之后重排 id 时它永远对不上。
         */
        if (seq.id !== name) this.sequenceMap.delete(seq.id);

        seq.id = name;
        this.sequenceMap.set(name, seq);
    }
    
    /**
     * 对谱面物量进行重新计数。
     * 
     * 不会返回值，谱面物量存储在 `this.maxCombo` 中。
     */
    countMaxCombo(): void {
        let combo = 0;
        const nnnlist = this.nnnList;
        for (let node: NNNOrTail = nnnlist.head.next; node.type !== NodeType.TAIL; node = node.next) {
            const nns = node.noteNodes;
            const nnsLength = nns.length;
            for (let i = 0; i < nnsLength; i++) {
                const nn = nns[i];
                combo += nn.notes.reduce((prev, note) => prev + (note.isFake ? 0 : 1), 0);
            }
            const hns = node.holdNodes;
            const hnsLength = hns.length;
            for (let i = 0; i < hnsLength; i++) {
                const hn = hns[i];
                combo += hn.notes.reduce((prev, hold) => prev + (hold.isFake ? 0 : 1), 0);
            }
        }
        this.maxCombo = combo;
    }

    /**
     * 按增量更新物量，不重数
     *
     * `delta` 为 `NaN`（操作自己说不清）时退化成 {@linkcode countMaxCombo} 全谱重数。
     * `OperationList` 每次操作后都会自动调用，宿主一般不用手动管。
     */
    applyComboDelta(delta: number) {
        this.maxCombo += delta;
        if (Number.isNaN(this.maxCombo)) {
            this.countMaxCombo();
        }
    }
    
    /**
     * 将UI绑定到某判定线
     * @param ui UI名称，与RPEJSON中的代号相同
     * @param judgeLine 所要绑定的目标判定线
     * @throws {KPAError<ERROR_IDS.UI_OCCUPIED>}
     */
    attachUIToLine(ui: UIName, judgeLine: JudgeLine) {
        const key = `${ui}Attach` satisfies keyof Chart;
        if (this[key]) {
            throw err.UI_OCCUPIED(ui);
        }
        this[key] = judgeLine;
        judgeLine.hasAttachUI = true;
    }
    
    /**
     * 移除谱面中某个UI的绑定，使UI进入未绑定状态
     * @param ui UI名称，与RPEJSON中的相同
     * @returns 
     */
    detachUI(ui: UIName) {
        const key = `${ui}Attach` satisfies keyof Chart;
        const judgeLine = this[key];
        if (!judgeLine) {
            return;
        }
        this[key] = null;
        if (![ // 看着好丑
            this.barAttach,
            this.nameAttach,
            this.comboAttach,
            this.scoreAttach,
            this.combonumberAttach,
            this.levelAttach,
            this.pauseAttach
        ].includes(judgeLine)) {
                judgeLine.hasAttachUI = false;
            }
    }
    
    /**
     * 查询指定判定线上绑定的UI组件
     * @param judgeLine 目标判定线
     * @returns 绑定到该判定线上的UI组件名称数组
     */
    queryJudgeLineUI(judgeLine: JudgeLine): UIName[] {
        const arr: UIName[] = [];
        for (const ui of ["combo", "combonumber", "score", "pause", "bar", "name", "level"] satisfies UIName[]) {
            if (this[`${ui}Attach` satisfies keyof Chart] === judgeLine) {
                arr.push(ui);
            }
        }
        return arr;
    }
    
    /**
     * 扫描所有用到的判定线贴图（纹理）并返回
     * 
     * 给谱面播放器的接口，谱面播放器需要在初加载时提供贴图
     * @returns 所有使用的纹理名称集合
     */
    scanAllTextures() {
        const textures: Set<string> = new Set;
        for (const line of this.judgeLines) {
            textures.add(line.texture);
        }
        return textures
    }

    scanAllVideos() {
        const videos: Set<string> = new Set();
        for (const video of this.videos) {
            videos.add(video.path);
        }
        return videos;
    }

    /**
     * 扫描所有用到的自定义特效着色器路径
     *
     * 只有以 `/` 开头的着色器名才是谱面包内的自定义着色器（Phira 约定），
     * 内置着色器由播放器自己提供，不在此列。
     *
     * 给谱面播放器的接口，播放器需要在初加载时向谱面包索取这些文件。
     * @returns 自定义着色器路径集合，保留开头的 `/`，与 `effect.shader` 一致
     * @since 2.3.0
     */
    scanAllShaders(): Set<string> {
        const shaders: Set<string> = new Set();
        for (const sequence of this.effects) {
            for (const effect of sequence.effects()) {
                if (effect.value.startsWith("/")) {
                    shaders.add(effect.value);
                }
            }
        }
        return shaders;
    }
    
    /**
     * 使用KPA2数据创建一个缓动对象。
     * 
     * 只有对贝塞尔缓动和截段缓动才会创建新对象，其他几种缓动从缓动库等中的对象池获取
     * @param data 缓动数据
     * @returns 创建的缓动对象
     */
    createEasingFromData(data: EasingDataKPA2): Easing {
        switch (data.type) {
            case EasingType.bezier:
                return new BezierEasing([data.bezier[0], data.bezier[1]], [data.bezier[2], data.bezier[3]]);
            case EasingType.normal:
                /*
                 * 编号缺失 / 越界（历史坏谱面）退回线性。早先这里直接返回
                 * `rpeEasingArray[undefined]` = undefined，调用方再拿它取 rpeId
                 * 就抛错，整张谱面加载不进来。
                 */
                return rpeEasingArray[data.identifier] ?? linearEasing;
            case EasingType.segmented:
                return new SegmentedEasing(this.createEasingFromData(data.inner), data.left, data.right);
            case EasingType.template: {
                const easing = this.templateEasingLib.get(data.identifier);
                if (!easing) {
                    throw err.UNIMPLEMENTED_TEMPLATE_EASING(data.identifier);
                }
                return easing;
            }
            case EasingType.wrapper: {
                const easing = this.templateEasingLib.getWrapper(data.identifier);
                if (!easing) {
                    throw err.UNIMPLEMENTED_TEMPLATE_EASING(data.identifier);
                }
                return easing;
            }
        }
    }
    
    /**
     * 使用KPA2数据创建一个求值器对象。
     * 
     * 求值器只有缓动型和表达式型两类。
     * @param data 求值器数据
     * @param type 事件值类型
     * @returns 创建的求值器对象
     */
    bindEvaluator<T extends EventValueESType>(node: EventStartNode<any>, data: EvaluatorDataKPA2<T>, type: EventValueTypeOfType<T>, pos: string) {
        switch (data.type) {
            case EvaluatorType.eased:
                // 我管你这的那的 —— 小奶椰
                node.evaluator = this.createEasedEvaluator(data, type) as unknown as Evaluator<T>;
                break;
            case EvaluatorType.expressionbased:
                node.evaluator = this.createExpressionEvaluator(data) as ExpressionEvaluator<T>;
                break;
            case EvaluatorType.macro:
                this.bindMacroEvaluator(node, data, pos);
        }
    }
    
    /**
     * 使用KPA2数据创建一个缓动求值器。
     * 
     * 对于普通缓动，这些求值器是从对应类构造器的静态对象池属性中获取的。
     * @param data 缓动求值器数据
     * @param type 事件值类型
     * @returns 创建的缓动求值器对象
     */
    createEasedEvaluator<T extends EventValueESType>(data: EasedEvaluatorDataOfType<T>, type: EventValueTypeOfType<T>): EasedEvaluatorOfType<T> {
        switch (type) {
            case EventValueType.numeric:
                return data.easing.type === EasingType.normal
                    ? NumericEasedEvaluator.evaluatorsOfNormalEasing[data.easing.identifier] as EasedEvaluatorOfType<T>
                    : new NumericEasedEvaluator(this.createEasingFromData(data.easing)) as EasedEvaluatorOfType<T>;
            case EventValueType.color:
                return data.easing.type === EasingType.normal
                    ? ColorEasedEvaluator.evaluatorsOfNormalEasing[data.easing.identifier] as EasedEvaluatorOfType<T>
                    : new ColorEasedEvaluator(this.createEasingFromData(data.easing)) as EasedEvaluatorOfType<T>;
            case EventValueType.vector:
                return data.easing.type === EasingType.normal
                    ? VectorEasedEvaluator.evaluatorsOfNormalEasing[data.easing.identifier] as EasedEvaluatorOfType<T>
                    : new VectorEasedEvaluator(this.createEasingFromData(data.easing)) as EasedEvaluatorOfType<T>;
            case EventValueType.text:
                return data.easing.type === EasingType.normal
                    ? TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[data.easing.identifier][(data as TextEasedEvaluatorKPA2).interpretedAs] as EasedEvaluatorOfType<T>
                    : new TextEasedEvaluator(this.createEasingFromData(data.easing), (data as TextEasedEvaluatorKPA2).interpretedAs) as EasedEvaluatorOfType<T>
        }
    }
    
    /**
     * 用一个缓动和事件类型获取一个缓动求值器
     * @param easing 缓动对象
     * @param type 事件值类型
     * @param interpreteAs 文本解释方式
     * @returns 对应类型的缓动求值器
     */
    getEasedEvaluator<T extends EventValueESType>(easing: Easing, type: EventValueTypeOfType<T>, interpreteAs?: InterpreteAs): EasedEvaluatorOfType<T> {
        const easingIsNormal = easing instanceof NormalEasing;
        switch (type) {
            case EventValueType.numeric:
                return easingIsNormal
                    ? NumericEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new NumericEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.color:
                return easingIsNormal
                    ? ColorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new ColorEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.vector:
                return easingIsNormal
                    ? VectorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new VectorEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.text:
                return easingIsNormal
                    ? TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[easing.rpeId][interpreteAs ?? InterpreteAs.str] as EasedEvaluatorOfType<T>
                    : new TextEasedEvaluator(easing, interpreteAs) as EasedEvaluatorOfType<T>
        }
    }
    
    /**
     * 根据JavaScript表达式创建表达式求值器
     * @param data 表达式求值器数据
     * @returns 创建的表达式求值器对象
     */
    createExpressionEvaluator<T extends EventValueESType>(data: ExpressionEvaluatorDataKPA2) {
        return new ExpressionEvaluator<T>(data.jsExpr);
    }

    bindMacroEvaluator(node: EventStartNode<EventValueESType>, data: MacroEvaluatorDataKPA2, pos: string) {
        const key = data.name;
        if (!key) {
            throw err.MISSING_MACRO_EVALUATOR_KEY(pos);
        }
        const evaluator = this.macroLib.macroEvaluators.get(key);
        if (!evaluator) {
            throw err.MACRO_EVALUATOR_NOT_FOUND(key, pos);
        }
        node.evaluator = evaluator;
        evaluator.consumers.set(node, new ExpressionEvaluator(data.compiled || "0"));
    }
    
    /**
     * 使用KPA2JSON创建一对面对面节点
     * @param data 事件数据
     * @param type 事件值类型
     * @returns 包含起始节点和结束节点的元组
     */
    createEventFromData<VT extends EventValueESType>(data: EventDataKPA2<VT>, type: EventValueTypeOfType<VT>, pos: string): [EventStartNode<VT>, EventEndNode<VT>] {
        const start = new EventStartNode(data.startTime, data.start);
        const end = new EventEndNode(data.endTime, data.end);
        this.bindEvaluator(start, data.evaluator, type, pos);
        if (data.macroStart) {
            this.bindValueMacro(start, data.macroStart, pos)
        }
        if (data.macroEnd) {
            this.bindValueMacro(end, data.macroEnd, pos)
        }
        if (data.macroStartTime) {
            this.bindTimeMacro(start, data.macroStartTime, pos)
        }
        if (data.startLinkedMacro) {
            for (const macroLink of data.startLinkedMacro) {
                this.linkMacro(start, macroLink, pos)
            }
        }
        if (data.endLinkedMacro) {
            for (const macroLink of data.endLinkedMacro) {
                this.linkMacro(end, macroLink, pos)
            }
        }
        EventNode.connect(start, end);
        return [start, end];
    }
    createFinalEventStartNodeFromData<VT extends EventValueESType>(data: FinalEventStartNodeDataKPA2<VT>, type: EventValueTypeOfType<VT>, pos: string): EventStartNode<VT> {
        const node = new EventStartNode(data.startTime, data.start);
        this.bindEvaluator(node, data.evaluator, type, pos);
        if (typeof data.macro === "string") {
            this.bindValueMacro(node, data.macro, pos);
        }
        if (typeof data.macroTime === "string") {
            this.bindTimeMacro(node, data.macroTime, pos);
        }
        if (data.linkedMacro) {
            for (const macroLink of data.linkedMacro) {
                this.linkMacro(node, macroLink, pos)
            }
        }
        return node;
    }
    bindTimeMacro(node: EventStartNode<any>, macroData: MacroData, pos: string): void {
        const id = Array.isArray(macroData) ? macroData[0] : macroData;
        const macro = this.macroLib.timeMacros.get(id);
        if (typeof macro === "object" && macro instanceof EventMacroTime) {
            node.macroTime = macro;
            macro.bindNode(node, macroData, pos);
        } else {
            err.TIME_MACRO_NOT_FOUND(id, pos).warn();
        }
        return;
    }
    bindValueMacro(node: EventNode<any>, macroData: MacroData, pos: string): void {
        const id = Array.isArray(macroData) ? macroData[0] : macroData;
        const macro = this.macroLib.valueMacros.get(id);
        if (typeof macro === "object" && macro instanceof EventMacroValue) {
            node.macro = macro;
            macro.bindNode(node, macroData, pos);
        } else {
            err.VALUE_MACRO_NOT_FOUND(id, pos).warn();
        }
        return;
    }
    linkMacro(node: EventNode<any>, linkData: MacroLink, pos: string): void {
        const prefix = linkData[0].split(":")[0] as 'time' | 'value';
        const macroDict = prefix === 'time' ? this.macroLib.timeMacros : this.macroLib.valueMacros;
        const realName = linkData[0].substring(prefix.length + 1);
        const macro = macroDict.get(realName);
        if (typeof macro === "object" && macro instanceof EventMacro) {
            macro.linkProtoNode(node, linkData[1]);
        } else {
            err[`${prefix.toUpperCase() as 'TIME' | 'VALUE'}_MACRO_NOT_FOUND`](realName, pos).warn();
        }
        return;
    }
    bindNoteMacro(note: Note, macroData: MacroData, pos: string): void {
        const id = Array.isArray(macroData) ? macroData[0] : macroData;
        const macro = this.macroLib.noteMacros.get(id);
        if (typeof macro === "object" && macro instanceof NoteMacro) {
            note.macro = macro;
            macro.bindNote(note, macroData, pos);
        } else {
            err.NOTE_MACRO_NOT_FOUND(id, pos).warn();
        }
        return;
    }
    linkNoteMacro(note: Note, linkData: NoteMacroLink, pos: string): void {
        const macro = this.macroLib.noteMacros.get(linkData[0]);
        if (typeof macro === "object" && macro instanceof NoteMacro) {
            macro.linkProtoNote(note, linkData[1]);
        } else {
            err.NOTE_MACRO_NOT_FOUND(linkData[0], pos).warn();
        }
        return;
    }
    /**
     * 检查特效作用范围冲突
     *
     * 同一时刻生效、范围相交但互不包含、且都没写`exclusive`的两个非global特效，
     * 交集归谁是不确定的（播放器只能按声明顺序取一个），这里统一 warn。
     *
     * @since 3.0.0
     */
    checkShaderConflicts() {
        const effects: EffectStartNode[] = [];
        for (const sequence of this.effects) {
            for (const effect of sequence.effects()) {
                if (effect.global || !effect.targetRange) continue;
                effects.push(effect);
            }
        }
        for (let i = 0; i < effects.length; i++) {
            const a = effects[i]!;
            const rangeA = a.targetRange!;
            for (let j = i + 1; j < effects.length; j++) {
                const b = effects[j]!;
                const rangeB = b.targetRange!;
                if (!Chart.overlapsInTime(a, b)) continue;
                const lo = Math.max(rangeA.minZIndex, rangeB.minZIndex);
                const hi = Math.min(rangeA.maxZIndex, rangeB.maxZIndex);
                if (!(hi > lo)) continue;
                const nested = (rangeA.minZIndex <= rangeB.minZIndex && rangeA.maxZIndex >= rangeB.maxZIndex)
                    || (rangeB.minZIndex <= rangeA.minZIndex && rangeB.maxZIndex >= rangeA.maxZIndex);
                if (nested || rangeA.exclusive || rangeB.exclusive) continue;
                err.SHADER_CONFLICT(
                    "effects",
                    Chart.describeEffectRange(a),
                    Chart.describeEffectRange(b)
                ).warn();
            }
        }
    }

    /** 两个特效的时间区间是否重叠（无限延伸的尾段按+∞处理） */
    private static overlapsInTime(a: EffectStartNode, b: EffectStartNode) {
        const aStart = TC.toBeats(a.time);
        const bStart = TC.toBeats(b.time);
        const aEndTime = a.getEndTime();
        const bEndTime = b.getEndTime();
        const aEnd = aEndTime ? TC.toBeats(aEndTime) : Infinity;
        const bEnd = bEndTime ? TC.toBeats(bEndTime) : Infinity;
        return aStart < bEnd && bStart < aEnd;
    }

    private static describeEffectRange(effect: EffectStartNode) {
        const range = effect.targetRange!;
        return `'${effect.value}' z[${range.minZIndex}, ${range.maxZIndex})`;
    }

    /**
     * 把**游离序列**收回 `sequenceMap`。
     *
     * 序列本身挂在 `judgeLine` 上（照画照编辑），索引丢了就只是"全量重算 FP"
     * 和"错误检查"扫不到它 —— 静默错误，很难发现。典型来源是改名：新旧名字
     * 撞车时 `set` 会顶掉别人、`delete` 又把刚设的摘掉。
     *
     * 收回的同时往控制台发警告，让问题可见（而不是悄悄修好）。
     */
    /**
     * 一条判定线上的全部事件序列（四个基础层 + 扩展层四条 + 速度）。
     *
     * 改名 / 回收 / 交换 id 都要用同一套遍历，抽出来免得各处漏一两层。
     */
    sequencesOf(line: JudgeLine): EventNodeSequence<any>[] {
        return [
            ...line.eventLayers.flatMap((layer) =>
                [layer.alpha, layer.moveX, layer.moveY, layer.rotate].filter(
                    (seq): seq is EventNodeSequence => !!seq,
                ),
            ),
            line.extendedLayer.scaleX,
            line.extendedLayer.scaleY,
            line.extendedLayer.text,
            line.extendedLayer.color,
            line.speedSequence,
        ].filter((seq): seq is EventNodeSequence => !!seq);
    }

    /**
     * 把 `judgeLines[from..]` 的 id 重排成下标，并同步它们的序列名。
     *
     * 两阶段：先把这一段的 `sequenceMap` key 全摘掉，改完 id 再按新名字挂回。
     * 一条一条改的话，「新名字」会撞上别人的「旧名字」—— 删线、换线都会踩。
     *
     * 幂等：id 本来就对的话重跑一次也没变化，所以撤销直接再调一次即可。
     */
    renumberLinesFrom(from: number): void {
        const lines = this.judgeLines;
        const affected = lines.slice(from);
        const sequences = new Map<JudgeLine, EventNodeSequence<any>[]>();

        for (const line of affected) {
            const list = this.sequencesOf(line);

            sequences.set(line, list);

            for (const seq of list) this.sequenceMap.delete(seq.id);
        }

        for (let i = from; i < lines.length; i += 1) {
            const line = lines[i];

            if (!line) continue;

            line.id = i;

            for (const seq of sequences.get(line) ?? []) {
                const dot = seq.id.indexOf(".");

                if (dot >= 0) seq.id = `#${i}.${seq.id.slice(dot + 1)}`;

                this.sequenceMap.set(seq.id, seq);
            }
        }
    }

    private reclaimOrphanedSequences(): void {
        for (const line of this.judgeLines) {
            const sequences = this.sequencesOf(line);

            for (const seq of sequences) {
                if (!seq) continue;

                const existing = this.sequenceMap.get(seq.id);

                if (existing === seq) continue;

                console.warn(
                    existing
                        ? `[kipphi] 序列 ${seq.id} 被另一条序列顶替，已收回索引`
                        : `[kipphi] 序列 ${seq.id} 不在索引里，已收回`,
                );

                this.sequenceMap.set(seq.id, seq);
            }
        }
    }

    checkErrors() {
        KPAError.flush();
        // 先收游离序列，再逐条检查 —— 否则漏掉的那几条永远检查不到
        this.reclaimOrphanedSequences();
        for (const [_, seq] of this.sequenceMap) {
            seq.checkErrors();
        }
        // 视频的 alpha/dim 已作为变量序列进了 map；这里补查视频自身的脏数据
        for (let i = 0; i < this.videos.length; i++) {
            if (!this.videos[i]!.path) {
                err.VIDEO_PATH_EMPTY(`videos[${i}]`).warn();
            }
        }
        this.checkShaderConflicts();
    }
    updateAllFloorPositions() {
        for (const [_, seq] of this.sequenceMap) {
            if (seq.type === EventType.speed) {
                (seq as unknown as SpeedENS).updateFloorPositionAfter(seq.head.next!, this.timeCalculator);
            }
        }
    }
    /**
     * 用于构造谱面时检查
     */
    protected checkSegmentedTemplates() {
        for (const [easing, [pos, time]] of this.segmentedTemplates) {
            const inner = easing.easing;
            if (inner.getValue(easing.left) === inner.getValue(easing.right)) {
                err.EASING_DELTA_CANNOT_BE_ZERO(pos, time).warn();
            }
        }
        this.segmentedTemplates.clear();
        // 查完就清除，不再需要
    }
}

/**
 * 表示一组判定线的容器
 * 
 * 用于组织和管理具有相同属性或用途的判定线集合
 */
export class JudgeLineGroup {
    /**
     * 该只读标记只是为了防止外部修改，内部可以修改
     * 
     * 属于该组的判定线列表，按ID升序排列
     */
    judgeLines: readonly JudgeLine[];
    
    /**
     * 创建一个新的判定线组
     * @param name 组名称
     */
    constructor(public name: string) {
        this.judgeLines = []
    }
    
    /**
     * 向判定线组添加一条判定线，并且保证其内部的判定线ID是升序排列的。
     * @param judgeLine 要添加的判定线
     * @returns 
     */
    add(judgeLine: JudgeLine) {
        // 加入之前已经按照ID升序排列
        // 加入时将新判定线插入到正确位置
        const judgeLines = this.judgeLines as JudgeLine[];
        if (judgeLine.group) {
            judgeLine.group.remove(judgeLine);
        }
        judgeLine.group = this;
        
        // 找到正确的位置插入，保持按ID升序排列
        for (let i = 0; i < judgeLines.length; i++) {
            if (judgeLines[i].id > judgeLine.id) {
                judgeLines.splice(i, 0, judgeLine);
                return;
            }
        }
        // 如果没有找到比它大的ID，则插入到末尾
        judgeLines.push(judgeLine);
        
    }
    
    /**
     * 从判定线组移除一条判定线
     * @param judgeLine 要移除的判定线
     */
    remove(judgeLine: JudgeLine) {
        // 只读仅对外部作限制
        const judgeLines = this.judgeLines as JudgeLine[];
        const index = judgeLines.indexOf(judgeLine);
        if (index !== -1) {
            judgeLines.splice(index, 1);
        }
    }
    
    /**
     * 检查该判定线组是否为默认组
     * @returns 该判定线组是否为默认判定线组，默认的判断标准是：名称为 "Default"（大小写不敏感）
     */
    isDefault() {
        return this.name.toLowerCase() === "default";
    }
}


/// #enddeclaration