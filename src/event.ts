import type { Chart } from "./chart";
import { EventType, type TimeT, type EventDataKPA, type RGB, type EventDataRPELike, InterpreteAs, type ValueTypeOfEventType, type EventNodeSequenceDataKPA, type EventDataKPA2, type EventNodeSequenceDataKPA2, type EventNodeSequenceDataKPA3, type EventNodeHeadDataKPA3, type EventNodePairDataKPA3, type EventValueESType, EventValueType, EventValueTypeOfType, FinalEventStartNodeDataKPA2, EvaluatorType, EasingType } from "./chartTypes";
import { TemplateEasingLib, BezierEasing, Easing, rpeEasingArray, SegmentedEasing, linearEasing, fixedEasing, TemplateEasing, NormalEasing } from "./easing";
import { ColorEasedEvaluator, EasedEvaluator, ExpressionEvaluator, NumericEasedEvaluator, TextEasedEvaluator, VectorEasedEvaluator, type Evaluator } from "./evaluator";
import { JumpArray } from "./jumparray";

import TC from "./time";
import { type TimeCalculator } from "./bpm";
import { NodeType } from "./util";

import { err, ERROR_IDS, KPAError } from "./env";
import { checkEventDataShape, checkEventHeadDataShape, checkEventPairDataShape } from "./dataCheck";
import { JudgeLine } from "./judgeline";
import { EventMacro, EventMacroTime, EventMacroValue, Macroable } from "./macro";

