import type { Chart } from "./chart";
import {
    BezierEasing,
    Easing,
    linearEasing,
    NormalEasing,
    rpeEasingArray,
    SegmentedEasing,
} from "./easing";
import { ExpressionEvaluator } from "./evaluator";
import { err } from "./env";
import TC from "./time";
import { beatsToTimeT } from "./util";
import {
    EasingType,
    type BitmapNoiseFrameDataKPA3,
    type BitmapNoiseShapeDataKPA3,
    type BlockAreaDataRPE,
    type EasingDataKPA2,
    type NoiseAreaActiveIntervalDataKPA3,
    type NoiseAreaActiveIntervalDataRPE,
    type NoiseAreaDataKPA3,
    type NoiseAreaEventDataRPE,
    type NoiseAreaFillRule,
    type NoiseAreaNumericEventDataKPA3,
    type NoiseAreaNumericTrackDataKPA3,
    type NoiseAreaOptionsDataKPA2,
    type NoiseRectProperty,
    type PathNoiseShapeDataKPA3,
    type RectNoiseShapeDataKPA3,
    type TimeT,
    NoiseAreaShapeType as ShapeType,
} from "./chartTypes";

/// #declaration:global

/* ------------------------------------------------------------------ *
 * 基础工具
 * ------------------------------------------------------------------ */

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) {
    B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
}

export function bytesToBase64(bytes: Uint8Array): string {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i]!;
        const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
        const triple = (a << 16) | (b << 8) | c;
        out += B64_ALPHABET[(triple >>> 18) & 63];
        out += B64_ALPHABET[(triple >>> 12) & 63];
        out += i + 1 < bytes.length ? B64_ALPHABET[(triple >>> 6) & 63] : "=";
        out += i + 2 < bytes.length ? B64_ALPHABET[triple & 63] : "=";
    }
    return out;
}

export function base64ToBytes(base64: string): Uint8Array {
    const clean = base64.replace(/[\r\n\s]/g, "").replace(/=+$/, "");
    const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
    let outIndex = 0;
    let buffer = 0;
    let bits = 0;
    for (let i = 0; i < clean.length; i++) {
        const code = clean.charCodeAt(i);
        const value = code < 128 ? B64_LOOKUP[code]! : -1;
        if (value < 0) continue;
        buffer = (buffer << 6) | value;
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out[outIndex++] = (buffer >>> bits) & 0xff;
        }
    }
    return out.subarray(0, outIndex);
}

const isFiniteNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

const isTimeT = (value: unknown): value is TimeT =>
    Array.isArray(value)
    && value.length === 3
    && value.every(isFiniteNumber)
    && value[2] !== 0;

/**
 * readyFlash 归一化：true = 0.5 秒，false = 0，数字取非负并四舍五入到毫秒
 */
export function normalizeReadyFlash(value: unknown): number {
    if (value === true) return 0.5;
    if (value === false) return 0;
    if (typeof value === "number" && Number.isFinite(value)) {
        return Math.round(Math.max(0, value) * 1000) / 1000;
    }
    return 0.5;
}

const cloneEasingData = (easing: EasingDataKPA2 | undefined): EasingDataKPA2 | undefined => {
    if (!easing) return undefined;
    if (easing.type === EasingType.bezier) {
        return { type: EasingType.bezier, bezier: [...easing.bezier] as [number, number, number, number] };
    }
    if (easing.type === EasingType.segmented) {
        return {
            type: EasingType.segmented,
            left: easing.left,
            right: easing.right,
            inner: cloneEasingData(easing.inner)!,
        };
    }
    if (easing.type === EasingType.normal) {
        return { type: EasingType.normal, identifier: easing.identifier };
    }
    return { ...easing };
};

const cloneTime = (time: TimeT): TimeT => [time[0], time[1], time[2]];

/** 规范化时间元组（约简分数、进位），非法分母按 0 拍处理 */
const normalizeTime = (time: TimeT): TimeT => {
    const cloned = cloneTime(time);
    if (cloned[2] === 0) return [0, 0, 1];
    return TC.validateIp(cloned);
};

const cloneEvent = (event: NoiseAreaNumericEventDataKPA3): NoiseAreaNumericEventDataKPA3 => ({
    startTime: cloneTime(event.startTime),
    endTime: cloneTime(event.endTime),
    start: event.start,
    end: event.end,
    ...(event.easing ? { easing: cloneEasingData(event.easing)! } : {}),
});

const cloneTrack = (track: NoiseAreaNumericTrackDataKPA3): NoiseAreaNumericTrackDataKPA3 => ({
    ...(track.easing ? { easing: cloneEasingData(track.easing)! } : {}),
    events: track.events.map(cloneEvent),
});

/* ------------------------------------------------------------------ *
 * 缓动转换
 * ------------------------------------------------------------------ */

export function easingFromData(
    data: EasingDataKPA2 | undefined,
    chart?: Chart,
): Easing {
    if (!data) return linearEasing;
    if (chart) {
        try {
            return chart.createEasingFromData(data);
        } catch {
            // 模板 / 包装缓动缺失时退回线性，别让一个噪域把整张谱面带崩
            return linearEasing;
        }
    }
    switch (data.type) {
        case EasingType.normal:
            return rpeEasingArray[data.identifier] ?? linearEasing;
        case EasingType.bezier:
            return new BezierEasing(
                [data.bezier[0], data.bezier[1]],
                [data.bezier[2], data.bezier[3]],
            );
        case EasingType.segmented:
            return new SegmentedEasing(easingFromData(data.inner, chart), data.left, data.right);
        default:
            return linearEasing;
    }
}

/**
 * 把 RPE 轨道事件的缓动字段转成 KPA 缓动数据
 *
 * 贝塞尔对 X 求逆后取 Y，不使用 easingLeft/easingRight（rpe-next 语义）。
 */
