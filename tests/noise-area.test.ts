/// <reference types="bun" />
import { describe, expect, it } from "bun:test";

import {
    AnimatedBitmapEvaluator,
    BezierEasing,
    Chart,
    EasingType,
    NoiseArea,
    NoiseAreaShapeType,
    NoiseAreaState,
    NoiseShapeEvaluator,
    NormalEasing,
    PathExpressionEvaluator,
    RPEChartCompiler,
    RectEasedEvaluator,
    SegmentedEasing,
    VERSION,
    base64ToBytes,
    bytesToBase64,
    compileNoiseAreasToRPE,
    composeNoiseAreasAt,
    easingDataFromRPEEvent,
    easingFromData,
    easingToRPEFields,
    encodeBitmapBits,
    fixedEasing,
    invertCoverageHit,
    linearEasing,
    noiseAreaCanvasToViewport,
    normalizeReadyFlash,
    rpeEasingArray,
    type BlockAreaDataRPE,
    type ChartDataRPE,
    type NoiseAreaDataKPA3,
    type TimeT,
} from "../src";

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

const rectData = (extra: Record<string, unknown> = {}) => ({
    type: NoiseAreaShapeType.rect as const,
    x: 0,
    y: 0,
    width: 200,
    height: 100,
    rotation: 0,
    ...extra,
});

const areaData = (extra: Record<string, unknown> = {}): NoiseAreaDataKPA3 => ({
    name: "n",
    editorPositionX: 0,
    shape: rectData(),
    invert: false,
    fillRule: "nonzero",
    appearTime: [0, 0, 1],
    disappearTime: [4, 0, 1],
    activeIntervals: [],
    ...extra,
} as NoiseAreaDataKPA3);

describe("噪域基础工具", () => {
    it("base64 编解码往返", () => {
        expect(bytesToBase64(new Uint8Array([0, 1, 2]))).toBe("AAEC");
        expect(bytesToBase64(new Uint8Array([255, 255]))).toBe("//8=");
        expect(bytesToBase64(new Uint8Array())).toBe("");

        const bytes = new Uint8Array(300);
        for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37) & 0xff;
        expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    });

    it("base64 解码忽略空白与非法字符", () => {
        expect(base64ToBytes(" A A E\n C ")).toEqual(new Uint8Array([0, 1, 2]));
        expect(base64ToBytes("AA!EC==")).toEqual(new Uint8Array([0, 1, 2]));
        expect(base64ToBytes("")).toEqual(new Uint8Array());
    });

    it("readyFlash 归一化", () => {
        expect(normalizeReadyFlash(true)).toBe(0.5);
        expect(normalizeReadyFlash(false)).toBe(0);
        expect(normalizeReadyFlash(0.12345)).toBe(0.123);
        expect(normalizeReadyFlash(-1)).toBe(0);
        expect(normalizeReadyFlash(undefined)).toBe(0.5);
        expect(normalizeReadyFlash(Number.NaN)).toBe(0.5);
        expect(normalizeReadyFlash("x")).toBe(0.5);
    });

    it("画布坐标映射到视口", () => {
        expect(noiseAreaCanvasToViewport(1350, 900, 2)).toEqual([2, 1]);
        expect(noiseAreaCanvasToViewport(675, 450, 1.5)).toEqual([1, 2 / 3]);
    });

    it("反转覆盖命中判定", () => {
        expect(invertCoverageHit(0, false)).toBe(false);
        expect(invertCoverageHit(1, false)).toBe(true);
        expect(invertCoverageHit(2, false)).toBe(false);
        expect(invertCoverageHit(3, false)).toBe(true);
        expect(invertCoverageHit(1, true)).toBe(true);
        expect(invertCoverageHit(2, true)).toBe(false);
        expect(invertCoverageHit(3, true)).toBe(false);
    });
});

describe("噪域缓动转换", () => {
    it("easingFromData 无 chart 时按类型构造", () => {
        expect(easingFromData(undefined)).toBe(linearEasing);
        expect(easingFromData({ type: EasingType.normal, identifier: 2 })).toBe(rpeEasingArray[2]!);
        expect(easingFromData({ type: EasingType.normal, identifier: 999 })).toBe(linearEasing);
        const bezier = easingFromData({ type: EasingType.bezier, bezier: [0.1, 0.2, 0.3, 0.4] });
        expect(bezier).toBeInstanceOf(BezierEasing);
        expect(bezier.getValue(0)).toBe(0);
        expect(bezier.getValue(1)).toBe(1);
        const segmented = easingFromData({
            type: EasingType.segmented,
            left: 0.25,
            right: 0.75,
            inner: { type: EasingType.normal, identifier: 1 },
        });
        expect(segmented).toBeInstanceOf(SegmentedEasing);
        expect(segmented.getValue(0)).toBe(0);
        expect(segmented.getValue(0.5)).toBeCloseTo(0.5);
        expect(segmented.getValue(1)).toBe(1);
        expect(easingFromData({ type: EasingType.template, identifier: "x" })).toBe(linearEasing);
        expect(easingFromData({ type: EasingType.wrapper, identifier: "x" })).toBe(linearEasing);
    });

    it("easingFromData 有 chart 时走 chart.createEasingFromData 并在失败时退回线性", () => {
        const chart = Chart.fromKPAJSON(baseKPA());
        expect(easingFromData({ type: EasingType.normal, identifier: 4 }, chart)).toBe(rpeEasingArray[4]!);
        // 模板不存在，createEasingFromData 会抛错，应当退回线性
        expect(easingFromData({ type: EasingType.template, identifier: "missing" }, chart)).toBe(linearEasing);
    });

    it("easingDataFromRPEEvent 处理贝塞尔 / 分段 / 普通", () => {
        const base = {
            startTime: [0, 0, 1] as TimeT,
            endTime: [1, 0, 1] as TimeT,
            start: 0,
            end: 1,
        };
        expect(easingDataFromRPEEvent({ ...base, bezier: 1, bezierPoints: [0.1, 0.2, 0.3, 0.4] }))
            .toEqual({ type: EasingType.bezier, bezier: [0.1, 0.2, 0.3, 0.4] });
        // bezier 标志为 0 但 bezierPoints 非零也按贝塞尔处理
        expect(easingDataFromRPEEvent({ ...base, bezier: 0, bezierPoints: [0, 0.1, 1, 1] }))
            .toEqual({ type: EasingType.bezier, bezier: [0, 0.1, 1, 1] });
        // bezier=1 但缺 bezierPoints → 全 0
        expect(easingDataFromRPEEvent({ ...base, bezier: 1 }))
            .toEqual({ type: EasingType.bezier, bezier: [0, 0, 0, 0] });
        // 普通缓动缺省 1
        expect(easingDataFromRPEEvent(base)).toEqual({ type: EasingType.normal, identifier: 1 });
        // 越界缓动号退回 1
        expect(easingDataFromRPEEvent({ ...base, easingType: 99 }))
            .toEqual({ type: EasingType.normal, identifier: 1 });
        // 非默认左右裁切 → 分段
        expect(easingDataFromRPEEvent({ ...base, easingType: 2, easingLeft: 0.2, easingRight: 0.8 }))
            .toEqual({
                type: EasingType.segmented,
                left: 0.2,
                right: 0.8,
                inner: { type: EasingType.normal, identifier: 2 },
            });
        // left >= right 不构成分段
        expect(easingDataFromRPEEvent({ ...base, easingType: 2, easingLeft: 0.8, easingRight: 0.2 }))
            .toEqual({ type: EasingType.normal, identifier: 2 });
        // 非数字裁切值忽略
        expect(easingDataFromRPEEvent({ ...base, easingType: 2, easingLeft: Number.NaN, easingRight: 0.5 }))
            .toEqual({ type: EasingType.normal, identifier: 2 });
    });

    it("easingToRPEFields 只接受普通 / 贝塞尔 / 分段普通", () => {
        expect(easingToRPEFields(new BezierEasing([0.1, 0.2], [0.3, 0.4]))).toEqual({
            easingType: 1,
            easingLeft: 0,
            easingRight: 1,
            bezier: 1,
            bezierPoints: [0.1, 0.2, 0.3, 0.4],
        });
        expect(easingToRPEFields(linearEasing)).toEqual({
            easingType: 1,
            easingLeft: 0,
            easingRight: 1,
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
        });
        expect(easingToRPEFields(fixedEasing)?.easingType).toBe(0);
        expect(easingToRPEFields(new SegmentedEasing(linearEasing, 0.2, 0.8))).toEqual({
            easingType: 1,
            easingLeft: 0.2,
            easingRight: 0.8,
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
        });
        // 内层不是普通缓动 → 需要线性化
        expect(easingToRPEFields(new SegmentedEasing(new BezierEasing([0, 0], [1, 1]), 0, 1))).toBeNull();
        // 没有 rpeId 的普通缓动 → 需要线性化
        expect(easingToRPEFields(new NormalEasing(x => x))).toBeNull();
    });
});

