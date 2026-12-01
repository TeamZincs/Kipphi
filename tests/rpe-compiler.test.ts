/// <reference types="bun" />
import { describe, expect, it } from "bun:test";

import {
    Chart,
    EasingType,
    EvaluatorType,
    EventType,
    ExtraJsonCompiler,
    InterpreteAs,
    NoteType,
    NumericEasedEvaluator,
    RPEChartCompiler,
    SegmentedEasing,
    linearEasing,
    rpeEasingArray,
    type ChartDataRPE,
    type TimeT,
} from "../src";

/*
 * RPE谱面编译器的回归测试。
 *
 * 这里锁的都是**踩过的坑**：每一条要么对应一次真实的坏谱面，要么对应
 * `git log -- src/rpeChartCompiler.ts` / `src/event.ts` 里的一次修复。
 * 对应提交号写在用例旁边，方便回看。
 *
 * 涉及的重要不变量：
 * 1. 编译出来的RPE数据必须能被 `Chart.fromRPEJSON` 原样读回来（谱面往返一致）；
 * 2. 任何输入都不应该让编译过程抛异常（RPE的层允许只写部分事件类型）；
 * 3. RPE格式本身的限制（速度事件没有缓动、没有"最终值"字段）要在导出时补齐。
 */

type BEATS = [number, number, number];

/** 带分数时间元组 → 拍数 */
const beats = (t: TimeT | BEATS) => t[0] + t[1] / t[2];

//#region 构造谱面数据

/** 一条"什么都不做"的事件：0 → 0，占一拍 */
const idleEvent = () => ({
    startTime: [0, 0, 1] as BEATS,
    endTime: [1, 0, 1] as BEATS,
    start: 0,
    end: 0,
    easingType: 1,
});

function event(start: number, end: number, startTime: BEATS, endTime: BEATS, extra: Record<string, unknown> = {}) {
    return { startTime, endTime, start, end, ...extra };
}

/** 只给需要的字段，缺的事件类型就是 undefined（手写RPE谱面很常见） */
function rpeLine(layer: Record<string, unknown>, extra: Record<string, unknown> = {}) {
    return {
        Group: 0,
        Name: "line",
        Texture: "line.png",
        eventLayers: [layer],
        notes: [],
        ...extra,
    };
}

function rpeChartData(lines: unknown[]) {
    return {
        META: {
            name: "test",
            level: "1",
            offset: 0,
            charter: "charter",
            composer: "composer",
            illustration: "illustration",
        },
        BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
        judgeLineGroup: ["Default"],
        judgeLineList: lines,
    } as unknown as ChartDataRPE;
}

const buildRPE = (lines: unknown[], duration = 10) => Chart.fromRPEJSON(rpeChartData(lines), duration);
const compile = (chart: Chart) => new RPEChartCompiler(chart).compileChart();
/** 保留空线地编译：有些用例只是想看一条"空"线被写出什么 */
const compileAll = (chart: Chart) => {
    const compiler = new RPEChartCompiler(chart);
    compiler.deletesEmptyLines = false;
    return compiler.compileChart();
};

//#endregion

//#region KPA2 构造器（用来构造模板缓动/表达式这些RPE里没有的东西）

const linearEventData = (start: number, end: number, startTime: BEATS, endTime: BEATS, easing: unknown = {
    type: EasingType.normal,
    identifier: 1,
}) => ({
    start,
    end,
    startTime,
    endTime,
    evaluator: { type: EvaluatorType.eased, easing },
    startLinkedMacro: [],
    endLinkedMacro: [],
});

const finalNode = (start: number, startTime: BEATS) => ({
    start,
    startTime,
    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.normal, identifier: 1 } },
    linkedMacro: [],
});

const speedSequence = () => ({
    type: EventType.speed,
    id: "#0.speed",
    final: finalNode(10, [1, 0, 1]),
    events: [linearEventData(10, 10, [0, 0, 1], [1, 0, 1])],
});

function kpa2(opts: {
    sequences: unknown[];
    layers?: unknown[];
    templates?: unknown[];
    lines?: unknown[];
}) {
    return {
        version: 212,
        duration: 10,
        bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
        templateEasings: opts.templates ?? [],
        wrapperEasings: [],
        macroEvaluators: [],
        timeMacros: [],
        valueMacros: [],
        eventNodeSequences: [...opts.sequences, speedSequence()],
        info: { level: "1", name: "test", charter: "", illustrator: "", composer: "" },
        ui: {},
        offset: 0,
        orphanLines: opts.lines ?? [
            {
                group: 0,
                id: 0,
                name: "line",
                texture: "line.png",
                anchor: [0.5, 0.5],
                rotatesWithFather: false,
                children: [],
                eventLayers: opts.layers ?? [],
                speedEventNodeSeq: "#0.speed",
                hnLists: {},
                nnLists: {},
                cover: true,
                extended: {},
            },
        ],
        judgeLineGroups: ["Default"],
        chartTime: 0,
        rpeChartTime: 0,
    } as any;
}

const buildKPA2 = (opts: Parameters<typeof kpa2>[0]) => Chart.fromKPAJSON(kpa2(opts));

/** 模板缓动"wave"：两段单调曲线，0→0.5（线性）→1（缓动2号） */
const waveTemplate = () => ({
    type: EventType.easing,
    id: "#tpl",
    final: finalNode(1, [2, 0, 1]),
    events: [
        linearEventData(0, 0.5, [0, 0, 1], [1, 0, 1]),
        linearEventData(0.5, 1, [1, 0, 1], [2, 0, 1], { type: EasingType.normal, identifier: 2 }),
    ],
});

/** 只有一个事件的模板：0→1，占一拍，缓动2号 */
const singleTemplate = () => ({
    type: EventType.easing,
    id: "#tpl",
    final: finalNode(1, [1, 0, 1]),
    events: [linearEventData(0, 1, [0, 0, 1], [1, 0, 1], { type: EasingType.normal, identifier: 2 })],
});

