

/// #declaration:global

/** 尽管JSON中有布尔值字面量，RPEJSON中没有使用它 */
export type Bool = 1 | 0
/** 三元组，用带分数表示的时间 */
export type TimeT = [number, number, number]
export type RGB = [number, number, number]
export interface ChartDataRPE {
    /** BPM列表 */
    BPMList: BPMSegmentData[];
    /** 元数据 */
    META: MetaData;
    /** 判定线组 */
    judgeLineGroup: string[];
    /** 判定线列表 */
    judgeLineList: JudgeLineDataRPE[];
    /**
     * rpe-next Next 模式的噪域列表（`META.RPEVersion >= 220`）
     *
     * 原生官谱的 BlockAreaList / Line2Area 使用百分比矩形和秒制时间，
     * 不在这里支持；解析时按矩形字段区分。
     */
    blockAreaList?: BlockAreaDataRPE[];
    chartTime?: number;
    kpaChartTime?: number;
    multiLineString: string;
    multiScale: number;

}

export interface BPMSegmentData {
    bpm: number;
    startTime: TimeT;
}
export interface MetaData {
    /** RPE版本（int） */
    RPEVersion: number;
    /** 背景图片路径 */
    background: string;
    /** 画师名称 */
    illustration: string;
    /** 谱师名称 */
    charter: string;
    /** 曲师名称 */
    composer: string;
    /** 谱面ID，即Resources文件夹下的文件夹名称 */
    id: string;
    /** 谱面难度 */
    level: string;
    /** 谱面名称 */
    name: string;
    /** 谱面偏移（以毫秒计量） */
    offset: number;
    /** 音乐文件路径 */
    song: string;
    /** 音乐时长（1.6(存疑)新增） */
    duration?: number;
}

export interface NoteDataRPE {
    /** 音符是否在判定线上方 （2为下方） */
    above: Bool | 2;
    /** 音符不透明度 */
    alpha: number;
    /** 音符结束时间，无论是否为Hold都有该属性 */
    endTime: TimeT;
    /** 音符是否为假 */
    isFake: Bool;
    /** 音符在判定线上落点位置 */
    positionX: number;
    /** 音符大小（默认1.0） */
    size: number;
    /** 音符速度 */
    speed: number;
    /** 音符开始时间 */
    startTime: TimeT;
    /** 音符类型（1 为 Tap，2 为 Hold，3 为 Flick，4 为 Drag）*/
    type: NoteType;
    /** 音符可视时间（打击前多少秒开始显现，默认99999.0） */
    visibleTime: number;
    /** y值偏移，使音符被打击时的位置偏离判定线 */
    yOffset: number;

    // 下面是PhiZone Player扩展的内容
    /** Sets the Z index for the object. */
    zIndex?: number;
    /**
     * Sets the Z index for the hit effects of the note. Defaults to 7.
     */
    zIndexHitEffects?: number;
    /**
     * Sets the tint for the hit effects of the note. Defaults to null.
     * 
     * @alias color
     */
    tint?: RGB;
    /**
     * @see {@linkcode tint}
     */
    color?: RGB;
    tintHitEffects?: RGB;
    
    
    /**
     * Determines the width of the judgment area of the note. Defaults to size.
     * @alias judgeSize
     */
    judgeArea?: number;
    /**
     * @see {@linkcode judgeArea}
     */
    judgeSize?: number;
}

export interface NoteDataKPA {
    /** 音符是否在判定线上方 （2为下方） */
    above: Bool | 2;
    /** 音符不透明度 */
    alpha: number;
    /** 音符结束时间，无论是否为Hold都有该属性 */
    endTime: TimeT;
    /** 音符是否为假 */
    isFake: Bool;
    /** 音符在判定线上落点位置 */
    positionX: number;
    /** 音符大小（默认1.0） */
    size: number;
    /** 音符速度 */
    speed: number;
    /** 音符开始时间 */
    startTime: TimeT;
    /** 音符类型（1 为 Tap，2 为 Hold，3 为 Flick，4 为 Drag）*/
    type: NoteType;
    /** 音符可视时间（打击前多少秒开始显现，默认99999.0） */
    visibleTime?: number;
    /**
     * y值偏移，使音符被打击时的位置偏离判定线
     * 
     * @deprecated 使用{@linkcode absoluteYOffset}代替。
     */
    yOffset: number;

    // 下面是PhiZone Player扩展的内容
    /** Sets the Z index for the object. */
    zIndex?: number;
    /**
     * Sets the Z index for the hit effects of the note. Defaults to 7.
     */
    zIndexHitEffects?: number;
    /**
     * Sets the tint for the hit effects of the note. Defaults to null.
     */
    tint?: RGB;
    tintHitEffects?: RGB;
    
    judgeSize?: number;
    visibleBeats?: number;
    absoluteYOffset: number;
    
    macro?: MacroData;
}

