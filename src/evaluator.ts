import {
    Easing,
    linearEasing,
    NormalEasing,
    rpeEasingArray,
} from "./easing";


import TC from "./time";

import type { EventEndNode, EventStartNode, NonLastStartNode } from "./event";
import { EasingType, EvaluatorType, EventValueType, EventValueTypeOfType, InterpreteAs, MacroEvaluatorBodyData, MacroEvaluatorDataKPA2, type ColorEasedEvaluatorKPA2, type EvaluatorDataKPA2, type EventValueESType, type ExpressionEvaluatorDataKPA2, type NumericEasedEvaluatorKPA2, type PhiraAnimVarESType, type RGB, type TextEasedEvaluatorKPA2 } from "./chartTypes";
import type { JudgeLine } from "./judgeline";
import { Chart } from "./chart";
import { EVENT_MACROS } from "./macro";
import { type TimeCalculator } from "./bpm";
import { ExpressionEvaluatorContext, getExpressionEvaluatorContext } from "./expressionEvaluatorContext";


/// #declaration:global

/**
 * **求值器**
 * 
 * 基于给定的事件和拍数，返回事件在此点的值。
 * 
 * 被求值的事件必须是拥有下一个节点的事件。序列尾部的节点（与尾节点相连的节点）不能被求值。
 * @immutable
 * @since 2.0.0
 */
export abstract class Evaluator<T extends EventValueESType> {
    abstract eval(event: NonLastStartNode<T>, beats: number): T;
    abstract eval(event: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
    /** 常量求值器没有可导出的数据，允许返回null */
    abstract dumpFor(node: EventStartNode<T>): EvaluatorDataKPA2<T> | null;
}

export class ConstEvaluator<T extends EventValueESType> extends Evaluator<T> {
    constructor() {
        super()
    }
    eval(event: NonLastStartNode<T>, beats: number): T;
    eval(event: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
    eval(event: NonLastStartNode<T>, seconds: number, timeCalculator?: unknown): T {
        return event.value;
    }
    dumpFor(node: EventStartNode<T>): EvaluatorDataKPA2<T> | null {
        return null;
    }
}

export const CONST_EVALUATOR: ConstEvaluator<any> = new ConstEvaluator();

const clamp = (left: number, right: number, val: number) =>
    left > val ? left : right < val ? right : val;

export abstract class EasedEvaluator<T extends EventValueESType> extends Evaluator<T> {
    readonly easing: Easing;
    constructor(easing: Easing) {
        super();
        this.easing = easing;
    }
    override eval(startNode: NonLastStartNode<T>, beats: number): T;
    override eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
    override eval(startNode: NonLastStartNode<T>, beatsOrSeconds: number, timeCalculator?: TimeCalculator): T {
        const next = startNode.next;
        const nextValue = startNode.next.value;
        const value = startNode.value;
        if (nextValue === value) {
            return value;
        }
        if (timeCalculator) {
            // 注意这个和下面那个API设计得不一样
            const startSecs = timeCalculator.toSeconds(TC.toBeats(startNode.time));
            const endSecs = timeCalculator.toSeconds(TC.toBeats(next.time));
            const current = beatsOrSeconds - startSecs;
            const timeDelta = endSecs - startSecs;
            return this.convert(value, nextValue, this.easing.getValue(clamp(0, 1, current / timeDelta)));
        } else {
            const timeDelta = TC.getDelta(next.time, startNode.time)
            const current = beatsOrSeconds - TC.toBeats(startNode.time)
            // 其他类型，包括普通缓动和非钩定模板缓动
            return this.convert(value, nextValue, this.easing.getValue(clamp(0, 1, current / timeDelta)));
        }
    }
    abstract convert(start: T, end: T, progress: number): T;
    /**
     * 派生一个类型相同但使用不同缓动的求值器
     * @param easing 
     * @returns 
     */
    abstract deriveWithEasing(easing: Easing): EasedEvaluator<T>;

