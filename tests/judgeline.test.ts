import { describe, it, expect } from "bun:test";

import {
    Chart,
    EventType,
    JudgeLine,
    Monotonicity,
    Note,
    NoteType,
    TC,
    type ChartDataKPA3,
    type EventNodeSequence,
    type TimeT,
} from "../src";

const rpe = (lines: any[]): any => ({
    META: { name: "judgeline", level: "1", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: lines,
});

const baseLine = (extra: any = {}) => ({
    Group: 0,
    Name: "line",
    Texture: "line.png",
    eventLayers: [{ alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }] }],
    ...extra,
});

const rpeNote = (
    type: NoteType,
    start: TimeT,
    end: TimeT = start,
    extra: Record<string, unknown> = {},
) => ({
    type,
    startTime: start,
    endTime: end,
    positionX: 0.5,
    above: 0,
    alpha: 255,
    isFake: 0,
    size: 1,
    speed: 1,
    visibleTime: 99999,
    yOffset: 0,
    ...extra,
});

const makeChart = (lines: any[], duration = 20) => Chart.fromRPEJSON(rpe(lines), duration);

const beats = (t: TimeT) => TC.toBeats(t);

/* ------------------------------------------------------------------ */
/* fromRPEJSON                                                          */
/* ------------------------------------------------------------------ */

describe("JudgeLine / fromRPEJSON", () => {
    it("attachUI 挂上谱面并标记 hasAttachUI", () => {
        const chart = makeChart([baseLine({ attachUI: "combo" }), baseLine({ attachUI: "score" })]);
        expect(chart.comboAttach).toBe(chart.judgeLines[0]);
        expect(chart.judgeLines[0]!.hasAttachUI).toBe(true);
        expect(chart.scoreAttach).toBe(chart.judgeLines[1]);
        expect(chart.judgeLines[1]!.hasAttachUI).toBe(true);
    });

    it("同刻音符进入同一个 NoteNode，hold 进 hnLists", () => {
        const chart = makeChart([
            baseLine({
                notes: [
                    rpeNote(NoteType.tap, [1, 0, 1], [1, 0, 1]),
                    rpeNote(NoteType.tap, [1, 0, 1], [1, 0, 1], { positionX: 0.1 }),
                    rpeNote(NoteType.hold, [2, 0, 1], [3, 0, 1]),
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        const nnList = [...line.nnLists.values()][0]!;
        const node = nnList.getNodeOf([1, 0, 1]);
        expect(node.notes.length).toBe(2);
        expect(line.hnLists.size).toBe(1);
        const hnList = [...line.hnLists.values()][0]!;
        expect(hnList.getNodeOf([2, 0, 1]).notes.length).toBe(1);
    });

    it("事件层里的空洞（null）会被跳过", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    null,
                    { alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }] },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        expect(line.eventLayers[0]).toBeUndefined();
        expect(line.eventLayers[1]?.alpha).toBeTruthy();
    });

    it("多层速度事件会合并成一个 speedSequence", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        speedEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 1, end: 1 }],
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
                    },
                    {
                        speedEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 2, end: 2 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        expect(line.speedSequence.id).toContain("_merged");
        expect(line.speedSequence.type).toBe(EventType.speed);
    });

    it("extended 的 text / color 事件会建出对应的扩展序列", () => {
        const chart = makeChart([
            baseLine({
                extended: {
                    textEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: "a", end: "b" }],
                    colorEvents: [
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: [255, 255, 255], end: [0, 0, 0] },
                    ],
                },
            }),
        ]);
        const line = chart.judgeLines[0]!;
        expect(line.extendedLayer.text?.type).toBe(EventType.text);
        expect(line.extendedLayer.color?.type).toBe(EventType.color);
    });
});

/* ------------------------------------------------------------------ */
/* 基础方法                                                             */
/* ------------------------------------------------------------------ */

