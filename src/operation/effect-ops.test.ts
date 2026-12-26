/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EffectNodeSequence, EffectStartNode } from "../effect";
import type { PhiraEffect } from "../extraTypes";
import { OperationList } from "./basic";
import {
    EffectAddOperation,
    EffectMoveOperation,
    EffectPropChangeOperation,
    EffectRemoveOperation,
    EffectShaderVarsPruneOperation,
    EffectTargetRangeChangeOperation,
    EffectTargetRangeEnableOperation,
    EffectTimeChangeOperation,
    EffectVarChangeOperation,
    EffectVarRemoveOperation,
} from "./effect";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "", illustration: "", charter: "", composer: "",
        id: "", level: "", name: "effect ops", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as any;

const setup = () => {
    const chart = Chart.fromRPEJSON(rpeChart, 30);
    const ops = new OperationList(chart);
    return { chart, ops };
};

const effect = (start: [number, number, number], end: [number, number, number], extra: Partial<PhiraEffect> = {}): PhiraEffect => ({
    start,
    end,
    shader: "chromatic",
    ...extra,
});

const addEffect = (chart: Chart, ops: OperationList, data: PhiraEffect, line?: number) => {
    const op = new EffectAddOperation(chart, data as PhiraEffect, line);
    ops.do(op);
    return { op, node: op.node, seq: op.sequence };
};

describe("EffectAddOperation", () => {
    it("空谱面自动新开序列，撤销一并移除", () => {
        const { chart, ops } = setup();
        const { op, node, seq } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));

        expect(op.createdSequence).toBe(true);
        expect(chart.effects).toContain(seq);
        expect(node.parentSeq).toBe(seq);
        expect(node.value).toBe("chromatic");

        ops.undo();
        expect(chart.effects).not.toContain(seq);
        expect(op.sequence).toBeUndefined();

        ops.redo();
        expect(chart.effects.length).toBe(1);
    });

    it("优先放进末尾不晚于起点的已有序列", () => {
        const { chart, ops } = setup();
        const first = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));
        const second = addEffect(chart, ops, effect([4, 0, 1], [5, 0, 1]));

        expect(second.seq).toBe(first.seq);
        expect(chart.effects.length).toBe(1);
    });

    it("显式指定序列下标；下标不存在时执行期抛错", () => {
        const { chart, ops } = setup();
        addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));
        const second = addEffect(chart, ops, effect([5, 0, 1], [6, 0, 1]), 0);

        expect(second.seq).toBe(chart.effects[0]);

        const bad = new EffectAddOperation(chart, effect([8, 0, 1], [9, 0, 1]) as PhiraEffect, 99);
        expect(() => bad.execute(chart)).toThrow();
    });

    it("构造期校验无效特效", () => {
        const { chart } = setup();
        expect(() => new EffectAddOperation(chart, effect([2, 0, 1], [1, 0, 1]) as PhiraEffect)).toThrow();
    });
});

describe("EffectRemoveOperation", () => {
    it("删除并撤销，恢复着色器 / global / 变量", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            global: true,
            vars: { power: 0.5 },
        }));

        ops.do(new EffectRemoveOperation(chart, node));
        expect(node.isEmpty()).toBe(true);

        ops.undo();
        expect(node.value).toBe("chromatic");
        expect(node.global).toBe(true);
        expect(node.vars.has("power")).toBe(true);
    });

    it("不在序列里或为空节点时无效", () => {
        const { chart } = setup();
        expect(new EffectRemoveOperation(chart, new EffectStartNode([0, 0, 1], "chromatic")).ineffective).toBe(true);
        expect(new EffectRemoveOperation(chart, new EffectStartNode([0, 0, 1], "")).ineffective).toBe(true);
    });
});