describe("矩形缓动求值器", () => {
    it("无轨道时返回基础值", () => {
        const shape = new RectEasedEvaluator(rectData({ x: 10, y: 20, width: 30, height: 40, rotation: 45 }));
        expect(shape.type).toBe(NoiseAreaShapeType.rect);
        expect(shape.eval(0)).toEqual({ kind: "rect", x: 10, y: 20, width: 30, height: 40, rotation: 45 });
        expect(shape.dump()).toEqual(rectData({ x: 10, y: 20, width: 30, height: 40, rotation: 45 }));
    });

    it("轨道事件按拍数求值、首尾外保持、支持缓动覆盖与排序", () => {
        const shape = new RectEasedEvaluator(rectData({
            x: 0,
            y: 0,
            width: 100,
            height: 50,
            rotation: 0,
            easing: { type: EasingType.normal, identifier: 1 },
            tracks: {
                x: {
                    events: [
                        // 故意乱序
                        { startTime: [4, 0, 1], endTime: [6, 0, 1], start: 200, end: 300 },
                        { startTime: [2, 0, 1], endTime: [4, 0, 1], start: 100, end: 200 },
                    ],
                },
                y: {
                    easing: { type: EasingType.normal, identifier: 3 }, // easeInSine
                    events: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 100 }],
                },
                width: {
                    events: [{
                        startTime: [0, 0, 1],
                        endTime: [2, 0, 1],
                        start: 100,
                        end: 200,
                        easing: { type: EasingType.normal, identifier: 1 },
                    }],
                },
                height: {
                    events: [{ startTime: [1, 0, 1], endTime: [1, 0, 1], start: 10, end: 20 }],
                },
                rotation: {
                    events: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 90 }],
                },
            },
        }));

        // 第一条 x 事件之前 → 首事件的 start
        expect(shape.eval(0).x).toBe(100);
        // 2~4 拍线性 100 → 200
        expect(shape.eval(3).x).toBeCloseTo(150);
        // 4~6 拍
        expect(shape.eval(5).x).toBeCloseTo(250);
        // 最后事件之后 → end
        expect(shape.eval(10).x).toBe(300);
        // 轨道默认缓动 easeInSine
        expect(shape.eval(1).y).toBeCloseTo(100 * (1 - Math.sin(Math.PI / 4)));
        // 零长度事件直接返回 end
        expect(shape.eval(1).height).toBe(20);
        expect(shape.eval(0).height).toBe(10);
        expect(shape.eval(0.5).rotation).toBeCloseTo(45);
    });

    it("dump 复制缓动与轨道，且不泄漏内部引用", () => {
        const data = rectData({
            easing: { type: EasingType.bezier, bezier: [0, 0, 1, 1] as [number, number, number, number] },
            tracks: {
                x: {
                    easing: { type: EasingType.segmented, left: 0, right: 1, inner: { type: EasingType.normal, identifier: 1 } },
                    events: [{
                        startTime: [0, 0, 1],
                        endTime: [1, 0, 1],
                        start: 0,
                        end: 1,
                        easing: { type: EasingType.normal, identifier: 2 },
                    }],
                },
            },
        });
        const shape = new RectEasedEvaluator(data);
        const dumped = shape.dump();
        expect(dumped.easing).toEqual({ type: EasingType.bezier, bezier: [0, 0, 1, 1] });
        expect(dumped.tracks?.x?.easing).toEqual({
            type: EasingType.segmented,
            left: 0,
            right: 1,
            inner: { type: EasingType.normal, identifier: 1 },
        });
        expect(dumped.tracks?.x?.events[0]?.easing).toEqual({ type: EasingType.normal, identifier: 2 });
        // 修改 dump 结果不影响原始数据
        (dumped.easing as { bezier: number[] }).bezier[0] = 9;
        dumped.tracks!.x!.events[0]!.startTime[0] = 9;
        expect(data.easing?.type === EasingType.bezier && data.easing.bezier[0]).toBe(0);
        expect(data.tracks!.x!.events[0]!.startTime[0]).toBe(0);
    });

    it("空轨道对象 dump 时不输出 tracks", () => {
        const shape = new RectEasedEvaluator(rectData({ tracks: {} }));
        expect(shape.dump().tracks).toBeUndefined();
    });
});

