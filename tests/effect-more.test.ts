import { describe, expect, it } from "bun:test";

import {
    Chart,
    EasingType,
    EffectNodeSequence,
    EffectStartNode,
    EvaluatorType,
    EventNodeSequence,
    EventType,
    KPAError,
    Op,
    PhiraEffectParser,
    type ChartDataRPE,
    type PhiraExtraJson,
} from "../src";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: { RPEVersion: 3, background: "", illustration: "", charter: "", composer: "", id: "", level: "", name: "fx", offset: 0, song: "" },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE;

const baseExtra: PhiraExtraJson = {
    bpm: [{ time: [0, 0, 1], bpm: 120 }],
    effects: [{
        start: [2, 0, 1],
        end: [4, 0, 1],
        shader: "chromatic",
        vars: { power: 1 },
    }],
    videos: [],
};

const makeChart = (extra: PhiraExtraJson = baseExtra) =>
    Chart.fromRPEJSON(rpeChart, 30, extra);

const captureWarnings = (run: () => void) => {
    const warnings: string[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
    try {
        run();
    } finally {
        console.warn = original;
    }
    return warnings;
};

describe("PhiraEffectParser / 无效输入告警", () => {
    it("parse：非数组告警并返回空列表，null 返回空列表", () => {
        expect(PhiraEffectParser.parse(null)).toEqual([]);
        expect(PhiraEffectParser.parse(undefined)).toEqual([]);
        let warnings: string[] = [];
        let result: unknown;
        warnings = captureWarnings(() => { result = PhiraEffectParser.parse("bad"); });
        expect(result).toEqual([]);
        expect(warnings.some(w => /Invalid effects list/i.test(w))).toBe(true);
        KPAError.flush();
    });

    it("parseEffect：结构、时间、shader、区间非法时告警并返回 null", () => {
        let warnings: string[] = [];
        let out: unknown;
        warnings = captureWarnings(() => {
            out = PhiraEffectParser.parseEffect(null, "p");
            expect(out).toBeNull();
            out = PhiraEffectParser.parseEffect({ start: "bad", end: [2, 0, 1], shader: "s" }, "p");
            expect(out).toBeNull();
            out = PhiraEffectParser.parseEffect({ start: [0, 0, 1], end: [2, 0, 1], shader: "" }, "p");
            expect(out).toBeNull();
            out = PhiraEffectParser.parseEffect({ start: [2, 0, 1], end: [1, 0, 1], shader: "s" }, "p");
            expect(out).toBeNull();
        });
        expect(warnings.length).toBeGreaterThanOrEqual(4);
        KPAError.flush();
    });

    it("parseTargetRange / parseVars 非对象告警", () => {
        let warnings: string[] = [];
        warnings = captureWarnings(() => {
            expect(PhiraEffectParser.parseTargetRange("bad", "p")).toBeNull();
            expect(PhiraEffectParser.parseTargetRange({ minZIndex: 1, maxZIndex: 1 }, "p")).toBeNull();
            expect(PhiraEffectParser.parseVars("bad", "p", [0, 0, 1], [1, 0, 1])).toEqual({});
        });
        expect(warnings.length).toBe(3);
        KPAError.flush();
    });

    it("parseAnimVar：非数组、空关键帧、重叠关键帧、无效值", () => {
        let warnings: string[] = [];
        warnings = captureWarnings(() => {
            expect(PhiraEffectParser.parseAnimVar("bad", "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            expect(PhiraEffectParser.parseAnimVar([{}], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: "x" }], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: [1, 2] }], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 1, easingType: 99 }], "p", [0, 0, 1], [4, 0, 1])).toBeDefined();
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 1, easingLeft: 1, easingRight: 0 }], "p", [0, 0, 1], [4, 0, 1])).toBeDefined();
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [2, 0, 1], endTime: [1, 0, 1], start: 0, end: 1 }], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
        });
        expect(warnings.length).toBeGreaterThanOrEqual(6);
        KPAError.flush();
    });

    it("parseAnimVar：时间/值形状错误与重叠帧", () => {
        let warnings: string[] = [];
        let result: unknown;
        warnings = captureWarnings(() => {
            // 首帧时间非法 → 被丢弃
            expect(PhiraEffectParser.parseAnimVar([{ startTime: "x", endTime: [1, 0, 1], start: 0, end: 1 }], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            // 起止值形状不一致
            expect(PhiraEffectParser.parseAnimVar([{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: [0, 0], end: [1, 2, 3] }], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            // 非对象关键帧
            expect(PhiraEffectParser.parseAnimVar([null], "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            expect(PhiraEffectParser.parseAnimVarEvent(null, "p", [0, 0, 1], [4, 0, 1])).toBeUndefined();
            // 重叠帧：第二帧与第一帧重叠会被剔除
            result = PhiraEffectParser.parseAnimVar([
                { startTime: [0, 0, 1], endTime: [3, 0, 1], start: 0, end: 1 },
                { startTime: [2, 0, 1], endTime: [4, 0, 1], start: 1, end: 2 },
            ], "p", [0, 0, 1], [4, 0, 1]);
        });
        expect(Array.isArray(result)).toBe(true);
        expect((result as unknown[]).length).toBe(1);
        expect(warnings.length).toBeGreaterThanOrEqual(4);
        KPAError.flush();
    });

    it("EffectStartNode.fromPhiraEffect：无效特效对象与无效变量抛错", () => {
        expect(() => EffectStartNode.fromPhiraEffect(null as never)).toThrow();
        captureWarnings(() => {
            expect(() => EffectStartNode.fromPhiraEffect({
                start: [0, 0, 1],
                end: [2, 0, 1],
                shader: "s",
                vars: { bad: "x" as never },
            })).toThrow();
        });
        const node = EffectStartNode.fromPhiraEffect({
            start: [0, 0, 1],
            end: [2, 0, 1],
            shader: "s",
            vars: { k: 1 },
        });
        expect(node.value).toBe("s");
        expect(node.vars.size).toBe(1);
        KPAError.flush();
    });
});

describe("PhiraEffectParser / 动画变量序列边界", () => {
    it("跨起点裁剪与向量插值", () => {
        let seq: ReturnType<typeof PhiraEffectParser.animVarToSequence> = null;
        captureWarnings(() => {
            seq = PhiraEffectParser.animVarToSequence(
                [{ startTime: [1, 0, 1], endTime: [3, 0, 1], start: [0, 0], end: [2, 4], easingType: 1 }] as never,
                [2, 0, 1],
                [4, 0, 1],
                "vec",
            );
        });
        expect(seq).not.toBeNull();
        // 起点 2 拍处是插值中点 [1, 2]
        expect(seq!.getValueAt(0)).toEqual([1, 2]);
        expect(seq!.getValueAt(1)).toEqual([2, 4]);
        KPAError.flush();
    });

    it("零长度关键帧展开为保持段", () => {
        const seq = PhiraEffectParser.animVarToSequence(
            [
                { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 1, easingType: 1 },
                { startTime: [1, 0, 1], endTime: [1, 0, 1], start: 5, end: 5, easingType: 1 },
            ] as never,
            [0, 0, 1],
            [4, 0, 1],
            "marker",
        );
        expect(seq).not.toBeNull();
        expect(seq!.getValueAt(0.5)).toBeCloseTo(0.5);
        expect(seq!.getValueAt(2)).toBe(5);
    });

    it("sequenceToAnimVar：合并相邻同参数关键帧并保留窗口", () => {
        const seq = PhiraEffectParser.animVarToSequence(
            [
                { startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 1, easingType: 1 },
                { startTime: [2, 0, 1], endTime: [4, 0, 1], start: 1, end: 2, easingType: 1 },
            ] as never,
            [0, 0, 1],
            [4, 0, 1],
            "merge",
        )!;
        const anim = PhiraEffectParser.sequenceToAnimVar(seq, 2);
        expect(Array.isArray(anim)).toBe(true);
        const events = anim as Array<{ start: number; end: number }>;
        expect(events).toHaveLength(1);
        expect(events[0]!.start).toBe(0);
        expect(events[0]!.end).toBe(2);
    });

    it("varSeqToPhiraAnimVar：空事件返回 final.start，并解析各类求值器", () => {
        expect(PhiraEffectParser.varSeqToPhiraAnimVar({ events: [], final: { start: 7 } } as never)).toBe(7);

        const events = PhiraEffectParser.varSeqToPhiraAnimVar({
            events: [
                {
                    startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 1,
                    evaluator: { type: EvaluatorType.expressionbased, jsExpr: "1" },
                },
                {
                    startTime: [1, 0, 1], endTime: [2, 0, 1], start: 1, end: 2,
                    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.segmented, left: 0.2, right: 0.8, inner: { type: EasingType.normal, identifier: 2 } } },
                },
                {
                    startTime: [2, 0, 1], endTime: [3, 0, 1], start: 2, end: 3,
                    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.bezier, bezier: [0.25, 0.1, 0.25, 1] } },
                },
                {
                    startTime: [3, 0, 1], endTime: [4, 0, 1], start: 3, end: 4,
                    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.segmented, left: 0.2, right: 0.8, inner: { type: EasingType.template, identifier: "t" } } },
                },
            ],
            final: { start: 4 },
        } as never) as Array<{ easingType: number; easingLeft: number; easingRight: number }>;
        expect(events).toHaveLength(4);
        expect(events[0]!.easingType).toBe(1);
        expect(events[1]!.easingType).toBe(2);
        expect(events[1]!.easingLeft).toBe(0.2);
        expect(events[2]!.easingType).toBe(1);
        expect(events[3]!.easingType).toBe(1);
    });

    it("effectFromKPA2 转换内联变量并忽略字符串引用", () => {
        const effect = PhiraEffectParser.effectFromKPA2({
            startTime: [1, 0, 1],
            endTime: [3, 0, 1],
            shader: "s",
            vars: {
                inline: { events: [], final: { start: 5 } } as never,
                ref: "#seq",
            },
            targetRange: { minZIndex: 0, maxZIndex: 2 },
        } as never, "p");
        expect(effect.shader).toBe("s");
        expect(effect.vars).toEqual({ inline: 5 });
        expect(effect.targetRange).toEqual({ minZIndex: 0, maxZIndex: 2 });
        expect(PhiraEffectParser.effectFromKPA2({
            startTime: [1, 0, 1],
            endTime: [3, 0, 1],
            shader: "s",
        } as never, "p").vars).toEqual({});
    });
});

