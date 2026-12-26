import type { Chart } from "../chart";
import type { PhiraAnimVar, PhiraAnimVarESType, PhiraEffect, PhiraTargetRange } from "../extraTypes";
import type { TimeT } from "../chartTypes";
import { err } from "../env";
import type { EventNodeSequence } from "../event";
import {
    EffectNodeSequence,
    EffectStartNode,
    PhiraEffectParser,
} from "../effect";
import TC from "../time";
import { NodeType, beatsToTimeT } from "../util";
import { ComplexOperation, Operation } from "./basic";

/** 特效上可直接修改的恒定属性 */
export type EffectPropName = "shader" | "global";

/** 纯校验时间元组，不产生告警日志 */
const isValidTimeT = (value: unknown): value is TimeT =>
    Array.isArray(value) && value.length === 3
    && value.every(item => typeof item === "number" && Number.isInteger(item))
    && value[2] > 0;

/**
 * 特效段的结束时间。
 *
 * 最后一个特效段的 `next` 直接是 TAIL（一直持续到谱面结束），没有结束节点
 * 可以读时间，按谱面有效拍数兜底 —— 否则读写 `node.next.time` 会拿到
 * `undefined`。
 */
function effectEndTime(chart: Chart, node: EffectStartNode): TimeT {
    const next = node.next;
    if (next.type === NodeType.TAIL) {
        return beatsToTimeT(Math.ceil(chart.getEffectiveBeats()));
    }
    return (next as { time: TimeT }).time;
}

/**
 * 找出谱面中"末尾不晚于`beats`"的首个特效序列
 * @returns 找不到时返回`null`
 */
function pickSequence(chart: Chart, beats: number): EffectNodeSequence | null {
    for (const seq of chart.effects) {
        let last: number | null = null;
        for (const node of seq.effects()) {
            last = TC.toBeats(effectEndTime(chart, node));
        }
        if (last !== null && last <= beats) {
            return seq;
        }
    }
    return null;
}

/**
 * 添加一个谱面级特效
 *
 * 特效以Phira数据的形式给出，内部转换成{@linkcode EffectStartNode}后插入
 * 谱面的特效序列。`line`缺省时自动挑选序列：优先放入第一个"末尾不早于
 * 该特效起点"的序列，都放不下则新开一条；显式给出`line`时若与既有特效
 * 重叠会抛错。
 *
 * @example
 * ```ts
 * operations.do(new EffectAddOperation(chart, {
 *     start: [2, 0, 1],
 *     end: [4, 0, 1],
 *     shader: "chromatic",
 *     vars: { power: 0.05 }
 * }));
 * ```
 * @since 2.3.0
 */
export class EffectAddOperation extends Operation {
    updatesEditor = true;
    /** 插入的序列，`do`时确定 */
    sequence!: EffectNodeSequence;
    /** 插入的特效起始节点，`do`时确定 */
    node!: EffectStartNode;
    /** 是否为本次操作新开的序列（撤销时要一并移除） */
    createdSequence = false;
    constructor(
        public chart: Chart,
        public effect: PhiraEffect,
        public line?: number
    ) {
        super();
        // 构造期就解析并校验，失败直接抛错
        EffectStartNode.fromPhiraEffect(effect, "effect");
    }
    do(chart: Chart) {
        if (!this.sequence || !chart.effects.includes(this.sequence)) {
            let target: EffectNodeSequence;
            if (this.line !== undefined) {
                const found = chart.effects[this.line];
                if (!found) {
                    throw err.EFFECT_NOT_FOUND(`effects[${this.line}]`);
                }
                target = found;
            } else {
                const picked = pickSequence(chart, TC.toBeats(this.effect.start));
                if (picked) {
                    target = picked;
                } else {
                    target = EffectNodeSequence.newEffectSeq(chart.effectiveBeats, chart.effects.length);
                    this.createdSequence = true;
                }
            }
            this.sequence = target;
        }
        this.node = EffectStartNode.fromPhiraEffect(this.effect, "effect");
        this.sequence.insertEffect(this.node, this.effect.end);
        if (this.createdSequence && !chart.effects.includes(this.sequence)) {
            chart.addEffectSequence(this.sequence);
        }
    }
    undo(chart: Chart) {
        this.sequence.removeEffect(this.node);
        if (this.createdSequence) {
            chart.removeEffectSequence(this.sequence);
            this.sequence = undefined as unknown as EffectNodeSequence;
        }
    }
}