/** 事件 */
export interface EventDataRPELike<T = number> {
    /** 是否使用贝塞尔曲线 */
    bezier: Bool;
    /** 贝塞尔控制点 */
    bezierPoints: [number, number, number, number];
    /** 截取缓动左边界 */
    easingLeft: number;
    /** 截取缓动右边界 */
    easingRight: number;
    /** 缓动类型。贝塞尔/模板/包装缓动无法用RPE的缓动编号表达时为null */
    easingType: number | string | null;
    /** 结束值 */
    end: T;
    /** 结束时间 */
    endTime: TimeT;
    /** 链接组 */
    linkgroup: number;
    /** 开始值 */
    start: T;
    /** 开始时间 */
    startTime: TimeT;
}

// 不得更改数值
export enum InterpreteAs {
    str = 0,
    int = 1,
    float = 2
}


// 多年才想起来，根本没做参数方程缓动的相关适配

export interface EventDataKPA<T = number> extends EventDataRPELike<T> {
    /** 若设为真，则easingType当做JS表达式解读 */
    isParametric?: boolean;
    interpreteAs?: InterpreteAs;
}

export enum EasingType {
    normal,
    template,
    bezier,
    segmented,
    wrapper
}

export interface NormalEasingData {
    type: EasingType.normal
    identifier: number;
}

export interface TemplateEasingData {
    identifier: string;
    type: EasingType.template;
}

export interface WrapperEasingData {
    type: EasingType.wrapper;
    identifier: string;
}

export interface BezierEasingData {
    type: EasingType.bezier;
    bezier: [number, number, number, number];
}

export interface SegmentedEasingData {
    type: EasingType.segmented;
    left: number;
    right: number;
    inner: EasingDataKPA2;
}

export type EasingDataKPA2 = NormalEasingData | TemplateEasingData | BezierEasingData | SegmentedEasingData | WrapperEasingData;

export enum EvaluatorType {
    eased,
    expressionbased,
    macro
}

// Eased

interface EasedEvaluatorDataKPA2<T> {
    type: EvaluatorType.eased;
    easing: EasingDataKPA2;
}

export type NumericEasedEvaluatorKPA2 = EasedEvaluatorDataKPA2<number>;
export type ColorEasedEvaluatorKPA2 = EasedEvaluatorDataKPA2<RGB>;
export interface TextEasedEvaluatorKPA2 extends EasedEvaluatorDataKPA2<string> {
    interpretedAs: InterpreteAs;
}

export type EasedEvaluatorDataOfType<T> = T extends number ? NumericEasedEvaluatorKPA2 : T extends RGB ? ColorEasedEvaluatorKPA2 : TextEasedEvaluatorKPA2;

// Expression-based

export interface ExpressionEvaluatorDataKPA2 {
    type: EvaluatorType.expressionbased;
    jsExpr: string;
}

export interface MacroEvaluatorDataKPA2 {
    type: EvaluatorType.macro;
    name: string;
    compiled: string;
}


export type EvaluatorDataKPA2<T> = EasedEvaluatorDataOfType<T> | ExpressionEvaluatorDataKPA2 | MacroEvaluatorDataKPA2;

export type MacroData = [id: string, proto: number] | string;
export type MacroLink = [macroTypeAndId: `${'value' | 'time'}:${string}`, nodeId: number];
export type NoteMacroLink = [macroId: string, noteId: number];

export interface EventDataKPA2<T = number> {
    /** 开始时间 */
    startTime: TimeT;
    /** 结束时间 */
    endTime: TimeT;
    /** 起始值 */
    start: T;
    /** 终值 */
    end: T;
    /** 求值器 */
    evaluator: EvaluatorDataKPA2<T>;
    /** 终值绑定的宏的ID */
    macroEnd?: MacroData;
    /** 起始值绑定的宏的ID */
    macroStart?: MacroData;
    /** 起始时间绑定的宏的ID */
    macroStartTime?: MacroData;
    /** 将该事件的起始节点关联到一个宏的某个参数 */
    startLinkedMacro?: MacroLink[];
    endLinkedMacro?: MacroLink[];
}

export interface FinalEventStartNodeDataKPA2<T = number> {
    /** 开始时间 */
    startTime: TimeT;
    /** 起始值 */
    start: T;
    /** 求值器 */
    evaluator: EvaluatorDataKPA2<T>;
    /** 起始值绑定的宏的ID */
    macro?: MacroData;
    /** 起始时间绑定的宏的ID */
    macroTime?: MacroData;
    /** 将该事件的起始节点关联到一个宏的某个参数 */
    linkedMacro?: MacroLink[];
}

/**
 * 视频缩放模式
 *
 * 与Phira的`"cropCenter" | "inside" | "fit"`一一对应
 *
 * @since 2.2.0
 */
export enum VideoScale {
    /** 裁剪并居中 */
    cropCenter,
    /** 完整置于内部 */
    inside,
    /** 拉伸适配 */
    fit
}

/**
 * 谱面里的一个背景视频（KPA2 形状，3.0.0 起）
 *
 * `alpha` / `dim` 只存序列 id，本体在根部的 `eventNodeSequences` 里，
 * 时间基准是**视频局部时间**（0 对应该视频的 `time`）。
 *
 * @since 3.0.0
 */