describe("EffectNodeSequence / 边界与错误", () => {
    it("insertEffect：终点不晚于起点或超出填充段范围时抛错", () => {
        const seq = EffectNodeSequence.newEffectSeq(10);
        expect(() => seq.insertEffect(new EffectStartNode([2, 0, 1], "a"), [2, 0, 1])).toThrow();
        // 后面有真实特效时，填充段范围被截断，跨过去就会重叠
        seq.insertEffect(new EffectStartNode([5, 0, 1], "b"), [6, 0, 1]);
        expect(() => seq.insertEffect(new EffectStartNode([2, 0, 1], "a"), [7, 0, 1])).toThrow();
        // 插在填充段中间且不越界时，后面补填充段
        seq.insertEffect(new EffectStartNode([2, 0, 1], "a"), [4, 0, 1]);
        expect(seq.effectCount).toBe(2);
    });

    it("setEffectTime：空节点、倒挂区间、负数起点抛错", () => {
        const seq = EffectNodeSequence.newEffectSeq(10);
        const empty = seq.head.next as EffectStartNode;
        expect(() => seq.setEffectTime(empty, [1, 0, 1], [2, 0, 1])).toThrow();

        const node = new EffectStartNode([0, 0, 1], "a");
        seq.insertEffect(node, [2, 0, 1]);
        expect(() => seq.setEffectTime(node, [1, 0, 1], [1, 0, 1])).toThrow();
        expect(() => seq.setEffectTime(node, [-1, 0, 1], [2, 0, 1])).toThrow();
    });

    it("fromKPA2JSON：变量引用不存在时告警并跳过", () => {
        let seq!: EffectNodeSequence;
        const warnings = captureWarnings(() => {
            seq = EffectNodeSequence.fromKPA2JSON({
                id: "#0.fx",
                line: 0,
                events: [{
                    startTime: [1, 0, 1],
                    endTime: [2, 0, 1],
                    shader: "s",
                    vars: { missing: "#missing" },
                }, {
                    startTime: [2, 0, 1],
                    endTime: [3, 0, 1],
                    shader: "no-vars",
                }],
            } as never, 10, "effects[0]");
        });
        expect(seq.effectCount).toBe(2);
        expect(warnings.some(w => /Effect variable 'missing' not found/i.test(w))).toBe(true);
        KPAError.flush();
    });
});

describe("特效操作 / 合并改写", () => {
    it("EffectPropChangeOperation.rewrite 合并 global 修改", () => {
        const chart = makeChart();
        const node = chart.effects[0]!.effects().next().value!;
        const first = new Op.EffectPropChangeOperation(chart, node, "global", true);
        const second = new Op.EffectPropChangeOperation(chart, node, "global", false);
        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.global).toBe(false);
        expect(first.rewrite(new Op.EffectPropChangeOperation(chart, node, "global", true), chart)).toBe(true);
    });

    it("chart.dumpPhiraEffects 无外部导出器时走内部编译器", () => {
        const chart = makeChart();
        const dumped = chart.dumpPhiraEffects();
        expect(dumped).toHaveLength(1);
        expect(dumped[0]!.shader).toBe("chromatic");
    });
});