export function easingDataFromRPEEvent(data: NoiseAreaEventDataRPE): EasingDataKPA2 {
    const bezier = data.bezier === 1 || (data.bezierPoints && data.bezierPoints.length === 4
        && data.bezierPoints.some(value => value !== 0));
    if (bezier) {
        const points = data.bezierPoints ?? [0, 0, 0, 0];
        return {
            type: EasingType.bezier,
            bezier: [points[0] ?? 0, points[1] ?? 0, points[2] ?? 0, points[3] ?? 0],
        };
    }
    const easingType = data.easingType ?? 1;
    const normal: EasingDataKPA2 = {
        type: EasingType.normal,
        identifier: rpeEasingArray[easingType] ? easingType : 1,
    };
    const left = data.easingLeft ?? 0;
    const right = data.easingRight ?? 1;
    if (isFiniteNumber(left) && isFiniteNumber(right) && left < right && (left !== 0 || right !== 1)) {
        return {
            type: EasingType.segmented,
            left,
            right,
            inner: normal,
        };
    }
    return normal;
}

/** 把缓动转成 RPE 事件的缓动字段；表达式 / 模板 / 包装缓动返回 null 表示需要线性化 */
export function easingToRPEFields(easing: Easing): {
    easingType: number;
    easingLeft: number;
    easingRight: number;
    bezier: number;
    bezierPoints: number[];
} | null {
    if (easing instanceof BezierEasing) {
        return {
            easingType: 1,
            easingLeft: 0,
            easingRight: 1,
            bezier: 1,
            bezierPoints: [easing.cp1[0], easing.cp1[1], easing.cp2[0], easing.cp2[1]],
        };
    }
    if (easing instanceof SegmentedEasing) {
        if (!(easing.easing instanceof NormalEasing) || !isFiniteNumber(easing.easing.rpeId)) {
            return null;
        }
        return {
            easingType: easing.easing.rpeId,
            easingLeft: easing.left,
            easingRight: easing.right,
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
        };
    }
    if (easing instanceof NormalEasing && isFiniteNumber(easing.rpeId)) {
        return {
            easingType: easing.rpeId,
            easingLeft: 0,
            easingRight: 1,
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
        };
    }
    return null;
}

/* ------------------------------------------------------------------ *
 * 数值轨道
 * ------------------------------------------------------------------ */

interface ResolvedNumericEvent {
    startBeats: number;
    endBeats: number;
    start: number;
    end: number;
    easing: Easing;
}

class NumericTrack {
    readonly events: ResolvedNumericEvent[];

    constructor(
        public readonly baseValue: number,
        track: NoiseAreaNumericTrackDataKPA3 | undefined,
        defaultEasing: EasingDataKPA2 | undefined,
        chart: Chart | undefined,
    ) {
        if (!track) {
            this.events = [];
            return;
        }
        const fallbackEasing = easingFromData(track.easing ?? defaultEasing, chart);
        this.events = track.events.map((event) => ({
            startBeats: TC.toBeats(event.startTime),
            endBeats: TC.toBeats(event.endTime),
            start: event.start,
            end: event.end,
            easing: event.easing ? easingFromData(event.easing, chart) : fallbackEasing,
        }));
        this.events.sort((a, b) => a.startBeats - b.startBeats);
    }

    eval(beats: number): number {
        const events = this.events;
        if (events.length === 0) return this.baseValue;
        const first = events[0]!;
        if (beats < first.startBeats) return first.start;
        let last = first;
        for (const event of events) {
            if (event.startBeats > beats) break;
            last = event;
        }
        if (beats >= last.endBeats) return last.end;
        const span = last.endBeats - last.startBeats;
        if (!(span > 0)) return last.end;
        const progress = Math.min(1, Math.max(0, (beats - last.startBeats) / span));
        const eased = last.easing.getValue(progress);
        return last.start + (last.end - last.start) * eased;
    }
}

/* ------------------------------------------------------------------ *
 * 形状求值器
 * ------------------------------------------------------------------ */

export interface RectShapeEvaluation {
    kind: "rect";
    x: number;
    y: number;
    width: number;
    height: number;
    /** 倾角（度，顺时针为正） */
    rotation: number;
}

export interface PathShapeEvaluation {
    kind: "path";
    d: string;
    fillRule: NoiseAreaFillRule;
}

export interface BitmapShapeEvaluation {
    kind: "bitmap";
    frameIndex: number;
    /** 逻辑位图画布尺寸（像素） */
    width: number;
    height: number;
    /** 1 字节每像素的二值覆盖（0/1） */
    pixels: Uint8Array;
    /** 位图画布映射到 1350×900 画布单位（中心 + 尺寸） */
    drawX: number;
    drawY: number;
    drawWidth: number;
    drawHeight: number;
    fillRule: NoiseAreaFillRule;
}

export type NoiseShapeEvaluation = RectShapeEvaluation | PathShapeEvaluation | BitmapShapeEvaluation;

export abstract class NoiseShapeEvaluator {
    abstract readonly type: ShapeType;
    abstract eval(beats: number): NoiseShapeEvaluation;
    abstract dump(): RectNoiseShapeDataKPA3 | PathNoiseShapeDataKPA3 | BitmapNoiseShapeDataKPA3;

    static fromKPAJSON(
        data: RectNoiseShapeDataKPA3 | PathNoiseShapeDataKPA3 | BitmapNoiseShapeDataKPA3,
        chart: Chart | undefined,
        pos: string,
    ): NoiseShapeEvaluator {
        if (!data || typeof data !== "object") {
            err.INVALID_NOISE_AREA_SHAPE(pos, String(data)).warn();
            return new RectEasedEvaluator({
                type: ShapeType.rect, x: 0, y: 0, width: 0, height: 0, rotation: 0,
            }, chart);
        }
        switch (data.type) {
            case ShapeType.rect:
                return new RectEasedEvaluator(data, chart);
            case ShapeType.path:
                return new PathExpressionEvaluator(data);
            case ShapeType.bitmap:
                return new AnimatedBitmapEvaluator(data);
            default:
                err.INVALID_NOISE_AREA_SHAPE(pos, `unknown type ${(data as { type?: unknown }).type}`).warn();
                return new RectEasedEvaluator({
                    type: ShapeType.rect, x: 0, y: 0, width: 0, height: 0, rotation: 0,
                }, chart);
        }
    }
}

