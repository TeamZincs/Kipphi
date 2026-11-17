/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EventEndNode, EventNode, EventStartNode } from "../event";
import TC from "../time";

import { OperationList } from "./basic";
import {
    ENSAddBlankOperation,
    EventNodePairTimeChangeOperation,
    MultiNodeAddOperation,
    MultiNodeOffsetOperation,
} from "./event";

/*
 * FloorPosition 重算的回归测试。
 *
 * FP 的公式只依赖「节点时刻 / 节点值 / BPM」，所以改速度节点的**时刻**之后
 * 必须重算。这些操作原先只在 `type === bpm` 时全量重算，speed 一律没管。
 *
 * 断言方式：操作后**立即**读一次，再 `updateAllFloorPositions()` 强制全量
 * 重算后读一次 —— 两者必须一致。不一致说明操作漏了重算。
 */

const rpe = (): any => ({
    META: { name: "test", level: "test", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [
        {
            Group: 0,
            name: "line",
            Texture: "line.png",
            eventLayers: [
                {
                    speedEvents: [
                        {
                            startTime: [0, 0, 1],
                            endTime: [1, 0, 1],
                            start: 1,
                            end: 1,
                        },
                        {
                            startTime: [1, 0, 1],
                            endTime: [2, 0, 1],
                            start: 2,
                            end: 2,
                        },
                    ],
                },
            ],
        },
    ],
});

function setup() {
    const chart = Chart.fromRPEJSON(rpe(), 10);
    const list = new OperationList(chart);
    const seq = chart.judgeLines[0]!.speedSequence;

    return { chart, list, seq };
}

function starts(seq: any): EventStartNode<number>[] {
    const out: EventStartNode<number>[] = [];
    let node = seq.head.next;

    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);
        node = node.next;
    }

    return out.slice(0, -1);
}

/** 操作后立即读到的 FP，和强制全量重算后的 FP 必须一致 */
function expectFreshFP(chart: any, seq: any, beats: number): void {
    const immediate = seq.getFloorPositionAt(beats, chart.timeCalculator);

    chart.updateAllFloorPositions();

    const fresh = seq.getFloorPositionAt(beats, chart.timeCalculator);

    expect(immediate).toBeCloseTo(fresh, 6);
}

describe("FloorPosition 重算", () => {
    it("改速度节点时刻后 FP 立即正确", () => {
        const { chart, list, seq } = setup();
        const nodes = starts(seq);

        list.do(
            new EventNodePairTimeChangeOperation(nodes[1]!, [3, 0, 1]),
        );

        expectFreshFP(chart, seq, 4);
    });

    it("批量平移节点时刻后 FP 立即正确", () => {
        const { chart, list, seq } = setup();
        const nodes = starts(seq);

        list.do(
            new MultiNodeOffsetOperation(nodes.slice(1), [2, 0, 1]),
        );

        expectFreshFP(chart, seq, 4);
    });

    it("插入空白后 FP 立即正确", () => {
        const { chart, list, seq } = setup();

        list.do(new ENSAddBlankOperation(seq, [1, 0, 1], [2, 0, 1]));

        expectFreshFP(chart, seq, 4);
    });

    it("批量添加速度节点后 FP 立即正确", () => {
        const { chart, list, seq } = setup();

        // 孤立节点对是 end -> start（`insert` 读的是 `node.previous`）
        const start = new EventStartNode([1.5, 0, 1], 5);
        const end = new EventEndNode([1.8, 0, 1], 5);

        EventNode.connect(end, start);

        list.do(new MultiNodeAddOperation([start], seq));

        expectFreshFP(chart, seq, 4);
    });
});