describe("路径表达式求值器", () => {
    it("按拍求值表达式并返回 path 字符串", () => {
        const shape = new PathExpressionEvaluator({
            type: NoiseAreaShapeType.path,
            jsExpr: "`M ${t * 10} 0 L 0 10 Z`",
            fillRule: "evenodd",
        });
        expect(shape.type).toBe(NoiseAreaShapeType.path);
        expect(shape.eval(2)).toEqual({ kind: "path", d: "M 20 0 L 0 10 Z", fillRule: "evenodd" });
        expect(shape.dump()).toEqual({
            type: NoiseAreaShapeType.path,
            jsExpr: "`M ${t * 10} 0 L 0 10 Z`",
            fillRule: "evenodd",
        });
    });

    it("表达式返回非字符串时转成字符串，缺省 fillRule 为 nonzero", () => {
        const shape = new PathExpressionEvaluator({
            type: NoiseAreaShapeType.path,
            jsExpr: "t > 0 ? 'M0 0' : null",
        });
        expect(shape.eval(0)).toEqual({ kind: "path", d: "", fillRule: "nonzero" });
        expect(shape.eval(1)).toEqual({ kind: "path", d: "M0 0", fillRule: "nonzero" });
        expect(shape.dump()).toEqual({ type: NoiseAreaShapeType.path, jsExpr: "t > 0 ? 'M0 0' : null" });
    });
});

describe("1-bit 动图求值器", () => {
    const bits = (w: number, h: number, pixels: number[]) => encodeBitmapBits(w, h, pixels);

    it("按帧时长与循环方式选择帧", () => {
        const frame = (value: number, duration: number) => ({
            duration,
            bits: bits(2, 1, [value, value]),
            width: 2,
            height: 1,
        });
        const shape = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 2,
            canvasHeight: 1,
            frames: [frame(1, 1), frame(0, 2)],
        });
        expect(shape.type).toBe(NoiseAreaShapeType.bitmap);
        expect(shape.eval(0).frameIndex).toBe(0);
        expect(shape.eval(0.99).frameIndex).toBe(0);
        expect(shape.eval(1).frameIndex).toBe(1);
        // 不循环：停在最后一帧
        expect(shape.eval(99).frameIndex).toBe(1);
        expect(shape.eval(0).pixels).toEqual(new Uint8Array([1, 1]));
        expect(shape.eval(2).pixels).toEqual(new Uint8Array([0, 0]));
        // 负时间夹到 0
        expect(shape.eval(-5).frameIndex).toBe(0);

        const looping = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 2,
            canvasHeight: 1,
            loop: true,
            frames: [frame(1, 1), frame(0, 2)],
        });
        expect(looping.eval(3).frameIndex).toBe(0);
        expect(looping.eval(4).frameIndex).toBe(1);
        expect(looping.eval(-1).frameIndex).toBe(1);
    });

    it("空帧与零时长", () => {
        const empty = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 3,
            canvasHeight: 2,
            frames: [],
        });
        const evalEmpty = empty.eval(1);
        expect(evalEmpty.frameIndex).toBe(-1);
        expect(evalEmpty.pixels).toEqual(new Uint8Array(6));
        expect(evalEmpty.drawX).toBe(0);
        expect(evalEmpty.drawY).toBe(0);
        expect(evalEmpty.drawWidth).toBe(1350);
        expect(evalEmpty.drawHeight).toBe(900);

        const zero = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 1,
            canvasHeight: 1,
            frames: [{ duration: 0, bits: bits(1, 1, [1]), width: 1, height: 1 }],
        });
        expect(zero.eval(5).frameIndex).toBe(0);
        expect(zero.eval(5).pixels).toEqual(new Uint8Array([1]));
    });

    it("disposal 2 清空本帧区域、disposal 3 恢复到上一帧", () => {
        const frame = (
            x: number,
            y: number,
            w: number,
            h: number,
            pixels: number[],
            disposal: 0 | 1 | 2 | 3,
        ) => ({
            duration: 1,
            bits: bits(w, h, pixels),
            width: w,
            height: h,
            x,
            y,
            disposal,
        });
        // 画布 2x2：第 0 帧盖 (0,0)-(1,1) 后清空；第 1 帧盖 (1,1)
        const shape = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 2,
            canvasHeight: 2,
            frames: [
                frame(0, 0, 2, 2, [1, 1, 1, 1], 2),
                frame(1, 1, 1, 1, [1], 0),
            ],
        });
        expect(shape.eval(0).pixels).toEqual(new Uint8Array([0, 0, 0, 0]));
        expect(shape.eval(1).pixels).toEqual(new Uint8Array([0, 0, 0, 1]));

        // disposal 3：恢复上一帧（自身不保留）
        const restore = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 2,
            canvasHeight: 1,
            frames: [
                frame(0, 0, 1, 1, [1], 0),
                frame(1, 0, 1, 1, [1], 3),
            ],
        });
        expect(restore.eval(1).pixels).toEqual(new Uint8Array([1, 0]));

        // 越界帧被裁掉
        const clipped = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 2,
            canvasHeight: 2,
            frames: [frame(-1, -1, 3, 3, [1, 1, 1, 1, 1, 1, 1, 1, 1], 0)],
        });
        expect(clipped.eval(0).pixels).toEqual(new Uint8Array([1, 1, 1, 1]));
    });

    it("dump 保留可选字段并复制帧", () => {
        const data = {
            type: NoiseAreaShapeType.bitmap as const,
            canvasWidth: 2,
            canvasHeight: 1,
            frames: [{ duration: 1, bits: bits(2, 1, [1, 0]), width: 2, height: 1, x: 0, y: 0, disposal: 0 as const }],
            loop: true,
            fillRule: "evenodd" as const,
            drawX: 1,
            drawY: 2,
            drawWidth: 3,
            drawHeight: 4,
        };
        const shape = new AnimatedBitmapEvaluator(data);
        const dumped = shape.dump();
        expect(dumped).toEqual(data);
        dumped.frames[0]!.duration = 99;
        expect(data.frames[0]!.duration).toBe(1);

        const minimal = new AnimatedBitmapEvaluator({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 1,
            canvasHeight: 1,
            frames: [],
        });
        expect(minimal.dump()).toEqual({
            type: NoiseAreaShapeType.bitmap,
            canvasWidth: 1,
            canvasHeight: 1,
            frames: [],
        });
    });
});

