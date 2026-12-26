/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart, JudgeLineGroup } from "../chart";
import { EventType } from "../chartTypes";
import { JudgeLine } from "../judgeline";
import { OperationList } from "./basic";
import {
    JudgeLineCreateOperation,
    JudgeLineDeleteOperation,
    JudgeLineDetachAllUIOperation,
    JudgeLineENSChangeOperation,
    JudgeLineExtendENSChangeOperation,
    JudgeLineGroupCreateOperation,
    JudgeLineInheritanceChangeOperation,
    JudgeLinePropChangeOperation,
    JudgeLineRegroupOperation,
    JudgeLineRenameOperation,
    JudgeLineReorderOperation,
    JudgeLineSwapId,
    UIAttachOperation,
    UIDetachOperation,
} from "./line";

/** 用 RPE 数据造一张带若干判定线的谱 */
const rpe = (lines: number): any => ({
    META: { name: "line ops", level: "test", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: Array.from({ length: lines }, (_, i) => ({
        Group: 0,
        Name: `line${i}`,
        Texture: "line.png",
        eventLayers: [
            {
                alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
                moveXEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 0 }],
                speedEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
            },
        ],
    })),
});

const setup = (lines = 3) => {
    const chart = Chart.fromRPEJSON(rpe(lines), 10);
    return { chart, list: new OperationList(chart) };
};

describe("判定线操作 / 增删改", () => {
    it("JudgeLineRenameOperation 改名与撤销", () => {
        const { chart, list } = setup(1);
        const line = chart.judgeLines[0]!;

        list.do(new JudgeLineRenameOperation(line, "新名字"));
        expect(line.name).toBe("新名字");

        list.undo();
        expect(line.name).toBe("line0");

        list.redo();
        expect(line.name).toBe("新名字");
    });

    it("JudgeLinePropChangeOperation 改属性与撤销", () => {
        const { chart, list } = setup(1);
        const line = chart.judgeLines[0]!;
        const before = line.texture;

        const op = new JudgeLinePropChangeOperation(line, "texture", "star.png");
        expect(op.originalValue).toBe(before);

        list.do(op);
        expect(line.texture).toBe("star.png");

        list.undo();
        expect(line.texture).toBe(before);
    });

    it("JudgeLinePropChangeOperation 也能改 zIndex", () => {
        const { chart, list } = setup(1);
        const line = chart.judgeLines[0]!;

        list.do(new JudgeLinePropChangeOperation(line, "zIndex", 3.5));
        expect(line.zIndex).toBe(3.5);
        list.undo();
        expect(line.zIndex).toBeUndefined();
    });

    it("JudgeLineRegroupOperation 换组与撤销", () => {
        const { chart, list } = setup(2);
        const line = chart.judgeLines[0]!;
        const original = line.group;

        list.do(new JudgeLineRegroupOperation(line, chart.judgeLineGroups[0]!));
        // 换到同一个组也是合法的：旧组移除、新组加回
        expect(line.group).toBe(original);

        const second = new JudgeLineGroup("第二组");
        chart.judgeLineGroups.push(second);

        list.do(new JudgeLineRegroupOperation(line, second));
        expect(line.group).toBe(second);
        expect(second.judgeLines.includes(line)).toBe(true);
        expect(original.judgeLines.includes(line)).toBe(false);

        list.undo();
        expect(line.group).toBe(original);
        expect(original.judgeLines.includes(line)).toBe(true);
        expect(second.judgeLines.includes(line)).toBe(false);
    });

    it("JudgeLineGroupCreateOperation 新建组与撤销", () => {
        const { chart, list } = setup(1);
        const before = chart.judgeLineGroups.length;

        list.do(new JudgeLineGroupCreateOperation(chart, "  上半  "));
        expect(chart.judgeLineGroups.length).toBe(before + 1);
        expect(chart.judgeLineGroups[before]!.name).toBe("上半");

        list.undo();
        expect(chart.judgeLineGroups.length).toBe(before);
    });

    it("JudgeLineGroupCreateOperation：空白名字或重名直接无效", () => {
        const { chart, list } = setup(1);

        const blank = new JudgeLineGroupCreateOperation(chart, "   ");
        expect(blank.ineffective).toBe(true);
        list.do(blank);
        expect(chart.judgeLineGroups.length).toBe(1);

        const duplicate = new JudgeLineGroupCreateOperation(chart, "Default");
        expect(duplicate.ineffective).toBe(true);

        // 去掉组之后再 undo 不会炸（找不到就跳过）
        const op = new JudgeLineGroupCreateOperation(chart, "临时");
        list.do(op);
        const idx = chart.judgeLineGroups.findIndex(g => g.name === "临时");
        chart.judgeLineGroups.splice(idx, 1);
        op.undo();
        expect(chart.judgeLineGroups.some(g => g.name === "临时")).toBe(false);
    });

    it("JudgeLineCreateOperation 分配 id、挂进组与谱面，撤销后摘掉", () => {
        const { chart, list } = setup(2);
        const line = new JudgeLine(chart);

        list.do(new JudgeLineCreateOperation(chart, line));
        expect(line.id).toBe(2);
        expect(chart.judgeLines[2]).toBe(line);
        expect(chart.orphanLines.includes(line)).toBe(true);
        expect(chart.judgeLineGroups[0]!.judgeLines.includes(line)).toBe(true);
        expect(line.extendedLayer.scaleX?.id).toBe("#2.ex.scaleX");
        expect(line.extendedLayer.scaleY?.id).toBe("#2.ex.scaleY");
        expect(chart.sequenceMap.has("#2.ex.scaleX")).toBe(true);

        list.undo();
        expect(chart.judgeLines.includes(line)).toBe(false);
        expect(chart.orphanLines.includes(line)).toBe(false);
        expect(chart.judgeLineGroups[0]!.judgeLines.includes(line)).toBe(false);
    });

    it("JudgeLineDeleteOperation：不在谱面里的线无效", () => {
        const { chart, list } = setup(1);
        const ghost = new JudgeLine(chart);
        const op = new JudgeLineDeleteOperation(chart, ghost);
        expect(op.ineffective).toBe(true);

        const before = chart.judgeLines.length;
        list.do(op);
        expect(chart.judgeLines.length).toBe(before);
    });

    it("JudgeLineDeleteOperation：删掉最后一条线并撤销", () => {
        const { chart, list } = setup(2);
        const last = chart.judgeLines[1]!;

        list.do(new JudgeLineDeleteOperation(chart, last));
        expect(chart.judgeLines).toHaveLength(1);
        expect(chart.orphanLines.includes(last)).toBe(false);

        list.undo();
        expect(chart.judgeLines).toHaveLength(2);
        expect(chart.judgeLines[1]).toBe(last);
        expect(chart.orphanLines.includes(last)).toBe(true);
    });
});

