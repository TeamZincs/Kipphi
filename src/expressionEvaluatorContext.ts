import type TC from "./time";
import type { NoteType } from "./chartTypes";

let context: ExpressionEvaluatorContext | null = null;

export interface ExpressionEvaluatorContext {
    easingFns: typeof import("./easing").easingFns;
    easingArray: typeof import("./easing").easingArray;
    rpeEasingArray: typeof import("./easing").rpeEasingArray;
    easingMap: typeof import("./easing").easingMap;
    NoteType: typeof NoteType;
    TC: typeof TC;
}

export function getExpressionEvaluatorContext(): ExpressionEvaluatorContext {
    if (context === null) {
        throw new Error("ExpressionEvaluatorContext is not initialized");
    }
    return context;
}

/**
 * `index.ts` 中调用该函数设置上下文。
 * @param ctx 
 */
export function setExpressionEvaluatorContext(ctx: ExpressionEvaluatorContext) {
    context = ctx;
}