describe("形状求值器工厂", () => {
    it("按类型构造，未知或非法输入退回空矩形并报警", () => {
        const rect = NoiseShapeEvaluator.fromKPAJSON(rectData(), undefined, "p");
        expect(rect).toBeInstanceOf(RectEasedEvaluator);
        const path = NoiseShapeEvaluator.fromKPAJSON(
            { type: NoiseAreaShapeType.path, jsExpr: "'M0 0'" },
            undefined,
            "p",
        );
        expect(path).toBeInstanceOf(PathExpressionEvaluator);
        const bitmap = NoiseShapeEvaluator.fromKPAJSON(
            { type: NoiseAreaShapeType.bitmap, canvasWidth: 1, canvasHeight: 1, frames: [] },
            undefined,
            "p",
        );
        expect(bitmap).toBeInstanceOf(AnimatedBitmapEvaluator);

        const warnings1 = captureWarnings(() => {
            const shape = NoiseShapeEvaluator.fromKPAJSON(null as never, undefined, "p");
            expect(shape).toBeInstanceOf(RectEasedEvaluator);
            expect(shape.eval(0)).toEqual({ kind: "rect", x: 0, y: 0, width: 0, height: 0, rotation: 0 });
        });
        expect(warnings1.length).toBe(1);

        const warnings2 = captureWarnings(() => {
            const shape = NoiseShapeEvaluator.fromKPAJSON({ type: 99 } as never, undefined, "p");
            expect(shape).toBeInstanceOf(RectEasedEvaluator);
        });
        expect(warnings2.length).toBe(1);
    });
});

describe("噪域状态与生命周期", () => {
    const make = (extra: Record<string, unknown> = {}, chart?: Chart) => new NoiseArea({
        shape: new RectEasedEvaluator(rectData()),
        appearTime: [2, 0, 1],
        disappearTime: [10, 0, 1],
        activeIntervals: [
            { startTime: [4, 0, 1], endTime: [6, 0, 1], readyFlash: 0.5 },
            { startTime: [8, 0, 1], endTime: [12, 0, 1], readyFlash: 0 },
        ],
        chart,
        ...extra,
    } as never);

    it("生命周期左闭右开", () => {
        const area = make();
        expect(area.getLifeBeats()).toEqual([2, 10]);
        expect(area.isVisibleAt(1.999)).toBe(false);
        expect(area.isVisibleAt(2)).toBe(true);
        expect(area.isVisibleAt(9.999)).toBe(true);
        expect(area.isVisibleAt(10)).toBe(false);
        expect(area.getStateAt(0)).toBeNull();
    });

    it("无 chart 时 readyFlash 按 2 拍/秒 换算，并裁切到生命周期", () => {
        const area = make();
        // 第一段激活 4~6，readyFlash 0.5s = 1 拍 → ready 3~4
        expect(area.getStateAt(2)).toBe(NoiseAreaState.disabled);
        expect(area.getStateAt(2.9)).toBe(NoiseAreaState.disabled);
        expect(area.getStateAt(3)).toBe(NoiseAreaState.ready);
        expect(area.isReadyAt(3)).toBe(true);
        expect(area.getStateAt(3.999)).toBe(NoiseAreaState.ready);
        expect(area.getStateAt(4)).toBe(NoiseAreaState.active);
        expect(area.isActiveAt(4)).toBe(true);
        expect(area.getStateAt(5.999)).toBe(NoiseAreaState.active);
        expect(area.getStateAt(6)).toBe(NoiseAreaState.disabled);
        // 第二段激活 8~12，被生命周期裁到 8~10，readyFlash=0 → 没有 ready
        expect(area.getStateAt(7.5)).toBe(NoiseAreaState.disabled);
        expect(area.getStateAt(8)).toBe(NoiseAreaState.active);
        expect(area.getStateAt(9.9)).toBe(NoiseAreaState.active);
    });

    it("有 chart 时 readyFlash 按秒换算（BPM 120：0.5s = 1 拍）", () => {
        const chart = Chart.fromKPAJSON(baseKPA());
        const area = make({}, chart);
        expect(area.getStateAt(2.5)).toBe(NoiseAreaState.disabled);
        expect(area.getStateAt(3)).toBe(NoiseAreaState.ready);
        expect(area.getStateAt(4)).toBe(NoiseAreaState.active);
    });

    it("ready 起点早于生命周期时裁到生命周期开头；无效区间被忽略", () => {
        const area = make({
            appearTime: [5, 0, 1],
            activeIntervals: [
                { startTime: [6, 0, 1], endTime: [7, 0, 1], readyFlash: 2 },
                { startTime: [7, 0, 1], endTime: [7, 0, 1], readyFlash: 0 },
            ],
        });
        // 预警起点 6 - 4 = 2 早于生命周期，裁到 5
        expect(area.getStateAt(5)).toBe(NoiseAreaState.ready);
        expect(area.getStateAt(5.999)).toBe(NoiseAreaState.ready);
        expect(area.getStateAt(6)).toBe(NoiseAreaState.active);
        expect(area.getStateAt(7)).toBe(NoiseAreaState.disabled);

        // 生命周期长度 <= 0
        const empty = make({ appearTime: [5, 0, 1], disappearTime: [5, 0, 1] });
        expect(empty.getStateAt(5)).toBeNull();
    });

    it("evalShape 委托给形状求值器", () => {
        const area = make();
        expect(area.evalShape(0)).toEqual({ kind: "rect", x: 0, y: 0, width: 200, height: 100, rotation: 0 });
    });

    it("dumpKPA / fromKPAJSON 往返", () => {
        const area = new NoiseArea({
            id: "id1",
            name: "名字",
            editorPositionX: 12,
            shape: new RectEasedEvaluator(rectData({ x: 1, y: 2 })),
            invert: true,
            fillRule: "evenodd",
            appearTime: [1, 1, 2],
            disappearTime: [4, 0, 1],
            activeIntervals: [{ startTime: [2, 0, 1], endTime: [3, 0, 1], readyFlash: 0.25 }],
        });
        const dumped = area.dumpKPA();
        expect(dumped).toEqual({
            id: "id1",
            name: "名字",
            editorPositionX: 12,
            shape: rectData({ x: 1, y: 2 }),
            invert: true,
            fillRule: "evenodd",
            appearTime: [1, 1, 2],
            disappearTime: [4, 0, 1],
            activeIntervals: [{ startTime: [2, 0, 1], endTime: [3, 0, 1], readyFlash: 0.25 }],
        });
        // 时间元组保持原样（[1, 1, 2] 本身已是合法真分数）
        expect(dumped.appearTime).toEqual([1, 1, 2]);
        expect(area.appearTime).toEqual([1, 1, 2]);

        const restored = NoiseArea.fromKPAJSON(dumped, undefined, "noiseAreas[0]")!;
        expect(restored.dumpKPA()).toEqual(dumped);
    });

    it("fromKPAJSON 对非法字段报警并退回默认值", () => {
        const warnings: string[] = [];
        let area: NoiseArea | null = null;
        warnings.push(...captureWarnings(() => {
            area = NoiseArea.fromKPAJSON(null as never, undefined, "p");
        }));
        expect(area).toBeNull();
        expect(warnings.length).toBe(1);

        const warnings2 = captureWarnings(() => {
            area = NoiseArea.fromKPAJSON({
                shape: rectData(),
                appearTime: "bad" as never,
                disappearTime: "bad" as never,
                activeIntervals: "bad" as never,
            } as never, undefined, "p");
        });
        expect(area).not.toBeNull();
        expect(area!.appearTime).toEqual([0, 0, 1]);
        expect(area!.disappearTime).toEqual([0, 0, 1]);
        expect(area!.activeIntervals).toEqual([]);
        expect(warnings2.length).toBe(3);

        const warnings3 = captureWarnings(() => {
            area = NoiseArea.fromKPAJSON({
                shape: rectData(),
                appearTime: [0, 0, 1],
                disappearTime: [1, 0, 1],
                activeIntervals: [
                    null as never,
                    { startTime: "bad" as never, endTime: [1, 0, 1], readyFlash: true },
                ],
            } as never, undefined, "p");
        });
        expect(area!.activeIntervals).toEqual([
            { startTime: [0, 0, 1], endTime: [1, 0, 1], readyFlash: 0.5 },
        ]);
        expect(warnings3.length).toBe(2);
    });

    it("fromKPAJSON 保留缺省 id / name / editorPositionX", () => {
        const area = NoiseArea.fromKPAJSON({
            shape: rectData(),
            appearTime: [0, 0, 1],
            disappearTime: [1, 0, 1],
        } as never, undefined, "p")!;
        expect(area.id).toBe("");
        expect(area.name).toBe("");
        expect(area.editorPositionX).toBe(0);
        expect(area.invert).toBe(false);
        expect(area.fillRule).toBe("nonzero");
        expect(area.activeIntervals).toEqual([]);
        // 缺省 dump 不写空 id
        expect(area.dumpKPA().id).toBeUndefined();
    });
});