export interface BgVideoDataKPA2 {
    /** 稳定标识符，`alpha`/`dim` 序列 id 以它命名（`#video.<id>.alpha`） */
    id: string;
    /** 视频路径（非空） */
    path: string;
    /** 起始时间 */
    time: TimeT;
    /** 缩放模式，缺省为{@linkcode VideoScale.cropCenter} */
    scale?: VideoScale;
    /** 不透明度序列ID，缺省即常量1 */
    alpha?: string;
    /** 变暗程度序列ID，缺省即常量0 */
    dim?: string;
    /** Z 轴索引（PZP 扩展），缺省 1 —— 背景视频那一层 */
    zIndex?: number;
    /** 附加到判定线上（PZP 扩展），缺省表示整屏铺 */
    attach?: VideoAttachData;
}

/**
 * 视频事件节点数据
 *
 * 与{@linkcode EventDataKPA2}不同，视频节点没有缓动、宏和求值器，
 * 其值在节点到下一节点之间保持恒定。
 *
 * @deprecated 3.0.0 起视频改为列表（{@linkcode BgVideoDataKPA2}），
 * 这里只为读旧数据保留。
 * @since 2.2.0
 */
export interface VideoEventNodeDataKPA2 {
    /** 节点时间 */
    time: TimeT;
    /** 视频路径，空串表示无视频 */
    value: string;
    /** 缩放模式，缺省为{@linkcode VideoScale.cropCenter} */
    scale?: VideoScale;
    /**
     * 不透明度序列ID，可缺省（缺省即常量1）
     *
     * 时间基准是**视频段局部时间**：0对应该视频的`time`。
     */
    alpha?: string;
    /**
     * 变暗程度序列ID，可缺省（缺省即常量0）
     *
     * 时间基准同上。
     */
    dim?: string;
    /** Z 轴索引（PZP 扩展），缺省 1 —— 背景视频那一层 */
    zIndex?: number;
    /** 附加到判定线上（PZP 扩展），缺省表示整屏铺 */
    attach?: VideoAttachData;
}

/**
 * 视频附加到判定线的参数（PZP 扩展）
 *
 * 每个因子都是「与线的同项相乘」，缺省 1，**0 就是 0**（表示不跟随）：
 * `positionX/YFactor` 乘线的世界坐标、`rotationFactor` 乘旋转、
 * `tintFactor` 是从白色往线颜色插值的权重、`alphaFactor` 见下。
 *
 * `scaleXMode` / `scaleYMode` 决定线的缩放事件怎么影响视频
 *（参照 PZP `Video.updateAttach`）：
 *
 * - `0` 不跟随
 * - `1` 缩放：视频按线的 scaleX/scaleY 一起缩放
 * - `2` 裁剪：横向裁到线自身的显示宽度 / 纵向裁到「高度 × 线 scaleY」
 * - `3`（仅 scaleXMode）裁剪：裁到「视频宽度 × 线 scaleX」
 *
 * `line` 是判定线在谱面里的下标。
 */
export interface VideoAttachData {
    line: number;
    positionXFactor?: number;
    positionYFactor?: number;
    rotationFactor?: number;
    /** @deprecated PZP 里 `Video.update` 会用视频自己的 alpha 覆盖它，实际不生效 */
    alphaFactor?: number;
    tintFactor?: number;
    scaleXMode?: 0 | 1 | 2 | 3;
    scaleYMode?: 0 | 1 | 2;
}

/**
 * 视频事件节点序列数据
 *
 * @since 2.2.0
 */
export interface VideoEventNodeSequenceDataKPA2 {
    /** 按时间升序排列的节点，首个节点必须位于[0, 0, 1] */
    events: VideoEventNodeDataKPA2[];
    /** 序列ID */
    id: string;
}

export enum EventValueType {
    numeric,
    color,
    text,
    /** 数值向量（vec2 / vec3 / vec4），用于Phira特效的uniform变量 @since 2.3.0 */
    vector,
}

export type EventValueTypeOfType<T extends EventValueESType> =
    T extends number ? EventValueType.numeric
    : T extends RGB ? EventValueType.color
    : T extends string ? EventValueType.text
    : EventValueType.vector;
/**
 * 二/三/四元数值向量
 *
 * Phira特效的uniform变量可以是vec2、vec3或vec4。
 *
 * 三元组和RGB在数据上无法区分，只能靠上下文判断：事件序列的数值类型
 * （{@linkcode EventValueType.vector}）说了算——特效变量一律按向量处理，
 * 走{@linkcode VectorEasedEvaluator}逐分量插值，而不是当颜色用。
 *
 * @since 2.3.0
 */
export type PhiraAnimVarTuple =
    | [number, number]
    | [number, number, number]
    | [number, number, number, number];
/**
 * Phira动画变量的取值形态：标量或数值向量
 *
 * @since 2.3.0
 */
