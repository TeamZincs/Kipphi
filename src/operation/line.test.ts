/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EventNodeSequence } from "../event";

import { OperationList } from "./basic";
import {
    JudgeLineDeleteOperation,
    JudgeLineSwapId,
} from "./line";

/*
 * 删除 / 交换判定线之后，**所有事件序列的名字都要跟着 id 走**。
 *
 * 序列 id 形如 `#3.alpha` / `#3.ex.scaleX` / `#3.speed`，既是 `sequenceMap`
 * 的 key，也是「全量重算 FP」「错误检查」的唯一入口。名字漏改 = 那条序列
 * 从索引里消失，而且完全静默。
 */

const rpe = (lines: number): any => ({
    META: { name: "test", level: "test", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: Array.from({ length: lines }, (_, i) => ({
        Group: 0,
        name: `line${i}`,
        Texture: "line.png",
        eventLayers: [
            {
                alphaEvents: [
                    { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 },
                ],
                speedEvents: [
                    { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 },
                ],
            },
        ],
    })),
});

function setup(lines = 3) {
    const chart = Chart.fromRPEJSON(rpe(lines), 10);

    return { chart, list: new OperationList(chart) };
}

/** 每条线的 id 必须等于下标，且它名下每个序列都以 `#id.` 开头、已在索引里 */
function expectConsistent(chart: Chart): void {
    for (const line of chart.judgeLines) {
        expect(line.id).toBe(chart.judgeLines.indexOf(line));

        for (const seq of chart.sequencesOf(line) as EventNodeSequence<any>[]) {
            expect(seq.id.startsWith(`#${line.id}.`)).toBe(true);
            expect(chart.sequenceMap.get(seq.id)).toBe(seq);
        }
    }
}

describe("判定线操作 / 序列名同步", () => {
    it("删除中间的判定线后，后面的线 id 和序列名都前移", () => {
        const { chart, list } = setup(3);

        expectConsistent(chart);

        const middle = chart.judgeLines[1]!;

        list.do(new JudgeLineDeleteOperation(chart, middle));

        expect(chart.judgeLines.length).toBe(2);
        expectConsistent(chart);

        // 原来 id=2 的那条现在是 id=1
        const moved = chart.judgeLines[1]!;

        for (const seq of chart.sequencesOf(moved) as EventNodeSequence<any>[]) {
            expect(seq.id.startsWith("#1.")).toBe(true);
        }

        // 索引里不该残留任何 `#2.` 开头的
        for (const key of chart.sequenceMap.keys()) {
            expect(key.startsWith("#2.")).toBe(false);
        }
    });

    it("撤销删除后所有序列名恢复", () => {
        const { chart, list } = setup(3);
        const middle = chart.judgeLines[1]!;

        list.do(new JudgeLineDeleteOperation(chart, middle));
        list.undo();

        expect(chart.judgeLines.length).toBe(3);
        expectConsistent(chart);
    });

    it("交换两条判定线后 id、位置和序列名一起换", () => {
        const { chart, list } = setup(3);

        const first = chart.judgeLines[0]!;
        const last = chart.judgeLines[2]!;

        list.do(new JudgeLineSwapId(first, last));

        // 位置换了
        expect(chart.judgeLines[0]).toBe(last);
        expect(chart.judgeLines[2]).toBe(first);
        expectConsistent(chart);

        // 索引完整：每条线的每个序列都查得到
        for (const line of chart.judgeLines) {
            for (const seq of chart.sequencesOf(line) as EventNodeSequence<any>[]) {
                expect(chart.sequenceMap.get(seq.id)).toBe(seq);
            }
        }

        list.undo();

        expect(chart.judgeLines[0]).toBe(first);
        expect(chart.judgeLines[2]).toBe(last);
        expectConsistent(chart);
    });
});