describe("RPE 噪域导入导出", () => {
    const rpeArea = (extra: Record<string, unknown> = {}): BlockAreaDataRPE => ({
        bottomLeft: [-100, -50],
        topRight: [100, 50],
        appearTime: [0, 0, 1],
        disappearTime: [4, 0, 1],
        activeIntervals: [{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: true }],
        isInvert: false,
        Name: "area",
        editorPositionX: 7,
        ...extra,
    });

    const chart = () => Chart.fromRPEJSON({
        META: { name: "t", level: "1", offset: 0, charter: "c", composer: "m", illustration: "i" },
        BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
        judgeLineGroup: ["Default"],
        judgeLineList: [],
    } as unknown as ChartDataRPE, 10);

    it("导入 Next 模式矩形并转换轨道", () => {
        const area = NoiseArea.fromRPEJSON(rpeArea({
            moveXEvents: [
                { startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 100 },
                { startTime: [2, 0, 1], endTime: [4, 0, 1], start: 100, end: 0 },
            ],
            moveYEvents: [{ startTime: [0, 0, 1], endTime: [4, 0, 1], start: 0, end: 50 }],
            rotateEvents: [{ startTime: [0, 0, 1], endTime: [4, 0, 1], start: 0, end: 90, easingType: 2 }],
            scaleXEvents: [{ startTime: [0, 0, 1], endTime: [4, 0, 1], start: 0.5, end: 1.5 }],
            scaleYEvents: [{ startTime: [0, 0, 1], endTime: [4, 0, 1], start: 1, end: 2 }],
        }), 0, chart())!;
        expect(area).not.toBeNull();
        expect(area.id).toBe("#noise.0");
        expect(area.name).toBe("area");
        expect(area.editorPositionX).toBe(7);
        expect(area.invert).toBe(false);
        expect(area.activeIntervals).toEqual([{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: 0.5 }]);
        expect(area.getLifeBeats()).toEqual([0, 4]);

        const shape = area.shape as RectEasedEvaluator;
        expect(shape).toBeInstanceOf(RectEasedEvaluator);
        const base = shape.eval(0);
        expect(base.x).toBe(0);
        expect(base.y).toBe(0);
        // scaleX / scaleY 事件在 0 拍时是 0.5 / 1
        expect(base.width).toBe(100);
        expect(base.height).toBe(100);
        expect(base.rotation).toBe(0);

        // 2 拍：x=100，scaleX=1 → width 200；scaleY=1.5 → height 150
        const mid = shape.eval(2);
        expect(mid.x).toBe(100);
        expect(mid.y).toBe(25);
        expect(mid.width).toBeCloseTo(200);
        expect(mid.height).toBeCloseTo(150);
        // rotate 用 easeOutSine(2)：0.5 → 1
        expect(mid.rotation).toBeCloseTo(90 * Math.sin(Math.PI / 4));
        // 4 拍：x=0，scaleX=1.5 → 300，scaleY=2 → 200
        const end = shape.eval(4);
        expect(end.x).toBe(0);
        expect(end.y).toBe(50);
        expect(end.width).toBe(300);
        expect(end.height).toBe(200);
        expect(end.rotation).toBeCloseTo(90);

        const dumped = area.dumpRPE()!;
        expect(dumped.bottomLeft).toEqual({ x: -100, y: -50 });
        expect(dumped.topRight).toEqual({ x: 100, y: 50 });
        expect(dumped.moveXEvents).toHaveLength(2);
        expect(dumped.scaleXEvents?.[0]?.start).toBeCloseTo(0.5);
        expect(dumped.scaleXEvents?.[0]?.end).toBeCloseTo(1.5);
        expect(dumped.Name).toBe("area");
        expect(dumped.editorPositionX).toBe(7);
    });

    it("缺省消失时间取有效拍数，缺省出现时间取 0", () => {
        const area = NoiseArea.fromRPEJSON({
            bottomLeft: [0, 0],
            topRight: [10, 10],
        }, 0, chart())!;
        expect(area.appearTime).toEqual([0, 0, 1]);
        expect(area.disappearTime).toEqual([20, 0, 1]);
        expect(area.activeIntervals).toEqual([]);
    });

    it("区分原生 BlockAreaList / 未知格式 / 字段冲突并报警", () => {
        let area: NoiseArea | null = null;
        const w1 = captureWarnings(() => { area = NoiseArea.fromRPEJSON(null as never, 0, chart()); });
        expect(area).toBeNull();
        expect(w1.length).toBe(1);

        const w2 = captureWarnings(() => {
            area = NoiseArea.fromRPEJSON(rpeArea({
                bottomLeft: undefined,
                topRight: undefined,
                bottomLeftPercentage: [0, 0],
                topRightPercentage: [1, 1],
                enableTime: 0,
                disableTime: 1,
            }), 0, chart());
        });
        expect(area).toBeNull();
        expect(w2[0]).toContain("blockAreaList[0]");

        const w3 = captureWarnings(() => {
            area = NoiseArea.fromRPEJSON(rpeArea({
                bottomLeftPercentage: [0, 0],
                isSubtract: true,
            }), 0, chart());
        });
        expect(area).toBeNull();
        expect(w3[0]).toContain("blockAreaList[0]");

        const w4 = captureWarnings(() => {
            area = NoiseArea.fromRPEJSON(rpeArea({ bottomLeft: [1] as never }), 0, chart());
        });
        expect(area).toBeNull();
        expect(w4[0]).toContain("blockAreaList[0]");

        const w5 = captureWarnings(() => {
            area = NoiseArea.fromRPEJSON(rpeArea({ bottomLeft: [0, "x"] as never }), 0, chart());
        });
        expect(area).toBeNull();
        expect(w5.length).toBe(1);

        const w6 = captureWarnings(() => {
            area = NoiseArea.fromRPEJSON(rpeArea({ bottomLeft: { x: 1 } as never }), 0, chart());
        });
        expect(area).toBeNull();
        expect(w6.length).toBe(1);
    });

    it("rpe-next 实际写的 {x, y} 对象角点也能解析", () => {
        const area = NoiseArea.fromRPEJSON({
            Name: "obj",
            layerId: "helix-main",
            bottomLeft: { x: -12.9, y: -19.2 },
            topRight: { x: 12.9, y: 19.2 },
            appearTime: [302, 0, 1],
            disappearTime: [306, 0, 1],
            isInvert: false,
            activeIntervals: [{ startTime: [302, 0, 1], endTime: [306, 0, 1], readyFlash: 0 }],
            moveXEvents: [{ startTime: [302, 0, 1], endTime: [303, 0, 1], start: 0, end: 10 }],
        } as never, 0, chart())!;
        expect(area).not.toBeNull();
        expect(area.name).toBe("obj");
        const shape = area.shape as RectEasedEvaluator;
        const at0 = shape.eval(0);
        expect(at0.x).toBe(0);
        expect(at0.y).toBe(0);
        expect(at0.width).toBeCloseTo(25.8);
        expect(at0.height).toBeCloseTo(38.4);
        expect(shape.eval(302.5).x).toBeCloseTo(5);
        // 导出统一写对象，往返一致
        const dumped = area.dumpRPE()!;
        expect(dumped.bottomLeft).toEqual({ x: -12.9, y: -19.2 });
        expect(dumped.topRight).toEqual({ x: 12.9, y: 19.2 });
        const again = NoiseArea.fromRPEJSON(dumped, 0, chart())!;
        expect(again.dumpRPE()).toEqual(dumped);
    });

    it("非法时间 / 区间 / 轨道事件被跳过并报警", () => {
        const warnings = captureWarnings(() => {
            const area = NoiseArea.fromRPEJSON(rpeArea({
                appearTime: "bad" as never,
                disappearTime: "bad" as never,
                activeIntervals: [
                    null as never,
                    { startTime: "bad" as never, endTime: [1, 0, 1] },
                ],
                moveXEvents: [
                    null as never,
                    { startTime: [0, 0, 1], endTime: [1, 0, 1], start: "x", end: 1 } as never,
                    { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 2 },
                ],
                moveYEvents: [],
                scaleXEvents: "bad" as never,
            }), 3, chart())!;
            expect(area).not.toBeNull();
            expect(area.appearTime).toEqual([0, 0, 1]);
            expect(area.disappearTime).toEqual([20, 0, 1]);
            expect(area.activeIntervals).toEqual([{ startTime: [0, 0, 1], endTime: [1, 0, 1], readyFlash: 0.5 }]);
            const dumped = area.dumpRPE()!;
            expect(dumped.moveXEvents).toHaveLength(1);
            expect(dumped.moveXEvents?.[0]?.start).toBe(1);
        });
        expect(warnings.length).toBeGreaterThanOrEqual(5);
    });

    it("dumpRPE 对非矩形求值器返回 null", () => {
        const area = new NoiseArea({
            shape: new PathExpressionEvaluator({ type: NoiseAreaShapeType.path, jsExpr: "'M0 0'" }),
            appearTime: [0, 0, 1],
            disappearTime: [1, 0, 1],
        });
        expect(area.dumpRPE()).toBeNull();
    });

    it("dumpRPE 无轨道时补常量事件，零长度生命周期至少占一拍", () => {
        const area = new NoiseArea({
            shape: new RectEasedEvaluator(rectData({ x: 5, y: 6, width: 20, height: 10, rotation: 30 })),
            appearTime: [2, 0, 1],
            disappearTime: [2, 0, 1],
            invert: true,
            activeIntervals: [],
            name: "n",
            editorPositionX: 3,
        });
        const dumped = area.dumpRPE()!;
        expect(dumped.bottomLeft).toEqual({ x: -5, y: 1 });
        expect(dumped.topRight).toEqual({ x: 15, y: 11 });
        expect(dumped.isInvert).toBe(true);
        for (const key of ["moveXEvents", "moveYEvents", "rotateEvents", "scaleXEvents", "scaleYEvents"] as const) {
            expect(dumped[key]).toHaveLength(1);
            expect(dumped[key]![0]!.startTime).toEqual([2, 0, 1]);
            expect(dumped[key]![0]!.endTime).toEqual([3, 0, 1]);
        }
        expect(dumped.moveXEvents![0]!.start).toBe(5);
        expect(dumped.moveYEvents![0]!.start).toBe(6);
        expect(dumped.rotateEvents![0]!.start).toBe(30);
        expect(dumped.scaleXEvents![0]!.start).toBeCloseTo(1);
        expect(dumped.scaleYEvents![0]!.start).toBeCloseTo(1);
    });

    it("dumpRPE 把模板 / 包装类缓动线性化，并保留普通缓动", () => {
        const area = new NoiseArea({
            shape: new RectEasedEvaluator(rectData({
                tracks: {
                    x: {
                        events: [
                            {
                                startTime: [0, 0, 1],
                                endTime: [1, 0, 1],
                                start: 0,
                                end: 100,
                                easing: {
                                    type: EasingType.segmented,
                                    left: 0,
                                    right: 1,
                                    inner: { type: EasingType.bezier, bezier: [0, 0, 1, 1] },
                                },
                            },
                            {
                                startTime: [1, 0, 1],
                                endTime: [2, 0, 1],
                                start: 100,
                                end: 200,
                                easing: { type: EasingType.normal, identifier: 2 },
                            },
                        ],
                    },
                },
            })),
            appearTime: [0, 0, 1],
            disappearTime: [2, 0, 1],
        });
        const dumped = area.dumpRPE({ interpolationStep: [0, 1, 4] })!;
        // 第一段 1 拍按 1/4 拍切成 4 段线性，第二段保留缓动 2
        const events = dumped.moveXEvents!;
        expect(events).toHaveLength(5);
        for (let i = 0; i < 4; i++) {
            expect(events[i]!.easingType).toBe(1);
            expect(events[i]!.startTime[0] + events[i]!.startTime[1] / events[i]!.startTime[2])
                .toBeCloseTo(i / 4);
        }
        expect(events[0]!.start).toBeCloseTo(0);
        expect(events[4]!.start).toBeCloseTo(100);
        expect(events[4]!.end).toBeCloseTo(200);
        expect(events[4]!.easingType).toBe(2);
    });

    it("compileNoiseAreasToRPE 统计跳过数与事件数，超过上限报警", () => {
        const rect = new NoiseArea({
            shape: new RectEasedEvaluator(rectData()),
            appearTime: [0, 0, 1],
            disappearTime: [2, 0, 1],
        });
        const path = new NoiseArea({
            shape: new PathExpressionEvaluator({ type: NoiseAreaShapeType.path, jsExpr: "'M0 0'" }),
            appearTime: [0, 0, 1],
            disappearTime: [2, 0, 1],
        });
        const warnings: string[] = [];
        let result!: ReturnType<typeof compileNoiseAreasToRPE>;
        warnings.push(...captureWarnings(() => {
            result = compileNoiseAreasToRPE([rect, path, rect]);
        }));
        expect(result.skipped).toBe(1);
        expect(result.blockAreaList).toHaveLength(2);
        expect(result.preview).toEqual({
            strips: 2,
            events: 2 * 5,
            blockAreas: 2,
            exceeded: false,
        });
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toContain("cannot be exported");

        const limitWarnings = captureWarnings(() => {
            const limited = compileNoiseAreasToRPE([rect], { maxStrips: 0 });
            expect(limited.preview.exceeded).toBe(true);
        });
        expect(limitWarnings.length).toBe(1);

        const warnings2 = captureWarnings(() => {
            const limited = compileNoiseAreasToRPE([rect], { maxEvents: 1 });
            expect(limited.preview.exceeded).toBe(true);
        });
        expect(warnings2.length).toBe(1);
    });
});