/** 目标线：0→100，占4拍，缓动用模板（可选截段窗口） */
const templateMoveX = (window: null | { left: number; right: number }) => ({
    type: EventType.moveX,
    id: "#0.0.moveX",
    final: finalNode(0, [8, 0, 1]),
    events: [
        linearEventData(0, 100, [0, 0, 1], [4, 0, 1], window
            ? {
                type: EasingType.segmented,
                left: window.left,
                right: window.right,
                inner: { type: EasingType.template, identifier: "wave" },
            }
            : { type: EasingType.template, identifier: "wave" }),
    ],
});

const buildTemplateChart = (template: unknown, window: null | { left: number; right: number }) => buildKPA2({
    sequences: [templateMoveX(window), template as any],
    templates: [{ name: "wave", content: "#tpl" }],
    layers: [{ moveX: "#0.0.moveX" }],
});

//#endregion

//#region 通用断言工具

/** 把编译结果读回来，逐点比较某个事件序列的取值 */
function expectSameCurve(
    source: EventNodeSequenceLike,
    compiled: ChartDataRPE,
    opts: { tolerance?: number; step?: number; from?: number; to?: number } = {}
) {
    const tolerance = opts.tolerance ?? 1e-6;
    const step = opts.step ?? 0.07;
    const from = opts.from ?? 0;
    const to = opts.to ?? 4;
    const roundTripped = Chart.fromRPEJSON(compiled, 10);
    const target = roundTripped.judgeLines[0]!.eventLayers[0]!.moveX!;
    // 采样点故意避开事件边界：RPE没有"最终值"，边界上的归属会和KPA2差一点点
    for (let b = from + step / 3; b < to; b += step) {
        const expected = source.getValueAt(b);
        const actual = target.getValueAt(b);
        expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
    }
}

type EventNodeSequenceLike = { getValueAt(beats: number): number };

/** 按RPE的语义求值一个动画变量（dumpAnimVar 的输出） */
function evalAnimVar(anim: number | { start: number; end: number; startTime: TimeT; endTime: TimeT; easingType: number | null; easingLeft: number; easingRight: number }[], at: number): number {
    if (typeof anim === "number") {
        return anim;
    }
    let current = anim[0]!;
    for (const segment of anim) {
        if (beats(segment.startTime) <= at) {
            current = segment;
        }
    }
    const start = beats(current.startTime);
    const end = beats(current.endTime);
    if (at >= end) {
        return current.end;
    }
    const progress = (at - start) / (end - start);
    if (current.easingType === null) {
        return current.start + (current.end - current.start) * progress;
    }
    const easing = new SegmentedEasing(
        rpeEasingArray[current.easingType]!,
        current.easingLeft,
        current.easingRight
    );
    return current.start + (current.end - current.start) * easing.getValue(progress);
}

//#endregion

describe("RPE编译 / 判定线的兜底", () => {
    it("层里只写了部分事件类型时不该崩掉", () => {
        /*
         * `JudgeLine.fromRPEJSON` 只为**存在**的字段建序列，所以
         * `eventLayers[0].moveY` 完全可能是 undefined。空线剥离以前直接
         * `line.eventLayers[0][evType]!` 解引用，手写谱面只要只写 moveX 就
         * 会在 compileChart 里抛 TypeError。
         */
        const chart = buildRPE([
            rpeLine({ moveXEvents: [event(0, 100, [0, 0, 1], [1, 0, 1], { easingType: 1 })] }),
        ]);
        const compiled = compile(chart);
        const layer = compiled.judgeLineList[0]!.eventLayers[0]!;
        expect(layer.moveXEvents!.length).toBeGreaterThan(0);
        expect(layer.moveYEvents).toBeUndefined();
        expect(layer.rotateEvents).toBeUndefined();
        expect(layer.alphaEvents).toBeUndefined();
    });

    it("空事件数组不该写出 start/end 都缺失的非法事件", () => {
        /*
         * `"rotateEvents": []` 解析出来是一个"没有值"的垫尾节点。照常编译会
         * 写出一条 `{start: undefined, end: undefined, ...}` —— JSON 序列化时
         * 这两个字段直接消失，再读回来就成了 NaN。
         */
        const chart = buildRPE([
            rpeLine({
                moveXEvents: [event(0, 100, [0, 0, 1], [1, 0, 1], { easingType: 1 })],
                rotateEvents: [],
                alphaEvents: [],
            }),
        ]);
        const layer = compile(chart).judgeLineList[0]!.eventLayers[0]!;
        expect(layer.rotateEvents).toEqual([]);
        expect(layer.alphaEvents).toEqual([]);
        for (const each of layer.moveXEvents!) {
            expect(typeof each.start).toBe("number");
            expect(typeof each.end).toBe("number");
        }
    });

    it("默认事件全零、没有音符也没有子线的空线会被删掉", () => {
        const idle = idleEvent();
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "empty" }),
            rpeLine({ moveXEvents: [event(0, 5, [0, 0, 1], [1, 0, 1], { easingType: 1 })] }, { Name: "moved" }),
        ]);
        const compiled = compile(chart);
        expect(compiled.judgeLineList.map(line => line.Name)).toEqual(["moved"]);
    });

    it("deletesEmptyLines = false 时一条线都不删", () => {
        const idle = idleEvent();
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "empty" }),
        ]);
        const compiler = new RPEChartCompiler(chart);
        compiler.deletesEmptyLines = false;
        expect(compiler.compileChart().judgeLineList.map(line => line.Name)).toEqual(["empty"]);
    });

    it("节点数超过两个全零事件的线不会被剥掉（先看前两段，判断不了就保留）", () => {
        const zero = (at: number) => event(0, 0, [at, 0, 1], [at + 1, 0, 1], { easingType: 1 });
        const chart = buildRPE([rpeLine({ moveXEvents: [zero(0), zero(1), zero(2)] })]);
        expect(compile(chart).judgeLineList.length).toBe(1);
    });

    it("有音符的线即使事件全零也保留", () => {
        const idle = idleEvent();
        const chart = buildRPE([
            rpeLine({
                moveXEvents: [idle],
                moveYEvents: [idle],
                rotateEvents: [idle],
                alphaEvents: [idle],
            }, {
                notes: [{
                    startTime: [0, 0, 1], endTime: [0, 0, 1], type: NoteType.tap,
                    positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0,
                }],
            }),
        ]);
        const compiled = compile(chart);
        expect(compiled.judgeLineList.length).toBe(1);
        expect(compiled.judgeLineList[0]!.numOfNotes).toBe(1);
    });

    it("空线有子线时不能删（不然子线的 father 会指向不存在的线）", () => {
        const idle = idleEvent();
        const tap = {
            startTime: [0, 0, 1], endTime: [0, 0, 1], type: NoteType.tap,
            positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0,
        };
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "parent" }),
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "child", father: 0, notes: [tap] }),
        ]);
        const compiled = compile(chart);
        // 3a95f34 加了 `children.size > 0` 这条：父线自己虽然是空的，
        // 但一旦被删，子线的 father 就悬空了
        expect(compiled.judgeLineList.map(line => line.Name)).toEqual(["parent", "child"]);
        expect(compiled.judgeLineList[1]!.father).toBe(0);
    });

    it("父线索引按过滤后的顺序重算（父线错位回归）", () => {
        /*
         * 3a95f34 之前 `father` 直接写 `judgeLine.father.id`，也就是**原始**下标。
         * 一旦前面的空线被剥掉，所有下标整体前移，父子关系就指到别人身上了。
         */
        const idle = idleEvent();
        const tap = {
            startTime: [0, 0, 1], endTime: [0, 0, 1], type: NoteType.tap,
            positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0,
        };
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "dropped" }),
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "parent", notes: [tap] }),
            rpeLine({ moveXEvents: [idle], moveYEvents: [idle], rotateEvents: [idle], alphaEvents: [idle] }, { Name: "child", father: 1, notes: [tap] }),
        ]);
        const compiled = compile(chart);
        expect(compiled.judgeLineList.map(line => line.Name)).toEqual(["parent", "child"]);
        expect(compiled.judgeLineList[1]!.father).toBe(0);
    });

    it("多条线绑同一个UI位时为后来的线自动建子线", () => {
        /*
         * RPEJSON 里一条线只能绑一个 UI，KPAJSON 可以绑多个。3a95f34 之后
         * 会为第二条及以后的 UI 建一条 auto 子线，而不是把前一个绑定覆盖掉。
         */
        const chart = buildRPE([
            rpeLine({ moveXEvents: [event(0, 0, [0, 0, 1], [1, 0, 1], { easingType: 1 })] }, { Name: "ui" }),
        ]);
        chart.attachUIToLine("combo", chart.judgeLines[0]!);
        chart.attachUIToLine("score", chart.judgeLines[0]!);
        const compiled = compile(chart);
        expect(compiled.judgeLineList.length).toBe(2);
        expect(compiled.judgeLineList[0]!.attachUI).toBe("combo");
        const auto = compiled.judgeLineList[1]!;
        expect(auto.attachUI).toBe("score");
        expect(auto.father).toBe(0);
        expect(auto.notes).toEqual([]);
        expect(auto.numOfNotes).toBe(0);
    });
});