describe("JudgeLine / 基础方法", () => {
    it("getLayer：数字索引取事件层，ex 取扩展层", () => {
        const chart = makeChart([baseLine()]);
        const line = chart.judgeLines[0]!;
        expect(line.getLayer("0")).toBe(line.eventLayers[0]);
        expect(line.getLayer("ex")).toBe(line.extendedLayer);
    });

    it("computeCurrentFloorPosition / getRelativeFloorPositionAt", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
                        speedEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 1, end: 1 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        line.computeCurrentFloorPosition(0, chart.timeCalculator);
        expect(line.currentFloorPosition).toBeCloseTo(0);
        expect(line.getRelativeFloorPositionAt(2, chart.timeCalculator)).toBeCloseTo(120, 3);
    });

    it("getStackedValue / getStackedValueBySeconds 叠加多层，缺类型的层贡献 0", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 10, end: 10 }],
                        moveXEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 1, end: 1 }],
                    },
                    {
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 5, end: 5 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        expect(line.getStackedValue("alpha", 1)).toBe(15);
        // 第二层没有 moveX：跳过，结果还是第一层的 1
        expect(line.getStackedValue("moveX", 1)).toBe(1);

        const seconds = chart.timeCalculator.toSeconds(1);
        expect(line.getStackedValueBySeconds("alpha", 1, seconds, chart.timeCalculator)).toBe(15);
        expect(line.getStackedValueBySeconds("moveX", 1, seconds, chart.timeCalculator)).toBe(1);
    });

    it("空事件数组 / 缺失事件的层贡献 0，后面的事件层仍然生效（PZP 的层叠加语义）", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        moveXEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 1, end: 1 }],
                        rotateEvents: [],
                        speedEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 10, end: 10 }],
                    },
                    {
                        rotateEvents: [],
                        speedEvents: [],
                    },
                    {
                        rotateEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 30, end: 30 }],
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 255, end: 255 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        // 中间层的空 rotateEvents 不算“截断”，第三层的 rotate / 缺失 alpha 的层都能正常叠加
        expect(line.getStackedValue("rotate", 1)).toBe(30);
        expect(line.getStackedValue("alpha", 1)).toBe(255);
        expect(line.getStackedValue("moveX", 1)).toBe(1);

        const [x, y, theta, alpha] = line.getValues(1);
        expect(x).toBe(1);
        expect(y).toBe(0);
        expect(theta).toBeCloseTo(30 / 180 * Math.PI);
        expect(alpha).toBe(255);

        // 两个速度数组里只有一个是非空的：按那层算，floorPosition 不能是 NaN
        expect(line.speedSequence.getValueAt(0)).toBe(10);
        line.computeCurrentFloorPosition(0, chart.timeCalculator);
        expect(line.getRelativeFloorPositionAt(1, chart.timeCalculator)).toBeGreaterThan(0);
    });

    it("speedEvents 为空数组的层不参与速度合并，floorPosition 不会变 NaN", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
                        speedEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 10, end: 10 }],
                    },
                    { speedEvents: [] },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        expect(line.speedSequence.id).toBe("#0.speed");
        expect(line.speedSequence.getValueAt(0)).toBe(10);
        line.computeCurrentFloorPosition(0, chart.timeCalculator);
        expect(Number.isFinite(line.getRelativeFloorPositionAt(1, chart.timeCalculator))).toBe(true);
        expect(line.computeTimeRange(0, chart.timeCalculator, 10, 20).length).toBeGreaterThan(0);
    });

    it("getValues 返回 [x, y, 弧度, alpha]", () => {
        const chart = makeChart([
            baseLine({
                eventLayers: [
                    {
                        moveXEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 1, end: 1 }],
                        moveYEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 2, end: 2 }],
                        rotateEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 90, end: 90 }],
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 255, end: 255 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        const [x, y, theta, alpha] = line.getValues(1);
        expect(x).toBe(1);
        expect(y).toBe(2);
        expect(theta).toBeCloseTo(Math.PI / 2);
        expect(alpha).toBe(255);
    });

    it("getNNList：相同 speed / medianYOffset 返回同一实例，hold 用 hnLists", () => {
        const chart = makeChart([baseLine()]);
        const line = chart.judgeLines[0]!;

        const a = line.getNNList(1, 0, false, true);
        const b = line.getNNList(1, 0, false, true);
        expect(a).toBe(b);
        expect(a.id).toBe("#1o0");

        const c = line.getNNList(2, 0, false, true);
        expect(c).not.toBe(a);
        expect(c.id).toBe("#2o0");

        const holdList = line.getNNList(1, 0, true, true);
        expect(holdList.id).toBe("$1o0");
        expect(line.hnLists.size).toBe(1);
    });

    it("getNNList 的 medianYOffset 按 yOffset 分桶（含负数）", () => {
        const chart = makeChart([baseLine()]);
        const line = chart.judgeLines[0]!;
        const positive = line.getNNList(1, 150, false, false);
        const negative = line.getNNList(1, -150, false, false);
        expect(positive.medianYOffset).toBeGreaterThan(0);
        expect(negative.medianYOffset).toBeLessThan(0);
        expect(line.nnLists.size).toBe(2);
    });

    it("getNode：取或创建该音符时刻的 NoteNode", () => {
        const chart = makeChart([baseLine()]);
        const line = chart.judgeLines[0]!;
        const note = new Note(rpeNote(NoteType.tap, [1, 0, 1], [1, 0, 1]) as any);
        const node = line.getNode(note, true);
        expect(beats(node.startTime)).toBeCloseTo(1);
        expect(node.notes.length).toBe(0);
    });

    it("updateEffectiveBeats 会同步事件层与音符列表", () => {
        const chart = makeChart([
            baseLine({
                notes: [rpeNote(NoteType.tap, [1, 0, 1], [1, 0, 1])],
                eventLayers: [
                    {
                        alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }],
                    },
                ],
            }),
        ]);
        const line = chart.judgeLines[0]!;
        line.updateEffectiveBeats(77);
        expect(line.eventLayers[0]!.alpha!.effectiveBeats).toBe(77);
        const nnList = [...line.nnLists.values()][0]!;
        expect(nnList.effectiveBeats).toBe(77);
    });
});