    static getEvaluatorFromEasing<T extends EventValueESType>(type: EventValueTypeOfType<T>, easing: Easing, interpretedAs?: InterpreteAs): EasedEvaluatorOfType<T> {
        const easingIsNormal = easing instanceof NormalEasing;
        switch (type) {
            case EventValueType.numeric:
                return easingIsNormal
                    ? NumericEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new NumericEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.color:
                return easingIsNormal
                    ? ColorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new ColorEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.vector:
                return easingIsNormal
                    ? VectorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId] as EasedEvaluatorOfType<T>
                    : new VectorEasedEvaluator(easing) as EasedEvaluatorOfType<T>;
            case EventValueType.text:
                return easingIsNormal
                    ? TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[easing.rpeId][interpretedAs ?? InterpreteAs.str] as EasedEvaluatorOfType<T>
                    : new TextEasedEvaluator(easing, interpretedAs) as EasedEvaluatorOfType<T>
        }
    }
}

export type EasedEvaluatorOfType<T extends EventValueESType> =
    T extends number ? NumericEasedEvaluator
    : T extends RGB ? ColorEasedEvaluator
    : T extends string ? TextEasedEvaluator
    : VectorEasedEvaluator;
export type EasedEvaluatorConstructorOfType<T extends EventValueESType> = T extends number ? typeof NumericEasedEvaluator : T extends RGB ? typeof ColorEasedEvaluator : T extends string ? typeof TextEasedEvaluator : typeof VectorEasedEvaluator;

export class NumericEasedEvaluator extends EasedEvaluator<number> {
    constructor(easing: Easing) {
        super(easing);
    }
    private cache?: NumericEasedEvaluatorKPA2
    override dumpFor(): NumericEasedEvaluatorKPA2 {
        return this.cache ??= {
            type: EvaluatorType.eased,
            easing: this.easing.dump()
        }
    }
    override convert(start: number, end: number, progress: number): number {
        return start + progress * (end - start);
    }
    static default = new NumericEasedEvaluator(linearEasing);
    static evaluatorsOfNormalEasing: NumericEasedEvaluator[] = rpeEasingArray.map(easing => new NumericEasedEvaluator(easing));
    override deriveWithEasing(easing: Easing): NumericEasedEvaluator {
        if (easing instanceof NormalEasing) {
            // rpeId 无效时退回默认（线性），别把 undefined 交给调用方
            return NumericEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId]
                ?? NumericEasedEvaluator.default;
        } else {
            return new NumericEasedEvaluator(easing);
        }
    }
}

export class ColorEasedEvaluator extends EasedEvaluator<RGB> {
    constructor(easing: Easing) {
        super(easing);
    }
    override dumpFor(): ColorEasedEvaluatorKPA2 {
        return {
            type: EvaluatorType.eased,
            easing: this.easing.dump()
        }
    }
    override convert(start: RGB, end: RGB, progress: number): RGB {
        const r = start[0] === end[0] ? start[0] : start[0] + (end[0] - start[0]) * progress;
        const g = start[1] === end[1] ? start[1] : start[1] + (end[1] - start[1]) * progress;
        const b = start[2] === end[2] ? start[2] : start[2] + (end[2] - start[2]) * progress;
        return [r, g, b];
    }
    static default = new ColorEasedEvaluator(linearEasing);
    static evaluatorsOfNormalEasing: ColorEasedEvaluator[] = rpeEasingArray.map(easing => new ColorEasedEvaluator(easing));
    override deriveWithEasing(easing: Easing): ColorEasedEvaluator {
        if (easing instanceof NormalEasing) {
            return ColorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId];
        } else {
            return new ColorEasedEvaluator(easing);
        }
    }
}


/**
 * 数值向量缓动求值器
 *
 * 逐分量线性插值，用于Phira特效的vec2/vec3/vec4型uniform变量。
 *
 * @since 2.3.0
 */
