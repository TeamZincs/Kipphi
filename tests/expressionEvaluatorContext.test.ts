import { describe, expect, it } from "bun:test";

import "../src";
import { getExpressionEvaluatorContext, setExpressionEvaluatorContext } from "../src/expressionEvaluatorContext";

describe("expressionEvaluatorContext", () => {
    it("未初始化时 get 抛错", async () => {
        // 其他测试文件导入 src 时已经初始化过共享模块，这里拿一份全新实例
        const fresh = await import("../src/expressionEvaluatorContext.ts?uninitialized");
        expect(() => fresh.getExpressionEvaluatorContext()).toThrow(
            "ExpressionEvaluatorContext is not initialized"
        );
    });

    it("set 后 get 返回同一上下文", () => {
        const ctx = {
            easingFns: {},
            easingArray: [],
            rpeEasingArray: [],
            easingMap: {},
            NoteType: {},
            TC: {},
        } as never;
        const previous = getExpressionEvaluatorContext();
        setExpressionEvaluatorContext(ctx);
        expect(getExpressionEvaluatorContext()).toBe(ctx);
        setExpressionEvaluatorContext(previous);
    });
});