/* ------------------------------------------------------------------ */
/* computeTimeRange                                                     */
/* ------------------------------------------------------------------ */

describe("JudgeLine / computeTimeRange", () => {
    const speedLine = (speedEvents: any[], duration = 20) =>
        makeChart([
            {
                Group: 0,
                Name: "speed",
                Texture: "line.png",
                eventLayers: [{ speedEvents }],
            },
        ], duration).judgeLines[0]!;
    const ev = (s: number, e: number, a: number, b: number) => ({
        startTime: [s, 0, 1], endTime: [e, 0, 1], start: a, end: b,
    });

    it("没有速度序列时返回空数组", () => {
        const chart = makeChart([]);
        const line = new JudgeLine(chart);
        expect(line.computeTimeRange(0, chart.timeCalculator, 0, 10)).toEqual([]);
    });

    it("单调递增：窗口全在正方向时直接返回空", () => {
        const chart = makeChart([baseLine()]);
        const line = chart.judgeLines[0]!;
        (line.speedSequence as any).monotonicity = Monotonicity.increasing;
        line.computeCurrentFloorPosition(0, chart.timeCalculator);
        expect(line.computeTimeRange(0, chart.timeCalculator, 0, 10)).toEqual([]);
    });

    it("恒定正速度：按 FP / 速度换算拍数", () => {
        const line = speedLine([ev(0, 2, 1, 1)]);
        const chart = line.chart;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        // y ∈ [10, 20] → 拍数 [10/120 秒, 20/120 秒] → beats = s * 2
        const range = line.computeTimeRange(0, tc, 10, 20);
        expect(range).toHaveLength(1);
        expect(range[0]![0]).toBeCloseTo(10 / 120 * 2, 6);
        expect(range[0]![1]).toBeCloseTo(20 / 120 * 2, 6);

        const far = line.computeTimeRange(0, tc, 200, 300);
        expect(far).toHaveLength(1);
        expect(far[0]![0]).toBeCloseTo(200 / 120 * 2, 6);
        expect(far[0]![1]).toBeCloseTo(300 / 120 * 2, 6);
        // 负方向打不到
        expect(line.computeTimeRange(0, tc, -20, -10)).toEqual([]);
        // 从段中间开始算：把当前 FP 也定位到 1 拍，结果整体后移 1 拍
        line.computeCurrentFloorPosition(1, tc);
        const mid = line.computeTimeRange(1, tc, 10, 20);
        expect(mid[0]![0]).toBeCloseTo(1 + 10 / 120 * 2, 6);
        expect(mid[0]![1]).toBeCloseTo(1 + 20 / 120 * 2, 6);
    });

    it("恒定负速度：向下走，符号与正速度相反", () => {
        const line = speedLine([ev(0, 2, -1, -1)]);
        const chart = line.chart;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        expect(line.computeTimeRange(0, tc, 10, 20)).toEqual([]);
        const range = line.computeTimeRange(0, tc, -150, -100);
        expect(range).toHaveLength(1);
        // 向下走：先经过 -100，再到 -150
        expect(range[0]![0]).toBeCloseTo(100 / 120 * 2, 6);
        expect(range[0]![1]).toBeCloseTo(150 / 120 * 2, 6);
        // 非单调（swinging）时同一段闭合后还要继续往后扫
        expect(line.computeTimeRange(0, tc, 0, 10)).toEqual([[0, 0]]);
    });

    it("恒定零速度：只有窗口盖住当前 FP 才给 [当前拍, Infinity]", () => {
        const line = speedLine([ev(0, 2, 0, 0)]);
        const chart = line.chart;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        expect(line.computeTimeRange(0, tc, 0, 10)).toEqual([[0, Infinity]]);
        expect(line.computeTimeRange(0, tc, 10, 20)).toEqual([]);
    });

    it("变速度 / 变号 / 负速度曲线：扫一遍返回结构完整", () => {
        const line = speedLine([
            ev(0, 2, 1, 1),
            ev(2, 4, 1, 3),
            ev(4, 6, 3, -1),
            ev(6, 8, -1, -1),
            ev(8, 10, -1, 1),
            ev(10, 12, 1, 1),
        ]);
        const chart = line.chart;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        for (const at of [0, 1, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
            for (const low of [-300, -100, -20, 0, 20, 80, 200, 400]) {
                const result = line.computeTimeRange(at, tc, low, low + 40);
                expect(Array.isArray(result)).toBe(true);
                for (const [from, to] of result) {
                    expect(Number.isFinite(from)).toBe(true);
                    expect(from).toBeLessThanOrEqual(to);
                }
            }
        }
    });

    it("单调序列命中区间后会提前返回（至多一段）", () => {
        const chart = makeChart([
            {
                Group: 0,
                Name: "speed",
                Texture: "line.png",
                eventLayers: [{
                    speedEvents: [ev(0, 2, 1, 1), ev(2, 4, 2, 2)],
                }],
            },
        ]);
        const line = chart.judgeLines[0]!;
        (line.speedSequence as any).monotonicity = Monotonicity.increasing;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        // startY<0 才不会直接命中「正方向窗口 → 空」的短路
        const result = line.computeTimeRange(0, tc, -10, 20);
        expect(result).toHaveLength(1);
        expect(result[0]![0]).toBeCloseTo(0, 6);
        expect(result[0]![1]).toBeCloseTo(20 / 120 * 2, 6);
        // 关掉提前返回（swinging）后一样能算
        (line.speedSequence as any).monotonicity = Monotonicity.swinging;
        expect(line.computeTimeRange(0, tc, -10, 20)[0]![0]).toBeCloseTo(result[0]![0], 6);
    });

    it("单调递减序列同样能命中并提前返回", () => {
        const chart = makeChart([
            {
                Group: 0,
                Name: "speed",
                Texture: "line.png",
                eventLayers: [{
                    speedEvents: [ev(0, 2, -1, -1), ev(2, 4, -1, -1)],
                }],
            },
        ]);
        const line = chart.judgeLines[0]!;
        (line.speedSequence as any).monotonicity = Monotonicity.decreasing;
        const tc = chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        const result = line.computeTimeRange(0, tc, -30, -10);
        expect(result.length).toBeLessThanOrEqual(1);
    });

    it("负速度下极低窗口：在尾节点段里算出区间", () => {
        const line = speedLine([ev(0, 2, -1, -1)]);
        const tc = line.chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        const result = line.computeTimeRange(0, tc, -300, -200);
        expect(result).toHaveLength(1);
        expect(result[0]![0]).toBeCloseTo(10 / 3, 5);
        expect(result[0]![1]).toBeCloseTo(5, 5);
    });

    it("速度降到 0：窗口卡在尾节点的位置时给 [尾节点拍, Infinity]", () => {
        const line = speedLine([ev(0, 2, 1, 0)]);
        const tc = line.chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        expect(line.computeTimeRange(0, tc, 60, 100)).toEqual([[2, Infinity]]);
    });

    it("单调递减 + 变号：第一段闭合后提前返回", () => {
        const line = speedLine([ev(0, 2, 1, -1)]);
        (line.speedSequence as any).monotonicity = Monotonicity.decreasing;
        const tc = line.chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        const result = line.computeTimeRange(0, tc, 10, 20);
        expect(result).toEqual([[0, 1]]);
    });

    it("单调递增 + 负到正变号：第二段闭合后提前返回", () => {
        const line = speedLine([ev(0, 2, -1, 1)]);
        (line.speedSequence as any).monotonicity = Monotonicity.increasing;
        const tc = line.chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        const result = line.computeTimeRange(0, tc, -50, -10);
        expect(result).toEqual([[0, 2]]);
    });

    it("单调递减 + 负速度：正常分支闭合后提前返回", () => {
        const line = speedLine([ev(0, 2, -1, -1)]);
        (line.speedSequence as any).monotonicity = Monotonicity.decreasing;
        const tc = line.chart.timeCalculator;
        line.computeCurrentFloorPosition(0, tc);

        expect(line.computeTimeRange(0, tc, 0, 10)).toEqual([[0, 0]]);
    });
});

/* ------------------------------------------------------------------ */
/* 旧版 KPA 解析（速度合并在事件层上 / 古老的音符列表结构）              */
/* ------------------------------------------------------------------ */

describe("JudgeLine / 旧版 KPA 解析", () => {
    const linearEv = { type: 0, easing: { type: 0, identifier: 1 } } as const;

    const kpa2Seq = (id: string, type: EventType, value: number = 1) => ({
        id, type,
        events: [{
            startTime: [0, 0, 1], endTime: [1, 0, 1], start: value, end: value,
            evaluator: linearEv, startLinkedMacro: [], endLinkedMacro: [],
        }],
        final: { start: value, startTime: [1, 0, 1], evaluator: linearEv, linkedMacro: [] },
    });

    const kpa1Seq = (id: string, type: EventType, value: number = 1) => ({
        id, type,
        events: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: value, end: value }],
        endValue: value,
    });

    const oldLine = (id: number, layers: any[], extra: any = {}) => ({
        id, group: 0, name: `line${id}`, texture: "line.png", cover: true,
        anchor: [0.5, 0.5], rotatesWithFather: false,
        eventLayers: layers, nnLists: {}, hnLists: {}, children: [],
        ...extra,
    });

    it("KPA2（version 200）：速度序列来自事件层的 speed —— 合并 / 注册 / 新建", () => {
        const chart = Chart.fromKPAJSON({
            version: 200, $schema: "", duration: 20, offset: 0,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            templateEasings: [], wrapperEasings: [], macroEvaluators: [],
            timeMacros: [], valueMacros: [], noteMacros: [],
            eventNodeSequences: [
                kpa2Seq("#0.0.alpha", EventType.alpha, 1),
                kpa2Seq("#0.0.speed", EventType.speed, 1),
                kpa2Seq("#0.1.alpha", EventType.alpha, 1),
                kpa2Seq("#0.1.speed", EventType.speed, 2),
                kpa2Seq("#1.0.alpha", EventType.alpha, 1),
                kpa2Seq("#1.0.speed", EventType.speed, 1.5),
                kpa2Seq("#2.0.alpha", EventType.alpha, 1),
            ],
            info: { level: "1", name: "old", charter: "", illustrator: "", composer: "" },
            ui: {}, videos: [], effects: [],
            orphanLines: [
                oldLine(0, [
                    { alpha: "#0.0.alpha", speed: "#0.0.speed" },
                    { alpha: "#0.1.alpha", speed: "#0.1.speed" },
                ]),
                oldLine(1, [{ alpha: "#1.0.alpha", speed: "#1.0.speed" }]),
                oldLine(2, [{ alpha: "#2.0.alpha" }]),
            ],
            judgeLineGroups: ["Default"],
        } as any);

        // 两层速度 → 合并
        expect(chart.judgeLines[0]!.speedSequence.id).toContain("_merged");
        // 单层速度 → 原样注册
        expect(chart.judgeLines[1]!.speedSequence.id).toBe("#1.speed");
        expect(chart.sequenceMap.get("#1.speed")).toBe(chart.judgeLines[1]!.speedSequence);
        // 没有速度 → 新建
        expect(chart.judgeLines[2]!.speedSequence.id).toBe("#2.speed");
    });

    it("KPA1（version 100）：旧结构解析 nnLists / hnLists", () => {
        const chart = Chart.fromKPAJSON({
            version: 100, duration: 20, offset: 0,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            envEasings: [],
            eventNodeSequences: [
                kpa1Seq("#0.0.alpha", EventType.alpha, 1),
                kpa1Seq("#0.0.speed", EventType.speed, 1),
            ],
            info: { level: "1", name: "old", charter: "", illustrator: "", composer: "" },
            ui: {},
            orphanLines: [oldLine(0, [{ alpha: "#0.0.alpha", speed: "#0.0.speed" }], {
                Name: "old line",
                Texture: "line.png",
                nnLists: {
                    "#1o0": {
                        speed: 1,
                        medianYOffset: 0,
                        noteNodes: [
                            {
                                startTime: [1, 0, 1],
                                notes: [
                                    rpeNote(NoteType.tap, [1, 0, 1]),
                                    rpeNote(NoteType.tap, [1, 0, 1], [1, 0, 1], { positionX: 0.2 }),
                                ],
                            },
                            { startTime: [2, 0, 1], notes: [rpeNote(NoteType.tap, [2, 0, 1])] },
                        ],
                    },
                },
                hnLists: {
                    "$1o0": {
                        speed: 1,
                        medianYOffset: 0,
                        noteNodes: [{
                            startTime: [1, 0, 1],
                            notes: [rpeNote(NoteType.hold, [1, 0, 1], [2, 0, 1])],
                        }],
                    },
                },
            })],
            judgeLineGroups: ["Default"],
        } as any);

        const line = chart.judgeLines[0]!;
        expect(line.name).toBe("old line");
        expect(line.nnLists.size).toBe(1);
        expect(line.hnLists.size).toBe(1);
        const nn = [...line.nnLists.values()][0]!;
        expect(nn.getNodeOf([1, 0, 1]).notes).toHaveLength(2);
        expect(nn.getNodeOf([2, 0, 1]).notes).toHaveLength(1);
        const hn = [...line.hnLists.values()][0]!;
        expect(hn.getNodeOf([1, 0, 1]).notes).toHaveLength(1);
    });
});