describe("RPE编译 / 事件", () => {
    const singleLine = (moveXEvents: unknown[]) => buildRPE([rpeLine({ moveXEvents })]);

    it("普通缓动事件无损往返", () => {
        const chart = singleLine([event(0, 100, [0, 0, 1], [4, 0, 1], { easingType: 2 })]);
        const compiled = compile(chart);
        expect(compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents![0]!.easingType).toBe(2);
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    it("贝塞尔缓动往返保真，且 easingType 为 null", () => {
        const eventData = event(0, 100, [0, 0, 1], [2, 0, 1], {
            bezier: 1,
            bezierPoints: [0.25, 0.1, 0.25, 1],
        });
        const chart = singleLine([eventData]);
        const compiled = compile(chart);
        const first = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents![0]!;
        expect(first.bezier).toBe(1);
        expect(first.easingType).toBeNull();
        expect(first.bezierPoints).toEqual([0.25, 0.1, 0.25, 1]);
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 2 });
    });

    it("fixed 缓动写出的 end 等于 start（不会在事件末尾跳变）", () => {
        const chart = buildKPA2({
            sequences: [{
                type: EventType.moveX,
                id: "#0.0.moveX",
                final: finalNode(0, [8, 0, 1]),
                events: [linearEventData(10, 100, [0, 0, 1], [2, 0, 1], { type: EasingType.normal, identifier: 0 })],
            }],
            layers: [{ moveX: "#0.0.moveX" }],
        });
        const first = compile(chart).judgeLineList[0]!.eventLayers[0]!.moveXEvents![0]!;
        expect(first.easingType).toBe(0);
        expect(first.start).toBe(10);
        expect(first.end).toBe(10);
    });

    it("序列末尾补的那一拍常量事件必须是线性的", () => {
        /*
         * 这一段是"刻意造"出来的，用来把最后一个节点的值延伸出去。缓动如果写成
         * 0（fixed），RPE会把它当成"瞬间跳变"，最后一个节点的值就白搭了。
         */
        const chart = singleLine([event(0, 100, [0, 0, 1], [4, 0, 1], { easingType: 1 })]);
        const events = compile(chart).judgeLineList[0]!.eventLayers[0]!.moveXEvents!;
        const last = events[events.length - 1]!;
        expect(last.easingType).toBe(1);
        expect(last.start).toBe(last.end);
        expect(last.start).toBe(100);
        expect(beats(last.endTime) - beats(last.startTime)).toBeCloseTo(1);
    });

    it("easingLeft = 0 的截段缓动读回来还在（0 不是「没有截段」）", () => {
        /*
         * 早期 `EventNode.getEvaluator` 用 `left && right` 判空，于是
         * `{easingLeft: 0, easingRight: 0.5}` 会被当成完整缓动读回来，
         * 也就是编译器写出去的截段窗口全丢。
         */
        const chart = buildKPA2({
            sequences: [{
                type: EventType.moveX,
                id: "#0.0.moveX",
                final: finalNode(0, [8, 0, 1]),
                events: [linearEventData(0, 100, [0, 0, 1], [4, 0, 1], {
                    type: EasingType.segmented,
                    left: 0.0,
                    right: 0.5,
                    inner: { type: EasingType.normal, identifier: 2 },
                })],
            }],
            layers: [{ moveX: "#0.0.moveX" }],
        });
        const compiled = compile(chart);
        const first = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents![0]!;
        expect(first.easingLeft).toBe(0);
        expect(first.easingRight).toBe(0.5);
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    it("模板缓动会被展开成普通缓动", () => {
        const chart = buildTemplateChart(waveTemplate(), null);
        const compiled = compile(chart);
        const events = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents!;
        // 模板有两段 → 展开成两条事件（外加末尾的占位事件）
        expect(events.length).toBe(3);
        for (const each of events) {
            expect(typeof each.easingType).toBe("number");
        }
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    it("截段模板：窗口两端落在同一个模板事件里时不能丢左刀", () => {
        /*
         * 左刀把求值器设成 [newLeft, 1]，右刀随后把同一个节点（prev === first）
         * 设成 [0, newRight]，以前右刀会把左刀整个覆盖掉，编译出来就是"没截段"。
         */
        const chart = buildTemplateChart(singleTemplate(), { left: 0.25, right: 0.75 });
        const compiled = compile(chart);
        const first = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents![0]!;
        expect(first.easingLeft).toBeCloseTo(0.25);
        expect(first.easingRight).toBeCloseTo(0.75);
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    it("截段模板：窗口跨节点时按事件内进度换算，且窗口不超过 1", () => {
        /*
         * 两刀原来都拿**绝对拍数**去除事件长度，窗口落在第二个节点上时
         * 会算出 easingRight = 1.5 这种非法窗口；时刻换算也用了未规范化的
         * `TC.sub`，导致事件时刻整体偏晚。
         */
        const chart = buildTemplateChart(waveTemplate(), { left: 0.25, right: 0.75 });
        const compiled = compile(chart);
        const events = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents!;
        for (const each of events) {
            expect(each.easingLeft!).toBeGreaterThanOrEqual(0);
            expect(each.easingRight!).toBeLessThanOrEqual(1);
        }
        /*
         * 时刻映射：窗口 [0.25, 0.75] 落在模板的 [0.5, 1.5] 拍上，目标事件 4 拍，
         * 所以模板的第 1 拍要落在第 2 拍上。以前 `convertTime` 里用了未规范化的
         * `TC.sub`，负数小数部分会让 `TC.mul` 反向进位，切点整体偏晚。
         */
        expect(beats(events[0]!.startTime)).toBe(0);
        expect(beats(events[0]!.endTime)).toBeCloseTo(2);
        expect(beats(events[1]!.startTime)).toBeCloseTo(2);
        expect(beats(events[1]!.endTime)).toBeCloseTo(4);
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    it("截段模板：窗口起点落在第二个节点中间时也正确", () => {
        const chart = buildTemplateChart(waveTemplate(), { left: 0.6, right: 1.0 });
        const compiled = compile(chart);
        for (const each of compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents!) {
            expect(each.easingLeft!).toBeLessThanOrEqual(1);
        }
        expectSameCurve(chart.judgeLines[0]!.eventLayers[0]!.moveX!, compiled, { to: 4 });
    });

    /*
     * 模板里的表达式求值器没法被"截段"：RPE的缓动窗口只能截普通缓动，
     * 截表达式只能靠重新采样，编译器选择了直接报错。这几条把报错守住，
     * 免得以后改成静默出坏谱。
     */
    const expressionEvent = (start: number, end: number, startTime: BEATS, endTime: BEATS) => ({
        start,
        end,
        startTime,
        endTime,
        evaluator: { type: EvaluatorType.expressionbased, jsExpr: "t" },
        startLinkedMacro: [],
        endLinkedMacro: [],
    });

    it("截段落在模板的表达式事件里时直接报错（左刀）", () => {
        const template = {
            type: EventType.easing,
            id: "#tpl",
            final: finalNode(1, [1, 0, 1]),
            events: [expressionEvent(0, 1, [0, 0, 1], [1, 0, 1])],
        };
        expect(() => compile(buildTemplateChart(template, { left: 0.25, right: 0.75 })))
            .toThrow(/Cannot divide ExpressionEvaluator/);
    });

    it("截段窗口正好落在表达式事件的边界上时也报错", () => {
        const template = {
            type: EventType.easing,
            id: "#tpl",
            final: finalNode(1, [1, 0, 1]),
            events: [expressionEvent(0, 1, [0, 0, 1], [1, 0, 1])],
        };
        expect(() => compile(buildTemplateChart(template, { left: 0.0, right: 0.5 })))
            .toThrow(/Cannot divide ExpressionEvaluator/);
    });

    it("模板中间的表达式事件同样报错", () => {
        const template = {
            type: EventType.easing,
            id: "#tpl",
            final: finalNode(1, [3, 0, 1]),
            events: [
                linearEventData(0, 0.5, [0, 0, 1], [1, 0, 1]),
                expressionEvent(0.5, 1, [1, 0, 1], [2, 0, 1]),
                linearEventData(1, 1, [2, 0, 1], [3, 0, 1]),
            ],
        };
        expect(() => compile(buildTemplateChart(template, null)))
            .toThrow(/Cannot divide ExpressionEvaluator/);
    });

    it("模板最后一个事件是表达式时，即使不截段也报错", () => {
        const template = {
            type: EventType.easing,
            id: "#tpl",
            final: finalNode(1, [2, 0, 1]),
            events: [
                linearEventData(0, 0.5, [0, 0, 1], [1, 0, 1]),
                expressionEvent(0.5, 1, [1, 0, 1], [2, 0, 1]),
            ],
        };
        expect(() => compile(buildTemplateChart(template, null)))
            .toThrow(/Cannot divide ExpressionEvaluator/);
    });

    it("表达式求值器按 1/16 拍切成折线", () => {
        const chart = buildKPA2({
            sequences: [{
                type: EventType.moveX,
                id: "#0.0.moveX",
                final: finalNode(0, [8, 0, 1]),
                events: [{
                    ...linearEventData(0, 100, [0, 0, 1], [1, 0, 1]),
                    evaluator: { type: EvaluatorType.expressionbased, jsExpr: "t*t*100" },
                }],
            }],
            layers: [{ moveX: "#0.0.moveX" }],
        });
        const compiler = new RPEChartCompiler(chart);
        const events = compiler.compileChart().judgeLineList[0]!.eventLayers[0]!.moveXEvents!;
        // 一拍 = 16 段，加一条占位事件
        expect(events.length).toBe(17);
        expect(beats(events[1]!.startTime) - beats(events[0]!.startTime)).toBeCloseTo(1 / 16);
        // 折线段是纯线性的
        for (const each of events.slice(0, -1)) {
            expect(each.easingType).toBe(1);
            expect(each.easingLeft).toBe(0);
            expect(each.easingRight).toBe(1);
        }
    });

    it("表达式事件长度不是步长整数倍时，最后一段夹在终点、不产生倒挂事件", () => {
        /*
         * 循环条件只看 `cur < endTime`，最后一步可能跨过终点：以前会切出一段
         * 越过终点的事件，再补一条 startTime 晚于 endTime 的倒挂事件，
         * 取值还会按 t > 1 外推。旧谱面的报错是
         * "EventNode time is not incremental"。
         */
        const endTime: BEATS = [3, 1, 5]; // 3.2 拍，不是 1/16 的整数倍
        const chart = buildKPA2({
            sequences: [{
                type: EventType.moveX,
                id: "#0.0.moveX",
                final: finalNode(0, [3, 1, 5]),
                events: [{
                    ...linearEventData(0, 100, [0, 0, 1], endTime),
                    evaluator: { type: EvaluatorType.expressionbased, jsExpr: "t" },
                }],
            }],
            layers: [{ moveX: "#0.0.moveX" }],
        });
        const compiled = compile(chart);
        const events = compiled.judgeLineList[0]!.eventLayers[0]!.moveXEvents!;
        for (const each of events) {
            expect(beats(each.endTime)).toBeGreaterThanOrEqual(beats(each.startTime));
        }
        const lastReal = events[events.length - 2]!;
        expect(beats(lastReal.endTime)).toBeCloseTo(3.2);
        // 最后一段的取值是 f(1)，不是事件声明的 end
        expect(lastReal.end).toBeCloseTo(1);
        // 读回来不会有"时间不递增"的警告
        const warnings: unknown[] = [];
        const originalWarn = console.warn;
        console.warn = (...args: unknown[]) => warnings.push(args);
        try {
            const roundTripped = Chart.fromRPEJSON(compiled, 10);
            for (let b = 0.05; b < 3.1; b += 0.07) {
                expect(roundTripped.judgeLines[0]!.eventLayers[0]!.moveX!.getValueAt(b))
                    .toBeCloseTo(chart.judgeLines[0]!.eventLayers[0]!.moveX!.getValueAt(b), 5);
            }
        } finally {
            console.warn = originalWarn;
        }
        // 读回来不该有任何"时间不递增"之类的告警
        expect(warnings).toEqual([]);
    });

    it("速度事件不带任何缓动字段，而且只挂在第一层", () => {
        /*
         * 1059086：KPA不打算支持RPE 1.7.0 的速度缓动，速度事件只写起止时刻与值。
         */
        const chart = buildRPE([
            rpeLine({
                moveXEvents: [idleEvent()],
                speedEvents: [
                    event(10, 10, [0, 0, 1], [1, 0, 1]),
                    event(10, 20, [1, 0, 1], [2, 0, 1]),
                ],
            }),
        ]);
        const layers = compileAll(chart).judgeLineList[0]!.eventLayers!;
        const speeds = layers[0]!.speedEvents!;
        expect(speeds.length).toBe(3);
        for (const each of speeds) {
            expect(Object.keys(each).sort()).toEqual(["end", "endTime", "linkgroup", "start", "startTime"]);
        }
        expect(layers.slice(1).every(layer => layer.speedEvents === undefined)).toBe(true);
    });

    it("速度序列末尾补一拍常量，把最后一个速度延伸出去", () => {
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idleEvent()], speedEvents: [event(10, 20, [0, 0, 1], [1, 0, 1])] }),
        ]);
        const speeds = compileAll(chart).judgeLineList[0]!.eventLayers[0]!.speedEvents!;
        const last = speeds[speeds.length - 1]!;
        expect(last.start).toBe(20);
        expect(last.end).toBe(20);
        expect(beats(last.endTime) - beats(last.startTime)).toBeCloseTo(1);
    });

    it("多条线共用同一个序列时，展开结果一致且不会互相污染", () => {
        const sharedSequence = {
            type: EventType.moveX,
            id: "#0.0.moveX",
            final: finalNode(0, [8, 0, 1]),
            events: [{
                ...linearEventData(0, 100, [0, 0, 1], [2, 0, 1]),
                evaluator: { type: EvaluatorType.expressionbased, jsExpr: "t" },
            }],
        };
        const line = (id: number) => ({
            group: 0,
            id,
            name: `line${id}`,
            texture: "line.png",
            anchor: [0.5, 0.5],
            rotatesWithFather: false,
            children: [],
            eventLayers: [{ moveX: "#0.0.moveX" }],
            speedEventNodeSeq: "#0.speed",
            hnLists: {},
            nnLists: {},
            cover: true,
            extended: {},
        });
        const chart = buildKPA2({ sequences: [sharedSequence], lines: [line(0), line(1)] });
        const first = compile(chart).judgeLineList.map(each => each.eventLayers[0]!.moveXEvents);
        expect(first[0]).toEqual(first[1]!);
        // 换一个编译器再编一遍，结果必须一样（`sequenceMap` 是编译器的成员）
        const second = compile(chart).judgeLineList.map(each => each.eventLayers[0]!.moveXEvents);
        expect(second[0]).toEqual(first[0]!);
    });

    it("同一个编译器实例可以重复 compile（模板展开结果被缓存，但不能编第二次就变样）", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [event(0, 100, [0, 0, 1], [4, 0, 1], { easingType: 2 })] })]);
        const compiler = new RPEChartCompiler(chart);
        const first = compiler.compileChart();
        const second = compiler.compileChart();
        // META.id 每次都是新随机的，只比谱面内容
        expect(second.judgeLineList).toEqual(first.judgeLineList);
        expect(second.BPMList).toEqual(first.BPMList);
    });
});