describe("EffectPropChangeOperation", () => {
    it("校验字段值，同值无效", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));

        expect(() => new EffectPropChangeOperation(chart, node, "shader", "")).toThrow();
        expect(() => new EffectPropChangeOperation(chart, node, "global", "x" as any)).toThrow();
        expect(new EffectPropChangeOperation(chart, node, "shader", "chromatic").ineffective).toBe(true);
        expect(new EffectPropChangeOperation(chart, node, "global", false).ineffective).toBe(true);
    });

    it("修改 shader / global 并同步结束节点", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "shader2"));
        expect(node.value).toBe("shader2");
        expect((node.next as any).value).toBe("shader2");
        ops.undo();
        expect(node.value).toBe("chromatic");

        ops.do(new EffectPropChangeOperation(chart, node, "global", true));
        expect(node.global).toBe(true);
        ops.undo();
        expect(node.global).toBe(false);
    });

    it("连续修改同一节点同一字段时 rewrite 合并，不同则拒绝", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));
        const { node: other } = addEffect(chart, ops, effect([3, 0, 1], [4, 0, 1]));

        const first = new EffectPropChangeOperation(chart, node, "shader", "a");
        const second = new EffectPropChangeOperation(chart, node, "shader", "b");
        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.value).toBe("b");

        const globalOp = new EffectPropChangeOperation(chart, node, "global", true);
        expect(first.rewrite(globalOp as any, chart)).toBe(false);

        const otherOp = new EffectPropChangeOperation(chart, other, "shader", "c");
        expect(first.rewrite(otherOp, chart)).toBe(false);
    });

    it("结束节点是尾节点时不写入值", () => {
        const { chart } = setup();
        const seq = EffectNodeSequence.newEffectSeq(10);
        const filler = seq.head.next as EffectStartNode;
        const op = new EffectPropChangeOperation(chart, filler, "shader", "x");
        op.do();
        expect(filler.value).toBe("x");
        op.undo();
    });

    it("换 shader 时按新 uniform 清理旧变量，撤销 / 重做可还原", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            vars: { power: 0.5, sampleCount: 5 },
        }));
        const power = node.vars.get("power");
        const sampleCount = node.vars.get("sampleCount");

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "blur", ["radius"]));
        expect([...node.vars.keys()]).toEqual([]);

        ops.undo();
        expect(node.value).toBe("chromatic");
        expect(node.vars.get("power")).toBe(power);
        expect(node.vars.get("sampleCount")).toBe(sampleCount);

        ops.redo();
        expect(node.value).toBe("blur");
        expect(node.vars.size).toBe(0);
    });

    it("换 shader 时保留同名的 uniform", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            vars: { power: 0.5, sampleCount: 5 },
        }));
        const power = node.vars.get("power");

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "shader2", ["power", "offset"]));
        expect([...node.vars.keys()]).toEqual(["power"]);
        expect(node.vars.get("power")).toBe(power);

        ops.undo();
        expect([...node.vars.keys()].sort()).toEqual(["power", "sampleCount"]);
    });

    it("连续改写 shader 时按最终 uniform 重新清理，撤销仍还原最初变量", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            vars: { power: 0.5, sampleCount: 5 },
        }));
        const power = node.vars.get("power");
        const sampleCount = node.vars.get("sampleCount");

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "a", ["power"]));
        expect([...node.vars.keys()]).toEqual(["power"]);

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "b", ["sampleCount"]));
        expect(node.value).toBe("b");
        expect([...node.vars.keys()]).toEqual(["sampleCount"]);

        ops.undo();
        expect(node.value).toBe("chromatic");
        expect(node.vars.get("power")).toBe(power);
        expect(node.vars.get("sampleCount")).toBe(sampleCount);
    });
});

describe("EffectTargetRangeChangeOperation rewrite", () => {
    it("不同节点拒绝合并", () => {
        const { chart, ops } = setup();
        const { node: a } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));
        const { node: b } = addEffect(chart, ops, effect([3, 0, 1], [4, 0, 1]));

        const first = new EffectTargetRangeChangeOperation(chart, a, { minZIndex: 0, maxZIndex: 2 });
        const second = new EffectTargetRangeChangeOperation(chart, b, { minZIndex: 1, maxZIndex: 3 });
        expect(first.rewrite(second, chart)).toBe(false);
    });
});