export class VectorEasedEvaluator extends EasedEvaluator<PhiraAnimVarESType> {
    constructor(easing: Easing) {
        super(easing);
    }
    private cache?: NumericEasedEvaluatorKPA2
    override dumpFor(): NumericEasedEvaluatorKPA2 {
        return this.cache ??= {
            type: EvaluatorType.eased,
            easing: this.easing.dump()
        }
    }
    override convert(start: PhiraAnimVarESType, end: PhiraAnimVarESType, progress: number): PhiraAnimVarESType {
        const from = start as number[];
        const to = end as number[];
        return from.map((value, i) => value + (to[i] - value) * progress) as PhiraAnimVarESType;
    }
    static default = new VectorEasedEvaluator(linearEasing);
    static evaluatorsOfNormalEasing: VectorEasedEvaluator[] = rpeEasingArray.map(easing => new VectorEasedEvaluator(easing));
    override deriveWithEasing(easing: Easing): VectorEasedEvaluator {
        if (easing instanceof NormalEasing) {
            return VectorEasedEvaluator.evaluatorsOfNormalEasing[easing.rpeId];
        } else {
            return new VectorEasedEvaluator(easing);
        }
    }
}

/**
 * 文本缓动求值器
 * 
 * 文本缓动求值器可以将文本解读为字符串、浮点数和整形。
 * 
 * 行为与RPE的`%P%`相似
 */
export class TextEasedEvaluator extends EasedEvaluator<string> {
    constructor(easing: Easing,
        public readonly interpretedAs: InterpreteAs = InterpreteAs.str
    )
    {
        super(easing);
    }
    override dumpFor(): TextEasedEvaluatorKPA2 {
        return {
            type: EvaluatorType.eased,
            easing: this.easing.dump(),
            interpretedAs: this.interpretedAs
        }
    }
    override convert(value: string, nextValue: string, progress: number): string {
        const interpretedAs = this.interpretedAs;
        if (interpretedAs === InterpreteAs.float) {
            const start = parseFloat(value);
            const delta = parseFloat(nextValue) - start;
            return (start + progress * delta).toFixed(3) + "";
        } else if (interpretedAs === InterpreteAs.int) {
            const start = parseInt(value);
            const delta = parseInt(nextValue) - start;
            return start + Math.floor(progress * delta) + "";
        } else 
            if (value.startsWith(nextValue)) {
                const startLen = value.length;
                const deltaLen = nextValue.length - startLen;
                const len = startLen + Math.floor(deltaLen * progress);
                return value.substring(0, len);
            } else if ((nextValue).startsWith(value)) {
                const startLen = value.length;
                const deltaLen = (nextValue).length - startLen;
                const len = startLen + Math.floor(deltaLen * progress);
                return (nextValue).substring(0, len);
            }
        else {
            return value;
        }
    }
    static default = new TextEasedEvaluator(linearEasing, InterpreteAs.str);
    static evaluatorsOfNoEzAndItpAs: TextEasedEvaluator[][] = rpeEasingArray.map(easing => [
        new TextEasedEvaluator(easing, InterpreteAs.str),
        new TextEasedEvaluator(easing, InterpreteAs.int),
        new TextEasedEvaluator(easing, InterpreteAs.float),
    ]);
    override deriveWithEasing(easing: Easing): EasedEvaluator<string> {
        if (easing instanceof NormalEasing) {
            return TextEasedEvaluator.evaluatorsOfNoEzAndItpAs[easing.rpeId][this.interpretedAs];
        } else {
            return new TextEasedEvaluator(easing, this.interpretedAs);
        }
    }
}