/**
 * 矩形缓动求值器
 *
 * 返回矩形中心 XY、宽高、倾角五个量；每个量可各有轨道，轨道事件可单独指定
 * 缓动，也可共用形状上的默认缓动。倾角方向与判定线旋转事件一致（顺时针为正）。
 */
export class RectEasedEvaluator extends NoiseShapeEvaluator {
    readonly type = ShapeType.rect;
    private readonly x: NumericTrack;
    private readonly y: NumericTrack;
    private readonly width: NumericTrack;
    private readonly height: NumericTrack;
    private readonly rotation: NumericTrack;

    constructor(
        public readonly data: RectNoiseShapeDataKPA3,
        private readonly chart?: Chart,
    ) {
        super();
        this.x = new NumericTrack(data.x, data.tracks?.x, data.easing, chart);
        this.y = new NumericTrack(data.y, data.tracks?.y, data.easing, chart);
        this.width = new NumericTrack(data.width, data.tracks?.width, data.easing, chart);
        this.height = new NumericTrack(data.height, data.tracks?.height, data.easing, chart);
        this.rotation = new NumericTrack(data.rotation, data.tracks?.rotation, data.easing, chart);
    }

    eval(beats: number): RectShapeEvaluation {
        return {
            kind: "rect",
            x: this.x.eval(beats),
            y: this.y.eval(beats),
            width: this.width.eval(beats),
            height: this.height.eval(beats),
            rotation: this.rotation.eval(beats),
        };
    }

    dump(): RectNoiseShapeDataKPA3 {
        const tracks: Partial<Record<NoiseRectProperty, NoiseAreaNumericTrackDataKPA3>> = {};
        if (this.data.tracks) {
            for (const key of ["x", "y", "width", "height", "rotation"] as const) {
                const track = this.data.tracks[key];
                if (track) tracks[key] = cloneTrack(track);
            }
        }
        return {
            type: ShapeType.rect,
            x: this.data.x,
            y: this.data.y,
            width: this.data.width,
            height: this.data.height,
            rotation: this.data.rotation,
            ...(this.data.easing ? { easing: cloneEasingData(this.data.easing)! } : {}),
            ...(Object.keys(tracks).length ? { tracks } : {}),
        };
    }
}

/**
 * 路径表达式求值器
 *
 * 直接复用 `ExpressionEvaluator`；表达式里的 `t` 是拍数，返回 SVG path 字符串
 * （画布单位 1350×900，中心原点，x 右 y 上）。
 */
export class PathExpressionEvaluator extends NoiseShapeEvaluator {
    readonly type = ShapeType.path;
    readonly fillRule: NoiseAreaFillRule;
    private readonly evaluator: ExpressionEvaluator<string>;

    constructor(public readonly data: PathNoiseShapeDataKPA3) {
        super();
        this.fillRule = data.fillRule ?? "nonzero";
        this.evaluator = new ExpressionEvaluator<string>(data.jsExpr);
    }

    eval(beats: number): PathShapeEvaluation {
        const d = this.evaluator.evalAt(beats);
        return {
            kind: "path",
            d: typeof d === "string" ? d : String(d ?? ""),
            fillRule: this.fillRule,
        };
    }

    dump(): PathNoiseShapeDataKPA3 {
        return {
            type: ShapeType.path,
            jsExpr: this.data.jsExpr,
            ...(this.data.fillRule ? { fillRule: this.data.fillRule } : {}),
        };
    }
}

interface ResolvedBitmapFrame {
    duration: number;
    width: number;
    height: number;
    x: number;
    y: number;
    disposal: 0 | 1 | 2 | 3;
    /** 每字节一像素（0/1），行优先 */
    pixels: Uint8Array;
}

/**
 * 1-bit 黑白动图求值器
 *
 * 帧数据本身就是二值（1 = 覆盖），不做灰度阈值；合成时按帧的 disposal 处理，
 * 时间映射为拍，画布映射到 1350×900 单位。
 */
export class AnimatedBitmapEvaluator extends NoiseShapeEvaluator {
    readonly type = ShapeType.bitmap;
    readonly fillRule: NoiseAreaFillRule;
    readonly loop: boolean;
    private readonly frames: ResolvedBitmapFrame[];
    private readonly compositeCache = new Map<number, Uint8Array>();

    constructor(public readonly data: BitmapNoiseShapeDataKPA3) {
        super();
        this.fillRule = data.fillRule ?? "nonzero";
        this.loop = data.loop === true;
        this.frames = (data.frames ?? []).map(frame => {
            const pixels = decodeBitmapFrame(frame);
            return {
                duration: Math.max(0, frame.duration ?? 0),
                width: frame.width,
                height: frame.height,
                x: frame.x ?? 0,
                y: frame.y ?? 0,
                disposal: frame.disposal ?? 0,
                pixels,
            };
        });
    }

    private frameIndexAt(beats: number): number {
        if (this.frames.length === 0) return -1;
        const total = this.frames.reduce((sum, frame) => sum + frame.duration, 0);
        if (!(total > 0)) return 0;
        let time = beats;
        if (this.loop) {
            time = ((time % total) + total) % total;
        } else {
            time = Math.min(Math.max(time, 0), total - 1e-9);
        }
        let acc = 0;
        for (let i = 0; i < this.frames.length; i++) {
            acc += this.frames[i]!.duration;
            if (time < acc) return i;
        }
        return this.frames.length - 1;
    }