describe("RPE编译 / 音符与元数据", () => {
    const note = (extra: Record<string, unknown>) => ({
        startTime: [1, 0, 1],
        endTime: [1, 0, 1],
        type: NoteType.tap,
        positionX: 0,
        above: 1,
        alpha: 255,
        isFake: 0,
        size: 1,
        speed: 1,
        yOffset: 0,
        ...extra,
    });

    it("numOfNotes 等于 notes 长度，hold 的结束时刻保留", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, {
            notes: [
                note({ type: NoteType.hold, startTime: [1, 0, 1], endTime: [2, 0, 1] }),
                note({ type: NoteType.tap, startTime: [1, 0, 1] }),
            ],
        })]);
        const line = compile(chart).judgeLineList[0]!;
        expect(line.numOfNotes).toBe(2);
        expect(line.notes.length).toBe(2);
        const hold = line.notes.find(each => each.type === NoteType.hold)!;
        expect(beats(hold.endTime)).toBeCloseTo(2);
    });

    it("音符按时间升序合并（tap 组与 hold 组各自有序）", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, {
            notes: [
                note({ startTime: [2, 0, 1] }),
                note({ type: NoteType.hold, startTime: [0, 1, 2], endTime: [1, 0, 1] }),
                note({ startTime: [0, 0, 1] }),
                note({ type: NoteType.hold, startTime: [2, 0, 1], endTime: [3, 0, 1] }),
            ],
        })]);
        const notes = compile(chart).judgeLineList[0]!.notes;
        const taps = notes.filter(each => each.type !== NoteType.hold).map(each => beats(each.startTime));
        const holds = notes.filter(each => each.type === NoteType.hold).map(each => beats(each.startTime));
        expect(taps).toEqual([...taps].sort((a, b) => a - b));
        expect(holds).toEqual([...holds].sort((a, b) => a - b));
        expect(taps.length + holds.length).toBe(4);
    });

    it("按 speed 分组的多个音符列表要按时间归并", () => {
        /*
         * 音符按 (speed, yOffset) 分成多个列表，各自内部有序，但列表之间
         * 是交叉的 —— 导出时得做一次归并，否则RPE里音符顺序是乱的。
         */
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, {
            notes: [
                note({ startTime: [0, 0, 1], speed: 1 }),
                note({ startTime: [4, 0, 1], speed: 1 }),
                note({ startTime: [2, 0, 1], speed: 2 }),
                note({ startTime: [6, 0, 1], speed: 2 }),
            ],
        })]);
        const notes = compile(chart).judgeLineList[0]!.notes;
        expect(notes.map(each => beats(each.startTime))).toEqual([0, 2, 4, 6]);
    });

    it("yOffset 与 speed 往返稳定", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, {
            notes: [note({ speed: 2, yOffset: 100 })],
        })]);
        const dumped = compile(chart).judgeLineList[0]!.notes[0]!;
        // RPE的yOffset是相对值：内部按 speed 折算成绝对量，导出时再除回去
        expect(dumped.yOffset).toBe(100);
        expect(dumped.speed).toBe(2);
    });

    it("visibleTime 超过阈值时写 99999（RPE约定的「一直可见」）", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, {
            notes: [note({ visibleTime: 99999 })],
        })]);
        expect(compile(chart).judgeLineList[0]!.notes[0]!.visibleTime).toBe(99999);
    });

    it("RPEVersion 写 170（太小的版本号会让新属性失效）", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] })]);
        expect(compile(chart).META.RPEVersion).toBe(170);
    });

    it("META 字段来自谱面信息，id 是 16 位随机串", () => {
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] })]);
        const meta = compile(chart).META;
        expect(meta.name).toBe("test");
        expect(meta.song).toBe("test");
        expect(meta.background).toBe("illustration.png");
        expect(meta.charter).toBe("charter");
        expect(meta.composer).toBe("composer");
        expect(meta.illustration).toBe("illustration");
        expect(meta.id).toMatch(/^\d{16}$/);
    });

    it("纹理名里的非 ASCII 字符转成 u(xxxx)", () => {
        // 3a95f34：RPE对纹理名的编码并不体贴，非ASCII得自己转
        expect(RPEChartCompiler.replaceFilename("line.png")).toBe("line.png");
        expect(RPEChartCompiler.replaceFilename("线.png")).toBe("u(7ebf).png");
        expect(RPEChartCompiler.replaceFilename("a线b.png")).toBe("au(7ebf)b.png");
        const chart = buildRPE([rpeLine({ moveXEvents: [idleEvent()] }, { Texture: "蓝线.png" })]);
        expect(compileAll(chart).judgeLineList[0]!.Texture).toBe("u(84dd)u(7ebf).png");
    });

    it("Group 写判定线组的下标", () => {
        const build = (group: number) => {
            const data = rpeChartData([rpeLine({ moveXEvents: [idleEvent()] }, { Group: group })]);
            (data as any).judgeLineGroup = ["Default", "Extra"];
            return Chart.fromRPEJSON(data, 10);
        };
        expect(compileAll(build(0)).judgeLineList[0]!.Group).toBe(0);
        expect(compileAll(build(1)).judgeLineList[0]!.Group).toBe(1);
    });

    it("chartTime 与 kpaChartTime 都要透传", () => {
        const data = rpeChartData([rpeLine({ moveXEvents: [idleEvent()] })]);
        (data as any).chartTime = 12.5;
        (data as any).kpaChartTime = 30;
        const chart = Chart.fromRPEJSON(data, 10);
        // 曾经有一句 `chartingSeconds = 0` 把 kpaChartTime 吞掉了
        const compiled = compileAll(chart);
        expect(compiled.chartTime).toBe(12.5);
        expect(compiled.kpaChartTime).toBe(30);
    });
});