describe("EffectTargetRangeEnableOperation", () => {
    it("关闭 global 并写入 targetRange，可撤销", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], { global: true }));

        ops.do(new EffectTargetRangeEnableOperation(chart, node, {
            minZIndex: 0,
            maxZIndex: 9,
        }));
        expect(node.global).toBe(false);
        expect(node.targetRange).toEqual({ minZIndex: 0, maxZIndex: 9, exclusive: false });

        ops.undo();
        expect(node.global).toBe(true);
        expect(node.targetRange).toBeNull();
    });

    it("已经关闭 global 且有 targetRange 时无效", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1]));
        node.targetRange = { minZIndex: 0, maxZIndex: 5, exclusive: false };

        expect(new EffectTargetRangeEnableOperation(chart, node, {
            minZIndex: 0,
            maxZIndex: 9,
        }).ineffective).toBe(true);
    });
});

describe("EffectTimeChangeOperation", () => {
    it("无效节点 / 非法时间 / 同值", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([2, 0, 1], [4, 0, 1]));

        expect(new EffectTimeChangeOperation(chart, new EffectStartNode([0, 0, 1], "x"), [1, 0, 1], [2, 0, 1]).ineffective).toBe(true);
        expect(() => new EffectTimeChangeOperation(chart, node, [1, 0, 0], [2, 0, 1])).toThrow();
        expect(() => new EffectTimeChangeOperation(chart, node, [3, 0, 1], [2, 0, 1])).toThrow();
        expect(new EffectTimeChangeOperation(chart, node, [2, 0, 1], [4, 0, 1]).ineffective).toBe(true);
    });

    it("修改并撤销，rewrite 合并同节点", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([2, 0, 1], [4, 0, 1]));
        const { node: other } = addEffect(chart, ops, effect([6, 0, 1], [7, 0, 1]));

        ops.do(new EffectTimeChangeOperation(chart, node, [3, 0, 1], [5, 0, 1]));
        expect(node.time).toEqual([3, 0, 1]);
        ops.undo();
        expect(node.time).toEqual([2, 0, 1]);

        const first = new EffectTimeChangeOperation(chart, node, [2, 1, 2], [4, 1, 2]);
        const second = new EffectTimeChangeOperation(chart, node, [3, 0, 1], [5, 0, 1]);
        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.time).toEqual([3, 0, 1]);

        const otherOp = new EffectTimeChangeOperation(chart, other, [6, 1, 2], [7, 1, 2]);
        expect(first.rewrite(otherOp, chart)).toBe(false);
    });
});

describe("EffectMoveOperation", () => {
    it("无效节点 / 非法 delta / 移出负数 / 零位移", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([1, 0, 1], [3, 0, 1]));

        expect(new EffectMoveOperation(chart, new EffectStartNode([0, 0, 1], "x"), [1, 0, 1]).ineffective).toBe(true);
        expect(() => new EffectMoveOperation(chart, node, [1, 0, 0])).toThrow();
        expect(() => new EffectMoveOperation(chart, node, [-2, 0, 1])).toThrow();
        expect(new EffectMoveOperation(chart, node, [0, 0, 1]).ineffective).toBe(true);
    });

    it("整体平移并撤销，rewrite 累加 delta", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([1, 0, 1], [3, 0, 1]));
        const { node: other } = addEffect(chart, ops, effect([5, 0, 1], [6, 0, 1]));

        ops.do(new EffectMoveOperation(chart, node, [1, 0, 1]));
        expect(node.time).toEqual([2, 0, 1]);
        ops.undo();
        expect(node.time).toEqual([1, 0, 1]);

        const first = new EffectMoveOperation(chart, node, [1, 0, 1]);
        const second = new EffectMoveOperation(chart, node, [1, 0, 1]);
        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.time).toEqual([3, 0, 1]);

        const otherOp = new EffectMoveOperation(chart, other, [1, 0, 1]);
        expect(first.rewrite(otherOp, chart)).toBe(false);
    });
});

