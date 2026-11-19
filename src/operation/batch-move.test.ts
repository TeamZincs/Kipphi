/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EventStartNode } from "../event";
import TC from "../time";

import { OperationList } from "./basic";
import {
    EventNodePairTimeChangeOperation,
    EventNodesBatchTimeChangeOperation,
} from "./event";

/*
 * 批量平移：选中节点步调一致地挪 delta。
 *
 * 校验**保留**，但只拦"落点上站着不跟着走的节点"：
 * 同批节点之间互相不算冲突（它们会被一起移走）。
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
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 },
                        { startTime: [1, 0, 1], endTime: [2, 0, 1], start: 2, end: 2 },
                        { startTime: [2, 0, 1], endTime: [3, 0, 1], start: 3, end: 3 },
                        { startTime: [5, 0, 1], endTime: [6, 0, 1], start: 5, end: 5 },
                    ],
                },
            ],
        },
    ],
});

function setup() {
    const chart = Chart.fromRPEJSON(rpe(), 10);

    return {
        chart,
        list: new OperationList(chart),
        seq: chart.judgeLines[0]!.speedSequence as any,
    };
}

/** 序列里的开始节点，去掉末尾哨兵 */
function starts(seq: any): EventStartNode<number>[] {
    const out: EventStartNode<number>[] = [];
    let node = seq.head.next;

    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);

        node = node.next;
    }

    return out.slice(0, -1);
}

const beats = (node: EventStartNode<number>) => TC.toBeats(node.time);
const B = (value: number): any => [value, 0, 1];

describe("批量平移", () => {
    // PairTimeChange 移动的是**背靠背对**，首节点左边是 HEAD 不能移
    it("同批节点互相落到对方位置时不算冲突", () => {
        const { list, seq } = setup();
        const nodes = starts(seq);

        // 整批都选（1、2、5 三个），各自落点上站着的也是同批 → 不冲突
        const op = new EventNodesBatchTimeChangeOperation(nodes.slice(1), B(1));

        expect(op.ineffective).toBeFalsy();

        list.do(op);
        expect(starts(seq).map(beats)).toEqual([0, 2, 3, 6]);
    });

    it("撤销后回到原位", () => {
        const { list, seq } = setup();
        const nodes = starts(seq);
        const before = nodes.map(beats);
        const op = new EventNodesBatchTimeChangeOperation(nodes.slice(1), B(1));

        list.do(op);
        expect(starts(seq).map(beats)).not.toEqual(before);

        list.undo();
        expect(starts(seq).map(beats)).toEqual(before);
    });

    it("落点上站着非同批节点 → ineffective", () => {
        const { seq } = setup();
        const nodes = starts(seq);

        // 只选 2 拍那个，右移到 5 拍 → 5 拍上有个没选的节点
        const op = new EventNodesBatchTimeChangeOperation([nodes[2]!], B(3));

        expect(op.ineffective).toBe(true);
    });

    it("同批都选中时落到那个位置就不算冲突", () => {
        const { seq } = setup();
        const nodes = starts(seq);

        // 1 拍 → 5 拍，5 拍那个也跟着走 → 不算冲突
        const op = new EventNodesBatchTimeChangeOperation(nodes.slice(1), B(4));

        expect(op.ineffective).toBeFalsy();
    });

    it("落进别人的事件段内部（没撞 start）不算冲突", () => {
        const { seq } = setup();
        const nodes = starts(seq);

        // 1 拍那个右移到 4 拍：4 拍落在 5→6 那段的内部，但该段 start 在 5 拍
        // 只检查点与点，不检查点与线段
        const op = new EventNodesBatchTimeChangeOperation([nodes[1]!], B(3));

        expect(op.ineffective).toBeFalsy();
    });

    it("紫节点模式：start 和它左边的 end 同时传入只摘一次，不抛错", () => {
        const { list, seq } = setup();
        const nodes = starts(seq);
        const start = nodes[2]!;
        const prevEnd = start.previous;

        // 同一对的两个节点都传进来 —— getEndStart 对两者返回同一对
        const op = new EventNodesBatchTimeChangeOperation(
            [start, prevEnd],
            B(1),
        );

        expect(() => list.do(op)).not.toThrow();
        expect(starts(seq).map(beats)).toEqual([0, 1, 3, 5]);
    });

    it("对照：单操作不认识同批节点，误判 ineffective", () => {
        const { seq } = setup();
        const nodes = starts(seq);

        // 1 拍 → 2 拍，2 拍那个其实也在移动集合里，但单操作不知道
        const op = new EventNodePairTimeChangeOperation(nodes[1]!, B(1));

        expect(op.ineffective).toBe(true);
    });
});