export type PhiraAnimVarESType = number | PhiraAnimVarTuple;
export type EventValueESType = string | number | RGB | PhiraAnimVarTuple
/**
 * 特效事件节点数据
 *
 * 与Phira的extra.json中的特效对象基本一致（`start`/`end`对应`startTime`/`endTime`），
 * 但uniform变量表里的每个变量都是完整的KPA2事件序列，
 * 且时间区间被裁剪进特效区间。
 *
 * @since 2.3.0
 */
/**
 * 特效的作用范围（PhiZone Player 对 Phira 的扩展）
 *
 * 限定一个特效只作用于 Z 轴上一段相邻的绘制对象。`global` 为 `true` 时该字段无效。
 *
 * 注意：Z 序号是**各播放器自己的图层划分**，不同实现之间并不通用，
 * 只能按自己的图层约定来解释（kipphi 播放器里 0 是底图、3~8 是音符层、
 * 9 是谱面 UI、10 是只放帧率/时间的覆盖层）。
 *
 * @since 3.0.0
 */
export interface PhiraTargetRange {
    /** 最小 Z 序号，含 */
    minZIndex: number;
    /** 最大 Z 序号，不含 */
    maxZIndex: number;
    /**
     * 与另一个特效的范围相交、但彼此都不包含对方时，是否把交集「吞掉」（归本特效）
     *
     * 缺省 `false`。
     */
    exclusive?: boolean;
}

export interface EffectEventDataKPA2 {
    /** 特效起始时间 */
    startTime: TimeT;
    /** 特效结束时间，必须晚于{@linkcode startTime} */
    endTime: TimeT;
    /** 着色器名，可以是内置着色器或自定义着色器 */
    shader: string;
    /** 是否影响UI元素（连击、暂停按钮等） */
    global: boolean;
    /**
     * uniform变量表：变量名 -> 变量序列ID，可缺省
     *
     * 变量序列本身位于根部的`eventNodeSequences`，这里只存ID —— 多个特效
     * 引用同一个ID即共享同一份动画（改一个全改）。
     *
     * 时间基准是**特效局部时间**：0对应该特效的`startTime`。
     *
     * 兼容：旧数据直接把`EventNodeSequenceDataKPA2`内联在这里，读取时仍然接受。
     */
    vars?: { [name: string]: string | EventNodeSequenceDataKPA2<PhiraAnimVarESType> };
    /** 作用范围（PhiZone Player 的扩展），可缺省；`global` 为 `true` 时无效 */
    targetRange?: PhiraTargetRange;
}

/**
 * 特效事件节点序列数据
 *
 * 序列内的特效互不重叠。`line`是该序列在`chart.effects`中的下标，
 * **与判定线无关**，仅为兼容RPE侧“事件序列归属某条线”的编号习惯而存在。
 *
 * @since 2.3.0
 */
export interface EffectNodeSequenceDataKPA2 {
    /** 按时间升序排列、互不重叠的特效段 */
    events: EffectEventDataKPA2[];
    /** 序列ID */
    id: string;
    /** 序列在`chart.effects`中的下标，与判定线无关 */
    line: number;
}

/**
 * 五个种类的事件的start/end含义：
 * X/Y方向移动：像素
 * 旋转：角度（以度计）
 * 不透明度改变：不透明度（0-255的整数）
 * 速度改变：RPE速度单位（每个单位代表每秒下降120px）
 */

/** 每条判定线的前四个事件层级。第五个是特殊事件，这里没有列入 */
export interface EventLayerDataRPE {
    moveXEvents?: EventDataRPELike[];
    moveYEvents?: EventDataRPELike[];
    rotateEvents?: EventDataRPELike[];
    alphaEvents?: EventDataRPELike[];
    speedEvents?: EventDataRPELike[];
}



export interface Control {
    easing: number;
    x: number;
}

export interface AlphaControl extends Control {
    alpha: number;
}
export interface PosControl extends Control {
    pos: number;
}
export interface SizeControl extends Control {
    size: number;
}
export interface SkewControl extends Control {
    skew: number;
}
export interface YControl extends Control {
    y: number;
}

/** 判定线 */
export interface JudgeLineDataRPE {
    /** 音符数据
     * 对音符的顺序没有要求，但RPE生成的标准RPEJSON中应当按照时间升序排列，
     * 且非Hold类型与Hold分开排列，非Hold在前
     */
    notes: NoteDataRPE[];
    /** 所在的判定线组，对应judgeLineGroup数组中的字符串的下标 */
    Group: number;
    /** 线名 */
    Name: string;
    /** 纹理图片的路径 */
    Texture: string;
    /** BPM因数 */
    bpmfactor: 1.0;
    /** 事件层级，这里没有介绍第五个 */
    eventLayers: (EventLayerDataRPE | null)[];
    /** 扩展事件 */
    extended?: {
        colorEvents?: EventDataRPELike<RGB>[];
        inclineEvents?: EventDataRPELike[];
        scaleXEvents?: EventDataRPELike[];
        scaleYEvents?: EventDataRPELike[];
        textEvents?: EventDataRPELike<string>[];
        gifEvents?: EventDataRPELike<number>[];
    };
    /** 父线线号，没有父线则为-1 */
    father: number;
    /** 有无遮罩 */
    isCover: Bool;
    /** 音符数量 */
    numOfNotes: number;