describe("EffectVarChangeOperation / EffectVarRemoveOperation", () => {
    it("新增 / 修改 / 动画变量与撤销", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [4, 0, 1]));

        ops.do(new EffectVarChangeOperation(chart, node, "power", 0.5));
        expect(node.vars.has("power")).toBe(true);
        ops.undo();
        expect(node.vars.has("power")).toBe(false);

        const addAgain = new EffectVarChangeOperation(chart, node, "power", 0.5);
        addAgain.execute(chart);
        ops.do(new EffectVarChangeOperation(chart, node, "power", 1));
        expect(node.evalVar("power", 0)).toBe(1);
        ops.undo();
        expect(node.evalVar("power", 0)).toBe(0.5);

        ops.do(new EffectVarChangeOperation(chart, node, "glow", [
            { start: 0, end: 1, startTime: [0, 0, 1], endTime: [4, 0, 1], easingType: 1 },
        ]));
        expect(node.vars.has("glow")).toBe(true);
    });

    it("末尾特效段（next 是 TAIL）也能创建与修改变量", () => {
        const { chart, ops } = setup();
        const seq = EffectNodeSequence.newEffectSeq(chart.effectiveBeats, 0);
        chart.addEffectSequence(seq);
        const node = seq.head.next as EffectStartNode;

        ops.do(new EffectPropChangeOperation(chart, node, "shader", "chromatic"));
        expect(node.next.type).toBe(1 /* TAIL */);

        ops.do(new EffectVarChangeOperation(chart, node, "power", 0.5));
        expect(node.vars.has("power")).toBe(true);
        expect(node.evalVar("power", 0)).toBe(0.5);

        ops.undo();
        expect(node.vars.has("power")).toBe(false);

        ops.do(new EffectVarChangeOperation(chart, node, "power", 1));
        expect(node.evalVar("power", 0)).toBe(1);
    });

    it("非法变量值抛错", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [4, 0, 1]));
        expect(() => new EffectVarChangeOperation(chart, node, "bad", {} as any)).toThrow();
    });

    it("rewrite：同节点同名合并，不同则拒绝", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [4, 0, 1]));
        const { node: other } = addEffect(chart, ops, effect([5, 0, 1], [6, 0, 1]));

        const first = new EffectVarChangeOperation(chart, node, "power", 0.5);
        const second = new EffectVarChangeOperation(chart, node, "power", 1);
        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.vars.has("power")).toBe(true);

        const otherName = new EffectVarChangeOperation(chart, node, "glow", 1);
        expect(first.rewrite(otherName, chart)).toBe(false);

        const otherNode = new EffectVarChangeOperation(chart, other, "power", 1);
        expect(first.rewrite(otherNode, chart)).toBe(false);
    });

    it("EffectVarRemoveOperation：删除并撤销，缺失变量时无效", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [4, 0, 1]));

        expect(new EffectVarRemoveOperation(chart, node, "missing").ineffective).toBe(true);

        ops.do(new EffectVarChangeOperation(chart, node, "power", 0.5));
        ops.do(new EffectVarRemoveOperation(chart, node, "power"));
        expect(node.vars.has("power")).toBe(false);
        ops.undo();
        expect(node.vars.has("power")).toBe(true);
    });
});