/**
 * 移除一个谱面级特效段
 *
 * 采用"就地置空"实现，链表结构不变，撤销时按原值恢复。
 *
 * @example
 * ```ts
 * operations.do(new EffectRemoveOperation(chart, chart.getActiveEffects(4)[0]));
 * ```
 * @since 2.3.0
 */
export class EffectRemoveOperation extends Operation {
    updatesEditor = true;
    sequence: EffectNodeSequence;
    originalShader: string;
    originalGlobal: boolean;
    originalVars: Map<string, EventNodeSequence<PhiraAnimVarESType>>;
    constructor(public chart: Chart, public node: EffectStartNode) {
        super();
        const seq = node.parentSeq;
        if (!(seq instanceof EffectNodeSequence) || node.isEmpty()) {
            this.ineffective = true;
            return;
        }
        this.sequence = seq;
        this.originalShader = node.value;
        this.originalGlobal = node.global;
        this.originalVars = node.vars;
    }
    do() {
        this.sequence.removeEffect(this.node);
    }
    undo() {
        this.node.value = this.originalShader;
        this.node.global = this.originalGlobal;
        this.node.vars = this.originalVars;
        const end = this.node.next;
        if (end.type !== 1 /* TAIL */) {
            (end as { value: string }).value = this.originalShader;
        }
    }
}

/**
 * 修改特效的着色器名或`global`标志
 *
 * 这两个属性在段内恒定，直接改节点字段即可。时间的修改请用
 * {@linkcode EffectTimeChangeOperation} / {@linkcode EffectMoveOperation}。
 *
 * @example
 * ```ts
 * // 让特效也影响UI
 * operations.do(new EffectPropChangeOperation(chart, node, "global", true));
 * ```
 * @template T - 要修改的属性名
 * @since 2.3.0
 */
export class EffectPropChangeOperation<T extends EffectPropName> extends Operation {
    updatesEditor = true;
    originalValue: T extends "shader" ? string : boolean;
    /** 修改 shader 时保留的 uniform 名；未提供表示不清理旧变量 */
    keepUniforms?: ReadonlySet<string>;
    /** 本次 do 删掉的变量，撤销 / 合并改写时恢复 */
    private removedVars?: Map<string, EventNodeSequence<PhiraAnimVarESType>>;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        public field: T,
        public value: T extends "shader" ? string : boolean,
        keepUniforms?: readonly string[]
    ) {
        super();
        if (field === "shader") {
            if (typeof this.value !== "string" || this.value === "") {
                throw err.INVALID_EFFECT_SHADER("effect.shader", this.value);
            }
            this.originalValue = node.value as T extends "shader" ? string : boolean;
            if (keepUniforms) {
                this.keepUniforms = new Set(keepUniforms);
            }
        } else {
            if (typeof this.value !== "boolean") {
                throw err.INVALID_EFFECT_GLOBAL("effect.global", this.value);
            }
            this.originalValue = node.global as T extends "shader" ? string : boolean;
        }
        if (this.value === this.originalValue) {
            this.ineffective = true;
        }
    }
    do() {
        if (this.field === "shader") {
            this.node.value = this.value as string;
            this.pruneVars();
        } else {
            this.node.global = this.value as boolean;
        }
        this.syncEndValue();
    }
    undo() {
        if (this.field === "shader") {
            this.node.value = this.originalValue as string;
            this.restoreVars();
        } else {
            this.node.global = this.originalValue as boolean;
        }
        this.syncEndValue();
    }
    override rewrite(operation: EffectPropChangeOperation<T>, chart: Chart): boolean {
        if (operation.node === this.node && operation.field === this.field) {
            this.value = operation.value;
            if (this.field === "shader") {
                this.node.value = this.value as string;
                // 连续改 shader：先把上次删掉的变量还原，再按新着色器的 uniform 重新清理
                this.restoreVars();
                this.keepUniforms = operation.keepUniforms;
                this.pruneVars();
            } else {
                this.node.global = this.value as boolean;
            }
            this.syncEndValue();
            return true;
        }
        return false;
    }
    /** 结束节点的值与起始节点保持一致 */
    private syncEndValue() {
        const end = this.node.next;
        if (end.type !== 1 /* TAIL */) {
            (end as { value: string }).value = this.node.value;
        }
    }
    /** 换着色器后删掉新着色器不再声明的 uniform 序列 */
    private pruneVars() {
        if (!this.keepUniforms) return;
        this.removedVars = new Map();
        for (const [name, seq] of [...this.node.vars]) {
            if (!this.keepUniforms.has(name)) {
                this.removedVars.set(name, seq);
                this.node.vars.delete(name);
            }
        }
    }
    /** 撤销 / 合并改写时把删掉的 uniform 序列按原对象恢复 */
    private restoreVars() {
        if (!this.removedVars) return;
        for (const [name, seq] of this.removedVars) {
            this.node.vars.set(name, seq);
        }
        this.removedVars = undefined;
    }
}