    alphaControl?: AlphaControl[];
    posControl?: PosControl[];
    sizeControl?: SizeControl[];
    skewControl?: SkewControl[];
    yControl?: YControl[];
    /** z轴顺序，决定重叠的顺序 */
    zOrder?: number;

    // 锚点相对于贴图的位置
    anchor: [number, number];

    /** 背景是否为GIF */
    isGif: Bool;

    rotateWithFather?: boolean;
    attachUI?: "pause" | "combonumber" | "combo" | "score" | "bar" | "name" | "level";

    /** Decides how scaleX events affect notes. Defaults to 0.
     * 0: none; 1: scale; 2: clip
    */
    scaleOnNotes?: 0 | 1 | 2;
    /** Decides how the line will be displayed when a UI component or any video is attached to it.
     * Color events will override the color defined by these options. Defaults to 0.
     * 0: hidden; 1: white colored; 2: FC/AP colored
     */
    appearanceOnAttach?: 0 | 1 | 2;
    /** Sets the Z index for the object.
     * For a judgeline, this property, if set, overrides the zOrder property,
     * allowing for more control over on which layer the line should be displayed. */
    zIndex?: number;
}



export interface TemplateEasingBodyData {
    content: string;
    name: string;
    // usedBy: string[];
    // dependencies: string[];
}



// 使用对应标识符来标记事件节点序列

export interface EventLayerDataKPA {
    moveX: string;
    moveY: string;
    rotate: string;
    alpha: string;
    speed: string;
}

export interface EventLayerDataKPA2 {
    moveX: string;
    moveY: string;
    rotate: string;
    alpha: string;
    // 移除了速度事件可以有多层的性质
}


export interface NoteNodeDataKPA {
    notes: NoteDataKPA[];
    startTime: TimeT;
}

export interface NNListDataKPA {
    speed: number;
    medianYOffset: number;
    noteNodes: NoteNodeDataKPA[];
}

export interface JudgeLineDataKPA {
    cover: boolean;
    id: number;
    group: number;
    nnLists: {[k: string]: NNListDataKPA};
    hnLists: {[k: string]: NNListDataKPA};
    Name: string;
    Texture: string;
    eventLayers: EventLayerDataKPA[];
    children: JudgeLineDataKPA[];
    rotatesWithFather: boolean;

    anchor: [number, number];
    extended?: {
        scaleXEvents?: string;
        scaleYEvents?: string;
        textEvents?: string;
        colorEvents?: string;
    }
    zOrder?: number;
    /** Sets the Z index for the object. If set, overrides `zOrder`. */
    zIndex?: number;
}

export interface JudgeLineDataKPA2 {
    cover: boolean;
    id: number;
    group: number;
    nnLists: {[k: string]: NNListDataKPA};
    hnLists: {[k: string]: NNListDataKPA};
    name: string;
    texture: string;
    eventLayers: EventLayerDataKPA2[];
    speedEventNodeSeq: string;
    children: JudgeLineDataKPA2[];
    rotatesWithFather: boolean;

    anchor: [number, number];
    extended?: {
        scaleXEvents?: string;
        scaleYEvents?: string;
        textEvents?: string;
        colorEvents?: string;
    }
    zOrder?: number;
    /** Sets the Z index for the object. If set, overrides `zOrder`. */
    zIndex?: number;
    /** Decides how scaleX events affect notes. Defaults to 0. 0: none; 1: scale; 2: clip */
    scaleOnNotes?: 0 | 1 | 2;
    /** Decides how the line is displayed when a UI or video is attached. Defaults to 0. 0: hidden; 1: white; 2: FC/AP colored */
    appearanceOnAttach?: 0 | 1 | 2;
}


export interface EventNodeSequenceDataKPA<VT> {
    events: EventDataKPA<VT>[];
    id: string;
    type: EventType;
    endValue: VT;
}

export interface EventNodeSequenceDataKPA2<VT> {
    events: EventDataKPA2<VT>[];
    id: string;
    type: EventType;
    final: FinalEventStartNodeDataKPA2<VT>;
}

/**
 * KPA3事件序列的首节点数据
 *
 * 首节点固定位于 `[0, 0, 1]`，因此**不存时间**。
 *
 * @since 3.0.0
 */
export interface EventNodeHeadDataKPA3<VT = number> {
    /** 节点的值 */
    value: VT;
    /** 求值器 */
    evaluator: EvaluatorDataKPA2<VT>;
    /** 值宏 */
    macro?: MacroData;
    /** 时间宏 */
    macroTime?: MacroData;
    /** 关联到宏参数的链接 */
    linkedMacro?: MacroLink[];
}

/**
 * KPA3的一对背靠背节点
 *
 * 同一时刻的「结束节点 + 开始节点」：`end` 是前一段的终值，`start` 是后一段的起始值，
 * `evaluator` 是**开始节点**的求值器（决定后一段如何插值）。
 *
 * 两个节点共用一个 `time`，所以整条序列**天然稠密** —— 段与段之间不可能再出现空隙。
 *
 * @since 3.0.0
 */