describe("判定线操作 / 继承与组", () => {
    it("JudgeLineInheritanceChangeOperation：挂到父线、撤销回游离", () => {
        const { chart, list } = setup(3);
        const [a, b] = chart.judgeLines as [JudgeLine, JudgeLine];

        list.do(new JudgeLineInheritanceChangeOperation(chart, b, a));
        expect(b.father).toBe(a);
        expect(a.children.has(b)).toBe(true);
        expect(chart.orphanLines.includes(b)).toBe(false);

        list.undo();
        expect(b.father ?? null).toBeNull();
        expect(a.children.has(b)).toBe(false);
        expect(chart.orphanLines.includes(b)).toBe(true);
    });

    it("JudgeLineInheritanceChangeOperation：从父线脱离再撤销回去", () => {
        const { chart, list } = setup(2);
        const [a, b] = chart.judgeLines as [JudgeLine, JudgeLine];

        list.do(new JudgeLineInheritanceChangeOperation(chart, b, a));
        expect(b.father).toBe(a);

        list.do(new JudgeLineInheritanceChangeOperation(chart, b, null));
        expect(b.father).toBeNull();
        expect(a.children.has(b)).toBe(false);
        expect(chart.orphanLines.includes(b)).toBe(true);

        list.undo();
        expect(b.father).toBe(a);
        expect(a.children.has(b)).toBe(true);
        expect(chart.orphanLines.includes(b)).toBe(false);
    });

    it("JudgeLineInheritanceChangeOperation：从一条父线换到另一条", () => {
        const { chart, list } = setup(3);
        const [a, b, c] = chart.judgeLines as [JudgeLine, JudgeLine, JudgeLine];

        list.do(new JudgeLineInheritanceChangeOperation(chart, b, a));
        list.do(new JudgeLineInheritanceChangeOperation(chart, b, c));
        expect(b.father).toBe(c);
        expect(a.children.has(b)).toBe(false);
        expect(c.children.has(b)).toBe(true);

        list.undo();
        expect(b.father).toBe(a);
        expect(a.children.has(b)).toBe(true);
        expect(c.children.has(b)).toBe(false);
    });

    it("JudgeLineInheritanceChangeOperation：父子关系没变时无效", () => {
        const { chart } = setup(2);
        const [a, b] = chart.judgeLines as [JudgeLine, JudgeLine];
        const op = new JudgeLineInheritanceChangeOperation(chart, b, b.father);
        expect(op.ineffective).toBe(true);

        const cyclic = new JudgeLineInheritanceChangeOperation(chart, a, a);
        expect(cyclic.ineffective).toBe(true);
    });

    it("JudgeLineInheritanceChangeOperation：成环时无效", () => {
        const { chart, list } = setup(2);
        const [a, b] = chart.judgeLines as [JudgeLine, JudgeLine];
        list.do(new JudgeLineInheritanceChangeOperation(chart, b, a));

        // a 挂在 b 下会成环
        expect(JudgeLine.checkinterdependency(a, b)).toBe(true);
        expect(JudgeLine.checkinterdependency(b, a)).toBe(false);
        expect(JudgeLine.checkinterdependency(a, null)).toBe(false);

        const cyclic = new JudgeLineInheritanceChangeOperation(chart, a, b);
        expect(cyclic.ineffective).toBe(true);

        list.do(cyclic);
        expect(a.father ?? null).toBeNull();
    });
});

