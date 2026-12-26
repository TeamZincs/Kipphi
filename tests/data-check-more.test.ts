import { describe, expect, it } from "bun:test";

import {
    KPAError,
    checkEventDataShape,
    checkEventPairDataShape,
    checkNoteDataShape,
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

const validNote = () => ({
    type: 1,
    startTime: [0, 0, 1],
    endTime: [0, 0, 1],
    positionX: 0.5,
    above: 1,
    alpha: 255,
    isFake: 0,
    size: 1,
    speed: 1,
});

describe("dataCheck / 形状检查", () => {
    it("对象值用 JSON 描述，循环引用回退为 object", () => {
        const circular: Record<string, unknown> = {};
        circular.self = circular;
        const warnings = captureWarnings(() => {
            checkNoteDataShape({ ...validNote(), positionX: { bad: true } } as never, "#0.notes[0]");
            checkNoteDataShape({ ...validNote(), positionX: circular } as never, "#0.notes[1]");
        });
        expect(warnings.length).toBe(2);
        expect(warnings[0]).toContain('{"bad":true}');
        expect(warnings[1]).toContain("object");
        KPAError.flush();
    });

    it("事件：缺失求值器、非法 startTime、非数组宏链接都会告警", () => {
        const warnings = captureWarnings(() => {
            checkEventDataShape({
                startTime: "bad",
                endTime: [1, 0, 1],
                evaluator: undefined,
                startLinkedMacro: "not-array",
            } as never, "pos");
        });
        expect(warnings.length).toBeGreaterThanOrEqual(3);
        KPAError.flush();
    });

    it("KPA3 节点对：非法 time 告警", () => {
        const warnings = captureWarnings(() => {
            checkEventPairDataShape({
                time: [0, 0],
                evaluator: { type: 0 },
            } as never, "pairs[0]");
        });
        expect(warnings.length).toBe(1);
        KPAError.flush();
    });
});
