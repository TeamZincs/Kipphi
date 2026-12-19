import { describe, expect, test } from "bun:test";

import { beatsToTimeT, TC } from "../src";

describe("TC.validateIp 负数处理", () => {
    test.each([-1, -2, -3, -10])(
        "beatsToTimeT(%i) 保留整数负值",
        (beats) => {
            const time = beatsToTimeT(beats);

            expect(TC.toBeats(time)).toBe(beats);
            expect(time).toEqual([beats, 0, 1]);
        },
    );

    test("负小数仍能正确规范化", () => {
        expect(beatsToTimeT(-0.25)).toEqual([-1, 3, 4]);
        expect(beatsToTimeT(-1.5)).toEqual([-2, 1, 2]);
        expect(TC.toBeats(beatsToTimeT(-1.5))).toBe(-1.5);
    });

    test("负整数偏移用于 vadd 不丢拍", () => {
        const result = TC.vadd([4, 0, 1], beatsToTimeT(-3));

        expect(result).toEqual([1, 0, 1]);
        expect(TC.toBeats(result)).toBe(1);
    });

    test("validateIp 对精确负整数分子直接归一", () => {
        expect(TC.validateIp([0, -2, 2])).toEqual([-1, 0, 1]);
        expect(TC.validateIp([0, -6, 3])).toEqual([-2, 0, 1]);
    });
});