/* ------------------------------------------------------------------ */
/* dumpKPA / KPA 解析                                                   */
/* ------------------------------------------------------------------ */

const linear = { type: 0, easing: { type: 0, identifier: 1 } } as const;

const kpaSeq = (id: string, type: EventType, value: unknown = 0) => ({
    id,
    type,
    head: {
        value,
        // 文本求值器要带 interpretedAs（KPA 里由 dumpFor 写出）
        evaluator: type === EventType.text ? { ...linear, interpretedAs: 0 } : linear,
        linkedMacro: [],
    },
    pairs: [],
});

const kpaNote = (type: NoteType, start: TimeT, end: TimeT = start) => ({
    type,
    startTime: start,
    endTime: end,
    positionX: 0.5,
    above: 0,
    alpha: 255,
    isFake: 0,
    size: 1,
    speed: 1,
    yOffset: 0,
    visibleBeats: 999,
});

const kpa3Chart = (orphanLines: any[], sequences: any[]): ChartDataKPA3 => ({
    version: 300000,
    $schema: "",
    duration: 20,
    bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
    templateEasings: [],
    wrapperEasings: [],
    macroEvaluators: [],
    timeMacros: [],
    valueMacros: [],
    noteMacros: [],
    eventNodeSequences: sequences,
    info: { level: "1", name: "line", charter: "", illustrator: "", composer: "" },
    ui: {},
    offset: 0,
    videos: [],
    effects: [],
    orphanLines,
    judgeLineGroups: ["Default"],
} as unknown as ChartDataKPA3);