    private composite(index: number): Uint8Array {
        const cached = this.compositeCache.get(index);
        if (cached) return cached;
        const canvasWidth = Math.max(1, this.data.canvasWidth | 0);
        const canvasHeight = Math.max(1, this.data.canvasHeight | 0);
        const canvas = new Uint8Array(canvasWidth * canvasHeight);
        for (let i = 0; i <= index; i++) {
            const frame = this.frames[i]!;
            const restore = frame.disposal === 3 ? canvas.slice() : null;
            for (let y = 0; y < frame.height; y++) {
                const cy = frame.y + y;
                if (cy < 0 || cy >= canvasHeight) continue;
                const rowOffset = y * frame.width;
                const dstRow = cy * canvasWidth;
                for (let x = 0; x < frame.width; x++) {
                    const cx = frame.x + x;
                    if (cx < 0 || cx >= canvasWidth) continue;
                    canvas[dstRow + cx] = frame.pixels[rowOffset + x] ? 1 : 0;
                }
            }
            if (frame.disposal === 2) {
                for (let y = 0; y < frame.height; y++) {
                    const cy = frame.y + y;
                    if (cy < 0 || cy >= canvasHeight) continue;
                    for (let x = 0; x < frame.width; x++) {
                        const cx = frame.x + x;
                        if (cx < 0 || cx >= canvasWidth) continue;
                        canvas[cy * canvasWidth + cx] = 0;
                    }
                }
            } else if (frame.disposal === 3 && restore) {
                canvas.set(restore);
            }
        }
        this.compositeCache.set(index, canvas);
        return canvas;
    }

    eval(beats: number): BitmapShapeEvaluation {
        const index = this.frameIndexAt(beats);
        const width = Math.max(1, this.data.canvasWidth | 0);
        const height = Math.max(1, this.data.canvasHeight | 0);
        return {
            kind: "bitmap",
            frameIndex: index,
            width,
            height,
            pixels: index >= 0 ? this.composite(index) : new Uint8Array(width * height),
            drawX: this.data.drawX ?? 0,
            drawY: this.data.drawY ?? 0,
            drawWidth: this.data.drawWidth ?? 1350,
            drawHeight: this.data.drawHeight ?? 900,
            fillRule: this.fillRule,
        };
    }

    dump(): BitmapNoiseShapeDataKPA3 {
        return {
            type: ShapeType.bitmap,
            canvasWidth: this.data.canvasWidth,
            canvasHeight: this.data.canvasHeight,
            frames: (this.data.frames ?? []).map(frame => ({ ...frame })),
            ...(this.data.loop ? { loop: true } : {}),
            ...(this.data.fillRule ? { fillRule: this.data.fillRule } : {}),
            ...(this.data.drawX !== undefined ? { drawX: this.data.drawX } : {}),
            ...(this.data.drawY !== undefined ? { drawY: this.data.drawY } : {}),
            ...(this.data.drawWidth !== undefined ? { drawWidth: this.data.drawWidth } : {}),
            ...(this.data.drawHeight !== undefined ? { drawHeight: this.data.drawHeight } : {}),
        };
    }
}

function decodeBitmapFrame(frame: BitmapNoiseFrameDataKPA3): Uint8Array {
    const width = Math.max(0, frame.width | 0);
    const height = Math.max(0, frame.height | 0);
    const rowBytes = Math.ceil(width / 8);
    const packed = base64ToBytes(frame.bits ?? "");
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const byte = packed[y * rowBytes + (x >> 3)] ?? 0;
            pixels[y * width + x] = (byte >> (7 - (x & 7))) & 1;
        }
    }
    return pixels;
}

/** 把 0/1 像素数组按 1-bit 行对齐打包成 base64（编辑 / 测试用） */
export function encodeBitmapBits(width: number, height: number, pixels: ArrayLike<number>): string {
    const rowBytes = Math.ceil(width / 8);
    const packed = new Uint8Array(rowBytes * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (pixels[y * width + x]) {
                packed[y * rowBytes + (x >> 3)]! |= 1 << (7 - (x & 7));
            }
        }
    }
    return bytesToBase64(packed);
}

/* ------------------------------------------------------------------ *
 * 噪域状态 / 生命周期
 * ------------------------------------------------------------------ */

export enum NoiseAreaState {
    disabled = "disabled",
    ready = "ready",
    active = "active",
}

export interface NoiseAreaActiveInterval {
    startTime: TimeT;
    endTime: TimeT;
    /** 预警时长（秒） */
    readyFlash: number;
}

interface ClippedInterval {
    activeStart: number;
    activeEnd: number;
    readyStart: number;
}

export interface NoiseAreaStateSnapshot {
    state: NoiseAreaState;
    intervalIndex: number;
}

function parseTime(
    value: unknown,
    pos: string,
    field: string,
    fallback?: TimeT,
): TimeT {
    if (isTimeT(value)) {
        return TC.validateIp([value[0], value[1], value[2]]);
    }
    if (fallback) {
        err.INVALID_NOISE_AREA_TIME(pos, field, value).warn();
        return cloneTime(fallback);
    }
    err.INVALID_NOISE_AREA_TIME(pos, field, value).warn();
    return [0, 0, 1];
}

/**
 * 一个噪域
 *
 * 几何完全由 {@linkcode NoiseShapeEvaluator} 给出；KPA 不保留 RPE 的
 * moveX/moveY/rotate/scaleX/scaleY 轨道、anchor 与 transform* 补丁字段。
 */
export class NoiseArea {
    id: string;
    name: string;
    editorPositionX: number;
    shape: NoiseShapeEvaluator;
    invert: boolean;
    fillRule: NoiseAreaFillRule;
    appearTime: TimeT;
    disappearTime: TimeT;
    activeIntervals: NoiseAreaActiveInterval[];
    chart?: Chart;