describe("判定线操作 / 事件层与扩展层", () => {
    it("JudgeLineENSChangeOperation 替换事件层的序列并可撤销", () => {
        const { chart, list } = setup(1);
        const line = chart.judgeLines[0]!;
        const original = line.eventLayers[0]!.alpha!;

        const replacement = chart.createEventNodeSequence(EventType.alpha, "#0.0.alpha_copy");
        const op = new JudgeLineENSChangeOperation(line, 0, "alpha", replacement);
        expect(op.originalValue).toBe(original);

        list.do(op);
        expect(line.eventLayers[0]!.alpha).toBe(replacement);

        list.undo();
        expect(line.eventLayers[0]!.alpha).toBe(original);
    });

    it("JudgeLineExtendENSChangeOperation 设置/移除扩展层序列", () => {
        const { chart, list } = setup(1);
        const line = chart.judgeLines[0]!;
        const text = chart.createEventNodeSequence(EventType.text, "#0.ex.text_new");

        const setOp = new JudgeLineExtendENSChangeOperation(line, "text", text as any);
        list.do(setOp as any);
        expect(line.extendedLayer.text).toBe(text as any);

        const removeOp = new JudgeLineExtendENSChangeOperation(line, "text", null);
        list.do(removeOp as any);
        expect(line.extendedLayer.text).toBeUndefined();

        list.undo();
        expect(line.extendedLayer.text).toBe(text as any);
        list.undo();
        expect(line.extendedLayer.text).toBeUndefined();
    });
});

describe("判定线操作 / UI 挂载", () => {
    it("UIAttachOperation / UIDetachOperation 往返", () => {
        const { chart, list } = setup(2);
        const line = chart.judgeLines[0]!;

        list.do(new UIAttachOperation(chart, line, "combo"));
        expect(chart.comboAttach).toBe(line);
        expect(line.hasAttachUI).toBe(true);

        const detach = new UIDetachOperation(chart, "combo");
        expect(detach.judgeLine).toBe(line);
        list.do(detach);
        expect(chart.comboAttach).toBeNull();
        expect(line.hasAttachUI).toBe(false);

        list.undo();
        expect(chart.comboAttach).toBe(line);
        expect(line.hasAttachUI).toBe(true);

        list.undo();
        expect(chart.comboAttach).toBeNull();
    });

    it("UIDetachOperation：本来就没挂时无效", () => {
        const { chart } = setup(1);
        const op = new UIDetachOperation(chart, "score");
        expect(op.ineffective).toBe(true);
    });

    it("JudgeLineDetachAllUIOperation 一次性摘掉并还原该线的全部 UI", () => {
        const { chart, list } = setup(2);
        const line = chart.judgeLines[0]!;

        list.do(new UIAttachOperation(chart, line, "combo"));
        list.do(new UIAttachOperation(chart, line, "score"));
        expect(chart.queryJudgeLineUI(line)).toEqual(["combo", "score"]);

        const detachAll = new JudgeLineDetachAllUIOperation(chart, line);
        expect(detachAll.uinames).toEqual(["combo", "score"]);
        list.do(detachAll);
        expect(chart.comboAttach).toBeNull();
        expect(chart.scoreAttach).toBeNull();
        expect(chart.queryJudgeLineUI(line)).toEqual([]);

        list.undo();
        expect(chart.comboAttach).toBe(line);
        expect(chart.scoreAttach).toBe(line);
        expect(chart.queryJudgeLineUI(line)).toEqual(["combo", "score"]);
    });

    it("attachUI 到同一条线不会把 hasAttachUI 清掉（同一条线挂多个 UI）", () => {
        const { chart } = setup(1);
        const line = chart.judgeLines[0]!;
        chart.attachUIToLine("combo", line);
        chart.attachUIToLine("score", line);
        chart.detachUI("combo");
        // 还有 score 挂着
        expect(line.hasAttachUI).toBe(true);
        chart.detachUI("score");
        expect(line.hasAttachUI).toBe(false);
    });
});