describe("RPE编译 / dumpAnimVar（Phira特效与视频的动画变量）", () => {
    /** 0→100（0.2~1 截段的24号缓动，0~2拍）然后 100→0（2~4拍线性） */
    const buildSequenceChart = () => buildKPA2({
        sequences: [{
            type: EventType.moveX,
            id: "#0.0.moveX",
            final: finalNode(0, [8, 0, 1]),
            events: [
                linearEventData(0, 100, [0, 0, 1], [2, 0, 1], {
                    type: EasingType.segmented,
                    left: 0.2,
                    right: 1.0,
                    inner: { type: EasingType.normal, identifier: 24 },
                }),
                linearEventData(100, 0, [2, 0, 1], [4, 0, 1]),
            ],
        }],
        layers: [{ moveX: "#0.0.moveX" }],
    });

    it("区间内恒定时返回裸数值", () => {
        const chart = buildSequenceChart();
        const compiler = new RPEChartCompiler(chart);
        const seq = chart.judgeLines[0]!.eventLayers[0]!.moveX!;
        // 0~2拍的那一段不是恒定值，所以走数组；全零区间应该退化成一个数
        expect(typeof compiler.dumpAnimVar(seq, 0, 4)).not.toBe("number");
        const constant = buildRPE([rpeLine({ moveXEvents: [idleEvent()] })]);
        const constantSeq = constant.judgeLines[0]!.eventLayers[0]!.moveX!;
        expect(new RPEChartCompiler(constant).dumpAnimVar(constantSeq, 0, 3)).toBe(0);
    });

    it("非正区间返回起点常量", () => {
        const chart = buildSequenceChart();
        const seq = chart.judgeLines[0]!.eventLayers[0]!.moveX!;
        const compiler = new RPEChartCompiler(chart);
        const value = compiler.dumpAnimVar(seq, 1.5, 1.5);
        expect(typeof value).toBe("number");
        expect(value).toBeCloseTo(seq.getValueAt(1.5));
    });

    it("截断区间时缓动窗口按比例重映射", () => {
        const chart = buildSequenceChart();
        const compiler = new RPEChartCompiler(chart);
        const seq = chart.judgeLines[0]!.eventLayers[0]!.moveX!;
        const anim = compiler.dumpAnimVar(seq, 0.5, 3.5);
        expect(Array.isArray(anim)).toBe(true);
        const events = anim as Exclude<typeof anim, number>;
        // 原窗口 [0.2, 1] 截到 [0.25, 1] → 0.2 + 0.25 * (1 - 0.2) = 0.4
        expect(events[0]!.easingLeft).toBeCloseTo(0.4);
        expect(events[0]!.easingRight).toBeCloseTo(1);
        // 第二段被截到 3.5 拍 → 窗口 [0, 0.75]
        expect(events[1]!.easingLeft).toBeCloseTo(0);
        expect(events[1]!.easingRight).toBeCloseTo(0.75);
        for (let i = 0; i <= 60; i++) {
            const b = 0.5 + (3.5 - 0.5) * i / 60;
            expect(evalAnimVar(events, b)).toBeCloseTo(seq.getValueAt(b), 6);
        }
    });

    it("区间起点落在后面的节点上时也能正确定位", () => {
        const chart = buildSequenceChart();
        const compiler = new RPEChartCompiler(chart);
        const seq = chart.judgeLines[0]!.eventLayers[0]!.moveX!;
        const anim = compiler.dumpAnimVar(seq, 2.5, 3.5);
        expect(Array.isArray(anim)).toBe(true);
        const events = anim as Exclude<typeof anim, number>;
        expect(events.length).toBe(1);
        expect(beats(events[0]!.startTime)).toBeCloseTo(2.5);
        expect(beats(events[0]!.endTime)).toBeCloseTo(3.5);
        expect(events[0]!.start).toBeCloseTo(seq.getValueAt(2.5));
        expect(events[0]!.end).toBeCloseTo(seq.getValueAt(3.5));
    });

    it("表达式求值器按步长插值成折线", () => {
        const chart = buildKPA2({
            sequences: [{
                type: EventType.moveX,
                id: "#0.0.moveX",
                final: finalNode(0, [8, 0, 1]),
                events: [{
                    ...linearEventData(0, 100, [0, 0, 1], [1, 0, 1]),
                    evaluator: { type: EvaluatorType.expressionbased, jsExpr: "t*t*100" },
                }],
            }],
            layers: [{ moveX: "#0.0.moveX" }],
        });
        const compiler = new RPEChartCompiler(chart);
        const seq = chart.judgeLines[0]!.eventLayers[0]!.moveX!;
        const anim = compiler.dumpAnimVar(seq, 0, 1);
        expect(Array.isArray(anim)).toBe(true);
        const events = anim as Exclude<typeof anim, number>;
        expect(events.length).toBe(16);
        for (const each of events) {
            expect(each.easingType).toBe(1);
        }
        // 折线的顶点必须落在原曲线上（跳过最后一个顶点：RPE到终点就改用下一条事件的取值了）
        for (const each of events.slice(0, -1)) {
            expect(evalAnimVar(events, beats(each.endTime))).toBeCloseTo(seq.getValueAt(beats(each.endTime)), 6);
        }
        expect(events[events.length - 1]!.end).toBeCloseTo(100);
    });
});

