import type { Chart } from "../chart";
import { EventType, VideoScale, type EventValueESType, type TimeT } from "../chartTypes";
import { TemplateEasing, TemplateEasingLib } from "../easing";
import { err } from "../env";
import { Evaluator, EasedEvaluator, NumericEasedEvaluator } from "../evaluator";
import { EventEndNode, EventStartNode, EventNodeSequence, EventNode, SpeedENS, NonLastStartNode, EventNodeLike } from "../event";
import TC from "../time";
import { NodeType } from "../util";
import { ComplexOperation, LazyOperation, Operation, UnionOperation } from "./basic";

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
    updatesEditor = true;
    endNode: EventEndNode<any>;
    startNode: EventStartNode<any>;
    sequence: EventNodeSequence<any>;
    originalPrev: EventStartNode<any>;
    updatesFP = false;
    constructor(node: EventStartNode<any>, updatesFP = true) {
        super();
        if (node.previous === null) {
            this.ineffective = true;
            return;
        }
        if (node.isFirstStart()) {
            this.ineffective = true;
            return;
        }
        /*
         * 先取出一对节点，再读 `parentSeq`。
         *
         * 这里原来先写 `this.sequence = this.startNode.parentSeq`，可
         * `this.startNode` 到下一行才赋值 —— 永远是 `undefined`，构造直接抛
         * `Cannot read properties of undefined`，删除操作整个失效
         *（表现就是"速度事件删不掉"，任何事件类型都受影响）。
         */
        [this.endNode, this.startNode] = EventNode.getEndStart(node);

        this.sequence = this.startNode.parentSeq;
        if (!this.sequence) {
            throw err.PARENT_SEQUENCE_NOT_FOUND(node.time);
        }
        if (node.isSpeed()) {
            this.updatesFP = updatesFP;
        }
        this.originalPrev = (<EventEndNode>node.previous).previous;
    }
    do(chart: Chart) {
        this.sequence.updateJump(...EventNode.removeNodePair(this.endNode, this.startNode))
        if (this.updatesFP) {
            // updatesFP的校验确保了序列为速度序列
            (this.sequence as SpeedENS).updateFloorPositionAfter(this.originalPrev, chart.timeCalculator) 
        }
        
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        }
    }
    undo(chart: Chart) {
        this.sequence.updateJump(...EventNode.insert(this.startNode, this.originalPrev))
        if (this.updatesFP) {
            (this.sequence as SpeedENS).updateFloorPositionAfter(this.originalPrev, chart.timeCalculator) 
        }
        
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        }
    }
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
export class EventNodePairInsertOperation <VT extends EventValueESType> extends Operation {
    updatesEditor = true
    node: EventStartNode<VT>;
    tarPrev: EventStartNode<VT>;
    sequence: EventNodeSequence<VT>;
    originalValue: VT;
    value: VT;
    updatesFP = false;
    /**
     * 
     * @param node 要插入的节点 the node to insert 
     * @param targetPrevious 要插在谁后面 The node to insert after, accessed through `EventNodeSequence.getNodeAt(TC.toBeats(node))`
     */
    constructor(node: EventStartNode<VT>, targetPrevious: EventStartNode<VT>, updatesFP = true) {
        super()
        this.node = node;
        this.tarPrev = targetPrevious
        this.sequence = targetPrevious.parentSeq
        if (TC.eq(node.time, targetPrevious.time)) {
            throw err.SEQUENCE_NODE_TIME_OCCUPIED(node.time, this.sequence.id);
        }
        if (!this.sequence) {
            throw err.PARENT_SEQUENCE_NOT_FOUND(targetPrevious?.time);
        }
        this.updatesFP = updatesFP && targetPrevious.isSpeed();
    }
    do(chart: Chart) {
        const [endNode, startNode] = EventNode.insert(this.node, this.tarPrev);
        this.sequence.updateJump(endNode, startNode)
        if (this.updatesFP) {
            // updatesFP的校验确保了序列为速度序列
            (this.sequence as unknown as SpeedENS).updateFloorPositionAfter(this.tarPrev as unknown as EventStartNode<number>, chart.timeCalculator) 
        }
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        }
    }
    undo(chart: Chart) {
        this.sequence.updateJump(...EventNode.removeNodePair(...EventNode.getEndStart(this.node)))
        if (this.updatesFP) {
            // updatesFP的校验确保了序列为速度序列
            (this.sequence as unknown as SpeedENS).updateFloorPositionAfter(this.tarPrev as unknown as EventStartNode<number>, chart.timeCalculator) 
        }
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        }
    }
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
export class EventNodePairInsertOrOverwriteOperation <VT extends EventValueESType>
extends UnionOperation<
    | LazyOperation<typeof EventNodePairInsertOperation<VT>>
    | EventNodeValueChangeOperation<VT>
    | ComplexOperation<
          [
              EventNodeValueChangeOperation<VT>,
              EventNodeEvaluatorChangeOperation<VT>,
          ]
      >
