/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    Chart,
    EventEndNode,
    EventNode,
    EventNodeSequence,
    EventStartNode,
    EventType,
    NumericEasedEvaluator,
    Op,
    TemplateEasing,
    TC,
    type TimeT,
} from "../index";
import { ExpressionEvaluator } from "../evaluator";
import { NodeType } from "../util";

const rpe = (): any => ({
    META: { name: "event ops", level: "test", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [
        {
            Group: 0,
            Name: "line",
            Texture: "line.png",
            eventLayers: [
                {
                    alphaEvents: [
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 50 },
                        { startTime: [1, 0, 1], endTime: [2, 0, 1], start: 50, end: 100 },
                        { startTime: [2, 0, 1], endTime: [3, 0, 1], start: 100, end: 100 },
                    ],
                    speedEvents: [
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 },
                        { startTime: [1, 0, 1], endTime: [2, 0, 1], start: 2, end: 2 },
                        { startTime: [2, 0, 1], endTime: [3, 0, 1], start: 3, end: 3 },
                    ],
                },
            ],
        },
    ],
});

const setup = () => {
    const chart = Chart.fromRPEJSON(rpe(), 10);
    const ops = new Op.OperationList(chart);
    const line = chart.judgeLines[0]!;
    const alpha = line.eventLayers[0]!.alpha as EventNodeSequence<number>;
    const speed = line.speedSequence as EventNodeSequence<number>;
    return { chart, ops, line, alpha, speed };
};

/** 按时间顺序收集序列里的开始节点（含最后的哨兵 start） */
function starts(seq: EventNodeSequence<any>): EventStartNode<any>[] {
    const out: EventStartNode<any>[] = [];
    let node: any = seq.head.next;
    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);
        node = node.next;
    }
    return out;
}

const beats = (t: TimeT) => TC.toBeats(t);

/** 造一对孤立的背靠背节点：end → start */
const makePair = (time: TimeT, value: number, withPrev = true) => {
    const end = new EventEndNode(time, value);
    const start = new EventStartNode(time, value);
    EventNode.connect(end, start);
    if (withPrev) {
        const prev = new EventStartNode([0, 0, 1], 0);
        EventNode.connect(prev, end);
    }
    return { end, start };
};

/** 往序列里插入一对孤立节点（走 AutoInsert，顺带覆盖它） */
const insertNode = (ops: Op.OperationList, seq: EventNodeSequence<any>, time: TimeT, value: number) => {
    const { start } = makePair(time, value);
    ops.do(new Op.EventNodePairAutoInsertOperation(start, seq));
    return start;
};

describe("事件操作 / 删除节点对", () => {
    it("孤立节点（previous 为 null）无效", () => {
        const node = new EventStartNode([1, 0, 1], 0);
        (node as any).previous = null;
        expect(new Op.EventNodePairRemoveOperation(node).ineffective).toBe(true);
    });

    it("首节点无效", () => {
        const { alpha } = setup();
        const first = alpha.head.next as EventStartNode<number>;
        expect(new Op.EventNodePairRemoveOperation(first).ineffective).toBe(true);
    });

    it("脱离序列的节点对构造时抛错", () => {
        const { start } = makePair([1, 0, 1], 0);
        expect(() => new Op.EventNodePairRemoveOperation(start)).toThrow();
    });

    it("删除/撤销普通序列（alpha）的一段", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);
        const second = nodes[1]!;

        ops.do(new Op.EventNodePairRemoveOperation(second));
        expect(starts(alpha).includes(second)).toBe(false);

        ops.undo();
        expect(starts(alpha).includes(second)).toBe(true);
    });

    it("删除/撤销速度序列的一段（重算 FP）", () => {
        const { ops, speed } = setup();
        const nodes = starts(speed);
        const second = nodes[1]!;

        ops.do(new Op.EventNodePairRemoveOperation(second));
        expect(starts(speed).includes(second)).toBe(false);

        ops.undo();
        expect(starts(speed).includes(second)).toBe(true);
    });

    it("删除/撤销 BPM 序列的一段", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.test");
        const node = insertNode(ops, bpmSeq, [1, 0, 1], 60);

        ops.do(new Op.EventNodePairRemoveOperation(node));
        expect(starts(bpmSeq).includes(node)).toBe(false);

        ops.undo();
        expect(starts(bpmSeq).includes(node)).toBe(true);
    });
});