describe("JudgeLine / dumpKPA 与 KPA 解析", () => {
    const lineSequences = (id: number, prefix: string) => [
        kpaSeq(`#${id}.0.moveX`, EventType.moveX, 0),
        kpaSeq(`#${id}.0.moveY`, EventType.moveY, 0),
        kpaSeq(`#${id}.0.rotate`, EventType.rotate, 0),
        kpaSeq(`#${id}.0.alpha`, EventType.alpha, 255),
        kpaSeq(`#${id}.speed`, EventType.speed, 10),
        kpaSeq(`#${id}.ex.scaleX`, EventType.scaleX, 1),
        kpaSeq(`#${id}.ex.scaleY`, EventType.scaleY, 1),
        kpaSeq(`#${id}.ex.text`, EventType.text, prefix),
        kpaSeq(`#${id}.ex.color`, EventType.color, [255, 255, 255]),
    ];

    const lineData = (id: number, extra: any = {}) => ({
        id,
        group: 0,
        name: `line${id}`,
        texture: "line.png",
        cover: true,
        anchor: [0.5, 0.5],
        rotatesWithFather: false,
        eventLayers: [{
            moveX: `#${id}.0.moveX`,
            moveY: `#${id}.0.moveY`,
            rotate: `#${id}.0.rotate`,
            alpha: `#${id}.0.alpha`,
        }],
        speedEventNodeSeq: `#${id}.speed`,
        extended: {
            scaleXEvents: `#${id}.ex.scaleX`,
            scaleYEvents: `#${id}.ex.scaleY`,
            textEvents: `#${id}.ex.text`,
            colorEvents: `#${id}.ex.color`,
        },
        nnLists: {
            [`#1o0`]: {
                speed: 1,
                medianYOffset: 0,
                noteNodes: [{ startTime: [1, 0, 1], notes: [kpaNote(NoteType.tap, [1, 0, 1])] }],
            },
        },
        hnLists: {
            [`$1o0`]: {
                speed: 1,
                medianYOffset: 0,
                noteNodes: [{
                    startTime: [2, 0, 1],
                    notes: [kpaNote(NoteType.hold, [2, 0, 1], [3, 0, 1])],
                }],
            },
        },
        children: [],
        ...extra,
    });

    it("KPA3 谱面：解析父子判定线与列表，再导出不丢东西", () => {
        const child = lineData(1, { nnLists: {}, children: [] });
        const parent = lineData(0, { children: [child] });

        const chart = Chart.fromKPAJSON(kpa3Chart(
            [parent],
            [...lineSequences(0, "hi"), ...lineSequences(1, "kid")],
        ));

        expect(chart.judgeLines).toHaveLength(2);
        const parentLine = chart.judgeLines.find(l => l.id === 0)!;
        const childLine = chart.judgeLines.find(l => l.id === 1)!;
        expect(childLine.father).toBe(parentLine);
        expect(parentLine.children.has(childLine)).toBe(true);

        // 解析出来的内容
        expect(parentLine.nnLists.size).toBe(1);
        expect(parentLine.hnLists.size).toBe(1);
        expect(parentLine.extendedLayer.text?.getValueAt(0)).toBe("hi");
        expect([...(parentLine.extendedLayer.color!.getValueAt(0) as number[])]).toEqual([255, 255, 255]);

        // 导出
        const dumped = chart.dumpKPA();
        const dumpedParent = dumped.orphanLines.find(l => l.id === 0)!;
        expect(dumpedParent.children).toHaveLength(1);
        expect(dumpedParent.children[0]!.id).toBe(1);
        expect(Object.keys(dumpedParent.nnLists)).toHaveLength(1);
        expect(Object.keys(dumpedParent.hnLists)).toHaveLength(1);
        expect(dumpedParent.extended?.textEvents).toBe("#0.ex.text");
        expect(dumpedParent.extended?.colorEvents).toBe("#0.ex.color");
    });

    it("unwrap：序列不存在 / 类型不符时抛错", () => {
        const base = kpa3Chart([lineData(0)], lineSequences(0, "x"));
        // 缺序列
        const missing = kpa3Chart(
            [lineData(0)],
            lineSequences(0, "x").filter(s => s.id !== "#0.0.alpha"),
        );
        expect(() => Chart.fromKPAJSON(missing)).toThrow();

        // 类型不符：把 alpha 换成文本序列
        const wrongType = kpa3Chart(
            [lineData(0)],
            [...lineSequences(0, "x").filter(s => s.id !== "#0.0.alpha"),
                kpaSeq("#0.0.alpha", EventType.alpha, "not a number" as any)],
        );
        expect(() => Chart.fromKPAJSON(wrongType)).toThrow();
        expect(base.version).toBe(300000);
    });
});
