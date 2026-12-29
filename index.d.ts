declare module "chartTypes" {
    /** 尽管JSON中有布尔值字面量，RPEJSON中没有使用它 */
    export type Bool = 1 | 0;
    /** 三元组，用带分数表示的时间 */
    export type TimeT = [number, number, number];
    export type RGB = [number, number, number];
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
    export enum InterpreteAs {
        str = 0,
        int = 1,
        float = 2
    }
    export interface EventDataKPA<T = number> extends EventDataRPELike<T> {
        /** 若设为真，则easingType当做JS表达式解读 */
        isParametric?: boolean;
        interpreteAs?: InterpreteAs;
    }
    export enum EasingType {
        normal = 0,
        template = 1,
        bezier = 2,
        segmented = 3,
        wrapper = 4
    }
    export interface NormalEasingData {
        type: EasingType.normal;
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
        eased = 0,
        expressionbased = 1,
        macro = 2
    }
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
        cropCenter = 0,
        /** 完整置于内部 */
        inside = 1,
        /** 拉伸适配 */
        fit = 2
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
        numeric = 0,
        color = 1,
        text = 2,
        /** 数值向量（vec2 / vec3 / vec4），用于Phira特效的uniform变量 @since 2.3.0 */
        vector = 3
    }
    export type EventValueTypeOfType<T extends EventValueESType> = T extends number ? EventValueType.numeric : T extends RGB ? EventValueType.color : T extends string ? EventValueType.text : EventValueType.vector;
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
    export type PhiraAnimVarTuple = [number, number] | [number, number, number] | [number, number, number, number];
    /**
     * Phira动画变量的取值形态：标量或数值向量
     *
     * @since 2.3.0
     */
    export type PhiraAnimVarESType = number | PhiraAnimVarTuple;
    export type EventValueESType = string | number | RGB | PhiraAnimVarTuple;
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
        vars?: {
            [name: string]: string | EventNodeSequenceDataKPA2<PhiraAnimVarESType>;
        };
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
    }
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
        nnLists: {
            [k: string]: NNListDataKPA;
        };
        hnLists: {
            [k: string]: NNListDataKPA;
        };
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
        };
        zOrder?: number;
        /** Sets the Z index for the object. If set, overrides `zOrder`. */
        zIndex?: number;
    }
    export interface JudgeLineDataKPA2 {
        cover: boolean;
        id: number;
        group: number;
        nnLists: {
            [k: string]: NNListDataKPA;
        };
        hnLists: {
            [k: string]: NNListDataKPA;
        };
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
        };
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
    /** 噪域形状求值器类型 */
    export enum NoiseAreaShapeType {
        /** 矩形：中心 XY、宽高、倾角（`RectEasedEvaluator`） */
        rect = 0,
        /** JS 表达式按拍产出 SVG path（`PathExpressionEvaluator`） */
        path = 1,
        /** 1-bit 黑白动图逐帧给出覆盖区域（`AnimatedBitmapEvaluator`） */
        bitmap = 2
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
    export type NoiseShapeDataKPA3 = RectNoiseShapeDataKPA3 | PathNoiseShapeDataKPA3 | BitmapNoiseShapeDataKPA3;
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
    export type NoiseAreaPointRPE = {
        x: number;
        y: number;
    } | [number, number];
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
        };
        envEasings: TemplateEasingBodyData[];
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
        };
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
        moveX = 0,
        moveY = 1,
        rotate = 2,
        alpha = 3,
        speed = 4,
        easing = 5,
        bpm = 6,
        scaleX = 7,
        scaleY = 8,
        text = 9,
        color = 10,
        /** 视频路径序列 @since 2.2.0 */
        video = 11,
        /**
         * 视频不透明度序列，取值0~1 @since 2.2.0
         *
         * @deprecated 视频的alpha已改为**按视频段**的 `effectVarNumber` 序列，
         * 由 `video.name.events[].alpha` 按ID引用。这个类型只剩读旧格式时用。
         */
        videoAlpha = 12,
        /**
         * 视频变暗程度序列，取值0~1 @since 2.2.0
         *
         * @deprecated 同{@linkcode videoAlpha}，改用 `effectVarNumber`。
         */
        videoDim = 13,
        /** 谱面级特效序列，值为着色器名 @since 2.3.0 */
        effect = 14,
        /**
         * 特效/视频的数值型动画变量序列（标量） @since 3.0.0
         *
         * 时间基准是**消费者局部时间**，`effectiveBeats`跟随引用它的段的最大长度。
         */
        effectVarNumber = 15,
        /**
         * 特效的数值型动画变量序列（vec2/vec3/vec4） @since 3.0.0
         *
         * 与{@linkcode eventVarNumber}相同，但值一律按向量逐分量插值
         * （长度3的数组默认会被当成颜色）。
         */
        effectVarVector = 16
    }
    export enum NoteType {
        tap = 1,
        drag = 4,
        flick = 3,
        hold = 2
    }
    export type ValueTypeOfEventType<T extends EventType> = [number, number, number, number, number, number, number, number, number, string, RGB, string, number, number, string, number, PhiraAnimVarTuple][T];
    export type ExtendedEventTypeName = "scaleX" | "scaleY" | "text" | "color";
}
declare module "version" {
    /**
     * KPAJSON格式版本号
     *
     * 3.0.0起为**六位数**，各位含义（仅对kipphi 3有效）：
     * - 十万位：kipphi的大版本（固定为`3`）
     * - 万位、千位：kipphi的**minor**（两位数）
     * - 百位、十位：kipphi的**patch**（两位数）
     * - 个位：同一小版本下的**测试版本**改动（0~9）
     *
     * 也就是 `version = 3 * 100000 + minor * 1000 + patch * 10 + test`。
     * 例：`300000` = 3.0.0；`312345` = 3.12.34 的第 5 个测试版。
     *
     * kipphi 2及以前是**三位数**（如`220`、`203`），按旧含义解读。
     * 解析谱面时用`version >= 300000`判断是否为新结构（KPA3）。
     *
     * @since 3.0.0
     */
    export const VERSION = 300000;
    export const SCHEMA = "https://cdn.jsdelivr.net/npm/kipphi@3.0.0/chartType3.schema.json";
}
declare module "util" {
    import type { RGB, TimeT } from "chartTypes";
    export enum NodeType {
        HEAD = 0,
        TAIL = 1,
        MIDDLE = 2
    }
    export type TupleCoord = [x: number, y: number];
    /**
     * 检查值的类型
     * @param value
     * @param type 为字符串时，用typeof检测，为构造函数时，用instanceof检测，为数组时，识别为元组类型。
     */
    export const checkType: (value: unknown, type: string | (string | typeof Function)[] | typeof Function) => boolean;
    export const rgb2hex: (rgb: RGB) => number;
    export const hex2rgb: (hex: number) => RGB;
    export const numberToRatio: (num: number) => [number, number];
    /**
     * 将拍数转换为时间三元组
     *
     * 动画变量（`duration`之外的局部时间）常常需要现算一个`TimeT`，
     * 这里统一走分母固定的有理数近似，避免浮点误差扩散。
     */
    export const beatsToTimeT: (beats: number) => TimeT;
    export const toTimeString: (beaT: TimeT) => string;
}
declare module "jumparray" {
    import { NodeType } from "util";
    type EndNextFn<T extends TwoDirectionNodeLike> = (node: T) => [endBeats: number, next: T] | [endBeats: null, next: null];
    /**
     * 跳数组对节点的要求：只需要能读 type，并能顺着 next 走。
     *
     * 这里不对 next/previous 的具体类型做约束 —— 链表节点、HEAD/TAIL 哨兵
     * 的结构各不相同，用 this 或联合类型都会让实现方无法满足。
     */
    interface TwoDirectionNodeLike {
        next: unknown;
        previous: unknown;
        type: NodeType;
    }
    export class JumpArray<T extends TwoDirectionNodeLike> {
        endNextFn: EndNextFn<T>;
        nextFn: (node: T, beats: number) => T | false;
        resolveLastNode: (node: T) => T;
        header: T;
        tailer: T;
        array: (T[] | T)[];
        averageBeats: number;
        effectiveBeats: number;
        goPrev: (node: T) => T;
        readonly MINOR_SCALE_COUNT: number;
        /**
         *
         * @param head 链表头
         * @param tail 链表尾
         * @param originalListLength
         * @param effectiveBeats 有效拍数（等同于音乐拍数）
         * @param endNextFn 接收一个节点，返回该节点分管区段拍数，并给出下个节点。若抵达尾部，返回[null, null]（停止遍历的条件是抵达尾部而不是得到null）
         * @param nextFn 接收一个节点，返回下个节点。如果应当停止，返回false。
         */
        constructor(head: T, tail: T, originalListLength: number, effectiveBeats: number, endNextFn: EndNextFn<T>, nextFn: (node: T, beats: number) => T | false, resolveLastNode?: (node: T) => T);
        updateEffectiveBeats(val: number): void;
        updateAverageBeats(): void;
        /**
         *
         * @param firstNode 不含
         * @param lastNode 含
         */
        updateRange(firstNode: T, lastNode: T): void;
        getPreviousOf(node: T, beats: number): T;
        /**
         *
         * @param beats 拍数
         * @ param usePrev 可选，若设为true，则在取到事件头部时会返回前一个事件（即视为左开右闭）
         * @returns 时间索引链表的节点，一般不是head
         */
        getNodeAt(beats: number): T;
    }
}
declare module "extraTypes" {
    import { PhiraAnimVarESType, PhiraTargetRange, TimeT, VideoAttachData } from "chartTypes";
    export interface PhiraExtraJson {
        bpm: PhiraBpmSegment[];
        effects: PhiraEffect[];
        videos: PhiraVideo[];
    }
    export interface PhiraBpmSegment {
        time: TimeT;
        bpm: number;
    }
    export type { PhiraAnimVarESType };
    export type PhiraAnimVar<T extends PhiraAnimVarESType> = T | PhiraAnimVarEvent<T>[];
    export interface PhiraAnimVarEvent<T extends PhiraAnimVarESType> {
        start: T;
        end: T;
        startTime: TimeT;
        endTime: TimeT;
        easingType: number;
        /** 缓动窗口左端，缺省0。kipphi扩展字段，Phira的JSON中没有 */
        easingLeft?: number;
        /** 缓动窗口右端，缺省1。kipphi扩展字段，Phira的JSON中没有 */
        easingRight?: number;
    }
    /**
     * 特效的着色器uniform变量表
     *
     * 键为uniform变量名，值为常量或动画（关键帧数组）。
     * @since 2.3.0
     */
    export type PhiraEffectVars = {
        [name: string]: PhiraAnimVar<PhiraAnimVarESType>;
    };
    export type { PhiraTargetRange };
    /**
     * Phira谱面特效
     *
     * 在`[start, end]`区间内对整个谱面应用着色器特效。
     * 见 [Phira谱面标准·特效](https://teamflos.github.io/phira-docs/chart-standard/extra/effect/index.html)。
     *
     * @since 2.3.0
     */
    export interface PhiraEffect {
        /** 特效起始时间，`[小节, 分子, 分母]` */
        start: TimeT;
        /** 特效结束时间，必须晚于{@linkcode start} */
        end: TimeT;
        /** 着色器名，可以是内置着色器或自定义着色器 */
        shader: string;
        /** 是否影响UI元素（连击、暂停按钮等），缺省`false` */
        global?: boolean;
        /** 着色器uniform变量表，可缺省 */
        vars?: PhiraEffectVars;
        /**
         * 作用范围（PhiZone Player 的扩展），缺省表示整个谱面
         *
         * `global` 为 `true` 时该字段无效。
         */
        targetRange?: PhiraTargetRange;
    }
    export interface PhiraVideo {
        path: string;
        time: TimeT;
        scale: "cropCenter" | "inside" | "fit";
        /** 不透明度，可以是常量或动画序列 */
        alpha: PhiraAnimVar<number>;
        /** 变暗程度，可以是常量或动画序列 */
        dim: PhiraAnimVar<number>;
        /** Z 轴索引（PZP 扩展），缺省 1 —— 即背景视频那一层 */
        zIndex?: number;
        /** 附加到判定线上（PZP 扩展），缺省表示整屏铺 */
        attach?: VideoAttachData;
    }
}
declare module "bpm" {
    import { type BPMSegmentData, type TimeT } from "chartTypes";
    import { EventEndNode, EventNodeLike, EventNodeSequence, EventStartNode, type ENOrHead, type ENOrTail } from "event";
    import { JumpArray } from "jumparray";
    import { NodeType } from "util";
    import { PhiraBpmSegment } from "extraTypes";
    /**
     * BPM起始节点类，表示BPM变化的开始点
     * 每个BPMStartNode代表一个BPM值的开始，直到下一个BPM节点
     */
    export class BPMStartNode extends EventStartNode {
        /** 缓存的起始积分值，用于时间计算 */
        cachedStartIntegral?: number;
        /** 缓存的积分值，用于时间计算 */
        cachedIntegral?: number;
        /** 下一个BPM结束节点或尾部节点 */
        next: BPMEndNode | BPMNodeLike<NodeType.TAIL>;
        /** 上一个BPM结束节点或头部节点 */
        previous: BPMEndNode | BPMNodeLike<NodeType.HEAD>;
        /**
         * 创建一个新的BPM起始节点
         * @param startTime 节点开始时间
         * @param bpm BPM值
         */
        constructor(startTime: TimeT, bpm: number);
        /**
         * 计算指定拍数对应的秒数
         * @param beats 拍数
         * @returns 对应的秒数
         */
        getSeconds(beats: number): number;
        /**
         * 获取当前BPM段的完整持续时间（秒）
         * @this NonLastBPMStartNode 非最后一个BPM节点
         * @returns 当前BPM段的持续时间（秒）
         */
        getFullSeconds(this: NonLastBPMStartNode): number;
    }
    /**
     * BPM结束节点类，表示BPM段的结束点
     * 用于标记BPM段的结束位置
     */
    export class BPMEndNode extends EventEndNode {
        /** 每拍的秒数(Seconds Per Beat) */
        spb: number;
        /** 前一个BPM起始节点 */
        previous: BPMStartNode;
        /** 下一个BPM起始节点 */
        next: BPMStartNode;
        get value(): number;
        set value(value: number);
        /**
         * 创建一个新的BPM结束节点
         * @param endTime 节点结束时间
         */
        constructor(endTime: TimeT);
    }
    /** 非最后一个BPM起始节点类型 */
    type NonLastBPMStartNode = BPMStartNode & {
        next: BPMEndNode;
    };
    /**
     * BPM节点接口，定义了BPM节点的基本结构
     */
    interface BPMNodeLike<T extends NodeType> extends EventNodeLike<T> {
        /** 下一个节点 */
        next: [BPMStartNode, null, BNOrTail][T] | null;
        /** 上一个节点 */
        previous: [null, BPMStartNode, BNOrHead][T] | null;
    }
    /** BPM节点类型 */
    type BPMNode = BPMStartNode | BPMEndNode;
    /** BPM节点或尾部节点类型 */
    type BNOrTail = BPMNode | BPMNodeLike<NodeType.TAIL>;
    /** BPM节点或头部节点类型 */
    type BNOrHead = BPMNode | BPMNodeLike<NodeType.HEAD>;
    /**
     * BPM序列类，管理BPM变化序列
     * 拥有与事件类似的逻辑，每对节点之间代表一个BPM相同的片段
     * 片段之间BPM可以发生改变。
     *
     * @example
     * const bpmList = [{ startTime: [0, 0, 0], bpm: 120 }];
     * const bpmSequence = new BPMSequence(bpmList, 180);
     * // JumpArray 在构造器中自动初始化。
     */
    export class BPMSequence extends EventNodeSequence {
        duration: number;
        /** 头部节点 */
        head: BPMNodeLike<NodeType.HEAD>;
        /** 尾部节点 */
        tail: BPMNodeLike<NodeType.TAIL>;
        /** 从拍数访问节点的跳转数组
         *
         * JumpArray在入参上是逆变的，而BPM节点是EventNode的派生，所以这里用any
         */
        jump: JumpArray<any>;
        /** 以秒计时的跳转数组，处理从秒访问节点 */
        secondJump: JumpArray<any>;
        /**
         * 创建BPM序列
         * @param bpmList BPM片段数据列表
         * @param duration 总持续时间
         */
        constructor(bpmList: BPMSegmentData[], duration: number);
        /**
         * 初始化跳转数组
         */
        initJump(): void;
        /**
         * 更新秒跳转数组。
         *
         * 缓存每个节点的秒数发生在这里。
         */
        updateSecondJump(): void;
        /**
         * 更新跳转数组
         * @param from 起始节点
         * @param to 结束节点
         */
        updateJump(from: ENOrHead, to: ENOrTail): void;
        /**
         * 根据秒数获取BPM起始节点
         * @param seconds 秒数
         * @returns 对应的BPM起始节点
         */
        getNodeBySeconds(seconds: number): BPMStartNode;
        /**
         * 导出BPM数据
         * @returns BPM片段数据数组
         */
        dumpBPM(): BPMSegmentData[];
        dumpPhiraBPM(): PhiraBpmSegment[];
        /**
         * 根据拍数获取节点
         *
         * @param beats 拍数
         * @param usePrev 是否使用前一个节点。假设有两个BPM片段，0-2拍，2-无穷，`getNodeAt(2, true)` 会返回第一个片段的开始节点
         * @returns 对应的BPM起始节点
         */
        getNodeAt(beats: number, usePrev?: boolean): BPMStartNode;
    }
    /**
     * 时间计算器类，用于处理拍数与秒数之间的转换
     *
     * @example
     * const bpmList = = [
     *     { bpm: 120, startTime: [0, 0, 1] }
     * ];
     * const tc = new TimeCalculator();
     * tc.bpmList = bpmList;
     * tc.duration = 131; // 这两者都是必需的。
     * tc.initSequence();
     */
    export class TimeCalculator {
        /** BPM片段数据列表 */
        bpmList: BPMSegmentData[];
        /** BPM序列 */
        readonly bpmSequence: BPMSequence;
        /** 总持续时间 */
        duration: number;
        /**
         * 创建时间计算器
         */
        constructor();
        /**
         * 初始化BPM序列
         */
        initSequence(): void;
        /**
         * 将拍数转换为秒数
         * @param beats 拍数
         * @returns 对应的秒数
         */
        toSeconds(beats: number): number;
        /**
         * 获取从beats1到beats2的秒数
         * @param beats1 起始拍数
         * @param beats2 结束拍数
         * @returns 两拍数之间的秒数差
         */
        segmentToSeconds(beats1: number, beats2: number): number;
        /**
         * 负数秒（0 拍之前）换算用的 BPM
         *
         * {@linkcode Chart.initCalculator} 可能补过一段 1e10 BPM 的段，那是为了让
         * 0→1 拍不花时间用的；拿它算负时间会把拍数放大到十万八千里。所以负数秒
         * 一律按**第一个真正的 BPM** 换算，由调用方在这里填好。
         *
         * @since 3.0.0
         */
        leadingBpm: number;
        /**
         * 将秒数转换为拍数
         * @param seconds 秒数
         * @returns 对应的拍数
         */
        secondsToBeats(seconds: number): number;
        /**
         * 导出BPM数据
         * @returns BPM片段数据数组
         */
        dump(): BPMSegmentData[];
    }
}
declare module "dataCheck" {
    /**
     * 谱面原始 JSON 的**形状**检查。
     *
     * 只查"明显不是那个东西"的字段（类型不对、时间元组不是三元数组），不查
     * 语义（比如 Hold 的结束时间早于开始时间 —— 那属于各自的容错逻辑）。
     *
     * 发现问题的做法是往 {@linkcode KPAError.buffer} 里记一条 warning，**不抛**：
     * 谱面往往只是某几个音符写坏了，没必要整张打不开。调用方（桌面 / 移动端）
     * 在加载完成后读 buffer，提示用户去错误列表看。
     *
     * 挂载点放在**父级容器**的解析循环里、构造节点之前 —— 这样不侵入
     * `Note` / `EventStartNode` 的构造器（它们现在没有、也不该有校验）。
     */
    import type { EventDataKPA2, EventNodeHeadDataKPA3, EventNodePairDataKPA3, NoteDataKPA } from "chartTypes";
    /**
     * 检查一个音符的原始数据。
     *
     * @param data 原始 JSON（还没进 `Note` 构造函数）
     * @param pos 位置描述，形如 `#0.notes[3]`，会进错误信息
     */
    export function checkNoteDataShape(data: NoteDataKPA, pos: string): void;
    export function checkEventDataShape(data: EventDataKPA2<any>, pos: string): void;
    /**
     * 检查KPA3的一对背靠背节点的原始数据。
     *
     * 和{@linkcode checkEventDataShape}同一套口径，只是时间字段从
     * `startTime`/`endTime`换成了共用的`time`。
     *
     * @param data 原始 JSON（还没进`fromKPA3JSON`）
     * @param pos 位置描述，形如 `#0.moveX.pairs[1]`
     * @since 3.0.0
     */
    export function checkEventPairDataShape(data: EventNodePairDataKPA3<any>, pos: string): void;
    /**
     * 检查KPA3首节点的原始数据。
     *
     * @param data 原始 JSON（还没进`fromKPA3JSON`）
     * @param pos 位置描述，形如 `#0.moveX.head`
     * @since 3.0.0
     */
    export function checkEventHeadDataShape(data: EventNodeHeadDataKPA3<any>, pos: string): void;
}
declare module "macro" {
    import type { Chart } from "chart";
    import type { EventValueESType, MacroData, MacroEvaluatorBodyData, MacroLink, MacroTimeBodyData, MacroValueBodyData, NoteMacroBodyData, NoteMacroLink, NoteType, PhiraAnimVarTuple, RGB, TimeT } from "chartTypes";
    import { KPAError } from "env";
    import { MacroEvaluator } from "evaluator";
    import type { EventNode, EventStartNode } from "event";
    import { Note } from "note";
    export const EVENT_MACROS: {
        "line.id": (node: EventStartNode<EventValueESType>, chart: Chart) => number | undefined;
        "line.name": (node: EventStartNode<EventValueESType>, chart: Chart) => string | undefined;
        "line.group": (node: EventStartNode<EventValueESType>, chart: Chart) => import("chart").JudgeLineGroup | undefined;
        "node.time": (node: EventStartNode<EventValueESType>) => TimeT;
        "node.value": (node: EventStartNode<EventValueESType>) => EventValueESType;
        "seq.id": (node: EventStartNode<EventValueESType>) => string;
        "seq.type": (node: EventStartNode<EventValueESType>) => import("chartTypes").EventType;
    };
    export const NOTE_MACROS: {
        "note.type": (note: Note) => NoteType;
        "note.size": (note: Note) => number;
        "note.speed": (note: Note) => number;
        "note.alpha": (note: Note) => number;
        "note.yOffset": (note: Note) => number;
        "note.positionX": (note: Note) => number;
        "note.visibleBeats": (note: Note) => number;
        "note.above": (note: Note) => boolean;
        "note.isFake": (note: Note) => boolean;
        "note.startTime": (note: Note) => [number, number, number];
        "note.endTime": (note: Note) => [number, number, number];
        "line.id": (note: Note) => number;
        "line.name": (note: Note) => string;
        "line.group": (note: Note) => import("chart").JudgeLineGroup;
    };
    export interface MNote {
        above?: boolean;
        alpha?: number;
        endTime?: TimeT;
        isFake?: boolean;
        positionX?: number;
        size?: number;
        speed?: number;
        startTime?: TimeT;
        type?: NoteType;
        visibleBeats?: number;
        yOffset?: number;
    }
    export type Macroable = number | string | TimeT | RGB | boolean | MNote | PhiraAnimVarTuple;
    export type Macroee = EventNode<EventValueESType> | Note;
    export abstract class Macro<T extends Macroable, C extends Macroee, P extends Macroee> {
        macro: string;
        id: string;
        readonly parametric: boolean;
        readonly consumers: Map<C, number>;
        /**
         * **原形节点**
         *
         * 作为参数，向其他节点派生数值。
         *
         * 需要parametric为true。
         *
         * 如：若节点A存在于这个数组，下标为1：
         *
         * 节点B设有数值宏，即这个宏，宏表达式： @proto.value + 2。
         *
         * 那么评估B的宏时可以调用节点A的数值。
         *
         * 在转储时，是节点存储宏的ID，而不是宏去找节点，因为节点并没有全谱面编号系统。
         */
        readonly protoNodes: P[];
        /**
         *
         * @param macro
         * @param id
         * @param parametric 是否为参数宏，即是否可以把一个节点作为参数。
         */
        constructor(macro: string, id: string, parametric: boolean);
        abstract eval(consumer: C, chart: Chart): T;
    }
    export abstract class EventMacro<T extends Macroable> extends Macro<T, EventNode<any>, EventNode<any>> {
        eval(node: EventNode<any>, chart: Chart): T;
        checkSyntax(): KPAError<any> | null;
        bindNode(node: EventNode<any>, macroData: MacroData, pos?: string): void;
        linkProtoNode(node: EventNode<any>, id: number): void;
        dumpContent(): MacroValueBodyData;
        /**
         * 为单个节点导出宏名称和参数（若有）
         * @param node
         * @example
         * return {
         *     start: node.value,
         *     end: node.next.value,
         *     macroStart: node.valueMacro.dumpForNode(node),
         *     macroEnd: node.valueMacro.dumpForNode(node.next),
         *     ...
         * } satisfies EvenDataKPA2
         *
         */
        dumpForNode(node: EventNode<any>): MacroData;
        abstract dumpLinkForNode(node: EventNode<any>): MacroLink;
    }
    export class EventMacroValue extends EventMacro<EventValueESType> {
        dumpLinkForNode(node: EventNode<any>): MacroLink;
    }
    export class EventMacroTime extends EventMacro<TimeT> {
        dumpLinkForNode(node: EventNode<any>): MacroLink;
    }
    export class NoteMacro extends Macro<MNote, Note, Note> {
        eval(note: Note, chart: Chart): MNote;
        checkSyntax(): KPAError<any> | null;
        bindNote(note: Note, macroData: MacroData, pos?: string): void;
        linkProtoNote(note: Note, id: number): void;
        dumpContent(): NoteMacroBodyData;
        /**
         * 为单个节点导出宏名称和参数（若有）
         * @param node
         * @example
         * return {
         *     start: node.value,
         *     end: node.next.value,
         *     macroStart: node.valueMacro.dumpForNode(node),
         *     macroEnd: node.valueMacro.dumpForNode(node.next),
         *     ...
         * } satisfies EvenDataKPA2
         *
         */
        dumpForNote(node: Note): MacroData;
        dumpLinkForNote(note: Note): NoteMacroLink;
    }
    export class MacroLib {
        timeMacros: Map<string, EventMacroTime>;
        valueMacros: Map<string, EventMacroValue>;
        noteMacros: Map<string, NoteMacro>;
        macroEvaluators: Map<string, MacroEvaluator<EventValueESType>>;
        dumpTimeMacros(): MacroTimeBodyData[];
        readTimeMacros(data: MacroTimeBodyData[]): void;
        dumpNoteMacros(): NoteMacroBodyData[];
        readNoteMacros(data: NoteMacroBodyData[]): void;
        dumpValueMacros(): MacroValueBodyData[];
        readValueMacros(data: MacroValueBodyData[]): void;
        dumpMacroEvaluators(): MacroEvaluatorBodyData[];
        readMacroEvaluators(data: MacroEvaluatorBodyData[]): void;
    }
}
declare module "note" {
    /**
     * @author Zes M Young
     */
    import type { Chart } from "chart";
    import { NoteType, type NNListDataKPA, type NoteDataKPA, type NoteDataRPE, type NoteNodeDataKPA, type TimeT } from "chartTypes";
    import type { JudgeLine } from "judgeline";
    import { JumpArray } from "jumparray";
    import { type TimeCalculator } from "bpm";
    import { NodeType } from "util";
    import { NoteMacro } from "macro";
    export type HEX = number;
    export const notePropTypes: {
        above: string;
        alpha: string;
        endTime: string[];
        isFake: string;
        positionX: string;
        size: string;
        speed: string;
        startTime: string[];
        type: string;
        visibleTime: string;
        visibleBeats: string;
        yOffset: string;
        tint: string[];
        tintHitEffects: string[];
        judgeSize: string;
        zIndex: string;
        zIndexHitEffects: string;
    };
    /**
     * 音符
     * Basic element in music game.
     * Has 4 types: tap, drag, flick and hold.
     * Only hold has endTime; others' endTime is equal to startTime.
     * For this reason, holds are store in a special list (HNList),
     * which is sorted by both startTime and endTime,
     * so that they are accessed correctly and rapidly in the renderer.
     * Note that Hold and HoldNode are not individually-declared classes.
     * Hold is a note with type being NoteType.hold,
     * while HoldNode is a node that contains holds.
     */
    export class Note {
        above: boolean;
        alpha: number;
        endTime: [number, number, number];
        isFake: boolean;
        /** x coordinate in the judge line */
        positionX: number;
        size: number;
        speed: number;
        startTime: [number, number, number];
        type: NoteType;
        /** @deprecated */
        visibleTime: number;
        visibleBeats: number;
        yOffset: number;
        parentNode: NoteNode;
        /** 未设置时为undefined */
        tint: HEX | undefined;
        tintHitEffects: HEX | undefined;
        judgeSize: number;
        /** 对象自身的 Z 轴索引，未设置时跟着播放器的音符分层走 */
        zIndex: number | undefined;
        /** 打击特效的 Z 轴索引，未设置时按默认值 7 处理 */
        zIndexHitEffects: number | undefined;
        linkedMacros: Set<NoteMacro>;
        macro: NoteMacro;
        constructor(data: NoteDataRPE | NoteDataKPA);
        static fromKPAJSON(data: NoteDataKPA, chart: Chart, pos: string): Note;
        computeVisibleBeats(timeCalculator: TimeCalculator): void;
        /**
         *
         * @param offset
         * @returns
         */
        clone(offset: TimeT): Note;
        dumpRPE(timeCalculator: TimeCalculator): NoteDataRPE;
        dumpKPA(): NoteDataKPA;
    }
    export type NNOrHead = NoteNode | NoteNodeLike<NodeType.HEAD>;
    export type NNOrTail = NoteNode | NoteNodeLike<NodeType.TAIL>;
    export type AnyNN = NoteNode | NoteNodeLike<NodeType.HEAD> | NoteNodeLike<NodeType.TAIL>;
    export class NoteNodeLike<T extends NodeType> {
        type: T;
        next: NNOrTail;
        _previous: WeakRef<NNOrHead> | null;
        parentSeq: NNList;
        get previous(): NNOrHead | null | undefined;
        set previous(val: NNOrHead | null | undefined);
        constructor(type: T);
    }
    export class NoteNode extends NoteNodeLike<NodeType.MIDDLE> {
        totalNode: NNNode;
        readonly startTime: TimeT;
        /**
         * The notes it contains.
         * If they are holds, they are ordered by their endTime, from late to early.
         */
        readonly notes: Note[];
        parentSeq: NNList;
        chart: Chart;
        private static count;
        id: number;
        constructor(time: TimeT);
        static fromKPAJSON(data: NoteNodeDataKPA, chart: Chart, pos: string): NoteNode;
        get isHold(): boolean;
        get endTime(): TimeT;
        add(note: Note): void;
        sort(note: Note): void;
        /**
         * 其他部分均已有序，通过冒泡排序把发生变更的NoteNode移动到正确的位置
         * @param index 待排序的Note的索引
         */
        sort(index: number): void;
        remove(note: Note): void;
        accepts(note: Note): boolean;
        static disconnect(note1: NNOrHead | null | undefined, note2: NNOrTail | null | undefined): void;
        static connect(note1: NNOrHead | null, note2: NNOrTail): void;
        static insert(note1: NNOrHead, inserted: NoteNode, note2: NNOrTail): void;
        dump(): NoteNodeDataKPA;
    }
    export class NNList {
        speed: number;
        medianYOffset: number;
        /** 格式为#xxoxx或$xxoxx，亦可自命名 */
        id: string;
        head: NoteNodeLike<NodeType.HEAD>;
        tail: NoteNodeLike<NodeType.TAIL>;
        currentPoint: NNOrHead;
        /** 定位上个Note头已过，本身未到的Note */
        jump: JumpArray<AnyNN>;
        timesWithNotes: number;
        timeRanges: [number, number][];
        effectiveBeats: number;
        parentLine: JudgeLine;
        constructor(speed: number, medianYOffset?: number, effectiveBeats?: number);
        /** 此方法永远用于最新KPAJSON */
        static fromKPAJSON<T extends boolean>(isHold: T, effectiveBeats: number, data: NNListDataKPA, nnnList: NNNList, chart: Chart, pos: string): T extends true ? HNList : NNList;
        initJump(): void;
        /**
         *
         * @param beats 目标位置
         * @param beforeEnd 指定选取该时刻之前还是之后第一个Node，对于非Hold无影响
         * @param pointer 指针，实现查询位置缓存
         * @returns
         */
        getNodeAt(beats: number, beforeEnd?: boolean): NNOrTail;
        /**
         * Get or create a node of given time
         * @param time
         * @returns
         */
        getNodeOf(time: TimeT): NoteNode;
        dumpKPA(): NNListDataKPA;
        getNodesFromOneAndRangeRight(node: NoteNode, rangeRight: TimeT): NoteNode[];
        getNodesAfterOne(node: NoteNode): NoteNode[];
        clearEmptyNodes(updatesJump?: boolean): void;
    }
    /**
     * HoldNode的链表
     * HN is the abbreviation of HoldNode, which is not individually declared.
     * A NN that contains holds (a type of note) is a HN.
     */
    export class HNList extends NNList {
        /**
         * 最早的还未结束Hold
         */
        holdTailJump: JumpArray<AnyNN>;
        constructor(speed: number, medianYOffset: number, effectiveBeats?: number);
        initJump(): void;
        getNodeAt(beats: number, beforeEnd?: boolean): NNOrTail;
        insertNoteJumpUpdater(note: NoteNode): () => void;
    }
    export type NNNOrHead = NNNode | NNNodeLike<NodeType.HEAD>;
    export type NNNOrTail = NNNode | NNNodeLike<NodeType.TAIL>;
    type AnyNNN = NNNode | NNNodeLike<NodeType.HEAD> | NNNodeLike<NodeType.TAIL>;
    export class NNNodeLike<T extends NodeType> {
        type: T;
        previous: NNNOrHead;
        next: NNNOrTail;
        startTime: TimeT;
        constructor(type: T);
    }
    export class NNNode extends NNNodeLike<NodeType.MIDDLE> {
        readonly noteNodes: NoteNode[];
        readonly holdNodes: NoteNode[];
        readonly startTime: TimeT;
        noteOfType: [number, number, number, number];
        constructor(time: TimeT);
        get endTime(): TimeT;
        add(node: NoteNode): void;
        static connect(note1: NNNOrHead, note2: NNNOrTail): void;
        static insert(note1: NNNOrHead, inserted: NNNode, note2: NNNOrTail): void;
    }
    /**
     * 二级音符节点链表
     * contains NNNs
     * NNN is the abbreviation of NoteNodeNode, which store note (an element in music game) nodes with same startTime
     * NN is the abbreviation of NoteNode, which stores the notes with the same startTime.
     */
    export class NNNList {
        jump: JumpArray<AnyNNN>;
        parentChart: Chart;
        head: NNNodeLike<NodeType.HEAD>;
        tail: NNNodeLike<NodeType.TAIL>;
        effectiveBeats: number;
        timesWithNotes: number;
        constructor(effectiveBeats: number);
        initJump(): void;
        getNodeAt(beats: number, beforeEnd?: boolean): NNNode | NNNodeLike<NodeType.TAIL>;
        getNode(time: TimeT): NNNode;
        addNoteNode(noteNode: NoteNode): void;
    }
}
declare module "judgeline" {
    import type { Chart, JudgeLineGroup } from "chart";
    import { JudgeLineDataKPA2, type JudgeLineDataKPA, type JudgeLineDataRPE, type NNListDataKPA, type RGB } from "chartTypes";
    import type { TemplateEasingLib } from "easing";
    import { EventNodeSequence, SpeedENS } from "event";
    import { HNList, NNList, Note, NoteNode, NNNList } from "note";
    import { type TimeCalculator } from "bpm";
    export interface EventLayer {
        moveX?: EventNodeSequence;
        moveY?: EventNodeSequence;
        rotate?: EventNodeSequence;
        alpha?: EventNodeSequence;
    }
    export interface ExtendedLayer {
        scaleX?: EventNodeSequence;
        scaleY?: EventNodeSequence;
        text?: EventNodeSequence<string>;
        color?: EventNodeSequence<RGB>;
    }
    export class JudgeLine {
        texture: string;
        group: JudgeLineGroup;
        cover: boolean;
        hnLists: Map<string, HNList>;
        nnLists: Map<string, NNList>;
        eventLayers: EventLayer[];
        speedSequence: SpeedENS;
        extendedLayer: ExtendedLayer;
        /** 父判定线，为null表示游离 */
        father: JudgeLine | null;
        children: Set<JudgeLine>;
        zOrder: number;
        /**
         * 对象自身的 Z 轴索引。
         *
         * 设置后覆盖 {@linkcode zOrder}，把判定线放到指定的层级上（可以是浮点数，
         * 比如 3.5 表示夹在两个音符层之间）。未设置时为 `undefined`，仍然按
         * `zOrder` 排序。
         */
        zIndex: number | undefined;
        /**
         * `scaleX` 事件如何影响这条线上的音符（PZP 扩展）
         *
         * - `0`：无影响
         * - `1`：缩放 —— 音符的横向位置与宽度都跟着 `scaleX` 一起放缩
         * - `2`：裁剪 —— 音符位置不动，超出线自身（放缩后）宽度的部分被裁掉
         *
         * 默认 `0`，与 Phigros 原版一致。
         */
        scaleOnNotes: 0 | 1 | 2;
        /**
         * 视频 / UI 附加到这条线上时，线自身怎么显示（PZP 扩展）
         *
         * - `0`：隐藏
         * - `1`：白色
         * - `2`：FC/AP 指示器颜色（播放器里画成默认的金黄色）
         *
         * 颜色事件会覆盖这里定义的颜色。默认 `0`。
         */
        appearanceOnAttach: 0 | 1 | 2;
        anchor: [number, number];
        hasAttachUI: boolean;
        /**
         * 每帧渲染时所用的变换矩阵，缓存下来用于之后的UI绑定渲染
         *
         * 已移除，谱面NPM包不需要这个，播放器侧如要使用，可以用同名接口扩展此类
         * @removed since 2.0.1
         */
        /**
         * 是否随父线旋转
         */
        rotatesWithFather: boolean;
        id: number;
        name: string;
        readonly chart: Chart;
        constructor(chart: Chart);
        static fromRPEJSON(chart: Chart, id: number, data: JudgeLineDataRPE, templates: TemplateEasingLib, timeCalculator: TimeCalculator): JudgeLine;
        static fromKPAJSON(version: number, chart: Chart, id: number, data: JudgeLineDataKPA | JudgeLineDataKPA2, templates: TemplateEasingLib, timeCalculator: TimeCalculator): JudgeLine;
        getNNListFromOldKPAJSON(lists: Map<string, NNList>, namePrefix: string, isHold: boolean, effectiveBeats: number, listData: NNListDataKPA, nnnList: NNNList, timeCalculator: TimeCalculator): void;
        getLayer(index: "0" | "1" | "2" | "3" | "ex"): EventLayer | ExtendedLayer;
        /**
         * 判定线当前所在的FloorPosition
         *
         * 可以理解为：有一个假想的充满音符的瀑布流，判定线在其中或前进或后退
         */
        currentFloorPosition: number;
        cachedFloorPositions: Float64Array;
        computeCurrentFloorPosition(beats: number, timeCalculator: TimeCalculator): void;
        getRelativeFloorPositionAt(beats: number, timeCalculator: TimeCalculator): number;
        /**
          * 通过速度序列的FloorPosition反解出一个时间范围。
          *
          * KPA内核代码中最大的一坨史山，没有之一。
          *
          * 谜面渲染时最耗时的函数
          *
          * 调用此方法前需要先更新判定线当前的FP。
          *
          * startY and endY must not be negative
          * @param beats
          * @param timeCalculator
          * @param startY
          * @param endY
          * @returns
          */
        computeTimeRange(beats: number, timeCalculator: TimeCalculator, startY: number, endY: number): [number, number][];
        /**
         *
         * @deprecated 1.7.0
         * @param beats
         * @param usePrev 如果取到节点，将使用EndNode的值。默认为FALSE
         * @returns
         */
        getValues(beats: number, usePrev?: boolean): [x: number, y: number, theta: number, alpha: number];
        getStackedValue(type: keyof EventLayer, beats: number, usePrev?: boolean): number;
        getStackedValueBySeconds(type: keyof EventLayer, beats: number, seconds: number, timeCalculator: TimeCalculator, usePrev?: boolean): number;
        /**
         * 获取指定时间点的FloorPosition。
         *
         * <del>为了向后兼容，保留了多层速度事件的机制。</del>
         *
         * 已经删除了多层速度事件
         * @param beats
         * @param timeCalculator
         * @returns
         * /
        getStackedFloorPosition(beats: number, timeCalculator: TimeCalculator) {
            
            const length = this.eventLayers.length;
            let current = 0;
            for (let index = 0; index < length; index++) {
                const layer = this.eventLayers[index];
                if (!layer || !layer.speed) {
                    break;
                }
                current += layer.speed.getFloorPositionAt(beats, timeCalculator);
            }
            return current;
        }//*/
        /**
         * 获取对应速度和类型的Note树,没有则创建
         */
        getNNList(speed: number, yOffset: number, isHold: boolean, initsJump: boolean): NNList;
        getNode(note: Note, initsJump: boolean): NoteNode;
        /**
         *
         * @param eventNodeSequences To Collect the sequences used in this line
         * @returns
         */
        dumpKPA(eventNodeSequences: Set<EventNodeSequence<any>>, judgeLineGroups: JudgeLineGroup[]): JudgeLineDataKPA2;
        updateEffectiveBeats(EB: number): void;
        static checkinterdependency(judgeLine: JudgeLine, toBeFather: JudgeLine | null): boolean;
    }
}
declare module "expressionEvaluatorContext" {
    import type TC from "time";
    import type { NoteType } from "chartTypes";
    export interface ExpressionEvaluatorContext {
        easingFns: typeof import("easing").easingFns;
        easingArray: typeof import("easing").easingArray;
        rpeEasingArray: typeof import("easing").rpeEasingArray;
        easingMap: typeof import("easing").easingMap;
        NoteType: typeof NoteType;
        TC: typeof TC;
    }
    export function getExpressionEvaluatorContext(): ExpressionEvaluatorContext;
    /**
     * `index.ts` 中调用该函数设置上下文。
     * @param ctx
     */
    export function setExpressionEvaluatorContext(ctx: ExpressionEvaluatorContext): void;
}
declare module "evaluator" {
    import { Easing } from "easing";
    import type { EventStartNode, NonLastStartNode } from "event";
    import { EventValueTypeOfType, InterpreteAs, MacroEvaluatorBodyData, MacroEvaluatorDataKPA2, type ColorEasedEvaluatorKPA2, type EvaluatorDataKPA2, type EventValueESType, type ExpressionEvaluatorDataKPA2, type NumericEasedEvaluatorKPA2, type PhiraAnimVarESType, type RGB, type TextEasedEvaluatorKPA2 } from "chartTypes";
    import { Chart } from "chart";
    import { type TimeCalculator } from "bpm";
    import { ExpressionEvaluatorContext } from "expressionEvaluatorContext";
    /**
     * **求值器**
     *
     * 基于给定的事件和拍数，返回事件在此点的值。
     *
     * 被求值的事件必须是拥有下一个节点的事件。序列尾部的节点（与尾节点相连的节点）不能被求值。
     * @immutable
     * @since 2.0.0
     */
    export abstract class Evaluator<T extends EventValueESType> {
        abstract eval(event: NonLastStartNode<T>, beats: number): T;
        abstract eval(event: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
        /** 常量求值器没有可导出的数据，允许返回null */
        abstract dumpFor(node: EventStartNode<T>): EvaluatorDataKPA2<T> | null;
    }
    export class ConstEvaluator<T extends EventValueESType> extends Evaluator<T> {
        constructor();
        eval(event: NonLastStartNode<T>, beats: number): T;
        eval(event: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
        dumpFor(node: EventStartNode<T>): EvaluatorDataKPA2<T> | null;
    }
    export const CONST_EVALUATOR: ConstEvaluator<any>;
    export abstract class EasedEvaluator<T extends EventValueESType> extends Evaluator<T> {
        readonly easing: Easing;
        constructor(easing: Easing);
        eval(startNode: NonLastStartNode<T>, beats: number): T;
        eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
        abstract convert(start: T, end: T, progress: number): T;
        /**
         * 派生一个类型相同但使用不同缓动的求值器
         * @param easing
         * @returns
         */
        abstract deriveWithEasing(easing: Easing): EasedEvaluator<T>;
        static getEvaluatorFromEasing<T extends EventValueESType>(type: EventValueTypeOfType<T>, easing: Easing, interpretedAs?: InterpreteAs): EasedEvaluatorOfType<T>;
    }
    export type EasedEvaluatorOfType<T extends EventValueESType> = T extends number ? NumericEasedEvaluator : T extends RGB ? ColorEasedEvaluator : T extends string ? TextEasedEvaluator : VectorEasedEvaluator;
    export type EasedEvaluatorConstructorOfType<T extends EventValueESType> = T extends number ? typeof NumericEasedEvaluator : T extends RGB ? typeof ColorEasedEvaluator : T extends string ? typeof TextEasedEvaluator : typeof VectorEasedEvaluator;
    export class NumericEasedEvaluator extends EasedEvaluator<number> {
        constructor(easing: Easing);
        private cache?;
        dumpFor(): NumericEasedEvaluatorKPA2;
        convert(start: number, end: number, progress: number): number;
        static default: NumericEasedEvaluator;
        static evaluatorsOfNormalEasing: NumericEasedEvaluator[];
        deriveWithEasing(easing: Easing): NumericEasedEvaluator;
    }
    export class ColorEasedEvaluator extends EasedEvaluator<RGB> {
        constructor(easing: Easing);
        dumpFor(): ColorEasedEvaluatorKPA2;
        convert(start: RGB, end: RGB, progress: number): RGB;
        static default: ColorEasedEvaluator;
        static evaluatorsOfNormalEasing: ColorEasedEvaluator[];
        deriveWithEasing(easing: Easing): ColorEasedEvaluator;
    }
    /**
     * 数值向量缓动求值器
     *
     * 逐分量线性插值，用于Phira特效的vec2/vec3/vec4型uniform变量。
     *
     * @since 2.3.0
     */
    export class VectorEasedEvaluator extends EasedEvaluator<PhiraAnimVarESType> {
        constructor(easing: Easing);
        private cache?;
        dumpFor(): NumericEasedEvaluatorKPA2;
        convert(start: PhiraAnimVarESType, end: PhiraAnimVarESType, progress: number): PhiraAnimVarESType;
        static default: VectorEasedEvaluator;
        static evaluatorsOfNormalEasing: VectorEasedEvaluator[];
        deriveWithEasing(easing: Easing): VectorEasedEvaluator;
    }
    /**
     * 文本缓动求值器
     *
     * 文本缓动求值器可以将文本解读为字符串、浮点数和整形。
     *
     * 行为与RPE的`%P%`相似
     */
    export class TextEasedEvaluator extends EasedEvaluator<string> {
        readonly interpretedAs: InterpreteAs;
        constructor(easing: Easing, interpretedAs?: InterpreteAs);
        dumpFor(): TextEasedEvaluatorKPA2;
        convert(value: string, nextValue: string, progress: number): string;
        static default: TextEasedEvaluator;
        static evaluatorsOfNoEzAndItpAs: TextEasedEvaluator[][];
        deriveWithEasing(easing: Easing): EasedEvaluator<string>;
    }
    export class MacroEvaluator<T extends EventValueESType> extends Evaluator<T> {
        expression: string;
        id: string;
        readonly consumers: Map<EventStartNode<T>, ExpressionEvaluator<T>>;
        constructor(expression: string, id: string);
        compile(node: EventStartNode<T>, chart: Chart): ExpressionEvaluator<T>;
        assignTo(node: EventStartNode<T>, chart: Chart): void;
        eval(startNode: NonLastStartNode<T>, beats: number): T;
        eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
        dumpFor(node: EventStartNode<T>): MacroEvaluatorDataKPA2;
        dumpContent(): MacroEvaluatorBodyData;
    }
    export class ExpressionEvaluator<T extends EventValueESType> extends Evaluator<T> {
        readonly jsExpr: string;
        readonly func: (t: number, node: NonLastStartNode<T>, ctx: ExpressionEvaluatorContext) => T;
        constructor(jsExpr: string);
        eval(startNode: NonLastStartNode<T>, beats: number): T;
        eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
        /**
         * 脱离事件节点直接按给定参数求值
         *
         * 噪域的 `PathExpressionEvaluator` 需要按拍直接求值，而不是按事件进度；
         * 表达式里的 `t` 就是传入的拍数。
         */
        evalAt(t: number): T;
        dumpFor(): ExpressionEvaluatorDataKPA2;
    }
}
declare module "easing" {
    import { type TemplateEasingBodyData, type EasingDataKPA2, EventType, type SegmentedEasingData, type NormalEasingData, type BezierEasingData, type TemplateEasingData, WrapperEasingData, WrapperEasingBodyData } from "chartTypes";
    import { type EventNodeSequence } from "event";
    import { type TupleCoord } from "util";
    import { type ExpressionEvaluator } from "evaluator";
    export const easingFns: {
        linear: (x: number) => number;
        easeInSine: (x: number) => number;
        easeOutSine: (x: number) => number;
        easeInOutSine: (x: number) => number;
        easeInQuad: (x: number) => number;
        easeOutQuad: (x: number) => number;
        easeInOutQuad: (x: number) => number;
        easeInCubic: (x: number) => number;
        easeOutCubic: (x: number) => number;
        easeInOutCubic: (x: number) => number;
        easeInQuart: (x: number) => number;
        easeOutQuart: (x: number) => number;
        easeInOutQuart: (x: number) => number;
        easeInQuint: (x: number) => number;
        easeOutQuint: (x: number) => number;
        easeInOutQuint: (x: number) => number;
        easeInExpo: (x: number) => number;
        easeOutExpo: (x: number) => number;
        easeInOutExpo: (x: number) => number;
        easeInCirc: (x: number) => number;
        easeOutCirc: (x: number) => number;
        easeInOutCirc: (x: number) => number;
        easeInBack: (x: number) => number;
        easeOutBack: (x: number) => number;
        easeInOutBack: (x: number) => number;
        easeInElastic: (x: number) => number;
        easeOutElastic: (x: number) => number;
        easeInOutElastic: (x: number) => number;
        easeInBounce: (x: number) => number;
        easeOutBounce: (x: number) => number;
        easeInOutBounce: (x: number) => number;
    };
    type FuncType = "linear" | "sine" | "quad" | "cubic" | "quart" | "quint" | "expo" | "circ" | "back" | "elastic" | "bounce";
    export const easingFnMap: {
        [k in FuncType]: [(x: number) => number, (x: number) => number, (x: number) => number];
    };
    /**
     * 缓动基类
     * Easings are used to describe the rate of change of a parameter over time.
     * They are used in events, curve note filling, etc.
     */
    export abstract class Easing {
        constructor();
        /**
         * 返回当前变化量与变化量之比
         * 或者当前数值。（参数方程）
         * @param t 一个0-1的浮点数，代表当前经过时间与总时间之比
         */
        abstract getValue(t: number): number;
        abstract dump(): EasingDataKPA2;
        segmentedValueGetter(easingLeft: number, easingRight: number): (t: number) => number;
    }
    /**
     * @immutable
     */
    export class SegmentedEasing extends Easing {
        readonly easing: Easing;
        readonly left: number;
        readonly right: number;
        getter: (t: number) => number;
        constructor(easing: Easing, left: number, right: number);
        getValue(t: number): number;
        replace(easing: Easing): Easing;
        dump(): SegmentedEasingData;
    }
    /**
     * 普通缓动
     * See https://easings.net/zh-cn to learn about the basic types of easing.
     *
     */
    export class NormalEasing extends Easing {
        rpeId: number;
        id: number;
        funcType: string;
        easeType: string;
        _getValue: (t: number) => number;
        constructor(fn: (t: number) => number);
        constructor(fn: (t: number) => number);
        getValue(t: number): number;
        private dumpCache;
        dump(): NormalEasingData;
    }
    /**
     * 贝塞尔曲线缓动
     * uses the Bezier curve formula to describe an easing.
     */
    export class BezierEasing extends Easing {
        readonly cp1: TupleCoord;
        readonly cp2: TupleCoord;
        readonly xs: Float64Array;
        readonly ys: Float64Array;
        readonly jumper: Uint8Array;
        constructor(cp1: TupleCoord, cp2: TupleCoord);
        /**
         * 从横坐标获得纵坐标
         * @param t 并不是贝塞尔曲线的参数，它对应一个横坐标数值，范围[0, 1]
         * @returns
         */
        getValue(t: number): number;
        dump(): BezierEasingData;
    }
    /**
     * 模板缓动
     * to implement an easing with an eventNodeSequence.
     * 这是受wikitext的模板概念启发的。
     * This is inspired by the "template" concept in wikitext.
     */
    export class TemplateEasing extends Easing {
        eventNodeSequence: EventNodeSequence;
        name: string;
        constructor(name: string, sequence: EventNodeSequence);
        getValue(t: number): number;
        dump(): TemplateEasingData;
        get valueDelta(): number;
        get headValue(): number;
        segmentedValueGetter(easingLeft: number, easingRight: number): (t: number) => number;
        static checkCircularReference(seq: EventNodeSequence, template: TemplateEasing): boolean;
    }
    export class WrapperEasing extends Easing {
        evaluator: ExpressionEvaluator<number>;
        start: number;
        end: number;
        name: string;
        constructor(evaluator: ExpressionEvaluator<number>, start: number, end: number, name: string);
        getValue(t: number): number;
        dump(): WrapperEasingData;
    }
    /**
     * 缓动库
     * 用于管理模板缓动
     * for template easing management
     *
     * 谱面的一个属性
     * a property of chart
     *
     * 加载谱面时，先加载事件序列，所需的模板缓动会被加入到缓动库，但并不立即实现，在读取模板缓动时，才实现缓动。
     * To load a chart, the eventNodeSquences will be first loaded, during which process
     * the easings will be added to the easing library but not implemented immediately.
     * They will be implemented when the template easings are read from data.
     *
     */
    export class TemplateEasingLib {
        getNewSequence: (type: EventType.easing, effectiveBeats: number) => EventNodeSequence<number>;
        ExpressionEvaluatorCon: typeof ExpressionEvaluator;
        easings: Map<string, TemplateEasing>;
        wrapperEasings: Map<string, WrapperEasing>;
        constructor(getNewSequence: (type: EventType.easing, effectiveBeats: number) => EventNodeSequence<number>, ExpressionEvaluatorCon: typeof ExpressionEvaluator);
        getOrNew(name: string): TemplateEasing;
        readWrapperEasings(data: WrapperEasingBodyData[]): void;
        getWrapper(name: string): WrapperEasing | undefined;
        /**
         * 注册一个模板缓动，但不会实现它
         * register a template easing when reading eventNodeSequences, but does not implement it immediately
         */
        require(name: string): void;
        implement(name: string, sequence: EventNodeSequence): void;
        /**
         * 检查所有模板缓动是否实现
         * check if all easings are implemented
         * 应当在读取完所有模板缓动后调用
         * should be invoked after all template easings are read
         */
        check(): void;
        get(key: string): TemplateEasing | undefined;
        dump(eventNodeSequences: Set<EventNodeSequence>): TemplateEasingBodyData[];
        dumpWrapperEasings(): WrapperEasingBodyData[];
    }
    export const linearEasing: NormalEasing;
    export const fixedEasing: NormalEasing;
    export const easingMap: {
        fixed: {
            out: NormalEasing;
            in: NormalEasing;
            inout: NormalEasing;
        };
        linear: {
            out: NormalEasing;
            in: NormalEasing;
            inout: NormalEasing;
        };
        sine: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        quad: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        cubic: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        quart: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        quint: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        expo: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        circ: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        back: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        elastic: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
        bounce: {
            in: NormalEasing;
            out: NormalEasing;
            inout: NormalEasing;
        };
    };
    /**
     * 按照KPA的编号
     */
    export const easingArray: NormalEasing[];
    export const rpeEasingArray: NormalEasing[];
}
declare module "video" {
    import { VideoScale, type BgVideoDataKPA2, type TimeT, type VideoAttachData } from "chartTypes";
    import type { PhiraVideo } from "extraTypes";
    import type { EventNodeSequence } from "event";
    import type { Chart } from "chart";
    /**
     * 与{@linkcode VideoScale}一一对应的Phira缩放模式字符串
     */
    export const PHIRA_VIDEO_SCALES: readonly ["cropCenter", "inside", "fit"];
    /**
     * 将{@linkcode VideoScale}转换为Phira的缩放模式字符串
     */
    export const toPhiraScale: (scale: VideoScale) => "cropCenter" | "inside" | "fit";
    /**
     * 将Phira的缩放模式字符串转换为{@linkcode VideoScale}
     */
    export const fromPhiraScale: (scale: string) => VideoScale;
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
        constructor(init: BgVideoInit);
        /** 按路径生成一个缺省 id */
        static makeId(path: string): string;
        /** 起始拍数 */
        get startBeats(): number;
        /** 谱面拍数 → 视频局部拍数（变量序列的时间基准） */
        toLocalBeats(beats: number): number;
        /**
         * 求指定**谱面拍数**处的不透明度
         *
         * 序列是局部时间，这里负责换算；`null` 时恒为 1。
         */
        evalAlpha(beats: number): number;
        /** 求指定**谱面拍数**处的变暗程度（`null` 时恒为 0） */
        evalDim(beats: number): number;
        /**
         * 是否从给定拍数开始播放
         *
         * 只是“起点判断”：结束时刻取决于媒体时长，数据层不知道，
         * 由播放器用 `startBeats + duration` 自己算。
         */
        startedAt(beats: number): boolean;
        /** 复制一份（`attach` 深拷贝，变量序列共享） */
        clone(): BgVideo;
        /** 导出为 KPA2 数据（变量序列只存 id） */
        dumpKPA(): BgVideoDataKPA2;
        /**
         * 从 KPA2 数据创建
         *
         * 路径为空视为脏数据：告警并返回 `null`（调用方负责筛掉）。
         */
        static fromKPA2JSON(data: BgVideoDataKPA2, chart?: Chart, pos?: string): BgVideo | null;
        /** 解析一个变量序列 id 引用 */
        static resolveSeq(id: string | undefined, chart: Chart | undefined, pos: string): EventNodeSequence<number> | null;
        /** 按起始时间稳定排序（不打乱同一时刻的声明顺序） */
        static sort(videos: BgVideo[]): BgVideo[];
    }
    /**
     * 从 Phira `extra.json` 的条目创建
     *
     * `alpha` / `dim` 由调用方提供（它们要先从动画变量转成序列）。
     */
    export function bgVideoFromPhira(video: PhiraVideo, vars: {
        alpha: EventNodeSequence<number> | null;
        dim: EventNodeSequence<number> | null;
    }, pos?: string): BgVideo | null;
}
declare module "effect" {
    import { EventEndNode, EventNodeLike, EventNodeSequence, EventStartNode } from "event";
    import { type EffectEventDataKPA2, type EffectNodeSequenceDataKPA2, type EventNodeSequenceDataKPA2, type PhiraAnimVarESType, type TimeT } from "chartTypes";
    import { type PhiraAnimVar, type PhiraAnimVarEvent, type PhiraEffect, type PhiraEffectVars, type PhiraTargetRange } from "extraTypes";
    import { NodeType } from "util";
    import type { Chart } from "chart";
    /** 特效序列ID的前缀，遵循`#${line}.fx`格式以便RPE侧识别 @since 2.3.0 */
    export const EFFECT_SEQUENCE_ID_PREFIX = "#";
    /**
     * {@linkcode PhiraEffect.global} 的缺省值
     *
     * 省略 `global` 字段时，特效不影响UI元素。
     * @since 2.3.0
     */
    export const PHIRA_EFFECT_DEFAULT_GLOBAL = false;
    /**
     * 空着色器名
     *
     * 特效序列是稠密的：段与段之间的空隙由着色器名为空串的填充节点占据，
     * 空串即"该时段没有特效"。
     *
     * @since 2.3.0
     */
    export const EMPTY_EFFECT_SHADER = "";
    /**
     * 特效事件起始节点
     *
     * 值即着色器名，在段内恒定（因此求值器被强制为{@linkcode CONST_EVALUATOR}，
     * 与{@linkcode VideoEventStartNode}一致）。`global`与`vars`是段的附加属性。
     *
     * 序列是稠密的：节点的分管区间是`[time, next.time)`，尾节点之前的节点
     * 无限延伸。区间内没有特效时由着色器名为{@linkcode EMPTY_EFFECT_SHADER}
     * 的填充节点占据。
     *
     * @since 2.3.0
     */
    export class EffectStartNode extends EventStartNode<string> {
        /** 是否影响UI元素（连击、暂停按钮等） */
        global: boolean;
        /**
         * 作用范围（PhiZone Player 的扩展），`null`表示整个谱面
         *
         * `global`为`true`时该字段无效。
         */
        targetRange: PhiraTargetRange | null;
        /**
         * uniform变量表：变量名 -> 事件序列
         *
         * 每个序列的时间区间都被裁剪进本特效的`[start, end]`，
         * 求值时用`getValueAt(beats)`即可。
         */
        vars: Map<string, EventNodeSequence<PhiraAnimVarESType>>;
        next: EffectEndNode | EventNodeLike<NodeType.TAIL, string>;
        previous: EffectEndNode | EventNodeLike<NodeType.HEAD, string>;
        /**
         * @param time 特效起始时间
         * @param shader 着色器名，空串表示没有特效
         * @param global 是否影响UI元素
         * @param targetRange 作用范围，缺省为整个谱面
         */
        constructor(time: TimeT, shader: string, global?: boolean, targetRange?: PhiraTargetRange | null);
        /** 是否为代表"没有特效"的填充节点 */
        isEmpty(): boolean;
        /**
         * 该特效所属序列在`chart.effects`中的下标
         *
         * **与判定线无关**，仅为兼容RPE侧"事件序列归属某条线"的编号习惯而存在。
         */
        get line(): number;
        /** 特效结束时间。尾节点之前的节点无限延伸，此时返回`null` */
        getEndTime(): TimeT | null;
        /** 该特效在指定拍数处是否激活 */
        isActiveAt(beats: number): boolean;
        /**
         * 特效局部拍数：变量序列的时间基准是特效起点
         *
         * 变量序列是谱面级共享的，时间从0开始增长；同一个序列被多个特效引用时，
         * 各自的"0"落在各自的起点上，所以求值前必须减去本特效的起点。
         */
        get localBeats(): number;
        /**
         * 求指定uniform在指定（谱面）拍数处的值
         * @returns 变量不存在时返回`undefined`
         */
        evalVar(name: string, beats: number): PhiraAnimVarESType | undefined;
        /** 求所有uniform在指定（谱面）拍数处的值 */
        evalVars(beats: number): Record<string, PhiraAnimVarESType>;
        /**
         * 由Phira特效数据创建特效起始节点
         *
         * `vars`中的每个动画变量都会被转换成区间与特效一致的事件序列。
         *
         * @param effect Phira特效数据
         * @param pos 用于报错的位置标识
         * @throws {KPAError<ERROR_IDS.INVALID_EFFECT>} 数据结构不合法时
         */
        static fromPhiraEffect(effect: PhiraEffect, pos?: string): EffectStartNode;
        /**
         * 导出为Phira特效数据
         *
         * Phira的关键帧用的是**谱面绝对时间**，所以这里要把变量序列的局部时间
         * 整体平移 `+localBeats`。
         *
         * @param chartEndBeats 谱面结束拍数，尾段（next 为 TAIL）用它兜底
         */
        toPhiraEffect(dumpVar?: (seq: EventNodeSequence<PhiraAnimVarESType>, originBeats: number) => PhiraAnimVar<PhiraAnimVarESType> | null, chartEndBeats?: number): PhiraEffect;
        clone(offset?: TimeT): EffectStartNode;
    }
    /**
     * 特效事件结束节点
     *
     * 与{@linkcode EffectStartNode}背靠背，附加属性代理到前一个起始节点
     * （与{@linkcode VideoEventEndNode}的做法一致）。
     *
     * @since 2.3.0
     */
    export class EffectEndNode extends EventEndNode<string> {
        previous: EffectStartNode;
        next: EventStartNode<string>;
        constructor(time: TimeT);
    }
    /**
     * 特效事件节点序列
     *
     * 即Phira extra.json的`effects`在谱面模型中的形态。序列内的特效段
     * **互不重叠**，且都带有相同的{@linkcode EffectStartNode.line}——
     * 它等于本序列在`chart.effects`中的下标，与判定线无关。
     *
     * ```
     * HEAD -> ES0(t=0, 空) -> EE0(t1) -> ES1(t1) -> EE1(t2) -> ... -> ESn -> TAIL
     * ```
     *
     * 序列始终至少有一个节点（位于`[0, 0, 1]`的填充节点），
     * 与{@linkcode VideoEventNodeSequence}一致。
     *
     * @since 2.3.0
     */
    export class EffectNodeSequence extends EventNodeSequence<string> {
        /** 本序列在`chart.effects`中的下标，与判定线无关，仅为兼容RPE侧 */
        line: number;
        constructor(effectiveBeats: number, line?: number);
        /**
         * 创建一个仅含一个填充节点的空特效序列
         *
         * @param effectiveBeats 谱面有效拍数
         * @param line 序列在`chart.effects`中的下标
         */
        static newEffectSeq(effectiveBeats: number, line?: number): EffectNodeSequence;
        /** 遍历序列中的特效段（跳过填充节点） */
        effects(): Generator<EffectStartNode>;
        /** 遍历指定拍数处激活的特效段 */
        activeAt(beats: number): Generator<EffectStartNode>;
        /** 序列中的特效个数 */
        get effectCount(): number;
        /**
         * 把一个特效段插入序列
         *
         * 会切开覆盖插入点的填充节点来容纳新区间，保证序列稠密、
         * 特效段互不重叠。插入点已被真实特效占用时抛错。
         *
         * @param node 起始节点，其`next`会被设置
         * @param endTime 特效结束时间
         * @throws {KPAError<ERROR_IDS.EFFECT_TIME_OVERLAP>}
         */
        insertEffect(node: EffectStartNode, endTime: TimeT): void;
        /**
         * 段的时间变了之后，让引用到的变量序列重新按最长消费者算长度
         *
         * 序列是共享的、局部时间的，所以只要段长变了就得重算；
         * 没有绑定谱面（例如脱离谱面的单元测试）时什么也不做。
         */
        private refreshVarEffectiveBeats;
        /**
         * 原地修改一个特效段的起止时刻
         *
         * 直接改链表上相关节点的时刻并按需插入/收缩填充节点，
         * **节点对象保持不变**，因此外部引用不会失效。
         * 向前移动起点、向后移动终点时，若邻位是真实特效（无法收缩）
         * 会抛错。
         *
         * @param node 特效起始节点
         * @param startTime 新的起始时间
         * @param endTime 新的结束时间
         * @throws {KPAError<ERROR_IDS.EFFECT_TIME_OVERLAP>}
         * @throws {KPAError<ERROR_IDS.EFFECT_END_NOT_AFTER_START>}
         */
        setEffectTime(node: EffectStartNode, startTime: TimeT, endTime: TimeT): void;
        /**
         * 从序列中移除一个特效段
         *
         * 采用"就地置空"：节点退化成填充节点，链表结构不变，
         * 因此无需更新跳数组。节点不在序列中时抛错。
         *
         * @throws {KPAError<ERROR_IDS.EFFECT_NOT_FOUND>}
         */
        removeEffect(node: EffectStartNode): void;
        /**
         * 从KPA2数据创建特效序列
         * @param data 序列数据
         * @param effectiveBeats 谱面有效拍数
         * @param pos 用于报错的位置标识
         */
        static fromKPA2JSON(data: EffectNodeSequenceDataKPA2 | null | undefined, effectiveBeats: number, pos?: string, chart?: Chart): EffectNodeSequence;
        /**
         * 解析一个特效段上的`vars`引用
         *
         * 引用形式是序列ID（序列本体在根部`eventNodeSequences`里）；旧数据把
         * `EventNodeSequenceDataKPA2`内联在这里，也一并接受，按局部时间重新编码。
         */
        private resolveVars;
        /**
         * 把本序列中所有变量序列分配到ID并登记进`chart.sequenceMap`
         *
         * ID形如`#0.fx.alpha`（`#${line}.fx.${变量名}`）。已经是同一个对象的
         * 引用直接跳过，因此共享是允许的。
         */
        registerVarSequences(chart: Chart): void;
        /**
         * 导出为KPA2数据
         *
         * 与基类的{@linkcode EventNodeSequence.dump}不同：特效序列没有
         * 求值器与final节点，且只导出真实特效段（跳过填充节点）。
         *
         * 末尾特效段的 `next` 可能是 TAIL（一直持续到谱面结束），没有结束时间，
         * 按谱面有效拍数向上取整兜底。
         *
         * @param chartEndBeats 谱面结束拍数，缺省用本序列记录的`effectiveBeats`
         */
        dumpEffect(chartEndBeats?: number): EffectNodeSequenceDataKPA2;
        /**
         * 把Phira的`effects`数组打包成特效序列数组
         *
         * 采用贪心首次适配的区间分组：每个特效被放入第一个
         * "末尾时间不晚于其起始时间"的序列，放不下则新开一条序列（新line）。
         * 这样同一序列内的特效必然互不重叠，序列数等于最大重叠深度。
         *
         * @param effects 特效列表，会按起始时间排序（不改入参数）
         * @param effectiveBeats 谱面有效拍数
         * @returns 特效序列数组，下标即各序列的`line`
         */
        static fromPhiraEffects(effects: PhiraEffect[], effectiveBeats: number): EffectNodeSequence[];
        /**
         * 把特效序列数组导出为Phira的`effects`数组
         *
         * 结果按起始时间升序，与Phira的extra.json一致。
         */
        static toPhiraEffects(sequences: EffectNodeSequence[], dumpVar?: (seq: EventNodeSequence<PhiraAnimVarESType>, originBeats: number) => PhiraAnimVar<PhiraAnimVarESType> | null, chartEndBeats?: number): PhiraEffect[];
        /** 序列中最后一个特效的结束拍数，没有特效时返回`null` */
        private static lastEffectEndBeats;
    }
    /**
     * Phira特效解析器
     *
     * 负责把extra.json里的原始`effects`数据解析、校验、规范化成
     * {@linkcode PhiraEffect}。解析遵循宽容策略：
     * 无效条目跳过并`warn`，可自动修复的问题（如关键帧越出特效区间）
     * 会裁剪并`fix`，最终结果保证：
     *
     * - `start` / `end` 为合法时间元组，且 `end` 晚于 `start`；
     * - `vars` 中每个动画变量的关键帧时间递增、不重叠，且都落在特效区间内；
     * - 缺省的 `global` 补为 {@linkcode PHIRA_EFFECT_DEFAULT_GLOBAL}，
     *   缺省的 `easingLeft` / `easingRight` 补为 `0` / `1`。
     *
     * @since 2.3.0
     */
    export class PhiraEffectParser {
        /**
         * 解析extra.json的`effects`数组
         *
         * @param raw 原始数据，缺省（`null`/`undefined`）时返回空列表
         * @param pos 用于报错的位置标识
         * @returns 按`start`升序排列的特效列表
         */
        static parse(raw: unknown, pos?: string): PhiraEffect[];
        /**
         * 解析单个特效
         * @returns 无效时返回`null`（已warn）
         */
        static parseEffect(raw: unknown, pos: string): PhiraEffect | null;
        /**
         * 解析`targetRange`（PhiZone Player 的扩展）
         *
         * `global`为`true`时该字段无效，但这里仍然解析出来，
         * 由使用方（播放器）决定要不要忽略。
         *
         * @returns 缺省或无效时返回`null`（无效时已warn）
         */
        static parseTargetRange(raw: unknown, pos: string): PhiraTargetRange | null;
        /**
         * 解析`vars`变量表
         * @returns 变量表，无效变量会被跳过（已warn）
         */
        static parseVars(raw: unknown, pos: string, from: TimeT, to: TimeT): PhiraEffectVars;
        /**
         * 解析一个动画变量（常量或关键帧数组）
         *
         * 关键帧会被按起始时间排序，并剔除重叠的帧（已warn）；
         * 越出`[from, to]`区间的关键帧时间会被裁剪（`fix`）。
         *
         * @returns 无效时返回`undefined`（已warn）
         */
        static parseAnimVar(raw: unknown, pos: string, from: TimeT, to: TimeT): PhiraAnimVar<PhiraAnimVarESType> | undefined;
        /**
         * 解析单个关键帧
         * @returns 无效时返回`undefined`（已warn）
         */
        static parseAnimVarEvent(raw: unknown, pos: string, from: TimeT, to: TimeT): PhiraAnimVarEvent<PhiraAnimVarESType> | undefined;
        /**
         * 解析关键帧的起止值（数值或长度2/3/4的数值元组）
         * @returns 无效时返回`undefined`（已warn）
         */
        static parseAnimVarValue(raw: unknown, pos: string): PhiraAnimVarESType | undefined;
        /**
         * 解析时间元组`[小节, 分子, 分母]`
         * @returns 无效时返回`null`（已warn）
         */
        static parseTime(raw: unknown, pos: string): TimeT | null;
        /**
         * 把KPA2的特效事件数据转成Phira特效数据
         *
         * 变量序列数据会被转回动画变量，随后由
         * {@linkcode EffectStartNode.fromPhiraEffect} 统一构建。
         *
         * @param data KPA2特效事件数据
         * @param pos 用于报错的位置标识
         */
        static effectFromKPA2(data: EffectEventDataKPA2, pos?: string): PhiraEffect;
        /** 由缓动编号与缓动窗口构造求值器（缓动编号沿用RPE编号，1为线性） */
        private static createVarEvaluator;
        /**
         * 由Phira的动画变量创建一个uniform变量事件序列
         *
         * 序列的时间基准是**特效局部时间**：0 对应`from`（特效起始时间），
         * 序列本身是稠密的（处处有定义）、尾部无限延伸，`effectiveBeats`由
         * {@linkcode Chart.refreshAnimVarEffectiveBeats} 跟着引用它的段重新计算。
         *
         * 起点之前的关键帧没法表示：跨过起点的那个关键帧会被截到 0 处
         * （缓动窗口按比例重映射）并 warn，整段都在起点之前的只留下它的结束值。
         * 尾段可以拖到特效结束之后，那是原数据，留着。
         *
         * @param animVar 常量或关键帧数组
         * @param from 区间起点（特效起始时间，绝对时间）
         * @param to 区间终点（特效结束时间，绝对时间）
         * @param pos 用于报错的位置标识
         * @param warnOnCrop 起点前的关键帧被裁掉时是否告警。读旧格式（谱面级
         * 视频序列按段切片）时裁剪是预期行为，传`false`即可
         * @returns 变量序列；`animVar`无效时返回`null`（已warn）
         */
        static animVarToSequence<T extends PhiraAnimVarESType = PhiraAnimVarESType>(animVar: PhiraAnimVar<T>, from: TimeT, to: TimeT, pos?: string, warnOnCrop?: boolean): EventNodeSequence<T> | null;
        /**
         * 把uniform变量事件序列导出为Phira的动画变量
         *
         * 序列是局部时间，Phira要绝对时间，所以整体平移`+originBeats`。
         * 只有单个节点（值无限延伸）时导出为常量，否则导出为关键帧数组。
         *
         * @param seq 变量序列（局部时间）
         * @param originBeats 消费者（特效/视频段）的起始拍数
         */
        static sequenceToAnimVar(seq: EventNodeSequence<PhiraAnimVarESType>, originBeats?: number): PhiraAnimVar<PhiraAnimVarESType>;
        /** 把局部拍数的关键帧数组按稠密链规则接到`last`之后 */
        private static appendVarEvents;
        /**
         * 把KPA2的变量序列数据转回Phira动画变量
         *
         * 只用于读取旧格式（变量序列内联在`effects[].vars`里）的数据。
         */
        static varSeqToPhiraAnimVar<T extends PhiraAnimVarESType = PhiraAnimVarESType>(data: EventNodeSequenceDataKPA2<T>): PhiraAnimVar<T>;
        /** 从求值器数据中取出缓动编号与缓动窗口 */
        private static evaluatorDataEasing;
        private static varEvaluatorEasingType;
        private static varEvaluatorEasingLeft;
        private static varEvaluatorEasingRight;
        /** 合并首尾相接且参数一致的关键帧，减少导出冗余 */
        private static mergeVarEvents;
    }
}
declare module "noiseArea" {
    import type { Chart } from "chart";
    import { Easing } from "easing";
    import { type BitmapNoiseShapeDataKPA3, type BlockAreaDataRPE, type EasingDataKPA2, type NoiseAreaDataKPA3, type NoiseAreaEventDataRPE, type NoiseAreaFillRule, type NoiseAreaOptionsDataKPA2, type PathNoiseShapeDataKPA3, type RectNoiseShapeDataKPA3, type TimeT, NoiseAreaShapeType as ShapeType } from "chartTypes";
    export function bytesToBase64(bytes: Uint8Array): string;
    export function base64ToBytes(base64: string): Uint8Array;
    /**
     * readyFlash 归一化：true = 0.5 秒，false = 0，数字取非负并四舍五入到毫秒
     */
    export function normalizeReadyFlash(value: unknown): number;
    export function easingFromData(data: EasingDataKPA2 | undefined, chart?: Chart): Easing;
    /**
     * 把 RPE 轨道事件的缓动字段转成 KPA 缓动数据
     *
     * 贝塞尔对 X 求逆后取 Y，不使用 easingLeft/easingRight（rpe-next 语义）。
     */
    export function easingDataFromRPEEvent(data: NoiseAreaEventDataRPE): EasingDataKPA2;
    /** 把缓动转成 RPE 事件的缓动字段；表达式 / 模板 / 包装缓动返回 null 表示需要线性化 */
    export function easingToRPEFields(easing: Easing): {
        easingType: number;
        easingLeft: number;
        easingRight: number;
        bezier: number;
        bezierPoints: number[];
    } | null;
    export interface RectShapeEvaluation {
        kind: "rect";
        x: number;
        y: number;
        width: number;
        height: number;
        /** 倾角（度，顺时针为正） */
        rotation: number;
    }
    export interface PathShapeEvaluation {
        kind: "path";
        d: string;
        fillRule: NoiseAreaFillRule;
    }
    export interface BitmapShapeEvaluation {
        kind: "bitmap";
        frameIndex: number;
        /** 逻辑位图画布尺寸（像素） */
        width: number;
        height: number;
        /** 1 字节每像素的二值覆盖（0/1） */
        pixels: Uint8Array;
        /** 位图画布映射到 1350×900 画布单位（中心 + 尺寸） */
        drawX: number;
        drawY: number;
        drawWidth: number;
        drawHeight: number;
        fillRule: NoiseAreaFillRule;
    }
    export type NoiseShapeEvaluation = RectShapeEvaluation | PathShapeEvaluation | BitmapShapeEvaluation;
    export abstract class NoiseShapeEvaluator {
        abstract readonly type: ShapeType;
        abstract eval(beats: number): NoiseShapeEvaluation;
        abstract dump(): RectNoiseShapeDataKPA3 | PathNoiseShapeDataKPA3 | BitmapNoiseShapeDataKPA3;
        static fromKPAJSON(data: RectNoiseShapeDataKPA3 | PathNoiseShapeDataKPA3 | BitmapNoiseShapeDataKPA3, chart: Chart | undefined, pos: string): NoiseShapeEvaluator;
    }
    /**
     * 矩形缓动求值器
     *
     * 返回矩形中心 XY、宽高、倾角五个量；每个量可各有轨道，轨道事件可单独指定
     * 缓动，也可共用形状上的默认缓动。倾角方向与判定线旋转事件一致（顺时针为正）。
     */
    export class RectEasedEvaluator extends NoiseShapeEvaluator {
        readonly data: RectNoiseShapeDataKPA3;
        private readonly chart?;
        readonly type = ShapeType.rect;
        private readonly x;
        private readonly y;
        private readonly width;
        private readonly height;
        private readonly rotation;
        constructor(data: RectNoiseShapeDataKPA3, chart?: Chart | undefined);
        eval(beats: number): RectShapeEvaluation;
        dump(): RectNoiseShapeDataKPA3;
    }
    /**
     * 路径表达式求值器
     *
     * 直接复用 `ExpressionEvaluator`；表达式里的 `t` 是拍数，返回 SVG path 字符串
     * （画布单位 1350×900，中心原点，x 右 y 上）。
     */
    export class PathExpressionEvaluator extends NoiseShapeEvaluator {
        readonly data: PathNoiseShapeDataKPA3;
        readonly type = ShapeType.path;
        readonly fillRule: NoiseAreaFillRule;
        private readonly evaluator;
        constructor(data: PathNoiseShapeDataKPA3);
        eval(beats: number): PathShapeEvaluation;
        dump(): PathNoiseShapeDataKPA3;
    }
    /**
     * 1-bit 黑白动图求值器
     *
     * 帧数据本身就是二值（1 = 覆盖），不做灰度阈值；合成时按帧的 disposal 处理，
     * 时间映射为拍，画布映射到 1350×900 单位。
     */
    export class AnimatedBitmapEvaluator extends NoiseShapeEvaluator {
        readonly data: BitmapNoiseShapeDataKPA3;
        readonly type = ShapeType.bitmap;
        readonly fillRule: NoiseAreaFillRule;
        readonly loop: boolean;
        private readonly frames;
        private readonly compositeCache;
        constructor(data: BitmapNoiseShapeDataKPA3);
        private frameIndexAt;
        private composite;
        eval(beats: number): BitmapShapeEvaluation;
        dump(): BitmapNoiseShapeDataKPA3;
    }
    /** 把 0/1 像素数组按 1-bit 行对齐打包成 base64（编辑 / 测试用） */
    export function encodeBitmapBits(width: number, height: number, pixels: ArrayLike<number>): string;
    export enum NoiseAreaState {
        disabled = "disabled",
        ready = "ready",
        active = "active"
    }
    export interface NoiseAreaActiveInterval {
        startTime: TimeT;
        endTime: TimeT;
        /** 预警时长（秒） */
        readyFlash: number;
    }
    export interface NoiseAreaStateSnapshot {
        state: NoiseAreaState;
        intervalIndex: number;
    }
    /**
     * 一个噪域
     *
     * 几何完全由 {@linkcode NoiseShapeEvaluator} 给出；KPA 不保留 RPE 的
     * moveX/moveY/rotate/scaleX/scaleY 轨道、anchor 与 transform* 补丁字段。
     */
    export class NoiseArea {
        id: string;
        name: string;
        editorPositionX: number;
        shape: NoiseShapeEvaluator;
        invert: boolean;
        fillRule: NoiseAreaFillRule;
        appearTime: TimeT;
        disappearTime: TimeT;
        activeIntervals: NoiseAreaActiveInterval[];
        chart?: Chart;
        constructor(init: {
            id?: string;
            name?: string;
            editorPositionX?: number;
            shape: NoiseShapeEvaluator;
            invert?: boolean;
            fillRule?: NoiseAreaFillRule;
            appearTime?: TimeT;
            disappearTime?: TimeT;
            activeIntervals?: NoiseAreaActiveInterval[];
            chart?: Chart;
        });
        /** 生命周期显示区间（左闭右开，拍） */
        getLifeBeats(): [number, number];
        private clippedIntervals;
        /** 当前拍数是否在生命周期内（左闭右开） */
        isVisibleAt(beats: number): boolean;
        /** 当前拍数所属状态；生命周期外返回 null */
        getStateAt(beats: number): NoiseAreaState | null;
        isActiveAt(beats: number): boolean;
        isReadyAt(beats: number): boolean;
        evalShape(beats: number): NoiseShapeEvaluation;
        dumpKPA(): NoiseAreaDataKPA3;
        static fromKPAJSON(data: NoiseAreaDataKPA3, chart: Chart | undefined, pos: string): NoiseArea | null;
        /**
         * 从 rpe-next Next 模式 blockAreaList 元素创建噪域
         *
         * 原生 BlockAreaList（百分比矩形）与未知形状只报错并返回 null。
         */
        static fromRPEJSON(data: BlockAreaDataRPE, index: number, chart: Chart): NoiseArea | null;
        /**
         * 导出为 rpe-next Next 模式的单个噪域
         *
         * 目前只有矩形求值器可以精确导出；其他形状请走 {@linkcode compileNoiseAreasToRPE}。
         */
        dumpRPE(options?: NoiseAreaRPExportOptions): BlockAreaDataRPE | null;
    }
    export interface NoiseAreaRPExportOptions {
        /** 条带切分方向，缺省 horizontal */
        sliceDirection?: "horizontal" | "vertical";
        /** 条带数（非矩形形状用），缺省 16 */
        stripCount?: number;
        /** 条带数上限，缺省 64 */
        maxStrips?: number;
        /** 事件数上限，缺省 20000 */
        maxEvents?: number;
        /** 线性化步长，缺省 [0, 1, 16] */
        interpolationStep?: TimeT;
    }
    export interface NoiseAreaRPExportPreview {
        strips: number;
        events: number;
        blockAreas: number;
        exceeded: boolean;
    }
    /**
     * 把噪域数组编译为 rpe-next Next 模式的 blockAreaList
     *
     * 矩形噪域精确导出；路径 / 动图噪域需要按条带栅格化后再导出（见 TODO），
     * 目前跳过并报警，`skipped` 返回被跳过的数量。
     */
    export function compileNoiseAreasToRPE(areas: NoiseArea[], options?: NoiseAreaRPExportOptions): {
        blockAreaList: BlockAreaDataRPE[];
        preview: NoiseAreaRPExportPreview;
        skipped: number;
    };
    export interface NoiseAreaGroup {
        state: NoiseAreaState;
        /** 普通（非反转）噪域：组内取并集 */
        normal: NoiseArea[];
        /** 反转噪域：默认按奇偶覆盖做 XOR */
        invert: NoiseArea[];
    }
    export interface NoiseAreaComposition {
        disabled: NoiseAreaGroup;
        ready: NoiseAreaGroup;
        active: NoiseAreaGroup;
        options: NoiseAreaOptionsDataKPA2;
    }
    /**
     * 按状态分组噪域
     *
     * 组内普通矩形取并集，反转矩形默认按奇偶覆盖做 XOR；
     * `ignoreTripleInversion=true` 时仅在反转覆盖计数恰好为 1 时生效。
     * 最终组覆盖为「普通并集 XOR 反转覆盖」；高状态覆盖会先移除低状态材质。
     */
    export function composeNoiseAreasAt(areas: NoiseArea[], beats: number, options?: NoiseAreaOptionsDataKPA2): NoiseAreaComposition;
    /** 反转覆盖的计数是否命中（普通 XOR 用奇偶；ignoreTripleInversion 仅计数 === 1） */
    export function invertCoverageHit(count: number, ignoreTripleInversion: boolean): boolean;
    export const NOISE_AREA_CANVAS_WIDTH = 1350;
    export const NOISE_AREA_CANVAS_HEIGHT = 900;
    /**
     * 把 1350×900 画布坐标映射到 RPE 谱面视口归一化坐标
     *
     * `x = 2X/1350`、`y = 2Y/(900×aspect)`；`aspect` 为视口宽高比。
     */
    export function noiseAreaCanvasToViewport(x: number, y: number, aspect: number): [number, number];
}
declare module "rpeChartCompiler" {
    import type { Chart } from "chart";
    import { type TimeT, type ChartDataRPE, type JudgeLineDataRPE, type EventDataRPELike, type NoteDataRPE, type EventValueESType, type PhiraAnimVarESType } from "chartTypes";
    import { type EasedEvaluatorOfType } from "evaluator";
    import { EventEndNode, EventNodeSequence, EventStartNode, SpeedENS } from "event";
    import type { JudgeLine } from "judgeline";
    import type { NNList, HNList } from "note";
    import type { PhiraAnimVar } from "extraTypes";
    /**
     * 全生命周期只会编译一次，想多次就再构造一个
     */
    export class RPEChartCompiler {
        chart: Chart;
        sequenceMap: Map<EventNodeSequence<any>, EventNodeSequence<any>>;
        interpolationStep: TimeT;
        deletesEmptyLines: boolean;
        constructor(chart: Chart);
        compileChart(): ChartDataRPE;
        compileJudgeLine(judgeLine: JudgeLine, lines: JudgeLine[]): JudgeLineDataRPE;
        compileEasedEvent<VT extends EventValueESType>(snode: EventStartNode<VT> & {
            evaluator: EasedEvaluatorOfType<VT>;
        }, getValue: (node: EventStartNode<VT> | EventEndNode<VT>) => VT): EventDataRPELike<VT>;
        dumpEventNodeSequence<VT extends EventValueESType>(sequence: EventNodeSequence<VT>): EventDataRPELike<VT>[];
        /**
         * 将数值事件节点序列的某个区间编译为Phira的动画变量
         *
         * Phira的动画变量与RPE事件共用同一套缓动编号，但不支持模板缓动
         * （会先由{@linkcode substitute}展开）、表达式缓动与贝塞尔缓动
         * （二者会被按{@linkcode interpolationStep}插值成折线）。
         *
         * 若区间内恒为同一个值，则返回裸数值而非动画数组。
         *
         * @param sequence 数值事件节点序列
         * @param from 起始拍数（含）
         * @param to 结束拍数（含）
         * @param offsetBeats 输出的时间偏移
         *
         * 动画变量序列的时间基准是**消费者局部时间**，Phira要的是谱面绝对时间，
         * 所以导出时需要把消费者的起始拍数作为偏移加上。
         *
         * @returns 常量或动画事件数组
         * @since 2.2.0
         */
        dumpAnimVar(sequence: EventNodeSequence<number>, from: number, to: number, offsetBeats?: number): PhiraAnimVar<number>;
        /**
         * 把一整条动画变量序列导出为Phira的动画变量
         *
         * 动画变量序列是**消费者局部时间**、稠密且尾部无限延伸的，所以不需要
         * 区间参数：整条序列就是动画本身，只是输出时要把消费者的起始拍数作为
         * 偏移加上（Phira的关键帧是谱面绝对时间）。
         *
         * 表达式缓动、贝塞尔缓动与模板缓动无法用Phira的缓动编号表达：模板缓动会被
         * {@linkcode substitute}展开，前两者按{@linkcode interpolationStep}插值成折线。
         *
         * @param sequence 变量序列（局部时间）
         * @param originBeats 消费者起始拍数
         */
        dumpAnimVarSequence<VT extends PhiraAnimVarESType>(sequence: EventNodeSequence<VT>, originBeats?: number): PhiraAnimVar<VT> | null;
        /**
         * 向动画变量数组中压入一个区间。
         *
         * 区间可能只是原事件的一部分（当视频的边界截在事件中间时），
         * 此时需要把缓动窗口按比例重新映射；若原事件本身就带
         * easingLeft/easingRight，则是在其基础上再截一段。
         *
         * 表达式缓动与贝塞尔缓动无法用Phira的缓动编号表达，按步长插值成折线。
         *
         * @param startBeats 原事件起始拍数
         * @param endBeats 原事件结束拍数
         * @param from 截取后的起始拍数
         * @param to 截取后的结束拍数
         */
        private pushAnimVarSegment;
        dumpSpeedENS(seq: SpeedENS): EventDataRPELike<number>[];
        compileNNLists(nnLists: NNList[], hnLists: HNList[]): NoteDataRPE[];
        /**
         * 倒序转换为数组
         * @param nnList
         * @returns 一个按照时间降序排列的数组
         */
        nnListToArray(nnList: NNList): NoteDataRPE[];
        /**
         * 将当前序列中所有通过模板缓动引用了其他序列的事件直接展开为被引用的序列内容
         * transform all events that reference other sequences by template easing
         * into the content of the referenced sequence
         *
         * 有点类似于MediaWiki的`{{subst:templateName}}`
         * @returns
         */
        substitute<VT extends EventValueESType>(seq: EventNodeSequence<VT>): EventNodeSequence<VT>;
        static replaceFilename(filename: string): string;
    }
}
declare module "chart" {
    import { TimeCalculator } from "bpm";
    import { Easing, SegmentedEasing, TemplateEasing, TemplateEasingLib } from "easing";
    import { EventNodeSequence, EventStartNode, EventEndNode, EventNode } from "event";
    import { BgVideo } from "video";
    import { EffectNodeSequence } from "effect";
    import type { EffectStartNode } from "effect";
    import { NoiseArea } from "noiseArea";
    import type { NoiseAreaOptionsDataKPA2 } from "chartTypes";
    import { JudgeLine } from "judgeline";
    import { NNNList, NNNode, Note } from "note";
    import { type TimeT, type ValueTypeOfEventType, type BPMSegmentData, type ChartDataRPE, type ChartDataKPA, type EffectNodeSequenceDataKPA2, type EasingDataKPA2, type EvaluatorDataKPA2, type EasedEvaluatorDataOfType, EventType, type EventValueTypeOfType, type EventValueESType, type PhiraAnimVarESType, type ExpressionEvaluatorDataKPA2, type ChartDataKPA2, type ChartDataKPA3, type EventDataKPA2, InterpreteAs, MacroEvaluatorDataKPA2, FinalEventStartNodeDataKPA2, MacroData, MacroLink, NoteMacroLink } from "chartTypes";
    import { ExpressionEvaluator, type EasedEvaluatorOfType } from "evaluator";
    import { MacroLib } from "macro";
    import type { PhiraAnimVar, PhiraEffect, PhiraExtraJson } from "extraTypes";
    /** 事件层上可以编辑的事件类型（速度不在事件层上，单独存在speedSequence） */
    export type BasicEventName = "moveX" | "moveY" | "rotate" | "alpha";
    export type UIName = "combo" | "combonumber" | "score" | "pause" | "bar" | "name" | "level";
    /**
     * 补在 BPM 列表最前面那一段的 BPM
     *
     * 用这么大的值是为了让「第 0 拍到第一段真正的 BPM」几乎不花时间
     *（1 拍 ≈ 6e-9 秒），从而不影响谱面真实内容的时间轴。
     *
     * @since 3.0.0
     */
    export const SYNTHETIC_LEADING_BPM = 10000000000;
    /**
     * 表示一张谱面的核心数据结构
     *
     * 包含了谱面的所有元素：判定线、音符、事件序列等信息
     */
    export class Chart {
        /** 谱面中所有的判定线列表 */
        judgeLines: JudgeLine[];
        /** 时间计算器，用于处理BPM变化和时间转换 */
        readonly timeCalculator: TimeCalculator;
        /** 无父级的根判定线列表 */
        orphanLines: JudgeLine[];
        /** 谱面名称 */
        name: string;
        /** 谱面难度等级 */
        level: string;
        /** 曲师信息 */
        composer: string;
        /** 谱师信息 */
        charter: string;
        /** 插画师信息 */
        illustrator: string;
        /** 谱面偏移时间（秒） */
        offset: number;
        /** 模板缓动库，用于管理和复用缓动函数 */
        readonly templateEasingLib: TemplateEasingLib;
        readonly macroLib: MacroLib;
        /** 事件序列映射表，通过ID索引事件序列
         *
         * 这里装的是异构序列（数值/文本/颜色），因此用any承载VT
         */
        readonly sequenceMap: Map<string, EventNodeSequence<any>>;
        /** 有效节拍数（基于谱面持续时间计算得出） */
        effectiveBeats: number;
        /** 音符节点列表，用于管理谱面上的所有音符 */
        nnnList: NNNList;
        /** 判定线组列表，用于组织和分类判定线 */
        judgeLineGroups: JudgeLineGroup[];
        /** 谱面持续时间（秒） */
        duration: number;
        /**
         * BPM 列表开头那段是 {@linkcode initCalculator} 补出来的（原谱从非 0 拍开始）
         *
         * 导出时要去掉，免得往返一次就多一段 1e10 BPM。
         * @since 3.0.0
         */
        syntheticLeadingBpm: boolean;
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
        videos: BgVideo[];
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
        effects: EffectNodeSequence[];
        /**
         * 谱面噪域列表
         *
         * 与判定线 / 特效平级；几何完全由各自的形状求值器给出。
         * @since 3.1.0
         */
        noiseAreas: NoiseArea[];
        /**
         * 噪域全局选项
         * @since 3.1.0
         */
        noiseAreaOptions: NoiseAreaOptionsDataKPA2;
        /** 谱面制作所用时间（以秒计） */
        chartingSeconds: number;
        /** RPE格式的谱面制作时间（以秒计） */
        rpeChartingSeconds: number;
        /** 标记谱面是否已被修改 */
        modified: boolean;
        /** 谱面最大连击数 */
        maxCombo: number;
        /** 暂停按钮绑定的判定线 */
        pauseAttach: JudgeLine | null;
        /** 连击数字绑定的判定线 */
        combonumberAttach: JudgeLine | null;
        /** 连击标识绑定的判定线 */
        comboAttach: JudgeLine | null;
        /** 进度条绑定的判定线 */
        barAttach: JudgeLine | null;
        /** 分数显示绑定的判定线 */
        scoreAttach: JudgeLine | null;
        /** 歌曲名称显示绑定的判定线 */
        nameAttach: JudgeLine | null;
        /** 难度等级显示绑定的判定线 */
        levelAttach: JudgeLine | null;
        /** 仅用于构造时检查
         * @internal
         */
        segmentedTemplates: Map<(SegmentedEasing & {
            easing: TemplateEasing;
        }), [string, TimeT]>;
        constructor();
        /**
         * 获取有效节拍数
         * @returns 基于谱面持续时间计算的有效节拍数
         */
        getEffectiveBeats(): number;
        /**
         * 从RPE格式的JSON数据创建谱面对象
         * @param data RPE格式的谱面数据
         * @param duration 谱面持续时间（秒）
         * @param extraJson Phira的extra.json，传入时用它初始化视频通道
         * @returns 创建的Chart对象
         */
        static fromRPEJSON(data: ChartDataRPE, duration: number, extraJson?: PhiraExtraJson): Chart;
        /**
         * 从KPA格式的JSON数据创建谱面对象
         * @param data KPA格式的谱面数据
         * @returns 创建的Chart对象
         */
        static fromKPAJSON(data: ChartDataKPA | ChartDataKPA2 | ChartDataKPA3): Chart;
        /**
         * 初始化时间计算器
         * @param bpmList BPM变化列表
         */
        initCalculator(bpmList: BPMSegmentData[]): void;
        /**
         * 导出 BPM 列表
         *
         * 与 {@linkcode timeCalculator.dump} 的区别：把 {@linkcode initCalculator}
         * 补出来的那一段（1e10 BPM @ 0 拍）去掉，保持往返干净。
         */
        dumpBpmList(): BPMSegmentData[];
        /**
         * 初始化视频通道
         *
         * KPA1没有视频通道，此时保留构造时的默认空序列。
         *
         * @param data KPA2谱面数据
         * @param effectiveBeats 谱面有效拍数
         * @since 2.2.0
         */
        initVideo(data: ChartDataKPA2, effectiveBeats: number): void;
        /**
         * 把视频上的变量序列登记进`sequenceMap`（ID 形如 `#video.<id>.alpha`）
         *
         * 视频变了（增删、换序列）之后要重新调一次；操作类里也是这么用的。
         */
        registerVideoVarSequences(): void;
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
        initVideoFromExtraJson(extraJson: PhiraExtraJson, effectiveBeats: number): void;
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
        initEffectsFromExtraJson(extraJson: PhiraExtraJson): void;
        /**
         * 从KPA2数据初始化特效序列
         *
         * KPA1没有该字段，此时保留默认的空数组。
         *
         * @param data KPA2谱面数据
         * @param effectiveBeats 谱面有效拍数
         * @since 2.3.0
         */
        initEffects(data: ChartDataKPA2, effectiveBeats: number): void;
        /**
         * 从KPA2数据初始化噪域
         *
         * 旧版本没有该字段，保留默认的空数组。
         * @since 3.1.0
         */
        initNoiseAreas(data: ChartDataKPA2): void;
        /**
         * 把动画变量序列登记进{@linkcode sequenceMap}
         *
         * 序列ID优先沿用数据里已有的；没有或撞名时用`fallbackId`。
         * 已经是同一个对象的引用直接跳过（共享是允许的）。
         *
         * @returns 最终使用的ID
         */
        registerAnimVarSequence(seq: EventNodeSequence<any>, preferredId: string): string;
        /**
         * 重算动画变量序列的有效拍数
         *
         * 变量序列的时间基准是**消费者局部时间**，所以它的长度应当取"引用它的
         * 那些段里最长的那个"。序列可以被多个特效/视频段引用，任何一段的时间
         * 发生变化后都应当调用本方法。
         */
        refreshAnimVarEffectiveBeats(): void;
        /**
         * 把所有动画变量序列（特效 + 视频）收进给定集合
         *
         * 导出KPA时它们要和别的事件序列一起写进`eventNodeSequences`；
         * 顺便确保ID已经分配好。
         */
        collectAnimVarSequences(collector: Set<EventNodeSequence<any>>): void;
        /**
         * 往特效序列数组末尾追加一条序列，并维护`line`下标
         * @returns 新序列的`line`
         * @since 2.3.0
         */
        addEffectSequence(sequence: EffectNodeSequence): number;
        /**
         * 从特效序列数组中移除一条序列，并重新编址`line`
         * @returns 被移除序列的原下标，不存在时返回`-1`
         * @since 2.3.0
         */
        removeEffectSequence(sequence: EffectNodeSequence): number;
        /** 让每条特效序列的`line`等于其在数组中的下标 */
        renumberEffectLines(): void;
        /**
         * 获取指定拍数处激活的特效段
         * @param beats 拍数
         * @returns 激活的特效起始节点，按序列顺序
         * @since 2.3.0
         */
        getActiveEffects(beats: number): EffectStartNode[];
        /** 导出特效序列为KPA2数据 */
        dumpEffects(): EffectNodeSequenceDataKPA2[];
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
        dumpPhiraEffects(dumpVar?: (seq: EventNodeSequence<PhiraAnimVarESType>, originBeats: number) => PhiraAnimVar<PhiraAnimVarESType> | null): PhiraEffect[];
        /**
         * 更新有效节拍数
         * @param duration 新的持续时间
         */
        updateEffectiveBeats(duration: number): void;
        /**
         * 导出为KPA格式数据
         * @returns KPA格式的谱面数据对象
         */
        dumpKPA(): Required<ChartDataKPA3>;
        /**
         * 创建一个新的二级音符节点
         * @param time 节点时间
         * @returns 新创建的NNNode对象
         */
        createNNNode(time: TimeT): NNNode;
        /**
         * 创建一个新的事件节点序列
         * @param type 事件类型
         * @param name 序列名称（ID）
         * @returns 新创建的事件节点序列
         * @throws {KPAError<ERROR_IDS.SEQUENCE_NAME_OCCUPIED>}
         */
        createEventNodeSequence<T extends EventType>(type: T, name: string): EventNodeSequence<ValueTypeOfEventType<T>>;
        registerEventNodeSequence<T extends EventType>(type: T, name: string, seq: EventNodeSequence<T>): void;
        /**
         * 对谱面物量进行重新计数。
         *
         * 不会返回值，谱面物量存储在 `this.maxCombo` 中。
         */
        countMaxCombo(): void;
        /**
         * 按增量更新物量，不重数
         *
         * `delta` 为 `NaN`（操作自己说不清）时退化成 {@linkcode countMaxCombo} 全谱重数。
         * `OperationList` 每次操作后都会自动调用，宿主一般不用手动管。
         */
        applyComboDelta(delta: number): void;
        /**
         * 将UI绑定到某判定线
         * @param ui UI名称，与RPEJSON中的代号相同
         * @param judgeLine 所要绑定的目标判定线
         * @throws {KPAError<ERROR_IDS.UI_OCCUPIED>}
         */
        attachUIToLine(ui: UIName, judgeLine: JudgeLine): void;
        /**
         * 移除谱面中某个UI的绑定，使UI进入未绑定状态
         * @param ui UI名称，与RPEJSON中的相同
         * @returns
         */
        detachUI(ui: UIName): void;
        /**
         * 查询指定判定线上绑定的UI组件
         * @param judgeLine 目标判定线
         * @returns 绑定到该判定线上的UI组件名称数组
         */
        queryJudgeLineUI(judgeLine: JudgeLine): UIName[];
        /**
         * 扫描所有用到的判定线贴图（纹理）并返回
         *
         * 给谱面播放器的接口，谱面播放器需要在初加载时提供贴图
         * @returns 所有使用的纹理名称集合
         */
        scanAllTextures(): Set<string>;
        scanAllVideos(): Set<string>;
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
        scanAllShaders(): Set<string>;
        /**
         * 使用KPA2数据创建一个缓动对象。
         *
         * 只有对贝塞尔缓动和截段缓动才会创建新对象，其他几种缓动从缓动库等中的对象池获取
         * @param data 缓动数据
         * @returns 创建的缓动对象
         */
        createEasingFromData(data: EasingDataKPA2): Easing;
        /**
         * 使用KPA2数据创建一个求值器对象。
         *
         * 求值器只有缓动型和表达式型两类。
         * @param data 求值器数据
         * @param type 事件值类型
         * @returns 创建的求值器对象
         */
        bindEvaluator<T extends EventValueESType>(node: EventStartNode<any>, data: EvaluatorDataKPA2<T>, type: EventValueTypeOfType<T>, pos: string): void;
        /**
         * 使用KPA2数据创建一个缓动求值器。
         *
         * 对于普通缓动，这些求值器是从对应类构造器的静态对象池属性中获取的。
         * @param data 缓动求值器数据
         * @param type 事件值类型
         * @returns 创建的缓动求值器对象
         */
        createEasedEvaluator<T extends EventValueESType>(data: EasedEvaluatorDataOfType<T>, type: EventValueTypeOfType<T>): EasedEvaluatorOfType<T>;
        /**
         * 用一个缓动和事件类型获取一个缓动求值器
         * @param easing 缓动对象
         * @param type 事件值类型
         * @param interpreteAs 文本解释方式
         * @returns 对应类型的缓动求值器
         */
        getEasedEvaluator<T extends EventValueESType>(easing: Easing, type: EventValueTypeOfType<T>, interpreteAs?: InterpreteAs): EasedEvaluatorOfType<T>;
        /**
         * 根据JavaScript表达式创建表达式求值器
         * @param data 表达式求值器数据
         * @returns 创建的表达式求值器对象
         */
        createExpressionEvaluator<T extends EventValueESType>(data: ExpressionEvaluatorDataKPA2): ExpressionEvaluator<T>;
        bindMacroEvaluator(node: EventStartNode<EventValueESType>, data: MacroEvaluatorDataKPA2, pos: string): void;
        /**
         * 使用KPA2JSON创建一对面对面节点
         * @param data 事件数据
         * @param type 事件值类型
         * @returns 包含起始节点和结束节点的元组
         */
        createEventFromData<VT extends EventValueESType>(data: EventDataKPA2<VT>, type: EventValueTypeOfType<VT>, pos: string): [EventStartNode<VT>, EventEndNode<VT>];
        createFinalEventStartNodeFromData<VT extends EventValueESType>(data: FinalEventStartNodeDataKPA2<VT>, type: EventValueTypeOfType<VT>, pos: string): EventStartNode<VT>;
        bindTimeMacro(node: EventStartNode<any>, macroData: MacroData, pos: string): void;
        bindValueMacro(node: EventNode<any>, macroData: MacroData, pos: string): void;
        linkMacro(node: EventNode<any>, linkData: MacroLink, pos: string): void;
        bindNoteMacro(note: Note, macroData: MacroData, pos: string): void;
        linkNoteMacro(note: Note, linkData: NoteMacroLink, pos: string): void;
        /**
         * 检查特效作用范围冲突
         *
         * 同一时刻生效、范围相交但互不包含、且都没写`exclusive`的两个非global特效，
         * 交集归谁是不确定的（播放器只能按声明顺序取一个），这里统一 warn。
         *
         * @since 3.0.0
         */
        checkShaderConflicts(): void;
        /** 两个特效的时间区间是否重叠（无限延伸的尾段按+∞处理） */
        private static overlapsInTime;
        private static describeEffectRange;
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
        sequencesOf(line: JudgeLine): EventNodeSequence<any>[];
        /**
         * 把 `judgeLines[from..]` 的 id 重排成下标，并同步它们的序列名。
         *
         * 两阶段：先把这一段的 `sequenceMap` key 全摘掉，改完 id 再按新名字挂回。
         * 一条一条改的话，「新名字」会撞上别人的「旧名字」—— 删线、换线都会踩。
         *
         * 幂等：id 本来就对的话重跑一次也没变化，所以撤销直接再调一次即可。
         */
        renumberLinesFrom(from: number): void;
        private reclaimOrphanedSequences;
        checkErrors(): void;
        updateAllFloorPositions(): void;
        /**
         * 用于构造谱面时检查
         */
        protected checkSegmentedTemplates(): void;
    }
    /**
     * 表示一组判定线的容器
     *
     * 用于组织和管理具有相同属性或用途的判定线集合
     */
    export class JudgeLineGroup {
        name: string;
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
        constructor(name: string);
        /**
         * 向判定线组添加一条判定线，并且保证其内部的判定线ID是升序排列的。
         * @param judgeLine 要添加的判定线
         * @returns
         */
        add(judgeLine: JudgeLine): void;
        /**
         * 从判定线组移除一条判定线
         * @param judgeLine 要移除的判定线
         */
        remove(judgeLine: JudgeLine): void;
        /**
         * 检查该判定线组是否为默认组
         * @returns 该判定线组是否为默认判定线组，默认的判断标准是：名称为 "Default"（大小写不敏感）
         */
        isDefault(): boolean;
    }
}
declare module "event" {
    import type { Chart } from "chart";
    import { EventType, type TimeT, type EventDataKPA, type RGB, type EventDataRPELike, InterpreteAs, type ValueTypeOfEventType, type EventDataKPA2, type EventNodeSequenceDataKPA3, type EventNodeHeadDataKPA3, type EventValueESType, FinalEventStartNodeDataKPA2 } from "chartTypes";
    import { TemplateEasingLib, Easing } from "easing";
    import { type Evaluator } from "evaluator";
    import { JumpArray } from "jumparray";
    import { type TimeCalculator } from "bpm";
    import { NodeType } from "util";
    import { JudgeLine } from "judgeline";
    import { EventMacro, EventMacroTime, EventMacroValue, Macroable } from "macro";
    export class EventNodeLike<T extends NodeType, VT extends EventValueESType = number> {
        type: T;
        /** 后一个事件节点 */
        next: [EventStartNode<VT>, null, ENOrTail<VT>][T] | null;
        /** 前一个事件节点 */
        previous: [null, EventStartNode<VT>, ENOrHead<VT>][T] | null;
        /**
         * `declare` 而不是 `parentSeq!: …`：
         *
         * 带 `!` 断言又没有初始化器的字段，在 `useDefineForClassFields: true`（ES2022 默认）
         * 下会被发射成自有属性，把子类（`EventEndNode`）原型上的 get/set 访问器**遮蔽**掉，
         * 于是 end 节点的 `parentSeq` 恒为 undefined（事件面板"没选中事件"）。
         *
         * `declare` 只声明类型、不发射，访问器才能正常工作。
         */
        parentSeq: EventNodeSequence<VT>;
        constructor(type: T);
    }
    export type ENOrTail<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
    export type ENOrHead<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
    export type AnyEN<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.HEAD, VT> | EventNodeLike<NodeType.TAIL, VT>;
    export type EvSoE<VT extends EventValueESType = number> = EventEndNode<VT> | EventStartNode<VT>;
    /**
     * 事件节点基类
     * event node.
     * 用于代表事件的开始和结束。（EventStartNode表开始，EventEndNode表结束）
     * Used to represent the starts (EventStartNode) and ends (EventEndNode) of events.
     * 事件指的是判定线在某个时间段上的状态变化。
     * Events is the changing of judge line's state in a certain time.
     * 五种事件类型：移动X，移动Y，旋转，透明度，速度。
     * 5 basic types of events: moveX, moveY, rotate, alpha, speed.
     * 事件节点没有类型，类型由它所属的序列决定。
     * Type is not event nodes' property; it is the property of EventNodeSequence.
     * Events' type is determined by which sequence it belongs to.
     * 与RPE不同的是，KPA使用两个节点来表示一个事件，而不是一个对象。
     * Different from that in RPE, KPA uses two nodes rather than one object to represent an event.
     */
    export abstract class EventNode<VT extends EventValueESType = number> extends EventNodeLike<NodeType.MIDDLE, VT> {
        time: TimeT;
        value: VT;
        evaluator: Evaluator<VT>;
        macro: EventMacroValue;
        linkedMacros: Set<EventMacro<Macroable>>;
        constructor(time: TimeT, value: VT);
        clone(offset?: TimeT): EventStartNode<VT> | EventEndNode<VT>;
        /**
         *
         * @param data
         * @param templates
         * @returns
         * @deprecated
         */
        static getEasing(data: EventDataKPA<EventValueESType>, templates: TemplateEasingLib, notSegmented?: boolean): Easing;
        /**
         *
         * @param data
         * @param templates
         * @returns
         * @deprecated
         */
        static getEvaluator<VT extends EventValueESType>(data: EventDataKPA<VT>, templates: TemplateEasingLib, interpreteAs?: InterpreteAs): Evaluator<VT>;
        /**
         * constructs EventStartNode and EventEndNode from EventDataRPE
         * @param data
         * @param templates
         * @returns
         */
        static fromEvent<VT extends RGB | number>(data: EventDataRPELike<VT>, chart: Chart): [EventStartNode<VT>, EventEndNode<VT>];
        static fromTextEvent(data: EventDataRPELike<string>, templates: TemplateEasingLib): [EventStartNode<string>, EventEndNode<string>];
        static connect<VT extends EventValueESType>(node1: EventStartNode<VT>, node2: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>): void;
        static connect<VT extends EventValueESType>(node1: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT>, node2: EventStartNode<VT>): void;
        /**
         *
         * @param endNode
         * @param startNode
         * @returns 应该在何范围内更新跳数组
         */
        static removeNodePair<VT extends EventValueESType>(endNode: EventEndNode<VT>, startNode: EventStartNode<VT>): [EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT>, EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>];
        static insert<VT extends EventValueESType>(node: EventStartNode<VT>, tarPrev: EventStartNode<VT>): [EventNodeLike<NodeType.HEAD, VT> | EventStartNode<VT>, EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>];
        /**
         *
         * @param node
         * @returns the next node if it is a tailer, otherwise the next start node
         */
        static nextStartOfStart<VT extends EventValueESType>(node: EventStartNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
        /**
         *
         * @param node
         * @returns itself if node is a tailer, otherwise the next start node
         */
        static nextStartOfEnd<VT extends EventValueESType>(node: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>): EventNodeLike<NodeType.TAIL, VT> | EventStartNode<VT>;
        static previousStartOfStart<VT extends EventValueESType>(node: EventStartNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
        /**
         * It does not return the start node which form an event with it.
         * @param node
         * @returns
         */
        static secondPreviousStartOfEnd<VT extends EventValueESType>(node: EventEndNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
        static nextStartInJumpArray<VT extends EventValueESType>(node: EventStartNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
        /**
         * 获得一对背靠背的节点。不适用于第一个StartNode
         * @param node
         * @returns
         */
        static getEndStart<VT extends EventValueESType>(node: EventStartNode<VT> | EventEndNode<VT>): [EventEndNode<VT>, EventStartNode<VT>];
        static getStartEnd<VT extends EventValueESType>(node: EventStartNode<VT> | EventEndNode<VT>): [EventStartNode<VT>, EventEndNode<VT>];
        static setToNewOrderedArray<VT extends EventValueESType>(dest: TimeT, set: Set<EventStartNode<VT>>): [EventStartNode<VT>[], EventStartNode<VT>[]];
        static belongToSequence(nodes: Set<EventStartNode>, sequence: EventNodeSequence): boolean;
        /**
         * 检验这些节点对是不是连续的
         * 如果不是不能封装为模板缓动
         * @param nodes 有序开始节点数组，必须都是带结束节点的（背靠背）（第一个除外）
         * @returns
         */
        static isContinuous(nodes: EventStartNode[]): boolean;
    }
    export class EventStartNode<VT extends EventValueESType = number> extends EventNode<VT> {
        next: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
        previous: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
        macroTime: EventMacroTime | null;
        /**
         * 对于速度事件，从0时刻到此节点的总积分
         */
        floorPosition: number;
        constructor(time: TimeT, value: VT);
        parentSeq: EventNodeSequence<VT>;
        /**
         * 因为是RPE和KPA共用的方法所以easingType可以为字符串
         * @returns
         */
        dump(): EventDataKPA2<VT>;
        dumpAsFinal(): FinalEventStartNodeDataKPA2<VT>;
        /** 导出为KPA3的首节点（时间固定为`[0,0,1]`，不写时间） */
        dumpAsHead(): EventNodeHeadDataKPA3<VT>;
        getValueAt(seconds: number, timeCalculator: TimeCalculator): VT;
        getValueAt(beats: number): VT;
        getSpeedValueAt(this: EventStartNode<number>, beats: number): number;
        /**
         * 积分获取位移
         */
        getLocalFloorPos(this: EventStartNode<number>, beats: number, timeCalculator: TimeCalculator): number;
        getFullLocalFloorPos(this: EventStartNode<number>, timeCalculator: TimeCalculator): number;
        isFirstStart(): boolean;
        isLastStart(): boolean;
        isSpeed(): boolean;
        clone(offset?: TimeT): EventStartNode<VT>;
        clonePair(offset: TimeT): EventStartNode<VT>;
    }
    export type NonLastStartNode<VT extends EventValueESType> = EventStartNode<VT> & {
        next: EventEndNode<VT>;
    };
    export class EventEndNode<VT extends EventValueESType = number> extends EventNode<VT> {
        next: EventStartNode<VT>;
        previous: EventStartNode<VT>;
        get parentSeq(): EventNodeSequence<VT>;
        set parentSeq(_parent: EventNodeSequence<VT>);
        constructor(time: TimeT, value: VT);
        getValueAt(beats: number): VT;
        clone(offset?: TimeT): EventEndNode<VT>;
    }
    export enum Monotonicity {
        increasing = 0,
        decreasing = 1,
        swinging = 2
    }
    /**
     * 为一个链表结构。会有一个数组进行快跳。
     * is the list of event nodes, but not purely start nodes.
     *
     * 结构如下：Header -> (StartNode -> [EndNode) -> (StartNode] -> [EndNode) -> ... -> StartNode] -> Tailer.
     * The structure is like this: Header -> (StartNode -> [EndNode) -> (StartNode] -> [EndNode) -> ... -> StartNode] -> Tailer.
     *
     * 用括号标出的两个节点是一个事件，用方括号标出的两个节点是同一时间点的节点。
     * The each 2 nodes marked by parentheses is an event; the each 2 nodes marked by brackets have the same time.
     *
     * 注意尾节点之前的节点不是一个结束节点，而是一个开始节点，其缓动无效。
     * Note that the node before the tailer is not an end node, but a start node whose easing is meaningless.
     *
     * 就是说最后一个节点后取值，显然会取得这个节点的值，与缓动无关。
     * (i. e. the value after the last event node is its value, not subject to easing, obviously.)
     *
     * 如果尾之前的节点是一个结束节点，那么取值会返回undefined，这是不期望的。
     * If so, the value after that will be undefined, which is not expected.
     * ("so" refers to the assumption that the node before the tailer is an end node)
     *
     * 和NNList和NNNList一样，有跳数组以加速随机读取。
     * Like NNList and NNNList, it has a jump array to speed up random reading.
     *
     * 插入或删除节点时，需要更新跳数组。
     * Remember to update the jump array when inserting or deleting nodes.
     */
    export class EventNodeSequence<VT extends EventValueESType = number> {
        type: EventType;
        effectiveBeats: number;
        /**
         * @deprecated 谱面属性未实装，以后有必要的时候会添加为其赋值的逻辑
         */
        chart: Chart;
        /** 标识名默认遵循`#${lineid}.${layerid}.${typename}`格式
         * id follows the format `#${lineid}.${layerid}.${typename}` by default
         */
        id: string;
        head: EventNodeLike<NodeType.HEAD, VT>;
        tail: EventNodeLike<NodeType.TAIL, VT>;
        jump?: JumpArray<AnyEN<VT>>;
        listLength: number;
        /** 一定是二的幂，避免浮点误差 */
        jumpAverageBeats: number;
        /**
         * 用于速度事件优化
         */
        monotonicity: Monotonicity;
        /**
         * 使用了该序列的判定线，当前仅用于速度事件对fp的更新
         */
        consumerLines: Set<JudgeLine>;
        constructor(type: EventType, effectiveBeats: number);
        /**
         * 获取指定事件类型的事件默认值。
         * Get the default value of the specified event type.
         *
         * 对于文字事件，默认值为空字符串。
         *
         * 对于缩放事件，默认值为1.0。
         *
         * 对于颜色事件，默认值为黑色（[0, 0, 0]）。
         *
         * 对于速度事件，默认值为10（1200像素/秒）。
         *
         * 对于一般数值事件，默认值为0。
         *
         * @param type 事件类型
         * @param emptyEvents 是否取「空事件列表」的值（RPE里很常见的 `xxxEvents: []`）。
         * 这类序列只代表“这一层什么都没写”、不贡献任何值：速度事件层按层叠加，
         * 空层贡献 0，而不是新建速度序列时的初值 10（1x）；其它类型的空层和默认值相同。
         */
        static getDefaultValueFromEventType(type: EventType, emptyEvents?: boolean): 1 | 0 | number[] | 10 | "";
        /**
         * 从RPEJSON数据创建一个事件序列。
         *
         * KPAJSON 1.x也会使用此接口
         * @param type 事件类型（不是数值类型，也不是数值ECMAScript类型）
         * @param data 事件数据的数组
         * @param chart
         * @param pos 当前事件序列应当具有什么ID（用于报错和警告，外部调用可以写空字符串）
         * @param endValue 结束值（RPEJSON没有）
         * @returns
         */
        static fromRPEJSON<T extends EventType, VT extends EventValueESType = number>(type: T, data: EventDataRPELike<VT>[], chart: Chart, pos: string, endValue?: VT): EventNodeSequence<VT>;
        /**
         * 从KPAJSON 2.x数据创建一个事件序列。
         * @param type 事件类型（不是数值类型，也不是数值ECMAScript类型）
         * @param data 事件数据的数组
         * @param chart
         * @param pos 当前事件序列应当具有什么ID（用于报错和警告）
         * @param finalNodeData 最终节点数据
         * @returns
         */
        static fromKPA2JSON<T extends EventType, VT extends EventValueESType = number>(type: T, data: EventDataKPA2<VT>[], chart: Chart, pos: string, finalNodeData: FinalEventStartNodeDataKPA2<VT>): EventNodeSequence<VT>;
        /**
         * 从KPA3的事件序列数据创建事件序列（3.0.0起）
         *
         * 新结构是「首节点 + 一串节点对」：每对里的结束节点与开始节点**共用同一时间**，
         * 所以整条链**天然稠密**，不可能再出现`EVENT_NODE_NOT_DENSE`那种段间空隙。
         * 节点对之间时间倒挂仍然会warn。
         *
         * @param type 事件类型（不是数值类型，也不是数值ECMAScript类型）
         * @param data 序列数据（首节点 + 节点对）
         * @param chart
         * @param pos 当前事件序列应当具有什么ID（用于报错和警告）
         * @returns
         */
        static fromKPA3JSON<T extends EventType, VT extends EventValueESType = number>(type: T, data: EventNodeSequenceDataKPA3<VT>, chart: Chart, pos: string): EventNodeSequence<VT>;
        /**
         * 生成一个新的事件节点序列，仅拥有一个节点。
         * 需要分配ID！！！！！！
         * @param type
         * @param effectiveBeats
         * @returns
         */
        static newSeq<T extends EventType>(type: T, effectiveBeats: number): EventNodeSequence<ValueTypeOfEventType<T>>;
        initJump(): void;
        updateJump(from: ENOrHead<VT>, to: ENOrTail<VT>): void;
        getNodeAt(beats: number, usePrev?: boolean): EventStartNode<VT>;
        getValueAt(beats: number, usePrev?: boolean): VT;
        getValueAtBySecs(beats: number, seconds: number, timeCalculator: TimeCalculator, usePrev?: boolean): VT;
        getFloorPositionAt(this: EventNodeSequence<number>, beats: number, timeCalculator: TimeCalculator): number;
        /**
         * 更新某个速度节点之后的FP
         *
         * 注意，修改节点并不会影响它的FP，而是它后面的所有节点的FP，节点存的是它所在位置的FP，节点在事件头部
         * @param this
         * @param node
         * @param tc
         *
         * @example
         * node.value += 1;
         * (node.parentSequence as SpeedENS).updateFloorPositionAfter(node, tc);
         */
        updateFloorPositionAfter(this: SpeedENS, node: EventStartNode, tc: TimeCalculator): void;
        /**
         * 导出为KPA3的事件序列数据
         *
         * 首节点单独存一份（时间固定`[0,0,1]`），剩下的节点**每两个一组**：
         * 同一时刻的结束节点接下一个开始节点。结构上强制稠密。
         */
        dump(): EventNodeSequenceDataKPA3<VT>;
        getNodesFromOneAndRangeRight(node: EventStartNode<VT>, rangeRight: TimeT): EventStartNode<VT>[];
        getNodesAfterOne(node: EventStartNode<VT>): EventStartNode<VT>[];
        /**
         * 将多个事件层上的数值性事件节点序列合为一个
         *
         * 目前仅用于速度序列，因为就他是线性的（
         *
         * 会创建新序列
         * @param sequences
         * @throws {KPAError<ERROR_IDS.NEEDS_AT_LEAST_ONE_ENS>}
         */
        static mergeSequences(sequences: EventNodeSequence[]): EventNodeSequence<number>;
        checkErrors(): void;
        hasReferenceTo(this: EventNodeSequence<number>, seq: EventNodeSequence<number>): true | undefined;
    }
    export type SpeedENS = EventNodeSequence<number> & {
        type: EventType.speed;
    };
}
declare module "env" {
    import { type TimeT, type EventValueType } from "chartTypes";
    import { EventNode } from "event";
    export enum ERROR_IDS {
        UI_OCCUPIED = 272,
        SEQUENCE_NAME_OCCUPIED = 1552,
        SEQUENCE_NODE_TIME_OCCUPIED = 1553,
        INVALID_EVENT_NODE_SEQUENCE_TYPE = 1568,
        EVENT_NODE_TIME_NOT_INCREMENTAL = 1569,
        EVENT_NODE_NOT_DENSE = 1570,
        EVENT_NODE_SEQUENCE_NOT_FOUND = 1571,
        INVALID_EVENT_DATA_SHAPE = 1572,
        PARENT_SEQUENCE_NOT_FOUND = 1585,
        NEEDS_AT_LEAST_ONE_ENS = 1586,
        SEQUENCE_TYPE_NOT_CONSISTENT = 1587,
        EXPECTED_TYPED_ENS = 1600,
        CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR = 2096,
        CANNOT_INSERT_BEFORE_HEAD = 2097,
        CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE = 2098,
        CANNOT_INTERPOLATE_TAILING_START_NODE = 2099,
        INVALID_EASING_ID = 2592,
        CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS = 2593,
        CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS = 2594,
        UNIMPLEMENTED_TEMPLATE_EASING = 2595,
        MUST_INTERPOLATE_TEMPLATE_EASING = 2608,
        NODES_NOT_CONTINUOUS = 2609,
        NODES_NOT_BELONG_TO_SAME_SEQUENCE = 2610,
        NODES_HAS_ZERO_DELTA = 2611,
        TEMPLATE_EASING_CIRCULAR_REFERENCE = 2612,
        EASING_DELTA_CANNOT_BE_ZERO = 2613,
        CANNOT_DIVIDE_EXPRESSION_EVALUATOR = 2352,
        MISSING_MACRO_EVALUATOR_KEY = 2336,
        MACRO_EVALUATOR_NOT_FOUND = 2337,
        INVALID_NOTE_PROP_TYPE = 2880,
        HOLD_HAS_NO_DURATION = 2848,
        SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET = 2849,
        INVALID_NOTE_DATA_SHAPE = 2850,
        INVALID_TIME_TUPLE = 3104,
        TIME_MACRO_NOT_FOUND = 3360,
        VALUE_MACRO_NOT_FOUND = 3361,
        NOTE_MACRO_NOT_FOUND = 3362,
        UNKNOWN_MACRO_EXPRESSION = 3362,
        JAVASCRIPT_SYNTAX_ERROR = 3363,
        PROTO_PRESENT_IN_NONPARAMETRIC = 3376,
        PARAMETRIC_MACRO_REQUIRES_PROTO_KEY = 3364,
        MACRO_NOT_PARAMETRIC = 3365,
        INVALID_EFFECT_LIST = 3616,
        INVALID_EFFECT = 3617,
        INVALID_EFFECT_TIME = 3618,
        EFFECT_END_NOT_AFTER_START = 3619,
        INVALID_EFFECT_SHADER = 3620,
        INVALID_EFFECT_VARS = 3621,
        INVALID_EFFECT_ANIM_VAR = 3622,
        INVALID_EFFECT_ANIM_VAR_EASING = 3623,
        EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL = 3624,
        EFFECT_ANIM_VAR_OUT_OF_RANGE = 3625,
        INVALID_EFFECT_GLOBAL = 3626,
        INVALID_EFFECT_TARGET_RANGE = 3627,
        SHADER_CONFLICT = 3628,
        EFFECT_NOT_FOUND = 3632,
        EFFECT_VAR_NOT_FOUND = 3633,
        EFFECT_TIME_OVERLAP = 3634,
        /** 特效/视频引用了不存在的动画变量序列ID */
        ANIM_VAR_SEQUENCE_NOT_FOUND = 3635,
        /** 视频路径为空串。Phira/PZP 里没有"空视频"这种语义，空 path 就是脏数据 */
        VIDEO_PATH_EMPTY = 4128,
        INVALID_NOISE_AREA_LIST = 4384,
        INVALID_NOISE_AREA = 4385,
        UNSUPPORTED_NOISE_AREA_FORMAT = 4386,
        AMBIGUOUS_NOISE_AREA_RECT = 4387,
        INVALID_NOISE_AREA_TIME = 4388,
        INVALID_NOISE_AREA_INTERVALS = 4389,
        INVALID_NOISE_AREA_TRACK = 4390,
        INVALID_NOISE_AREA_SHAPE = 4391,
        NOISE_AREA_EXPORT_LIMIT = 4400,
        NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE = 4401
    }
    export const ERRORS: {
        UI_OCCUPIED: (name: string) => string;
        SEQUENCE_NAME_OCCUPIED: (name: string) => string;
        SEQUENCE_NODE_TIME_OCCUPIED: (time: TimeT, id: string) => string;
        INVALID_EVENT_NODE_SEQUENCE_TYPE: (type: any) => string;
        EXPECTED_TYPED_ENS: (typeStr: keyof typeof EventValueType, id: string, value: unknown) => string;
        EVENT_NODE_TIME_NOT_INCREMENTAL: (pos: string) => string;
        PARENT_SEQUENCE_NOT_FOUND: (nodeTime: TimeT) => string;
        NEEDS_AT_LEAST_ONE_ENS: () => string;
        SEQUENCE_TYPE_NOT_CONSISTENT: (typeStr: string, but: string) => string;
        CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR: () => string;
        CANNOT_INSERT_BEFORE_HEAD: () => string;
        CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE: () => string;
        CANNOT_INTERPOLATE_TAILING_START_NODE: () => string;
        INVALID_EASING_ID: (id: string) => string;
        CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS: (temEasName: string) => string;
        CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS: (temEasName: string) => string;
        MUST_INTERPOLATE_TEMPLATE_EASING: () => string;
        NODES_NOT_CONTINUOUS: () => string;
        NODES_NOT_BELONG_TO_SAME_SEQUENCE: () => string;
        NODES_HAS_ZERO_DELTA: () => string;
        INVALID_NOTE_PROP_TYPE: (prop: string, value: any, type: any) => string;
        INVALID_TIME_TUPLE: (tuple: any) => string;
        CANNOT_DIVIDE_EXPRESSION_EVALUATOR: (id: string) => string;
        UNIMPLEMENTED_TEMPLATE_EASING: (temEasName: string) => string;
        MISSING_MACRO_EVALUATOR_KEY: (pos: string) => string;
        MACRO_EVALUATOR_NOT_FOUND: (evaluatorId: string, pos: string) => string;
        TIME_MACRO_NOT_FOUND: (macroId: string, pos: string) => string;
        VALUE_MACRO_NOT_FOUND: (macroId: string, pos: string) => string;
        NOTE_MACRO_NOT_FOUND: (macroId: string, pos: string) => string;
        UNKNOWN_MACRO_EXPRESSION: (expression: string, macroId: string) => string;
        PROTO_PRESENT_IN_NONPARAMETRIC: (macroId: string) => string;
        JAVASCRIPT_SYNTAX_ERROR: (error: Error, macroId: string) => string;
        PARAMETRIC_MACRO_REQUIRES_PROTO_KEY: (pos: any) => string;
        MACRO_NOT_PARAMETRIC: (macroId: string, pos: any) => string;
        EVENT_NODE_SEQUENCE_NOT_FOUND: (id: string, pos: string) => string;
        EVENT_NODE_NOT_DENSE: (pos: string) => string;
        HOLD_HAS_NO_DURATION: () => string;
        TEMPLATE_EASING_CIRCULAR_REFERENCE: (temEasName: string) => string;
        EASING_DELTA_CANNOT_BE_ZERO: (seqName: string, time: TimeT) => string;
        SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET: () => string;
        INVALID_EFFECT_LIST: (pos: string, value: unknown) => string;
        INVALID_EFFECT: (pos: string, value: unknown) => string;
        INVALID_EFFECT_TIME: (pos: string, value: unknown) => string;
        EFFECT_END_NOT_AFTER_START: (pos: string, start: TimeT, end: TimeT) => string;
        INVALID_EFFECT_SHADER: (pos: string, value: unknown) => string;
        INVALID_EFFECT_VARS: (pos: string, value: unknown) => string;
        INVALID_EFFECT_ANIM_VAR: (pos: string, value: unknown) => string;
        INVALID_EFFECT_ANIM_VAR_EASING: (pos: string, easingType: unknown) => string;
        EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL: (pos: string) => string;
        EFFECT_ANIM_VAR_OUT_OF_RANGE: (pos: string) => string;
        INVALID_EFFECT_GLOBAL: (pos: string, value: unknown) => string;
        INVALID_EFFECT_TARGET_RANGE: (pos: string, value: unknown) => string;
        SHADER_CONFLICT: (pos: string, a: string, b: string) => string;
        EFFECT_NOT_FOUND: (pos: string) => string;
        EFFECT_VAR_NOT_FOUND: (name: string, pos: string) => string;
        EFFECT_TIME_OVERLAP: (id: string, time: TimeT) => string;
        ANIM_VAR_SEQUENCE_NOT_FOUND: (id: string, pos: string) => string;
        VIDEO_PATH_EMPTY: (pos: string) => string;
        INVALID_NOTE_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) => string;
        INVALID_EVENT_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) => string;
        INVALID_NOISE_AREA_LIST: (pos: string, value: unknown) => string;
        INVALID_NOISE_AREA: (pos: string, value: unknown) => string;
        UNSUPPORTED_NOISE_AREA_FORMAT: (pos: string) => string;
        AMBIGUOUS_NOISE_AREA_RECT: (pos: string) => string;
        INVALID_NOISE_AREA_TIME: (pos: string, field: string, value: unknown) => string;
        INVALID_NOISE_AREA_INTERVALS: (pos: string, value: unknown) => string;
        INVALID_NOISE_AREA_TRACK: (pos: string, field: string) => string;
        INVALID_NOISE_AREA_SHAPE: (pos: string, value: unknown) => string;
        NOISE_AREA_EXPORT_LIMIT: (pos: string, strips: number, events: number, maxStrips: number, maxEvents: number) => string;
        NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE: (pos: string) => string;
    };
    type GetEnumKey<TEnum extends Record<string, any>, TValue extends TEnum[keyof TEnum]> = {
        [K in keyof TEnum]: TEnum[K] extends TValue ? K : never;
    }[keyof TEnum];
    type ERROR_NAMES = keyof typeof ERROR_IDS;
    interface ErrorMap extends Record<ERROR_NAMES, Array<any>> {
        EVENT_NODE_NOT_DENSE: [EventNode<any>];
        EVENT_NODE_TIME_NOT_INCREMENTAL: [EventNode<any>];
        /** 位置、字段名、期望形状、实际值 */
        INVALID_NOTE_DATA_SHAPE: [string, string, string, string];
        INVALID_EVENT_DATA_SHAPE: [string, string, string, string];
    }
    type ArgsOf<ET extends ERROR_IDS> = GetEnumKey<typeof ERROR_IDS, ET> extends keyof ErrorMap ? ErrorMap[GetEnumKey<typeof ERROR_IDS, ET>] : [];
    export class KPAError<ET extends ERROR_IDS> extends Error {
        id: ET;
        fixed: boolean;
        args: ArgsOf<ET>;
        constructor(message: string, id: ET);
        /**
         * 对于解析谱面等场景，有时可能需要找出全部的错误，不宜直接抛出错误中断代码执行
         *
         * 此时可以调用该方法，该方法会输出错误并把它保存到KPAError的一个`buffer`静态属性下。
         */
        warn(...args: ArgsOf<ET>): void;
        fix(...args: ArgsOf<ET>): void;
        static buffer: KPAError<ERROR_IDS>[];
        static flush(): void;
    }
    export const err: { [key in keyof typeof ERRORS]: (...args: Parameters<(typeof ERRORS)[key]>) => KPAError<(typeof ERROR_IDS)[key]>; };
    const _default: {
        DEFAULT_TEMPLATE_LENGTH: number;
        BEZIER_INTERPOLATION_DENSITY: number;
        NNLIST_Y_OFFSET_HALF_SPAN: number;
        JUMPARRAY_MIN_LENGTH: number;
        JUMPARRAY_MAX_LENGTH: number;
        JUMPARRAY_MINOR_SCALE_COUNT: number;
        ERROR_IDS: typeof ERROR_IDS;
        err: {
            UI_OCCUPIED: (name: string) => KPAError<ERROR_IDS.UI_OCCUPIED>;
            SEQUENCE_NAME_OCCUPIED: (name: string) => KPAError<ERROR_IDS.SEQUENCE_NAME_OCCUPIED>;
            SEQUENCE_NODE_TIME_OCCUPIED: (time: TimeT, id: string) => KPAError<ERROR_IDS.SEQUENCE_NODE_TIME_OCCUPIED>;
            INVALID_EVENT_NODE_SEQUENCE_TYPE: (type: any) => KPAError<ERROR_IDS.INVALID_EVENT_NODE_SEQUENCE_TYPE>;
            EXPECTED_TYPED_ENS: (typeStr: "text" | "color" | "numeric" | "vector", id: string, value: unknown) => KPAError<ERROR_IDS.EXPECTED_TYPED_ENS>;
            EVENT_NODE_TIME_NOT_INCREMENTAL: (pos: string) => KPAError<ERROR_IDS.EVENT_NODE_TIME_NOT_INCREMENTAL>;
            PARENT_SEQUENCE_NOT_FOUND: (nodeTime: TimeT) => KPAError<ERROR_IDS.PARENT_SEQUENCE_NOT_FOUND>;
            NEEDS_AT_LEAST_ONE_ENS: () => KPAError<ERROR_IDS.NEEDS_AT_LEAST_ONE_ENS>;
            SEQUENCE_TYPE_NOT_CONSISTENT: (typeStr: string, but: string) => KPAError<ERROR_IDS.SEQUENCE_TYPE_NOT_CONSISTENT>;
            CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR: () => KPAError<ERROR_IDS.CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR>;
            CANNOT_INSERT_BEFORE_HEAD: () => KPAError<ERROR_IDS.CANNOT_INSERT_BEFORE_HEAD>;
            CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE: () => KPAError<ERROR_IDS.CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE>;
            CANNOT_INTERPOLATE_TAILING_START_NODE: () => KPAError<ERROR_IDS.CANNOT_INTERPOLATE_TAILING_START_NODE>;
            INVALID_EASING_ID: (id: string) => KPAError<ERROR_IDS.INVALID_EASING_ID>;
            CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS: (temEasName: string) => KPAError<ERROR_IDS.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS>;
            CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS: (temEasName: string) => KPAError<ERROR_IDS.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS>;
            MUST_INTERPOLATE_TEMPLATE_EASING: () => KPAError<ERROR_IDS.MUST_INTERPOLATE_TEMPLATE_EASING>;
            NODES_NOT_CONTINUOUS: () => KPAError<ERROR_IDS.NODES_NOT_CONTINUOUS>;
            NODES_NOT_BELONG_TO_SAME_SEQUENCE: () => KPAError<ERROR_IDS.NODES_NOT_BELONG_TO_SAME_SEQUENCE>;
            NODES_HAS_ZERO_DELTA: () => KPAError<ERROR_IDS.NODES_HAS_ZERO_DELTA>;
            INVALID_NOTE_PROP_TYPE: (prop: string, value: any, type: any) => KPAError<ERROR_IDS.INVALID_NOTE_PROP_TYPE>;
            INVALID_TIME_TUPLE: (tuple: any) => KPAError<ERROR_IDS.INVALID_TIME_TUPLE>;
            CANNOT_DIVIDE_EXPRESSION_EVALUATOR: (id: string) => KPAError<ERROR_IDS.CANNOT_DIVIDE_EXPRESSION_EVALUATOR>;
            UNIMPLEMENTED_TEMPLATE_EASING: (temEasName: string) => KPAError<ERROR_IDS.UNIMPLEMENTED_TEMPLATE_EASING>;
            MISSING_MACRO_EVALUATOR_KEY: (pos: string) => KPAError<ERROR_IDS.MISSING_MACRO_EVALUATOR_KEY>;
            MACRO_EVALUATOR_NOT_FOUND: (evaluatorId: string, pos: string) => KPAError<ERROR_IDS.MACRO_EVALUATOR_NOT_FOUND>;
            TIME_MACRO_NOT_FOUND: (macroId: string, pos: string) => KPAError<ERROR_IDS.TIME_MACRO_NOT_FOUND>;
            VALUE_MACRO_NOT_FOUND: (macroId: string, pos: string) => KPAError<ERROR_IDS.VALUE_MACRO_NOT_FOUND>;
            NOTE_MACRO_NOT_FOUND: (macroId: string, pos: string) => KPAError<ERROR_IDS.NOTE_MACRO_NOT_FOUND>;
            UNKNOWN_MACRO_EXPRESSION: (expression: string, macroId: string) => KPAError<ERROR_IDS.NOTE_MACRO_NOT_FOUND>;
            PROTO_PRESENT_IN_NONPARAMETRIC: (macroId: string) => KPAError<ERROR_IDS.PROTO_PRESENT_IN_NONPARAMETRIC>;
            JAVASCRIPT_SYNTAX_ERROR: (error: Error, macroId: string) => KPAError<ERROR_IDS.JAVASCRIPT_SYNTAX_ERROR>;
            PARAMETRIC_MACRO_REQUIRES_PROTO_KEY: (pos: any) => KPAError<ERROR_IDS.PARAMETRIC_MACRO_REQUIRES_PROTO_KEY>;
            MACRO_NOT_PARAMETRIC: (macroId: string, pos: any) => KPAError<ERROR_IDS.MACRO_NOT_PARAMETRIC>;
            EVENT_NODE_SEQUENCE_NOT_FOUND: (id: string, pos: string) => KPAError<ERROR_IDS.EVENT_NODE_SEQUENCE_NOT_FOUND>;
            EVENT_NODE_NOT_DENSE: (pos: string) => KPAError<ERROR_IDS.EVENT_NODE_NOT_DENSE>;
            HOLD_HAS_NO_DURATION: () => KPAError<ERROR_IDS.HOLD_HAS_NO_DURATION>;
            TEMPLATE_EASING_CIRCULAR_REFERENCE: (temEasName: string) => KPAError<ERROR_IDS.TEMPLATE_EASING_CIRCULAR_REFERENCE>;
            EASING_DELTA_CANNOT_BE_ZERO: (seqName: string, time: TimeT) => KPAError<ERROR_IDS.EASING_DELTA_CANNOT_BE_ZERO>;
            SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET: () => KPAError<ERROR_IDS.SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET>;
            INVALID_EFFECT_LIST: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_LIST>;
            INVALID_EFFECT: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT>;
            INVALID_EFFECT_TIME: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_TIME>;
            EFFECT_END_NOT_AFTER_START: (pos: string, start: TimeT, end: TimeT) => KPAError<ERROR_IDS.EFFECT_END_NOT_AFTER_START>;
            INVALID_EFFECT_SHADER: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_SHADER>;
            INVALID_EFFECT_VARS: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_VARS>;
            INVALID_EFFECT_ANIM_VAR: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_ANIM_VAR>;
            INVALID_EFFECT_ANIM_VAR_EASING: (pos: string, easingType: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_ANIM_VAR_EASING>;
            EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL: (pos: string) => KPAError<ERROR_IDS.EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL>;
            EFFECT_ANIM_VAR_OUT_OF_RANGE: (pos: string) => KPAError<ERROR_IDS.EFFECT_ANIM_VAR_OUT_OF_RANGE>;
            INVALID_EFFECT_GLOBAL: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_GLOBAL>;
            INVALID_EFFECT_TARGET_RANGE: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_EFFECT_TARGET_RANGE>;
            SHADER_CONFLICT: (pos: string, a: string, b: string) => KPAError<ERROR_IDS.SHADER_CONFLICT>;
            EFFECT_NOT_FOUND: (pos: string) => KPAError<ERROR_IDS.EFFECT_NOT_FOUND>;
            EFFECT_VAR_NOT_FOUND: (name: string, pos: string) => KPAError<ERROR_IDS.EFFECT_VAR_NOT_FOUND>;
            EFFECT_TIME_OVERLAP: (id: string, time: TimeT) => KPAError<ERROR_IDS.EFFECT_TIME_OVERLAP>;
            ANIM_VAR_SEQUENCE_NOT_FOUND: (id: string, pos: string) => KPAError<ERROR_IDS.ANIM_VAR_SEQUENCE_NOT_FOUND>;
            VIDEO_PATH_EMPTY: (pos: string) => KPAError<ERROR_IDS.VIDEO_PATH_EMPTY>;
            INVALID_NOTE_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) => KPAError<ERROR_IDS.INVALID_NOTE_DATA_SHAPE>;
            INVALID_EVENT_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) => KPAError<ERROR_IDS.INVALID_EVENT_DATA_SHAPE>;
            INVALID_NOISE_AREA_LIST: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_NOISE_AREA_LIST>;
            INVALID_NOISE_AREA: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_NOISE_AREA>;
            UNSUPPORTED_NOISE_AREA_FORMAT: (pos: string) => KPAError<ERROR_IDS.UNSUPPORTED_NOISE_AREA_FORMAT>;
            AMBIGUOUS_NOISE_AREA_RECT: (pos: string) => KPAError<ERROR_IDS.AMBIGUOUS_NOISE_AREA_RECT>;
            INVALID_NOISE_AREA_TIME: (pos: string, field: string, value: unknown) => KPAError<ERROR_IDS.INVALID_NOISE_AREA_TIME>;
            INVALID_NOISE_AREA_INTERVALS: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_NOISE_AREA_INTERVALS>;
            INVALID_NOISE_AREA_TRACK: (pos: string, field: string) => KPAError<ERROR_IDS.INVALID_NOISE_AREA_TRACK>;
            INVALID_NOISE_AREA_SHAPE: (pos: string, value: unknown) => KPAError<ERROR_IDS.INVALID_NOISE_AREA_SHAPE>;
            NOISE_AREA_EXPORT_LIMIT: (pos: string, strips: number, events: number, maxStrips: number, maxEvents: number) => KPAError<ERROR_IDS.NOISE_AREA_EXPORT_LIMIT>;
            NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE: (pos: string) => KPAError<ERROR_IDS.NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE>;
        };
        freeze(): void;
    };
    export default _default;
}
declare module "time" {
    import { TimeT } from "chartTypes";
    /**
     * @static @final
     */
    export default class TC {
        private constructor();
        static toBeats(beaT: TimeT): number;
        static getDelta(beaT1: TimeT, beaT2: TimeT): number;
        /**
         * @returns beaT1 == beaT2
         */
        static eq(beaT1: TimeT, beaT2: TimeT): boolean;
        /** @returns beaT1 > beaT2 */
        static gt(beaT1: TimeT, beaT2: TimeT): boolean;
        /** @returns beaT1 < beaT2 */
        static lt(beaT1: TimeT, beaT2: TimeT): boolean;
        static cmp(beaT1: TimeT, beaT2: TimeT): number;
        /** @returns beaT1 != beaT2 */
        static ne(beaT1: TimeT, beaT2: TimeT): boolean;
        /**
         * @returns beaT1 + beaT2
         */
        static add(beaT1: TimeT, beaT2: TimeT): TimeT;
        /**
         * @returns beaT1 - beaT2
         */
        static sub(beaT1: TimeT, beaT2: TimeT): TimeT;
        /**
         * @returns Ratio(a 2-number tuple) = beaT1 / beaT2
         */
        static div(beaT1: TimeT, beaT2: TimeT): [number, number];
        /**
         * @returns beaT1 * [numerator, denominator]
         */
        static mul(beaT: TimeT, ratio: [number, number]): TimeT;
        /**
         * 原地规范化时间元组，但仍然返回这个元组，方便使用
         * validate TimeT in place
         * @param beaT
         */
        static validateIp(beaT: TimeT): TimeT;
        /**
         * 相加并约简
         */
        static vadd(beaT1: TimeT, beaT2: TimeT): TimeT;
        /**
         * 相减并约简
         */
        static vsub(beaT1: TimeT, beaT2: TimeT): TimeT;
        /**
         * 相乘并约简
         */
        static vmul(beaT: TimeT, ratio: [number, number]): TimeT;
        static gcd(a: number, b: number): number;
    }
}
declare module "operation/basic" {
    import { Chart } from "chart";
    export type OpEventType = "do" | "beforedo" | "undo" | "redo" | "error" | "needsupdate" | "maxcombochanged" | "noundo" | "noredo" | "firstmodified" | "needsreflow";
    interface DirectlyInstaciableEventMap {
        "noundo": OpEvent;
        "noredo": OpEvent;
        "firstmodified": OpEvent;
    }
    type CheckFinalOverrides<T> = {
        [K in keyof T]: K extends keyof OpEventMap ? T[K] extends OpEventMap[K] ? T[K] : never : T[K];
    };
    interface OpEventMap extends CheckFinalOverrides<DirectlyInstaciableEventMap> {
        "error": OperationErrorEvent;
        "maxcombochanged": MaxComboChangeEvent;
        "undo": OperationEvent;
        "redo": OperationEvent;
        "do": OperationEvent;
        "beforedo": OperationEvent;
        "needsupdate": OperationEvent;
        "needsreflow": NeedsReflowEvent;
    }
    /** 操作的执行方向：`do` 是正向执行（含首次执行与重做），`undo` 是撤销 */
    export type OperationDirection = "do" | "undo";
    /** 可以被 `onOperation` 监听的操作类 */
    export type OperationClass = new (...args: any[]) => Operation;
    /** `onOperation` 的监听器 */
    export type OperationListener<C extends OperationClass> = (operation: InstanceType<C>, direction: OperationDirection) => void;
    class OpEvent extends Event {
        protected constructor(type: OpEventType);
        /**
         * 如果这个类型没有对应子类应该用这个
         */
        static create(type: keyof DirectlyInstaciableEventMap): OpEvent;
    }
    export class NeedsReflowEvent extends OpEvent {
        condition: number;
        constructor(condition: number);
    }
    export class OperationEvent extends OpEvent {
        operation: Operation | undefined;
        /** 操作尚未构造出来时（如懒操作构造抛错）为undefined */
        constructor(t: "do" | "undo" | "redo" | "error" | "needsupdate" | "beforedo", operation: Operation | undefined);
    }
    export class OperationErrorEvent extends OperationEvent {
        error: Error;
        constructor(operation: Operation | undefined, error: Error);
    }
    export class MaxComboChangeEvent extends OpEvent {
        comboDelta: number;
        /**
         * @param comboDelta 带符号的增量。**已经应用到 `chart.maxCombo` 上了**，
         * 监听方只应据此刷新 UI，不要再加一遍
         */
        constructor(comboDelta: number);
    }
    export class OperationList extends EventTarget {
        readonly chart: Chart;
        operations: Operation[];
        undoneOperations: Operation[];
        /** 按操作类注册的监听器 */
        private readonly hooks;
        constructor(chart: Chart);
        /**
         * 监听某一类操作的执行与撤销
         *
         * 与 `addEventListener("do")` 不同，这里会**穿透**：
         * - {@linkcode ComplexOperation} 的子操作（如 `NoteSpeedChangeOperation` 里的
         *   `NotePropChangeOperation` / `NoteRemoveOperation` / `NoteAddOperation`）
         * - {@linkcode UnionOperation} / {@linkcode LazyOperation} 包装的操作
         *
         * 监听的是**类**，子类也会命中（`instanceof`）。被 {@linkcode Operation.rewrite}
         * 合并掉的变更同样会按 `do` 通知一次——那次变更确实生效了。
         *
         * ```ts
         * operations.onOperation(JudgeLinePropChangeOperation, (op, direction) => {
         *     if (direction === "do" && op.field === "texture") reload(op.value);
         * });
         * ```
         *
         * @since 3.0.0
         */
        onOperation<C extends OperationClass>(klass: C, listener: OperationListener<C>): void;
        /** 取消 `onOperation` 注册的监听器（同一个类 + 同一个函数） */
        offOperation<C extends OperationClass>(klass: C, listener: OperationListener<C>): void;
        /** 遍历操作树，给匹配的监听器发通知 */
        private notifyOperation;
        undo(): void;
        redo(): void;
        do(operation: Operation): void;
        tryDo(returnOperation: () => Operation): void;
        /**
         * 处理操作留下的标记
         *
         * `maxCombo` 也在这里维护：库自己应用增量（撤销时取负），之后派的
         * `maxcombochanged` 只是通知，监听方不要再加到 `chart.maxCombo` 上。
         */
        processFlags(operation: Operation, direction?: OperationDirection): void;
        clear(): void;
        addEventListener<T extends OpEventType>(type: T, listener: (event: OpEventMap[T]) => void, options?: boolean | AddEventListenerOptions): void;
    }
    /**
     * 所有可撤销操作的基类。
     *
     * 操作只记录"从什么变成了什么"，不关心何时被调用。`do` 与 `undo`
     * 必须严格互逆，且一次 `do` 之后紧跟一次 `undo` 应当让谱面回到原状。
     *
     * 编辑器通常不直接调用 `do` / `undo`，而是把操作推入
     * {@linkcode OperationList}，由其负责调用与事件通知。
     *
     * @example
     * ```ts
     * class ChartRenameOperation extends Operation {
     *     private original: string;
     *     constructor(private chart: Chart, public name: string) {
     *         super();
     *         this.original = chart.name;
     *     }
     *     do() { this.chart.name = this.name; }
     *     undo() { this.chart.name = this.original; }
     * }
     * ```
     */
    export abstract class Operation {
        ineffective: boolean;
        updatesEditor: boolean;
        reflows: number;
        /**
         * 此操作对谱面总物量产生了多少影响，正增负减。
         *
         * 如果操作自身无法评估，应返回NaN，导致全谱重新数清物量
         */
        comboDelta: number;
        /**
         * 是否已执行。
         *
         * 由 {@linkcode execute} / {@linkcode revert} 维护，子类不要手动改。
         */
        done: boolean;
        constructor();
        abstract do(chart: Chart): void;
        abstract undo(chart: Chart): void;
        rewrite(op: this, chart: Chart): boolean;
        /**
         * 执行，**幂等**：已经执行过就直接返回。
         *
         * `OperationList` 和 `ComplexOperation` 都走这里，保证同一个操作实例不会
         * 被 do 两次 —— 那会让"快照旧值"型的操作（构造时记 `originalValue`）
         * 第二次 do 时把原值覆盖成中间值，undo 就再也回不去了。
         */
        execute(chart: Chart): void;
        /** 撤销，**幂等**：没执行过就直接返回。 */
        revert(chart: Chart): void;
        /**
         * 在自己内部（含自己）查找操作，返回第一个让 `predicate` 为 `true` 的
         *
         * 找不到返回 `null`。默认只检查自己（没有内部操作）；容器操作重写它：
         * 先用 `predicate(this)` 测自己，再逐个询问子操作。
         */
        find(predicate: (operation: Operation) => boolean): Operation | null;
        toString(): string;
        static lazy<C extends new (...args: any[]) => any = typeof this>(this: C, ...args: ConstructorParameters<C>): LazyOperation<C>;
    }
    /**
     * 懒操作，实例化的时候不记录任何数据，do的时候才执行真正实例化
     * 防止连续的操作中状态改变导致的错误
     *
     * @example
     * ```ts
     * // 不要这样写：构造时就会读取 note 的当前状态
     * buffer.push(new NoteRemoveOperation(note));
     * // 而应这样写：真正 do 的时候才去读状态
     * buffer.push(NoteRemoveOperation.lazy(note));
     * ```
     */
    export class LazyOperation<C extends new (...args: any[]) => any> extends Operation {
        operationClass: C;
        args: ConstructorParameters<C>;
        operation: InstanceType<C> | null;
        constructor(operationClass: C, ...args: ConstructorParameters<C>);
        find(predicate: (operation: Operation) => boolean): Operation | null;
        /**
         * 实例化内部操作，**不执行**。
         *
         * 已经实例化过就复用（redo 时不该重新读当前状态 —— 那时候谱面已经被
         * undo 回退过，重新 new 一遍会拿到和第一次不同的快照）。
         */
        prepare(_chart?: Chart): InstanceType<C>;
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * C语言借来的概念
     *
     * 一个不确定类型的子操作
     *
     * 注意这个操作不懒，会在构造时就实例化子操作
     *
     * @example
     * ```ts
     * // 根据音符类型决定要不要顺带改 endTime，hold以外返回null表示无需子操作
     * new UnionOperation(() => {
     *     if (note.type !== NoteType.hold) {
     *         return new NotePropChangeOperation(note, "endTime", node.startTime);
     *     }
     *     return null;
     * });
     * ```
     */
    export class UnionOperation<T extends Operation | null> extends Operation {
        operation: T;
        constructor(matcher: () => T);
        find(predicate: (operation: Operation) => boolean): Operation | null;
        do(chart?: Chart): void;
        undo(chart?: Chart): void;
    }
    /**
     * 由若干子操作拼成的复合操作。
     *
     * `do` 按正序执行子操作，`undo` 按逆序回滚；`ineffective` 的子操作会被跳过。
     * 组合顺序决定了撤销的正确性，因此子操作之间有依赖时要先想清楚顺序。
     *
     * @example
     * ```ts
     * // 删除判定线：先移除，再把后面所有线的id依次前移
     * new JudgeLineDeleteOperation(chart, line);
     * //= ComplexOperation<[JudgeLineRemoveOperation, ...LazyOperation<...>[]]>
     * ```
     */
    export class ComplexOperation<T extends Operation[]> extends Operation {
        subOperations: T;
        length: number;
        constructor(...sub: T);
        find(predicate: (operation: Operation) => boolean): Operation | null;
        do(chart?: Chart): void;
        undo(chart?: Chart): void;
    }
    /**
     * 先 **prepare** 再执行的 `ComplexOperation`。
     *
     * `LazyOperation` 是"do 的时候才 new 出真操作"，而 new 本身就可能抛
     * （参数非法、目标已被删……）。普通 `ComplexOperation` 碰上这种子操作时，
     * 前面几个子操作已经落地、后面那个炸了 —— 没有回滚，谱面留在半截状态。
     *
     * 这个类在执行前先把所有 `LazyOperation` 实例化好，构造期的异常就会在
     * **任何副作用发生之前**暴露出来。
     *
     * @example
     * ```ts
     * new PreparedComplexOperation(
     *     new NoteRemoveOperation(note),
     *     NoteTimeChangeOperation.lazy(next, time),
     * );
     * ```
     */
    export class PreparedComplexOperation<T extends Operation[]> extends ComplexOperation<T> {
        /**
         * 把所有 `LazyOperation` 子操作实例化（不执行）。
         *
         * 非 Lazy 的子操作在构造时就已经实例化了，这里不碰。
         */
        prepare(chart?: Chart): void;
        do(chart?: Chart): void;
    }
    /**
     * 用户脚本执行时产生的一组操作。
     *
     * 脚本内容运行时才知道，但整批仍作为一条具名记录进撤销栈，
     * 避免显示成 `ComplexOperation`。
     *
     * @since 3.0.0
     */
    export class ScriptOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(ops: Operation[]);
    }
}
declare module "operation/event" {
    import type { Chart } from "chart";
    import { type EventValueESType, type TimeT } from "chartTypes";
    import { TemplateEasing, TemplateEasingLib } from "easing";
    import { Evaluator } from "evaluator";
    import { EventEndNode, EventStartNode, EventNodeSequence, EventNode, SpeedENS, NonLastStartNode, EventNodeLike } from "event";
    import { NodeType } from "util";
    import { ComplexOperation, LazyOperation, Operation, UnionOperation } from "operation/basic";
    /**
     * 移除一对节点（背靠背）
     *
     * 内部会连同左侧面对面的 EndNode 一起摘掉，等于删掉
     * `[上一时刻, 该节点时刻]` 这一段事件。首节点或已脱离序列的节点会静默失效。
     *
     * @example
     * ```ts
     * // 删掉 4 拍处的那个事件段
     * operations.do(new EventNodePairRemoveOperation(seq.getNodeAt(4)));
     * ```
     */
    export class EventNodePairRemoveOperation extends Operation {
        updatesEditor: boolean;
        endNode: EventEndNode<any>;
        startNode: EventStartNode<any>;
        sequence: EventNodeSequence<any>;
        originalPrev: EventStartNode<any>;
        updatesFP: boolean;
        constructor(node: EventStartNode<any>, updatesFP?: boolean);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 将一对孤立的节点对插入到一个开始节点之后的操作。
     *
     * 如果这个节点对的时刻与节点对的时刻相同，那么抛出错误。
     *
     * @example
     * ```ts
     * const start = new EventStartNode([4, 0, 1], 1);
     * const end = new EventEndNode([6, 0, 1], 2);
     * EventNode.connect(start, end);
     * // 插到 2 拍所在节点之后
     * operations.do(new EventNodePairInsertOperation.lazy(start, seq.getNodeAt(2)));
     * ```
     */
    export class EventNodePairInsertOperation<VT extends EventValueESType> extends Operation {
        updatesEditor: boolean;
        node: EventStartNode<VT>;
        tarPrev: EventStartNode<VT>;
        sequence: EventNodeSequence<VT>;
        originalValue: VT;
        value: VT;
        updatesFP: boolean;
        /**
         *
         * @param node 要插入的节点 the node to insert
         * @param targetPrevious 要插在谁后面 The node to insert after, accessed through `EventNodeSequence.getNodeAt(TC.toBeats(node))`
         */
        constructor(node: EventStartNode<VT>, targetPrevious: EventStartNode<VT>, updatesFP?: boolean);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 插入或覆盖：目标时刻已有事件就改值，否则插入新事件。
     *
     * 走哪条路由内部的 UnionOperation 在构造时决定，`overlapping` 为 true
     * 表示最终是"覆盖"。插入分支用懒操作包裹，避免构造器误判在连接孤立节点。
     *
     * @example
     * ```ts
     * // 4 拍处有事件就改值，没有就插入
     * operations.do(new EventNodePairInsertOrOverwriteOperation(node, seq.getNodeAt(4)));
     * ```
     */
    export class EventNodePairInsertOrOverwriteOperation<VT extends EventValueESType> extends UnionOperation<LazyOperation<typeof EventNodePairInsertOperation<VT>> | EventNodeValueChangeOperation<VT> | ComplexOperation<[
        EventNodeValueChangeOperation<VT>,
        EventNodeEvaluatorChangeOperation<VT>
    ]>> {
        overlapping: boolean;
        constructor(node: EventStartNode<VT>, targetPrevious: EventStartNode<VT>, updatesFP?: boolean);
    }
    /**
     * 自动定位插入点的插入操作。
     *
     * 与 {@linkcode EventNodePairInsertOperation} 的区别是不用自己算前一个节点，
     * 内部按节点时刻调用 `parentSeq.getNodeAt()` 去找。
     *
     * @example
     * ```ts
     * const node = new EventStartNode([4, 0, 1], 1.0);
     * operations.do(new EventNodePairAutoInsertOperation(node, seq));
     * ```
     */
    export class EventNodePairAutoInsertOperation<VT extends EventValueESType> extends EventNodePairInsertOperation<VT> {
        constructor(node: EventStartNode<VT>, parentSeq: EventNodeSequence<VT>, updatesFP?: boolean);
    }
    /**
     * 修改某个事件节点的值。
     *
     * 会自动重算速度序列的 floorPosition 与 BPM 缓存；节点已脱离序列时只改值。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeValueChangeOperation(startNode, 2.0));
     * ```
     */
    export class EventNodeValueChangeOperation<VT extends EventValueESType> extends Operation {
        updatesEditor: boolean;
        node: EventNode<VT>;
        value: VT;
        originalValue: VT;
        /**
         * 是否顺带重算 FP / BPM 缓存。
         *
         * 批量操作（{@linkcode MultiNodeAddOperation} 之类）会把它置 `false`：
         * 内部每一条都算一遍是白干，末尾统一算一次就够。
         */
        updatesFP: boolean;
        constructor(node: EventNode<VT>, val: VT, updatesFP?: boolean);
        do(chart: Chart): void;
        undo(chart: Chart): void;
        updateSpeedENS(chart: Chart, seq: SpeedENS): void;
        rewrite(operation: EventNodeValueChangeOperation<VT>, chart: Chart): boolean;
    }
    /**
     * 修改事件的发生时刻。
     *
     * 传入 StartNode 或 EndNode 都可以，内部会把它所属的一对背靠背节点整体
     * 搬到新时刻，并重新接好前后连接与跳数组。
     *
     * @example
     * ```ts
     * operations.do(new EventNodePairTimeChangeOperation(startNode, [4, 0, 1]));
     * ```
     */
    export class EventNodePairTimeChangeOperation extends Operation {
        updatesEditor: boolean;
        sequence: EventNodeSequence;
        /**
         * 这里两个node不是面对面，而是背靠背
         * i. e. EndNode -> StartNode
         */
        startNode: EventStartNode<any>;
        endNode: EventEndNode<any>;
        value: TimeT;
        originalValue: TimeT;
        originalPrevious: EventStartNode<any>;
        newPrevious: EventStartNode<any>;
        constructor(node: EventStartNode<any> | EventEndNode<any>, val: TimeT);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 批量平移多个节点对到新时刻（所有节点走同一个 delta）。
     *
     * 只支持**步调一致**的移动：拖动时选中的那批节点整体挪一格，不做任意重排。
     * 这样目标位置冲突只可能来自两种情况：
     *
     *   · 落点上站着的节点**也在本批里** —— 它会被一起移走，不算冲突；
     *   · 落点上站着**本批之外**的节点 —— 才是真重叠，`ineffective`。
     *
     * kritisk：校验照旧保留，只是把"同批节点"从冲突集合里排除。单个
     * {@linkcode EventNodePairTimeChangeOperation} 看不出这一点（它构造时不知道
     * 别处还有节点会被移走），所以批量场景用这个类。
     *
     * do() 里先把本批全摘、再逐个插回；这样同批节点互相不挡路，而非同批的
     * 真重叠已经在构造期被拦掉。节点对象原地重挂，选中集合 / 外部引用不变。
     */
    export class EventNodesBatchTimeChangeOperation extends Operation {
        updatesEditor: boolean;
        private sequence;
        private moves;
        constructor(nodes: EventStartNode<any>[], delta: TimeT);
        /** `reverse=true` 时按原时刻重建（undo） */
        private relink;
        /** 末尾统一重算一次 FP / BPM */
        private refresh;
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 一对「背靠背」节点一起改值和时刻。
     *
     * 背靠背 = 交界处的 `end` 和下一个 `start`（同一时刻贴身站着）。只改其中
     * 一项就会把这俩拉开，所以值和时刻都跟着走。
     *
     * 只收**一个**节点，另一个用 {@linkcode EventNode.getEndStart} 现取 ——
     * 调用方不需要自己维护"哪两个是一对"。
     *
     * 首节点（左边是 HEAD）没有背靠背的伙伴，`getEndStart` 会直接抛错；
     * 这种情况只改它自己并打一条警告，通常说明调用方的配对判断错了。
     *
     * 子操作包进 `ComplexOperation`：`ineffective` 的会被跳过（比如目标时刻上
     * 已经有节点），事务性由基类保证 —— 不要自己遍历调 `do()`。
     *
     * @example
     * ```ts
     * // 把 4 拍处那个交界点整体挪到 8 拍，值一起改成 2
     * operations.do(new EventNodePairChangeOperation(
     *     seq.getNodeAt(4), 2, [8, 0, 1]
     * ));
     * ```
     */
    export class EventNodePairChangeOperation<VT extends EventValueESType> extends ComplexOperation<Operation[]> {
        constructor(node: EventStartNode<VT> | EventEndNode<VT>, value: VT, time: TimeT);
        /**
         * 拖动每帧都会构造一条新的，把后续帧合并进第一条。
         *
         * `ComplexOperation` 本身不合并 —— 不覆写的话一次拖动会往撤销栈里塞
         * 几百条记录。
         */
        rewrite(next: this, chart: Chart): boolean;
    }
    /**
     * 替换事件节点的求值器（缓动 / 表达式）。
     *
     * 若序列本身是缓动序列、且新求值器用的是模板缓动，构造时会检查循环引用。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeEvaluatorChangeOperation(
     *     startNode, new NumericEasedEvaluator(easeInOutSine)
     * ));
     * ```
     */
    export class EventNodeEvaluatorChangeOperation<VT extends EventValueESType> extends Operation {
        node: EventStartNode<VT>;
        value: Evaluator<VT>;
        updatesEditor: boolean;
        originalValue: Evaluator<VT>;
        constructor(node: EventStartNode<VT>, value: Evaluator<VT>);
        do(): void;
        undo(): void;
    }
    /**
     * 把一个事件按固定步长切分成多个节点。
     *
     * 只切分、不改形状——中间节点的值取自原事件曲线，所以撤销前后外观一致，
     * 之后就能单独编辑其中某一段。最后一刀不会落在终点上。
     *
     * @example
     * ```ts
     * // 每 1/4 拍切一刀
     * operations.do(new EventInterpolationOperation(startNode, [0, 1, 4]));
     * ```
     */
    export class EventInterpolationOperation<VT extends EventValueESType> extends ComplexOperation<LazyOperation<typeof EventNodePairInsertOperation<VT>>[]> {
        eventStartNode: EventStartNode<VT>;
        step: TimeT;
        updatesEditor: boolean;
        constructor(eventStartNode: EventStartNode<VT>, step: TimeT);
    }
    /**
     * 把使用模板缓动的事件，替换成模板内部节点展开后的等价事件序列。
     *
     * 结果曲线与模板缓动一致，但不再依赖模板库，便于导出到不支持模板的目标格式。
     *
     * @throws CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR 求值器不是缓动型
     * @throws MUST_INTERPOLATE_TEMPLATE_EASING 缓动不是模板缓动
     *
     * @example
     * ```ts
     * // 展开后这一段就变成普通事件，可以单独编辑
     * operations.do(new EventSubstituteOperation(startNode as NonLastStartNode<number>));
     * ```
     */
    export class EventSubstituteOperation<VT extends EventValueESType> extends ComplexOperation<[...LazyOperation<typeof EventNodePairInsertOperation<VT>>[], EventNodeEvaluatorChangeOperation<VT>, EventNodeValueChangeOperation<VT>]> {
        node: NonLastStartNode<VT>;
        updatesEditor: boolean;
        /**
         *
         * @param node
         * @throws {KPAError<ERROR_IDS.CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR>}
         * @throws {KPAError<ERROR_IDS.MUST_INTERPOLATE_TEMPLATE_EASING>}
         */
        constructor(node: NonLastStartNode<VT>);
    }
    /**
     * 把一段连续的节点打包成一个模板缓动，并用单个事件替代原区间。
     *
     * 是 {@linkcode EventSubstituteOperation} 的逆过程。通常用静态方法
     * {@linkcode EncapsuleOperation.encapsule} 构造，它会先校验这些节点
     * 是否同属一条序列、首尾值是否相差过大。
     *
     * @example
     * ```ts
     * const op = EncapsuleOperation.encapsule(
     *     chart.templateEasingLib, seq, selectedNodes, "myEasing"
     * );
     * operations.do(op);
     * ```
     */
    export class EncapsuleOperation extends ComplexOperation<[MultiNodeDeleteOperation, EventNodeEvaluatorChangeOperation<number>, EventNodeValueChangeOperation<number>]> {
        updatesEditor: boolean;
        constructor(nodes: EventStartNode<number>[], easing: TemplateEasing);
        /**
         * 将一些来自sourceSequence的节点打包为一个用于模板缓动的事件序列
         * 然后把sourceSequence中的源节点集合替换为单个使用了该模板的事件
         * @param sourceSequence
         * @param sourceNodes
         */
        static encapsule(templateEasingLib: TemplateEasingLib, sourceSequence: EventNodeSequence, sourceNodes: Set<EventStartNode>, name: string): EncapsuleOperation;
    }
    /**
     * 批量添加节点对
     *
     * 节点对需要有序的，且不能有重叠
     *
     * 内部把每个节点都交给 {@linkcode EventNodePairInsertOrOverwriteOperation}，
     * 用"上一个插入点"做游标；速度序列会在整体结束后重算一次 floorPosition。
     *
     * @example
     * ```ts
     * operations.do(new MultiNodeAddOperation([nodeA, nodeB, nodeC], seq));
     * ```
     */
    export class MultiNodeAddOperation<VT extends EventValueESType> extends ComplexOperation<EventNodePairInsertOrOverwriteOperation<VT>[]> {
        nodes: EventStartNode<VT>[];
        seq: EventNodeSequence<VT>;
        updatesEditor: boolean;
        updatesFP: boolean;
        constructor(nodes: EventStartNode<VT>[], seq: EventNodeSequence<VT>);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 批量移除事件段。
     *
     * 内部按顺序生成懒操作，避免前一次删除影响后一个节点在链表中的定位。
     *
     * @example
     * ```ts
     * operations.do(new MultiNodeDeleteOperation([seq.getNodeAt(2), seq.getNodeAt(4)]));
     * ```
     */
    export class MultiNodeDeleteOperation extends ComplexOperation<LazyOperation<typeof EventNodePairRemoveOperation>[]> {
        updatesEditor: boolean;
        constructor(nodes: EventStartNode<any>[]);
    }
    /**
     * 重命名事件序列的 id，并同步维护 `chart.sequenceMap` 的索引。
     *
     * 新旧名字相同时操作无效。判定线 id 变化时由
     * {@linkcode JudgeLineIdChangeOperation} 批量调用。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeSequenceRenameOperation(seq, "#0.alpha"));
     * ```
     */
    export class EventNodeSequenceRenameOperation extends Operation {
        sequence: EventNodeSequence<any>;
        newName: string;
        updatesEditor: boolean;
        originalName: string;
        constructor(sequence: EventNodeSequence<any>, newName: string);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    type TimeRange = [TimeT, TimeT];
    /**
     * 所有节点事件加上一个值。
     * 此操作假定了节点被偏移时不会产生“碰撞”。
     * 节点要有序
     * @private
     */
    export class MultiNodeOffsetOperation extends Operation {
        nodes: readonly EventStartNode<any>[];
        offset: TimeT;
        constructor(nodes: readonly EventStartNode<any>[], offset: TimeT);
        do(chart: Chart): void;
        undo(chart: Chart): void;
        /**
         * 平移改的是**时刻**，速度序列的 FP 依赖时刻 —— 必须从这一批之前
         * 那个 start 往后重算。原来这里连 `chart` 都没接，等于什么都没做。
         */
        protected refreshFloorPosition(chart: Chart): void;
    }
    export class ENSTimeRangeDeleteOperation extends ComplexOperation<[MultiNodeDeleteOperation, MultiNodeOffsetOperation]> {
        eventNodeSequence: EventNodeSequence<any>;
        timeRange: TimeRange;
        beforeToStart: EventStartNode<any> | EventNodeLike<NodeType.HEAD, any>;
        constructor(eventNodeSequence: EventNodeSequence<any>, timeRange: TimeRange);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    export class ENSAddBlankOperation extends MultiNodeOffsetOperation {
        ens: EventNodeSequence<any>;
        updatesEditor: boolean;
        constructor(ens: EventNodeSequence<any>, pos: TimeT, length: TimeT);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 同时修改一个事件节点的时间和值（可只改其中一项）。
     *
     * 编辑面板提交「时间 + 值」时用一条记录，避免撤销栈里拆成两条。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeEditOperation(node, {
     *     time: [4, 0, 1],
     *     value: 2,
     * }));
     * ```
     * @since 3.0.0
     */
    export class EventNodeEditOperation<VT extends EventValueESType> extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(node: EventStartNode<VT> | EventEndNode<VT>, edit: {
            time?: TimeT;
            value?: VT;
        });
    }
    /** 批量修改多个事件节点的值 */
    export class MultiNodeValueChangeOperation extends ComplexOperation<EventNodeValueChangeOperation<any>[]> {
        updatesEditor: boolean;
        constructor(edits: readonly {
            node: EventStartNode<any>;
            value: any;
        }[]);
    }
    /** 批量修改多个事件节点的时间（每个节点各自的目标时刻） */
    export class MultiNodeTimeChangeOperation extends ComplexOperation<EventNodePairTimeChangeOperation[]> {
        updatesEditor: boolean;
        constructor(edits: readonly {
            node: EventStartNode<any>;
            time: TimeT;
        }[]);
    }
    export interface MultiNodeDragEntry {
        node: EventStartNode<any>;
        value: any;
        /**
         * 目标拍数；只有真正被拖动的节点才传（背靠背的伙伴只改值，不单独移时刻）。
         */
        targetBeats?: number;
    }
    /**
     * 拖动一组事件节点：整批改值 + 统一平移时刻。
     *
     * @example
     * ```ts
     * operations.do(new MultiNodeDragOperation([
     *     { node, value: 1, targetBeats: 4 },
     * ]));
     * ```
     * @since 3.0.0
     */
    export class MultiNodeDragOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(entries: readonly MultiNodeDragEntry[]);
    }
    export interface MultiNodePasteOptions {
        /** 粘完删掉原节点（剪切） */
        deletesOriginal?: boolean;
        /** 粘回原节点所在的序列 */
        keepOriginalSeq?: boolean;
    }
    /**
     * 粘贴一批事件节点。
     *
     * @example
     * ```ts
     * operations.do(new MultiNodePasteOperation(newNodes, originalNodes, targetSeq, {
     *     deletesOriginal: false,
     *     keepOriginalSeq: false,
     * }));
     * ```
     * @since 3.0.0
     */
    export class MultiNodePasteOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(newNodes: EventStartNode<any>[], originalNodes: EventStartNode<any>[], targetSeq: EventNodeSequence<any>, options?: MultiNodePasteOptions);
    }
}
declare module "operation/note" {
    import { Operation, ComplexOperation, LazyOperation, UnionOperation } from "operation/basic";
    import { TimeT } from "chartTypes";
    import { JudgeLine } from "judgeline";
    import { Note, NoteNode, NNList } from "note";
    type NotePropNamePhiZone = "judgeSize" | "tint" | "tintHitEffects" | "zIndex" | "zIndexHitEffects";
    export type NotePropName = "speed" | "type" | "positionX" | "startTime" | "endTime" | "alpha" | "size" | "visibleBeats" | "yOffset" | "above" | "isFake" | NotePropNamePhiZone;
    /** `MultiNoteTimeMoveOperation` 里单个音符的目标时间 */
    export interface NoteTimeMove {
        note: Note;
        /** 目标开始时间 */
        startTime: TimeT;
        /**
         * 目标结束时间（仅 hold 使用）。
         *
         * 不传时保持原 endTime（用于单独拖 hold 头：尾不动）；
         * 批量拖动时头尾传同一个偏移后的时间，保证最终状态合法。
         */
        endTime?: TimeT;
        /** 拖动时同时改 X 坐标；纯时间移动（键盘微调）不传 */
        positionX?: number;
    }
    /**
     * 修改 Note 的任意属性值
     * @example
     * // 修改 note 的 above 属性
     * operationList.do(new NotePropChangeOperation(note, "above", true));
     * // 修改 note 的 speed 属性
     * // 一般不会这样做，因为修改 note 的 speed 需要把note换到另一个序列（`NNList`）中
     * // 应使用NoteSpeedChangeOperation。YOffset也是同样的道理。
     * operationList.do(new NotePropChangeOperation(note, "speed", 1.5));
     * @template T - 要修改的属性名，必须是 `NotePropName` 类型
     */
    export class NotePropChangeOperation<T extends NotePropName> extends Operation {
        field: T;
        note: Note;
        previousValue: Note[T];
        value: Note[T];
        updatesEditor: boolean;
        constructor(note: Note, field: T, value: Note[T]);
        do(): void;
        undo(): void;
        rewrite(operation: NotePropChangeOperation<T>): boolean;
    }
    /**
     * 把音符从它所在的 NoteNode / NNList 上摘下来。
     *
     * 只动数据结构，不通知编辑器——这是"物理删除"，语义层的删除请用
     * {@linkcode NoteDeleteOperation}。hold 音符还会顺带修正尾判跳数组。
     *
     * @example
     * ```ts
     * // 通常不直接用，而是作为 NoteAddOperation 的配对操作
     * operations.do(NoteRemoveOperation.lazy(note));
     * ```
     */
    export class NoteRemoveOperation extends Operation {
        noteNode: NoteNode;
        note: Note;
        isHold: boolean;
        constructor(note: Note);
        do(): void;
        undo(): void;
    }
    /**
     * 删除一个 note（语义层面的删除）
     * 从语义上删除 Note 要用这个操作
     * 注意：实际移除由 NoteRemoveOperation 完成，NoteDeleteOperation 仅负责更新编辑器
     * @example
     * operationList.do(new NoteDeleteOperation(note));
     */
    export class NoteDeleteOperation extends NoteRemoveOperation {
        updatesEditor: boolean;
    }
    /**
     * 批量删除音符。
     *
     * 每个音符对应一个 {@linkcode NoteDeleteOperation}，物量按个数累计；
     * 空集合时整体无效。
     *
     * @example
     * ```ts
     * operations.do(new MultiNoteDeleteOperation([noteA, noteB, noteC]));
     * ```
     */
    export class MultiNoteDeleteOperation extends ComplexOperation<NoteDeleteOperation[]> {
        updatesEditor: boolean;
        constructor(notes: Set<Note> | Note[]);
    }
    /**
     * 把一个音符挂到指定的 NoteNode 上。
     *
     * NoteNode 需要调用方先用 `nnList.getNodeOf()` 取到；hold 音符若会让
     * 该节点变长，会同步更新行尾跳数组。物量在这里 +1（假音符不计）。
     *
     * @example
     * ```ts
     * const node = line.getNNList(note.speed, note.yOffset, false, true).getNodeOf(note.startTime);
     * operations.do(new NoteAddOperation(note, node));
     * ```
     */
    export class NoteAddOperation extends Operation {
        noteNode: NoteNode;
        note: Note;
        isHold: boolean;
        updatesEditor: boolean;
        constructor(note: Note, node: NoteNode);
        do(): void;
        undo(): void;
    }
    /**
     * 批量添加音符。
     *
     * 内部会按每个音符的 speed / yOffset 找到它该去的 NNList，再各自生成
     * {@linkcode NoteAddOperation}。空集合时整体无效。
     *
     * @example
     * ```ts
     * operations.do(new MultiNoteAddOperation([noteA, noteB], line));
     * ```
     */
    export class MultiNoteAddOperation extends ComplexOperation<NoteAddOperation[]> {
        updatesEditor: boolean;
        constructor(notes: Set<Note> | Note[], judgeLine: JudgeLine);
    }
    /**
     * 修改 Note 的时间位置（不直接修改 startTime，而是将 Note 移动到另一个 NoteNode）
     * 注意：不能直接修改 note.startTime 属性，需要通过 getNodeOf 获取目标时间的 NoteNode
     * @example
     * // 将 note 移动到目标时间位置
     * const targetNode = note.parentNode.parentSeq.getNodeOf(targetTime);
     * operationList.do(new NoteTimeChangeOperation(note, targetNode));
     */
    export class NoteTimeChangeOperation extends ComplexOperation<[
        NoteRemoveOperation,
        NotePropChangeOperation<"startTime">,
        NoteAddOperation,
        UnionOperation<NotePropChangeOperation<"endTime"> | null>
    ]> {
        note: Note;
        comboDelta: number;
        constructor(note: Note, noteNode: NoteNode);
        rewrite(operation: NoteTimeChangeOperation): boolean;
        static byTime(note: Note, startTime: TimeT): NoteTimeChangeOperation;
    }
    /**
     * 修改 hold 音符的 endTime 属性
     * 直接修改 hold 音符的 endTime（不同于 NoteTimeChangeOperation）
     * @example
     * // 修改 hold 音符的结束时间
     * operationList.do(new HoldEndTimeChangeOperation(note, newEndTime));
     */
    export class HoldEndTimeChangeOperation extends NotePropChangeOperation<"endTime"> {
        constructor(note: Note, value: TimeT);
        do(): void;
        undo(): void;
        rewrite(operation: HoldEndTimeChangeOperation): boolean;
    }
    /**
     * 修改 Note 的 speed 属性
     * 需要传入 JudgeLine 参数，因为 speed 变化会影响 note 在何 NNList 中
     * @example
     * // 修改 note 的 speed 值
     * operationList.do(new NoteSpeedChangeOperation(note, 2.0, judgeLine));
     */
    export class NoteSpeedChangeOperation extends ComplexOperation<[NotePropChangeOperation<"speed">, NoteRemoveOperation, NoteAddOperation]> {
        note: Note;
        updatesEditor: boolean;
        constructor(note: Note, value: number, line: JudgeLine);
    }
    /**
     * 修改 Note 的 yOffset 属性。
     *
     * 与 {@linkcode NoteSpeedChangeOperation} 同理，yOffset 决定了音符落在哪个
     * NNList，所以要"改值 + 摘除 + 重新插入"。speed 为 0 时 yOffset 必须为 0，
     * 否则操作无效。
     *
     * @example
     * ```ts
     * operations.do(new NoteYOffsetChangeOperation(note, 50, judgeLine));
     * ```
     */
    export class NoteYOffsetChangeOperation extends ComplexOperation<[NotePropChangeOperation<"yOffset">, NoteRemoveOperation, NoteAddOperation]> {
        note: Note;
        updatesEditor: boolean;
        constructor(note: Note, value: number, line: JudgeLine);
    }
    /**
     * 修改 Note 的 type 属性（音符类型）
     * 在 tap/drag/flick/hold 之间切换，切换到/从 hold 时需要重新定位 NoteNode
     * @example
     * // 将 note 改为 hold 类型
     * operationList.do(new NoteTypeChangeOperation(note, NoteType.hold));
     */
    export class NoteTypeChangeOperation extends ComplexOperation<[
        NotePropChangeOperation<"type">,
        NotePropChangeOperation<"endTime">,
        NoteRemoveOperation,
        LazyOperation<typeof NoteAddOperation>
    ] | [NotePropChangeOperation<"type">]> {
        note: Note;
        value: number;
        constructor(note: Note, value: number);
    }
    /**
     * 原子地移动一组音符的时间（头 / 尾一起改）。
     *
     * 为什么不用组合 {@linkcode NoteTimeChangeOperation} + {@linkcode HoldEndTimeChangeOperation}：
     * 那些操作各有“改完后必须合法”的检查；分开执行时中间态可能非法
     * （例如批量拖动时 delta 超过 hold 长度，先把头移过去就变成 end < start），
     * 于是某一步会被判成 ineffective，导致头尾只动了一半。
     *
     * 这里先在构造时校验**最终状态**，再一次性把音符从旧节点摘下、
     * 写入新时间、挂到目标节点，最后统一刷新所有涉及列表的跳数组。
     */
    export class MultiNoteTimeMoveOperation extends Operation {
        updatesEditor: boolean;
        private moves;
        constructor(moves: readonly NoteTimeMove[]);
        private apply;
        do(): void;
        undo(): void;
    }
    /**
     * 把一组音符整体平移指定拍数。
     *
     * 音符时刻本身不可变，所以做法是改所属 NoteNode —— 这里直接操作内部结构
     * 而不是组合多个 {@linkcode NoteTimeChangeOperation}，因为后者会反复重建
     * 跳数组。`lazy` 静态方法被显式禁用（无效操作，不应延迟构造）。
     *
     * @author Zes Minkey Young
     *
     * @example
     * ```ts
     * // 把 4 拍之后的所有音符往后推 2 拍
     * const notes = nnList.getNodesAfterOne(nnList.getNodeOf([4, 0, 1])).flatMap(n => n.notes);
     * operations.do(new MultiNoteOffsetOperation(nnList, notes, [2, 0, 1]));
     * ```
     */
    export class MultiNoteOffsetOperation extends Operation {
        nnList: NNList;
        notes: readonly Note[];
        offset: TimeT;
        constructor(nnList: NNList, notes: readonly Note[], offset: TimeT);
        do(): void;
        undo(): void;
        private static lazy;
    }
    type TimeRange = [TimeT, TimeT];
    /**
     * 删除 NNList 上一段时间内的所有音符，并把后面的音符整体前移，补上空缺。
     *
     * 等价于"删掉区间 + 后续左移区间长度"，结束后会清理空节点。
     *
     * @example
     * ```ts
     * // 删掉 4~8 拍，后面的音符整体前移 4 拍
     * operations.do(new NNListTimeRangeDeleteOperation(nnList, [[4, 0, 1], [8, 0, 1]]));
     * ```
     */
    export class NNListTimeRangeDeleteOperation extends ComplexOperation<[MultiNoteDeleteOperation, MultiNoteOffsetOperation]> {
        nnList: NNList;
        timeRange: TimeRange;
        updatesJump: boolean;
        constructor(nnList: NNList, timeRange: TimeRange, updatesJump?: boolean);
        do(): void;
        undo(): void;
    }
    /**
     * 在 NNList 的指定位置插入一段空白，后面的音符整体后移。
     *
     * @example
     * ```ts
     * // 在 4 拍处插入 2 拍空白
     * operations.do(new NNListAddBlankOperation(nnList, [4, 0, 1], [2, 0, 1]));
     * ```
     */
    export class NNListAddBlankOperation extends MultiNoteOffsetOperation {
        updatesEditor: boolean;
        constructor(nnList: NNList, pos: TimeT, length: TimeT);
    }
    /**
     * 拖动 / 微调一组音符：同时改 X 坐标与时间。
     *
     * 先把 X 变化拆成 {@linkcode NotePropChangeOperation}，再把时间移动交给
     * {@linkcode MultiNoteTimeMoveOperation}（头尾一起原子移动，避免中间态非法）。
     *
     * @example
     * ```ts
     * operations.do(new MultiNoteDragOperation([
     *     { note, startTime: [4, 0, 1], positionX: 0.5 },
     * ]));
     * ```
     * @since 3.0.0
     */
    export class MultiNoteDragOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(moves: readonly NoteTimeMove[]);
    }
    /**
     * 修改一个音符的开始 / 结束时间（可只改其中一项）。
     *
     * 开始时间走 {@linkcode NoteTimeChangeOperation}（换 NoteNode），结束时间走
     * {@linkcode HoldEndTimeChangeOperation}；两者一起改时保持原先的顺序。
     *
     * @example
     * ```ts
     * operations.do(new NoteTimeRangeChangeOperation(note, {
     *     startTime: [4, 0, 1],
     *     endTime: [6, 0, 1],
     * }));
     * ```
     * @since 3.0.0
     */
    export class NoteTimeRangeChangeOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(note: Note, edit: {
            startTime?: TimeT;
            endTime?: TimeT;
        });
    }
    export interface MultiNotePasteOptions {
        /** 粘完删掉原音符（剪切） */
        deletesOriginal?: boolean;
        /** 粘回原音符所在的 NNList / HNList */
        keepOriginalList?: boolean;
        /** 当前选中的 NNList；整批都能合法落进去时优先粘到它 */
        targetNNList?: NNList | null;
    }
    /**
     * 粘贴一批音符：添加新音符，可选删除原音符 / 保持原列表。
     *
     * 内部会优先使用 `targetNNList`（整批都能合法接收时），否则按音符自身
     * 的 speed / yOffset 走默认列表查询分发。
     *
     * @example
     * ```ts
     * operations.do(new MultiNotePasteOperation(newNotes, notes, line, {
     *     deletesOriginal: false,
     *     keepOriginalList: false,
     *     targetNNList: selectedList,
     * }));
     * ```
     * @since 3.0.0
     */
    export class MultiNotePasteOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(newNotes: Note[], originalNotes: Note[], targetLine: JudgeLine, options?: MultiNotePasteOptions);
    }
    export interface MultiNoteEdit {
        note: Note;
        field: NotePropName;
        value: any;
    }
    /**
     * 按字段批量修改一组音符（批量编辑面板用）。
     *
     * 不同字段对应的底层操作不同：时刻换节点、speed / yOffset 需要换 NNList，
     * 其余属性直接改。单条构造失败（类型不合法、目标时刻非法）只跳过那一条，
     * 不让整批回滚。
     *
     * @example
     * ```ts
     * operations.do(new MultiNoteEditOperation(notes.map(note => ({
     *     note,
     *     field: "positionX",
     *     value: note.positionX * 2,
     * }))));
     * ```
     * @since 3.0.0
     */
    export class MultiNoteEditOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(edits: readonly MultiNoteEdit[]);
    }
}
declare module "operation/line" {
    import { Chart, JudgeLineGroup, BasicEventName, UIName } from "chart";
    import { ExtendedEventTypeName, RGB } from "chartTypes";
    import { EventNodeSequence } from "event";
    import { JudgeLine } from "judgeline";
    import { Operation } from "operation/basic";
    enum JudgeLinesEditorLayoutType {
        ordered = 1,
        tree = 2,
        grouped = 4
    }
    /**
     * 修改判定线的父判定线（或脱离父线）。
     *
     * 传入 `null` 表示脱离，此时判定线会进入 `chart.orphanLines`。
     * 若目标父线是本线的后代，会形成环，构造时判定为 `ineffective` 静默失效，
     * 调用方应当先用 {@linkcode JudgeLine.checkinterdependency} 自行判断并抛错。
     *
     * @example
     * ```ts
     * // 挂到另一条线下；传 null 表示脱离
     * operations.do(new JudgeLineInheritanceChangeOperation(chart, line, father));
     * operations.do(new JudgeLineInheritanceChangeOperation(chart, line, null));
     * ```
     */
    export class JudgeLineInheritanceChangeOperation extends Operation {
        chart: Chart;
        judgeLine: JudgeLine;
        value: JudgeLine | null;
        originalValue: JudgeLine | null;
        updatesEditor: boolean;
        static REFLOWS: JudgeLinesEditorLayoutType;
        reflows: JudgeLinesEditorLayoutType;
        constructor(chart: Chart, judgeLine: JudgeLine, value: JudgeLine | null);
        do(): void;
        undo(): void;
    }
    /**
     * 修改判定线名称。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineRenameOperation(line, "新名字"));
     * ```
     */
    export class JudgeLineRenameOperation extends Operation {
        judgeLine: JudgeLine;
        value: string;
        updatesEditor: boolean;
        originalValue: string;
        constructor(judgeLine: JudgeLine, value: string);
        do(): void;
        undo(): void;
    }
    export type JudgeLinePropName = "name" | "rotatesWithFather" | "anchor" | "texture" | "cover" | "zOrder" | "zIndex";
    /**
     * 修改判定线的单个标量属性。
     *
     * 只处理 {@linkcode JudgeLinePropName} 里的字段，事件序列请用
     * {@linkcode JudgeLineENSChangeOperation}，扩展层请用
     * {@linkcode JudgeLineExtendENSChangeOperation}。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLinePropChangeOperation(line, "texture", "line.png"));
     * operations.do(new JudgeLinePropChangeOperation(line, "rotatesWithFather", true));
     * ```
     */
    export class JudgeLinePropChangeOperation<T extends JudgeLinePropName> extends Operation {
        judgeLine: JudgeLine;
        field: T;
        value: JudgeLine[T];
        updatesEditor: boolean;
        originalValue: JudgeLine[T];
        constructor(judgeLine: JudgeLine, field: T, value: JudgeLine[T]);
        do(): void;
        undo(): void;
    }
    /**
     * 把判定线移动到另一个判定线组。
     *
     * 会同时处理旧组与新组的增删，撤销时原样恢复。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineRegroupOperation(line, chart.judgeLineGroups[1]));
     * ```
     */
    export class JudgeLineRegroupOperation extends Operation {
        judgeLine: JudgeLine;
        value: JudgeLineGroup;
        updatesEditor: boolean;
        reflows: JudgeLinesEditorLayoutType;
        originalValue: JudgeLineGroup;
        constructor(judgeLine: JudgeLine, value: JudgeLineGroup);
        do(): void;
        undo(): void;
    }
    /**
     * 新建一个判定线组。
     *
     * 组只是 `chart.judgeLineGroups` 里的一项，没有别的地方需要挂 —— 撤销时
     * 直接把它从末尾摘掉（新组总是追加在最后，索引就是 `length - 1`）。
     *
     * 重名直接判无效：`judgeLineGroups` 是 `Map` 语义的列表（按名字找组），
     * 同名会让"归类"这个动作变得有歧义。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineGroupCreateOperation(chart, "上半"));
     * ```
     */
    export class JudgeLineGroupCreateOperation extends Operation {
        chart: Chart;
        name: string;
        updatesEditor: boolean;
        reflows: JudgeLinesEditorLayoutType;
        constructor(chart: Chart, name: string);
        do(): void;
        undo(): void;
    }
    /**
     * 新建一条判定线。
     *
     * 线在构造时就已由调用方创建好，`do` 时才真正分配 id、挂进
     * `judgeLines` / `orphanLines` / 第 0 个组，并补出 scaleX/scaleY 扩展序列。
     *
     * @example
     * ```ts
     * const line = new JudgeLine(chart);
     * operations.do(new JudgeLineCreateOperation(chart, line));
     * ```
     */
    export class JudgeLineCreateOperation extends Operation {
        chart: Chart;
        judgeLine: JudgeLine;
        reflows: number;
        constructor(chart: Chart, judgeLine: JudgeLine);
        do(chart: Chart): void;
        undo(): void;
    }
    /**
     * 删除一条判定线，并把后面所有线的 id 依次前移。
     *
     * 是"移除 + 批量改 id"的复合操作，保证 `judgeLines` 里 id 连续。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineDeleteOperation(chart, chart.judgeLines[3]));
     * // 原来 id 为 4、5… 的线会变成 3、4…
     * ```
     */
    export class JudgeLineDeleteOperation extends Operation {
        chart: Chart;
        judgeLine: JudgeLine;
        private removed;
        constructor(chart: Chart, judgeLine: JudgeLine);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 替换判定线某个事件层上的整条事件序列。
     *
     * `typeStr` 只接受事件层上真实存在的四种类型（`moveX` / `moveY` /
     * `rotate` / `alpha`），速度序列请直接改 `judgeLine.speedSequence`。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineENSChangeOperation(
     *     line, 0, "alpha", chart.createEventNodeSequence(EventType.alpha, "#0.0.alpha")
     * ));
     * ```
     */
    export class JudgeLineENSChangeOperation extends Operation {
        judgeLine: JudgeLine;
        layerId: number;
        typeStr: BasicEventName;
        value: EventNodeSequence;
        originalValue: EventNodeSequence;
        constructor(judgeLine: JudgeLine, layerId: number, typeStr: BasicEventName, value: EventNodeSequence);
        do(): void;
        undo(): void;
    }
    export type ENSOfTypeName<T extends ExtendedEventTypeName> = {
        "scaleX": EventNodeSequence<number>;
        "scaleY": EventNodeSequence<number>;
        "text": EventNodeSequence<string>;
        "color": EventNodeSequence<RGB>;
    }[T];
    /**
     * 设置或清空判定线的某个扩展层序列（`scaleX` / `scaleY` / `text` / `color`）。
     *
     * `value` 传 `null` 表示移除该扩展层。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineExtendENSChangeOperation(line, "text", textSeq));
     * operations.do(new JudgeLineExtendENSChangeOperation(line, "text", null)); // 移除
     * ```
     */
    export class JudgeLineExtendENSChangeOperation<T extends ExtendedEventTypeName> extends Operation {
        judgeLine: JudgeLine;
        typeStr: T;
        value: ENSOfTypeName<T> | null;
        originalValue: ENSOfTypeName<T>;
        constructor(judgeLine: JudgeLine, typeStr: T, value: ENSOfTypeName<T> | null);
        do(): void;
        undo(): void;
    }
    /**
     * 把某个 UI（combo / score / bar 等）挂到判定线上。
     *
     * 一个 UI 同时只能挂一条线，挂到新线上会顶掉原来的。
     *
     * @example
     * ```ts
     * operations.do(new UIAttachOperation(chart, chart.judgeLines[0], "combo"));
     * ```
     */
    export class UIAttachOperation extends Operation {
        chart: Chart;
        judgeLine: JudgeLine;
        ui: UIName;
        updatesEditor: boolean;
        constructor(chart: Chart, judgeLine: JudgeLine, ui: UIName);
        do(): void;
        undo(): void;
    }
    /**
     * 把某个 UI 从它当前所在的判定线上摘下来。
     *
     * 该 UI 本来就没挂载时操作无效（`ineffective`）。
     *
     * @example
     * ```ts
     * operations.do(new UIDetachOperation(chart, "combo"));
     * ```
     */
    export class UIDetachOperation extends Operation {
        chart: Chart;
        ui: UIName;
        updatesEditor: boolean;
        judgeLine: JudgeLine;
        constructor(chart: Chart, ui: UIName);
        do(): void;
        undo(): void;
    }
    /**
     * 一次性摘掉挂在某条判定线上的所有 UI。
     *
     * 挂载关系在构造时快照，撤销时按快照还原。
     *
     * @example
     * ```ts
     * operations.do(new JudgeLineDetachAllUIOperation(chart, chart.judgeLines[2]));
     * ```
     */
    export class JudgeLineDetachAllUIOperation extends Operation {
        chart: Chart;
        judgeLine: JudgeLine;
        updatesEditor: boolean;
        uinames: UIName[];
        constructor(chart: Chart, judgeLine: JudgeLine);
        do(): void;
        undo(): void;
    }
    /**
     * 交换两条判定线的 id **和它们在 `judgeLines` 里的位置**。
     *
     * 为什么不用 {@linkcode JudgeLineIdChangeOperation} 拼：那个是一条一条改的，
     * `sequenceMap.set(新名)` 在 `delete(旧名)` 之前 —— 两条线互换时，「新名」
     * 正好撞上对方的「旧名」，set 会顶掉对方、delete 又把刚设的摘掉，最后
     * 至少丢一条序列（`updateAllFloorPositions` / `checkErrors` 都扫不到它）。
     *
     * 这里一次性走完：先把区间内所有序列的 key 全摘掉，换位置、重排 id，
     * 再按新名字挂回去 —— 中间不存在撞名窗口。
     *
     * **id 始终等于下标**（和 `judgeLines` 的约定一致），所以交换后区间内
     * 每条线都要重新编号，不只是这两条。
     */
    /**
     * 把一条判定线在 `judgeLines` 里从下标 `from` 移到 `to`。
     *
     * 移动后区间内的线整体移位，从靠前的下标开始重排 id 与 `sequenceMap`
     * （同 {@linkcode JudgeLineSwapId} 的两阶段摘挂，避免新旧名字撞车），
     * 并刷新所有判定线楼层位置。
     *
     * `from === to` 或任一下标越界时判为无效；撤销等价于一次反向移动，
     * 整段重排仍然是一次操作，可一步撤销 / 重做。
     *
     * @example
     * ```ts
     * // 把第 0 条线拖到第 2 条后面
     * operations.do(new JudgeLineReorderOperation(chart, 0, 2));
     * ```
     */
    export class JudgeLineReorderOperation extends Operation {
        chart: Chart;
        from: number;
        to: number;
        updatesEditor: boolean;
        constructor(chart: Chart, from: number, to: number);
        do(chart: Chart): void;
        undo(chart: Chart): void;
        private move;
    }
    export class JudgeLineSwapId extends Operation {
        a: JudgeLine;
        b: JudgeLine;
        constructor(a: JudgeLine, b: JudgeLine);
        do(chart: Chart): void;
        /** 交换是自反的，再用一次同样的逻辑即可还原 */
        undo(chart: Chart): void;
        private swap;
    }
}
declare module "operation/chart" {
    import { Chart } from "chart";
    import { Operation } from "operation/basic";
    export type ChartPropName = "name" | "level" | "composer" | "illustrator" | "charter" | "offset";
    /**
     * 修改谱面元信息的操作。
     *
     * 只覆盖 `name` / `level` / `composer` / `illustrator` / `charter` / `offset`
     * 这几个标量字段，改动 `name` 或 `level` 时会通知编辑器刷新。
     *
     * @example
     * ```ts
     * // 撤销后自动恢复为原谱师
     * operations.do(new ChartPropChangeOperation(chart, "charter", "Zes"));
     * ```
     */
    export class ChartPropChangeOperation<T extends ChartPropName> extends Operation {
        chart: Chart;
        field: T;
        value: Chart[T];
        originalValue: Chart[T];
        constructor(chart: Chart, field: T, value: Chart[T]);
        do(): void;
        undo(): void;
    }
}
declare module "operation/macro" {
    import { Operation, ComplexOperation } from "operation/basic";
    import { EventMacroTime, EventMacroValue, NoteMacro } from "macro";
    import { EventStartNode } from "event";
    import { EventValueESType } from "chartTypes";
    import { Chart } from "chart";
    import { MacroEvaluator } from "evaluator";
    import { EventNodePairTimeChangeOperation, EventNodeValueChangeOperation } from "operation/event";
    import { Note } from "note";
    import type { JudgeLine } from "judgeline";
    /**
     * 重新求值所有绑定了某个时间宏的节点。
     *
     * 宏本质是 JS 表达式，可能带随机性，所以"重做"不等于"还原"；
     * 这里按宏的当前内容重算一遍，并把结果作为一次可撤销操作。
     *
     * @example
     * ```ts
     * operations.do(new MacroTimeReevaluateOperation(macro, chart));
     * ```
     */
    export class MacroTimeReevaluateOperation extends ComplexOperation<EventNodeMacroTimeReevaluateOperation[]> {
        constructor(macroTime: EventMacroTime, chart: Chart);
    }
    /**
     * 按节点上的时间宏重算该节点的时间。
     *
     * 宏返回的不是合法时间元组时，回退到节点当前时间。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeMacroTimeReevaluateOperation(node, chart));
     * ```
     */
    export class EventNodeMacroTimeReevaluateOperation extends EventNodePairTimeChangeOperation {
        constructor(node: EventStartNode<any>, chart: Chart);
    }
    /**
     * 给事件节点绑定（或换绑）一个时间宏，并立即求值。
     *
     * 撤销时恢复原宏，并按原宏重新求值。
     *
     * @example
     * ```ts
     * operations.do(new MacroTimeAssignOperation(macro, node));
     * ```
     */
    export class MacroTimeAssignOperation extends Operation {
        macroTime: EventMacroTime;
        node: EventStartNode<any>;
        /** 原本可能没有绑定宏 */
        originalMacroTime: EventMacroTime | null;
        private timeChangeOperation;
        constructor(macroTime: EventMacroTime, node: EventStartNode<any>);
        do(chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 解绑事件节点上的时间宏。
     *
     * 解绑后节点时间不再被宏驱动，保留当前值。
     *
     * @example
     * ```ts
     * operations.do(new MacroTimeDeassginOperation(node));
     * ```
     */
    export class MacroTimeDeassginOperation extends Operation {
        node: EventStartNode<any>;
        /** 原本可能没有绑定宏 */
        originalMacroTime: EventMacroTime | null;
        constructor(node: EventStartNode<any>);
        do(chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 重新求值所有绑定了某个值宏的节点。
     *
     * @example
     * ```ts
     * operations.do(new MacroValueReevaluateOperation(macro, chart));
     * ```
     */
    export class MacroValueReevaluateOperation extends ComplexOperation<EventNodeMacroValueReevaluateOperation[]> {
        constructor(macroValue: EventMacroValue, chart: Chart);
    }
    /**
     * 按节点上的值宏重算该节点的值。
     *
     * @example
     * ```ts
     * operations.do(new EventNodeMacroValueReevaluateOperation(node, chart));
     * ```
     */
    export class EventNodeMacroValueReevaluateOperation extends EventNodeValueChangeOperation<EventValueESType> {
        constructor(node: EventStartNode<any>, chart: Chart);
    }
    /**
     * 给事件节点绑定（或换绑）一个值宏，并立即求值。
     *
     * @example
     * ```ts
     * operations.do(new MacroValueAssignOperation(macro, node));
     * ```
     */
    export class MacroValueAssignOperation extends Operation {
        macroValue: EventMacroValue;
        node: EventStartNode<any>;
        originalMacroValue: EventMacroValue;
        private valueChangeOperation;
        constructor(macroValue: EventMacroValue, node: EventStartNode<any>);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 解绑事件节点上的值宏。
     *
     * @example
     * ```ts
     * operations.do(new MacroValueDeassginOperation(node));
     * ```
     */
    export class MacroValueDeassginOperation extends Operation {
        node: EventStartNode<any>;
        originalMacroValue: EventMacroValue;
        constructor(node: EventStartNode<any>);
        do(chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 重新求值所有绑定了某个宏的音符。
     *
     * @example
     * ```ts
     * operations.do(new NoteMacroReevaluateOperation(macro, chart));
     * ```
     */
    export class NoteMacroReevaluateOperation extends ComplexOperation<NoteNoteMacroReevaluateOperation[]> {
        constructor(macroValue: NoteMacro, chart: Chart);
    }
    /**
     * 按音符上的宏重算该音符的各项属性。
     *
     * 只为宏实际返回了的字段生成子操作（时间、hold 结束时间、位置、透明度、
     * 大小、是否假音符、可见拍、yOffset、speed），因此同一个宏在不同音符上
     * 可能产生不同数量的子操作。
     *
     * @example
     * ```ts
     * operations.do(new NoteNoteMacroReevaluateOperation(note, chart));
     * ```
     */
    export class NoteNoteMacroReevaluateOperation extends ComplexOperation<Operation[]> {
        constructor(note: Note, chart: Chart);
    }
    /**
     * 给音符绑定（或换绑）一个宏，并立即求值。
     *
     * @example
     * ```ts
     * operations.do(new NoteMacroAssignOperation(macro, note));
     * ```
     */
    export class NoteMacroAssignOperation extends Operation {
        macro: NoteMacro;
        note: Note;
        originalMacro: NoteMacro;
        private changeOperation;
        constructor(macro: NoteMacro, note: Note);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 解绑音符上的宏。
     *
     * @example
     * ```ts
     * operations.do(new NoteMacroDeassginOperation(note));
     * ```
     */
    export class NoteMacroDeassginOperation extends Operation {
        note: Note;
        originalMacro: NoteMacro;
        constructor(note: Note);
        do(chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 修改宏的表达式，可撤销
     *
     * 宏求值器的表达式字段为expression，其余宏为macro。
     *
     * 只改文本，不会自动重新求值；改完通常再接一次
     * {@linkcode MacroEvaluatorReevaluateOperation} 或对应的 Reevaluate 操作。
     *
     * @example
     * ```ts
     * operations.do(new MacroExpressionChangeOperation(macro, "@node.time + 0.5"));
     * ```
     */
    export class MacroExpressionChangeOperation extends Operation {
        macro: NoteMacro | EventMacroTime | EventMacroValue | MacroEvaluator<any>;
        expression: string;
        originalExpression: string;
        constructor(macro: NoteMacro | EventMacroTime | EventMacroValue | MacroEvaluator<any>, expression: string);
        private read;
        private write;
        do(_chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 重新编译宏求值器在所有绑定节点上的表达式，可撤销
     *
     * 与 {@linkcode MacroExpressionChangeOperation} 搭配使用：前者改文本，
     * 本操作把新表达式编译到每个消费者节点上。
     *
     * @example
     * ```ts
     * operations.do(new MacroEvaluatorReevaluateOperation(evaluator, chart));
     * ```
     */
    export class MacroEvaluatorReevaluateOperation extends Operation {
        evaluator: MacroEvaluator<any>;
        chart: Chart;
        private originals;
        constructor(evaluator: MacroEvaluator<any>, chart: Chart);
        do(_chart: Chart): void;
        undo(_chart: Chart): void;
    }
    /**
     * 批量添加音符并（可选）给整批挂上同一个音符宏。
     *
     * 曲线填充等功能都是「先整批加音符，再逐个挂宏」，整批作为一条撤销记录。
     *
     * @example
     * ```ts
     * operations.do(new MultiNoteAddWithMacroOperation(notes, line, macro));
     * ```
     * @since 3.0.0
     */
    export class MultiNoteAddWithMacroOperation extends ComplexOperation<Operation[]> {
        updatesEditor: boolean;
        constructor(notes: Note[], line: JudgeLine, macro?: NoteMacro);
    }
}
declare module "operation/effect" {
    import type { Chart } from "chart";
    import type { PhiraAnimVar, PhiraAnimVarESType, PhiraEffect, PhiraTargetRange } from "extraTypes";
    import type { TimeT } from "chartTypes";
    import type { EventNodeSequence } from "event";
    import { EffectNodeSequence, EffectStartNode } from "effect";
    import { ComplexOperation, Operation } from "operation/basic";
    /** 特效上可直接修改的恒定属性 */
    export type EffectPropName = "shader" | "global";
    /**
     * 添加一个谱面级特效
     *
     * 特效以Phira数据的形式给出，内部转换成{@linkcode EffectStartNode}后插入
     * 谱面的特效序列。`line`缺省时自动挑选序列：优先放入第一个"末尾不早于
     * 该特效起点"的序列，都放不下则新开一条；显式给出`line`时若与既有特效
     * 重叠会抛错。
     *
     * @example
     * ```ts
     * operations.do(new EffectAddOperation(chart, {
     *     start: [2, 0, 1],
     *     end: [4, 0, 1],
     *     shader: "chromatic",
     *     vars: { power: 0.05 }
     * }));
     * ```
     * @since 2.3.0
     */
    export class EffectAddOperation extends Operation {
        chart: Chart;
        effect: PhiraEffect;
        line?: number | undefined;
        updatesEditor: boolean;
        /** 插入的序列，`do`时确定 */
        sequence: EffectNodeSequence;
        /** 插入的特效起始节点，`do`时确定 */
        node: EffectStartNode;
        /** 是否为本次操作新开的序列（撤销时要一并移除） */
        createdSequence: boolean;
        constructor(chart: Chart, effect: PhiraEffect, line?: number | undefined);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 移除一个谱面级特效段
     *
     * 采用"就地置空"实现，链表结构不变，撤销时按原值恢复。
     *
     * @example
     * ```ts
     * operations.do(new EffectRemoveOperation(chart, chart.getActiveEffects(4)[0]));
     * ```
     * @since 2.3.0
     */
    export class EffectRemoveOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        updatesEditor: boolean;
        sequence: EffectNodeSequence;
        originalShader: string;
        originalGlobal: boolean;
        originalVars: Map<string, EventNodeSequence<PhiraAnimVarESType>>;
        constructor(chart: Chart, node: EffectStartNode);
        do(): void;
        undo(): void;
    }
    /**
     * 修改特效的着色器名或`global`标志
     *
     * 这两个属性在段内恒定，直接改节点字段即可。时间的修改请用
     * {@linkcode EffectTimeChangeOperation} / {@linkcode EffectMoveOperation}。
     *
     * @example
     * ```ts
     * // 让特效也影响UI
     * operations.do(new EffectPropChangeOperation(chart, node, "global", true));
     * ```
     * @template T - 要修改的属性名
     * @since 2.3.0
     */
    export class EffectPropChangeOperation<T extends EffectPropName> extends Operation {
        chart: Chart;
        node: EffectStartNode;
        field: T;
        value: T extends "shader" ? string : boolean;
        updatesEditor: boolean;
        originalValue: T extends "shader" ? string : boolean;
        /** 修改 shader 时保留的 uniform 名；未提供表示不清理旧变量 */
        keepUniforms?: ReadonlySet<string>;
        /** 本次 do 删掉的变量，撤销 / 合并改写时恢复 */
        private removedVars?;
        constructor(chart: Chart, node: EffectStartNode, field: T, value: T extends "shader" ? string : boolean, keepUniforms?: readonly string[]);
        do(): void;
        undo(): void;
        rewrite(operation: EffectPropChangeOperation<T>, chart: Chart): boolean;
        /** 结束节点的值与起始节点保持一致 */
        private syncEndValue;
        /** 换着色器后删掉新着色器不再声明的 uniform 序列 */
        private pruneVars;
        /** 撤销 / 合并改写时把删掉的 uniform 序列按原对象恢复 */
        private restoreVars;
    }
    /**
     * 修改特效的作用范围（`targetRange`）
     *
     * `null`表示不限制作用范围（作用于整个谱面）。`global`为`true`时该字段无效，
     * 是否互斥由调用方（编辑界面）负责。
     *
     * @example
     * ```ts
     * operations.do(new EffectTargetRangeChangeOperation(chart, node, {
     *     minZIndex: 0,
     *     maxZIndex: 9,
     *     exclusive: false
     * }));
     * operations.do(new EffectTargetRangeChangeOperation(chart, node, null));
     * ```
     * @since 3.0.0
     */
    export class EffectTargetRangeChangeOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        updatesEditor: boolean;
        originalValue: PhiraTargetRange | null;
        value: PhiraTargetRange | null;
        constructor(chart: Chart, node: EffectStartNode, value: PhiraTargetRange | null);
        do(): void;
        undo(): void;
        rewrite(operation: EffectTargetRangeChangeOperation, chart: Chart): boolean;
    }
    /**
     * 启用特效的作用范围：关闭 `global` 并写入 `targetRange`。
     *
     * `global` 与 `targetRange` 互斥，编辑面板打开作用范围时通常要一起改；
     * 单独在面板里拼两条会让操作栈显示成 `ComplexOperation`。
     *
     * @example
     * ```ts
     * operations.do(new EffectTargetRangeEnableOperation(chart, node, {
     *     minZIndex: 0,
     *     maxZIndex: 9,
     * }));
     * ```
     * @since 3.0.0
     */
    export class EffectTargetRangeEnableOperation extends ComplexOperation<Operation[]> {
        chart: Chart;
        node: EffectStartNode;
        updatesEditor: boolean;
        constructor(chart: Chart, node: EffectStartNode, range: PhiraTargetRange);
    }
    /**
     * 修改特效的起止时间
     *
     * 内部调用{@linkcode EffectNodeSequence.setEffectTime}原地修改链表，
     * **节点对象不变**，外部引用保持有效。
     *
     * @example
     * ```ts
     * operations.do(new EffectTimeChangeOperation(chart, node, [3, 0, 1], [6, 0, 1]));
     * ```
     * @since 2.3.0
     */
    export class EffectTimeChangeOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        startTime: TimeT;
        endTime: TimeT;
        updatesEditor: boolean;
        sequence: EffectNodeSequence;
        originalStart: TimeT;
        originalEnd: TimeT;
        constructor(chart: Chart, node: EffectStartNode, startTime: TimeT, endTime: TimeT);
        do(): void;
        undo(): void;
        rewrite(operation: EffectTimeChangeOperation, chart: Chart): boolean;
    }
    /**
     * 整体平移一个特效（保持时长不变）
     *
     * 与{@linkcode EffectTimeChangeOperation}一样原地修改，节点对象不变。
     *
     * @example
     * ```ts
     * // 往后挪1拍
     * operations.do(new EffectMoveOperation(chart, node, [1, 0, 1]));
     * ```
     * @since 2.3.0
     */
    export class EffectMoveOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        delta: TimeT;
        updatesEditor: boolean;
        sequence: EffectNodeSequence;
        originalStart: TimeT;
        originalEnd: TimeT;
        constructor(chart: Chart, node: EffectStartNode, delta: TimeT);
        do(): void;
        undo(): void;
        rewrite(operation: EffectMoveOperation, chart: Chart): boolean;
    }
    /**
     * 设置特效的一个着色器uniform变量
     *
     * 值可以是常量，也可以是关键帧数组；关键帧数组会经
     * {@linkcode PhiraEffectParser.parseAnimVar} 规范化——
     * 越出特效区间的关键帧时间会被裁剪进来，无效值直接抛错。
     *
     * @example
     * ```ts
     * // 常量
     * operations.do(new EffectVarChangeOperation(chart, node, "sampleCount", 5));
     * // 动画
     * operations.do(new EffectVarChangeOperation(chart, node, "power", [
     *     { start: 0, end: 0.1, startTime: [2, 0, 1], endTime: [4, 0, 1], easingType: 2 }
     * ]));
     * ```
     * @since 2.3.0
     */
    export class EffectVarChangeOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        name: string;
        updatesEditor: boolean;
        /** 变量此前是否存在 */
        hasOriginal: boolean;
        originalValue?: EventNodeSequence<PhiraAnimVarESType>;
        value: PhiraAnimVar<PhiraAnimVarESType>;
        constructor(chart: Chart, node: EffectStartNode, name: string, value: PhiraAnimVar<PhiraAnimVarESType>);
        do(): void;
        undo(): void;
        rewrite(operation: EffectVarChangeOperation, chart: Chart): boolean;
    }
    /**
     * 删除特效的一个着色器uniform变量
     *
     * 撤销时按原值恢复。变量不存在时操作无效。
     *
     * @example
     * ```ts
     * operations.do(new EffectVarRemoveOperation(chart, node, "sampleCount"));
     * ```
     * @since 2.3.0
     */
    export class EffectVarRemoveOperation extends Operation {
        chart: Chart;
        node: EffectStartNode;
        name: string;
        updatesEditor: boolean;
        originalValue: EventNodeSequence<PhiraAnimVarESType>;
        constructor(chart: Chart, node: EffectStartNode, name: string);
        do(): void;
        undo(): void;
    }
    /**
     * 着色器源码变化后，清理引用它的特效段上不再声明的 uniform 动画变量
     *
     * 按 `keepUniforms`（新着色器声明的 uniform 名）扫描整张谱面，只处理
     * `node.value === shader` 的节点；撤销时按原对象恢复，所有节点合在一条操作里，
     * 保存着色器后只需要一步撤销。
     *
     * 被删掉的变量序列如果已经没有任何特效段 / 视频引用，会一并从
     * `chart.sequenceMap` 摘掉，避免之后重新添加同名变量时拿到 `.2` 后缀；
     * 撤销时再挂回去（名字被新序列占用时按既有规则追加序号）。
     *
     * @example
     * ```ts
     * operations.do(new EffectShaderVarsPruneOperation(chart, "/shaders/glow.glsl", ["power", "offset"]));
     * ```
     * @since 3.0.1
     */
    export class EffectShaderVarsPruneOperation extends Operation {
        chart: Chart;
        shader: string;
        updatesEditor: boolean;
        /** 每个被清理的节点 -> 被删掉的变量 */
        private removed;
        /** 从 sequenceMap 摘掉的序列（撤销时挂回） */
        private detached;
        constructor(chart: Chart, shader: string, keepUniforms: readonly string[]);
        do(): void;
        undo(): void;
        /** 被删掉的序列如果已经没有任何引用，从 sequenceMap 摘掉 */
        private detachOrphans;
    }
}
declare module "operation/video" {
    import type { Chart } from "chart";
    import type { TimeT, VideoAttachData } from "chartTypes";
    import { VideoScale } from "chartTypes";
    import type { EventNodeSequence } from "event";
    import { BgVideo } from "video";
    import { ComplexOperation, Operation } from "operation/basic";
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
        chart: Chart;
        init: ConstructorParameters<typeof BgVideo>[0];
        /** 插入位置；缺省追加到末尾 */
        index: number;
        updatesEditor: boolean;
        /** 真正插入的对象，`do`时确定（便于撤销/重放） */
        video: BgVideo;
        constructor(chart: Chart, init: ConstructorParameters<typeof BgVideo>[0], 
        /** 插入位置；缺省追加到末尾 */
        index?: number);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /** 删除一个背景视频 @since 3.0.0 */
    export class BgVideoRemoveOperation extends Operation {
        chart: Chart;
        video: BgVideo;
        updatesEditor: boolean;
        /** 被删掉时所在的位置，`do`时记下 */
        removedIndex: number;
        constructor(chart: Chart, video: BgVideo);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /**
     * 修改视频的起始时间
     *
     * 变量序列是**视频局部时间**，所以改起点不会改变动画的形状，
     * 只是整条动画跟着平移。
     * @since 3.0.0
     */
    export class BgVideoTimeChangeOperation extends Operation {
        chart: Chart;
        video: BgVideo;
        time: TimeT;
        updatesEditor: boolean;
        originalTime: TimeT;
        constructor(chart: Chart, video: BgVideo, time: TimeT);
        do(chart: Chart): void;
        undo(chart: Chart): void;
    }
    /** 修改视频路径（不允许改成空串） @since 3.0.0 */
    export class BgVideoPathChangeOperation extends Operation {
        video: BgVideo;
        path: string;
        updatesEditor: boolean;
        originalPath: string;
        constructor(video: BgVideo, path: string);
        do(): void;
        undo(): void;
    }
    /** 修改视频的缩放模式 @since 3.0.0 */
    export class BgVideoScaleChangeOperation extends Operation {
        video: BgVideo;
        scale: VideoScale;
        updatesEditor: boolean;
        originalScale: VideoScale;
        constructor(video: BgVideo, scale: VideoScale);
        do(): void;
        undo(): void;
    }
    /** 修改视频的 Z 轴索引（`null` = 背景视频层） @since 3.0.0 */
    export class BgVideoZIndexChangeOperation extends Operation {
        video: BgVideo;
        zIndex: number | null;
        updatesEditor: boolean;
        originalZIndex: number | null;
        constructor(video: BgVideo, zIndex: number | null);
        do(): void;
        undo(): void;
    }
    /** 修改视频的附加参数（`null` = 取消附加、整屏铺） @since 3.0.0 */
    export class BgVideoAttachChangeOperation extends Operation {
        video: BgVideo;
        attach: VideoAttachData | null;
        updatesEditor: boolean;
        originalAttach: VideoAttachData | null;
        constructor(video: BgVideo, attach: VideoAttachData | null);
        do(): void;
        undo(): void;
    }
    /**
     * 替换视频的 alpha / dim 序列（`null` = 恒为 1 / 恒为 0）
     *
     * 序列本体住在根部的 `eventNodeSequences` 里，id 由视频 id 决定
     *（`#video.<id>.alpha`），所以换序列之后要重新登记一次。
     * @since 3.0.0
     */
    export class BgVideoVarChangeOperation extends Operation {
        chart: Chart;
        video: BgVideo;
        channel: "alpha" | "dim";
        sequence: EventNodeSequence<number> | null;
        updatesEditor: boolean;
        original: EventNodeSequence<number> | null;
        constructor(chart: Chart, video: BgVideo, channel: "alpha" | "dim", sequence: EventNodeSequence<number> | null);
        do(chart: Chart): void;
        undo(chart: Chart): void;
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
        updatesEditor: boolean;
        constructor(chart: Chart, video: BgVideo, patch: BgVideoEditPatch);
    }
}
declare module "operation/easy" {
    import { Chart, type JudgeLineGroup, type UIName } from "chart";
    import { EventType, EventValueESType, ExtendedEventTypeName, InterpreteAs, NoteDataKPA, NoteType, RGB, TimeT } from "chartTypes";
    import { Easing } from "easing";
    import { Evaluator } from "evaluator";
    import { EventNode, EventNodeLike, EventNodeSequence } from "event";
    import { JudgeLine, type EventLayer, type ExtendedLayer } from "judgeline";
    import { HEX, NNList, Note, NoteNode } from "note";
    import { NodeType } from "util";
    import { type Operation } from "operation/basic";
    import { type ChartPropName } from "operation/chart";
    type IntoOperable = EventNode<EventValueESType> | NoteNode | Note | EventNodeSequence<EventValueESType> | JudgeLine | NNList | Chart;
    /**
     * 代表时间
     *
     * 可以使用时间元组、时间字符串（`"1:2/4"`）、时间数值
     *
     * Represents a time.
     *
     * Can use with time tuple, time string (`"1:2/4"`), time number.
     */
    type UTime = TimeT | number | string;
    /**
     * 代表求值器
     *
     * 可以使用缓动编号、模板缓动名称、缓动对象、求值器对象
     *
     * Represents an evaluator.
     *
     * Can use with easing number, easing template name, easing object, evaluator object.
     */
    type UEvaluator = number | string | Evaluator<any> | Easing;
    export type ToOperable = (<T extends IntoOperable>(o: T) => T extends Note ? OperableNote : T extends EventNode<infer U> ? OperableEventNode<U> : T extends NoteNode ? OperableNoteNode : T extends EventNodeSequence<infer U> ? OperableEventNodeSequenceSlice<U> : T extends JudgeLine ? OperableJudgeLine : T extends NNList ? OperableNNListSlice : T extends Chart ? OperableChart : never) & {
        buffer: Operation[];
    };
    export const config: {
        useRpeEasingId: boolean;
    };
    class Operable<T = unknown> {
        target: T;
        protected buffer: Operation[];
        chart: Chart;
        static cache: WeakMap<object, Operable<unknown>>;
        constructor(target: T, buffer: Operation[], chart: Chart, skipCache?: boolean);
    }
    class OperableNote extends Operable<Note> {
        private _fields;
        constructor(target: Note, buffer: Operation[], chart: Chart);
        get startTime(): UTime;
        set startTime(userTime: UTime);
        get endTime(): UTime;
        set endTime(userTime: UTime);
        get type(): NoteType;
        set type(type: NoteType);
        del(): void;
    }
    interface OperableNote {
        get above(): boolean;
        set above(above: boolean);
        get alpha(): number;
        set alpha(alpha: number);
        get positionX(): number;
        set positionX(positionX: number);
        get judgeSize(): number;
        set judgeSize(judgeSize: number);
        get isFake(): boolean;
        set isFake(isFake: boolean);
        get size(): number;
        set size(size: number);
        get tint(): HEX;
        set tint(tint: string | RGB | HEX);
        get tintHitEffects(): HEX;
        set tintHitEffects(tintHitEffects: string | RGB | HEX);
        get visibleBeats(): number;
        set visibleBeats(visibleBeats: number);
        get zIndex(): number;
        set zIndex(zIndex: number);
        get zIndexHitEffects(): number;
        set zIndexHitEffects(zIndexHitEffects: number);
    }
    class OperableNoteNode extends Operable<NoteNode> {
        constructor(target: NoteNode, buffer: Operation[], chart: Chart);
        get notes(): OperableNote[];
        get startTime(): TimeT;
        get endTime(): TimeT;
        get isHold(): boolean;
        get parentSeq(): NNList;
        add(note: Note): void;
    }
    class OperableEventNode<T extends EventValueESType> extends Operable<EventNode<T>> {
        constructor(target: EventNode<T>, buffer: Operation[], chart: Chart);
        get isStart(): boolean;
        get isEnd(): boolean;
        /** 返回同一个事件内的开始节点。如果此事件是开始节点，返回自己，否则返回面对面的开始节点 */
        get start(): OperableEventNode<T>;
        /**
         * 获取同一个事件内的结束节点。如果此事件是结束节点，返回自己，否则返回面对面的结束节点。
         *
         * 注意如果是final节点，会返回TAIL。
         */
        get end(): OperableEventNode<T> | EventNodeLike<NodeType.TAIL, T> | null;
        get isFinal(): boolean;
        private _time;
        get time(): UTime;
        set time(userTime: UTime);
        private _value;
        get value(): T;
        set value(userValue: T);
        private _evaluator;
        get evaluator(): UEvaluator;
        set evaluator(evaluator: UEvaluator);
        get previous(): OperableEventNode<T> | EventNodeLike<NodeType.HEAD, T> | null;
        get next(): OperableEventNode<T> | EventNodeLike<NodeType.TAIL, T> | null;
        get parentSeq(): OperableEventNodeSequenceSlice<T>;
        del(): void;
    }
    class OperableEventNodeSequenceSlice<T extends EventValueESType> extends Operable<EventNodeSequence<T>> {
        start?: number | undefined;
        end?: number | undefined;
        constructor(target: EventNodeSequence<T>, buffer: Operation[], chart: Chart, start?: number | undefined, end?: number | undefined);
        [Symbol.iterator](): Generator<OperableEventNode<T>, void, unknown>;
        get type(): EventType;
        getNodeAtBeats(time: UTime): OperableEventNode<T>;
        slice(start: number, end: number): OperableEventNodeSequenceSlice<T>;
        /**
         * 该方法不返回添加的节点对。
         *
         * This method does not return the added node pair.
         * @param param0
         * @returns
         */
        newPair({ time, end, start, evaluator, interpreteAs }: {
            time: UTime;
            end: T;
            start: T;
            /** 能代表求值器的东西，可以是缓动编号、模板缓动名称、缓动函数、缓动对象、求值器求值器本身 */
            evaluator?: UEvaluator;
            interpreteAs?: InterpreteAs;
        }): this;
    }
    type OperableJudgeLineProps = Pick<JudgeLine, "texture" | "cover" | "zOrder" | "anchor" | "rotatesWithFather" | "zIndex">;
    interface OperableJudgeLine extends OperableJudgeLineProps {
    }
    class OperableJudgeLine extends Operable<JudgeLine> {
        constructor(target: JudgeLine, buffer: Operation[], chart: Chart);
        get name(): string;
        set name(value: string);
        get id(): number;
        get father(): OperableJudgeLine | null;
        set father(value: OperableJudgeLine | JudgeLine | null);
        get children(): ReadonlySet<OperableJudgeLine>;
        get group(): JudgeLineGroup;
        set group(value: JudgeLineGroup);
        get nnLists(): ReadonlyMap<string, OperableNNListSlice>;
        get hnLists(): ReadonlyMap<string, OperableNNListSlice>;
        notes(start: number, end: number): Generator<OperableNote>;
        notes(): Generator<OperableNote>;
        getNNList(speed: number, yOffset: number, isHold: boolean): OperableNNListSlice;
        get eventLayers(): (EventLayer & {
            [K in keyof EventLayer]?: OperableEventNodeSequenceSlice<number>;
        })[];
        get extendedLayer(): {
            [K in keyof ExtendedLayer]?: OperableEventNodeSequenceSlice<EventValueESType>;
        };
        get speedSequence(): OperableEventNodeSequenceSlice<number> | undefined;
        setENS(layerId: number, typeStr: keyof EventLayer, value: EventNodeSequence): void;
        setExtendedENS<T extends ExtendedEventTypeName>(typeStr: T, value: EventNodeSequence | null): void;
        attachUI(ui: UIName): void;
        detachUI(ui: UIName): void;
        detachAllUI(): void;
        del(): void;
        /** 新增一个音符。 */
        newNote(params: Partial<Pick<NoteDataKPA, Exclude<keyof NoteDataKPA, "type" | "startTime" | "endTime" | "positionX">>> & {
            type: NoteType;
            startTime: UTime;
            endTime?: UTime;
            positionX: number;
        }): this;
    }
    class OperableNNListSlice extends Operable<NNList> {
        start?: number | undefined;
        end?: number | undefined;
        constructor(target: NNList, buffer: Operation[], chart: Chart, start?: number | undefined, end?: number | undefined);
        get speed(): number;
        get medianYOffset(): number;
        get id(): string;
        get effectiveBeats(): number;
        get parentLine(): OperableJudgeLine;
        /** Iterate over NoteNodes in this slice as OperableNoteNodes */
        [Symbol.iterator](): Generator<OperableNoteNode, void, unknown>;
        /** Get the NoteNode at a given time */
        getNodeOf(time: UTime): OperableNoteNode;
        /** Create a sub-slice of this NNList */
        slice(start: number, end: number): OperableNNListSlice;
        /** Delete notes in a time range */
        deleteTimeRange(start: UTime, end: UTime, updatesJump?: boolean): void;
        /** Insert a blank time range, shifting notes after pos */
        insertBlank(pos: UTime, length: UTime): void;
    }
    type OperableChartProps = Pick<Chart, ChartPropName>;
    interface OperableChart extends OperableChartProps {
    }
    class OperableChart extends Operable<Chart> {
        constructor(target: Chart, buffer: Operation[], chart: Chart);
        get judgeLines(): OperableJudgeLine[];
        get orphanLines(): OperableJudgeLine[];
        getJudgeLineById(id: number): OperableJudgeLine | undefined;
    }
    export function useToOperable(chart: Chart): ToOperable;
    export function operate(chart: Chart, fn: (o: ToOperable) => void): Operation[];
}
declare module "operation/index" {
    export * from "operation/basic";
    export * from "operation/event";
    export * from "operation/note";
    export * from "operation/line";
    export * from "operation/chart";
    export * from "operation/macro";
    export * from "operation/effect";
    export * from "operation/video";
    export * as ez from "operation/easy";
}
declare module "extra" {
    import type { Chart } from "chart";
    import { EventNodeSequence } from "event";
    import { type EventDataRPELike, type TimeT } from "chartTypes";
    import { PhiraAnimVar, PhiraEffect, PhiraExtraJson, PhiraVideo } from "extraTypes";
    import { RPEChartCompiler } from "rpeChartCompiler";
    /**
     * 将Phira的动画变量转换为RPE风格的事件数据列表
     *
     * Phira的动画变量与RPE事件共用同一套缓动编号，也没有贝塞尔缓动，
     * 所以可以直接一对一转换。
     *
     * 动画变量的时间被当作谱面绝对时间。
     *
     * @param animVar 常量或动画事件数组
     * @param from 区间起点，仅当animVar为常量时用到
     * @param to 区间终点，仅当animVar为常量时用到
     * @since 2.2.0
     */
    export function animVarToEventData(animVar: PhiraAnimVar<number>, from: TimeT, to: TimeT): EventDataRPELike<number>[];
    /**
     * 将谱面编译为Phira的extra.json
     *
     * @example
     * const extra = new ExtraJsonCompiler(chart).compile();
     */
    export class ExtraJsonCompiler {
        chart: Chart;
        /**
         * 用于编译动画变量，懒创建
         *
         * 因为模板缓动的展开结果会被缓存，所以整个生命周期内复用同一个实例。
         */
        protected rpeCompiler: RPEChartCompiler | null;
        constructor(chart: Chart);
        compile(): PhiraExtraJson;
        /**
         * 导出特效为Phira的`effects`数组
         *
         * 由谱面模型中的特效序列拆平而来，按起始时间升序。
         * 变量序列在构建时已保证关键帧不越出特效区间。
         *
         * @returns 特效列表
         * @since 2.3.0
         */
        dumpEffects(): PhiraEffect[];
        /**
         * 导出视频列表
         *
         * 每个视频的不透明度与变暗程度都由对应的全谱拉通序列在
         * 该视频播放区间内的片段编译而来。
         *
         * Phira的动画变量不支持贝塞尔缓动与表达式缓动，
         * 这两者会被{@linkcode RPEChartCompiler.interpolationStep}插值成折线。
         *
         * @returns 视频列表，空路径的节点会被跳过
         */
        dumpVideos(): PhiraVideo[];
        /**
         * 将数值序列的某个区间编译为Phira的动画变量
         * @see {@linkcode RPEChartCompiler.dumpAnimVar}
         */
        dumpAnimVar(sequence: EventNodeSequence<number>, from: number, to: number, offsetBeats?: number): PhiraAnimVar<number>;
    }
}
declare module "index" {
    export * from "time";
    export { default as TC } from "time";
    export * from "chartTypes";
    export * from "extraTypes";
    export * from "easing";
    export * from "evaluator";
    export * from "macro";
    export * from "event";
    export * from "note";
    export * from "judgeline";
    export * from "bpm";
    export * from "video";
    export * from "effect";
    export * from "noiseArea";
    export * from "util";
    export * from "chart";
    export * from "jumparray";
    export * as Op from "operation/index";
    export * from "version";
    export { default as Environment, KPAError } from "env";
    export { checkNoteDataShape, checkEventDataShape, checkEventPairDataShape, checkEventHeadDataShape, } from "dataCheck";
    export { RPEChartCompiler } from "rpeChartCompiler";
    export { ExtraJsonCompiler } from "extra";
    import { getExpressionEvaluatorContext } from "expressionEvaluatorContext";
    export { getExpressionEvaluatorContext };
}