export interface EventNodePairDataKPA3<VT = number> {
    /** 这一对节点共用的时间 */
    time: TimeT;
    /** 结束节点的值（前一段的终值） */
    end: VT;
    /** 开始节点的值（后一段的起始值） */
    start: VT;
    /** 开始节点的求值器 */
    evaluator: EvaluatorDataKPA2<VT>;
    /** 结束节点的值宏 */
    macroEnd?: MacroData;
    /** 结束节点关联的宏 */
    endLinkedMacro?: MacroLink[];
    /** 开始节点的值宏 */
    macroStart?: MacroData;
    /** 开始节点的时间宏 */
    macroStartTime?: MacroData;
    /** 开始节点关联的宏 */
    startLinkedMacro?: MacroLink[];
}

/**
 * KPA3的事件节点序列
 *
 * 结构：首节点（固定 `[0, 0, 1]`）+ 一串「结束接开始」的节点对。
 * 最后一对的开始节点就是过去所谓的 final 节点（它的值向后无限延伸）。
 *
 * @since 3.0.0
 */
export interface EventNodeSequenceDataKPA3<VT> {
    /** 序列ID */
    id: string;
    /** 事件类型 */
    type: EventType;
    /** 首节点（时间固定 `[0, 0, 1]`） */
    head: EventNodeHeadDataKPA3<VT>;
    /** 后续节点对 */
    pairs: EventNodePairDataKPA3<VT>[];
}

export interface WrapperEasingBodyData {
    jsExpr: string;
    start: number;
    end: number;
    id: string;
}

/* ------------------------------------------------------------------ *
 * 噪域（NoiseArea）
 * ------------------------------------------------------------------ */

/** 噪域形状求值器类型 */
export enum NoiseAreaShapeType {
    /** 矩形：中心 XY、宽高、倾角（`RectEasedEvaluator`） */
    rect,
    /** JS 表达式按拍产出 SVG path（`PathExpressionEvaluator`） */
    path,
    /** 1-bit 黑白动图逐帧给出覆盖区域（`AnimatedBitmapEvaluator`） */
    bitmap,
}

export type NoiseAreaFillRule = "nonzero" | "evenodd";

export interface NoiseAreaOptionsDataKPA2 {
    /**
     * 反转矩形默认按奇偶覆盖（XOR）合成；打开后仅在反转覆盖计数恰好为 1 时生效
     */
    ignoreTripleInversion?: boolean;
}

export interface NoiseAreaActiveIntervalDataKPA3 {
    startTime: TimeT;
    endTime: TimeT;
    /** 预警时长（秒），缺省 0.5 */
    readyFlash?: number;
}

export interface NoiseAreaNumericEventDataKPA3 {
    startTime: TimeT;
    endTime: TimeT;
    start: number;
    end: number;
    /** 缺省使用所属轨道的 easing，再缺省使用形状的 easing，最后线性 */
    easing?: EasingDataKPA2;
}

export interface NoiseAreaNumericTrackDataKPA3 {
    /** 该轨道默认缓动 */
    easing?: EasingDataKPA2;
    /** 按时间升序排列的事件，时间单位拍，允许早于噪域出现时间 */
    events: NoiseAreaNumericEventDataKPA3[];
}

export type NoiseRectProperty = "x" | "y" | "width" | "height" | "rotation";

export interface RectNoiseShapeDataKPA3 {
    type: NoiseAreaShapeType.rect;
    /** 矩形中心 X（1350×900 画布单位） */
    x: number;
    /** 矩形中心 Y */
    y: number;
    width: number;
    height: number;
    /** 倾角（度，顺时针为正） */
    rotation: number;
    /** 五个量共用的默认缓动 */
    easing?: EasingDataKPA2;
    /** 五个量各自的轨道（可选） */
    tracks?: Partial<Record<NoiseRectProperty, NoiseAreaNumericTrackDataKPA3>>;
}

export interface PathNoiseShapeDataKPA3 {
    type: NoiseAreaShapeType.path;
    /** 按拍求值的 JS 表达式，返回 SVG path 字符串 */
    jsExpr: string;
    fillRule?: NoiseAreaFillRule;
}

export interface BitmapNoiseFrameDataKPA3 {
    /** 该帧持续时间（拍） */
    duration: number;
    /** 1-bit 位图数据：按行、每行按字节对齐、高位在前的 base64；1 为覆盖 */
    bits: string;
    /** 帧位图宽（像素） */
    width: number;
    /** 帧位图高（像素） */
    height: number;
    /** 帧在位图画布中的位置（像素） */
    x?: number;
    y?: number;
    /**
     * 帧合成后的处置方式：
     * 0/1 保留；2 清空本帧区域；3 恢复到上一帧
     */
    disposal?: 0 | 1 | 2 | 3;
}

