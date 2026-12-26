/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    BezierEasing,
    Chart,
    ColorEasedEvaluator,
    ConstEvaluator,
    EasedEvaluator,
    EvaluatorType,
    EventNodeSequence,
    EventStartNode,
    EventType,
    EventValueType,
    ExpressionEvaluator,
    InterpreteAs,
    MacroEvaluator,
    NumericEasedEvaluator,
    TextEasedEvaluator,
    VectorEasedEvaluator,
    linearEasing,
    rpeEasingArray,
    type ChartDataRPE,
} from "../src";

const rpeChart = () => ({
    META: { name: "eval", level: "1", offset: 0, charter: "", composer: "", illustrator: "", song: "", background: "", illustration: "", id: "" },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [{
        Group: 0, Name: "line", Texture: "line.png",
        eventLayers: [{
            alphaEvents: [
                { startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 10 },
                { startTime: [2, 0, 1], endTime: [4, 0, 1], start: 10, end: 10 },
            ],
        }],
    }],
} as unknown as ChartDataRPE);

const setup = () => {
    const chart = Chart.fromRPEJSON(rpeChart(), 10);
    const seq = chart.judgeLines[0]!.eventLayers[0]!.alpha as EventNodeSequence<number>;
    const node = seq.head.next as EventStartNode<number>;
    return { chart, seq, node, tc: chart.timeCalculator };
};

describe("ConstEvaluator", () => {
    it("始终返回节点值，dumpFor 为 null", () => {
        const ev = new ConstEvaluator<number>();
        const node = { value: 7 } as any;
        expect(ev.eval(node, 1)).toBe(7);
        expect(ev.eval(node, 0.5, {} as any)).toBe(7);
        expect(ev.dumpFor(node)).toBeNull();
    });
});

describe("NumericEasedEvaluator", () => {
    it("按拍求值、同值短路与边界钳制", () => {
        const { node } = setup();
        const ev = new NumericEasedEvaluator(linearEasing);
        expect(ev.eval(node, 0)).toBe(0);
        expect(ev.eval(node, 1)).toBe(5);
        expect(ev.eval(node, 2)).toBe(10);
        expect(ev.eval(node, -1)).toBe(0);
        expect(ev.eval(node, 99)).toBe(10);

        const same = { value: 3, time: [0, 0, 1], next: { value: 3, time: [1, 0, 1] } } as any;
        expect(ev.eval(same, 0.5)).toBe(3);
    });

    it("按秒求值（走 TimeCalculator）", () => {
        const { node, tc } = setup();
        const ev = new NumericEasedEvaluator(linearEasing);
        expect(ev.eval(node, 0.5, tc)).toBe(5);
    });

    it("dumpFor 缓存与 deriveWithEasing", () => {
        const ev = new NumericEasedEvaluator(linearEasing);
        const dumped = ev.dumpFor();
        expect(ev.dumpFor()).toBe(dumped);
        expect(dumped.type).toBe(EvaluatorType.eased);
        expect(ev.convert(0, 10, 0.25)).toBe(2.5);

        expect(ev.deriveWithEasing(linearEasing)).toBe(NumericEasedEvaluator.evaluatorsOfNormalEasing[1]);
        const invalid = new NormalEasingLike();
        expect(ev.deriveWithEasing(invalid)).toBe(NumericEasedEvaluator.default);
        const bezier = new BezierEasing([0.25, 0.1], [0.25, 1]);
        const derived = ev.deriveWithEasing(bezier);
        expect(derived).toBeInstanceOf(NumericEasedEvaluator);
        expect(derived).not.toBe(ev);
    });
});

// 伪造一个 rpeId 无效的普通缓动，覆盖 NumericEasedEvaluator 的兜底分支
import { NormalEasing } from "../src/easing";
class NormalEasingLike extends NormalEasing {
    constructor() {
        super((x) => x);
        this.rpeId = 999;
    }
}

describe("ColorEasedEvaluator", () => {
    it("逐通道插值、dumpFor、deriveWithEasing", () => {
        const ev = new ColorEasedEvaluator(linearEasing);
        expect(ev.convert([10, 20, 30], [10, 40, 60], 0.5)).toEqual([10, 30, 45]);
        expect(ev.dumpFor().type).toBe(EvaluatorType.eased);
        expect(ev.deriveWithEasing(linearEasing)).toBe(ColorEasedEvaluator.evaluatorsOfNormalEasing[1]);
        expect(ev.deriveWithEasing(new BezierEasing([0, 0], [1, 1]))).toBeInstanceOf(ColorEasedEvaluator);
    });
});

