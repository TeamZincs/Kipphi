/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    Chart,
    EventEndNode,
    EventNode,
    EventNodeSequence,
    EventStartNode,
    Op,
    TC,
    type TimeT,
} from "../index";

const rpe = (): any => ({
    META: { name: "event composite", level: "test", offset: 0 },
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
    return { chart, ops, line, alpha };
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

const makePair = (time: TimeT, value: number) => {
    const end = new EventEndNode(time, value);
    const start = new EventStartNode(time, value);
    EventNode.connect(end, start);
    const prev = new EventStartNode([0, 0, 1], 0);
    EventNode.connect(prev, end);
    return { end, start };
};

const beats = (t: TimeT) => TC.toBeats(t);

describe("EventNodeEditOperation", () => {
    it("同时改时间与值，撤销还原", () => {
        const { ops, alpha } = setup();
        const node = starts(alpha)[1]!;

        ops.do(new Op.EventNodeEditOperation(node, {
            time: [1, 1, 4],
            value: 60,
        }));
        expect(beats(node.time)).toBe(1.25);
        expect(node.value).toBe(60);

        ops.undo();
        expect(beats(node.time)).toBe(1);
        expect(node.value).toBe(50);
    });

    it("只改时间 / 只改值 / 都不改", () => {
        const { ops, alpha } = setup();
        const node = starts(alpha)[1]!;

        ops.do(new Op.EventNodeEditOperation(node, { time: [1, 1, 4] }));
        expect(beats(node.time)).toBe(1.25);
        ops.undo();

        ops.do(new Op.EventNodeEditOperation(node, { value: 70 }));
        expect(node.value).toBe(70);
        ops.undo();

        expect(new Op.EventNodeEditOperation(node, {}).ineffective).toBe(true);
    });
});

describe("MultiNodeValueChangeOperation", () => {
    it("批量改值，非法条目跳过", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);
        const errorSpy = console.error;
        console.error = () => {};

        try {
            const op = new Op.MultiNodeValueChangeOperation([
                { node: nodes[0]!, value: 10 },
                { node: nodes[1]!, value: 20 },
                { node: null as any, value: 30 },
            ]);
            ops.do(op);
            expect(nodes[0]!.value).toBe(10);
            expect(nodes[1]!.value).toBe(20);

            ops.undo();
            expect(nodes[0]!.value).toBe(0);
            expect(nodes[1]!.value).toBe(50);

            const invalid = new Op.MultiNodeValueChangeOperation([
                { node: null as any, value: 1 },
            ]);
            expect(invalid.ineffective).toBe(true);
        } finally {
            console.error = errorSpy;
        }
    });
});

describe("MultiNodeTimeChangeOperation", () => {
    it("批量改时间，非法条目跳过", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.MultiNodeTimeChangeOperation([
            { node: nodes[1]!, time: [1, 1, 4] },
            { node: nodes[2]!, time: [2, 1, 4] },
        ]));
        expect(beats(nodes[1]!.time)).toBe(1.25);
        expect(beats(nodes[2]!.time)).toBe(2.25);

        ops.undo();
        expect(beats(nodes[1]!.time)).toBe(1);
        expect(beats(nodes[2]!.time)).toBe(2);

        const errorSpy = console.error;
        console.error = () => {};
        try {
            const invalid = new Op.MultiNodeTimeChangeOperation([
                { node: null as any, time: [2, 0, 1] },
            ]);
            expect(invalid.ineffective).toBe(true);
        } finally {
            console.error = errorSpy;
        }
    });
});

describe("MultiNodeDragOperation", () => {
    it("整批改值 + 平移时刻", () => {
        const { ops, alpha } = setup();
        const nodes = starts(alpha);

        ops.do(new Op.MultiNodeDragOperation([
            { node: nodes[1]!, value: 60, targetBeats: 1.5 },
            { node: nodes[2]!, value: 100, targetBeats: 2 },
            { node: nodes[0]!, value: 0 },
        ]));
        expect(nodes[1]!.value).toBe(60);
        expect(beats(nodes[1]!.time)).toBe(1.5);

        ops.undo();
        expect(nodes[1]!.value).toBe(50);
        expect(beats(nodes[1]!.time)).toBe(1);
    });

    it("空列表无效", () => {
        expect(new Op.MultiNodeDragOperation([]).ineffective).toBe(true);
    });
});

describe("MultiNodePasteOperation", () => {
    it("默认粘贴到目标序列，可剪切原节点", () => {
        const { ops, alpha } = setup();
        const original = starts(alpha)[1]!;
        const { start } = makePair([4, 0, 1], 7);

        ops.do(new Op.MultiNodePasteOperation([start], [original], alpha, {
            deletesOriginal: true,
        }));
        expect(start.parentSeq).toBe(alpha);
        expect(original.parentSeq).toBeNull();

        ops.undo();
        expect(start.parentSeq).toBeNull();
        expect(original.parentSeq).toBe(alpha);
    });

    it("keepOriginalSeq 插回原序列，缺失原节点时跳过", () => {
        const { ops, alpha } = setup();
        const original = starts(alpha)[1]!;
        const { start } = makePair([4, 0, 1], 7);

        ops.do(new Op.MultiNodePasteOperation([start], [original], alpha, {
            keepOriginalSeq: true,
        }));
        expect(start.parentSeq).toBe(alpha);

        ops.undo();
        expect(start.parentSeq).toBeNull();

        // 没有对应原节点时整批为空 -> 无效
        expect(
            new Op.MultiNodePasteOperation([start], [], alpha, {
                keepOriginalSeq: true,
            }).ineffective,
        ).toBe(true);
    });

    it("空节点列表无效", () => {
        const { alpha } = setup();
        expect(new Op.MultiNodePasteOperation([], [], alpha).ineffective).toBe(true);
    });
});
