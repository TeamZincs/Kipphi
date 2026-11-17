/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EventEndNode, EventNode, EventStartNode } from "../event";
import TC from "../time";

import { OperationList } from "./basic";
import {
    EventNodePairInsertOperation,
    MultiNodeDeleteOperation,
} from "./event";

/*
 * 速度事件的增删。
 *
 * 速度序列有额外的 `updateFloorPositionAfter`（每个节点的 FP 依赖前面所有
 * 速度），所以它的删除路径比 alpha / moveX 那些复杂 —— 出问题时往往"操作
 * 执行了但节点还在"，或者干脆抛错。
 */

/** 两条 speed 事件：0→1 拍（值 1）、1→2 拍（值 2） */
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

    // 速度序列挂在判定线上（多层会 merge 成一个）
    const seq = chart.judgeLines[0]!.speedSequence;

    return { chart, list, seq };
}

/**
 * 按时间顺序收集速度序列里的开始节点。
 *
 * 末尾要**去掉哨兵**：`fromRPEJSON` 最后会补一个 `EventStartNode`（值取最后
 * 一条事件的值、时刻取它的 `endTime`），再连到 `seq.tail`。
 */
function starts(seq: any): EventStartNode<number>[] {
    const out: EventStartNode<number>[] = [];
    let node = seq.head.next;

    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);

        node = node.next;
    }

    // 最后一个不是真实事件
    return out.slice(0, -1);
}

const values = (seq: any) => starts(seq).map((node) => node.value);

describe("速度事件", () => {
    it("解析出两条事件", () => {
        const { seq } = setup();

        expect(values(seq)).toEqual([1, 2]);
    });

    it("插入一条速度事件", () => {
        const { chart, list, seq } = setup();
        const nodes = starts(seq);
        const beats = TC.toBeats(nodes[0]!.time);

        /*
         * 孤立节点对是 **end -> start**：`EventNode.insert()` 读的是
         * `node.previous`（也就是配对里的 end）。
         */
        const inserted = new EventStartNode([beats + 0.5, 0, 1], 9);
        const insertedEnd = new EventEndNode([beats + 1, 0, 1], 9);

        EventNode.connect(insertedEnd, inserted);

        // 直接 `do` —— 走 `OperationList` 的话异常会被包起来，看不到真实原因
        new EventNodePairInsertOperation(inserted, nodes[0]!).do(chart);

        expect(values(seq)).toContain(9);
        expect(list.operations.length).toBe(0);
    });

    it("用 MultiNodeDeleteOperation 删一条速度事件", () => {
        const { list, seq } = setup();
        const before = starts(seq);
        const target = before[1]!;

        list.do(new MultiNodeDeleteOperation([target]));

        const after = starts(seq);

        // 关键：那条事件真的从序列里没了（不是"操作执行了但节点还在"）
        expect(after.includes(target)).toBe(false);
        expect(after.length).toBe(before.length - 1);
        expect(after.map((node) => node.value)).toEqual([1]);
    });
});