describe("事件操作 / 插入节点对", () => {
    it("同一时刻已被占用时抛错", () => {
        const { alpha } = setup();
        const target = alpha.getNodeAt(1);
        const { start } = makePair([1, 0, 1], 0);
        expect(() => new Op.EventNodePairInsertOperation(start, target)).toThrow();
    });

    it("目标节点不在任何序列里时抛错", () => {
        const { start } = makePair([1, 0, 1], 0);
        const fakePrev = { time: [5, 0, 1], parentSeq: undefined, isSpeed: () => false } as any;
        expect(() => new Op.EventNodePairInsertOperation(start, fakePrev)).toThrow();
    });

    it("EventNodePairAutoInsertOperation 插入与撤销（普通序列）", () => {
        const { ops, alpha } = setup();
        const node = insertNode(ops, alpha, [1.5, 0, 1], 60);
        expect(starts(alpha)).toContain(node);
        expect(beats(node.time)).toBeCloseTo(1.5);

        ops.undo();
        expect(starts(alpha)).not.toContain(node);
    });

    it("插入与撤销速度序列（重算 FP）", () => {
        const { ops, speed } = setup();
        const node = insertNode(ops, speed, [1.5, 0, 1], 5);
        expect(starts(speed)).toContain(node);

        ops.undo();
        expect(starts(speed)).not.toContain(node);
    });

    it("插入与撤销 BPM 序列", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.insert");
        const node = insertNode(ops, bpmSeq, [2, 0, 1], 90);
        expect(starts(bpmSeq)).toContain(node);

        ops.undo();
        expect(starts(bpmSeq)).not.toContain(node);
    });
});

describe("事件操作 / 改值与合并", () => {
    it("updatesFP=false 时只改值不碰 FP", () => {
        const { ops, alpha } = setup();
        const first = starts(alpha)[0]!;

        ops.do(new Op.EventNodeValueChangeOperation(first, 10, false));
        expect(first.value).toBe(10);
        ops.undo();
        expect(first.value).toBe(0);
    });

    it("已脱离序列的节点只改值", () => {
        const { ops } = setup();
        const detached = new EventStartNode([1, 0, 1], 0);
        const op = new Op.EventNodeValueChangeOperation(detached, 7);

        ops.do(op);
        expect(detached.value).toBe(7);
        ops.undo();
        expect(detached.value).toBe(0);
    });

    it("BPM 序列改值/撤销会刷新缓存", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.value");
        const node = insertNode(ops, bpmSeq, [1, 0, 1], 60);

        ops.do(new Op.EventNodeValueChangeOperation(node, 120));
        expect(node.value).toBe(120);
        ops.undo();
        expect(node.value).toBe(60);
    });

    it("同一节点的连续改值被合并（普通 / speed / bpm）", () => {
        const { chart, ops, alpha, speed } = setup();
        const alphaNode = starts(alpha)[0]!;

        ops.do(new Op.EventNodeValueChangeOperation(alphaNode, 10));
        ops.do(new Op.EventNodeValueChangeOperation(alphaNode, 20));
        expect(ops.operations).toHaveLength(1);
        expect(alphaNode.value).toBe(20);
        ops.undo();
        expect(alphaNode.value).toBe(0);

        ops.clear();
        const speedNode = starts(speed)[0]!;
        ops.do(new Op.EventNodeValueChangeOperation(speedNode, 5));
        ops.do(new Op.EventNodeValueChangeOperation(speedNode, 6));
        expect(ops.operations).toHaveLength(1);
        expect(speedNode.value).toBe(6);

        ops.clear();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.rewrite");
        const bpmNode = insertNode(ops, bpmSeq, [1, 0, 1], 60);
        ops.clear();
        ops.do(new Op.EventNodeValueChangeOperation(bpmNode, 70));
        ops.do(new Op.EventNodeValueChangeOperation(bpmNode, 80));
        expect(ops.operations).toHaveLength(1);
        expect(bpmNode.value).toBe(80);
    });

    it("不同节点的改值不合并", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.EventNodeValueChangeOperation(nodes[0]!, 10));
        ops.do(new Op.EventNodeValueChangeOperation(nodes[1]!, 20));
        expect(ops.operations).toHaveLength(2);
    });

    it("EventNodeEvaluatorChangeOperation：模板缓动自引用时抛错", () => {
        const { chart } = setup();
        const seq = chart.createEventNodeSequence(EventType.easing, "#ease.self");
        const first = seq.head.next as EventStartNode<number>;
        const template = new TemplateEasing("self", seq);
        const evaluator = new NumericEasedEvaluator(template as any);
        expect(() => new Op.EventNodeEvaluatorChangeOperation(first, evaluator as any)).toThrow();
    });

    it("EventNodeEvaluatorChangeOperation：正常替换与撤销", () => {
        const { ops, alpha } = setup();
        const node = starts(alpha)[0]!;
        const original = node.evaluator;
        const replacement = new NumericEasedEvaluator(alpha as any);
        replacement.easing = (original as NumericEasedEvaluator).easing;

        ops.do(new Op.EventNodeEvaluatorChangeOperation(node, replacement));
        expect(node.evaluator).toBe(replacement);
        ops.undo();
        expect(node.evaluator).toBe(original);
    });
});