    constructor(init: {
        id?: string;
        name?: string;
        editorPositionX?: number;
        shape: NoiseShapeEvaluator;
        invert?: boolean;
        fillRule?: NoiseAreaFillRule;
        appearTime?: TimeT;
        disappearTime?: TimeT;
        activeIntervals?: NoiseAreaActiveInterval[];
        chart?: Chart;
    }) {
        this.id = init.id ?? "";
        this.name = init.name ?? "";
        this.editorPositionX = init.editorPositionX ?? 0;
        this.shape = init.shape;
        this.invert = init.invert === true;
        this.fillRule = init.fillRule ?? "nonzero";
        this.appearTime = normalizeTime(init.appearTime ?? [0, 0, 1]);
        this.disappearTime = normalizeTime(init.disappearTime ?? [0, 0, 1]);
        this.activeIntervals = (init.activeIntervals ?? []).map(interval => ({
            startTime: normalizeTime(interval.startTime),
            endTime: normalizeTime(interval.endTime),
            readyFlash: normalizeReadyFlash(interval.readyFlash),
        }));
        this.chart = init.chart;
    }

    /** 生命周期显示区间（左闭右开，拍） */
    getLifeBeats(): [number, number] {
        return [TC.toBeats(this.appearTime), TC.toBeats(this.disappearTime)];
    }

    private clippedIntervals(): ClippedInterval[] {
        const [lifeStart, lifeEnd] = this.getLifeBeats();
        if (!(lifeEnd > lifeStart)) return [];
        const timeCalculator = this.chart?.timeCalculator;
        const ret: ClippedInterval[] = [];
        for (const interval of this.activeIntervals) {
            const rawStart = TC.toBeats(interval.startTime);
            const rawEnd = TC.toBeats(interval.endTime);
            const activeStart = Math.max(rawStart, lifeStart);
            const activeEnd = Math.min(rawEnd, lifeEnd);
            if (!(activeEnd > activeStart)) continue;
            let readyStart = activeStart;
            if (interval.readyFlash > 0) {
                if (timeCalculator) {
                    const startSeconds = timeCalculator.toSeconds(activeStart);
                    const readyBeats = timeCalculator.secondsToBeats(startSeconds - interval.readyFlash);
                    readyStart = Math.max(readyBeats, lifeStart);
                } else {
                    readyStart = Math.max(activeStart - interval.readyFlash * 2, lifeStart);
                }
            }
            ret.push({
                activeStart,
                activeEnd,
                readyStart: Math.min(readyStart, activeStart),
            });
        }
        return ret;
    }

    /** 当前拍数是否在生命周期内（左闭右开） */
    isVisibleAt(beats: number): boolean {
        const [lifeStart, lifeEnd] = this.getLifeBeats();
        return beats >= lifeStart && beats < lifeEnd;
    }

    /** 当前拍数所属状态；生命周期外返回 null */
    getStateAt(beats: number): NoiseAreaState | null {
        if (!this.isVisibleAt(beats)) return null;
        const intervals = this.clippedIntervals();
        for (const interval of intervals) {
            if (beats >= interval.activeStart && beats < interval.activeEnd) {
                return NoiseAreaState.active;
            }
        }
        for (const interval of intervals) {
            if (beats >= interval.readyStart && beats < interval.activeStart) {
                return NoiseAreaState.ready;
            }
        }
        return NoiseAreaState.disabled;
    }

    isActiveAt(beats: number): boolean {
        return this.getStateAt(beats) === NoiseAreaState.active;
    }

    isReadyAt(beats: number): boolean {
        return this.getStateAt(beats) === NoiseAreaState.ready;
    }

    evalShape(beats: number): NoiseShapeEvaluation {
        return this.shape.eval(beats);
    }

    dumpKPA(): NoiseAreaDataKPA3 {
        return {
            ...(this.id ? { id: this.id } : {}),
            name: this.name,
            editorPositionX: this.editorPositionX,
            shape: this.shape.dump(),
            invert: this.invert,
            fillRule: this.fillRule,
            appearTime: cloneTime(this.appearTime),
            disappearTime: cloneTime(this.disappearTime),
            activeIntervals: this.activeIntervals.map(interval => ({
                startTime: cloneTime(interval.startTime),
                endTime: cloneTime(interval.endTime),
                readyFlash: interval.readyFlash,
            })),
        };
    }

    static fromKPAJSON(data: NoiseAreaDataKPA3, chart: Chart | undefined, pos: string): NoiseArea | null {
        if (!data || typeof data !== "object") {
            err.INVALID_NOISE_AREA(pos, String(data)).warn();
            return null;
        }
        const shape = NoiseShapeEvaluator.fromKPAJSON(data.shape, chart, `${pos}.shape`);
        const appearTime = parseTime(data.appearTime, pos, "appearTime", [0, 0, 1]);
        const disappearTime = parseTime(data.disappearTime, pos, "disappearTime", appearTime);
        const activeIntervals: NoiseAreaActiveInterval[] = [];
        if (data.activeIntervals !== undefined) {
            if (!Array.isArray(data.activeIntervals)) {
                err.INVALID_NOISE_AREA_INTERVALS(pos, data.activeIntervals).warn();
            } else {
                for (let i = 0; i < data.activeIntervals.length; i++) {
                    const raw = data.activeIntervals[i]!;
                    const intervalPos = `${pos}.activeIntervals[${i}]`;
                    if (!raw || typeof raw !== "object") {
                        err.INVALID_NOISE_AREA_INTERVALS(intervalPos, raw).warn();
                        continue;
                    }
                    activeIntervals.push({
                        startTime: parseTime(raw.startTime, intervalPos, "startTime"),
                        endTime: parseTime(raw.endTime, intervalPos, "endTime"),
                        readyFlash: normalizeReadyFlash(raw.readyFlash),
                    });
                }
            }
        }
        return new NoiseArea({
            id: data.id,
            name: data.name ?? "",
            editorPositionX: isFiniteNumber(data.editorPositionX) ? data.editorPositionX : 0,
            shape,
            invert: data.invert === true,
            fillRule: data.fillRule ?? "nonzero",
            appearTime,
            disappearTime,
            activeIntervals,
            chart,
        });
    }