describe("噪域合成分组", () => {
    const area = (name: string, extra: Record<string, unknown> = {}) => new NoiseArea({
        id: name,
        name,
        shape: new RectEasedEvaluator(rectData()),
        appearTime: [0, 0, 1],
        disappearTime: [10, 0, 1],
        activeIntervals: [{ startTime: [4, 0, 1], endTime: [6, 0, 1], readyFlash: 0 }],
        ...extra,
    } as never);

    it("按状态分组并区分普通 / 反转", () => {
        const disabled = area("d");
        const disabledInvert = area("di", { invert: true });
        const active = area("a");
        const activeInvert = area("ai", { invert: true });
        const outside = area("o", { appearTime: [20, 0, 1], disappearTime: [30, 0, 1] });

        const readyArea = area("r2", {
            activeIntervals: [{ startTime: [5, 0, 1], endTime: [6, 0, 1], readyFlash: 0.5 }],
        });
        // r 的 4~6 激活带 0.5 秒预警 → ready 3~4
        const ready = area("r", {
            activeIntervals: [{ startTime: [4, 0, 1], endTime: [6, 0, 1], readyFlash: 0.5 }],
        });

        const at = (beats: number, options = {}) => composeNoiseAreasAt(
            [disabled, disabledInvert, ready, active, activeInvert, outside, readyArea],
            beats,
            options,
        );

        // 激活之前都算 disabled
        const c1 = at(1);
        expect(c1.disabled.normal.map(a => a.name)).toEqual(["d", "r", "a", "r2"]);
        expect(c1.disabled.invert.map(a => a.name)).toEqual(["di", "ai"]);
        expect(c1.ready.normal).toEqual([]);
        expect(c1.active.normal).toEqual([]);
        expect(c1.options).toEqual({});

        const cReady = at(3.5);
        expect(cReady.ready.normal.map(a => a.name)).toEqual(["r"]);
        expect(cReady.disabled.normal.map(a => a.name)).toEqual(["d", "a", "r2"]);
        expect(cReady.disabled.invert.map(a => a.name)).toEqual(["di", "ai"]);

        const c3 = at(5.5, { ignoreTripleInversion: true });
        expect(c3.active.normal.map(a => a.name)).toEqual(["d", "r", "a", "r2"]);
        expect(c3.active.invert.map(a => a.name)).toEqual(["di", "ai"]);
        expect(c3.options).toEqual({ ignoreTripleInversion: true });
        expect(c3.disabled.normal).toEqual([]);
        expect(c3.ready.normal).toEqual([]);

        const cAfter = at(7);
        expect(cAfter.disabled.normal.map(a => a.name)).toEqual(["d", "r", "a", "r2"]);
        expect(cAfter.active.normal).toEqual([]);
    });
});

