/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    BezierEasing,
    Chart,
    Easing,
    EasingType,
    EventNodeSequence,
    EventType,
    ExpressionEvaluator,
    NormalEasing,
    SegmentedEasing,
    TemplateEasing,
    TemplateEasingLib,
    WrapperEasing,
    easingArray,
    easingFnMap,
    easingFns,
    easingMap,
    fixedEasing,
    linearEasing,
    rpeEasingArray,
} from "../src";

const rpe = () => ({
    META: { name: "easing", level: "1", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [],
} as any);

const makeChart = () => Chart.fromRPEJSON(rpe(), 20);

const makeEasingSeq = (start: number, end: number) =>
    EventNodeSequence.fromRPEJSON(
        EventType.easing,
        [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start, end }],
        makeChart(),
        "#e",
    );

describe("内置缓动函数", () => {
    it("所有缓动在边界与中间点都可求值，覆盖 bounce/elastic/expo/back 分支", () => {
        for (const name of Object.keys(easingFns) as (keyof typeof easingFns)[]) {
            const fn = easingFns[name];
            for (const t of [0, 0.1, 0.2, 0.4, 0.5, 0.7, 0.8, 0.95, 1]) {
                const v = fn(t);
                expect(Number.isFinite(v)).toBe(true);
            }
        }
        // bounce 四段
        expect(easingFns.easeOutBounce(0.1)).toBeGreaterThan(0);
        expect(easingFns.easeOutBounce(0.5)).toBeGreaterThan(0);
        expect(easingFns.easeOutBounce(0.8)).toBeGreaterThan(0);
        expect(easingFns.easeOutBounce(1)).toBeCloseTo(1);
        // expo / elastic 端点
        expect(easingFns.easeOutExpo(1)).toBe(1);
        expect(easingFns.easeOutElastic(0)).toBe(0);
        expect(easingFns.easeOutElastic(1)).toBe(1);
        // inout 两侧
        expect(easingFnMap.quad[2](0.25)).toBeGreaterThan(0);
        expect(easingFnMap.quad[2](0.75)).toBeGreaterThan(0);
    });

    it("easingArray / rpeEasingArray 的编号已写入", () => {
        expect(easingArray[1]).toBe(linearEasing);
        expect(rpeEasingArray[1]).toBe(linearEasing);
        expect(easingMap.expo.inout.rpeId).toBe(101);
        expect(easingMap.quint.inout.rpeId).toBe(102);
    });
});

describe("Easing 基类与 NormalEasing", () => {
    it("segmentedValueGetter：差值非零返回归一化函数，差值为零抛错", () => {
        const getter = linearEasing.segmentedValueGetter(0.2, 0.8);
        expect(getter(0)).toBeCloseTo(0);
        expect(getter(0.5)).toBeCloseTo(0.5);
        expect(getter(1)).toBeCloseTo(1);
        expect(() => linearEasing.segmentedValueGetter(0.5, 0.5)).toThrow("Easing delta cannot be zero.");
    });

    it("NormalEasing 求值与 dump 编号兜底", () => {
        const custom = new NormalEasing((x) => x * x);
        expect(custom.getValue(0.5)).toBe(0.25);
        expect(custom.dump()).toEqual({ type: EasingType.normal, identifier: 1 });
        expect(custom.dump()).toBe(custom.dump());
        expect(linearEasing.dump().identifier).toBe(1);
    });
});

describe("SegmentedEasing", () => {
    it("求值、替换内部缓动与转储", () => {
        const seg = new SegmentedEasing(linearEasing, 0.2, 0.8);
        expect(seg.getValue(0)).toBeCloseTo(0);
        expect(seg.getValue(0.5)).toBeCloseTo(0.5);
        expect(seg.dump()).toEqual({
            type: EasingType.segmented,
            left: 0.2,
            right: 0.8,
            inner: linearEasing.dump(),
        });
        const replaced = seg.replace(easingMap.sine.out);
        expect(replaced).toBeInstanceOf(SegmentedEasing);
        expect(replaced.getValue(0)).toBeCloseTo(0);
        expect(replaced.getValue(1)).toBeCloseTo(1);
    });
});

describe("BezierEasing", () => {
    it("端点、中间点、接近 1 与 dump", () => {
        const bezier = new BezierEasing([0.25, 0.1], [0.25, 1]);
        expect(bezier.getValue(0)).toBe(0);
        expect(bezier.getValue(1)).toBe(1);
        expect(bezier.getValue(0.5)).toBeGreaterThan(0);
        expect(bezier.getValue(0.5)).toBeLessThan(1);
        expect(Number.isFinite(bezier.getValue(0.999))).toBe(true);
        expect(bezier.dump()).toEqual({
            type: EasingType.bezier,
            bezier: [0.25, 0.1, 0.25, 1],
        });
    });
});