    /**
     * 从 rpe-next Next 模式 blockAreaList 元素创建噪域
     *
     * 原生 BlockAreaList（百分比矩形）与未知形状只报错并返回 null。
     */
    static fromRPEJSON(data: BlockAreaDataRPE, index: number, chart: Chart): NoiseArea | null {
        const pos = `blockAreaList[${index}]`;
        if (!data || typeof data !== "object") {
            err.INVALID_NOISE_AREA(pos, String(data)).warn();
            return null;
        }
        const hasNextRect = data.bottomLeft !== undefined || data.topRight !== undefined;
        const hasNativeRect = data.bottomLeftPercentage !== undefined
            || data.topRightPercentage !== undefined
            || data.enableTime !== undefined
            || data.disableTime !== undefined
            || data.isSubtract !== undefined;
        if (hasNextRect && hasNativeRect) {
            err.AMBIGUOUS_NOISE_AREA_RECT(pos).warn();
            return null;
        }
        if (!hasNextRect) {
            err.UNSUPPORTED_NOISE_AREA_FORMAT(pos).warn();
            return null;
        }
        const bottomLeft = parsePoint(data.bottomLeft);
        const topRight = parsePoint(data.topRight);
        if (!bottomLeft || !topRight) {
            err.UNSUPPORTED_NOISE_AREA_FORMAT(pos).warn();
            return null;
        }
        const baseX = (bottomLeft[0] + topRight[0]) / 2;
        const baseY = (bottomLeft[1] + topRight[1]) / 2;
        const baseWidth = Math.abs(topRight[0] - bottomLeft[0]);
        const baseHeight = Math.abs(topRight[1] - bottomLeft[1]);

        const appearTime = parseTime(
            data.appearTime,
            pos,
            "appearTime",
            [0, 0, 1],
        );
        const disappearTime = parseTime(
            data.disappearTime,
            pos,
            "disappearTime",
            beatsToTimeT(Math.max(TC.toBeats(appearTime), chart.getEffectiveBeats())),
        );

        const activeIntervals: NoiseAreaActiveInterval[] = [];
        if (Array.isArray(data.activeIntervals)) {
            for (let i = 0; i < data.activeIntervals.length; i++) {
                const raw = data.activeIntervals[i] as NoiseAreaActiveIntervalDataRPE;
                const intervalPos = `${pos}.activeIntervals[${i}]`;
                if (!raw || typeof raw !== "object") {
                    err.INVALID_NOISE_AREA_INTERVALS(intervalPos, raw).warn();
                    continue;
                }
                activeIntervals.push({
                    startTime: parseTime(raw.startTime, intervalPos, "startTime"),
                    endTime: parseTime(raw.endTime, intervalPos, "endTime"),
                    readyFlash: normalizeReadyFlash(raw.readyFlash),
                });
            }
        }

        const tracks: Partial<Record<NoiseRectProperty, NoiseAreaNumericTrackDataKPA3>> = {};
        const convertTrack = (
            property: NoiseRectProperty,
            rawEvents: NoiseAreaEventDataRPE[] | undefined,
            transform: (value: number) => number,
        ) => {
            if (!Array.isArray(rawEvents) || rawEvents.length === 0) return;
            const events: NoiseAreaNumericEventDataKPA3[] = [];
            for (let i = 0; i < rawEvents.length; i++) {
                const event = rawEvents[i]!;
                const eventPos = `${pos}.${property}Events[${i}]`;
                if (!event || typeof event !== "object"
                    || !isFiniteNumber(event.start) || !isFiniteNumber(event.end)) {
                    err.INVALID_NOISE_AREA_TRACK(eventPos, `${property}Events`).warn();
                    continue;
                }
                events.push({
                    startTime: parseTime(event.startTime, eventPos, "startTime"),
                    endTime: parseTime(event.endTime, eventPos, "endTime"),
                    start: transform(event.start),
                    end: transform(event.end),
                    easing: easingDataFromRPEEvent(event),
                });
            }
            if (events.length > 0) {
                events.sort((a, b) => TC.cmp(a.startTime, b.startTime));
                tracks[property] = { events };
            }
        };

        // moveX/moveY 是画布绝对中心坐标；rotate 为顺时针角度；scale 乘基础宽高
        convertTrack("x", data.moveXEvents, value => value);
        convertTrack("y", data.moveYEvents, value => value);
        convertTrack("rotation", data.rotateEvents, value => value);
        convertTrack("width", data.scaleXEvents, value => baseWidth * value);
        convertTrack("height", data.scaleYEvents, value => baseHeight * value);

        const shape = new RectEasedEvaluator({
            type: ShapeType.rect,
            x: baseX,
            y: baseY,
            width: baseWidth,
            height: baseHeight,
            rotation: 0,
            ...(Object.keys(tracks).length ? { tracks } : {}),
        }, chart);

        return new NoiseArea({
            id: `#noise.${index}`,
            name: data.Name ?? "",
            editorPositionX: isFiniteNumber(data.editorPositionX) ? data.editorPositionX : 0,
            shape,
            invert: data.isInvert === true,
            fillRule: "nonzero",
            appearTime,
            disappearTime,
            activeIntervals,
            chart,
        });
    }

    /**
     * 导出为 rpe-next Next 模式的单个噪域
     *
     * 目前只有矩形求值器可以精确导出；其他形状请走 {@linkcode compileNoiseAreasToRPE}。
     */
    dumpRPE(options: NoiseAreaRPExportOptions = {}): BlockAreaDataRPE | null {
        if (!(this.shape instanceof RectEasedEvaluator)) {
            return null;
        }
        return dumpRectNoiseAreaToRPE(this, this.shape, options);
    }
}

/**
 * 解析噪域角点
 *
 * rpe-next 实际写 `{ x, y }` 对象，手写 / 早期数据里有 `[x, y]` 数组，两种都认。
 */