describe("RPE谱面读取的兜底（编译产物要能被自己读回来）", () => {
    it("缺 judgeLineGroup 时退回 Default", () => {
        const data = rpeChartData([rpeLine({ moveXEvents: [idleEvent()] })]) as any;
        delete data.judgeLineGroup;
        const chart = Chart.fromRPEJSON(data, 10);
        expect(chart.judgeLineGroups[0]!.name).toBe("Default");
        expect(() => compile(chart)).not.toThrow();
    });

    it("临时造出来的 NormalEasing 没有 rpeId 时写出去的编号是 1（线性）", () => {
        /*
         * 6236192：曾经有代码 `new NormalEasing(fn)` 直接挂到节点上，dump 出
         * `{"type":0}`（没有 identifier），再读回来整张谱面加载失败。
         */
        const temp = NumericEasedEvaluator.default.easing;
        expect((temp as any).rpeId).toBe(1);
        expect(rpeEasingArray[1]).toBe(linearEasing);
    });

    it("编号越界的缓动退回线性而不是 undefined", () => {
        const chart = Chart.fromRPEJSON(rpeChartData([rpeLine({ moveXEvents: [idleEvent()] })]), 10);
        const easing = chart.createEasingFromData({ type: EasingType.normal, identifier: 999 } as any);
        expect(easing).toBe(linearEasing);
    });

    it("文字事件按解释方式决定要不要写 %P% 前缀", () => {
        /*
         * RPE里 `%P%` 前缀表示"当成数字解释"。编译器要按求值器的
         * `interpretedAs` 把前缀补回去，否则读回来会退化成字符串插值。
         */
        const textEvaluator = (interpretedAs: InterpreteAs) => ({
            type: EvaluatorType.eased,
            easing: { type: EasingType.normal, identifier: 1 },
            interpretedAs,
        });
        const chart = buildKPA2({
            sequences: [
                {
                    type: EventType.text,
                    id: "#0.ex.text",
                    final: {
                        start: "10",
                        startTime: [2, 0, 1],
                        evaluator: textEvaluator(InterpreteAs.int),
                        linkedMacro: [],
                    },
                    events: [{
                        start: "0",
                        end: "10",
                        startTime: [0, 0, 1],
                        endTime: [2, 0, 1],
                        evaluator: textEvaluator(InterpreteAs.int),
                        startLinkedMacro: [],
                        endLinkedMacro: [],
                    }],
                },
            ],
            layers: [],
            lines: [{
                group: 0,
                id: 0,
                name: "text",
                texture: "line.png",
                anchor: [0.5, 0.5],
                rotatesWithFather: false,
                children: [],
                eventLayers: [],
                speedEventNodeSeq: "#0.speed",
                hnLists: {},
                nnLists: {},
                cover: true,
                extended: { textEvents: "#0.ex.text" },
            }],
        });
        const compiled = compileAll(chart);
        const textEvents = compiled.judgeLineList[0]!.extended!.textEvents!;
        expect(textEvents[0]!.start).toBe("%P%0");
        expect(textEvents[0]!.end).toBe("%P%10");
        // 读回来的时候前缀要被吃掉，并且回到 int 解释
        const roundTripped = Chart.fromRPEJSON(compiled, 10);
        const seq = roundTripped.judgeLines[0]!.extendedLayer.text!;
        expect(seq.getValueAt(1)).toBe("5");
    });
});