> {
    overlapping: boolean = false;
    constructor(node: EventStartNode<VT>, targetPrevious: EventStartNode<VT>, updatesFP = true) {
        const equalTime = TC.eq(node.time, targetPrevious.time);
        super(() => {
            if (equalTime) {
                // 覆盖分支同样听 `updatesFP` —— 批量插入时留给外层统一算
                const valueChange = new EventNodeValueChangeOperation(
                    targetPrevious,
                    node.value,
                    updatesFP,
                );

                /*
                 * 值要换，**求值器也要换**。
                 *
                 * 剪贴板里那个节点带的缓动 / 表达式是整套的，只改值会把原位置
                 * 那个求值器留下 —— 粘完曲线形状还是旧的，看着像没生效。
                 *
                 * 同一个求值器对象就没必要多发一条（撤销栈里会多出一步空操作）。
                 */
                if (node.evaluator === targetPrevious.evaluator) {
                    return valueChange;
                }

                return new ComplexOperation(
                    valueChange,
                    new EventNodeEvaluatorChangeOperation(
                        targetPrevious,
                        node.evaluator,
                    ),
                );
            } else {
                return EventNodePairInsertOperation.lazy<typeof EventNodePairInsertOperation<VT>>(node, targetPrevious, updatesFP);
                // 此处使用懒操作，防止构造器认为自己在连接两个孤立节点而报错
            }
        });
        if (equalTime) {
            this.overlapping = true;
        }
    }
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
    constructor(node: EventStartNode<VT>, parentSeq: EventNodeSequence<VT>, updatesFP = true) {
        super(node, parentSeq.getNodeAt(TC.toBeats(node.time)), updatesFP);
    }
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
export class EventNodeValueChangeOperation <VT extends EventValueESType> extends Operation {
    updatesEditor = true
    node: EventNode<VT>
    value: VT;
    originalValue: VT
    /**
     * 是否顺带重算 FP / BPM 缓存。
     *
     * 批量操作（{@linkcode MultiNodeAddOperation} 之类）会把它置 `false`：
     * 内部每一条都算一遍是白干，末尾统一算一次就够。
     */
    updatesFP: boolean;

    constructor(node: EventNode<VT>, val: VT, updatesFP = true) {
        super()
        this.node = node
        this.value = val;
        this.originalValue = node.value
        this.updatesFP = updatesFP;
    }
    do(chart: Chart) {
        this.node.value = this.value;
        if (!this.updatesFP || !this.node.parentSeq) {
            return;
        }
        if (this.node.parentSeq.type === EventType.speed) {
            this.updateSpeedENS(chart, this.node.parentSeq as unknown as SpeedENS);
        } else if (this.node.parentSeq.type === EventType.bpm) {
            chart.timeCalculator.bpmSequence.updateSecondJump();
            chart.updateAllFloorPositions();
        }
    }
    undo(chart: Chart) {
        this.node.value = this.originalValue;
        if (!this.updatesFP || !this.node.parentSeq) {
            return;
        }
        if (this.node.parentSeq.type === EventType.speed) {
            this.updateSpeedENS(chart, this.node.parentSeq as unknown as SpeedENS);
        } else if (this.node.parentSeq.type === EventType.bpm) {
            chart.timeCalculator.bpmSequence.updateSecondJump();
            chart.updateAllFloorPositions();
        }
    }
    updateSpeedENS(chart: Chart, seq: SpeedENS) {
        seq.updateFloorPositionAfter(
            EventNode.getStartEnd(this.node as unknown as EventStartNode<number> | EventEndNode<number>)[0],
            chart.timeCalculator
        );
    }
    rewrite(operation: EventNodeValueChangeOperation<VT>, chart: Chart): boolean {
        if (operation.node === this.node) {
            this.value = operation.value;
            this.node.value = operation.value;
            
            if (!this.node.parentSeq) {
                return true;
            }
            if (this.node.parentSeq.type === EventType.speed) {
                this.updateSpeedENS(chart, this.node.parentSeq as unknown as SpeedENS);
            } else if (this.node.parentSeq.type === EventType.bpm) {
                chart.timeCalculator.bpmSequence.updateSecondJump();
                chart.updateAllFloorPositions();
            }
            return true;
        }
        return false;
    }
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
    updatesEditor = true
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
    constructor(node: EventStartNode<any> | EventEndNode<any>, val: TimeT) {
        super()
        if (node.previous.type === NodeType.HEAD) {
            this.ineffective = true;
            return;
        }
        if (!TC.gt(val, [0, 0, 1])) {
            this.ineffective = true;
            return;
        }
        [this.endNode, this.startNode] = EventNode.getEndStart(node);
        const seq = this.sequence = node.parentSeq;
        if (!seq) {
            throw err.PARENT_SEQUENCE_NOT_FOUND(node.time);
        }
        const mayBeThere = seq.getNodeAt(TC.toBeats(val))
        if (mayBeThere && TC.eq(mayBeThere.time, val)) { // 不是arrayEq，这里踩坑
            this.ineffective = true;
            return;
        }
        this.originalPrevious = this.endNode.previous;
        this.newPrevious = mayBeThere === this.startNode ? (<EventEndNode>this.startNode.previous).previous : mayBeThere
        this.value = val;
        this.originalValue = node.time
    }
    do(chart: Chart) { // 这里其实还要设计重新选址的问题
        this.startNode.time = this.endNode.time = this.value;
        if (this.newPrevious !== this.originalPrevious) {
            this.sequence.updateJump(...EventNode.removeNodePair(this.endNode, this.startNode))
            EventNode.insert(this.startNode, this.newPrevious)
        }
        this.sequence.updateJump(EventNode.previousStartOfStart(this.endNode.previous), EventNode.nextStartOfStart(this.startNode));
        
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        } else if (this.sequence.type === EventType.speed) {
            /*
             * 速度序列的 FP 依赖**节点时刻**（两节点之间的秒数 × 速度），
             * 时刻一动就得重算。原来只处理 bpm，speed 一路漏过去
             *（拖一下速度事件，FP 就永久是错的，只有改值或改 BPM 才修回来）。
             *
             * 起点必须是**这一对之前**那个 start：`updateFloorPositionAfter`
             * 拿传入节点的现成 `floorPosition` 当基准，从自己开始的话用的还是
             * 旧值。
             */
            (this.sequence as unknown as SpeedENS).updateFloorPositionAfter(
                EventNode.previousStartOfStart(
                    this.startNode,
                ) as EventStartNode<number>,
                chart.timeCalculator,
            );
        }
    }
    undo(chart: Chart) {
        this.endNode.time = this.startNode.time = this.originalValue;
        if (this.newPrevious !== this.originalPrevious) {
            this.sequence.updateJump(...EventNode.removeNodePair(this.endNode, this.startNode))
            EventNode.insert(this.startNode, this.originalPrevious)
        }
        this.sequence.updateJump(this.endNode.previous, EventNode.nextStartOfStart(this.startNode));
        
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        } else if (this.sequence.type === EventType.speed) {
            (this.sequence as unknown as SpeedENS).updateFloorPositionAfter(
                this.startNode as EventStartNode<number>,
                chart.timeCalculator,
            );
        }
    }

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
    updatesEditor = true

    private sequence: EventNodeSequence<any>
    private moves: Array<{
        endNode: EventEndNode<any>
        startNode: EventStartNode<any>
        originalTime: TimeT
        targetTime: TimeT
        originalPrevious: EventStartNode<any>
    }> = []

    constructor(nodes: EventStartNode<any>[], delta: TimeT) {
        super()

        if (nodes.length === 0) {
            this.ineffective = true;

            return;
        }

        const seq = nodes[0]!.parentSeq;

        if (!seq) {
            throw err.PARENT_SEQUENCE_NOT_FOUND(nodes[0]!.time);
        }

        this.sequence = seq;

        // 先定下"哪些 start 会被移走"——校验时要把它们从冲突里排除
        const moving = new Set(nodes);
        /*
         * 紫节点模式下调用方可能同时传入 start 和它左边那个 end ——
         * `getEndStart` 对这两者返回**同一对**，不加去重就会把同一对摘两次：
         * 第二次 `endNode.previous` 已经是 null，报 "Cannot set properties
         * of null (setting 'next')"。用 startNode 作唯一键。
         */
        const seen = new Set<EventStartNode<any>>();

        for (const node of nodes) {
            if (node.parentSeq !== seq) continue;
            if (node.previous === null || node.previous.type === NodeType.HEAD) continue;

            const [endNode0, startNode0] = EventNode.getEndStart(node);

            if (seen.has(startNode0)) continue;

            seen.add(startNode0);

            const target = TC.add(node.time, delta);

            if (!TC.gt(target, [0, 0, 1])) continue;

            /*
             * 只查**点**：目标时刻上有没有别的 start 节点站着。
             *
             * 不查"目标时刻是否落在别人的事件段内部" —— 事件段有长有短，
             * 落进别人段里是合法的（叠加 / 覆盖视作数据本身的选择），
             * 真正不能发生的是两个 start 落在同一拍。
             *
             * `getNodeAt` 的 jump 表按区间索引，落在 end 边界会返回那段的
             * start 且 `time` 是 end 的时刻 —— 等值判断会误报。这里直接
             * 遍历所有 start 比时刻。
             */
            const endNode = endNode0;
            const startNode = startNode0;
            let overlap = false;
            let cursor: any = seq.head.next;

            while (cursor && cursor.type !== NodeType.TAIL) {
                if (
                    cursor instanceof EventStartNode &&
                    !moving.has(cursor) &&
                    cursor !== startNode &&
                    !cursor.isLastStart() &&
                    TC.eq(cursor.time, target)
                ) {
                    overlap = true;

                    break;
                }

                cursor = cursor.next?.next ?? null;
            }

            if (overlap) {
                this.ineffective = true;

                return;
            }

            this.moves.push({
                endNode,
                startNode,
                originalTime: startNode.time,
                targetTime: target,
                originalPrevious: endNode.previous as EventStartNode<any>,
            });
        }

        if (this.moves.length === 0) this.ineffective = true;
    }

    /** `reverse=true` 时按原时刻重建（undo） */
    private relink(reverse: boolean): void {
        const seq = this.sequence;

        // 全摘：从右往左，避免 updateJump 范围互相覆盖
        const detach = [...this.moves].sort((a, b) =>
            TC.toBeats(b.startNode.time) - TC.toBeats(a.startNode.time),
        );

        for (const move of detach) {
            seq.updateJump(
                ...EventNode.removeNodePair(move.endNode, move.startNode),
            );
        }

        /*
         * 全插：
         *   · do  —— 按目标时刻**从大到小**，先放右边的；
         *   · undo —— 按原时刻**从小到大**，让 originalPrevious 先就位
         *     （比如 2 拍的原前驱是 1 拍那个，得先把它插回去）。
         */
        const attach = [...this.moves].sort((a, b) => {
            const diff =
                TC.toBeats(reverse ? a.originalTime : b.targetTime) -
                TC.toBeats(reverse ? b.originalTime : a.targetTime);

            return diff;
        });

        for (const move of attach) {
            const time = reverse ? move.originalTime : move.targetTime;
            const prev = reverse
                ? move.originalPrevious
                : seq.getNodeAt(TC.toBeats(time), true);

            move.startNode.time = move.endNode.time = time;
            seq.updateJump(...EventNode.insert(move.startNode, prev));
        }
    }

    /** 末尾统一重算一次 FP / BPM */
    private refresh(chart: Chart): void {
        if (this.sequence.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        } else if (this.sequence.type === EventType.speed) {
            const first = [...this.moves].sort((a, b) =>
                TC.toBeats(a.startNode.time) - TC.toBeats(b.startNode.time),
            )[0]!;

            (this.sequence as unknown as SpeedENS).updateFloorPositionAfter(
                EventNode.previousStartOfStart(first.startNode) as EventStartNode<number>,
                chart.timeCalculator,
            );
        }
    }

    do(chart: Chart): void {
        this.relink(false);
        this.refresh(chart);
    }

    undo(chart: Chart): void {
        this.relink(true);
        this.refresh(chart);
    }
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
export class EventNodePairChangeOperation<
    VT extends EventValueESType,