const parsePoint = (value: unknown): [number, number] | null => {
    if (Array.isArray(value)) {
        return value.length === 2 && isFiniteNumber(value[0]) && isFiniteNumber(value[1])
            ? [value[0], value[1]]
            : null;
    }
    if (value && typeof value === "object") {
        const point = value as { x?: unknown; y?: unknown };
        if (isFiniteNumber(point.x) && isFiniteNumber(point.y)) {
            return [point.x, point.y];
        }
    }
    return null;
};

/* ------------------------------------------------------------------ *
 * RPE 导出
 * ------------------------------------------------------------------ */

export interface NoiseAreaRPExportOptions {
    /** 条带切分方向，缺省 horizontal */
    sliceDirection?: "horizontal" | "vertical";
    /** 条带数（非矩形形状用），缺省 16 */
    stripCount?: number;
    /** 条带数上限，缺省 64 */
    maxStrips?: number;
    /** 事件数上限，缺省 20000 */
    maxEvents?: number;
    /** 线性化步长，缺省 [0, 1, 16] */
    interpolationStep?: TimeT;
}

export interface NoiseAreaRPExportPreview {
    strips: number;
    events: number;
    blockAreas: number;
    exceeded: boolean;
}

const DEFAULT_INTERPOLATION_STEP: TimeT = [0, 1, 16];

function trackEventsToRPE(
    events: NoiseAreaNumericEventDataKPA3[] | undefined,
    fallbackValue: number,
    fromBeats: number,
    toBeats: number,
    mapValue: (value: number) => number,
    chart: Chart | undefined,
    step: TimeT,
    stats: { events: number },
): NoiseAreaEventDataRPE[] {
    const out: NoiseAreaEventDataRPE[] = [];
    if (!events || events.length === 0) {
        const endBeats = toBeats > fromBeats ? toBeats : fromBeats + 1;
        out.push(makeRPEEvent(
            beatsToTimeT(fromBeats),
            beatsToTimeT(endBeats),
            mapValue(fallbackValue),
            mapValue(fallbackValue),
            { easingType: 1, easingLeft: 0, easingRight: 1, bezier: 0, bezierPoints: [0, 0, 0, 0] },
        ));
        stats.events++;
        return out;
    }
    const stepBeats = Math.max(1e-6, TC.toBeats(step));
    for (let i = 0; i < events.length; i++) {
        const event = events[i]!;
        const startBeats = TC.toBeats(event.startTime);
        const endBeats = TC.toBeats(event.endTime);
        const easing = easingFromData(event.easing, chart);
        const fields = easingToRPEFields(easing);
        if (fields) {
            out.push(makeRPEEvent(
                event.startTime,
                event.endTime,
                mapValue(event.start),
                mapValue(event.end),
                fields,
            ));
            stats.events++;
            continue;
        }
        // 模板 / 包装 / 表达式缓动线性化
        const span = endBeats - startBeats;
        if (!(span > 0)) {
            out.push(makeRPEEvent(
                event.startTime,
                event.endTime,
                mapValue(event.start),
                mapValue(event.end),
                { easingType: 1, easingLeft: 0, easingRight: 1, bezier: 0, bezierPoints: [0, 0, 0, 0] },
            ));
            stats.events++;
            continue;
        }
        let cur = startBeats;
        while (cur < endBeats - 1e-9) {
            const next = Math.min(cur + stepBeats, endBeats);
            const p0 = (cur - startBeats) / span;
            const p1 = (next - startBeats) / span;
            const v0 = event.start + (event.end - event.start) * easing.getValue(Math.min(1, Math.max(0, p0)));
            const v1 = event.start + (event.end - event.start) * easing.getValue(Math.min(1, Math.max(0, p1)));
            out.push(makeRPEEvent(
                beatsToTimeT(cur),
                beatsToTimeT(next),
                mapValue(v0),
                mapValue(v1),
                { easingType: 1, easingLeft: 0, easingRight: 1, bezier: 0, bezierPoints: [0, 0, 0, 0] },
            ));
            stats.events++;
            cur = next;
        }
    }
    return out;
}

function makeRPEEvent(
    startTime: TimeT,
    endTime: TimeT,
    start: number,
    end: number,
    fields: {
        easingType: number;
        easingLeft: number;
        easingRight: number;
        bezier: number;
        bezierPoints: number[];
    },
): NoiseAreaEventDataRPE {
    return {
        startTime: cloneTime(startTime),
        endTime: cloneTime(endTime),
        start,
        end,
        easingType: fields.easingType,
        easingLeft: fields.easingLeft,
        easingRight: fields.easingRight,
        bezier: fields.bezier,
        bezierPoints: [...fields.bezierPoints],
        inst: 0,
        anchor: [0, 0],
        linkgroup: 0,
    };
}

function dumpRectNoiseAreaToRPE(
    area: NoiseArea,
    shape: RectEasedEvaluator,
    options: NoiseAreaRPExportOptions,
): BlockAreaDataRPE {
    const data = shape.data;
    const baseWidth = data.width || 1;
    const baseHeight = data.height || 1;
    const [appearBeats, disappearBeats] = area.getLifeBeats();
    const fromBeats = appearBeats;
    const toBeats = disappearBeats > appearBeats ? disappearBeats : appearBeats + 1;
    const stats = { events: 0 };
    const step = options.interpolationStep ?? DEFAULT_INTERPOLATION_STEP;
    const scaleX = (value: number) => value / baseWidth;
    const scaleY = (value: number) => value / baseHeight;

    return {
        bottomLeft: { x: data.x - data.width / 2, y: data.y - data.height / 2 },
        topRight: { x: data.x + data.width / 2, y: data.y + data.height / 2 },
        appearTime: cloneTime(area.appearTime),
        disappearTime: cloneTime(area.disappearTime),
        activeIntervals: area.activeIntervals.map(interval => ({
            startTime: cloneTime(interval.startTime),
            endTime: cloneTime(interval.endTime),
            readyFlash: interval.readyFlash,
        })),
        isInvert: area.invert,
        moveXEvents: trackEventsToRPE(data.tracks?.x?.events, data.x, fromBeats, toBeats, v => v, area.chart, step, stats),
        moveYEvents: trackEventsToRPE(data.tracks?.y?.events, data.y, fromBeats, toBeats, v => v, area.chart, step, stats),
        rotateEvents: trackEventsToRPE(data.tracks?.rotation?.events, data.rotation, fromBeats, toBeats, v => v, area.chart, step, stats),
        scaleXEvents: trackEventsToRPE(data.tracks?.width?.events, data.width, fromBeats, toBeats, scaleX, area.chart, step, stats),
        scaleYEvents: trackEventsToRPE(data.tracks?.height?.events, data.height, fromBeats, toBeats, scaleY, area.chart, step, stats),
        Name: area.name,
        editorPositionX: area.editorPositionX,
    };
}