/** 最小的 KPA3 谱面骨架 */
const baseKPA = (extra: Record<string, unknown> = {}) => ({
    version: VERSION,
    $schema: "",
    duration: 10,
    bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
    templateEasings: [],
    wrapperEasings: [],
    macroEvaluators: [],
    timeMacros: [],
    valueMacros: [],
    noteMacros: [],
    eventNodeSequences: [],
    info: { level: "1", name: "kpa", charter: "", illustrator: "", composer: "" },
    ui: {},
    offset: 0,
    videos: [],
    effects: [],
    orphanLines: [],
    judgeLineGroups: ["Default"],
    ...extra,
});

describe("噪域接入谱面模型", () => {
    it("KPA3 读取噪域与全局选项并往返导出", () => {
        const kpa = baseKPA({
            noiseAreas: [areaData({
                id: "n0",
                shape: rectData({
                    x: 10,
                    y: 20,
                    tracks: {
                        x: {
                            events: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 50 }],
                        },
                    },
                }),
                invert: true,
                activeIntervals: [{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: 0.25 }],
            })],
            noiseAreaOptions: { ignoreTripleInversion: true },
        });
        const chart = Chart.fromKPAJSON(kpa as never);
        expect(chart.noiseAreas).toHaveLength(1);
        const area = chart.noiseAreas[0]!;
        expect(area.id).toBe("n0");
        expect(area.invert).toBe(true);
        expect(area.shape).toBeInstanceOf(RectEasedEvaluator);
        expect((area.shape as RectEasedEvaluator).eval(1).x).toBeCloseTo(25);
        expect(area.activeIntervals).toEqual([{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: 0.25 }]);
        expect(area.chart).toBe(chart);
        expect(chart.noiseAreaOptions).toEqual({ ignoreTripleInversion: true });

        const dumped = chart.dumpKPA();
        expect(dumped.noiseAreas).toHaveLength(1);
        expect(dumped.noiseAreaOptions).toEqual({ ignoreTripleInversion: true });
        expect(dumped.noiseAreas[0]!.shape).toEqual(areaData({
            id: "n0",
            shape: rectData({
                x: 10,
                y: 20,
                tracks: {
                    x: { events: [{ startTime: [0, 0, 1], endTime: [2, 0, 1], start: 0, end: 50 }] },
                },
            }),
            invert: true,
            activeIntervals: [{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: 0.25 }],
        }).shape);

        const again = Chart.fromKPAJSON(dumped as never);
        expect(again.noiseAreas).toHaveLength(1);
        expect(again.noiseAreas[0]!.dumpKPA()).toEqual(area.dumpKPA());
    });

    it("旧谱面没有噪域字段时保持空数组", () => {
        const chart = Chart.fromKPAJSON(baseKPA() as never);
        expect(chart.noiseAreas).toEqual([]);
        expect(chart.noiseAreaOptions).toEqual({});
        expect(chart.dumpKPA().noiseAreas).toEqual([]);
    });

    it("KPA 噪域列表或元素非法时报警并跳过", () => {
        const warnings = captureWarnings(() => {
            const chart = Chart.fromKPAJSON(baseKPA({
                noiseAreas: "bad",
            }) as never);
            expect(chart.noiseAreas).toEqual([]);
        });
        expect(warnings.length).toBe(1);

        const warnings2 = captureWarnings(() => {
            const chart = Chart.fromKPAJSON(baseKPA({
                noiseAreas: [null, areaData(), "bad"],
            }) as never);
            expect(chart.noiseAreas).toHaveLength(1);
        });
        expect(warnings2.length).toBe(2);
    });

    it("RPE 导入 blockAreaList 并提升导出 RPEVersion", () => {
        const rpe = {
            META: { name: "t", level: "1", offset: 0, charter: "c", composer: "m", illustration: "i" },
            BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
            judgeLineGroup: ["Default"],
            judgeLineList: [],
            blockAreaList: [{
                bottomLeft: [-100, -50],
                topRight: [100, 50],
                appearTime: [0, 0, 1],
                disappearTime: [4, 0, 1],
                activeIntervals: [{ startTime: [1, 0, 1], endTime: [2, 0, 1], readyFlash: false }],
                moveXEvents: [{ startTime: [0, 0, 1], endTime: [4, 0, 1], start: 0, end: 100 }],
            }],
        } as unknown as ChartDataRPE;
        const chart = Chart.fromRPEJSON(rpe, 10);
        expect(chart.noiseAreas).toHaveLength(1);
        expect(chart.noiseAreas[0]!.getStateAt(1.5)).toBe(NoiseAreaState.active);
        expect(chart.noiseAreas[0]!.getStateAt(0.5)).toBe(NoiseAreaState.disabled);

        const compiled = new RPEChartCompiler(chart).compileChart();
        expect(compiled.META.RPEVersion).toBe(220);
        expect(compiled.blockAreaList).toHaveLength(1);
        expect(compiled.blockAreaList![0]!.moveXEvents).toHaveLength(1);

        // 再读回来形状一致
        const reloaded = Chart.fromRPEJSON(compiled, 10);
        expect(reloaded.noiseAreas).toHaveLength(1);
        expect(reloaded.noiseAreas[0]!.evalShape(2).kind).toBe("rect");
    });

    it("没有噪域时导出保持 RPEVersion 170 且不写 blockAreaList", () => {
        const chart = Chart.fromRPEJSON({
            META: { name: "t", level: "1", offset: 0, charter: "c", composer: "m", illustration: "i" },
            BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
            judgeLineGroup: ["Default"],
            judgeLineList: [],
        } as unknown as ChartDataRPE, 10);
        const compiled = new RPEChartCompiler(chart).compileChart();
        expect(compiled.META.RPEVersion).toBe(170);
        expect(compiled.blockAreaList).toBeUndefined();
    });

    it("RPE 的 blockAreaList 不是数组时报警", () => {
        const warnings = captureWarnings(() => {
            const chart = Chart.fromRPEJSON({
                META: { name: "t", level: "1", offset: 0, charter: "c", composer: "m", illustration: "i" },
                BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
                judgeLineGroup: ["Default"],
                judgeLineList: [],
                blockAreaList: "bad",
            } as unknown as ChartDataRPE, 10);
            expect(chart.noiseAreas).toEqual([]);
        });
        expect(warnings.length).toBe(1);
    });
});