export interface BitmapNoiseShapeDataKPA3 {
    type: NoiseAreaShapeType.bitmap;
    /** 逻辑位图画布宽（像素） */
    canvasWidth: number;
    canvasHeight: number;
    frames: BitmapNoiseFrameDataKPA3[];
    /** 是否循环，缺省 false（停在最后一帧） */
    loop?: boolean;
    fillRule?: NoiseAreaFillRule;
    /** 位图画布映射到 1350×900 画布单位的位置与尺寸，缺省整张画布 */
    drawX?: number;
    drawY?: number;
    drawWidth?: number;
    drawHeight?: number;
}

export type NoiseShapeDataKPA3 =
    | RectNoiseShapeDataKPA3
    | PathNoiseShapeDataKPA3
    | BitmapNoiseShapeDataKPA3;

export interface NoiseAreaDataKPA3 {
    /** 稳定标识符 */
    id?: string;
    /** 名称（编辑用） */
    name?: string;
    /** 编辑器位置 X */
    editorPositionX?: number;
    shape: NoiseShapeDataKPA3;
    /** 反转覆盖 */
    invert?: boolean;
    /** 填充规则，缺省 nonzero */
    fillRule?: NoiseAreaFillRule;
    /** 出现时间（拍） */
    appearTime: TimeT;
    /** 消失时间（拍） */
    disappearTime: TimeT;
    /** 激活区间（拍），缺省空 */
    activeIntervals?: NoiseAreaActiveIntervalDataKPA3[];
}

/** rpe-next Next 模式 blockAreaList 的轨道事件 */
export interface NoiseAreaEventDataRPE {
    startTime: TimeT;
    endTime: TimeT;
    start: number;
    end: number;
    /** 1–29 号普通缓动，缺省 1 */
    easingType?: number;
    easingLeft?: number;
    easingRight?: number;
    /** 1 表示贝塞尔缓动 */
    bezier?: number;
    bezierPoints?: number[];
    inst?: number;
    anchor?: [number, number];
    /** rpe-next 的转换补丁字段，KPA 不采用 */
    transformStart?: number;
    transformEnd?: number;
    transformStep?: number;
    linkgroup?: number;
}

export interface NoiseAreaActiveIntervalDataRPE {
    startTime: TimeT;
    endTime: TimeT;
    /** true = 0.5 秒，false = 0，数字取非负并四舍五入到毫秒 */
    readyFlash?: boolean | number;
}

/**
 * rpe-next Next 模式噪域矩形的角点
 *
 * rpe-next 实际写的是 `{ x, y }` 对象；早期实现 / 手写数据里也见过 `[x, y]`，
 * 解析两种都接受，导出统一写对象。
 */
export type NoiseAreaPointRPE = { x: number; y: number } | [number, number];

export interface BlockAreaDataRPE {
    bottomLeft?: NoiseAreaPointRPE;
    topRight?: NoiseAreaPointRPE;
    /** 原生 BlockAreaList 的百分比矩形；出现即说明不是 Next 模式 */
    bottomLeftPercentage?: [number, number];
    topRightPercentage?: [number, number];
    appearTime?: TimeT;
    disappearTime?: TimeT;
    activeIntervals?: NoiseAreaActiveIntervalDataRPE[];
    isInvert?: boolean;
    /** 原生 BlockAreaList 的反转字段 */
    isSubtract?: boolean;
    moveXEvents?: NoiseAreaEventDataRPE[];
    moveYEvents?: NoiseAreaEventDataRPE[];
    rotateEvents?: NoiseAreaEventDataRPE[];
    scaleXEvents?: NoiseAreaEventDataRPE[];
    scaleYEvents?: NoiseAreaEventDataRPE[];
    Name?: string;
    editorPositionX?: number;
    /** 原生 BlockAreaList 的秒制生命周期字段 */
    enableTime?: number;
    disableTime?: number;
}

export interface MacroEvaluatorBodyData {
    macro: string;
    id: string;
}

export interface MacroTimeBodyData {
    id: string;
    macro: string;
    parametric?: boolean;
}
export interface MacroValueBodyData {
    id: string;
    macro: string;
    parametric?: boolean;
}

export interface NoteMacroBodyData {
    id: string;
    macro: string;
    parametric?: boolean;
}

export interface ChartDataKPA {
    version: number;
    offset: number;
    duration: number;
    info: {
        level: string;
        name: string;
        charter: string;
        illustrator: string;
        composer: string;
    };
    ui: {
        pause: number;
        combonumber: number;
        combo: number;
        score: number;
        bar: number;
        name: number;
        level: number;
    }
    envEasings: TemplateEasingBodyData[]; // New!
    eventNodeSequences: EventNodeSequenceDataKPA<any>[];
    orphanLines: JudgeLineDataKPA[];
    bpmList: BPMSegmentData[];
    judgeLineGroups: string[];
    chartTime?: number;
    rpeChartTime?: number;
}