/**
 * 把噪域数组编译为 rpe-next Next 模式的 blockAreaList
 *
 * 矩形噪域精确导出；路径 / 动图噪域需要按条带栅格化后再导出（见 TODO），
 * 目前跳过并报警，`skipped` 返回被跳过的数量。
 */
export function compileNoiseAreasToRPE(
    areas: NoiseArea[],
    options: NoiseAreaRPExportOptions = {},
): { blockAreaList: BlockAreaDataRPE[]; preview: NoiseAreaRPExportPreview; skipped: number } {
    const blockAreaList: BlockAreaDataRPE[] = [];
    let skipped = 0;
    let events = 0;
    for (let i = 0; i < areas.length; i++) {
        const area = areas[i]!;
        const dumped = area.dumpRPE(options);
        if (!dumped) {
            skipped++;
            err.NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE(area.id || area.name || `noiseAreas[${i}]`).warn();
            continue;
        }
        events += countRPEEvents(dumped);
        blockAreaList.push(dumped);
    }
    const preview: NoiseAreaRPExportPreview = {
        strips: blockAreaList.length,
        events,
        blockAreas: blockAreaList.length,
        exceeded: false,
    };
    const maxStrips = options.maxStrips ?? 64;
    const maxEvents = options.maxEvents ?? 20000;
    if (blockAreaList.length > maxStrips || events > maxEvents) {
        preview.exceeded = true;
        err.NOISE_AREA_EXPORT_LIMIT("blockAreaList", blockAreaList.length, events, maxStrips, maxEvents).warn();
    }
    return { blockAreaList, preview, skipped };
}

function countRPEEvents(area: BlockAreaDataRPE): number {
    return (area.moveXEvents?.length ?? 0)
        + (area.moveYEvents?.length ?? 0)
        + (area.rotateEvents?.length ?? 0)
        + (area.scaleXEvents?.length ?? 0)
        + (area.scaleYEvents?.length ?? 0);
}

/* ------------------------------------------------------------------ *
 * 合成分组
 * ------------------------------------------------------------------ */

export interface NoiseAreaGroup {
    state: NoiseAreaState;
    /** 普通（非反转）噪域：组内取并集 */
    normal: NoiseArea[];
    /** 反转噪域：默认按奇偶覆盖做 XOR */
    invert: NoiseArea[];
}

export interface NoiseAreaComposition {
    disabled: NoiseAreaGroup;
    ready: NoiseAreaGroup;
    active: NoiseAreaGroup;
    options: NoiseAreaOptionsDataKPA2;
}

/**
 * 按状态分组噪域
 *
 * 组内普通矩形取并集，反转矩形默认按奇偶覆盖做 XOR；
 * `ignoreTripleInversion=true` 时仅在反转覆盖计数恰好为 1 时生效。
 * 最终组覆盖为「普通并集 XOR 反转覆盖」；高状态覆盖会先移除低状态材质。
 */
export function composeNoiseAreasAt(
    areas: NoiseArea[],
    beats: number,
    options: NoiseAreaOptionsDataKPA2 = {},
): NoiseAreaComposition {
    const disabled: NoiseAreaGroup = { state: NoiseAreaState.disabled, normal: [], invert: [] };
    const ready: NoiseAreaGroup = { state: NoiseAreaState.ready, normal: [], invert: [] };
    const active: NoiseAreaGroup = { state: NoiseAreaState.active, normal: [], invert: [] };
    for (const area of areas) {
        const state = area.getStateAt(beats);
        if (state === null) continue;
        const group = state === NoiseAreaState.active ? active
            : state === NoiseAreaState.ready ? ready
                : disabled;
        if (area.invert) group.invert.push(area);
        else group.normal.push(area);
    }
    return {
        disabled,
        ready,
        active,
        options: {
            ...(options.ignoreTripleInversion !== undefined
                ? { ignoreTripleInversion: options.ignoreTripleInversion }
                : {}),
        },
    };
}

/** 反转覆盖的计数是否命中（普通 XOR 用奇偶；ignoreTripleInversion 仅计数 === 1） */
export function invertCoverageHit(count: number, ignoreTripleInversion: boolean): boolean {
    if (ignoreTripleInversion) return count === 1;
    return (count & 1) === 1;
}

/* ------------------------------------------------------------------ *
 * 工具
 * ------------------------------------------------------------------ */

export const NOISE_AREA_CANVAS_WIDTH = 1350;
export const NOISE_AREA_CANVAS_HEIGHT = 900;

/**
 * 把 1350×900 画布坐标映射到 RPE 谱面视口归一化坐标
 *
 * `x = 2X/1350`、`y = 2Y/(900×aspect)`；`aspect` 为视口宽高比。
 */
export function noiseAreaCanvasToViewport(
    x: number,
    y: number,
    aspect: number,
): [number, number] {
    return [
        2 * x / NOISE_AREA_CANVAS_WIDTH,
        2 * y / (NOISE_AREA_CANVAS_HEIGHT * aspect),
    ];
}

/// #enddeclaration