describe("PZP 扩展属性", () => {
    it("scaleOnNotes / appearanceOnAttach 写入判定线并带到 KPA", () => {
        const chart = buildRPE([
            rpeLine({ moveXEvents: [idleEvent()] }, { scaleOnNotes: 2, appearanceOnAttach: 2 }),
        ]);
        expect(chart.judgeLines[0]!.scaleOnNotes).toBe(2);
        expect(chart.judgeLines[0]!.appearanceOnAttach).toBe(2);
        const compiled = compileAll(chart);
        expect(compiled.judgeLineList[0]!.scaleOnNotes).toBe(2);
        expect(compiled.judgeLineList[0]!.appearanceOnAttach).toBe(2);
        // KPA 往返（KPA 里判定线挂在 orphanLines / children 树上）
        const dumped = chart.dumpKPA();
        expect(dumped.orphanLines[0]!.appearanceOnAttach).toBe(2);
        expect(Chart.fromKPAJSON(dumped).judgeLines[0]!.appearanceOnAttach).toBe(2);
        // 缺省就是 0，不写进 JSON
        const plain = buildRPE([rpeLine({ moveXEvents: [idleEvent()] })]);
        expect(plain.judgeLines[0]!.scaleOnNotes).toBe(0);
        expect(plain.judgeLines[0]!.appearanceOnAttach).toBe(0);
        expect(compileAll(plain).judgeLineList[0]!.scaleOnNotes).toBeUndefined();
        expect(compileAll(plain).judgeLineList[0]!.appearanceOnAttach).toBeUndefined();
    });

    it("视频的 zIndex 与 attach 在 RPE / KPA / extra.json 之间往返", () => {
        const extra = {
            bpm: [],
            effects: [],
            videos: [{
                path: "a.mp4",
                time: [0, 0, 1] as TimeT,
                scale: "fit",
                alpha: 1,
                dim: 0,
                zIndex: 2.5,
                attach: { line: 0, positionXFactor: 2, scaleXMode: 1 },
            }],
        };
        const chart = Chart.fromRPEJSON(rpeChartData([rpeLine({ moveXEvents: [idleEvent()] })]), 10, extra as any);
        const segment = [...chart.video.name.segments()][0]!;
        expect(segment.node.zIndex).toBe(2.5);
        expect(segment.node.attach!.line).toBe(0);
        expect(segment.node.attach!.scaleXMode).toBe(1);

        // KPA 往返
        const dumped = chart.dumpKPA();
        expect(dumped.video.name.events[0]!.zIndex).toBe(2.5);
        expect(dumped.video.name.events[0]!.attach!.positionXFactor).toBe(2);
        const reloaded = Chart.fromKPAJSON(dumped);
        const node = [...reloaded.video.name.segments()][0]!.node;
        expect(node.zIndex).toBe(2.5);
        expect(node.attach!.scaleXMode).toBe(1);

        // 回写 extra.json
        const videos = new ExtraJsonCompiler(reloaded).dumpVideos();
        expect(videos[0]!.zIndex).toBe(2.5);
        expect(videos[0]!.attach!.positionXFactor).toBe(2);
    });
});
