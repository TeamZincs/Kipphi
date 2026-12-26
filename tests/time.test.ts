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

describe("TC 其余工具方法", () => {
    test("validateIp 拒绝非法元组", () => {
        expect(() => TC.validateIp([0, 1, 0])).toThrow();
        expect(() => TC.validateIp(undefined as never)).toThrow();
    });

    test("gcd 遇到 0 返回 0", () => {
        expect(TC.gcd(0, 5)).toBe(0);
        expect(TC.gcd(5, 0)).toBe(0);
        expect(TC.gcd(12, 18)).toBe(6);
    });

    test("cmp / eq / ne / gt / lt / add / sub / div / mul", () => {
        expect(TC.cmp([1, 0, 1], [2, 0, 1])).toBe(-1);
        expect(TC.cmp([2, 0, 1], [1, 0, 1])).toBe(1);
        expect(TC.cmp([1, 1, 2], [1, 1, 3])).toBe(1);
        expect(TC.eq([1, 1, 2], [1, 2, 4])).toBe(true);
        expect(TC.ne([1, 1, 2], [1, 1, 3])).toBe(true);
        expect(TC.gt([1, 1, 2], [1, 1, 3])).toBe(true);
        expect(TC.lt([1, 1, 3], [1, 1, 2])).toBe(true);
        expect(TC.add([1, 1, 2], [1, 1, 2])).toEqual([2, 4, 4]);
        expect(TC.sub([2, 1, 2], [1, 1, 2])).toEqual([1, 0, 4]);
        expect(TC.div([1, 0, 1], [2, 0, 1])).toEqual([1, 2]);
        expect(TC.mul([1, 1, 2], [2, 1])).toEqual([2, 2, 2]);
        expect(TC.mul([1, 1, 2], [1, 2])).toEqual([0, 3, 4]);
    });
});