describe("末尾特效段（next 为 TAIL）的结束时间兜底", () => {
    it("导出 KPA2 时 endTime 取 ceil(secondsToBeats(谱面时长))", () => {
        const chart = Chart.fromRPEJSON(rpeChart, 30.1);
        const ops = new OperationList(chart);
        const seq = EffectNodeSequence.newEffectSeq(chart.getEffectiveBeats(), 0);
        chart.addEffectSequence(seq);
        const node = seq.head.next as EffectStartNode;
        ops.do(new EffectPropChangeOperation(chart, node, "shader", "chromatic"));
        expect(node.next.type).toBe(1 /* TAIL */);

        const dumped = chart.dumpEffects();
        expect(dumped[0]!.events[0]!.startTime).toEqual([0, 0, 1]);
        expect(dumped[0]!.events[0]!.endTime).toEqual([61, 0, 1]);
    });

    it("尾段也能改时间和整体平移", () => {
        const { chart, ops } = setup();
        const seq = EffectNodeSequence.newEffectSeq(chart.effectiveBeats, 0);
        chart.addEffectSequence(seq);
        const node = seq.head.next as EffectStartNode;
        ops.do(new EffectPropChangeOperation(chart, node, "shader", "chromatic"));

        expect(new EffectTimeChangeOperation(chart, node, [2, 0, 1], [60, 0, 1]).ineffective).toBeFalsy();
        expect(new EffectMoveOperation(chart, node, [1, 0, 1]).ineffective).toBeFalsy();
    });

    it("导出 Phira extra 时同样用谱面结束拍数兜底", () => {
        const chart = Chart.fromRPEJSON(rpeChart, 30.1);
        const ops = new OperationList(chart);
        const seq = EffectNodeSequence.newEffectSeq(chart.getEffectiveBeats(), 0);
        chart.addEffectSequence(seq);
        const node = seq.head.next as EffectStartNode;
        ops.do(new EffectPropChangeOperation(chart, node, "shader", "chromatic"));

        const effects = chart.dumpPhiraEffects();
        expect(effects[0]!.end).toEqual([61, 0, 1]);
    });
});

describe("EffectShaderVarsPruneOperation", () => {
    it("按新 uniform 清理引用该着色器的节点，撤销恢复并同步 sequenceMap", () => {
        const { chart, ops } = setup();
        const { node } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            vars: { power: 0.5, sampleCount: 5 },
        }));
        const power = node.vars.get("power")!;
        const sampleCount = node.vars.get("sampleCount")!;

        ops.do(new EffectShaderVarsPruneOperation(chart, "chromatic", ["power"]));

        expect([...node.vars.keys()]).toEqual(["power"]);
        expect(chart.sequenceMap.get(power.id)).toBe(power);
        expect(chart.sequenceMap.has(sampleCount.id)).toBe(false);

        ops.undo();

        expect([...node.vars.keys()].sort()).toEqual(["power", "sampleCount"]);
        expect(node.vars.get("sampleCount")).toBe(sampleCount);
        expect(chart.sequenceMap.get(sampleCount.id)).toBe(sampleCount);

        ops.redo();
        expect([...node.vars.keys()]).toEqual(["power"]);
        expect(chart.sequenceMap.has(sampleCount.id)).toBe(false);
    });

    it("只处理引用了该着色器的节点，其它着色器不受影响", () => {
        const { chart, ops } = setup();
        const { node: a } = addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            shader: "/shaders/glow.glsl",
            vars: { power: 0.5, sampleCount: 5 },
        }));
        const { node: b } = addEffect(chart, ops, effect([3, 0, 1], [4, 0, 1], {
            shader: "blur",
            vars: { radius: 2 },
        }));

        ops.do(new EffectShaderVarsPruneOperation(chart, "/shaders/glow.glsl", ["power"]));

        expect([...a.vars.keys()]).toEqual(["power"]);
        expect([...b.vars.keys()]).toEqual(["radius"]);
    });

    it("没有不匹配变量时操作无效", () => {
        const { chart, ops } = setup();
        addEffect(chart, ops, effect([0, 0, 1], [2, 0, 1], {
            vars: { power: 0.5 },
        }));

        const op = new EffectShaderVarsPruneOperation(chart, "chromatic", ["power", "extra"]);
        expect(op.ineffective).toBe(true);
    });
});