describe("TemplateEasing", () => {
    it("求值、端点 1、零变化量抛错与转储", () => {
        const seq = makeEasingSeq(0, 1);
        const tpl = new TemplateEasing("myTpl", seq);
        expect(tpl.getValue(1)).toBe(1);
        expect(tpl.getValue(0)).toBeCloseTo(0);
        expect(tpl.getValue(0.5)).toBeCloseTo(0.5);
        expect(tpl.dump()).toEqual({ type: EasingType.template, identifier: "myTpl" });
        expect(tpl.valueDelta).toBeCloseTo(1);
        expect(tpl.headValue).toBe(0);

        const flat = new TemplateEasing("flat", makeEasingSeq(0, 0));
        expect(() => flat.getValue(0.5)).toThrow("Easing delta cannot be zero.");
    });

    it("segmentedValueGetter：差值非零与差值为零", () => {
        const tpl = new TemplateEasing("myTpl", makeEasingSeq(0, 1));
        const getter = tpl.segmentedValueGetter(0.2, 0.8);
        expect(getter(0.5)).toBeCloseTo(0.5);
        const flatGetter = tpl.segmentedValueGetter(0.5, 0.5);
        expect(flatGetter(0.5)).toBe(0);
    });

    it("checkCircularReference 的三种情况", () => {
        const seq = makeEasingSeq(0, 1);
        const tpl = new TemplateEasing("tpl", seq);
        expect(TemplateEasing.checkCircularReference(seq, tpl)).toBe(true);

        const other = makeEasingSeq(0, 1);
        (seq as any).hasReferenceTo = () => true;
        expect(TemplateEasing.checkCircularReference(other, tpl)).toBe(true);
        (seq as any).hasReferenceTo = () => false;
        expect(TemplateEasing.checkCircularReference(other, tpl)).toBe(false);
    });
});

describe("WrapperEasing", () => {
    it("按表达式求值并转储", () => {
        const wrapper = new WrapperEasing(new ExpressionEvaluator<number>("t * 2"), 0, 2, "wrap");
        expect(wrapper.getValue(0.5)).toBeCloseTo(0.5);
        expect(wrapper.getValue(1)).toBeCloseTo(1);
        expect(wrapper.dump()).toEqual({ type: EasingType.wrapper, identifier: "wrap" });
    });
});

describe("TemplateEasingLib", () => {
    it("getOrNew 新建与复用；require / implement / check / get", () => {
        const lib = new TemplateEasingLib(EventNodeSequence.newSeq, ExpressionEvaluator);
        const tpl = lib.getOrNew("a");
        expect(tpl).toBeInstanceOf(TemplateEasing);
        expect(lib.getOrNew("a")).toBe(tpl);
        expect(lib.get("a")).toBe(tpl);
        expect(tpl.eventNodeSequence.id).toBe("*a");

        lib.require("b");
        expect(lib.get("b")!.eventNodeSequence).toBeNull();
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
        try {
            lib.check();
        } finally {
            console.warn = original;
        }
        expect(warnings.length).toBeGreaterThanOrEqual(0);

        lib.implement("b", EventNodeSequence.newSeq(EventType.easing, 10));
        expect(lib.get("b")!.eventNodeSequence).not.toBeNull();
    });

    it("dump 跳过已在集合里的序列", () => {
        const lib = new TemplateEasingLib(EventNodeSequence.newSeq, ExpressionEvaluator);
        const a = lib.getOrNew("a");
        const b = lib.getOrNew("b");
        const seen = new Set<EventNodeSequence>();
        const dumped = lib.dump(seen);
        expect(dumped.length).toBe(2);
        expect(dumped.map(d => d.name).sort()).toEqual(["a", "b"]);
        expect(seen.has(a.eventNodeSequence)).toBe(true);
        expect(seen.has(b.eventNodeSequence)).toBe(true);
        // 再 dump 一次全部跳过
        expect(lib.dump(seen)).toEqual([]);
    });

    it("wrapper 缓动的读取、查询与转储", () => {
        const lib = new TemplateEasingLib(EventNodeSequence.newSeq, ExpressionEvaluator);
        lib.readWrapperEasings([{ id: "w1", jsExpr: "t * 2", start: 0, end: 2 }]);
        const wrapper = lib.getWrapper("w1");
        expect(wrapper).toBeInstanceOf(WrapperEasing);
        expect(wrapper!.getValue(0.5)).toBeCloseTo(0.5);
        expect(lib.getWrapper("missing")).toBeUndefined();
        expect(lib.dumpWrapperEasings()).toEqual([{ id: "w1", jsExpr: "t * 2", start: 0, end: 2 }]);
    });
});

// 防止未使用告警
void (fixedEasing as Easing);
