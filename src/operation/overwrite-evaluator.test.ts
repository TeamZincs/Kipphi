/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EventStartNode } from "../event";

import { OperationList } from "./basic";
import { EventNodePairInsertOrOverwriteOperation } from "./event";

/*
 * 粘贴覆盖：原位置那个节点的**求值器也要换成剪贴板的**。
 *
 * 剪贴板里的节点带的是整套东西（值 + 缓动 / 表达式），只改值会把原位置的
 * 求值器留下 —— 粘完值对了、曲线形状还是旧的。撤销要能一起还原。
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

/** 序列里的开始节点（去掉末尾那个哨兵） */
function starts(seq: any): EventStartNode<number>[] {
    const out: EventStartNode<number>[] = [];
    let node = seq.head.next;

    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);

        node = node.next;
    }

    return out.slice(0, -1);
}

/** 随便两个能区分的求值器：只比较引用，不真的跑 */
const fakeEvaluator = (name: string): any => ({ name });

describe("粘贴覆盖时的求值器", () => {
    it("值相同的原位置节点，求值器要换成剪贴板的", () => {
        const { list, seq } = setup();
        const target = starts(seq)[0]!;
        const clipboard = new EventStartNode<number>(target.time, target.value);

        clipboard.evaluator = fakeEvaluator("clipboard");

        list.do(new EventNodePairInsertOrOverwriteOperation(clipboard, target));

        expect(target.evaluator).toBe(clipboard.evaluator);
    });

    it("撤销之后换回原来的求值器", () => {
        const { list, seq } = setup();
        const target = starts(seq)[0]!;
        const original = target.evaluator;
        const clipboard = new EventStartNode<number>(target.time, target.value);

        clipboard.evaluator = fakeEvaluator("clipboard");

        list.do(new EventNodePairInsertOrOverwriteOperation(clipboard, target));
        expect(target.evaluator).not.toBe(original);

        list.undo();
        expect(target.evaluator).toBe(original);
    });

    it("求值器本来就一样时不多发操作", () => {
        const { chart, list, seq } = setup();
        const target = starts(seq)[0]!;
        const clipboard = new EventStartNode<number>(target.time, target.value);

        clipboard.evaluator = target.evaluator;

        const before = list.operations.length;

        list.do(new EventNodePairInsertOrOverwriteOperation(clipboard, target));

        // 只应有一条「改值」
        expect(list.operations.length - before).toBe(1);
    });
});