> extends ComplexOperation<Operation[]> {
    constructor(
        node: EventStartNode<VT> | EventEndNode<VT>,
        value: VT,
        time: TimeT,
    ) {
        const isFirst =
            node instanceof EventStartNode && node.isFirstStart();

        if (isFirst) {
            console.warn(
                "[EventNodePairChangeOperation] 传入的是序列第一个节点，" +
                    "它没有背靠背的伙伴，只改它自己的值",
                node,
            );
        }

        // `getEndStart` 对首节点会抛错，所以上面先判断
        const pair: (EventStartNode<VT> | EventEndNode<VT>)[] = isFirst
            ? [node]
            : EventNode.getEndStart(node);

        super(
            // 一对里每个节点各改一次值
            ...pair.map(
                (target) => new EventNodeValueChangeOperation(target, value),
            ),
            // 时间只发一条：`EventNodePairTimeChangeOperation` 内部会
            // `getEndStart`，本来覆盖的就是整对。首节点的时间动不了，不发。
            ...(isFirst
                ? []
                : [new EventNodePairTimeChangeOperation(node, time)]),
        );
    }

    /**
     * 拖动每帧都会构造一条新的，把后续帧合并进第一条。
     *
     * `ComplexOperation` 本身不合并 —— 不覆写的话一次拖动会往撤销栈里塞
     * 几百条记录。
     */
    override rewrite(next: this, chart: Chart): boolean {
        if (next.length !== this.length) return false;

        // 只有节点集合完全一致才能合并（按下时锁定的那一对，不会变）
        for (let index = 0; index < this.length; index += 1) {
            const mine = this.subOperations[index] as { node?: unknown };
            const theirs = next.subOperations[index] as { node?: unknown };

            if (mine.node !== theirs.node) return false;
        }

        for (let index = 0; index < this.length; index += 1) {
            (
                this.subOperations[index] as {
                    rewrite: (op: unknown, chart: Chart) => boolean;
                }
            ).rewrite(next.subOperations[index], chart);
        }

        return true;
    }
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
export class EventNodeEvaluatorChangeOperation <VT extends EventValueESType> extends Operation {
    updatesEditor = true
    originalValue: Evaluator<VT>
    constructor(public node: EventStartNode<VT>, public value: Evaluator<VT>) {
        super();
        this.originalValue = this.node.evaluator
        const seq = node.parentSeq;
        if (seq && seq.type === EventType.easing && value instanceof EasedEvaluator && value.easing instanceof TemplateEasing) {
            const circular = TemplateEasing.checkCircularReference(seq as unknown as EventNodeSequence<number>, value.easing);
            if (circular) {
                throw err.TEMPLATE_EASING_CIRCULAR_REFERENCE(value.easing.name);
            }
        }
    }
    do() {
        this.node.evaluator = this.value
    }
    undo() {
        this.node.evaluator = this.originalValue
    }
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
// 这个地方得懒一下，不然每亩，导致撤回操作时只能撤回第一个插值节点。
export class EventInterpolationOperation <VT extends EventValueESType> extends ComplexOperation<LazyOperation<typeof EventNodePairInsertOperation<VT>>[]> {
    updatesEditor = true;
    constructor(public eventStartNode: EventStartNode<VT>, public step: TimeT) {
        if (eventStartNode.next.type === NodeType.TAIL) {
            throw err.CANNOT_INTERPOLATE_TAILING_START_NODE();
        } 
        const subOps = [];
        const endTime = eventStartNode.next.time;
        let time = TC.validateIp(TC.add(eventStartNode.time, step));
        let lastStart = eventStartNode;
        for (; TC.lt(time, endTime); time = TC.validateIp(TC.add(time, step))) {
            const value = eventStartNode.getValueAt(TC.toBeats(time));
            const start = new EventStartNode(time, value);
            const end = new EventEndNode(time, value);
            EventNode.connect(end, start); // 之前搞成面对面了，写注释留念
            subOps.push(EventNodePairInsertOperation.lazy<typeof EventNodePairInsertOperation<VT>>(start, lastStart));
            lastStart = start;
        }
        super(...subOps);
    }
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
    updatesEditor = true;
    /**
     * 
     * @param node 
     * @throws {KPAError<ERROR_IDS.CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR>}
     * @throws {KPAError<ERROR_IDS.MUST_INTERPOLATE_TEMPLATE_EASING>}
     */
    constructor(public node: NonLastStartNode<VT>) {
        const evaluator = node.evaluator;
        if (!(evaluator instanceof EasedEvaluator)) {
            throw err.CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR();
        }
        const easing = evaluator.easing;
        if (!(easing instanceof TemplateEasing)) {
            throw err.MUST_INTERPOLATE_TEMPLATE_EASING();
        }
        const srcSeq = easing.eventNodeSequence;
        const srcStartTime = srcSeq.head.next!.time;
        const srcEndTime = srcSeq.tail.previous!.time;
        const srcTimeDelta = TC.vsub(srcEndTime, srcStartTime);
        const startValue = node.value;
        const endValue = node.next.value;
        const startTime = node.time;
        const timeDelta = TC.vsub(node.next.time, startTime);
        const convert = (progress: number) => (evaluator as EasedEvaluator<VT>).convert(startValue, endValue, progress);

        // startTime + (srcTime - srcStartTime) / srcTimeDelta * timeDelta
        const convertTime = (srcTime: TimeT) => TC.vadd(startTime, TC.vmul(timeDelta, TC.div(TC.vsub(srcTime, srcStartTime), srcTimeDelta)));
        const inserts = [];
        let currentNode = srcSeq.head.next!.next as EventEndNode;
        let lastPos: EventStartNode<VT> = node;
        while (true) {
            const startNode = currentNode.next;
            const next = startNode.next;
            // 最后一个节点对在循环外处理
            if (next.type === NodeType.TAIL) {
                break;
            }
            const newEndNode = new EventEndNode(convertTime(currentNode.time), convert(currentNode.value));
            const newStartNode = new EventStartNode(convertTime(startNode.time), convert(startNode.value));
            const srcEvaluator = startNode.evaluator;
            if (!(srcEvaluator instanceof EasedEvaluator)) {
                throw new Error()
            }
            newStartNode.evaluator = (evaluator as EasedEvaluator<VT>).deriveWithEasing(srcEvaluator.easing)
            EventNode.connect(newEndNode, newStartNode);
            inserts.push(EventNodePairInsertOperation.lazy<typeof EventNodePairInsertOperation<VT>>(newStartNode, lastPos));
            lastPos = newStartNode;

            currentNode = next;
        }
        const evaluatorChange = new EventNodeEvaluatorChangeOperation(node, evaluator.deriveWithEasing((srcSeq.head.next!.evaluator as NumericEasedEvaluator).easing));
        const valueChange = new EventNodeValueChangeOperation(node.next, convert(currentNode.value));
        super(...inserts, evaluatorChange, valueChange);
    }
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
    updatesEditor = true;
    constructor(nodes: EventStartNode<number>[], easing: TemplateEasing) {
        const len = nodes.length;
        super(
            new MultiNodeDeleteOperation(nodes.slice(1, -1)),
            new EventNodeEvaluatorChangeOperation(nodes[0], (nodes[0].evaluator as NumericEasedEvaluator).deriveWithEasing(easing)),
            // 这里nodes至少都有两个，最后一个node不可能是第一个StartNode
            new EventNodeValueChangeOperation(<EventEndNode>nodes[len - 1].previous, nodes[len - 1].value)
        )
    }
    /**
     * 将一些来自sourceSequence的节点打包为一个用于模板缓动的事件序列
     * 然后把sourceSequence中的源节点集合替换为单个使用了该模板的事件
     * @param sourceSequence 
     * @param sourceNodes
     */ 
    static encapsule(templateEasingLib: TemplateEasingLib, sourceSequence: EventNodeSequence, sourceNodes: Set<EventStartNode>, name: string): EncapsuleOperation {
        if (!EventNode.belongToSequence(sourceNodes, sourceSequence)) {
            throw err.NODES_NOT_BELONG_TO_SAME_SEQUENCE();
        }
        const [oldArray, nodeArray] = EventNode.setToNewOrderedArray([0, 0, 1], sourceNodes);
        if (Math.abs(nodeArray[0].value - nodeArray[nodeArray.length - 1].value) < 1e-10) {
            throw err.NODES_HAS_ZERO_DELTA();
        }
        if (!EventNode.isContinuous(oldArray)) {
            throw err.NODES_NOT_CONTINUOUS();
        }
        const easing = templateEasingLib.getOrNew(name);
        const sequence = easing.eventNodeSequence;
        sequence.effectiveBeats = TC.toBeats(nodeArray[nodeArray.length - 1].time);
        // 直接do，这个不需要做成可撤销的
        // @ts-expect-error 这里序列类型确定，为easing，不需要传入谱面
        new MultiNodeAddOperation(nodeArray, sequence).do();
        // 上面这个操作不能顶替原来的第一个startnode，所以手动来一遍
        const first = sequence.head.next!;
        first.evaluator = nodeArray[0].evaluator;
        first.value = nodeArray[0].value;

        return new EncapsuleOperation(oldArray, easing); 
    }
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
export class MultiNodeAddOperation <VT extends EventValueESType> extends ComplexOperation<EventNodePairInsertOrOverwriteOperation<VT>[]> {
    updatesEditor = true
    updatesFP = false;
    constructor(public nodes: EventStartNode<VT>[], public seq: EventNodeSequence<VT>) {
        let prev = seq.getNodeAt(TC.toBeats(nodes[0].time));
        super(...nodes.map(node => {
            const op = new EventNodePairInsertOrOverwriteOperation(node, prev,false);
            if (!op.overlapping) prev = node; // 有种reduce的感觉
            return op
        }));
        this.updatesFP = seq.type === EventType.speed
    }
    do(chart: Chart) {
        super.do();
        if (this.updatesFP) {
            /*
             * 起点必须是**新节点之前**那个 start。
             *
             * `updateFloorPositionAfter` 拿传入节点的现成 `floorPosition` 当基准；
             * 新节点刚 new 出来、FP 还是默认 0，从它开始的话整段都按 0 累加。
             */
            (this.seq as unknown as SpeedENS).updateFloorPositionAfter(
                EventNode.previousStartOfStart(
                    this.nodes[0],
                ) as unknown as EventStartNode<number>,
                chart.timeCalculator,
            )
        }
    }
    undo(chart: Chart) {
        super.undo();
        if (this.updatesFP) {
            (this.seq as unknown as SpeedENS).updateFloorPositionAfter(
                EventNode.previousStartOfStart(
                    this.nodes[0],
                ) as unknown as EventStartNode<number>,
                chart.timeCalculator,
            )
        }
    }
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
    updatesEditor = true;
    constructor(nodes: EventStartNode<any>[]) {
        super(...nodes.map(node => EventNodePairRemoveOperation.lazy(node)));
    }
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
    updatesEditor: boolean = true;
    originalName: string;
    constructor(public sequence: EventNodeSequence<any>, public newName: string) {
        super();
        this.originalName = sequence.id;
        if (this.originalName === newName) {
            this.ineffective = true;
        }
    }
    do(chart: Chart) {
        // 先摘旧名再挂新名：反过来的话，新名被别人占着时会把它顶掉
        chart.sequenceMap.delete(this.originalName);
        chart.sequenceMap.set(this.newName, this.sequence);
        this.sequence.id = this.newName;
    }
    undo(chart: Chart) {
        chart.sequenceMap.delete(this.newName);
        chart.sequenceMap.set(this.originalName, this.sequence);
        this.sequence.id = this.originalName;
    }
}






type TimeRange = [TimeT, TimeT]

/**
 * 所有节点事件加上一个值。
 * 此操作假定了节点被偏移时不会产生“碰撞”。
 * 节点要有序
 * @private
 */
export class MultiNodeOffsetOperation extends Operation {
    constructor(public nodes: readonly EventStartNode<any>[], public offset: TimeT) {
        super();
    }
    do(chart: Chart) {
        const offset = this.offset;
        const nodes = this.nodes;
        const len = nodes.length;
        const node = nodes[0];
        if (node.previous.type !== NodeType.HEAD) {
            node.time = TC.validateIp(TC.add(node.time, offset));
            node.previous.time = TC.validateIp(TC.add(node.previous.time, offset));
        }
        for (let i = 1; i < len; i++) {
            const node = nodes[i];
            node.time = TC.validateIp(TC.add(node.time, offset));
            const previous = node.previous as EventEndNode<any>;
            previous.time = TC.validateIp(TC.add(previous.time, offset));
        }

        this.refreshFloorPosition(chart);
    }
    undo(chart: Chart) {
        const offset = this.offset;
        const nodes = this.nodes;
        const len = nodes.length;
        const node = nodes[0];
        if (node.previous.type !== NodeType.HEAD) {
            // 撤销要**减**回去（这里以前写的是 vadd，撤一次反而又平移了一遍）
            node.time = TC.vsub(node.time, offset);
            node.previous.time = TC.vsub(node.previous.time, offset);
        }
        for (let i = 1; i < len; i++) {
            const node = nodes[i];
            node.time = TC.vsub(node.time, offset);
            const previous = node.previous as EventEndNode<any>;
            previous.time = TC.vsub(previous.time, offset);
        }

        this.refreshFloorPosition(chart);
    }

    /**
     * 平移改的是**时刻**，速度序列的 FP 依赖时刻 —— 必须从这一批之前
     * 那个 start 往后重算。原来这里连 `chart` 都没接，等于什么都没做。
     */
    protected refreshFloorPosition(chart: Chart): void {
        const first = this.nodes[0];

        if (!first) return;

        const seq = first.parentSeq;

        if (seq?.type === EventType.bpm) {
            chart.updateAllFloorPositions();
        } else if (seq?.type === EventType.speed) {
            (seq as unknown as SpeedENS).updateFloorPositionAfter(
                EventNode.previousStartOfStart(
                    first,
                ) as EventStartNode<number>,
                chart.timeCalculator,
            );
        }
    }
}


export class ENSTimeRangeDeleteOperation extends ComplexOperation<[MultiNodeDeleteOperation, MultiNodeOffsetOperation]> {
    beforeToStart: EventStartNode<any> | EventNodeLike<NodeType.HEAD, any>;
    constructor(public eventNodeSequence: EventNodeSequence<any>, public timeRange: TimeRange) {
        // 找出所有在范围内的节点并删除
        const node = eventNodeSequence.getNodeAt(TC.toBeats(timeRange[0]));
        const beforeToStart = EventNode.previousStartOfStart(node);
        const toBeDeleted = eventNodeSequence.getNodesFromOneAndRangeRight(node, timeRange[1]);
        // 将后续所有节点加入
        const toBeOffset = eventNodeSequence.getNodesAfterOne(toBeDeleted[toBeDeleted.length - 1]);
        super(new MultiNodeDeleteOperation(toBeDeleted), new MultiNodeOffsetOperation(toBeOffset, TC.vsub(timeRange[0], timeRange[1])))
        this.beforeToStart = beforeToStart;
    }
    do(chart: Chart) {
        super.do(chart);
        const ens = this.eventNodeSequence;
        ens.updateJump(this.beforeToStart, ens.tail);
    }
    undo(chart: Chart) {
        super.undo(chart);
        const ens = this.eventNodeSequence;
        ens.updateJump(this.beforeToStart, ens.tail);
    }
}

export class ENSAddBlankOperation extends MultiNodeOffsetOperation {
    updatesEditor = true;
    constructor(public ens: EventNodeSequence<any>, pos: TimeT, length: TimeT) {
        super(
            ens.getNodesAfterOne(ens.getNodeAt(TC.toBeats(pos))),
            length
        );
    }

    do(chart: Chart) {
        super.do(chart);
        const ens = this.ens;
        ens.updateJump(ens.head, ens.tail);
    }
    undo(chart: Chart) {
        super.undo(chart);
        const ens = this.ens;
        ens.updateJump(ens.head, ens.tail);
    }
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
    updatesEditor = true;
    constructor(
        node: EventStartNode<VT> | EventEndNode<VT>,
        edit: { time?: TimeT; value?: VT }
    ) {
        const ops: Operation[] = [];
        if (edit.time !== undefined) {
            ops.push(new EventNodePairTimeChangeOperation(node, edit.time));
        }
        if (edit.value !== undefined) {
            ops.push(new EventNodeValueChangeOperation(node, edit.value));
        }
        super(...ops);
        this.updatesEditor = true;
        if (ops.length === 0) this.ineffective = true;
    }
}

/** 批量修改多个事件节点的值 */
export class MultiNodeValueChangeOperation extends ComplexOperation<EventNodeValueChangeOperation<any>[]> {
    updatesEditor = true;
    constructor(edits: readonly { node: EventStartNode<any>; value: any }[]) {
        const ops: EventNodeValueChangeOperation<any>[] = [];
        for (const edit of edits) {
            try {
                ops.push(new EventNodeValueChangeOperation(edit.node, edit.value));
            } catch (error) {
                console.error("批量编辑跳过一条", error);
            }
        }
        super(...ops);
        this.updatesEditor = true;
        if (ops.length === 0) this.ineffective = true;
    }
}

/** 批量修改多个事件节点的时间（每个节点各自的目标时刻） */
export class MultiNodeTimeChangeOperation extends ComplexOperation<EventNodePairTimeChangeOperation[]> {
    updatesEditor = true;
    constructor(edits: readonly { node: EventStartNode<any>; time: TimeT }[]) {
        const ops: EventNodePairTimeChangeOperation[] = [];
        for (const edit of edits) {
            try {
                ops.push(new EventNodePairTimeChangeOperation(edit.node, edit.time));
            } catch (error) {
                console.error("批量编辑跳过一条", error);
            }
        }
        super(...ops);
        this.updatesEditor = true;
        if (ops.length === 0) this.ineffective = true;
    }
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
    updatesEditor = true;
    constructor(entries: readonly MultiNodeDragEntry[]) {
        const ops: Operation[] = [];
        const moving: EventStartNode<any>[] = [];
        let delta: TimeT | null = null;

        for (const entry of entries) {
            ops.push(new EventNodeValueChangeOperation(entry.node, entry.value));
            if (entry.targetBeats !== undefined) {
                const current = TC.toBeats(entry.node.time);
                if (entry.targetBeats !== current) {
                    moving.push(entry.node);
                    delta ??= [entry.targetBeats - current, 0, 1] as TimeT;
                }
            }
        }

        if (moving.length > 0 && delta) {
            ops.push(new EventNodesBatchTimeChangeOperation(moving, delta));
        }

        super(...ops);
        this.updatesEditor = true;
        if (ops.length === 0) this.ineffective = true;
    }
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
    updatesEditor = true;
    constructor(
        newNodes: EventStartNode<any>[],
        originalNodes: EventStartNode<any>[],
        targetSeq: EventNodeSequence<any>,
        options: MultiNodePasteOptions = {}
    ) {
        const ops: Operation[] = [];

        if (options.keepOriginalSeq) {
            for (let i = 0; i < newNodes.length; i++) {
                const original = originalNodes[i];
                if (!original) continue;
                ops.push(
                    EventNodePairAutoInsertOperation.lazy(
                        newNodes[i] as any,
                        original.parentSeq,
                    ),
                );
            }
        } else if (newNodes.length > 0) {
            ops.push(new MultiNodeAddOperation(newNodes, targetSeq));
        }

        if (options.deletesOriginal) {
            ops.push(new MultiNodeDeleteOperation(originalNodes));
        }

        super(...ops);
        this.updatesEditor = true;
        if (ops.length === 0) this.ineffective = true;
    }
}