describe("VectorEasedEvaluator", () => {
    it("逐分量插值、dumpFor 缓存、deriveWithEasing", () => {
        const ev = new VectorEasedEvaluator(linearEasing);
        expect(ev.convert([1, 2] as any, [3, 4] as any, 0.5)).toEqual([2, 3] as any);
        const dumped = ev.dumpFor();
        expect(ev.dumpFor()).toBe(dumped);
        expect(ev.deriveWithEasing(linearEasing)).toBe(VectorEasedEvaluator.evaluatorsOfNormalEasing[1]);
        expect(ev.deriveWithEasing(new BezierEasing([0, 0], [1, 1]))).toBeInstanceOf(VectorEasedEvaluator);
    });
});

describe("TextEasedEvaluator", () => {
    it("float / int / str 插值与回退", () => {
        const floatEv = new TextEasedEvaluator(linearEasing, InterpreteAs.float);
        expect(floatEv.convert("1", "2", 0.5)).toBe("1.500");
        expect(floatEv.dumpFor().interpretedAs).toBe(InterpreteAs.float);

        const intEv = new TextEasedEvaluator(linearEasing, InterpreteAs.int);
        expect(intEv.convert("1", "4", 0.5)).toBe("2");

        const strEv = new TextEasedEvaluator(linearEasing, InterpreteAs.str);
        // next 以 value 开头：截取 next 前缀
        expect(strEv.convert("abc", "abcdef", 0.5)).toBe("abcd");
        // value 以 next 开头：缩短 value
        expect(strEv.convert("abcdef", "abc", 0.5)).toBe("abcd");
        // 两边没有前缀关系：原样返回
        expect(strEv.convert("abc", "xyz", 0.5)).toBe("abc");
        expect(strEv.dumpFor().interpretedAs).toBe(InterpreteAs.str);
    });

    it("deriveWithEasing 保留解读方式", () => {
        const intEv = new TextEasedEvaluator(linearEasing, InterpreteAs.int);
        expect(intEv.deriveWithEasing(linearEasing)).toBe(TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[1][InterpreteAs.int]);
        const bezier = new BezierEasing([0, 0], [1, 1]);
        const derived = intEv.deriveWithEasing(bezier) as TextEasedEvaluator;
        expect(derived).toBeInstanceOf(TextEasedEvaluator);
        expect(derived.interpretedAs).toBe(InterpreteAs.int);
    });
});

describe("EasedEvaluator.getEvaluatorFromEasing", () => {
    it("按值类型与缓动类型分发", () => {
        const bezier = new BezierEasing([0, 0], [1, 1]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.numeric, linearEasing)).toBe(NumericEasedEvaluator.evaluatorsOfNormalEasing[1]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.numeric, bezier)).toBeInstanceOf(NumericEasedEvaluator);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.color, linearEasing)).toBe(ColorEasedEvaluator.evaluatorsOfNormalEasing[1]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.color, bezier)).toBeInstanceOf(ColorEasedEvaluator);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.vector, linearEasing)).toBe(VectorEasedEvaluator.evaluatorsOfNormalEasing[1]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.vector, bezier)).toBeInstanceOf(VectorEasedEvaluator);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.text, linearEasing)).toBe(TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[1][InterpreteAs.str]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.text, linearEasing, InterpreteAs.int)).toBe(TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[1][InterpreteAs.int]);
        expect(EasedEvaluator.getEvaluatorFromEasing(EventValueType.text, bezier, InterpreteAs.float)).toBeInstanceOf(TextEasedEvaluator);
    });
});

describe("MacroEvaluator", () => {
    it("编译、绑定、求值、转储", () => {
        const { chart, node, tc } = setup();
        const ev = new MacroEvaluator<number>("@node.value + 2", "m1");
        ev.assignTo(node, chart);
        expect(node.evaluator).toBe(ev);
        expect(ev.eval(node, 1)).toBe(2);
        expect(ev.eval(node, 0.5, tc)).toBe(2);
        const dumped = ev.dumpFor(node);
        expect(dumped.type).toBe(EvaluatorType.macro);
        expect(dumped.name).toBe("m1");
        expect(dumped.compiled).toContain("+ 2");
        expect(ev.dumpContent()).toEqual({ id: "m1", macro: "@node.value + 2" });
    });

    it("支持 @{{...}} 复合宏", () => {
        const { chart, node } = setup();
        const ev = new MacroEvaluator<number>("@{{node.value + 1}}", "m2");
        const compiled = ev.compile(node, chart);
        expect(compiled.eval(node, 1)).toBe(node.value + 1);
    });
});

describe("ExpressionEvaluator", () => {
    it("按拍与按秒求值、转储", () => {
        const { node, tc } = setup();
        const ev = new ExpressionEvaluator<number>("t * 100 + node.value");
        expect(ev.eval(node, 1)).toBe(50);
        expect(ev.eval(node, 0.5, tc)).toBe(50);
        expect(ev.dumpFor()).toEqual({ type: EvaluatorType.expressionbased, jsExpr: "t * 100 + node.value" });
    });
});

// 避免 rpeEasingArray 未使用告警
void rpeEasingArray;