describe("事件操作 / 改时刻", () => {
    it("目标时刻不晚于 0 时无效", () => {
        const { alpha } = setup();
        const node = starts(alpha)[1]!;
        expect(new Op.EventNodePairTimeChangeOperation(node, [0, 0, 1]).ineffective).toBe(true);
    });

    it("脱离序列的节点对构造时抛错", () => {
        const { start } = makePair([1, 0, 1], 0);
        const prevEnd = new EventStartNode([0, 0, 1], 0);
        EventNode.connect(prevEnd, start.previous);
        expect(() => new Op.EventNodePairTimeChangeOperation(start, [2, 0, 1])).toThrow();
    });

    it("改到同一段内部（前驱不变）并撤销", () => {
        const { ops, alpha } = setup();
        const node = starts(alpha)[1]!;

        ops.do(new Op.EventNodePairTimeChangeOperation(node, [1.5, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(1.5);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });

    it("跨段移动（前驱改变）并撤销", () => {
        const { ops, alpha } = setup();
        const node = starts(alpha)[1]!;

        ops.do(new Op.EventNodePairTimeChangeOperation(node, [2.5, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(2.5);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });

    it("速度序列改时刻会重算 FP，撤销亦然", () => {
        const { ops, speed } = setup();
        const node = starts(speed)[1]!;

        ops.do(new Op.EventNodePairTimeChangeOperation(node, [1.5, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(1.5);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });

    it("BPM 序列改时刻会刷新全局 FP，撤销亦然", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.time");
        const node = insertNode(ops, bpmSeq, [1, 0, 1], 60);

        ops.do(new Op.EventNodePairTimeChangeOperation(node, [2, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(2);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });

    it("EventNodesBatchTimeChangeOperation：空数组 / 不在序列里", () => {
        const { chart } = setup();
        expect(new Op.EventNodesBatchTimeChangeOperation([], [1, 0, 1]).ineffective).toBe(true);
        const orphan = new EventStartNode([1, 0, 1], 0);
        expect(() => new Op.EventNodesBatchTimeChangeOperation([orphan], [1, 0, 1])).toThrow();
        expect(chart).toBeTruthy();
    });

    it("EventNodesBatchTimeChangeOperation：BPM 序列平移与撤销", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.batch");
        const node = insertNode(ops, bpmSeq, [1, 0, 1], 60);
        ops.clear();

        ops.do(new Op.EventNodesBatchTimeChangeOperation([node], [1, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(2);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });
});

describe("事件操作 / 批量与区间", () => {
    it("MultiNodeAddOperation（速度序列）插入后撤销会重算 FP", () => {
        const { ops, speed } = setup();
        const { start } = makePair([1.5, 0, 1], 4);

        ops.do(new Op.MultiNodeAddOperation([start], speed));
        expect(starts(speed)).toContain(start);
        ops.undo();
        expect(starts(speed)).not.toContain(start);
    });

    it("EventNodeSequenceRenameOperation 改名/撤销，同名无效", () => {
        const { chart, ops } = setup();
        const seq = chart.createEventNodeSequence(EventType.alpha, "#rename.me");

        expect(new Op.EventNodeSequenceRenameOperation(seq, "#rename.me").ineffective).toBe(true);

        ops.do(new Op.EventNodeSequenceRenameOperation(seq, "#renamed"));
        expect(seq.id).toBe("#renamed");
        expect(chart.sequenceMap.get("#renamed")).toBe(seq);
        expect(chart.sequenceMap.has("#rename.me")).toBe(false);

        ops.undo();
        expect(seq.id).toBe("#rename.me");
        expect(chart.sequenceMap.get("#rename.me")).toBe(seq);
        expect(chart.sequenceMap.has("#renamed")).toBe(false);
    });

    it("MultiNodeOffsetOperation：多节点平移与撤销", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.MultiNodeOffsetOperation([nodes[1]!, nodes[2]!], [1, 0, 1]));
        expect(beats(nodes[1]!.time)).toBeCloseTo(2);
        expect(beats(nodes[2]!.time)).toBeCloseTo(3);

        ops.undo();
        expect(beats(nodes[1]!.time)).toBeCloseTo(1);
        expect(beats(nodes[2]!.time)).toBeCloseTo(2);
    });

    it("MultiNodeOffsetOperation：首节点不移动但后续节点照常", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.MultiNodeOffsetOperation([nodes[0]!, nodes[1]!], [1, 0, 1]));
        expect(beats(nodes[1]!.time)).toBeCloseTo(2);
        ops.undo();
        expect(beats(nodes[1]!.time)).toBeCloseTo(1);
    });

    it("MultiNodeOffsetOperation：速度序列 / 空节点表", () => {
        const { chart, ops, speed } = setup();
        const nodes = starts(speed);

        ops.do(new Op.MultiNodeOffsetOperation([nodes[1]!, nodes[2]!], [1, 0, 1]));
        ops.undo();

        // 空节点表：refreshFloorPosition 早退
        const empty = new Op.MultiNodeOffsetOperation([], [1, 0, 1]);
        (empty as any).refreshFloorPosition(chart);
    });

    it("MultiNodeOffsetOperation：BPM 序列平移会刷新全局 FP", () => {
        const { chart, ops } = setup();
        const bpmSeq = chart.createEventNodeSequence(EventType.bpm, "#bpm.offset");
        const node = insertNode(ops, bpmSeq, [1, 0, 1], 60);
        ops.clear();

        ops.do(new Op.MultiNodeOffsetOperation([node], [1, 0, 1]));
        expect(beats(node.time)).toBeCloseTo(2);
        ops.undo();
        expect(beats(node.time)).toBeCloseTo(1);
    });

    it("ENSTimeRangeDeleteOperation 删除区间并前移后续节点，可撤销", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);
        const op = new Op.ENSTimeRangeDeleteOperation(alpha, [[1, 0, 1], [2, 0, 1]]);

        ops.do(op);
        // 1 拍和 2 拍那两段被删掉；3 拍之后的哨兵前移 1 拍
        expect(starts(alpha)).not.toContain(nodes[1]);
        expect(beats(nodes[3]!.time)).toBeCloseTo(2);

        ops.undo();
        expect(starts(alpha)).toContain(nodes[1]);
        expect(beats(nodes[3]!.time)).toBeCloseTo(3);
    });

    it("ENSAddBlankOperation 插入空白并后移后续节点，可撤销", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.ENSAddBlankOperation(alpha, [1, 0, 1], [2, 0, 1]));
        expect(beats(nodes[2]!.time)).toBeCloseTo(4);

        ops.undo();
        expect(beats(nodes[2]!.time)).toBeCloseTo(2);
    });
});

describe("事件操作 / 插值与模板缓动", () => {
    it("EventInterpolationOperation：把一段切成多段，可撤销", () => {
        const { ops, alpha } = setup();
        const first = starts(alpha)[0]!;
        const before = starts(alpha).length;

        ops.do(new Op.EventInterpolationOperation(first, [0, 1, 4]));
        expect(starts(alpha).length).toBe(before + 3);

        ops.undo();
        expect(starts(alpha).length).toBe(before);
    });

    it("EventInterpolationOperation：尾节点不能插值", () => {
        const { alpha } = setup();
        const nodes = starts(alpha);
        const last = nodes[nodes.length - 1]!;
        expect(() => new Op.EventInterpolationOperation(last, [0, 1, 4])).toThrow();
    });

    it("EncapsuleOperation.encapsule 参数校验", () => {
        const { chart, alpha, speed } = setup();
        const nodes = starts(alpha);
        const speedNodes = starts(speed);

        // 不属于同一条序列
        expect(() => Op.EncapsuleOperation.encapsule(
            chart.templateEasingLib, alpha, new Set([nodes[0]!, speedNodes[0]!]) as any, "bad1",
        )).toThrow();
        // 首尾值相同（delta 为 0）
        expect(() => Op.EncapsuleOperation.encapsule(
            chart.templateEasingLib, alpha, new Set([nodes[2]!, nodes[3]!]) as any, "bad2",
        )).toThrow();
        // 不连续
        expect(() => Op.EncapsuleOperation.encapsule(
            chart.templateEasingLib, alpha, new Set([nodes[0]!, nodes[2]!]) as any, "bad3",
        )).toThrow();
    });

    it("EncapsuleOperation → EventSubstituteOperation 往返", () => {
        const { chart, ops, alpha } = setup();
        const nodes = starts(alpha);
        const selected = new Set([nodes[0]!, nodes[1]!, nodes[2]!]);

        const encapsule = Op.EncapsuleOperation.encapsule(
            chart.templateEasingLib, alpha, selected as any, "tpl",
        );
        ops.do(encapsule);

        const first = alpha.head.next as EventStartNode<number>;
        expect(((first.evaluator as any).easing)).toBeInstanceOf(TemplateEasing);
        expect(starts(alpha)).toHaveLength(nodes.length - 1);

        const afterEncapsule = starts(alpha).length;
        const substitute = new Op.EventSubstituteOperation(first as any);
        ops.do(substitute);
        // 模板展开回若干节点
        expect(starts(alpha).length).toBeGreaterThan(afterEncapsule);

        ops.undo();
        expect(starts(alpha).length).toBe(afterEncapsule);
        ops.undo();
        expect(starts(alpha).length).toBe(nodes.length);
    });

    it("EventSubstituteOperation：不是缓动求值器 / 不是模板缓动时抛错", () => {
        const { alpha } = setup();
        const node = starts(alpha)[0]! as EventStartNode<number>;
        const original = node.evaluator;

        node.evaluator = new ExpressionEvaluator("t") as any;
        expect(() => new Op.EventSubstituteOperation(node as any)).toThrow();

        node.evaluator = new NumericEasedEvaluator(undefined as any) as any;
        expect(() => new Op.EventSubstituteOperation(node as any)).toThrow();

        node.evaluator = original;
    });

    it("EventSubstituteOperation：模板内部节点不是缓动求值器时抛错", () => {
        const { chart, ops, alpha } = setup();
        const template = chart.templateEasingLib.getOrNew("manual");
        const seq = template.eventNodeSequence;
        const p1 = makePair([1, 0, 1], 50);
        const p2 = makePair([2, 0, 1], 100);
        ops.do(new Op.MultiNodeAddOperation([p1.start, p2.start], seq) as any);
        p1.start.evaluator = new ExpressionEvaluator("t") as any;

        const node = starts(alpha)[0]! as EventStartNode<number>;
        node.evaluator = new NumericEasedEvaluator(template as any) as any;
        expect(() => new Op.EventSubstituteOperation(node as any)).toThrow();
    });
});

describe("事件操作 / 节点辅助方法", () => {
    it("getEndStart / getStartEnd / nextStartOfStart 等基础工具", () => {
        const { alpha } = setup();
        const nodes = starts(alpha);
        const second = nodes[1]!;
        const end = second.previous as EventEndNode<number>;

        expect(EventNode.getEndStart(second)[1]).toBe(second);
        expect(EventNode.getEndStart(end)[0]).toBe(end);
        expect(EventNode.getStartEnd(second)[0]).toBe(second);
        expect(EventNode.getStartEnd(end)[1]).toBe(end);
        expect(EventNode.nextStartOfStart(nodes[0]!)).toBe(second);
        expect(EventNode.previousStartOfStart(second)).toBe(nodes[0]);
        expect(EventNode.getEndStart(second)[0].type).toBe(NodeType.MIDDLE);
    });
});
