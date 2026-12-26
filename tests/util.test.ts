import { describe, expect, it } from "bun:test";

import { beatsToTimeT, checkType, hex2rgb, numberToRatio, rgb2hex, toTimeString, TC } from "../src";

describe("util / checkType", () => {
    it("int 区间边界：闭区间包含端点，开区间排除端点", () => {
        expect(checkType(0, "int[0,10]")).toBe(true);
        expect(checkType(10, "int[0,10]")).toBe(true);
        expect(checkType(-1, "int[0,10]")).toBe(false);
        expect(checkType(11, "int[0,10]")).toBe(false);
        expect(checkType(0, "int(0,10]")).toBe(false);
        expect(checkType(10, "int[0,10)")).toBe(false);
        expect(checkType(1, "int(0,10)")).toBe(true);
        expect(checkType(5, "int")).toBe(true);
        expect(checkType(5.5, "int")).toBe(false);
        expect(checkType(5, "int[-10,+]")).toBe(true);
    });

    it("number 区间边界", () => {
        expect(checkType(0.5, "number[0,1]")).toBe(true);
        expect(checkType(-0.5, "number[0,1]")).toBe(false);
        expect(checkType(1.5, "number[0,1]")).toBe(false);
        expect(checkType(0, "number(0,1]")).toBe(false);
        expect(checkType(1, "number[0,1)")).toBe(false);
        expect(checkType(0.5, "number")).toBe(true);
        expect(checkType("0.5", "number")).toBe(false);
    });

    it("字符串、元组与构造函数类型", () => {
        expect(checkType("x", "string")).toBe(true);
        expect(checkType(1, "string")).toBe(false);
        expect(checkType([1, 2], ["number", "number"])).toBe(true);
        expect(checkType([1], ["number", "number"])).toBe(false);
        expect(checkType("x", ["number", "number"])).toBe(false);
        expect(checkType(new Date(), Date)).toBe(true);
        expect(checkType({}, Date)).toBe(false);
    });
});

describe("util / 颜色与时间辅助", () => {
    it("rgb2hex / hex2rgb 互逆", () => {
        const hex = rgb2hex([0x12, 0x34, 0x56]);
        expect(hex).toBe(0x123456);
        expect(hex2rgb(hex)).toEqual([0x12, 0x34, 0x56]);
    });

    it("numberToRatio 用固定分母近似", () => {
        const [num, den] = numberToRatio(0.5);
        expect(den).toBe(324324000);
        expect(num / den).toBeCloseTo(0.5, 10);
    });

    it("beatsToTimeT / toTimeString", () => {
        const t = beatsToTimeT(1.5);
        expect(TC.toBeats(t)).toBeCloseTo(1.5, 10);
        expect(toTimeString([1, 1, 2])).toBe("1:1/2");
    });
});