describe("判定线操作 / 交换", () => {
    it("JudgeLineSwapId：同一条线无效", () => {
        const { chart } = setup(1);
        const line = chart.judgeLines[0]!;
        expect(new JudgeLineSwapId(line, line).ineffective).toBe(true);
    });

    it("JudgeLineSwapId：不在谱面里的线交换什么也不做", () => {
        const { chart, list } = setup(2);
        const ghost = new JudgeLine(chart);
        const op = new JudgeLineSwapId(chart.judgeLines[0]!, ghost);
        expect(op.ineffective).toBeFalsy();

        list.do(op);
        expect(chart.judgeLines[0]).not.toBe(ghost);
        expect(chart.judgeLines[1]).not.toBe(ghost);
    });
});

describe("判定线操作 / 排序", () => {
    it("JudgeLineReorderOperation：向后移动并重排 id 与 sequenceMap", () => {
        const { chart, list } = setup(4);
        const [a, b, c, d] = chart.judgeLines as [JudgeLine, JudgeLine, JudgeLine, JudgeLine];
        const bAlpha = b.eventLayers[0]!.alpha!;
        const dAlpha = d.eventLayers[0]!.alpha!;

        list.do(new JudgeLineReorderOperation(chart, 0, 2));

        expect(chart.judgeLines).toEqual([b, c, a, d]);
        expect(chart.judgeLines.map((line) => line.id)).toEqual([0, 1, 2, 3]);
        expect(bAlpha.id).toBe("#0.0.alpha");
        expect(dAlpha.id).toBe("#3.0.alpha");
        expect(chart.sequenceMap.get("#0.0.alpha")).toBe(bAlpha);
        expect(chart.sequenceMap.get("#3.0.alpha")).toBe(dAlpha);

        list.undo();
        expect(chart.judgeLines).toEqual([a, b, c, d]);
        expect(chart.judgeLines.map((line) => line.id)).toEqual([0, 1, 2, 3]);
        expect(bAlpha.id).toBe("#1.0.alpha");
        expect(chart.sequenceMap.get("#1.0.alpha")).toBe(bAlpha);

        list.redo();
        expect(chart.judgeLines).toEqual([b, c, a, d]);
        expect(chart.sequenceMap.get("#0.0.alpha")).toBe(bAlpha);
    });

    it("JudgeLineReorderOperation：向前移动", () => {
        const { chart, list } = setup(4);
        const [a, b, c, d] = chart.judgeLines as [JudgeLine, JudgeLine, JudgeLine, JudgeLine];

        list.do(new JudgeLineReorderOperation(chart, 3, 1));

        expect(chart.judgeLines).toEqual([a, d, b, c]);
        expect(chart.judgeLines.map((line) => line.id)).toEqual([0, 1, 2, 3]);

        list.undo();
        expect(chart.judgeLines).toEqual([a, b, c, d]);
    });

    it("JudgeLineReorderOperation：同位置或越界判为无效", () => {
        const { chart } = setup(3);

        expect(new JudgeLineReorderOperation(chart, 1, 1).ineffective).toBe(true);
        expect(new JudgeLineReorderOperation(chart, -1, 1).ineffective).toBe(true);
        expect(new JudgeLineReorderOperation(chart, 0, 3).ineffective).toBe(true);
        expect(new JudgeLineReorderOperation(chart, 3, 0).ineffective).toBe(true);
        expect(new JudgeLineReorderOperation(chart, 0, 2).ineffective).toBeFalsy();
    });
});