/**
 * 修改特效的作用范围（`targetRange`）
 *
 * `null`表示不限制作用范围（作用于整个谱面）。`global`为`true`时该字段无效，
 * 是否互斥由调用方（编辑界面）负责。
 *
 * @example
 * ```ts
 * operations.do(new EffectTargetRangeChangeOperation(chart, node, {
 *     minZIndex: 0,
 *     maxZIndex: 9,
 *     exclusive: false
 * }));
 * operations.do(new EffectTargetRangeChangeOperation(chart, node, null));
 * ```
 * @since 3.0.0
 */
export class EffectTargetRangeChangeOperation extends Operation {
    updatesEditor = true;
    originalValue: PhiraTargetRange | null;
    value: PhiraTargetRange | null;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        value: PhiraTargetRange | null
    ) {
        super();
        if (value !== null) {
            if (
                typeof value !== "object" || Array.isArray(value)
                || typeof value.minZIndex !== "number"
                || typeof value.maxZIndex !== "number"
                || !Number.isFinite(value.minZIndex)
                || !Number.isFinite(value.maxZIndex)
                || !(value.maxZIndex > value.minZIndex)
                || (value.exclusive !== undefined && typeof value.exclusive !== "boolean")
            ) {
                throw err.INVALID_EFFECT_TARGET_RANGE("effect.targetRange", value);
            }
            this.value = {
                minZIndex: value.minZIndex,
                maxZIndex: value.maxZIndex,
                exclusive: value.exclusive === true,
            };
        } else {
            this.value = null;
        }
        this.originalValue = node.targetRange
            ? {
                minZIndex: node.targetRange.minZIndex,
                maxZIndex: node.targetRange.maxZIndex,
                exclusive: node.targetRange.exclusive === true,
            }
            : null;
        if (
            (this.originalValue === null && this.value === null)
            || (
                this.originalValue !== null && this.value !== null
                && this.originalValue.minZIndex === this.value.minZIndex
                && this.originalValue.maxZIndex === this.value.maxZIndex
                && this.originalValue.exclusive === this.value.exclusive
            )
        ) {
            this.ineffective = true;
        }
    }
    do() {
        this.node.targetRange = this.value ? { ...this.value } : null;
    }
    undo() {
        this.node.targetRange = this.originalValue ? { ...this.originalValue } : null;
    }
    override rewrite(operation: EffectTargetRangeChangeOperation, chart: Chart): boolean {
        if (operation.node === this.node) {
            this.value = operation.value ? { ...operation.value } : null;
            this.node.targetRange = this.value ? { ...this.value } : null;
            return true;
        }
        return false;
    }
}