export class MacroEvaluator<T extends EventValueESType> extends Evaluator<T> {
    readonly consumers: Map<EventStartNode<T>, ExpressionEvaluator<T>> = new Map();
    constructor(public expression: string, public id: string) {
        super();
    }
    compile(node: EventStartNode<T>, chart: Chart): ExpressionEvaluator<T> {
        const jsExpr = this.expression
        .replace(/@([a-z\.]+)/, (_match, k: string) => {
            // 注意：回调的第一个参数是完整匹配（含@），这里要用捕获组的内容
            return JSON.stringify(EVENT_MACROS[k as keyof typeof EVENT_MACROS](node as EventStartNode<any>, chart)) + " "
        }).replace(/@\{\{(.+?)\}\}/g, (_match, expr: string) => {
            const replaced = expr.replace(new RegExp(Object.keys(EVENT_MACROS).join("|"), "g"), (k) => {
                return JSON.stringify(EVENT_MACROS[k as keyof typeof EVENT_MACROS](node as EventStartNode<any>, chart)) + " "
            });
            return JSON.stringify(new Function("return " + replaced)()) + " ";
        });
        return new ExpressionEvaluator(jsExpr);
    }
    assignTo(node: EventStartNode<T>, chart: Chart): void {
        node.evaluator = this;
        this.consumers.set(node, this.compile(node, chart));
    }
    override eval(startNode: NonLastStartNode<T>, beats: number): T;
    override eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
    eval(event: NonLastStartNode<T>, beats: number, timeCalculator?: TimeCalculator): T {
        return this.consumers.get(event)!.eval(event, beats, timeCalculator!);
    }
    dumpFor(node: EventStartNode<T>): MacroEvaluatorDataKPA2 {
        return {
            type: EvaluatorType.macro,
            name: this.id,
            compiled: this.consumers.get(node)!.jsExpr
        }
    }
    dumpContent(): MacroEvaluatorBodyData {
        return {
            id: this.id,
            macro: this.expression
        }
    }
}

export class ExpressionEvaluator<T extends EventValueESType> extends Evaluator<T> {
    readonly func: (t: number, node: NonLastStartNode<T>, ctx: ExpressionEvaluatorContext) => T;
    constructor(public readonly jsExpr: string) {
        super();
        const ctx = getExpressionEvaluatorContext();
        const s = "const { sin, cos, pow, PI, E } = Math;" +
            `const { ${Object.keys(ctx).join(", ")} } = ctx; `;
        this.func = new Function("t", "node", "ctx", s + "return (" + jsExpr + ")") as (t: number) => T;
    }
    override eval(startNode: NonLastStartNode<T>, beats: number): T;
    override eval(startNode: NonLastStartNode<T>, seconds: number, timeCalculator: TimeCalculator): T;
    override eval(startNode: NonLastStartNode<T>, beatsOrSecs: number, timeCalculator?: TimeCalculator): T {
        if (timeCalculator) {
            const startSecs = timeCalculator.toSeconds(TC.toBeats(startNode.time));
            const endSecs = timeCalculator.toSeconds(TC.toBeats(startNode.next.time));
            const current = beatsOrSecs - startSecs;
            const timeDelta = endSecs - startSecs;
            return this.func(current / timeDelta, startNode, getExpressionEvaluatorContext());
        } else {    
            const next = startNode.next;
            const timeDelta = TC.getDelta(next.time, startNode.time)
            const current = beatsOrSecs - TC.toBeats(startNode.time)
            return this.func(current / timeDelta, startNode, getExpressionEvaluatorContext());
        }
    }
    /**
     * 脱离事件节点直接按给定参数求值
     *
     * 噪域的 `PathExpressionEvaluator` 需要按拍直接求值，而不是按事件进度；
     * 表达式里的 `t` 就是传入的拍数。
     */
    evalAt(t: number): T {
        return this.func(t, null as unknown as NonLastStartNode<T>, getExpressionEvaluatorContext());
    }
    override dumpFor(): ExpressionEvaluatorDataKPA2 {
        return {
            type: EvaluatorType.expressionbased,
            jsExpr: this.jsExpr
        }
    }
}

/// #enddeclaration
