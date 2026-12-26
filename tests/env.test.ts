import { describe, expect, it } from "bun:test";

import Environment, { ERROR_IDS, ERRORS, KPAError, err } from "../src/env";

describe("env / 错误工厂", () => {
    it("err.XXX 生成带错误码的 KPAError", () => {
        const e = err.INVALID_TIME_TUPLE([0, 1, 0]);
        expect(e).toBeInstanceOf(KPAError);
        expect(e).toBeInstanceOf(Error);
        expect(e.id).toBe(ERROR_IDS.INVALID_TIME_TUPLE);
        expect(e.message).toContain("Invalid time tuple");
        expect(e.message).toContain(`KP${ERROR_IDS.INVALID_TIME_TUPLE.toString(16)}`);
        expect(e.fixed).toBe(false);
    });

    it("未覆盖的文案分支也能生成", () => {
        expect(err.UI_OCCUPIED("panel").message).toContain("UI 'panel' is occupied");
        expect(err.SEQUENCE_NAME_OCCUPIED("seq").message).toContain("Sequence name 'seq' is occupied");
        expect(err.INVALID_EVENT_NODE_SEQUENCE_TYPE("bad").message).toContain("Invalid event node sequence type: 'bad'");
        expect(err.INVALID_EASING_ID("x").message).toContain("Invalid easing id: 'x'");
        expect(err.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS("t").message).toContain("non-easing-typed");
        expect(err.CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS("t").message).toContain("non-numeric");
        expect(err.INVALID_TIME_TUPLE(undefined).message).toContain("'undefined'");
        expect(err.INVALID_TIME_TUPLE([1, 2, 3]).message).toContain("1,2,3");
        expect(err.MISSING_MACRO_EVALUATOR_KEY("p").message).toContain("Missing Macro Evaluator key");
        expect(err.MACRO_EVALUATOR_NOT_FOUND("id", "p").message).toContain("'id' not found");
        expect(err.SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET().message).toContain("Speed=0");
        expect(err.INVALID_EFFECT_LIST("p", 1).message).toContain("Invalid effects list");
        expect(err.INVALID_EFFECT_VARS("p", "x").message).toContain("Invalid effect vars");
        expect(err.EFFECT_VAR_NOT_FOUND("v", "p").message).toContain("'v' not found");
        expect(err.ANIM_VAR_SEQUENCE_NOT_FOUND("id", "p").message).toContain("'id' not found");
        expect(err.VIDEO_PATH_EMPTY("p").message).toContain("Video path is empty");
    });

    it("warn / fix 写入静态缓冲区，flush 清空", () => {
        KPAError.flush();
        const warnings: unknown[][] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args); };
        try {
            const e = err.VIDEO_PATH_EMPTY("videos[0]");
            e.warn("videos[0]");
            expect(KPAError.buffer).toHaveLength(1);
            expect(e.args).toEqual(["videos[0]"]);

            const f = err.VIDEO_PATH_EMPTY("videos[1]");
            f.fix("videos[1]");
            expect(f.fixed).toBe(true);
            expect(KPAError.buffer).toHaveLength(2);
        } finally {
            console.warn = original;
        }
        expect(warnings.length).toBe(2);
        KPAError.flush();
        expect(KPAError.buffer).toHaveLength(0);
    });

    it("ERRORS 与 ERROR_IDS 键一致，freeze 冻结默认导出", () => {
        expect(Object.keys(ERRORS).sort()).toEqual(
            Object.keys(ERROR_IDS).filter(key => Number.isNaN(Number(key))).sort()
        );
        Environment.freeze();
        expect(Object.isFrozen(Environment)).toBe(true);
    });
});