/**
 * 启用特效的作用范围：关闭 `global` 并写入 `targetRange`。
 *
 * `global` 与 `targetRange` 互斥，编辑面板打开作用范围时通常要一起改；
 * 单独在面板里拼两条会让操作栈显示成 `ComplexOperation`。
 *
 * @example
 * ```ts
 * operations.do(new EffectTargetRangeEnableOperation(chart, node, {
 *     minZIndex: 0,
 *     maxZIndex: 9,
 * }));
 * ```
 * @since 3.0.0
 */
export class EffectTargetRangeEnableOperation extends ComplexOperation<Operation[]> {
    updatesEditor = true;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        range: PhiraTargetRange
    ) {
        const ops: Operation[] = [];
        if (node.global) {
            ops.push(new EffectPropChangeOperation(chart, node, "global", false));
        }
        if (!node.targetRange) {
            ops.push(new EffectTargetRangeChangeOperation(chart, node, range));
        }
        super(...ops);
        if (ops.length === 0) this.ineffective = true;
    }
}

/**
 * 修改特效的起止时间
 *
 * 内部调用{@linkcode EffectNodeSequence.setEffectTime}原地修改链表，
 * **节点对象不变**，外部引用保持有效。
 *
 * @example
 * ```ts
 * operations.do(new EffectTimeChangeOperation(chart, node, [3, 0, 1], [6, 0, 1]));
 * ```
 * @since 2.3.0
 */
export class EffectTimeChangeOperation extends Operation {
    updatesEditor = true;
    sequence: EffectNodeSequence;
    originalStart: TimeT;
    originalEnd: TimeT;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        public startTime: TimeT,
        public endTime: TimeT
    ) {
        super();
        const seq = node.parentSeq;
        if (!(seq instanceof EffectNodeSequence) || node.isEmpty()) {
            this.ineffective = true;
            return;
        }
        if (!isValidTimeT(startTime) || !isValidTimeT(endTime)) {
            throw err.INVALID_EFFECT_TIME("effect", startTime);
        }
        if (!TC.gt(endTime, startTime)) {
            throw err.EFFECT_END_NOT_AFTER_START("effect", startTime, endTime);
        }
        this.sequence = seq;
        this.originalStart = node.time;
        this.originalEnd = effectEndTime(chart, node);
        if (TC.eq(startTime, this.originalStart) && TC.eq(endTime, this.originalEnd)) {
            this.ineffective = true;
        }
    }
    do() {
        this.sequence.setEffectTime(this.node, this.startTime, this.endTime);
    }
    undo() {
        this.sequence.setEffectTime(this.node, this.originalStart, this.originalEnd);
    }
    override rewrite(operation: EffectTimeChangeOperation, chart: Chart): boolean {
        if (operation.node === this.node) {
            this.startTime = operation.startTime;
            this.endTime = operation.endTime;
            this.sequence.setEffectTime(this.node, this.startTime, this.endTime);
            return true;
        }
        return false;
    }
}

/**
 * 整体平移一个特效（保持时长不变）
 *
 * 与{@linkcode EffectTimeChangeOperation}一样原地修改，节点对象不变。
 *
 * @example
 * ```ts
 * // 往后挪1拍
 * operations.do(new EffectMoveOperation(chart, node, [1, 0, 1]));
 * ```
 * @since 2.3.0
 */