export interface ChartDataKPA2 {
    version: number;
    $schema: string;
    offset: number;
    duration: number;
    info: {
        level: string;
        name: string;
        charter: string;
        illustrator: string;
        composer: string;
    };
    ui: {
        pause?: number;
        combonumber?: number;
        combo?: number;
        score?: number;
        bar?: number;
        name?: number;
        level?: number;
    };
    /**
     * 噪域列表（3.1.0 起）
     *
     * 与 `judgeLineList` / `effects` 平级。KPA1 / 3.0.0 之前没有该字段。
     * @since 3.1.0
     */
    noiseAreas?: NoiseAreaDataKPA3[];
    /**
     * 噪域全局选项
     * @since 3.1.0
     */
    noiseAreaOptions?: NoiseAreaOptionsDataKPA2;
    /**
     * 谱面里的背景视频列表（3.0.0 起）
     *
     * 每一项从自己的 `time` 开始、播到**媒体自身时长**结束，时间窗可以重叠
     * （即多个视频同时播放）。数据层不存时长，播放器从视频源取。
     *
     * @since 3.0.0
     */
    videos?: BgVideoDataKPA2[];
    /**
     * @deprecated 3.0.0 之前的"视频序列"格式，只为读旧数据保留
     *
     * 旧格式把视频当成阶梯序列（每段持续到下一个视频开始），与 Phira/PZP
     * 的语义不符；读入时会按 `name.events[]` 转成 {@linkcode videos}。
     */
    video?: {
        /** 视频路径序列 */
        name: VideoEventNodeSequenceDataKPA2;
        /**
         * @deprecated 视频的变暗序列已改为**按视频**的相对序列，
         * 由`videos[].dim`引用。这里只是为了读旧数据而保留。
         */
        dim?: EventNodeSequenceDataKPA2<number>;
        /**
         * @deprecated 视频的不透明度序列已改为**按视频**的相对序列，
         * 由`videos[].alpha`引用。这里只是为了读旧数据而保留。
         */
        alpha?: EventNodeSequenceDataKPA2<number>;
    }
    /**
     * 谱面级特效序列
     *
     * 每个元素对应一条"线"，`line`即其在数组中的下标。
     * KPA1没有该字段，此时保留默认的空数组。
     *
     * @since 2.3.0
     */
    effects?: EffectNodeSequenceDataKPA2[];
    templateEasings: TemplateEasingBodyData[];
    wrapperEasings: WrapperEasingBodyData[];
    macroEvaluators: MacroEvaluatorBodyData[];
    timeMacros: MacroTimeBodyData[];
    valueMacros: MacroValueBodyData[];
    noteMacros: NoteMacroBodyData[];
    eventNodeSequences: EventNodeSequenceDataKPA2<unknown>[];
    orphanLines: JudgeLineDataKPA2[];
    bpmList: BPMSegmentData[];
    judgeLineGroups: string[];
    chartTime?: number;
    rpeChartTime?: number;
}

/**
 * KPA3格式的谱面数据
 *
 * 相比{@linkcode ChartDataKPA2}：
 * - `eventNodeSequences`改用新的稠密节点对结构{@linkcode EventNodeSequenceDataKPA3}；
 * - 不再有已废弃的`video`字段（视频一律是`videos[]`）。
 *
 * @since 3.0.0
 */
export interface ChartDataKPA3 extends Omit<ChartDataKPA2, "eventNodeSequences" | "video"> {
    eventNodeSequences: EventNodeSequenceDataKPA3<unknown>[];
}

export enum EventType {
    moveX,
    moveY,
    rotate,
    alpha,
    speed,
    easing,
    bpm,
    scaleX,
    scaleY,
    text,
    color,
    /** 视频路径序列 @since 2.2.0 */
    video,
    /**
     * 视频不透明度序列，取值0~1 @since 2.2.0
     *
     * @deprecated 视频的alpha已改为**按视频段**的 `effectVarNumber` 序列，
     * 由 `video.name.events[].alpha` 按ID引用。这个类型只剩读旧格式时用。
     */
    videoAlpha,
    /**
     * 视频变暗程度序列，取值0~1 @since 2.2.0
     *
     * @deprecated 同{@linkcode videoAlpha}，改用 `effectVarNumber`。
     */
    videoDim,
    /** 谱面级特效序列，值为着色器名 @since 2.3.0 */
    effect,
    /**
     * 特效/视频的数值型动画变量序列（标量） @since 3.0.0
     *
     * 时间基准是**消费者局部时间**，`effectiveBeats`跟随引用它的段的最大长度。
     */
    effectVarNumber,
    /**
     * 特效的数值型动画变量序列（vec2/vec3/vec4） @since 3.0.0
     *
     * 与{@linkcode eventVarNumber}相同，但值一律按向量逐分量插值
     * （长度3的数组默认会被当成颜色）。
     */
    effectVarVector
}
export enum NoteType {
    tap=1,
    drag=4,
    flick=3,
    hold=2
}


export type ValueTypeOfEventType<T extends EventType> = [number, number, number, number, number, number, number, number, number, string, RGB, string, number, number, string, number, PhiraAnimVarTuple][T]

export type ExtendedEventTypeName = "scaleX" | "scaleY" | "text" | "color"
/// #enddeclaration
