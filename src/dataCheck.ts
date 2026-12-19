/**
 * 谱面原始 JSON 的**形状**检查。
 *
 * 只查"明显不是那个东西"的字段（类型不对、时间元组不是三元数组），不查
 * 语义（比如 Hold 的结束时间早于开始时间 —— 那属于各自的容错逻辑）。
 *
 * 发现问题的做法是往 {@linkcode KPAError.buffer} 里记一条 warning，**不抛**：
 * 谱面往往只是某几个音符写坏了，没必要整张打不开。调用方（桌面 / 移动端）
 * 在加载完成后读 buffer，提示用户去错误列表看。
 *
 * 挂载点放在**父级容器**的解析循环里、构造节点之前 —— 这样不侵入
 * `Note` / `EventStartNode` 的构造器（它们现在没有、也不该有校验）。
 */
import type { EventDataKPA2, EventNodeHeadDataKPA3, EventNodePairDataKPA3, NoteDataKPA } from "./chartTypes";
import { err } from "./env";
import { checkType } from "./util";

/** `TimeT` 的形状：`[拍, 分子, 分母]` */
const TIME_TUPLE = ["number", "number", "number"];

/** 把实际值描述成一句短文本，塞进错误信息里 */
function describe(value: unknown): string {
    if (value === undefined) return "undefined";
    if (value === null) return "null";
    if (Array.isArray(value)) return `[${value.map(describe).join(", ")}]`;

    if (typeof value === "object") {
        try {
            return JSON.stringify(value)?.slice(0, 60) ?? "object";
        } catch {
            return "object";
        }
    }

    return String(value);
}

function report(
    report: (
        pos: string,
        field: string,
        expected: string,
        seen: string,
    ) => void,
    pos: string,
    field: string,
    expected: string,
    seen: unknown,
): void {
    const text = describe(seen);

    report(pos, field, expected, text);
}

/** 音符的必填字段 → 期望形状 */
const NOTE_FIELDS: Array<[keyof NoteDataKPA, string | string[]]> = [
    ["type", "int[1,4]"],
    ["startTime", TIME_TUPLE],
    ["endTime", TIME_TUPLE],
    ["positionX", "number"],
    ["above", "int[0,2]"],
    ["alpha", "number"],
    ["isFake", "int[0,1]"],
    ["size", "number"],
    ["speed", "number"],
];

/** 音符的可选字段：只在写入时才查，缺省是合法的 */
const NOTE_OPTIONAL_FIELDS: Array<[keyof NoteDataKPA, string | string[]]> = [
    ["visibleTime", "number"],
    ["yOffset", "number"],
];

/**
 * 检查一个音符的原始数据。
 *
 * @param data 原始 JSON（还没进 `Note` 构造函数）
 * @param pos 位置描述，形如 `#0.notes[3]`，会进错误信息
 */
export function checkNoteDataShape(data: NoteDataKPA, pos: string): void {
    const handle = (
        _pos: string,
        field: string,
        expected: string,
        seen: string,
    ): void => {
        err.INVALID_NOTE_DATA_SHAPE(_pos, field, expected, seen).warn(
            _pos,
            field,
            expected,
            seen,
        );
    };

    for (const [field, expected] of NOTE_FIELDS) {
        const value = data?.[field];

        if (!checkType(value, expected)) {
            report(handle, pos, field, String(expected), value);
        }
    }

    for (const [field, expected] of NOTE_OPTIONAL_FIELDS) {
        const value = data?.[field];

        if (value === undefined || value === null) continue;

        if (!checkType(value, expected)) {
            report(handle, pos, field, String(expected), value);
        }
    }
}

/**
 * 检查一个事件（一对 start / end）的原始数据。
 *
 * 值和求值器的**类型**依序列而定（数值 / 文本 / 颜色），这里只查所有序列
 * 共有的部分：时间元组、求值器是个带数字 `type` 的对象、宏链接是数组。
 *
 * @param data 原始 JSON（还没进 `createEventFromData`）
 * @param pos 位置描述，形如 `#0.moveX.events[2]`
 */
function eventShapeWarn(pos: string, field: string, expected: string, seen: string): void {
    err.INVALID_EVENT_DATA_SHAPE(pos, field, expected, seen).warn(pos, field, expected, seen);
}

/** 求值器字段形状：必须是个带数字 `type` 的对象 */
function checkEvaluatorShape(data: { evaluator?: unknown } | undefined, pos: string): void {
    const evaluator = data?.evaluator as { type?: unknown } | undefined;

    if (!evaluator || typeof evaluator !== "object") {
        report(eventShapeWarn, pos, "evaluator", "object", evaluator);
    } else if (!checkType(evaluator.type, "number")) {
        report(eventShapeWarn, pos, "evaluator.type", "number", evaluator.type);
    }
}

/** 宏链接字段必须是数组（可缺省） */
function checkLinkedMacroShape(
    data: Record<string, unknown> | undefined,
    fields: readonly string[],
    pos: string,
): void {
    for (const field of fields) {
        const value = data?.[field];

        if (value === undefined || value === null) continue;

        if (!Array.isArray(value)) {
            report(eventShapeWarn, pos, field, "Array", value);
        }
    }
}

export function checkEventDataShape(data: EventDataKPA2<any>, pos: string): void {
    if (!checkType(data?.startTime, TIME_TUPLE)) {
        report(eventShapeWarn, pos, "startTime", "TimeT", data?.startTime);
    }

    if (!checkType(data?.endTime, TIME_TUPLE)) {
        report(eventShapeWarn, pos, "endTime", "TimeT", data?.endTime);
    }

    checkEvaluatorShape(data, pos);
    checkLinkedMacroShape(data as unknown as Record<string, unknown>, ["startLinkedMacro", "endLinkedMacro"], pos);
}

/**
 * 检查KPA3的一对背靠背节点的原始数据。
 *
 * 和{@linkcode checkEventDataShape}同一套口径，只是时间字段从
 * `startTime`/`endTime`换成了共用的`time`。
 *
 * @param data 原始 JSON（还没进`fromKPA3JSON`）
 * @param pos 位置描述，形如 `#0.moveX.pairs[1]`
 * @since 3.0.0
 */
export function checkEventPairDataShape(data: EventNodePairDataKPA3<any>, pos: string): void {
    if (!checkType(data?.time, TIME_TUPLE)) {
        report(eventShapeWarn, pos, "time", "TimeT", data?.time);
    }

    checkEvaluatorShape(data, pos);
    checkLinkedMacroShape(data as unknown as Record<string, unknown>, ["startLinkedMacro", "endLinkedMacro"], pos);
}

/**
 * 检查KPA3首节点的原始数据。
 *
 * @param data 原始 JSON（还没进`fromKPA3JSON`）
 * @param pos 位置描述，形如 `#0.moveX.head`
 * @since 3.0.0
 */
export function checkEventHeadDataShape(data: EventNodeHeadDataKPA3<any>, pos: string): void {
    checkEvaluatorShape(data, pos);
    checkLinkedMacroShape(data as unknown as Record<string, unknown>, ["linkedMacro"], pos);
}