export class EffectMoveOperation extends Operation {
    updatesEditor = true;
    sequence: EffectNodeSequence;
    originalStart: TimeT;
    originalEnd: TimeT;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        public delta: TimeT
    ) {
        super();
        const seq = node.parentSeq;
        if (!(seq instanceof EffectNodeSequence) || node.isEmpty()) {
            this.ineffective = true;
            return;
        }
        if (!isValidTimeT(delta)) {
            throw err.INVALID_EFFECT_TIME("effect delta", delta);
        }
        const newStart = TC.vadd(node.time, delta);
        if (!TC.gt(newStart, [0, 0, 1]) && !TC.eq(newStart, [0, 0, 1])) {
            throw err.INVALID_EFFECT_TIME("effect.start after moving", newStart);
        }
        this.sequence = seq;
        this.originalStart = node.time;
        this.originalEnd = effectEndTime(chart, node);
        if (delta[0] === 0 && delta[1] === 0) {
            this.ineffective = true;
        }
    }
    do() {
        this.sequence.setEffectTime(
            this.node,
            TC.vadd(this.originalStart, this.delta),
            TC.vadd(this.originalEnd, this.delta)
        );
    }
    undo() {
        this.sequence.setEffectTime(this.node, this.originalStart, this.originalEnd);
    }
    override rewrite(operation: EffectMoveOperation, chart: Chart): boolean {
        if (operation.node === this.node) {
            this.delta = TC.vadd(this.delta, operation.delta);
            this.sequence.setEffectTime(
                this.node,
                TC.vadd(this.originalStart, this.delta),
                TC.vadd(this.originalEnd, this.delta)
            );
            return true;
        }
        return false;
    }
}

/**
 * 设置特效的一个着色器uniform变量
 *
 * 值可以是常量，也可以是关键帧数组；关键帧数组会经
 * {@linkcode PhiraEffectParser.parseAnimVar} 规范化——
 * 越出特效区间的关键帧时间会被裁剪进来，无效值直接抛错。
 *
 * @example
 * ```ts
 * // 常量
 * operations.do(new EffectVarChangeOperation(chart, node, "sampleCount", 5));
 * // 动画
 * operations.do(new EffectVarChangeOperation(chart, node, "power", [
 *     { start: 0, end: 0.1, startTime: [2, 0, 1], endTime: [4, 0, 1], easingType: 2 }
 * ]));
 * ```
 * @since 2.3.0
 */
export class EffectVarChangeOperation extends Operation {
    updatesEditor = true;
    /** 变量此前是否存在 */
    hasOriginal: boolean;
    originalValue?: EventNodeSequence<PhiraAnimVarESType>;
    value: PhiraAnimVar<PhiraAnimVarESType>;
    constructor(
        public chart: Chart,
        public node: EffectStartNode,
        public name: string,
        value: PhiraAnimVar<PhiraAnimVarESType>
    ) {
        super();
        const pos = `effect.vars.${name}`;
        const startTime = node.time;
        const endTime = effectEndTime(chart, node);
        // 规范化（含越界裁剪），无效时抛错
        const parsed = PhiraEffectParser.parseAnimVar(value, pos, startTime, endTime);
        if (parsed === undefined) {
            throw err.INVALID_EFFECT_ANIM_VAR(pos, value);
        }
        this.value = parsed;
        if (node.vars.has(name)) {
            this.hasOriginal = true;
            this.originalValue = node.vars.get(name);
        } else {
            this.hasOriginal = false;
        }
    }
    do() {
        const seq = PhiraEffectParser.animVarToSequence(
            this.value,
            this.node.time,
            effectEndTime(this.chart, this.node),
            `effect.vars.${this.name}`
        );
        if (seq) {
            this.node.vars.set(this.name, seq);
        }
    }
    undo() {
        if (this.hasOriginal) {
            this.node.vars.set(this.name, this.originalValue!);
        } else {
            this.node.vars.delete(this.name);
        }
    }
    override rewrite(operation: EffectVarChangeOperation, chart: Chart): boolean {
        if (operation.node === this.node && operation.name === this.name) {
            this.value = operation.value;
            const seq = PhiraEffectParser.animVarToSequence(
                this.value,
                this.node.time,
                effectEndTime(chart, this.node),
                `effect.vars.${this.name}`
            );
            if (seq) {
                this.node.vars.set(this.name, seq);
            }
            return true;
        }
        return false;
    }
}

/**
 * 删除特效的一个着色器uniform变量
 *
 * 撤销时按原值恢复。变量不存在时操作无效。
 *
 * @example
 * ```ts
 * operations.do(new EffectVarRemoveOperation(chart, node, "sampleCount"));
 * ```
 * @since 2.3.0
 */