/// #declaration:global
export class EventNodeLike<T extends NodeType, VT extends EventValueESType = number> {
    type: T;
    /** 后一个事件节点 */
    next: [EventStartNode<VT>, null, ENOrTail<VT>][T] | null = null;
    /** 前一个事件节点 */
    previous: [null, EventStartNode<VT>, ENOrHead<VT>][T] | null = null;
    /**
     * `declare` 而不是 `parentSeq!: …`：
     *
     * 带 `!` 断言又没有初始化器的字段，在 `useDefineForClassFields: true`（ES2022 默认）
     * 下会被发射成自有属性，把子类（`EventEndNode`）原型上的 get/set 访问器**遮蔽**掉，
     * 于是 end 节点的 `parentSeq` 恒为 undefined（事件面板"没选中事件"）。
     *
     * `declare` 只声明类型、不发射，访问器才能正常工作。
     */
    declare parentSeq: EventNodeSequence<VT>;
    constructor(type: T) {
        this.type = type;
    }
}
export type ENOrTail<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
export type ENOrHead<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
export type AnyEN<VT extends EventValueESType = number> = EventNode<VT> | EventNodeLike<NodeType.HEAD, VT> | EventNodeLike<NodeType.TAIL, VT>;
export type EvSoE<VT extends EventValueESType = number>    = EventEndNode<VT> | EventStartNode<VT>;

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
    linkedMacros: Set<EventMacro<Macroable>> = new Set();
    constructor(time: TimeT, value: VT) {
        super(NodeType.MIDDLE);
        this.time = TC.validateIp([...time]);
        this.value = value;
        if (typeof value === "number") {
            this.evaluator = NumericEasedEvaluator.default as unknown as Evaluator<VT>;
        } else if (typeof value === "string") {
            this.evaluator = TextEasedEvaluator.default as unknown as Evaluator<VT>;
        } else if (Array.isArray(value) && value.length !== 3) {
            // RGB以外的数组是数值向量（vec2 / vec4）
            this.evaluator = VectorEasedEvaluator.default as unknown as Evaluator<VT>;
        } else {
            this.evaluator = ColorEasedEvaluator.default as unknown as Evaluator<VT>;
        }
    }
    clone(offset?: TimeT): EventStartNode<VT> | EventEndNode<VT> {
        const ret = new (this.constructor as (typeof EventStartNode | typeof EventEndNode))
                        (offset ? TC.add(this.time, offset) : this.time, this.value);
        ret.evaluator = this.evaluator;
        return ret;
    }
    //#region 
    /**
     * 
     * @param data 
     * @param templates 
     * @returns 
     * @deprecated
     */
    static getEasing(data: EventDataKPA<EventValueESType>, templates: TemplateEasingLib, notSegmented = false): Easing {
        if (data.bezier) {
            const bp = data.bezierPoints
            const easing = new BezierEasing([bp[0], bp[1]], [bp[2], bp[3]]);
            return easing
        } else if (typeof data.easingType === "string") {
            return templates.get(data.easingType)!;
        } else if (typeof data.easingType === "number" && data.easingType !== 0) {
            return rpeEasingArray[data.easingType];
        } else if (data.start === data.end) {
            return fixedEasing;
        } else {
            return linearEasing;
        }
    }
    /**
     * 
     * @param data 
     * @param templates 
     * @returns 
     * @deprecated
     */
    static getEvaluator<VT extends EventValueESType>(data: EventDataKPA<VT>, templates: TemplateEasingLib, interpreteAs?: InterpreteAs): Evaluator<VT> {
        const left = data.easingLeft;
        const right = data.easingRight;
        const wrap = (easing: Easing): EasedEvaluator<VT> => {
            if (typeof data.start === "number") {
                return new NumericEasedEvaluator(easing) as unknown as EasedEvaluator<VT>;
            } else if (typeof data.start === "string") {
                return new TextEasedEvaluator(easing, interpreteAs) as unknown as EasedEvaluator<VT>;
            } else {
                return new ColorEasedEvaluator(easing) as unknown as EasedEvaluator<VT>;
            }
        };
        /*
         * 这里以前写的是 `left && right`，于是 `easingLeft: 0.0` 的左截段缓动
         * 会被当成"没有截段"整个丢掉：RPE编译器写出来的 `left: 0, right: 0.5`
         * 这种事件（截模板的前半段）读回来就变成了完整缓动。0 是合法窗口端点，
         * 只能按"字段存在且不是整整一段"来判断。
         */
        if (typeof left === "number" && typeof right === "number" && left < right && (left !== 0.0 || right !== 1.0)) {
            return wrap(new SegmentedEasing(EventNode.getEasing(data, templates), left, right))
        }
        if (data.bezier) {
            const bp = data.bezierPoints
            const easing = new BezierEasing([bp[0], bp[1]], [bp[2], bp[3]]);
            return wrap(easing)
        } else if (data.isParametric) {
            if (typeof data.easingType !== "string") {
                throw new Error("Invalid easing: " + data.easingType);
            }
            return new ExpressionEvaluator(data.easingType);
        } else if (typeof data.easingType === "string") {
            return wrap(templates.get(data.easingType)!);
        } else if (typeof data.easingType === "number" && data.easingType !== 0) {
            return wrap(rpeEasingArray[data.easingType]);
        } else if (data.start === data.end) {
            return wrap(fixedEasing);
        } else {
            return wrap(linearEasing);
        }
    }
    /**
     * constructs EventStartNode and EventEndNode from EventDataRPE
     * @param data 
     * @param templates 
     * @returns 
     */
    static fromEvent<VT extends RGB | number>(data: EventDataRPELike<VT>, chart: Chart): [EventStartNode<VT>, EventEndNode<VT>] {
        /*
         * `startTime` / `endTime` 可能是 `undefined`：老版本写坏的数据里，
         * 时刻被赋成 `undefined`，`JSON.stringify` 会直接丢掉这个字段。
         * 直接拿它建节点的话，后面 `TC.toBeats(undefined)` 会让整张谱面打不开。
         * 缺哪头就用另一头补，两边都缺就当 0。
         */
        const fallback: TimeT = data.startTime ?? data.endTime ?? [0, 0, 1];
        const start = new EventStartNode(data.startTime ?? fallback, data.start)
        const end = new EventEndNode(data.endTime ?? fallback, data.end);
        start.evaluator = EventNode.getEvaluator(data, chart.templateEasingLib);
        EventNode.connect(start, end);
        return [start, end]
    }
    static fromTextEvent(data: EventDataRPELike<string>, templates: TemplateEasingLib) : [EventStartNode<string>, EventEndNode<string>] {
        let startValue = data.start;
        let endValue = data.end;
        let interpreteAs: InterpreteAs = InterpreteAs.str;
        if (/%P%/.test(startValue) && /%P%/.test(endValue)) {
            startValue = startValue.replace(/%P%/g, "");
            endValue = endValue.replace(/%P%/g, "");
            if (startValue.includes(".") || startValue.includes("e") || startValue.includes("E")
            ||  endValue.includes(".") || endValue.includes("e") || endValue.includes("E")) {
                startValue = parseFloat(startValue) + "";
                endValue = parseFloat(endValue) + "";
                interpreteAs = InterpreteAs.float;
            } else {
                startValue = parseInt(startValue) + "";
                endValue = parseInt(endValue) + "";
                interpreteAs = InterpreteAs.int;
            }
        }
        const start = new EventStartNode<string>(data.startTime, startValue);
        const end = new EventEndNode<string>(data.endTime, endValue);
        start.evaluator = EventNode.getEvaluator(data, templates, (data as unknown as EventDataKPA).interpreteAs ?? interpreteAs);
        EventNode.connect(start, end)
        return [start, end]
    }
    static connect<VT extends EventValueESType>(node1: EventStartNode<VT>, node2: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>): void
    static connect<VT extends EventValueESType>(node1: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT>, node2: EventStartNode<VT>): void
    static connect<VT extends EventValueESType>(node1: ENOrHead<VT>, node2: ENOrTail<VT>): void {
        node1.next = node2;
        node2.previous = node1;
        if (node1 && node2) {
            node2.parentSeq = node1.parentSeq
        }
    }
    /**
     * 
     * @param endNode 
     * @param startNode 
     * @returns 应该在何范围内更新跳数组
     */
    static removeNodePair<VT extends EventValueESType>(endNode: EventEndNode<VT>, startNode: EventStartNode<VT>): [EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT>, EventStartNode<VT> | EventNodeLike<NodeType.TAIL,VT>] {
        const prev = endNode.previous;
        const next = startNode.next;
        prev.next = next;
        next.previous = prev;
        // 这里是把节点从链表上摘下来，置null作为“已脱离序列”的标记，
        // 运行时有 `if (!node.parentSeq) return` 之类的守卫，但类型上仍声明为非空
        endNode.previous = null as unknown as EventStartNode<VT>;
        startNode.next = null as unknown as EventEndNode<VT>;
        endNode.parentSeq = null as unknown as EventNodeSequence<VT>;
        startNode.parentSeq = null as unknown as EventNodeSequence<VT>; // 每亩的东西（
        return [this.previousStartOfStart(prev), this.nextStartOfEnd(next)]
    }
    static insert<VT extends EventValueESType>(node: EventStartNode<VT>, tarPrev: EventStartNode<VT>): [EventNodeLike<NodeType.HEAD, VT> | EventStartNode<VT>, EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>] {
        const tarNext = tarPrev.next;
        if (node.previous.type === NodeType.HEAD) {
            throw err.CANNOT_INSERT_BEFORE_HEAD();
        }
        this.connect(tarPrev, node.previous);
        node.parentSeq = node.previous.parentSeq;
        this.connect(node, tarNext);
        return [this.previousStartOfStart(tarPrev), this.nextStartOfEnd(tarNext)]
    }
    /**
     * 
     * @param node 
     * @returns the next node if it is a tailer, otherwise the next start node
     */
    static nextStartOfStart<VT extends EventValueESType>(node: EventStartNode<VT>) {
        return node.next.type === NodeType.TAIL ? node.next : node.next.next
    }
    /**
     * 
     * @param node 
     * @returns itself if node is a tailer, otherwise the next start node
     */
    static nextStartOfEnd<VT extends EventValueESType>(node: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>) {
        return node.type === NodeType.TAIL ? node : node.next
    }
    static previousStartOfStart<VT extends EventValueESType>(node: EventStartNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT> {
        return node.previous.type === NodeType.HEAD ? node.previous : node.previous.previous;
    }
    /**
     * It does not return the start node which form an event with it.
     * @param node 
     * @returns 
     */
    static secondPreviousStartOfEnd<VT extends EventValueESType>(node: EventEndNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.HEAD, VT> {
        return this.previousStartOfStart(node.previous);
    }
    static nextStartInJumpArray<VT extends EventValueESType>(node: EventStartNode<VT>): EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT> {
        if ((node.next as EventEndNode<VT>).next.isLastStart()) {
            return node.next.next!.next as EventNodeLike<NodeType.TAIL, VT>;
        } else {
            return node.next.next!;
        }
    }
    /**
     * 获得一对背靠背的节点。不适用于第一个StartNode
     * @param node 
     * @returns 
     */
    static getEndStart<VT extends EventValueESType>(node: EventStartNode<VT> | EventEndNode<VT>): [EventEndNode<VT>, EventStartNode<VT>] {
        if (node instanceof EventStartNode) {
            if (node.isFirstStart()) {
                throw new Error("Cannot get previous start node of the first start node");
            }
            return [<EventEndNode<VT>>node.previous, node]
        } else if (node instanceof EventEndNode) {
            return [node, node.next]
        } else {
            throw new Error("unreachable");
        }
    }
    static getStartEnd<VT extends EventValueESType>(node: EventStartNode<VT> | EventEndNode<VT>): [EventStartNode<VT>, EventEndNode<VT>] {
        if (node instanceof EventStartNode) {
            return [node, <EventEndNode<VT>>node.next]
        } else if (node instanceof EventEndNode) {
            return [<EventStartNode<VT>>node.previous, node]
        } else {
            throw new Error("unreachable");
        }
    }
    static setToNewOrderedArray<VT extends EventValueESType>(dest: TimeT, set: Set<EventStartNode<VT>>): [EventStartNode<VT>[], EventStartNode<VT>[]] {
        const nodes = [...set]
        nodes.sort((a, b) => TC.gt(a.time, b.time) ? 1 : -1);
        const offset = TC.sub(dest, nodes[0]!.time)
        return [nodes, nodes.map(node => node.clonePair(offset))]
    }
    static belongToSequence(nodes: Set<EventStartNode>, sequence: EventNodeSequence): boolean {
        for (const each of nodes) {
            if (each.parentSeq !== sequence) {
                return false;
            }
        }
        return true;
    }
    /**
     * 检验这些节点对是不是连续的
     * 如果不是不能封装为模板缓动
     * @param nodes 有序开始节点数组，必须都是带结束节点的（背靠背）（第一个除外）
     * @returns 
     */
    static isContinuous(nodes: EventStartNode[]) {
        const l = nodes.length;
        let nextNode = nodes[0]!;
        for (let i = 0; i < l - 1; i++) {
            const node = nextNode;
            nextNode = nodes[i + 1]!;
            if (node.next !== nextNode.previous) {
                return false;
            }
        }
        return true;
    }
    // #endregion
}

export class EventStartNode<VT extends EventValueESType = number> extends EventNode<VT> {
    override next: EventEndNode<VT> | EventNodeLike<NodeType.TAIL, VT>;
    override previous: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT>;
    macroTime: EventMacroTime | null = null;
    /** 
     * 对于速度事件，从0时刻到此节点的总积分
     */
    floorPosition: number = 0;
    constructor(time: TimeT, value: VT) {
        super(time, value);
    }
    override parentSeq: EventNodeSequence<VT>;
    /**
     * 因为是RPE和KPA共用的方法所以easingType可以为字符串
     * @returns 
     */
    dump(): EventDataKPA2<VT> {

        const endNode = this.next as EventEndNode<VT>;
        return {
            start: this.value,
            end: endNode.value,
            startTime: this.time,
            endTime: endNode.time,
            evaluator: this.evaluator.dumpFor(this)!,
            macroStart: this.macro?.dumpForNode(this),
            macroEnd: this.macro?.dumpForNode(endNode),
            macroStartTime: this.macroTime?.dumpForNode(this),
            // 没有macroEndTime
            startLinkedMacro: [...this.linkedMacros].map(macro => macro.dumpLinkForNode(this)),
            endLinkedMacro: [...endNode.linkedMacros].map(macro => macro.dumpLinkForNode(endNode))
        }
    }
    dumpAsFinal(): FinalEventStartNodeDataKPA2<VT> {
        return {
            start: this.value,
            startTime: this.time,
            evaluator: this.evaluator.dumpFor(this)!,
            macro: this.macro?.dumpForNode(this),
            macroTime: this.macroTime?.dumpForNode(this),
            linkedMacro: [...this.linkedMacros].map(macro => macro.dumpLinkForNode(this)),
        }
    }
    /** 导出为KPA3的首节点（时间固定为`[0,0,1]`，不写时间） */
    dumpAsHead(): EventNodeHeadDataKPA3<VT> {
        return {
            value: this.value,
            evaluator: this.evaluator.dumpFor(this)!,
            macro: this.macro?.dumpForNode(this),
            macroTime: this.macroTime?.dumpForNode(this),
            linkedMacro: [...this.linkedMacros].map(macro => macro.dumpLinkForNode(this)),
        }
    }
    getValueAt(seconds: number, timeCalculator: TimeCalculator): VT;
    getValueAt(beats: number): VT;
    getValueAt(beatsOrSecs: number, timeCalculator?: TimeCalculator): VT {
        // 除了尾部的开始节点，其他都有下个节点
        // 钩定型缓动也有
        if (this.next.type === NodeType.TAIL) {
            return this.value;
        }
        /*
         * 求值器可能没写（历史数据、或者某个操作把 `undefined` 写进来了）。
         * 这时候退化成"保持当前值"，不要让整条渲染链因为一个节点炸掉 ——
         * 事件画布是遍历所有序列画的，一个节点炸了整块都画不出来。
         */
        if (!this.evaluator) {
            return this.value;
        }
        return this.evaluator.eval(this as NonLastStartNode<VT>, beatsOrSecs, timeCalculator!);
    }
    getSpeedValueAt(this: EventStartNode<number>, beats: number) {
        if (this.next.type === NodeType.TAIL) {
            return this.value;
        }
        const timeDelta = TC.getDelta(this.next.time, this.time);
        const valueDelta = this.next.value - this.value;
        const current = beats - TC.toBeats(this.time);
        return this.value + linearEasing.getValue(current / timeDelta) * valueDelta;
    }
    /**
     * 积分获取位移
     */
    getLocalFloorPos(this: EventStartNode<number>, beats: number, timeCalculator: TimeCalculator) {
        return timeCalculator.segmentToSeconds(TC.toBeats(this.time), beats) * (this.value + this.getSpeedValueAt(beats)) / 2 * 120 // 每单位120px
    }
    getFullLocalFloorPos(this: EventStartNode<number>, timeCalculator: TimeCalculator) {
        if (this.next.type === NodeType.TAIL) {
            throw err.CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE();
        }
        const end = this.next;
        const endBeats = TC.toBeats(end.time)
        const startBeats = TC.toBeats(this.time)
        // 原来这里写反了，气死偶咧！
        return timeCalculator.segmentToSeconds(startBeats, endBeats) * (this.value + end.value) / 2 * 120
    }
    isFirstStart() {
        return this.previous && this.previous.type === NodeType.HEAD
    }
    isLastStart() {
        return this.next && this.next.type === NodeType.TAIL
    }
    isSpeed() {
        return this.parentSeq.type === EventType.speed;
    }
    override clone(offset?: TimeT): EventStartNode<VT> {
        return super.clone(offset) as EventStartNode<VT>;
    };
    clonePair(offset: TimeT): EventStartNode<VT> {
        const previous = this.previous;
        const isFirst = previous.type === NodeType.HEAD;
        const endNode = isFirst ? null : (this.previous as EventEndNode<VT>).clone(offset);
        const startNode = this.clone(offset);
        if (!isFirst)
            EventNode.connect(endNode as EventEndNode<VT>, startNode);
        return startNode;
    };
}

export type NonLastStartNode<VT extends EventValueESType> = EventStartNode<VT> & {next: EventEndNode<VT>}

export class EventEndNode<VT extends EventValueESType = number> extends EventNode<VT> {
    override next!: EventStartNode<VT>;
    override previous!: EventStartNode<VT>;

    // @ts-expect-error 这里没有类型安全问题
    override get parentSeq(): EventNodeSequence<VT> {return this.previous?.parentSeq || null}
    override set parentSeq(_parent: EventNodeSequence<VT>) {}
    constructor(time: TimeT, value: VT) {
        super(time, value);
    }
    getValueAt(beats: number) {
        return this.previous.getValueAt(beats);
    }
    override clone(offset?: TimeT): EventEndNode<VT> {
        return super.clone(offset) as EventEndNode<VT>;
    }
}


export enum Monotonicity {
    increasing,
    decreasing,
    swinging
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
export class EventNodeSequence<VT extends EventValueESType = number> { // 泛型的传染性这一块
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
    monotonicity: Monotonicity = Monotonicity.swinging;

    /**
     * 使用了该序列的判定线，当前仅用于速度事件对fp的更新
     */
    consumerLines = new Set<JudgeLine>;

    constructor(public type: EventType, public effectiveBeats: number) {
        this.head = new EventNodeLike(NodeType.HEAD);
        this.tail = new EventNodeLike(NodeType.TAIL);
        this.head.parentSeq = this.tail.parentSeq = this;
        this.listLength = 1;
    }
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
    static getDefaultValueFromEventType(type: EventType, emptyEvents: boolean = false) {
        
        return type === EventType.speed                               ? (emptyEvents ? 0 : 10) :
               type === EventType.scaleX || type === EventType.scaleY ? 1.0 :
               type === EventType.text                                ? ""  :
               type === EventType.color                               ? [255, 255, 255] :
               type === EventType.video                               ? ""  :
               type === EventType.videoAlpha                          ? 1   :
               type === EventType.effect                              ? ""  :
               // vec的长度由数据决定，这里只能给个最小长度；空序列不会真的被求值
               type === EventType.effectVarVector                     ? [0, 0] :
               0
    }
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
    static fromRPEJSON<T extends EventType, VT extends EventValueESType = number>(type: T, data: EventDataRPELike<VT>[], chart: Chart, pos: string, endValue?: VT) {
        const {templateEasingLib: templates} = chart
        data.sort((a, b) => TC.cmp(a.startTime, b.startTime));
        const length = data.length;
        const seq = new EventNodeSequence<VT>(
            type,
            type === EventType.easing && length > 0 ? TC.toBeats(data[length - 1]!.endTime) : chart.effectiveBeats
        );
        let listLength = length;
        let lastEnd: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT> = seq.head;
        // 如果第一个事件不从0时间开始，那么添加一对面对面节点来垫底
        if (data[0] && TC.ne(data[0].startTime, [0, 0, 1])) {
            const value = data[0].start
            const start = new EventStartNode<VT>([0, 0, 1], value as VT);
            const end = new EventEndNode<VT>(data[0].startTime, value as VT);
            EventNode.connect(lastEnd, start);
            EventNode.connect(start, end);
            lastEnd = end;
        }

        // 当前仅用于检查时间递增
        let lastEndTime: TimeT = [0, 0, 1];

        // 读取事件列表
        for (let index = 0; index < length; index++) {
            const event = data[index]!;
            const [start, end] = (type === EventType.text
                                ? EventNode.fromTextEvent(event as EventDataRPELike<string>, templates)
                                : EventNode.fromEvent(event as EventDataRPELike<number | RGB>, chart)) as unknown as [EventStartNode<VT>, EventEndNode<VT>];
            if (TC.lt(event.startTime, lastEndTime)) { // event.startTime < lastEndTime
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${index}] and the previous`).warn(start)
            }
            if (!TC.lt(event.startTime, event.endTime)) {
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${index}]`).warn(start)
            }
            lastEndTime = event.endTime;
            // 刚开始时，上个节点是头
            if (lastEnd.type === NodeType.HEAD) {
                EventNode.connect(lastEnd, start)
            // 如果上一个是钩定事件，那么一块捋平
            } else if (lastEnd.value === lastEnd.previous.value && lastEnd.previous.evaluator instanceof EasedEvaluator) {
                lastEnd.time = start.time
                EventNode.connect(lastEnd, start)
            
            // 如果上一个事件的结束时间和下一个事件的开始时间不一样，那么中间插入一对面对面节点
            } else if (TC.toBeats(lastEnd.time) !== TC.toBeats(start.time)) {
                const val = lastEnd.value;
                const midStart = new EventStartNode(lastEnd.time, val);
                const midEnd = new EventEndNode(start.time, val);
                midStart.evaluator = lastEnd.previous.evaluator;
                EventNode.connect(lastEnd, midStart);
                EventNode.connect(midStart, midEnd);
                EventNode.connect(midEnd, start)
                listLength++;
            // 最后应该就是上一个事件和这个事件首尾相接的情况
            } else {
                
                EventNode.connect(lastEnd, start)
            }
            
            lastEnd = end;
        }
        const last = lastEnd;
        /*
         * 空事件列表（RPE 里很常见，比如 `rotateEvents: []`）时 last 还是 HEAD，
         * 它没有 value。以前这里直接把 `undefined` 当成尾巴节点的值，之后只要
         * 参与累加就会变成 NaN（多层速度合并、图层叠加求值都会中招）。
         *
         * 这里取的是「空事件列表」的值而不是新建序列的初值：空层什么都不贡献，
         * 速度是 0 而不是 1x 时的 10（10 只用于 {@linkcode newSeq} 这种新建序列）。
         * 其余类型同一套默认值：位移/旋转/不透明度 0、缩放 1、颜色白、文本空串。
         */
        const lastValue = last.type === NodeType.HEAD
            ? EventNodeSequence.getDefaultValueFromEventType(type, true)
            : (last as EventEndNode<VT>).value;
        const tail = new EventStartNode<VT>(
            last.type === NodeType.HEAD ? [0, 0, 1] : last.time,
            (endValue ?? lastValue) as VT
        );
        EventNode.connect(last, tail);
        // last can be a header, in which case easing is undefined.
        // then we use the easing that initialized in the EventStartNode constructor.
        tail.evaluator = last.previous?.evaluator ?? tail.evaluator;
        EventNode.connect(tail, seq.tail)
        seq.listLength = listLength;
        seq.initJump();
        if (!tail.parentSeq) {
            console.log("tail.parentSeq is falsy")
        }
        if (type === EventType.speed) {
            const speedSeq = seq as unknown as SpeedENS;
            speedSeq.updateFloorPositionAfter(speedSeq.head.next!, chart.timeCalculator)
        }
        return seq;
    }
    /**
     * 从KPAJSON 2.x数据创建一个事件序列。
     * @param type 事件类型（不是数值类型，也不是数值ECMAScript类型）
     * @param data 事件数据的数组
     * @param chart 
     * @param pos 当前事件序列应当具有什么ID（用于报错和警告）
     * @param finalNodeData 最终节点数据
     * @returns 
     */
    static fromKPA2JSON<T extends EventType, VT extends EventValueESType = number>(
        type: T,
        data: EventDataKPA2<VT>[],
        chart: Chart,
        pos: string,
        finalNodeData: FinalEventStartNodeDataKPA2<VT>
    )
    {
        const length = data.length;
        const seq = new EventNodeSequence<VT>(
            type,
            type === EventType.easing
                ? TC.toBeats(data[length - 1]!.endTime)
                : chart.effectiveBeats);
        const listLength = length;
        let lastEnd: EventEndNode<VT> | EventNodeLike<NodeType.HEAD, VT> = seq.head;
        // 如果第一个事件不从0时间开始，那么添加一对面对面节点来垫背
        if (data[0] && TC.ne(data[0].startTime, [0, 0, 1])) {
            const value = data[0].start
            const start = new EventStartNode<VT>([0, 0, 1], value as VT);
            const end = new EventEndNode<VT>(data[0].startTime, value as VT);
            EventNode.connect(lastEnd, start);
            EventNode.connect(start, end);
            lastEnd = end;
        }

        const valueType = (type === EventType.color ? EventValueType.color
                        : type === EventType.text  ? EventValueType.text
                        // 长度3的数组默认会被当成颜色，特效变量必须强制按向量处理
                        : type === EventType.effectVarVector ? EventValueType.vector
                        : EventValueType.numeric) as EventValueTypeOfType<VT>;



        let lastEndTime: TimeT = [0, 0, 1];
        for (let index = 0; index < length; index++) {
            const event = data[index]!;

            // 形状检查放在**构造之前**：坏字段只记警告，不拦着加载
            checkEventDataShape(event, `${pos}.events[${index}]`);

            const [start, end] = chart.createEventFromData<VT>(event, valueType, `${pos}.events[${index}]`);
            start.parentSeq = seq;
            end.parentSeq = seq;

            // 收集被截的模板缓动
            const evaluator = start.evaluator;
            if (evaluator instanceof EasedEvaluator && evaluator.easing instanceof SegmentedEasing && evaluator.easing.easing instanceof TemplateEasing) {
                chart.segmentedTemplates.set(evaluator.easing as any, [pos, start.time]);
            }
            // 从前面复制了，复用性减一
            // KPA2没有更改RPE的按事件存储的机制。
            if (TC.lt(event.startTime, lastEndTime)) { // event.startTime < lastEndTime
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${index}] and the previous`).warn(start)
            }
            if (!TC.lt(event.startTime, event.endTime)) {
                if (TC.eq(event.startTime, event.endTime)) {
                    // 零长事件直接忽略，并认为已经修复
                    err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${index}]`).fix(start);
                    continue;
                } else {
                    err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${pos}.events[${index}]`).warn(start)
                }
            }
            if (lastEnd.type === NodeType.HEAD) {
                EventNode.connect(lastEnd, start)
            } else if (TC.gt(event.startTime, lastEndTime)) {
                err.EVENT_NODE_NOT_DENSE(`${pos}.events[${index}]`).warn(start);
                const mid = new EventStartNode(lastEndTime, start.value);
                const midEnd = new EventEndNode(event.startTime, end.value);
                EventNode.connect(lastEnd, mid);
                EventNode.connect(mid, midEnd);
                EventNode.connect(midEnd, start);
            } else {
                EventNode.connect(lastEnd, start)
            }
            
            lastEndTime = event.endTime;
            lastEnd = end;
        }
        const last = lastEnd;
        const final = chart.createFinalEventStartNodeFromData(
            finalNodeData || {
                // @ts-expect-error 简化写法
                start: last.value ?? this.getDefaultValueFromEventType(type),
                // @ts-expect-error 极其边缘情况，finalNodeData只有在内测的谱面里面才可能为null，且last一般都有值
                startTime: last.time,
                evaluator: {
                    type: EvaluatorType.eased,
                    easing: {
                        type: EasingType.normal,
                        identifier: linearEasing.rpeId
                    }
                }
            } satisfies FinalEventStartNodeDataKPA2<any>,
            valueType,
            pos + ".finalNode"
        );
        EventNode.connect(last, final);
        EventNode.connect(final, seq.tail)
        seq.listLength = listLength;
        seq.initJump();
        if (!final.parentSeq) {
            console.log("tail.parentSeq is falsy")
        }
        if (type === EventType.speed) {
            const speedSeq = seq as unknown as SpeedENS;
            speedSeq.updateFloorPositionAfter(speedSeq.head.next!, chart.timeCalculator)
        }
        return seq;
    }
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
    static fromKPA3JSON<T extends EventType, VT extends EventValueESType = number>(
        type: T,
        data: EventNodeSequenceDataKPA3<VT>,
        chart: Chart,
        pos: string
    ): EventNodeSequence<VT> {
        const pairs = data.pairs ?? [];
        const seq = new EventNodeSequence<VT>(
            type,
            type === EventType.easing && pairs.length > 0
                ? TC.toBeats(pairs[pairs.length - 1]!.time)
                : chart.effectiveBeats
        );
        const valueType = (type === EventType.color ? EventValueType.color
                        : type === EventType.text  ? EventValueType.text
                        // 长度3的数组默认会被当成颜色，特效变量必须强制按向量处理
                        : type === EventType.effectVarVector ? EventValueType.vector
                        : EventValueType.numeric) as EventValueTypeOfType<VT>;

        /** 模板缓动的截段要记下来，和旧格式的解析保持一致 */
        const collectSegmentedTemplate = (node: EventStartNode<VT>) => {
            const evaluator = node.evaluator;
            if (evaluator instanceof EasedEvaluator
                && evaluator.easing instanceof SegmentedEasing
                && evaluator.easing.easing instanceof TemplateEasing) {
                chart.segmentedTemplates.set(evaluator.easing as any, [pos, node.time]);
            }
        };

        // 首节点：时间固定为 [0,0,1]
        const headData = data.head;
        const head = new EventStartNode<VT>(
            [0, 0, 1],
            (headData?.value ?? EventNodeSequence.getDefaultValueFromEventType(type)) as VT
        );
        head.parentSeq = seq;
        if (headData) {
            // 形状检查放在构造之前：坏字段只记警告，不拦着加载
            checkEventHeadDataShape(headData, `${pos}.head`);
            chart.bindEvaluator(head, headData.evaluator, valueType, `${pos}.head`);
            if (headData.macro) {
                chart.bindValueMacro(head, headData.macro, `${pos}.head`);
            }
            if (headData.macroTime) {
                chart.bindTimeMacro(head, headData.macroTime, `${pos}.head`);
            }
            for (const macroLink of headData.linkedMacro ?? []) {
                chart.linkMacro(head, macroLink, `${pos}.head`);
            }
            collectSegmentedTemplate(head);
        }
        EventNode.connect(seq.head, head);

        let last: EventStartNode<VT> = head;
        let lastTime: TimeT = [0, 0, 1];
        for (let index = 0; index < pairs.length; index++) {
            const pair = pairs[index]!;
            const at = `${pos}.pairs[${index}]`;
            checkEventPairDataShape(pair, at);

            const end = new EventEndNode<VT>(pair.time, pair.end);
            const start = new EventStartNode<VT>(pair.time, pair.start);
            end.parentSeq = seq;
            start.parentSeq = seq;
            chart.bindEvaluator(start, pair.evaluator, valueType, at);
            if (pair.macroEnd) {
                chart.bindValueMacro(end, pair.macroEnd, at);
            }
            for (const macroLink of pair.endLinkedMacro ?? []) {
                chart.linkMacro(end, macroLink, at);
            }
            if (pair.macroStart) {
                chart.bindValueMacro(start, pair.macroStart, at);
            }
            if (pair.macroStartTime) {
                chart.bindTimeMacro(start, pair.macroStartTime, at);
            }
            for (const macroLink of pair.startLinkedMacro ?? []) {
                chart.linkMacro(start, macroLink, at);
            }
            collectSegmentedTemplate(start);

            if (!TC.gt(pair.time, lastTime)) {
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${at} and the previous`).warn(start);
            }

            EventNode.connect(last, end);
            EventNode.connect(end, start);
            last = start;
            lastTime = pair.time;
        }
        EventNode.connect(last, seq.tail);
        seq.listLength = pairs.length;
        seq.initJump();
        if (type === EventType.speed) {
            const speedSeq = seq as unknown as SpeedENS;
            speedSeq.updateFloorPositionAfter(speedSeq.head.next!, chart.timeCalculator);
        }
        return seq;
    }
    /**
     * 生成一个新的事件节点序列，仅拥有一个节点。
     * 需要分配ID！！！！！！
     * @param type 
     * @param effectiveBeats 
     * @returns 
     */
    static newSeq<T extends EventType>(
        type: T,
        effectiveBeats: number
    ): EventNodeSequence<ValueTypeOfEventType<T>>
    {
        type V = ValueTypeOfEventType<T>
        const sequence = new EventNodeSequence<V>(type, effectiveBeats);
        const node = new EventStartNode<V>(
            [0, 0, 1],
            EventNodeSequence.getDefaultValueFromEventType(type) as V
        );
        EventNode.connect(sequence.head, node)
        EventNode.connect(node, sequence.tail)
        sequence.initJump();
        return sequence;
    }
    initJump() {
        const originalListLength = this.listLength;
        const effectiveBeats: number = this.effectiveBeats;
        if (this.head.next === this.tail.previous) {
            return;
        }
        this.jump = new JumpArray<AnyEN<VT>>(
            this.head,
            this.tail,
            originalListLength,
            effectiveBeats,
            (node) => {
                if (node.type === NodeType.TAIL) {
                    return [null, null]
                }
                if (node.type === NodeType.HEAD) {
                    const headNext = node.next!;
                    if (headNext.next.type === NodeType.TAIL) {
                        return [0, headNext.next]
                    }
                    return [0, headNext]
                }
                const endNode = (node as EventStartNode<VT>).next as EventEndNode<VT>;
                const time = TC.toBeats(endNode.time);
                const nextNode = endNode.next;
                if (nextNode.next.type === NodeType.TAIL) {
                    return [time, nextNode.next] // Tailer代替最后一个StartNode去占位
                } else {
                    return [time, nextNode]
                }
            },
            (node: AnyEN<VT>, beats: number) => {
                // 跳数组只会在MIDDLE节点之间回调，HEAD/TAIL不会进来
                const startNode = node as EventStartNode<VT>;
                return TC.toBeats((startNode.next as EventEndNode<VT>).time) > beats ? false : EventNode.nextStartInJumpArray(startNode)
            },
            (node: AnyEN<VT>) => {
                return node.next && node.next.type === NodeType.TAIL ? node.next : node;
            }
            )
    }
    updateJump(from: ENOrHead<VT>, to: ENOrTail<VT>) {
        if (!this.jump || this.effectiveBeats !== this.jump.effectiveBeats) {
            this.initJump();

        }
        this.jump!.updateRange(from, to);
    }
    getNodeAt(beats: number, usePrev: boolean = false): EventStartNode<VT> {
        let node 
            = this.jump?.getNodeAt(beats) as (EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>)
                || this.head.next as (EventStartNode<VT> | EventNodeLike<NodeType.TAIL, VT>);
        if (node.type === NodeType.TAIL) {
            const lastStart = node.previous!;

            /*
             * JumpArray 用 TAIL 代替末尾起始节点占位（末尾 StartNode 没有
             * end 节点）。usePrev 的左开右闭语义只在**正好落在末尾起始节点
             * 时刻**才应该回退到前一个 start；如果已经越过它（落在末尾无限段），
             * 前驱仍然应该是 lastStart 自己。无脑 previous^3 会让拖动末尾起始
             * 节点时把它插到上一段之前，链表时序倒挂。
             */
            if (
                usePrev &&
                TC.toBeats(lastStart.time) === beats &&
                lastStart.previous &&
                lastStart.previous.type !== NodeType.HEAD
            ) {
                return lastStart.previous.previous as EventStartNode<VT>;
            }

            // 最后一个事件节点本身具有无限延伸的特性
            return lastStart;
        }
        if (usePrev && TC.toBeats(node.time) === beats) {
            const prev = node.previous;
            if (!(prev.type === NodeType.HEAD)) {
                node = prev.previous;
            }
        }
        if (TC.toBeats(node.time) > beats && beats >= 0) {
            console.warn("Got a node after the given beats. This would only happen when the given beats is negative. Beats and Node:", beats, node)
        }
        return node;
    }
    getValueAt(beats: number, usePrev: boolean = false): VT {
        return this.getNodeAt(beats, usePrev).getValueAt(beats);
    }
    getValueAtBySecs(beats: number, seconds: number, timeCalculator: TimeCalculator, usePrev: boolean = false) {
        return this.getNodeAt(beats, usePrev).getValueAt(seconds, timeCalculator);
    }
    getFloorPositionAt(this: EventNodeSequence<number>, beats: number, timeCalculator: TimeCalculator) {
        const node: EventStartNode<number> = this.getNodeAt(beats);
        const value = node.getLocalFloorPos(beats, timeCalculator) + node.floorPosition;
        if (isNaN(value)) {
            throw new Error(`FloorPosition is NaN at beats ${beats} in sequence '${this.id}'`);
        }
        return value
    }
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
    updateFloorPositionAfter(this: SpeedENS, node: EventStartNode, tc: TimeCalculator): void {
        let currentFP: number;
        if (node.floorPosition) {
            currentFP = node.floorPosition;
        } else if (node.previous.type !== NodeType.HEAD) {
            const prevStart = node.previous.previous;
            currentFP = prevStart.floorPosition + prevStart.getFullLocalFloorPos(tc);
        } else {
            node.floorPosition = currentFP = 0;
        }
        while (true) {
            const canBeEnd = node.next;
            if (canBeEnd.type === NodeType.TAIL) {
                break;
            }
            currentFP += node.getFullLocalFloorPos(tc);
            node = canBeEnd.next;
            node.floorPosition = currentFP
        }
    }
    /**
     * 导出为KPA3的事件序列数据
     *
     * 首节点单独存一份（时间固定`[0,0,1]`），剩下的节点**每两个一组**：
     * 同一时刻的结束节点接下一个开始节点。结构上强制稠密。
     */
    dump(): EventNodeSequenceDataKPA3<VT> {
        const first: EventStartNode<VT> = this.head.next!;
        const pairs: EventNodePairDataKPA3<VT>[] = [];
        let node: EventStartNode<VT> = first;

        while (true) {
            const end = node.next;
            if (end.type === NodeType.TAIL) {
                break;
            }
            const start = end.next as EventStartNode<VT>;
            pairs.push({
                time: end.time,
                end: end.value,
                start: start.value,
                evaluator: start.evaluator.dumpFor(start)!,
                macroEnd: end.macro?.dumpForNode(end),
                endLinkedMacro: [...end.linkedMacros].map(macro => macro.dumpLinkForNode(end)),
                macroStart: start.macro?.dumpForNode(start),
                macroStartTime: start.macroTime?.dumpForNode(start),
                startLinkedMacro: [...start.linkedMacros].map(macro => macro.dumpLinkForNode(start)),
            });
            node = start;
        }

        return {
            type: this.type,
            id: this.id,
            head: first.dumpAsHead(),
            pairs,
        };
    }

    getNodesFromOneAndRangeRight(node: EventStartNode<VT>, rangeRight: TimeT): EventStartNode<VT>[] {
        const arr: EventStartNode<VT>[] = []
        for (; !TC.gt(node.time, rangeRight); ) {
            const next = node.next;
            arr.push(node);
            if (next.type === NodeType.TAIL) {
                break;
            }
            node = next.next;
        }
        return arr;
    }
    getNodesAfterOne(node: EventStartNode<VT>): EventStartNode<VT>[] {
        const arr: EventStartNode<VT>[] = []
        while (true) {
            const next = node.next;
            if (next.type === NodeType.TAIL) {
                break;
            }
            node = next.next;
            arr.push(node);
        }
        return arr;
    }
    /**
     * 将多个事件层上的数值性事件节点序列合为一个
     * 
     * 目前仅用于速度序列，因为就他是线性的（
     * 
     * 会创建新序列
     * @param sequences 
     * @throws {KPAError<ERROR_IDS.NEEDS_AT_LEAST_ONE_ENS>}
     */
    static mergeSequences(sequences: EventNodeSequence[]) {
        if (sequences.length < 1) {
            throw err.NEEDS_AT_LEAST_ONE_ENS();
        }
        const dest = EventNodeSequence.newSeq(EventType.speed, sequences[0].effectiveBeats);
        dest.head.next!.value = 0;
        dest.id = sequences[0]!.id + "_merged";
        for (const seq of sequences) {
            if (seq.type !== EventType.speed) {
                throw err.SEQUENCE_TYPE_NOT_CONSISTENT("speed", EventType[seq.type]);
            }
            /*
             * 兜底：head 值不是有限数（undefined / NaN）的序列不能参与合并，
             * 否则加出来就是 NaN，再顺着 updateFloorPositionAfter 把整条序列的
             * floorPosition 全污染掉。
             *
             * 注意 RPE 里“没有速度事件的层”（`speedEvents: []`）在
             * {@linkcode JudgeLine.fromRPEJSON} 就已经被剔除了，不会走到这里。
             */
            const baseSpeed: unknown = seq.head.next!.value;
            if (typeof baseSpeed !== "number" || !Number.isFinite(baseSpeed)) {
                continue;
            }
            const nodesToChange: [EventStartNode | EventEndNode, number][] = [];
            const inserts: [toInsert: EventStartNode, targetBeats: number][] = [];
            let endNode = seq.head.next!.next;
            // 这里是背靠背遍历，不是面对面遍历
            // 我把节点关系都写这里了，通义灵码还不会看，乱给补全，罚他看114514遍
            while (endNode.type !== NodeType.TAIL) {
                const startNode = endNode.next;
                const endTime = endNode.time;
                const endBeats = TC.toBeats(endTime);
                const targetStart = dest.getNodeAt(endBeats)
                if (TC.eq(targetStart.time, endTime)) {
                    const targetEnd = targetStart.previous as EventEndNode;
                    nodesToChange.push([targetStart, startNode.value]);
                    nodesToChange.push([targetEnd, endNode.value]);
                } else {
                    const newEnd = new EventEndNode(endTime, endNode.value + targetStart.getValueAt(endBeats));
                    const newStart = new EventStartNode(endTime, startNode.value + targetStart.getValueAt(endBeats));
                    EventNode.connect(newEnd, newStart);
                    inserts.push([newStart, endBeats]);
                }
                endNode = startNode.next;
            }
            dest.head.next!.value += baseSpeed;
            const len1 = nodesToChange.length;
            for (let i = 0; i < len1; i++) {
                const tup = nodesToChange[i]!;
                tup[0].value += tup[1];
            }
            const len2 = inserts.length;
            for (let i = 0; i < len2; i++) {
                const tup = inserts[i];
                // 这都updateJump
                dest.updateJump(...EventNode.insert(tup[0], dest.getNodeAt(tup[1])));
            }
        }
        dest.initJump();
        return dest;
    }
    checkErrors() {
        let currentNode: EventStartNode<VT> = this.head.next!;
        if (TC.ne(currentNode.time, [0, 0, 1])) {
            err.EVENT_NODE_NOT_DENSE(`${this.id}, ${currentNode.time}`).fix(currentNode);
            currentNode.time = [0, 0, 1];
        }
        const endNode = currentNode.next;
        if (endNode.type === NodeType.TAIL) {
            return;
        }

        let lastEnd: EventEndNode<VT> = endNode;
        currentNode = endNode.next;
        while (true) {
            const evaluator = currentNode.evaluator;
            if (this.type === EventType.easing && evaluator instanceof EasedEvaluator && evaluator.easing instanceof TemplateEasing) {
                if (TemplateEasing.checkCircularReference(this as unknown as EventNodeSequence<number>, evaluator.easing)) {
                    err.TEMPLATE_EASING_CIRCULAR_REFERENCE(this.id).warn();
                }
            }
            if (evaluator instanceof EasedEvaluator && evaluator.easing instanceof SegmentedEasing) {
                const easing = evaluator.easing;
                const inner = easing.easing;
                if (inner.getValue(easing.left) === inner.getValue(easing.right)) {
                    err.EASING_DELTA_CANNOT_BE_ZERO(this.id, currentNode.time).warn();
                }
            }
            const endNode = currentNode.next;
            if (endNode.type === NodeType.TAIL) {
                break;
            }
            if (!TC.gt(endNode.time, currentNode.time)) {
                err.EVENT_NODE_TIME_NOT_INCREMENTAL(`${this.id}, ${currentNode.time}`).warn(currentNode);
            }
            if (TC.ne(lastEnd.time, currentNode.time)) {
                err.EVENT_NODE_NOT_DENSE(`${this.id}, ${currentNode.time}`).warn(currentNode);
            }
            currentNode = (currentNode.next as EventEndNode<VT>).next;
            lastEnd = endNode;
        }
    }
    hasReferenceTo(this: EventNodeSequence<number>, seq: EventNodeSequence<number>) {
        
        let node = this.head.next!;
        while (true) {
            const endNode = node.next;
            if (endNode.type === NodeType.TAIL) {
                break;
            }
            const evaluator = node.evaluator;
            if (evaluator instanceof EasedEvaluator && evaluator.easing instanceof TemplateEasing) {
                if (TemplateEasing.checkCircularReference(seq, evaluator.easing as TemplateEasing)) {
                    return true;
                }
            }
            node = endNode.next;
        }
    }
}

export type SpeedENS = EventNodeSequence<number> & { type: EventType.speed };

/// #enddeclaration