export class EffectVarRemoveOperation extends Operation {
    updatesEditor = true;
    originalValue: EventNodeSequence<PhiraAnimVarESType>;
    constructor(public chart: Chart, public node: EffectStartNode, public name: string) {
        super();
        const seq = node.vars.get(name);
        if (!seq) {
            this.ineffective = true;
            return;
        }
        this.originalValue = seq;
    }
    do() {
        this.node.vars.delete(this.name);
    }
    undo() {
        this.node.vars.set(this.name, this.originalValue);
    }
}

/**
 * 着色器源码变化后，清理引用它的特效段上不再声明的 uniform 动画变量
 *
 * 按 `keepUniforms`（新着色器声明的 uniform 名）扫描整张谱面，只处理
 * `node.value === shader` 的节点；撤销时按原对象恢复，所有节点合在一条操作里，
 * 保存着色器后只需要一步撤销。
 *
 * 被删掉的变量序列如果已经没有任何特效段 / 视频引用，会一并从
 * `chart.sequenceMap` 摘掉，避免之后重新添加同名变量时拿到 `.2` 后缀；
 * 撤销时再挂回去（名字被新序列占用时按既有规则追加序号）。
 *
 * @example
 * ```ts
 * operations.do(new EffectShaderVarsPruneOperation(chart, "/shaders/glow.glsl", ["power", "offset"]));
 * ```
 * @since 3.0.1
 */
export class EffectShaderVarsPruneOperation extends Operation {
    updatesEditor = true;
    /** 每个被清理的节点 -> 被删掉的变量 */
    private removed: {
        node: EffectStartNode;
        vars: Map<string, EventNodeSequence<PhiraAnimVarESType>>;
    }[] = [];
    /** 从 sequenceMap 摘掉的序列（撤销时挂回） */
    private detached: EventNodeSequence<PhiraAnimVarESType>[] = [];

    constructor(
        public chart: Chart,
        public shader: string,
        keepUniforms: readonly string[]
    ) {
        super();
        const keep = new Set(keepUniforms);
        for (const sequence of chart.effects) {
            for (const node of sequence.effects()) {
                if (node.value !== shader) continue;
                const vars = new Map<string, EventNodeSequence<PhiraAnimVarESType>>();
                for (const [name, seq] of node.vars) {
                    if (!keep.has(name)) vars.set(name, seq);
                }
                if (vars.size > 0) this.removed.push({ node, vars });
            }
        }
        if (this.removed.length === 0) {
            this.ineffective = true;
        }
    }

    do() {
        for (const entry of this.removed) {
            for (const name of entry.vars.keys()) {
                entry.node.vars.delete(name);
            }
        }
        this.detachOrphans();
    }

    undo() {
        for (const entry of this.removed) {
            for (const [name, seq] of entry.vars) {
                entry.node.vars.set(name, seq);
            }
        }
        for (const seq of this.detached) {
            if (this.chart.sequenceMap.get(seq.id) === seq) continue;
            if (!this.chart.sequenceMap.has(seq.id)) {
                this.chart.sequenceMap.set(seq.id, seq);
            } else {
                this.chart.registerAnimVarSequence(seq, seq.id);
            }
        }
        this.detached = [];
    }

    /** 被删掉的序列如果已经没有任何引用，从 sequenceMap 摘掉 */
    private detachOrphans() {
        const referenced = new Set<EventNodeSequence<any>>();
        for (const sequence of this.chart.effects) {
            for (const effect of sequence.effects()) {
                for (const [, varSeq] of effect.vars) {
                    referenced.add(varSeq);
                }
            }
        }
        for (const video of this.chart.videos) {
            if (video.alpha) referenced.add(video.alpha);
            if (video.dim) referenced.add(video.dim);
        }
        this.detached = [];
        for (const entry of this.removed) {
            for (const seq of entry.vars.values()) {
                if (referenced.has(seq)) continue;
                if (this.chart.sequenceMap.get(seq.id) !== seq) continue;
                this.chart.sequenceMap.delete(seq.id);
                this.detached.push(seq);
            }
        }
    }
}
